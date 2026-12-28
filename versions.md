# Changelog — dsh-depth-tool-gate

> 最新版本在前。版本号单一权威源 = `package.json`。条目中的 commit hash 是可校验的锚点。

## 版本序列台账（2026-11-16 用户裁定：npm 只发「内容被需要的那一版」）

npm 上**不要求**版本序列连续 ⇒ 某些中间版本**有意不发** npm（内容已被后续版本覆盖，
GitHub Release 的 tag 与资产保留作历史锚）。★ 记此表的原因：序列出现**洞**时，
后来者容易误判为「漏发/事故」而顺手补发 ⇒ 这里是**裁定结果**，不是事故。

| 版本 | npm | GitHub Release | 说明 |
|---|---|---|---|
| **0.21.0** (2026-12-28) | **待发**（用户手动发布; 核对命令 `node scripts/release-reconcile.mjs 0.21.0`） | 未建 | DSH 0.4.0-rc.1 适配：统一 MCP 工具策略层（tools.guard）+ 版本闸 <0.5.0-0（见下节） |
| **0.20.3** (2026-12-16) | **已发** | 已建（tag v0.20.3） | 第二轮审查修复 W1–W6+f9（见下节） |
| **0.20.2+未发布修复** (2026-12-15) | **不发**（已并入 0.20.3） | 未建 | **deny guard 补拒晚注册自有层工具**: MCP resource 等共享工具可在 `agent/created` 后才注册进 caller 自有层，出生时的 `restrict` 不裁自有层；现 deny 模式对最终负面名单内、且本次调用已解析到定义的非 MCP 工具统一拒调，allow 模式不变。新增 F2 真宿主回归与 M53 变异通道；`probe-context-gate.mjs` 289/0。★ host 改动需重启；详情见下方专节 |
| **0.20.2** (2026-12-13; 2026-12-14 收尾对账) | **不发**（用户裁定 2026-12-16：旧版不发，内容已被 0.20.3 覆盖） | 已建（2026-12-14; tag `v0.20.2`） | **engines.dsh 上界放宽 `<0.3.0-0`→`<0.4.0-0`**: DSH 0.3.0-rc.1 升级兼容(与 moa-native 同款), 放宽后 rc.1 自然过 boot 闸无需版本豁免; 无功能改动。★ 需重启; 详情见升级卷宗 0.3.0-rc.1-20261213。**2026-12-14 收尾对账**（同版本号内补漏, 不另起版）: 90 支探针回归定性后修齐当日遗漏 —— 版本镜像刷齐(`client.js` CLIENT_VERSION / README 双语徽标与安装示例 0.20.1→0.20.2, 五支探针的版本镜像红全数转绿: smoke-readme-facts 5 条 / panel-ctx-role·save-runtime·panel-config-safety·panel-scoped-rule 各 V1/S1 + 连带的变异通道与阴性对照); 其中 save-runtime V1 / panel-config-safety S1 / panel-scoped-rule S1 三处把版本**写死在断言里**属「测试陈旧」(每升版必假红), 按 tool-text-override C13 的 v0.19.1 先例改派生式(status().version 或 CLIENT_VERSION == package.json), 变异通道同步泛化; README 双语与 `docs/compatibility.md` 的 engines 陈述回填 `<0.4.0-0` 并新增 0.20.2 兼容矩阵行(rc.1 生产运行时实测 + 消费面静态复核); `probe-engines-compat` A6/A8a 断言随放宽更新(A8a 改从 manifest 派生); `probe-tool-text-override` 补 rc.1 `personaPrefix/personaSuffix` fixture; `verify-track` 期望表补 `cordis_inspect`。**host 逻辑零改动**; client 仅版本常量(刷新页面即生效, 宿主无需重启)。**第二轮收尾(2026-12-14 下午, 整体修复与文档对齐)**: `docs/parameters.md` 的 `engines.dsh` 参数台账回填 `<0.4.0-0`(原值停在 `<0.3.0-0`, 改上界时漏更新); README 双语 Requirements 的 `tools.view()` 表述订正(0.2.3-alpha.3 起原生 `view()` 已移除, 由插件兼容 view 提供); `host-compat.mjs` 头注释与 `docs/compatibility.md`「形状双兼容」节补 rc.1 复核结论(仍为 ROOT_REGISTRY 形状, 读口全在位); `docs/compatibility.md` 0.20.2 矩阵行补出厂对账(出厂工具名 71→72 / 能力表零死名 / 出厂 cordis preset 对照 core3 零滞后 / prompt-slim 遮蔽零漂移 / 随包基线本机名为历史卫生项); canary 期望值刷新(`scripts/golden/p0-canary-expect.json`: seen 156→157 / pending 0→1, 待裁决件 `slot_resolve` 于 2026-12-09 首见, 属用户按作用域裁决的事项); `post-restart-verify.mjs` 回归段加环境性 SKIP 豁免(`probe-alpha3-compat` / `probe-env-registry` 在已装宿主缺被测形态时按设计 exit 2, 既不计绿也不计红、单独报出) |
| **0.20.1** (2026-12-09) | **不发**（内容已被 0.20.2 覆盖，随 0.20.2 上线） | 未建（跳过，内容随 0.20.2 上线） | **正面清单点名的段 / 上下文 = 显式保留**: 修手开 `cua-deep` 主会话「工具在、指引段被作废」—— keep-only 主会话里正面清单显式写下的段 / 上下文不再被 `main_deny` / 角色加裁作废（`preset_rules[p].deny` 点名的仍裁），新台账 `context-rule-keep`。★ 通用规则、无 preset 特判；host/client 改动需重启；详情见下方 v0.20.1 节 |
| **0.20.0** (2026-12-08) | **已发** | 已建（tag v0.20.0） | **待裁决新工具按作用域裁决**: 新键 `preset_extra_allow` + 面板「⚖ 按作用域裁决」/ `scripts/config-revise.mjs rule` + lock 条目 `rulings` 凭据（配置承载, lock 留凭）+ `preview_gate` 增 `draftPath` / `plan --draft-out` + 宿主与脚本共用的集合组合层 `face-core.mjs`。★ host/client 改动需重启；版本标记 = 源仓 commit `04b36de`；详情见下方 v0.20.0 节 |
| 0.16.3 | **不发** | 保留 | 内容已被 0.16.4 完全覆盖 |
| 0.16.4 | 已发 | 保留 | |
| 0.16.5 | **不发** | 保留 | 内容已被 0.16.6 完全覆盖（纯文档对齐那版） |
| 0.16.6 | 已发 | 保留 | |
| 0.16.7 | **不发** | 保留 | 内容已被 0.16.8 完全覆盖（面板两个折叠区那版） |
| 0.16.8 | 已发 | 保留 | 面板两个一级折叠区 + 修正 v0.16.5 的 14 件双渲染 + 面板版本徽标 |
| 0.16.9 | 已发 | 保留 | 代码与 0.16.8 完全相同；**把本台账补进发布物**（0.16.8 的包内缺这一节） |
| 0.16.10 | 已发 | 保留 | 修 host 侧 snapshot() 的 ReferenceError（面板分组曾静默退化成回退表 3 天）+ 三层降级可见化。GitHub Release 已建（tag `v0.16.10`）；npm 由用户手动发布（2026-11-18 00:50 北京）。发布后字节对账：发布仓 tgz / npm / GitHub 资产三方 sha256 全同（2026-11-18 实测；release-out 已被 0.16.15 覆盖，本地锚=发布仓 tgz）。★ 本行只记不随发布移动的事实：不记包哈希（versions.md 在包内 ⇒ 自引用）、不记 tag 指向 commit、不记 npm latest |
| 0.16.11 | **不发**（内容已被 0.16.15 覆盖） | 未建（跳过，内容随 0.16.15 上线） | 面板「未裁决」并入「常用件」成单一常驻区（进出有迹可循）+ main_preset_allow 逐件勾选正面清单编辑器 + 修 splitAllow client 接线（拆分按钮曾抛"未知 op"）。★ 纯 client 改动，host 未动，无需重启 |
| 0.16.12 | **不发**（内容已被 0.16.15 覆盖） | 未建（跳过，内容随 0.16.15 上线） | 「生效面预览」只读 Tab（preset 切换，主/子会话最终工具面 √/×，host previewFace 纯只读仿真复用执法函数）+ unsplitAllow 撤销拆分接线（坐实"面板提供撤销"）。★ host 改动需重启 |
| 0.16.13 | **不发**（内容已被 0.16.15 覆盖） | 未建（跳过，内容随 0.16.15 上线） | main_preset_allow 编辑器重work：启用起点=当前生效面(previewFace)或上次记忆(不再全量80+逐个取消)；停用记住选择(localStorage)重启用恢复；加清空从零勾选。纯 client |
| 0.16.15 | 已发 | 已建（tag v0.16.15） | 新增 docs/adjustment-guide.md（agent 操作向导：意图→通道决策树/四语义通道/取值边界含空名单[]口径出入/生效时点含冷会话 resume 选择性/安全调整流程/验证对账/常见误操作）+ 接入 README 双语文档表与 agent-faq 交叉引用 + 随包(files)。纯文档，host/client 逻辑未动（client 仅版本镜像）。内容覆盖 0.16.11–0.16.14 累积改动。npm 由用户手动发布（2026-11-18 01:03 北京）；发布后 G2 三方对账 ALL PASS 21/0（三方 sha256 全同 + 36 件逐文件一致 + tarball 直连 200）。本行只记不随发布移动的事实 |
| 0.16.14 | **不发**（内容已被 0.16.15 覆盖） | 未建（跳过，内容随 0.16.15 上线） | 会话中途切 preset 重裁工具面：currentPreset 读宿主 agentPresets.presetForSession projection(回落 header)+gateMain presetOverride+agent-preset/selected 监听(dispose 旧 scope→新 preset 重裁, 仅 depth0, fail-safe)+explain_gate 归因对齐；config main_preset_allow[aigen-deep]=102 件含 6 图像件(复用 gallery-deep)⇒主会话直接生图。host 改动需重启 |
| **0.16.15+未发布修复** (2026-11-25) | **不发**（用户裁定 2026-11-25：不单独推版本号，相关 commit 留待合并到 0.17 一并发） | 未建 | dispatch_composed 派单全瘫修复 + 官方 MCP 加载管控调研入档（见下方同日条）。当时 `package.json` 版本号保持 0.16.15 不动；**已于 2026-11-26 随 0.17.0 一并提交** |
| **0.19.1** (2026-12-06) | **不发**（内容已被 0.20.0 覆盖） | 未建（跳过，内容随 0.20.0 上线） | **发布前修复**: 新装首启落盘默认配置 + `main_gate` 三态（老用户零变化；新装主会话治理默认关闭，面板可开）；内置能力标签只含出厂工具（6 标签 92 项 → 5 标签 47 项）；包内 patch 移除 `sci-lite`、禁用 `tool-workflow`；缺岗位引导文件记台账；`create_goal` 影子工具改显式 opt-in；`dispatch_composed` wait 回执并入失败项；正面清单模式下显式 deny 对自有层工具生效；面板去本机硬编码；回归探针重定基线与隔离；新增 `docs/composed-dispatch.md`。★ host/client 改动需重启；本机 `sci-lite` preset 部署时迁到 profile 级 patch；版本标记 = 源仓 commit `0e0b858`；详情见下方 v0.19.1 节 |
| **0.19.2** (2026-12-07) | **不发**（内容已被 0.20.0 覆盖） | 未建（跳过，内容随 0.20.0 上线） | **配置治理**：面板保存加固（CAS 并发检测 / 两级保护 / 自动备份 / 台账）+ 只读工具 `preview_gate` 写前仿真 + 修订脚本 `scripts/config-revise.mjs`（plan / apply / rollback / verify，修订账本）+ 面板首个页签「🏠 插件总览」（复制修订委托提示词）+ `docs/config-revision-guide.md`（《配置修订规范》）。★ host/client 改动需重启；版本标记 = 源仓 commit `04216d8`；详情见下方 v0.19.2 节 |
| **0.19.0** (2026-12-06) | **不发**（内容已被 0.20.0 覆盖；2026-12-06 只读审计实测 npm 无此版本，见 发布就绪审计报告 §6.1 / §6.2） | 未建（跳过，内容随 0.20.0 上线；同一审计：无对应 tag / Release） | **工具文案覆盖 `tool_text_override`**：config 新顶层键，只替换工具级与参数 description（结构字段一律忽略并告警）；挂点 = `SystemPrompt.prototype.assemble` 后置包装（只改发给模型的游离副本，按 agent 创建时冻结）；面板新增只读页签；配套 `docs/tool-text-override.md` 与种子草案（种子后按盲审收敛口径重建，仅文档）。**本版同时收入 v0.18.8 版本标记 `276cdde` 之后未单独发版的改动**：图像七件口径扩展（原「0.18.8+未发布」行）+ allow(正面清单)模式「工具裁了配套说明段没裁」半裁泄漏修复（`2cae4b4` 的 dtg 部分）+ 内建 `DEFAULT_BASELINE` / `config.default.json` 去名 `simulate_prune`（`73ed0e6` 的 dtg 部分）。★ host 改动需重启；版本标记 = 源仓 commit `2fdc4c5`；详情见下方 v0.19.0 节 |
| **0.18.8** (2026-11-30) | **不发**（内容已被 0.20.0 覆盖） | 未建（跳过，内容随 0.20.0 上线） | DSH 0.2.3-alpha.3 根注册表双兼容：新增 host-compat.mjs，模型面包装按形状选 definitions/getAll，兼容 view 支撑 known/restrictable/visible，guard 用 exec.definition；含 CUA 部分树纪律。主会话复跑 alpha.3 真件探针与既有回归链 exit 0；生产生效仍需换包/重启 | |
| **0.18.8+未发布** (2026-12-04) | **不发**（用户裁定：随下一版合并） | 未建 | **图像七件口径扩展**：docs/tool-annotations.md §3.7 六件→七件 + 域豁免由「illus-deep/aigen-deep」扩至**图像四域**（aigen/illus/paint/gallery-deep）+ preset-policy 豁免表同步 + new-user-framework / tool-modules 补注 + 四份岗位引导补第七件 + client.js 回退分组「画廊(6)」→「(7)」与 ORIGIN 补条 + 运行位 annotations.json 第七件人工裁决理由。★ **host 执法逻辑零改动**（`DEFAULT_BASELINE` 内建蓝本仍 40 件，第七件只在运行位 `config.json`）。★ **生效时点**：岗位引导由 role-briefs 在 **preset 挂载(apply)时读一次 md 并注册静态 section** ⇒ 运行中已挂载的 preset 沿用旧文本，**需重启 dsh web**（19:43 实测坐实，见下节）；client.js 改动刷新页面即生效；annotations.json 人工裁决需重启后读盘转 manual 才受保护。**已于 2026-12-06 随 v0.19.0 一并提交**（版本标记 = 源仓 commit `2fdc4c5`；内容并入下方 v0.19.0 节） |
| **0.18.6** (2026-11-27) | **不发**（内容已被 0.20.0 覆盖） | 未建（跳过，内容随 0.20.0 上线） | **修子代面归因误判**: 「`preset_allow 正面清单外`」这一档的判据原本是「不在豁免集里」⇒ 把**任何**不可见件都算成 dtg 的责任, 且**排在 `host-restrict` 兜底档之前** ⇒ 抢在本不属于它的档位上。实测坐实(2026-11-27 cua-deep 域会话): `timeline_tree/tasks/pull/read/reply` 5 件不可见, 归因落「preset_allow 正面清单外(cua-deep)」; 但 dtg 的四张名单(baseline_deny/preset_extra_deny/pending/preset_rules.deny)**都没裁它们** —— 真裁者是**宿主 `dsh-timeline`**(`tools.restrict({deny: planningTools})` 让位给 `timeline_*`) ⇒ 归因误判(与 v0.18.5 修的 host-restrict 档同一个病, 只是发生在 depth>0)。新判据 = 该档只在「**dtg 确实裁了它**」(落在 `dtgOwnCut` 里)时才成立; dtg 没裁 ⇒ 不落这一档 ⇒ 落到真正裁它的 `host-restrict` 兜底档。文案同步更正: 子代侧 `preset_allow` 的真实语义是**豁免**(deny 合成里做 ∖ 减法), 不是正面清单 ⇒ 「正面清单外」→「豁免集外」。探针: 新增 `scripts/probe-subagent-attr.mjs`(18/0: 静态判据 + 变异通道 + 抽真源码求值五个场景), `probe-explain-preset-attr.mjs` 用例适配新判据 + 补「dtg 未裁的件不落此档」的反向断言(13/0); 文档六处同步(canary 档位表 / README 双语 / agent-faq / _common role brief)。裁剪执法行为**零变化**(只改诊断归因) | |
| **0.18.7** (2026-11-28) | **不发**（内容已被 0.20.0 覆盖） | 未建（跳过，内容随 0.20.0 上线） | **子代问答转发**: 子代理的问答卡片投到**父会话**面板(而非被拒)。根因: dsh-user-questions 的 assertLiveRoot 对 `origin==="subagent"` 一律抛 DELEGATED_CALLER(lib/index.js:543) ⇒ 子代理**弹不出卡片** ⇒ CUA 的应用授权(select→questions.ask)对子代理必然失败(dsh-cua/lib/index.js:1189 转 APP_APPROVAL_UNAVAILABLE) ⇒ cua-deep 域会话永远拿不到授权 ⇒ 其「唯一执行面」做不了真桌面操作(实测: 域会话穷举 cua 原型链 ⇒ 只有 5 个只读发现方法可调, getApp 一被拦则观察/截图/输入全断)。修法: **猴补 `userQuestions.ask` 的 agent 参数**(只对 origin=subagent 且有活父会话者换成父 agent) ⇒ 卡片出现在父会话面板, 回答经同一 waterfall Promise 回到原 await 点。★ **只改「卡片投递到哪个会话」, 不改任何授权语义**(授权记录仍写 `app.sessions[调用方 agent.id]`)。实现要点: 改**原型**(Cordis service 按 isolate 分实例, 改实例会漏)、**轮询重试**(沙箱实测服务晚于插件就绪, 一次不中即永久失效 ⇒ 静默失败族教训)、fail-safe 全覆盖、只跳一层、幂等+可还原。探针 `scripts/probe-subagent-ask-forward.mjs`(24/0: 静态 + 抽真源码求值五场景 + 变异通道)。★ host 改动需重启; 沙箱 3081 验过(日志「尚未就绪→重试→已挂」, 无 error/duplicate/skipping); 回归 68 项/9 红 | |
| **0.18.5** (2026-11-27) | **不发**（内容已被 0.20.0 覆盖） | 未建（跳过，内容随 0.20.0 上线） | **修 v0.18.4 的错判据**(生产 canary 实测红: todo_write 仍报 dtg-unknown): 初版判据取宿主*全局*视角 `view(undefined).knownNames`, 而宿主 `tool-todo` 是 **preset 级插件** ⇒ todo_write 注册在**祖先 scope 层** ⇒ 全局视角没有它 ⇒ 该档永不触发。新判据 = 「不在 dtg 自己裁的集合 `dtgOwnCut` 里」+「`view(agent).knownNames` 里有(注册过)」+ 仍不可见; `dtgOwnCut` 按执法路径逐分支复刻(depth0 deny / depth0 keep-only / depth>0 effectiveDeny / preset_deny 早退)。顺带修两处口径: ①depth0 角色加裁按 host 的 pickArr 回落(main_preset_extra_deny 缺则回落 preset_extra_deny); ②keep-only 模式(mainAllowActive)下不再报 main_deny(该模式 main_deny 不叠加, 旧口径撒谎)。探针: 新增 `scripts/probe-host-restrict-scope.mjs`(真 ToolsService + 生产同形的祖先 scope 拓扑 + 变异通道自证, 10/0), `probe-explain-preset-attr.mjs` 参数表与链尾锚点同步(12/0), 取代被删的 `probe-host-restrict-attr.mjs`; 文档同步(canary/README 双语/versions); client 仅版本常量 | |
| **0.18.4** (2026-11-27) | **不发**（内容已被 0.20.0 覆盖） | 未建（跳过，内容随 0.20.0 上线） | `explain_gate` 归因链补 **host-restrict 兜底档**(宿主/上游插件裁的·非 dtg 通道): 生产实测 `todo_write` 落 `dtg-unknown`(= 报告缺失, 文档口径视为缺陷信号)—— 根因是宿主 `dsh-timeline` 用 `tools.restrict({deny:['todo_write']})` 让位给 `timeline_*`, 而 dtg 只认自己四张名单 ⇒ 新增该档; 判据=宿主全局视角 `view(undefined).knownNames`(全局注册集)内却不可见; 顺序在 lock 三档之后(归属/具体通道优先), 取不到判据时安全落回 `dtg-unknown`; 新增探针 `scripts/probe-host-restrict-attr.mjs`(真 ToolsService + 变异通道自证) + 既有探针 `probe-explain-preset-attr.mjs` 参数表与链尾锚点同步; 文档五处同步(canary 档位表 / README 双语 / agent-faq / _common role brief); client 仅版本常量 ★ 另含: 版本徽标改按**「宿主代码指纹 + 能力位」双条件**判「宿主待重启」(R17: 加载时算一次 5 个宿主侧文件的 sha256(不含 client.js), status 时重算盘上比对 ⇒ 盘上代码比运行中的新 ⇒ 该重启; 能力位字段存在时逐项点名缺什么, 缺席=未知态不据此判重启; status 拿不到不判 stale; 版本号只作展示不再参与判据 —— 纯面板升版不再误报) + 新增 `docs/release-state-machine.md`(改哪层⇒多久生效⇒怎么判定的发布状态机); 宿主与面板各一处改动 | |
| **0.18.2** (2026-11-27) | **不发**（内容已被 0.20.0 覆盖） | 未建（跳过，内容随 0.20.0 上线） | 内置能力标签 `docs`(文档子代理最小面, 不含派单权; 宿主只改标签表 + 语义表两处常量, 执法行为不变) + `docs/context-adjudication-guide.md`(面板裁决提示词后的七步闭环) + 上下文治理流程图 `docs/context-gate-flow(.zh).svg`(drawio 源 + png) + 路线图修订(起跑线声明 / R9 已验范围 / 新增 R18); client 仅版本常量 |
| **0.18.1** (2026-11-27) | **不发**（内容已被 0.20.0 覆盖） | 未建（跳过，内容随 0.20.0 上线） | 面板: 上下文治理分级折叠 + 按冒号前缀分组 + 解读提示词(行/组/类三入口, 内嵌面板已知信息, 全局/角色两通道) + 所有解读按钮点击即复制; 宿主零改动 |
| **0.18.0** (2026-11-27) | **不发**（内容已被 0.20.0 覆盖） | 未建（跳过，内容随 0.20.0 上线） | 上下文治理按角色差异化: 两个角色页勾选段 / 上下文 / 自有层工具写进现有角色名单通道; 宿主五处修复(非数组守卫 / 保存保留空专属键 / keep-only 空清单照常 restrict + 全裁台账 / null 认未给 / 豁免减法按种类:裸名); 九轮多模型审查 + 真实子代理冒烟; 两步 canary 见 docs/context-gate-v0.18.0.md |
| **0.17.0** (2026-11-26) | **不发**（内容已被 0.20.0 覆盖） | 未建（跳过，内容随 0.20.0 上线） | 上下文控制面：名单里的 `section:`/`context:` 前缀条目裁系统提示段与动态上下文，被点名的 agent 自有层工具（如 `cua_run_code`）定义不可见+调用被拒；含 0.16.15+ 未发布修复（dispatch_composed 双形状等，见下条）。★ host 改动需重启；**0.17.0 不预置任何上下文/自有层规则**（升级后行为与 0.16.15 一致，由用户在面板勾选） |

> ★ **0.17.0–0.19.2 不发到 npm 同属裁定**（2026-12-08 用户指令「先清理，然后发布」：只发 0.20.0，内容已被它覆盖）：上表逐行标「不发」，GitHub Release 跳过；各版的内容与版本标记保留在上表与下方对应版本节，不是漏发，不要顺手补发。

## v0.21.0 (2026-12-28) —— DSH 0.4.0-rc.1 适配：统一 MCP 工具策略层 + 版本闸 <0.5.0-0

> 定位: DSH 0.4.0-rc.1 适配版 —— 新增 tools.guard 统一 MCP 工具策略层；engines.dsh 上界放宽至 <0.5.0-0；host-compat 适配 rc.1 getRegistration；清理 workflow/Ralph 残留。★ host/client 改动需重启生效。
> 版本标记: 本条所在的源仓 commit（`git log -S "v0.21.0" -- versions.md`）。

### 做了什么
- **统一 MCP 工具策略层（tools.guard）**: 新增 `tools-guard.mjs`（一份 Policy 三个面共用：模型面 getAll 过滤 / 执行面 tools.guard 拒调 / 目录面 mcp:<server>:tools 段隐藏）；新配置 `mcp_policy {deny_servers, deny_tools, hide_catalog}`（缺省零行为变化）；server 级 deny 两腿（展开腿 + 前缀腿）；面板总览页只读观测（toolsGuardPolicy / toolsGuardCheck）。
- **DSH 0.4.0-rc.1 适配**: `engines.dsh` 上界 `<0.4.0-0` → `<0.5.0-0`；`host-compat` 适配 rc.1 `getRegistration` 双名兼容；新增 `tests/rc1-compat.test.mjs`；清理 bundle/preset 的 workflow / Ralph 残留。
- **NSFC 工具面**: 名单候选、同源生成器 `gen-nsfc-face-candidate.mjs` 与沙箱验证段。
- **rc.1 验证基线红项修复**: probe-tool-text-override 的 SystemPrompt 5 个 config 键改 volatile 访问器；canary golden 刷新 155/0/2/291；probe-sandbox-bridge 环境性 SKIP；verify-v49 引用重锚；nsfc-tool-face 候选补档。

### 验证
- 全量 `node scripts/post-restart-verify.mjs`: 5 pass / 0 fail（canary 8/0、86 套 probe 零红含 3 支环境性 SKIP、事实闸 164/0、版本三处一致 0.21.0）。
- `tests/rc1-compat.test.mjs`（rc.1 closure）全过。

## v0.20.3 (2026-12-16) —— 第二轮审查修复 W1–W6+f9

> 定位: 2026-12-15 第二轮修订审查所提 P1/P2 项的整体修复（W1–W6）+ 重启后 f9 验收收口。★ host/client 改动需重启生效。
> 版本标记: 本条所在的源仓 commit（`git log -S "v0.20.3" -- versions.md`）。

### 做了什么
- **W1 moa 面板保存契约（P1-4 + P2-12）**: 面板「读→改→保存→host load」往返不再丢字段、清空能生效 —— 清空改送 `null`（host 只认 `null` 删键）、`settle_ms=0` 可保存、`refs.kind` / `refs.effort` 与顶层 `inputModalities` 读回保真、配方未知键保留；显式 `refs: []` 不再回落四路。
- **W2 dtg 失败契约（P1-1 起）**: composed keep-only 对自有层非 MCP 工具按 ownAllow 白名单默认拒（P1-1）; gateComposed 异常退最小面（P1-2）; peer 未就绪拒绝派发（P2-1）; preset 切换 staged swap 失败保旧面（P2-4）; 去绝对承诺文案（P1-3）。
- **W3 dtg 生命周期**: SCOPES / PENDING_CAPS 跨热重载共享（P2-3/P2-5）; 补挂源只看 lineage（P2-2）。
- **W4 moa relay 一致性**: relay 派生态 / 上下文窗取 chain（P2-10）; guidance 缓存键纳入配置（P2-11）。
- **W5 写盘安全与其它 P2**: dtg 配置写入加锁（P2-6）; moa 配置/trace 原子写（P2-7）; gateBypass 补 purpose（P2-14）; eval `?run=` 路径校验（P2-13）。
- **W6 D 系列文档与发布物 + f9**: 文档与发布物对齐、版本镜像刷齐、origin-groups 生产事实更新。

### 验证
- 全量 `node scripts/post-restart-verify.mjs`: 5 pass / 0 fail（canary 8/0、84 套 probe 零红、事实闸 164/0、版本三处一致 0.20.3）。
- `probe-context-gate.mjs` 318/0；`probe-release-docs` 244/0；`smoke-readme-facts` 164/0；moa `run-all-suites --skip canary` 29 通过 / 0 意外红 / 1 已知环境红（verify-v13 401）。

## v0.20.2+未发布修复 (2026-12-15) —— deny guard 覆盖晚注册自有层工具

> 定位: 官方 MCP resource 三件共享工具可在 `agent/created` 后才注册进 caller 自有层；自有层不受出生时 `restrict` 的 allow/deny mask 约束，若 gate 时已知道其名，就不会进入 `deferred` 通道，旧 guard 因而漏拦。现 deny 模式在本次调用已解析到定义时，对最终负面名单内的所有非 MCP 工具统一拒调；allow 模式与无定义的幽灵名调用保持原语义。★ host 改动需重启。

### 验证
- `scripts/probe-context-gate.mjs`: 289 passed / 0 failed；新增 F2（gate 时已知 → gate 后自有层同名件可见 → guard 拒调）与 M53（去掉补拒即转红），并保留 X20c（别的 agent 自有层同名件不冒报）与 F2-2（名单外工具不受影响）。

## v0.20.1 (2026-12-09) —— 正面清单点名的段 / 上下文 = 显式保留

> 定位: **keep-only（正面清单制）主会话里, 正面清单显式写下的段 / 上下文不再被负面名单作废** —— 修「手开的 cua-deep 主会话工具在、指引段没了」。用户裁决原话（2026-12-09）: 「手开的cua-deep应该是可以正常cua的，修复一下。但是相关的比如router，应该是可动态裁剪与组装的。」⇒ 通用规则, 不针对任何 preset 特判; 其余角色面保持由名单动态裁剪。★ host/client 改动需重启生效。
> 版本标记: 本条所在的源仓 commit（`git log -S "v0.20.1" -- versions.md`）。

### 做了什么
- `gateMain` allow（keep-only）分支: 交给上下文规则的名单由「三源里的全部前缀条目 + 显式 deny 的工具名」改为 **`[（main_deny ∪ 角色加裁 里的前缀条目）− 正面清单里点名的] ∪ preset_rules[p].deny 的全部条目`**。正面清单取值链不变（`preset_rules.allow` > `main_preset_allow[p]` > 回落 `preset_allow[p]`）。
- 保留判定按「种类:裸名」规范化键比较（`bareContextKey`，与 `applyContextRule` 的段 / 上下文匹配同口径）: 别名条目（冒号后多空格、名后带尾空格）与规范写法等价、同样算保留; `section:x` 与 `context:x` 是两个不同的键。
- 台账: 新增 `context-rule-keep`（scope `main` / mode `allow` / `names[]` / `preset`, info, 每 agent 一条）; `context-rule-unsupported` 不再产生（旧台账里的历史条目保留）。`explain_gate.contextGate.rule.source` 的 keep-only 字面串随之改为 `main_deny+preset_extra_deny+preset_rules.deny(keep-only 模式: 段/上下文取负面名单点名的条目, 正面清单显式保留的除外)`。
- 面板「主会话与访问」的段 / 上下文行公式、提示文案与变更影响判定同步; 文档同步（README 双语、context-adjudication-guide、audit-schema、历史设计文档加注）。

### 为什么
v0.17.0 把正面清单里的前缀条目当「不支持 ⇒ 忽略」, v0.18.7 又让负面名单里点名的段 / 上下文在 keep-only 下照裁（防「工具裁了、配套段没裁」的半裁）⇒ 想连工具带配套段一起保留的角色被 `main_deny` 的同名段作废: 手开的 `cua-deep` 主会话（清单里有 `cua_run_code` 与 `section:computer-use:dsh-cua`）工具可见可调、指引段却是作废声明。负面制没有 per-preset 豁免键, 纯配置无解。「名单即意图」对段 / 上下文同样成立: 清单里写下的就是要带的。

### 影响面
- 只有「正面清单里写了前缀条目」的 keep-only 主会话行为变化; 本机仅 `cua-deep`（回落读 `preset_allow`）命中。其余角色面逐件不变（`scripts/probe-keep-only-own-leak.mjs` 修复前后对比; 非 `cua-deep` 的 `cua_run_code` 仍不可见不可调, `--strict` 绿）。
- 子代侧（`gateAgent`）不变: `preset_allow` 的前缀条目在那里本来就是豁免。负面制主会话不变。`preset_rules[p].deny` 仍无豁免。

### 验证
- `scripts/probe-context-gate.mjs`: 283 passed / 0 failed。新增 H2（台账 `context-rule-keep`）/ H2b（不再报 unsupported）/ H4、H5（优先级矩阵: 正面清单保留 > main_deny 与角色加裁; `preset_rules.deny` > 保留; 未点名的不扩面）/ H6（别名等价: 保留判定按规范化键比较）; 变异通道 M33、M43 锚点随实现更新, 新增 M53（保留失效 ⇒ H4 转红）、M54（显式 deny 不胜 ⇒ 转红）、M55（退回原样字符串比较 ⇒ H6 转红）。
- `scripts/probe-keep-only-own-leak.mjs`: `cua-deep` 主会话 定义可见 / 可调用 / 段作废 = 是 / 是 / 否。

## v0.20.0 (2026-12-08) —— 待裁决新工具按作用域裁决 + 草稿落盘通道

> 定位: **放行拆分 = 配置承载 + lock 留凭** —— 一件待裁决的新工具可以只放行 / 只禁用给「层级 × 范围」中的一格(主会话 / 子代 × 全局 / 某个 preset); 裁决写进配置名单键(配置仍是唯一事实源), lock 条目只追加一条 `rulings` 凭据。修订流程的仿真草稿改为落盘文件, 经 `draftPath` 交给 `preview_gate`。★ host/client 改动需重启生效。
> 版本标记: 源仓 commit `04b36de`。

### 做了什么
- **新键 `preset_extra_allow[preset]`**(顶层 `{ preset: string[] }`): 子代专属豁免集, 与 `preset_allow[preset]` 并集做减法, 主会话取值链不读它(永不参与回落); 用于「只豁免某 preset 的子代、不动它的主会话」。
- **按作用域裁决**(面板「🚦 闸门与发现」页的「⚖ 按作用域裁决」, 或 `scripts/config-revise.mjs rule`, 脚本须 `--auth` + `--session`): 主会话 × 全局(放行无动作; 禁用走 `main_deny`, 「主会话禁」语义保持不变)/ 主会话 × 名单制 preset(放行写 `main_preset_allow[X]`, 仍在回落时先拆分; 禁用: 件不在清单 ⇒ 记录型, 在清单 ⇒ 移除)/ 主会话 × 负面清单制 preset(禁用写 `main_preset_extra_deny[X]`, 加裁经回落生效时先物化)/ 子代 × 全局(沿用 `state` 与 `baseline_deny`)/ 子代 × 任意 preset(放行一律写 `preset_extra_allow[X]`; 禁用: 本就不可见 ⇒ 记录型, 在放行键里 ⇒ 移除, 其余写 `preset_extra_deny[X]`)。记录型裁决同样写入 `rulings`(四种制式同一口径, 配置不变); 回落态下凡会波及主会话面的操作先拆分或先物化, 不直接改共用键(含首次新建会经回落作用于主会话的键: 先给主会话物化出自己的键, 共用键不存在时为显式空表); 落盘后复算作用域纯度, 不纯即拒; 放行型须用户确认(面板确认框 / 脚本 `--confirm-expanded`); 台账 `lock-scoped-rule`。
- **lock 条目 `rulings[]`**(`{ scope, preset, decision, key, via, at }`): append-only, 同 `(scope, preset, key)` 最末一条有效; 全局范围的裁决不写凭据。带凭据的放进 allow 类键不再被修订脚本退出码 4 拦(`ruledPlacements` 标注), 无凭据照拦。
- **`preview_gate` 增 `draftPath`**(与 `draft` 互斥): 读 `plan --draft-out` 落盘的草稿文件(绝对路径 `.json`、常规文件、≤ 1 MiB、顶层键白名单); 出参增 `draftSource` / `basis` / `roles[*].knownCount` / `lock.ruledPlacements` / `lock.scoped`; 件数写「可见 N / 在册 M」, 变化统一写「将不可见 / 新增可见」。
- **`plan --draft-out <路径>`**: 把 `previewDraft` 原子写入草稿文件, `--json` 另给 `draftFile { path, bytes, draftHash, keys }`; 委托提示词模板的流程行同步(规范 / client.js / 面板探针副本三处逐字一致)。
- **共用集合组合层 `face-core.mjs`**(`composeRoleFaces` / `allowKeyScope` / `hasRuling` / `planScopedRuling`): 宿主 `previewFace` 与修订脚本 `roleFace` 用同一份实现; 常量同步守卫 `CHILD_MIN_FACE` / `DRAFT_TOP_KEYS`。
- **peer 解析器双布局**(`peer-resolver.mjs`): 宿主 `dsh-tools` 的定位同时认嵌套(`nested`)与同级提升(`hoisted`)两种安装布局, 读 `package.json` 认包名并取版本(不凭目录名); 其余形态仍解析不到 ⇒ 降级 fail-closed。启动日志增「宿主 peer 已就绪(锚点; dsh-tools 版本 · 布局 · 位置)」, `status()` 增只读字段 `peer_layout`。探针 `scripts/probe-peer-resolver.mjs`。
- **脚本入口落点**(`scripts/rule-allow-tool.mjs` 无旗标用法): 认 `DSH_HOME`(与宿主同式: 未设 ⇒ `~/.dsh`, 其下 `profiles/web`), 写生产运行位前打印一行提示; 未识别的 `-` 参数与裸词 `deny` / `disable` 退出码 2 拒写; 读不出配置 / lock 改一行报错(退出码 1)。守卫 `scripts/probe-script-targets.mjs`。
- **探针**(本版新增与前版扩充; 判据 / 变异数见各探针文件头与实跑输出): `probe-script-targets.mjs`(脚本写哪里)、`probe-scoped-rule.mjs`(作用域裁决规划与落盘)、`probe-face-parity.mjs`(共用集合组合层两侧对拍)、`probe-panel-scoped-rule.mjs`(面板按作用域裁决)、`probe-integration-scoped-rule.mjs`(面板 × 真宿主端到端)、`probe-peer-resolver.mjs`(peer 解析与布局)、`probe-env-registry.mjs`(宿主环境注册表在位时的包装 / guard)。
- **文档**: `docs/config-revision-guide.md`(术语表、作用域裁决、草稿通道、禁止项边界、已知限制与同步清单)、`preset-policy.md` §10.6(一键两用辨析)、`adjustment-guide.md`、`audit-schema.md`(`lock-scoped-rule` 与 `rulings`)、`parameters.md`、`panel-guide.md`、`agent-faq.md` Q10、`compatibility.md`(DSH 0.2.3-alpha.4 静态复核)、README 双语、`internal/docs/DEV-SOP.md`(升级必查第 5 项、集合组合层同步纪律); `prompt-slim.mjs` 五个本机定制段加注释标记(去注释后与改前逐字节相同)。

### 验收
- 文档守卫(2026-12-08 分支开发态实测, 隔离 `DSH_HOME`; 同伴改动陆续落地后的快照): `smoke-readme-facts` 164/0; `probe-release-docs` 244/0(其中「配置修订规范登记守卫」含作用域裁决 / 草稿通道 / 台账事件 / 参数台账的登记判据与变异通道); `probe-doc-packaging` 80/0; `probe-panel-guide` 43/0。
- 宿主 / 脚本 / 面板侧行为探针(作用域裁决、草稿通道、两侧面同宇宙对拍)的逐条结果由各自的提交说明记载; 探针支数快照见下一行。
- 探针支数快照(2026-12-08 终校复跑, 各支独立隔离 `DSH_HOME`): `probe-script-targets` 95/0(判据 9 组 · 变异 9 条); `probe-scoped-rule` 52/52(判据 17 · 变异 33 · 阴性对照 2); `probe-face-parity` 38/38(判据 7 · 变异 28 · 阴性对照 3); `probe-panel-scoped-rule` 105/0; `probe-integration-scoped-rule` 65/0; `probe-peer-resolver` 65/0(`DTG_A4_HOST_PKG` 指向 0.2.3-alpha.4 宿主包; 不给则 62 过 + 1 跳过); `probe-env-registry` 13/13(`--dsh-root` 指向 0.2.3-alpha.4 宿主包; 对已安装的 0.2.3-alpha.3 宿主全部 SKIP、退出码 2); `probe-config-revise` 166/166(判据 59 · 变异 105 · 阴性对照 2); `probe-host-contracts` 22/0(已安装的 0.2.3-alpha.3 宿主)、22/0(`--dsh-root` 指向 0.2.3-alpha.4 研究闭包)。
- 全量复跑的终校记录(两方各自的全量口径, 不同于上一行的逐支快照): **实现方**全量隔离复跑 —— 77 支 = 75 支退出 0 + 2 支 SKIP(`a18-mutation` / `alpha3-compat`); **独立审查方**复跑(最新磁盘)—— 83 支 = 68 支通过(3029 断言 / 0 失败)+ 5 支环境性失败(`alpha3-compat` 与 `env-registry` 在已安装的 0.2.3-alpha.3 宿主上按设计退 2; `engines-compat` / `v132-truth` 在副本里缺宿主件; `a18` 缺 release-out)+ 10 支跳过; smoke 全绿(`smoke-readme-facts` 164/0 等)。
- 独立审查: 首轮有条件通过(无阻断), 增量复审通过; 报告见仓外审查卷宗。
- **待终校**(本文不代填): DSH 0.2.3-alpha.4 的运行时实测与探针矩阵(静态复核通过, 运行时实测与探针矩阵待沙箱补; 出厂工具名按仓内扫描器口径 70 → 71 —— 原有工具名逐件仍在、内置能力表与默认基线无需改, alpha.4 另有一件条件注册的 `change_host`, 宿主开启 `allowHostSwitch` 后由新工具闸门按待裁决处理)。

### 生效与部署
- host/client 改动需重启生效(用户自行重启); 修订脚本独立于宿主运行, 不需重启。

### 发布
- **已发**（用户手动 npm publish，2026-12-08 12:38 北京 = `2026-12-08T04:38:57Z`）。GitHub Release 已建（tag `v0.20.0`，资产 `dsh-depth-tool-gate-0.20.0.tgz`）。发布后三方对账 `node scripts/release-reconcile.mjs 0.20.0` ⇒ ALL PASS（21 pass / 0 fail）。包内本台账为打包时快照（npm 列当时标未发布），living 台账以源仓为准 —— 设计内时间差，不重打包不重传资产。

## v0.19.2 (2026-12-07) —— 配置治理: 保存加固 + 写前仿真 + 修订脚本 + 配置修订规范

> 定位: 配置文件是策略期望状态的唯一可编辑事实源, 任何工具面改动都是一次**受控修订**(用户当轮明示授权 → 写前仿真 → 候选 → 脚本写入 → 独立审查 → 验证 → 留痕)。★ host/client 改动需重启生效。
> 版本标记: 源仓 commit `04216d8`（`main`）。

### 做了什么
- **两级保护**(写入侧与运行时同口径): 硬保护 —— dtg 自注册工具(`explain_gate` / `describe_tools` / `dispatch_composed` / `list_agent_presets` / `preview_gate`)对无 keep-only 清单的主会话不可裁(保存拒存 `self-protected` + 运行时剔除, 台账 `self-protected-strip`); 写侧判定按整份配置的状态进行、不看闸门开关(`enabled:false` / `main_gate:false` 下同样拒存, 只多一句提示); 软保护 —— 官方核心工具 `PROTECTED_MAIN` 18 件可裁, 修订使它们新致不可见时须确认(`confirmProtected` / `--confirm-protected`), 既有不可见只告知。
- **面板保存加固**(`gateSvc.save` / `gateSvc.rule`): CAS 并发检测(`expectHash`, 不一致拒存 `config-changed`)、预览确认(`preview:true`)、不丢数据(保留 `_note` 与未携带的键)、规范化告知(丢弃显式空 `main_preset_allow[p]` 并在 `normalized` 列出)、落盘前自动备份(`._backup/depth-tool-gate/`, 备份失败不保存)、台账 `config-saved` / `config-save-rejected`; 配置损坏时保存按草稿整份重建。
- **只读工具 `preview_gate`**: 写前仿真各角色有效面增删、保护命中、lock pending 绕过与风险档位(`reject` / `high` / `normal`); `scope` 缺省 `all`, 按会话类型分三层输出(汇总 / 角色 × preset / 归因)。
- **修订脚本 `scripts/config-revise.mjs`**: `plan` / `apply` / `rollback` / `verify`; 白名单键、按 preset 子键 / 按工具名合并、`apply` 必须 `--expect-hash`、授权原话入修订账本 `depth-tool-gate.revision-log.jsonl`(带 `candidateHash` / `authFingerprint` / `reviewHash`; 同一授权只成功写入一次)、`high` 档须 `--review-file`、退出码 0–7。
- **面板首个页签「🏠 插件总览」**(只读): 能力面静态表 + 「复制修订委托提示词」。
- **新装缺省治理主会话**: 首启落盘的默认配置不再写 `main_gate: false`(`buildDefaultConfig` 删键; 键缺省 = 治理)。仅影响全新安装, 已有配置文件不变(用户裁定「安装这个插件就是希望治理与管控」)。
- **文档**: 新增 `docs/config-revision-guide.md`(《配置修订规范》, 随包); `docs/tool-text-override.md` 写入首选修订脚本; README 双语 / adjustment-guide / agent-faq / new-user-framework / panel-guide / context-adjudication-guide / audit-schema / parameters / release-guide 同步登记; preset-policy §10.2 表述与代码对齐(回落读仍在); README 双语与 agent-faq 的「核心件照裁只 warn」句改为「可裁, 保存时提醒并要求确认」。
- **发布导出器 A17 白名单**(`scripts/release-export.mjs`): 补运行位名三形态 —— 修订账本 `depth-tool-gate.revision-log.jsonl`、备份目录 `._backup/depth-tool-gate/`(散文写法与 `join(…, "._backup", "depth-tool-gate")` 代码写法), 与数据文件名 / 台账目录同性质, 运行位路径不改名; 散文里的包名用发布名 `dsh-depth-tool-gate`(委托提示词首句, 规格 / client.js / 规范三处同句)。
- **发布物去本机痕迹清洗(导出器转换层)**: 导出器新增 **T6** 规则表清洗(`scripts/sanitize-rules.mjs`, 17 条 / 28 处: 泛化 27 处 —— 本机绝对路径 4、会话 id 6、内部仓名 9、T5 占位符 5、陈旧注释 1、文档事实 2(行集图 + preset 表); 剔除 1 块 —— 随包 `cordis.patch.yml` 的本机定制块(平级绘图子代理行)21 行, 并同步 `docs/new-user-framework.md` 行集图) + **T6.1** 转换后紧跟可解析断言 + **T7** 档案记录(仅 `--archive`); 新断言 **A21**(发布物零档案目录 / 零档案文件 / files 零 `internal` 条目) / **A25**(零会话 id · 裸 UUID · 内部仓名 · 盘符路径 · 未覆盖 T5 占位符 · 本机定制行, 检测器独立于替换器) / **A27**(清洗后可解析: `JSON.parse` 全量 `.json` / `node --check` 全量 `.mjs`·`.js` / 宿主同款 YAML 解析 + patch 语义); 新守卫探针 `scripts/probe-sanitize.mjs`(规则表卫生 + 变异自证 + 阳性对照 + 档案核对)、`probe-doc-packaging` P7、`probe-release-docs` §10; 档案记录夹(源仓 `internal/` 下, 源仓私有: 不进 files、不进 tgz、不进发布仓, 逐条记 `file:line` · 原文 · 处置 · 理由, 头部盖源仓 commit / 是否 dirty / 导出时间)。源仓内容一字未改(清洗只在导出层); 发布态缺省底线名单原样保留。

### 验收
- 文档守卫(2026-12-07 分支开发态实测, 隔离 `DSH_HOME`): `smoke-readme-facts` 164/0; `probe-release-docs` 235/0(其中「配置修订规范登记守卫」75 条: 两份规范在中英 README 文档表 / adjustment-guide / agent-faq / new-user-framework / package.json files 的登记、台账事件与参数台账登记、规范的硬保护集 / 修订链 / 软保护件数 / 退出码 / 白名单合并粒度(双向)与宿主及修订脚本常量现抽比对、口径订正登记(写侧硬保护不看闸门开关 / preset-policy §10.2 / 核心工具新口径 / panel-guide 保存说明)、脚本终版字段对齐(退出码 3 含 `PROTECTED_CONTEXT` / `protection` 输出字段逐一点名 / `--force` 仅属回滚 / `HOST_NOTE_SEP` 登记值与 client.js 字面量相等)、独立审查建议项(`rule` 通道的确认 / `preview_gate` 只读与诊断台账 / 名单制主会话默认无 `preview_gate` / 拆分写入口 / `create_goal` 影子按 preset 维度)、多模型盲审后修订(委托提示词模板与 client.js 逐字一致 / 同源流程 / 授权与审查留痕 / 「当轮」状态机 / 硬保护新致差分与 `PROTECTED_CONTEXT` 第三类 / 术语 / 白名单可写键数 / `--preset` 三子命令同义 / 退出码 1 恢复路径 / 主会话侧由人验证 / §10 为维护者义务 / 审查必读节与结论块 / 文案覆盖规范单一写入通道)、用户裁决落地(空名单两通道语义 / 「建议另开 preset」五处同句 / 拆分写入口已加固且与宿主 `splitUnsplitOp` 同源 / 修订链含 `preview_gate` 与 `--confirm-expanded` / `SELF_HIT_EXISTING_PREFIX` 登记值与 client.js 字面量相等 / 仿真层次 L1–L3 与「据仿真结果裁剪可见面」/ main_gate 新缺省五处同口径 / 组装面标签表切换的已知限制与 `mainHitExisting` 同名 / PROTECTED_CONTEXT 7 件逐名与写侧四处同口径 / 撤销拆分放宽主会话面 / apply 的 `--sim-tier` 与 rollback 档位 high 须 `--review-file` / `CONFIG_NOTE_DEFAULT` 兜底说明串登记), 外加 66 条内存变异通道全部转红); `release-export` 预演(`--out` 指向仓内临时目录, 既有 `release-out/` 未动)全部断言通过、A17 转绿; `probe-doc-packaging` 75/0; `probe-panel-guide` 43/0; `probe-regression-set` 4/0(回归集 82 项)。
- 宿主 / 脚本侧行为探针(`probe-config-revise` / `probe-config-safety` / `probe-preview-gate` / `probe-save-runtime` / `probe-panel-config-safety`)的实测结果由各自的提交说明记载, 本节不代记。

### 生效与部署
- host/client 改动需重启生效(用户自行重启); 修订脚本独立于宿主运行, 不需重启。

### 发布
- **不发**(内容已被 0.20.0 覆盖): 版本标记 = 源仓 commit `04216d8`。(2026-12-07 时的状态: 未发布, npm 与 GitHub Release 由用户手动。)

## v0.19.1 (2026-12-06) —— 发布前修复: 默认配置落盘 + 内置标签去本机化 + 治理回归

> 定位: 发布就绪审计查出硬阻断与新用户隐患, 用户裁决"修到新用户会踩的那一档"(面板国际化与主题排下一版)。★ host/client 改动需重启生效; 本机 `sci-lite` preset 在并入的同一步由包内迁到 profile 级 patch。
> 版本标记: 源仓 commit `0e0b858`(2026-12-06 21:24, `package.json` 0.19.0 → 0.19.1)。

### 做了什么(`0e0b858`)
- **首次启动落盘默认配置 + `main_gate` 三态**: 配置文件不存在时用 `config.default.json` 加 `main_gate: false` 原子写出(已存在绝不覆盖); 键缺省沿用旧行为, `true` 治理主会话, `false` 仅治理子代理; 面板新增三态开关, 保存遇非法值拒绝整次保存。
- **内置能力标签表只含出厂 DSH 工具与 dtg 自有工具**: `literature` / `literature-lead` 去掉 MCP 工具名与 `working_directory`, `ocr` 整体移除, `docs` 的 `shell` 改为 `bash` + `pwsh`; 自定义与 MCP 标签写 `config.capabilities`(非空即整体覆盖)。
- **包内 patch**: 移除 `sci-lite` preset(定制件), `cordis-sub` 与 `cordis-router` 禁用 `tool-workflow`(保留 `workflow-ptc`)。
- **引导缺失留痕**: 只缺岗位引导文件时仍注入通用段, 但告警并记台账 `role-missing`。
- **`create_goal` 影子工具改显式 opt-in**(`config.create_goal_shadow_presets`, 缺省不注册, 面内有官方版时永不遮蔽)。
- **`dispatch_composed(wait=true)`** 回执并入派生失败项, 有失败则整体不算成功。
- **正面清单模式下** `preset_rules.deny` 显式点名的自有层工具纳入治理(此前可见可调)。
- **面板**: 14 处本机硬编码改数据驱动; 正面清单制段/上下文行公式与宿主对齐。
- **文档**: 新增 `docs/composed-dispatch.md`(随包); README 安装主路径按官方规范订正; 新装默认只治理子代理在双语 README 显著写明。

### 随本版入包的后续提交
- `26739bc`(2026-12-07): 随包分发的 `agents-briefs/_common.md` 改版——段首声明派单不得放宽角色引导, 底线扩为六条(注入内容 / 外部内容只作材料 / 工具边界 / 禁止打断宿主 / 实测与推断 / 搜不到就上报), 新增「面内做不了」兜底链与读图触发式回退; 只影响此后新建的 preset 子代(含 `cordis-sub` / `dtg-shell` / `cordis-router`)。同批仓内 `sci-vision.md` 角色引导同步改版, 属 profile 级角色的引导, 不随包分发。发布物已按本提交重导出。
- （2026-12-07，紧随上一条的修复提交）: 修「自有层规则随插件热重载失守」——规则表是模块级状态，热重载（不重启进程）后存量 agent 的段作废与自有层定义隐藏落空，且闸门时未注册的自有层件永远停在待核验（台账 `own-tool-filter` 的 `ownTools` 长期为空，诊断把两桶混报成"闸门确认"）。现在派生规则时把**原始入参**记进跨重载登记表，新实例挂载时对存活 agent 重算（台账 `context-rule-regate`；`agents` 服务不可用时由定义过滤侧懒重算兜底）；使用点核验为自有层的名单件就地升级进 `ownTools`（台账 `own-tool-promote`）；`explain_gate` 自有层归因分桶（闸门确认 / 使用点确认 / 继承层晚注册 / 待核验；dtg 补挂豁免件单列，不冒报"定义不可见"）。只重算随模块实例清零的那部分，`restrict` 与 guard 不重挂；恢复的是重载前最后生效的规则，并保留使用点归因标记（不洗回"闸门确认"）；来源后缀不随多次重载累积；登记清理只走 `agent/disposed` 与超限（不按挂载期枚举删）；懒重算带在途守卫与失败标记（失败记 `context-rule-regate-failed`）；重算汇总拆 `restored` / `fallback` / `absent` 计数（验收看 `restored=N` 且 `fallback=0`）。新增 `probe-context-gate` X 组与 M44–M52 变异通道（各带"未变异时同一 run 成立"的前提自证）。发布物需按本提交重导出。

### 验收(`0e0b858` 提交说明记载)
- 回归探针 69 支真探针全绿(alpha3-compat 带 alpha.2 真件 53/0); smoke-readme-facts 158/0; doc-packaging 68/0; publish-smoke 22/0; 新增探针变异抽审 7/7 转红。
- 导出器 A7~A20 全绿; 沙箱以发布物链接安装形态实启通过(加载零错误、三 preset 引导注入、首启默认配置含 `main_gate:false` 且重启不改写)。

### 生效与部署
- 重启后生效(用户自行重启); 本机 `sci-lite` preset 的 profile 级块逐字另存自旧包内 patch。

### 发布
- **不发**(内容已被 0.20.0 覆盖)。(2026-12-06 时的状态: 未发布, 导出物曾生成于 `release-out/`, npm 与 GitHub Release 由用户手动执行。)

## v0.19.0 (2026-12-06) —— 工具文案覆盖(tool_text_override): 只读面板 + agent 按文档操作

> 定位: 用户裁决「第三方 MCP 工具文案改不了源, 需 DSH 侧覆盖; 面板只读展示, 不进会话工具面」。动因(同提交记在仓根 `versions.md` 的条目): 第三方 MCP 工具(元宝 SearchPro、minimax web_search / understand_image)的说明改不了源 —— 强制触发句逼模型滥用, 参数合法取值写得含糊(元宝 Cnt 传枚举外值致调用失败)。★ host 改动需重启生效。
> 版本标记: 源仓 commit `2fdc4c5`(2026-12-06 10:19, `package.json` 0.18.8 → 0.19.0); 版本标记之后的提交: `4df128d`(12:21, 版本维持 0.19.0)。本版**同时收入** v0.18.8 版本标记 `276cdde`(2026-11-30)之后、未单独发版的全部改动 —— 见下方「随本版入包的未发布改动」与「图像七件口径扩展」。

### 做了什么(`2fdc4c5`)
- **config 新顶层键 `tool_text_override`**: 只替换工具级与参数 description; 结构字段(type/enum/required…)**一律忽略并告警**; 未知工具告警不抛; 无键/空表完全 no-op。
- **挂点 = `SystemPrompt.prototype.assemble` 后置包装**: 只改发给模型的游离副本, 不碰注册定义、执行身份与可见性; **按 agent 创建时冻结**(运行中会话不变); 包装失效/卸载/让渡期间该 agent 冻结为空、原文照发, 恢复后只对之后创建的 agent 生效。
- **面板新增只读页签**(工具名 / 原文字节→覆盖后字节 / 覆盖字段; 零输入框零按钮)。
- **文档**: 新增 `docs/tool-text-override.md`(结构 / 撰写规则 / agent 操作流程 / 复核规则 / 已知限制)与种子草案 `docs/tool-text-override.seed.json`; troubleshooting / panel-guide / parameters / audit-schema 登记本功能内容, agent-faq / release-guide 只同步页签数(9 → 10)、未登记本功能; 版本 0.18.8→0.19.0, README 双语版本号与安装示例同步。
- **安全**: 键名 `__proto__` / `constructor` / `prototype` 一律告警忽略; 子节点表用 Map, 读子节点只认自有属性, 写回用 `Object.defineProperty`。

### 独立评审与修复(`2fdc4c5`)
- 评审裁决「修复后提交」: Blocker 原型污染 ×1、Major 恢复路径中途改写运行中 agent 文案 ×1、发版台账缺口 ×1 —— 已全部修复; 修复后主会话复跑与抽查一致。

### 验收(`2fdc4c5` 提交说明记载)
- `node --check` ×2; `scripts/probe-tool-text-override.mjs` 127/0/0; `smoke-readme-facts` 162/0; `probe-panel-guide` 40/0; 沙箱 A 直挂源码实启(注册行齐全, 零加载失败)。

### 生效与部署(`2fdc4c5` 提交说明记载)
- 直挂源码, 重启后生效(用户自行重启); 种子条目待盲审后写入运行位 config。

### 发布
- **不发**(内容已被 0.20.0 覆盖)。(2026-12-06 只读审计实测: npm 线上无 0.19.0, 发布仓亦无对应 tag / Release —— 发布就绪审计报告 §6.1 / §6.2; 当时发 / 不发尚无裁定记录。)

### 版本标记之后的提交(提交时 `package.json` = 0.19.0; 2026-12-06 按 git 历史补录)
- **文案覆盖种子按盲审收敛口径重建 + 文档口径修正**(`4df128d`, 2026-12-06 12:21; 仅文档与种子草案, 不含 host/client 代码, 提交说明自述版本维持 0.19.0、无需 sync/重启):
  - 种子三条经 6 路异构模型盲审(方向成立、无不合入)后重建: minimax 两条改由 12-04 快照原文**程序化派生**(逐行去一层缩进 + 首句「You MUST use this tool whenever you need to X」→「Use this tool when you need to X」, 保留触发条件), 其余逐字保留; SearchPro.Cnt 正文维持实测口径(不归因服务端, 与探针 C17 一致), 只重写 `_note`(补 24 次 illegal Cnt 台账依据、纠正自评); 三条 `_note` 记原文 sha256 前 12 位指纹(上游漂移人工钉扎), 并写明子代理不继承全局指令这一事实。
  - `docs/tool-text-override.md`: §5 分类表与 §2.4 示例同草案对齐(删去草案中并不存在的「不确定时传 10」、去掉未核实的「服务端」归因); §3 增「读者不只是主会话」提示(子代理不继承全局指令 / 逐字性靠程序化 diff / 不采信模型对自己工具定义的转述); §6 第 5 条补指纹复核做法与「同名工具在不同作用域可能解析到不同注册实例」的说明。
  - 提交说明自述验收: `probe-tool-text-override` 127/0/0(C7–C17 对新种子逐项通过); `smoke-readme-facts` 162/0; `probe-panel-guide` 40/0。

### 随本版入包的未发布改动(v0.18.8 版本标记 `276cdde` 之后、本版标记 `2fdc4c5` 之前; 这几笔提交时 `package.json` 仍为 0.18.8, 未单独发版)
- **修 allow(正面清单)模式下的「半裁泄漏」**(`2cae4b4` 的 depth-tool-gate 部分, 2026-12-05 15:47; 仅改 `host.v2.mjs`): allow 模式下 ctxRule 只吃显式 deny, `main_deny` 里的段条目被忽略 ⇒「工具裁了配套说明段没裁」; 改为传完整 deny 列表中**仅前缀条目**(工具名不传, 避免越权影响自有层 guard), **不扩大裁剪面**。
- **内建默认表去名 `simulate_prune`**(`73ed0e6` 的 depth-tool-gate 部分, 2026-12-06 08:15): `host.v2.mjs` 的 `DEFAULT_BASELINE`「宿主管家」5 → 4(与 `config.default.json` 逐件同序一致性复核通过, 各 39 件); `config.default.json` 同步去名; 三份文档去名(`docs/new-user-framework.md` / `docs/tool-annotations.md` / `docs/tool-modules.md`)。(下段 12-04 原文所记「内建蓝本 `DEFAULT_BASELINE`（40 件）与 `config.default.json` **不动**」是 `0abf39f` 当时的事实; 本提交去名后为 39 件。)提交说明注明运行位 `depth-tool-gate.config.json` 另行去除四处(baseline_deny / preset_extra_deny.sci-lite / main_preset_allow.gallery-deep / main_preset_allow.standard), 当时未部署。
- **图像七件口径扩展**(`0abf39f`, 2026-12-04 19:44): 见紧随其后的那一段(原「v0.18.8+未发布 (2026-12-04)」节, 条目原文保留)。

### v0.18.8+未发布 (2026-12-04) —— 图像七件口径扩展（decompose_image_layers）

> 归属(2026-12-06 按 git 历史整理): 本段 = 源仓 commit `0abf39f`(2026-12-04 19:44), 提交于 v0.18.8 版本标记 `276cdde` 之后、v0.19.0 版本标记 `2fdc4c5` 之前, 提交时 `package.json` 仍为 0.18.8; 未单独发版, **随 v0.19.0 一并入包**(台账该行「不发（用户裁定：随下一版合并）」所指的下一版即 v0.19.0)。原为独立节, 现并入 v0.19.0 节, 以下条目原文未动。

> 触发：dsh-image-gen 0.12.5 + Seedream 5.5 升级带来第七件 `decompose_image_layers`。
> 本条只记口径与文档；运行位 `config.json` 的两轮名单改动见 `docs/tool-annotations.md` §3.7 的时间线表。

- **时间线（北京）**：13:09:54 自动初标（`annotations.json`，05:09:54Z）→ 13:11:27 lock 首次发现（05:11:27Z）→ 18:44:15 面板裁决入 `baseline_deny`（10:44:15Z，★ **漏了 §3.7 既定的域豁免**）→ 18:48:56 第一轮补救（`main_deny` + aigen-deep 子代豁免 + aigen-deep 主会话正面清单）→ 19:18:19 第二轮按用户裁定扩至图像四域（paint-deep / gallery-deep 主会话正面清单 + 新建两者子代豁免键 + illus-deep 共用键）→ 19:20 实测四域可见、sci-scout 对照被裁。
- **口径扩展（超出 2026-11-10 原口径）**：原口径的域豁免只点名派单域面 illus-deep / aigen-deep；本次扩到主会话分区 paint-deep / gallery-deep（新建其子代豁免键 `preset_allow[paint-deep]` / `[gallery-deep]`）。
- **实测**（19:20 北京，`preset_dispatch` / `illus_subagent`，depth=1）：aigen-deep 67/138、paint-deep 61/138、gallery-deep 61/138、illus-deep 163/233 均可见；sci-scout 43/114 被 `baseline_deny` 裁（对照成立）。
- **边界**：内建蓝本 `DEFAULT_BASELINE`（40 件）与 `config.default.json` **不动**（`probe-baseline-sync.mjs` 守卫分组件数一致）⇒ 新用户缺省态仍六件，第七件只在生产运行位。
- **生效时点（2026-12-04 19:43 实测订正）**：改完 `agents-briefs/*.md` 后派 paint-deep 自检会话，引导仍是旧文本「图像生成六件套」⇒ 根因 = `role-briefs.mjs` 在 **preset 挂载（`apply`）时读一次 md 并 `sp.section({text})` 注册静态段**，同一进程内已挂载的 preset 沿用旧文本 ⇒ **需重启 dsh web**。初版写的「新会话即生效，无需重启」**有误**，本行订正。运行位 `config.json` 的名单改动是热读（`readConfig` 每次 gate 现读）⇒ 已实测生效，无需重启。
- **annotations.json 人工裁决的生效边界**：`source: manual` 的保护由 `mergeAnnotations` 在**内存**里判（`ANNOT_MEM`）；直接落盘的 manual 条目要等重启读盘后才进内存并受保护 —— 重启前若任何新工具触发 `writeAnnotations()`，内存里的 auto 版本会覆盖盘上的 manual。面板「📝 工具说明」页写入走网关 `annotate`（内存+盘一致），是免重启的正路。
- **遗留**：①`cordis.patch.yml` 的 aigen-deep preset description 仍写「生成四件」（受保护文件，走沙箱七步另议）；②`agents-briefs/gallery-deep.md` 的引擎模型 id 仍写 `doubao-seedream-5-0-260128`（实际已升 `doubao-seedream-5-5-261028`）。

---

## v0.18.8 (2026-11-30) —— DSH 0.2.3-alpha.3 根注册表双兼容

> 定位: alpha.3 删除 `definitions()/view()` 并把模型步骤迁到 `getAll()`/根注册表；本版保持 alpha.2 原路径，alpha.3 用新兼容层，不以 DEGRADED 冒充适配完成。host 改动需随目标版重启生效。

- 新增 `host-compat.mjs`：`detectHostShape` / `modelListMethod` / `buildView` / 兼容 view 的安装与令牌回收 / `execDefinition`。
- `host.v2.mjs` 的模型面包装按形状选 `definitions`(alpha.2) 或 `getAll`(alpha.3)；兼容 view 产出 `knownNames/restrictableNames/visible/registrations`；guard 优先用 `exec.definition`，旧宿主保留原核验路径。
- 保留包装自检、所有权仲裁、让渡/降级、审计与卸载语义；PTC 私有绑定不可枚举，文档明确不伪造该能力。
- CUA 引导补 `hasUnreadableElements` 与两种无 id 残树标记，禁止据部分树断言控件不存在。
- 验证：alpha.3 真件+真根注册表探针 42/0；既有 context-gate 205/0、guard 50/0、doc-packaging 62/0、panel-parity 85/0；主会话复跑整条命令 exit 0。既有红项由基线对照另案保留，未在本版夹修。
- 发布边界：已升 `package.json` 与 client 镜像到 0.18.8；commit/sync/生产重启与 npm/GitHub 发布均属后续显式动作。
- 版本标记之后的未发布改动(图像七件口径扩展 / allow 模式「半裁泄漏」修复 / 内建默认表去名 `simulate_prune`)未单独发版, **随 v0.19.0 入包** —— 见上方 v0.19.0 节(2026-12-06 按 git 历史补注)。

---

## v0.18.6 (2026-11-27) —— 修子代面归因误判(「豁免集外」档抢了 host-restrict 的位)

> 定位: 宿主只改 `explain_gate` 的**归因链判据与文案**, **裁剪执法行为零变化**; client 仅版本常量。★ **host 改动需重启 3080**。

### 为什么改(v0.18.5 修的是 depth0, depth>0 还剩同一个病)

v0.18.5 补了 `host-restrict` 兜底档(宿主/上游插件裁的·非 dtg 通道), 修的是 **depth0** 侧。
但归因链里**还有一档排在它前面**:

```js
else if (depth > 0 && allowCfg && !allowCfg.has(n)) reason = `preset_allow 正面清单外(${preset})`;
```

该判据 = 「**不在豁免集里**」⇒ 把**任何**不可见件都算成 dtg 的责任 ⇒ 非 dtg 通道裁的件**永远轮不到** `host-restrict`。

### 实测坐实(2026-11-27, cua-deep 域会话)

派真域会话(`preset_dispatch(preset="cua-deep")`)调 `explain_gate` 取原始输出:
`timeline_tree / timeline_tasks / timeline_pull / timeline_read / timeline_reply` 5 件不可见,
归因落「preset_allow 正面清单外(cua-deep)」。

但 dtg 的四张名单(`baseline_deny` / `preset_extra_deny` / `pending` / `preset_rules.deny`)
**一件都没裁它们** —— 真裁者是**宿主 `dsh-timeline`**:

```js
// 宿主 dsh-timeline/lib/index.js:2475,2537
const planningTools = ["timeline_tree","timeline_tasks","timeline_pull","timeline_read","timeline_reply"];
masks.set(agent, agent.ctx.tools.restrict({ deny: planningTools }));
```

⇒ 归因**误判**: 把宿主裁的件记到 dtg 头上。(与 v0.18.5 修的 `host-restrict` 档**同一个病**, 只是发生在 depth>0。)

### 怎么改

1. 该档以「**dtg 确实裁了它**」(落在 `dtgOwnCut` 里)为前提才成立; dtg 没裁 ⇒ 不落这一档 ⇒ 落到真正裁它的 `host-restrict` 兜底档。
2. 文案更正: 子代侧 `preset_allow` 的真实语义是**豁免**(`deny = (base ∪ pending ∪ extra) ∖ allow` 里做减法), **不是正面清单** ⇒ 「正面清单外」→「豁免集外」。与 `docs/canary-v0184.md` §6 第 2 条登记的「子代 preset_allow 正面清单外 档语义错」同源, 本版一并收口。

### 怎么验

- 新增 `scripts/probe-subagent-attr.mjs`(**18/0**): 静态判据(带 dtgOwnCut 前提 / 文案已更正) + 变异通道(退回旧写法必须转红) + **抽 host.v2.mjs 真源码**求值五个场景(①dtg 裁·baseline ⇒ baseline_deny ②dtg 裁·extra ⇒ preset_extra_deny ③**宿主裁 ⇒ host-restrict** ④无人裁 ⇒ dtg-unknown ⑤dtg 裁·其它通道 ⇒ 豁免集外)。
- `scripts/probe-explain-preset-attr.mjs`(**13/0**): 用例适配新判据 + 补「dtg 未裁的件**不**落豁免集外」的反向断言(锁住本修复不回退)。它是从 host 源码抽链的真函数 ⇒ 生产改了它自动跟随。
- 全量回归: 改造前 66 项 / 9 红 ⇒ 改造后 **67 项 / 9 红**(红项集合完全一致; 新增 1 项 = 新探针)。

### 版本标记之后的提交(提交时 `package.json` 仍为 0.18.6; 2026-12-06 按 git 历史补录)
- **域会话工具面裁剪的 sanctioned 脚本修正 + 新增主会话 CUA 临时开关**(`1808cc6`, 2026-11-28 04:37; 仅改 `internal/scripts/`, 不入包): `patch-cua-deep-config.py` 修掉「键不存在才整表写入 / 已存在则不覆盖 ⇒ cua-deep 的键早已存在 ⇒ 后来追加的条目永远加不进去」的真缺陷 ⇒ 改为幂等并集(只增不删), 并新增 `baseline_deny` 并集; 新增 `patch-main-cua-temporary.py`(主会话 CUA 可见性的临时开关, 只动 `main_deny` 里 `cua_run_code` 一项, 可精确还原)。提交说明自述实测: 运行位落盘后 `preset_extra_deny[cua-deep]` 47→56、`baseline_deny` 76→85; 派真 cua-deep 域会话 `explain_gate` 可见 22→13 件 / 裁 84→93 件。
- **不入包的开发态改动**: canary 预期值刷新(`6f11d1c`, 2026-11-27 22:34)—— `scripts/golden/p0-canary-expect.json` 的 seen 130→152 / preset 278→281, 原因是生产 lock 真实分布已变; 提交说明强调与 v0.18.6 归因修复无关。

---

## v0.18.7 (2026-11-28) —— 子代问答转发(子代理的卡片投到父会话面板)

> 定位: 宿主只改**问答投递路径**(卡片出现在哪个会话), **不改任何授权语义**; client 仅版本常量。★ **host 改动需重启 3080**。

### 为什么改(CUA 域会话做不了真桌面操作)

`dsh-user-questions` 的 `assertLiveRoot` 对 `origin === "subagent"` 一律抛 `DELEGATED_CALLER`:

```js
// dsh-user-questions/lib/index.js:543
if (agent.session.header.origin === "subagent") throw new UserQuestionError(
  "human interaction is unavailable while the calling agent is owned by another live agent; ...", "DELEGATED_CALLER");
```

⇒ **子代理弹不出问答卡片**(用户不在那个会话里)。CUA 的应用授权正走这条路:

```
getApp → dsh-cua select() (lib/index.js:1140-1160)
       → observed.sessions[agent.id] 无记录
       → questions.ask({agent}) → DELEGATED_CALLER
       → dsh-cua/lib/index.js:1189 转 APP_APPROVAL_UNAVAILABLE
```

⇒ `cua-deep` 域会话**永远拿不到应用授权** ⇒ 它的「唯一执行面」实际做不了真桌面操作。
**实测(域会话穷举 `cua` 整条原型链)**: `cua` 对象上只有 5 个可调方法(`getCapabilities` /
`listApps` / `findApps` / `getState` / `getApp`), 全是只读发现类; `listWindows` / `screenshot` /
全部输入方法都在 App/Window 实例上, 而实例**只能经 `getApp` 取得** ⇒ `getApp` 一被拦,
**观察+操作链整条断死**。

### 怎么改

猴补 `userQuestions.ask` 的 **`agent` 参数**: 若 `request.agent` 是 `origin === "subagent"`
且有**活的**父会话 ⇒ 换成父 agent 再调原实现。

- **卡片出现在父会话面板**(用户熟悉的地方); 回答经**同一个 waterfall Promise** 回到原
  await 点 ⇒ 子代的调用照样收到回答(answerer = `dsh-api-remotes`, 请求带 `agentId` ⇒
  卡片投给谁由 `request.agent.id` 决定)。
- ★ **只改「卡片投递到哪个会话」, 不改任何授权语义** —— 授权记录仍写
  `app.sessions[调用方 agent.id]`(`dsh-cua/lib/index.js:1211-1220`) ⇒ 零授权语义风险。
- **改原型而非实例**: Cordis 的 service 按 isolate 分实例
  (`cordis/lib/index.js:1187-1189`) ⇒ dtg 的 ctx 与 dsh-cua 的 ctx 拿到的可能不是同一实例
  ⇒ 改实例会漏; 改原型必生效(与本仓「definitions 已包装(prototype)」同一手法)。
- **父会话定位**: 域会话 header 带 `parentSession`(`dsh-subagent/lib/index.js:308`) ⇒
  `agents.get(parentSession)` 取活 agent。实测域会话 header 原文:
  `{"parentSession":"session-<id>","origin":"subagent","delegationDepth":1,"agentPreset":"cua-deep"}`。
- **轮询重试**: 沙箱实测服务**晚于本插件就绪**(首挂日志「userQuestions 服务不可得」)
  ⇒ 一次不中就永久放弃 = 静默失效 ⇒ 改为轮询重试(上限约 60s)+失败告警。
- fail-safe 全覆盖(服务不可得/原型无 ask/取父失败/判定出错 ⇒ 原样放行); 只跳一层
  (父也是子代 ⇒ 不转发); 幂等 + 可还原。

### 怎么验

- 探针 `scripts/probe-subagent-ask-forward.mjs`(**24/0**): 静态(转发逻辑在位 / 不改授权
  语义 / fail-safe / 改原型 / 重试有上限) + 行为(**抽 `host.v2.mjs` 真源码**求值五场景:
  子代+活父⇒转发、父已退⇒不转、非子代⇒不转、无 parentSession⇒不转、父也是子代⇒不转)
  + 变异通道(退回旧行为必须转红)。
- 沙箱 3081: 加载 0.18.7 ⇒ 日志「userQuestions 服务尚未就绪(稍后重试挂载)」→「子代问答
  转发已挂」⇒ 重试机制生效; 日志无 error/duplicate/skipping。
- 全量回归: 68 项 / 9 红(红项集合与基线完全一致; 新增项 = 新探针)。

### 已知边界(如实登记)

- **单次派单内有效**: 授权仍记在**调用方 agent.id** 上 ⇒ 域会话消亡即失效 ⇒ 下次派单(新
  agent.id)需重新授权。要跨派单继承, 需另做「授权按应用身份记」的改造(记录粒度变更,
  影响面更大)。
- **Windows 无 always 选项**: `dsh-cua-windows/README.zh.md:93` 明示应用授权不提供
  Always allow ⇒ 不能用 persistent scope 跨 agent 复用。
- **平台限制**: `dsh-cua-windows/README.zh.md:91-92` —— 不支持启动应用, `isRunning:false`
  的应用 `getApp` 会 `UNSUPPORTED` 失败 ⇒ **目标应用须先由用户打开窗口**。

### 版本标记之后的提交(提交时 `package.json` 仍为 0.18.7; 2026-12-06 按 git 历史补录)
- **cua-deep 角色卡补浏览器与应用选择纪律**(`9b53df6`, 2026-11-28 11:40; 用户裁决「以后浏览器操作一律用 Edge」): `agents-briefs/cua-deep.md`(角色卡, 提交说明注明运行时真生效)新增两条 —— 浏览器默认用 Edge(Windows 上取应用必须先 `cua.listApps()` 筛 `isRunning:true` 的条目, 再用其精确 id 调 `cua.getApp(<id>)`; 用显示名会报 `APP_NOT_FOUND`); 选窗口与点击纪律(优先选非 DSH 界面的空白窗口, 不碰用户已有标签页; 只用 AX 元素 id 点击, 禁坐标点击)。该文件不在 `package.json` 的 `files` 清单内, 不随 npm 包分发。
- **文档同步**(`7e4f655`, 2026-11-28 05:07; `b200c7d`, 06:20): `docs/roadmap.md` 新增 R20(子代问答转发的根因链 / 实现要点 / 五场景判别力 / 三条已知边界)并更新 R18「CUA 子代理协同」(「要做的话动哪里」第一条已落地; 如实登记仍未做项: 委派授权传递 / Windows provider 的授权持久化 / 平台硬限制); `versions.md` 的 v0.18.7 台账行与详情节亦由 `7e4f655` 写入。
- **不入包的开发态改动**: golden 迁移基线重采(`29d515a`, 10:36; 新基线 `scripts/golden/2026-11-28T02-35-00Z/golden.json`, 9 组 —— 配置改动 baseline_deny +9 / preset_extra_deny[cua-deep] +9 使旧基线的 C4/C5 判为「不可比 ⇒ 不判定」)与 `13c438b`(11:16)的 dtg 部分(同一 golden 文件扩到 11 组) —— 均在 `scripts/golden/` 下, `scripts/` 不在 `files` 清单。

---

## v0.18.5 (2026-11-27) —— 修 `host-restrict` 档的错判据(生产 canary 实测红)

> 定位: 宿主只改 `explain_gate` 的**归因链判据**(与两处口径修正), **裁剪执法行为零变化**; client 仅版本常量。

### 为什么改(v0.18.4 的 canary 是红的)
生产重启后 `explain_gate` 仍报 `todo_write — dtg-unknown` ⇒ 新档**根本没触发**。
根因: v0.18.4 的判据取宿主**全局视角** `tools.view(undefined).knownNames`;
而宿主 `tool-todo` 是 **preset 级插件**(注册行在 cordis.patch.yml 的 preset 块内)
⇒ `todo_write` 注册在**祖先 scope 层**(dtg 源码 2026-11-13 实测坐实「preset 层 = agent 的父层」)
⇒ 全局视角里**没有**它 ⇒ 判据恒不命中。

★ 宿主硬约束(dsh-tools + 探针实测): `tools.restrict()` **只能裁 inherited 层**工具
(own 层工具不在 `restrictableNames` 内 ⇒ 抛 `names unknown global tool`)
⇒ 生产拓扑必然是「工具在 inherited 层 + 上游在该 scope 上 restrict deny」。

### 新判据
「不可见」+「**不在 dtg 自己裁的集合 `dtgOwnCut` 里**」+「`view(agent).knownNames` 里有(注册过)」。
`dtgOwnCut` 按执法路径逐分支复刻(与 gateMain / gateChild 同源):
- depth0 deny 模式 = `main_deny` ∪ 角色加裁 ∪ `preset_rules.deny`
- depth0 keep-only 模式 = `knownNames` ∖ 正面清单(该模式 main_deny **不叠加**)
- depth>0 = `effectiveDeny(cfg, preset, lock, rules)`
- `preset_deny` 早退分支 = `knownNames` ∖ 最小回报面(`note_search`/`send_message`)

### 顺带修的两处口径
1. **depth0 角色加裁的回落**: 按 host 的 `pickArr` 口径取值(`main_preset_extra_deny` 缺则回落 `preset_extra_deny`)
   ⇒ 回落件不再落 `dtg-unknown`。
2. **keep-only 模式不报 `main_deny`**: 该模式下 main_deny **不叠加**(host 执法如此), 旧归因链会把
   「正面清单外」误报成「用户显式禁用」⇒ 新增 `mainAllowActive` 标志校正。

### 测试
- 新增 `scripts/probe-host-restrict-scope.mjs`: 用 `createScope(realCtx, agent, { parent })` 复刻**祖先 scope 层**拓扑
  (生产同形), 4 场景(主会话/子代/ dtg 自裁不被抢/keep-only 不撒谎)+ 变异通道(退回 v0.18.4 旧判据必须转红)⇒ **10/0**。
- `scripts/probe-explain-preset-attr.mjs`: 归因链抽取器的参数表补 `mainAllowActive`/`dtgOwnCut`/`view`,
  链尾锚点改指新档, 兜底档断言改按新判据重写 ⇒ **12/0**。
- 取代: `scripts/probe-host-restrict-attr.mjs` 已删除(其场景被新探针完全覆盖且更贴近生产拓扑; 留着会与新判据分叉)。
- 回归: `probe-context-gate` 205/0 · `smoke-readme-facts` 162/0 · `probe-explain-render-full` 14/0。

### 版本标记之后的提交(提交时 `package.json` 仍为 0.18.5; 2026-12-06 按 git 历史补录)
- **上线 canary 实测结论回填**(`73a030a`, 2026-11-27 19:02): 18:59 重启后活会话 `explain_gate` = 可见 110/133 · 裁 24 件, 与重启前逐件一致(main_deny 20 + main_preset_extra_deny 3 完全不变); `todo_write` 归因由 `dtg-unknown` 翻转为 `host-restrict`, `dtg-unknown` 归零。子代面复核: 可见 69/124 · 裁 56 件 = baseline_deny 50 + host-restrict 6(timeline_tree / timeline_tasks / timeline_pull / timeline_read / timeline_reply / todo_write —— 宿主 dsh-timeline 在 agent scope 上 `restrict({deny})` 的结果), 子代面 `dtg-unknown` 0 次。`docs/canary-v015.md` 档位表的 host-restrict 行补上这 6 件的实测清单与「restrict 只能裁 inherited 层」约束。
- **cua-deep 角色卡 + dtg 名单打补丁脚本**(`416c78e`, 2026-11-27 20:34): 新增 `agents-briefs/cua-deep.md`(CUA 桌面操作域岗位引导: 能力探测先行 / 先观察后动手 / 桌面纪律·元素 id 只取自最新一次树读取 / REPL 状态复用 / 信息回传只给文本结论与落盘路径 / `cua.getApp` 被拒即停); 同提交新增 `internal/scripts/patch-cua-deep-config.py`(幂等打三处运行位名单: `main_deny` += [cua_run_code, section:computer-use:dsh-cua] / `preset_allow[cua-deep]` 同两条 / `preset_extra_deny[cua-deep]` 47 件加裁), 提交说明自述生产 config a2bbef9f→3e762038(main_deny 20→22, 两新键)。两文件均不在 `package.json` 的 `files` 清单内, 不随 npm 包分发。
- **不入包的开发态改动**: 探针路径改自指推导(`0300cd9`, 2026-11-27 21:22, R19; 25 个探针把源码路径写死成主工作树 ⇒ 改为按脚本自身位置推导, 新增 `scripts/probe-paths.mjs` 与守门探针 `scripts/probe-selfref-paths.mjs` 17/0); 提交说明自述「版本号不动: 纯开发态工具链改动…发布物字节不变」, 随包的只有 `docs/roadmap.md` 新增 R19。

## v0.18.4 (2026-11-27) —— `explain_gate` 归因链补 `host-restrict` 兜底档

> 定位: 宿主只改 `explain_gate` 的**归因链**(一行新档 + 一个判据变量), **裁剪执法行为零变化**; client 仅版本常量。

### 做了什么
- **新增归因档 `host-restrict(宿主/上游插件裁剪·非 dtg 通道)`**: 判据 = 宿主全局视角 `view(undefined).knownNames`(全局注册集)内、却在本 scope 不可见 ⇒ 必然被某个 restriction 层 deny。dtg 的四张名单(`main_deny` / `baseline_deny` / `preset_extra_deny` / `preset_rules.deny`)全部判过后仍不可见的件 ⇒ 归因给**非 dtg 通道**。
- **生产实测的由来**: 主会话 `explain_gate` 报 `todo_write — dtg-unknown`。根因 = 宿主 `dsh-timeline` 用 `ctx.tools.restrict({ deny: ['todo_write'] })` 把 `todo_write` 让位给 `timeline_*`; dtg 不认这条通道 ⇒ 此前一律 `dtg-unknown`, 而文档口径(`docs/canary-v015.md`)明确写「`dtg-unknown` = 报告缺失, 视为缺陷信号」。
- **顺序**: 排在 `lock pending` / `lock preset` / `lock denied` 三档之后 —— 那三档是归属与具体通道, 优先级更高。判据取不到(宿主降级 / `TOOLS` 未就绪)⇒ 该档不触发, **安全落回 `dtg-unknown`**。
- **既有档位一字未改**: 全部既有 reason 串与判定顺序逐字保留(只追加一档), 归因链的抽取锚点(`let reason = "dtg-unknown";` … `lock denied` 行)对老探针保持兼容。

### 验证
- 新增 `scripts/probe-host-restrict-attr.mjs`: 真 cordis Context + **真 ToolsService** + host.v2.mjs 真模块; 手工在 agent scope 加一道 dtg 之外的 restriction(模拟上游插件)⇒ 断言该件归因 `host-restrict`(不是 `dtg-unknown`), 且 dtg 自己的通道归因不受影响; **变异通道**(删掉源码里那一行)必须转红 ⇒ 判别力自证。
  > **注(2026-11-27 v0.18.5)**: 本探针的判据口径与场景已被 `scripts/probe-host-restrict-scope.mjs` 取代
  > (生产同形的祖先 scope 层拓扑 + 新判据) ⇒ 该文件已删除, 引用改为新探针。
- `scripts/probe-explain-preset-attr.mjs`: 归因链抽取器的**链尾锚点**扩到新档(否则抽不到), 参数表加 `hostRegistered`, 并补两条断言(判据取不到 ⇒ 落回 `dtg-unknown`; 判据命中 ⇒ 归因 `host-restrict`)。
- 回归: `probe-context-gate.mjs` 205 项全绿; `probe-annotations` / `probe-explain-render-full` / `probe-host-restrict-attr` 全绿。
  > **注(2026-11-27 v0.18.5)**: 归因链抽取器的参数表与链尾锚点已按新判据再次同步(12/0)。

### 文档
`docs/canary-v015.md` 档位表(+1 行) / `README.md` + `README.zh.md` 归因段 / `docs/agent-faq.md` Q5 / `agents-briefs/_common.md` role brief 的 reason↔动作对照。

### 版本标记之后的提交(提交时 `package.json` 仍为 0.18.4; 2026-12-06 按 git 历史补录)
- **上线 canary 步骤落文档**(`84f6839`, 2026-11-27 17:06): 新增 `docs/canary-v0184.md`(不在 `package.json` 的 `files` 清单内, 不随 npm 包分发), 把本次上线验证固化为可复跑清单 —— 前置检查(运行位 hash / PID 变化 / bundle 加载链)、行为判据逐件对照表(重启前实测基线 110/133 裁 24 件, 其中 `todo_write` 由 `dtg-unknown` 变 `host-restrict`、其余 23 件逐件不变)、子代面复核、仓内 5 个探针的期望值、判定与回滚(含 `git checkout 0c76942~1` 的回滚路径)、以及本次刻意未处理的四处口径缺陷清单。
- **关于「v0.18.3」**: 提交主题写「v0.18.3」的 `bc88d09`(2026-11-27 17:33)**没有改动 `package.json` 的版本行** —— `0.18.2` → `0.18.4` 由 `0c76942` 一步改到位, `bc88d09` 提交时版本已是 0.18.4, 它对 `package.json` 的唯一改动是把 `docs/release-state-machine.md` 加进 `files` ⇒ git 历史里**不存在 0.18.3 这一版**, 本文件不设 0.18.3 节; 其内容(版本徽标双条件判据 + 发布状态机)记在台账 0.18.4 行的「★ 另含」与紧随本段之后的「机制 / 探针 / 文档」三段。

## 机制

宿主 `host.v2.mjs`: ①**宿主侧代码指纹**(主体) —— 加载时算一次 5 个宿主侧文件的 sha256(不含 `client.js`), status 时重算盘上指纹并比对 ⇒ 不等 ⇒ 盘上代码比运行中的新 ⇒ 该重启(同版本 hotfix 也测得出; 纯面板升版不触发); status 下发 `code_stale`。②`CLIENT_APIS_SUPPORTED`(随代码走的常量), status 下发 `client_apis`。
面板 `client.js`: 声明 `CLIENT_APIS`(三项, 与宿主表集合相等), 徽标改**双条件**判据 —— **`code_stale` 或 缺能力位 任一成立 ⇒ 真需要重启**(指纹成立时提示「盘上代码比运行中的新」, 缺位时点名缺哪项); 旧宿主(无 `client_apis`/`code_stale`)= **未知态** ⇒ 不点名、不据此判重启; **status 拿不到(data 缺席)⇒ 不判 stale**(状态故障归降级条, 不能误诊成「宿主缺能力」诱导误重启)。两个版本号仍然都显示, 但**不再参与**待重启判据。

★ 判据主体取候选②(指纹) + 能力位作诊断补充, 两者**正交**: 只要能力位会对「宿主改了代码但没新增能力位」失明(该重启不提示, 多模型盲审 r1 的 P0 共识); 只要指纹说不出「缺什么能力」。残留风险如实登记(两端都忘声明能力位时无机制可测; 浏览器缓存边界未证)。

## 探针(判据换代 ⇒ 探针必须换代, 否则等于给旧判据盖章)

`scripts/probe-panel-version.mjs` 重写(判据换代 ⇒ 探针必须换代, 否则等于给旧判据盖章): V1–V10 + 变异 M1–M11 **22/0** —— V3 一切正常(哪怕版本号不同)不提示 / V4 `code_stale` 提示 / V5 缺能力位提示并点名 / V6 旧宿主=未知态不提示 / V7 status 拿不到不提示 / V9 两处能力位表集合相等 / V10 宿主 status 里确有 `client_apis` 与 `code_stale` 两个下发行(静态断言); 变异含「回退到按版本号判」「忽略 code_stale」「能力位缺口被忽略」「旧宿主被当成缺全部」「status 拿不到被当成缺能力」「漏声明一位(位表从源码派生)」与**宿主侧删下发行**两条, 以及「变异未生效即失败」守卫。

## 文档

新增 `docs/release-state-machine.md`: 改哪层 ⇒ 要做什么 ⇒ 怎么判定已生效 的状态机(client 刷新 / host 重启 / 配置热读)、四态迁移、能力位徽标判据、发布链、判定标准动作表。

## v0.18.2 (2026-11-27) —— `docs` 能力标签随包出厂 + 上下文治理裁决向导 + 治理流程图

> 定位: 宿主只改**两张常量表**(标签表 + 语义表), **执法行为零变化**; client 仅版本常量。文档三件: 裁决向导 / 治理流程图 / 路线图修订。向导正文见 `docs/context-adjudication-guide.md`, 流程图见 `docs/context-gate-flow(.zh).svg`。

### 做了什么
- **内置能力标签 `docs`**(`DEFAULT_CAPABILITIES` 与 `CAPABILITY_PURPOSE` 各加一条): 文档作业最小面 —— `read` / `write` / `edit` + `glob` / `grep` + `shell`(含 draw.io CLI 导出) + `read_image`(看图自检), 另带 `working_directory` / `todo_write` / `describe_tools` / `explain_gate`(与内置其他标签同口径); **不含派单权**(名单里没有 `dispatch_composed`)。该标签在运行位配置里已生效, 本版把它写进仓内随包出厂。
- ★ 标签表被 `config.capabilities` **整体覆盖**(存在且非空即替换内置表): 已自定义标签表的部署**不会自动得到 `docs`**, 需自行补一条。
- **`docs/context-adjudication-guide.md`**(agent 上下文治理裁决向导): 拿到面板裁决提示词后的七步闭环 —— 读提示词 → `provenance_audit` → 找到并读注入源正文 → 四问 → 逐条 `VERDICT` 四槽位 → 回面板 / 写名单的通道与确认规则 → `explain_gate` 验证。接入 README 双语文档表与 agent-faq 交叉引用, 随包(files)。
- **上下文治理流程图** `docs/context-gate-flow(.zh).svg` + draw.io 源 + png: 治理对象三类 → 名单通道 → 执法 → 面板解读即复制闭环 → 观测验证; README 两版「工作原理」节引用, 随包(files)。
- **路线图修订**(`docs/roadmap.md`): 起跑线定位声明、R9 标注已验范围、新增 R18(极简分工子代理)。
- **agent-faq**: 顶部引用块加裁决向导入口; Q1 末尾补一句「v0.17.0 起治理对象还包含系统提示静态段、动态上下文与自有层工具」(原句不改); 新增 Q9「上下文治理怎么管」; 「权威数据源」节补一行。
- 版本 0.18.2 = `package.json` + `CLIENT_VERSION` 镜像 + README 两版「当前版本」与安装示例 + panel-guide 标题(smoke-readme-facts 强制前三者一致)。

### 验证
- 待主会话回归后补。

### 发布
- 宿主 `host.v2.mjs` 有改动(两张常量表) ⇒ **需重启 DSH** 生效; `client.js` 仅版本常量, 刷新页面即生效。
- 已自定义 `capabilities` 的部署: 重启后生效的仍是自定义表(内置表只是回落兜底) ⇒ 要用 `docs` 标签需自行补进 `config.capabilities`(面板「能力标签」页有来源标注)。
- 回滚: `git checkout <0.18.1 提交> -- depth-tool-gate/host.v2.mjs depth-tool-gate/client.js depth-tool-gate/package.json` 后重启(文档与 files 清单可一并回退, 不影响运行)。

### 版本标记之后的提交(提交时 `package.json` 仍为 0.18.2; 2026-12-06 按 git 历史补录)
- **docs 标签「可见件数」口径更正**(`5a04baf`, 2026-11-27 16:22): 2026-11-27 16:1x 北京重启后生产实测(v0.18.2 宿主已加载)—— 按 docs 标签派出的子代 allow 载荷 10 件, **实际可见也是 10 件, 但组成不同, 两者不是包含关系**: `todo_write` 在 allow 名单里, 但本机无工具定义 ⇒ composed 补挂时「弃(面外)」⇒ 不可见; `cua_run_code` 不在 allow 名单里, 但注册在 agent 自有层 ⇒ restrict 只作用于继承层、裁不到 ⇒ 泄漏可见。实测可见清单(10): cua_run_code / describe_tools / edit / explain_gate / glob / grep / read / read_image / shell / write。改动: roadmap R18 件数口径三段化 + 已知缺口段; README 中英「10 allowed ≠ 10 callable」改为准确表述; 裁决向导 §2.6 补组装面可见件数口径与 `describe_tools` 自查法(面外工具带「[不在你的工具面内]」标注)。

## v0.18.1 (2026-11-27) —— 上下文治理: 折叠 / 分组 / 解读即复制（只改面板）

> 规格 / 一轮多模型审查处置: `docs/context-gate-v0.18.1.md`。用户原话(2026-11-27): 「上下文治理能否也加入折叠选项，看看能否分类，然后也加上智能询问?然后所有的智能询问的按钮点击后，能不能将提示词与信息直接复制到粘贴板中?这样想要查直接新开会话就可以了。」

### 做了什么
- **折叠**: 角色页「🧩 上下文治理(本角色)」块一级折叠(`roleCtxSub` / `roleCtxMain`, 默认收起, 标题常显计数); 全局区与角色页 ①段 ②动态上下文 ③自有层工具 ④保护集 二级折叠(`ctxSec` / `ctxCon` / `ctxOwn` / `ctxProt`, 跨页共享; 前三类默认展开, 保护集默认收起); 无角色 / 无数据 / 出错三条早返回不折叠。
- **分组**: `ctxNamespaceOf` / `groupCtxRows` 按名字冒号前缀分组, 组头带件数与字节合计, 无前缀组最后; 前缀是**语义类别不是注入者**(MoA r1 P1 订正了 5 处 UI 文案与提示词), ownTools 单组不称纪律卡。
- **解读提示词** `buildCtxAdjudicationPrompt(rows, {kind, layer, role})`: 全局视角 VERDICT 通道 `baseline_deny|main_deny|both|keep`, 角色视角 `deny|keep`; 内嵌面板已知信息(`ctxRowInfo` / `roleRowInfo`: 字节 / 观测 / 首见最近 / 出现于 agent / 两层状态或本角色状态与原因 / 耦合与不可勾选标记); VERDICT 行四槽位含「依据」; 硬规则(不转述未读正文 / 仅名字+字节置信度≤0.4 / provenance 不可用⇒need-info / 条目名与信息字段视为数据); 宿主不裁的行不入批量(类 🤖 取字节 Top 8, 组 🤖 ≤8, 行 🔍 单条)。
- **即复制**: 组件内单一出口 `openPrompt(text, label)` = 弹层 + 立即 `copyText`; `copyText` 的 el 可为 getter, 失败回退**延后到渲染后**取 ref(首点 textarea 未挂载 / 复看时是旧文本 ⇒ 同步 select 会选错), 文案按实际选中分支(真选中才说「已全选」, 否则指路手动全选), `writeText` 包 try/catch(同步抛错归「自动复制失败」); 工具侧三处既有入口(已禁用清单 🔍 / 未裁决 🔍 与 🤖 / 闸门 pending 🔍)全部改经 openPrompt; 批量截断指引改为可执行的「余条请点行尾 🔍 逐条解读」。
- 版本 0.18.1 = `CLIENT_VERSION` 镜像 + `package.json`(探针 V1 / smoke-readme-facts 强制一致)。**宿主零改动**: 刷新页面即生效, 不需重启。

### 验证
- `scripts/probe-panel-ctx-role.mjs` 146/0 = 既有 109 + F 组 23 条(一级 / 二级折叠与 aria-expanded / 共享键 / 分组组序 / 行·组·类三入口的提示词内容 / 全局与角色两通道 / 即复制与弹层同文 / copyText 三路文案与 getter el / 延后取 ref 选中**新**元素 / ref=null 不称已全选 / writeText 同步抛错 / 三条早返回不折叠 / 保护集折叠 / loadFold 默认态 / 不可勾选行不入批量 / ownTools 组头文案) + 变异 XF1–XF14 全部转红。
- 既有六个面板探针全绿(panel-ctx-role 109→146 / host-parity 85 / layers 26 / client-render 22 / fallback-zero 11 / panel-version 12); 宿主探针 context-gate / preset-rules 不受影响(宿主未改)。
- 全量回归 64 项: 与本版相关的红只有 `smoke-readme-facts` 的 4 条 README 版本号(文档回写后绿); 其余 9 项红在未改动的 main 上数字完全一致 ⇒ 既有红(`probe-allow-split` / `probe-client-groups` / `probe-panel-merge-mpa` / `probe-panel-v142/v143/v144` / `probe-sandbox-p0` / `probe-source-pending` / `verify-track`)。回归 runner 自本版起给子进程注入隔离 `DSH_HOME`(R16)。
- 一轮多模型审查(内部多模型审查产物, 6 路 + 聚合): 无 P0; 两条 P1(无 clipboard API 路径的回退时序 / 冒号前缀被升格为来源)已修; P2 中 ownTools 文案、行信息补齐、截断指引、不可勾选行入批量、writeText 无 try/catch、注入豁免漏名字字段已修; 共享折叠键保留(已有悬停说明); 版本徽标「宿主待重启」假阳性登记 R17。needs_human 三项 grep 门槛(setMsg 声明先于 openPrompt / 无残留直调 setPromptBox / ctxMainAll·ctxBaseAll 在作用域内)全过。

### 发布
- 纯 client 改动: 生产 symlink 指向 main 工作树, 合入后用户**刷新页面即生效**, 不需重启宿主。⚠ 面板版本徽标在用户下次重启前会显示「宿主 0.18.0 待重启」—— 这是既有判别逻辑(宿主版 ≠ 客户端版)在纯面板升版时的假阳性, 重启后消失(R17)。
- 浏览器实机核对项(探针的 mock 结构上替代不了): ① http 首点 🔍 的剪贴板内容与提示; ② 弹层已开时复看另一条, 全选落在新文本; ③ 非安全上下文(如 frp 外网 http)下走回退分支。
- 回滚: `git checkout <0.18.0 提交> -- depth-tool-gate/client.js depth-tool-gate/package.json` 后刷新页面(宿主未改, 无配置变化)。

## v0.18.0 (2026-11-27) —— 上下文治理按角色差异化（面板补勾选入口 + 宿主五处修复）

> 规格 / 审查处置全表: `docs/context-gate-v0.18.0.md`(§2 宿主五处改动; §3.2 「保存后语义」原则与空数组语义表; §3.3–3.6 五到八轮多模型审查的逐条处置; §4.1 真实宿主冒烟)。
> 用户原话(2026-11-26): 「我觉得应该跟之前的工具一样，就能够差异化处理，开始修订吧。」

### 做了什么
- **面板**: 两个角色页各加「🧩 上下文治理(本角色)」表(段 / 动态上下文 / 自有层工具), 勾选写进宿主已有的角色名单通道(子代侧 `preset_extra_deny` / `preset_allow` / `preset_rules.deny`; 主会话侧 `main_preset_extra_deny`, keep-only 下只认 `preset_rules.deny`); 工具表加「⛔显式禁用」徽标与勾选框锁定、「⚠跨层」徽标两个方向; 新建 / 删空 `preset_allow` 键的结构性改动两张表同一政策 = 执行前确认(整组开关按整组写后效果预判), 键内增删工具名带徽标直接执行; 单一求值函数 `ctxRoleEval`, 写操作走 `nextAllowAfterMany` / `nextExtraAfterMany` / `allowWriteCrossesMany` 单点; 成员判定与宿主同口径(规范前缀条目按「种类:裸名」, 工具名原样); 底线名单非数组时按宿主口径回落 `default_baseline`(顺带修了 7 处会让面板整页报错的崩溃点)。
- **宿主五处**: ① `effectiveDeny` 手写非数组值守卫(此前让子代裁剪整段 fail-open); ② 保存保留 `main_preset_extra_deny[角色]=[]` + 能力位 `saveKeepsEmptyRoleKey`; ③ keep-only 正面清单为空 / 全未注册时照常 `restrict`(此前一件不裁 = fail-open)+ 全裁告警与台账 `keep-only-empty`; ④ `preset_rules` 的 `deny / exempt: null` 运行时与保存侧同认「未给」; ⑤ 豁免集减法按「种类:裸名」口径(带空白别名此前放行落空)。
- **面板按「保存后语义」求值**(原则命名): `main_preset_allow[角色]` 归一后为空 = 未配置(草稿清空另有警示, 写明「已落盘则运行时裁光」)。

### 验证
- 宿主探针 205/0(V 14 + W 36; 变异 M29–M42)、面板 109/0(变异 X1–X40)、面板↔宿主差分 85/0(30 组配置 + 保存往返 4 + writer 端到端 4 + 禁用行同源; 变异 Y1–Y6); 全量回归 63 项红 1(`verify-track` 既有, 与本插件无关); 沙箱实机矩阵 52/52(新增 A8 空清单全裁 / A9 null 字段)。
- 九轮多模型审查(第五轮 15 项、第六轮 16+7、第七轮 17+7、第八轮 17+6、第九轮 15+6 全部处置), 第九轮判「规范路径无 P0/P1 代码缺陷; 代码最小集 = 无」, 剩余阻断项全部并入下面的发布流程。
- **真实宿主冒烟**(用户裁决「发布前冒烟」, 2026-11-27 00:34–00:39 北京; 生产宿主 0.17.0 代码 + 临时 `preset_extra_deny["cordis-sub"]` 规则, 通用 subagent 派出真实 depth=1 子代): 三阶段对照 —— 规则前段文本在; 规则期 `explain_gate` 报作废 2,524 B、子代理自报没有、子会话 system 不含段文本、台账 `context-filter` 对该 agent、gate-error 0; 撤规则后段回来。
- **生产普查**(只读): 五份 keep-only 清单 315 件全部在 lock 已注册集(修复 ③ 零存量影响); 手写畸形态(非数组 / 空白别名 / 空串 / null / `[]` 专属键)零命中(0.18.0 面板 + 0.17.0 宿主的版本错配窗口在现网无差集)。
- **上线 canary 通过**(2026-11-27 05:38–05:40 北京, 用户 05:36 重启后): 规则期真实子代 explain_gate 报作废 2,524 B、自报无段、子会话 system 不含段文本、台账 context-filter 对该 agent; 撤规则后段回来; 窗口 fatal / gate-error = 0; 配置先快照后字节一致还原。浏览器面板点击未做(cua 授权未完成), 修复 ③④ 真进程证据取沙箱 A8 / A9。详见 docs/context-gate-v0.18.0.md §4.1。

### 发布流程与回滚
- client.js 经生产 symlink 刷新页面即生效; host.v2.mjs 需用户手动重启。两步 canary: ① 合入后用真实面板入口给专用角色写一条真实段规则 → 保存 → 派真实子代 → `explain_gate` + 子会话日志 + 台账 → 撤规则(宿主仍 0.17.0, 证「面板写 → 落盘 → 真实子代执法」); ② 用户重启后再跑一次完整 0.18.0 canary(加修复 ③④ 的断言)。tripwire = 存在式: 规则写入时刻(宿主 save 台账 / 文件 mtime)后, 目标角色子代 ≥1 且 `contextRule.sections≥1` 与 `context-filter` 都在, 对照角色 `sections=0`, 窗口内 fatal / gate-error(agentId 非空)= 0。
- 回滚 = **同包回滚**(`git checkout <0.17.0 tag>` → `sync.ps1 -Only depth-tool-gate` → 重启); 代码回滚不还原配置: 0.18.0 面板写出的 `main_preset_extra_deny=[]` 在 0.17.0 宿主下次保存时被丢 ⇒ 已取消的共用加裁复活, 回滚后首次保存前用 `<local-path>` 的快照逐键核对。
- 登记未修: R12(工具表勾选态不并入显式禁用, 显示层)、R13 一半(`main_preset_allow` 空数组保存仍丢, 决策 A 裁决保持现状)、R16(27 个老探针未设 `DSH_HOME` 污染生产台账, canary tripwire 须限定 agentId 非空)。

## v0.17.0 (2026-11-26) —— 上下文控制面（段 / 动态上下文 / agent 自有层工具）

> 规格: `docs/context-gate-v0.17.0.md`（含配置模型定稿与实现中的八条细化决策）；全案: 仓 `docs/2026-11-26-cua-context-cost-and-subagent-delegation.md` 第七节。
> 动因（实测）: CUA 把工具注册在 **agent 自有层**，`tools.restrict` 够不着（豁免且点名即抛错）；其说明段 `computer-use:dsh-cua` 12782 字节**每个 agent 每次请求都带**，占轻量子代理固定上下文 66%。
> 本版**合并** 0.16.15 之后的未发布修复（用户裁定 2026-11-25：留待合并到 0.17 一并发）。

### 做了什么
- **名单分流**（不新增配置键）: 五张名单里允许 `section:<段名>` / `context:<上下文名>`；不带前缀但属自有层的工具名走自有层规则；其余照旧走 `restrict`。分流点在四条 gate 路径（gateMain deny/allow、gateAgent 常规、preset_deny 早退、gateComposed）。
- **段 → 作废形态**: `system-prompt/assemble` 瀑布里把命中段改写为 `{retire:true, text:作废声明, interpolate:false}`。已提交过的会话追加一条作废声明（沙箱实测 170 字节）；未提交过的会话被组装器排除（**沙箱 A2 实测**：系统提示 15406 → 2624 字节，Δ=12782 恰为 CUA 段体量，正文与声明都不出现）。**存量会话不省字节**：原文仍在历史里，作废只撤销其效力，字节要到压缩重建后才真正降下来；省字节发生在新建 agent/会话（子代理每次都是新建 ⇒ 正是主战场）。
- **上下文 → 直接过滤**; `required:true` 的不裁 + 告警 + 台账。
- **自有层工具**: 包装 `ToolsService.prototype.definitions`（只影响发给模型的定义，不碰执行路径）+ `tools.guard` 拒调。gate 时尚未注册的件进 `deferred`，在定义过滤与 guard 的使用点核验自有层身份后处置（CUA 的生产时序正是如此）。
- **启动自检（必须）**: 包装必须命中并真被调用，否则 DEGRADED + fatal 台账 + 面板降级条（沙箱 A7：把 definitions 设为不可写 ⇒ 降级，段过滤照常，guard 照拒）。
- **守卫**: 核心保护集 7 个段/上下文不可裁（派生拒绝 + 运行时再拦 + 面板保存拒绝）；`mcp__` 件不扩权（仍走 restrict+原 guard）；FORCED_NAMES 与 dtg 自己补挂的 own 层件豁免；`complete` 段运行时保护；keep-only 模式下前缀条目 fail-loud 忽略。
- **观测**: `explain_gate` 新增 `ownTools` / `contextGate`（实际生效规则 + 最近一次组装处置 + 被保护项；无治理动作时渲染零噪声）；`snapshot().contextGate` / `status().context_gate` 供面板；20 类台账事件（2 类规则生效痕迹 + 18 类 fail-loud / 留痕，全表见 `docs/audit-schema.md` §6）。
- **面板**: 「全局工具面」下新增折叠区「上下文治理」（段/上下文/自有层工具清单 + 主会话/子代理两层勾选 + 保护集只读 + 降级条）。

### 验证
- 源码级探针 `scripts/probe-context-gate.mjs`（假 ctx + 真 `apply` + 真 cordis/ToolsService/createScope）**144/0**，含 **28 条变异通道**（段不作废 / 派生不拒保护集 / 必需上下文也裁 / 定义包装不过滤 / guard 不拒自有层件 / gateMain 不派生规则 / 自检不降级 / gateAgent·gateComposed·preset_deny 三条路径不派生规则 / 去掉派生的异常隔离 / 去掉包装入口计数 / 去掉包装所有权仲裁 / 曾观测名集不参与对账 / composed 异常不拆作用域 / 复用包装不经 state 取过滤函数 / 重裁不拆旧作用域 / 漂移按次数计数 / explain 用派生时快照 / 让渡态不设 wrapKind / 渲染层恢复跨类型二次过滤 / 安装成功不重挂过滤函数 / 工具注册撤销退回旧写法 / DEGRADED 清理退回整块删 / explain 恢复「规则非空才渲染」 / 卸载不带走降级块 / 清理不认领旧代际块 / explain 归因退回只看 wrap）；场景 A–U 与 J 组(DEGRADED 实例/代际隔离)覆盖四条 gate 路径、deferred 与 own 两条自有层路径、保护集、keep-only、自检降级、save/lock、卸载还原、存活探测、所有权仲裁、自检入参不被宿主接受、派生异常隔离与保守回退、晚注册进继承层的补拒、畸形条目与疑似笔误反馈、清单上限淘汰后的对账。既有闸路径探针与其余 30 支探针无回归；`probe-ondemand-guard` 增自有层分支断言 50/0。
- 沙箱实机矩阵（真实宿主 0.2.3-alpha.2 headless + 真实 CUA，`probes/context-gate-verify/scripts/matrix.py`）**44/44**：
  - **A0/A1 零配置逐字节差分**：把已提交版（git HEAD v0.16.15）与本版同场景各跑一轮，`system/message` 15406 字节全文哈希一致、`request/header.tools` 26 件名单与定义全文哈希一致 ⇒ 模型可见载荷逐字节等价（差分曾抓到 `explain_gate` description 多了一句话，已恢复原文）。
  - A2 规则开：系统提示 2624 字节（Δ=12782）、工具 25 件；A3 已有会话恢复后追加 170 字节作废声明 + `tool-removal`；A4 关规则后段追加回 + `tool-addition`；A5 guard 链拒调；A6 保护集；A7 故障注入降级（段过滤照常、定义仍可见、guard 照拒）。
- 探针修出并已修的真缺陷：① 自有层名集缓存在"gate 后立即注册 + 立即首步组装"时序下返回陈旧空集 ⇒ 去缓存；② 原型包装闭包直接捕获首个模块实例的过滤函数 ⇒ 改为经 state 间接调用。

### 首轮多模型复核（上线前质量门）与修复
5 路异构盲审 + 聚合（`moa_analyze`，产物 `moa-runs/dsh-20261126_161324`）。结论"方向正确、不具备直接上线条件"，逐条对照源码分诊后**上线前必修项全部修复并各加探针**：
- **包装生命周期**：自检失败回滚（拆回本次安装 / 复用场景把 state 绑定还给上一实例）；判据改为"包装真的被走到"（区分"包装无效"与"自检入参不兼容"）；面板读取/agent 创建时存活探测（被顶替即重装 + `context-wrap-lost` 台账）；插件卸载经 effect 还原原型；apply 时 tools 未就绪改为节流重试而非永久降级。
- **静默失效点**：`ownLayerOf` 不再吞异常（节流告警 + `context-verify-error`）；包装内层 catch 留痕；`context-filter-error` 告警与台账同节流；核验失败时执行侧 **fail-closed**（保守拒绝）。
- **派生不连累 restrict**：`applyContextRule` 自身异常 ⇒ 空规则 + `context-rule-error`，同路径的工具负面名单照常落地（此前一抛错整段 deny 不落地，相对 0.16.15 是安全回退）。
- **deferred 缺口**：名单点名、晚于裁剪才注册进继承层的名字，guard 在执行侧补拒（`deferred-late-registered`）。
- **作废声明**改写为"这一段不再适用、其余指令不受影响继续有效"，段名转义限长；空段 / 上游已作废的段跳过（不把 prompt-slim 的同名空段"非空化"）。
- **配置反馈**：畸形前缀条目 `context-name-invalid`；名单点名但本进程从未观测 `context-rule-unobserved`；保护集名字漂移 `protected-name-drift`。
- 纵深防御：`mcp__` / FORCED / dtg 自补挂件在定义过滤与 guard 两侧再挡一次。
- **A1 口径收窄**为"模型可见载荷逐字节等价 + 已知副作用清单"（原型包装与启动自检调用、运行时清单采集、新增日志与降级面）。
- **部署形态订正**：dtg 在生产是源仓直跑（`profiles/web/node_modules/dsh-depth-tool-gate` 软链到本仓，sync 无映射）⇒ 上线 = 提交 + 重启，不经 `sync.ps1`。
- 未采纳 / 留待后续：真实宿主 depth>0、prompt-slim 并存、压缩重建、缓存表现仍未实测（见 `docs/roadmap.md` R9，README §11 标「已知未验证」）。

### 第二轮复审与修复（上线前质量门）
5 路有效盲审 + 聚合（`moa_analyze`，产物 `moa-runs/dsh-20261126_165351`；第 6 路失败无输出）。结论「修复某几条后上线」，必修项全部修复并各加探针：
- **自检判据真正落地**：计数移到包装入口（与 `original` 的成败解耦）。上一轮把计数放在过滤函数里，宿主 `definitions(undefined, undefined)` 抛错时过滤函数根本不执行，仍会误降级（与处置声明直接矛盾；沙箱实测真实宿主该调用返回数组，故生产不会触发）。探针 R 组 + 变异 M12。
- **派生异常改保守回退**：不再回退成空规则（会让自有层负面名单整链放行），改为不带前缀的非豁免工具名全部进 `deferred`（guard 在执行侧核验后拒），规则带 `fallback:true`。探针 Q 组。
- **deferred 放行出口封闭**：定位不到调用方 agent / 核验失败 / 二次 `view()` 抛错一律保守拒绝；只有「核验通过且既非自有层、此刻也不可见（真缺名）」才不处置。`probe-ondemand-guard` G17 改判 + G17b / G17c + 变异 G25。
- **包装所有权仲裁**：原型包装是单槽，两个存活实例会互相重绑拉锯 —— 后到的实例发现包装由存活实例持有时不抢占、如实降级，对方卸载后由懒装接管。探针 S 组 + 变异 M13。宿主是否保证插件单活实例仍未证实（见「未实测」）。
- **含冒号的非规范条目不再被移出工具通道**：只有小写 `section:` / `context:` 开头才算前缀名；`Section:foo`、`vendor:tool`、漏写前缀的裸保护名照旧按工具名走原通道（与 0.16.15 一致），另记 `context-name-suspicious`（只提示）。
- **存活探测不留窗口**：面板读取与 agent 创建时每次都探测（原来 30s 节流窗口内直接返回缓存的 `ok`），只有重装动作节流。探针 P 组。
- **保护名漂移对账**：按不同 agent 数（≥3）触发而非组装次数，之后每来一个新 agent 复核一次，同一份缺席名单只报一次。
- **未观测反馈**：段只跟段比、上下文只跟上下文比；新增「曾观测名集」不受运行时清单上限淘汰影响（否则被淘汰的名字会被误报成从未观测）；已观测过至少一个段/上下文之后才报。探针 M 组 + 变异 M14。
- 低严重度项：`lastAssembly` 异常路径不再把未实施的处置记成已实施；重装成功后清理自己写的 DEGRADED 段；`wrapCalls` 改为累计值；面板快照的 note 写明「两个视角只看全局两张名单、自有层清单是跨 agent 并集」。
- **探针自身加固**：变异通道的锚点失配不再冒充「断言转红」（算失败）；变异体语法坏了（加载即抛 SyntaxError）同样不算转红。

### 第三轮复审与修复（上线前质量门）
4 路有效盲审 + 聚合（`moa_analyze`，产物 `moa-runs/dsh-20261126_181207`；另 2 路失败无输出）。结论「修复某几条后上线」，同时确认第二轮的第 3 / 5 / 7 / 10 / 11 / 12 项「经逐行源码核实确已修好」。必修项全部修复并各加探针：
- **composed 异常不拆作用域**：`gateComposed` 在挂上 guard 之后抛错会落回常规裁剪再建一个作用域 —— 原实现不拆掉本次建的作用域，同一 agent 留着一个永不卸载的旧 guard（持 composed 口径的规则），与新 guard 叠成双 guard、下发侧与执行侧规则分叉。已修：catch 里先从 SCOPES 摘除再 `dispose`（连带 guard 与补挂件）。探针 T1 / T1b；变异 M15。
- **漂移对账的计数**：声明是「不同 agent 数 ≥3」，实现却按 (agentId, 装配轮次) 计数（`agent/disposed` 会删 `_ownSeen`，同一 agentId 重建就重复计数）。已修：只增不删的 `_driftAgents: Set<agentId>`。探针 T3；变异 M18。
- **`explain_gate` 的未观测名单**：原样输出派生时的快照 —— 名单点名的段之后出现并被实际作废，仍报「尚未出现」。已修：`unobservedOf(rule)` 读时现算，派生 / 面板 / explain 三处共用。探针 T4；变异 M19。
- **让渡与降级分开表达**：所有权仲裁让渡时原先走同一个 catch ⇒ 给健康系统写 fatal 台账与 DEGRADED 文件、每过 30s 重试再追加。已修：`yieldDefinitionsWrap` —— warn 级 `context-gate-held`、按原因去重、不写 DEGRADED；`wrap` 仍为 `failed`（面板降级条照常）；让渡不计入重装节流，对方一卸载、下一次读取即接管。存活探测失败的 console 告警加 60s 节流（台账每次都记）。探针 S1 / S1a–S1c / S3 / S4；变异 M13 / M16。
- **论证更正**：「guard policy 持 rule 的 Set 引用」本身不产生新鲜度（rule 每次整对象替换、Set 从不原地改）；同源的真正依据是「重裁时先 dispose 旧作用域（连带旧 guard）再重裁」，由源码结构断言 T2 / 变异 M17 守护。
- **证据补齐**：MoA 源码抽取补上 filter 赋值点 / `_alive` 置位点 / `markDtgRegistered` / `recordOwnToolsInventory` / `inventoryBump` / preset 重裁路径 / gateComposed 的建立与拆除 / explain 构造 / agent 生命周期监听整块（撤回「missing=none」的旧说法，缺失项由脚本如实打印）。
- **登记为已知局限、不改代码**：插件热重载（不重启进程）后，已存活 agent 的上下文规则与工具裁剪都要等下一次 `agent/created` 才恢复 —— 与 restrict / guard 的既有行为一致；生产的常规生效路径是进程重启（会话恢复时 agent 重新物化并触发 `agent/created`，沙箱 A3 实测）。
- **发布口径**：回归集 60/61，唯一红项 `verify-track` 是生产配置的 router allow 清单多出 `cordis_inspect`，与本版无关、独立跟踪 —— 不得称「回归全绿」。

### 第四轮复审与修复（上线前质量门）
4 路有效盲审 + 聚合（`moa_analyze`，产物 `moa-runs/dsh-20261126_184018`；另 2 路失败无输出）。确认第三轮四条必修「①②③真修好、④半修好」，主链路与前三轮修复无功能性断裂；新发现均不涉执法正确性，结论「修复某几条后上线」。必修项全部修复并各加探针：
- **`explain_gate` 渲染层的未观测告警被跨类型二次过滤**：数据层已读时现算，但渲染时又用「名字在最近一次组装的段 + 上下文里出现过」整条抑制 —— 段名命中会掩盖同名上下文未观测（真值入口假阴性）。已删掉这层多余的二次过滤。探针 T5 / T5a / T5b；变异 M21。
- **面板分不出「让渡」与「降级」**：两者都是 `wrap=failed`，面板一律说成「自检失败」并指引「会自动重试」—— 让渡路径根本没执行自检，且对方存活期间重试必然不成功。已加机器可判别字段 `wrapKind`（`"degraded"` = 故障 / `"held"` = 让渡；`status().context_gate` 与 `snapshot().contextGate` 都带），面板文案与指引按它分流，README 补让渡说明。探针 S1d / I1；变异 M20。
- **同一模块实例「卸载后再 apply」时定义隐藏落空**：过滤函数只在模块顶层赋值一次，卸载时被置空，二次 apply 不再执行那一行 ⇒ 自检通过（计数在包装入口）而过滤函数为 null。已在每次安装成功时重挂。探针 U0 / U1；变异 M22。
- **留痕补齐**：composed 异常退回常规裁剪记 `composed-fallback`（此前子代的面从 keep-only 变成常规 deny 却没有任何事件）；定义包装从不可用恢复为可用记 `context-gate-restored`。探针 T1c / S3a。
- **DEGRADED 文件毛边**：同一原因只留一块（持续降级时每 30s 重试不再按次追加）；让渡时清掉此前留下的降级标记（文件与实际状态一致）。这两处未配探针（需伪造 30s 节流时钟），以代码审读为准。
- **审查材料自身的教训**：`moa_analyze` 的材料在 60000 字符处截断 —— 上一轮材料 110 KB，后半（gateComposed / gateAgent / 重裁 / explain 构造 / 面板段）未送达，只有两路靠直接读仓补齐；下一轮材料须压到截断线以内。
- 未处置 / 留给用户裁决：composed 异常退回常规裁剪时子代的面会变宽（keep-only 面 → 常规 deny 面，是 0.13.x 起的兜底语义，现已留痕）；灰度范围；软撤回强制力；`_probe/` 遗留脚本的处置。

### 第五轮复审与修复（上线前质量门）
4 路有效盲审 + 聚合（`moa-runs/dsh-20261126_185828`）。确认第四轮 ①③「真修好」；新发现三项均不涉执法正确性，已全部修复并各加探针：
- **面板「上下文治理」区未按 `wrapKind` 分流**（第 5 个只看 `wrap` 的渲染点）：折叠标题上的徽标与展开后的说明块仍把让渡说成「自检未通过 ⇒ 降级」「会自动重试重装」，与同页 status 条自相矛盾。已按 `wrapKind` 分流。上一轮材料只附送了 status 条、没附送这个渲染函数，所以它没进入自检视野 —— 本轮起材料附送整块。
- **工具注册撤销是空操作**（0.16.x 起的既有缺陷）：宿主 `tools.register()` 返回的是 disposer **函数**（dsh-tools 0.2.3-alpha.2 真宿主实证：`typeof reg === "function"`），dtg 5 处写 `reg?.dispose?.()` 对函数是空操作 ⇒ 插件卸载后 5 个工具（explain_gate / describe_tools / list_agent_presets / dispatch_composed 等）残留在全局层仍可调（而裁剪与预挂已停），再次 apply 时同名注册一律 already registered。已统一为 `disposeRegistration(reg)`（函数直接调；兼容带 dispose 的对象）。**行为变化**：禁用 / 卸载插件后其注册的工具随之撤销（此前残留可调）。探针 U2 / U3；变异 M23。
- **DEGRADED 降级标记跨实例清抹**：按短语整块删、不带实例标识 ⇒ 任一实例安装成功或让渡都会删掉对方仍然有效的降级块。已改为：块头带实例标识、清理只删自己的块（旧格式块一并清）、同实例同因只留一块（重试不按次追加）。探针 J0–J4；变异 M24。
- 另：`explain_gate` 渲染门槛要求规则非空 ⇒ 没有上下文规则的 agent 即便包装不可用也看不到提示行 —— 已补空规则壳只渲染 ⚠ 那一行（I4 / M25）；ownTools 行在让渡态的文案改为「定义隐藏不可用： 降级或让渡」。

### 第六轮复审与修复（上线前质量门）
4 路有效盲审 + 聚合（`moa-runs/dsh-20261126_192003`）。确认第五轮三项「总体修好」：面板消费 `wrap` 的渲染点穷举只有 2 处且均已分流；`disposeRegistration` 5 处调用点全部改用；DEGRADED 在同进程活实例场景下符合声明。新发现两项（均为诊断 / 运维可见性，不影响 guard 强制力与治理生效路径），已修复并各加探针：
- **DEGRADED 缺退役 / 进程代际清理**：实例卸载不清自己的块，且实例 id 每次模块求值随机 ⇒ 降级后经进程重启（生产的常规生效路径）换新实例，旧块永远无人认领，文件与 status / 面板的 ok 态长期相悖（永久假阳性）。已修：卸载 effect 带走自己的块；块头同时带**进程代际**（同一 Node 进程内所有模块实例共用）与实例标识，新代际的实例认领并清掉旧代际的块，同进程内别的存活实例的块保留。探针 J5 / J6；变异 M26 / M27。
- **`explain_gate` 自有层归因是第 6 个只看 `wrap` 的渲染点**：让渡态被写成「自有层治理降级」，且 `state` 写死 `hidden` 自相矛盾。已改三分支（ok / held / 降级）。探针 S2b；变异 M28。
- 低风险尾巴（登记，未改）：DEGRADED 文件「读 → 过滤 → 整文件重写」与另一处 peer 未就绪写者的整文件覆盖之间存在并发覆盖竞态（启动早期才可能同时发生；status / 台账 / 面板不受影响）；面板里「处置 = 定义不可见且调用被拒」是无条件静态说明，与降级 / 让渡态并列时口径不精确。
- 收敛说明：第六轮之后不再追加全量复审 —— 六轮累计确认主链路（段作废 / 上下文过滤 / 定义隐藏 + guard 拒调 / 保护集）无功能性断裂，第六轮两项修复影响面限于诊断输出且各有变异探针自证；未经第七轮复核这一点如实记录。

### 生产上线与 canary（2026-11-26 北京）
- **提交**：仓 `8f0a97e`（19:36）。dtg 为源仓直跑 ⇒ 提交 + 重启即生效，不经 `sync.ps1`。
- **生产已在跑 0.17.0**：19:30:10 新进程加载（日志：`宿主版本 0.17.0` / `definitions 已包装(prototype), 自检通过` / `assemble 过滤器已挂`；`web-run.err.log` 无 dtg 错误）。这次重启早于提交：当时源文件比提交**多一行无害的未用常量**（回归中途中止时 `probe-a17` 留下的变异行，19:35 已清除；见 roadmap R10）⇒ 需再重启一次让生产与提交逐字一致。
- **canary（实测）**：本会话 `explain_gate` 正常（可见 110/133，无「上下文治理」段 = 无规则且包装 ok）；真实子代理 `explain_gate` 正常（可见 69/124），`cua_run_code` 对其可见（本版不预置规则，符合预期），`describe_tools(explain_gate)` 正常；`provenance_audit` 最近 6 条组装（含子代）里 7 个保护名全部出现，`computer-use:dsh-cua` 12728 字节。
- **canary 发现的待办**：子代理 `explain_gate` 会多出一段「待核验」（生产默认 `baseline_deny` 下的主会话职权工具对子代理进了 deferred；无误伤，属渲染降噪）⇒ roadmap R11。
- **canary 发现并修复（面板模块加载失败）**：用户报告插件管理页提示「本页面的插件未能完成同步…could not load "dsh-depth-tool-gate"…loaded without registering」。根因（vm 同上下文连跑两次复现）：`client.js` 自 v0.16.8 起在**经典脚本顶层**声明 `const CLIENT_VERSION`，同一页面第二次执行（插件管理页「同步本页面」/ 热重载）即重复声明 ⇒ 整个脚本不执行 ⇒ 不注册。把声明移进 factory；`probe-panel-version` 新增 V6（顶层无 const/let/class 且连跑两次都注册）与变异 M5。生产验证留待重启后：面板同步不再报该错。
- **重启对齐后的复核（实测, 2026-11-26 20:03 北京）**：用户 20:01:58 手动重启（20:02:02 网关监听），新进程加载 `宿主版本 0.17.0` / `definitions 已包装(prototype), 自检通过` / `assemble 过滤器已挂`；`web-run.err.log` 无 dtg 错误；源仓 `host.v2.mjs`（sha256 前缀 04f8958d）与 `client.js`（e55f4852）均与提交 `828e786` 逐字一致；无 DEGRADED 文件（降级块随上个进程的实例带走，未留永久假阳性）。canary：本会话 `explain_gate` 正常（110/133，无「上下文治理」段）；生产下发的 `client.js`（rev 428926bce161，168020 字节）与源仓一致、无顶层声明、同一上下文连跑两次均注册。**未验**：浏览器里插件管理页「同步本页面」是否仍报 `loaded without registering`（内容侧已消除；若仍报请贴原文）。
- 未处置 / 留给用户裁决：宿主是否保证插件单活实例；部署里是否存在带冒号的非 MCP 工具名；灰度范围；段作废的软撤回强制力是否满足要求。

### 未实测（如实）
- 宿主是否保证同一插件只有单活实例 / 串行重载（决定「所有权仲裁」是兜底还是常态路径）；已加仲裁（让渡）兜底，双实例场景只由源码级探针 S 组覆盖。
- 插件热重载（不重启进程）后已存活 agent 的规则与裁剪要等下一次 `agent/created` 才恢复（见「第三轮复审与修复」）—— 与工具裁剪的既有行为一致，未实测宿主的重载时序。
- 真实宿主里 depth>0 子代理的作废行为（gateAgent 路径由源码级探针 G 组以真 ToolsService/作用域覆盖；上线后以真实子代理的 `explain_gate` 验无回归与自有层盘点）。
- 与 `prompt-slim`（子代 preset 作用域注册同名空段）/ `compactplus` 并存、提示缓存表现、压缩重建路径（`needsRebuild`）—— 设计上作废形态对重建也成立（`rebuildSystemPrompt` 含已提交的 retired 段），属推断。

## v0.16.15+未发布修复 (2026-11-25) —— dispatch_composed 派单全瘫修复 + 官方 MCP 加载管控调研入档

> **版本号不推（用户裁定 2026-11-25）**：本批修复与同日文档更新都不单独发版；用户判断后续可能要把相关 commit 合并到 0.17 一并发，在此之前不推版本号，`package.json` 保持 0.16.15 不动。本条是 0.16.15 之后、下一个版本号之前的在仓改动集合（本条文档更新只改 `docs/` 与本文件，`host.v2.mjs` 零改动）。

### 现象(生产实测, 2026-11-25)
- alpha.2 上 `dispatch_composed` **任何形态**(批量 `tasks[]` / 单任务)均返回「spawn 失败: Cannot read properties of undefined (reading 'id')」, 子代理一个都没起来。其余裁剪功能(explain_gate / describe_tools / lock)不受影响。

### 根因(源码 + 真闭包 A/B 双证)
- 与 moa 同款坑(versions.md 根仓 2026-11-24 条 / 卷宗 `moa-dual-shape-anchor.md`): 宿主 `dsh-subagent` 的 `startActivation` 在 rc.1→rc.5 之间把参数从嵌套 `spec.request.*` 改成顶层扁平 `spec.*`(官方随包指南「subagent-activation-options」: 嵌套 request 字段已移除; alpha.2 全文件 `spec.request` 命中 0)。
- `executeComposed` 的派发点仍只传嵌套 ⇒ alpha.2 在 `startActivation:3068` 读 `spec.parent.id` 时 parent 为 undefined ⇒ 抛上述 TypeError。
- **升级影响矩阵漏登此调用点**: `PLUGIN-IMPACT.md` 只登记了 moa 与 tool-subagent fork 两处, dtg 的 composed 派单未进矩阵 ⇒ 升级当晚的 13/13 必改清单不含它。全仓扫描在役代码嵌套调用仅此一处(其余命中均在 archives/._backup/scripts 桩)。
- 真闭包 A/B(直接调 alpha.2 真实 `SubagentRuntime.prototype.startActivation`, 桩 manager/provider): 旧嵌套 → `TypeError: Cannot read properties of undefined (reading 'id')`(与生产报错逐字一致); 新双形状 → RESOLVED, provider 层收到 prompt/parent/agentPreset/maxDepth 四键齐全。

### 修法
- 派发点改为双形状 `{ provider, childId, label, delivery, signal, request, ...request }`, 与 `moa/host.mjs` 的 `startSubagentCompat` 同款; `request` 键写在展开之前。

### 验证
- `node --check` 通过。
- `scripts/probe-composed-batch.mjs` 新增 4 条形状断言(⑱ 扁平 parent 在顶层 / ⑲ 扁平 prompt 与嵌套同值 / ⑳ agentPreset=dtg-shell 且 maxDepth=父depth+1 / ㉑ 四键扁平与嵌套逐键相等): 18 → **22 pass / 0 fail**。⚠ 该探针的假 `subagents` 来者不拒, 只能证明「原语义未退化 + 形状断言成立」; 真宿主行为靠上面的真闭包 A/B。
- 全套 `scripts/probe-*.mjs` 53 个: 52 过, 1 红 = `probe-router-v145`(⑥a 生产台账取证: mode=allow 位置), **基线(HEAD)同红**, 与本修复无关(当时待核对；后续定位为 11-17 `aigen-deep` 合法主会话正面清单使旧判据过期，见本节末「⑥a 历史窗口修正」)。
- 沙箱 A(3081, DEV 直挂源仓): dtg 加载零报错, `dispatch_composed 工具已注册`, stderr 无 failed to import / TypeError。
- ⚠ `scripts/probe-p0-prodlock.mjs` 每次运行会用当前生产 lock **重写** `scripts/golden/p0-canary-expect.json`(本次被改为 seen 150/preset 281), 属探针副作用, 不随本修复提交。

### 影响面与回滚
- 单一函数 `executeComposed` 的派发点; 四个 dtg 工具注册、lock、裁剪逻辑零改动。
- dtg 为 symlink 直跑(profiles/web/node_modules → 源仓), 改仓内文件即改线上文件, 但生产进程内存里仍是旧模块 ⇒ **需重启 DSH 生效**。
- 回滚: `git checkout <本条 commit>^ -- depth-tool-gate/host.v2.mjs depth-tool-gate/scripts/probe-composed-batch.mjs` → 重启。

### 同日追加：官方「MCP 加载管控」调研入档（纯文档，2026-11-25 下午）
- **结论**：官方无同名单一功能、无逐 server 工具允许/禁用清单；相关能力 = `dsh-mcp-client` 的 `toolLoading`（默认 `eager`）+ `dsh-mcp-manager`/`mcp-account`（出厂行，本机 active）+ `dsh-tools` 的 `restrict()`/`guard()`。
- **与本插件的关系（调研当时）**：`eager` 档完全适配（本机 27 行全为此档）；**`on-demand` 档有缺口** —— 被加载工具注册到 agent own 层，`restrict()` 无效，当时本插件无 guard 通道。本机 `toolLoading` 0 处、锁文件无 `load_tools` ⇒ 缺口当时未触发。证据级别：源码静态 + 本机配置/锁文件实测；当时尚未做运行实测（同日下午已补齐，见下节）。
- **文档落点**：`docs/preset-policy.md`（事实 M13、边界节新增一条）、`docs/roadmap.md`（新增 R8 执行 guard 通道）、`docs/compatibility.md`（新增「官方 MCP 加载管控与本插件」节 + 升级纪律补充 `grep -c toolLoading`）。
- **当时的处理建议**：无需立即更新；若启用 `on-demand` 须先落地 R8。**随后用户裁定「这个缺口需要堵上」，同日下午已完成实现，见下节。**

### 同日续：R8 执行 guard 通道落地（用户裁定堵缺口，host 改动）
- **实现**：新增 `ondemandGuardDecision`（只管 `mcp__` 名；deny 命中拒 / allow 面外拒 / 非 MCP 与无策略放行）与 `attachOndemandGuard`（在 agent scoped ctx 上调 `tools.guard()`，随 scope dispose 自动卸载）。四条路径同源接入：`gateMain` deny/allow、`gateComposed`、`gateAgent` 常规、`preset_deny` 早退分支；名单均为未过滤版，覆盖「裁剪时还没注册」的 on-demand 件。
- **可观测**：裁剪台账新增 `ondemandGuard`，拒绝记 `ondemand-guard-denied`；`explain_gate` 新增 `guardBlocked` / `guardAllowed` / `guardPolicy` 独立维度，**可见但被拒不计入「裁 N 件」**。
- **探针**：`probe-ondemand-guard.mjs` 35/0（真 `dsh-tools` + 真 `executeToolBatch` 管线 + 从磁盘源码真调生产判定函数 + 变异对照）；`probe-explain-render-full.mjs` 14/0（新增 guard 渲染三维断言）；全套 53 过 1 红，唯一红为 `probe-router-v145` ⑥a 既有基线（HEAD 导出副本同红）；`smoke-readme-facts` 143/0。
- **真 on-demand 沙箱端到端**：真实 stdio MCP server（`echo_ok` / `secret_export`）+ `toolLoading:on-demand` + 真 `agents.create()`（不调 prompt）+ 真 `load_tools` + 真执行管线。证据：`deny=0 缺名=1`（restrict 没裁到）；加载后 `visible=true` 而 `restrictable=false`；名单内调用 `isError` 带 guard 理由，名单外真实执行；`explain_gate` 实报 ⛔/✔ 两维。结果 `<local-path>` `ok=true`（2026-11-25 17:20 北京）。
- **实现期回归与修复**：①`wanted` 块级 const 被块外引用导致 deny 模式 `ReferenceError`，提升为函数级 `let`；②两个面板探针的源码文本断言随声明形态放宽；③render 补丁一度吞掉 `const tail`，由 `probe-explain-render-full` 抓出并补回。最终全套回到上述基线。
- **影响面与回滚**：`host.v2.mjs`、`scripts/probe-{ondemand-guard,explain-render-full,panel-v143,panel-v144}.mjs` 与同日文档；版本号保持 0.16.15。回滚：`git checkout <本条 commit>^ -- depth-tool-gate` → 重启。
- **生产功能 canary 与正式重启（全过）**：①2026-11-25 17:39:56 北京，旧 pid 36980 热重载 dtg，晚于最终 `host.v2.mjs` mtime 与 commit 0b49911；`dispatch_composed` 实派 `dc-ad5728c4` 返回 OK，台账 `ondemandGuard:"allow"`。②用户于 **21:18:11 北京**自行重启，新 pid **8968**；goal 自动恢复。重启后 10 个 depth0 主会话裁剪记录**全部**带 `ondemandGuard:"deny"`（缺失 0，含本会话），`explain_gate` 无回归；composed 实派 `dc-5196f058` 返回 OK、`ondemandGuard:"allow"`。当前进程 `主会话裁剪异常` / `wanted is not defined` / `explainOndemandGuard 失败` / `ReferenceError` / 非 disposed `TypeError` 均为 0；safe-mode `l1`、`halted=null`、disabledRows 空。既有 `agent/disposed listener threw` 与其他插件告警不属本批。⇒ 既有会话统一重裁已确认，R8 收口。

### 同晚追加：probe-router-v145 ⑥a 历史窗口修正（纯探针与参数台账）
- **根因**：⑥a 初版把**全历史** `mode=allow` 恒限定为 `depth0+cordis-router`。v0.16.14（2026-11-17）新增 `main_preset_allow[aigen-deep]` 后，生产台账出现 3 条合法 `aigen-deep` allow；它们不是 role-brief 自治理复活，旧断言因此持续误红。
- **修法**：本条回归定位为 v0.14.5 的历史旁证，新增命名常量 `V145_EVIDENCE_END=2026-11-14T00:00:00.000Z`，只分析修复发布前后的固定窗口；不用当前配置解释全历史台账，避免以后删除合法正面清单时再误红。窗口内注入域会话 allow 的变异仍必须转红。
- **验证**：`probe-router-v145` **35/0**；全套功能探针 53 支通过。`probe-line-endings` 仍按设计对工作树 CRLF 报诊断红，其输出明确「不纳入全绿 sweep」，不计入功能回归。
- **影响面**：仅 `scripts/probe-router-v145.mjs` 与 `docs/parameters.md`；host/client 零改动，无需重启，版本号继续保持 0.16.15。

★ **推进纪律（用户裁定 2026-11-16 21:2x）**：发布节奏由**用户**掌握（账户 2FA ⇒
agent 侧无法代发 npm）⇒ 推版本号前先问「这一版要不要发 npm」，
**不要**因为「GitHub Release 已上传」就默认它该上 npm。
★ 本轮教训: 2026-11-16 21:1x 我连推 0.16.7 与 0.16.8 两个 tag，而 0.16.7 从未上过 npm
  ⇒ 序列过频、且给用户留了两个要决定发不发的口子。⇒ 以后**先问再推**。

## v0.16.15 (2026-11-18) —— agent 调整模式指导文件 + 发现路径接入

> 纯文档新增（host/client 逻辑零改动；client.js 仅版本镜像 0.16.14→0.16.15）⇒ 文档不参与运行时、无需重启；npm 包随 files 清单带上该指南。

### 用户诉求
> 「能否在相关的调整模式中，给一个agent用于指导的文件?将这个文件做好后，就推送版本，然后我手动推送npm。」

### 改动
- **新增 docs/adjustment-guide.md**（操作向导，与 agent-faq 机制问答互补，不复述）：①动手前三硬约束（热读仅新 agent / keep-only 名单即全部 main_deny 不叠加 / 先备份 fail-loud）②意图→通道决策树 ③四语义通道（keep-only·豁免·deny 叠加·访问控制；preset_allow 双语义回落、子代无 keep-only）④取值与边界（resolveMainAllow 回落链、preset_rules.allow 优先级、面=allow∩known∖rules.deny、**空名单 [] 口径出入如实标注**：resolveMainAllow 不回落但 gateMain applicable=0 不施加 restrict ⇒ 与面板「[]=裁全部」提示不一致，源码事实+推断未单独探针实证）⑤生效时点（热读仅新 agent、首轮锁定 preset、重启冷会话 guard 只自动 resume armed-goal、须区分新建 vs 现有锁定）⑥安全调整流程（备份→brace 定位 fail-loud→断言其余键全等→复核→验证）⑦验证对账（explain_gate/audit/canary 指纹变跳过/previewFace）⑧常见误操作教训。源码引用用**函数名不用行号**（防漂移）。
- **发现路径**：package.json files 加 docs/adjustment-guide.md；README.md / README.zh.md 文档表各加一行；agent-faq.md 顶部加交叉引用。
- **版本镜像同步 0.16.15**：package.json / client.js / README×2（Current version + caret）/ panel-guide 标题。

### 验证
- scripts/smoke-readme-facts.mjs 文档事实闸（版本一致性）。
- 内容准确性基于本会话源码核实（gateMain/resolveMainAllow/readConfig/preset_deny）+ 重启实测（冷会话 resume 选择性，2026-11-17 23:38）。

### 发布
- **已发**（用户手动 npm，2026-11-18 01:03 北京）。导出 release-export.mjs（DTG_PUBLISH_REPO_URL=https://github.com/DDL095/dsh-depth-tool-gate）→ release-out → npm pack → 发布仓 tgz → GitHub Release（tag v0.16.15，资产名 dsh-depth-tool-gate-0.16.15.tgz，isDraft=false）→ 用户 npm publish。发布后 G2 三方对账 ALL PASS（21 pass / 0 fail，2026-11-18 北京）：本地/npm/GitHub 三方 sha256 全同、36 件逐文件内容一致、npm tarball 直连 HTTP 200。包内本台账为打包时快照（npm 列当时标待发），living 台账以源仓为准——设计内时间差，不重打包不重传资产。

## v0.16.14 (2026-11-17) —— 会话中途切 preset 重裁工具面 + aigen-deep 主会话生图

> host 改动 ⇒ 需重启 DSH 生效(dtg 为 symlink, 任何重启即加载最新源)；config(main_preset_allow[aigen-deep]) 下次裁剪即生效, 无需重启。

### 用户报告原文
> 「我感觉还是有bug，这个会话文生图不起效，session-<id>，还是其派出的文生图不起效」

### 根因（源码 + 落盘日志双证）
- DSH 手选 preset 只 append `agent-preset/selected` 事件并更新 **Session projection**(registry:42 明示"读 projection 不读 header"), **不改 header.agentPreset** ⇒ header 冻结在创建值。
- dtg 旧版只在 `agent/created` 裁剪, gateMain/explain_gate 读 header.agentPreset ⇒ 无切 preset 重裁监听 ⇒ 工具面与归因都停在创建 preset(实测 session-<id>: cordis-deep 创建后 5s 手选 aigen-deep, 生成四件仍被裁, explain_gate 归因 main_deny/cordis-deep)。
- 图像六件在 main_deny + baseline_deny；aigen-deep 子代侧 preset_allow 已豁免(子代理可生图), 但**主会话侧无 main_preset_allow** ⇒ depth0/平级会话被 main_deny 裁。

### 改动
- **currentPreset(agent)**：优先读宿主 `agentPresets.presetForSession(session)` projection(同步、随会话日志重建 ⇒ 重启 resume 后仍是最新选择), 回落 header.agentPreset。
- **gateMain(agent, presetOverride)**：preset 取值 = override ?? currentPreset(agent)；初裁与重裁共用同一取值链。
- **agent-preset/selected 重裁监听**：定位该 session 的 depth0 主 agent → dispose 旧 dtg scope(tools.restrict 是**追加/交集**语义, 不 dispose 旧 deny 永不解除) → 以新 preset 重裁。仅 depth0(子代出生即裁)；fail-safe 绝不抛(串行事件)；peer 未就绪保留旧面不重裁(避免 fail-open)。台账 ev=preset-regate。
- **explain_gate 归因读 projection**：切 preset 后归因对齐当前 preset(不再误报创建 preset)。
- **config main_preset_allow[aigen-deep]**：102 件 keep-only(含 generate_image/generate_images/edit_image/find_inspiration/canvas_state/view_canvas 六图像件), 逐字复用 gallery-deep 成熟全量面 ⇒ aigen-deep 主会话直接生图且基础能力不缩。keep-only 语义: 名单即全部, main_deny 不叠加, 未列件被裁(可在面板 mpa 编辑器调整)。

### 探针（实测）
- probe-regate-v01614：真调用(假 ctx 捕获监听器 + 真 dsh-scope), 16 断言全绿 —— A projection 驱动初裁 / B 切换重裁(旧 scope dispose + 图像件面真翻转) / C explain_gate 归因；4 条变异通道(去监听/用 header 替代事件 preset/currentPreset 忽略 projection/去 dispose)各须转红, 判别力自证成立。
- 全套 probe 回归 57/57 绿；沙箱 test profile@3081 实启: 新监听注册行出现 + peer 就绪 + 0 boot 错误。

### 已知局限
- DSH registry.select 在会话**首轮开始后锁定** preset 切换(agent-preset/locked) ⇒ 重裁只覆盖首轮前的手选(与报告场景一致)。
- 已切过 preset 的旧会话(如 session-<id>)其切换事件早已 fired ⇒ 重启后需**重新选一次 aigen-deep** 触发重裁(或新建会话直接选 aigen-deep)。

## v0.16.13 (2026-11-17) —— main_preset_allow 编辑器重work：生效面起点 + 跨开关记忆 + 清空从零

> 纯 client 改动（previewFace 已在 v0.16.12 host 生效）⇒ 刷新浏览器即生效，无需重启。

### 用户报告原文
> 「这个不太好吧?就有无记忆相关设置的机制?开关选择后就会丢失上次选择内容。…现在一下80多个选项我要逐个取消勾选，而不是我勾选上我想要单独开给这个preset的几个工具。就是deny已经很多了，这里我希望是能先读取之前的deny情况，然后给一个当前状态，这样allow就是最后一个内容，与之前的取并集」

### 改动（针对两处真 UX 缺陷）
- **启用起点改「当前生效面」**：原 enableMpa 以运行时全量(~80+ 件全勾)为起点 ⇒ 用户要逐个取消几十件。现改为优先恢复上次记忆, 否则调 previewFace 取该 preset 主会话**当前生效面**(所有 deny 之后仍可见的件)为起点 ⇒ 用户从"现在可见的件"出发, 勾选要额外开放的几件即可(即"当前状态 ∪ 新增"的编辑体验)。previewFace 不可用(旧 host)才回退全量并告警。
- **跨开关记忆**：原 disableMpa 直接 delete 键 ⇒ 重启用丢失选择。现停用把当前选择存 localStorage(浏览器本地, 按角色键), 重新启用优先恢复。
- **清空从零勾选**：新增 clearMpa(置 []), 只想开放少数几件时清空后勾那几件。
- ★ keep-only 语义不变(名单即全部, 不叠加 main_deny)；"生效面起点"只是更好的**编辑起点**, 不改 host 裁剪语义。

### 探针（实测）
- probe-panel-merge-mpa：B2 改「生效面起点」断言 + 新增 B6(记忆写)/B7(记忆读)/B8(清空), 13 断言×2+阴性=27 项全判别力。
- 修复过程探针抓出两处真缺陷: mpaMem TDZ(readMpaMem 定义前调用) + B4 因"空清单"多处出现失判别力 ⇒ 均已修。
- 全套 probe 实测全绿；facts 版本一致。

### 已知局限
- 记忆为**浏览器本地**(localStorage), 不随 config 同步；如需配置级持久记忆需 host 改动(另轮)。

## v0.16.12 (2026-11-17) —— 「生效面预览」只读 Tab + unsplitAllow 撤销拆分接线

> host 改动（previewFace + 网关暴露 previewFace/unsplitAllow）⇒ 需重启 DSH 生效；client 新 Tab 刷新可见（但预览数据需 host 重启）。

### 用户报告原文
> 「目前main_preset_allow，是针对单个工具是吧?那是否能额外有一个页面，显示当前所有逻辑判断完成后，某个preset的主会话/子会话的工具状态?就可以切换，然后相应的UI子会话主会话状态是不可选的，用 √ ×直接标记?就属于是一个总结性的观察内容。」
> （并「继续处理修复」= 上轮遗留的 unsplitAllow）

### 改动
- **生效面预览 Tab(🔍)**：选定 preset，按已保存配置复算所有治理逻辑后的最终工具面，逐件 √/× 双列（主会话=手开 depth0 / 子会话=被派单 subagent），只读不可勾选，悬停看归因。host 新增 `previewFace(preset)` 纯只读仿真，**复用执法权威纯函数**（effectiveDeny/resolveMainAllow/resolvePresetRules/pendingDenyFor），集合组合镜像 gateMain/gateChild，不创建 agent/不 restrict/不写台账。覆盖 deny/keep-only/preset_deny 最小回报面/forced 恒可见/空清单[]/显式 deny/preset-own 各分支。
- **unsplitAllow 接线**：host 早有 unsplitAllow(:2470) 但网关未暴露+client 无入口，而 host:2444/preset-policy.md:497 宣称"面板提供撤销"=文案谎报。本版网关暴露 + Tab👥 加「↺ 撤销拆分」按钮（已显式配 main_preset_allow 的角色可见）⇒ 谎报坐实为真。
- **网关三方求差探针升级**：probe-gateway-op-wiring 现覆盖 13 op（含 previewFace/unsplitAllow），调用点⇄分发器⇄descriptor 全一致。

### 探针（实测）
- 新增 probe-preview-face.mjs（真 Cordis 装载真调 previewFace，8 场景+3 变异=11 项，全判别力）。
- probe-client-render 覆盖 preview Tab（注入样例走 √/× 表分支）。
- probe-panel-guide 补 preview emoji/keyword 锚；全文档 Tab 数 8→9 同步。
- 全套 probe 实测全绿；facts 版本一致。

### 生效说明
- previewFace/unsplitAllow 为 host 侧 ⇒ 需重启 DSH。重启前预览 Tab 显示"host 可能未重启"。

## v0.16.11 (2026-11-17) —— 面板「未裁决」并入「常用件」单一常驻区 + main_preset_allow 逐件勾选 + splitAllow 接线修复

> 纯 client 改动（host.v2.mjs 未动）⇒ 刷新浏览器即生效，无需重启 DSH。

### 用户报告原文
> 「▾ 未裁决工具(运行时快照) 这个能否加入到常用件内?然后常用件内也有勾选，取消后进入未裁决。这样整个流程是较为通顺与稳定的?就工具的进出都是有迹可循的。」
> 「main_preset_allow 我没有看到有相关的豁免的UI啊?是不是没做?」

### 改动
- **A 合并常驻区**：Tab📋 的「未裁决工具」折叠区与「🟢 常用件」常驻区合并为单一「🟢 运行时工具面(常用件 + 未裁决)」常驻区。常用件小节（逐件用途+两层勾选）在上，未裁决小节（来源筛选+两层勾选+解读）在下。取消禁用的件落回本区恒可见，勾选⇒进上方禁用清单 ⇒ 进出有迹可循，不再"消失进折叠块"。discovered 计算式（运行时−已裁决−常用件）逐字未动。
- **B main_preset_allow 逐件勾选**：Tab🧭「主会话按角色禁用」内新增正面清单编辑器（勾选=保留该件）。启用以运行时全量为起点（零缩面），停用=delete 键回回落。mpaActive 用 Array.isArray（[]=显式空清单⇒裁掉全部，host resolveMainAllow pick-first-valid 保真）。警示 keep-only 未勾选一律裁（含核心能力）/名单即全部/不叠加 main_deny。原裸 JSON 保留作高级回退；并修假 summary（无 details 包裹）为 div——那是用户"看不到 UI"的直接原因。
- **C splitAllow client 接线**：v0.16.4 只补 host 侧，client 分发器/descriptor 漏补 ⇒ 「拆分双语义键」按钮自诞生抛"未知 op"。本版补 descriptor（wire 名逐字=preset）+分发器分支（裸标量 arg）。

### 探针（实测）
- 新增 probe-panel-merge-mpa.mjs（10 断言×2+阴性=21 项，全变异有判别力）。
- 新增 probe-gateway-op-wiring.mjs（调用点⇄分发器⇄descriptor 三方求差，源码派生不写死清单，15 项；抓死"修了一半"缺陷族；取数层用 stripCommentsKeepStrings 防恒空假绿）。
- 同步 probe-panel-v144 ①c（snapLine 上方/小节）、probe-panel-layers stop 数组（+🟢 运行时工具面）。
- 全套 50 支 probe 实测全绿；smoke-readme-facts 版本一致性通过。

### 已知待办（另开一轮，需改 host+重启）
- unsplitAllow：host 有（:2470）但网关未暴露+client 无入口；host 注释 :2444 与 docs/preset-policy.md:497 宣称"面板提供撤销"=文案谎报。

## v0.16.10 (2026-11-16) —— 面板分组静默失真 3 天的根因修复 + 三层降级可见化

> 可校验锚: 源仓 commit `85fad47`（本批修复）；发布仓 tag `v0.16.10`。
> ★ 锚只列**已固化**的 commit(不列本文件自身的提交, 否则自引用即过时)。

### 用户报告原文

> 「配置内未分组(34) 为何在子代理这里, 取消禁用后, 就会消失? 我将一个 scout 的工具取消
> 禁用了, 然后就发现在子代理这个页面中消失了。是这里只会留存禁用的么? 详细调研修复一下」

### 调查结论：三个独立缺陷同时在起作用

★ 数字反证(本轮最硬的一条证据)：用户报的「34」**恰好等于**内置回退表的算式 ——
`73 − 39 = 34`（baseline_deny 73 件 − 回退表覆盖 39 件）。而按 host 动态分组算，
该层应是 **0**。⇒ 证明当时面板用的**确实是内置回退表**，而不是动态分组。

⚠ 口径限定（区分实测与推算）：
- 「34」= **用户在生产面板上看到的值**（实测）。
- 「14」= **同一算式对主会话层的推算**（`20 − 6`），**不是**观察到的生产值 ——
  用户只报告了子代理层的 34。此项佐证强度弱于 34。

| # | 缺陷 | 位置 | 后果 |
|---|---|---|---|
| **A** | `gateSvc.snapshot()` 内**裸调** `annotationsInfo()` —— 它只是 gateSvc 的**对象方法**，模块作用域无同名函数 ⇒ ReferenceError | `host.v2.mjs` v0.16.0 引入（11-15 02:21，commit `7934a516`） | 整个 snapshot() 抛错 ⇒ 网关返回 `{ok:false, error:"annotationsInfo is not defined"}` ⇒ 面板 `snap=null` ⇒ **分组静默退化成内置回退表** ⇒ 「➕ 配置内未分组」凭空多出 34 件 ⇒ **静默了整整 3 天** |
| **B** | `pickGroups` 算出了 `fromHost` 标记，注释写着「回落必须**可见**」，但该标记**全文件从无消费点**（grep 只有 4 处命中，全在声明处） | `client.js` | 回退表与动态分组长得**一模一样** ⇒ 用户无从分辨自己看的是哪一套分组 |
| **C** | `setSnap(d && d.ok ? d : null)` 把 `{ok:false, error:"..."}` 的 error 直接**丢弃** | `client.js` | 失败只剩「未裁决面不可用」一句含糊提示，而分组却继续渲染 ⇒ 看起来一切正常 |

### 修复

- **A**：`snapshot()` 内改调 `gateSvc.annotationsInfo()`，并**独立 try 包住** ——
  标注台账这一步再出岔子也不能连累整个快照（快照是面板唯一数据源，一坏则整页失真且用户看不出来）。
- **B**：回退表的组标题**当场标注**「(回退表)」**，note 里写明「运行时自动分组未送达」。
- **C**：新增 `snapErr` 状态保留失败原因，页面顶部渲染**显式降级告警条**
  （含原因文本 + 「兜底组件数因此偏大」的解释 + 刷新重试指引）。
- **兜底组语义补文案**（用户直接困惑点，Tab1 + Tab3 两处）：本组 = 「**配置名单里**、且当前分组覆盖不到的件」。
  取消勾选 ⇒ 该件移出配置名单 ⇒ 从本组消失是**正确**语义，**不是丢失**。

### ★★ 「取消即消失」的**完整因果链**（实算得出 —— 这是用户困惑的完整答案）

★ 本条是本轮最关键的拼合：单看「移出配置名单」或「分组失真」都答不上用户那句话，
**两者耦合起来才是完整解释**。

用户操作的是 **Tab1「已禁用清单(子代理禁用)」里那 34 件兜底组**（实算确认：**不是** Tab3
「子代理按角色」页的兜底区 —— 后者的池子排除 `effectiveDenySet`，取消后本就不在区里）。
完整链条：

1. **分组失真**（缺陷 A+B+C 耦合）：host 侧 `snapshot()` 抛 ReferenceError ⇒ 面板 `snap=null`
   ⇒ 分组静默退化成内置回退表 ⇒ 兜底组把 baseline_deny 里 **34 件**（73 − 39）全收进来。
2. **取消勾选** ⇒ 该件移出 `baseline_deny` 配置名单 ⇒ **从兜底组消失**
   （兜底组只收「配置内的件」⇒ 消失是**正确**语义）。
3. **它本该回到「未裁决工具」区**（可见、可再勾选）—— **但当时 `snap` 是坏的**
   ⇒ 该区整段渲染成「未裁决面不可用」⇒ **没有任何别处显现它**。
4. ⇒ 用户看到的正是「**凭空消失**」。

★ 也就是说：**缺陷 A 既是「34 件凭空多出来」的原因，也是「取消即消失」的最后一环** ——
两个现象**同一个根因**，修好快照后第 ③ 步成立 ⇒ 「移出兜底组 ⇒ 回未裁决区」可见可查。

★ 实算佐证（按 host 侧执法权威 `effectiveDeny = (base ∪ pending) − exempt ∪ extra` 与
client 侧展示口径复算）：**动态分组接管后，Tab1 与 Tab3 的兜底组件数都是 0** ——
即 34 件与用户先前提到的 35 件**全部**是回退表失真的产物，配置本身没问题。

### ★ 为什么 46 套探针全绿也没抓到缺陷 A

**没有任何一支探针真调过 `snapshot()`** —— 既有探针全是静态断言（读源码比对字符串）或
客户端渲染断言 ⇒ 探不到**运行期**的 ReferenceError。

⇒ 新增 `scripts/probe-snapshot-live.mjs`（**真调用**闸）：真 Cordis Context 装载插件 →
取网关实例 → **真调用** `snapshot()` → 断言返回体结构。**23 项断言 / 7 条变异通道全转红**，
含 M1「把 `gateSvc.annotationsInfo()` 改回裸调 ⇒ 还原缺陷 A」。

### ★ 连带修掉的一处探针脆性（本轮第二个真缺陷）

加一个 `useState`（`snapErr`）就让三支探针**大面积假红**（22 项里 14 项转红，且**连变异通道
同时失效**）—— 根因：三支探针各自**硬编码**了一份 React hook 索引表
（`{ data:0, draft:1, ..., lock:6, ... }`）⇒ 新增 hook 后从插入点起全体错位。

★ 这违反本仓铁律「**不写死代码拥有的数字**」—— hook 顺序是**代码拥有**的事实。
⇒ 修法：新增 `probe-kit.deriveHookIndex(clientSrc)`，从源码扫
`const [name, setName] = React.useState(...)` 的**出现顺序**自动派生索引表，
三支探针（`probe-panel-layers` / `probe-client-render` / `probe-panel-version`）共用。

★ 教训：**「探针红了」的第一嫌疑是探针自己（尤其取数层）**——本轮又验证了一次。
这次更狠：假红 14 项 + 变异通道全灭，形态与「产品改坏了」几乎一样。

### 验证

- 新探针 `probe-snapshot-live`：23 pass / 0 fail（7 条变异通道全部按预期打红）
- 全量回归：**47 支探针零红**（含新探针；`probe-regression-set` 53 项自动登记）
- 事实闸 `smoke-readme-facts`：143 pass / 0 fail
- ★ **隔离环境真调用对照**（`probe-snapshot-live` 内，**假 tools 服务 + 隔离 profile**）：
  修前 `snapshot ok? false err= annotationsInfo is not defined`（且 `groups` 为 undefined）；
  修后 `snapshot ok? true` + `groups` 正常下发（6 组，含 3 个 `mcp:<server>` 组）。
  ⚠ **口径限定**：这是**隔离环境**的对照，不是生产进程的实测 ——
  生产侧取活快照需经宿主网关鉴权（本次尝试返回 HTTP 401，未取到）。
  ⇒ **生产生效以重启 DSH 后面板顶栏「宿主 0.16.10」+ 告警条消失为准**，
  而非以本条对照为准。

### 影响面提示

- **host 侧改了 `host.v2.mjs` ⇒ 需重启 DSH 才生效**（client 侧改动刷新浏览器即生效）。
- 用户当前生产配置**无需改动**：34 件兜底组是**显示失真**，不是配置错误 ——
  修好后动态分组接管，baseline_deny / main_deny 的名单本身一直是对的。

## v0.16.9 (2026-11-16) —— 把「版本序列台账」补进发布物 + G2 对账闸的两个真缺陷修复

> 可校验锚: 源仓 commit `7cc38c9`（G2 修复）+ 本节提交；发布仓 tag `v0.16.9`。
> ★ 锚只列**已固化**的 commit(不列本文件自身的提交, 否则自引用即过时)。

### §① 为什么有这一版

**代码与 v0.16.8 完全相同**（client.js 与 0.16.8 逐字节一致）⇒ 本版是**纯文档/工具补齐**。

起因：核实「已发布的 0.16.8 包内缺什么」时发现——**npm 上的 0.16.8 包内 versions.md
少了「版本序列台账」那一节**（该节 21:26 才写，而 0.16.8 的包是 21:21 导出的 ⇒ 没赶上）。

★ 为什么值得补：台账记的正是「**哪些版本有意不发 npm**」——而包用户**看不到**那些版本
（0.16.3 / 0.16.5 / 0.16.7）⇒ 他们最需要知道「这些版本是有意不存在的，不是漏发」。
⇒ 台账在包内比只在仓内**有用**。

### §② 同批修掉 G2 对账闸的两个真缺陷（发布链工具，不在 npm 包内）

确认 0.16.8 上线时，G2 报出三个 sha256 不一致的 FAIL。查证发现两个**真缺陷**，
共同点是「**闸看着绿，但没验到该验的东西**」：

| 缺陷 | 形态 | 修法 |
|---|---|---|
| **下载不校验是不是 tarball** | `curl -sL` 把 **404 错误 JSON**（21 字节 `{"error":"Not found"}`）也原样存成文件，`existsSync` 为真 ⇒ 它的哈希被当成「npm 线上包」的哈希去比 ⇒ 报出三个**含义完全错误**的 FAIL（看着像「字节不一致」，实际是「**根本没下到包**」） | ①记 HTTP 状态码 ②校验 **gzip 魔数**（0x1f 0x8b）；不合格 ⇒ 明确报「下载到的不是 tarball(HTTP xxx / 魔数 xx)」，让读闸的人一眼看出是「未就绪」还是「真不一致」 |
| **内容对账只验了本地**（更严重） | 原实现解包的是 `localTgz`（本地 pack 产物），与本地导出物比 ⇒ **恒一致** ⇒ npm 上那个包的**内容从未被内容级验证过**（只验了字节哈希 + `dist.shasum` 自洽）⇒ 那三条 PASS 看着漂亮，实际验的是「本地 tarball vs 本地导出物」，**与 npm 无关** | 内容对账改**三方**（本地 / npm / GitHub），各自解包后与导出物逐文件比对 ⇒ npm 侧内容获得独立的内容级验证 |

★ **通用教训（已写进脚本注释与新探针）**：**闸的「绿灯」必须对应被验对象**。
对账类闸要问一句：「我解包的是**哪一侧**的文件?」

### §③ 新增 scripts/probe-reconcile-guard.mjs（15 项 / 7 条变异全部转红）

| 断言 | 内容 |
|---|---|
| R1 | 下载必须记 HTTP 状态码 |
| R2 | 下载必须校验 **gzip 魔数** ⇒ 404 错误页不得被当成 tarball |
| R3 | 内容对账必须**三方**，且 npm/github 侧路径**来自下载结果**（不只是字面量存在） |
| R4 | 三方各自与导出物逐文件比对（逐侧带标签） |
| R5 | 某一侧未就绪时**如实报红**（不得静默跳过） |
| R6 | 差异比较必须是朴素的 `!==`（禁恒假三元 / 自我比较那种垃圾写法） |
| R7 | 新用到的 `mkdirSync` 必须已导入 |

★ R3 的判据修过一次：初版只查字面量存在 ⇒ 变异体打不红（**无判别力**）⇒ 改为断
「npm/github 侧路径**来自下载结果**」。

★ **两项实证**：
① **回归验证**：把 npm/github 侧改成 null（= 旧形态）⇒ 内容对账**如实报红**
（「该侧未就绪, 跳过」）⇒ 不再像从前那样三条 PASS 蒙混过去；
② **魔数校验实证**：拿不存在的 0.16.99 测 ⇒ HTTP 404 + 21 字节错误 JSON ⇒ 被**拦下**，
不参与字节对账。

### §④ 修好后的实测结果

G2 由 15 项扩到 **21 pass / 0 fail**：三方 sha256 全同 `c8335600…7f8`；
三方 tarball **各自** 35/35 文件集合与逐文件内容一致。

## v0.16.8 (2026-11-16) —— 面板**版本徽标**：顶栏显示版本号 + 宿主落后时显式提示待重启

> 可校验锚: 源仓 commit（见下）；发布仓 tag `v0.16.8`。
> ★ 锚只列**已固化**的 commit(不列本文件自身的提交, 否则自引用即过时)。

### §① 缺口事实（实测，非推断）

用户要「加一个版本号」。查证发现**面板从来没有显示过版本**：

| 环节 | 状态 |
|---|---|
| host 侧 | **早已下发** `version`（`PKG_VERSION` = 读自己的 `package.json`，单一权威源）—— `host.v2.mjs:2117` 的 status 里就有 |
| client 侧 | **从没读过这个字段**（grep 零命中）⇒ 面板根本没有版本显示 |
| 文档侧 | README 两版写着版本号，但那是给读者看的，不是给**正在用面板的人**看的 |

⇒ 这是个**真实缺口**（不是"已经有但没显示"）：用户无法知道自己正在用哪一版。

### §② 为什么徽标要显示**两个**版本号

改了 `client.js` ⇒ **刷新浏览器**即生效；改了 host 侧 ⇒ **必须重启 DSH**。
⇒ 两者**可以不一致**，而只显示一个数会让人误判「面板已是新版 ⇒ 治理也是新版」
（治理逻辑仍旧 ⇒ 裁剪/闸门行为与预期不符 ⇒ 治理不可解释）。

⇒ 徽标同时给出：

- **客户端版** = 面板 UI 这份代码的版本（`CLIENT_VERSION` 镜像常量）
- **宿主版** = host status 下发的 `version`（治理逻辑在跑的那份）
- 两者不一致 ⇒ 显式标出「**宿主 x.y.z 待重启**」

### §③ 「不写死代码拥有的数字」怎么落地

`client.js` 由**浏览器**加载，拿不到自己的 `package.json`（无 fs、无可解析的 `import.meta` 包路径）
⇒ 客户端侧**无法自己读出版本** ⇒ 只能带一份**镜像常量**。

★ 但这不是「写死数字」：`package.json` 才是**单一权威源**，client.js 里那份是它的**副本**，
由 `scripts/smoke-readme-facts.mjs` 的新断言**强制两者一致**
（改 `package.json` 而忘改镜像 ⇒ 事实闸转红）—— 与 README 两版里写版本号的既有做法**完全同构**。

★ 宿主那侧**不写死**：直接读 host status 下发的 `version`。

| 判据 | 位置 | 作用 |
|---|---|---|
| 客户端镜像 == `package.json.version` | `smoke-readme-facts.mjs` | 改版本号忘改镜像 ⇒ 转红（已实测：镜像改成 0.16.6 ⇒ FAIL） |
| 面板真的渲染徽标 | 同上（第二条） | 加了常量但没渲染 ⇒ 转红 |
| 徽标行为五项 | `scripts/probe-panel-version.mjs`（10 项 / 4 变异全转红） | 读 status 而非写死 / 一致时不噪音 / 不一致时提示 / 格式合法 |

### §④ 版本号推进的纪律（本版为何是 0.16.8 而不是改 0.16.7）

v0.16.7 的 GitHub Release 资产**已上传**且**已被 awesome PR 引用** ⇒ 按本仓既有纪律
（**已发布的 Release 资产不可原地改写**，否则破坏引用者的 sha256 校验）⇒ 本改动走 **v0.16.8**，
而不是改写 0.16.7。

## v0.16.7 (2026-11-16) —— 用户四问驱动：已禁用清单拆两个折叠区（修 v0.16.5 的 14 件双渲染）+ 主会话页生效逻辑说明 + 能力标签来源说明

> 可校验锚: 源仓 commit（见下表）；发布仓 tag `v0.16.7`。
> ★ 锚只列**已固化**的 commit(不列本文件自身的提交, 否则自引用即过时)。

### §① 用户问的四个问题（原文）

1. 「➕ 配置内未分组·主会话禁(14) / ➕ 配置内未分组·子代理禁(35) —— 这两个如果各自选择了禁用, 会是什么情况?」
2. 「为什么不是 已禁用清单(子代理禁用) 已禁用清单(主会话禁用) 两个折叠页面?」
3. 「主会话按角色禁用(main_preset_extra_deny) / preset 访问控制 这两个的生效逻辑是什么? 能否更新相关的说明? 然后也能否同样做成折叠页面」
4. 「能力标签是自动生成还是手动? 其他用户如果是要看到相应的内容, 如何自动生成?」

### §② 问题 1 的答案：两层兜底组**会交叉** ⇒ v0.16.5 引入了一个真缺陷

v0.16.5 把已禁用清单做成**一张表两列**（子代理禁 / 主会话禁各一列），两层各带一个兜底组
「➕ 配置内未分组」。而两个兜底池是

- 子代理禁兜底 = `baseline_deny \ 已分组`
- 主会话禁兜底 = `main_deny \ 已分组`

**这两个池会交叉** ⇒ 生产实测 **14 件同时落进两个兜底组**（那批未注册 MCP server 的工具：
`mcp__codex__*` / `mcp__gemini-cli__*` / `mcp__gemini-review__*` / `mcp__llm-chat__*` /
`mcp__llm_chat__*` / `mcp__minimax-chat__*`）⇒ **同一件在表里渲染两遍**，且两处的勾选态
来自不同层 ⇒ 用户看到「同一个工具出现两次、状态打架」。

★ 该交叉的成因（可复算）：`groupedNames` 来自 host 的 `autoGroups(snap.restrictable)`，
而 `restrictable` = **全局层 + host 插件行**的工具（不含 preset-scoped 名）。
生产上那批 MCP server **没注册** ⇒ 其工具不在该集合 ⇒ 配置里有、运行时没有 ⇒ 落兜底组；
而它们**同时**在 `baseline_deny` 与 `main_deny` 里 ⇒ 两个兜底池交叉。

### §③ 问题 2 的答案：改成**两个一级折叠区**（用户建议的形态）

| | v0.16.5（双层同表） | v0.16.7（两个一级折叠区） |
|---|---|---|
| 结构 | 一张表两列 | **⛔ 已禁用清单(子代理禁用)** 与 **🧭 已禁用清单(主会话禁用)** 两个**一级**折叠区（与「未裁决工具」平级） |
| 层语义 | 一张表里两列，读时要自己判断哪列是哪层 | 每区只讲一层，标题即层 |
| 兜底组 | 两层各一个，**会交叉** ⇒ 14 件双渲染 | 每区只收**本层**的件 ⇒ **层间天然不交叉** |
| 组级开关 | 一张表两个按钮 | 每区各一个，各管本层 |
| 交叉信息 | 摘要行给「两层都禁 N · 仅主会话禁 M」 | 顶部保留一行总览（两层都禁 / 仅子代理禁 / 仅主会话禁） |

★ 形态取舍（实施中修正过一次）：初版做成「总折叠 + 两个子区」的**三层嵌套**
（展开总折叠 → 再点「展开明细」→ 才见表格），点击层级过深 ⇒ 改为**两个一级折叠区**。

★ 「各自选择了禁用会是什么情况」的完整答复（面板现在也这么写）：
两层是**两个独立通道** —— `baseline_deny` 对之后创建/恢复的**子代理**不可见（可按角色豁免）；
`main_deny` 对之后创建/恢复的**主会话**不可见（**子代理不受影响**；核心能力也照裁，只提示）。
同一件工具可以在两层都禁，也可以只禁一层。

### §④ 问题 3 的答案：两块改折叠区 + 补**生效逻辑**说明

| 块 | 生效时机 | 取值与叠加 | fail-closed | 作用域 |
|---|---|---|---|---|
| **preset 访问控制**（`preset_deny`） | **子代 agent 创建的那一刻**（`agent/created`）⇒ 不是「派单时」 | 命中 ⇒ `tools.restrict({allow: 最小回报面})` = 只留 `note_search` + `send_message` 两件（回报与通知必需） | 最小面不可用或裁剪抛错 ⇒ 改为 **deny 全部已知工具**（台账带 `degraded`）⇒ 被禁子代绝不保留完整面 | 只限**派单链**；depth0 手开的主会话不受限；`list_agent_presets` 同步隐藏被禁 preset |
| **主会话按角色禁用**（`main_preset_extra_deny`） | **主会话创建/恢复的那一刻** | `main_preset_extra_deny[角色]` 优先；该键缺失或非数组 ⇒ 回落共用键 `preset_extra_deny[角色]`（向后兼容）；与 `main_deny` **叠加**（负面叠加制）；若该角色配了 `main_preset_allow`（正面清单）⇒ 名单即全部、**不再叠加** `main_deny` | 未配 `main_preset_allow` ⇒ 回落共用键 `preset_allow[角色]`，而该键在主会话侧是 **keep-only** 正面清单（与子代侧「豁免」语义相反）⇒ 台账记 `allow-fallback` 事件，面板提示「建议拆分双语义键」 | 只作用于 **depth0 主会话**；子代走另一套通道（「子代理按角色」页） |

（依据 `host.v2.mjs` 的 `gateChild` / `gateMain` 实现，2026-11-16 逐行核实。）

### §⑤ 问题 4 的答案：能力标签**自动**生成，别人装上就有

| 东西 | 来源 | 是否需要手工配置 |
|---|---|---|
| **标签表**（哪些标签、各含哪些工具） | 内置缺省 `DEFAULT_CAPABILITIES`（host 侧常量，**随插件发布**）；用户在面板编辑则切到自定义表 `config.capabilities`（**整体覆盖**内置） | **否** —— 别人装上插件就有；只有当本机装的工具集与内置清单不一致（如没装某个 MCP server）才需自定义 |
| **决策面目录**（router 看到的「能派哪些能力」） | **自动生成**：host 启动时 `writeCapabilityCatalog(buildCapabilityCatalog(readConfig()))` 落盘到 profile 目录 `capability-catalog.txt`；面板拉取 `capabilityCatalog()` 时**也会重生成** ⇒ 改标签表后**热生效**、不用重启 | 否 |
| 目录注入范围 | 只给 `DECISION_BRIEFS` 白名单里的 `cordis-router`（`role-briefs.mjs`） | — |

★ 为什么目录要落盘而不是即时计算：`role-briefs` 不该自己解析 `config.capabilities`
（那是 host 的通道语义），且 host 算目录时已持有生效配置；落盘还能被探针直接断言字节数。

### §⑥ 探针：`scripts/probe-panel-layers.mjs` 重写（22 项 / 8 条变异全部转红）

★ 本轮探针自己踩了三个坑，全部留痕在文件头（**教训比结论更值钱**）：

1. **测量函数级缺陷**：mock React 把同一份 children 同时放进 `.c` 与 `.p.children`
   ⇒ 双路径遍历 ⇒ 内容**指数级重复**（实测渲染文本膨胀到 9 万行、兜底组标题出现 120 次、
   每个工具名出现 4 次）⇒ 一切**位置型**判据全部失真。
   ⇒ 修法：取数只走 `.c`；并新增 **T 组「测量忠实性」断言**（尺子自己也要有判别力）。
2. **一行 ≠ 一个工具**：「已禁用清单」表的每一行是**一个组**，组内每件工具各占一个 `<span>`
   ⇒ 按行取会得到「一行多工具」（实测 `alpha_tool[true,false,true,…]` 九个勾选框 = native 组 9 件）
   ⇒ 修法：按 **span** 取（每个 span 恰好一件工具）。
3. **变异通道的锚点必须在被测文件里**：初版把探针自己的 `collectText` 定义当锚点
   ⇒ 永远打不中（实测「变异体是空操作」）⇒ 改成改 client.js 的等价形态（组重复渲染）。

★ 一条通用教训：**「探针红了」的第一嫌疑应是探针自己**（尤其取数层），而不是被测实现 ——
本轮前三条红全是判据写错，实现是对的。

### §⑦ 实施纪律（本轮踩坑留痕）

★ **不要用 `git checkout <file>` 回退工作树** —— 它会连带丢掉该文件的**全部**未提交改动
（本轮因此丢了「单层渲染器 + 两个折叠区 + loadFold」三处改动，探针文件因是独立文件才幸免）。
要回退就**只回退目标片段**。

★ **切片式替换 + 括号差值自检**：替换块若改变嵌套层级，闭合括号数会对不上
（本轮两次语法错：`missing ) after argument list`）。修法 =
① 以唯一英文锚点切片（不用大段中文文本做字符串匹配）；
② 插入块写完后先做**括号净值自检**（插入块净值必须为 0，且整文件净值变化必须等于插入块净值）；
③ 落盘前先备份，`node --check` 失败即自动回滚。

## v0.16.6 (2026-11-16) —— 发布物文档与源仓对齐 + 一键收口验收脚本 + canary C1 判据 client/host 分离

> 可校验锚: 源仓 commit `9bc7e1e`(canary C1 client/host 分离) + `16dc860`(0.16.3 裁定记录 + 发布指南版本序列纪律) + `d5f1fc2`(post-restart-verify 一键验收)。
> ★ 锚只列**已固化**的 commit(不列本文件自身的提交, 否则自引用即过时)。

### §① 为什么有这一版（动因）

v0.16.5 的**代码**是对的，但**发布物里的文档落后于源仓**：

| 文件 | 在 npm 包内？ | v0.16.5 tarball 里的状态 |
|---|---|---|
| `versions.md` | ✅ | **缺 §⑧**（0.16.3 有意不发 npm 的裁定记录） |
| `docs/canary-v015.md` | ✅ | **缺** canary C1 client/host 分离的判据修正说明 |
| `scripts/*.mjs` | ❌（包内无 `scripts/`） | 不进包 |
| `internal/docs/release-guide.md` | ❌（包内无 `internal/`） | 不进包 |

⇒ 差异 121 行 + 26 行。**动因**：v0.16.5 的 GitHub Release 资产已上传、且已被
awesome PR 引用 ⇒ **不能原地改写它**（移动 tag = 破坏已发布锚点）⇒ 走新版本对齐。

★ **为什么不是"直接改 0.16.5"**：0.16.5 **尚未上线 npm**（零迁移成本），
但它的 GitHub Release 资产是**已被外部引用的既成事实** ⇒ 改写它会破坏引用者的
校验（sha256 对不上）。⇒ **新版本是对齐的正解**，不是绕过。

### §② 三条实质内容

| # | 内容 | 性质 |
|---|---|---|
| 1 | **canary C1 判据的 client/host 分离**（`9bc7e1e`） | ★ 修**假红**：旧判据把 client 侧与 host 侧同等要求「进程重启」⇒ 只改 `client.js` 就判红。事实依据：`client.js` 由浏览器加载，rev 由 `framedHash("plugin-artifact", [mtimeMs, ctimeMs, size])` 派生（**不哈希内容**）⇒ 改文件即换 rev ⇒ **刷新浏览器**即生效；`host.v2.mjs` 在宿主进程内 ⇒ 需重启 3080。**判别力自证**：注入 host 侧改动 ⇒ 判红（真红仍能抓到）；注入 client 侧改动 ⇒ 判绿（假红修掉）；复原 ⇒ 回到 5 passed / 0 failed |
| 2 | **0.16.3 有意不发 npm 的裁定记录**（`16dc860`） | 记 §⑧ 的三条前置条件（内容被完全覆盖 / Release tag 与资产保留 / 仓内无断言）+ 发布指南新增「版本序列纪律」与「npm 身份与 2FA（EOTP）」两节 |
| 3 | **`post-restart-verify` 一键收口验收**（`d5f1fc2`） | 把五件散事（①canary 生产态 ②全量 43 套 probe ③文档事实闸 ④工作树与版本一致 ⑤发布物三方对账）合成一条命令，每项报 PASS/FAIL、末尾给总结论 |

### §③ `post-restart-verify` 的用法与归类

```bash
cd <local-path>
node scripts/post-restart-verify.mjs          # 重启后验收(本地)
node scripts/post-restart-verify.mjs --npm    # 追加 npm 上线检查 + G2 三方对账
```

★ 它归 `probe-regression-set` 的 **SPECIAL 白名单**（**不进回归集**）：
它内部会跑全量 `probe-*.mjs`（含回归集自身）⇒ 若进回归集 ⇒ 回归集跑它 →
它跑回归集 ⇒ **无界递归**。它是「聚合型收口脚本」，与 `canary-v015` 同类。
★ 这条不能靠"登记进回归集"糊过去 —— 登记会造出递归，必须归 SPECIAL。

### §④ 本轮实测的横向结论（同类缺陷无残留）

对全仓做了「两层数据是否只渲染一层」的横向扫描（`denySet` vs `mainDenySet`
按区域聚合）：**所有渲染区都成对出现**，逐行核实的 6 处"仅 denySet"均非漏 ——
其中 3 处是子代专属区（未裁决区排除集、能力标签页归属标记、preset 页单层语义），
主会话禁**本就不裁子代**。⇒ 同类缺陷**无残留**。

### §⑤ 发布链

- 源仓 commit `9bc7e1e` + `16dc860` + `d5f1fc2`；发布仓 tag `v0.16.6`。
- `release-export` A1–A20 全过；**发布态物**验证通过（`probe-gateway-call` 38 项 +
  `probe-publish-install` 6 项 —— 验的是发布物，不是源仓）。
- G2 三方对账：npm 上线前为 8 pass / 4 fail（4 个 FAIL 全在 npm 侧）；
  上线后应转 15 pass / 0 fail。

## v0.16.5 (2026-11-16) —— 「已禁用清单」两层并列可见（用户报告：没区分禁在哪一层）

> 可校验锚: 源仓 commit `689b051`; 发布仓 tag `v0.16.5`。
> ★ 锚只列**已固化**的 commit(不列本文件自身的提交, 否则自引用即过时)。

### §① 用户报告与根因（实测，非推断）

用户反馈：面板「已禁用清单(配置)」显示

```
▾ 已禁用清单(配置)
  子代理禁 70 · 主会话禁 17 · 待裁决 0 — 点此收起
```

「没有很好地区分是在子代理禁用还是主会话禁用」。

**根因：不是"本来有这个设计但没处理"，而是只处理了一半。**

| 层 | 事实 |
|---|---|
| 数据模型 | **本来就是分层的** —— `baseline_deny` = 子代理侧，`main_deny` = 主会话侧（两条独立通道，host 侧 `effectiveDeny` 各自求值） |
| 「未裁决工具」区 | ✅ 两层独立勾选（表头写明「子代理禁」「主会话禁」） |
| 「🟢 常用件」区 | ✅ 两层独立勾选 |
| **「已禁用清单(配置)」区** | ❌ **只渲染 baseline 一层**（表头只有一个「禁用」），而 `main_deny` 的件也列在这同一张表里 |

⇒ 用户看到勾选框**未勾选**，以为「没禁」，**实际主会话侧早已被裁** ⇒ 状态不可解释
（治理第一铁律：执行必须可解释）。

**生产实测规模**：`main_deny` 17 件中 **15 件与 baseline 重叠**、**2 件是 main-only**
（`mcp__gemini-review__review` / `mcp__gemini-review__shim_status`）
⇒ 这 2 件在旧表里**根本看不出被禁**。

### §② 修法

- 已禁用清单表改为**两层并列**：子代理禁 / 主会话禁 **各一列组级开关**，每件工具
  **两个勾选框各管一层**（与未裁决区、常用件区两层勾选同构 ⇒ 同一件在哪都能看清它在哪层被禁）。
- 两层**各有兜底组**（「➕ 配置内未分组·子代理禁 / ·主会话禁」）⇒ main-only 件与
  **运行时已失效的件**都在表里可就地取消，不必绕道 textarea。
- 摘要行给出**重叠分解**「两层都禁 N · 仅主会话禁 M」⇒ 计数层面即可判层，
  两个数相加 == `main_deny` 全集（互不重叠，计数自洽可验）。
- 说明行讲清两框各禁给谁。
- **preset 页（子代理按角色）是单层语义**（该角色的最终禁用面，没有「主会话禁」这一层）
  ⇒ 保持单列，不制造误导。

### §③ 新增闸：`scripts/probe-panel-layers.mjs`（16 项 / 7 条变异通道全部转红）

判据断**渲染结果**，不断字样：真渲染 `client.js`（mock React，函数型 type 必须被调用）
⇒ 从渲染树里**按行定位**工具名的两个勾选框 `checked` 状态。

| 断言 | 内容 |
|---|---|
| L1 | main-only 件的主会话框必须**已勾选**（★ 用户报告的直接对应） |
| L2 | `main_deny` 里运行时不存在的**失效件也必须在表里**（否则无法在表里取消） |
| L3 | 两框独立：仅 baseline 的件，主会话框必须**未勾** |
| L4 | preset 页**不得**出现「主会话禁」列（单层语义不被破坏） |
| L5 | 摘要计数自洽（两层都禁 + 仅主会话禁 == `main_deny` 真实分解） |
| L6 | 说明行讲清两框各禁给谁 |
| L7 | **每件**都有两个框（不只已禁的才有 ⇒ 可从本表新增主会话禁） |

★ **为什么必须渲染后断**：断言"表头有主会话禁字样"**零判别力** —— 表头可以是死的，
勾选框仍然只连 `baseline_deny`。这与 v0.16.4 的教训同源
（`probe-client-groups` 的 C6 只查客户端字符串，抓不到 host 侧压根没声明）。

★ **探针自身的三个坑**（已写进文件头，纪律留痕）：

1. 「已禁用清单」表**默认折叠**（`fold.ruled=true` ⇒ 表格根本不渲染）⇒ 必须展开才取得到数，
   否则断言全红而**实现是对的**。
2. 断言闭包若直接读文件里的源码，**变异体从未参与断言** ⇒ 变异轮全是假通过
   ⇒ 断言签名统一为 `(src) => …`，只认传入的 src。
3. 取数不能靠"最近一个 `code`"（该表里 `code` 排在 `input` **之后**，会错位归因）
   ⇒ 改为**按行定位**（同一父节点内的 `code` + `input`）。

### §④ 顺带修两处**对重构敏感**的老探针（功能没坏，是判据锚在写法上）

| 探针 | 旧判据 | 本轮实锤 | 改法 |
|---|---|---|---|
| `probe-panel-v144` ①b | 固定 **2600 字符窗口**取样 | 「已禁用清单」表加列变长 ⇒ 常用件区被**推出窗口** ⇒ 假失败 | 改为按**区语义边界**截取（「🟢 常用件」→「主会话禁用清单(main_deny)」） |
| `probe-client-render` R3b/M2 | 锚 `const shown = … : tableGroups;` 的**行尾形态** | v0.16.5 把 shown 改成「`let shown = tableGroups;` + 条件追加」⇒ 老锚点不存在 ⇒ 假失败 | 改为锚**语义**：shown 初值来自 `tableGroups` + `tableGroups` 的 preset 分支取 `presetGroups`；新增 R3c/R3d |

### §⑤ 本机环境的一条实测教训

判「文件是否含 CRLF」**不能用 `grep -c $'\r'`**：Git Bash 的 MSYS 文本模式会把 CR 当行尾处理，
输出行数**不是** `\r` 的真实个数 ⇒ 本轮实测「release-out 1262 行 CRLF」的**虚警**，
字节级判定实为 **0**。⇒ 判行尾一律用**字节级**手段（Node 读 Buffer / `git ls-files --eol`）。

### §⑥ 生效方式（无需重启 DSH）

`client.js` 是**浏览器侧**加载的，且 `dsh-client-modules` 的 rev 由
`framedHash("plugin-artifact", [mtimeMs, ctimeMs, size])` 派生（**不哈希内容**）
⇒ 改了文件 mtime 即换 rev ⇒ **刷新浏览器**即可拿到新码；host 侧未改，无需重启。

### §⑦ 发布链状态

- 源仓 commit `689b051`；发布仓 tag `v0.16.5`（`72fa008`）。
- GitHub Release `v0.16.5`：`isDraft=false`，资产
  `dsh-depth-tool-gate-0.16.5.tgz`（910,202 B，sha256 `43d731b6f18476831fed56471b8c6096bd2b4f9be8d5ec2d33be76f635d9c077`），
  与发布仓 `npm pack` 产物**字节一致**（直链下载复验通过）。
- `release-export` A1–A20 全过（含新增的 A20 发布物网关方法真能调）。
- G2 对账：**8 pass / 4 fail** —— 4 个 FAIL 全在 **npm 侧**（该版本尚未 publish），
  本地导出物与 GitHub 侧全同 ⇒ npm 上线后应转 15 pass / 0 fail。
- npm 侧由用户手动发布（账户 2FA ⇒ `publish` 报 EOTP，需交互式 OTP）。

### §⑧ v0.16.3 **不发布到 npm**（有意为之，非漏发）

**裁定日期**：2026-11-16（用户明示「npm 不发旧版本可以么？我后续手动发新版本」）。

| 项 | 事实 |
|---|---|
| npm 上线序列 | `… 0.16.0, 0.16.1, 0.16.2, 0.16.4, 0.16.5` —— **0.16.3 是有意留的洞** |
| 内容是否丢失 | **否** —— 0.16.3 的内容（组装子代能自查缺工具 + 编排标签可组装）已被 **0.16.4 完全覆盖**（0.16.4 = 0.16.3 + 网关补暴露 4 方法 + 文档同步 + 三个盲区补闸） |
| GitHub Release | `v0.16.3` 的 tag 与资产**保留**，作历史锚点 |
| semver 消费者 | `^0.16.2` / `^0.16.4` 照常解析到最新版，**不受序列洞影响** |
| 仓内断言 | **无任何断言要求 0.16.3 在 npm 上**（`scripts/` 下出现的 `0.16.3` 全是注释性历史引用） |
| G2 对账 | 只对**指定单版本**跑，不校验序列连续 ⇒ 不受影响 |

★ 记此条的原因：版本序列出现**洞**时，后来者容易误判为「漏发/事故」而「顺手补发」。
此条明确它是**裁定结果**，避免重复决策。


## v0.16.4 (2026-11-16) —— 网关补暴露 4 方法（面板工具说明页恢复可用）+ 全仓文档同步 + 三个盲区补闸

> 可校验锚: 源仓 commit `9cf2fd0` + `7ccb6ba` + `65dbde5` + `c44db9a` + `3928a3d` + `6f8d522` + `3ca793a`; 发布仓 tag `v0.16.4`。
> ★ 锚只列**已固化**的 commit(不列本文件自身的提交, 否则自引用即过时)。
>
> | 锚 | 内容 |
> |---|---|
> | `9cf2fd0` | 全仓说明文档同步到现行事实 + 事实闸补两道盲区（版本号 / Tab 数）+ 新增 `probe-panel-guide` |
> | `7ccb6ba` | 清除残留的过期 Tab 数措辞 + 探针加「全仓扫描过期措辞」判据 |
> | `65dbde5` | 修排障页签序号指错 + 工具注释册口径自相矛盾 + 探针禁「Tab 序号」指代页签 |
> | `c44db9a` | ★ **功能修复**：网关补暴露 4 个方法 ⇒ 面板「📝 工具说明」页此前 100% 不可用；同批修 canary 重启判据假红 + client 判据文案；新增 `probe-gateway-surface` |
> | `3928a3d` | 双路只读审计的文档漂移修正（含「已删除机制被当现行规则」这一最重一条） |
> | `6f8d522` | ★ **第三个盲区**：`verify-track` 此前恒红且不在回归集里 ⇒ 判据改为从 config 派生；新增 `probe-regression-set` |
> | `3ca793a` | ★ **行为层闸**：新增 `probe-gateway-call`（真 Cordis Context 装载 → 取网关 → **实际调用**每个方法）；静态集合比对抓不住「声明了但调不通」这一类 |

本版**由文档批起，收在功能批**：起初只是把说明文档拉回现行事实 —— v0.16.3 之前，
README 两版的「当前版本」一路停在 **v0.13.2**，而事实闸 `smoke-readme-facts.mjs` 的
27 条判据**无一条查版本号** ⇒ 文档与代码漂移 **3 个版本**而无人报警。

★ 但顺着「文档为什么没人报警」往下查，逐个挖出**三个盲区**与**一个真实功能缺陷**：
闸自己也有盲区（版本号 / Tab 数 / 回归集缺口），而网关少暴露 4 个方法让面板
「📝 工具说明」页**自 v0.16.0 起一直 100% 不可用**（生产台账 `annotation-set` 实测 0 条）。

### §① 事实闸的两处盲区（根因，不是表象）

| 盲区 | 现象 | 根因 | 修法 |
|---|---|---|---|
| **版本号无判据** | README 两版写 v0.13.2，实际 v0.16.3，闸 132 项全绿 | 27 条判据全部只查**内容**，没有一条查**版本号** | 补判据：两版「当前版本」+ 安装示例的版本约束 == `package.json.version`（期望值从 package.json 推导，不写死） |
| **Tab 数假绿** | 面板 v0.16.0 已加第 8 个 Tab（`annot` 工具说明），闸仍报「面板 7 个 Tab ✓」 | 判据用**写死的 tab 名清单** `/\["(groups\|main\|preset\|caps\|usage\|audit\|gate)",/g` ⇒ 新增 `annot` 后仍只数到 7 | 改为**从 client.js 实际 tab 列表推导**期望值，再加/减 Tab 时文档不改即转红 |

★ **教训**：「闸全绿」不等于「文档是对的」—— 闸本身也可能有盲区。
判据必须**指向事实源**（代码/配置），不能指向**自己写死的清单**；
写死的清单会随事实变化而**静默失配**，表现为假绿。

### §② README 两版同步到现行事实

| 项 | 修正前 | 修正后 |
|---|---|---|
| 版本号 | v0.13.2（两版 + 安装示例） | **v0.16.4** |
| 面板 Tab 数 | 7 | **8**（补「📝 工具说明」页签行） |
| `explain_gate` 输出示例 | 旧的「裁 N 件 + 逐件明细」 | **v0.15.2 现行两段式**：按归因汇总（件数永不截断）+ 逐件明细（上限 200 行，超出显式声明） |
| 机制条目数 | 8 | **10**（新增 §9 逐件用途说明、§10 能力标签目录） |

新增两节（中英对照，均落在「核心机制」节内）：

- **§9 逐件用途说明（`describe_tools`）** —— 发现即初标 / 存储层留全 / 人工优先 /
  三条质量闸 / 模型侧按需查询（不进系统提示 ⇒ 零常驻成本）。
  含「为什么留全不截短」的实测依据：98 件里 93 件被截断、累计丢 31,297 字节，
  丢掉的正是区分维度 ⇒ 抑制可用性与分配精度。
- **§10 能力标签目录（决策面不需要 schema）** —— router 要的是「能派哪些能力、每个能干什么」，
  不是几十份工具 schema。实测：主会话 87,947B 工具定义 vs router 面 21,029B 且只知 19 个工具名，
  目录用 **753B** 覆盖同等信息面；部署期静态生成（会话内动态换面必亏本）。
  ⚠️ 注入白名单当前**只含 `cordis-router`**（`role-briefs.mjs` 的 `DECISION_BRIEFS`）。

### §③ 随包文档同步

| 文档 | 修正 |
|---|---|
| `docs/panel-guide.md` | 「7 Tab」→「8 Tab」+ 补「📝 工具说明」页签行 |
| `docs/roadmap.md` | R4（已实现）移出索引表并删条目 ⇒ 遵其开篇纪律「已实现内容不进本文」；R7（awesome 条目，上游 PR #15628 已合并）同样移出，残留的例行维护提示并入索引注记 |
| `docs/parameters.md` | `DEFAULT_CAPABILITIES` 行**不再抄具体件数**（原写 9 组且件数与实测全不符）⇒ 改为「5 组内建兜底表 + 运行位整表替换」的语义 + 指向源码现读。★ **不写死代码拥有的数字**是本仓铁律，抄了必漂移 |
| `docs/new-user-framework.md` | 新增 §3.4「能力标签目录」（0.16.0 机制此前**零提及**）；§3 标题「两种派活方式」→「派活方式与决策面」（原标题与 4 个子节不符）；§7 速查图补目录与 `explain_gate`；§8 复核表补目录形态的复核位置与对应探针 |

### §④ 新增探针（本批共 4 套）

| 探针 | 项数 | 守什么 |
|---|---|---|
| `scripts/probe-panel-guide.mjs` | **34** | 面板手册与 client.js 的 Tab 集合**逐名比对**（emoji + 判别词双锚定），期望值从代码推导；另加「全仓无过期 Tab 数措辞」与「随包文档不用 **Tab 序号**指代页签」（序号会随插页漂移，页签名不会） |
| `scripts/probe-gateway-surface.mjs` | **13** | **面板网关方法面双向闭合**：client 调用集 ⊆ host 暴露集 ⊆ client 调用集，且每个暴露方法都有 prototype 实现。★ 既有 `probe-client-groups.mjs` C6 只在 client 源码里 grep 字符串，**查不出网关侧不存在** |
| `scripts/probe-gateway-call.mjs` | **31** | ★ **行为层**：真 Cordis Context 装载插件 → 取网关实例 → **实际调用**每个方法 → 断言返回结构符合预期（不只断言「函数存在」）。支持目录参数（`… probe-gateway-call.mjs release-out` 即验**发布态**）—— ★ 发布态才是用户拿到的东西，源仓能跑不代表发布物能跑 |
| `scripts/probe-regression-set.mjs` | **4** | 把「哪些脚本属于回归集」变成**可核对的清单**：报出「有判据标记却不在回归集里」的脚本；变异通道 = 从清单去掉一项 ⇒ 判据确实转红。★ 清单用 `probe-*.mjs` **自动枚举** ⇒ 新探针**无需手动登记**（`probe-gateway-call` 加进去时回归集自动从 47 变 48） |

### §⑤ ★★ 功能修复：面板网关补暴露 4 个方法（锚 `c44db9a`）

★ 这不是文案问题，是**功能缺陷**（双路只读审计交叉发现，全部实测坐实）：

| 项 | 事实 |
|---|---|
| host 暴露的方法 | **7** 个（status / save / recent / snapshot / usageStats / rule / lockInfo） |
| client 调用的方法 | **11** 个（`callGate`） |
| 缺口 | `annotationsInfo` / `annotate` / `capabilityCatalog` / `splitAllow` —— client 有分支，host **根本没有** |
| 运行时后果 | client 落到 `throw new Error("未知 op: ...")` ⇒ 面板「📝 工具说明」页（v0.16.0 头号新功能）**完全不可用**；人工补写说明**从未成功落过一次**（生产台账 `annotation-set` 实测 **0 条**，`annotations.json` 122 件全 `source:"auto"`） |

修法：4 个方法加进 `remote-methods` 声明 + `GateGateway.prototype` 实现
（wire 契约：参数名 = wire 字段，与 client 的 `callGate` 取字段名一致）。

★ **发布链新增 A20 断言（把这类缺陷挡在发布前）**：A18 只验「发布物**装上不崩**」
（import 入口 + apply + peer 解析 + 语法层 + 网关服务存在）⇒ 而本缺陷是
**网关服务存在、但方法不存在** ⇒ **A18 全部通过**（实测确实全绿）⇒ 这类缺陷在
「装上不崩」层面**不可见**。
⇒ A20 走**真路径**：真 Cordis Context 装载**发布物** → 取网关实例 → **实际调用**
每个方法 → 断言返回结构符合预期。
★ **判别力实测自证**：撤掉 4 个方法的声明与实现（978B）⇒ 导出**中止**（退出码 1、
旧导出仓保持原样，原子性也保住）、A20 报红并点名 `gw[name] is not a function`
（= 修复前的真实症状）；恢复 ⇒ 导出器全绿。
★ A20 的期望值从 client 源码推导（client 的 `callGate` 调用集），不写死清单。

★ **同批修掉的 canary 假红**：原「进程是否加载新码」判据**只看文件 mtime** ⇒ 生产位是
symlink（开发形态）时，任何一次拷贝/同步触碰文件（哪怕**内容一字未变**）都会让 mtime 变新
⇒ 误报「仍是旧码」。现判据 = **该文件最后一次内容变更的时刻** vs 进程启动时间。
★ 变异测试逼出两轮：第一版用 `git diff`（工作树 vs 索引）⇒ **假绿**（改动一旦 commit，
工作树干净 ⇒ 把「真需要重启」也判过）；第二版兜底条款更糟，直接放行 ⇒ 终版取
max(commit 时间, mtime)。实测 canary 从 4 passed / 1 failed 转为 **5 passed / 0 failed**。

★ 同批修掉的 client 文案漂移：面板写「达标判据(**四条全过**) … 含动作性」—— 动作词表判据
已于 v0.16.0（MoA 盲审 P1 修·二轮）**废弃**（生产实测假阳性率 100%：35/35 thin 全是词表缺口）
⇒ 换成信息增益判据 ⇒ 面板文案改为与实现一致的「三条全过」。

### §⑥ ★ 文档漂移修正（两路只读审计交叉发现，锚 `3928a3d`）

★ **审计结论不整份采纳**：审计员报的「biomedical-analogy 有面板页签表」经核实**不实**
（那几行实际是仪器清单表）⇒ 只修真项。

★★ **最重的一条**：README 两版把「挂 `role-briefs` ⇒ keep-only」当**现行机制**写 ——
该机制 **v0.7.1 确有**（`a5d7791`），但 **v0.14.5（`4e237d3`，fix 标记）已删除**：
它把 restriction 写在 preset 的 **generation 层**（该 preset 下所有会话共享）且用
**无参 view()**（只有全局层）⇒ router 可见面恒定塌成 **6 件**、主派单通道 `subagent`
一次都没露面。⇒ 那正是当年 bug 的根源，而文档自 v0.14.5 起就在教它。
修法：两版改为按**深度**分支（子代 = 豁免集 / 主会话 = keep-only），并写明该机制已被
删除及为何删；子代要 keep-only 走 `dispatch_composed`。
★ 现行源码核实：`role-briefs.mjs` **不含任何 `tools.restrict`**；子代路径
（`effectiveDeny`）也**没有任何** `restrict({allow})` —— keep-only 只存在于主会话
（`gateMain`）与组装面（`gateComposed`）。

其余修正（逐条实测复核）：

| 文档 | 修正 |
|---|---|
| README 两版 | 能力标签目录 **748B → 753B**、覆盖 **44 → 43 件**（生产落盘实测）；补「注入白名单**只含 `cordis-router`**」 |
| `docs/parameters.md` | 上一轮我写的「router 组与 `preset_allow["cordis-router"]` 同清单」**错**（件数十巧相同 18=18 但**成员不同**）⇒ 改明写差异；lock 三态 → **四态**（+`preset`，生产 280 件）；`autoDenyNew` 位置（config.default.json **无该键**）；README「考古蓝本」节**不存在** ⇒ 指针失效 |
| `docs/new-user-framework.md` | 复核表「4 个 preset」与同文「发布态 3 个」矛盾 ⇒ 改 3 个；底线「40 件」未区分**内建蓝本 40** vs **生产运行位 70** ⇒ 5 处加限定 |
| `docs/audit-schema.md` | lock 状态表补 **`preset` 态**；「不存在 denied 态」→「本版本不写入」；`lockNewNames` = 「lock 中全部 pending 件的总数」（非本次新增） |
| `docs/agent-faq.md` | lock 路径 `logs/…` → **`profiles/web/…`**（实测 71959B 在 profiles 下）；状态名 → pending/seen/forced/preset；内置标签件数按铁律**不抄**；explain_gate 归因档位补全 |
| `docs/canary-v015.md` | §〇 当前态 v0.15.2 → **v0.16.4**；「explain_gate 不在任何标签名单里」→ **v0.16.3 起每个标签都含它**；seen 127 → **128** |
| `docs/preset-policy.md` | `preset_rules.allow` 补作用域限定 —— 源码核实**只在主会话侧**（`strictAllow` 仅 `gateMain` 读） |
| `docs/panel-guide.md` | 「🔒作用域外名单」→ 实为「🔒**无法关闭(preset-scoped)**」（= lock `forced` 态） |
| `docs/tool-modules.md` / `biomedical-analogy.md` / `superagent-router.md`（仓库内） | 71→70 件、364→363 条、116→115 distinct、12→14 件被抄 8 次、20-27→18-82 件；三个标准岗位去掉已裁的 `sci-lite`；「depth=0 不归 dtg 裁剪」→ **已不成立** |

### §⑦ ★ 第三个盲区：回归集本身有缺口（锚 `6f8d522`）

`scripts/verify-track.mjs` **不在回归集里** ⇒ 它在 v0.16.3 之后**恒红**，却**没有任何
回归机制会发现** —— 直到逐个人工跑才逮到（2026-11-16 实测 8 pass / 2 fail）。

两条判据的根因都是「写死代码拥有的数字」：

| 判据 | 原写法 | 修法 |
|---|---|---|
| `KNOWN_EXTRA_COUNT` | 硬编码 `= 2`（explain_gate + yuanbao） | **从 config 派生**：DENY_UNION = baseline ∪ main ∪ preset_extra ⇒ 数出「不在任何 deny 名单里的 dtg 全局工具」+ 已知抄漏件。★ v0.16.3 给能力标签补了 `describe_tools` 与 `explain_gate` ⇒ 合法多出变成 **3 件**，写死 2 必然恒红 |
| 「router 标签 = allow 清单」 | 要求**完全相等** | 改为**差集白名单**：标签是**组装面**（要 describe_tools/explain_gate），allow 是**子代豁免面**（要 preset_dispatch/preset_send_message）⇒ 职责不同、成员本就该不同；差的必须是已知可解释的那几件 |

⇒ 实测 `verify-track` 从 8 pass / 2 fail 转为 **10 pass / 0 fail**。
回归集由 44 套扩到 **47 套**（纳入 `verify-track` / `test-render-logic`）。

### §⑧ 验证

- 回归集 **48 套**绿（`probe-*.mjs` **42** + `smoke-*.mjs` 2 + `verify-catalog` + `client-smoke`
  + `verify-track` + `test-render-logic`；本批新增 `probe-panel-guide` /
  `probe-gateway-surface` / `probe-gateway-call` / `probe-regression-set` 四套）。
- `smoke-readme-facts.mjs`：**141 pass / 0 fail**（修正前 132 pass / 0 fail，
  但那 132 项对版本号与 Tab 数**全无判据** ⇒ 假绿）。
- 导出器断言链：**A1–A20** 全 ✓ 退出码 0（本批新增 **A20** 发布物网关方法真调用）。
- 判别力**实测自证**（每条都真跑断言逻辑，不是比数字）：
  - 版本号退回 v0.13.2 ⇒ 立即转红；
  - 删掉 client.js 的 `annot` Tab ⇒ 立即转红；
  - 注入一处过期「7 Tab」措辞 ⇒ 立即转红并点名文件与措辞；
  - 退回「role-briefs ⇒ keep-only」旧措辞 ⇒ 立即转红；
  - 撤掉 host 的方法暴露 ⇒ 立即转红并点名缺哪个；
  - 注入未提交改动到 client.js ⇒ canary 立即转红「有内容改动未加载」；
  - 从回归集清单去掉一项 ⇒ 回归集探针立即转红；
  - ★ 撤掉 4 个网关方法的声明与实现（978B）⇒ `probe-gateway-call` **8 项 FAIL**
    且退出码 1、错误精确（`gw[name] is not a function` = 修复前的真实症状）；
    同一变异下**导出器被 A20 拦下**（退出码 1、旧导出仓保持原样）⇒ 这正是 v0.16.3
    那类缺陷**本该被拦住**的位置（A18 在该形态下全绿）。

---

## v0.16.3 (2026-11-16) —— 组装子代能自查缺工具 + 编排标签可组装

> 可校验锚: 源仓 commit `b3c69a3`(发布指南固化两类纪律: Release 资产检查项 + 行尾纪律) + `7af11c2`(能力标签 router 落地 20→17 件, 可组装) + `26c4778`(每个能力标签补 explain_gate); 发布仓 tag `v0.16.3`。
> ★ 锚只列**已固化**的 commit(不列本文件自身的提交, 否则自引用即过时)。

本版是 v0.16.2 的**功能补批** —— v0.16.2 是纯发布链工程批(发布物字节可复现),
本版修的是**子代理功能缺口**: 组装出来的子代理此前**无法执行「缺工具先自查」铁律**。

### §① 每个能力标签补 `explain_gate` —— 让组装子代能自查缺工具(锚 `26c4778`)

★ **问题(实测)**: `agents-briefs/_common.md` 的通用铁律要求「**缺工具先自查** ⇒ 调
`explain_gate`(只读诊断)看缺了什么、被哪条规则裁的, 再据其 reason 如实报告; 不要只说
「没有这个工具」(**缺了归因, 主会话无法定位**)」。

但组装面是 **keep-only allow 名单** ⇒ **面外一律不可见** ⇒ 标签里没有 `explain_gate` 时,
**组装出来的子代理根本无法执行这条铁律**。实测证据: 组装子代理自检时回报
「面内无 `explain_gate`」⇒ 只能回「没有这个工具」, 无归因。

★ 而 `explain_gate` 是 dtg **自己全局注册**的工具(不在任何 preset 行里 ⇒ 所有 agent 都能拿到),
  且**不在 `baseline_deny`**、**只读**(自身不受所报闸门约束) ⇒ **带上它零治理风险**。

★ **另一侧对照(说明这不是组装路线独有的问题)**: **preset 路线**的子代面默认可见
  `explain_gate`(6 个 preset 的子代豁免集实测全部 ✓) ⇒ 缺的只有**组装路线**。

**落地**:
- **内置表** `DEFAULT_CAPABILITIES` 5 个标签各 +1 件 `explain_gate`
  ⇒ **随包**, 新用户的组装子代理也能自查 ⇒ literature 24 / reader 10 / reader-lead 11 /
  literature-lead 25 / ocr 11;
- **生产 config** 的 9 个标签各 +1 件 `explain_gate`(热生效, 改前备份);
  ★ 核实: 生产 config 的 `capabilities` **非空(9 标签) ⇒ 整体覆盖内置表**
  ⇒ 内置表改动对当前生产进程无效, 生产的 9/9 覆盖靠 config 单独实现;
- 能力标签目录随之重生成(用**源码真值**, 9 标签逐项件数与 config 全一致)。

★ **探针判据同步改造(避免下次加工具又假红)**: `probe-baseline-gate` 原把标签件数**写死**
  (reader 9 / literature 23 / ocr 10 / literature-lead 24)⇒ 每给标签加一件工具就假红一次
  (v0.16.0 加 `describe_tools`、本次加 `explain_gate`, 两次都得回头改它)
  ⇒ 改为**从 host.v2.mjs 源码真值推导期望值**(判据自动跟随内置表演进, 真值不符照样报红),
  并加断言「每个标签都含 `explain_gate`」。

★ **实测验收**: 组装子代理实测 `explain_gate` **调用成功** ⇒ 返回「可见 18/87 | 裁 78 件」
  + 逐件归因(baseline_deny 53 件 / dtg-unknown 25 件)⇒ 铁律可执行。
  探针 + smoke **39 套全绿**; README 一致性闸 132 pass / 0 fail; 新用户框架文档探针 29 pass / 0 fail。

★ **附带发现(记录, 未处理)**: `explain_gate` 的归因里有第三类 **`dtg-unknown`**(25 件) ——
  指「工具在注册表里但**不在本会话挂载**」(如 MCP 工具、`terminal`/`shell`)⇒ 与
  「被某条规则裁掉」是**两回事**(前者是压根没挂载, 后者是挂了又被裁)。这条归因的措辞
  可读性可再优化(暂不动)。

### §② 能力标签 `router` 落地: 从「死标签」到可组装的编排面(锚 `7af11c2`)

★ 用户裁定(与 v0.16.1 §② 同一思想): 「子代理各级平级发送是可以接受的, 向下派送级联是没问题,
  只有 ask 是不可以接受的」。

**原问题(实测)**: `config.capabilities.router` 是照抄 `cordis-router` **主会话面**建的
(20 件, 含 `preset_dispatch` / `preset_send_message` / `ask_user_question` / `dispatch_composed`)。
但**组装生的是子代**, 受子代底线管 ⇒ `dispatch_composed(capabilities: ["router"])`
被**底线闸整批拒绝**:
```
错误: baseline_deny 是治理底线, 不接受 composed 组装
—— 标签 router 含 [preset_dispatch,preset_send_message,ask_user_question]
```
⇒ **`router` 标签从来就不能用于组装**(非 v0.16.1 引入, 是那 3 件的既有结果);
且能力标签目录给决策面看「可组装标签」参考时, 展示着一个**实际组装不了**的标签 ⇒ 误导。

**落地**: 按「剔 3 件底线件」方案改 `config.capabilities.router`: **20 → 17 件** ——
剔掉 `ask_user_question`(裁定: 子代不该问用户) + `preset_dispatch` + `preset_send_message`。
★ 之后又因 §① 补 `explain_gate` ⇒ **17 → 18 件**。

★ **为什么平级外送两件要从标签里剔掉、而不是留在标签里**:
它们是**底线件**(内置 `DEFAULT_BASELINE` 的「派单系 3」, 理由「平级外送是主会话职权」
—— 该理由已被用户裁定推翻), 而**组装闸**只认全局底线 + 一个 `dispatch_composed` 单件豁免,
**不读** `preset_allow` 的 per-preset 豁免 ⇒ 标签里留着它们就必然撞闸。
⇒ 平级外送/续聊权改由 **preset 路线**的 `preset_allow["cordis-router"]` 提供
(该豁免集**本就**含这两件, 已实测子代面可见 ✓)。

★ **影响面(实测)**: 改动只落在**本机 profile 的 `depth-tool-gate.config.json`**, **不入随包** ——
随包 `config.default.json` 无 `capabilities` 键、内置 `DEFAULT_CAPABILITIES` 只有 5 个执行面标签
⇒ **新用户压根没有 `router` 标签**, 不存在「装到死标签」的问题; 新用户的编排面是
`reader-lead` / `literature-lead`(含 `dispatch_composed`, 本就组装得出来)
⇒ 本节只修**本机 profile 的自定义标签**与**能力标签目录的显示真实性**。

**实测验收**:
| 判据 | 结果 |
|---|---|
| 组装闸 | `dispatch_composed(capabilities: ["router"])` **由「整批拒」变为成功派出** |
| 子代理实测 | 子代理**实际看到该面全部件**(`subagent`/`workflow`/`todo_write`/`describe_tools` 全在面内、无「不在你的工具面内」标记) ⇒ 与 allow 数精确一致 |
| 能力标签目录 | 逐项件数与 config **全部一致**、9 标签 |
| preset 侧 | 子代豁免集 18 件: 平级外送 ✓ / 续聊 ✓ / 级联 ✓ / 查说明 ✓ / **ask 被裁** ✓ —— 本就符合裁定, 未改动 |

★ **教训(自我记录)**: 我在重生成能力标签目录时**手写**了 `CAPABILITY_PURPOSE` 的部分条目
(只给 2 项), 结果 7 个标签的语义退化成「(待补语义)」、目录从 751B 掉到 564B
⇒ **必须用源码抽取的真值**, 不手写常量(仓内铁律「复制常量即假绿」的变体)。
发现后已改用源码真值重生成并新增 `scripts/verify-catalog.mjs` 独立核验(9/9 ✓)。

### §③ 发布指南固化两类纪律(锚 `b3c69a3`)

① **GitHub Release 资产检查项**(4 条): 资产名必须 = `<包名>-<版本>.tgz`(建完必须
`gh release view` 复验, 不能只看 upload 的 exit code) / `isDraft` 必须复验
(v0.16.0 曾因删 tag 重建降级为 draft:true ⇒ 资产不可下载) / 资产 digest 必须 = 本地 pack 的
sha256 / 直连下载复验必须先 `rm -f`(404 会保留旧文件 ⇒ sha 误判)。
另记「资产替换手法已实测安全(不会降级 draft)」+「tgz 不在版本库 ⇒ 换 tgz 不需重建 tag」。
② **行尾纪律**: 发布物文本文件必须零 CRLF(A19 断言守); 根因修法 = 仓库加 `.gitattributes`,
   双保险 = 导出器 T1.5 归一 + A19; `.gitattributes` 不进 npm 包(构建期配置)但**发布仓必须
   单独持有**(它是导出物镜像, npm publish 惯例在该目录现场打包 ⇒ 该目录行尾直接决定上架字节)。
③ 把我这两次的失误写进纪律: 「做会改共享文件的实验前必须把影响面纳入清单, 清理要逐项还原」
   —— 实测: 为验证 `.gitattributes` 在发布仓执行 `rm -f client.js && git checkout -- client.js`,
   清理时只删了 `.gitattributes`、还原了 `core.autocrlf`, 忘了还原 `client.js`
   ⇒ 用户随后在发布仓现场打包, 打出「半归一」产物上线(内容无误, 但字节与其它渠道不一致)。

---

## v0.16.2 (2026-11-15) —— 发布物行尾归一：跨平台可复现

> 可校验锚: 源仓 commit `069256f`(对账闸排除发布中间物 tgz) + `1c8d90f`(T1.5 行尾归一 + A19 断言) + `a47a898`(行尾归一执行器) + `c25bef0`(加 .gitattributes 根治); 发布仓 tag `v0.16.2`。
> ★ 锚只列**已固化**的 commit(不列本文件自身的提交, 否则自引用即过时)。

本版是**纯发布链工程批** —— 功能面与 v0.16.1 相同, 修的是「发布物字节不可复现」这一个问题。

### §① 根因(实测坐实, 非推断)

源仓 `core.autocrlf=true`, 而根 `.gitattributes` 只覆盖 `agent-config/**` ⇒ `depth-tool-gate/`
下文件在**工作树**里被检出成 CRLF(**blob 本身是 LF**)⇒ `release-export` 的 T1 用 `cpSync`
**从工作树原样拷贝** ⇒ 工作树状态泄漏进发布物。

实测后果(2026-11-15 v0.16.1 发布链对账时撞出):
- npm 上**已发布的 0.16.0 包内行尾不统一** —— 3 件文本文件 CRLF / 31 件 LF;
- **同一 tag 在不同机器产出不同 tarball 字节** ⇒ 逐文件 sha256 对账失去跨平台意义;
  实测三处同版本 sha256 全不同: npm 线上 `71af681f…` / GitHub 资产 `e713dfeb…` /
  本地归一 `86cfbfb5…` —— **内容逐件一致, 只差行尾**。

运行时影响为 0(JS 引擎与 JSON 解析器、drawio XML 都接受 CRLF), 但**发布链的可复现性是硬要求**。

### §② 三层修法

| 层 | 改动 | 作用 |
|---|---|---|
| **根治** | 源仓 `depth-tool-gate/.gitattributes` = `* text=auto eol=lf`(锚 `c25bef0`) | 工作树本身就统一 ⇒ 不用再靠兜底 |
| **双保险** | 导出器 **T1.5 行尾归一** + **A19 断言**(锚 `1c8d90f`) | 即使工作树脏了, 导出物仍零 CRLF; A19 独立于替换器, 检测器自己数 |
| **工具** | `scripts/apply-gitattributes-lf.mjs`(锚 `a47a898`) | 默认 dry-run, `--apply` 才动手; 带影响面清单 |

★ 写法与仓内先例一致(根 `.gitattributes` 的 `agent-config/** text eol=lf`), 但放**子目录**
⇒ 子目录优先级更高, **不动根文件、不影响其它插件**。

★ 发布仓同样加 `.gitattributes`: 它是**导出物镜像**, 而 `npm publish` 惯例在**该目录**现场
打包 ⇒ 该目录的行尾直接决定上架字节; 且 `.gitattributes` **不在** package.json 的 files
白名单 ⇒ **不入包** ⇒ 必须由发布仓单独持有, 否则任何 clone 出来又回到 CRLF。

### §③ 顺带修掉对账闸的一个假红(锚 `069256f`)

`release-reconcile.mjs` 的 `fileHashes` 未排除发布中间物 `*.tgz` ⇒ 只要在导出目录里
`npm pack` 过(发布指南第 4 步正是如此), 那个 tgz 就被算成「只在导出物里的文件」⇒ 报红。
★ v0.16.0 当时 15 pass 是**侥幸**(那次 tgz 落在别处, 导出目录恰好干净)。
修法: 跳过 `*.tgz` 并**打印跳过清单**(不静默)。

### §④ 实测

- 源仓归一: 8 件 CRLF → **0**; `git status` 只显示新增 `.gitattributes` ⇒ **blob 未变、零内容 diff**;
- 发布仓归一: 2 件 CRLF → **0**; 同为零内容 diff;
- 探针 + smoke **39 套全绿**(逐个退出码复跑; 含 `probe-line-endings` 对工作树也转绿);
- 隔离克隆完整验证(先前做的): 加 `.gitattributes` + 重新检出 ⇒ 131 件 CRLF 全归零 CLEAN、
  探针 38 套全绿、产物 sha256 与本机 T1.5 兜底**完全相同** ⇒ 跨平台可复现;
- ★ **诚实记录一处我方失误**: v0.16.1 发布时, 我为验证 `.gitattributes` 在**发布仓**执行了
  `rm -f client.js && git checkout -- client.js`, 把它的工作树留在 LF 态, 而清理时只删了
  `.gitattributes`、还原了 `core.autocrlf`, **忘了还原 `client.js`** ⇒ 用户在发布仓现场
  打包时打出「半归一」产物(npm 线上 `71af681f…`)。教训: 做「会改共享文件」的实验前
  必须把影响面纳入清单, 清理也要彻底。

---

## v0.16.1 (2026-11-15) —— 编排面拿得到工具说明 + 新用户框架文档 + 路线图

> 可校验锚: 源仓 commit `be9e3b2`(放行 describe_tools: 全局层新工具被自家闸门裁) + `04ae551`(探针判据三修 + 多帧 zstd 解码器) + `d34ca9e`(describe_tools 进编排面, 用户裁定) + `543ee30`(cordis-router 子代侧去掉 ask_user_question, 用户裁定) + `be3d0fc`(新用户框架文档 + 路线图 + 三套文档守门探针); 发布仓 tag `v0.16.1`。
> ★ 锚只列**已固化**的 commit(不列本文件自身的提交, 否则自引用即过时)。

本版是 v0.16.0 的**发布后补批** —— v0.16.0 已上线 npm, 此后用户连续裁定带来的三处语义修正
与一批文档补齐在此成版。

### §① 用户裁定: `describe_tools` 进**编排面**(锚 `d34ca9e`)

★ 推翻 v0.16.0 里我方「编排面刻意不含 describe_tools」的判断。**先前理由不成立**:
派单方若看不到每件工具能干啥的完整说明, 就无法可靠地编排工具 ⇒ 编排面比执行面**更**需要
这个查证入口。

落地三处(生产 config, 热读 ⇒ 对之后创建的会话立即生效):
| 位置 | 变更 | 语义 |
|---|---|---|
| `capabilities.router` | 19 → 20 件(+describe_tools) | 组装面(编排者)拿到查证入口 |
| `capabilities.orchestrator` | 4 → 5 件(+describe_tools) | 同上 |
| `main_preset_allow["cordis-router"]` | **新设** 20 件(19 旧名单 + describe_tools) | 拆双语义: 子代侧 `preset_allow`(豁免集)逐字不动, 主会话侧显式正面清单 |

★ 第三处的必要性(实测坐实): `cordis-router` 主会话原先**回落到**共用键
`preset_allow["cordis-router"]`(19 件 keep-only)⇒ **主会话的真 router 拿不到
describe_tools** ⇒ 缺口在**最该修的那条路径**上确实存在。

实测验收: `dispatch_composed(capabilities=["orchestrator"])` 面 allow=5; 子代理
`keyword="search"` 返 23 件、具名查 2 件、**含面外工具**(generate_image)并正确标
「不在你的工具面内」; 普通 preset 子代(cordis-sub)调用成功、无参数返 122 件。

### §② 用户裁定: 子代不许直接问用户(锚 `543ee30`)

★ 用户原话: 「对于子代理各级平级发送是可以接受的, 然后向下派送级联是没问题, 只有 ask 是不可以接受的。」

落地(生产 config, 热读):
| 键 | 语义 | 变更 |
|---|---|---|
| `preset_allow["cordis-router"]` | **子代侧** = baseline 豁免集 | 19 → 18 件(移出 `ask_user_question`) |
| `main_preset_allow["cordis-router"]` | **主会话侧** = keep-only 正面清单 | 20 件(18 + ask + describe_tools) |

★ 同一键两侧语义不同 ⇒ 必须双键拆(仓内既有的 `main_preset_allow` 机制), **未新增任何
配置概念或 preset**。

实测验收(`preset_dispatch(preset=cordis-router)` 派真实子会话): `explain_gate` 报
「可见 21/97 | 裁 76 件」; `describe_tools` 查四件**只有 ask_user_question 带
「不在你的工具面内」标记**; 可调用性 preset_dispatch ✓ / preset_send_message ✓ /
dispatch_composed ✓ / ask ✗。
★ 级联路径亦实测: 该子代用 `dispatch_composed(capabilities=["reader"])` **真实派出孙代**,
台账三层链路完整(depth1 cordis-router 21 件 → depth2 composed 9 件)。

### §③ 修: `describe_tools` 被自家闸门裁掉(锚 `be9e3b2`)

★ v0.16.0 上线后实测坐实的机制缺口: `describe_tools` 是**全局层**新工具 ⇒ `syncLock`
按设计建为 `state:"pending"`(全局层新名 ⇒ 自动闸门拦截)⇒ 进 deny 集 ⇒
**普通 preset 子代被 dtg 自己的闸门裁掉**, 实测子代报 `Error: unknown tool "describe_tools"`
⇒ §① 的设计意图在**普通 preset 子代**这条路径上失效(组装面走 keep-only allow 不受影响,
故先前未暴露)。

修法: 按面板「🔓 放行」裁决通道把该件 state 改 seen(与 host `rule()` 同口径, 不改闸门
语义、不加新豁免机制)。落盘等价性: host 的 `rule()` 四步(clash 检查 / state=seen+ruledAt /
writeLock 更新 updatedAt+删 anchorPending / 原子写 tmp→rename)在
`scripts/rule-allow-tool.mjs` 中逐字复刻; 且 host 所有 writeLock 调用点都**先 readLock()**
(无模块级缓存)⇒ 手工改盘不会被进程内存态覆盖。

实测: 裁决后子代调用成功; canary C4 显示 cordis-sub 面 54 → 56; canary 期望值
seen 127→128 由 `probe-p0-prodlock.mjs` 用真 syncLock 重算(非手改数字)⇒ C2 由红转绿。

### §④ 探针判据三修 + 多帧 zstd 解码器(锚 `04ae551`)

1. `probe-tool-returns` 判据写死「4 个工具」⇒ 改**集合覆盖**(v0.16.0 新增 describe_tools
   后必然假红)。变异验证: 把 describe_tools 改回裸注册 ⇒ 报红 3 条 ⇒ 判据有判别力。
2. 该探针**缺退出码** ⇒ 批量回归里红项不可见(实测变异体报 3 条红、exit 仍为 0)⇒ 补 `process.exit`。
3. 新增 `scripts/zstd-frames.mjs`: 会话日志是**数千个 zstd 帧顺序拼接**(本会话 27.7MB /
   17485 帧), 而 Node 的 `zstdDecompressSync` 与 `createZstdDecompress` **都只解第一帧**
   (27.7MB → 198 字节)⇒ 直接扫日志会**静默漏掉 99.999% 的内容**(首版扫描器因此返
   「命中 0 条」, 连我自己那条 publish 调用都扫不到)。本模块按 zstd 帧规范解析帧边界,
   逐帧解压拼接(自测 17485 帧全解出, 8275 万字符)。

### §⑤ 新用户框架文档 + 路线图 + 三套文档守门探针(锚 `be3d0fc`)

- `docs/new-user-framework.md` —— 新用户第一入口(不读其它文档也能上手): 开箱架构全景
  (Router–Worker 两层)、**发布态 3 个 preset** 的逐行工具面、两种派活方式 + 5 个能力
  标签表、治理三层、三条边界、速查表、复核方式表。
- `docs/roadmap.md` —— **尚未实现**的处理项登记处(7 条: 兄弟会话无直连 / 回执分层 /
  上下文水位可见 / 能力标签 router 与 preset 面脱节 / 档 2 入口 / 双义彻底拆 / awesome),
  每条含「问题(实测) / 为什么现在不做 / 要做动哪里 / 怎么验」, 并附「我方曾判断错」记录表。
- 三套探针把文档数字绑到真值上: `probe-new-user-framework`(29 项)、
  `probe-doc-packaging`(50 项)、`probe-baseline-sync`(9 项)。

★ **发布态 ≠ 仓库态**: 发布导出有 core3 裁剪(T2.5, 只留 cordis-router / dtg-shell /
cordis-sub)⇒ 新用户实际拿到 **3 个** preset, 仓库源码里的第 4 段(sci-lite)被整段切除。
⇒ 三套新探针均按**发布态**断言。

★ 本版同时修掉的真问题: 内置表注释「goal/schedule 6」实为 **8** 件 + 补「共 40 件」总账;
`smoke-readme-facts` 文档表行数断言由写死 6 改为**从 package.json 实际份数推导**;
`package.json` files 白名单补两份新文档。

★ 本版我方自踩并修正的两坑(记在案):
① 抽取 `DEFAULT_BASELINE` 的正则 `[A-Za-z0-9_]*` **漏了连字符** ⇒ 抽出 34 件(真值 40)
⇒ 误判「蓝本差 6 件」并据此改了**本来就正确**的 `config.default.json`(已回滚);
教训: 抽取正则的字符类必须覆盖命名空间里实际出现的全部标识符字符。
② 文档初稿按**仓库态**写「随包 4 个 preset」⇒ 与真实发布态(3 个)不符。

全量探针 + smoke 38 套全绿(逐个退出码复跑)。

## v0.16.0 (2026-11-15) —— 工具说明机制化 + 决策面压缩目录

> 可校验锚: 源仓 commit `7934a51`(功能) + `839fd7b`/`e491cdd`/`ac53ac4`(标注初标三层时序缺陷逐层修复) + `2b78a13`(三层修复收口 + verify-track 判据修正 + 文档如实化) + `d2fe0ab`(MoA 盲审阻断批: P0 面板崩溃 + 6 项 P1 + 新增 client 渲染探针) + `3a10e19`(质量闸判据③ 动作词表→信息增益) + `20d3735`(说明长度纠正: 存储层不截断 + describe_tools) + `41453f3`(describe_tools 进执行面能力标签 + README/断言同步); 发布仓 tag `v0.16.0`。
> ★ 锚只列**已固化**的 commit(不列本文件自身的提交, 否则自引用即过时)。

用户诉求: **「工具说明需要补充, 做成稳定机制 —— 每个工具在发现时自动标注, 没有良好说明的工具提示标注;
工具都只有说明没有参数, 组装时只挂给 subagent, 省 token, 让 router 更精简也更准确。」**

★ 本版的**第一手实测数据**(2026-11-15, 从真实会话 `request/header` 拆包, 非估算):

| 面 | 工具数 | desc 字节 | param 字节 | 合计 |
|---|---|---|---|---|
| 主会话 cordis-deep | 98 | 40,811 | 47,136 | **87,947** |
| cordis-router 面 | 19 | 10,805 | 10,224 | **21,029** |
| illus 子会话 | 177 | 53,156 | 61,654 | 114,810 |

属性级 description 占参数体 **57.3%**(22,153/38,656)⇒ 剥参数能省 53.6% 的目录体积。

### ① 用户设想的两点修正(有实测与源码依据)

**「工具只有说明、没有参数」—— 对决策面成立, 对执行面不成立。**
宿主 `projectToolSchema()`(出模型, dsh-tools:367)与 `validateArgs()`(校验调用, :321)
读的是**同一个** `definition.parameters` 字段 ⇒ 剥了参数, 模型照样调, 执行时校验必挂
⇒ 那是**制造错调**, 不是省 token。
⇒ 正确切分 = **决策面**带「工具名 + 一句说明」, **执行面**带完整 schema。

**「组装时只要挂给 subagent 而不需要明确参数」—— 已是现状。**
`dispatch_composed(capabilities/tools)` 从来只收**名字**; token 成本不在组装调用上,
而在子代**每轮**重发的工具目录里。

### ② ★ 工具标注台账(新机制)

- **发现即自动初标**: 与闸门**同一发现点**(`syncLock` 内)采集运行时 definition.description,
  抽首句 + 去前缀噪声 + 截断(≤160B)⇒ 新工具一被发现就有初标, 不另开轮询。
- **人工优先**: `manual` 条目**永不被自动初标覆盖**; 清空则回落自动。
- **质量闸四条(可执行, 非主观打分)**: 非空 / ≥12B / 不是把工具名重念一遍 / 含动作性。
  不达闸 ⇒ 进**待标注队列**(面板计数 + 就地补写)。
- **落盘**: profile 目录 `annotations.json`; 失效名**保留不删**(同 lock 口径 ⇒ 来源恢复即复效)。
- **面板**: 新增「📝 工具说明」页签(全量表 + 待标注队列 + 逐件编辑)。

### ③ ★ 决策面压缩目录(L1)

决策面(router)需要的是「**能派哪些能力、每个能干什么**」, 而不是工具 schema。
新增**能力标签目录**(紧凑文本): `- 标签(件数): 用途`, 部署期静态生成并落盘,
由 `role-briefs` 注入**决策面角色**的 brief。

★ 实测收益(2026-11-15, 真实会话 request/header 拆包; 生产落盘文件实测):
  主会话 cordis-deep: 98 件 / desc 40,811B + param 47,136B = 87,947B;
  cordis-router 面 19 件: desc 10,805B + param 10,224B = 21,029B;
  本目录(9 标签, 覆盖 44 件工具的语义): **748B 完整文件**(正文 9 行 575B + 头部 2 行 172B;
  早期手算的 487B 是**不含头部**的正文口径 —— 本版统一用生产落盘实测值 748B)
  ⇒ 决策面以 748B 换来「全部标签 + 每个用途」, 原代价 21,029B 且只知道 19 个工具名。

★ 为什么是**部署期静态**而非会话内动态换面: 11-06 实测 cacheR 中位 86.3%,
会话内换面盈亏平衡 ≈16 轮/会话, 而实测每会话目录重发中位数仅 4 次 ⇒ 必然亏本
⇒ 正确形态 = 「部署期静态定面 + 会话期只增不减」。

★ 为什么**不剥参数**(源码级): 见 ①。`deferLoading` 在 pi-ai 路由下**直接过滤工具**
(`toolsOf` 只取 `!tool.deferLoading`)⇒ 是隐藏不是渐进披露 ⇒ 该路在当前路由不可用;
`tool-addition` 由宿主自动计算(agent-loop 比较前后工具集)⇒ 不能手动注入。

### ④ 新增 3 套探针 + 共用件

- `probe-annotations.mjs`(**30 项**): 自动初标 / 质量闸四条 / 人工优先 / 读写 / 失效保留 / 队列
  + **4 条变异通道**(去掉重念名判据 / 去掉人工优先 / 不落盘 / 不切首句)。
- `probe-capability-catalog.mjs`(**32 项**): 目录形态 / 体积 ≤1.5KB / 覆盖全部标签 /
  未知标签不编造 / 落盘 / brief 注入面 + **4 条变异通道**(漏标签 / 体积失控 / 编造语义 / 不落盘)。
- `probe-kit.mjs`: 抽取式探针的**共用件**(花括号计数抽取 / **字面量剥离器** / 静态符号检查 /
  结果累加器)。两支新探针共用它 ⇒ 将来一处修一处漏的漂移被消除。

★ 探针自身撞出的三处缺陷(全部为「假绿」类, 已修):
① **依赖自检的副作用污染**: 自检里调用了有副作用的 `setAnnotation` ⇒ 它按本次 build 的
   `ANNOT_PATH` 真落盘 ⇒ 污染断言目录 ⇒ 变异通道 M3a 永远不转红(假绿)。
   ⇒ 有副作用的函数改为**静态符号检查**, 写盘链另由独立 deps 副本的真落盘自检覆盖。
② **静态符号检查被文案骗**: 函数体里的文案(`"dispatch_composed(capabilities=...)"`)
   被当成函数调用 ⇒ 误报「未注入」⇒ 加**字面量剥离器**(剥注释与字符串, 保留模板 `${}` 表达式)。
③ **用例未隔离判据**: `A2d` 用例用 6B / 10B 的短串 ⇒ 先被**长度闸**拦下 ⇒ 判 thin 靠的是
   长度闸而非「重念名」闸 ⇒ 变异掉重念名判据时它照样 PASS(假绿)⇒ 换成 ≥12B 且仍重名的用例。

### ⑤ 面板

新增「📝 工具说明」页签 + 「🧪 能力标签」页签内的「📇 决策面目录」区(含体积账与复制)。

### ⑥ ★ 时序缺陷: 三层逐层挖出(生产实测, `839fd7b` → `e491cdd` → `ac53ac4`)

**这一节是本批最贵的教训**: 「发现即标注」的实现看起来只有一行, 实际踩了三层时序坑,
**每一层都是前一层修好后由生产实测暴露的**。记录全过程以免重犯。

| 层 | 现象 | 根因(源码级) | 修法 | commit |
|---|---|---|---|---|
| ① | `annotations.json` **根本不存在** | 初标排在 `TOOLS` 赋值之前 ⇒ 采集必得空集 ⇒ `changed` 恒 false ⇒ 从不落盘 | 初标挪到 `TOOLS` 赋值之后 | `839fd7b` |
| ② | 台账生成但**只 17 件且全是第三方插件工具**(官方原生件 0 件、MCP 22 件全缺; 覆盖 17/98) | 初标在 apply **立即执行段** ⇒ 只看得到**同步** `ctx.tools.register` 的第三方插件; 用 `ctx.effect` 注册的原生插件尚未注册 | 初标移进 `ctx.effect` 回调内 | `e491cdd` |
| ③ | 重启后台账 **updatedAt 纹丝不动**(仍 17 件) | 各插件的 `ctx.effect` **彼此独立调度** ⇒ **没有「所有插件都注册完」这个信号**可等 ⇒ 等多久都不对 | 初标改挂 **agent/created**(`gateAgent` 入口)—— 运行时**事实**: 那时工具面已完整 | `ac53ac4` |

**最终形态**：
- **决定性覆盖点** = `gateAgent` 入口（`agent/created`），位于 depth 分支**之前**
  ⇒ 主会话(depth0)路径也覆盖（`gateMain` 不调 `syncLock` ⇒ 主会话活动不触发初标）。
- **新名判据必须双轨**：全局层有新名 **或 本 agent 自己的面有新名**
  ★ 只看全局层 ⇒ 主会话 97 件全在全局层 ⇒ 稳态下**永不做全量遍历**
  ⇒ word/excel/ppt/illustrator 等**域工具永远不被标注**（单轨判据 = 隐性漏覆盖）。
- **成本分层**：全局层扫描每次都做（O(面大小)，极廉）；全量遍历仅在有新名时做
  ⇒ 稳态下每次 agent 诞生只付一次全局层扫描（agent/created 是**串行事件**，慢监听=会话创建卡死）。
- **apply 内不得有初标**（启动期无效形态，留着会误导后来者以为是覆盖点）。

**生产实测结果（2026-11-15 05:15 重启后）**：
`annotations.json` = **26,707B / 119 件**（85 达标 + 34 待补；MCP 36 件 + 原生 83 件）；
主会话面 **98/98 全覆盖**（MCP 22/22 + 原生 76/76）；台账 ⊆ lock 409 件（域工具 179 件
待对应域会话创建时被发现）。canary **退出码 0**（5 passed / 0 failed / 2 skipped）。

**router brief 注入实测**：`preset_dispatch(cordis-router)` 会话**逐字引用**了完整的
9 个标签目录（748B），并能准确列出全部标签名 ⇒ 决策面「知道能派哪些能力、每个能干什么」。

**判据固化**（`probe-annotations` A7 七项 + 4 条变异通道 M5/M6/M7/M8）：
★ 判据必须**行级锚定到同一个函数体内**，不能用「文件里首次出现」——
初标调用点分属不同函数，运行时语义完全不同：
`syncLock` 内（运行时触发）/ `annotationsInfo` 内（面板读取）/
`gateAgent` 内（★ 决定性覆盖点）/ `apply` 内（启动期，无效形态）
⇒ 「源码位置序」只在**同一函数体内**比较才成立。

### ⑦ ★ MoA 三路盲审的发现与修复(发布前阻断批)

盲审阵容: glm-flagship + kimi-flagship + minimax-flagship ⇒ 两路独立复现同一 P0
(产物为内部多模型审查运行目录)。**P0 是本批自己引入的**。

**P0(阻断发布)：「📝 工具说明」页签 100% 崩溃。**
两个行渲染器 `renderAnnotNeedRow` / `renderAnnotRow` 被定义在 `GatePanel` **之外**
(模块作用域), 却引用组件内的 `busy` / `saveAnnot` / `td` ⇒ 渲染期抛
`busy is not defined` ⇒ 该页签完全不可用(头号新功能报废)。
★ 37 套探针**全绿放行** —— 因为**没有任何探针真的渲染到那个页签**。

**P1 群**:
① `save()` 不重生成目录 ⇒ 改能力标签表后「保存(热生效)」但新建 router 会话读**旧目录**;
② `deriveNote` 按**字符**截断而常量名/文案都说「字节」⇒ 实测 22/120 件超 160B(最大 332B);
③ 动作词表缺口 ⇒ 生产 35 件 thin **全部**是词表缺口(「召回/物化/添加/实测/引用…」)
   ⇒ 待标注队列 71% 假阳性; 英文侧 `\bset\w*` 还会命中名词("Settings manager");
④ `renderRuledTable` 的 else 分支用 `groups` 而非 `tableGroups`
   ⇒ **preset 页丢「➕ 其他额外禁用」兜底组**(该角色 extra_deny 的件整组不渲染);
⑤ 「💾 存」按钮取 `e.target.value` ⇒ button 的 value 恒为空串 ⇒ 走**清除**分支而非保存;
⑥ 两支新探针把**生产常量复制进 deps** ⇒ 生产改词表/阈值时探针不红 ⇒ 判据锚在副本上。

**P2(本版如实写明, 未改)**:`DECISION_BRIEFS` 白名单只含 `cordis-router`
⇒ 决策面机制本版只兑现 1/N(`sci-foreman` 等未纳入); 「router / lead 系」的注释
与实现不符 ⇒ 注释已改为如实表述。

**修复要点**:
- ① P0: 两个渲染器**移进组件体内**(位置即契约: 引用组件内状态的渲染器必须定义在组件内);
- ② P1①: `save()` 落盘后按新配置重生成目录(写穿透);
- ③ P1②: 截断改按**字节**(不切碎多字节字符), 与常量名/文案一致;
- ④ P1③: 动作词表按**生产实测出现的真实动作**补齐; 英文侧加词尾约束减少名词误命中;
- ⑤ P1④: else 分支改用 `tableGroups`;
- ⑥ P1⑤: 「💾 存」从**输入框**取值(`e.currentTarget.parentNode.querySelector("input").value`);
- ⑦ P1⑥: 探针的生产常量改用**共用件 `probe-kit.extractConst` 从源码取真值**。

**新增 `probe-client-render.mjs`(20 项 + 4 条变异通道)** —— 补上「client 渲染零覆盖」这个
系统性空洞(既有 `client-smoke.mjs` 的 mock 数据让面板在 `if (!data || !draft) return`
**早退** ⇒ 新页签从未被渲染 ⇒ 逃逸)。本探针用**完整**面板数据逐页签真渲染。

★ 本探针自身撞出**三层假绿**(逐层修好才有判别力, 记录在此以免重犯):
① mock 的 `createElement` **不调用函数型 type** ⇒ `PanelSafe` 从未被调用 ⇒ GatePanel 根本没跑;
② `useState` 的 hook 索引**跨渲染不重置** ⇒ 第二次渲染起状态全错位 ⇒ 面板早退 ⇒
   除第一个页签外**全都从未真正渲染**;
③ `PanelSafe` 把异常**自捕获**成错误文案 ⇒ 「渲染不抛错」在真实 P0 形态下**仍绿**
   ⇒ 行为级判据必须是「渲染结果里**不得出现错误文案**」。
⇒ 终验: 真实 P0 形态下 R1/R1b **转红**, 错误原文 = `busy is not defined`
   (与 MoA 两路独立复现的结论一致) ⇒ 探针真能抓这类缺陷。

### ⑧ ★ 质量闸判据③: 动作词表 → 信息增益(再修一轮)

MoA 的 P1③ 指出「动作词表有缺口」后, 第一反应是**按生产实测扩词表** ——
扩完实测: thin 从 35 降到 30, 但**剩下 30 件仍然 100% 是词表缺口**
⇒ 扩表是**打地鼠**: 词表需要持续维护且永远滞后(生产语料里的动作表达无法穷举),
漏一个就误报一件「待标注」⇒ 面板那个计数退化成噪音。

⇒ 改用**信息增益**判据: 说明里必须含**工具名之外的实词**。

| 版本 | 判据 | 生产 120 件实测 |
|---|---|---|
| 初版 | 命中动作词表 | ok=85 / thin=35(35/35 是词表缺口) |
| 扩表 | 命中扩大的词表 | ok=90 / thin=30(**30/30 仍是词表缺口**) |
| **现行** | **相对工具名有信息增益** | **ok=118 / thin=2** |

★ 剩下 2 件恰是**真该人工补写**的:
`mcp__paddleocr__paddleocr_vl`("PaddleOCR paddleocr_vl tool" 纯重念工具名)、
`exit_plan_mode`("Use only in plan mode" 说的是**约束**不是**用途**)。

★ **信息增益判据不需要任何需维护的词表** ⇒ 不会过时、不会假绿假红;
且它天然覆盖了「只是重念工具名」这个旧判据(说明只由工具名自身的词组成 ⇒ 零增益)
⇒ 旧判据在实测中**冗余**(去掉它判定不变)⇒ 已删。

★ 同批还修了两处**上游缺陷**(MoA 未列, 本轮实测撞出):
① **省略号字节预算**: 省略号「…」在 UTF-8 占 **3 字节**, 预算按 1 字节留
   ⇒ 成品 162B > 160B ⇒ 生产 20 件超限 ⇒ 改按省略号实际字节数留预算;
   并补断言 A1e/A1f(用**中文**用例 + **字节**判定 —— 原 A1c 用 ASCII + 字符数
   ⇒ 无判别力)。
② **长度闸无变异通道**: 补 M1c/M1d(且用例须**只踩长度闸**: 用「读文本」而非「读」——
   后者同时踩信息增益闸 ⇒ 去掉长度闸仍被它拦下 ⇒ 假失败)。

探针 54 pass / 0 fail(10 条变异通道); 全量 38 套全绿。

### ⑨ ★ 说明长度纠正: 存储层不截断 + 模型侧查询工具(用户裁定 2026-11-15 06:08)

用户指出: **「不能过于局限名称配词, 太短会抑制工具可用性, 与分配精度」**。

**实测证实这是真问题**(不是观感之争): 上一版把自动初标截断到 160 字节,
主会话面 98 件里 **93 件被截断**, 累计丢 **31,297B**
(原始 description 40,811B → 落盘 10,938B, **丢 77%**);
且被砍掉的恰是**区分维度**:
`explain_gate` 的归因档位清单(只剩前两档)、`read_tool_result` 的 "by callId"、
`dsh_web_restart` 的「连鉴权网关、frp 链路」等后果说明
⇒ 说明残缺 ⇒ 模型按残缺语义分配 ⇒ **抑制可用性与分配精度**。

**现行形态(存储与显示分离)**:
- **存储层**(`annotations.json` 的 `note`)= **完整**说明(只去前缀噪声, **不截断**);
- **显示层**(面板列表的 `summary`)= 由完整说明**派生**的短摘要(≤160B), **不回写台账**;
- **模型侧查询**(新增工具 `describe_tools`)= 返回**完整**说明, 模型按需查证。

★ 为什么必须有**模型侧查询工具**: 完整说明存盘后**只有面板读得到** ⇒ 模型看不到
⇒ 「保存完整说明」若没有模型侧出口, 只是存了一堆模型读不到的文本 ⇒ 诉求等于没落地。
★ **不进系统提示**(否则每轮带全量, 成本高且挤占注意力)⇒ **零常驻成本 + 完整信息可得**。
★ 保留「首句 + 去前缀噪声」: 去掉的是**噪声**不是信息 ⇒ 不影响分配精度。

判据固化(probe-annotations): A1c/A1h 守「存储层不截断」; A1d/A1e/A1f/A1g 守
「显示层摘要字节上限与省略号收尾」; M10 还原「存储层截断」⇒ 必须转红;
M11 断言模型侧查询工具已注册; A7f 判据**精确化**为「apply 体内**立即执行段**无初标」
(粗判据会把 `describe_tools` 的合法运行时采集误报成回归)。

探针 61 pass / 0 fail(12 条变异通道); 全量 38 套全绿。

### §⑩ 用户裁定纠正: `describe_tools` 进**编排面**(2026-11-15 12:5x)

> 本节记于 v0.16.0 发布**之后**的补批(用户裁定), 故不在上方锚列表内 —— 锚只列已固化的 commit。

**用户裁定(原话)**: 「describe_tools 应该进入的, 因为不知道工具是什么, 那么 router 就很难编排工具。」

★ 本条**推翻**了我方先前的判断。先前判「编排面刻意不含 describe_tools」, 理由是
「它们不执行工具, 给出全量说明只增加面与注意力」—— **该理由不成立**:
派单方若看不到每件工具能干啥的**完整说明**, 就无法可靠地编排工具 ⇒ 编排面
恰恰**更需要**这个查证入口(与执行面同源的需求, 不是例外)。

★ 落地三处(生产 config, 热读 ⇒ 对之后创建的会话立即生效):
| 位置 | 变更 | 语义 |
|---|---|---|
| `capabilities.router` | 19 → **20** 件(+`describe_tools`) | 组装面(编排者)拿到查证入口 |
| `capabilities.orchestrator` | 4 → **5** 件(+`describe_tools`) | 同上 |
| `main_preset_allow["cordis-router"]` | **新设** 20 件(19 旧名单 + `describe_tools`) | 拆双语义: 子代侧 `preset_allow`(豁免集)逐字不动, 主会话侧显式正面清单 |

★ 第三处的必要性(实测坐实): `cordis-router` 主会话原先**回落到**共用键
`preset_allow["cordis-router"]`(19 件 keep-only)⇒ **主会话的真 router 拿不到
describe_tools** ⇒ 用户指出的问题在**最该修的那条路径**上确实存在。
`resolveMainAllow` 的 `pick-first-valid` 语义使 `main_preset_allow` 一旦配齐即生效,
且 `allowFallbacks()` 对账面板里该 preset 不再列为「双语义回落」。

★ 实测验收(编排面):
- `dispatch_composed(capabilities=["orchestrator"])` ⇒ 面 **allow=5**(含 describe_tools);
  子代理两次调用成功: `keyword="search"` 返 **23 件**、具名查 2 件返 2 件,
  且**含面外工具**(如 `generate_image`)并正确标「不在你的工具面内」;
- 普通 preset 子代(cordis-sub)实测 `describe_tools` 调用成功、无参数时返 **122 件**;
- `dispatch_composed(capabilities=["router"])` **被组装闸拒** —— 该标签含
  `preset_dispatch`/`preset_send_message`/`ask_user_question` 三件 baseline_deny
  ⇒ 治理底线正确生效(不是本次改动引入, 是 `router` 标签既有内容)。

★ 机制要点: 说明台账是**全库**的(不限本面), 「可见」只作标注 ⇒ 编排面能查到
面外工具的完整说明 ⇒ 「不知道工具是什么 ⇒ 难编排」这一缺口被真正堵住。

★ 文档同步: README / README.zh.md 的「编排面刻意不含」段已改写为「所有标签均含」;
`docs/tool-annotations.md` 的模型侧查询行同步; 源码注释记录本次裁定与理由。

## v0.15.2 (2026-11-14) —— explain_gate 域会话可见化 + 输出完整性修复

> 可校验锚: 源仓 commit `caf3782`; 发布仓 tag `v0.15.2`。
> ★ 锚只列**已固化**的 commit(不列本文件自身的提交, 否则自引用即过时)。

用户诉求: **「所有工具都可按 preset 禁用」原则的延伸** —— 治理要「如实执行 + 告知后果」，
那么**告知**这一环本身就不该被治理裁掉。`explain_gate` 是唯一能说清「我缺了什么、被谁裁的」
的工具，却因被列在底线闸里而**所有域会话都看不见** ⇒ 域会话只能口头自报「没有这个工具」，
而口头自报恰恰是排查「工具不见了」时最不可信的一环。

### ① 生产配置: `explain_gate` 挪出 `baseline_deny`(71 → 70 件)

用户裁决采纳**方案 A**（挪出底线闸）而非方案 B（在各域 `preset_allow` 里逐档加回）：

- A = 改**规则**（分类修正）；B = 加**例外** ⇒ 例外清单天生比规则脆弱、需逐档维护、
  漏了无提示；A 覆盖所有子代（含未来新装的 preset），B 只覆盖显式加过的档；
- ★ A 之后仍可用 B 做**单点收紧** ⇒ 不是二选一。

**为何只改配置不改代码**：`explain_gate` **不在** host 内置 `DEFAULT_BASELINE`
（内置 40 件 vs 生产 71 件）⇒ 只改生产 config 一行；随包样板 `config.default.json`
本来就没有它 ⇒ 新装用户不受影响 ⇒ 这是**生产环境的一次性历史遗留**，不是设计的一部分。

**生效机制（实测）**：`readConfig` 现读无缓存 + 裁剪发生在 `agent/created`
⇒ 改 config 对之后创建的 agent 立即生效，**无需重启**（host 代码改动才需重启）。

**边界**：`dispatch_composed` 的动态组装子代走 keep-only 精确 allow 名单 ⇒ 那类子代仍
不可见（非缺陷，是「精确指定的面」的固有语义）。

### ② 岗位引导: `_common.md` 增「缺工具先自查」条

原引导只说「缺工具如实报告面内无此工具」⇒ 域子代报告不出「被谁裁的」⇒ 缺了归因，
主会话无法定位。新增：先调 `explain_gate` 看缺了什么、被哪条规则裁的，并给出
reason ↔ 修订动作的对应；`explain_gate` 只读，**修订一律由主会话在面板执行**。

### ③ ★ 输出完整性修复(由域子代理实测发现的硬伤)

旧 render 只展开前 **20** 条明细，抬头却报**全量**件数 ⇒ 域会话看到「裁 61 件」只有
20 条 ⇒ **看不到全貌** ⇒ 违反铁律「报 N 件必须列 M 条(M<N) 且不声明」。

★ 该缺陷由 **word-deep 域子代理自行发现** —— 域会话终于有了自查能力，
第一件事就是发现诊断工具自己说得不完整。

**修法**：两层输出 —— ① **按归因分组的完整汇总**（件数永不截断，这才是「缺了什么」的
完整答案，且几十件往往只落在几个 reason 上）；② 逐件明细上限提到 200，且**显式标注**
还有多少件未展开。

### ④ 新增第 30 套探针 `probe-explain-render-full.mjs`(11 项)

从 host.v2.mjs **源码抽取** render（与生产同一份文本，不复写 ⇒ 永不分叉）驱动：
计数与明细一致 / 旧症状已消 / 汇总件数总和 == 总数 / 汇总降序 / 空裁剪 / 超上限显式声明 /
汇总不受明细上限影响 + 2 条变异通道。

★ 探针自身两处缺陷（本轮实测撞见并修掉）：

- 抽取器用 `indexOf("render: (_a, value) => {")` 取**全局第一个** ⇒ 命中的是
  **list_agent_presets 的同名签名** render ⇒ 测的根本不是 `explain_gate` ⇒ 全红假失败
  ⇒ 改为**锚在 `explain_gate` 注册块内**再找 render；
- **变异通道判据写反了**：初版断言「变异后计数与明细不符」，但本修复加了「显式声明未展开数」
  ⇒ 即便 LIMIT 调小计数仍自洽（20 + 声明 41 = 61）⇒ **缺陷根本没被检出**
  ⇒ 正确判据是「**缺陷能被检出**」：造一个「计数与明细不符**且不声明**」的变异体，
  探针必须转红。

### ⑤ 文档更正: 档 2 的事实基础

`docs/preset-policy.md` §3.6 原写「档 2 需治理授权」—— **与事实不符**：
`effectiveDeny()` 里底线闸的豁免集**就是** `preset_allow[preset]`
（`base ∪ pending − exempt`）⇒ **「豁免底线闸」早已是既有能力**且已在生产使用
（illus-deep 6 件 / aigen-deep 6 件 / cordis-router 4 件与底线闸的交集）
⇒ 不需新授权。准确表述 = **不实现独立配置入口**；且建议**先拆 `preset_allow` 双语义**，
档 2 随之成为「已有语义的正式命名」，不新增能力、不新增语义面。

### 验证

- **30 套探针全绿零异常**（本批新增第 30 套）；
- **生产实测**：`preset_dispatch(word-deep)` 内 `explain_gate` 可见且调用成功，
  面 **176 → 177**（自报 `可见 177/238 | 裁 61 件`），输出为两层格式，
  域子代理独立核对「抬头 61 = 明细 61 条 = 汇总 61 件」且 `177 + 61 = 238` 自洽；
- **canary 退出码 0**：C1 转绿（进程晚于源码落盘）/ C2 状态分布不变 / C3 无降级 /
  C4 缩面 **0 组**（`word-deep` 174 → 177 显示 🟢 变大）/ C5 配置指纹已变
  ⇒ 报「不可比」而非「回归」（改了配置就不拿旧基线判回归 = 可比性闸的正确行为）。

## v0.15.1 (2026-11-14) —— 补发批(0.15.0 已发布后才补齐的三项入包内容)

> 可校验锚: 源仓 commit `39c8789`(本批主体) / `8b2b8bb`(canary 生产位形态判别)
> / `ac0ae1d`(账实不符修正 + 基线劫持路径封堵); 发布仓 tag `v0.15.1`。
> ★ 锚只列**已固化**的 commit(不列本文件自身的提交, 否则自引用即过时)。

**为什么单独发补丁版而不是重发 0.15.0**: npm 不允许同版本号重发。0.15.0 发布后
又补了三项**会进包**的内容, 故只能升号。

### 本批补齐的三项(0.15.0 的 npm 包里缺这三项)

| 项 | 内容 | 0.15.0 包里有? |
|---|---|---|
| ① `explain_gate` 归因补 `preset` 态 | lock 的 state 有四态(seen/pending/forced/preset); preset 态工具若不可见, 原链会落到 `dtg-unknown`(= 报告缺失) ⇒ 补一档「preset 自带工具(<preset>)(不在本会话的挂载范围)」。★ 放**最后**: preset 态是「归属」而非「裁剪原因」, 不能盖住更具体的归因 | ❌ 缺 |
| ② `config.default.json` 补 `preset_rules` 样板 | 三通道(deny / exempt / allow)+ 非法值 fail-loud 说明; 新用户照着填 | ❌ 缺 |
| ③ 全链流程图 + canary 文档两节 | `docs/gate-flow-v015.drawio` + `.png`(三层来源→记账层→执法层→可见面→explain_gate→面板, 逻辑全部从源码核对); canary 文档补「explain_gate 是什么」「挪出 baseline_deny 的效果」两节 ⇒ 补齐域会话无法自查的能力缺口 | ❌ 缺(4 件) |

⇒ 导出物 31 件 → **33 件**; `host.v2.mjs` / `config.default.json` / `docs/canary-v015.md` 三个文件内容与 0.15.0 包不同。

### 顺带修正的既有缺陷

- `scripts/canary-v015.mjs` 的版本断言硬编码 `0.15.0` ⇒ 升版后必然假红 ⇒ 改为读源仓 `package.json` 的版本号做比对;
- 同脚本 C1 的「进程启动时间晚于改动落盘」阈值硬编码 `2026-11-14T02:40:00Z` ⇒ 后续任何改动都会让该判据**假绿**
  ⇒ 改为比对**源码文件 mtime**(改动落盘时间)与进程启动时间, 阈值不再写死;
- 同脚本 C1 的「生产包版本 == 源仓版本」断言在**开发形态**(生产位是源仓 symlink)下**恒真**
  ⇒ 零判别力(读的是同一个 `package.json`)⇒ 按 `lstat` 判别安装形态, 开发形态下
  标为「无判别力」不充绿, 真判据交给 mtime 那条; 发布形态(真实目录)下版本断言照常生效;
- 同脚本 C1 的详情文案写死「⇒ 早于落盘 ⇒ 仍是旧码」, 条件成立(PASS)时仍显示
  ⇒ 文案与结论相反 ⇒ 改为随判定翻转。

### ★ 封堵一条迁移闸门假绿路径(实测发现的真缺陷)

**路径**: `scripts/probe-golden-baseline.mjs` 无位置参数时默认写
`scripts/golden/<时间戳>/` ⇒ 任何「跑一遍全量探针」的批量回归都会在 golden
目录**遗留垃圾目录**(实测: 批量循环跑一次即多出一个时间戳目录)
⇒ 而 canary C4 取基线的逻辑是 `readdirSync(goldenDir).sort()` 取**末位**目录
⇒ 垃圾目录时间戳只要更新就会被当成「迁移前基线」
⇒ C4/C5 变成「拿自己刚采的快照和自己比」= 恒等于无 ⇒ **迁移闸门假绿**。

**双重修法**:

- **探针侧**: 无位置参数时**只读不落盘**(写出必须显式指定 outDir, 由人决定
  目录名与位置)。★ 判据用 `outIdx < 0` 而非 `!outIdx` —— `findIndex` 未命中
  是 `-1`, `!(-1) === false` ⇒ 首版守卫形同虚设(实测无参数照旧落盘)。
- **canary 侧**: 基线选取改双保险 —— ① 基线必须带显式 role 标记(golden.json 的
  `role` 含 `migration-gate-baseline`), 采集产物一律不算基线; ② 多份合格时取
  配置指纹与当前一致者, 仍多份则取 `collectedAt` **最早**者(= 真正的迁移前)。

**效果实测**: 旧逻辑一直拿覆盖面窄的 3 组快照当基线; 新逻辑正确选中 8 组迁移
闸门基准 ⇒ C4 覆盖面 3 组 → 8 组, 且如实显示 `illus-deep 60→158` /
`word-deep 174→176` 两组**变大**(P0 修域工具误杀的效果), 缩面 0 组。
**变异验证**: 造一个时间戳最新(`9999-…`)的无 role 垃圾目录 ⇒ canary 仍选中
正确基准 ⇒ 劫持被挡住(旧逻辑此时会选中垃圾目录)。

### 回归

28 套探针全绿零异常(打包时点); 发布链 A6/A16/A17/A18 全绿。

★ 第 29 套 `scripts/probe-explain-preset-attr.mjs`(explain_gate 的 preset 态归因
可达性 + 优先级)是在**本包定稿之后**新增的, 不在本包内 —— 它坐实了 ① 的归因
档**可达且优先级正确**(非死代码), 变异通道证明该断言有判别力。

## v0.15.0 (2026-11-14) —— preset 工具面配方批(域工具误杀根治 + 每 preset 一份配置)

用户诉求(跨三轮对话收敛): **"是不是应该基于每个 preset, 有一个专有工具过滤的配置?
就每个 preset 可以彻底避免筛选的白名单?"**

调研中挖出**比原诉求更严重的生产故障**, 故本批以「根治故障」为主、配方为辅。

### 故障 A: 域 preset 自带工具被治理闸门整批误杀(实测坐实)

`preset_dispatch(preset=illus-deep)` 实测会话**仅 60 件工具**, 67 件 `mcp__illustrator__*` +
29 件 `mcp__illustrator-vec__*` **一件不可见** —— 而该 preset 的岗位引导明确承诺
「Illustrator 绘图域, 67 绘图工具」。台账逐字坐实:

```json
{"preset":"illus-deep","depth":1,"denied":154,
 "pendingDenied":["mcp__illustrator-vec__…","mcp__illustrator__…"],"visibleAfter":60}
```

**根因链**(每环有源码/实测支撑):

1. preset 行注册的工具落在 **preset 层 = agent 的父层**(非 own 层)
   ⇒ 工具名进 `view(agent).restrictableNames`(`dsh-tools/lib/index.js:489-491`);
2. `syncLock` 把 known 里所有没见过的新名一律建 `pending`(`host.v2.mjs:356-374`);
3. `pendingDeny` 无差别并入 deny 集(`host.v2.mjs:376-388`)
   ⇒ 域 preset 被自己的闸门杀了自己的工具。

**生产 lock 409 件逐件量化**: pending 280 / ∩`baseline_deny` **0** / 其中域工具 **278**
(illustrator 96 / word 120 / excel 59 / ppt 3) / 全局层 ∩ preset 层 **0**
⇒ **278 件误杀 100% 由 autoDenyNew 自动闸门造成, 用户一条配置都没写**。

**修法**(来源感知 pending):

- 新名按**来源**分类: 全局层 → `pending`(闸门拦) / preset 层 → `preset`(只记账, 不进 deny 集);
- **存量 pending 重判**: 已存在的 pending 若不属全局层 ⇒ 改判 `preset`
  (★ 关键: 改入参**不会**让已存在的 280 个 pending 自动消失, 重判是修复闭环的必要环节);
- 重判**只降级不反向**, 且只动 `pending` 不动 `seen`/`forced`;
- preset 层新名仍写进 lock(标 `state:"preset"`)⇒ 不产生审计盲区。

### 故障 B: 同构的域 preset, 3 个完好 1 个全灭 ⇒ 机制缺陷非配置疏漏

| preset | 声明应有 | 实测面 | 差集 |
|---|---|---|---|
| illus-deep | 156 | **60** | −96(域工具全灭) |
| word-deep | 174 | 174 | 0 |
| excel-deep | 113 | 113 | 0 |
| ppt-deep | 57 | 57 | 0 |

word/excel/ppt 侥幸完好是因为 `preset_allow` 抄全了各自 MCP 的全部工具名
(word 120 / excel 59 / ppt 3)⇒ **现状要求用户逐件抄写每个域 preset 的全部 MCP 工具名**,
MCP server 一升级就得重抄 —— 不可持续的配置形态。

### 本批交付

**① 来源归属表**(`profile/origin.json`)—— 每 preset 一份「它自带的工具」的真相:

- 运行时权威 = `agentPresets.composedPreset(ctx)`(官方只读入口, 沿
  `generationFor` → `scopeParentOf` 解析, `composeFrom` 继承分支也正确)
  + `view(agent).knownNames ∖ view(undefined).knownNames`(非全局层 ⇒ 必来自 preset 层);
- 静态兜底 = 从 profile patch / 包内 patch 扫 preset 块的 `serverName`
  ⇒ 覆盖**尚未 mount** 的 preset(实测 15 个 profile preset 中 8 个带 MCP server);
- 增量合并(并集去重, 不丢历史) + 每次 agent 创建时自动补全 + 损坏时重建不崩;
- ★ 不用 `view(presetScopeKey)`: `registry.generations` 是私有 Map, 无公开入口。

**② 按 MCP server 自动归类** —— 取代 `client.js` 硬编码的 7 组 40 件:

`mcp__<server>__*` 按 server 成组 / `dsh_*` 第三方插件组 / `moa_*` MoA 组 / 其余原生组
⇒ **新装 MCP server 天然有组可归, 不必改代码**(原形态: 已知 409 件里 369 件无组,
新装工具只能裸列在「未裁决」区)。硬编码表降级为**回退**(host 不可用时才用)。

**③ `preset_rules` 三通道**(用户要的「每 preset 一份专属配置」):

```jsonc
"preset_rules": { "<presetId>": { "deny": [], "exempt": ["auto"], "allow": null } }
```

- `deny` = 用户显式禁用 —— 最强, **无豁免**(`preset_allow` 的豁免权对它无效);
- `exempt` = 豁免哪些自动机制 —— 本期**只支持 `"auto"`**(豁免 autoDenyNew 自动闸门),
  **只影响 pending 通道**, 是 **per-preset** 的(豁免 A 不影响 B);
  底线闸与显式禁用**照常生效**;
- `allow` = 严格 keep-only 正面清单 —— **可选, 默认不启用**
  (★ 五路异构盲审一致: keep-only 会裁掉域 preset 自己的工具,
  生产先例 = `role-briefs` v0.7.1「allow 17 ⇒ visible 6」; 故降为可选严格模式);
- 非法配置 **fail-loud**: 读侧(该 preset 规则不生效但会话照跑)与
  写侧(拒绝整次保存、不落盘半份配置)两层口径一致 ⇒ 不出现「保存成功但运行期忽略」。

**④ `preset_allow` 双语义拆键**(裁决③):

同一张表两种强度(主会话侧 = keep-only 正面清单 / 子代侧 = baseline 豁免集)⇒
拆为 `preset_allow`(子代, 语义逐字不变) + `main_preset_allow`(主会话)。
**唯一的行为变更 = 回落读从静默改为显式告警**(台账 `allow-fallback` 事件 + 面板可见 +
可一键拆分/撤销)⇒ 未拆分的 preset 主会话面与 v0.14.5 **逐件一致**(零缩面)。

**⑤ 面板**: 逐 preset「天然完整面」(用户不写工具名)、自动归类、专属配置编辑面、
拆键按钮、`explain_gate` 补 `preset_rules.deny` 归因(原先报 `dtg-unknown` = 报告缺失)。

### 顺带修正的既有缺陷

- `renderRuledTable` 的 `shown` 原来用 `GROUPS` 而非 `tableGroups`
  ⇒ 按角色页渲染的是**全局组**而非该角色的组;
- `explain_gate` 未认 `main_preset_extra_deny` 之外的 `preset_rules.deny`(补齐);
- 探针纪律: 既有探针锚在具体变量名 `GROUPS.flatMap(groupMembers)` 上 ⇒ 重构后误报
  ⇒ 改为断**语义**而非**写法**(本批沉淀的纪律)。

### 迁移与闸门

- **零缩面保证**: 旧键全部保留读时语义; 未配 `preset_rules` 的 preset 与 v0.14.5 逐件一致;
- **golden 基线闸门**: 逐 `preset × depth` 采集运行面(visibleAfter/denied/missing),
  迁移前后逐件 diff; 差集非空(面**变小**)⇒ 回滚;
  ★ 三道可比性闸: 时间下界 / 配置指纹 / 每组 ts
  (台账是跨版本历史累积, 882/909 条产自旧配置时代, 不可直接当基线);
- 沙箱七步已过(test profile 3081: dtg 新版加载零异常、无 DEGRADED、hash 对账一致)。

### 探针

27 套探针全绿零回归; 本批新增 4 套(`probe-source-pending` 18 项 / `probe-allow-split` 18 项 /
`probe-preset-rules` 22 项 / `probe-origin-groups` 19 项 / `probe-client-groups` 14 项 /
`probe-sandbox-p0` 14 项 / `probe-golden-baseline` 闸门工具), 每条断言配变异通道
(判别力 = **自己那条**必须转红) + 阴性对照。

## v0.14.5 (2026-11-13) —— router 漏装根因修复批(自治理误杀 + 两件从未注册)

用户报的现象: **"router 角色不能很好地组装相应的工具, 总是漏装或者不装相应的工具。"**

### 症状(生产台账 5 条 depth0 router 记录恒定)

```
mode=allow  denied=19  allowed=17  missing=[ask_user_question, web_fetch]  visibleAfter=6
```

**允许了 17 件却只可见 6 件** —— 允许清单与实际可见面严重不符。

### 根因: 不是宿主 bug, 是 dtg 自己两套裁剪叠加

调查: qwen4-max-preview 子代理(只读)+ 主会话独立复核三环(file:line 级)。

**① 落点错** —— `role-briefs.mjs` 的 v0.7.1「正面清单自治理」在 **preset 注册期**执行。
`role-brief` 行挂在 preset 树内 ⇒ 其 ctx 的 scope = **preset generation key**
(`dsh-agent-preset-registry/lib/index.js:511-513` `createScope(this.owner, key)` →
`:219-236` `mountPreset` 在该 ctx 建树)。而 generation 又是 agent scope 的**父**
(`:684-686` `bindScopeParent(key, generation.key)`) ⇒ 这份 restriction 被
**所有 router 会话共享**、重启后按同逻辑重建、**恒久存在**。

**② 视角错** —— 自治理用**无参 `view()`** = 纯全局层(`dsh-tools/lib/index.js:477-488`,
scope=undefined ⇒ chainLayers 空、inherited 仅 global) ⇒ `preset_allow` 19 件里
当时只有 6 件在全局层 ⇒ generation 层被永久钉上 allow-6:
- **9 件 preset 行工具**(`subagent` / `subagent_fork` / `interrupt_agent` /
  `list_agents` / `send_message` / `list_subagent_models` / `workflow` /
  `todo_write` / `skill`)注册在 generation 层、**从不是全局工具** ⇒ 必被排除;
- **2 件 illus 全局工具**(`preset_dispatch` / `preset_send_message`)虽是全局行,
  但**晚于** router preset 激活才注册 ⇒ 执行时不在全球视图 ⇒ 也被排除。

**③ 交集放大** —— `gateMain` 的 `restrict({allow:17})` 落 agent own 层, 但可见性 =
`layers.every(layer => layer.admits(name))` **含祖先层**(`dsh-tools:492`,
chainLayers 走 scope 父子链 `dsh-scope:162-169`)
⇒ visible = 继承集 ∩ generationAllow6 ∩ agentAllow17 = **6**。

实测可见集(会话日志 `request/header.tools` 解压实证, 非推断):
`add_note, dispatch_composed, list_agent_presets, note_recent, note_search,
working_directory` —— 该会话 8 次 tool/call 全在这 6 件内, **主派单通道 `subagent`
一次都没用上**。

### 修法

**① 删掉 `role-briefs.mjs` 的自治理整段**(原 `:80-106`, 引入自 `a5d7791` v0.7.1)。

它**本就是冗余**: 建它的初衷是"手开会话 `header.agentPreset` 不回写、`gateMain`
判身份恒错"(见 `a5d7791` 提交说明)。但生产台账 **5 条 depth0 router 记录全部
`preset=cordis-router`** ⇒ `gateMain` 本就能识别手开 router 会话并施加正面清单制
⇒ 这份自治理纯属冗余且有害。删除后本插件职责 = **只注入 prompt 引导**。

★ **连带面已核实(生产台账取证)**: 挂 `role-brief` 的 preset 在**两处**声明 ——
包内 patch 的 4 个(`cordis-router` / `cordis-sub` / `dtg-shell` / `sci-lite`)与
生产 profile patch 的 14 个(`sci-*` / `illus-deep` / `word-deep` / `excel-deep` /
`ppt-deep` / `paint-deep` / `gallery-deep` / `aigen-deep` / `cordis-deep-ptc`)。
自治理按 brief 名读 `config.preset_allow[brief]`, 故只有**既挂了 role-brief 又在
`preset_allow` 有键**的会被命中 = `cordis-router` + `illus-deep` / `word-deep` /
`excel-deep` / `ppt-deep` / `aigen-deep`。

**实测五个域会话零影响**: 生产台账里这五个 preset 的记录**全部 depth=1**(子代路径,
走 `gateAgent` 的豁免制), **从无 depth=0**; 且全生产 `mode=allow` 的记录**只有 5 条,
全部是 depth0 + cordis-router** ⇒ 自治理在生产**只影响过 router 主会话**,
域会话从未被它碰过 ⇒ 删除对它们**零影响**。

★ 另: 生产 preset 声明有**两个来源**, 排查时必须同时查 ——
① profile 的 `~/.dsh/profiles/web/cordis.patch.yml`(生产 15 个 preset, **无** router);
② **包内** `node_modules/dsh-depth-tool-gate/cordis.patch.yml`(由包 `package.json`
的 `dsh.bundle.patch` 声明, 含 cordis-router 等 4 个) ⇒ 生产 node_modules 是源仓
symlink ⇒ 改源仓那份 = 改生产真正加载的那份。

**② router preset 补挂两行**: `tool-ask-user` + `tool-web`(`fetch: true` /
`search: false`)。这两件原先**根本没注册**(router 段无该行, 全局也无)
⇒ 任何层都不存在 ⇒ 不在 `restrictableNames` ⇒ 报 missing、模型调不到;
而 router brief 明确承诺要用它们(「信息不足先向用户澄清再派单」/「唯一例外
web_fetch(用户消息带链接时看一眼以判断派单)」)。
★ `preset_allow["cordis-router"]` 19 件**本来就含这两件**(当初照 brief 写的)
⇒ 补挂后名单正好对上, **无需改生产配置**。

### 服务依赖安全性(生产先例坐实)

`tool-ask-user` 的 inject = `["tools", "userQuestions"]`
(`dsh-tool-ask-user/lib/index.js:216`) ⇒ 若 `userQuestions` 服务不在该 preset 的
scope 链里, preset 挂载会因 `leakedServices` 抛错 ⇒ **生产启动失败级**风险。

实测坐实安全: 生产 profile patch 里有 **10 处 `tool-ask-user` 启用行**(sci 系列 /
word-deep / excel-deep / illus-deep 等), 那些 preset **每天成功挂载**(台账 depth0/
depth1 记录为证) ⇒ 该挂法在生产已被先例证明安全。
官方 `@deepseek-ai/dsh-web-app` 的 `presets/cordis.patch.yml:111-119` 也是**同款挂法**
(preset 顶层、delegation 组外、`tool-ask-user` 启用 + `tool-web` 带 `fetch: true`)
⇒ 本批改法与官方先例同构。
★ 本批比官方多一行 `search: false`(router brief 明确「不检索库(web_search/MCP)」)
⇒ 与 `cordis-sub` 段的 fetch/search 组合刻意不同, 已在代码注释写明。

### 判别力自证

新增 `scripts/probe-router-v145.mjs`: **13 条断言 × 2 轮 + 阴性对照 = 27 项**。
第二轮每条断言配一个**内存变异**(回退到修复前的样子)⇒ 必须转红; 第三轮阴性
对照证明按内容判定。变异全程只改内存字符串, 不落盘不碰生产。

★ 探针自身修正两处(v0.14.4 的教训延续): ①「不再读 preset_allow」这条断言改为
**只看代码不看注释**(注释必须留沿革说明, 那不是"读配置做裁剪");
②「两行在 delegation 组外」这条的变异体改为**真的把行移进组内**(原先只改 id 名
⇒ 断言仍绿 = 无判别力)。

### 未修项(如实记录)

- `ask_user_question` / `web_fetch` 修好后**主会话面**应恢复到 17+2 = 19 件,
  但**子代侧**(`cordis-sub`)不挂 `tool-ask-user`(其 `:147-149` 明确 `disabled: true`),
  故子代面不含它 —— 属**有意设计**(子代理不该向用户提问), 不是漏装。
- `preset_dispatch` / `preset_send_message` 两件 illus 全局工具**晚注册**问题:
  删自治理后它们不再被 generation allow-6 误杀, 但若 `gateMain` 执行时它们仍未
  注册, 仍会落 missing —— 需在重启后实测确认。

## v0.14.4 (2026-11-13) —— 渲染面唯一 + 子代全量可裁 + 文案诚实批

用户报的现象: **"我看到 yuanbao 有重复"** —— 面板上同一件工具出现两遍。本批修三宗缺陷
(前两宗是 v0.14.3 自己引入/遗留的), 并把 MoA 盲审指出的残留一并清掉。

### P1-1 常用件双份渲染(用户报的直接原因)

| 区块 | 来源集合 | v0.14.3 状态 |
|---|---|---|
| 「未裁决工具」 | `snap.restrictable − 已裁决` | **不减任何集合** ⇒ 常用件在此 |
| 「🟢 常用件」 | `KEEP_LIST ∩ 运行时` | 也在此 ⇒ **同一件渲染两遍** |

实测重复 **13 件**: `read/write/edit/glob/grep/web_search/web_fetch/todo_write/skill/
job_list/job_output/job_kill/mcp__yuanbao-search__SearchPro`。

**v0.14.3 撤销排除的理由是错的**: 我当时写"排除后常用件不可禁, 要留在未裁决区才能勾" ——
但**常用件区本就带两层勾选框**(v0.14.2 源码已核, checkbox 直连 draft), 排除只影响
"未裁决区"这一处**展示**, 不影响可禁性。

修法: 未裁决区排除常用件; **常用件区保留两层勾选** ⇒ 渲染面唯一 + 可禁性守恒。
★ 元教训: **「从 A 区排除」≠「从 B 区移除」** —— 先确认 B 区是否另有勾选入口。

### P1-2 子代按角色页无运行时兜底 ⇒ "所有工具都能按 preset 禁用"只落地一半

v0.14.3 只给**主会话**按角色页补了全量候选池(`mainRoleExtra`), **子代按角色页漏补**:
候选面 = 固定 7 组 ∪ 已裁决件 ⇒ **从未被禁用过**的工具(如 yuanbao)在该页
**根本不出现、无法按角色禁**。

修法: 新增「➕ 其他可按角色禁用的工具」折叠区(运行时快照全量池, 与上表去重),
勾选走**同一套** `updatePresetRules`(不另起规则)。

### P1-3 面板文案残留谎报(行为 v0.14.3 已改, 文案没改)

| 位置 | 旧文案 | 现文案 |
|---|---|---|
| `client.js` | 「保护件自动剔除」「保护件除外」 | 「核心能力照裁但会提示」 |
| `host.v2.mjs` | 日志串「保护剔除=N」 | 「核心能力照裁=N」 |
| `host.v2.mjs` | 注释「误裁核心工具会被剔除」 | 「照裁 + warn 提醒后果」 |
| `config.default.json` / 生产 config `_note` | 「保护集兜底」 | 「核心能力照裁, 只提示」 |
| `README.md` / `README.zh.md` | 「会自动从 main_deny 里剔除」「is stripped … automatically」 | 「不是裁剪闸: 照裁 + warn + 台账记 blockedProtected」 |
| `docs/agent-faq.md` | 「保护集兜底防裁瘫」 | 同上 |
| `docs/panel-guide.md` | 「主会话禁(保护件置灰)」 | 「主会话禁(核心能力也照裁, 只提示)」 |

顺带: 台账 `rec` 补 `blockedProtected` 名单字段(host 注释早就承诺"台账记计数"但字段不存在)。

### MoA 盲审指正并已修的四处

1. **`moa_` 前缀组双渲染**(v0.14.3 遗留 + v0.14.4 初版自引入): 去重集合用
   `GROUPS.flatMap(g => g.names || [])` **只收显式 names**, 而 moa 组是
   `prefix:"moa_"` ⇒ 全部 moa_ 工具同时出现在上方 moa 组与兜底区。
   修法: 去重与渲染**必须用同一取成员函数** `groupMembers(g)`(会展开 prefix)。
2. **兜底区勾选态只认 `selectedExtra`**: baseline 件的"取消禁用"写的是
   `preset_allow`(放行)而非删 extra ⇒ 显示"未勾"但实际禁用(状态反了)。
   修法: 勾选态改用 `effectiveDenySet ∪ pendingSet`(该角色**最终禁用**态)。
3. **空态文案谎报**: 排除常用件后 `discovered.length===0` 仍写"全部运行时工具均已裁决"
   —— 常用件只是移到了别的区、并未裁决。修法: 改说"未裁决区已空"并指出常用件区仍在。
4. **探针覆盖面不足**: 初版只扫 client+host, 漏掉 README/docs/config.default.json ⇒
   文档残留不在断言范围。修法: 文档文本作为**第三个断言输入**参与变异。

### 探针自身的三处缺陷(已修, 记录在案)

v0.14.4 探针初版三度假红/假绿, 均为**探针的 bug 而非代码的 bug**:

1. `run` 签名错位: H 类断言写成 `(H) => …`, 却按 `(mC, H0)` 调用 ⇒ 拿 client 源码去查
   host 内容 ⇒ 9 条"无判别力"假红 + 2 条真红被误判。
2. 变异体打空: `C.replace("...[...runtime, ...own]", "…own")` 的锚点串写错(多一个点)。
3. **文档类断言无变异通道**: 断言读盘, 变异改内存字符串 ⇒ "变异后仍绿"假阳性。
   修法: 文档文本纳入断言输入(第三个参数 D), 变异体必须改变 D。

★ 教训: **断言的每个输入都必须有对应的变异通道** —— 否则"变异后仍绿"不是结论, 是探针坏了。

另修 `probe-panel-v142.mjs` 一条**距离窗口断言**(`mainRoleExtra` 后 500 字符窗口):
新注释一长就把串顶出窗口 ⇒ 语义未变却报红。改为**截取函数体再判定**(免疫注释长度漂移)。

### 判别力自证

新增 `scripts/probe-panel-v144.mjs`: **22 条断言 × 2 轮 + 阴性对照 = 45 项**。
- 第一轮: 对真实源码 ⇒ 全绿;
- 第二轮: 每条断言配一个**内存变异**(回退到修复前的样子)⇒ 必须转红;
- 第三轮: 阴性对照(无关篡改)⇒ 断言集仍全绿(证明按内容判定, 非按文本存在性)。

变异全程只改内存字符串, **不落盘、不碰生产** ⇒ 零污染(沿革: v0.14.1 前的探针曾用
`withMutation` 改真实源文件, 留下过污染 —— 教训见 release-guide.md「探针隔离纪律」)。

契约漂移处理: `probe-panel-v142.mjs` / `probe-panel-v143.mjs` 各有断言被本批**推翻**
(未裁决区契约两度演化), 已按纪律**更新断言并注明沿革**(不是删测试)。

回归: 22 套探针 **0 fail**; A18 发布态冒烟 21/21; 生产台账 `peer-missing` 仍 0。

## v0.14.3 (2026-11-12) —— 「所有工具都可按 preset 禁用」原则落地

用户裁定(原话): **"我认为所有的工具都可以在 preset 中禁用。就完全禁用的就是只是一个
chatbot, 这个没有什么问题。"** —— 工具面治理不该替用户做"手滑保护"决定, 只该如实执行
并告知后果。本批把这条原则从口头期望变成**可执行断言**。

### 根因: 现状有四处违背该原则(全部实测确认)

| # | 违背 | 实测证据 |
|---|---|---|
| ① | `PROTECTED_MAIN` **硬剔除** ⇒ 主会话侧 `main_deny` / `main_preset_extra_deny` 里的保护件被**悄悄丢弃** | 构造实验: 同一件 `read`, 负面路径(A/B)读出来仍可见, 正面路径(C 允许清单)读出来消失 ⇒ **同一能力两种结果** |
| ② | 前端两处 `disabled: prot` 把保护件勾选框**置灰** | 源码 `client.js` 两处; 用户看到的是"这个不能点"而非"点了会怎样" |
| ③ | pending 快捷裁决**直接 return**, 拦下保护件的主会话禁操作 | `mainRulePending` 首行 `if (protMain(n)) { ...; return; }` |
| ④ | v0.14.2 我自己引入: 常用件被**排除**出未裁决区 ⇒ 反而使它们**不可禁** | `discovered = ... && !KEEP_NAMES.has(n)`; 且角色页候选池只取"已在 deny 名单里的件" ⇒ 从未禁过的 yuanbao 在任何角色页都不出现 |

### 修法

- **host**: `PROTECTED_MAIN` 从"硬剔除"降级为**警示但不阻断** —— 保护件**照裁**, 但
  `warn` + 台账 `blockedProtected` 计数, 明确告知"这是主会话核心能力, 会话可能瘫"。
  该集合自此只作**警示白名单**(前端提示文案), 不再是裁剪闸。
- **client**: 两处置灰移除(勾选框始终可点, tooltip 如实写"会照裁, 请确认");
  `mainRulePending` 不再拦截, 只提示; 「保留清单」改名「常用件」, 措辞改为
  "**没有任何工具是受保护的**"。
- **角色页候选池** = **运行时全量可裁工具**(`snap.restrictable`) ∪ 该角色已有条目 ∪
  `baseline_deny` ∪ `main_deny`, 减去固定分组 ⇒ 从未被禁过的工具(yuanbao 等)**也在页里,
  可勾**。
- **未裁决区** = 运行时工具 − deny 名单, **不减任何其他集合** ⇒ 常用件仍在可裁决面里。

### 顺带纠正 v0.14.2 的两处误判

v0.14.2 我把 yuanbao 列入"保留清单"并从未裁决区排除, 理由是"常驻第一页像噪音"。
按本裁定那反而**堵死了禁它的路** ⇒ 已反转: 常用件表只提供**用途说明**, 不含任何强制力。

### 判别力自证

新增 `scripts/probe-panel-v143.mjs`(17 项可证伪判据)。变异实测: 恢复 host 硬剔除 /
把角色页候选池退回"只在 deny 名单里" ⇒ 对应断言**均报红**; 还原 ⇒ 全绿。

契约漂移处理: `probe-panel-v142.mjs` 有 2 条断言被本裁定**推翻**(未裁决区排除 /
旧措辞), 已按纪律更新断言并注明沿革(不是删测试)。

回归: 18 套探针 314 项 0 fail; 全程台账 +0 行; verify-track 10/10。

## v0.14.2 (2026-11-12) —— 面板透明度批(主会话按角色页兜底 + 归因补齐)

用户报的现象: "手动选择后, 只在子代理页看到(其他额外禁用34中), 主会话按角色禁用
与能力标签两页都没有"。根因**不是配置没生效**, 而是面板三处不透明。

### ① 主会话按角色页缺「兜底分组」(UI 结构缺陷)

子代理页有 `extraOnly` 兜底(`client.js:376`), 主会话页只渲染 `GROUPS` ⇒ 任何
**不在固定分组里**的工具(第三方插件的 `dsh_im_*` 等)在主会话页**根本看不到、
无法勾选** —— 用户以为"没生效/没有选项", 实际是 UI 缺兜底(子代理侧能看到正是
因为有兜底)。

修法: 主会话页同构补兜底; 候选池 = 该角色已有条目 ∪ `baseline_deny` ∪ `main_deny`
减去固定分组 ⇒ 既看得见自己叠了什么, 也能把已在子代理侧裁决过的件加禁到主会话。

### ② explain_gate 不读 main_preset_extra_deny ⇒ 主会话按角色禁用不可解释

归因链只有 `main_deny` / `baseline_deny` / `preset_extra_deny` / `preset_allow` / lock,
**没有 `main_preset_extra_deny`** ⇒ depth0 主会话里被该表裁掉的工具一律报
`dtg-unknown` ⇒ "被禁了但说不出为什么"(报告缺失)。

修法: 补该分支, 与 host 实际裁剪路径(`host.v2.mjs:566` `deny=[...main_deny,...extraDeny]`)
**同源同序**(main_deny 先判, 再判本表)。

### ③ 能力标签页与 deny 体系完全脱节

此前只有一坨 textarea, 无任何归属信息 ⇒ 看不到"这件在标签面里但子代理侧被
baseline 禁了"这类冲突, 也看不到"域会话专属、运行时不可见"(184 件 word/excel/ppt
MCP 工具只挂域会话 ⇒ 主会话侧恒不可见 ⇒ 属冗余无害, 但此前无从得知)。

修法: 逐件标出 `baseline_deny` / 待裁决 / 运行时不可见 / 可见。

### ④ 保留清单从自由文本改为结构化, 并**如实化**

原 `KEEP` 是一长串人读文本, 只在页脚当说明用, 不可机器判定、无法逐件解释; 且它
**谎报** —— "保留不动(面板仅展示, 不可勾选 deny)"与实情不符: host 侧**没有**任何
全局强制保留机制(实测 grep: 只有 client 的这段字符串)⇒ 写进 `baseline_deny`
照样会被裁。

修法: ① 结构化 `KEEP_LIST`(逐件带理由)② 独立成区, 带两层勾选(仍可禁, 不隐藏)
③ 未裁决区排除保留件(否则 yuanbao 之类常驻第一页, 位置本身在暗示"等你决策"⇒ 噪音)
④ 按**运行时 restrictable 过滤**(别的 profile 没装的 MCP 工具不显示; snap 未就绪则
整区不显示, 宁可缺一段也不谎报)⑤ 措辞如实。

用户裁定: yuanbao 视为"通用可用, 类似 read" ⇒ 已入保留清单。

### ⑤ originOf 对未知来源不再只写"未标注"

`dsh_*` 前缀 ⇒ 第三方插件; 命中保留清单 ⇒ 官方保留+理由; 其余 ⇒ 来源未知 +
可执行的下一步(去 ORIGIN 表登记), 不再把用户引到一份可能没写的文档。另补 ORIGIN
表: `dsh_im_*` 三件标注来源(`@xmanrui/dsh-im`)与语义。

### 判别力自证

新增 `scripts/probe-panel-v142.mjs`(19 项, 每项可证伪判据)。变异实测: 回退
①extra 兜底 / ②归因分支 / ④运行时过滤 ⇒ 对应断言**均报红**; 还原 ⇒ 全绿。

回归: 17 套探针 297 项 0 fail; 全程台账 +0 行。

部署: `client.js` 走 `?rev=` 资源版本 ⇒ 浏览器刷新即生效; `host.v2.mjs` 是已 import
的模块实例 ⇒ ② 的 explain_gate 归因需**重启**才生效。

## v0.14.1 (2026-11-12) —— 发布链探针隔离批(测试不得污染生产观测数据)

这一批修的是**闸门自己**的缺陷: A18 冒烟闸与 A17 变异探针会往**生产台账**和
**发布导出物**里写东西。v0.14.0 的运行时修复全部保留, 运行时行为零变化。

### 缺陷① · A18 冒烟闸把假"致命"事件写进生产台账

**现象**: 跑一次 `probe-a18-mutation` ⇒ 生产台账 `audit.jsonl` 多 2 行
`ev:peer-missing, severity:fatal`; 跑一次 `probe-a17-comment-strip` ⇒ 多 3 行。
累计到 43 条(2026-11-11 25 条 + 2026-11-12 18 条), 而**生产运行侧真实为 0 条**
(`web-run.log` 全程零 `peer-missing` / 零"宿主 peer 未就绪")。

**根因**: `host.v2.mjs` 的 `const DSH_HOME = process.env.DSH_HOME ?? …` 是
**模块加载期**求值的常量, 而台账路径由它派生。A18 会真的 `apply()` 插件,
降级路径**故意**产生 `peer-missing` 事件(降级态必须可见) ⇒ 这些事件落到了
生产台账。观测数据被测试污染, 且"致命"级假事件会淹没真实事件。

**修法**: `publish-smoke.mjs` 在**导入插件之前**把 `DSH_HOME` 指向一次性临时根
(`mkdtemp`), 退出即删。顺序是硬要求 —— 晚于 import 改 env 无效。

**判别力自证**: 冒烟闸末尾加阴性对照"生产台账字节数未变"; 探针侧再加一条独立
复核(双保险)。变异自检实测: 把隔离回退(注释掉 env 覆盖) ⇒ 两条断言**同时报红**
且台账 +2 行 ⇒ 断言有判别力, 不是恒绿的装饰。

### 缺陷② · A17 变异探针把变异体写进发布导出物

**现象**: `release-out/host.v2.mjs:186` 多出一行
`const AUDIT_DIR2 = join(DSH_HOME, "logs", "depth-tool-gate", "spill");`(源仓 0 处)。
探针的 `withMutation` 只还原**源**文件, 还原不了导出物 ⇒ 每跑一次探针就脏一次。

**根因**: 本探针跑的是**真实** `release-export.mjs`, 默认 `--out` 就是 `release-out/`。
探针断言的是"退出码 + A17 报文", 并不依赖导出物落点。

**修法**: `--out` 指向 `mkdtemp` 临时目录(导出器守卫要求 `--out` 位于开发仓内
⇒ 临时目录建在 ROOT 下, 跑完即删)。判别力自证: 探针末尾断言"生产导出物未被碰过"
(逐字节比对), 并断言临时目录已清理。

### 缺陷③ · 生产台账已被污染的 43 条假事件(已清理 + 隔离留档)

**取证**: 43 条**全部**带 `锚点不存在` 指纹(探针假锚点的独家特征; 生产真实降级时
`profileContext.installAnchor` 是存在的)。`web-run.log` 零真实降级, 交叉印证。

**处置**: 逐行过滤(双条件: `ev=="peer-missing"` **且** 含 `锚点不存在` 指纹),
原子写(临时文件 + rename)。守恒校验: 740 条真实裁剪记录**逐条未变**。
43 条原文留档于 `~/.dsh/logs/depth-tool-gate/quarantine-probe-events-20261112.jsonl`
(不在 `archive/` 且不以 `audit-` 开头 ⇒ 面板读不到, 不污染观测视图)。

### 回归结果

16 套探针 **278 项 0 fail**; 全程台账 **+0 行**、导出物**字节不变**;
`verify-track` 10/10 全绿。运行时零变化(本批只动 scripts 与 .gitignore)。

## v0.14.0 (2026-11-12) —— 发布态可加载性根治 + 静默失败族清理批

这一批的主线是**"为什么这个插件总有缺陷"**的根因清理, 不是单点修 bug。
所有方案都经过 MoA 异构三路盲审 + 独立复核实测; 被盲审推翻的初版方案记在末尾
「否决项」—— 留着它们是因为"当初为什么那样想"比"最终结论"更有复用价值。

### P0 · npm 标准安装路径下插件加载失败(发布阻断级)

**缺陷**: 照 README 第一条命令 `npm i dsh-depth-tool-gate` 装上后, **整个插件加载
失败**(`ERR_MODULE_NOT_FOUND: '@deepseek-ai/dsh-typert-protocol'`), 整个 profile 受累。

**根因**(实测链闭合, 非推断): `host.v2.mjs` 用**静态裸名 import** 两个宿主包。
Node ESM 静态 import 的解析锚点是**语句所在文件自身位置**, 不是 loader 的 baseUrl ⇒
发布态装到 `~/.dsh/profiles/web/node_modules/` 时上溯链里没有宿主包 ⇒ 加载期失败。
本机永远发现不了: 开发态源仓自带 `node_modules/@deepseek-ai/` junction ⇒ 必然能解析。
**"开发态能跑 ⇒ 发布态也能跑"这个推断不成立。**

**修法**: 改用 `peer-resolver.mjs` 运行时解析(`createRequire` + 锚点链):
`profileContext.installAnchor`(宿主 DSH 本体 package.json, 权威) → 插件自身位置 →
`process.execPath` 上溯。解析到的与宿主 `dsh-tools` 侧是**同一物理文件** ⇒
`require(esm)` 与宿主 ESM import 共享同一模块实例 ⇒ `dsh-scope` 的
`kScope`(Symbol("dsh.scope"), **非注册 Symbol**)单例 ⇒ 不产生双实例。

**否决项(重要)**: 曾考虑把 peer 改成普通 dependencies(自带副本) —— **实测否决**:
双实例 ⇒ kScope 不同 ⇒ 宿主 `tools.restrict()` 抛 `requires a scoped context` ⇒
把"加载失败"升级成"裁剪静默失效"(fail-open), 比现状更糟。故必须复用宿主那一份。

**实例同一性校验(行为化, 非 typeof 形状检查)**: 形状检查 100% 免疫 ——
若锚点命中另一份 dsh-scope(自带副本 / npm 自动装 peerDependencies / hoisting),
形状照样对但 kScope 不同 ⇒ 裁剪静默失效。改用**与宿主参照实例比对函数引用**,
并在无宿主参照时明确判"未验证"(不假装通过)。

**降级姿态**(盲审三路一致推翻初版): 初版是 `return { skipped: "peer-missing" }`
= **fail-open** —— agent 拿到完整工具面而治理看起来正常, 与本插件自己批判过的
"静默失败"根因自相矛盾。改为:
- 裁剪 **fail-closed**(返回显式 error 而非 skipped);
- **不阻断宿主启动**(实测宿主 `installFailLoud`: 插件树加载失败会杀死整个 profile,
  插件没有否决宿主的资格);
- **不卸面板**(面板是唯一能看见"治理没生效"的通道, 卸掉它 = 自断观测通路);
  peer 缺失时改用兜底基类, 面板仍能打开并显示 `degraded` + 原因;
- 降级事实走**不依赖 peer / profileContext 的通道**(台账 + `DEGRADED` marker 文件)。

### P1 · 工具出口 lossless 净化(从"修一个"到"结构上不可能漏")

v0.13.3 只给 `dispatch_composed` 一个工具加了出口净化, 另三个
(`explain_gate` / `list_agent_presets` / `create_goal`)仍是裸返回 ⇒ 未来新增字段
会重演同一缺陷。改为**统一注册入口** `registerTool()`: 出口自动净化,
以后新增工具走它就不可能漏。

**toLossless 的静默丢数据修**(盲审 + 独立复核指出的缺陷): 旧版对非普通原型对象
(Date/Map/Error/class 实例)**整个键省略** ⇒ `toLossless({ error: new Error("boom") })`
⇒ `{}` ⇒ **一条失败被渲染成"成功且无错误"**。改为**显式映射**:
Error → `{__lossless:"Error", name, message, stack?}`; Date → `{__lossless:"Date", iso}`;
Map/Set/RegExp 同理; 其它对象 → `{__lossless:"<构造名>"}` + 尽力枚举自有属性;
深度超限 → `{__lossless:"DepthExceeded"}`。值总在, 且带标记, 调用方与面板都能看出。

### P2 · 台账归档(追加 + 归档, 归档不删历史)

`audit.jsonl` 此前只追加无轮转(现网 870KB)。改为: 超 8MB 即轮转为
`archive/audit-<ts>.jsonl`(**改名, 历史整份保留**), 面板 `recent()` 跨档读取
(当前档 + 归档档, 按时间倒序), 轮转检查用写计数节流(每 64 次写查一次),
启动时也检查一次。

两处实测缺陷已修:
- **档名碰撞**: 毫秒时间戳同毫秒两次轮转 ⇒ 同名 ⇒ `renameSync` **覆盖** ⇒ 静默丢
  整档历史(直接违背"历史一条不丢")。改为目标已存在时**绝不覆盖**, 追加序号。
- **注释说谎**: 旧实现注释写"尾读(只取末尾若干行)"实际是 `readFileSync` 整个文件 ⇒
  24 档×5MB 时 limit=30 仍同步读 120MB。改为**真尾读**(fd 块回退, 实测 18.2MB
  文件读 30 条耗时 0ms)。注释即契约: 说尾读就必须尾读。

诚实口径: 常规轮转一条不丢; 只有长期运行导致归档档数超上限(24)时, 最老的档会被
清理, 且**清理动作本身进台账可见**。

### 机制防线 · A18 发布态同构冒烟闸

A1–A17 断言链**全部是文本扫描**, 对"导出物装上即崩"这一类缺陷**结构性失明**。
A18 把 staging 产物装进**没有宿主包的干净目录**, 用**宿主真包 @deepseek-ai/cordis
的 Context** 真挂载插件, 断言: 入口可 import / 四个工具真注册 / **网关真挂上**
(半挂载不再蒙混过关) / apply 内部无 `console.error` 失败痕迹 / 降级路径可见 /
peer 与宿主同一实例 / 各入口 `node --check`。

初版用手搓假 ctx, 盲审判为"生产的手写替身"; 实测也证了 —— 假 ctx 缺
`reflect.provide` ⇒ 真 TypertRemoteService 构造失败 ⇒ 网关半挂载, 而 apply() 照样
不抛 ⇒ 旧版 A18 把半挂载判成绿。改用真 Context 后这类半挂载必红。

**变异自检**(闸门判别力的唯一可靠证伪手段): `scripts/probe-a18-mutation.mjs`
把两类真实缺陷放回去 —— ①v0.13.3 形态(静态裸名 import) ②半挂载(网关构造被
打坏) —— 断言 A18 对二者**必红**、对当前形态**必绿**。有存活变异 ⇒ 闸门是戏。

### 机制防线 · G4 宿主语义契约闸

dtg 依赖约 18 条**宿主不承诺任何文档**的内部语义, 原先**只以源码注释形式存在**。
注释会随重构蒸发; 宿主一升级就可能失效, 而失效表现往往不是报错, 而是**静默变成
另一种行为**(裁剪失效 / 工具面变宽 / 返回值被拒) —— 正是 dtg 历史上最高频的
"静默失败"族。

`scripts/probe-host-contracts.mjs`(19 项)用**宿主真包**(@deepseek-ai/cordis +
dsh-tools + dsh-scope)跑行为实验 —— 不是 mock(mock 只能测 mock 的行为, 测不出
宿主真实现的漂移)。断言七组: ①restrict 未知名 throw(且报错点名未知工具, 不能是
TypeError 假绿) ②view(scope-key) 寻址 ③own 层豁免 restrictions ④restrictions
叠加=交集 ⑤scope 标签互通 ⑥lossless 契约 ⑦peer 单例性。已接入 `verify-track.mjs`
第⑤项 ⇒ 升级后跑一次即知哪条漂了。

纪律: 新增宿主语义依赖时, **注释与断言必须成对出现** —— 只写注释 = 下次升级照样
静默失效。

### 机制防线 · G2 发布物三方对账闸

发布链有三处产物(本地导出物 / npm 包 / GitHub Release 资产), 但此前**没有任何机制
保证它们一致**。后果实测: 本地 `release-out/` 长期停在 0.13.3 而源仓已 0.13.4 ——
v0.13.4 的全部代码都不在导出物里, 无人发现。根因: 导出器只做"源→导出物"的**单向**
断言。

`scripts/release-reconcile.mjs <version>` 做三方对账: 版本一致 / 字节一致(下载实测
sha256, 同算法)/ 服务端字段自洽(npm `dist.shasum` 是 sha1、GitHub `asset.digest` 是
sha256 —— **各自算法互不混比**, 跨算法比字符串会产出恒假断言)/ 件数与逐文件内容一致。

任一侧缺失 ⇒ **报红**(发布未完成), 不静默跳过 —— 静默跳过正是这道闸要消灭的病。

### 根因调研(91 个提交逐条读)

缺陷根因分布: 边界漏网 43% / 语义误解 29% / 发布链 23% / 验证缺口 11% /
流程缺失 9% / 契约漂移 0%(尚未被观测到, 不是安全)。

可复用的结论(详见 `docs/` 与维护文档):
1. **发布态与开发态漂移是断言链的设计盲区** —— 文本正确的导出物可以完全无法加载。
2. **开发态的 node_modules junction 会系统性掩盖发布态缺陷**。
3. dtg 依赖约 18 条**无文档承诺**的宿主语义, 只以注释形式存在, 宿主升级后全部可能失效。
4. **"同构副本"假绿在 dtg 历史上确证 3 次**, 最终以"提取共用模块"消灭, 而非"加一致性检查"。
5. **静默失败是最高频形态**, 且全部逃过现有观测手段(进程正常退出 + 服务端 canary 绿
   不能作为发布闸)。
6. **同一现象被修 3 次的教训**: 找到真根因的动作是"加可观测性定位到语义层",
   不是再改一次逻辑。
7. **单插件承担过多职责 ⇒ 缺陷形态退化为"形状×职责的接口错"**, 加固方向是加形状
   对账断言, 而不是继续加逻辑分支。

### 否决项(留着, 因为"当初为什么那样想"更有复用价值)

- **自带 peer 副本修 P0** —— 否决(双实例 ⇒ 裁剪静默失效, 更糟)。
- **降级用 `skipped` 放行** —— 否决(fail-open, 与自身原则矛盾)。
- **peer 缺失时卸面板** —— 否决(自断观测通路)。
- **锚点法当作终态** —— 盲审指出真正根因在宿主侧(`boot()` 未传 `bareModuleBaseUrl` +
  loader helper 写失败 ⇒ 裸名 import 无兜底), 锚点法是插件侧 workaround;
  已记录待提宿主上游工单。

### 探针

新增: `probe-peer-resolver.mjs`(21) / `probe-publish-install.mjs`(6) /
`probe-audit-archive.mjs`(26) / `probe-a18-mutation.mjs`(7) /
`probe-tool-returns.mjs`(35, 承接 v0.13.3 的 12/13 红项)。
既有 9 套全部更新以适配"假 ctx 需提供 profileContext"(P0 改为运行时解析后,
探针不给宿主锚点就会走降级 —— 那是降级姿态正确生效, 不是被测逻辑坏了)。

## v0.13.4 (2026-11-11) —— baseline 底线闸封死 composed 治理绕过洞

**缺陷(P0-B)**: 含 `dispatch_composed` 权限的 lead 孙代可经 `tools` 直传或自定义标签,
使孙孙代获得 baseline 高危件 —— `gateComposed` 的 keep-only 只与 `known` 求交
(全局行名在 known 里就直接放行), 不在 known 的件经补挂注册到 own 层, 而 own 层
豁免 restrictions ⇒ 双通道绕过负面清单。

**修法(双层防御纵深)**:
- **A 入口闸**(`executeComposed`): 组装面命中生效 `baseline_deny` 件 ⇒ 派发即报错,
  点名标签与件名(fail-loud 不静默剔除); baseline 以 `readConfig` 生效值为准。
- **B 兜底**(`gateComposed`): allowList 与 baseline 求差; 补挂循环对 baseline 件
  `continue` + warn + audit(`ev=composed-baseline-block`, `rec.baselineBlocked`)。
- `dispatch_composed` 单件豁免(两层同口径): 它是本通道级联机制(lead 标签设计;
  生产 config 的 baseline 含它 + lead 标签含它是并存现状), 豁免后风险闭环 ——
  孙代持有它也组不出任何 baseline 件。

**探针** `scripts/probe-baseline-gate.mjs`(29 断言)全绿: ①`tools=[moa_loop]` 报错零
spawn ②批量混入整批拒 ③正常标签(reader/literature/ocr/literature-lead)面不变
④baseline 含 `dispatch_composed` 时 lead 级联仍工作 ⑤覆盖表自定义标签含 baseline
件报错点名 ⑥兜底拦派发后配置变更场景(audit+rec 在案)。

## v0.13.3 (2026-11-11) —— lossless JSON 返回值修复批

**缺陷**: `dispatch_composed` 的 `wait=true` 路径每次都返回
`tool "dispatch_composed" returned invalid output: value is not lossless JSON`
—— 子代理其实已派出、结果也正常异步投递, 只是**工具返回值**非法。

**根因**(宿主真函数判定, 非推断): 宿主 `dsh-tools/lib/pipeline.js:797` `snapshotToolValue`
对 execute 返回值做 `snapshotJsonValue`; `dsh-util-values/lib/index.js:676` `walkJsonValue:701`
判定「任一属性值为 `undefined` / `NaN` / `±Infinity` / `-0` ⇒ 整个对象非法」。
v0.13.2 的 wait 路径把 `stopReason` / `error` 以 `undefined` 写入返回值 ⇒ 必炸。
非阻塞路径因为不写这两个键而正常 —— 这正是缺陷只在 `wait=true` 出现的原因。

**修法**(双层):
1. wait 路径缺值一律**省略键**(探针证明: `undefined`=非法 / 缺失键=合法 / `null`=合法);
2. 出口统一净化 `toLossless()`: 所有 execute 返回路径都过一遍 ——
   剔 `undefined`、非有限数转 `null`、数组内 `undefined` 转 `null`、
   丢弃非普通原型的对象(宿主句柄)。以后新增字段不可能再踩这个坑。

**新增探针**(用宿主真函数, 非同构副本):
- `scripts/probe-lossless.mjs` (17 项) —— 真值表 + 阴性对照
- `scripts/probe-lossless-fix.mjs` (29 项) —— 从 `host.v2.mjs` **源码抽取**真实现, 防副本漂移
- `scripts/probe-label-drift.mjs` (23 项) —— 同标签/异标签/自定义标签的面决定性实验
- `scripts/probe-composed-wait.mjs` (21 项) —— **端到端**: 跑真实 `execute()` 的
  `wait=true` 路径, 让假子代理 resolve 出生产同款结果(缺 `stopReason`),
  拿实际 return 的对象过宿主真函数判定; 含阴性对照(旧形状仍判非法)

**附带修复: 失败子项渲染打 ✗ 而不是 ✓**
子项刻意不带 `ok` 字段(不给显示目的污染数据形状), 旧渲染只判 `ok === false`,
于是失败子项渲染成「[dispatch_composed ✓] … 错误: spawn 失败」自相矛盾。
判定改为: 显式 `ok=false` ⇒ ✗; 否则有 `error` ⇒ ✗; 否则 ✓。
`test-render-logic` 22 → 25 项, 阴性对照: 判定改回旧形态 ⇒ 新增 2 条断言立刻报红。

**同标签面稳定性实测**(台账按面内容分组, v0.13.2 后 31 条):
最大一组 `allow=17 + 补挂 8 件` 跨 4.5 小时、19 次不同任务, **面内容零差异**。

**发布物**: 28 件; tag `v0.13.3`。
校验值(sha256/体积)见 **GitHub Release 页** —— 不写在本文件里:
本文件本身就在那个 tarball 内, 写进去会自指(改文档→sha 变→要重发→再改)。

## v0.13.2 (2026-11-11) —— 并行与续派面稳定批

修两个实测坐实的缺陷：**派单只能串行**，**续派后子代理工具面完全变掉**。

- **并行派单（此前做不到）**：宿主 `SubagentActivationSpec` 的 `delivery` 语义是
  「Parent delivery notifies the model; caller delivery only returns the result」。
  旧实现用 `caller` + `await run.result` → 必须等子代跑完，一次只能一个。
  改为 `delivery: "parent"` → **立即返回各子代理 id，完成结果由宿主异步投递给本会话**
  （与宿主原生 `subagent` 工具同范式：它也是 "immediately returns its id, the
  runtime notifies you when it finishes"）；
- **批量派单**：新增 `tasks[]` 参数，每项一个独立子代理（各自的 prompt / 能力面），
  一次发出、互不等待、互不影响；实测三个子代理的 allow 尺寸分别为 8/9/22 —— 面互不干扰；
- **续派面稳定（关键修复）**：子代跑完后再 `send_message` 续派 → 宿主 `coldResume`
  冷恢复 → **重新物化 agent** → `agent/created` 再次触发。旧实现首次创建时就把预挂
  删了，续派时认领失败 → 落回普通 deny 名单裁剪 → **工具面完全变了**（生产台账实测
  同一 agentId 的面从 109 掉到 5）→ KV 前缀失效、工具用不了。改为**预挂持久**
  （认领后不删，由 TTL 清扫兜底），续派命中同一份 allow 名单；
- **补挂源快照**：补挂（allow 名单里不在可裁集的名字，如 preset 行工具）原先读主会话
  **实时**面 → 主会话面一变（改 `main_deny` / pending 进件 / 新工具出现），补挂就补不上
  → 子代理面跟着漂移（实测同标签 `literature-lead` 的面在 23 与 25 之间跳）。
  改为派发时**快照**主会话的定义 → 子代理面与主会话此后怎么变无关；
- **台账可观测**：新增 `supplementedFromSnapshot` / `supplementedFromLive` /
  `claimCount` 三个字段 —— 能直接看出补挂走了哪条路、该子代理被认领了几次（即被续派过几次）；
- **回执渲染提取为共用模块**（`composed-render.mjs`）：原先 `host.v2.mjs` 内联 render +
  测试里一份"同构副本"，两份代码会漂移（改 host 不改副本 → 测试全绿而真 render 已坏）。
  现测试直接 import 真实现；断言从 7 条增至 22 条，覆盖异步 / 批量 / 超长落盘各分支；
- **发布链新增两条断言**：A2b「运行期相对 import 目标必须在包内」（`host.v2.mjs` 静态
  import 了 `./composed-render.mjs`，白名单漏了它 → 装上即 `ERR_MODULE_NOT_FOUND`）；
  A17 改为**先挖注释再查残留**（注释里提到旧包名不是漏改的标识符），并配端到端探针
  `probe-a17-comment-strip.mjs` 验证「字符串里的旧名仍被拦、注释里的不误伤」；
- **中文版流程图**（`docs/gating-flow.zh.svg`）：中文标签 + 明暗自适应
  （透明背景 + CSS 变量 + `prefers-color-scheme` 媒体查询），深底与浅底都清晰可读；
- **新增两个运行时探针**：`probe-composed-continuity.mjs`（续派面稳定：首次与续派的
  allow 名单必须一致，且续派须走 composed 分支而非普通 deny）与
  `probe-composed-batch.mjs`（批量并行：N 次 spawn / childId 互异 / 缺省非阻塞 /
  面互不影响 / `wait=true` 才同步），两者均用阴性对照验证过判别力。

## v0.13.0 (2026-11-11) —— 双语发布页 + 图示批

发布面按 `dsh-moa-native` 的模式重做：发布页拆成中英双文件，配套流程图与市场卡片图标。

- **双语分文件**：`README.md`（英文）+ `README.zh.md`（中文），两份章节一一对应，首屏互链。原先是单文件英文 + 尾部中文段；
- **图示**：新增 `docs/banner.svg`（标题横幅：全局工具集 → 策略闸门 → 岗位工具面）与 `docs/gating-flow.svg`（闸门流程图：agent/created → 六张名单合成 → role-briefs 分支判断 → tools.restrict() / 引导注入 / 提示段遮蔽 → 台账，右侧另示新工具三态闸）；图内文字纯 ASCII，中文仅存于 `<title>`；
- **市场卡片图标**：新增 `docs/assets/icon-180.png`（位图，awesome-dsh-plugin 的列表只收 GitHub 托管的位图，SVG 会被拒），由 `icon.svg` 放大居中而来；
- **文档事实核对闸升级**：断言脚本改为**双文件架构**（英文查 `README.md`、中文查 `README.zh.md`），合并断言必须两侧各查一次（否则中文版删掉声明而断言仍绿 = 假绿）；新增 30 项断言，含章节条目数两版一致、图文件真实存在、语言切换链接双向、**发布页不得含编码损坏字符**（U+FFFD）；断言总数 48 → 78；
- **切段工具修正**：段落切分原按固定 `\n#{2,3} ` 找结束标记，会把更低级的 `###` 也当结束 —— 于是 `## X` 在第一个 `### 1.` 处就截断、切出空段（假绿）。改为按起始标题的 `#` 数动态定级；
- **发布物扩充**：`package.json` 的 `files` 白名单新增 `README.zh.md`、`docs/banner.svg`、`docs/gating-flow.svg`、`docs/assets/icon-180.png`（26 件）。

## v0.12.1 (2026-11-11) —— 客户端模块注册 id 修复（发布阻断级）

v0.12.0 的包名统一批漏改了一处**客户端注册 id**，导致浏览器端整个 client 模块装载失败（面板不可用），已在被外部使用前拦截。

- **根因**：`client.js` 的 `window.__ModuleLoader__.load({ id })` 里的 id 仍是旧包名。宿主装载时取 `row.id`（= 包名）去查 `factories.has(id)`，不匹配即报 `loaded without registering "<包名>" via __ModuleLoader__.load` 并判定该模块装载失败。改名批的脚本把"插件 id"与"模块注册 id"当成同一契约一并保护了，但二者相反：模块注册 id **必须等于包名**；
- **三个 id 的契约（本批厘清）**：模块注册 id（`__ModuleLoader__.load`）**必须 == 包名**；`remote.$mount({ package })` == 宿主 `export const name`（插件名）；`slots.register({ id })` 是设置页槽位 id，与包名无关、不受约束；
- **为什么服务端 canary 抓不到**：宿主 `debug.json` 的 `clientModules.graph.entries` 取自 `package.json` 的包名，与 `client.js` 内部注册的 id 无关 —— 两者不一致时它反而显示"正确"。只有真正 eval 客户端源码才能发现；
- **补上客户端半冒烟**：新增 `scripts/client-smoke.mjs`（mock `__ModuleLoader__` / react / remote / slots 后 eval 客户端源码），断言模块注册 id == 包名、`$mount.package` == 宿主导出名、apply 成功、面板可渲染；已用阴性对照验证该探针对本次缺陷报红；
- **另有同批补的运行时探针**：`scripts/probe-save-runtime.mjs` 实调 `save()` 验真实落盘（静态断言看不见 `catch` 里的静默失败）。

## v0.12.0 (2026-11-11) —— 包名统一批（破坏性）

开发态包名由 `depth-tool-gate` 改为 `dsh-depth-tool-gate`，与 npm 发布名、GitHub 仓名三者统一为单一身份（与 `dsh-moa-native` 同范式），不再依赖导出器做身份改写。

- **改名范围**：标识符类 55 处 / 14 文件 —— `package.json` 的 `name`、宿主的 `export const name`、bundle patch 的插件行 `name` 与 8 处行内模块引用、客户端模块 id 与面板注册 id、文档与脚本内的包名引用；
- **刻意不改的两类**：插件 id 保持 `depth-tool-gate`（它是 patch 内部键、台账标识与服务名，与包名无关，改了会断掉既有台账的连续性）；运行时数据文件名保持 `depth-tool-gate.config.json` / `.lock.json` / `.usage.json` 与 `logs/depth-tool-gate/`（只有本插件读写，改名会丢掉既有策略配置、闸门状态与历史审计流水）；
- **安装方式变化**：profile 的 `package.json` 依赖键与 `dsh.profile.bundles` 条目名须一并改为 `dsh-depth-tool-gate`，`node_modules` 下的链接目录名同步改名（加载器按**包名**解析，目录名与包名不一致会装载失败）；
- **导出器适配**：发布态改写步骤由"旧名→新名"改为幂等保险（两态同名后本就是空操作），断言链改为按插件 id 匹配；
- **文档修正**：`docs/panel-guide.md` 的主会话保护集件数由 19 更正为 18（代码实数）。

## v0.11.2 (2026-11-11) —— 发布就绪批

发布审计后的修复与发布链路重建:

- **配置保存路径断裂修复**：上一批补丁因锚点不匹配而半应用，导致 `save()` 调用了未定义的函数 —— 面板保存会抛异常并被捕获，表现为"点了保存但什么都没变"。本次补齐定义与全部未落地项，并新增回归冒烟脚本(28 项断言，覆盖定义存在性/回落语义/落盘顺序/防御门/路径一致性);
- **发布导出器修复**：导出器在一致性检查阶段引用了一个从未声明的常量，导致运行必崩、发布包永远产不出来。移除该残留行后全链路通过;
- **发布态包身份**：开发态包名(本地开发链接名)与发布态包名(`dsh-depth-tool-gate`)解耦——导出时改写包名、补齐发布元数据(private=false / license / keywords / repository / homepage / bugs / engines / peerDependencies / main / icon / publishConfig)，并同步改写插件行的裸包名(加载器按包名解析，不一致则装载失败);
- **断言链扩展**：新增发布态身份与元数据齐备性、发布包不含开发态专属文件、插件行名与包名一致三项断言; 修正两处成功日志的判据(比较形式错误导致绿灯被吞);
- **profile 目录按 profile 解析**：配置/闸门/频率快照此前硬编码 `profiles/web` —— 桌面版、headless、测试等 profile 会读写错 profile 的策略与台账(跨 profile 污染)。改为优先取宿主给出的当前 profile 目录，缺省仍回落 `profiles/web`(既有文件位置不变); 频率快照载入时机从模块加载期移入插件启动后(此前拿不到 profile 上下文);
- **缺省名单修正**：内置负面清单里的定时任务工具名改为宿主实际注册名(`schedule_edit`/`schedule_view`)，并移除已退役工具族(14 个 `agent_teams_*`，宿主与源码中均已不存在); 缺省名单与配置模板此前不一致(54 条 vs 40 条)且模板自称"与内置一致"——现由内置表生成，并加断言防止再次漂移;
- **死代码清理**：移除未使用的导入与一个从未被引用的常量(后者还在泄露本机工具清单);
- **发布页重写**：README 改为面向外部读者的完整说明页(标题/副标题/问题对照表/七项机制/安装/配置/隐私/文档索引/中英双版), 并修正原文把面板写成"5 Tab"(实为 7 Tab)等事实错误;
- **发布元数据补齐**：新增 MIT 许可证文件; 中英文 locale 描述更新为发布态实际包含的三个 preset; 文档随包清单收敛为五篇面向使用者的文档。

### 同一版本的后续收口（同日）

- **台账事件字段统一**：治理事件的标识字段此前写作 `event`，而面板的红行判定只认 `ev` —— `preset-denied` 因此从未显示为红行。已统一为 `ev`，并把角色引导缺失事件的时间戳由毫秒数改为 ISO 串(此前在面板显示为 1970 年);
- **主会话回落可见化**：主会话未配 `main_preset_allow` 时会回落共用键 `preset_allow`，而该键在主会话侧按 keep-only 生效(`main_deny` 不叠加) —— 语义与子代理侧的"豁免"相反。已加宿主告警，使该回落不再静默;
- **面板来源标注中性化**：来源列的"自研"与内部实现名改为第三方插件/外部模型等中性表述; 角色下拉默认值改由实时注册表派生(此前硬编码一个本包并不存在的 preset 名);
- **内部资产归入 `internal/`**：npm 包已是零本机痕迹，但仓库里还有 44 个"不进 npm 包、却被版本控制跟踪"的文件(考古报告、手术脚本、内部发布手册、一次性测试预案) —— 一旦仓库开源，它们同样公开。现已归入 `internal/` 并加说明; 两个手术脚本的目标 patch 与插件目录改为参数化，行内引用锚同时匹配开发态与发布态两种形态;
- **源 patch 改用裸包名**：行内模块引用此前写本机绝对地址，发布态才由导出器改写 —— 即开发态从未验证过发布态的解析方式。改为源侧直接用裸包名后，开发态与发布态走同一条解析路径(沙箱实测: 四个 preset 各自注入本岗位引导、零解析失败); 导出器的改写步骤相应扩展为同时处理三种源形态，且对已改写形态幂等;
- **发布页事实核对回归闸**：新增脚本把"可机器核对的文档事实"固化为断言(48 项: 保护集件数、面板 Tab 数、能力标签件数与其 MCP 依赖数、未知标签的真实行为、名单合成顺序、中英双语一致性、安装四步齐备、首屏可达性等)，避免同类错误复现;
- **随包文档按实现重写**：台账字段字典按实际写入的字段名与状态取值重写(原先描述的字段名与"重启清零"说法与实现相反)；锁文件三态按实际写入值说明；排障表补"主会话工具面意外变窄"的排查项。

## v0.11.1 (2026-11-10) —— host 健壮性热修

多路盲审发现并修复的主机侧缺陷(修复级变更):

- **落盘死码修复**：`usageStats()` 里 `flushUsage()` 原置于 `return` 之后——"拉取即落盘"从未真正执行。改为先落盘再返回结果;
- **合法性回落(pick-first-valid)**：主会话按角色名单改用"取第一个合法数组"回落，取代 nullish 回落 —— 主键存在但非数组时不再遮蔽合法的共用键(原写法会静默放行);
- **落盘文件防御**：频率快照属不可信输入面，加版本门、逐条类型校验(计数数值化、会话条目校验 id)与载入即截断回容量上限，坏条目丢弃并计数告警，绝不进内存;
- **失败也清脏标记**：落盘失败后仍清理脏标记，避免同步热路径每次调用重试(内存数据不丢，下个周期整体重落);
- **配置逐键归一化**：保存时对主会话按角色名单逐键校验(只收"键→非空字符串数组")，坏键丢弃;
- **配置损坏可见化**：读取失败的告警与台账事件合并入同一节流窗口(防损坏期日志刷屏)，并在损坏态下由面板保存时记一条"配置重建"事件。

## v0.11 (2026-11-10) —— 面板重组 + 落盘批
- Tab 重组: main_deny 编辑迁入 Tab1; Tab🧭 主功能=preset_deny + 新增主会话按角色禁用(main_preset_extra_deny/allow, host gateMain 拆键优先+回落 v0.7 共用键, 两场景分离); Tab👥 更名子代理按角色;
- usageStats 落盘: per-session 分桶(cap500 淘汰最旧, id 防御式取) + usage.json 快照(启动载入/每500次调用/拉取时写, 重启不清零) + 面板按会话明细折叠表;
- config-corrupt 台账事件(60s 节流, 审计发现的"静默 fail-open"止血);
- 说明客观化: ORIGIN/GROUPS 全面改中性一句简表, 叙事/裁决理由迁移 docs/tool-annotations.md 六节(含 explain_gate/yuanbao 补录); 版本号单一权威源=package.json(host status 下发 PKG_VERSION+protected_main, 客户端镜像降级为回退);
- stale 逐件归因(域会话专属 MCP/来源停用可复装/疑改名 三态, 图例与闸门页双呈现); 全部时间戳本地化显示(存储恒 UTC ISO); 台账/闸门文案白话化+ev 事件行; 下栏来源筛选下拉; 全工具逐件🔍解读(含已裁决件);
- schedule 组名单修正(schedule_edit/view 真名)。

## v0.10 (2026-11-10) —— 面板可用性改进
- Tab1 双栏可折叠(上栏默认收起+计数摘要, localStorage 持久化);
- 下栏两层独立勾选(子代理禁/主会话禁, PROTECTED_MAIN 19 件客户端镜像置灰防"保存成功却没生效"回弹);
- 解读提示词生成器(🤖批量≤8/批+🔍逐件; 自包含模板: 查自身工具定义/禁编造 need-info/untrusted 隔离/VERDICT 机读四路);
- 闸门 pending 行四键化(+主会话禁两步独立报错+解读); 层级图例两轴(看不见=未挂载/组装面; 被拦=main/baseline/pending/stale/locked);
- 文案口径修正: "主会话/depth-0 完全不动"失实句删除; 保存语义统一"之后创建/恢复生效, 运行中不变"(agent/created 实证);
- package.json 0.8.1→0.10.0(版本三源再统一), description 去 sci-lite(core3 定稿); ORIGIN 补 explain_gate/yuanbao-search。

## v0.9 (2026-11-10) —— 面板与治理大版本
- preset_deny 访问控制(fail-closed)/usageStats 频率采集/explain_gate 诊断工具/Tab6 主会话与访问+Tab7 调用频率;
- 发布链导出器 v2(staging+原子改名+core3 裁剪+A1-A8 断言); 两轮 MoA 盲审修复(P0×3)。

## v0.8.2 (2026-11-10) —— 发布即炸修复批（npm pack 断言通过）
- package.json: exports 补 ./role-briefs（§7.4）; files 补 role-briefs.mjs+agents-briefs/（§7.5 发布即炸:
  此前 npm 发布后 role-brief 全线静默失效）; files 删 docs/（发布包不含开发文档）; version 0.4.6→0.8.2
  对齐真实代码状态（D7 版本三源分歧: versions.md=v0.6/host 头注=v0.3/package=0.4.6 → 本批统一）;
- role-briefs.mjs: 缺失可见化（双缺/section 失败记 audit.jsonl 台账事件 role-brief-missing, 面板可查）;
  DSH_HOME env 对齐 host.v2.mjs（§7.2 沙箱 profile 读错 config 修复）;
- 第 0 小时探针批次 4/4 通过: P-a 相对说明符（生产 patch 3 处先例实锤）/P-b bundle patch 数组（app-boot
  bundlePatchFiles 源码）/P-c 三源分歧确认/P-d session/event 全局可达（dsh-acp:1077 先例→频率 Tab 成立）。

## v0.8 ~ v0.8.1 (2026-11-08~09) —— preset_allow 正面清单制 + 外送补挂
- preset_allow[preset] → restrict({allow}) 正面清单制（名单即意图，main_deny 不再叠加）;
- preset_extra_deny 负面叠加制; preset_supplement 外送会话按名单补挂缺件（复用 composed 机制）;
- cordis-router 实测 6/19→3/19 件（[dtg-role-brief] 自治理日志）。

## v0.7 (2026-11-08) —— role-brief 正面清单自治理 + hand-off 修复
- role-briefs.mjs 行集激活时读 config.preset_allow[brief] 直接 restrict({allow})（身份与裁剪同源）;
- 手开会话 header.agentPreset 身份误判修复（详见 host.v2.mjs v0.7 注释段）。

## v0.6 (2026-11-08, commit 10757f1) —— role-briefs 引导定制体系 + 全域遮蔽

- **role-briefs.mjs 引导注入模块**: preset 行内 `config: {brief: <role>}` → sp.section 注入
  `agents-briefs/_common.md`(9 条通用铁律, 自 AGENTS.SUBAGENT.md 演化)+岗位段, 段名
  `role-brief:<role>`; 文件缺失 warn 跳过不炸会话; briefs 改文件新子代即时生效零重启;
- **16 preset 全接入**: 生产 patch 13 域段 agent-instructions→role-brief(断供 40KB user-message
  注入; 机制依据=源码定案: user-global 层无 config 开关且走 user-message 通道, candidates
  与段遮蔽均不可达) + bundle 3 preset persona 内联铁律删除收敛到 _common.md 单点维护;
- **13 域段补挂 prompt-slim**: 遮蔽清单全 preset 生效(scripts/promptslim-surgery.py 幂等);
- **实测**(生产 canary 两路): sci-worker 自报五项全局段(重启纪律/goal/MCP resource/Web
  GUI/DSH checkout)对比上轮全部消失, 引导正文降至约一千字; cordis-sub 自报 persona=瘦版、
  9 铁律+岗位段来自 role-brief、派孙工具在面; 每子代引导 40KB→~2.2KB, 系统提示再省 ~4.6KB;
- **文档规范化**: README 现状导向重写 + docs/DEV-SOP.md(开发路径速查) + docs/devlog.md
  (日常记录); host.mjs 退役;
- **连带修复·autoDenyNew 行集误拦**: lock 闸门把 bundle 行集工具(read/write/edit/glob/
  grep/bash/pwsh/job 三件/todo_write/web 两件/present/skill/read_image/cordis_inspect
  两件/delegation 四件/workflow 共 23 件)首见记 pending 无人裁决→默认拦截, spawn 子代
  文件能力系统性缺失; 裁决脚本批量放行(备份 lock.json.bak-pending-rescue, 复核
  pending=0/seen=122)。**教训: preset 行集上线/变更时其工具会整批进 pending, 须主动裁决
  或考虑行集豁免逻辑**(待办)。
- **[2026-11-08 追加, commit fc07800] router-probe 更名 cordis-router 转正 + render 修复**:
  preset-router-probe→preset-cordis-router(入 cordis 基座家族: deep=执行型/sub=子代/
  router=编排型), brief git mv 同名, docs 更名注记; host.v2.mjs 的 list_agent_presets
  render 由 `⚠broken` 三字改为 `⚠broken: <原因原文>`(此前丢弃 registry auditRows 诊断
  全文——router-probe/sci-bio 两例 ⚠broken 但 preset_dispatch 实测均可装载 13s/3s, 具体
  pending 行待重启后原文定位)。沙箱 test 3081: dtg-role-brief 注入 cordis-router 引导
  1443B, 三查零命中。

## v0.5.1 (2026-11-08, commit 0656e9c) —— 子代理系统提示去冗余

- **prompt-slim.mjs 遮蔽插件**: preset scope 内同名空 section/context 遮蔽全局注入
  (机制=dsh-system-prompt :248-251 scoped shadow + :120/:157 空段渲染过滤);
- **遮蔽清单**: 9 section(deliverable/web-surface/long-goal-convention/sibling-dispatch/
  harness:source/bash-terminal/restart-guard/mcp-resource-servers/mcp:research-tools)
  + 3 context(app:web-surface/harness:source/skill-scout-hint), 挂 dtg-shell/cordis-sub/
  sci-lite 三 preset;
- **实测铁证**(2026-11-08 13:15 北京, 进程 13:14:27): provenance 4 次组装(含子代 dc-cec77aa7)
  各段平均字节精确=3/4×full(978=3/4×1304 等 9 段全中)——子代贡献空文本, 渲染期被过滤,
  模型不可见; **子代系统提示瘦身 ~4.4KB**;
- 保留(子代必需): context:file-reference(@路径, 有 read 的面)/approval/sandbox/
  working-directory 动态段/persona 行集段。

## v0.5 (2026-11-08, commit a521f8b) —— 能力标签面板化 + 检索带队

- **Tab5「🧪 能力标签」面板**: 标签卡编辑(textarea 逐行)/新增删除/来源标注(内置/自定义整体
  覆盖警示)/⭐可带队徽标/恢复内置; host 配套 status 返 default_capabilities + save 三态
  透传(显式表→校验落盘/显式 null→清键恢复内置/未给→保留现值);
- **literature-lead 标签**: 23 件=文献检索 22+派单权(检索面 foreman 化);
- **AGENTS.md 入档**: 「拉起组合速查」补 dispatch_composed 第四通道(临时最小工具面);
- **通俗文档**: docs/biomedical-analogy.md(生物医学类比——器材管理/临时实验台/带教/记录本);
- **名称定案**: 保留包名 dsh-depth-tool-gate, 面板中文标题扩为「子代理工具面·闸门与组装台」;
- **生产冒烟**(2026-11-08 11:45 北京, 进程 11:34:24 加载): literature-lead 面 23 精确
  (审计 dc-15ad5f79: allowed=17+补挂6→visibleAfter=23), 检索工具+zotero 实调+派单权
  全在手 ✓; Tab5 渲染待用户刷新页面确认(数据通路=default_capabilities 已随 status 返回);
- 工程教训: JSON 工具参数转义双层削漏——heredoc 传反斜杠字面量必用 chr(92) 构造。

## v0.4.7 (2026-11-08, commit f0f0b1f) —— lead 标签系（子代再派发）

- **reader-lead 标签**: reader 面(8)+dispatch_composed(共 9 件)——该子代可再派一级动态组装孙代;
- **maxDepth 条件放行**: allow 含 dispatch_composed 时 +1 级联预算(总闸 maxDepth=12 仍管辖);
- **沙箱合规**(01:5x 北京): test patch dtg 行改直挂仓内源码(修复 bundle 化后沙箱链路断链) →
  3081 结构闸(5 条加载日志/零 error)+语义闸(标签表/maxDepth 表达式验证)双绿;
- **生产两级派发实测**(2026-11-08 04:07 北京, 用户批准重启后, 进程 02:05:12 加载 v0.4.7):
  - 正例: A(reader-lead, depth=1, allowed=2+补挂7→面9)直读 package.json ✓ → A 面内派孙代
    B(reader, **depth=2**=maxDepth 条件放行铁证, 面8)读 versions.md ✓ → A 汇总回主会话 ✓
    全树闭环: 主→A→B→A→主;
  - 负例: reader 子代(无 lead)面内 dispatch_composed **不可见**(allow 名单本身不含,
    级联在工具面层即被阻);
  - headless 沙箱功能闸探明不可行(出厂路由 deepseek-official 无凭证, 生产 zai 凭证不跨
    profile), 功能实测以生产为准(fail-open 兜底)。
- 流程教训: 本版 host 改动曾未经沙箱直接发起生产重启被用户拦停——补救=goal-4488b9ab
  +沙箱链路重建+双闸重验后获批准; 测试预案 docs/v047-two-tier-dispatch-test-plan.md。

## v0.4.6-bundle (2026-11-08, commit 103b67c) —— 整体打包

- **自包含 bundle**: 包内 cordis.patch.yml 收编插件行 + cordis-sub/sci-lite/dtg-shell 三 preset
  (自生产 patch 手编段 335 行迁移, 原样保缩进); package.json 升 dsh.bundle.patch + files +
  locale/icon exports; locale/{zh,en}.json + icon.svg(原创三层闸门图)
- **生产切换**(2026-11-08): 手术删生产 patch 旧注册段(带备份) → install_bundle applied(以本地开发仓链接形态登记进 profile) → 重启
- **bundle 形态回归**(2026-11-08, 审计可查): reader 面 allowed=1 + supplemented=7 → visibleAfter=8 精确匹配; preset 注册表完整
- 遗留清理项: 旧运行位副本(已无注册行引用)与同步映射的对应条目过时待清理; profile dependencies 残留一条来自已退役插件时代的依赖(未挡路待观察)

## v0.4.6 (2026-11-08, commit f9aa4a2) —— 动态组装机制打通

- **三处根因修复**(dsh-tools/dsh-scope 源码定案):
  1. `view(scope)` 参数=scope key(agent 对象)——传 ctx 则 chainLayers 空链恒读纯全局层;
     v0.4.5 及以前 `view(sctx)` 全部错参(visibleAfter 恒 89 之谜), 六处改传 agent
  2. 补挂通路: `sctx.tools.register`(属性不存在)→`tools.register`; 定义来源
     `mainTools.ctx.agent`(不存在)→任意实例 `view(mainAgent)`(ScopedLayers 单例按键寻址)
  3. spawn 绑定 cordis-sub→**dtg-shell 空壳**: preset 工具行在子代 own 层裁不掉;
     空壳面=全局层×allow裁剪+补挂 own 层
- **生产正反对照实测通过**(2026-11-08 00:25 北京, audit dc-8330168d):
  reader 面 allow=8 → allowed=1(全局层仅 working_directory)+**supplemented=7**
  (web_fetch/web_search/read/read_image/glob/grep/todo_write)→ visibleAfter=8 精确匹配;
  子代实测 read 正向成功, shell/terminal/write/edit/mcp__zotero__search 全部不可见
- 主会话 visibleAfter 修复后正确读数 109(=89 全局+20 主会话 own 层)
- 沙箱盲区修复: test profile 此前从未注册 dtg → 补 insert 块(3081 三轮全绿)
- 已知残留: dtg-shell 的 tool-skill 行给子代挂 skill 工具(小面, 本次冒烟未见=skill 注册
  可能也走 own 层裁不进 allow, 待下次多标签冒烟观察)

## v0.4.5 (2026-11-07, commit f367448)

- known/allowList/dropped 变量缺失修复(v0.4.5 改写时误删); 修复后未及冒烟——
  实为机制错参未定案, v0.4.6 才真正打通

## v0.4.4 (2026-11-07, commit 38ba39e)

- **main_deny**: depth0 主会话裁剪(agent/created 覆盖), 14 llm-shim 工具裁, 面=88
- **sci-lite**: 文献细粒度 preset(research-tools+zotero+web/fs/job/shell/todo), 82 工具 deny
- **dispatch_composed**: reserved childId+restrict({allow})+补挂双轨——**机制不可行**(preset 层工具不在 restrictableNames, 7 轮冒烟实锤)〔v0.4.6 已推翻此结论: 不可行是 view 错参+绑错 preset 所致〕
- **goal 自动化**: create_goal 同名 shadow 官方版——**NamedEntries 冲突不可行**, 留档待事件监听方案
- 沙箱验证: v0.4.1/v0.4.3/v0.4.4 三轮 3081 全绿〔注: test profile 当时未注册 dtg, 结构绿≠功能验证〕

## v0.3.4 (2026-11-07, commit 7c80769)

- list_agent_presets 修复: remoteExportList() 返回 {presets} 直接透传(去双层包装)

## v0.3.1 (2026-11-07, commit d0a631f)

- lock 首建构语义修正: 拦新不拦旧(33 存量工具误 pending 修复)

## v0.3 (2026-11-07, commit 7ca1631)

- lock 版本闸门+snapshot+rule+forced 标记+list_agent_presets 工具
