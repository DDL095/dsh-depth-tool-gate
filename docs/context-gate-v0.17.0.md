# dsh-depth-tool-gate v0.17.0 · 上下文控制面 · 开发规格

- 状态: **s0–s8 开发与复核完成, 待提交上线**(2026-11-26; 源码级探针 `scripts/probe-context-gate.mjs` 144/0, 沙箱实机矩阵 44/44 含零配置逐字节差分, 多模型复核六轮点名项已处置; 结果见第 9 节)。用户 2026-11-26 指定版本号 0.17.0; 已提交版是 0.16.15, 本版 `package.json` 为 0.17.0。
- 依据: 沙箱探针实测 `probes/context-probe/`(提交 `a3db6b3`), 全案 `../docs/2026-11-26-cua-context-cost-and-subagent-delegation.md` 第七节。
- 用户原话: "能否扩展dtg的工具权限，开发新的控制面，让其可裁剪更多的进入上下文的内容?" → "那就开始开发dtg的下一阶段吧。也就是0.17.0版本。"

## 1. 目标与范围

让 dtg 在现有"全局层工具裁剪(`tools.restrict`)"之外, 多管三类此前管不到的内容:

| 对象 | 例子 | 为什么要管 |
|---|---|---|
| 系统提示静态段 | `computer-use:dsh-cua`(12782 字节) | 每个 agent 每次请求都带; 占轻量子代理固定上下文 66% |
| 动态上下文 | `skill-supply-update-notice`、`dsh-image-gen:*` | 每步重渲染, 多数 agent 用不到 |
| agent 自有层工具 | `cua_run_code` | 注册在 agent 自己的作用域, `restrict` 豁免且点名即抛错 |

不在范围: user 消息注入(工作区指令、技能目录、记忆续补——属指令面, 只观测不裁)、工具结果体积(官方裁剪器)、历史消息(压缩机制)。

## 2. 已确认的事实(源码 + 探针, 不要再推导)

| 事实 | 位置 |
|---|---|
| `tools.restrict` 只限继承的全局工具; 自有层注册豁免; 点名自有层工具抛错 | `dsh-tools/lib/index.js:447-449`、`:464-466`、`:497-501` |
| CUA 把工具注册在 agent 自有层 | `dsh-cua/lib/index.js:2240`(`createScope(agent.ctx, agent)`)、`:2202` |
| 工具定义(发给模型的一侧)来自 `definitions(scope, toolSet)`; 调用点只有三处, 不在 `resolve`/执行路径 | `dsh-tools:579`; 调用点 `:419`、`:590`、`:610` |
| `ctx.tools` 每次访问返回不同句柄, 实例上没有 `definitions`; **包装原型方法命中** | 探针 `tools/patched` / `definitions via: prototype` |
| 组装瀑布签名 `(assembly, context, next)`; `next()` 后原地改 `assembly.sections` / `assembly.contexts` 并返回 | `dsh-system-prompt/lib/index.js:685-689`; 官方先例 `dsh-working-directory/lib/index.js:77-91` |
| 根上下文(无作用域标签)监听器对任何作用域的组装都被准入 | `dsh-scope/lib/index.js:329-334` |
| 系统提示对会话是已提交的持久消息; 增量只针对**本次组装里出现**的段; 缺席的段不产生更新 | `dsh-system-prompt:63-122`(`assembleSystemAdmission`) |
| 段改写成 `{ name, order, text, retire: true }` → 渲染为 `kind: "retired"` → 已提交过的会话追加作废声明(实测 89 字节) | `dsh-system-prompt:702-708`、`:78-80`、`:98-100` |
| 未提交过的段遇到 `retired` 形态会被排除(`previous.has(name)` 为假) | `dsh-system-prompt:65` |
| 工具清单变化时框架自动追加 `tool-addition` / `tool-removal` 开发者消息 | `dsh-agent-loop/lib/index.js:965-984` |
| `agent/pre-step` 中间件**拿不到**组装对象(`next()` 返回值不含) | `dsh-agent-loop:613`、`:619-642` |
| 同一 agent 键多次建作用域共用一层, 重名抛错; 注册视图"子看父" | `dsh-scope:189-203`、`:162-169`; `dsh-tools:385`、`:428` |
| dtg 现状: 可裁集 = `tools.view(agent).restrictableNames`(`host.v2.mjs:2082`), 名单先与可裁集求交再 `restrict`(`:2160-2163`); 全文不调用 `systemPrompt`; `effectiveDeny`(`:1233`) | — |
| dtg 现有执行拦截 `tools.guard`(`attachOndemandGuard` `:1930`), 只对 `^mcp__` 名 | — |
| 真实宿主(headless 0.2.3-alpha.2)一次组装里 7 个保护名**全部逐字出现**: 段 `harness:identity`(48 B)/ `deployment:persona-prefix`(54 B)/ `deployment:persona-suffix`(空段); 上下文 `working-directory:current`(45 B)/ `sandbox:policy`(215 B)/ `approval:policy`(177 B)/ `subagent:identity`(201 B), `required` 均未标 | 沙箱取证 2026-11-26 17:49 北京: `<sandbox>/dtg-ctxgate-verify.jsonl` 末条 `explain.last`(全量 20 段 + 6 上下文)对照 `PROTECTED_CONTEXT` |
| 真实宿主的 `tools.definitions(undefined, undefined)` **返回数组** ⇒ 启动自检的入参被接受(`wrap=ok`, `wrapNote=null`) | 同上 `wrap` 字段 |

实测留给 §9 与 `docs/roadmap.md` R9: 真实子代理(depth>0)的作废、与 `prompt-slim` 并存、缓存表现、压缩重建路径、宿主的插件重载时序(单活实例 / 热重载后活 agent 的规则)。

## 3. 配置模型(前缀命名空间, 复用现有名单) —— **定稿(2026-11-26)**

实现中定下的细化(均以"不扩权、0.16.15 行为不变"为准绳, 已由探针逐条覆盖):

1. **不扩展到 `mcp__` 件**: MCP 工具(含按需加载进自有层的)仍走原 restrict + guard 通道(可见但拒调), 自有层治理只管非 MCP 的自有层件(如 `cua_run_code`)。否则生产名单里已有的按需 MCP 件会从"可见不可调"变成"不可见", 违反 A1。
2. **豁免两类**: `FORCED_NAMES`(subagent 系级联机制)与 dtg 自己补挂到 own 层的工具(composed/supplement, 登记在 `registered`)不进自有层规则。
3. **gate 时未注册的件进 `deferred`**(不是 `ownTools`): 在定义过滤与 guard 的使用点核验"此刻是否自有层"后才处置; 真缺名核验不过 ⇒ 无动作。`missing` 口径不变(deferred 件 gate 时确实未知, 仍记缺名)。
4. **keep-only(正面清单)模式下前缀条目不支持**: fail-loud 忽略 + 台账 `context-rule-unsupported`; 该模式下上下文/自有层规则只取 `preset_rules.deny` 通道(与 main_deny 不叠加的存量语义一致)。
   > 历史口径（v0.17.0 当时）。此后两次改义: v0.18.7 起该模式下负面名单里点名的段 / 上下文照裁（防「工具裁了、配套段没裁」的半裁）; **v0.20.1 起正面清单里的前缀条目 = 显式保留**（负面名单里的同名条目不再作废它, 台账 `context-rule-keep`; `preset_rules[p].deny` 点名的仍裁）。现行公式见 context-adjudication-guide.md §3。
5. **complete 段运行时保护**: 标 `complete: true` 的段是整份提示替换段, 组装器会用它覆盖全部段, 作废它在瀑布后做不到 ⇒ 不裁 + 告警 + 台账。
6. **规则随 agent 固定**, 在各 gate 路径(agent/created、切 preset 重裁)派生; `explain_gate` 报的是该 agent **实际生效**的规则(不读时重算)。
7. **运行时清单仅内存**(不新增数据文件; 面板为空=本进程尚无会话跑过一步), 上限 200 条/类。
8. 自有层名集**不缓存**(初版 1s TTL 缓存在 CUA 时序下返回陈旧空集, 探针坐实)。

**不新增顶层名单键**。在现有 `main_deny` / `baseline_deny` / `preset_allow` / `preset_extra_deny` / `preset_rules.deny|allow` 里用前缀区分对象:

- 工具名不变: `cua_run_code`、`web_fetch`(全局层走 `restrict`, 自有层走第 4.3 节)。
- 段: `section:computer-use:dsh-cua`。
- 动态上下文: `context:skill-supply-update-notice`。

理由: `effectiveDeny` 的合成(基线 ∪ pending − 豁免 ∪ 加裁 ∪ 显式)、面板勾选、`explain_gate` 归因、台账全部自动复用; 改动集中在"分流"一处。

分流点: `gateAgent` 与 `gateMain` 里, 在 `applicable = wanted.filter(n => known.has(n))` 之前, 把 `wanted` 拆成三份:

1. 带前缀的名字 → 存入该 agent 的上下文规则(供第 4.1 节的过滤器读取)。
2. 不带前缀且在 `known`(可裁集) → 现有 `restrict` 路径, 行为不变。
3. 不带前缀且不在 `known` 但在该 agent 的自有层(`view.knownNames − restrictableNames`) → 第 4.3 节。

落空的(既非前缀、也非已知或自有层)仍按现状记 `missing`。

`autoDenyNew` **不扩展到段与上下文**: 新出现的段、上下文名默认放行并记账到归属表(原因: 升级后新增的段若被默认裁掉等于静默丢指令)。

## 4. 行为规格

### 4.1 说明段: 一律改写成作废形态

在 `system-prompt/assemble` 瀑布里, 对命中名单的段改写为 `{ name, order, text: 作废文本, retire: true }`, **不直接删除**。依据: 作废形态对两种情况都正确——未提交过的段被排除(不出现), 已提交过的段追加作废声明。作废文本: `The earlier instructions from <段名> were withheld by the tool gate for this session and no longer apply.`(可按段名在配置里覆盖)。

探针只验证过"已提交过"的情况走作废声明; "未提交过 + 作废形态 → 不出现"是从 `dsh-system-prompt:65` 推出的, 阶段 s6 必须实测。

### 4.2 动态上下文: 直接过滤

同一瀑布里 `assembly.contexts = contexts.filter(不在名单)`。`required: true` 的项若在名单里 → 不裁 + 告警 + 台账(保护集的第一道闸)。

### 4.3 自有层工具: 不可见 + 不可调

- 可见性: 启动时包装 `ToolsService.prototype.definitions`, 对命中名单的名字过滤返回值(只影响发给模型的定义)。
- 执行: 现有 `tools.guard` 的判定从"仅 `^mcp__`"放开到"自有层名单"; 拒绝文案沿用 `dtg guard: …` 形式。
- **启动自检(必须)**: `apply` 时确认 `ctx.tools` 的原型上存在可写的 `definitions`, 包装后立刻用一次空参调用验证包装生效; 任一失败 → 写 `DEGRADED` 文件 + fatal 台账 + 面板降级条(沿用现有降级姿态), **不静默**。原因: 这是对官方服务打补丁, 升级后方法可能改名或实例化方式变化。

### 4.4 关闭规则

无需特殊处理: 框架自动增量追加段、自动发 `tool-addition`(探针第 5 轮)。

### 4.5 规则生效时机

沿用 dtg 现状: "仅对之后创建/恢复的 agent 生效"; 上下文过滤器按 agent 读取其规则, 规则随 agent 固定, 不逐轮变化(保护前缀缓存; 缓存表现在未测)。

## 5. 守卫

- **核心保护集**(常量, 不可被任何名单裁): `harness:identity`、`deployment:persona-prefix`、`deployment:persona-suffix`、`working-directory:current`、`approval:policy`、`sandbox:policy`、`subagent:identity`; 写入名单时拒绝 + 告警 + 台账。探针显示这些上下文的 `required` 标志在 headless 下均为 false, 框架不会替你保护。
- **失败姿态分向**: 工具裁剪保持 fail-closed(现状); 段/上下文过滤失败 → 不裁 + fatal 台账(宁可多带指令)。
- **台账**: `context-filter`（agent、depth、preset、段/上下文名、动作 retire/filter）与 `own-tool-filter` 为规则生效痕迹; 另有一组 fail-loud 事件（畸形条目 / 疑似笔误 / 未观测 / 保护集命中 / 降级 / 过滤异常 / 包装丢失 / 保护名漂移等），全表见 `docs/audit-schema.md` §6。
- **保护集与 `cua_run_code` 的关系**: 自有层工具不在保护集内; 主会话是否默认裁它由用户在面板决定, **0.17.0 不预置任何上下文/自有层规则**(升级后行为与 0.16.15 完全一致)。

## 6. 观测与面板

- **`explain_gate` 扩展输出, 不新增工具**(新增工具 = 每个子代理多付 schema)。新增字段（实现定名）: `ownTools`: 自有层工具及其状态（核验 / 可见性）; `contextGate`: 包装状态（`wrap` / `wrapErr` / `wrapNote`）、当前 agent **实际生效**的规则（`rule`: 段 / 上下文 / 自有层 / 待核验 / 被保护 / 畸形 / 疑似笔误 / 未观测 / 名单来源 / 是否保守回退）与最近一次组装的处置（`last`: 逐段逐上下文的动作、`retiredBytes` / `filteredBytes` = 原文体量、`changed` / `error`）。无治理动作时渲染零噪声。
- **面板**: 在「全局工具面」下新增折叠区「上下文治理」: ①段与上下文清单(来自运行时快照: `agent/created` 与组装时采集, 记入归属表)按字节降序, 主会话/子代理两层勾选; ②自有层工具区; ③保护集只读展示。文案遵循 `docs/panel-guide.md` 现有体例。

## 7. 验收标准

| 编号 | 标准 | 验证方式 |
|---|---|---|
| A1 | 不配置任何前缀名与自有层名时, **模型可见载荷**与 0.16.15 逐字节一致(已知副作用: 原型包装与启动自检调用、运行时清单采集、新增日志与降级面) | 沙箱: 已提交版与本版同场景各跑一轮, `system/message` 与 `request/header.tools` 的字节数/名单/全文哈希对拍 |
| A2 | 新会话 + 名单含 `section:computer-use:dsh-cua` 与 `cua_run_code` | 会话日志: `system/message` 不含 CUA 段(字节减少 12782); `request/header.tools` 不含 `cua_run_code` |
| A3 | 已有会话恢复后启用 | 追加一条作废声明 system 消息; `tool-removal` |
| A4 | 关闭规则 | 段以增量消息追加回来; `tool-addition` |
| A5 | 自有层工具经非模型路径调用 | 宿主 guard 链 `checkGuards` 拒绝 |
| A6 | 名单写入保护集名字 | 拒绝 + 告警 + 台账 |
| A7 | 模拟包装未命中(把 `definitions` 设为不可写) | `DEGRADED` + fatal 台账 + 面板降级条; 段过滤照常、guard 照拒 |
| A8 | 面板「上下文治理」可见、可勾选、保存后新 agent 生效 | mock React 渲染 + 真 host 联调探针; 浏览器实机观感未验 |
| A9 | 沙箱矩阵通过后上线 | 提交 → `dsh_web_restart` → 生产 `explain_gate` canary(dtg 为源仓直跑, 无 sync 步骤) |

## 8. 任务分解(与 Timeline 树 `tree-61352db142a5f680` 对应)

| 任务 | 内容 | 完成标志 |
|---|---|---|
| s0 | 读本文与 `host.v2.mjs` 现状; 定稿第 3 节(前缀命名空间); 版本号 0.16.15 → 0.17.0 | 本文第 3 节标注"定稿" |
| s1 | host: 名单分流 + 组装瀑布过滤器(段一律作废形态、上下文直接过滤) | 源码级探针 `scripts/probe-context-gate.mjs` 通过 |
| s2 | host: 自有层工具治理(原型包装 + 启动自检 + guard 放开) | 同上 + 自检探针 |
| s3 | host: 保护集、新名默认放行记账、失败姿态、台账 | 同上 |
| s4 | `explain_gate` 扩展 | 探针断言新字段 |
| s5 | 面板「上下文治理」 | 沙箱 3081 手测 |
| s6 | 沙箱实机矩阵 A1–A7(方法同 `probes/context-probe/scripts/`, 这次叠加的是 dtg 本体 `file:///path/to/host.v2.mjs` 行) | 全绿 |
| s7 | 文档: `README.md` / `README.zh.md`、`docs/panel-guide.md`、`docs/roadmap.md`、仓 `docs/parameters.md`、`versions.md` | 提交 |
| s8 | MoA 复核 → commit → `dsh_web_restart` → canary A9 | 生产验证 |

## 9. 验收结果(2026-11-26 北京)

| 编号 | 结果 | 证据 |
|---|---|---|
| A1 | ✅ | 与已提交版(git HEAD v0.16.15)对跑: system/message 15406 B 全文哈希 `a07746b1…` 一致; tools 26 件名单与定义全文哈希 `4aca3893…` 一致(`<sandbox>/dtg-ctxgate-report.md`) |
| A2 | ✅ | system/message 2624 B(Δ=12782); tools 25 件; 核验件: `view.visible` 仍含、`definitions`/`schemas` 不含; `checkGuards` 拒 |
| A3 | ✅ | 追加 170 B 作废声明 + `tool-removal` |
| A4 | ✅ | 段 12782 B 追加回 + `tool-addition` |
| A5 | ✅ | A2/A7 的 `checkGuards`(A7 降级态照拒) |
| A6 | ✅ | 台账点名两条被拒; 保护段保持活跃 |
| A7 | ✅ | `wrap=failed` + DEGRADED + fatal 台账; 段过滤照常; 定义仍可见; guard 照拒 |
| A8 | ⚠ 部分 | client 探针全绿 + 真 host 联调; **浏览器实机观感未验**(留给用户) |
| A9 | ✅ | 提交 `8f0a97e` + `828e786`；用户 2026-11-26 20:01:58 北京手动重启，日志三行齐（宿主版本 0.17.0 / definitions 已包装, 自检通过 / assemble 过滤器已挂），err.log 无 dtg 错误；生产文件与提交逐字一致；本会话与真实子代理 `explain_gate`、`describe_tools`、`provenance_audit`（7 个保护名全部出现）均正常。详见 `versions.md`「生产上线与 canary」 |

- 多模型复核六轮（4–5 路有效盲审）点名项已全部处置: 首轮「不具备直接上线条件」、第二至六轮「修复某几条后上线」; 详见 `versions.md` v0.17.0 条的六个「复核与修复」小节。修复后的证据: 源码级探针 144/0（28 条变异通道; 变异体语法错误不算转红）、`probe-ondemand-guard` 50/0、回归集 60/61（唯一红项 `verify-track` 是生产配置的 router allow 清单多出 `cordis_inspect`，与本版无关，独立跟踪 —— 不得称「回归全绿」）、沙箱矩阵 44/44（每次修复后重跑；A7 的「DEGRADED 已写」在进程存活期间由核验件读，进程退出后降级块随实例带走）。第六轮后不再追加全量复审: 最后两项修复（DEGRADED 退役/代际清理、explain 自有层归因三分支）影响面限于诊断输出, 各有变异探针自证, 未经第七轮复核。
- **已知局限的处置（v0.19.1 修）**: 插件热重载（不重启进程）后，已存活 agent 的上下文规则原先要等下一次 `agent/created`（重开会话或会话恢复）才恢复。现在新实例挂载时按登记的原始入参重算（段作废 / 自有层规则 / 补挂豁免，台账 `context-rule-regate`）；`agents` 服务不可用时由定义过滤侧的懒重算兜底。`restrict` / guard 挂在 agent 作用域上，重载前后都不受影响、也不重挂（组装型子代的待定面随重载丢失，重挂会算错面）。恢复的是重载前最后生效的规则，不读新配置（配置变更后，存量 agent 要等下次派生——`agent/created` 或切 preset 重裁——才用新配置；来源后缀 `(重挂载重算)` 与台账 `context-rule-regate` 可看出哪些规则是重算来的）；生产生效路径是进程重启，不受影响。
- **未实测(如实)**: 真实宿主 depth>0 的作废行为(源码级 K/L/G 组以真 ToolsService/作用域覆盖三条子代路径)、与 `prompt-slim` 并存、压缩重建、提示缓存表现(`docs/roadmap.md` R9)。

## 10. 风险

- 原型包装在 DSH 升级后失效 → 靠 4.3 的启动自检暴露, 不静默。
- 段名在升级后漂移 → 规则按名字匹配, 漂移即不命中; 归属表能看出"名单里有、运行时没有"。
- `prompt-slim` 已在子代 preset 作用域遮蔽 9 段(注册同名空段法); 0.17.0 用作废形态, 两者并存时谁的优先级高未测, 阶段 s6 要覆盖。
- 部署形态: dtg 在生产是**源仓直跑**(`profiles/web/node_modules/dsh-depth-tool-gate` 软链到本仓, sync 无映射) ⇒ 提交 + 重启即上线; 仓工作区里的半成品会在任何会话重启生产时生效, 改 host 侧须尽快过完探针与沙箱。
