# dispatch_composed 配置与行为规范

> 本文是 `dispatch_composed` 的单一权威规范：标签表、校验、组装、级联、回执、能力目录与自定义标签接入。其他文档只留指针；与代码不一致时以 `host.v2.mjs` / `composed-render.mjs` / `cordis.patch.yml` 为准。本文的关键事实由 `scripts/probe-release-docs.mjs` 对照代码守卫。

## 1. 定位与选型

- `dispatch_composed` 是 dtg 注册的全局工具：按能力标签组装 keep-only 工具面并派生子代理，默认异步，与原生 `subagent` 同范式。
- 适用：任务只需一小片面且没有现成细粒度 preset。有现成 preset 时优先 preset 派单。
- 常规子代按 deny 名单裁剪；子代要 keep-only 只能走本工具。需要 `baseline_deny` 里的工具时用 `subagent` + preset。
- 内置底线条不含本工具；调用方能否调用它，取决于调用方自己的面。

## 2. 标签表

- 标签表取 `config.capabilities`：存在且非空即**整体覆盖**内置表，否则用 `DEFAULT_CAPABILITIES`；每次调用热读。
- 内置表 5 个标签 47 项，只含出厂 DSH 自带工具与 dtg 自有工具（`describe_tools` / `explain_gate` / `dispatch_composed`）：

| 标签 | 件数 | 成员 |
|---|---|---|
| `literature` | 8 | `web_search` `web_fetch` `read` `glob` `grep` `todo_write` `describe_tools` `explain_gate` |
| `reader` | 9 | `web_fetch` `web_search` `read` `read_image` `glob` `grep` `todo_write` `describe_tools` `explain_gate` |
| `reader-lead` | 10 | `reader` 全部 + `dispatch_composed` |
| `literature-lead` | 9 | `literature` 全部 + `dispatch_composed` |
| `docs` | 11 | `read` `write` `edit` `glob` `grep` `bash` `pwsh` `read_image` `todo_write` `describe_tools` `explain_gate`（不含派单权） |

- 每个内置标签都含 `describe_tools` 与 `explain_gate`。
- 标签值须为数组，否则等同未知标签。
- `docs` 不是只读面：含 `write` / `edit` 与 shell 工具。出厂 shell 工具按平台各注册一件（`bash` 在 win32 默认禁用，`pwsh` 在非 win32 默认禁用），本平台不存在的那件在组装时被丢弃并告警。
- `CAPABILITY_PURPOSE` 另给 `orchestrator` / `bio` / `web-report` / `router` 备有用途句，但这四个名字不在内置表：全新安装下它们是未知标签。
- 面板保存丢弃空数组的标签；保存时显式传 `null` 即删键、恢复内置表。

## 3. 参数与校验

- 单任务用顶层 `prompt` / `capabilities` / `tools` / `description`；`tasks[]` 非空即批量，每项一个独立子代理、独立面，项内缺省取顶层值。
- 每项 allow = 各标签清单并集 ∪ `tools` 直传。
- 校验全部先于派发，任一失败即整批不派，错误文本原样进回执：
  - 标签与 `tools` 皆空 → `capabilities 与 tools 至少给其一`
  - 未知标签 → `未知能力标签: <t>。可用: <全部标签>`
  - `prompt` 去空白后为空 → `prompt 为空`
  - allow 命中 `baseline_deny` 件（`dispatch_composed` 自身豁免）→ `baseline_deny 是治理底线, 不接受 composed 组装`，并点名标签与件名
- 底线取运行位 `baseline_deny`，没有则取内置 `DEFAULT_BASELINE`（39 件）。
- 标签取 `description`，截断 48 字符；缺省时批量项为 `任务N`、单任务为空；再缺省为标签名用 `+` 连接或 `custom-N件`。

## 4. 子代身份、预挂与组装

- 子代绑定 `dtg-shell`：行集不含执行类工具行（文件、shell、web、jobs、todo 都不挂），保留 persona、时间上下文、压缩组、skill 目录相关行（`skill-filesystem`、`tool-skill`）、prompt-slim 与 role-brief。
- 引导 = `agents-briefs/_common.md` + `agents-briefs/dtg-shell.md`，以系统提示段 `role-brief:dtg-shell`（order 650）注入；文本在 role-briefs 插件 apply 时读盘定值（静态字符串，之后不重读）。只缺岗位文件时仍注入通用段并记台账 `role-brief-missing`（`reason: role-missing`）。
- 派发请求只含 `prompt`、`parent`、`agentPreset`、`maxDepth`，不指定模型。
- 每项生成 childId（`dc-` + UUID）并预挂 `{allow, label, expires, defs, used}`。预挂有效期 `CAP_TTL_MS` = 60000 ms，自派发起算；认领只递增 `used`、不续期；清扫器按同一周期回收过期条目。
- 派发时对整批 allow 并集快照一次主会话工具定义（取 depth 0 里可见面最大者）。
- 子代创建时认领预挂并组装：
  - 继承层 `restrict({allow})`，名单 = allow ∩ 可裁集 − 底线；名单为空即裁光全局层。
  - 不在可裁集的名字补挂到子代 own 层，定义取快照、其次主会话实时面；都没有则丢弃并告警 `composed 补挂无定义`。
  - 底线件不入名单、不补挂，记台账 `composed-baseline-block`。
  - 面外 `mcp__` 件（含之后按需加载的）调用即拒；上下文规则只按全局底线派生，不看角色设置。
- 认领点不删预挂。`gateComposed` 抛错或缺句柄时删预挂、落回常规 deny 裁剪，记台账 `composed-fallback`。
- 自有层件（preset 行注册的、补挂的）不受 keep-only 约束：`restrict` 只作用于继承层。

## 5. 级联与深度

- `maxDepth` = 父深度 + 1；allow 含 `dispatch_composed` 时再 +1。
- 深度上限来自 spawn 行的 `maxDepth`（preset 定义里的值）。dtg 只给本次派生定上限，自身没有深度总闸常量；宿主把 `maxDepth` 当绝对上限，子代深度超过即拒。
- lead 只表示"标签清单含 `dispatch_composed`"；代码不解析标签名后缀。

## 6. 执行语义与回执

- 默认异步（`delivery: "parent"`）：立即返回，各子代理完成时结果由宿主投递给调用方会话。
- `wait: true`：严格等于 `true` 才生效；等成功派出的子代理全部结束再返回，成功项带 `reply`（无文本给 `(子代理无文本输出)`）与 `stopReason`。
- 回执只有两种形状；`count` = 请求总数（含失败项），有失败项则 `ok: false`：
  - 异步 `{ok, batch, count, async: true, dispatched[], note}`，`batch` = 任务数 > 1。
  - 同步 `{ok, batch: true, count, dispatched[]}`。
  - spawn 失败项形状为 `{label, error}`；子代理运行失败的项保留 `childId` 等字段并带 `error`。
- 渲染层的异步头固定为 ✓，不读顶层 `ok`，失败项在行内以 ✗ 标出；渲染代码里的"单个同步"分支没有发出点。
- `reply` 超过 `COMPOSED_RENDER_CAP` = 65536 **字符**（不是字节）：回执内联截断，全文落盘 `<DSH_HOME>/logs/depth-tool-gate/spill/composed-reply-<时间戳>-<childId 前 8 位>.md`；没有 `DSH_HOME` 或落盘失败时回执里给提示。

## 7. 能力目录

- 路径 `<profile 目录>/capability-catalog.txt`；profile 目录取 `profileContext.dir`，缺省 `<DSH_HOME>/profiles/web`。
- 文本 = 两行 `#` 头 + 每标签一行 `- <标签>(<件数> 件): <用途>`；用途取 `CAPABILITY_PURPOSE`，缺则 `(待补语义)`；空表写入空文件。
- 写入时机：插件启动、面板保存配置后、面板拉取目录时。
- 读取方只有 role-briefs：仅 brief 为 `cordis-router` 时拼为引导末段；组装子代拿不到。

## 8. 自定义标签与 MCP 接入

- 本机覆盖表**整体替换**内置表：写了 `capabilities` 就要自带全部想用的标签，包括想保留的内置标签。MCP 工具名形如 `mcp__<server>__<tool>`。
- 文献标签接入学术库（`research-tools` / `zotero` 两个 MCP server）：

```json
{
  "capabilities": {
    "literature": ["mcp__research-tools__smart_search", "mcp__research-tools__search_broad", "mcp__research-tools__doi_metadata", "mcp__zotero__search", "web_search", "web_fetch", "read", "glob", "grep", "todo_write", "describe_tools", "explain_gate"],
    "literature-lead": ["mcp__research-tools__smart_search", "mcp__research-tools__search_broad", "mcp__research-tools__doi_metadata", "mcp__zotero__search", "web_search", "web_fetch", "read", "glob", "grep", "todo_write", "dispatch_composed", "describe_tools", "explain_gate"]
  }
}
```

- OCR 标签接入 `paddleocr`：

```json
{
  "capabilities": {
    "ocr": ["mcp__paddleocr__paddleocr_vl", "read_image", "read", "write", "glob", "grep", "todo_write", "describe_tools", "explain_gate"]
  }
}
```

- allow 里的名字在当前环境不存在时，补挂阶段被丢弃并告警，派单不失败；极端情况子代面为空。派发后让子代用 `describe_tools(names: [...])` 核对关键工具是否在面内，或查台账该子代记录的 `visibleAfter` / `supplementedNames`。

## 9. 台账与排查

- 组装记录的 `preset` 为 `(composed:<label>)`。`allowed` = 进入继承层 allow 的件数；`droppedUnknown` = allow 里既不在可裁集、也未被底线拦截的名字数（**含随后补挂成功的名字**，不等于丢弃数）；`baselineBlocked` = 被底线拦截的件数；`supplemented` / `supplementedNames` = 补挂成功的件；`visibleAfter` = 裁后可见面；`claimCount` = 认领次数。

| 现象 | 出处 |
|---|---|
| 回执 `未知能力标签: …` | 未知标签；标签值不是数组同此 |
| 回执 `baseline_deny 是治理底线, 不接受 composed 组装` | 标签或直传含底线件 |
| 回执项 `spawn 失败: …` | 该项派发异常，其余项照常 |
| 日志 `composed 补挂无定义(…)` | 名字在快照与主会话面都没有 |
| 子代面变宽；台账 `composed-fallback` | 组装异常，落回常规裁剪 |
| 面为空 | allow 全部被丢弃或裁光；记录里 `visibleAfter` 为 0 |

## 10. 已知限制

- 预挂有效期 60 s 且认领不续期：续派或冷恢复只有在预挂未过期时才拿到同一份 allow；过期后的再次物化按常规 deny 裁剪兜底，工具面可能变化。
- 内置 `literature` 系只含出厂 web 检索与文件读，不含学术库检索。
- 派发不校验 allow 里的名字是否存在；可见面取决于运行环境。
