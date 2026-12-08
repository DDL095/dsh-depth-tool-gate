# troubleshooting — 故障排查（静默降级族优先）

> v2 通则：**静默降级=最危险**（插件活/面板活/裁剪活，但某层悄悄失效）——同族缺陷：§7.5 role-brief 缺失（v0.8.2 已台账化）/ kill switch 不 kill / 豁免静默失效。排查顺序永远=先查台账 `audit.jsonl` 的新事件类型。

## 症状速查

| 症状 | 首查 | 常见根因 |
|---|---|---|
| 子代"变笨"（无引导） | 台账 `role-brief-missing` 的 `reason` | `role-missing` = 只缺岗位文件（通用段已注入，影响小）/ `both-missing` = 两份都缺（无引导）/ `section-failed` = 注入异常（看 `error`）。常见根因：agents-briefs/ 缺文件（发布包 files 漏装/被删） |
| 新装后主会话一件工具都没被裁 | 面板顶部工具条「主会话治理总开关」 | 配置里 `main_gate` 为 `false`（旧版首启写下的，或手动选过「关」）⇒ 主会话闸门跳过；新装默认不带该键 = 治理。要治理主会话：面板选「开」后保存，或删掉该键。名单为空（`main_deny` 与角色名单都没有条目）则本来无件可裁。台账 `main-gate-invalid` = 配置里该键不是布尔（按未设置处理 = 治理） |
| 启动即降级，告警前缀「未找到宿主 dsh-tools」 | 启动日志的 peer 行与降级告警 | 安装布局既非嵌套（`<dsh>/node_modules/@deepseek-ai/dsh-tools`）也非同级提升（`<dsh>/../dsh-tools`），或该目录 `package.json` 的 `name` 不是 `@deepseek-ai/dsh-tools` ⇒ 解析不到宿主 peer，降级且 fail-closed（不静默放行）。正常时日志有一行「宿主 peer 已就绪(… · 布局 nested|hoisted · …)」，`status()` 的 `peer_layout` 同步可见 |
| lock 里出现来源不明的 `seen` 条目（没人记得裁决过） | 运行位同目录的 `depth-tool-gate.lock.json.bak-<时间>-rule-allow` 备份；当次终端输出里的「⚠ 写入生产运行位 …」「备份 OK -> …」「<工具名>: pending -> seen」行 | 命令行 `scripts/rule-allow-tool.mjs` 的无旗标用法直接写 lock，落点取 `DSH_HOME`，未设即生产运行位 `~/.dsh/profiles/web` —— 实验 / 审查时没设隔离 `DSH_HOME` 就会写到生产位。按备份时间对照台账与当次会话定位来源；它不认的 `-` 旗标与裸词 `deny` / `disable` 会直接报错（退出码 2，不写任何文件），不会被静默当成工具名。条目留还是废由人决定，不手编 lock（处置走面板或裁决通道） |
| 闸门页「⚖ 按作用域裁决」对「主会话 @ 某角色」放行一件被拒，拒绝体后带提示「💡 该角色的主会话正面清单是显式空清单: 单件放行会让插件自身工具从可见变不可见, 故被拒; 请到「🧭 主会话与访问」页该角色的表里直接编辑这份清单。」 | 拒绝原因 `scope-not-pure`；该角色的 `main_preset_allow[X]` 是显式空清单 `[]` | 不是缺陷：该态下主会话@X 只剩插件自身工具与强制件可见，清单一变非空，插件自身工具即被裁，纯度自检因此拒绝、零写入。到「🧭 主会话与访问」页该角色的表里直接编辑这份清单，或走整表修订（`plan` → 仿真 → 审查 → `apply`）。其它 `scope-not-pure` 不带这句提示，按拒绝体列出的波及面另查 |
| `dispatch_composed` 整批不派 | 回执里的错误文本 | `未知能力标签: …`（标签写错或标签值不是数组）/ `baseline_deny 是治理底线, 不接受 composed 组装`（allow 含底线件）/ `capabilities 与 tools 至少给其一` / `prompt 为空`；规则见 [composed-dispatch.md](./composed-dispatch.md) |
| 组装子代的面为空或比预期小 | 台账 `(composed:<标签>)` 记录的 `droppedUnknown` / `visibleAfter`，日志 `composed 补挂无定义(…)` | allow 里的名字在当前环境不存在（未装的 MCP、非本平台的 shell 件）⇒ 组装时丢弃；让子代用 `describe_tools` 核对关键工具 |
| 续派后子代的工具面变了 | 该子代台账两条记录的时间差与 `claimCount` | 预挂 60 s 过期（认领不续期）⇒ 续派落回常规 deny 裁剪 |
| 组装子代的面反而变宽 | 台账 `composed-fallback` | 组装异常落回常规裁剪，看 `err` |
| 子代缺文件能力 | 面板「🚦 闸门与发现」页的 pending 栏 | preset 行集工具整批首见被 autoDenyNew 拦（已知会整批发生）——批量放行或关 autoDenyNew |
| 某工具子代调不到 | `explain_gate` | 归因直接给答案（main_deny/baseline/extra/allow 外/pending） |
| 面板「未知 op」 | client callGate 分支 | host/client 版本不齐（host 新 client 旧）——刷新页面重载 client 半 |
| 频率页恒 0 | 面板「📊 调用频率」页拉取 | 快照已落盘，**重启不清零**；恒 0 且刚有调用=双实例 pick() 选中未采集实例（已知限制） |
| 子代面比预期还大 | 台账 preset-denied 的 degraded | preset_deny 被触发且走了 fail-closed 兜底（degraded=true 是正常防御）；若无台账记录但面大=gate 整个 skipped（查 skipped 原因） |
| 裁剪对已开会话不生效 | — | by-design：热读只对**之后创建或恢复**的 agent 生效 |
| preset_deny 后子代仍 spawn | 台账 | by-design（v2.1 已知限制）：拦截在创建后非入口前；资源仍被占——高价值场景配 maxDepth/并发闸 |
| 主会话工具面意外变窄 | 宿主日志"回落共用键"告警 | 该 preset 未配 `main_preset_allow`，回落了共用的 `preset_allow[preset]`（主会话侧按 keep-only 生效，`main_deny` 不叠加） |
| 工具文案没被覆盖（模型仍拿到工具原文） | 面板「✏️ 文案覆盖」页头部 + 台账 `text-override*` | 按成因：①该 agent 创建时表为空 / 总开关关闭 / 包装不可用（台账 `text-override` 带 `suspended:true`）——by-design，**运行中的 agent 文案永不变化**，新开一个会话即可；②包装装不上 / 被顶替（`text-override-wrap-failed` / `-wrap-lost`，面板顶部降级条）——宿主形状变了，看 `wrapErr`；③参数路径没命中（「覆盖未命中」告警）——工具升级后 schema 变了，对照面板「原文」列改路径；④工具名此刻未注册（120s 后才报「未知工具」）——MCP 连接尚未就绪，注册后新会话生效 |
| 面板顶部「工具文案覆盖出现过异常」降级条 | 台账 `text-override-error`（`scope` = snapshot / assemble） | 内部异常，只影响当次文案（模型拿原文），裁剪与执行不受影响；持续出现时把 `err` 与宿主版本一并反馈 |

## 升级/重装注意
- lock 的 seen 名单保留（失效条目不清理，重装即复效）；
- config 与 config.default.json 漂移：config 是运行权威，default 是蓝本——面板保存走 spread 保真（未透传键保留）；
- 插件行集变更（preset 加插件行）→ 新工具整批 pending，须主动裁决。

## 沙箱/profile 陷阱
- `DSH_HOME` 不一致的路径分裂已修（v0.8.2 role-briefs 对齐 env）——旧版在沙箱 profile 会读错生产 config；
- 双实例（生产+沙箱 3081 同跑）时 gate 数据面各独立，面板连的是生产实例。
