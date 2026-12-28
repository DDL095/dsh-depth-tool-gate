# DSH 版本兼容矩阵与版本闸（engines.dsh）

> 权威 = `package.json` 的 `engines.dsh`（宿主闸读该字段）；本文件 = 人与 agent 可读的矩阵、闸语义与升级纪律。
> 闸实现 = dsh-app-boot `evaluatePluginCompatibility`（boot preflight 与 plugin_manager 安装/激活同一段代码执法）。

## 版本闸语义（2026-11-18 实测：探针 `scripts/probe-engines-compat.mjs` 19/0 + 沙箱 3081 负对照）

- `engines.dsh` 存在 ⇒ **单独决策**，peerDependencies 被忽略；不存在 ⇒ 回落逐个校验 `@deepseek-ai/dsh` 与 `@deepseek-ai/dsh-*` peer。⚠ **peerDependenciesMeta.optional 不被该评估器尊重** ⇒ ≤0.16.15 旧包的两个 optional dsh-* peer（`>=0.2.2-rc.1`）实际早已构成下限闸（探针 A9 实证），并非「无闸」。
- 判定用 `semver.satisfies(runtime, range, { includePrerelease: true })` ⇒ **prerelease 完全参与范围**。
- **上界陷阱**（探针 A6b 实证）：semver 排序 `0.3.0-rc.1 < 0.3.0` ⇒ 朴素上界 `<0.3.0` 会**放行 0.3.0 的 prerelease**；封死整条 0.3.x 线必须写 `<0.3.0-0`。
- 空串/纯空白 range、`workspace:*` 用在 engines.dsh ⇒ unmet。
- runtime 版本取自 **dsh-app-boot 包版本**（`getDshRuntimeVersion`），不是顶层 dsh 包版本。
- unmet 且无 exact 豁免 ⇒ 安装抛错 / boot 把该行 `disabled=true`（stderr `disabling profile plugin row …: Plugin … is incompatible with dsh …`，fail-loud，不崩溃、不静默加载）。
- 豁免逃生舱：`dsh plugin allow-version` 或 plugin_manager `set_version_exemption`，键 = name@version × **精确** runtime 版本（风险自负，入审计；须用户明确同意）。

## 兼容矩阵

| 插件版本 | engines.dsh | 运行时实测 DSH 版本 | 闸语义验证 |
|---|---|---|---|
| ≤0.16.15 | 无（peer 下限 `>=0.2.2-rc.1`，optional 不被尊重） | 0.2.2-rc.1（生产 canary 实测） | — |
| 0.16.15 之后首版（engines 闸改动；版本闸内容已包含在 0.16.15 及之后各版） | `>=0.2.2-rc.1 <0.3.0-0` | 0.2.2-rc.1（沙箱 3081 boot 实测加载） | 探针 19/0：收 0.2.2-rc.1 / 0.2.2 / 0.2.3-rc.1 / 0.2.3；拒 0.2.1-rc.5 / 0.3.0-rc.1 / 0.3.0 / 1.0.0 |
| **0.16.15+dispatch_composed 双形状修复（2026-11-25，仓内 `0cd8453`，未发版）** | `>=0.2.2-rc.1 <0.3.0-0`（未变） | **0.2.3-alpha.2（生产运行时实测，pid 39756，2026-11-25）** | 闸：`evaluatePluginCompatibility` 对 0.2.2-rc.1 与 0.2.3-alpha.2 均 PASS、无需豁免（2026-11-25 实跑）；探针 19/0 复跑通过 |
| **0.17.0 上下文控制面（2026-11-26，含 0.16.15+ 未发布修复）** | `>=0.2.2-rc.1 <0.3.0-0`（未变） | **0.2.3-alpha.2（沙箱 headless 实机矩阵 44/44，2026-11-26）** | 闸范围未变。★ 本版新增两项**宿主 API 形状依赖**（版本闸判不出，只有启动自检 + canary 能抓）：① `ToolsService.prototype.definitions` 须是原型上的自有可写方法（`schemas()` 与执行器说明段经它取定义）—— 不成立时启动自检走降级（DEGRADED + fatal 台账 + 面板降级条，段/上下文过滤不受影响）；② `system-prompt/assemble` 瀑布签名 `(assembly, context, next)` 与段的 `retire` 形态 —— 漂移时规则配了却不生效，用 `explain_gate` 的 `contextGate.last` 对账 |
| **0.20.0 作用域裁决 + 草稿通道（2026-12-08）** | `>=0.2.2-rc.1 <0.3.0-0`（未变） | **0.2.3-alpha.4：静态复核通过，运行时实测与探针矩阵待沙箱补**（alpha.2 / alpha.3 的运行时实测记录见上两行） | 闸：范围含 alpha.4（prerelease 参与）⇒ **静态复核通过，运行时待沙箱**。依赖面 25 项静态复核：破坏 0 / 不适用 1 / 未判定 1（面板 React 供给），其余为未变或有变但兼容（出厂工具名：仓内扫描器口径 70 → 71，原有逐件仍在）；详见下文「0.2.3-alpha.4 影响面」节 |
| **0.20.2 rc.1 上界放宽（2026-12-13；2026-12-14 收尾对账）** | `>=0.2.2-rc.1 <0.4.0-0`（上界放宽，与 moa-native 同款） | **0.3.0-rc.1（生产运行时实测：2026-12-13 08:14 换包起持续运行）** | 闸：rc.1 在范围内 ⇒ 自然过 boot 闸，**无需版本豁免**（compatibility.json 无 dtg 键）。运行时证据：boot 横幅（peer dsh-tools 0.3.0-rc.1 · nested 布局）、兼容 view（alpha3 形状）、5 个自注册工具、主会话与子代裁剪、面板 client 加载均正常，web-run.log 全部 dtg 行零 error。消费面静态复核（2026-12-14）：rc.1 删除面（`agentLoop.createAgent/resume/createFromData`、`configuredAgentIdentities`、投影缓存读门面、`childSessionMeta` 调用、`agent-preset/locked`）逐项 grep **零命中**；5 个监听事件与 `presetForSession` 在 rc.1 源码逐一定位在位；官方升级指南 alpha.4→rc.1 各节对照无未处置破坏面。探针回归（2026-12-14，90 支）：81 过 + 设计内 SKIP（alpha3-compat / env-registry），红项均为 0.20.2 收尾遗漏（README/client.js 版本镜像未刷、engines 探针断言未随放宽更新、tool-text-override 缺 rc.1 persona fixture、verify-track 期望表缺 cordis_inspect、三支探针把版本号写死在断言里的「测试陈旧」——均已改派生式）——**非宿主断裂**，同日修齐。出厂对账（2026-12-14 补）：出厂工具名 71→72、内置能力表引用零死名（未引用名走待裁决新工具闸门）；出厂 cordis preset 29 行对照 core3 零滞后（dtg 缺 `dsh-agent-instructions`/`dsh-plugin-market/tools` 两行为主会话专属件的有意裁剪）；prompt-slim 8 个遮蔽段名在 rc.1 组装输出中全部存在、零漂移；随包 baseline_deny 所含本机生态名（moa_* / skill_supply_* / research-tools auth 族等 30 件非核心名，其中图像七件为出厂可选 bundle 的有意防护）是 0.19.1 只清能力表未清基线的历史卫生项，对 npm 用户为无害死条目（缺名 warn 不炸），留后续版本清理 |
| **0.21.0 0.4.0-rc.1 适配（2026-12-28）** | `>=0.2.2-rc.1 <0.5.0-0`（上界再放宽，与 moa-native 同款） | **0.4.0-rc.1（2026-12-27 10:35 首启验收 11/11 PASS：FB-07 启动横幅 moa-native/dtg 均 OK；FB-03 prompt-slim 5 段遮蔽挂载 PASS）** | 闸：rc.1 在范围内 ⇒ 自然过 boot 闸，无需版本豁免（compatibility.json 无 dtg 键）。新增 `tests/rc1-compat.test.mjs`（rc.1 官方 evaluatePluginCompatibility 放行 0.3.0-rc.4/0.4.0-rc.1/0.4.0、拒 0.5.x；host-compat getRegistration 双名兼容）；`host-compat` 适配 rc.1 `getRegistration`。 |

**⚠ 0.16.15 已发布版在 alpha.2 上的真实状态（2026-11-25 实测，补此前矩阵空白）**：闸**放行**（engines 范围含 alpha.2），加载、裁剪、lock、`explain_gate` 均**正常**；**但 `dispatch_composed` 不可用** —— 派发点只传嵌套 `request`，alpha.2 的 `startActivation` 改读扁平 `spec.*`，在 `:3068` 读 `spec.parent.id` 即抛 `Cannot read properties of undefined (reading 'id')`。换包（11-24 03:37）后到修复前 composed 子代理出生数为 0（历史 `gateComposed 入口` 114 次全在换包前的 rc.1 时代）。⇒ **"闸放行" ≠ "功能完好"**：版本闸只判 engines 范围，判不出宿主 API 形状变更；此类变更只有影响矩阵 + canary 能抓。修复见 `versions.md`「v0.16.15+未发布修复」。

**双形状修复对 rc.1 的等价性（源码静态确定，非运行实测）**：rc.1 的 `startActivation` 只读 `spec.provider` / `spec.childId` / `spec.signal` 与 `spec.request.*`（下游 9 处同），全文件对 spec 的展开只有 `...spec.request`，**从不枚举 spec 顶层键** ⇒ 修复多传的扁平键（`prompt`/`parent`/`agentPreset`/`maxDepth`）在 rc.1 上惰性，逐键等价于改前。未做 rc.1 运行实测的原因：本机 rc.1 闭包缺 `@deepseek-ai/dsh-scope`（`--legacy-peer-deps` 安装，包不齐），借 alpha.2 的包凑数会得到「混搭能跑」的无意义结论，故不做。moa 的同款修复有 rc.1 真闭包 RESOLVED 实测（卷宗 `moa-dual-shape-anchor.md`），形态相同可作旁证。

⚠ 两轴勿混：「运行时实测」= 真在该宿主版本 boot 跑过；探针矩阵 = **闸函数级**语义验证（以真实导出函数模拟未来版本），不是运行时兼容测试。0.2.3/0.3.0 的运行时兼容只有升级后跑 canary 才算数。

## 官方 MCP 加载管控与本插件（2026-11-25 调研，alpha.2 源码 + 本机实测）

官方**没有**叫「MCP 加载管控」的单一功能，也没有逐 server 的工具允许/禁用清单
（`dsh-mcp-manager` README 开发备注：逐服务器 tool allow/deny「待出现真实消费方再加」）。
与之相关的官方能力是三样彼此独立的东西，对本插件的影响各不相同：

| 官方能力 | 出处 | 对本插件的影响 |
|---|---|---|
| `dsh-mcp-client` 的 `toolLoading: 'eager' \| 'on-demand'`（默认 `eager`） | `dsh-mcp-client/src/config.ts:67,85` | **`eager`：完全适配**，工具进全局/preset 层，四条通道照常裁剪（本机 27 行全为此档）。**`on-demand`：`restrict()` 管不到 own 层，但已由执行 guard 通道补治**（事实 M13、R8；2026-11-25 真 on-demand 沙箱端到端实测通过） |
| `dsh-mcp-manager`（运行时增删改启停探测 server）+ `dsh-mcp-account` | 官方 `dsh-web-app/cordis.patch.yml:159-166` 出厂行 | **无冲突**。两行在本机生产进程为 active（`plugin_manager` 实测）。管理器是否持有 server 条目**未直接读到**（`cordis_inspect` 不暴露 `mcpManager`）；profile 目录内未见含管理器 `servers` 的配置文件，据此推断其条目为空 —— 标为推断。若将来把 server 迁入管理器，其工具仍注册在全局层 ⇒ 与静态行等价，裁剪不受影响 |
| `dsh-tools` 的 `restrict({allow,deny})` 与 `guard()` | `dsh-tools/lib/index.js:453,472,650` | 本插件两条都用：`restrict()` 治理继承层；`guard()` 在审批后、派发前治理 own 层工具（含 `on-demand` 加载件），名单与各路径 `restrict()` 同源 |

**本机现状**：`toolLoading` 0 处 ⇒ 全部 `eager`；锁文件 MCP 工具 323 件（全局 `seen` 45 + preset `preset` 278），无任何 `load_tools` ⇒ 执行 guard 上线后当前零命中。`on-demand` 链路已在沙箱用真实 stdio MCP server 实测：加载后工具 `visible=true`、`restrictable=false`，名单内调用被 guard 以 `isError` 拒绝，名单外工具真实执行；`explain_gate` 同报被拦与放行两维。

**版本来源（npm 发布物核对，2026-11-25）**：`dsh-mcp-manager` 首版 `0.2.2-rc.2`（2026-11-12）；按需加载（`tool-loading.ts` + `toolLoading` 配置项）**首现于 `0.2.3-alpha.1`**，`alpha.2` 沿用。⚠ 核对方法须带同包内对照：`0.2.2-rc.1` 整个 `src/` 目录都不发布（`index.ts` 亦 404），单看 `tool-loading.ts` 404 **不能**作为"该版本没有此功能"的证据；rc.5 则 `index.ts` 存在（200）而 `config.ts`/`tool-loading.ts` 均 404，且其 `index.ts` 内 `tool-loading`/`toolLoading` 命中 0 ⇒ 确无此模块。两者对本机都是 11-24 换包（rc.1 → alpha.2）后一次到位的新能力。

**升级纪律补充**：DSH 升级后复核 MCP 段时，除 preset 声明 diff 外，加查一项 ——
`grep -c toolLoading <profile>/cordis.patch.yml` 是否仍为 0；若非 0（有人启用了 `on-demand`），
复核 R8 执行 guard 是否仍挂载（台账 `ondemandGuard`）并用 `explain_gate` 核对 own 层件的拦截归因，
否则面板显示的「不可见」与模型实际可调用的能力面会分叉。
`dsh-mcp-client` README「已知限制」节是此边界的权威表述，升级后若该节措辞变化须重核 M13。

## 宿主工具面形状双兼容（0.2.3-alpha.2 ⇄ 0.2.3-alpha.3+，2026-11-30；2026-12-14 复核 0.3.0-rc.1 仍为 alpha3 形状：definitions=0 / view=0 / getAll=10 / setRoot=4 / names=6 / visible=2 / registered=4，读口全在位，本节语义继续有效）

DSH **0.2.3-alpha.3** 把「工具执行器」改成「根注册表」（官方迁移指南 `tool-registry-roots`），
本插件有**三处**宿主 API 形状依赖被这次改动动到（版本闸判不出，只有启动自检 + canary 能抓）：

| 依赖 | alpha.2 | alpha.3 | 本插件的对策 |
|---|---|---|---|
| **模型面清单**（发给模型的工具定义清单） | `ToolsService.prototype.definitions(scope, toolSet)` | **被移除** ⇒ 改由 `ctx.tools.getAll(scope)` 提供（AgentLoop 每步 `ToolStep.capture(ctx.tools, agent)` → `getAll(agent)` → 系统提示组装器取 schemas） | 包装**随形状换靶**：alpha.2 包装 `definitions`，alpha.3 包装 `getAll`（同义：都是发给模型的那一份）。启动自检判据不变（包装必须真被调用，否则 DEGRADED + fatal 台账 + 面板降级条） |
| **作用域视图**（自有层工具判据的来源） | `ToolsService.prototype.view(scope)` → `{visible, registrations, knownNames, restrictableNames}`（TS-private，运行期是普通原型方法） | **被移除** | 兼容层在**原型**上装一个同形状的 `view`（alpha.3 内部读口 `names()`/`visible()`/`registered()` 产出，语义与 alpha.2 逐项对齐：裁剪前 `knownNames`、继承层 `restrictableNames`、裁剪后 `visible`）。★ alpha.2 宿主自带 `view` ⇒ 兼容层**不介入**（零行为变化） |
| **执行契约** | `ToolExecution` 无 `definition` | 新增 `definition`（宿主在策略/守卫**之前**捕获的「本次调用所运行的定义」） | guard 判定：**有 `exec.definition` 就用它**（官方迁移指南第 5 条同款口径：`ctx.tools.get(exec.name, exec.agent)` → `exec.definition`），不再按名二次查询；没有才退回按名查视图 |

**诚实边界（不假装）**：alpha.3 的 `ctx.tools` 上**没有任何 API 能列出 PTC 根注册表的程序绑定**
（官方指南原文：「`ctx.tools` 上没有任何 API 能列出 PTC 根注册表的绑定」）。
⇒ 本插件的兼容视图只覆盖**注册表层**，**不**枚举 PTC 绑定；宿主自己的 `getAll()` 在 PTC 根下也只返回
`run_code`。任何「已把 PTC 绑定全部裁掉」的说法都不成立，不许这样宣称。

**形状未知 ⇒ fail-loud**：宿主既无 `definitions`/`view`、又无 `getAll`/`setRoot`（第三次改形状）时，
一律走降级（DEGRADED 文件 + fatal 台账 + 面板降级条），**不**返回「看起来像但内容空」的视图 ——
那会让「名单配了却照旧可见」变成静默失效。

**探针**：`scripts/probe-alpha3-compat.mjs`（41/0，三种宿主形态：alpha.2 真件 = 已安装宿主、
alpha.3 真件 = 升级研究 closure 的 0.2.3-alpha.3 + 真根注册表、alpha.3 合成替身 = 不依赖外部路径）。
alpha.3 真件缺失时该组**报 SKIP（带原因）**，退出码 2 区别于失败（1）—— 不冒充通过。
升级复核时**加跑**这一项，并对照本节表格逐条看「模型面清单方法 / view 形状 / exec.definition」三处是否仍成立。

## 0.2.3-alpha.4 影响面（2026-12-08 静态复核）

**结论：静态复核通过，运行时实测与探针矩阵待沙箱补。** dtg 直接依赖的宿主面逐项对照 alpha.3 → alpha.4 的 lib，合计 26 项：有变且破坏 0 / 不适用 1 / 未能判定 1，其余为未变或有变但兼容（逐项分类见升级前调研卷宗；其「出厂工具名」一项经实测订正，见下文）。逐项依据见升级前调研卷宗（不随包发布）。下表只列与治理面相关的三处，**均为静态结论，沙箱实测前不得当作已验证**：

| 依赖 | alpha.3 | alpha.4 | 对本插件的影响（静态） |
|---|---|---|---|
| 模型面清单 `getAll`（dtg 原型包装靶） | `getAll` 本体 | 本体未变；`selectRoot` 改为「环境注册表优先，否则根」；新增 `selectBaseRoot` / `setEnvironments` | 包装只按 `d.name` 删元素、不换对象，返回仍是数组；无环境注册表时 `selectRoot` 返回根 ⇒ 行为同 alpha.3 |
| 工具执行环境（alpha.4 新机制，包 `dsh-tool-environment`） | 不存在 | `get` / `getAll` / `execute` 都经 `selectRoot`；对非 `explicit` / `independent` 的定义返回带 `resolveEnvironment` 的副本（`origin` 指向原定义）；**出厂 profile 不挂该包** | 默认 `style: "switch"`：`getAll` 条目名字与数量不变，只是从原件变副本 ⇒ 包装按名过滤仍生效、guard 判 `exec.definition` 仍正确。**`style: "prefix"`：为每个 bound 工具 × 每个已注册环境新增别名条目 `<env>_<tool>`，别名不在 `names().restrictable` 里 ⇒ dtg 无法用 `restrict` 点名；keep-only 清单内的 bound 工具会带出别名，面比清单宽 —— 治理盲区**（仅在用户另装 environment bundle 且选 prefix style 时出现） |
| 客户端 React 供给（`client.js` 的 `require("react")`） | A3 闭包无供给包 | 出厂 `dsh-web-app/cordis.patch.yml` 新挂 `ui-react`（`dsh-client-ui-react` provides React） | ❓ 未判定：dtg client 是非 bundle 成员，供给能否解析静态不可知；沙箱打开设置页确认面板渲染 |

「环境型工具会落进自有层分类」的担忧按源码**不成立**：这些工具仍经 `ctx.tools.register` 注册在注册层，`names` / `visible` / `registered` 口径不变；真正的新暴露面是上表的 prefix 别名。

**出厂工具名（仓内扫描器口径 70 → 71）**：alpha.3 的 70 个出厂工具名在 alpha.4 **逐件仍在**（alpha.3 独有 0）⇒ dtg 的内置能力表与默认基线无需改（`scripts/probe-release-capabilities.mjs` 对账）。alpha.4 另有一件**条件注册**的新工具 `change_host`（`dsh-tool-environment/lib/index.js`；仅宿主 `config.allowHostSwitch` 开启时注册；作用 = 给 Agent 后续的工具调用切换执行环境）。升级后若宿主开启该开关，它作为新工具首见，由新工具闸门按待裁决处理（`autoDenyNew` 下子代默认不可见、主会话可见）；是否加入默认拒绝名单由用户裁决。口径 = `scripts/probe-release-kit.mjs` 的 `collectFactoryToolNames`（静态扫描 `defineTool` / `register` 的 name 字面量）。

**安装布局（升级后看启动日志即可判断）**：dtg 的 peer 解析器(`peer-resolver.mjs` 的 `findHostTools`)认**两种**布局 —— `nested`(`<dsh>/node_modules/@deepseek-ai/dsh-tools`)与 `hoisted`(`<dsh>/../dsh-tools`，与 `dsh` 同在 `node_modules/@deepseek-ai/` 下)。不凭目录名认定：候选目录必须读得出 `package.json` 且 `name` 为 `@deepseek-ai/dsh-tools`(版本只报不卡)；其余形态(提升到更上层、包名不符、缺失)解析不到 ⇒ 启动降级并 fail-closed(告警前缀「未找到宿主 dsh-tools(只认 nested / hoisted 两种布局…」，不静默放行)。启动日志有一行「宿主 peer 已就绪(<锚点>; dsh-tools <版本> · 布局 nested|hoisted · <位置>)」，`status()` 同步给只读字段 `peer_layout`(`{ anchor, layout, tools_version, tools_pkg }`，降级时为 `null`)。口径：【实测】生产 0.2.3-alpha.3 为 nested；【实测】0.2.3-alpha.4 研究闭包为 hoisted，但它是调研脚本显式 `--install-strategy=hoisted` 的产物，不代表正式安装；【静态推断】两版发布包都不含 `node_modules`、主包不直接依赖 `dsh-tools` ⇒ 布局由安装器决定，升级卷宗无布局变化记载。守卫：`scripts/probe-peer-resolver.mjs`(布局矩阵 + 启动自检 + 变异通道)。

**升级到 alpha.4 后必做**（沙箱）：① 面板渲染（React 供给）；② `node scripts/probe-env-registry.mjs --dsh-root <宿主包>`（环境注册表在位的探针用例 —— `setEnvironments` 在位 + switch style 时 `getAll` 返回副本，断言包装按名过滤仍生效、guard 仍正确；prefix style 下别名可见，把「别名不在 `restrictableNames`」登记为已知边界）。对 0.2.3-alpha.4 研究闭包实跑 13/13（非沙箱）；宿主没有环境注册表(0.2.3-alpha.3 及更早)时全部 SKIP、退出码 2 —— 未覆盖不得当通过；③ `scripts/probe-alpha3-compat.mjs` 加跑，并对照上一节表格三处；④ 出厂工具名对账：加跑 `node scripts/probe-release-capabilities.mjs`，确认原有出厂工具名逐件仍在、内置能力表无需改；新出现的出厂工具（如 `change_host`）按待裁决处理；⑤ 看启动日志的 peer 行（布局 `nested` / `hoisted` 与 `dsh-tools` 版本），并加跑 `node scripts/probe-peer-resolver.mjs`。

## 升级纪律（forcing function）

- **升级后必查清单**见 `internal/docs/DEV-SOP.md`「dsh 升级后必查」：自 alpha.4 起含 `dsh-tool-environment` 是否被挂载（出厂不挂）与 `dsh-tools` 的 `selectRoot` / `selectBaseRoot` / `setEnvironments` 三方法存续。
- DSH 升级 **0.2.x / 0.3.x / 0.4.x 线内**（含 prerelease）：闸放行；仍须跑升级复核 SOP —— preset 声明 diff（对照新出厂 `dsh-web-app` presets）+ prompt-slim 遮蔽 provenance 复核 + canary 探针。
- DSH **跨入上界之外的 minor 线**（现为 0.5.x；0.4.x 已于 v0.21.0 放行并实测，0.3.x 已于 v0.20.2 放行并实测）：闸 fail-loud 拦安装/boot ⇒ 插件侧必须复核宿主契约（README Requirements 的四条宿主行为 + `createScope()` 签名）并发新版扩上界；应急用 exact 豁免（记录理由，用户明确同意）。
- 改 range 必跑 `node scripts/probe-engines-compat.mjs`（同时覆盖 dtg 与 moa-native 两包 manifest）+ 沙箱负对照（必拒 range 的 scratch 插件应被 boot 禁用）。
- **升级预检已同源**（2026-11-18）：治理仓 `upgrade-preflight.mjs` peer 闸改调目标版闭包的真实闸函数 `evaluatePluginCompatibility(manifest, 豁免, 目标版)`（engines.dsh 单独决策；闭包缺件回落现役宿主并比对 app-boot 版本记漂移；读 compatibility.json 豁免）。升级前跑治理仓的 `upgrade-preflight.mjs`（不在本包内）即预演闸判定。

## moa-native 对应

moa-native `engines.dsh = ">=0.2.1-rc.3 <0.5.0-0"`：下限收 0.2.1-rc.3（双轨路由 rewrite 轨实测起点），上界与 dtg 同款放宽（`<0.5.0-0`，封 0.5.x）。运行时跨版本适配靠**能力检测双轨**（`agentHasSelect()`，绝不认版本号）+ `route_track` 逃生舱，六版宿主实测；矩阵与恢复对照见 `moa-native/docs/INTERFACES.md`「DSH 版本兼容矩阵与版本闸」节。
