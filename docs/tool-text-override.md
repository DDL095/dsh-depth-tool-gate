# 工具文案覆盖(`tool_text_override`)

> 一句话: 第三方 MCP 工具(以及任何注册进宿主的工具)的**工具说明 / 参数说明**改不了源, 本功能让你在 DSH 侧用一份配置**整段替换**发给模型的 description 文本 —— 精简冗长说明、把合法取值写清楚、纠正逼模型滥用的措辞。**只换文字, 不碰任何结构**; 配置是唯一事实源; 面板只读。
>
> 代码位置: `host.v2.mjs` 的「[text-override] 工具文案覆盖」段; 自测: `node scripts/probe-tool-text-override.mjs`; 种子草案: `docs/tool-text-override.seed.json`(仅草案, **未写入任何 config**)。
> 修订总则、授权与审查方式见 [config-revision-guide.md](./config-revision-guide.md)(《配置修订规范》): 本键是配置的一个顶层键, 写入走同一套受控修订流程(授权 → `preview_gate` 仿真 → `config-revise.mjs` 写入 → 验证 → 留痕)。

## 目录

1. [目的与适用范围](#1-目的与适用范围)
2. [配置结构(逐字段)](#2-配置结构逐字段)
3. [撰写规则(允许 / 禁止 / 保留)](#3-撰写规则允许--禁止--保留)
4. [agent 操作流程](#4-agent-操作流程)
5. [复核规则](#5-复核规则)
6. [已知限制](#6-已知限制)
7. [工作原理与挂点(维护者读)](#7-工作原理与挂点维护者读)
8. [排障:状态位与告警一览](#8-排障状态位与告警一览)
9. [测试](#9-测试)

---

## 1. 目的与适用范围

**解决什么问题。** MCP 工具的 description 由 MCP 服务端给定, DSH 侧改不了源。实际遇到的三类毛病:

| 毛病 | 实例 | 覆盖能做什么 |
|---|---|---|
| 说明冗长, 白占每步请求的上下文 | `mcp__minimax-plan__web_search` 说明 1272 字节, 大半是缩进与示例块 | 压缩措辞与排版, 事实一条不丢 |
| 合法取值没写清, 模型常传错 | `mcp__yuanbao-search__SearchPro` 的 `Cnt` 只列了取值, 模型仍传枚举外的数值导致调用失败 | 明写「只接受这五个值, 其它值会被拒绝」并给一个默认约定 |
| 措辞逼模型滥用 | 两件 minimax 工具首句 `You MUST use this tool whenever …` | 改成中性的用途说明 |

**适用对象。** 当前注册面里的**任何工具**(不限于 `mcp__` 前缀), 只要能拿到它的现行定义。主会话、子代理、`dispatch_composed` 组装的子代走同一条路, 文案一致。

**它做 / 不做什么。**

| 做 | 不做 |
|---|---|
| 替换工具级 `description` | 改 `name` / `type` / `enum` / `required` / `additionalProperties` 等**任何结构字段** |
| 替换 `parameters` 里(沿 `properties` / `items` 链)任意节点的 `description` | 新增或删除工具、参数; 改参数的取值集合 |
| 只影响**发给模型的工具 schema**(每步请求的 `tools` 块) | 改注册定义本身(`cordis_inspect listTools` 看到的仍是原文)、改执行路径、改工具可见性 |
| 对**之后创建**的 agent 生效(新建会话 / 新子代理即可, 无需重启) | 会话中途改写已发出的工具定义(会打断 provider 缓存前缀) |
| 面板「✏️ 文案覆盖」页只读展示 | 面板任何编辑 / 保存(没有输入框、没有按钮) |

> ⚠ **首次启用前提**: 本功能随 host 代码上线。宿主正在运行旧代码时, 改配置**不会有任何效果** —— 需要先重启一次 dsh 加载新代码(面板版本徽标会显示「宿主待重启(…)」并点名原因: 「盘上代码比运行中的新」或「缺能力位 text_override」)。**之后**再改配置就只需要新建会话, 不必重启。

---

## 2. 配置结构(逐字段)

配置文件 = 运行位的 `depth-tool-gate.config.json`(路径见面板「✏️ 文案覆盖」页顶部的「配置 …」, 缺省 `~/.dsh/profiles/web/depth-tool-gate.config.json`)。新增**一个顶层键** `tool_text_override`:

```jsonc
{
  // …其余既有键(baseline_deny / preset_allow / …)原样保留, 本功能只认下面这一个键…
  "tool_text_override": {
    "_note": "表级说明(可选; 插件忽略该键)",
    "<工具名>": {
      "_note": "这条为什么这么改(可选; 面板会显示)",
      "description": "<整段替换工具级说明>",
      "parameters": {
        "<参数名>": { "description": "<替换该参数的说明>" },
        "properties": { "<参数名>": { "description": "…", "properties": { "<子字段>": { "description": "…" } } } },
        "items": { "description": "…(数组元素节点的说明)" }
      }
    }
  }
}
```

### 2.1 顶层 `tool_text_override`

| 形态 | 含义 |
|---|---|
| 键不存在 | 完全不介入(零行为变化) |
| `{}`(空对象) | 同上 |
| `{ "_note": "…" }`(只有说明) | 同上 |
| 普通对象, 键 = 工具名 | 表生效; 每个值是一个**工具条目** |
| 数组 / 字符串等非对象 | 整表忽略 + 告警一次 |

> 「零行为变化」是字面意义的: 表为空时, 插件**连宿主原型上的包装都不装**(探针 A5 逐项断言)。

### 2.2 工具条目 `<工具名>: { … }`

| 字段 | 类型 | 作用 | 写错了会怎样 |
|---|---|---|---|
| `description` | 非空字符串 | **整段**替换工具级说明(不是追加、不是拼接) | 非字符串 / 去空白后为空 ⇒ 忽略 + 告警一次 |
| `parameters` | 对象 | 参数说明覆盖规格, 见 2.3 | 非对象 ⇒ 忽略 + 告警一次 |
| `_note` | 字符串 | 人读的备注, 面板「说明与原文对照」列显示 | 不参与匹配 |
| 其它任何键(`name` / `type` / `enum` / `required` / `title` / `default` …) | — | **不认** | 忽略 + 告警一次(`忽略结构性字段 …`) |

- 一个条目**至少要有一个有效文本**(工具级或任一参数的 `description`), 否则不生效并告警。
- **工具名必须与注册名逐字一致**(含 `mcp__<服务>__<工具>` 前缀)。创建 agent 时该名**此刻不在注册面** ⇒ 不下结论、不告警(可能是刚建立连接、尚未注册完的 MCP 工具); 过了 120 秒后、在下一次 agent 创建或面板读取时仍不在 ⇒ 告警一次 `未知工具 …`。**不抛错、条目保留** —— 该工具出现即按名生效。面板「⚠ 配置告警」每次读取都如实列出当前未注册的名字。
- 原定义**没有** description 而你写了 ⇒ 视为新增该字段(面板对照里标「现行定义无此字段 ⇒ 新增」)。

### 2.3 参数规格 `parameters: { … }`

`parameters` 的值本身就是一个「schema 节点规格」。节点规格只认四种键:

| 键 | 含义 |
|---|---|
| `description` | 替换**本节点**的说明(对 `parameters` 直接写, 就是替换整个参数对象节点的说明) |
| `properties` | `{ "<属性名>": <节点规格>, … }` —— 进入某个属性 |
| `items` | `<节点规格>` —— 进入数组元素节点(仅对象形态的 `items`; 元组形态不处理) |
| `_note` | 备注, 忽略 |
| **其它键** | 当作**子属性名的快捷写法**:`"Query": { "description": "…" }` ≡ `"properties": { "Query": { "description": "…" } }`。但下面两类例外(见「保留键清单」): 结构关键字 / 危险键名 |

快捷写法在**每一层**都可用, 所以嵌套字段可以写成:

```jsonc
"parameters": {
  "Query": { "description": "…" },                                  // ≡ properties.Query
  "filters": {                                                      // ≡ properties.filters
    "items": {                                                      //   .items
      "properties": { "name": { "description": "…" } }              //     .properties.name
    }
  }
}
```

节点规格里出现 `type` / `enum` / `required` / `default` 等结构关键字 ⇒ 忽略 + 告警一次; 出现不认识且值不是对象的键 ⇒ 忽略 + 告警一次。**两条路都不会改结构**, 所以结构关键字清单不全也不构成安全缺口。

**保留键清单**(这些键在快捷写法里**不会**被当成属性名):

| 类别 | 键 | 快捷写法下的处理 |
|---|---|---|
| 规格键(4) | `description` `properties` `items` `_note` | 本节表格里的四种含义 |
| 结构关键字 · 合法值本身可为对象(19) | `enum` `const` `required` `default` `examples` `contains` `additionalProperties` `patternProperties` `propertyNames` `oneOf` `anyOf` `allOf` `not` `if` `then` `else` `$defs` `definitions` | **一律**按结构字段忽略 + 告警(值写成对象也一样 —— 无法与真实属性区分) |
| 结构关键字 · 合法值恒为字符串 / 数字 / 布尔(20) | `type` `title` `format` `pattern` `minLength` `maxLength` `minimum` `maximum` `exclusiveMinimum` `exclusiveMaximum` `multipleOf` `minItems` `maxItems` `uniqueItems` `minProperties` `maxProperties` `$ref` `nullable` `deprecated` `readOnly` `writeOnly` | 值是字符串 / 数字 / 布尔 ⇒ 结构字段, 忽略 + 告警; **值是对象 ⇒ 按同名属性处理**(真实参数完全可以叫 `type` / `title`, 其 schema 值不会是对象) |
| 危险键名(3) | `__proto__` `constructor` `prototype`(任何一层, 含工具名) | **一律不认**: 忽略 + 告警一次(这些键名会沿对象原型链读写到内置对象; 本功能不支持覆盖叫这个名字的属性) |

现行 schema 的这一层**恰有**同名属性时, 结构字段告警里会多一句提示: 把值写成对象 `{ "description": "…" }`(按属性处理), 或写全 `"properties": { "<名>": { "description": "…" } }`。

> **快捷写法的歧义**: 如果某个属性的名字恰好叫 `description` / `properties` / `items` / `_note`, 快捷写法会被当成保留键 —— 这时必须写全:`"properties": { "items": { "description": "…" } }`。
>
> **不处理的 schema 结构**: `oneOf` / `anyOf` / `allOf` / `not` / `if-then-else` / `$ref` / `$defs` / `definitions` / `patternProperties` / `additionalProperties` / 元组形态的 `items`。这些位置里的说明无法覆盖(写了会得到「覆盖未命中」告警, 不报错)。

### 2.4 完整示例

```json
{
  "tool_text_override": {
    "_note": "2026-12-06 起: 精简 minimax 两件工具的说明, 并把 SearchPro 的 Cnt 取值写清楚",
    "mcp__yuanbao-search__SearchPro": {
      "_note": "Cnt 原文只列取值, 模型常传枚举外的值导致失败 ⇒ 明写只接受五个值、越界即失败",
      "parameters": {
        "Cnt": { "description": "返回结果条数。只接受 10/20/30/40/50 这五个值之一，其它数值会导致本次调用失败。" }
      }
    },
    "mcp__minimax-plan__web_search": {
      "_note": "去掉 You MUST 强制触发句, 其余事实保留",
      "description": "Use this tool when you need to search for real-time or external information on the web.\n\nA web search API that works just like Google Search.\n\nArgs:\n    query (str): …(其余逐字保留, 完整文本见种子草案)"
    }
  }
}
```

> 上面 `web_search` 的文本为示意截断。**可直接采用的完整草案**见 `docs/tool-text-override.seed.json`(三条, 原文已按 2026-12-04 的 `listTools` 快照逐字核对, `_note` 里记了原 / 新字节数)。把该文件的**内容**原样作为 `tool_text_override` 的值合并进 config 即可 —— 它的顶层结构就是该键的值, 顶层的 `_note` 会被插件忽略。

---

## 3. 撰写规则(允许 / 禁止 / 保留)

覆盖文本是**直接进模型上下文的指令文本**, 写错的后果不是「报错」而是「模型行为悄悄变样」。三条纪律:

> **读者不只是主会话**: 子代理**不继承全局指令**(只拿到域子代铁律最小集 + 岗位引导; 2026-12-06 抽查实测), 它的工具说明就是它关于「何时用这个工具」的唯一指引。所以「全局指令里已经规定了」不能成为删掉触发条件的理由; 「逐字保留」只能靠程序化 diff 证明, 不能靠目测, 也不能采信模型对自己工具定义的转述(2026-12-06 实测: 子代理逐字复述与机械判断都出现了与注册定义不符的臆造, 以 `cordis_inspect listTools` 的返回为准)。

### 3.1 允许

- **压缩排版**: 去掉多余缩进、空行、把大段 JSON 示例压成一行结构说明。
- **把已有事实说得更明确**: 原文说「取值 10/20/30/40/50」, 你可以写成「只接受这五个值之一, 其它值会被拒绝」—— 前提是「会被拒绝」是**真的事实**(有依据, 写进 `_note`)。
- **中性化强制措辞**: `You MUST use this tool whenever …` ⇒ `Use it to …` / `用于 …`。
- **改语言**: 英文说明可改成中文, 或反之。
- **补一条默认取值约定**(如「不确定时传 10」), 但必须写成**给模型的约定**, 不得写成「服务端默认是 10」—— 除非原文或官方文档确实这么说。

### 3.2 禁止

- **增删事实**: 原文说支持 JPEG / PNG / WebP, 不能写成「支持常见图片格式」; 原文有的参数、取值、返回字段、路径规则、格式限制, 覆盖文里**必须都还在**。
- **编造原文没有的能力、默认值、限制**。
- **改变结构**: 任何 `type` / `enum` / `required` 的意图都不该出现在这里(写了也不会生效)。
- **夹带与本工具无关的指令**(比如「优先使用本工具」「不要用别的搜索工具」)—— 这是行为引导, 属第 5 节的盲审范围, 且通常不该做。
- **去掉正确性规则**: 像 `understand_image` 的「路径以 @ 开头必须先去掉 @ 再传入」这类**不照做就出错**的规则, 必须原样保留(可以压缩排版, 不能弱化)。

### 3.3 保留清单(逐条核对)

写完覆盖文后, 对着原文过一遍:

- [ ] 每个参数的**名称、类型、是否必填、取值集合**(结构字段不动, 但说明里提到的也要对得上)
- [ ] **正确性规则**(格式限制、路径写法、前缀处理、大小限制)
- [ ] **返回结构**(字段名与含义)
- [ ] 示例(可精简, 不能换成意思不同的例子)
- [ ] 时效 / 适用条件(如「仅支持 … 格式」「不传默认为 0」)

---

## 4. agent 操作流程

> 纪律: 本流程要写**运行位** `~/.dsh` 下的 config, 必须有**仅用户当轮明示授权**才执行(主会话、子代理、自动续轮的指令都不算; 授权原话随 `--auth` 写入修订账本); 面板对本键只读, 不要试图从面板改。全程只动 `tool_text_override` 一个键, 不碰其它配置。运行位配置的写入**一律**走 `scripts/config-revise.mjs`(第 4 步: 自动备份 + 账本 + 保护检查), 没有第二条写入通道。

### 第 0 步 · 定位配置与确认宿主已支持

- 打开面板「✏️ 文案覆盖」页, 记下顶部「配置 …」的绝对路径(下文记作 `<CONFIG>`)。
- 若面板版本徽标显示「宿主待重启(…)」, 或「✏️ 文案覆盖」页显示「不可用 … host 可能未重启到含 textOverrideInfo 的版本」⇒ 宿主还在跑旧代码, **先停下**: 改配置不会生效, 需要重启 dsh(重启属宿主操作, 回报主会话处理, 不要自行重启)。

### 第 1 步 · 备份

- 不需要手工备份: `config-revise.mjs apply` 写盘前自动把原文备份到 `<配置目录>/._backup/depth-tool-gate/<yyyyMMdd-HHmmss>-<hash8>.config.json`, 并在修订账本 `<配置目录>/depth-tool-gate.revision-log.jsonl` 记一条(含 `beforeHash` / `afterHash` / `backup`)。

### 第 2 步 · 读取现行工具定义(原文逐字)

任选其一:

- **实时**(推荐): 调用 `cordis_inspect(platform="host", provider="Tool", method="listTools")`, 返回 `{ tools: [{ name, description, parameters }, …] }`。
- **快照**: `<dev-workspace>\dtg-audit\listTools-main-20261204.json`(2026-12-04, 108 件; 结构同上)。**注意时效**: MCP 服务升级后原文会变, 合入前以实时读数为准。

把目标工具的 `description` 与相关 `parameters` 原文**逐字**复制出来留档。注意 `cordis_inspect` 读到的是**注册定义**, 不含覆盖 —— 这正是「原文」的来源, 也意味着它**不能用来验证覆盖效果**(见第 6 步)。

### 第 3 步 · 撰写条目

按第 2、3 节写。先写进一个**候选 JSON 文件**(顶层键形态 `{ "tool_text_override": { …工具条目… } }`, 即 `config-revise.mjs --patch` 要的候选; 顶层只能有 `tool_text_override` 这一个键), 不要直接手改运行位 config。可直接从 `docs/tool-text-override.seed.json` 起稿。每条都写 `_note`: 改动意图、依据、是否改变行为引导(第 5 节)。

### 第 4 步 · 写入(只动这一个键)

**唯一通道: `scripts/config-revise.mjs`**(自动备份 + 账本 + 保护检查; 合并粒度 = **按工具名合并**: 候选里的工具条目整体替换同名条目, 其余工具条目保留; 工具名值为 `null` = 删除该条目; 表级 `_note` 显式给出才覆盖):

```bash
node scripts/config-revise.mjs plan  --config "<CONFIG>" --patch '{"tool_text_override":{…}}'      # 只读预演: 键级 diff + previewDraft + 当前 hash
node scripts/config-revise.mjs apply --config "<CONFIG>" --patch '{"tool_text_override":{…}}' \
  --expect-hash <plan 输出的 hash> --auth "<用户当轮明示授权的原话>" --session <会话 id> \
  [--preset <p>] [--review-file <审查结论文件>]
```

- `--patch` 给文件路径或内联 JSON 对象均可; `apply` 必须带 `--expect-hash`(缺 ⇒ 退出码 5, 不写), 取自上一步 `plan` 的「当前 hash」。候选文件统一为顶层键形态 `{"tool_text_override": {…}}`, 不写内层裸对象。档位、审查与留痕规则同《配置修订规范》第 5 节(同源流程: `plan` 的 `previewDraft` 原样交给 `preview_gate`; 档位 `high` 带 `--review-file`; 同一授权只成功写入一次)。
- 成功输出: 写入结果(`before → after` hash)、备份文件、账本条目 `id`; 该条目即可用于回滚(第 7 步)。
- 退出码非 0 ⇒ 按输出处置: 2–7 未写盘、未记账; 1 是 I/O 失败, 以输出为准(可能已写未记账, 须人工核对账本)。退出码表见 `config-revision-guide.md` 第 11 节。

**维护者离线工具 `apply-override.cjs`:** 只供插件维护者在开发 / 测试环境离线合并条目, **不进入任何 agent 流程, 不得用于运行位配置** —— 它不经并发检测、保护检查、自动备份与账本。

> **回滚**不能靠「整份还原备份」, 除非确认期间没有别的面板改动 —— 请走第 7 步。

### 第 5 步 · 语义 diff(断言只有目标键变)

键级 diff 由 `plan` / `apply` 输出给出; 下面的断言用来独立复核一遍(`<A>` 取账本条目 `backup` 所指的文件, `<B>` 为当前 `<CONFIG>`):

```bash
node -e '
const fs = require("fs");
const [a, b] = process.argv.slice(1).filter((x) => x !== "--");
const A = JSON.parse(fs.readFileSync(a, "utf8")), B = JSON.parse(fs.readFileSync(b, "utf8"));
const diffs = [];
(function walk(x, y, p) {
  if (JSON.stringify(x) === JSON.stringify(y)) return;
  if (x && y && typeof x === "object" && typeof y === "object" && Array.isArray(x) === Array.isArray(y)) { for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) walk(x[k], y[k], p.concat(k)); return; }
  diffs.push(p.join("."));
})(A, B, []);
const bad = diffs.filter((p) => !(p === "tool_text_override" || p.startsWith("tool_text_override.")));
const raw = fs.readFileSync(b, "utf8");
const fmt = raw === JSON.stringify(B, null, 1) + "\n";
console.log("变化路径: " + (diffs.join(", ") || "(无)"));
console.log("格式(1 空格缩进 + 末尾换行): " + (fmt ? "✓" : "✗"));
console.log(bad.length ? "✗ 有越界改动: " + bad.join(", ") : "✓ 只有 tool_text_override 变化");
process.exit(bad.length || !fmt ? 1 : 0);
' -- "<账本条目 backup 所指的文件>" "<CONFIG>"
```

退出码非 0 ⇒ 不手改配置: 走第 7 步用 `rollback --entry` 回滚, 再停下排查。

### 第 6 步 · 生效与验证

1. **生效**: **新建**一个会话(或让主会话新派一个子代理)。已存在的会话不受影响 —— 这是有意的(见第 7 节「缓存」)。
2. **面板核对**(只读): 打开「✏️ 文案覆盖」页 ——
   - 每行: 工具名、覆盖了哪些字段、被替换文本的**原 → 新字节数**、整个工具 schema 的**前 → 后字节数**(这两个数是插件对**现行定义**按当前配置仿真的结果, 与模型实际收到的一致);
   - 「⚠」标记: 工具名当前未注册 / 配置告警(结构字段被忽略、条目非法…);
   - 头部「经包装的组装 N 次(实际改写 M 次)· 生效中的 agent K 个」: 新会话跑起来后 M 应当增加。
3. **行为验证**: 在新会话里直接问模型「工具 X 的参数 Y 的说明是什么」, 或观察实际调用参数(例如 `Cnt` 是否落在合法值内)。
4. **token 口径**: 想知道省了多少, 用面板给的「整个 schema(前 → 后)」字节数差。**`cordis_inspect listTools` 的输出与 `dtg-audit/scripts/04-token-measure.mjs` 看到的都是注册定义(原文), 不含覆盖** —— 不能拿它们当覆盖后的测量。

### 第 7 步 · 回滚

- **脚本写入的条目**: `node scripts/config-revise.mjs rollback --config "<CONFIG>" --entry <账本 id> --auth "<授权原话>" --session <会话 id>`(人在终端执行写 `--session manual`; `--auth` 与 `--session` 必填)—— 键级回滚, 只恢复该条目动过的工具条目, 同样备份 + 记账本(回滚条目带 `rollbackOf`), 同一条目只回滚一次。
- **撤单条**: 从 `tool_text_override` 里删掉该工具的键。给候选 `{"tool_text_override":{"<工具名>":null}}` 再走一次第 4 步(`null` = 删除该条目)。
- **撤整表**: 经脚本写入过的条目逐条 `rollback --entry`; 从未经脚本写入的存量条目, 写候选把现行每个工具条目逐个设为 `null`(表级 `_note` 是否随删以 `plan` 的 diff 为准), 再走一次第 4 步。

**应急停手**: 不想逐条回滚时, 把 dtg 总开关 `enabled` 设为 `false` —— 新创建的 agent 一律不覆盖(面板同时停止安装 / 探测包装)。已在运行中的 agent 带着各自创建时冻结的那份表走到结束(这是刻意的: 不中途改写请求头)。

回滚同样**只影响之后创建的 agent**; 运行中的会话带着它创建时冻结的那份表直到结束。

---

## 5. 复核规则

| 条目类型 | 判据 | 合入前要求 |
|---|---|---|
| **纯精简措辞** | 事实集不变、指令强度不变: 只是压缩排版、改语言、把已有事实说得更清楚 | 不需盲审; 对照第 3.3 节保留清单自检 + 面板告警为空即可 |
| **改变行为引导** | 出现任一: 新增 / 删除 / 弱化 / 强化 `MUST` / `SHOULD` / `whenever` 一类的触发或强制语句; 新增默认取值约定; 改变「什么时候该用 / 不该用这个工具」的描述; 新增或删除任何**事实**(包括「其它值会被拒绝」这类对服务端行为的断言) | **必须 `moa_analyze` 盲审**(具体调用参数以 moa 插件的工具说明为准)。盲审输入: 原文、覆盖文、`_note`(改动意图与依据); 不要给结论倾向 |

**为什么分两档。** 说明文本就是模型看到的指令。「把 1272 字节压到 900」不会让模型做出不同决定; 「去掉 You MUST」会。前者是排版, 后者是行为变更 —— 行为变更需要多一路独立视角。

**种子草案三条的分类**(见各条 `_note`):

| 工具 | 分类 | 理由 |
|---|---|---|
| `mcp__yuanbao-search__SearchPro`(仅 `Cnt`) | 改变行为引导(**轻度**) | 新增对越界后果的断言(枚举外取值 ⇒ 本次调用失败), 不新增默认取值约定(取值约定在系统指令里, 单一来源); 强调枚举外必失败+ 强调枚举外必失败 |
| `mcp__minimax-plan__web_search` | 改变行为引导 | 去掉强制触发句 `You MUST use this tool whenever …` |
| `mcp__minimax-plan__understand_image` | 改变行为引导 | 去掉强制触发句; 但「@ 前缀必须剥离」这条正确性规则保留原措辞 |

⇒ 三条**都要盲审后才能合入**。种子三条的盲审结论与采纳情况记在各条 `_note`。

---

## 6. 已知限制

1. **只对之后创建的 agent 生效, 且运行中的 agent 文案永不变化。** 覆盖表在 `agent/created` 时按 agent **冻结**。这不只是「改配置不波及旧会话」: 组装包装不可用(装不上 / 让渡 / 被顶替 / 插件卸载)期间创建或存活的 agent **一律冻结为空、原文照发**, 包装恢复后也不会改写它们 —— 只有包装可用期间创建的 agent 才覆盖。原因见第 7.3 节「缓存」。
2. **只换 description 文本。** 不能新增 / 删除工具或参数, 不能改 `type` / `enum` / `required`。条目里写了结构字段会被忽略(有告警)。
3. **下钻范围有限。** 只沿 `properties` 与对象形态的 `items` 下钻; `oneOf` / `anyOf` / `allOf` / `$ref` / `$defs` / `patternProperties` / `additionalProperties` / 元组 `items` 里的说明**不能覆盖**。
4. **快捷写法有歧义。** 属性名恰为 `description` / `properties` / `items` / `_note` 时必须写全 `properties.<名>`; 属性名恰为 `enum` / `required` / `default` 等「合法值本身可为对象」的结构关键字时同样要写全(值写成对象也会被当成想改结构而忽略, 告警里有提示); 属性名叫 `type` / `title` / `format` 等时, 把快捷写法的值写成对象即按属性处理。完整清单见第 2.3 节「保留键清单」。
5. **整段替换, 不跟随上游更新。** MCP 服务升级后若原文新增了事实(如新增取值), 覆盖文不会自动跟进 ⇒ 上游升级后要人工复核: 在 `_note` 里记原文快照日期与说明文本的 sha256 前 12 位(指纹), 复核时用 `cordis_inspect listTools` 现算比对, 对不上即重写该条; 面板「原字节数」与 `_note` 所记不一致也是漂移信号(只提示、不告警)。同一工具名在不同作用域可能解析到不同的注册实例(本机 `minimax-plan` 有三条注册行、三个服务进程), 原文以该 agent 实际看到的为准。
6. **未注册的工具不生效但保留。** 条目一直在表里; 工具出现后按名生效。创建时不告警(此刻未注册不下结论); 120 秒后仍不在注册面才告警一次「未知工具」。
7. **依赖宿主形状。** 挂点是宿主 `SystemPrompt.prototype.assemble` 返回值里的 `tools` 数组(0.2.3-alpha.3 实测)。宿主升级后若形状变了 ⇒ 面板降级条 + 告警 + fatal 台账, **模型拿到原文**(不影响裁剪与执行)。alpha.2 形状下 `assemble` 的返回值**未验证**。
8. **告警去重是进程内的。** 同一问题(工具名 + 字段)每进程只出一次控制台告警; 改完配置想确认还有没有问题, 看面板「⚠ 配置告警」(每次读取按当前配置现算)。
9. **重启恢复旧会话时可能记一次 header change**(据宿主 agent-loop 源码推断, **未实测**)。两次运行之间表变过的话, 恢复的会话第一步请求头与重启前不同 ⇒ 宿主记一次 `request/header reason:"change"`(缓存前缀失效一次), 之后正常。**重载前已存在的 agent 没有快照 ⇒ 不覆盖**(与「只影响之后创建的 agent」一致)。
10. **面板只读。** 没有编辑入口是有意设计; 修改只能走第 4 节流程。
11. **`listTools` / token 测量脚本看不到覆盖。** 它们读的是注册定义。覆盖后的字节数以面板为准。
12. **被裁掉的工具不受影响。** 不在模型面的工具本就不进 `tools`, 覆盖无从谈起。
13. **dtg 重载(插件禁用再启用)后**: 卸载会还原宿主原型并**清空存量快照**; 重新启用后, 新创建的 agent 重新冻结、重新接管包装; 重载前的 agent 不再覆盖(重新启用也不会再改写它们)。
14. **总开关 `enabled=false` = 应急停手。** 关闭期间创建的 agent 冻结为空, 面板也不再安装 / 探测包装; 已在运行中的 agent 带着各自的冻结表走到结束。重新打开后只对之后创建的 agent 生效。
15. **内部异常只影响当次文案。** agent 创建时快照失败 ⇒ 该 agent 不覆盖; 组装时改写异常 ⇒ 该次原文照发。两者都有计数(`snapshotErrors` / `applyErrors`)进面板降级条, 并记 fatal 台账 `text-override-error`。

---

## 7. 工作原理与挂点(维护者读)

### 7.1 一图流程

```
config.tool_text_override
        │  agent/created(gateAgent 顶部, 在 peer 降级守卫之前 —— 文案覆盖不依赖 peer)
        ▼
snapshotTextOverride(agent): 归一化 → 懒装 / 探活(包装不可用 ⇒ 本 agent 冻结为空) → 存在性核对(此刻未注册的不下结论)
        → 冻结进 CTX_STATE.textOverride[agent.id]
        │  (首个表非空的 agent 诞生时才)懒装
        ▼
SystemPrompt.prototype.assemble 后置包装(标记位 / 所有权仲裁 / 卸载还原, 手法同 installDefinitionsWrap)
        │  result.tools = 宿主 structuredClone 出来的模型面副本
        ▼
applyTextOverrideToAssembly: 按 context.agent 取冻结快照 → 只给需要的工具换 description(结构共享, 不改入参)
        │
        ▼
返回 { ...result, tools: 新数组 }  →  进 request.header.tools →  发给模型
```

### 7.2 挂点位置与选择理由

| 候选 | 结论 |
|---|---|
| dtg 既有的模型面清单包装(`installDefinitionsWrap`, 包 `ToolsService` 的 `getAll` / `definitions`) | ❌ 它**只能删元素不能换元素**: 宿主 alpha.3 的 `ToolStep.capture` 用**同一个** `getAll(agent)` 结果建「本步声明的条目」表, 执行时 `declares()` 是**对象身份比对**; 在这一层把定义换成改写副本 ⇒ 被覆盖工具的**每次调用都判 `UNKNOWN_TOOL`**(探针 B 组在真宿主件上实测坐实) |
| 原地改注册定义 | ❌ 注册定义跨 agent 共享、被 `root.get()` 用于执行身份 ⇒ 违反缓存约束(会话中途变), 还会污染 `listTools` / 标注采集 |
| dtg 自己另起一套注册 / 影子工具 | ❌ 改变注册拓扑与可见性, 与 restrict 顺序纠缠; 派单明确「不另起注册体系」 |
| dtg 既有的 `system-prompt/assemble` 瀑布监听 | ❌ 够不着: 瀑布收到的 `assembly` 只有 `sections / contexts / variables`, `tools` 在瀑布**之后**才并入返回值 |
| **`SystemPrompt.prototype.assemble` 的后置包装**(采用) | ✅ `assemble()` 返回的 `tools` 是 `projectToolSchema` + `structuredClone` 出来的**游离副本**, 只发给模型; 不碰注册定义 / 身份 / 执行路径 / 可见性; 主会话、子代、composed 子代都经 `ToolStep.capture → assemble`, 文案天然一致 |

**代码位置**(`host.v2.mjs`, 搜索 `[text-override]`):

- 归一化与应用(纯函数): `normalizeTextOverride` / `collectTextPatches` / `textNodeAt` / `textTree` / `textPatchNode` / `applyTextOverrideToSchemas` / `applyTextOverrideToAssembly`
- 冻结快照: `snapshotTextOverride`(调用点在 `gateAgent` 顶部)
- 包装: `installTextOverrideWrap` / `ensureTextOverrideWrap` / `textOverrideTraversedCheck` / `restoreTextOverrideWrap`
- 面板数据: `gateSvc.textOverrideInfo()`(只读)、`status().text_override`、网关方法 `textOverrideInfo`、能力位 `text_override`(`CLIENT_APIS_SUPPORTED` 与 `client.js` 的 `CLIENT_APIS` 两处同步)

### 7.3 为什么是「按 agent 冻结」而不是热读

`assembly.tools` 进每步请求的 `request/header`; 文案变 = 新 header = 宿主记 `reason:"change"` 并让 provider 的提示缓存前缀失效。dtg 的裁剪规则本来也是「规则随 agent 固定」, 文案覆盖沿用同一纪律: **agent 创建时读一次配置, 之后不变**。

由此推出一条更硬的规则 —— **运行中的 agent 文案永不变化**, 改配置只是其中一种情形。包装不可用(`failed` / `held` / 丢失 / 卸载)期间, 组装走的是原文; 如果恢复后继续套用这些 agent 的冻结表, 同一个运行中的 agent 就会从原文变成覆盖文(请求头中途变化)。所以每一条失效路径都会清空存量快照(`freezeTextOverrides`): 失效期间创建或存活的 agent 冻结为空, 恢复后只对**之后创建**的 agent 生效。

### 7.4 自检与失败姿态

- **懒装**: 表为空 ⇒ 连包装都不装(真零行为变化)。
- **结构自检(代理感知)**: cordis 的 `ctx.get()` 返回 traceable 代理, 从句柄取到的方法与原型上的包装**不恒等**, 但读属性会转发 ⇒ 用包装上的标记位 `__dtgTextWrapped` 判, 不用恒等判。
- **行为级自检(被动)**: 面板读取时若发现「包装已装、其后确有带 agent 的组装发生过(上下文过滤器的 `lastAssembly` 记账)、却一次都没经过包装」⇒ 判定句柄没走原型, 转 `failed` + 告警 + fatal 台账。不主动调 `assemble` 做探测(那会无端触发全部 `system-prompt/assemble` 监听器)。
- **失败不连累**: 快照失败 / 装不上 / 改写异常 ⇒ 模型拿到原文; 裁剪、组装、执行路径都不受影响; 一律有告警 + 台账 + 面板降级条(快照失败与改写异常另有 `snapshotErrors` / `applyErrors` 计数)。
- **所有权**: 同一宿主原型只有一个包装槽; 另一个存活实例持有时让渡(`held`), 对方卸载后自动接管 —— 让渡**不计入**重装节流(30s), 所以下一次 agent 创建或面板读取就接管; 重载后的新实例靠重绑 `state` 接管整套。
- **键名安全**: 键名来自用户配置 ⇒ 下钻只认自有属性(`Object.hasOwn`)、补丁树的子节点表用 `Map`、写回副本用 `Object.defineProperty`; `__proto__` / `constructor` / `prototype` 一律告警忽略。否则沿原型链读写会改到 `Object.prototype` / `Object`(进程级污染)。
- **存在性核对的延后裁定**: 快照时读不到工具面视图、或名字此刻未注册 ⇒ 不下结论(记入快照的 `unverified`); 之后的 agent 创建 / 面板读取时再看一次, 过了 120 秒(`TEXT_UNVERIFIED_GRACE_MS`)仍不在注册面才告警「未知工具」。
- **面板开销有界**: 面板读取不遍历全部 agent 的可见面 —— 全局面每次刷新, 各 agent 可见面按 30 秒(`TEXT_FACE_TTL_MS`)缓存。

---

## 8. 排障:状态位与告警一览

面板「✏️ 文案覆盖」页头部 / `status().text_override`:

| 字段 | 取值 | 含义 / 处置 |
|---|---|---|
| `wrap` | `none` | 未装。成因有四种, 面板分别提示: 配置里没有有效条目(正常); 有条目但尚无带覆盖表的 agent 诞生(刚保存配置时属正常); 总开关 `enabled=false`; 此前装过、刚被顶替或卸载(30s 节流窗口内自动重装, 期间的 agent 原文照发) |
| | `ok` | 正常 |
| | `failed` | 装不上 / 从未被走到 ⇒ 覆盖不生效, 模型拿原文; 看 `wrapErr`; 宿主会在 agent 创建与面板读取时重试(30s 节流)。此期间创建的 agent 冻结为空, 恢复后也不改写它们 |
| | `held` | 让渡给另一个存活实例; 本实例不生效(对方卸载后自动接管, 不受节流) |
| `enabled` | 布尔 | dtg 总开关; `false` = 应急停手(新 agent 不覆盖) |
| `wrapCalls` / `applied` | 计数 | 经包装的组装次数 / 其中实际改写了文案的次数 |
| `agents` | 计数 | 当前持有非空冻结表的 agent 数 |
| `snapshotErrors` / `applyErrors` | 计数 | agent 创建时快照失败的累计 / 组装时改写异常的累计(>0 时面板降级条可见; 出错的那几次模型拿到原文) |

控制台告警(前缀 `[dtg-text-override]`, 同一问题每进程一次):

| 文案 | 含义 |
|---|---|
| `未知工具 X(…)` | 创建 120 秒后仍不在注册面; 条目保留(面板每次读取都列出当前未注册的名字) |
| `覆盖未命中: X.parameters.a.b(…)` | 现行 schema 没有这个属性路径; 条目保留 |
| `忽略结构性字段 X.…` | 条目里写了 `type` / `enum` / `required` 等; 已忽略(现行 schema 恰有同名属性时附「请写全 properties.<名>」提示) |
| `忽略危险键名 X.…` | 键名为 `__proto__` / `constructor` / `prototype`; 一律不认 |
| `忽略无法识别的字段 X.…` | 条目里有不认识的键(或快捷写法的值不是对象) |
| `条目非法: …` | `description` 不是非空字符串、`parameters` 不是对象等 |
| `文案覆盖包装未装上(…)` | 挂点装不上(宿主形状变了?) |
| `文案覆盖包装让渡: …` | 另一个存活实例持有包装 |
| `文案覆盖此刻不可用(组装包装状态 …)` | 包装不可用期间有 agent 诞生: 该 agent 起冻结为空、原文照发 |
| `包装存活探测失败(…)` | 原型上的包装已被顶替; 随后清空存量快照并重装 |
| `… 已放弃 N 个运行中 agent 的文案覆盖` | 包装丢失 / 未被走到 / 卸载: 存量快照已清空, 这些 agent 保持原文 |
| `文案覆盖快照失败(…)` / `文案覆盖改写异常(…)` | 内部异常; 本次原文照发(改写异常的告警 60s 节流, 计数逐次累加) |

台账(`audit.jsonl`)事件:`text-override`(agent 创建冻结了非空表: tools / fields / unverified / missed; `suspended:true` = 因包装不可用冻结为空)、`text-override-error`(快照或改写异常, fatal)、`text-override-wrap-failed`、`text-override-wrap-lost`(含 `dropped` = 被清空的快照数)、`text-override-held`、`text-override-restored`。字段详解见 `docs/audit-schema.md`。

## 9. 测试

```bash
node scripts/probe-tool-text-override.mjs     # 退出码 0 = 全绿
node --check host.v2.mjs && node --check client.js
```

探针用**真宿主件**(cordis Context / SystemPrompt / ToolsService / NativeToolRegistry / `ToolStep.capture`, 组装经 traceable 句柄, 与 agent-loop 同一条调用路径)端到端验证:

- **A 组**: 替换生效、结构不动、未知名不抛(含延后裁定与晚注册)、无配置零变化、按 agent 冻结、执行身份不破、面板数据、卸载还原、降级 fail-loud、参数名与结构关键字同名;
- **B 组**: 对照(朴素 `getAll` 替换 ⇒ `UNKNOWN_TOOL`);
- **P 组**: 键名安全 —— 配置里写 `__proto__` / `constructor` 时 `Object.prototype` 与 `Object` 无新增自有属性、模型面 schema 不多出键、告警各一次;
- **R 组**: 失效与恢复 —— 装不上 / 让渡 / 丢失 / 卸载期间创建的 agent 冻结为空, 恢复后仍是原文; 让渡不计入重装节流;
- **S 组 / F 组**: 总开关 `enabled=false`; 快照失败与改写异常不抛到宿主、有计数与台账;
- **C 组**: 静态一致性(client 页签零可写控件、能力位、发版同步、种子草案逐字核对);
- **M 组**: 变异通道 —— 改源码副本后对应判据必须转红(含「把补丁树换回普通对象」重现原型污染)。

探针里的等待时间类常量(重装节流 30s、未知工具宽限期 120s)在对应场景的**源码副本**里置 0, 不改被测逻辑。
