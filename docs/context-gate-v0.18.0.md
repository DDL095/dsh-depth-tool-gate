# dsh-depth-tool-gate v0.18.0 · 上下文治理按角色差异化 · 修订说明

> 前置: v0.17.0「上下文控制面」([context-gate-v0.17.0.md](context-gate-v0.17.0.md))。
> 本版主体是面板与探针; 宿主侧只有**三处**改动: 两处防御性修复 + 一处 keep-only 空 applicable 的 fail-open 修正(§2.1), 执法公式不变。

## 1. 需求

用户原话(2026-11-26): 「我觉得应该跟之前的工具一样，就能够差异化处理，开始修订吧。」

v0.17.0 只在「📋 全局工具面」给了「主会话 / 子代理」两列; 角色页里段 / 动态上下文条目被 `stripCtxNames` 滤掉,
自有层工具也不在角色工具表里 ⇒ 想按角色差异化只能手写 JSON。

## 2. 结论: 走宿主已有的角色名单通道, 面板补勾选入口

读源码确认宿主早就把**整份负面名单**交给上下文规则派生, 不需要新通道:

| 层 / 制 | 最终禁用的上下文条目 | 执法位置(host.v2.mjs) |
|---|---|---|
| 子代角色 | `preset_rules[p].deny` ∪ (`baseline_deny` − `preset_allow[p]`) ∪ `preset_extra_deny[p]` | `effectiveDeny()` → `applyContextRule(agent, wantedFull, …)` |
| 主会话角色 · 负面叠加 | `main_deny` ∪ `main_preset_extra_deny[p]`(未配时回落 `preset_extra_deny[p]`) ∪ `preset_rules[p].deny` | `gateMain()` deny 分支 |
| 主会话角色 · 正面清单(keep-only) | 仅 `preset_rules[p].deny`; 清单按优先级取**单一**一份: `preset_rules.allow`(记录合法才算) > `main_preset_allow` > 回落 `preset_allow` | `gateMain()` allow 分支(keep-only 是工具面的「保留谁」, 对段/上下文没有定义) |

`lock/pending` 通道对本表无影响: 前缀条目不进 lock(`save` 跳过), 自有层件不在可裁集因而不进 lock(探针 W2)。
按需 MCP 自有层件不走上下文派生(宿主对 `mcp__` 名跳过), 仍由 restrict / guard 的原通道管: 负面叠加下名单里的拒, 正面清单下只看是否在清单内(探针 W4)。
非 MCP 自有层件不受 `restrict({allow})` 影响, 正面清单下只认显式禁用(探针 W3): 显式禁用的非 MCP 自有层件在 keep-only 下**同样**定义不可见 + 调用被拒(探针 W3b, 执法经 `ctxRule.ownTools` → definitions 包装 + guard)。

保存侧: `save()` 对 `preset_allow` / `preset_extra_deny` 原样透传, `main_preset_allow` 经 `normPresetMap`, `main_preset_extra_deny` 经
`normPresetMap(…, { keepEmpty: true })`, `preset_rules` 经 `normalizePresetRules`; `contextProtectedHits()` 扫全部 deny 型名单与角色通道
⇒ 写了保护集条目会被拒绝整次保存。面板的保存载荷恒为整份 draft(含上述四键)。

### 2.1 宿主侧的五处改动(探针 W1 / W5 / W6 / W7 / W8 / W9 钉住; 沙箱 A8–A9 给真进程证据)

1. **`effectiveDeny()` 对手写非数组值守卫**: 此前 `new Set(cfg.preset_allow[p] || [])` 遇到手写的数字 / 对象会抛 `TypeError`, 被 `gateChild` 的
   **fail-open** catch 接住 ⇒ 整份底线一起失效, 只留一条 `gate-error` 台账。现在非数组值当空名单处理。
2. **保存保留 `main_preset_extra_deny[角色] = []`**(R13 的一半): 运行时 `pickArr` 本就认 `[]` 为「不回落共用键」, 但此前保存一过就丢 ⇒
   「取消最后一条专属加裁而共用键非空」会回落复活。`main_preset_allow` 的 `[]` 仍丢弃(面板按**保存后语义**当作未配置, 草稿清空另有警示);
   `status.context_gate.saveKeepsEmptyRoleKey = true` 是配套的能力位, 面板据此(不靠版本号)决定能否用 `[]` 表达「主会话侧不叠加」。
3. **keep-only 在 `applicable` 为空时同样 `restrict`**(第五轮①, 实测确认是 fail-open): `gateMain()` allow 分支原有守卫
   `if (applicable.length > 0)` ⇒ 「正面清单为空 `[]`」或「清单里的名字此刻都没注册(全 missing)」的主会话**一件不裁**(继承层全可见),
   与「名单即全部」的承诺、面板「可裁工具全部不可见」的提示、`previewFace` 派生视图(全 deny)三处都相反, 只剩 MCP guard 还在按清单拒。
   dsh-tools 的 allow = 「不在集合内即不准入」(`dsh-tools:393`) ⇒ `restrict({ allow: [] })` 就是可裁集全裁, 与 `gateComposed()`「allowList 允许为空=裁光全局层」同义。
   该态只能由手写配置产生(面板保存会丢弃空清单), 现网五份清单均非空且含已注册件 ⇒ 零存量影响。
   顺带把「只留某件按需 MCP 工具」(清单里只有未注册的 MCP 件)这种配置从「原生工具全可见」修正为用户意图。
4. **`preset_rules[角色]` 的 `deny` / `exempt` 为 `null` 时当「未给」**(第五轮⑦): 保存侧 `normalizePresetRules` 对 `null` 跳过不落盘, `allow` 也早已认 `null`;
   此前运行时把 `null` 判非法 ⇒ 记录整体作废, 手改一次保存又被悄悄修正。面板 `roleRulesValid` 同步。
5. **豁免集减法按宿主裸名口径**(第六轮): `effectiveDeny()` 的 `exempt` 是原字符串 `Set.has`, 而派生侧 `bareContextName` 对前缀条目 `trim` ⇒
   手写 `preset_allow[角色] = ["section:x  "]`(带空白)时派生当同一条、减法却认不出 ⇒ 放行落空(面板按同口径显示「角色放行」而宿主照裁)。
   现在 `exemptBare` 同时按裸名比较; 工具名(裸名为空串)仍按原样。
   全裁态可见(第六轮, 并入第 3 条): `applicable=[]` 时 `warn` + 台账 `keep-only-empty`(含 allow 数与 missing 名单); 没有这条, 用户只能从「工具全没了」反推。

## 3. 面板交互(client.js)

两个角色页各加一块「🧩 上下文治理(本角色)」, 三张表(系统提示段 / 动态上下文 / 自有层工具), 勾选 = **该角色最终禁用**:

- **行候选** = 运行时观测清单 ∪ 两层全局名单 ∪ 该角色各通道里已有的名字(手写进来的也回显; 未观测的标「⚠未观测」)。
- **「👥 子代理按角色」页**: 勾选不在底线里的条目 ⇒ 写 `preset_extra_deny[角色]`; 取消继承底线的条目 ⇒ 写 `preset_allow[角色]`;
  `preset_rules.deny` 里的条目显示已勾, 取消即移出(显式禁用无豁免, 不移出则取消不生效)。
- **「🧭 主会话与访问」页**: 勾选 ⇒ 写 `main_preset_extra_deny[角色]`; 继承自 `main_deny` 的条目只读;
  回落来的条目(共用键 `preset_extra_deny`)在取消时**物化**进专属键(保留其余), 不动共用键; 取消最后一条 ⇒ 写 `[]`(主会话侧明确不叠加)。
- **全局治理区**每行加「角色例外 主 N / 子 N」(悬停列出角色), 说明段指向两个角色页。
- **工具表**(既有代码)的显示层改动: 两个角色页里命中 `preset_rules[角色].deny` 的工具带「⛔显式禁用」徽标(查记录合法性), 其勾选框禁用(显式禁用无豁免, 点了也改不了);
  两个方向带「⚠跨层」徽标: 改动 `preset_allow[角色]`(新建 / 删空键另弹确认; 键内增删工具名直接执行), 以及加裁(preset_extra_deny)在该角色未配专属键时经回落作用于同名主会话角色; 表头注明「不含显式禁用」。
  另有 10 处对配置值的读取补了数组守卫, 5 处对象展开补了对象守卫。

### 3.1 一个总原则: 不替用户触发跨层副作用; 显示 = 执法

同一个 preset id 常常既是子代角色又是主会话角色(生产里 `cordis-deep` / `cordis-router` 都如此), 宿主有三处「一键两义 / 共用」:

| 情形 | 后果 | 面板的处置 |
|---|---|---|
| 改动 `preset_allow[角色]` | 同名主会话角色在未显式配 `main_preset_allow` / `preset_rules.allow` 时正拿它当 keep-only 清单: 新建 ⇒ 进入 keep-only; 删空 ⇒ 翻回负面叠加; 增删工具名 ⇒ 放行名单变化 | **按写入效果分两档, 两张表同一政策**(判据 `allowWriteCrosses`, 界面与 writer 同源): 新建键 / 删空键 = 结构性改动 ⇒ 行内「⚠跨层·需确认」+ 执行前弹确认(`window.confirm`, 文案列明四项后果), 未经确认 writer 也不写; 键内增删工具名 = 成员改动 ⇒ 「⚠跨层」徽标, 直接执行; 只增删带前缀的条目且键非空 ⇒ 不标不拦(主会话忽略它们)。该主会话角色已显式配正面清单时都不触发 |
| `preset_rules[角色].deny` 两层共用 | 任一页的写入 / 移出同时改变另一层 | 每行带「⚠两层共用」徽标并在说明里写明「同名另一层角色同样…, 在此取消也一并放开」; 仍可操作(锁死则显式禁用在面板无出路) |
| 旧宿主(<0.18.0)保存时丢弃空专属键 | 「取消最后一条专属加裁而共用键非空」会回落复活 | 面板按宿主版本判断: 旧宿主下这种取消**锁定**并写明后果与出路; 0.18.0 起照常(写 `[]`) |

工具表的 `updatePresetRules` 历来直接写 `preset_allow`: 本版给它接入**同一条判据** —— 新建 / 删空键同样弹确认, 键内增删工具名带徽标直接执行(与上下文表一致); 确认文案与徽标悬停都列明后果。

### 3.2 单一求值函数与如实显示

- **「保存后语义」原则**(第六轮命名): 面板对草稿的显示与判据一律按**这份草稿保存落盘之后**的样子求值, 不按草稿字面 —— 草稿是待生效配置, 用户看的是将要生效的状态。
  唯一的例外是「已落盘的手写态」(保存前就存在于配置里的值), 此时运行中的会话按运行时语义执法, 草稿清空的警示里写明了这一点。
- **空数组语义表**(四键各异, 面板逐处特判维持一致; 差分 F20 / F28 / 往返 ③④ 按它断言):

  | 键 | `[]` 的运行时语义 | `[]` 的保存语义 | 面板口径 | 探针 |
  |---|---|---|---|---|
  | `main_preset_extra_deny[角色]` | 明确「不回落共用键」 | **保留**(0.18.0 起, 能力位) | 同运行时 | W5 / W5d |
  | `main_preset_allow[角色]` | 显式空正面清单 ⇒ 可裁集**全裁**(§2.1 第 3 条) | **丢弃** = 未配置(回落共用键 / 负面叠加) | **按保存后** = 未配置; 草稿清空另有警示(写明已落盘时运行时裁光) | W5b / S31 / S39 / 往返 ③ / F28 |
  | `preset_allow[角色]` | 子代侧 = 无豁免; 主会话回落来源 = 空 keep-only(全裁) | 原样落盘(`save` 透传) | 同运行时; 作回落来源时顶部「全部不可见」警示 | 往返 ④ / F20 |
  | `preset_extra_deny[角色]` | 无加裁 | 原样落盘 | 同运行时 | — |
  | `preset_rules[角色].allow` | 严格正面清单为空 = 全裁 | 保留(`normalizePresetRules` 只 `map(String)+去空`) | 同运行时; 顶部「全部不可见」警示 | S31 |

  **已知差集(known-diff, 登记而非修复)**: `main_preset_allow[角色] = []` 已落盘的手写态下, 主会话的**工具面**运行时是「裁光」而面板按保存后语义显示「负面叠加 / 回落」;
  面板在草稿清空警示里写明了这一点, 差分 F28 只比上下文行(两种解释下一致)。决策 A(让 `[]` 持久化 = 清空后保存真的裁光, 或运行时改认未配置)待用户裁决。
- **`ctxRoleEval`**: 角色 × 条目的最终状态只有这一处实现 —— 角色页的勾选态 / 确认 / 徽标 / 文案、全局区的「角色例外」计数都从它取;
  写操作 `updateRoleContext` 用同一组判据(`allowWriteCrosses` / `nextAllowAfter` / `canExemptRole` / `roleKeepOnly` / `roleRulesValid`), 写入后的豁免集由 `nextAllowAfter` 单点计算(界面预判与落盘不会分叉)。
- **成员判定按宿主口径原样比较**(宿主对 `preset_allow` / `preset_extra_deny` / `*_deny` 不做元素归一), 只有 `preset_rules.deny / allow` 按 `String` + 去空(宿主在此做归一)。
- **继承自 `main_deny` 的行**: 界面只读, writer 也拒写(绕过界面触发不增删专属键)。面板与宿主是否分叉由差分探针把关(§4)。
- **保护集 / 必需上下文**: 名单里有也显示**未禁并锁定**(宿主不裁), 标「名单内有: 不生效」; 名单指 deny 型名单(写了保护集会让整次保存被拒绝, 标「保存会被拒」);
  只写在正面清单通道里的标「宿主忽略」。不计入「本角色禁用」。
  > 历史口径（v0.18.0 当时）。**v0.20.1 起**写在正面清单通道里的段 / 上下文是「显式保留」（不是被忽略）: 面板按「负面名单点名且不在正面清单」判在裁。
- **`preset_rules[角色]` 手写成非法形态**: 镜像宿主 `resolvePresetRules` 的判据(含 exempt 先 `filter(Boolean)`), 整块标红、不显示其效果、不往里写。
- **正面清单 × 自有层工具**: 非 MCP 件只认显式禁用(可勾); 按需 MCP 件只读(在清单 = 放行, 不在 = guard 拒)。
- **手写非数组 / 非对象值 / 非字符串元素**: 读写一律 `arrList` / `objOf` 守卫, `preset_rules` 与正面清单的元素按宿主口径 `String` + 去空(`strList`)。
- `dispatch_composed` 派出的子代只看全局底线, 不看角色设置(表内有提示)。

### 3.3 第五轮多模型审查的处置(代码侧, 均带探针与变异)

| # | 点名 | 处置 | 证据 |
|---|---|---|---|
| ②a | 工具表整组开关逐成员预判结构性, 漏「合并后删空键」 | 豁免集 / 加裁集的写后值收口到 `nextAllowAfterMany` / `nextExtraAfterMany`(批量单点), 跨层判据 `allowWriteCrossesMany` 与 `updatePresetRules` 都从这里取; 整组开关按整组写后效果预判 | S36, X27 |
| ②b | `onChange` 恒传 `confirmed:true`, writer 守护在生产路径虚设 | 判据 + 确认 + 写入收口到 `commitRoleContext`; **只有**「判为结构性且确认通过」才传 `confirmed:true`, 非结构性传 `false` ⇒ writer 用最新 draft 重算, 判据过时变成结构性时拒写(fail-safe) | S37, X28 |
| ②c | 首次加裁经回落作用于同名主会话, 写前零披露 | `ctxRoleEval` 子代层对「这次勾选会写进 `preset_extra_deny` 且该角色未配主会话专属键且非 keep-only」的行标 `extraFeedsMain` ⇒ 「⚠跨层」徽标 + 悬停写明去向 | S38, X29 |
| ③ | `main_preset_allow[角色]=[]` 草稿被当显式正面清单, 保存丢键后一次放行可无确认翻转 | 「主会话侧已显式配正面清单」收口到 `mainAllowExplicit`(非空数组才算); `roleEffectiveAllow` 对空专属键按保存后语义跳过(继续回落共用键); 主会话页空清单警示拆成「草稿已清空(保存后回到未配置)」与「运行时空清单(全不可见)」两条 | S31, S39, X30; 差分 F24 不受影响 |
| ④ | 前缀判据不同源(`isCtxName(n,null)` 只认 fallback); `mode.kind` 传了未消费; 工具表 writer 内联 allow 逻辑 | helper 作用域缓存宿主下发前缀(`setHostPrefixes`, 组件每帧同步), 跨层判据与成员判定都用它; writer 消费 `mode.kind`(与名字类型不一致 ⇒ 不写); `updatePresetRules` 改走单点 | S37 / 差分 F24 |
| ⑤ | `ctxRoleDiff` 用 `strList` 而 `ctxRoleEval` 用 `arrList` | 统一原样(`arrList`)。措辞订正: 宿主对 `*_deny` 的「不归一」只限**运行时**(原样比较); **保存时** `map(String).filter(Boolean)` | 源码 |
| ⑥ | `listedBare` 的 `trim` 改写了规则身份 | 宿主 `bareContextName` 对前缀条目**也** `trim`(「section: foo 」与「section:foo」同义); 面板的成员判定改为同口径(`hostBareOf` / `hasCtxName`, `ctxRoleEval` 内 20 处), 工具名与自有层件仍原样比较 | S40, X31; **差分 F24**(真宿主 `explain_gate` 规则 = 面板勾选态) |
| ⑦ | `preset_rules` 的 `deny / exempt: null` 保存接受、运行时判非法 | 宿主 `resolvePresetRules` 把 `null` 当「未给」(与保存侧 `normalizePresetRules`、与 `allow:null` 一致); 面板 `roleRulesValid` 同步 | W7, M39; 差分 F25; S41, X32 |
| ⑧ | 非 MCP 自有层件在 keep-only 下的显式禁用执法路径 | 已有实测 W3b, §2 已引用 | — |
| ⑩ | 差分缺: 空 applicable / 跨层模式迁移 / 自定义前缀 / 首次加裁 / allow∩deny; 往返 / 端到端 / 禁用行三条链无变异 | 空 applicable ⇒ W6; 跨层模式迁移 ⇒ 端到端第 4 组(确认 → 新建 `preset_allow` → 保存 → 两页重比)已覆盖; 首次加裁 ⇒ S38; allow∩deny ⇒ F4 / F16; **自定义前缀: 宿主前缀是常量(`SECTION_PREFIX` / `CONTEXT_PREFIX`), 当前宿主不可能产生, 面板的同源改造是面向宿主升级的前瞻防御, 不设 fixture**; 三条链补 Y4(解释分叉 ⇒ F9) / Y5(变异宿主副本 ⇒ 往返①) / Y6(保护集兜底 ⇒ 禁用行) | 差分 75/0 |

如实说明: 差分对 writer「丢用户意图」类变异(例如主会话 writer 不物化回落名单)**不敏感** —— 面板与宿主对落盘配置的解释仍一致, 那类问题由 `probe-panel-ctx-role` 的 M3 / X6 覆盖; 差分证的是「解释一致」, 不是「意图保真」。

### 3.4 第六轮多模型审查的处置(16 条共识 + 7 条 needs_human)

| # | 点名 | 处置 | 证据 |
|---|---|---|---|
| 1 | ⑥的同口径只落到显示侧: writer 用原样比较 ⇒ 手写「section: foo」显示已禁但写值不变(静默 no-op) | writer 侧加 `hostSame` / `hostRemove` / `hostAdd`(别名删别名, 不再加 trim 后的新写法); `nextAllowAfterMany` / `nextExtraAfterMany` / `updateRoleContext`(子代层 extra 与显式禁用、主会话层 overlay / s / rest)全部改走它 | S42, X33; 差分 F24 / F26 |
| 2 | 冒烟跑在 0.17.0 宿主, 0.18.0 改动无真进程证据 | 沙箱矩阵加 **A8**(keep-only 空清单全裁 + 台账) / **A9**(`null` 字段不判非法)两条真进程场景; 修复 ② 仍是模块级(真 `save` W5 / W5c / 往返 ① + 真模块 `pickArr` W5d)—— headless 主会话没有 preset, 角色专属键的运行时半边在真进程里造不出来, 保存半边要调网关; 修复 ① 在差分探针(真模块 apply + depth=1 agent ⇒ `gateChild`, W1)与 0.17.0 真进程冒烟(数组路径等价)覆盖 | 矩阵报告 |
| 3 | 豁免集成员判定分叉(宿主原字符串 `Set.has` vs 面板裸名) | 宿主 `exemptBare` 按裸名归一(§2.1 第 5 条) | W8, M40; 差分 F26 |
| 4 | ②b 收口不完整: 工具表 updater 无 confirmed 重算 | `updatePresetRules(…, { confirmed })` 内重算 `allowWriteCrossesMany`, 结构性且未确认 ⇒ 拒写; 工具表单件 / 整组两处 `onChange` 镜像 `commitRoleContext`(只有确认通过才传 true) | S43, X34 |
| 5 | 子代页取消「显式禁用」实删两层共用条目, 无方向说明 | 子页 `why` 加「⚠ 两层共用: 在此取消会同时放开同名主会话角色」 | 文案 |
| 6 | `baseline_deny` 非数组时宿主回落 `DEFAULT_BASELINE`, 面板按 `[]` 求值 | `hostBaseline()` 单点 + `setHostDefaultBaseline` 每帧同步; **顺带修了 7 处对非数组的崩溃点**(`new Set(42)` / `.concat` / `.join` —— 手写 `baseline_deny: 42` 原会让面板整页报错, 六路盲审均未发现) | S44, X35; 差分 F29 |
| 7 | 冒烟字节账三口径未闭合 | 更正: 材料引用的 20,739 / 19,363 是子会话 `system/message` **事件整体**的 JSON 长度(含元数据), 不是提示文本长度; 提示内渲染段 ≈ 1,244 B, 段原文 ≈ 2,524 B(通用 + 角色) | §4.1 |
| 8 | 材料摘录伪影(§1.1 `tools.restrict` 贴两遍、§2.1 悬空半行) | 修材料脚本的抽取锚点(按单一匹配取行) | 材料构建 |
| 9 | 空数组语义多轨, 决策 A 未决的执法窗口 | §3.2 固化「空数组语义表」+ 命名「保存后语义」原则; 草稿清空警示写明「已落盘时运行时裁光」; 差集登记 known-diff; **决策 A 待用户** | §3.2 |
| 10 | 修复 ③ 全裁态无 warn / audit | §2.1 第 6 条 | W9, M41 |
| 11 | 差分缺: 豁免空白变体 / 同裸名双种类 / 空 raw preset_allow 删键 / `main_preset_allow=[]`+共用键 | 补 F26 / F27 / F28 / F29; 空 raw `preset_allow=[]` 的「删键翻转」经 **S45 实证不成立**(两态都是可裁集全裁, 无模式翻转) | 差分 83/0, S45 |
| 12 | 冒烟覆盖面 n=1 | 如实限定: 放行范围 = **depth>0 的 `section:` 段作废(真实子代理)**; `context:` 条目、豁免减法、`dispatch_composed` 入口仍由差分 / 沙箱 A2–A4 覆盖, 不冒充实测 | §4.1 |
| 13 | 处置表以编号代替内容, 不可复核 | 本表每条写「问题 / 处置」内容, 编号只作索引 | — |
| 14 | 「空数组」语义未被命名、无法被测试继承 | §3.2 | — |
| 15 | 「保护」语义在通道间相反 | 澄清: 上下文保护集(`PROTECTED_CONTEXT`, 宿主不裁 + 拒存)与工具面核心能力(`PROTECTED_MAIN`, 照裁只警示)是两个集合、两种语义, 文档分写 | docs |
| 16 | `explain_gate` 报「作废声明(retire)」但新 agent 整段不渲染 | 措辞改「作废: 新 agent 整段不再渲染, 存量会话追加作废声明」 | B6 |

needs_human 的核实结论: ① ref3 的空 raw `preset_allow=[]` 删键翻转 —— S45 实证不成立; ② 生产台账 16:33:31Z 的 fatal degraded —— 是**回归集里 27 个老探针 import 宿主模块时未设 `DSH_HOME`** 触发的启动自检噪声(无 agentId, 「tools 服务不可用, 将重试」), 不在冒烟窗口(16:34:35–16:38:10, 窗口内 fatal = 0); 登记 R16 待修回归 runner; ③ 决策 A 待用户; ④ `hostKeepsEmpty` 缺省 `false`(安全), 正面清单编辑器清空写的是 `main_preset_allow`(不写 `preset_rules.allow`)—— 两处担忧不成立; ⑤ lock / pending 不含前缀条目与自有层件 —— W2 / W14 已有探针; ⑥ 冒烟字节账见第 7 条, 「其他 4 个 cordis-sub 子代同效」**未核实**(台账只见其 own-tool-filter, 无 context-filter 事件)—— 更正为未核实; ⑦ `ctxKindOf`(组件内, 读 `ctxPrefixes`)与 `hostKindOf`(helper, 读 `HOST_PREFIXES`)同源(每帧同步同一份 `ctxGate.prefixes`)。

### 3.5 第七轮多模型审查的处置(17 条共识 + 7 条 needs_human; 无 P0)

| # | 第七轮问题 | 处置 | 证据 |
|---|---|---|---|
| 阻断① | 主会话层 keep-only 分支与负面叠加分支的显式禁用、`main_deny` 写入守卫仍按原样比较 ⇒ 带空白别名在主会话页「显示已禁、取消静默 no-op」 | 三处改 `hasCtxName` / `!hostSame`; 再勾时别名已在则不重复加 | S42b, X38 / X38b |
| 阻断② | raw `preset_allow=[]`(显式空清单 = 主会话全裁)时禁用一件非底线工具: 前后都是 `[]` 被相等判定短路 ⇒ 不弹确认, writer 却删键 ⇒ 主会话从全裁翻回负面叠加(ref3 反例成立) | `allowWriteCrossesMany` 在相等判定之前先判「键存在(数组, 含 [])且写后要删键 ⇒ 结构性」 | S45b, X37 |
| 阻断③ | 决策 A 未裁决 | **用户已裁决: 保持现状 + 已知差集登记**(§5) | §3.2 |
| 阻断④ | 工具表 × `preset_rules.deny` 的代码未在材料摘录 | 代码本就有: 勾选框 `disabled: … || roleExplicitHit(selectedPreset, n)` + ⛔徽标, 材料补摘录 | S22 / S25 |
| 阻断⑤ | `preset_allow=[]` 保存语义材料自相矛盾 | 澄清: `save` 对 `preset_allow` **原样透传**(不经 `normPresetMap`, 往返 ④ 实测保留); `normPresetMap` 的「默认丢空数组」只管 `main_preset_allow` / `main_preset_extra_deny` | 往返 ④, §1.2 |
| 跨 kind | 裸名不带种类 ⇒ `section:x` 的豁免落到 `context:x` 上(宿主与面板一致地错, 差分测不出) | 宿主 `bareContextKey` = `种类:裸名`; 面板 `hostBareOf` 同步 | W8d, M42; S46, X36; 差分 F27 |
| 4 子代 | 规则期内另有 4 个 `cordis-sub` 子代无 `context-filter` | **已核实**: 另一工作区(`<another-workspace>/…`)的长任务子代, 16:36:17.98 创建(比冒烟子代早 8.5 s), 台账 `contextRule.sections=0` ⇒ gate 时读到的配置还没有这条规则; 其 system 含段文本是「规则对已创建 agent 不追溯」的既定语义。写入时刻无台账记录, 时序解释不能 100% 证实。教训: 临时改生产配置的冒烟应用**专用 preset**; canary 的 tripwire 加「规则期内创建的每个同名子代 `contextRule.sections≥1` 或有 `context-filter`」 | 台账 / 会话日志 |
| 存量作废 | 「存量会话追加作废声明」无真进程实证 | 沙箱 A3 / A4 的 `trace` 记录 retire 标记(RETIRE_MARK), A4 断言「CUA 段以增量消息追加回来」; 材料引用 | 矩阵 A3 / A4 |
| 其余 | 修复 ② 沙箱集成、浏览器走查、EXEMPT_SUPPORTED 下发、非法记录标红、keep-only 文案条件、pending 通道声明、warn 去重等 | 登记 known-diff / 可上线后处理池(§5) | — |

### 3.6 第八轮多模型审查的处置(17 条共识 + 6 条 needs_human; 无 P0; 阻断①②④⑤与跨 kind 经五路独立核实通过)

| # | 第八轮问题 | 处置 | 证据 |
|---|---|---|---|
| 阻断① | 0.18.0「面板写规则 → 保存 → 真实子代」端到端零实证; 冒烟跑在 0.17.0 + 手写规则 | **发布链拆成两步**: client.js 不需重启(刷新页面即生效), host.v2.mjs 需用户重启。合入 main 后先用**真实面板入口**(浏览器)给专用角色写一条段规则 → 保存 → 派真实子代 → 核对 → 撤规则(此时宿主仍是 0.17.0, 但角色通道对子代的派生 0.17.0 已有, 证明的是「面板入口 → 落盘 → 执法」这一环); 用户重启后再跑一次完整 0.18.0 canary。两步都过才算放行 | canary 记录(versions.md) |
| 阻断② | tripwire「规则期内每个同名子代 sections≥1」是全称命题, 0 样本真空通过 | 改**存在式 + 对照**: ①规则写入时刻以宿主 save 的台账 / 文件 mtime 为准; ②规则期内创建的目标角色子代 ≥1 且其台账 `contextRule.sections≥1` 与 `context-filter` 事件都在; ③同窗口的无规则对照角色子代 `contextRule.sections=0`; ④插件加载证据(status.context_gate 存在 + CLIENT_VERSION); ⑤窗口内 fatal / gate-error(agentId 非空)= 0 | canary 计划 |
| 阻断③ | `main_preset_allow=[\"\"]`(归一后为空)被当显式正面清单; `preset_rules.allow=[]` 保存语义待核 | `saveNorm`(map(String)+去空)单点: 归一后为空 = 未配置(roleEffectiveAllow / mainAllowExplicit / 来源判定 / 草稿警示四处同口径); `normalizePresetRules` 对 `allow: []` 落盘保留 `[]`(§1.2, 往返实测) ⇒ 与运行时一致 | S47, X39; 差分 F31 |
| 阻断④ | 审计链缺摘录; 0.17.0 是否下发 default_baseline; 生产 keep-only 清单 ∩ known 普查 | 材料已补(effectiveAllow / status.rules / isContextName / CTX_LIKE_RE / arrList / strList / confirmWhy / 工具表行锁定与徽标); **0.17.0 status 已下发 default_baseline**(host.v2.mjs:3073, 面板 0.18.0 + 宿主 0.17.0 组合安全); **生产普查**: 五份 keep-only 清单 315 件全部在 lock(已注册 / 已观测)中 ⇒ 修复 ③ 对现网零影响 | 普查记录 |
| 存量作废 | 「存量会话追加作废声明」实证 | 沙箱 A3: 恢复已提交会话时追加 170 B 作废声明 system 消息(retire 标记), 不重发全文 | 矩阵 A3 |
| 决策 A 扩项 | `preset_allow=[]` 的同构全裁态未登记 | §3.2 表已有该行(作回落来源 = 空 keep-only 全裁); 主会话页顶部已有「全部不可见」警示 | §3.2 |
| 回滚兼容 | 0.18.0 面板写出的 `main_preset_extra_deny=[]` 在宿主回滚 0.17.0 后下次保存被丢 ⇒ 复活 | 写进 versions.md 回滚说明: 回滚宿主必须连面板一起回滚(同包发布, client 先生效的窗口期除外); 回滚后首次保存前检查专属键为 [] 的角色 | versions.md |
| 其余 | 静默拒写提示、member 分级与空批量守卫、前缀同源后半边(宿主常量)、`baseline_deny=[42]` 元素级守卫、`null/0` 强转字符串、过期注释、R16、浏览器走查 | 可上线后处理池(浏览器功能性走查并入 canary 第一步) | §5 |

## 4. 验证

| 关卡 | 结果 | 证据 |
|---|---|---|
| 宿主角色通道行为(钉住既有实现 + 五处修复) | ✅ 205/0 | `scripts/probe-context-gate.mjs` V 组 14 项、W 组 36 项(含 W6 空 applicable 执法 / guard / 派生视图一致性, W7 `null` 口径, W8 豁免裸名 / 跨种类, W9 全裁台账); 变异 M29–M42 全转红 |
| 面板渲染、勾选落盘、确认与守护 | ✅ 107/0 | `scripts/probe-panel-ctx-role.mjs`(断言 S / M / G / O / V 组 + 变异 X1–X38 全转红; 含直接加载 helper+writer 块的守护测试、整组写后效果真调、writer 同口径(两页)、工具表 updater 守护、底线回落口径、raw [] 删键即结构性、跨种类不互认、归一后为空 = 未配置) |
| **面板 ↔ 宿主差分** | ✅ 85/0 | `scripts/probe-panel-host-parity.mjs`: 30 组配置(含原样元素 / 重复元素 / 继承行冗余 / 带空白前缀条目 / `null` 字段 / 豁免空白变体 / 同裸名双种类 / `main_preset_allow=[]`+共用键 / 非数组 baseline) × 两个角色页, 真宿主模块的 `explain_gate` 规则逐行 = 面板勾选态; MCP 件 = guard 结果; **保存往返** 4 组(+ Y5 变异宿主副本); **writer 端到端** 4 组; 禁用行绕过界面触发不改 draft; 变异 Y1–Y6 全转红 |
| 全量回归集 | 见 versions.md | 63 项, 工作树内按清单全跑 |
| 沙箱实机矩阵 | 见 versions.md | v0.17.0 的 A1–A7 矩阵指向本版重跑 |
| 多模型审查 | 见 versions.md | moa_analyze 三轮 |

### 4.1 未实测(如实)与发布前冒烟(用户裁决 2026-11-27, 已通过)

- 浏览器实机观感(探针是 mock React 渲染, 不是真浏览器)。
- **角色通道 × 真实子代理 depth>0 的段作废** —— 第五轮六路盲审一致认为「源码级真调用 + 沙箱矩阵」不足以放行(接缝「真实子代理组装消费该规则」无证据, 失败模式是静默 fail-open)。用户裁决**发布前冒烟**, 已于 2026-11-27 00:34–00:39 北京在**生产宿主**(当时运行 0.17.0 代码; 角色通道对子代的派生在 0.17.0 已存在, 不依赖 0.18.0 上线)实跑:
  - 目标段 `role-brief:cordis-sub`(真实、depth=1 子代专属、约 1.2KB、非保护集); 规则通道 = 0.18.0 新入口写的同一通道 `preset_extra_deny["cordis-sub"] = ["section:role-brief:cordis-sub"]`(直接写生产 config, 先备份, 跑完原样还原); 派单走通用 `subagent`(真实 depth=1 子代, 不是 `dispatch_composed`)。
  - 三阶段对照(子会话 header 均 `delegationDepth:1, agentPreset:"cordis-sub", origin:"subagent"`, 走 `gateChild`):

    | 阶段 | 子代理 `explain_gate` 上下文治理行 | 子代理自报系统提示含段文本 | 子会话日志 `system/message` 事件 | 台账 |
    |---|---|---|---|---|
    | 规则前 | 作废 0 字节 | 有 | 20,739 B(JSON, 含元数据), 含段文本 | `depth:1 preset:cordis-sub`, gate-error 0 |
    | 规则期 | **作废段原文 2,524 字节; `✂ section:role-brief:cordis-sub`** | **没有** | **19,363 B, 不含段文本**(新 agent 整段不出现) | `ev=context-filter sections=[role-brief:cordis-sub] action=retire(section)`; gate-error 0 |
    | 撤规则后 | 作废 0 字节 | 有 | 20,739 B, 含段文本(与基线事件长度一致) | gate-error 0 |

  - 字节口径(第六轮审阅指出三口径未闭合): 20,739 / 19,363 是 `system/message` **事件**的 JSON 长度(含元数据), 不是提示文本长度; 提示内渲染段 ≈ 1,244 B; `explain_gate` 的 2,524 B 是该段在两次组装中的原文累计(通用铁律 + 角色专属两块)。
  - 结论: 接缝有实证; 规则起效与撤销都可观测、可复核。**放行范围如实限定**: depth>0 的 `section:` 段作废(真实子代理, 通用 `subagent` 入口); `context:` 条目、豁免减法、`dispatch_composed` 入口仍由差分 / 沙箱 A2–A4 覆盖, 不冒充实测。
  - 如实记录: 规则生效的约 3 分钟内另有 4 个 `cordis-sub` 子代被创建(台账见其 `own-tool-filter`), **但未见其 `context-filter` 事件, 是否同样少了该段未核实**。
  - tripwire 判据应为「三阶段窗口内 fatal / gate-error = 0」: 窗口 16:34:35–16:38:10Z 内为 0; 全库另有 16:33:31Z 一条 fatal `context-gate-degraded`(无 agentId, 「tools 服务不可用, 将重试」)—— 来源是回归集里老探针 import 宿主模块时未设 `DSH_HOME` 触发的启动自检噪声(R16), 与子代执法无关。
  - **上线 canary(2026-11-27 05:38–05:40 北京, 用户 05:36 重启后; 宿主 0.18.0 已加载)**: 规则经配置文件写入(与面板写出的 JSON 形态相同; 浏览器面板走查因 cua 授权未完成, 如实未做), 先快照后逐键还原。
    - 写入 05:38:56, 还原 05:39:43(47 秒窗口), 配置 diff 只含 `preset_extra_deny`, 还原后与快照字节一致。
    - 规则期子代 `40852e3a`(depth 1 / cordis-sub / subagent): `explain_gate` 报「作废段原文 2524 字节; ✂ section:role-brief:cordis-sub — 作废: 新 agent 整段不再渲染, 存量会话追加作废声明(retire)」(0.18.0 措辞 ⇒ 宿主版本确认); 自报系统提示「没有」该段; 子会话 system/message 19,363 B 不含段文本; 台账 `contextRule.sections=1` + `context-filter` 对该 agent; 窗口 fatal / gate-error(agentId 非空)= 0。
    - 撤规则后子代 `29c7e238`: 作废 0 / 自报「有」/ system 20,739 B 含段文本 / 台账 sections=0。
    - 重启后窗口(05:36:50 起) fatal / peer-missing / gate-error(agentId 非空) 均为 0。
    - 修复 ③④ 的真进程证据 = 沙箱矩阵 A8 / A9(52/52, 05:3x 本版代码重跑), 生产未另造专用 preset。
    - 未做(如实): 浏览器面板入口的实际点击(cua 连 Edge 超时); 用户自行打开「👥 子代理按角色」页即可看到 0.18.0 面板(版本徽标 0.18.0)。
- 干净检出时 `probe-post-restart-verify` 依赖 git 忽略的 `release-out/` 目录(需先跑 `release-export.mjs`), 否则假红。

## 5. 已知存量缺口(登记 roadmap)

- R12: 子代角色页的**工具表**勾选态仍不看 `preset_rules.deny`; 本版只做了显示层(「⛔显式禁用」徽标 + 表头注明)。
- R13: `main_preset_allow` 的空数组保存仍被丢弃(设计如此: 那里的 `[]` 是「裁掉全部」; 面板「清空」只在草稿里, 文案已写明); `main_preset_extra_deny` 一半已修(§2.1)。
- R14 / R15: 宿主向面板输出共享判据或按角色派生视图; `preset_allow` 一键两义与 `preset_rules` 两层共用的通道分层。
- R16: 回归集里 27 个老探针 `import` 宿主模块时未设 `DSH_HOME`, 启动自检把 fatal `context-gate-degraded` 写进**生产**台账(无 agentId, 「tools 服务不可用」), 污染 canary tripwire 判据; 修法 = 回归 runner 给子进程统一设临时 `DSH_HOME`(要逐个核对依赖生产 profile 的探针)。
- 可上线后处理池(第七轮): 修复 ② 的沙箱集成用例(需带 preset 的 headless 或预发); 浏览器实机走查四流程(别名取消 / 结构确认 / stranded 锁定 / 空清单警示); `EXEMPT_SUPPORTED` 由宿主下发(R14); 非法 `preset_rules` 记录在面板标红; keep-only 文案补「显式 deny 只在正面清单交集内生效」; pending 通道对工具名有影响的声明改写; warn / audit 去重; `baseline_deny=[42]`(数组内非字符串)未守卫。
- 第八轮可上线后池: writer 静默拒写的用户提示(mode.refuse / kind 不符 / 记录非法 / MCP 只读 / 旧宿主 stranded); member 分级与「空批量删键」守卫; 宿主前缀同源后半边(宿主 bareContextKey / isContextName 硬编码字面量); `baseline_deny=[42]` 元素级守卫; 保存侧 `null/0` 强转为字符串条目(0.15 起既有); 两处过期注释; R16。
- 决策 A(**已裁决 2026-11-27 01:54 北京: 保持现状 + 已知差集登记**): `main_preset_allow[角色] = []` 已落盘的手写态下, 运行时 = 可裁集全裁、面板按保存后语义 = 未配置(§3.2 known-diff, 草稿清空警示写明「已落盘则运行时裁光」)。不改运行时也不持久化 `[]`: 现网无此态, `[]` 只能手写产生。
