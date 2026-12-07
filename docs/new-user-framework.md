# 新用户开箱框架（Router–Worker 两层）

> **本文用途**：装完 `dsh-depth-tool-gate` 后，**不读任何其它文档**也能知道——
> 自己拿到的是什么框架、有哪些角色、谁管谁、工具面长什么样、怎么派活、边界在哪。
>
> **权威源纪律**：本文所有事实取自**随包文件**（`cordis.patch.yml` / `config.default.json`
> / `agents-briefs/` / `host.v2.mjs`），逐条可复核。本文若与代码不符 ⇒ **以代码为准**。
>
> **姊妹文档**：`dispatch_composed` 的完整规则 → `composed-dispatch.md`；治理语义与配置键 → `preset-policy.md`；
> 工具说明机制 → `tool-annotations.md`；未来演进项（沟通拓扑等）→ `roadmap.md`。
> 改配置的受控流程（授权 → `preview_gate` 仿真 → `scripts/config-revise.mjs` 写入 → 验证 → 回滚，含两级保护）→ `config-revision-guide.md`；
> 只换工具说明文本（配置键 `tool_text_override`）→ `tool-text-override.md`。

---

## 1. 一句话概括

装上这个包，你得到的是一套 **「零执行 Router + 全执行 Worker」的两层架构**：

```
┌────────────────────────────────────────────────────┐
│  cordis-router（主会话）                            │
│  · 零执行：没有 read / write / shell / web_search    │
│  · 只有：派单系 + todo + ask_user_question           │
│    + web_fetch(仅 fetch) + skill                    │
│  · 职责：承接用户 → 判断分派 → 汇总 → 对用户负责    │
└───────────────────┬────────────────────────────────┘
                    │ 派单（subagent / dispatch_composed）
        ┌───────────┼───────────┐
        ▼           ▼           ▼
   ┌─────────┐ ┌─────────┐ ┌─────────┐
   │Worker 1 │ │Worker 2 │ │Worker N │   ← cordis-sub 或动态组装面
   │全工具执行│ │全工具执行│ │按标签组装│
   └─────────┘ └─────────┘ └─────────┘
                    │
                    ▼  回执(结论先行) ──→ Router 汇总 ──→ 用户
```

**关键设计**：Router **碰不到工具**，所以它**只能**派单；Worker **什么都干**，但**只对 Router 汇报**。
这条「零执行纪律」不是建议，是**面级强制**（工具压根不注册在 router preset 行里）。

---

## 2. 随包发了什么（发布态 **3 个 preset**）

包内 `cordis.patch.yml` 的 preset 段就是**发布态**：恰 3 段 —— `preset-cordis-router` /
`preset-dtg-shell` / `preset-cordis-sub`。发布导出时 `release-export.mjs` 的 T2.5（core3）
还会兜底一次：非 core preset 段整段裁除。

⇒ **新用户拿到的是 3 个 preset**。
本地 profile 自己加的域 preset（`sci-*` / `illus-deep` / `word-deep` / `excel-deep` /
`ppt-deep` / `gallery-deep` / `paint-deep` / `aigen-deep` / `cordis-deep-ptc` / `moa-*`）
**不随包发布** —— 它们属于你的 profile，不属于这个包。

| preset | 定位 | 工具面 | 能否再派 |
|---|---|---|---|
| **`cordis-router`** | 纯编排主会话 | 派单系（subagent-control / subagent / subagent_fork）+ todo + ask + web_fetch + skill + compaction + prompt-slim + role-brief。**零执行**（无 read/write/shell/web_search/MCP）；`tool-workflow` 行禁用 ⇒ 没有 `workflow` | ✅ 能派（`maxDepth: 12`） |
| **`cordis-sub`** | spawn 派生子代理专用 | 执行件（bash/pwsh/fs/fs-search/jobs/web/todo/cordis/present/skill）+ planning + compaction + delegation 组（同上三件）+ role-brief；**不挂** schedule / goal / plugin-manager / ask-user / subagent-illus / workflow（行标 `disabled: true`） | ✅ 能派（`maxDepth: 12`，可多级级联） |
| **`dtg-shell`** | 动态组装底座 | **无执行类工具行**（文件、shell、web、jobs、todo 都不挂）；保留 persona / 时间上下文 / compaction / skill 目录相关行（`skill-filesystem`、`tool-skill`）/ prompt-slim / role-brief，工具面由 `dispatch_composed` 的 allow 名单组装 | ❌（面由派单方给定） |

★ `sci-lite`（文献速查细粒面，源仓曾有的第 4 段）**不在发布态**，导出时被裁掉 —— 想用文献速查，
新用户自己配 `capabilities` 标签（见 §3.3）或自建 preset。

### 2.1 `cordis-router` 的面（逐行可核）

```
persona / role-brief / time-context
compaction(compaction-basic + command-compact + tool-result-pruner)
delegation( tool-subagent-control + tool-subagent + tool-subagent-fork
           + workflow-ptc + tool-workflow[disabled] )
tool-todo
tool-ask-user          ← 启用（router 的唯一交互出口）
tool-web               ← fetch: true, search: false
skill-filesystem / tool-skill
prompt-slim
```

**为什么 `search: false`**：router brief 明确「不检索库(web_search/MCP)」⇒ 只留 `web_fetch`
（用户消息带链接时看一眼以判断派单）。

★ `tool-workflow` 行标 `disabled: true`（它的依赖 `workflow-ptc` 保留）⇒ router 面上**没有**
`workflow` 工具，批量并行走 `dispatch_composed(tasks: [...])`（见 §3.5）。

### 2.2 `cordis-sub` 的面（逐行可核）

```
persona / role-brief / time-context
tool-bash / tool-pwsh / tool-fs / tool-fs-search / tool-jobs
tool-schedule[disabled] / command-goal[disabled] / tool-goal[disabled]
planning(plan-mode) / compaction(compaction-basic + command-compact + tool-result-pruner)
delegation( tool-subagent-control + tool-subagent + tool-subagent-fork
           + tool-subagent-illus[disabled] + workflow-ptc + tool-workflow[disabled] )
tool-ask-user         ← ★ disabled: true（子代**不注册**问用户工具）
tool-todo / tool-web / tool-cordis / skill-filesystem / tool-skill / present
tool-plugin-manager[disabled] / prompt-slim
```

★ **`tool-ask-user` 在 `cordis-sub` 是 `disabled: true`** —— 意味着**新用户的子代从一开始就
没有 `ask_user_question`**。这是开箱即符合「子代不许直接问用户」的：子代缺信息时**回报父级**，
由父级决定是问用户还是自己答。（见 §5.3。）

---

## 3. 派活方式与决策面

### 3.1 `subagent` —— 派一个 Worker，继承父级工具面

```jsonc
// router 会话里
{ "prompt": "任务书全文", "description": "短标签", "provider": "spawn" }
```

- 落点 preset = **`cordis-sub`**（`agentPreset: cordis-sub`，随包 patch 里写死）
- 继承父的上下文（`subagent_fork`）或全新上下文（`subagent`）
- `maxDepth: 12` ⇒ 最多 12 层嵌套

### 3.2 `dispatch_composed` —— 按**能力标签**组装一个临时面

```jsonc
{ "prompt": "任务书", "capabilities": ["reader"], "description": "标签" }
```

- 标签来自 `config.capabilities`；**缺省走内置表**（新用户即下列 5 个）；配置里的 `capabilities` 一旦非空就**整体替换**内置表
- 标签 = **整面**，不用逐件写工具名（省 token）
- 可 `tools: [...]` 直传单件作补丁
- 落点 preset = **`dtg-shell`**（无执行类工具行，面由 allow 名单组装）
- 未知标签 = **硬失败**（报 `未知能力标签: <tag>` + 可用清单），不静默回落
- 默认异步，`wait: true` 才等结果；预挂的 allow 名单自派发起 60 秒内有效、认领不续期，过期后的续派按常规 deny 名单裁剪
- 校验、组装、回执形状、台账字段的完整规则 → `composed-dispatch.md`

### 3.3 内置能力标签表（5 个）

| 标签 | 件数 | 内容 |
|---|---|---|
| `literature` | 8 | web 检索 + 网页抓取 + 文件读 + todo（**不含学术库 MCP**，要接得自己配 `capabilities`） |
| `reader` | 9 | web(fetch/search) + 文件 + 图像 + todo |
| `reader-lead` | 10 | reader + `dispatch_composed`（可再派一级孙代） |
| `literature-lead` | 9 | literature + `dispatch_composed` |
| `docs` | 11 | 读写编辑 + 检索 + shell（含 draw.io 导出）+ 看图自检（文档作业最小面，**不含派单权**） |

内置表不含任何 MCP 工具。`docs` 同时写了 `bash` 与 `pwsh` 两件 shell 行，当前平台不注册的那件
在组装时被丢弃并写告警日志。

★ **每个标签都含 `describe_tools`** —— 子代理在调用前可查「这件工具到底能干什么」
（完整说明，非截断短描述）。见 `tool-annotations.md`。

★ **每个标签也都含 `explain_gate`** —— 只读诊断：报告「可见 N/M、被裁 K 件」+ 每件
**被哪条规则裁的**（baseline_deny / main_deny / preset_extra_deny / 正面清单外 / lock pending /
别的 preset 自带未挂载）。它是「缺工具先自查」这条铁律能被执行的**前提**：组装面是
**keep-only allow 名单**，面外一律不可见 ⇒ 标签里没有 `explain_gate` 时，组装出来的子代理
只能回一句「没有这个工具」—— 缺了归因，主会话无法定位。
（它是只读工具、自身不受所报闸门约束、且不在底线清单里 ⇒ 带上它零治理风险。）

### 3.4 能力标签目录（决策面不需要 schema）

router 要知道的是「**能派哪些能力、每个能干什么**」，而不是几十份工具 schema。
插件为此维护一份**紧凑目录**，在插件加载时与每次面板保存后重新生成并落盘（profile 目录的
`capability-catalog.txt`），注入**决策面角色**的岗位引导。
⚠️ **注入白名单当前只含 `cordis-router` 一个角色**（`role-briefs.mjs` 的 `DECISION_BRIEFS`
白名单）；其余角色未纳入 ⇒ 别的编排角色目前**拿不到**这份目录，组装出来的子代也拿不到。

内置标签表下的落盘内容：

```
# 能力标签目录(部署期静态; 组装面 = 标签并集, 单件可作补丁)
# 组装 = dispatch_composed(capabilities=[标签]); 标签即整面, 不用写工具名
- literature(8 件): 文献检索面(出厂部分: web 检索 + 网页抓取 + 文件读; 学术库 MCP 需在 config.capabilities 自行接入)
- reader(9 件): 网页与文件轻读(只读面, 不写不派)
- reader-lead(10 件): 轻读面 + 可再派一级(带队长)
- literature-lead(9 件): 文献检索面(出厂部分, 学术库 MCP 需自行接入) + 可再派一级(带队长)
- docs(11 件): 文档作业最小面: 读写编辑 + 检索 + shell(含 draw.io 导出) + 看图自检
```

自定义标签表会整体替换内置表，目录随之改写（一行一个标签，件数与用途句都取自你的表）。

★ **实测收益**（一次真实会话 request/header 拆包量测；量的是作者机器上的自定义十标签表与
`cordis-deep` 主会话，**不是新用户缺省态**）：主会话 98 件工具定义 = desc 40,811B + param 47,136B
= **87,947B**；`cordis-router` 面 19 件 = 21,029B，**且只知道 19 个工具名**（不知道那些工具能干什么）；
那份目录用 **753B** 覆盖 43 件工具的语义。

★ **为什么不在会话内动态换面**：实测 cacheR 中位 86.3%，会话内动态换面盈亏平衡 ≈16 轮/会话，
而实测每会话目录重发中位数仅 4 次 ⇒ 会话内换面**必然亏本**。

★ **为什么不剥参数**：宿主 `projectToolSchema()` 与 `validateArgs()` 读的是**同一个**
`definition.parameters` ⇒ 剥了参数模型照样调，执行时校验必挂 ⇒ 那是制造错调，不是省 token。
⇒ 正确形态 = 决策面**不带工具 schema、改带一份紧凑目录**；真正要执行的工具由执行面带完整 schema。

### 3.5 `workflow` —— 随包两端都**没有**这个工具

随包 `cordis-router` 与 `cordis-sub` 的行集都把 `tool-workflow` 标为 `disabled: true`（只保留它的
依赖 `workflow-ptc`）⇒ 用随包 preset 时，`workflow` **不是现成的派单通道**。
批量并行用 `dispatch_composed(tasks: [...])` 或多次 `subagent`；确实要用 `workflow`
（JS 脚本编排 subagent 群：`agent` / `pipeline` / `parallel` 钩子），得在自己的 profile 里启用那一行。

---

## 4. 治理：新用户拿到的工具面

### 4.1 底线清单（`baseline_deny`）

> ★ **两套数，别混**：**内建底线条 39 件**（`host.v2.mjs` 的 `DEFAULT_BASELINE` =
> 随包 `config.default.json`，**新用户缺省态**，两处逐件同序相同）；
> **运行位**则由你自己的 `config.json` 决定（面板裁决新工具后会多于 39 件）——
> 治理面以**运行位**为权威，下面这张表是**内建底线条**的构成。

子代理（depth > 0）**默认没有**下面这些，**无论用哪个 preset**：

| 组 | 件数 | 内容与理由 |
|---|---|---|
| 文生图/画布 | 6 | `generate_image` / `generate_images` / `edit_image` / `find_inspiration` / `canvas_state` / `view_canvas` |
| MoA | 9 | 对抗审查由主会话决策发起，不在树内自发（防编排风暴 + 成本失控） |
| 宿主管家 | 4 | `dsh_web_restart` / `plugin_manager` / `provenance_audit` / `video_cap_probe`（宿主生命周期权力不下放） |
| goal/schedule | 8 | 长任务与定时是主会话职权 |
| 派单系 | 3 | `illus_subagent` / `preset_dispatch` / `preset_send_message`（内置底线的理由是「平级外送是主会话职权」；★ 该理由已被用户 2026-11-15 裁定推翻 ——「子代理各级平级发送是可以接受的」⇒ 子代理要平级外送时，走 **preset 路线**的 `preset_allow` 豁免集获得，不靠组装标签） |
| 编排 | 1 | `workflow`（多代理编排风暴入口） |
| MCP 维护类 | 8 | research-tools / zotero 的维护诊断件（检索类全保留） |

名字在当前环境不存在的件（没装的 MCP 维护件、非本平台的件等）是空操作：底线只裁子代面上**实际存在**的工具。

**新用户的运行位**：首次启动时插件落盘一份默认配置（内容 = 包内 `config.default.json` 去掉
`main_gate` 键，详见 §4.4），其 `baseline_deny` 与内建底线条**逐件同序相同**
（由 `scripts/probe-baseline-sync.mjs` 守卫，防止蓝本漂移）。

★ 上表是内建表的构成；你自己的运行位可能更多 —— 新工具经面板裁决进入 `baseline_deny` 后就多一件
（口径、时间线与图像四域豁免见 `docs/tool-annotations.md` §3.7）。

### 4.2 主会话 vs 子代理

| | 主会话（depth 0） | 子代理（depth > 0） |
|---|---|---|
| 是否被治理 | 取决于 `main_gate`（见 §4.4）：新用户缺省**治理** | **总是治理**（与 `main_gate` 无关） |
| 底线清单 | **不适用** | **适用**（新用户缺省态 = 内建底线条 39 件，先与子代面上可裁的工具求交再裁；你自己的运行位多少件，以 `config.json` 为准） |
| 裁剪依据 | `main_deny` / `main_preset_extra_deny` / preset 正面清单 | `baseline_deny` − preset 豁免集 + preset 加裁 |
| 缺工具时 | —— | 调 `explain_gate` 看**缺了什么、被哪条规则裁的**（只读，不改配置） |

★ **新用户的首启默认配置**：`enabled: true`、不带 `main_gate` 键（缺省治理主会话），`preset_allow` / `preset_extra_deny` /
`preset_deny` 等名单为空，无 `capabilities` 键（走内置表）⇒ 子代理即上面那张表，一件不多一件不少；
主会话受治理，但 `main_deny` 等名单为空 ⇒ 现阶段不裁主会话的工具。

### 4.3 工具说明机制（自动）

- 每个工具**被发现时自动标注**（台账 `annotations.json`）
- 质量闸三条：非空 / ≥12 字节 / **相对工具名有信息增益**（说明里含有工具名之外的实词）
- 不达闸的进「待标注」队列（面板「📝 工具说明」页签可就地补写）
- 模型侧按需查：`describe_tools`（**不进系统提示** ⇒ 零常驻成本 + 完整信息可得）

### 4.4 主会话治理总开关（`main_gate`）与首启默认配置

配置键 `main_gate` 是三态，**只管主会话**（depth 0）；子代理治理在任何一态下都照常：

| `main_gate` | 主会话是否被治理 | 说明 |
|---|---|---|
| `false` | 否 | 主会话闸门跳过；须显式设置 |
| `true` | 是 | 显式治理 |
| 未设置（键缺省 / `null`） | 是 | **未设置 = 治理**：有配置文件即治理主会话（用户裁定「安装这个插件就是希望治理与管控」）。**新装首次启动落盘的默认配置不带该键** —— 新缺省只影响全新安装；老用户升级后配置里没有这个键，行为零变化 |

其它类型（字符串、数字等）按「未设置」处理，同时写告警与台账（`main-gate-invalid`）。
面板位置：顶部工具条的「主会话治理总开关」下拉（开 / 关），保存后对**之后创建**的会话生效；
总开关为关时，面板「📋 全局工具面」页的「已禁用清单(主会话禁用)」标题行会提示本层名单当前不作用于主会话。

**首启默认配置怎么来的**：插件启动时，若 profile 下还没有 `depth-tool-gate.config.json`，就把包内
`config.default.json` 的内容去掉 `main_gate` 键后原子落盘（台账 `config-default-written`）；
文件已存在则**绝不覆盖**（包括已存在但损坏的文件），落盘失败只告警、不阻断启动
（台账 `config-default-write-failed`）。

---

## 5. 三条已定的边界（别踩）

### 5.1 组装面不能装底线件

`dispatch_composed` 有一道**底线闸**：标签里含任何 `baseline_deny` 件 ⇒ **整批派发报错点名**，
不静默剔除。唯一的例外是 `dispatch_composed` 自身（级联机制需要它）。

⇒ **想给子代理某件底线工具，用 `subagent` + 对应 preset，不要用组装标签**。

### 5.2 兄弟会话：机制上可直达，纪律上不默认

出厂 `send_message` 的实现是「发给子代理树里的另一个成员」（宿主 `dsh-subagent` 的 `sendMessage`，
只拒绝发给自己），工具描述也写的是 `another agent in your subagent tree` —— 兄弟之间**机制上没有拦截**。
但随包岗位引导要求 Worker **只对派单方汇报**：常规协作仍是 A → Router → B，由 Router 汇总；
越出派单关系的直接通信不要当成默认通道。

### 5.3 子代不该直接问用户

新用户的 `cordis-sub` 压根不注册 `ask_user_question` ⇒ 子代缺信息时**回报父级**，
由父级决定问用户还是自己判断。这条在**开箱状态就成立**。

---

## 6. 常用动作速查

| 我想… | 怎么做 |
|---|---|
| 干一件自己就能干的事 | 主会话直接干（用你自己带执行工具的主会话 preset；随包的 `cordis-router` 是零执行面） |
| 派一个能读文件/跑命令的 Worker | `subagent`（落点 cordis-sub） |
| 派一个**只要轻读**的 Worker（省面税） | `dispatch_composed(capabilities: ["reader"])` |
| 派一个只做文献检索的 Worker | `dispatch_composed(capabilities: ["literature"])` |
| 让 Worker 还能再往下派 | `dispatch_composed(capabilities: ["reader-lead"])` |
| 一次并行开 5 个 Worker | `dispatch_composed(tasks: [...])` 或多次 `subagent`（随包面上没有 `workflow`） |
| 查某件工具到底能干什么 | `describe_tools(names: ["..."])` |
| 子代理说「没有某工具」 | 让它调 `explain_gate` 看归因（缺了要归因，主会话才定位得到） |
| 看裁剪台账 | 面板「📜 裁剪台账」页签 |
| 写配置前想先看会裁掉什么 | 只读工具 `preview_gate`（各角色增删件、保护命中、档位；见 `config-revision-guide.md`） |
| 改治理配置 | 面板「🚦 闸门与发现」/「🧪 能力标签」页签（观察与临时调整，保存留痕）；经授权的修订按 `config-revision-guide.md`：`preview_gate` 仿真 → `scripts/config-revise.mjs` 写入；**保存即生效**（仅之后创建的会话） |
| 只换某工具发给模型的说明文本 | 配置键 `tool_text_override`（按 `tool-text-override.md` 撰写、按 `config-revision-guide.md` 写入） |
| 想让主会话也受治理 | 面板顶部工具条「主会话治理总开关」选「开」后保存（新装缺省是开；想只治理子代理就选「关」） |

---

## 7. 一页速查图

```
新用户 profile
├── 主会话 cordis-router（零执行）
│   ├── 派 subagent          → cordis-sub（执行件 + 派单系）      ┐
│   └── 派 dispatch_composed → dtg-shell（按标签组装）             ├─ 底线清单求交后裁剪
│   （没有 workflow：tool-workflow 行禁用）                        ┘
│
├── 能力标签（内置 5 个）: literature / reader / reader-lead / literature-lead / docs
│   每个都含 describe_tools ⇒ Worker 能自查工具用途
│   每个都含 explain_gate ⇒ Worker 能自查缺了什么、被谁裁的
│   决策面另有「能力标签目录」⇒ router 知道能派什么，不必背工具 schema
│
├── 工具说明台账: annotations.json（自动标注 + 质量闸 + 面板补写）
│
└── 治理: 主会话治理总开关 main_gate（新装缺省开，主会话与子代理都治理）
    baseline_deny 底线（内建 39 件 / 运行位以 config 为准）/ preset 豁免集 / 主会话正面清单
    缺工具 → explain_gate（只读诊断，给归因）
```

---

## 8. 复核方式

本文事实可逐条复核：

| 事实 | 复核位置 |
|---|---|
| **发布态 3 个** preset（cordis-router / cordis-sub / dtg-shell）与其工具行 | 随包 `cordis.patch.yml`（恰 3 段 = 发布态；导出时 T2.5 core3 兜底裁掉非 core 段） |
| 内建底线条 39 件与其分组 | 随包 `config.default.json` + `host.v2.mjs` 的 `DEFAULT_BASELINE`（同源同值）；运行位实际件数以 `config.json` 为准 |
| 标签表 5 个与件数 | `host.v2.mjs` 的 `DEFAULT_CAPABILITIES` |
| 能力标签目录的形态与体积 | `host.v2.mjs` 的 `buildCapabilityCatalog` / `CAPABILITY_PURPOSE`；落盘文件在 profile 目录 `capability-catalog.txt` |
| 岗位引导原文 | 随包 `agents-briefs/*.md`（`_common.md` + 各角色段） |
| 组装底线闸 | `host.v2.mjs` 的 `baseSet` / `dispatch_composed` 入口段 |
| `main_gate` 三态与首启默认配置 | `host.v2.mjs` 的 `resolveMainGate` / `buildDefaultConfig` / `ensureDefaultConfig`；`scripts/probe-release-main-gate.mjs` |
| `dispatch_composed` 的校验、预挂、组装与回执 | `composed-dispatch.md`；`scripts/probe-release-docs.mjs` |
| 兄弟消息机制可达 | 宿主 `dsh-subagent/lib/index.js` 的 `sendMessage`（发给子代理树里的另一个成员） |

**守门探针**：`scripts/probe-baseline-sync.mjs`（蓝本↔内置表同源同值）、
`scripts/probe-baseline-gate.mjs`（底线闸）、`scripts/probe-annotations.mjs`（说明机制）、
`scripts/probe-capability-catalog.mjs`（能力标签目录）、`scripts/probe-release-docs.mjs`（文档事实对账）。
