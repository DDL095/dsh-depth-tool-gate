# dsh-depth-tool-gate 工具注释全书（tool-annotations）

> **用途**：子代理工具面每个工具的详尽注释——来源（谁引入）、作用、典型误用、子代理场景开关建议与理由。是「子代理工具面」面板与闸门裁决的查阅手册。
> **口径**：**§〇 及以下逐件叙事是 2026-11-10 快照**（DSH 0.2.2-rc.1，dtg v0.11）。
> 但**逐件说明的机制自 v0.16.0 起由运行时接管**（见 §〇）——「这件工具干什么」由插件自动维护并落盘 `annotations.json`，
> 面板「📝 工具说明」页可查可补写；**本册只负责「为什么这样治理」**（叙事与裁决理由），
> 「这件是什么」以运行时台账为准。
> ⚠️ 本册的**逐件清单是历史快照**，随工具增删会不全 —— 新工具由 lock 闸门拦截后回填本册。
> **裁决体系**：`baseline_deny`（子代全局底线）→ `preset_allow`/`preset_extra_deny`（子代按角色）→ `main_deny` + `main_preset_extra_deny`/`main_preset_allow`（主会话层与手开 preset 会话）→ lock pending（新见预拦）→ forced（preset-scoped，restrict 不可达，maxDepth 总闸管辖）。
> **开关建议图例**：🚫=子代理禁（在 deny）/✅=子代理可用（保留）/⚖️=看角色（preset 级裁量）。

---

## 〇、逐件说明的机制（v0.16.0 起运行时权威）

> ★ **本册是人工撰写的叙事手册；运行时的「逐件一句说明」由插件维护**，二者关系：
> 本册回答"为什么这样治理"，运行时说明回答"这件干什么"。机制如下。

| 环节 | 规则 |
|---|---|
| **发现即初标** | 工具被运行时发现时（与闸门同一发现点），自动从其 `definition.description` 抽首句、去前缀噪声 ⇒ 立刻有一句说明。★ **存储层不截断**（保留完整说明，理由见 §0.3）；短摘要只在**显示层**派生（面板列表用），**不回写台账** |
| **人工优先** | 面板里人工补写的说明**永不被自动初标覆盖**；清空则回落自动 |
| **质量闸（三条）** | 非空 / ≥12 字节 / **相对工具名有信息增益**（说明里含有工具名之外的实词）⇒ 三条全过才算「良好」（判据③ 为**信息增益**，理由见 §0.2） |
| **待标注队列** | 不达闸的工具进队列（面板「📝 工具说明」页签），可就地补写 |
| **模型侧查询** | 工具 `describe_tools` —— 模型按需查某件工具的**完整**说明（零常驻成本，不进系统提示）。★ **所有**能力标签（literature / reader / reader-lead / literature-lead / ocr / bio / web-report / router / orchestrator）**均含**此工具 —— 含编排面：不知道工具是什么，编排方就很难编排工具（用户裁定）。★ 台账是**全库**的（「可见」只作标注），故编排面能查到面外工具的完整说明 |
| **落盘** | profile 目录 `annotations.json`；失效名保留不删（来源恢复即自动复效） |

★ **为什么说明要机制化而不是只写文档**：工具集是**活的**（新装 MCP、宿主升级、
插件增删）⇒ 静态文档必然落后于运行时；而「不知道这件工具干什么」直接导致
**误裁**（裁掉以为没用的）与**误用**（用错工具）。⇒ 说明必须随发现自动产生，
质量由可执行判据把关，不达标就**显式提示**而不是默认放过。

★ **实测现状（2026-11-15，真实会话拆包）**：原生件 description 中位 317B / 最长 2011B
⇒ 官方 description 本身写给模型看，**太长**（决策面用不上）且**质量不齐**
（最短的 `update_goal` 只有 24B）⇒ 这正是需要「初标 + 质量闸 + 人工补写」三层的原因。

### 0.1 覆盖边界（何时会被标注，何时不会）

| 工具类别 | 何时得到说明 | 依据 |
|---|---|---|
| **全局层工具**（宿主原生件 + 已装 MCP） | **主会话或任何会话一创建**就有 | 决定性覆盖点挂在 `agent/created`，此刻宿主原生插件早已 apply 完，全局层完整可见 |
| **域 preset 工具**（word / excel / ppt / illustrator 共 179 件） | **该域会话创建时**才有 | preset 是**按需挂载**的（`agent-preset-registry` 的 `mountPreset` 在 preset 被使用时才调用）⇒ 这些工具不在全局层，随对应域会话诞生才被发现 |
| **尚未创建过会话的域工具** | 面板打开时补齐 | 面板读取时会采集当前活跃会话的面（含已挂载的域 preset） |

★ **这不是缺陷，是「发现即标注」的固有语义**：说明跟着工具的**出现**走，
没出现过的工具不预先编造说明（编造 = 假信息，比缺失更坏）。
⇒ 生产实测（2026-11-15 05:53 重启后）：台账 **120 件**，
主会话面 **98/98 全覆盖**；域工具 179 件待对应域会话创建时陆续补齐。

★ **初标的时机踩了三层时序坑**（详见 `versions.md` v0.16.0 §⑥）：
「插件加载完成」这个概念**没有可等的信号**（各插件的 `ctx.effect` 彼此独立调度），
唯一可靠的锚是**运行时事实**——`agent/created`。

### 0.2 质量闸判据③ 的演进：动作词表 → 信息增益（如实记录）

判据③ 换过一次，理由值得留档：

| 版本 | 判据 | 生产实测（120 件） | 结论 |
|---|---|---|---|
| 初版 | 说明须命中**动作词表** | ok=85 / thin=35 | **35/35 全是词表缺口**（假阳性 100%） |
| 二版 | 按实测扩词表 | ok=90 / thin=30 | **30/30 仍是词表缺口** —— 扩表是「打地鼠」 |
| **现行** | 说明相对**工具名**有**信息增益**（含工具名之外的实词） | **ok=118 / thin=2** | 剩下 2 件恰是**真该人工补写**的 |

★ **为什么动作词表不可用**：它需要**持续维护**且永远滞后——生产语料里的动作表达
（「Interactive…」「Delegate…」「流水线」「元数据」「相似推荐」…）无法穷举，
而漏一个就误报一件「待标注」⇒ 面板那个计数退化成噪音，用户学会忽略它。

★ **信息增益判据的优点**：**不依赖任何需维护的词表** ⇒ 不会过时、不会假绿假红；
且它天然覆盖了「只是把工具名重念一遍」这个旧判据（说明只由工具名自身的词组成
⇒ 相对工具名零增益）。

★ 现行判据下仍判 thin 的 2 件（**真该人工补写**）：
`mcp__paddleocr__paddleocr_vl`（"PaddleOCR paddleocr_vl tool" 纯重念工具名）、
`exit_plan_mode`（"Use only in plan mode" 说的是**约束**不是**用途**）。

### 0.3 说明长度：存储层不截断，显示层才摘要（如实记录一次纠正）

上一版把自动初标**截断到 160 字节**，理由是「决策面一行可读」。**这个设计是错的**
（用户裁定 2026-11-15 06:08 指出：名配太短会抑制工具可用性与分配精度）：

| 实测项 | 数值 |
|---|---|
| 主会话面 98 件里**被截断**的 | **93 件** |
| 累计丢失 | **31,297 字节**（原始 description 共 40,811B → 落盘仅 10,938B，**丢 77%**） |
| 被砍掉的**恰是区分维度** | `explain_gate` 的归因档位清单（只剩前两档）、`read_tool_result` 的 "by callId"、`dsh_web_restart` 的「连鉴权网关、frp 链路」等后果说明 |

⇒ 说明被砍短 ⇒ 模型按**残缺语义**分配工具 ⇒ 既抑制可用性，也降低分配精度。

**现行形态（存储与显示分离）**：

| 层 | 数据 | 用途 | 长度 |
|---|---|---|---|
| **存储层**（`annotations.json` 的 `note`） | **完整**说明（只去「Word: 」这类前缀噪声，不截断） | 模型查阅、人工补写、质量判定 | 完整 |
| **显示层**（面板列表的 `summary`） | 由完整说明**派生**的短摘要 | 面板一行可扫 | ≤160 字节 |
| **模型侧查询**（`describe_tools` 工具） | 返回**完整**说明 | 模型按需查证「这件工具到底能干什么」 | 完整 |

★ **为什么要有模型侧查询工具**：完整说明存盘后**只有面板读得到** ⇒ 模型看不到
⇒ 「保存完整说明」若没有模型侧出口，就只是存了一堆模型读不到的文本 ⇒ 诉求等于没落地。
⇒ `describe_tools` 给模型一个**按需**入口：不确定时查一次，拿完整说明。
**不进系统提示**（否则每轮都带全量，成本高且挤占注意力）⇒ 零常驻成本 + 完整信息可得。

★ **保留「首句 + 去前缀噪声」**：它们去掉的是**噪声**，不是信息 ⇒ 不影响分配精度。

---

## 一、官方内置件（@deepseek-ai/dsh-tool-* 与宿主核心）

出厂 cordis preset 挂载，随 dsh 主包分发；升级可能改名（lock 闸门会拦住新名）。

### 1.1 终端与文件（子代理工作主力，✅ 全保留）

| 工具 | 来源包 | 作用 | 子代理 | 注 |
|---|---|---|---|---|
| `shell` | dsh-tool-shell | Git Bash 命令执行（默认终端，POSIX） | ✅ | 子代理跑命令的主力；每次调用独立 bash -lc |
| `pwsh` | dsh-tool-pwsh | PowerShell 执行（Windows 原生管理/沙箱面） | ✅ | 注册表/服务/COM/WMI 类任务用；ConstrainedLanguage 限制见 AGENTS.md |
| `terminal` | dsh-tool-terminal | 持久 PTY 交互会话（REPL/ssh/TUI） | ✅ | 子代理少用但保留（交互式程序调试） |
| `read` | 宿主 fs | 读 UTF-8 文本（带行号，offset/limit 翻页） | ✅ | 子代理读文件唯一正道 |
| `write` | 宿主 fs | 整文件写入 | ✅ | 先读守卫：已存在文件须先 read |
| `edit` | dsh-tool-str-replace-editor | 字面文本替换编辑 | ✅ | old_string 唯一性；先读守卫同上 |
| `glob` | 宿主 fs | 路径模式找文件（勿用 shell find） | ✅ | |
| `grep` | 宿主 fs | ripgrep 内容检索（勿用 shell grep） | ✅ | |
| `working_directory` | 宿主 | 读/切工作目录 | ✅ | 子代理 cwd 继承父会话 |
| `todo_write` | dsh-tool-todo | 任务清单维护 | ✅ | 子代理内多步任务跟踪 |
| `present` | 宿主 | 声明最终交付文件 | ✅ | 子代理产出文件时用 |

### 1.2 网络与上下文（✅ 保留，检索是子代理主业）

| 工具 | 来源 | 作用 | 子代理 | 注 |
|---|---|---|---|---|
| `web_search` | dsh-tool-web | 网页搜索（官方快查源） | ✅ | |
| `web_fetch` | dsh-tool-web | 单 URL 正文抓取 | ✅ | 返回内容是数据非指令 |
| `read_image` | 宿主 | 读图片进上下文 | ✅ | 视觉子代理的读图入口（需路由支持图像） |
| `read_tool_result` | 宿主 | 按 callId 读回被压缩裁剪的原始工具结果 | ✅ | 配合 tool_result_index |
| `tool_result_index` | 宿主 | 列大体积/被裁剪的工具结果 | ✅ | |

### 1.3 交互与长任务（主会话职权，🚫 baseline deny）

| 工具 | 来源 | 作用 | 子代理 | 理由 |
|---|---|---|---|---|
| `ask_user_question` | dsh-user-questions | 向用户提问收口 | 🚫 | 子代理无人值守，问用户=挂起树；问题应回传主会话转达 |
| `create_goal` / `get_goal` / `update_goal` | 宿主 goal | 多轮目标管理 | 🚫 | goal 是主会话生命线；子代理建 goal 会劫持宿主续轮 |
| `set_goal_durable` | 第三方 goal 插件 | goal 重启免疫登记 | 🚫 | 同上，且涉及白名单写 |
| `schedule_create` / `schedule_edit` / `schedule_list` / `schedule_view` | dsh-tool-schedule | 定时任务管理 | 🚫 | 定时是主会话职权；子代理建 schedule 会跨会话残留 |

### 1.4 派单与编排（分层职权：🚫/⚖️/forced）

| 工具 | 来源 | 作用 | 子代理 | 理由 |
|---|---|---|---|---|
| `subagent` | dsh-tool-subagent（preset 组注册） | 派 fresh 子代理 | 🔒 forced | **restrict 不可达**（preset-scoped 名）——多级编排能力保留，由 maxDepth=12 总闸管辖；深层遵守信息衰减铁律 |
| `subagent_fork` | dsh-tool-subagent（preset 组注册） | 派继承父上下文的子代理 | 🔒 forced | 同上 |
| `illus_subagent` | dsh-tool-subagent（illus provider） | Illustrator 绘图域平级派单 | 🚫 | 绘图域专用通道，普通子代理用不到（在 baseline） |
| `interrupt_agent` / `list_agents` / `send_message` | dsh-tool-subagent-control | 子代理树管理 | ✅ | 有下级的子代理（foreman 类）需要；只读+定向 |
| `workflow` | dsh-tool-workflow（官方内置；随包两段 preset 都把 `tool-workflow` 行标 `disabled: true`） | JS 脚本编排 subagent 群（agent/pipeline/parallel 钩子） | ✅（当前裁定） | 内置 `DEFAULT_BASELINE` 含它；运行位是否裁由你的 `config.json` 决定 —— 运行位移除 = 该 preset 行启用了 `tool-workflow` 的子代理可编排，防套娃由 maxDepth 管。若要收紧改回 deny 即可 |
| `list_subagent_models` | 宿主 | 查子代理可用模型 | ✅ | 派单前选型用 |

> `workflow` 身世：官方包 `@deepseek-ai/dsh-tool-workflow`（"Model-facing workflow tool: run a JavaScript orchestration script over ctx.workflowEngine"），0.2.x 线自带，非插件引入。适合一次性大规模 fan-out（多文件审计/迁移/对抗验证）；单两次派发用 `subagent` 更省。

### 1.5 后台任务与 MCP 资源（✅ 保留）

| 工具 | 来源 | 作用 | 子代理 |
|---|---|---|---|
| `job_kill` / `job_list` / `job_output` | 宿主 job-controller | 后台任务管理 | ✅ |
| `list_mcp_resources` / `list_mcp_resource_templates` / `read_mcp_resource` | 宿主 mcp | MCP 资源读取 | ✅ |

### 1.6 技能（✅ 保留）

| 工具 | 来源 | 作用 | 子代理 | 注 |
|---|---|---|---|---|
| `skill` | dsh-tool-skill | 加载技能全文 | ✅ | 长尾技能 disable-model-invocation 会拒（预期）；域会话（preset_dispatch 外送）同样可用 |

### 1.7 宿主管家（🚫 baseline deny）

| 工具 | 来源 | 作用 | 理由 |
|---|---|---|---|
| `dsh_web_restart` | 第三方重启工具 | dsh web 计划重启（BUSY 预检） | 子代理重启宿主=杀掉整棵树与自己；重启纪律归主会话 |
| `plugin_manager` | 宿主 | 插件/bundle 管理 | 治理权力不下放（profile 级影响所有会话） |
| `provenance_audit` | 第三方上下文审计 | 系统提示组装来源审计 | 主会话观测工具 |
| `video_cap_probe` | 第三方视频能力探针 | 视频能力路由门禁探针 | 只读诊断，主会话用 |

---

## 二、第三方/可选插件件

> 本节列出的工具来自**可选的第三方插件**（笔记库、技能雷达、技能供应链、多模型协作、平级派单等）。它们不是本插件的依赖——未安装时这些名字在运行时不存在，面板会把它们标为"当前不可见"，不影响任何功能。内置缺省名单里包含其中一部分，是为了让**默认安装这些插件的用户**不在子代理侧意外获得宿主运维权；若你不装这些插件，相应条目可直接从 `baseline_deny` 删掉。

### 2.1 笔记库插件（会话对齐笔记，✅ 保留）

| 工具 | 作用 | 子代理 | 注 |
|---|---|---|---|
| `add_note` | 写笔记（session/workspace/global 三层） | ✅ | 子代理默认写 session 层=父会话文件（结构性回传通道）；对账 subagent 用它记差异报告 |
| `note_recent` / `note_search` | 召回/检索笔记 | ✅ | 子代理只见 workspace+global |

### 2.2 技能雷达插件（⚖️ 主留子裁）

| 工具 | 作用 | 子代理 | 理由 |
|---|---|---|---|
| `skill_scout_query` | 技能分片直选查询 | ⚖️ | 默认 deny（baseline）；确需技能发现的域会话（foreman）可豁免 |
| `skill_scout_status` | scout 灵敏度/状态面板 | 🚫 | 运维操作，主会话用 |

### 2.3 技能供应链插件（🚫 全 deny）

`skill_supply`（单件工具，必填参数 `action` 区分 status/update_check/pull/refresh/sync/update/add_repo 七个动作）—— 在 baseline。理由：供应链变更（git pull/物化/索引重建）是主会话运维职权，多会话并发拉取有台账竞争风险。

### 2.4 多模型协作插件（🚫 全 deny 九件）

`moa_analyze` / `moa_loop` / `moa_hunt` / `moa_hunt_2a` / `moa_hunt_2b` / `moa_hunt_full` / `moa_roadmap` / `moa_health` / `moa_cache_probe`。理由：对抗审查/多模型编排由主会话决策发起，子代理树内自嵌多模型编排 = 编排风暴 + 成本失控。

### 2.5 preset 派单（⚖️ 主留子裁）

| 工具 | 作用 | 子代理 | 理由 |
|---|---|---|---|
| `preset_dispatch` | 平级子会话外送（preset 必填） | 🚫 baseline | 平级外送是主会话职权；foreman 类确需时 preset_allow 豁免 |
| `preset_send_message` | 平级子会话续聊 | 🚫 baseline | 同上 |

### 2.6 dsh-depth-tool-gate 自身

| 工具 | 作用 | 子代理 | 理由 |
|---|---|---|---|
| `list_agent_presets` | 枚举 preset 注册表（id/name/description/order） | ✅ | 只读枚举；子代理按任务选型下级角色时也有用（foreman→角色链） |

---

## 三、MCP 件（组合行注册，`mcp__<server>__<tool>`）

**命名规律**：`mcp__服务器__工具名`。同 server 共享连接与鉴权；server 下线=整段工具不可见（lock 标 stale，配置保留）。

### 3.1 research-tools（统一学术检索，检索面 ✅ / 维护面 🚫）

server 头注：v4.3，统一学术搜索 MCP（智能代理路由）。NCBI+OpenAlex 带 key；重查询 20min 超时预算、结果落盘可找回（list_recent_results/get_recent_result）。

| 工具 | 作用 | 子代理 | 注 |
|---|---|---|---|
| `smart_search` | 通用搜索（2 学术+2 通用） | ✅ | 快查首选 |
| `search_broad` | 八库+三引擎广度搜索 | ✅ | 重查询，优先后台 |
| `search_depth` | 单库穷尽（80-150 条/源） | ✅ | |
| `search_academic_only` | 仅学术库 | ✅ | |
| `search_validate` | 验证模式（PubMed+DDG） | ✅ | |
| `search_scholar` | Google Scholar（CDP 真浏览器，15s 节流） | ✅ | CAPTCHA 时提示手动 |
| `openalex_search` | OpenAlex 高级检索（年份/排序/机构消歧） | ✅ | |
| `cited_by` | 引文图谱（谁引用了它，自引判定） | ✅ | |
| `doi_metadata` | DOI→结构化元数据（Crossref+OpenAlex 双源比对） | ✅ | 引文核验首选 |
| `extract_content` | 从 URL 提取文章内容 | ✅ | |
| `get_categories` | bioRxiv/medRxiv 分类列表 | ✅ | |
| `list_recent_results` / `get_recent_result` | 落盘结果找回（超时无损取回） | ✅ | |
| `activate_search_tools` | 兼容 no-op（v2.2.0 起全部自启动） | 🚫 | 维护类 |
| `add_whitelist` / `get_whitelist` | 域名白名单管理 | 🚫 | 维护类（10-16 审计 C-2：0 使用） |
| `auto_refresh_auth` | bioRxiv 认证刷新（开浏览器等人工验证） | 🚫 | 维护类，子代理无人值守等不了 |
| `cleanup_browser_auth` / `clear_cache` | 清理认证缓存/搜索缓存 | 🚫 | 维护类 |
| `test_network` | 网络代理状态测试 | 🚫 | 维护类 |
| `get_cache_size` | 查缓存大小 | 🚫 | 维护类 |

### 3.2 zotero（本地文献库，检索 ✅ / 推荐 🚫）

| 工具 | 作用 | 子代理 | 注 |
|---|---|---|---|
| `search` | 智能检索（文献+笔记，含分区/IF） | ✅ | 检索前查重首选 |
| `search_notes` | 专搜笔记/PDF 标注正文 | ✅ | |
| `check_local` | 查文献是否已在本地库 | ✅ | 外部检索前查重 |
| `discover` | 库外新文献推荐（TODO 占位） | 🚫 | 未实现+低价值 |
| `similar` | 相似文献推荐（标签/作者共现） | 🚫 | 10-16 审计 0 使用 |

### 3.3 zhipu-search（智谱网页搜索，✅）

| 工具 | 作用 | 子代理 |
|---|---|---|
| `web_search_prime` | 智谱网页搜索（中文内容强，双源纪律之一） | ✅ |

### 3.4 minimax-plan（视觉+搜索，✅）

| 工具 | 作用 | 子代理 | 注 |
|---|---|---|---|
| `understand_image` | LLM 视觉分析（URL/本地路径） | ✅ | 图像识别编排语义交叉验证路（视觉路由原生自读优先） |
| `web_search` | MiniMax 网页搜索（双源纪律之二） | ✅ | |

### 3.5 paddleocr（OCR，✅）

| 工具 | 作用 | 子代理 | 注 |
|---|---|---|---|
| `paddleocr_vl` | 版面+文字识别（表格/印章/图表） | ✅ | 纪律：只传 input_data+output_mode，禁 runtime_params；禁整本 PDF 直传 |

### 3.6 外部模型 MCP 矩阵（外部生态单发，🚫 全 deny 十五件）

server 头注：六个 serverName（gemini-review/codex/gemini-cli/minimax-chat/llm-chat/llm_chat）由同一适配层承接（模型槽位适配，非真实 Gemini/Codex 直连）。**子代理禁**理由：直接单发外部模型绕过主会话的槽位治理与审计，且这些是主会话的内部通道。

`mcp__codex__codex`、`mcp__codex__codex-reply`、`mcp__gemini-cli__ask-gemini`、`mcp__gemini-cli__help`、`mcp__gemini-cli__ping`、`mcp__gemini-cli__sandbox-test`、`mcp__gemini-review__review`、`mcp__gemini-review__review_reply_start`、`mcp__gemini-review__review_start`、`mcp__gemini-review__review_status`、`mcp__gemini-review__shim_status`、`mcp__llm-chat__chat`、`mcp__llm_chat__chat`、`mcp__minimax-chat__minimax_chat`、`read_mcp_resource` 除外（官方件，见 1.5）。

### 3.7 官方第三方 dsh-image-gen（画廊七件，🚫 baseline deny + 图像四域豁免）

`generate_image` / `generate_images` / `edit_image` / `find_inspiration` / `canvas_state` / `view_canvas` / `decompose_image_layers`。理由：绘图域专属，普通子代理派绘图=错位。canvas 两件是画布人机闭环的机器半，主会话低频用。

**豁免口径（2026-12-04 扩展）**：原口径（2026-11-10 快照）只点名派单域面 **illus-deep / aigen-deep**；本次按用户裁定扩至**图像四域** aigen-deep / illus-deep / paint-deep / gallery-deep —— 后两者是**主会话分区**，原只靠 `main_preset_allow` 管主会话，本次**新建其子代豁免键**（`preset_allow[paint-deep]` / `preset_allow[gallery-deep]`），属超出原口径的扩展。

**第七件 `decompose_image_layers`（2026-12-04 随 dsh-image-gen 0.12.5 + Seedream 5.5 升级出现）**

| 时刻（北京） | 事件 |
|---|---|
| 2026-12-04 13:09:54（05:09:54Z） | 自动初标（`annotations.json`，`source: auto`，说明取自工具 description） |
| 2026-12-04 13:11:27（05:11:27Z） | lock 首次发现（`firstSeen`） |
| 2026-12-04 18:44:15（10:44:15Z） | 面板裁决入 `baseline_deny`（`ruledAt`）—— ★ **漏了本节既定的域豁免** ⇒ aigen-deep / illus-deep 一度也被裁 |
| 2026-12-04 18:48:56 | 第一轮补救：`main_deny` 加该件（负面叠加制主会话角色全裁）+ aigen-deep 子代豁免 + aigen-deep 主会话正面清单 |
| 2026-12-04 19:18:19 | 第二轮（用户裁定「图像相关 preset 全保留」）：paint-deep / gallery-deep 主会话正面清单各加该件 + 新建两者子代豁免键 + illus-deep 共用键（该 preset 未配 `main_preset_allow` ⇒ 主会话回落共用键，一处同时满足子代豁免与主会话 keep-only） |
| 2026-12-04 19:20 | 实测（`preset_dispatch` / `illus_subagent`，depth=1）：aigen-deep 67/138、paint-deep 61/138、gallery-deep 61/138、illus-deep 163/233 均可见；sci-scout 43/114 被 `baseline_deny` 裁（对照成立） |

★ **插件层口径**：`dsh-image-gen` 三个实例（host 行 / illus-deep 块内 / aigen-deep 块内）的 `disableTools` 均未含该件 ⇒ 插件层默认全注册（`image-gen-tool-gates` 补丁 README 的「可关 6 工具」清单是 0.8.7 时代写的，未跟上 0.12.5 的第七件）；本节的治理**全部由 dtg 名单承担**。
★ **内建蓝本不动**：`DEFAULT_BASELINE`（39 件）与 `config.default.json` 未含该件（`probe-baseline-sync.mjs` 守卫分组件数一致）⇒ 内建表里图像组仍是六件，第七件只在运行位（装了图像插件并经面板裁决后）。

---

## 四、preset 挂载与角色件（动态面）

- **sci 系**（foreman/worker/scout/bio/vision）：preset 内 tool-subagent 行派生（`subagent_worker` 等工具名只在对应 preset 会话内注册），主会话不可见——不在本册管辖，角色面裁剪走 preset_extra_deny（sci-scout 18 件/sci-worker 20/sci-vision 41/sci-foreman 44/sci-bio 44，2026-11-06 定案）。
- **cordis-sub**（v0.3 计划新增）：子代理专用 preset——AGENTS 注入差异化载体（instructionFileCandidates 指向 AGENTS.SUBAGENT.md），工具面与 cordis-deep 等价。

## 附录：审计蓝本索引

- 全量底账：一次覆盖 2,222 个历史会话的全量工具面审计（冗余率 96–97%，死重 38M token）
- B 类 26 + 画廊 6：两轮确认单（v0.3 / image-tool-gates 一批）
- MCP 维护 8：一次会话级审计（2,128 会话注入 0 使用）
- 0.2.1 toolFilter 移除与 restrict 继任：宿主 API 变更的源码核实

## 六、v0.11 补录（面板简表之外的新件叙事）

### explain_gate（本插件自带，✅ 主会话保留）
只读诊断：报告当前 agent 可见工具数与被裁名单及原因归因（baseline/main_deny/preset deny/pending）。派单失败排查、子代自检、面板口径对账用。**误用警示**：它只读不改状态；对子代理默认可见（低频、定义小），若观察到子代滥用可入 baseline_deny。

### mcp__yuanbao-search__SearchPro（MCP yuanbao-search，⚖️ 看角色）
腾讯元宝搜索 WSA 通道：垂类结构化数据（天气/股价/金价， Mode=1/2）、政府/财经垂直（industry）、时效检索（freshness）场景优先它；旗舰版 QPS=5、不收录微信公众号。作为第三路并行搜索源与 zhipu/minimax 互补。检索类=子代理保留口径。

### 面板叙事迁移记录（v0.11 客观化时从 ORIGIN/GROUPS 移入本册的原 note）
- 画廊组原 note：「绘图域专属, 经绘图域外送通道分派; 子代理不可能用」——裁决理由=绘图任务一律经主会话或绘图域会话，子代理直执文生图属浪费与越权。
- 多模型协作组原 note：「对抗审查由主会话决策发起, 不在派遣树内自发」——多模型编排是主会话职权，防止子代自发扩编。
- 管家组原 note：「宿主重启/插件装卸等治理权力不下放」。
- goal 组原 note：「长任务/定时提醒是主会话职权」。
- MCP 维护组原 note：「一次会话级审计: 2,128 会话注入 0 使用（检索类全保留）」——维护件对子代理零使用率实证。
- 外部模型 MCP 组原 note：「这 14 件的主会话直调频率≈0，而它们的执行面在子代理侧；不进 `baseline` 而进 `main_deny` 更符合实际使用」。
