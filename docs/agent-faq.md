# agent-faq — dtg 机制问答（agent 侧双通道）

> 面向 AI agent 的机制速查：读完本文即可回答关于 dsh-depth-tool-gate 的常见问题，并知道去哪查证。
> 人类向手册见 [panel-guide.md](./panel-guide.md)；字段字典见 [audit-schema.md](./audit-schema.md)。
> **要动手调整工具面**（选通道/改名单/验证生效/安全流程）见 [adjustment-guide.md](./adjustment-guide.md)（操作向导）。
> **要修改配置**（用户当轮授权 → `preview_gate` 写前仿真 → `scripts/config-revise.mjs` 写入 → 验证 → 回滚；含两级保护与配置键速查）见 [config-revision-guide.md](./config-revision-guide.md)（《配置修订规范》）；只换工具说明文本（配置键 `tool_text_override`）见 [tool-text-override.md](./tool-text-override.md)。
> **要裁决上下文条目**（拿到面板解读提示词后：查证 → 四问 → VERDICT → 回写 → 验证）见 [context-adjudication-guide.md](./context-adjudication-guide.md)（操作向导）。

## Q1: dtg 是什么？裁什么？
子代理上下文预算治理插件。三层：L1 工具面裁剪（`tools.restrict` deny/allow）、L2 提示遮蔽（prompt-slim）、L2.5 per-role 引导（role-briefs）。**裁的对象是工具面**（省每轮 tools 参数的 token 与误用面），不裁知识、不改模型。v0.17.0 起治理对象还包含系统提示静态段、动态上下文与自有层工具（上下文治理），机制见 Q9。

## Q2: 主会话会被裁吗？
会。`main_deny`（config 一级键）对 **depth0 主会话**生效——只裁显式名单，新工具不波及主会话（autoDenyNew 不作用于 main）。`PROTECTED_MAIN`（18 件核心能力）**可裁**：保存时若本次修订使它们对主会话新致不可见，先逐件提醒与说明「将失去的能力」并要求确认（建议另开 preset 来禁用官方核心工具; 提示而非硬约束, 确认后仍可在原主会话禁用）；落盘后照裁，只 warn 提醒后果（会话可能瘫）并记台账 `blockedProtected`——这是既定设计，用户明确要求"所有工具都应能在 preset 中禁用"。**只对之后创建或恢复的会话生效**（已开的不追溯）。典型用法：低频大定义工具按需裁（当前在裁：文生图三件 generate_image/generate_images/edit_image）。

## Q3: 同一工具能否主会话和子代理分别裁？
能，多套名单各管一层：`baseline_deny`（子代全局底线）→ `preset_extra_deny[preset]`（角色加裁）→ `preset_allow[preset]`（角色正面清单）→ `main_deny`（主会话）→ `main_preset_extra_deny[preset]` / `main_preset_allow[preset]`（主会话按角色）。同一工具名可出现在任意组合。

⚠ `preset_allow` 有**双重语义**，是本插件最容易踩的坑：
- 对**普通子代理**＝从禁用底线里**豁免**这些名（其余照常全裁）—— 恒为豁免集，**无其它分支**；
- 对**主会话**（未配 `main_preset_allow` 时回落共用键）＝**keep-only**，且 `main_deny` 不再叠加。

⚠️ **不存在「挂了 role-briefs 的 preset 就自动 keep-only」这条规则**（源码级核实：
`effectiveDeny()` 里 `preset_allow` 只作豁免集用；子代路径**没有任何** `restrict({allow})`
调用 —— keep-only 只出现在**主会话**（`gateMain`）与**组装面**（`gateComposed`）两处）。
子代侧想用 keep-only，走**组装面**（`dispatch_composed`），不走 preset 名单。

## Q4: preset 能被禁止派单吗？
能。`preset_deny`（数组）：名单内 preset 作为子代创建时被限制到最小回报面（note_search/send_message）并记台账 `preset-denied`（红行）；fail-closed（restrict 失败兜底 deny 全量已知工具，**绝不保留完整面**）；depth0 手开会话不受限（限的是派单链）；`list_agent_presets` 枚举同步隐藏（宿主 UI 的 preset 列表仍会显示）。⚠ 已知限制：子代仍会 spawn（占资源）后才被裁——入口前置校验是改进方向。

## Q5: 某工具为什么看不到？怎么自查？
调 `explain_gate`（只读工具，会话内 agent 调用）：返回可见数 + 被裁名单的原因归因（`preset_rules.deny` 用户显式禁用 / `main_deny` / `main_preset_extra_deny` / `baseline_deny` / `preset_extra_deny` / `preset_allow 豁免集外` / `lock pending` 待裁决 / `preset 自带工具` 不在本会话挂载范围 / `host-restrict` 宿主或上游插件裁的·非 dtg 通道；**无对应规则 ⇒ 报 `dtg-unknown`**）。新工具首次出现会被 lock 闸门记 pending（autoDenyNew 默认拦截子代，主会话可见），需面板「🚦 闸门与发现」页或 `rule` 裁决。

## Q6: 工具调用频率哪里看？
面板「📊 调用频率」Tab 或网关方法 `usageStats()`：per-tool 总量 + per-preset 分桶 + 最近 40 个会话的明细。数据=dtg 自采（`session/event` 的 `tool/call` 事件，O(1) 内存计数，键上限 4096，超限归并 `__overflow__`），快照落盘 `depth-tool-gate.usage.json` → **重启不清零**；不落 arguments（敏感+体积）。口径=调用尝试次数（不分成败）。

## Q7: dispatch_composed / 能力标签是什么？
动态最小工具面派单：`capabilities=["literature","reader"]` 标签取并集 → spawn 子代 + `restrict({allow})` keep-only（面外一切不可见，未来新工具自动不可见）。标签表=config `capabilities`（存在且非空时**整体覆盖**内置；内置是**兜底表**，标签组数与每组件数以 `host.v2.mjs` 的 `DEFAULT_CAPABILITIES` 现读为准 —— 本文**不抄具体数字**，抄了必随工具增删而漂）。标签写错=**直接失败**并列出可用标签；标签里在当前环境不存在的工具名在组装时被丢弃并写告警日志，其余保留（极端情况下可能是空面）。完整规则（校验、预挂、组装、回执形状、台账字段、自定义标签与 MCP 接入）见 [composed-dispatch.md](./composed-dispatch.md)。dispatch_composed 本身不进子代默认 baseline。

**并行**：传 `tasks[]` 可一次派出多个独立子代（各有自己的 prompt 与自己的面，互不等待）——例如同时读三篇论文。顶层 `prompt`/`capabilities`/`tools` 作各任务的默认值。

**异步**：默认**立即返回**各子代理 id，不等它们跑完；每个子代完成时结果由宿主作为一条消息投递给本会话（与宿主原生 `subagent` 工具同范式）。需要当场拿结果再继续时才传 `wait=true`（会阻塞到全部完成；`count` 等于请求条数，派发失败的项以 `{label, error}` 出现在回执里并置 `ok: false`）。

**续派不变面（有期限）**：给已跑完的子代续派任务时，宿主冷恢复并重新物化它；预挂的 allow 名单自派发起 60 秒内有效、认领不续期，在期内闸门重新施加**同一份** allow 名单，不会落回通用 deny 名单；过期后的续派落回常规 deny 裁剪，工具面可能变化。台账里该子代的 `claimCount>1` 即表示被续派过。

## Q8: 裁剪出了问题怎么排查？
见 [troubleshooting.md](./troubleshooting.md)。核心口诀：**静默降级=最危险**（role-brief 缺失记台账 `role-brief-missing` 可查：只缺岗位文件 ⇒ `reason: role-missing`，通用段照常注入；两份都缺 ⇒ `both-missing`，该 agent 无引导）；面板 11 Tab 逐层对账（配置清单 vs 运行时发现 vs lock 状态 vs 台账事实）。

## Q9: 上下文治理（段 / 动态上下文 / 自有层工具）怎么管？
不新增配置键，复用现有名单键：系统提示静态段写 `section:<段名>`、动态上下文写 `context:<名字>`、agent 自有层工具写裸名（如 `cua_run_code`），进 `main_deny`（主会话）/ `baseline_deny`（全部子代）/ `*_extra_deny` 与 `preset_rules.deny`（按角色）。三条例外：① **keep-only 主会话**（角色配了正面清单）只认 `preset_rules[角色].deny`，写在正面清单里的前缀条目被**忽略**（台账 `context-rule-unsupported`）；② **按需 MCP 件**（`mcp__*`）不走上下文派生，仍由 restrict + guard 管；③ gate 时**未注册**的自有层件先进 `deferred`，等出现后核验再处置。执法三形态：段 → 改写成**作废（retire）**形态（新 agent 整段不出现，已有会话追加一条作废声明）；动态上下文 → 组装时**直接过滤**（标 `required` 的不裁并告警）；自有层工具 → 定义不下发 + 调用被 guard 拒。核心保护集（`harness:identity` 等 7 个完整名）宿主**不裁**：写进 deny 型名单会**整次保存被拒** + 告警；写在正面清单里则被宿主**忽略**（不是拒绝）。保护按**完整名单**判定，不按前缀。
规则随 agent 固定（`agent/created` 时派生，切 preset 会重裁），只对**之后创建 / 恢复**的 agent 生效，运行中的会话不变；0.17.0 起**不预置**任何上下文规则，由用户在面板勾选。`dispatch_composed` 派出的子代**只看全局底线**（`baseline_deny`），不看角色设置。按角色差异化写法见 `docs/context-gate-v0.18.0.md`。面板「🧩 上下文治理」的 🔍 / 🤖 生成裁决提示词并**即复制**——拿到提示词后的闭环（查证 → 四问 → VERDICT → 回写 → 验证）见 [context-adjudication-guide.md](./context-adjudication-guide.md)。

## 权威数据源
- 配置：`~/.dsh/profiles/web/depth-tool-gate.config.json`（热读，保存即生效）
- 台账：`~/.dsh/logs/depth-tool-gate/audit.jsonl`
- lock：`~/.dsh/profiles/web/depth-tool-gate.lock.json`（新工具闸门状态；**四态** = `pending` / `seen` / `forced` / `preset`，详见 `audit-schema.md`）
- 运行时：面板（设置→子代理工具面）或 `explain_gate` 工具
- 面板裁决提示词（上下文条目 🔍 / 🤖）→ [context-adjudication-guide.md](./context-adjudication-guide.md)
