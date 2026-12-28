# dsh-depth-tool-gate

**[English](README.md)** · 中文

<div align="center">

**面向 DeepSeek Harness 的工具面治理插件 —— 把每个子代理的工具裁到岗位真正需要的，把它的引导裁到真正要读的。**

<p>
  <a href="https://www.npmjs.com/package/dsh-depth-tool-gate"><img src="https://img.shields.io/npm/v/dsh-depth-tool-gate?style=flat-square&color=cb3837" alt="npm version"></a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/license-MIT-10b981?style=flat-square" alt="MIT License"></a>
  <img src="https://img.shields.io/badge/Node-%3E%3D24.9-f59e0b?style=flat-square" alt="Node >= 24.9">
</p>

<img src="./docs/banner.svg" alt="dsh-depth-tool-gate banner" width="920">

</div>

---

**dsh-depth-tool-gate** 是 [DeepSeek Harness](https://www.npmjs.com/package/@deepseek-ai/dsh)（DSH）的**工具面与提示预算治理插件**。它管两件事：**每个 agent 能看到哪些工具**、**每个 agent 携带多少引导文本** —— 而且是在宿主层做的，绕不过去。

DSH 的子代理默认继承主会话的**全部工具**与**全部全局引导**：一个"读三篇论文"的干活代理，照样握着文生图、插件管理、系统重启、定时任务这些它永远不会用的工具 —— 每件工具的 schema 都要在**每一轮**重新发送一遍。dsh-depth-tool-gate 按策略把这些裁掉，并留下可查的账。

> **快速开始** —— 需 DSH `>=0.2.2-rc.1 <0.5.0-0`、Node ≥ 24.9.0。**推荐**：在有 `plugin_manager` 工具的 DSH 会话里执行 `plugin_manager(action="install_bundle", target="dsh-depth-tool-gate")` —— 一次调用同时完成「装包到当前 profile」与「登记 bundle」；读它返回的 `application` 字段：`applied` = 已生效；`restart-required` = 现在重启 DSH；其余 = 按其 `nextStep` 处理。没有 `plugin_manager`？用官方 CLI `dsh plugin --profile <name> add dsh-depth-tool-gate`；或手动：在 profile 目录执行 `npm i dsh-depth-tool-gate`，把 `"dsh-depth-tool-gate"` **追加**到 `dsh.profile.bundles`（只追加，不替换），然后重启 DSH。打开 **设置 → 子代理工具面**，让 agent 调一次 `explain_gate` 验证。完整步骤与前置条件见 [安装](#安装)。
>
> **新装用户注意：首次启动后，插件默认同时治理主会话与子代理** —— 主会话治理默认开启（首启落盘的默认配置不带 `main_gate` 键）。不想治理主会话时，在插件面板把 **主会话治理总开关** 选 **关** 并保存。**老用户升级零变化**：插件不改写已存在的配置，已有配置里的 `main_gate: false` 原样保留；配置里没有 `main_gate` 键时沿用旧行为（主会话照旧受治理）。

**当前版本 v0.21.0** · English see [README.md](README.md) · 中文文档 `docs/*.md`

> ⚠ **npm registry 的 `latest` 可能落后于本 README** —— 本 README 写的是源仓 0.21.0。若 `npm i` / `install_bundle` 装到旧版，请用 GitHub Release tarball `dsh-depth-tool-gate-0.21.0.tgz` 或源仓获取 0.21.0。

---

## 问题，具体是什么样子

| | 没有闸门 | 装了 dsh-depth-tool-gate |
|---|---|---|
| **工具目录** | 每个子代理都继承宿主的全套全局工具 —— 实测 90 件 ≈ 33k token 的 schema，每轮重发一次（实测于 DSH 0.2.2-rc.1） | 每个 agent 只看到岗位需要的 —— `reader` 能力标签解析出 9 件工具，即每轮少付 ≈29k token |
| **新工具冒出来** | DSH 升级或新装插件，你的子代理工具面就悄悄变宽 | 新工具名进入**待裁决闸门**，挡住等你裁决 |
| **提示预算** | 子代理继承全量全局引导（几十 KB），外加关于它根本没有的工具的注入段 | 改为按岗位给短引导（随包三个岗位实测 1.8–3.4 KB），并遮蔽掉关于缺失工具的死段（`provenance_audit` 实测少读 ≈4.4 KB） |
| **能力浪费** | 一个子代理握着"重启整个系统""装软件"，旁边就是"读文件" | 危险与无关的工具按岗位逐个禁用 |
| **可审计** | 工具面是什么，全看不见 | 每个决策都写进 append-only JSONL 台账，面板可回放 |
| **按需最小面** | 任务只需要一套窄工具，于是给它全套 | `dispatch_composed` 按能力标签临时组装一个最小面 |

---

## 工作原理

![闸门流程](docs/gating-flow.zh.svg)

<sub>英文版：[Gating flow](docs/gating-flow.svg)</sub>

![上下文治理流程](docs/context-gate-flow.zh.svg)

<sub>英文版：[Context governance flow](docs/context-gate-flow.svg)</sub>

全部动作都发生在 `agent/created` —— 宿主刚把 agent 创建完、还没开始干活的那一刻：

1. **计算**：按下面七张名单算出这个 agent 的有效禁用集合；
2. **分支**：按**深度**分支 —— 主会话（depth 0）与子代理（depth > 0）读不同的名单：主会话读 `main_deny` / `main_preset_*`，子代理读 `baseline_deny` ∪ `pending`，且 `preset_allow` / `preset_extra_allow` 在子代理侧作**豁免集**；
3. **执行**：用宿主的 `tools.restrict()` 施加结果，同时注入岗位引导与提示段遮蔽；
4. **记账**：把这次决策写进台账 —— 裁没裁都写。

---

## 核心机制

### 1. 负面清单闸门（本体）

`agent/created` 时按名单算出禁用集合，用宿主 `tools.restrict()` 强制裁剪。

七张名单各有作用域。最微妙的是 `preset_allow` —— 它的效果**取决于从哪一侧读**：

| 名单 | 作用域 | 含义 |
|---|---|---|
| `baseline_deny` | 所有子代理（depth > 0） | 地板 —— 任何干活代理都不该有的工具 |
| `preset_extra_deny[preset]` | 某个岗位 | 该岗位额外禁用的（未配 `main_preset_extra_deny[preset]` 时，也是该 preset 主会话岗位级禁用的回落来源） |
| `preset_allow[preset]` | 某个岗位 | 对**子代理**：**豁免集** —— 这些名字从地板里减掉，其余照禁。`main_preset_allow[preset]` 未设时，**主会话**回落把同一张表读成 keep-only（见下） |
| `preset_extra_allow[preset]` | 某个岗位 | **子代专属豁免集**：子代理侧效果同 `preset_allow[preset]`，主会话路径永不读它 —— 只想豁免某岗位的子代理、不动该 preset 的主会话时用它 |
| `main_deny` | 主会话（depth 0） | 你自己都不想在自己会话里看到的工具 |
| `main_preset_extra_deny[preset]` | 以该 preset 打开的主会话 | 叠在 `main_deny` 之上的岗位级禁用 |
| `main_preset_allow[preset]` | 以该 preset 打开的主会话 | 该主会话的 **keep-only** —— 只留清单内的工具可见 |

**子代理**的合成顺序：`baseline_deny` ∪ `pending` → 减去（`preset_allow[preset]` ∪ `preset_extra_allow[preset]`）→ 并上 `preset_extra_deny[preset]`。

> ★ **没有「挂了 `role-briefs` 就自动 keep-only」这条规则**。早期版本（v0.7.1）确实由引导模块
> 把 `preset_allow[brief]` 当 keep-only 施加，但 **v0.14.5 已删除**：那份 restriction 写在
> preset 的 **generation 层**（该 preset 下所有会话共享），且用**无参 view()** 取工具集
> （只有全局层）⇒ router 可见面恒定塌成 6 件，主派单通道 `subagent` 一次都没露面。
> 现在插件**只注入提示引导**，**裁剪权威一律在 host 侧**。
> 子代理想要 keep-only 面，走**组装面**（`dispatch_composed`），不走 preset 名单。

**主会话**：若命中正面清单则转 keep-only（且**不叠加** `main_deny`）；否则裁 `main_deny` ∪ `main_preset_extra_deny[preset]`。注意 `main_preset_allow` 未设时会**回落**到共用的 `preset_allow[preset]` 键 —— 而共用键在主会话路径上同样是 keep-only。插件在这种回落发生时会告警，你能在宿主日志里看到。只想豁免某岗位的子代理 ⇒ 写 `preset_extra_allow[preset]`：它永不参与回落，主会话不受影响。

`PROTECTED_MAIN`（18 件核心工具：文件读写、规划、用户交互类……）**可裁，但保存时提醒与说明并要求确认**：本次修订使它们对主会话新致不可见时（keep-only 路径 `main_preset_allow` 同样适用），保存前逐件说明「将失去的能力」，确认后才落盘（建议另开 preset 来禁用官方核心工具; 这是提示不是硬约束, 确认后仍可在原主会话禁用）；落盘后照裁，只 warn 提醒后果（会话可能瘫）并记台账 `blockedProtected`。设计取舍：工具面治理只如实执行用户选择并告知后果，不替用户做"手滑保护"决定（用户明确要求"所有工具都应能在 preset 中禁用"）。

**生效时机**：配置热读，但只对**之后创建或恢复**的 agent 生效 —— 运行中的会话保持出生时的工具面。

**首次安装**：闸门会按安装时已有的工具建档并标 `seen`，所以第一天不会拦任何东西（你配的禁用名单照常生效）。只有**之后**出现的工具（DSH 升级、新装插件）才进 `pending`。刚装好时 pending 列表为空是**预期状态**，不是闸门失效。

### 2. 新工具闸门（lock）

运行时首次见到的工具名记为 `pending`。`autoDenyNew` 开着（默认）时，pending 名字对子代理禁用，等你裁决。

```
pending  →  对子代理禁用，等待裁决
seen     →  已裁决（放行或禁用），保持原状
forced   →  由 preset 注册，restrict() 够不着 —— 面板里灰显
```

失效条目**永不清理**：你禁掉的插件若再装回来，闸门还记得，策略即刻复效。

**按作用域裁决。** 一件待裁决的新工具可以只放行或只禁用给「层级 × 范围」中的一格 —— 主会话 / 子代 × 全局 / 某个 preset。你只选格子，落键由插件按该 preset 的制式决定（名单制 preset 的主会话放行写 `main_preset_allow[preset]`，该 preset 仍在回落时先拆分；子代 × 某 preset 的放行一律写 `preset_extra_allow[preset]`）。裁决写进配置名单键（配置仍是唯一事实源），lock 条目只追加一条凭据（`rulings`）。除所选格子外，每个角色的有效面逐件不变（落盘前复算，不纯即拒）。通道：面板「⚖ 按作用域裁决」，或 `scripts/config-revise.mjs rule`（`--tool`、`--action allow|deny`、`--scope main|child`、`--preset`，另须 `--auth` 与 `--session`）。详见 [docs/config-revision-guide.md](docs/config-revision-guide.md) 第 6 节。

### 3. preset 访问控制

你可以禁止某些 preset 被用作子代。子代仍会被 spawn（拦截发生在创建**之后**，会短暂占一个名额），随后被限制到最小回报面（`note_search`、`send_message`），并在台账记 `preset-denied` 事件。这是 **fail-closed**：裁剪失败则一件工具都不给，绝不给全量。

> 已知限制：拦截发生在子代创建之后，所以 spawn 仍会占名额（入口前置校验是计划中的改进）；隐藏只作用于 `list_agent_presets` 工具，宿主 UI 的 preset 列表仍会显示。

> 注意命名撞车：`preset_deny` 管的是 **preset**，`preset_allow` / `preset_extra_deny` 管的是 **工具**。把 preset id 填进工具名单不会禁用该 preset。

### 4. 动态工具面组装（`dispatch_composed`）

除了挑 preset，你还可以按能力标签拼出一个面：

```js
dispatch_composed({
  prompt: "Extract the key findings from these papers and write them to findings.md",
  capabilities: ["literature"],       // 标签 allow 名单的并集
  tools: ["write"],                     // 额外名字, 合并进来
  description: "literature digest ×1"
})
```

子代创建时按 `capabilities`/`tools` 并集裁剪继承层，未知名会被丢弃。该机制不是执行沙箱：自有层工具不受 `restrict` 管辖（composed 子代另有 `ownAllow` 白名单守卫），组装异常按最小面收口，续派仅在派发后 60 秒内保持同一 allow（过期后工具面可能变化）。关键权限仍须由宿主审批、基线名单与上下文治理共同约束。配置里的 `capabilities` 一旦非空，就**整体替换**内置标签表。若某标签的 allow 名单里含 `dispatch_composed`，该子代还能**再派一级**；内置的 `reader-lead` 与 `literature-lead` 就是这样。**没有 `-lead` 后缀解析机制** —— "lead" 只是标签工具表的一个属性。

**并行派单。** 传 `tasks[]` 可一次派出多个彼此独立的子代 —— 各自有自己的 prompt 与自己的工具面，互不等待：

```js
dispatch_composed({
  tasks: [
    { prompt: "读论文 A 并总结要点", capabilities: ["reader"], description: "论文A" },
    { prompt: "读论文 B 并总结要点", capabilities: ["reader"], description: "论文B" },
    { prompt: "从参考文献里抽出全部 DOI", capabilities: ["literature"], description: "DOI" },
  ]
})
```

**默认异步。** 调用**立即返回**各子代理的 id；每个子代理跑完后，结果由宿主作为一条消息投递给本会话 —— 与宿主原生 `subagent` 工具同范式。若需要当场拿到结果再继续，传 `wait: true`（会等到全部完成，期间本工具阻塞；`count` 等于你请求的条数，派发失败的子代会以 `{label, error}` 项出现在回执里并置 `ok: false`，不会被吞掉）。

**续派不换面 —— 但有期限。** 给已跑完的子代续派任务时，宿主会冷恢复并重新物化它；只要它的预挂 allow 名单仍在有效期内（自派发起 60 秒，认领不续期），闸门重新施加的就是**同一份** allow 名单，而不是落回通用 deny 名单。过了这个窗口，重新物化的子代改由常规 deny 名单裁剪，工具面可能不同。

完整规则 —— 校验、组装、两种回执形状、台账字段、自定义标签与 MCP 接入 —— 只在一处维护：**[docs/composed-dispatch.md](docs/composed-dispatch.md)**。

### 5. 角色化引导（`role-briefs`）

不再让子代背全量全局引导：改为每个岗位一份紧凑引导 —— 共用的 `_common.md` + 岗位专属文件，以系统提示段注入（因此可用 `provenance_audit` 按字节精确归因）。预算目标：每个子代 ≤3 KB。引导文件缺失是分级降级：只缺岗位文件时，共用的 `_common.md` 段照常注入，并记一条告警与台账事件 `role-brief-missing`（`reason: role-missing`）；两份都缺时，该 agent 才完全没有岗位引导。

### 6. 提示段遮蔽（`prompt-slim`）

preset 可以在内部注册同名的空段，遮蔽全局提示里的同名段 —— 宿主的作用域遮蔽机制会把它们整体丢弃。没有定时任务工具的子代，不必读定时任务纪律。

### 7. 可视化面板（11 个 Tab）

设置 → 子代理工具面。顶栏标题右侧有**版本徽标**（v0.16.8 起）：同时给出客户端版（面板 UI）与宿主版（裁剪/闸门/台账在跑的那份）；「宿主待重启」判据是宿主侧代码指纹 `code_stale`（盘上代码比运行中的新）＋ 面板所需宿主接口能力位 `client_apis` 缺失（两个正交条件，见 docs/release-state-machine.md §4）；版本号只作展示、不参与判据。改 client.js 刷新浏览器即生效；host 侧代码变了（指纹变）才提示重启 DSH。

| Tab | 作用 |
|---|---|
| 🏠 插件总览 | **只读**：一张「能力面 → 改哪个键 / 文件 → 走哪份规范 → 生效时点」静态表（与本节同口径），页顶「复制修订委托提示词」按钮把一段自包含的修订委托模板写进剪贴板（新开会话粘贴即可；流程见 [docs/config-revision-guide.md](docs/config-revision-guide.md)；模板的流程行指定 `plan --draft-out` 把草稿落盘、`preview_gate` 用 `draftPath` 读回这份草稿） |
| 📋 全局工具面 | 三个一级区：**已禁用清单(子代理禁用)** / **已禁用清单(主会话禁用)** / **🟢 运行时工具面(常用件 + 未裁决)**——v0.16.11 起后两者合并为**单一常驻区**（常用件小节逐件用途+两层勾选在上；未裁决小节来源筛选+逐件解读+批量裁决提示词在下）。取消禁用的件落回本区恒可见，勾选⇒进上方禁用清单，进出有迹可循、不再凭空消失。两禁用层各占一区（兜底组各收本层的件⇒不重复渲染）；顶部一行总览给出「两层都禁 / 仅子代理禁 / 仅主会话禁」重叠分解。另含 main_deny 批量编辑区 |
| 🧭 主会话与访问 | 哪些 preset 可被派单为子代；另含主会话按角色禁用。均为一级折叠区，各带**生效逻辑**说明（何时判定/名单如何叠加/fail-closed 兜底/作用域）。v0.16.11 起按角色区内新增 **main_preset_allow 逐件勾选正面清单编辑器**（keep-only：勾选=保留该件；启用以当前生效面为起点(或恢复上次选择, 跨开关记忆)；停用=记住选择并 delete 键回回落；可清空从零只勾少数几件；警示未勾选一律裁含核心能力、空清单[]=裁掉全部）。裸 JSON 保留作高级回退。v0.16.11 并修 splitAllow client 接线（拆分按钮曾抛"未知 op"） |
| 👥 子代理按角色 | 每个岗位的最终禁用面，以及原始名单编辑器。会同时改动同名主会话的勾选带「⚠跨层」徽标 —— 只想豁免该岗位的子代理，写 `preset_extra_allow[preset]`（待裁决的新工具走「⚖ 按作用域裁决」，落键同样是它） |
| 🧪 能力标签 | `dispatch_composed` 用的 标签 → allow 名单 表。**缺省标签表随插件发布**（别人装上就有，无需手工配置）；决策面目录**自动生成并落盘**（面板刷新即重生成 ⇒ 热生效），只注入决策面角色 |
| 📝 工具说明 | 逐件用途说明台账：已标注多少件、多少件达标、以及**待标注队列**（可就地补写） |
| 📊 调用频率 | 按工具、按 preset 的调用量，以及最近 40 个会话的逐会话明细（更早的会话自动移出列表） |
| 📜 裁剪台账 | 每次 agent 创建一行；治理事件（lock 损坏、配置损坏、闸门错误、引导缺失）为红行 |
| 🚦 闸门与发现 | 待裁决项（每件工具四个动作），每个失效名单条目的逐条原因，以及「⚖ 按作用域裁决」展开区：把一件待裁决工具放行 / 禁用给某一层 × 某个范围（放行须确认；写配置名单键、lock 条目留凭据；已裁决的件带「⚖ 已裁决」徽标） |
| 🔍 生效面预览 | **只读观察**（不可勾选）：选定 preset，按已保存配置复算所有治理逻辑后的最终工具面，逐件 √=可见 / ×=被裁，双列=主会话(手开该 preset 的 depth0)/子会话(被派单 subagent)；悬停 √/× 看归因。页头给「可见 N / 在册 M」，经作用域裁决放行的件带「⚖ 已裁决」徽标。host previewFace 纯只读仿真，复用执法权威函数，与裁剪逻辑一致性探针对账 |
| ✏️ 文案覆盖 | **只读**（无输入框、无按钮）：列出经配置键 `tool_text_override` 覆盖了说明文本的工具——覆盖了哪些字段、被替换文本的原 → 新字节数、整个工具 schema 的前 → 后字节数，每行可展开原文 / 覆盖文对照与 `_note`。头部给出组装包装状态、经包装的组装次数（实际改写次数）与生效中的 agent 数；配置问题以告警列出。只替换**发给模型的** description 文本，不改任何结构字段；只对之后创建的 agent 生效。修改由 agent 按 `docs/tool-text-override.md` 操作 |

### 8. 只读诊断（`explain_gate`）

`explain_gate` 是**会话内 agent 调用的工具**，不是命令行命令。它解释**当前** agent 的工具面，以及每一处裁剪的原因，且不改动任何状态：

```
[explain_gate] 可见 99/116 | 裁 17 件
  按归因汇总:
    · main_deny(主会话显式名单) — 17 件
  逐件明细:
  ✂ generate_image — main_deny(主会话显式名单)
  ✂ mcp__codex__codex — main_deny(主会话显式名单)
```

输出分两层：**按归因汇总**（件数永不截断 —— 这才是「缺了什么」的完整答案）+ **逐件明细**（上限 200 行；超出会显式声明还剩多少件，而不是报大数只列小份）。

（每行点名负责该次裁剪的名单。原因是**按作用域互斥**的：**主会话**只会报 `main_deny`；**子代理**报 `baseline_deny` / `preset_extra_deny` / `preset_allow 豁免集外` / `lock pending`。由**宿主或上游插件**（而非 dtg）裁掉的件报 `host-restrict`（例：`dsh-timeline` 让位给 `timeline_*` 而裁掉 `todo_write`）。让会话里的 agent 调它，或在工具调用轮次里调用。上面的数字仅作示例，实际取决于你自己的名单。）

---

### 9. 逐件用途说明（`describe_tools`）

每件受治理的工具都有一句「它是干什么的」，随工具被发现而**自动维护**：

| 环节 | 规则 |
|---|---|
| **发现即初标** | 工具被运行时发现时（与闸门同一发现点），自动从其 `definition.description` 抽首句 ⇒ 立刻有说明 |
| **存储层留全** | 台账保存**完整**说明，不截断；短摘要只在**面板显示层**派生，且**不回写**台账 |
| **人工优先** | 面板里人工补写的说明**永不被自动初标覆盖**；清空则回落自动 |
| **质量闸** | 非空 / ≥12 字节 / **相对工具名有信息增益**（说明里含有工具名之外的实词）⇒ 不达闸的进「待标注」队列 |
| **模型侧查询** | `describe_tools` 按需返回**完整**说明 —— `names` 问指定工具，`keyword` 按用途找工具，都不给则列全库说明（每件带 visible 标注是否在当前工具面内）。**不进系统提示** ⇒ 不用时零成本 |

> **为什么留全不截短**：把说明截成「名称配词」恰好毁掉区分工具的那个维度 ——
> 真实会话实测：98 件里 93 件被截断、累计丢 31,297 字节，丢掉的正是各说明的**区分部分**。
> 说明一短，不只是省 token，而是抑制工具可用性与分配精度。

台账是**全库**的（「可见」只作标注），所以编排面能查到面外工具的完整说明。

### 10. 能力标签目录（决策面不需要 schema）

router 需要知道的是「**能派哪些能力、每个能干什么**」，而不是几十份工具 schema。
插件因此维护一份紧凑目录（`profiles/<profile>/capability-catalog.txt`）。内置标签表下它的内容是：

```
# 能力标签目录(部署期静态; 组装面 = 标签并集, 单件可作补丁)
# 组装 = dispatch_composed(capabilities=[标签]); 标签即整面, 不用写工具名
- literature(8 件): 文献检索面(出厂部分: web 检索 + 网页抓取 + 文件读; 学术库 MCP 需在 config.capabilities 自行接入)
- reader(9 件): 网页与文件轻读(只读面, 不写不派)
- reader-lead(10 件): 轻读面 + 可再派一级(带队长)
- literature-lead(9 件): 文献检索面(出厂部分, 学术库 MCP 需自行接入) + 可再派一级(带队长)
- docs(11 件): 文档作业最小面: 读写编辑 + 检索 + shell(含 draw.io 导出) + 看图自检
```

作者机器上用自定义的九标签表实测过一次：主会话背着 **87,947 字节**工具定义（description 40,811 + parameter 47,136）；
router 面背 **21,029 字节**且只知道 19 个工具**名字** —— 对这些工具能干什一概不知。
那份目录用 **753 字节**覆盖同样的信息面；上面这份内置目录更小。

目录在插件加载时与每次面板保存后重新生成，注入决策面角色的岗位引导（当前注入白名单**只含 `cordis-router`**
一个角色）—— 因为会话内动态换面是亏本的
（实测 cacheR 中位 86.3%，盈亏平衡约 16 轮，而目录每会话重发中位数仅 4 次）。

### 11. 上下文控制面（`section:` / `context:` / 自有层工具，v0.17.0）

工具之外，还有三类内容**每个 agent 每次请求都带**，此前 `tools.restrict` 管不到。v0.17.0 起用同一套名单一并治理：

| 对象 | 例子 | 名单里怎么写 | 处置 |
|---|---|---|---|
| 系统提示静态段 | `computer-use:dsh-cua`（12,782 字节/次） | `section:computer-use:dsh-cua` | 改写为**作废形态**：新 agent / 新会话里整段不出现；已有会话追加一条作废声明（沙箱实测 170 字节） |
| 动态上下文（每步重渲染） | `skill-supply-update-notice` | `context:skill-supply-update-notice` | 直接过滤；标了 `required` 的不裁并告警 |
| agent 自有层工具 | `cua_run_code`（注册在 agent 自己的作用域，`restrict` 豁免且点名即抛错） | 直接写工具名 `cua_run_code` | 定义不下发给模型 + 调用被 guard 拒 |

- **不新增配置键**：前缀条目写进现有五张名单（`main_deny` 管主会话、`baseline_deny` 管全部子代理、`*_extra_deny` / `preset_rules.deny` 按角色）。面板「全局工具面 → 上下文治理」按字节列出运行时观测到的段 / 上下文 / 自有层工具，主会话与子代理两层勾选。**v0.18.0 —— 像工具一样按角色差异化：** 两个角色页（子代理角色在「子代理按角色」，主会话角色在「主会话与访问」）各有一张「上下文治理(本角色)」表，勾选语义与工具表相同 —— 勾选写进该角色现有的名单（子代理侧 `preset_extra_deny` / `preset_allow` / `preset_rules.deny`；主会话侧 `main_preset_extra_deny`，该角色启用正面清单时只认 `preset_rules.deny`）；全局治理区每行标「角色例外」（最终状态与全局不同的角色）。宿主本来就是拿该角色的整份负面名单派生上下文规则的，本版宿主只有五处改动：①角色名单里手写成非数组的值此前会让子代裁剪抛错并整段放空（底线一起失效，只留一条 `gate-error` 台账），现在按空名单处理；②保存时保留显式的 `main_preset_extra_deny[角色] = []`（此前被丢弃，宿主重新回落共用名单，刚取消的条目会复活）；`main_preset_allow` 的空数组仍丢弃 —— 面板对它按**保存后语义**当作「未配置」（草稿期清空有单独警示；宿主运行时若手写成 `[]` 则按「裁掉全部」执法）；③keep-only 正面清单为空、或清单里的工具此刻都没注册时，宿主此前**一件不裁**（继承层全可见 = fail-open，与「名单即全部」相反），现在照常 `restrict`（可裁集全裁，与组装面同义；探针 W6 + 沙箱 A8 实测），并在全裁时告警 + 记台账 `keep-only-empty`；④`preset_rules[角色]` 的 `deny` / `exempt` 写成 `null` 时，运行时与保存侧都当「未给」（此前运行时判非法、保存后又被悄悄修正）；⑤豁免集的减法按宿主裸名口径（手写带空白的 `section:x ` 此前放行落空，面板显示放行而宿主照裁）；全裁态另有告警 + 台账（并入③）。一条有意的保护，角色表与工具表同一套：同名主会话角色未显式配置正面清单时，`preset_allow[角色]` 同时是它的 keep-only 清单 —— 新建或删空该键的勾选先弹确认（文案写明会翻转什么；**整组开关按整组写后效果预判**，不逐成员判），只在键内增删工具名的勾选带「⚠跨层」徽标直接执行，只动带前缀条目的勾选不标不拦（主会话忽略它们）；加裁经回落会作用于同名主会话角色的行同样带「⚠跨层」并写明去向。会静默改变另一层的操作同样被锁定并说明（两层共用的显式禁用通道在每行标注）；宿主低于 0.18.0 时，「取消最后一条专属加裁而共用名单非空」也被锁定，因为旧宿主保存时会丢弃空专属键。每一行显示的都是宿主实际执法的状态 —— 由一个把面板与真宿主模块并排跑 29 组配置（含带空白的前缀条目、`null` 字段、非数组底线）、再过保存往返与 writer 端到端的差分探针验证（见 `docs/context-adjudication-guide.md`）。
- **v0.18.1 —— 折叠、分组、智能询问、即复制（只改面板，宿主不动）：** 两个角色页的「上下文治理(本角色)」块改为可折叠（默认收起，标题行常显计数）；全局区与角色页里的四张表（段 / 动态上下文 / 自有层工具 / 保护集）各自可独立折叠，折叠态跨页共享。表内按名字的**冒号前缀**分组（`tool:`、`mcp:`、`ui:`、`harness:` …，无前缀的排最后）；前缀是**语义类别而不是注入者** —— 面板如实这样写，不猜来源。每行有 🔍，每个分组与每张表有 🤖（每批 ≤ 8 条，整表取字节 Top 8；宿主不会裁的行不进批量）。点击即生成一段自包含的**裁决提示词** —— 面板已知信息（字节、观测次数、首见/最近、出现于哪些 agent、两层或本角色的当前状态与原因、耦合标记）、裁决通道（全局 `baseline_deny|main_deny|both|keep`，按角色 `deny|keep`）与回面板哪里勾选 —— 并**立即复制到剪贴板**（弹层仍显示；剪贴板不可用时自动全选弹层，按 Ctrl+C）。提示词里的硬规则：没读过正文不转述；只凭名字 + 字节的建议置信度 ≤ 0.4 并在机读的 `VERDICT … | 依据:` 槽位标「推断」；provenance 不可用就写 `need-info`。工具侧所有 🔍 / 🤖 按钮同样点击即复制。规格与一轮审查处置见 `docs/context-adjudication-guide.md`。
- **v0.18.6 —— 修子代面归因误判：** 「不在角色豁免集内」（原写「不在正面清单」）那一档对**任何**不可见件都成立，且**排在 `host-restrict` 兜底档之前** ⇒ 宿主裁的件（非 dtg 所为）一律被记到 dtg 头上。生产实测（真 cua-deep 域会话）：`timeline_tree/tasks/pull/read/reply` 不可见且归因落在该档，但 dtg 的四张名单（baseline_deny / preset_extra_deny / pending / preset_rules.deny）**一件都没裁它们** —— 真正裁的是**宿主 `dsh-timeline`**（`tools.restrict({ deny: planningTools })`，让位给 `timeline_*`）。该档现在只对 **dtg 自己裁的件**（落在 `dtgOwnCut` 里）成立，其余落到 `host-restrict`。文案一并更正：子代侧 `preset_allow` 的真实语义是**豁免**（`deny = (base ∪ pending ∪ extra) ∖ allow` 里的减法），不是正面清单 ⇒ 「正面清单」→「豁免集」。新增探针 `scripts/probe-subagent-attr.mjs`（18/0：静态判据 + 变异通道 + 抽真源码求值五个场景）；既有 `probe-explain-preset-attr.mjs`（从真宿主源码抽链）适配新判据并补反向断言（13/0）。宿主只改归因链与文案，**裁剪执法行为不变**；client 仅版本常量。
- **v0.18.4 —— `explain_gate` 补 `host-restrict` 归因档：** 本机已注册、却在本会话不可见的工具，此前一律报 `dtg-unknown`（= 报告缺失，文档口径视为缺陷信号），现在报 `host-restrict(宿主/上游插件裁剪·非 dtg 通道)` —— 这次裁剪来自宿主或上游插件，不是 dtg。生产实测样例：`todo_write` 被宿主 `dsh-timeline` 用 `tools.restrict({ deny: ['todo_write'] })` 遮蔽，让位给 `timeline_*`。**v0.18.5 修正了判据**：初版取宿主*全局*视角 `view(undefined).knownNames`，但 `todo_write` 注册在**祖先 scope 层**（宿主 `tool-todo` 是 preset 级插件），全局视角里没有它 ⇒ 该档永不触发，生产 canary 实测红。判据改为「**不是 dtg 裁的**」：宿主按执法分支复算 dtg 自己裁掉的集合（`dtgOwnCut`），只把落在该集合**之外**却仍不可见的件报 `host-restrict`；同时修两处口径（角色加裁按宿主回落口径取值；keep-only 模式不再报 `main_deny`——该模式下 main_deny 并不叠加）。新增探针 `scripts/probe-host-restrict-scope.mjs`（真 ToolsService + 生产同形的祖先 scope 拓扑 + 变异通道自证）。宿主只改归因链，裁剪执法行为不变；client 仅版本常量。
- **v0.18.2 —— `docs` 标签、裁决向导、治理流程图：** ① 新增内置能力标签 `docs`：文档子代理的最小面 —— `read` / `write` / `edit` + `glob` / `grep` + `shell`（含 draw.io CLI 导出）+ `read_image`（看图自检导出结果），另带 `working_directory`、`todo_write`、`describe_tools`、`explain_gate`；**不含派单权**。⚠ 面含 `shell`（可执行任意命令）与 `write` / `edit`（可写任意路径）—— **不是只读面**；keep-only 只裁「哪些工具可见」，不提供执行边界。另外：**allow 载荷件数 ≠ 实际可见件数**，两者不是包含关系 —— 清单里某件工具本机无定义时会被**丢弃**（composed 补挂日志：「弃(面外)」），而注册在 agent 自有层的工具（如 `cua_run_code`）**不在清单里也裁不掉**、会泄漏可见。生产实测（allow 载荷 10 件）：可见 10 件 = 9 件清单内 + 1 件自有层泄漏，清单里的 `todo_write` 因本机无定义而不可见。它只是内置表里的一个普通条目：配置里已定义 `capabilities` 的部署会整体覆盖内置表，需自行补 `docs`。② `docs/context-adjudication-guide.md`：拿到面板刚复制的裁决提示词之后怎么做 —— 七步闭环（读提示词 → `provenance_audit` → 找到并读注入源正文 → 四问 → 逐条给四槽位的 `VERDICT` → 回面板 / 名单通道 → **用户确认后**才写 → `explain_gate` 验证）。**agent 只给建议清单，不替用户改运行位配置。**③ `docs/context-gate-flow(.zh).svg`：上下文治理流程图（治理对象三类 → 名单通道 → 执法 → 面板解读即复制闭环 → 观测验证），附 draw.io 源文件与 PNG 导出。④ 路线图修订：起跑线定位声明、R9 标注已验范围、新增 R18（极简分工子代理）。另在 [agent-faq](docs/agent-faq.md) 增 Q9（上下文治理怎么管）。宿主只改两张常量表（标签表 + 语义表），执法行为不变；client 仅版本常量。
- 名字从哪来：`provenance_audit`（段与上下文的名字和字节）或面板清单；`explain_gate` 报当前 agent **实际生效**的规则与最近一次组装的处置。
- **0.17.0 不预置任何上下文/自有层规则** —— 升级后模型可见载荷与 0.16.15 逐字节一致（已把已提交版与本版同场景对跑验证：系统提示与工具定义的全文哈希相同），由你按需勾选。
- **省字节发生在新建的 agent / 会话**（子代理每次都是新建，正是主战场）：对已经提交过该段的存量会话，原文仍在历史里，作废只撤销其效力，字节要到压缩重建后才真正降下来。
- 守卫：核心保护集（`harness:identity` / `deployment:persona-*` / `working-directory:current` / `approval:policy` / `sandbox:policy` / `subagent:identity`）任何名单都裁不了（面板保存拒绝 + 台账）；`mcp__` 件仍走原通道；规则对**之后创建/恢复**的 agent 生效（已有会话在下次恢复时生效）。
- 自有层工具治理靠包装宿主的 `ToolsService.prototype.definitions`（只影响发给模型的定义，不碰执行路径）—— 这是对官方服务打补丁，启动自检不过就**降级**（DEGRADED + fatal 台账 + 面板降级条；段/上下文过滤不受影响），绝不静默失效。若包装正被**另一个存活实例**持有（同时加载了两个实例），本实例**让渡**而不争抢：只记一条 warn 级台账（`context-gate-held`，按原因去重）、不写 DEGRADED 文件，面板如实说明（`wrapKind: "held"` —— 定义隐藏由对方实例负责，调用仍被 guard 拒；对方卸载后自动接管）。
- **已知未验证 —— 依赖之前请先读**：真实子代理（depth > 0）的段作废目前由源码级探针 + 沙箱真实宿主的主会话实跑覆盖，还没有用真实子代理实跑过；与 `prompt-slim` 并存、压缩重建路径、提示缓存表现均未实测。不重启进程而禁用再启用插件时：**工具裁剪（restrict / guard）**挂在 agent 作用域上，重载不影响、不重挂，已存活 agent 要等下一次 `agent/created` 才恢复（既有行为）；**上下文规则**（段作废 / 自有层规则 / 补挂豁免）则由新实例按登记的原始入参重算（台账 `context-rule-regate`，重载自愈，不读新配置）；生产的常规路径是进程重启，会话恢复时重新物化，不受影响。另外，作废是**软撤回**：对尚未提交过该段的会话是整段硬移除，对已有历史则是靠模型遵守的一句声明 —— 不是把历史里已有的文字硬删掉。

---

## 安装

**推荐 —— 交给宿主做。** 在任何一个带 `plugin_manager` 工具的 DSH 会话里：

```
plugin_manager(action="install_bundle", target="dsh-depth-tool-gate")
```

`install_bundle` 一步同时完成「装包到当前 profile」与「登记 bundle」。先读结果里的 `application` 字段，再决定下一步：

| `application` | 含义 | 你要做的 |
|---|---|---|
| `applied` | 已装、已登记，且已生效 | 无 —— 不用重启 |
| `restart-required` | 已保存但尚未生效（`restartReason` 说明原因） | 重启 DSH，然后验证 |
| `failed` | 什么都没变（`error.code` 加一条 `nextStep`） | 按 `nextStep` 处理；`already-installed` 表示包已在 —— 原地改过文件要重载时，对 `list_plugins` 里它的条目调 `set_plugin` 并给 `enabled: true` |
| `cancelled` | 安装被取消，文件已还原 | 什么都没变；可重试 |
| `overridden` | 已保存，但被更高优先级的层（如 agent preset）覆盖 | 未生效 —— 告知用户 |

**没有 `plugin_manager`** 时用官方 CLI：`dsh plugin --profile <name> add dsh-depth-tool-gate`。

**手动装（兜底）。** 四步：

**第 1 步 —— 把包装进你的 DSH profile**（在 profile 目录里执行，例如 `~/.dsh/profiles/web`，这样依赖会落到该 profile 的 `package.json`）：

```bash
cd ~/.dsh/profiles/web        # 你的 profile 目录
npm i dsh-depth-tool-gate
```

**第 2 步 —— 注册 bundle。** 编辑**同一个** profile 的 `package.json`：把 `"dsh-depth-tool-gate"` 加到 `dsh.profile.bundles` 数组的**末尾** —— 追加而不是替换。保留你已有的条目：数组是整体覆盖的，用一份短列表贴上去会把原有的清掉。

```jsonc
{
  "dependencies": {
    "dsh-depth-tool-gate": "^0.21.0"
  },
  "dsh": {
    "profile": {
      "bundles": [
        "@deepseek-ai/dsh-base",
        "@deepseek-ai/dsh-web-app",
        "dsh-depth-tool-gate"        // ← 追加, 不要整个替换
      ]
    }
  }
}
```

**第 3 步 —— 重启 DSH**（手动改动要等宿主重新启动才生效），然后打开 **设置 → 子代理工具面**（插件面板，Tab 名为中文）。若设置里找不到该面板 = bundle 没加载 —— 检查是否装在**本** profile、包名是否拼写一致（须精确为 `dsh-depth-tool-gate`）。

**第 4 步 —— 验证。** 让 agent 调 `explain_gate`；它应返回可见数与被裁的工具，每件带原因。

**首装与升级的差别。** 新装用户首次启动后，主会话治理默认是**开**的：插件首启落盘的默认配置不带 `main_gate` 键（有配置文件即治理主会话）。不想治理主会话时，在插件面板把 **主会话治理总开关** 选 **关** 并保存。升级用户原样保留：新缺省只影响全新安装；插件不会改写已存在的配置文件，没有 `main_gate` 键的配置行为与之前一致（主会话照旧受治理）。

### 让 agent 代装（可复制粘贴的提示词）

不想手动装的话，把下面这段提示词贴进任何一个 DSH 会话。会话带 `plugin_manager` 时它走 `plugin_manager`，没有才退到 CLI，再没有才退到手动步骤；任何重启之前都会停下让你先看改动：

```
帮我安装 DSH 插件 dsh-depth-tool-gate。

严格按这几步做，不要多做：
1. 你若带有 plugin_manager 工具，就调用
   plugin_manager(action="install_bundle", target="dsh-depth-tool-gate")
   把返回的 `application` 字段原样报给我，然后停下。applied 表示已生效；
   restart-required 表示我自己重启 DSH；其余情况把 nextStep 告诉我并停下。
2. 没有 plugin_manager 时，先确定我当前活跃的 DSH profile（即 package.json
   里含 dsh.profile.bundles 的那个；不要想当然地当成 ~/.dsh/profiles/web），
   用官方 CLI 安装：
   dsh plugin --profile <我的 profile> add dsh-depth-tool-gate
3. 只有连这个 CLI 也没有时：在我活跃的 profile 目录下执行
   `npm i dsh-depth-tool-gate`，再把 "dsh-depth-tool-gate" **追加**到该 profile
   package.json 里现有 dsh.profile.bundles 数组的**末尾**。已有条目一条都不能少
   —— 是追加，不是整个替换。把 package.json 的改动展示给我，然后停下。

不要自己重启 DSH —— 我自己来。不要改任何其它文件。
生效之后我会让你调 explain_gate 来验证。
```

> **为什么强调「追加而不是替换」**：`dsh.profile.bundles` 是整体替换语义 —— 用一份更短的
> 列表覆盖它，profile 就会少装 `@deepseek-ai/dsh-base`，harness 直接起不来。
> 这是 profile 安装最常见的翻车方式。

### 前置条件

- **DSH `>=0.2.2-rc.1 <0.5.0-0`**（依赖宿主四条内部语义：`tools.restrict()` / `tools.view()` 存在且对未知名 fail-loud——0.2.3-alpha.3 起宿主原生 `tools.view()` 已移除，由插件启动时装的等价兼容 view 提供、语义同款，见 [docs/compatibility.md](docs/compatibility.md)；`view()` 收 scope key、own 层豁免 restrictions、限制取交集；另用 `createScope()`，只传 ctx 与 key 两个参数）
- **版本闸（`engines.dsh`）**——manifest 声明 `"dsh": ">=0.2.2-rc.1 <0.5.0-0"`（上界 v0.21.0 放宽至 `<0.5.0-0`，v0.20.2 曾放宽至 `<0.4.0-0`；0.16.15 之后首版原为 `<0.3.0-0`）：DSH 在 0.3.x / 0.4.x 线内升级（含 prerelease）闸放行（0.3.0-rc.1 / 0.4.0-rc.1 已生产实测）；跨入 0.5.x 在安装/boot 时 fail-loud 拦截，须插件复核并发新版（或授予精确版本豁免）。闸语义、兼容矩阵与升级纪律见 [docs/compatibility.md](docs/compatibility.md)。
- **Node ≥ 24.9.0**（与宿主一致）
- 两个 peer 包由宿主提供（`@deepseek-ai/dsh-scope`、`@deepseek-ai/dsh-typert-protocol`）。它们声明为 optional peer；**自 v0.14.0 起插件改为运行时解析而非静态 import** —— 经 `profileContext.installAnchor` 向宿主要它自己那一份，保证插件侧与宿主侧是**同一实例**（两份实例会让 `dsh-scope` 拿到两个不同的 scope 标签，静默破坏 `tools.restrict()`）。**无需自行安装**。若确实拿不到宿主那份，插件不会假装自己在治理：日志记 `peer-missing`、面板标注降级并给出原因、台账留痕。

---

## 配置

`$DSH_HOME/profiles/<profile>/depth-tool-gate.config.json` —— 热读，面板保存时重写。

文件必须是**严格 JSON**（无注释、无 `…` 占位）。下面的块只为阅读方便加了标注；面板会替你写出合法文件：

```jsonc
{
  "enabled": true,
  "autoDenyNew": true,                // 拦后来出现的工具名, 直到裁决
  "baseline_deny": ["tool_name", "section:computer-use:dsh-cua"],  // 所有子代理的地板; section:/context: 前缀 = 裁段/上下文(见 §11)
  "preset_allow": { "my-role": ["tool_name"] },        // 按岗位从地板豁免
  "preset_extra_allow": { "my-role": ["tool_name"] },  // 子代专属豁免，按岗位；主会话路径永不读它
  "preset_extra_deny": { "my-role": ["tool_name"] },  // 按岗位额外禁用
  "main_deny": ["tool_name", "cua_run_code"],          // 仅主会话; 自有层工具直接写工具名(定义不可见+调用被拒)
  "main_preset_allow": { "my-preset": ["tool_name"] },        // keep-only, 主会话
  "main_preset_extra_deny": { "my-preset": ["tool_name"] },  // 额外禁用, 主会话
  "preset_deny": ["some-preset"],     // 该 preset 不得被用作子代
  "preset_supplement": ["some-preset"],  // 为外送会话补挂该 preset 的工具
  "main_gate": true,                   // true = 主会话也治理(缺省; 新装首启不写该键); false = 只治理子代理; 不写该键 = 主会话受治理
  "create_goal_shadow_presets": [],    // 其主会话(depth 0)面内没有 create_goal 时可挂一件 create_goal 的 preset; 空 = 关闭
  "capabilities": { "my-tag": ["tool_name"] },  // dispatch_composed 用的标签; 非空即整体替换内置标签表
  "tool_text_override": { "_note": "表级说明(可选)", "<工具名>": { "description": "<整段替换工具说明>" } }  // 工具文案覆盖: 只换发给模型的 description 文本, 不改结构、不改可见性(见 docs/tool-text-override.md)
}
```

**修改方式**：配置文件是策略期望状态的**唯一可编辑事实源**。修订走 **[《配置修订规范》](docs/config-revision-guide.md)** —— 用户当轮明示授权 → agent 用只读工具 `preview_gate` 做写前仿真（各角色有效面增删、保护命中、档位）→ `scripts/config-revise.mjs plan` / `apply` 写入（只改点名的键、自动备份、修订账本、保护检查；`plan --draft-out <文件>` 把仿真草稿落盘，供 `preview_gate` 用 `draftPath` 读回）。待裁决新工具的「只给某一层 × 某个范围」放行 / 禁用走作用域裁决通道（面板「⚖ 按作用域裁决」或 `config-revise.mjs rule`），不手写进 allow 类键。面板保存用于观察与临时调整，**留痕**：先预览再确认、带并发检测（配置被其它窗口或 agent 改过即拒存 `config-changed`）、落盘前自动备份、记台账 `config-saved`。两级保护：dtg 自注册工具（`explain_gate` / `describe_tools` / `dispatch_composed` / `list_agent_presets` / `preview_gate`）对无 keep-only 清单的主会话不可裁（保存拒存 + 运行时剔除）；官方核心工具（`PROTECTED_MAIN` 18 件）可裁，但本次修订使它们新致不可见时须逐件确认（建议另开 preset 来禁用官方核心工具）。

要点：

- 名单里以 `section:` / `context:` 开头的条目裁的不是工具，而是系统提示段 / 动态上下文（见上面 §11）；不带前缀但属于 agent 自有层的工具名（如 `cua_run_code`）照常写工具名即可。前缀条目在 keep-only 正面清单（`main_preset_allow` / 回落的 `preset_allow` / `preset_rules.allow`）里是**显式保留**（v0.20.1 起；此前不支持、被忽略）：负面名单（`main_deny` / 角色加裁）里的同名条目不再作废它，记台账 `context-rule-keep`；`preset_rules[p].deny` 点名的仍裁。想连工具带配套段一起保留的角色（如手开的 `cua-deep`），把段 / 上下文与工具名一起写进正面清单。
- `preset_supplement` 是为这类 preset 准备的：它们的会话经由**不挂该 preset 自身行**的通道派发（例如平铺的同伴会话）。对这些 preset，其 `preset_allow` 名单会被当作缺件补挂回来。不确定就别填。
- `capabilities` 在**存在且非空**时**替换**内置标签表（空对象则回落内置表）。内置标签：

  | 标签 | 工具件数 | 其中 MCP 件 |
  |---|---|---|
  | `literature` | 8 件 | 0 |
  | `reader` | 9 件 | 0 |
  | `reader-lead` | 10 件 | 0 |
  | `literature-lead` | 9 件 | 0 |
  | `docs` | 11 件 | 0 |

  内置表不是上限：配置里一旦写了非空的 `capabilities`，你的表就整体替换它，内置表不再被读取 —— 想保留的内置标签要在自己的表里重新写一遍。生产 profile 常用更宽的表（另加 `orchestrator` / `bio` / `web-report` / `router`）；在全新安装下这四个名字是未知标签。标签表、派发与回执的完整规则见 [docs/composed-dispatch.md](docs/composed-dispatch.md)。

  **所有**标签都带 `describe_tools`（只读查询每件受治理工具的一句用途说明）⇒ 组装出来的 agent 能在调用前先确认「这件到底能干什么」—— **编排面**（`router` / `orchestrator`）也不例外：看不到工具能干啥的派单方，无法可靠地编排工具，它需要与执行方同样的查证入口。

  **所有**标签也都带 `explain_gate`（只读诊断：报告哪些工具被裁、被哪条规则裁）⇒ 这正是「缺工具先自查」这条铁律能被执行的前提：组装面是 **keep-only allow 名单**，面外一律不可见 ⇒ 标签里没有 `explain_gate` 时，组装出来的 agent 只能回一句「没有这个工具」—— **缺了归因**，主会话无法定位。它是只读工具（**受自身工具硬保护**：无 keep-only 清单的主会话裁不掉它）且不在底线清单里 ⇒ 带上它零治理风险。

  内置标签不点名任何 MCP 工具：`literature` 就是出厂的 web 检索加文件读。要接 MCP server（学术库、OCR 等）就自己定义标签 —— 工具名形如 `mcp__<server>__<tool>`。名字在当前环境不存在时，组装子代工具面那一刻会被丢掉并写一条告警日志，其余工具照常生效，派单本身不会失败；但极端情况下子代的面可能是空的。派发后让子代用 `describe_tools` 核对关键工具是否在面内，或查台账里的 `visibleAfter`。
- `baseline_deny` 底线上的名字不能组装进来：同样直接失败（见规范文档）。
- **未知**能力标签是**直接失败**：派单被拒并给出 `未知能力标签: <tag>` 与可用标签清单，不会静默回落。
- `tool_text_override` 缺省 / 空对象 / 仅 `_note` = 完全不介入；按工具名整段替换发给模型的 description 文本（结构字段一律忽略并告警），只对之后创建的 agent 生效。字段规则、撰写规则与复核档位见 [docs/tool-text-override.md](docs/tool-text-override.md)；面板对该键只读，修订走《配置修订规范》。
- `mcp_policy` 缺省 / 两个数组都空 = 完全不介入（零行为变化）。它是**全局硬策略**：按 server（`deny_servers`）或按单件（`deny_tools`）把 MCP 工具从**模型面**与**执行面**同时摘掉，**不受 preset 豁免集放行**；`hide_catalog` 连带作废 on-demand 目录段 `mcp:<server>:tools`。它补的是「`restrict` 裁不到**自有层**（on-demand 加载进来的件）」这个宿主缺口 —— 匹配分展开腿与前缀腿两腿，规则、验收判据与回滚见 [docs/tools-guard.md](docs/tools-guard.md)。

配套文件，都在 `$DSH_HOME` 下：

| 路径 | 作用 |
|---|---|
| `profiles/<profile>/depth-tool-gate.config.json` | 策略（上面） |
| `profiles/<profile>/depth-tool-gate.lock.json` | 新工具闸门状态 —— 由插件维护，勿手编；条目带作用域裁决通道写入的 `rulings` 凭据 |
| `profiles/<profile>/depth-tool-gate.revision-log.jsonl` | 修订账本 —— `scripts/config-revise.mjs` 追加写，一条 = 一次 agent 修订或回滚（授权原话、前后 hash、备份路径） |
| `profiles/<profile>/._backup/depth-tool-gate/` | 写前自动备份 —— 面板保存与修订脚本共用，文件名 `<yyyyMMdd-HHmmss>-<hash8>.config.json` |
| `profiles/<profile>/depth-tool-gate.usage.json` | 调用频率快照 |
| `logs/depth-tool-gate/audit.jsonl` | append-only 审计台账 |
| `logs/depth-tool-gate/spill/composed-reply-*.md` | 超过内联回执上限（65,536 字符）的 `dispatch_composed` 回执全文 —— agent 拿到路径后可自行读取 |
| `profiles/<profile>/capability-catalog.txt` | 能力标签目录（见 §10）—— 插件写入，供查阅 |
| `node_modules/dsh-depth-tool-gate/agents-briefs/` | `role-briefs` 读取的岗位引导 —— `_common.md` 加每个岗位一份 |

引导文件住在**已安装的包内**（`role-briefs.mjs` 旁边），不在你的 profile 里。要加自己的岗位，往那个 `agents-briefs/` 目录里丢一个 `<role>.md`，并在 preset 行用 `config: { brief: "<role>" }` 引用。两个坑：放在那里的文件位于 `node_modules` 下，**npm 升级会覆盖** —— 自己留副本、升级后补回；引导读不到**不致命**：插件记一条 `role-brief-missing` 台账事件后继续。只缺岗位文件时，共用的 `_common.md` 段照常注入；两份都缺，该 agent 才完全没有岗位引导 —— 若子代像是丢了指令，查台账。

### 随包附带的 preset

| Preset | 用途 |
|---|---|
| `dtg-shell` | `dispatch_composed` 子代的空壳底座（该功能必需） |
| `cordis-sub` | 通用子代理 preset，注入了岗位引导 |
| `cordis-router` | 纯编排主会话 preset：无执行工具，只做派发 |

> **刚装上先读这个**：[新用户框架](docs/new-user-framework.md) —— 你拿到的是什么架构、
> 谁向谁汇报、怎么派活。

---

## 隐私

- 频率采集**只记工具名与调用次数**，不落 arguments 与工具内容。
- 台账只记 agent id / 深度 / preset / 件数 / 裁决，不记代理说了什么、做了什么；但它能复原"何时哪个 preset 起了哪些代理"，属运维元数据。
- `dispatch_composed` 回执超过 65,536 字符时，**子代理的完整输出**会落盘到 `logs/depth-tool-gate/spill/composed-reply-*.md` —— 该文件含子代**实际输出正文**，需自行清理。
- 全部数据留在本地 `$DSH_HOME`：**无遥测、无网络调用、无安装脚本**。
- 时间戳存 UTC，按本地时区显示。

---

## 文档

| 文档 | 内容 |
|---|---|
| [新用户框架](docs/new-user-framework.md) | **先读这个** —— 装完得到的架构：角色、工具面、派活路径、边界 |
| [dispatch_composed 规范](docs/composed-dispatch.md) | **`dispatch_composed` 的唯一权威出处**：标签表、校验、组装、回执、目录、自定义标签与 MCP 接入 |
| [面板指南](docs/panel-guide.md) | 逐个 Tab、逐个字段 |
| [Agent FAQ](docs/agent-faq.md) | 机制如何运作，从 agent 的视角看 |
| [调整模式指导](docs/adjustment-guide.md) | **怎么动手调** —— 意图→通道决策树、语义陷阱、生效时点、安全流程 |
| [配置修订规范](docs/config-revision-guide.md) | **改配置走这份** —— 两级保护（自身工具硬保护 / 官方核心工具软保护）、配置键速查、agent 修订流程（`preview_gate` 仿真 → `config-revise.mjs` 写入 → 验证 → 回滚）、新工具的按作用域裁决（`config-revise.mjs rule`）、面板保存留痕、独立审查方式 |
| [发布状态机](docs/release-state-machine.md) | **改哪层、多久生效、怎么判定** —— client / host / 配置三层的生效动作与验证、能力位徽标、发布链 |
| [上下文治理裁决向导](docs/context-adjudication-guide.md) | **拿到面板解读提示词后**：怎么查证、四问、给 `VERDICT`、回写与验证 —— 七步闭环 |
| [上下文治理 v0.17.0 规格](docs/context-gate-v0.17.0.md) | 上下文控制面：治理对象、前缀命名空间、执法形态、保护集 |
| [上下文治理 v0.18.0 规格](docs/context-gate-v0.18.0.md) | 按角色差异化：通道公式、面板交互、空数组语义 |
| [上下文治理 v0.18.1 规格](docs/context-gate-v0.18.1.md) | 折叠 / 分组 / 解读即复制：面板改动与审查处置 |
| [兼容矩阵](docs/compatibility.md) | **适配哪些 DSH 版本** —— engines.dsh 闸语义、实测版本矩阵、升级纪律与豁免通道 |
| [排障](docs/troubleshooting.md) | 先列静默降级类问题：查什么、按什么顺序查 |
| [台账结构](docs/audit-schema.md) | 台账与 lock 文件的每个字段 |
| [工具注解](docs/tool-annotations.md) | 每件被治理的工具是什么、为何被治理 |
| [工具文案覆盖](docs/tool-text-override.md) | **替换工具说明 / 参数说明文本**（配置键 `tool_text_override`）：表结构、撰写规则、agent 操作流程、复核规则、已知限制 —— 对应的面板页签只读 |
| [统一 MCP 工具策略](docs/tools-guard.md) | **MCP 工具的全局硬策略**（配置键 `mcp_policy`）：两腿匹配、模型面隐藏与执行面拒调、公共 API、验收判据与回滚 |
| [preset 策略](docs/preset-policy.md) | 双清单治理模型与各 preset 配置键 |
| [路线图](docs/roadmap.md) | **尚未实现**的条目 —— 每条附实测依据与动哪里 |
| [变更日志](versions.md) | 发布历史 |

---

## 开发

仓库是唯一真源；`scripts/release-export.mjs` 产出可发布快照（先入暂存、断言全过后原子替换）。

```bash
node --check host.v2.mjs && node --check client.js   # 语法
node scripts/smoke-save-nopresetmap.mjs                # 宿主回归冒烟
node scripts/smoke-readme-facts.mjs                    # 文档-代码事实闸
node scripts/client-smoke.mjs                          # 客户端契约冒烟
node scripts/probe-save-runtime.mjs                    # save() 运行时探针
node scripts/release-export.mjs                        # 构建 + 断言发布快照
```

发布说明见 [versions.md](versions.md)。包内含运行期代码、客户端半、locale 文件、bundle patch、岗位引导、上面列的各篇 `docs/` 指南、图示与变更日志。

仅供开发的资产 —— 手术脚本、考古笔记、内部发布手册 —— 都在**仓库**的 `internal/` 下，**不随 npm 包发布**。

---

## License

MIT —— 见 [LICENSE](./LICENSE)。

本插件是面向 DSH 的独立社区项目，与 DeepSeek 无隶属或背书关系。
