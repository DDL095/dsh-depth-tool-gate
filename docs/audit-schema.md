# audit-schema — dtg 台账字段字典

台账路径：`$DSH_HOME/logs/depth-tool-gate/audit.jsonl`（append-only，每行一 JSON 事件）。

时间戳统一为 ISO 字符串（UTC）；面板按本地时区显示。

## 事件类型

### 1. 子代理诞生裁剪（gateAgent 常规路径）

| 字段 | 类型 | 含义 |
|---|---|---|
| ts | ISO 字符串 | 事件时刻 |
| agentId | string | 子代 agent id |
| depth | number | delegationDepth（>0=子代） |
| preset | string | header.agentPreset（空串=无） |
| denied | number | 本次裁掉的件数（生效的 deny 数） |
| pendingDenied | string[] | 其中处于 pending 态（待裁决）的工具名 |
| missing | string[] | 名单中运行时未见的名（缺名跳过，不炸） |
| visibleAfter | number | 裁后可见面大小 |
| supplemented | number | 仅在有补挂时出现：补挂的工具件数 |
| supplementedNames | string[] | 仅在有补挂时出现：补挂的工具名 |
| supplementedFromSnapshot | number | 补挂中**取自派发时快照**的件数（快照 = 子代理面与主会话此后怎么变无关） |
| supplementedFromLive | number | 补挂中取自主会话实时面的件数（快照缺失时的回落路径；非 0 说明该子代理面可能随主会话漂移） |
| claimCount | number | 该子代理被闸门认领的次数；>1 = 它被续派过（冷恢复会重新物化 agent 并再次过闸） |
| lockNewNames | number | 仅在本次有新名入闸时出现：**lock 中全部 `pending` 件的总数**（非「本次新增」数）。本次新增量看 `pendingDenied` 的增量 |
| skipped | string | 跳过原因（no-agent-ctx / no-tools-service / disabled 等，与裁剪计数互斥） |

### 2. 主会话裁剪（gateMain）

| 字段 | 含义 |
|---|---|
| mode | `deny`=按名单裁 / `allow`=正面清单 keep-only |
| denied | deny 模式下=裁掉件数；allow 模式下=清单长度 |
| allowed | 仅 allow 模式：实际生效的件数 |
| missing / visibleAfter / pendingDenied | 同上 |

v0.18.0 起 allow 模式另有一条**独立事件** `ev="keep-only-empty"`（`scope:"main"`、`preset`、`allow` = 清单长度、`missing` = 清单里此刻未注册的名，最多 20 个；severity warn）：正面清单为空、或清单里的工具此刻都没注册 ⇒ **可裁集**全裁时告警。看到它 = 该主会话的**可裁集**已被裁光（不可裁件与 preset 自带件仍可见），去面板核对该角色的正面清单 —— 按优先级取单一一份：`preset_rules.allow`（记录合法才算）> `main_preset_allow[p]` > 回落 `preset_allow[p]`。

### 2b. 动态组装子代（gateComposed，`dispatch_composed` 派出的子代）

`preset` 字段形如 `(composed:<标签>)` —— 这是识别动态组装子代的标志（常规子代记的是 `header.agentPreset`）。

| 字段 | 含义 |
|---|---|
| allowed | 进入继承层 `restrict({allow})` 的件数 = allow ∩ 可裁名集合 − 底线件 |
| baselineBlocked | 被当前 `baseline_deny` 拦下的件数（不入名单、不补挂；命中时另记事件 `composed-baseline-block`） |
| droppedUnknown | = allow 总数 − allowed − baselineBlocked，即名单里**既不在可裁集、也未被底线拦截**的名字数。它**包含随后补挂成功的名字**（例如只在当前平台注册的 shell 件），所以不等于「被丢弃数」；真正被丢弃的是其中补挂时找不到定义的（日志 `composed 补挂无定义(…)`） |
| knownCount | 该子代可裁名集合的大小（分母） |
| supplemented | 补挂件数：allow 名单里**不在可裁集**的名字（preset 行工具），其定义注册到子代 own 层 |
| supplementedNames | 补挂的工具名清单 |
| supplementedFromSnapshot | 补挂中取自**派发时快照**的件数 —— 快照保证子代面与主会话此后怎么变无关 |
| supplementedFromLive | 补挂中取自主会话**实时面**的件数（快照缺失时的回落路径）；非 0 说明该子代面可能随主会话漂移 |
| claimCount | 该子代被闸门认领的次数；**>1 = 它被续派过**（续派会冷恢复并重新物化 agent，再次过闸；只有预挂未过期 —— 派发后 60 s、认领不续期 —— 时才认领到同一份 allow 名单） |
| visibleAfter | 裁后可见面大小（补挂计入） |

判读要点：**同一个 agentId 出现多条记录**是正常的 —— 首次创建一条，每次续派再一条。判断"续派后工具面有没有变"，比 `visibleAfter` 是否相同；`claimCount>1` 且 `visibleAfter` 变了，说明该子代续派时换了面（预挂过期后的续派会掉到常规 deny 裁剪的结果，面会变化）。

### 3. preset-denied（preset 访问控制）

| 字段 | 含义 |
|---|---|
| ev="preset-denied" | 类型标识（红行） |
| preset | 被禁 preset id |
| degraded | boolean——true=restrict 失败走了 deny 全量兜底（fail-closed），false=最小回报面成功 |
| restrictApplied | !degraded |

### 4. role-brief-missing（岗位引导缺失）

| 字段 | 含义 |
|---|---|
| ev="role-brief-missing" | 类型标识（红行） |
| brief | 角色名 |
| reason | both-missing（_common+角色文件双缺）/ role-missing（只缺角色文件：仍注入 _common.md 通用段）/ section-failed（注入异常+error 字段） |
| impact | 影响描述（both-missing：子代无 role 引导；role-missing：只注入通用段，无岗位专属引导） |
| common | 仅 role-missing 时出现，值 `true`（通用段已注入） |

### 5. 治理事件（红行）

`ev` 字段用于把治理事件与常规裁剪记录区分开，面板按 `ev` 标红：

| ev | 含义 |
|---|---|
| config-corrupt | 配置文件读取失败，本次裁剪回退到内置缺省 |
| config-rebuilt-from-panel | 配置文件损坏/缺失时由面板保存重建 |
| lock-corrupt | 闸门文件结构损坏，按锚定模式重建（新名按 pending 拦截） |
| gate-error | 裁剪过程抛异常（fail-open，不阻断会话启动） |

### 6. 上下文控制面（v0.17.0）

名单里的 `section:<段名>` / `context:<上下文名>` 条目与被点名的自有层工具（如 `cua_run_code`）由这一组事件留痕。
规则**随 agent 固定**（agent/created 或切 preset 重裁时派生），所以这些事件是**每 agent 一条**，不是每步一条。

| ev | 何时出现 | 关键字段 | 读法 |
|---|---|---|---|
| （裁剪记录上的）`contextRule` | 常规裁剪记录（子代理 / 主会话 / composed / preset-denied）确有上下文规则时附加 | `sections` `contexts` `ownTools` `deferred`（各为件数） | 规则生效痕迹；四个数全为 0 时**不出现**该字段（零噪声） |
| `context-filter` | 该 agent 的规则里确有段或上下文命中 | `sections[]`（作废）`contexts[]`（过滤）`action` `source` | `action` 固定 `retire(section)|filter(context)`；`source` = 名单来源（如 `main_deny∪角色加裁…`） |
| `own-tool-filter` | 名单点名了自有层工具（已确认或待核验） | `ownTools[]` `deferred[]` `definitionsWrap` | `deferred` = gate 时尚未注册的名字（如 CUA 晚于 agent/created 注册），出现后若核验为自有层即隐藏+拒调、若晚注册进继承层则执行侧补拒、**无法核验（定位不到调用方 agent / `view()` 抛错）一律保守拒**；只有"核验通过且既非自有层、此刻也不可见（真缺名）"才不处置；`definitionsWrap=failed` 表示定义隐藏已降级（只剩 guard 拒调） |
| `context-rule-protected` | 名单命中核心保护集（派生时拒绝；`scope:"save"` = 面板保存被拒；`scope:"runtime"` = 运行时二次拦截） | `names[]`（带前缀原样） | **警示**：配置里有想裁保护段的条目，已拒绝 |
| `context-rule-keep` | keep-only（正面清单）模式下正面清单里出现前缀条目（v0.20.1 起） | `names[]`（带前缀原样）`mode:"allow"` `preset` | **显式保留**：负面名单（`main_deny` / 角色加裁）里的同名条目不再作废它；`preset_rules[p].deny` 点名的仍裁。每 agent 一条，`severity:"info"` |
| `context-rule-unsupported` | v0.17.0–v0.20.0：keep-only 模式下正面清单里出现前缀条目 | `names[]` `mode:"allow"` | 历史事件（**v0.20.1 起不再产生**，旧台账里仍有）：当时已忽略 |
| `context-filter-required` | 名单命中的上下文带 `required:true`（不裁） | `names[]` | 每 agent 只记一次 |
| `context-filter-complete-skip` | 名单命中的段是 `complete` 段（整份提示替换段，不可作废） | `names[]` | 每 agent 只记一次 |
| `context-filter-error` | 组装过滤器抛异常（本次**不裁**，宁可多带指令）；`scope:"definitions"` = 原型包装内的定义过滤抛异常（原样下发，guard 仍拒调） | `err` | `severity:"fatal"`；告警与台账**同节流** 60s（持续失败不按步刷盘）；组装侧失败同时写进 `explain_gate.contextGate.last.error` |
| `context-gate-degraded` | 启动自检失败：`ToolsService.prototype.definitions` 不可包装（宿主升级后改名/挪位/不可写），或自检调用未经包装 | `err` | `severity:"fatal"`；同时写 `logs/depth-tool-gate/DEGRADED`，面板显示降级条，`wrapKind="degraded"`。DEGRADED 块头带 `[进程 <boot> 实例 <id>]`：同实例同因只留一块（重试不追加）；实例卸载时带走自己的块；新进程代际的实例认领并清掉旧代际的块；同进程内别的存活实例的块互不误删。**只降"定义隐藏"**：段/上下文过滤照常，guard 照拒（沙箱 A7 实测）；失败会回滚本次安装；agent 创建/面板读取时重试（存活探测每次都做，重装按 30s 节流；成功后清掉自己写的 DEGRADED 段） |
| `context-gate-held` | **让渡**（不是故障）：原型包装正由另一个存活实例持有，本实例不抢占 | `err` | `severity:"warn"`；同一原因只记一次（重试不刷）；**不写** DEGRADED 文件。`wrap` 仍为 `failed`、`wrapKind="held"` ⇒ 面板降级条照常但文案说明是让渡（本实例的自有层"定义隐藏"不可用，guard 照拒）；让渡不计入重装节流，对方卸载后下一次面板读取/agent 创建即接管 |
| `context-gate-restored` | 定义包装从不可用（降级或让渡）恢复为可用 | — | `severity:"info"`；首次安装成功不记，只记"恢复" |
| `composed-fallback` | composed 子代裁剪中途抛错，落回常规 deny 裁剪兜底（本次建的作用域、guard、补挂件已拆除） | `err` | `severity:"warn"`；提醒子代的面由标签 keep-only 面变成了常规 deny 面（既有的兜底语义，此前没有任何事件） |

主会话闸门三态、首启默认配置、组装底线拦截与 `create_goal` 影子相关事件：

| 事件 | 触发 | 字段 | 备注 |
|---|---|---|---|
| `composed-baseline-block` | 组装子代认领时，预挂 allow 里混进了当前 `baseline_deny` 的件（派发后配置变更、旧版残留预挂） | `agentId` `depth` `label` `names[]` | 这些件不入 keep-only 名单、不补挂（`dispatch_composed` 单件豁免） |
| `main-gate-invalid` | `config.main_gate` 不是布尔：按「未设置」处理（沿用旧行为） | `value` `where` | `severity:"warn"`；60 s 节流 |
| `main-gate-invalid-save` | 面板保存时给了非布尔的 `main_gate`（拒存） | `value` | — |
| `config-default-written` | 首次启动落盘默认配置（带 `main_gate:false`） | `path` `main_gate` | 正常事件，每个 profile 一条 |
| `config-default-write-failed` | 首次启动默认配置落盘失败（不阻断启动） | `err` | 面板保存时会再建配置文件 |
| `goal-shadow-registered` | 给某 agent 挂上了 `create_goal` 影子工具（注册在该 agent 自己的层） | `agentId` `depth` `preset` | 仅当 `create_goal_shadow_presets` 非空、depth=0、preset 在允许集、面内无其它 `create_goal` |

v0.17.0 多模型复核后补充的事件（都是 fail-loud 用途，正常运行为零条）：

| ev | 何时出现 | 关键字段 | 读法 |
|---|---|---|---|
| `context-rule-error` | 规则派生自身抛异常 | `err` | `severity:"fatal"`。**不影响同路径的工具裁剪**（restrict 照常落地）；该 agent 按**保守回退**处理：前缀条目照常派生，不带前缀的非豁免工具名全部进 `deferred`（guard 在执行侧核验后拒），规则对象上 `fallback:true` |
| `context-verify-error` | 自有层核验失败（`view()` 抛错或返回形状漂移） | `err` | `severity:"fatal"`，60s 节流。定义侧按"无法核验 ⇒ 不隐藏"，执行侧按保守姿态拒调 —— 两侧都不静默放行 |
| `context-name-invalid` | 名单里有畸形前缀条目（小写 `section:` / `context:` 后为空） | `names[]` | 已忽略（不当作工具名）；`severity:"warn"` |
| `context-name-suspicious` | 名单里有"字母 + 冒号"但前缀不是小写 `section:` / `context:` 的条目（如 `Section:foo`、`vendor:tool`、漏写前缀的裸保护名） | `names[]` | **只提示、不改通道**：照旧按工具名走原通道（与 0.16.15 一致，含冒号的合法工具名不受影响）；`severity:"warn"`；同一份名单只报一次 |
| `context-rule-unobserved` | 名单点名的段/上下文在本进程**观测过的**同类清单里从未出现（段只跟段比、上下文只跟上下文比；"曾观测名集"不受运行时清单上限淘汰影响）；只在已观测过至少一个段/上下文之后才报；同一份"未观测名单"每进程只报一次 | `names[]` | 规则不会命中；`severity:"warn"`；可能是拼错、宿主改名，或该名字只出现在尚未出现的 agent 类别里；`explain_gate.contextGate.rule.unobserved` 按同一口径**读时现算**（名单点名的段之后出现并被作废，就不再列入） |
| `context-filter-empty-skip` | 名单命中的段没有可撤回文本（空段，典型为 prompt-slim 在子代 preset 作用域注册的同名空段；或上游已作废） | `names[]` | 保持不动，不把空段"非空化"成作废声明；每 agent 只记一次 |
| `deferred-late-registered` | 名单点名的名字晚于裁剪才注册进**继承层**（restrict 当时按未知名跳过） | `name` | guard 在执行侧补拒，不留缺口；每 agent 只记一次 |
| `own-tool-promote` | 闸门时未注册的名单件，之后在使用点（定义过滤或 guard）核验为**自有层** ⇒ 就地升级进 `ownTools`（`deferred` → `ownTools`；`explain_gate.contextGate.rule.promoted` 记名） | `agentId` `name` `source` | 每 agent 每名只记一次；此后走 `ownTools` 直判，不再每步核验。此前这类件永远停在 `deferred`（`own-tool-filter.ownTools` 长期为空），诊断把它和"闸门时已在自有层"混报成同一桶 |
| `context-rule-regate` | 插件（重新）挂载后，对存活 agent 按**登记的原始入参**重算上下文规则（段作废 / 自有层规则 / 补挂豁免）的汇总；重算出的规则 `source` 带 `(重挂载重算)` 后缀 | `restored` `fallback` `absent` `skipped` `failed` `recipes` `registered` | 只重算随模块实例清零的那部分：`restrict` 与 guard 挂在 agent 作用域上，重载不影响、不重挂。进程首次启动（登记表为空）不留痕。`restored` = 实际重算且拿到正常规则的 agent 数（零名单的 agent 本就无规则，不计）；`fallback` = 重算时派生异常、拿到保守回退规则的 agent 数（验收看 `restored=N` 且 `fallback=0`）；`absent` = 登记在册但不在这次枚举里的条数（不重算、不删）；`skipped` = 本实例已派生过、无需重算；**登记清理只走 `agent/disposed` 与超限两条路**——挂载期枚举若不全（宿主过滤 / 懒加载），不在枚举里的 agent 登记原样保留。重算会保留使用点归因标记（`promoted`），来源后缀不随多次重载累积 |
| `context-rule-regate-failed` | 重算单个 agent 的规则时抛错（挂载期 `path:"mount"` / 懒重算 `path:"lazy"`） | `agentId` `path` `err` | `severity:"fatal"`（该 agent 的规则没恢复 = 定义侧放行）。懒重算失败后本实例内不再重试（否则每次取清单都重算一遍并刷台账），其规则与段作废待下次 `agent/created` |
| `context-rule-regate-skipped` | 重挂载重算未能执行（宿主 `agents` 服务不可用） | `reason` | `severity:"warn"`。定义过滤侧仍有懒重算兜底（该 agent 首次取模型面清单时按登记现算，记一条 `own-tool-filter`、`source` 同样带后缀，不记 `context-rule-regate`）；段作废要等它下一次 `agent/created` |
| `context-wrap-lost` | 面板读取/agent 创建时的存活探测（每次都做）发现原型上的包装已被顶替、绑定到了别的实例或原型链漂移 | `err` | `severity:"fatal"`；随后自动重装（重装按 30s 节流；console 告警 60s 节流，台账每次都记） |
| `protected-name-drift` | 见过 ≥3 个**不同 agent**（按 agentId 计，同一 agent 销毁重建不重复计）的组装后，此后每次组装复核：核心保护集里有名字在本进程观测过的段与上下文里从未出现 | `names[]` | 宿主可能已改名/移除该段，或它只在特定 agent 类别出现 ⇒ 请复核 `PROTECTED_CONTEXT`；同一份"缺席名单"每进程只报一次，之后新出现的缺席仍会报 |

`ondemand-guard-denied`（R8）在 v0.17.0 起可能带 `kind:"own-tool"`：拦的是名单点名的自有层工具（非 MCP 按需加载件）。

`explain_gate` 的 `ownTools[]`（guard 视图，只含自有层件）条目带 `bucket` 归因，`blocked[]` 的 `reason` 与之同步：

| `bucket` | 含义 | 定义侧 | 执行侧 | 出现在 |
|---|---|---|---|---|
| `gate` | 闸门派生规则时该件已在自有层（`ownTools`，且不在 `promoted` 里） | 隐藏 | 拒 | `ownTools[]` + `blocked[]` |
| `use-point` | 闸门时未注册（进了 `deferred`），之后核验为自有层；含已就地升级的 `promoted` | 隐藏 | 拒 | `ownTools[]` + `blocked[]` |
| `inherited-late` | 此刻登记在**继承层**（晚于裁剪才注册） | 不隐藏 | 补拒（台账 `deferred-late-registered`） | 只进 `blocked[]`（面板对 `ownTools[]` 统一按"定义不可见"口径展示，故不混入） |
| `pending` | 闸门时未注册，此刻既不在本 agent 自有层、也不在继承层（只在别的 agent 的自有层里，或视图核验失败） | 不隐藏 | guard 现判（真缺名则放行） | 只进 `blocked[]` |
| `dtg-supplement` | dtg 自己补挂的件（`registered` 豁免登记在册），先于规则分支判定 | 不隐藏（豁免） | 不因名单拒 | 只进 `ownTools[]`，状态 `visible(dtg补挂)`，不冒报"定义不可见+调用被拒" |

`use-point` 的判定是读时现算：`ownTools` 里带 `promoted` 标记，或此刻核验确实在本 agent 自有层。

### 7. 工具文案覆盖（v0.19.0，`config.tool_text_override`）

详见 `docs/tool-text-override.md` 第 8 节。正常运行时，每个「带着非空覆盖表诞生」的 agent 记一条 `text-override`；其余事件都是 fail-loud 用途（出了问题才有）。

| ev | 何时出现 | 关键字段 | 读法 |
|---|---|---|---|
| `text-override` | agent 创建时冻结了非空覆盖表；**或**包装不可用导致该 agent 冻结为空（`suspended:true`） | `agentId` `depth` `preset` `tools` `fields` `unverified[]` `missed[]`；suspended 时 `wrap` `reason` | `tools` = 表内工具数（含未注册名），`fields` = 有效文本字段数；`unverified` = 此刻未注册 / 读不到面、留待延后裁定的名字（**不是**「未知工具」结论），`missed` = 现行 schema 里没命中的参数路径。`suspended:true` = 文案覆盖此刻不可用（failed / held）：该 agent 原文照发，恢复后也不改写它 |
| `text-override-error` | agent 创建时快照抛异常（`scope:"snapshot"`）；或组装包装内改写抛异常（`scope:"assemble"`） | `err` `scope` | `severity:"fatal"`。出错的那次模型拿到原文，裁剪 / 组装 / 执行不受影响；snapshot 与 assemble 的台账都每次记，assemble 的**控制台告警** 60s 节流。累计次数见 `status().text_override.snapshotErrors / applyErrors`（面板降级条） |
| `text-override-wrap-failed` | `SystemPrompt.prototype.assemble` 包装装不上（宿主形状变了，`wrap` = failed）；或行为级自检判定「装了却从未被走到」 | `err`；后者带 `dropped` | `severity:"fatal"`。覆盖不生效、原文照发；agent 创建 / 面板读取时按 30s 节流重试。`dropped` = 因「未被走到」被清空的存量快照数 |
| `text-override-wrap-lost` | agent 创建 / 面板读取时的存活探测发现原型上的包装已被顶替或原型链漂移 | `err` `dropped` | `severity:"fatal"`。**先清空存量快照**（`dropped` = 受影响的运行中 agent 数：它们保持原文，不会在重装后中途变成覆盖文），再重装（重装 30s 节流，console 告警 60s 节流，台账每次都记） |
| `text-override-held` | **让渡**（不是故障）：包装正由另一个存活实例持有，本实例不抢占 | `err` | `severity:"warn"`；同一原因只记一次。本实例的 agent 冻结为空（记 `text-override` + `suspended:true`）；让渡不计入重装节流，对方卸载后下一次 agent 创建 / 面板读取即接管 |
| `text-override-restored` | 包装从不可用（failed / held / 丢失）恢复为可用 | — | `severity:"info"`；首次安装成功不记，只记「恢复」。恢复只对**之后创建**的 agent 生效 |

插件卸载时也会清空存量快照（不单独记事件；有受影响的 agent 时出一条 console 告警「已放弃 N 个运行中 agent 的文案覆盖」）。

### 8. 配置写入保护（面板保存与运行时硬保护）

面板保存（`gateSvc.save` / `gateSvc.rule`）与主会话运行时硬保护经这一组事件留痕。agent 走修订脚本（`scripts/config-revise.mjs` 的 `plan` / `apply` / `rollback`）写入**不写本台账**，它写的是修订账本 `<profile 目录>/depth-tool-gate.revision-log.jsonl`（字段见 [config-revision-guide.md](./config-revision-guide.md) 第 12 节）；脚本的 `rule`（作用域裁决）除写修订账本外，由宿主记一条 `lock-scoped-rule`。两级保护的语义与流程同见该规范第 3、6 节。

| ev | 何时出现 | 关键字段 | 读法 |
|---|---|---|---|
| `config-saved` | 面板保存成功（`who:"panel"`），或裁决按钮追加成功（`who:"rule"`，另带 `target` `added[]`；作用域裁决改到配置时另带 `scope` `preset` `key` `decision`） | `who` `keys[]` `changed` `beforeHash` `afterHash` `backup` `protectedConfirmed` `protected[]` `normalized[]` `counts`；损坏态下面板保存整份重建时另带 `rebuiltFromCorrupt:true` | `severity:"info"`。`protected` = 本次修订使主会话**新致不可见**的官方核心件（软保护）；`protectedConfirmed` = 用户勾了确认为 `true`，无命中为 `null`；`normalized` = 保存时被规范化的键（如丢弃的显式空 `main_preset_allow[p]`）；`backup` = 写前自动备份文件名；`counts` = 各键前 → 后件数 |
| `config-save-rejected` | 面板保存被拒，磁盘未改 | `reason` `who?` `err` `hash?`（当前 hash；返回体里叫 `currentHash`）`names[]?`（最多 20 个） | `severity:"warn"`。`reason`：`self-protected`（硬保护：`names` = 将从无 keep-only 清单的主会话丢失的 dtg 自注册工具）/ `protected-unconfirmed`（软保护：`names` = 将新致不可见的核心件，须 `confirmProtected:true`）/ `config-changed`（CAS：配置已被其它窗口或 agent 改过）/ `backup-failed` / `invalid` / `config-corrupt`（仅 `rule` 通道：损坏态下无草稿可重建）。作用域裁决通道另有：`ruling-unsupported`（该作用域对该件无动作，不写）/ `expanded-unconfirmed`（放行型未确认）/ `scope-not-pure`（落盘后复算，目标作用域之外的面变了，已回滚）/ `lock-write-failed` / `verify-failed` |
| `lock-scoped-rule`（形态 A，`who:"rule"`） | 按作用域裁决通道落盘成功（面板「⚖ 按作用域裁决」或脚本 `rule`） | `who:"rule"` `names[]` `scope`（`main` / `child`）`preset` `decision`（`allow` / `deny`）`key`（落到的配置键；记录型为 `null`）`expandedConfirmed`（放行 ⇒ `true`，否则 `null`）`stateBefore` / `stateAfter`（恒为 `"pending"`：裁决不改闸门状态）`beforeHash` `afterHash` `placements[]`（`[{ name, key, scope, preset }]`）；**仅为真时才带**：`splitFirst: true` / `materializeFirst: true`；**仅当本次写了配置并留了备份才带**：`backup`（记录型裁决没有） | `severity:"info"`。一次裁决一条，与 lock 条目的 `rulings[]`（见下节）一一对应；台账里没有对应事件而 lock 里有凭据 ⇒ 凭据是手编的。`who` / `names` / `scope` / `preset` / `decision` / `key` / `beforeHash` / `afterHash` / `placements` / `backup` 有探针实跑断言；其余字段按源码转述，探针未逐字段断言 |
| `lock-scoped-rule`（形态 B，`who:"panel"`） | 面板保存顺带留凭据：草稿把 pending 件新放进 allow 类键，用户确认后落盘 | `who:"panel"` `via:"save"` `names[]`（本次新放进 allow 类键的 pending 件名）`placements[]` `ruledPlacements[]`；没有 `scope` / `preset` / `decision` / `key` / hash | `severity:"info"`。仅当本次保存有 pending 落点或有凭据落点时才记；对应凭据的 `via` 为 `"save"`。按源码转述，探针未逐字段断言 |
| `self-protected-strip` | 主会话闸门（`gateMain`）求 restrict 集合前，把 dtg 自注册工具（`PROTECTED_SELF`）从 deny 集合剔除 | `agentId` `depth`（0）`scope`（`"main:depth0"`）`names[]` | `severity:"info"`。该主会话无 keep-only 清单而配置点名的 deny 来源里有自身工具：运行时已剔除、未裁。来源可能是手改配置或回落读；按《配置修订规范》第 5 节第 7 步核对 |
| `allow-fallback` | 主会话未配 `main_preset_allow[p]`，`resolveMainAllow` 回落读共用键 `preset_allow[p]` 当 keep-only 清单 | `agentId` `depth`（0）`scope:"main"` `preset` `count` | `preset_allow` 一键两义的主会话侧体现；见 `docs/preset-policy.md` §10.3 |

## lock 文件（姊妹数据源）

`$DSH_HOME/profiles/<profile>/depth-tool-gate.lock.json` → `tools[name] = { state, firstSeen, ruledAt?, rulings?[] }`。

| `rulings[]` 字段 | 取值 | 含义 |
|---|---|---|
| `scope` | `main` / `child` | 层级 |
| `preset` | preset id（非空） | 范围；全局范围的裁决不写 `rulings`（子代全局以 `state` 表达，主会话全局禁用走 `main_deny`） |
| `decision` | `allow` / `deny` / `revoke` | `deny` 且 `key` 为 `null` = 记录型裁决（件在该作用域本就不可见，配置不变）；`deny` 且 `key` 有值 = 禁用落到了该键；`revoke` = 撤销同一 `(scope, preset, key)` 的 `allow` |
| `key` | 落键路径或 `null` | 形如 `preset_extra_allow[sci-lite]` / `main_preset_allow[cordis-router]` / `null` |
| `via` | `panel` / `script` / `save` / `split` | 经哪条通道写入（面板「⚖ 按作用域裁决」/ 脚本 `rule` / 面板保存确认 / 结构拆分） |
| `at` | ISO 时间 | 写入时间 |

`rulings` 是**裁决凭据**，不是策略：运行时执法只读配置。append-only；`(scope, preset, key)` 三元组相同的**最末一条**决定当前有效性。待裁决件出现在 allow 类键里时，有匹配凭据的放进算合法（`config-revise.mjs plan` 退出码 0、`preview_gate` 列 `lock.ruledPlacements`），无凭据算绕过（退出码 4）。形态非法（非数组、元素非对象）⇒ 读侧忽略并告警一次，不抛、不改写；没有 `rulings` 的旧 lock 零迁移可读。

| state | 谁写的 | 含义 |
|---|---|---|
| pending | 首次见到该名（运行时新名） | 待裁决 → autoDenyNew 时并入裁剪（预先闸门） |
| seen | 裁决为放行，或首次建档时继承存量 | 已裁决/已放行（裁决权威在 config.json，lock 只记历史） |
| forced | 该名在名单里但运行时不可达（如 preset 注册的派单工具） | 面板灰显：裁不到，由派单深度总闸管 |
| **preset** | **v0.15 P0 起**：该名由**某个 preset 自行声明**（域 MCP 等） | **只记账，不进 deny 集** —— 来源感知：preset 层工具不该被全局闸门拦（那正是域工具被整批误杀的根因）。生产实测占 **280 件**（占比最大） |

> 不存在 `denied` 态：裁决为"禁"是写进 `baseline_deny`（配置权威），lock 只把该名标 `seen`。
> ⚠️ `explain_gate` 的归因链里留有一个 `lock denied` 档（`host.v2.mjs` 的 `state === "denied"` 分支），属历史残留
> ⇒ 任何裁决通道都不写该态，台账与 lock 里不会出现它。
> 失效条目**永不清理**（保留可见性，重装来源后自动复效）。

## 频率数据

网关 `usageStats()`：`{totalCalls, distinctTools, top:[{name,count}], byPreset:{<preset>:{total,top}}, bySession:[…]}`

- 数据源＝`session/event` 的 `tool/call` 事件，O(1) Map 计数，键上限 4096（超限归并 `__overflow__`）；
- **不落 arguments**（敏感 + 体积）；
- 口径＝调用尝试次数（不分成败）；
- **持久化**：快照写在 `profiles/<profile>/depth-tool-gate.usage.json`，启动时载入、每 500 次调用或每次拉取时落盘 → **重启不清零**；
- `bySession` 为最近 40 个会话（按最近活动倒序），更早的会话不再出现在该列表。
