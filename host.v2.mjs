/* dsh-depth-tool-gate — 工具面负面清单闸(host 半)
 *
 * ── 目的 ─────────────────────────────────────────────────────────────────
 * 子代理默认继承宿主的全局工具全集与全部全局引导。一个只需要"读三个文件"的
 * 子代理, 照样要每轮携带图像生成、插件管理、系统重启、定时任务等工具的 schema,
 * 以及与其职责无关甚至矛盾的引导段落 —— 既是 token 成本, 也是误用面与注意力稀释。
 *
 * 本插件在**宿主层**强制裁剪, 而非靠提示词约定:
 *   tools.restrict({deny|allow}) 是宿主的 per-agent 作用域裁剪 API, 覆盖全局行,
 *   对未知工具名 fail-loud, 且限制可叠加。宿主自 0.2.1 起不再接受行级 toolFilter.deny,
 *   preset 行集又是叠加层(挡不住全局行), 因此治理必须落在 tools.restrict() 上。
 *   本插件是它的薄封装: 监听 agent/created → 按名单算出生效集合 → 逐 agent 裁剪。
 *
 * ── 裁剪面(五张名单, 作用域各异) ─────────────────────────────────────────
 *   baseline_deny          所有子代理(depth>0)的底线
 *   preset_extra_deny[p]   按角色的加裁
 *   preset_allow[p]        按角色的正面清单(名单即意图, 命中即豁免 baseline)
 *   preset_extra_allow[p]  按角色的专属豁免(作用域裁决「子代放行」的落键; 不参与主会话回落)
 *   main_deny              主会话(depth 0)的显式禁用面
 *   main_preset_extra_deny[p] / main_preset_allow[p]
 *                          主会话按角色: 与子代侧分键配置, 未配置时回落共用键
 *
 * ── 新工具闸门(lock) ────────────────────────────────────────────────────
 *   运行时首见的工具名记为 pending; autoDenyNew(默认开)时 pending 件并入裁剪,
 *   人工裁决(rule)后才放行 —— 宿主升级或新装插件不会悄悄扩大子代理面。
 *   三态: pending(待裁决) / seen(已裁决) / forced(preset 注册, restrict 不可达)。
 *   作用域裁决: 工具留 pending 态, 在条目 rulings 里追加凭据(同一「作用域 × preset × 键」末条生效);
 *   放行 / 禁用只作用于「一个角色 × 一个 preset」(面板「按作用域裁决」/ gateSvc.rule / config-revise.mjs rule 共用 face-core.mjs 的规划)。
 *   失效条目永不清理: 来源停用后再装回即自动复效。
 *
 * ── 主会话裁剪的差异语义 ────────────────────────────────────────────────
 *   主会话只裁显式名单, 不进 lock/pending 体系(autoDenyNew 不波及主会话) ——
 *   主会话面本就是全局面, 新工具默认应当可见。PROTECTED_MAIN 现仅作**警示白名单**:
 *   名单里若含核心能力, 照裁 + warn 提醒后果(不再剔除)。
 *   ★ 用户裁定(2026-11-12): "所有工具都应能在 preset 中禁用; 全禁只剩 chatbot 也没问题"
 *     ⇒ 治理只如实执行 + 告知后果, 不替用户做"手滑保护"决定。
 *
 * ── 动态工具面组装(dispatch_composed) ───────────────────────────────────
 *   wrapper 工具 spawn 子代理 + 预挂 childId 通道 + agent/created 内的
 *   restrict({allow})(keep-only: 未来新增的全局工具自动不可见)。
 *   子代显式绑最小空壳 preset(dtg-shell): 不绑则 spawn 不继承父 preset 行集,
 *   且 agent 自身 scope 的注册名不在可裁名集合内, 全局面无法精确裁剪。
 *   能力标签表 = config.capabilities(缺省 DEFAULT_CAPABILITIES), 热读。
 *
 * ── 已知约束 ─────────────────────────────────────────────────────────────
 *   ① restrict 拒 preset-scoped 名(如 subagent): 见 FORCED_NAMES; 名单与运行时
 *      可见集求交, 缺名记 warn 不炸(防宿主改名后子面全灭)。
 *   ② agent/created 监听必须同步快速返回(串行事件, 慢监听=会话创建卡死)
 *      —— 裁剪与 lock 同步都是纯内存 + 偶发小文件写。
 *   ③ 配置热读, 但只对**之后创建**的 agent 生效; 运行中的会话不变。
 *   ④ 数据面走 TypertRemoteService 网关(信封剥离 + 闭包兜底)。
 *
 * 配置: <profile 目录>/depth-tool-gate.config.json
 *   { baseline_deny: [...], preset_allow: {...}, preset_extra_allow: {...}, preset_extra_deny: {...},
 *     main_deny: [...], main_preset_allow: {...}, main_preset_extra_deny: {...},
 *     preset_deny: [...], capabilities: {...}, autoDenyNew: true, enabled: true,
 *     main_gate?: boolean,            (可选; [v0.19.1] 主会话闸门三态, 缺省=沿用旧行为, 见下方 ①)
 *     create_goal_shadow_presets?: string[],   (可选; [v0.19.1] create_goal 影子工具的显式允许集, 缺省=不注册, 见下方 ③)
 *     tool_text_override: { "<工具名>": { "description"?: "...", "parameters"?: {...}, "_note"?: "..." } } }
 *   tool_text_override([text-override] 工具文案覆盖): 只替换发给模型的工具 / 参数 description 文本,
 *     不碰任何结构字段; 缺省或为空 ⇒ 完全不介入。详见下方「工具文案覆盖」段与 docs/tool-text-override.md。
 * 闸门: <profile 目录>/depth-tool-gate.lock.json(本插件维护, 勿手编)
 * 快照: <profile 目录>/depth-tool-gate.usage.json
 * 台账: ~/.dsh/logs/depth-tool-gate/audit.jsonl (append-only)
 *   <profile 目录> = 宿主 profileContext.dir, 缺省回落 ~/.dsh/profiles/web
 *
 * ── [v0.17.0] 上下文控制面(段 / 动态上下文 / agent 自有层工具) ─────────────
 *   上述五张名单里允许出现**带前缀的名字**, 表示裁的不是工具而是别的上下文内容:
 *     section:<段名>      系统提示静态段(如 computer-use:dsh-cua, 12782 字节/次)
 *     context:<上下文名>   动态上下文(每步重渲染的那一类)
 *     不带前缀、但注册在 agent **自有层**的工具(如 cua_run_code; restrict 豁免且点名即抛错)
 *   三个控制点(探针 probes/context-probe 实测, 2026-11-26):
 *     段        system-prompt/assemble 瀑布里改写成 retire 形态(已提交过的会话追加作废声明;
 *               未提交过的被组装器排除) —— 不直接删, 两种情况都正确
 *     上下文    同一瀑布里直接过滤(required 的不裁 + 告警)
 *     自有层工具 包装宿主的**模型面清单**方法(只影响发给模型的定义, 不碰执行路径)
 *               + tools.guard 拒调用
 *   名单分流在各 gate 路径里做(applyContextRule): 带前缀的 → 上下文规则; 不带前缀且在可裁集 →
 *   原 restrict 路径(行为不变); 不带前缀但属自有层 → 自有层规则。autoDenyNew **不**扩展到段/上下文
 *   (新出现的默认放行, 只记清单)。核心保护集(PROTECTED_CONTEXT)不可被任何名单裁。
 *   规则随 agent 固定(agent/created 时派生, 不逐轮变化 —— 保护前缀缓存); 已有会话在下次恢复时生效。
 *   自检: 原型包装必须命中并真被调用, 否则 DEGRADED + fatal 台账 + 面板降级条(对官方服务打补丁,
 *   宿主升级后方法可能改名/挪位, 不许静默失效)。
 *   ★ 0.17.0 不预置任何上下文/自有层规则 ⇒ 升级后行为与 0.16.15 一致(用户在面板自行勾选)。
 *
 * ── [v0.18.8] 宿主工具面形状双兼容(0.2.3-alpha.2 ⇄ 0.2.3-alpha.3) ──────
 *   DSH 0.2.3-alpha.3 把"工具执行器"改成"根注册表"(官方指南 tool-registry-roots):
 *     · ToolsService.prototype.definitions() **被移除** ⇒ 模型面清单改由 ctx.tools.getAll(scope) 提供
 *       (AgentLoop 每步 ToolStep.capture(ctx.tools, agent) → getAll(agent));
 *     · ToolsService.prototype.view() **被移除** ⇒ 自有层判据(knownNames ∖ restrictableNames)失去来源;
 *     · 执行契约新增 ToolExecution.definition(宿主在策略/守卫之前捕获的"本次调用所运行的定义")。
 *   本插件的对策(全部集中在 host-compat.mjs, 零散落):
 *     ① 模型面清单包装**随形状换靶**: alpha.2 包装 definitions, alpha.3 包装 getAll(同义: 都是发给模型的那份);
 *     ② alpha.3 缺 view ⇒ 在原型上装**兼容 view**(产出 alpha.2 形状的 visible/registrations/knownNames/
 *       restrictableNames), 让本插件 18 处 view 调用点零改动; alpha.2 宿主自带 view ⇒ 兼容层不介入;
 *     ③ guard 判定: 宿主给了 exec.definition 就用它(不再按名二次查询), 没有才退回按名查视图;
 *     ④ 形状未知 ⇒ 一律 fail-loud(降级 + fatal 台账 + 面板降级条), **不**返回"看起来像但内容空"的视图。
 *   ★ 诚实边界: alpha.3 的 ctx.tools 上**没有**任何 API 能列出 PTC 根注册表的程序绑定 ⇒ 兼容视图只覆盖
 *     注册表层, 不假装能枚举 PTC 绑定(宿主自己的 getAll 在 PTC 根下也只返回 run_code)。
 *
 * ── [v0.19.0] 工具文案覆盖(config.tool_text_override) ─────────────────────────
 *   在**组装后**改写发给模型的工具 schema 里的 description 文本(工具级 + parameters 沿 properties / items 链),
 *   让第三方 MCP 工具的说明可精简 / 可纠正; 结构字段(name / type / enum / required / additionalProperties…)一律不碰。
 *     · 挂点: 后置包装 SystemPrompt.prototype.assemble —— 返回值里的 tools 是游离副本(只发给模型)。既有的模型面清单
 *       包装不能用于此(alpha.3 的 ToolStep.capture 按**对象身份**认条目 ⇒ 换定义 = 该工具每次调用 UNKNOWN_TOOL)。
 *     · 缓存纪律: 覆盖表按 agent 在 agent/created 冻结, **运行中的 agent 文案永不变化** —— 包装不可用(failed / held /
 *       丢失 / 卸载)期间创建或存活的 agent 一律冻结为空, 恢复后只对之后创建的 agent 生效。
 *     · 键名安全: 键名来自用户配置 ⇒ 下钻只认自有属性、子节点表用 Map、写回副本用 defineProperty;
 *       __proto__ / constructor / prototype 一律告警忽略(否则读写到 Object.prototype / Object)。
 *     · 面板: 「✏️ 文案覆盖」只读页签(零输入控件); 失败不静默(告警 + 台账 text-override-* + 降级条)。
 *   ★ 无配置 = 零行为变化(连包装都不装)。详见下方「工具文案覆盖」段与 docs/tool-text-override.md。
 *
 * ── [v0.19.1] 发布前宿主侧修复(用户裁决五项 + wait 回执 + 治理回归) ────────
 *   ① 首次启动落盘默认配置 + 主会话闸门三态(config.main_gate):
 *      · 宿主启动(apply)时配置文件**不存在** ⇒ 用包内 config.default.json 的内容原子写出(tmp+rename);
 *        **已存在绝不覆盖**(损坏文件也不动);
 *        [v0.19.2·用户裁决] 新装默认**治理主会话**: 模板与首启落盘都**不带 main_gate 键**(=「未设置」= 有配置文件即治理);
 *        **只影响全新安装**(配置文件不存在的首启) —— 已有配置文件(含其中的 false)原样不动;
 *        写失败只告警 + 台账(config-default-write-failed), 不阻断启动。
 *      · 三态: 键缺省/null = 沿用旧行为(有配置即治理主会话 ⇒ 老用户与本机生产零变化);
 *        true = 治理; false = 主会话闸门跳过(gateMain 早退, 子代理治理照常)。
 *        非布尔非 null 的非法值 ⇒ 按「未设置」处理 + 告警 + 台账(main-gate-invalid)。
 *      · 面板: status() 下发 main_gate(缺省 null) / main_gate_effective / main_gate_state /
 *        main_gate_note; save() 接受布尔(true/false), 显式 null = 删键回到「未设置」,
 *        未给 = 保留现值; 其它类型 ⇒ 拒绝整次保存(不落盘)。
 *   ② 内置能力标签表(DEFAULT_CAPABILITIES)只含**出厂 DSH 自带工具** + dtg 自有工具:
 *      本机 MCP 名(research-tools / zotero / paddleocr / minimax-plan)与非出厂名已清出
 *      (逐条清单见该表上方注释); 无出厂工具支撑的 ocr 标签整体移除。
 *      自定义 / MCP 标签一律写 config.capabilities(存在则整体覆盖内置表)。
 *   ③ create_goal 影子工具改为**显式 opt-in**(config.create_goal_shadow_presets):
 *      缺省**不注册** —— 此前它在插件根 ctx(全局层)无条件注册: 面内没有官方 create_goal 的
 *      会话(出厂 minimal、零执行编排面)会凭空多出一件建目标工具; 在出厂 base profile 上还会与
 *      全局 tool-goal 行同名同层冲突。opt-in 后只对允许集内 preset 的主会话、且其面内**没有别的
 *      create_goal** 时, 才在该 agent 自己的层注册(永不遮蔽官方版)。自愈守护链不依赖它
 *      (armed-goals.json 的实际写入方是 long-goal 的 set_goal_durable; 生产台账里影子执行 0 次)。
 *   ④ dispatch_composed(wait=true): spawn 失败项并入回执(此前 wait 分支只列成功项且 ok=true)。
 *   ⑤ gateMain 正面清单分支(keep-only): preset_rules.deny 显式点名的**自有层**非 MCP 工具纳入治理
 *      (定义隐藏 + guard 拒调; 此前该分支只把前缀条目传给上下文规则, 这类工具既可见又可调)。
 *      main_deny / 角色加裁里的工具名照旧不传(正面清单制下不叠加的存量语义不变)。详见 gateMain 内注释。
 *
 * ── [v0.19.2] 配置治理: 两级保护 + 面板保存加固 + 写前仿真(设计规格 config-governance-design-20261207) ──
 *   ★ 用户裁定(2026-12-07, 规格 §3 原话): 「插件自己的工具要保护……主会话核心就是官方的DSH核心插件，
 *     可以也被裁剪，但是要有提醒与说明。然后如果要解除与禁用，就需要创建新的preset。」
 *     前半句 = 硬保护(下①, 不可 override); 后半句 = 软保护(下②, 可裁但须提醒与确认)。
 *   ① 硬保护 PROTECTED_SELF: dtg 自注册的 explain_gate / describe_tools / dispatch_composed / list_agent_presets / preview_gate。
 *      · 边界(lead 裁定 C, 2026-12-07): 保护对象是**管理入口所在的主会话**, 且仅限**无 keep-only 清单**的主会话
 *        (严格面 / main_preset_allow[preset] / 回落的 preset_allow[preset] 都不存在)。有清单 = 用户「另开的 preset」, 按清单走,
 *        ★ 显式**空**清单(= 该 preset 主会话全裁)不算「另开 preset」(lead 边角修正 2026-12-07): 不拒存, 运行时把自身工具并回 allow
 *        并记 self-protected-strip, 写侧只 warnings.info 告知「名单为空(主会话全裁), dtg 自身工具仍保留」。
 *        不强制(保存时只在 warnings.info 提示)。子代与 keep-only 域会话维持现有治理: gateAgent / gateComposed 不剔除,
 *        子代侧名单键(baseline_deny / preset_extra_deny / preset_deny)点名自身工具 = 允许。
 *      · 保存: draft 使某个无 keep-only 清单的 preset 的主会话有效面丢失任一件 ⇒ 拒存(reason self-protected, 列出名与键);
 *      · 运行时: gateMain 求 restrict 名单前经 stripSelfProtected 从 deny 集里剔除(手改 JSON 也裁不掉),
 *        每次剔除记台账 self-protected-strip(info); guard 的主会话策略用同一份名单;
 *      · create_goal 影子(显式 opt-in): 仅当**该主会话的 preset ∈ 影子名单**时并入保护集合(与影子注册同口径, 审查 B2);
 *        名单外的 preset 与无 preset 主会话不并入、不剔除、不记 strip(子代侧不注册影子, baseline 的 create_goal 裁的是官方件)。
 *   ② 软保护 PROTECTED_MAIN(18 件, 可裁): 保存时按**主会话有效面**判定(执法函数对 draft 复算, 含 preset_allow
 *      回落读) —— **本次新致**不可见的件进 warnings.protected(名称 + 将失去的能力 + 「建议另开 preset 来禁用官方核心工具」——
 *      用户裁决: 提建议而非硬约束, 确认后仍可在原主会话禁用),
 *      请求须带 confirmProtected:true 才落盘(否则 reason protected-unconfirmed, 不写); 保存前已不可见的只进
 *      warnings.protectedExisting(info, 不拦); 台账记 protectedConfirmed / protected。
 *   ③ gateSvc.save: CAS(expectHash ⇒ config-changed) / preview 只算不写 / 保留盘上 _note / 规范化不静默(被丢弃的
 *      显式 [] 列入 normalized) / 缺省键不重置(baseline_deny / preset_allow / preset_extra_deny 仅 draft 显式携带才覆盖;
 *      enabled / autoDenyNew 同款 —— 不带该键的保存不得解除盘上的急停态, lead 抽查 2026-12-07)/
 *      落盘前自动备份(._backup/depth-tool-gate/, 备份失败即不保存)/ 台账 config-saved / 返回体带新 hash。
 *      配置文件「损坏」时面板保存仍可按草稿整份重建(恢复通道): CAS 取损坏原文 hash、自动备份损坏原文、
 *      台账 config-saved 带 rebuiltFromCorrupt:true。
 *   ④ rule-deny 在当前完整配置上只追加目标键(此前落盘只写三键, 丢其它键), 同样过保护检查、备份与台账。
 *      入参 rule(names, action, target="baseline_deny", opts={ expectHash, confirmProtected })(第三参也可给同形对象):
 *      CAS 与软保护确认同 save(只看本次新加的名; 目标是 baseline_deny = 子代侧 ⇒ 恒不需确认);
 *      配置损坏时本通道无草稿可重建 ⇒ 拒(config-corrupt, 请走面板保存)。
 *   ⑤ 新只读工具 preview_gate: 把 draft 浅合并到当前配置, 复算主会话/子代有效面 diff、保护命中、
 *      lock pending 绕过与档位(reject / high / normal)—— 不写任何文件, 结果是估算, 生效以 explain_gate 为准。
 *      [用户裁决 C] 入参 scope(缺省 "all" / "preset"): all = 对全部会话类型分层输出 —— L1 汇总 tier(取高)/rejectReasons/
 *      affected(只列有变化者)/unchangedRoles/expanded, L2 details 逐「角色×preset」计数, L3 归因 removed[].by / added[].from;
 *      preset = 只看目标会话类型(roles.main / roles.child 的现状形态)。
 *   ⑦ [用户裁决] 「有效面新增可见」可审计: save 的 preview / 成功返回与 preview_gate 出参带 expanded([{role,preset,added}]);
 *      面板保存 = 用户亲自操作 ⇒ 台账 config-saved 记 expandedConfirmed(有扩张 true, 无则 null); REVISION_CHAIN 纳入 preview_gate。
 *      [二审] splitAllow / unsplitAllow 同口径(返回体与台账 config-saved 都带 expanded / expandedConfirmed);
 *      preview_gate 与 rule 也查上下文核心保护集 PROTECTED_CONTEXT(与 save 的 invalid 拒存同源: preview_gate 命中即 reject 档,
 *      rule 命中即 invalid 拒存不写)。
 *   ⑧ [用户裁决] splitAllow / unsplitAllow(preset, opts) 改走 splitUnsplitOp —— 与 save 同款的写盘链:
 *      CAS(expectHash ⇒ config-changed) → 拆分 / 合并 → 保护检查(新致差分; 结构性操作命中即拒) → 备份(失败即不写) →
 *      原子写 → 台账 config-saved(who:"split"|"unsplit"); 不带 opts 的旧式调用仍可用(无 CAS)。
 *      「另开 preset 禁用官方核心工具」是建议不是硬约束(PROTECTED_MAIN_HINT 改为建议句; 确认机制不变)。
 *   ⑥ 已知项: create_goal 影子注册(maybeRegisterGoalShadow)不判 enabled, 保持现状(影子按 agent 自己的层
 *      注册, 与闸门开关互不隶属; 需要停用影子请清空 create_goal_shadow_presets)。
 *
 * 宿主升级必查: tools.restrict() 与 createScope() 的语义存续; **模型面清单方法**(alpha.2 = definitions,
 *   alpha.3 = getAll)仍是原型自有方法且真被调用(0.17.0/0.18.8 启动自检会报), view 形状
 *   (knownNames/restrictableNames/visible/registrations)或兼容读口(names/visible/registered)存续,
 *   system-prompt/assemble 瀑布签名 (assembly, context, next) 与 retire 形态存续, 以及
 *   agentPresets 枚举返回形状; **文案覆盖挂点**(0.19.0)SystemPrompt.prototype.assemble 四要素 —— ①仍是原型上的
 *   **自有**方法(没挪到实例上)且可写 ②async(返回 Promise, 可 await 后再改写) ③首参 context 上取得到 agent
 *   (context.agent / context.toolStep.agent / context.scope 之一) ④返回值的 tools 是**游离副本**数组(改它只影响发给模型的
 *   schema, 不碰注册定义与 ToolStep 的身份表)。任一不成立 ⇒ 文案覆盖降级(failed / 未被走到, 台账 text-override-wrap-failed),
 *   裁剪与组装不受影响。宿主侧语义变更时, 见 docs/ 下的升级复核清单。
 */
import { readFileSync, writeFileSync, mkdirSync, appendFileSync, existsSync, renameSync, statSync, lstatSync, readdirSync, unlinkSync, openSync, readSync, fstatSync, closeSync, copyFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, dirname, resolve as resolvePath, isAbsolute, extname } from "node:path";
import { fileURLToPath } from "node:url";
import { randomUUID, createHash } from "node:crypto";
/* [v0.14.0 P0 根治] 原静态裸名 import 两个宿主 peer:
 *     import { TypertRemoteService } from "@deepseek-ai/dsh-typert-protocol";
 *     import { createScope } from "@deepseek-ai/dsh-scope";
 * 静态 import 在**模块加载期**解析, 锚点是**语句所在文件自身位置**(Node ESM 语义),
 * 不是 loader 的 baseUrl ⇒ 装到 ~/.dsh/profiles/web/node_modules/ 的发布态上溯链里
 * 没有宿主包 ⇒ ERR_MODULE_NOT_FOUND ⇒ **整个插件加载失败**(npm 用户照 README 第一条
 * 命令装完即炸); 开发态(源仓自带 node_modules junction)恰好能跑 ⇒ 缺陷被本机掩盖。
 *
 * 改用 peer-resolver.mjs 动态解析(createRequire + profileContext.installAnchor 锚点):
 * 解析到的与宿主 dsh-tools 侧是**同一物理文件** ⇒ require(esm) 与宿主 ESM import
 * 共享同一模块实例 ⇒ dsh-scope 的 kScope(Symbol("dsh.scope"), 非注册 Symbol)单例
 * ⇒ 不产生双实例(双实例会让宿主 tools.restrict() 抛 "requires a scoped context",
 * 把"加载失败"升级成"裁剪静默失效", 更糟)。详见 peer-resolver.mjs 顶部说明。 */
import { resolvePeers, getPeers, peerError, anchorKey } from "./peer-resolver.mjs";
/* [v0.18.8] 宿主工具面形状兼容层(0.2.3-alpha.2 ⇄ 0.2.3-alpha.3)。
 * alpha.3 移除了 ToolsService.prototype.definitions() 与 view(), 改走根注册表
 * (ctx.tools.getAll / setRoot); 本模块负责: 探测形状 / 产出 alpha.2 形状的等价视图 /
 * 在原型上装兼容 view / 读执行契约里的 exec.definition。
 * ★ alpha.2 路径**零行为变化**: 宿主自带 view ⇒ 兼容层不介入。
 * 详见 host-compat.mjs 顶部说明(含"不假装能枚举 PTC 私有绑定"的边界)。 */
import { detectHostShape, modelListMethod, buildView, installViewCompat, releaseViewCompat, execDefinition, HOST_SHAPE } from "./host-compat.mjs";
/* 回执渲染与测试共用一份真代码(见 composed-render.mjs 顶部说明: 旧形态的"同构副本"
 * 会漂移 —— 改 host 不改副本, 测试全绿而真 render 已坏)。 */
import { renderComposed } from "./composed-render.mjs";
/* [作用域裁决] 宿主与脚本共用的集合组合层 + 裁决规划(previewFace 的面组合 / gateSvc.rule 的按作用域落键;
 * 脚本 scripts/config-revise.mjs 的 roleFace 与 rule 子命令调同一份 ⇒ 结构上不分叉。见 face-core.mjs 顶部说明)。 */
import { PREVIEW_GATE_PENDING_LIST_MAX, composeRoleFaces, allowKeyScope, hasRuling, lastRuling, appendRuling, planScopedRuling, withSplitRulings, scopedRulings } from "./face-core.mjs";
/* [tools-guard] 统一 MCP 工具策略(纯函数层): 一份 Policy 供模型面(getAll 过滤)/执行面(tools.guard)/
 *   目录面(系统提示段)共用 —— 判定函数全部无 I/O ⇒ 可单测、可被面板与其它插件同源复用。
 *   ★ 缺省零行为变化: config.mcp_policy 缺省/为空 ⇒ active=false ⇒ 恒不命中。
 *   详见 docs/tools-guard.md。 */
import {
	MCP_NAME_RE, mcpServerOf, mcpPublicPrefix, mcpCatalogSection,
	normalizeMcpPolicy, expandMcpPolicy, evaluateMcpPolicy, evaluatePolicy,
	unifyPolicy, mcpPolicyDenial,
} from "./tools-guard.mjs";

/* tools = 全局单例服务(在插件根取一次): restrict/view 在**服务**上, 作用域由
 * createScope(agent.ctx, agent) 构造; agent.ctx.get("tools") 可能撞 scope 隔离
 * 返回 undefined → 永久 no-op, 故不采用。 */
let TOOLS = null;
let ROOT_CTX = null;            /* apply 时留存: snapshot 临时 scope 与 agentPresets 读取用 */
/* [v0.14.0 P0 修] peer 就绪状态**按锚点键派生**, 不用单一模块级 bool。
 * 原因(盲审指出 + A18 实测坐实): 单一 bool 在同一模块实例下第二次 apply 会残留
 * 前一次的 true ⇒ 第二个 profile / 降级用例复用首次成功结果 ⇒ 降级路径根本
 * 走不到(实测: 降级日志为零)。PEER_KEY = 本次 apply 用的锚点键。 */
let PEER_KEY = null;
const peersReady = () => !!PEER_KEY && !!getPeers(PEER_KEY);
/* 本次 apply 识别到的宿主 dsh-tools 安装布局(嵌套 / 同级)与版本, 供 status() 只读带出;
 * 按锚点键派生, 与 PEER_KEY 同生同灭(降级 ⇒ null)。 */
let PEER_LAYOUT = null;
/* [v0.14.0 P0] createScope 同签名 wrapper: peer 解析后转发到宿主那一份。
 * 6 处调用点零改动 —— 签名与返回形状不变, 只换实现来源。 */
function createScope(ctx, key, options) {
	const peers = PEER_KEY ? getPeers(PEER_KEY) : null;
	if (!peers) throw new Error("dsh-depth-tool-gate: 宿主 peer 未就绪(降级模式), 无法构造作用域");
	return peers.scope.createScope(ctx, key, options);
}
/* [v0.9] usageStats 内存态: tool/call 频率(per-tool 总量 + per-preset 分桶) */
const USAGE_TOTAL = new Map();
const USAGE_BY_PRESET = new Map();
	const USAGE_BY_SESSION = new Map(); /* [v0.11] sessionId → {id,preset,total,first,last,tools:Map}; cap 500 淘汰最旧 */
let SCOPES = null;              /* agentId → createScope 句柄(restriction 随 scope fiber 存活, agent/disposed 回收); [2026-12-16 P2-3] 指向 RELOAD_REG.scopes 共享表(跨模块重载存活) */

export const name = "dsh-depth-tool-gate";
/* inject 必须声明 "tools": ctx.tools.register 的属性访问路径强制要求注入该服务
 * (缺失时报 "cannot get property tools without inject"); ctx.get("tools") 是服务
 * 定位器可绕, 但工具注册走不了。tools 为 boot 早期核心服务, 注入无时序风险。 */
export const inject = ["tools"];

const DSH_HOME = process.env.DSH_HOME ?? join(homedir(), ".dsh");
/* 配置/闸门/频率快照目录: 按**当前 profile** 解析(宿主在 profileContext.dir 给出),
 * 缺省回落 profiles/web —— 既保持既有文件位置不变, 又避免 desktop/headless/test
 * 等 profile 误读写 web profile 的策略与台账(跨 profile 污染)。
 * 模块加载期 apply() 尚未运行, 故取路径走惰性解析函数而非模块级常量。 */
let PROFILE_DIR = null;
function profileDir() {
	if (PROFILE_DIR) return PROFILE_DIR;
	let d = null;
	try { const pc = ROOT_CTX?.get?.("profileContext"); if (pc && typeof pc.dir === "string" && pc.dir) d = pc.dir; } catch { /* 服务未就绪 */ }
	if (d) PROFILE_DIR = d; /* 只缓存真实目录, 回落值每次重算 */
	return d ?? join(DSH_HOME, "profiles", "web");
}
const CFG_PATH = () => join(profileDir(), "depth-tool-gate.config.json");
const LOCK_PATH = () => join(profileDir(), "depth-tool-gate.lock.json");
/* [v0.15 §3.2] 归属表(来源真相): preset → 它自带的工具名集合。
 * 用途: ①面板按 preset 推导「天然完整面」(用户不写工具名); ②自动归类(按 MCP server 成组);
 *       ③来源感知 pending 的辅助(静态兜底, 见 globalToolNames 的运行时口径)。
 * 落盘在 profile 目录(与 config/lock 同级), 随 preset 换代 / MCP 升级自动校正。
 *
 * ★ 文件名**不带插件前缀**(就叫 origin.json):
 *   发布链 A17 断言「发布物不得残留旧包名」, 其白名单只登记了
 *   .config.json / .lock.json / .usage.json 三个运行时数据文件。
 *   若新文件沿用旧包名前缀 ⇒ A17 报红 ⇒ **发布链被拦死**
 *   (实测踩到: probe-a17 5 pass/3 fail; 用基线副本对照确认是本次引入的真回归)。
 *   ⇒ 选「不起旧包前缀」而非「给 A17 加白名单」: 白名单是发布链的**约束登记处**,
 *     随意放宽会削弱该断言; 而 origin.json 不带前缀无语义损失(同在 profile 目录)。
 *   ★ 注释里**不可写出**旧包名+origin.json 的组合(那会命中 A17 的扫描)。 */
const ORIGIN_PATH = () => join(profileDir(), "origin.json");
/* [v0.16.0 §1] 工具标注台账: 逐件工具的**一句式人类可读用途说明**。
 * 落盘在 profile 目录(与 config/lock 同级); 文件名同样**不起插件前缀**
 * (同 ORIGIN_PATH 的理由: 发布链 A17 对「旧包名 + 数据文件名」的组合敏感,
 *  而此文件无需语义前缀; 注释里也不写出该组合)。
 * 数据源 = 运行时工具 definition 的 description(自动初标) + 人工补写(manual 优先)。 */
const ANNOT_PATH = () => join(profileDir(), "annotations.json");
/* [v0.15 §3.2] 包内 patch 的绝对路径(静态兜底扫描用)。
 * ★ 一次性算成**模块级常量**而非在函数体里用 import.meta.url:
 *   ① import.meta 只能在 ESM 模块顶层用, 放进 new Function/eval 就 SyntaxError
 *      ⇒ 探针抽取该函数时会崩(初版踩过)—— 常量可被探针注入覆盖;
 *   ② 一次算好, 避免每次扫描重复解析 URL。 */
const BUNDLED_PATCH_PATH = (() => {
	try {
		const p = new URL("./cordis.patch.yml", import.meta.url);
		return fileURLToPath(p);
	} catch { return ""; }
})();
/* [v0.19.2] 包内 docs/tool-text-override.md 的绝对路径(理由同 BUNDLED_PATCH_PATH: 模块级常量, 探针可注入覆盖)。
 * textOverrideInfo().doc 用它 —— 面板据「doc 路径的上两级」推导 <dtg 根目录>(设计规格 §5.2); 相对路径推不出来。
 * 取不到时退回相对路径串(面板侧: 仍相对 ⇒ 模板保留占位符, 不崩)。 */
const BUNDLED_DOC_TOOL_TEXT_OVERRIDE = (() => {
	try {
		const p = new URL("./docs/tool-text-override.md", import.meta.url);
		return fileURLToPath(p);
	} catch { return "docs/tool-text-override.md"; }
})();
const AUDIT_DIR = join(DSH_HOME, "logs", "depth-tool-gate");
	const USAGE_PATH = () => join(profileDir(), "depth-tool-gate.usage.json"); /* 频率落盘快照(重启不清零) */
	let USAGE_DIRTY = 0; /* 自上次落盘的调用计数(≥500 或面板拉取时 flush) */
	function loadUsageSnapshot() {
		try {
			if (!existsSync(USAGE_PATH())) return;
			const d = JSON.parse(readFileSync(USAGE_PATH(), "utf8"));
			/* 落盘文件=不可信输入面: version 门 + 逐条类型校验(计数 Number 化, 会话条目要求 id:string)
			 * + 载入即截断回 cap(防「删一插一净零」永不收缩); 坏条目丢弃并计数告警, 绝不进内存 */
			if (!d || typeof d !== "object" || Array.isArray(d) || d.version !== 1) { warn("usage 快照 version 不识别(整体弃用): " + String(d?.version)); return; }
			let bad = 0;
			const num = (v) => { const c = Number(v); return (Number.isFinite(c) && c >= 0) ? c : null; };
			for (const [k, v] of Object.entries(d.total || {})) { const c = num(v); if (c !== null) USAGE_TOTAL.set(k, c); else bad++; }
			for (const [p, m] of Object.entries(d.byPreset || {})) {
				if (!m || typeof m !== "object" || Array.isArray(m)) { bad++; continue; }
				const mm = new Map();
				for (const [t, c] of Object.entries(m)) { const cc = num(c); if (cc !== null) mm.set(t, cc); else bad++; }
				if (mm.size) USAGE_BY_PRESET.set(p, mm);
			}
			for (const [sid, v] of Object.entries(d.bySession || {})) {
				if (!v || typeof v !== "object" || Array.isArray(v) || typeof v.id !== "string" || !v.id) { bad++; continue; }
				const tools = new Map();
				for (const [t, c] of Object.entries(v.tools || {})) { const cc = num(c); if (cc !== null) tools.set(t, cc); else bad++; }
				USAGE_BY_SESSION.set(sid, { id: v.id, preset: typeof v.preset === "string" ? v.preset : "?", total: num(v.total) ?? [...tools.values()].reduce((a, b) => a + b, 0), first: String(v.first || ""), last: String(v.last || ""), tools });
			}
			while (USAGE_BY_SESSION.size > 500) { /* 载入即截断到 cap */
				let ok = null, okLast;
				for (const [k, v] of USAGE_BY_SESSION) if (okLast === undefined || (v.last || "") < okLast) { ok = k; okLast = v.last || ""; }
				if (ok === null) break;
				USAGE_BY_SESSION.delete(ok);
			}
			log(`usage 快照载入: 工具 ${USAGE_TOTAL.size} · 角色 ${USAGE_BY_PRESET.size} · 会话 ${USAGE_BY_SESSION.size}${bad ? ` · 坏条目丢弃 ${bad}` : ""}`);
		} catch (e) { warn("usage 快照载入失败(从零计): " + String((e && e.message) || e)); }
	}
	function flushUsage() {
		try {
			const d = { version: 1, updatedAt: new Date().toISOString(),
				total: Object.fromEntries(USAGE_TOTAL),
				byPreset: Object.fromEntries([...USAGE_BY_PRESET].map(([k, m]) => [k, Object.fromEntries(m)])),
				bySession: Object.fromEntries([...USAGE_BY_SESSION].map(([k, v]) => [k, { ...v, tools: Object.fromEntries(v.tools) }])),
				};
			mkdirSync(profileDir(), { recursive: true });
			atomicWrite(USAGE_PATH(), JSON.stringify(d));
		} catch (e) { warn("usage 落盘失败(下个 500 调用周期重试): " + String((e && e.message) || e)); }
		USAGE_DIRTY = 0; /* 失败也清标: 防同步热路径每调用重试风暴; 数据在内存 Map 不丢 */
	}
const AUDIT_PATH = join(AUDIT_DIR, "audit.jsonl");
/* [v0.14.0 P2] 台账归档目录与轮转阈值。
 * 归档 ≠ 删除: 当前档超过 AUDIT_MAX_BYTES 即轮转为 archive/audit-<ts>.jsonl,
 * 历史**一条不丢**, 面板 recent() 跨档读取(当前档 + 归档档, 按时间倒序)。
 * 阈值取 8MB: 现网 870KB/天级增长量级下 ≈ 数月才触发一次, 但能兜住长期运行
 * 与"高频派单"两种极端。 */
const AUDIT_ARCHIVE_DIR = join(AUDIT_DIR, "archive");
const AUDIT_MAX_BYTES = 8 * 1024 * 1024;
const AUDIT_MAX_ARCHIVES = 24; /* 归档档数上限(超出的最老档才清; 默认永不触发) */
/* [v0.14.0 P2] 写计数(轮转检查节流用); 必须是显式声明 —— ESM 里未声明变量
 * 读取即 ReferenceError, 不能靠 `X || 0` 兜。 */
let AUDIT_WRITES = 0;
const NAME = "dsh-depth-tool-gate";

/* preset-scoped 组名: 由 preset 内 tool-subagent 行注册, 不在全局 restrictableNames
 * 内, tools.restrict() 够不着(0.2.1/0.2.2 实测)。深度由 maxDepth=12 总闸管。 */
const FORCED_NAMES = new Set(["subagent", "subagent_fork"]);

/* [v0.4.2] dispatch_composed: reserved childId → allow 名单中转仓。
 * TTL = spawn→agent/created 正常时延(<5s)加裕量; 残留(spawn 失败/abort)由清扫回收。
 *
 * [v0.13.2] 预挂**改为持久**: 认领后不再删除, 由 TTL 清扫兜底。
 *   起因(台账实测坐实): 子代跑完后再用 send_message 续派 → 宿主 coldResume
 *   冷恢复 → 重新物化 agent → agent/created 再次触发。但预挂在首次创建时
 *   已被消费删除 → 认领失败 → 落回普通 deny 名单裁剪 → **工具面完全变了**
 *   (实测同一 agentId 的面从 109 掉到 5) → KV 前缀失效、工具用不了。
 *   持久后: 续派/冷恢复命中同一份 allow 名单 → 面稳定不变。
 *   清理: capSweeper 的 TTL 清扫(不在认领点删)。
 *   defs: 派发时快照的主会话定义(补挂源), 使子代理面与主会话实时面解耦 ——
 *   否则主会话面一变(改 main_deny / pending 进件 / 新工具出现), 补挂就补不上,
 *   子代理面跟着漂移(实测同标签 literature-lead 的面在 23 与 25 之间跳)。 */
let PENDING_CAPS = null;         /* childId → {allow:Set<string>, label, expires, defs?:Map, used:number}; [2026-12-16 P2-5] → RELOAD_REG.caps 共享表 */
const CAP_TTL_MS = 60_000;

/* [v0.4.2] 能力标签表缺省(config.capabilities 存在则整体覆盖): 标签→allow 名单。
 * allow=keep-only 语义: 面外一切(含未来新全局工具)不可见。
 *
 * ★ [v0.16.0] **所有**标签含 `describe_tools`(查工具用途说明, 只读)。
 *   理由: 组装面里的子代是「按能力标签领活的执行者」⇒ 它们正是**最需要**知道自己
 *   能调的那些工具到底能干什么的那一方 ⇒ 不给它查说明的入口 = 说明机制对它们无效
 *   (实测: reader 组装面 8 件里不含 describe_tools ⇒ 子代理查不到任何说明)。
 *   ★ [v0.16.0 用户裁定纠正] **编排/决策面**标签(router/orchestrator)**同样含**:
 *     先前判「不含」(理由: 给出全量说明只增加面与注意力)**已被用户推翻** ——
 *     「不知道工具是什么, 那么 router 就很难编排工具」⇒ 编排方必须能查每件工具
 *     的用途才能可靠地编排; 编排面因此也需要同一个查证入口。
 *   ★ 说明台账是**全库**的(不止本面), 「可见」只作标注 ⇒ 编排面能查到面外工具的
 *     完整说明(实测 orchestrator 面查 keyword=search 返回 23 件、含面外工具)。
 *   ★ [v0.16.3] **每个**标签含 `explain_gate`(只读诊断: 可见数/被裁名单+归因)。
 *     理由: `agents-briefs/_common.md` 的通用铁律要求「缺工具先自查 ⇒ 调 explain_gate
 *     看缺了什么、被哪条规则裁的」⇒ 但组装面是 **keep-only allow 名单**, 面外一律不可见
 *     ⇒ 标签里没有 explain_gate 时, **组装出来的子代理根本无法执行这条铁律**
 *     (实测: 组装子代理报「面内无 explain_gate」, 只能说「没有这个工具」——
 *      缺了归因, 主会话无法定位)。preset 路线不受影响(子代面默认可见 explain_gate),
 *     但**组装路线**的标签必须显式带上它才能兑现铁律。
 *     ★ 它是**只读**诊断工具(自身不受所报闸门约束)且**不在 baseline_deny** ⇒ 加它零治理风险。
 *
 * ★★ [v0.19.1] 内置表**只含出厂 DSH 自带工具 + dtg 自有工具**(describe_tools / explain_gate /
 *   dispatch_composed)。逐个工具名对出厂包(@deepseek-ai/dsh 的
 *   node_modules/@deepseek-ai/dsh-tool-* 源码里的 defineTool name)核实后, 清出
 *   (对 0.2.3-alpha.4 复核: alpha.3 的出厂工具名在 alpha.4 逐件仍在, 本表无需改; alpha.4 另新增一件**条件注册**的
 *    change_host —— dsh-tool-environment, 仅宿主 config.allowHostSwitch 开启时注册; 首见由新工具闸门按 pending 处理):
 *     · literature / literature-lead: 15 个本机 MCP 名(mcp__research-tools__ ×12、mcp__zotero__ ×3)
 *       —— 装了对应 MCP server 的机器可在 config.capabilities 里加回(存在则整体覆盖本表);
 *     · 全部标签: working_directory —— 宿主自 v0.2.2-rc.3 已移除该工具
 *       (官方升级指南 docs/upgrade-guide/v0.2.2-rc.3/working-directory-tool-removed);
 *     · docs: shell —— 本机插件注册名; 出厂 shell 工具名是 bash(tool-bash, win32 行默认禁)与
 *       pwsh(tool-pwsh, 非 win32 行默认禁) ⇒ 改为 bash + pwsh(平台缺的那件在补挂阶段被弃, 仅告警);
 *     · ocr: 整个标签移除 —— 两件都是本机 MCP(mcp__paddleocr__paddleocr_vl /
 *       mcp__minimax-plan__understand_image), 出厂无 OCR 工具。
 *   守卫: scripts/probe-release-capabilities.mjs(探针自己从 DSH 包目录动态取出厂工具名集)。
 */
const DEFAULT_CAPABILITIES = {
	literature: [
		"web_search", "web_fetch", "read", "glob", "grep", "todo_write",
		"describe_tools", "explain_gate",
	],
	reader: [
		"web_fetch", "web_search", "read", "read_image", "glob", "grep", "todo_write",
		"describe_tools", "explain_gate",
	],
	/* [v0.4.7] lead 系标签: 面内含 dispatch_composed —— 该子代可再派一级动态组装孙代
	 * (spawn 侧 maxDepth 条件放行 +1, 总闸 maxDepth=12 仍管辖); 无 lead 标签的面
	 * 级联仍被钉死在自身深度。 */
	"reader-lead": [
		"web_fetch", "web_search", "read", "read_image", "glob", "grep", "todo_write",
		"dispatch_composed", "describe_tools", "explain_gate",
	],
	/* [v0.5] literature-lead: 文献检索面+派单权——子代 foreman 化(自带带队再派一级)。 */
	"literature-lead": [
		"web_search", "web_fetch", "read", "glob", "grep", "todo_write",
		"dispatch_composed", "describe_tools", "explain_gate",
	],
	/* [v0.18.2] docs: 文档作业最小面 —— 读写编辑 / 检索 / shell(含 draw.io CLI 导出) / 看图自检; 不含派单权。
	 * [v0.19.1] shell ⇒ 出厂名 bash + pwsh(见上方清出清单); ocr 标签已移除(无出厂工具支撑)。 */
	docs: [
		"read", "write", "edit", "glob", "grep", "bash", "pwsh", "read_image", "todo_write",
		"describe_tools", "explain_gate",
	],
};

/* [v0.4 起=v0.14.4 改语义] 主会话核心能力警示集: 名单里若出现这些名, **照裁**并 warn
 * 提醒后果(会话可能瘫) —— 主会话核心作业/交互/编排能力。
 * ★ v0.14.3 前是"硬剔除"(悄悄丢弃 ⇒ 勾了没反应的回弹错觉); 现只警示, 不阻断。
 *   本集合的唯一用途 = 提示文案 + 提醒。保护集外皆可裁(含 MCP)。 */
const PROTECTED_MAIN = new Set([
	"ask_user_question", "exit_plan_mode", "todo_write",
	"read", "write", "edit", "glob", "grep", "working_directory",
	"shell", "pwsh", "terminal", "present", "web_search", "web_fetch",
	"skill", "subagent", "subagent_fork",
]);

/* ── [v0.19.2] 两级保护(设计规格 §3) ──────────────────────────────────────
 * ★ 用户裁定(2026-12-07, 规格 §3 原话): 「插件自己的工具要保护……主会话核心就是官方的DSH核心插件，
 *   可以也被裁剪，但是要有提醒与说明。然后如果要解除与禁用，就需要创建新的preset。」 */
/**
 * 硬保护(不可 override): dtg 自注册、注册在插件根 ctx(全局层)的五件工具(含 [v0.19.2] 的 preview_gate)。
 *   保存侧 selfProtectedHits: 无 keep-only 清单的 preset 的主会话有效面丢失任一件 ⇒ 拒存(reason self-protected);
 *   运行时 stripSelfProtected: gateMain(无 keep-only 的主会话)从 deny 集里剔除, 记台账 self-protected-strip;
 *   ★ 边界(用户裁定: 保护的是管理入口所在的主会话): 子代(gateAgent / gateComposed)与 keep-only 域会话不剔除。
 * 改本集合 ⇒ 同步: 头注释裁定、docs/parameters.md、《配置修订规范》§3、preview_gate 文案、scripts/config-revise.mjs。 */
const PROTECTED_SELF = new Set(["explain_gate", "describe_tools", "dispatch_composed", "list_agent_presets", "preview_gate"]);   /* [v0.19.2] preview_gate 同为 dtg 自注册工具, 一并保护 */
/** create_goal 影子工具名: 仅当影子启用(config.create_goal_shadow_presets 非空)且出现在**主会话侧**名单
 *  (main_deny / main_preset_extra_deny / preset_rules.deny)时按硬保护处理。不能无条件并入 PROTECTED_SELF:
 *  内置底线 DEFAULT_BASELINE 含 create_goal(子代不挂影子, 那一条裁的是官方件), 并入则默认配置每次保存都被拒。 */
const PROTECTED_SELF_SHADOW = "create_goal";
/** 软保护(可裁): PROTECTED_MAIN 各件对主会话不可见时「将失去的能力」一句话(warnings.protected 每件一行)。 */
const PROTECTED_MAIN_LOSES = Object.freeze({
	"ask_user_question": "向用户提问(无法澄清与确认)",
	"exit_plan_mode": "退出计划模式",
	"todo_write": "任务清单(长任务进度不可记)",
	"read": "文件读取(看不了代码与文档)",
	"write": "文件写入(无法落盘新文件)",
	"edit": "文件编辑(无法修改既有文件)",
	"glob": "按文件名模式找文件",
	"grep": "按内容检索文件",
	"working_directory": "切换工作目录",
	"shell": "执行命令(构建 / 测试 / git 全部不可用)",
	"pwsh": "执行 PowerShell 命令",
	"terminal": "交互式终端(需要 stdin 的程序不可用)",
	"present": "向用户交付文件",
	"web_search": "联网搜索",
	"web_fetch": "抓取网页",
	"skill": "加载技能(技能路由失效)",
	"subagent": "派生子代理(无法委派与并行)",
	"subagent_fork": "分叉子代理(无法带着上下文委派)",
});
/** 软保护提示语的固定尾句(用户裁决: 提**建议**而非硬约束 —— 建议另开 preset 来禁用官方核心工具; 确认后仍可在原主会话禁用)。 */
const PROTECTED_MAIN_HINT = "建议另开 preset 来禁用官方核心工具";   /* [用户裁决] 「另开 preset」是建议不是硬约束: 确认(confirmProtected)后仍可在原主会话禁用 */
/** 「写 / 验证 / 回滚链」工具: 任一角色对其中任一件的**有效可见性下降** ⇒ 修订档位 high(须独立审查)。
 *  [v0.19.2·用户裁决] preview_gate 是验证链的一环(写前仿真) ⇒ 纳入; 共 14 件。 */
const REVISION_CHAIN = Object.freeze(["read", "write", "edit", "glob", "grep", "shell", "pwsh", "terminal", "ask_user_question", "explain_gate", "describe_tools", "preview_gate", "subagent", "subagent_fork"]);

/* ── [v0.17.0] 上下文控制面: 常量 / 状态 / 纯函数 ───────────────────────────
 * 名单里的前缀名(不新增顶层配置键, 复用 main_deny / baseline_deny / *_extra_deny / preset_rules.deny):
 *   section:<段名> | context:<上下文名>; 不带前缀的工具名照旧。 */
const SECTION_PREFIX = "section:";
const CONTEXT_PREFIX = "context:";
/** "长得像前缀名"(字母+冒号且非 MCP): 仅用于识别**疑似前缀笔误**(如 "Section:x"), 不改变其处理通道。 */
const CTX_LIKE_RE = /^([A-Za-z]+):(.*)$/;
/** "规范前缀名"的判据: 以小写 section: / context: 开头(含空体的畸形条目 —— 它们被路由到上下文通道去 fail-loud,
 * 不被当成工具名塞给 restrict)。大小写不对的变体**不算**: 照旧按工具名走原通道(与 0.16.15 一致), 只额外给一条
 * "疑似前缀笔误"告警(复审指出: 宽匹配会把含冒号的合法工具名静默移出 restrict)。 */
const isContextName = (n) => typeof n === "string" && (n.startsWith(SECTION_PREFIX) || n.startsWith(CONTEXT_PREFIX));
/** 规范前缀名的裸名(trim 后); 非规范(大小写不对/非这两种前缀)返回空串。 */
const bareContextName = (n) => { const m = typeof n === "string" && !n.startsWith("mcp__") ? CTX_LIKE_RE.exec(n) : null; return m && (m[1] === "section" || m[1] === "context") ? m[2].trim() : ""; };
/** 规范前缀条目的「种类:裸名」键(第七轮: 裸名不带种类会让 section:foo 的豁免落到 context:foo 上); 非规范返回空串。 */
const bareContextKey = (n) => { const m = typeof n === "string" && !n.startsWith("mcp__") ? CTX_LIKE_RE.exec(n) : null; return m && (m[1] === "section" || m[1] === "context") ? m[1] + ":" + m[2].trim() : ""; };
/** 核心保护集(裸名): 任何名单都裁不了的段/上下文。写入 ⇒ 拒绝 + 告警 + 台账;
 * 运行时再拦一道(防手改配置绕过面板校验)。探针实测这些上下文的 required 标志在 headless 下
 * 均为 false ⇒ 框架不会替我们保护, 必须自己守。 */
const PROTECTED_CONTEXT = Object.freeze([
	"harness:identity",
	"deployment:persona-prefix",
	"deployment:persona-suffix",
	"working-directory:current",
	"approval:policy",
	"sandbox:policy",
	"subagent:identity",
]);
const PROTECTED_CONTEXT_SET = new Set(PROTECTED_CONTEXT);
/** 段作废声明模板。措辞要点(多模型复核后修订): ①只点名"这一段"不再适用, 并明说其余指令不受影响、继续有效
 * (防模型把作废泛化到全部系统指令); ②对"已提交过的会话"(模型历史里确实见过原文)与"从未提交"(整段被组装器
 * 排除, 声明不会出现)两种情况都成立, 故不用"withheld/从未下发"这类与历史事实相悖的说法; ③粒度写 this agent
 * (规则随 agent 固定, 不是按 session)。 */
const RETIRE_TEXT_TEMPLATE = "The section <段名> is withdrawn by the tool gate for this agent: nothing in it applies any more. Every other instruction is unaffected and remains in force.";
/** 段名进声明前的转义与限长(段名是插件定义的标识符, 正常不含控制字符; 这里是防提示注入的兜底)。 */
const RETIRE_NAME_MAX = 120;
const retireTextFor = (name) => RETIRE_TEXT_TEMPLATE.replace("<段名>", String(name).replace(/[`\r\n]+/g, " ").slice(0, RETIRE_NAME_MAX));
/** 运行时清单(段/上下文/自有层工具)的条目上限: 防长期运行里名字漂移把内存撑大。设计值。 */
const CTX_INVENTORY_CAP = 200;
/** 上下文过滤失败(fatal 台账)的告警节流(毫秒): 过滤每步都跑, 失败不能刷屏但要留痕。 */
const CTX_ERR_THROTTLE_MS = 60_000;
/** 包装懒装/重试的节流(毫秒): apply 时 tools 未就绪、或存活探测发现包装丢失后, 在 agent 创建与面板读取时重试。 */
const CTX_ENSURE_THROTTLE_MS = 30_000;
/** 保护集名字漂移对账的触发点: 见过这么多不同 agent 的组装后再比(部分保护段只在特定 agent 类别出现, 首个会话就对账会误报)。 */
const CTX_DRIFT_CHECK_AGENTS = 3;

/* 单例状态(模块级, 与 TOOLS/SCOPES 同款): 插件重载后新实例经包装标记重绑到新的那份。 */
/* 进程代际标识(同一 Node 进程内所有模块实例共用; 热重载换模块实例不换它, 进程重启才换): DEGRADED 降级块同时带 [进程 <boot> 实例 <id>],
 * 新代际的实例可认领并清掉旧代际留下的块(那些实例已不存在), 同进程内别的存活实例的块则保留 ——
 * 否则"降级后重启"会在文件里留下永久的假阳性(第六轮复审查出) */
const BOOT_ID = (() => { try { return (globalThis.__dshDtgBootId ||= randomUUID().slice(0, 8)); } catch { return randomUUID().slice(0, 8); } })();
const CTX_STATE = {
	wrap: "none",          /* 模型面清单原型包装自检: none | ok | failed */
	/* [v0.18.8] 宿主工具面形状: "alpha2"(definitions+view) | "alpha3"(根注册表 getAll/setRoot) | null(未探测)。
	 * 包装目标与 view 兼容层的判据都从这里取 —— 形状变了必须重新复核(不得静默按旧形状执法)。 */
	hostShape: null,
	/* [v0.18.8] 兼容 view 的安装结果(仅 alpha.3 需要): {ok, installed, owned, shape, reason} */
	compatView: null,
	/* 本模块实例的短标识: DEGRADED 文件里的降级块带上它, 清理时只删自己的块 —— 否则一个实例恢复/让渡会把另一个实例
	 * 仍然有效的降级块一起抹掉(多实例并存时文件与实际状态不符; 第五轮复审查出) */
	id: randomUUID().slice(0, 8),
	wrapKind: null,        /* wrap=failed 的两种成因(给面板/快照机器判别): "degraded" = 自检失败(故障) | "held" = 让渡(包装由另一存活实例持有); ok/none 时为 null */
	wrapErr: null,
	wrapVia: null,
	wrapTarget: null,      /* 包装目标方法名: "definitions"(alpha.2) | "getAll"(alpha.3) | null(未装) */
	wrapCalls: 0,          /* 经包装的模型面清单调用累计 */
	hiddenDefs: 0,         /* 累计过滤掉的工具定义项 */
	filter: null,          /* 定义过滤函数(本实例的 filterOwnToolDefs; 原型包装经 state 取用, 见其下方赋值处) */
	rules: new Map(),      /* agentId → deriveContextRule 结果(规则随 agent 固定; agent/disposed 回收) */
	lastAssembly: new Map(), /* agentId → 最近一次组装的处置明细(explain_gate 用) */
	registered: new Map(), /* agentId → Set<name>: dtg 自己补挂到 own 层的工具(composed/supplement), 豁免 */
	inv: { sections: new Map(), contexts: new Map(), ownTools: new Map() }, /* 运行时清单(仅内存, 不落盘) */
	ever: { sections: new Set(), contexts: new Set() }, /* 曾观测名集(只增不淘汰): 清单超上限淘汰最旧条目后, "未观测/保护名漂移"对账仍认得它 */
	_ownSeen: new Set(),  /* agentId: 已在组装时补记过自有层清单 */
	_lastErrAt: 0,
	_warned: new Map(),   /* agentId → Set<事件名>: 每 agent 只告警一次的事件 */
	_wrapProto: null,      /* 本实例装上包装的那个原型(还原用) */
	_wrapFn: null,         /* 本实例装上的包装函数(还原用; 仅当它仍绑定本实例时才还原) */
	_ensureAt: 0,          /* 懒装/重试节流 */
	_verifyErrAt: 0,       /* 自有层核验失败告警节流 */
	_alive: false,         /* 本实例是否存活(apply 置 true, 卸载还原时置 false): 原型包装单槽的所有权仲裁用 */
	_yieldErr: null,       /* 让渡(包装由另一存活实例持有)已告警的原因: 同一原因只告警一次, 重试不刷屏 */
	_lostWarnAt: 0,        /* 包装存活探测失败的告警节流(台账每次都记) */
	_driftSigs: new Map(), /* 保护名漂移: 已告警的"缺席名单"签名(同一份缺席只报一次; 之后新出现的缺席仍会报) */
	_filterErrAt: 0,       /* 定义过滤异常告警节流 */
	hiddenByMcp: 0,        /* [tools-guard] 累计被统一 MCP 策略从模型面摘掉的条目数(可观测位) */
	wrapNote: null,        /* 自检备注(如"自检入参不被接受但包装有效") */
	_driftAgents: new Set(), /* 见过首个组装的不同 agent(agentId 只增不删: agent/disposed 后同一 id 重建不重复计数 —— 保护集漂移对账的触发计数) */
	_unobservedSeen: new Map(), /* 未观测名单签名 → 首次告警时间(同一份配置只报一次) */
	/* [text-override] 工具文案覆盖(config.tool_text_override): 规则随 agent 固定 —— agent/created 时冻结快照,
	 * 不逐轮热读(assembly.tools 进 request/header, 会话中途改文案 = provider 缓存前缀失效)。详见下方工具文案覆盖段。 */
	textOverride: new Map(), /* agentId → { table, ts, applied } | null(创建时表为空 = 冻结为空; 之后配置再加条目也不波及它) */
	textWrap: "none",        /* SystemPrompt.assemble 原型包装自检: none(未装: 懒装, 表为空不装) | ok | failed | held(让渡) */
	textWrapErr: null,
	textWrapNote: null,
	textWrapCalls: 0,        /* 经包装的组装调用累计 */
	textApplied: 0,          /* 其中实际改写了工具文案的组装次数 */
	textSnapshotErrors: 0,   /* agent/created 时快照抛异常的累计(每次: 该 agent 不覆盖 + fatal 台账 text-override-error scope=snapshot) */
	textApplyErrors: 0,      /* 包装内改写抛异常的累计(每次: 原文照发; 告警 60s 节流 + fatal 台账 text-override-error scope=assemble) */
	_textFace: null,         /* 现行工具面缓存 { at, ok, defs: Map<名, 定义>, known: Set<名> }(textFace; 只读, 面板与快照共用) */
	textApply: null,         /* 组装后处理函数(本实例的 applyTextOverrideToAssembly; 原型包装**只经 state 间接调用**, 重绑 state = 换整套) */
	_textFn: null, _textProto: null,   /* 本实例装上的包装函数 / 原型(存活探测与还原用) */
	_textInstalledAt: 0, _textEnsureAt: 0, _textHeldErr: null, _textErrAt: 0, _textLostWarnAt: 0,
};
/* ★ [v0.19.1 修] 跨模块重载存活的登记表: 插件热重载产生新模块实例时, 模块级状态(rules / registered)清零,
 * 存量 agent 的段作废与自有层定义隐藏随之失守(restrict 与 guard 挂在 agent 作用域上, 不受影响)。
 * 这份登记表挂在 globalThis 的 Symbol 上(同进程内不随模块实例清零), 只存重算所需的**原始入参**:
 *   recipes    : agentId → { denyNames, source, known }   最近一次 applyContextRule 的入参(重挂载时原样重算, 不在别处复算名单)
 *   registered : agentId → Set(name)                       dtg 补挂的 own 层件(豁免自有层治理)
 * agent/disposed 时两类登记一并删除(freeContextState)。 */
const RELOAD_REG_KEY = Symbol.for("dsh-depth-tool-gate.reloadRegistry");
const RELOAD_REG = (globalThis[RELOAD_REG_KEY] ||= { recipes: new Map(), registered: new Map() });
/* [2026-12-16 二轮修 P2-3/P2-5] SCOPES / PENDING_CAPS 也挂进同一张跨模块登记表(重载=新模块实例, 模块级 Map 会清零):
 *   SCOPES 共享 ⇒ 新实例的 agent/disposed、agent-preset/selected 仍能拿到旧 scope 句柄并正确 dispose;
 *   PENDING_CAPS 共享 ⇒ 重载后 60 秒内续派/重建仍命中同一份 composed allow 名单, 不落回常规 deny 面。 */
RELOAD_REG.scopes ||= new Map();
RELOAD_REG.caps ||= new Map();
/* [tools-guard] per-agent 统一策略登记表(与 guard 挂载的那份**同源**: attachOndemandGuard 挂载时写入,
 * 供公共 API policyFor(agentId) / toolsGuard.policy / toolsGuard.check 复用 ⇒ 面板与执法永不分叉)。 */
RELOAD_REG.policies ||= new Map();
SCOPES = RELOAD_REG.scopes;
PENDING_CAPS = RELOAD_REG.caps;
/** 登记表条目上限(设计值, 见 docs/parameters.md): 防 agent/disposed 事件丢失时无界积累, 超限删最旧。 */
const RELOAD_REG_CAP = 512;
/** 重算规则带的来源后缀(台账 / explain_gate 的 source 里可见); 记登记时先剥掉, 多次重载不累积。 */
const REGATE_SUFFIX = "(重挂载重算)";
const stripRegateSuffix = (s) => { const s0 = String(s || ""); return s0.endsWith(REGATE_SUFFIX) ? s0.slice(0, -REGATE_SUFFIX.length) : s0; };
/** 懒重算的在途与失败标记(每模块实例一份): 在途=防重入(重算内部会现算视图, 可能再入"取模型面清单"的包装);
 *  失败=本实例内不再重试(否则每次取清单都重算一遍并刷台账)。agent/disposed 与新一次派生都会清失败标记。 */
const LAZY_STATE = { inflight: new Set(), failed: new Set() };
const reloadRegSet = (map, id, value) => { map.delete(id); map.set(id, value); while (map.size > RELOAD_REG_CAP) { const k = map.keys().next().value; if (k === undefined) break; map.delete(k); } };
const markDtgRegistered = (agentId, name) => {
	let s = CTX_STATE.registered.get(agentId);
	if (!s) CTX_STATE.registered.set(agentId, (s = new Set()));
	s.add(name);
	let r = RELOAD_REG.registered.get(agentId);
	if (!r) reloadRegSet(RELOAD_REG.registered, agentId, (r = new Set()));
	r.add(name);
};
const freeContextState = (agentId) => { CTX_STATE.rules.delete(agentId); CTX_STATE.lastAssembly.delete(agentId); CTX_STATE.registered.delete(agentId); CTX_STATE._ownSeen.delete(agentId); CTX_STATE._warned.delete(agentId); CTX_STATE.textOverride.delete(agentId); RELOAD_REG.recipes.delete(agentId); RELOAD_REG.registered.delete(agentId); RELOAD_REG.policies.delete(agentId); LAZY_STATE.failed.delete(agentId); };

/* ── [tools-guard] 统一 MCP 工具策略(本文件侧的落点; 判定纯函数在 tools-guard.mjs) ──────────
 * 配置形态(config.mcp_policy, 可选; 缺省 = 零行为变化):
 *   { "deny_servers": ["research-tools"], "deny_tools": ["mcp__zotero__discover"], "hide_catalog": false }
 * 两腿: 展开腿(已注册的该 server 工具 → 具体名, 并入该路径的负面名单 ⇒ restrict/面板/explain_gate/preview_gate 立刻生效)
 *       前缀腿(前缀 mcp__<server>__ 直接命中 ⇒ on-demand / 晚注册 / 自有层 也拒)
 * ★ 语义裁决(实现见 mergeMcpDeny): mcp_policy 是**全局硬策略**, 并入名单的位置在豁免集(preset_allow /
 *   preset_extra_allow)减法**之后** ⇒ 不被豁免(与 preset_rules.deny「最强者胜」同序)。理由: 它是
 *   server 级成本/安全开关, 不是「某角色的工具意图」; 且前缀腿在执行期无法逐件豁免 ⇒ 两腿口径必须一致。 */

/** 归一 config.mcp_policy(纯函数)。非法项收集在 errors 里由调用方 fail-loud 报告(不抛、不阻断裁剪)。 */
function mcpPolicyOf(cfg) {
	const p = normalizeMcpPolicy(cfg?.mcp_policy);
	if (p.errors.length) mcpPolicyWarn(p.errors);
	return p;
}
let _mcpPolicyWarned = "";
function mcpPolicyWarn(errors) {
	const sig = errors.join("; ");
	if (sig === _mcpPolicyWarned) return;
	_mcpPolicyWarned = sig;
	warn(`config.mcp_policy 有非法项(已忽略; 其余部分照常生效): ${sig}`);
	try { audit({ ts: new Date().toISOString(), ev: "mcp-policy-invalid", severity: "warn", errors: errors.slice(0, 5) }); } catch { /* noop */ }
}
/** 当前生效的 mcp_policy(1s TTL 缓存: agent/created 是串行事件, 每条路径都现读配置文件会放大 IO; 保存后立即失效)。 */
let _mcpPolicyCache = { at: 0, value: null };
function currentMcpPolicy() {
	const now = Date.now();
	if (_mcpPolicyCache.value && now - _mcpPolicyCache.at < 1000) return _mcpPolicyCache.value;
	const v = mcpPolicyOf(readConfig());
	_mcpPolicyCache = { at: now, value: v };
	return v;
}
function invalidateMcpPolicyCache() { _mcpPolicyCache = { at: 0, value: null }; }
/**
 * 把统一 MCP 策略并进某路径的负面名单(展开腿 + deny_tools); **不修改入参**。
 * @param {string[]} names 该路径既有的负面名单
 * @param {object} mcp normalizeMcpPolicy 的结果
 * @param {Iterable<string>} knownNames 展开腿的来源(该 agent 此刻已注册的工具名)
 * @returns {string[]} 去重后的新名单(策略未启用 ⇒ 原样返回)
 */
function mergeMcpDeny(names, mcp, knownNames) {
	const base = Array.isArray(names) ? names : [];
	if (!mcp || !mcp.active) return base;
	const exp = expandMcpPolicy(mcp, knownNames);
	if (!exp.names.length && !mcp.denyTools.length) return base;
	return [...new Set([...base, ...exp.names, ...mcp.denyTools])];
}
/** hide_catalog ⇒ 该 server 的 on-demand 目录段(mcp:<server>:tools)作废条目(section: 前缀走既有段作废机制)。 */
function mcpCatalogEntries(mcp) {
	if (!mcp || !mcp.active || !mcp.hideCatalog) return [];
	return mcp.denyServers.map((s) => SECTION_PREFIX + mcpCatalogSection(s)).filter(Boolean);
}
/** 登记某 agent 的统一策略(供 policyFor / 公共 API 复用; 与 guard 挂载的那份同一对象)。 */
function storeAgentPolicy(agentId, unified) {
	const id = agentId ? String(agentId) : "";
	if (!id || !unified) return;
	try { reloadRegSet(RELOAD_REG.policies, id, unified); } catch { /* 登记失败不影响执法 */ }
}
/**
 * 取某 agent 的统一策略(公共 API 的单一入口)。
 * 有登记(该 agent 已过闸) ⇒ 返回挂载 guard 的那一份; 无 agentId 或无登记 ⇒ 按全局 mcp_policy 现算一份(空名录 + MCP 策略)。
 */
function policyFor(agentId) {
	const id = agentId ? String(agentId) : "";
	if (id) {
		const p = RELOAD_REG.policies.get(id);
		if (p) return p;
	}
	const mcp = currentMcpPolicy();
	return unifyPolicy({ mode: "deny", names: new Set(), source: id ? `(agent ${id.slice(0, 24)} 无登记策略; 按全局 mcp_policy 现算)` : "(全局: 无 agentId)", ownTools: new Set(), deferred: new Set() }, mcp);
}
/** 本进程是否观测过该段/上下文: 运行时清单里有, 或"曾观测名集"里有(清单有上限会淘汰, 曾观测集不会 —— 否则被淘汰的名字会被误报成"从未观测")。 */
const everSeen = (kind, name, state = CTX_STATE) => state.inv[kind].has(name) || state.ever[kind].has(name);
/** 规则点名的段/上下文里, 本进程**尚未观测到**的名字(带前缀原样)。派生时(台账)、面板快照、explain_gate 三处共用同一口径 ——
 * 尤其 explain_gate 必须读时现算: 派生之后才出现的段会被实际作废, 再报"尚未出现"就是错的(复审查出)。 */
function unobservedOf(rule, state = CTX_STATE) {
	return [...rule.sections].filter((n) => !everSeen("sections", n, state)).map((n) => SECTION_PREFIX + n)
		.concat([...rule.contexts].filter((n) => !everSeen("contexts", n, state)).map((n) => CONTEXT_PREFIX + n));
}

/** 把一份负面名单按前缀拆成三类: 工具名(原样) / 段(裸名) / 动态上下文(裸名)。
 * 裸名做 trim; 规范前缀但后为空的条目进 invalid(fail-loud, 不当作工具名);
 * "字母+冒号但前缀不是 section:/context:"的条目(如 "Section:x"、"vendor:tool"、漏写前缀的裸保护名)进 suspicious:
 * **照旧按工具名走原通道**(不改变既有行为), 只告警提示可能是前缀笔误。 */
function splitContextNames(names) {
	const out = { tools: [], sections: [], contexts: [], invalid: [], suspicious: [] };
	for (const n of (Array.isArray(names) ? names : [])) {
		if (typeof n !== "string" || !n) continue;
		if (isContextName(n)) {
			const bare = bareContextName(n);
			if (!bare) { out.invalid.push(n); continue; }
			(n.startsWith(SECTION_PREFIX) ? out.sections : out.contexts).push(bare);
			continue;
		}
		if (!n.startsWith("mcp__") && CTX_LIKE_RE.test(n)) out.suspicious.push(n);
		out.tools.push(n);
	}
	return out;
}

/** scope(=agent 对象)的自有层工具: 名集 + 定义体量估算(schema+description 的 JSON 长度, 面板标"≈")。
 * = view(scope).knownNames ∖ restrictableNames(扣除 FORCED_NAMES)。取不到返回 null。
 * ★ 不缓存(初版用过 1s TTL 缓存, 探针 E 组坐实为 bug): gate(agent/created)与首个 assemble 之间
 *   自有层工具才注册(CUA 的生产时序), 缓存会把 gate 时的空集/残集原样喂给首步的定义过滤与 guard
 *   ⇒ 规则配了却首步照旧可见。现改为每次现取; 代价可控 —— 只有"规则里确有 deferred 件且它真出现在
 *   定义里/真被调用"时才会走到这里(每步至多三次 view, 微秒级)。
 * ★ 取不到**不静默**(复核指出: 这里是"定义过滤"与"guard 核验"的共同失效点, 吞异常会让两者同时放行):
 *   视图形状漂移或 view 抛错 ⇒ 节流告警 + fatal 台账; 调用方按各自的保守姿态处理。 */
function ownLayerOf(scope) {
	if (!TOOLS || !scope || typeof scope !== "object") return null;
	try {
		const v = buildView(TOOLS, scope);
		if (!v?.knownNames || !v?.restrictableNames) throw new Error("view 形状不含 knownNames/restrictableNames(宿主升级后可能变了)");
		const names = new Set(), bytes = new Map();
		for (const n of v.knownNames) {
			if (v.restrictableNames.has(n) || FORCED_NAMES.has(n)) continue;
			names.add(n);
			let b = 0;
			try { const d = v.visible?.get(n) || v.registrations?.get(n)?.definition; if (d) b = Buffer.byteLength(JSON.stringify({ d: d.description ?? "", p: d.parameters ?? null }), "utf8"); } catch { /* 取不到定义: 记 0 */ }
			bytes.set(n, b);
		}
		return { names, bytes };
	} catch (e) {
		const now = Date.now();
		if (now - (CTX_STATE._verifyErrAt || 0) > CTX_ERR_THROTTLE_MS) {
			CTX_STATE._verifyErrAt = now;
			const msg = String((e && e.message) || e).slice(0, 200);
			warn(`自有层核验失败(定义侧不隐藏、执行侧按保守姿态拒调): ${msg}`);
			try { audit({ ts: new Date().toISOString(), ev: "context-verify-error", severity: "fatal", err: msg }); } catch { /* noop */ }
		}
		return null;
	}
}
/** 自有层名集(顺带把观测结果记进运行时清单: 面板据此列出可勾选的自有层工具)。 */
function ownLayerNamesOf(scope) {
	const r = ownLayerOf(scope);
	if (!r) return null;
	for (const [n, b] of r.bytes) inventoryBump(CTX_STATE.inv.ownTools, n, { bytes: b });
	return r.names;
}

/**
 * 上下文规则派生(纯函数; gate 路径与面板快照共用, 探针可真调):
 *   sections / contexts : 命中名单的段与上下文(裸名); 保护集内的拒绝并记 protectedHit
 *   ownTools            : 名单点名、此刻已在自有层的工具(非 MCP)
 *   deferred            : 名单点名、此刻既不在可裁集也不在自有层的非 MCP 工具名 —— 其中"晚注册的
 *                         自有层件"(如 cua_run_code 在 agent/created 之后才注册)由定义过滤与 guard
 *                         在使用点核验自有层身份后处置; 真缺名(拼错/已下线)核验不通过 ⇒ 无动作
 * 边界(刻意不扩权, 保证 0.16.15 行为不变):
 *   · mcp__ 件默认仍不走这里 —— 它们归 restrict + 既有 ondemand guard(可见但拒调)那条通道;
 *     ★ [tools-guard] 例外: **命中统一 MCP 策略**(config.mcp_policy 的 deny_servers/deny_tools)的
 *       mcp__ 件照常进规则(ownTools/deferred)⇒ 模型面隐藏 + 执行面拒调(自有层/按需加载同样生效)。
 *       未命中时行为与改动前**逐条一致**(缺省零行为变化)。
 *   · FORCED_NAMES(subagent 系级联机制)与 dtg 自己补挂的 own 层工具(registered)一律豁免。
 */
function deriveContextRule(denyNames, opts = {}) {
	const split = splitContextNames(denyNames);
	const known = opts.known instanceof Set ? opts.known : new Set();
	const ownNow = opts.ownNow instanceof Set ? opts.ownNow : new Set();
	const registered = opts.registered instanceof Set ? opts.registered : new Set();
	const mcp = opts.mcp && opts.mcp.active ? opts.mcp : null;   /* [tools-guard] 统一 MCP 策略(未启用 ⇒ null ⇒ 存量语义不变) */
	const sections = new Set(), contexts = new Set(), protectedHit = [];
	for (const s of split.sections) { if (PROTECTED_CONTEXT_SET.has(s)) protectedHit.push(SECTION_PREFIX + s); else sections.add(s); }
	for (const c of split.contexts) { if (PROTECTED_CONTEXT_SET.has(c)) protectedHit.push(CONTEXT_PREFIX + c); else contexts.add(c); }
	const ownTools = new Set(), deferred = new Set();
	for (const t of split.tools) {
		if (FORCED_NAMES.has(t) || registered.has(t)) continue;
		/* [tools-guard] mcp__ 件不再**无条件**跳过: 命中统一 MCP 策略的照常进自有层规则
		   (定义隐藏 + guard 拒调); 未命中的仍走原通道(可见但拒调 / restrict 管)。 */
		if (MCP_NAME_RE.test(t) && !(mcp && evaluateMcpPolicy(mcp, t).hit)) continue;
		if (known.has(t)) continue;               /* 全局/preset 层件: 归 restrict 管, 不在此 */
		if (ownNow.has(t)) ownTools.add(t); else deferred.add(t);
	}
	return { sections, contexts, ownTools, deferred, protectedHit, invalid: split.invalid, suspicious: split.suspicious, unobserved: [], promoted: new Set(), source: String(opts.source || ""), fallback: opts.fallback === true, ownAllow: opts.ownAllow instanceof Set ? opts.ownAllow : null, mcp, ts: new Date().toISOString() };
}
const contextRuleSummary = (r) => ({ sections: r.sections.size, contexts: r.contexts.size, ownTools: r.ownTools.size, deferred: r.deferred.size });
const emptyContextRule = (source = "") => deriveContextRule([], { source });

/** ★ [v0.19.1 修] 使用点核验为自有层 ⇒ 就地升级(deferred → ownTools)并留痕。
 *  闸门快照只在 agent/created 取一次, 晚注册的自有层件此前永远停在 deferred(台账 ownTools 长期为空, 归因失真)。
 *  升级后定义过滤与 guard 都走 ownTools 直判(guard 策略与规则持有同一组 Set 对象); 每名每 agent 只记一次台账。 */
function promoteOwnTool(rule, agentId, name) {
	if (!rule || !(rule.deferred instanceof Set) || !rule.deferred.delete(name)) return false;
	rule.ownTools.add(name);
	if (!(rule.promoted instanceof Set)) rule.promoted = new Set();
	rule.promoted.add(name);
	const rc = RELOAD_REG.recipes.get(agentId);
	if (rc) (rc.promoted ||= new Set()).add(name);   /* 镜像到登记: 重挂载重算后保持「使用点确认」归因, 不洗回「闸门确认」 */
	try { audit({ ts: new Date().toISOString(), agentId, ev: "own-tool-promote", severity: "info", name, source: rule.source }); } catch { /* noop */ }
	return true;
}

/** 配置里所有负面名单 × 核心保护集的命中(带前缀原样返回, 括注出处)。写侧(save 拒绝落盘)与面板对账用。 */
function contextProtectedHits(cfg) {
	const hits = [];
	if (!cfg || typeof cfg !== "object") return hits;
	const scan = (names, where) => { for (const n of (Array.isArray(names) ? names : [])) { const bare = bareContextName(n); if (bare && PROTECTED_CONTEXT_SET.has(bare)) hits.push(`${n}(${where})`); } };
	scan(cfg.main_deny, "main_deny"); scan(cfg.baseline_deny, "baseline_deny");
	const scanMap = (m, where) => { if (m && typeof m === "object") for (const [p, list] of Object.entries(m)) scan(list, `${where}[${p}]`); };
	scanMap(cfg.preset_extra_deny, "preset_extra_deny"); scanMap(cfg.main_preset_extra_deny, "main_preset_extra_deny");
	if (cfg.preset_rules && typeof cfg.preset_rules === "object") for (const [p, rec] of Object.entries(cfg.preset_rules)) scan(rec?.deny, `preset_rules[${p}].deny`);
	return hits;
}

/** 每 agent 只告警一次的事件(防每步刷屏), 返回 true = 本次应当告警。 */
function contextWarnOnce(agentId, ev) {
	let s = CTX_STATE._warned.get(agentId);
	if (!s) CTX_STATE._warned.set(agentId, (s = new Set()));
	if (s.has(ev)) return false;
	s.add(ev);
	return true;
}

/**
 * 在 gate 路径里做名单分流并落规则: 传入该路径的**完整负面名单**(与同路径 restrict/guard 同一份),
 * 这里拆出上下文规则与自有层规则并按 agent 存起来(供组装过滤器 / 定义包装 / guard 读取)。
 * 返回规则; 各路径随后用 rule.ownTools / rule.deferred 组装 guard 策略, 用 split.tools 走原 restrict。
 * 台账: context-filter(段/上下文) 与 own-tool-filter(自有层)只在确有命中时各记一条(不是每步)。
 */
function applyContextRule(agent, denyNames, source, opts = {}) {
	/* ★ 自身的失败绝不能连累同路径的 restrict(多模型复核指出: 派生插在 tools.restrict 之前, 一旦抛错
	 *   外层 catch 会把整段工具负面名单一起跳过 —— 相对 0.16.15 是安全回退)。
	 * 任何异常 ⇒ **保守回退**(不是空规则: 见下方 catch): 工具裁剪照常进行 + fatal 台账。 */
	/* ★ [v0.19.1 修] 重算登记: 只记**原始入参**(不含派生结果) —— 重挂载时按它原样重算(见 regateLiveAgents / lazyRegate) */
	if (agent?.id) { try { reloadRegSet(RELOAD_REG.recipes, agent.id, { denyNames: [...denyNames], source: stripRegateSuffix(source), known: opts.known instanceof Set ? [...opts.known] : null, promoted: new Set(), ownAllow: opts.ownAllow instanceof Set ? [...opts.ownAllow] : null }); } catch { /* 登记失败不影响派生 */ } }
	LAZY_STATE.failed.delete(agent?.id);   /* 新一次派生(闸门 / 重裁 / 重挂载重算)都重新给懒重算机会 */
	try { return applyContextRuleInner(agent, denyNames, source, opts); }
	catch (e) {
		const msg = String((e && e.message) || e).slice(0, 200);
		try { warn(`上下文规则派生异常(工具裁剪不受影响; 上下文/自有层规则按保守回退): ${msg}`); } catch { /* 告警自身失败也不得连累 restrict */ }
		try { audit({ ts: new Date().toISOString(), agentId: agent?.id, ev: "context-rule-error", severity: "fatal", err: msg }); } catch { /* noop */ }
		/* 保守回退(复审指出空规则会让自有层负面名单整链放行): 仍按纯函数尽量派生 —— 前缀条目照常;
		 * 不带前缀的非豁免工具名一律进 deferred(guard 在执行侧核验后拒; 定义侧核验为自有层才隐藏)。 */
		let rule;
		try { rule = deriveContextRule(denyNames, { registered: CTX_STATE.registered.get(agent?.id), source: String(source || ""), fallback: true, mcp: opts.mcp }); }
		catch { rule = emptyContextRule(String(source || "")); }
		if (agent?.id) CTX_STATE.rules.set(agent.id, rule);
		return rule;
	}
}
function applyContextRuleInner(agent, denyNames, source, opts = {}) {
	ensureDefinitionsWrap();   /* 懒装 + 存活探测(探测每次都做, 仅重装按 30s 节流): 包括 wrap=ok 时也探测, 被顶替/被抢即重装 */
	const depth = agent?.session?.header?.delegationDepth ?? 0;
	const preset = agent?.session?.header?.agentPreset || "";
	const ownNow = opts.ownNow instanceof Set ? opts.ownNow : ownLayerNamesOf(agent);
	/* [tools-guard] 统一 MCP 策略随规则一起派生(模型面隐藏 + 执行面拒调都读它); 未显式给 ⇒ 现读配置(1s 缓存)。 */
	const mcp = opts.mcp ? opts.mcp : currentMcpPolicy();
	const rule = deriveContextRule(denyNames, { known: opts.known, ownNow, registered: CTX_STATE.registered.get(agent?.id), source, ownAllow: opts.ownAllow, mcp });
	CTX_STATE.rules.set(agent.id, rule);   /* 覆盖语义(先清后写): 切 preset 重裁时以新名单为准, 不残留旧段名 */
	const base = { ts: new Date().toISOString(), agentId: agent.id, depth, preset, source };
	if (rule.invalid.length) {
		warn(`上下文名单里有畸形条目(已忽略; 前缀须为小写 section:/context: 且后跟非空名字): ${rule.invalid.join(",")}`);
		try { audit({ ...base, ev: "context-name-invalid", severity: "warn", names: rule.invalid }); } catch { /* noop */ }
	}
	if (rule.suspicious.length) {
		/* 只提示不改变行为: 这些名字照旧按工具名走原通道(含冒号的合法工具名不受影响) */
		if (contextWarnOnce("global", "suspicious:" + rule.suspicious.join(","))) {
			warn(`名单里有些条目长得像前缀笔误(前缀须为小写 section:/context:; 现按工具名处理): ${rule.suspicious.join(",")}`);
			try { audit({ ...base, ev: "context-name-suspicious", severity: "warn", names: rule.suspicious }); } catch { /* noop */ }
		}
	}
	/* 零命中反馈: 规则点名的段/上下文在本进程已观测的同类清单里尚未出现 ⇒ 多半是拼错或宿主改了段名(规则会静默不命中)。
	 * 按类型分别比对(段只跟段比、上下文只跟上下文比); 同一份"未观测名单"只报一次(签名去重), 每条规则都带 unobserved 供对账。 */
	if (rule.sections.size || rule.contexts.size) {
		rule.unobserved = unobservedOf(rule);   /* 派生时刻的快照(只用于这里的告警); explain_gate 读时现算, 不用它 */
		/* 只在本进程已观测过至少一个段/上下文之后才报(启动初期清单为空, 报了必是假阳性) */
		if (rule.unobserved.length && (CTX_STATE.ever.sections.size || CTX_STATE.ever.contexts.size)) {
			const sig = [...rule.unobserved].sort().join("|");
			if (!CTX_STATE._unobservedSeen.has(sig)) {
				CTX_STATE._unobservedSeen.set(sig, base.ts);
				warn(`上下文名单点名的段/上下文在本进程已观测过的组装中尚未出现(可能是拼错、宿主已改名, 或只在尚未出现的 agent 类别里; 出现之前规则不会命中): ${rule.unobserved.join(",")} [${source}]`);
				try { audit({ ...base, ev: "context-rule-unobserved", severity: "warn", names: rule.unobserved }); } catch { /* noop */ }
			}
		}
	}
	if (rule.protectedHit.length) {
		warn(`上下文名单命中核心保护集(已拒绝, 不裁): ${rule.protectedHit.join(",")} [${source}]`);
		try { audit({ ...base, ev: "context-rule-protected", severity: "warn", names: rule.protectedHit }); } catch { /* noop */ }
	}
	if (rule.sections.size || rule.contexts.size) {
		try { audit({ ...base, ev: "context-filter", sections: [...rule.sections], contexts: [...rule.contexts], action: "retire(section)|filter(context)" }); } catch { /* noop */ }
	}
	if (rule.ownTools.size || rule.deferred.size) {
		try { audit({ ...base, ev: "own-tool-filter", ownTools: [...rule.ownTools], deferred: [...rule.deferred], definitionsWrap: CTX_STATE.wrap }); } catch { /* noop */ }
	}
	return rule;
}

/** 文本字节数(段/上下文体可能是函数型, 取不到记 0)。 */
function contextBytesOf(text) {
	if (typeof text !== "string") return 0;
	return Buffer.byteLength(text, "utf8");
}
function inventoryBump(map, name, patch) {
	if (!name) return;
	const prev = map.get(name);
	map.set(name, { ...(prev || { firstSeen: new Date().toISOString(), samples: 0 }), ...patch, samples: (prev?.samples || 0) + 1, lastSeen: new Date().toISOString() });
	if (map.size > CTX_INVENTORY_CAP) {
		let oldest = null, oldestAt = Infinity;
		for (const [k, v] of map) { const t = Date.parse(v.lastSeen || "") || 0; if (t < oldestAt) { oldest = k; oldestAt = t; } }
		if (oldest !== null) map.delete(oldest);
	}
}
/** 自有层工具清单(组装时补记一次: 此刻 CUA 这类晚注册的自有层件已就位, gate 时还看不到)。 */
function recordOwnToolsInventory(agent) {
	const r = ownLayerOf(agent);
	if (!r) return;
	for (const [n, b] of r.bytes) inventoryBump(CTX_STATE.inv.ownTools, n, { bytes: b });
}

/** 保护集名字漂移对账(见过 ≥ N 个不同 agent 的组装之后, 此后每来一个新 agent 复核一次):
 * 保护集里有名字在本进程已观测的清单里不出现 ⇒ 多半是宿主改了名/移了段 —— 精确匹配的保护集会静默失效,
 * 必须 fail-loud 提醒复核。同一份"缺席名单"只报一次; 之后若仍缺席不再刷屏, 若新出现别的缺席仍会报。
 * (初版按组装次数计数且只查一次: depth/preset 专属保护名的早期合法缺席会被误报且永不复核 —— 复审指出) */
function checkProtectedDrift(state = CTX_STATE) {
	if ((state._driftAgents?.size || 0) < CTX_DRIFT_CHECK_AGENTS) return;
	if (!state.ever.sections.size && !state.ever.contexts.size) return;
	const missing = PROTECTED_CONTEXT.filter((n) => !everSeen("sections", n, state) && !everSeen("contexts", n, state));
	if (!missing.length) return;
	const sig = missing.join("|");
	if (state._driftSigs.has(sig)) return;
	state._driftSigs.set(sig, new Date().toISOString());
	warn(`核心保护集里有名字在本进程已观测的组装中尚未出现(宿主可能已改名/移除, 或只在特定 agent 类别出现; 请复核 PROTECTED_CONTEXT): ${missing.join(",")}`);
	try { audit({ ts: new Date().toISOString(), ev: "protected-name-drift", severity: "warn", names: missing }); } catch { /* noop */ }
}

/**
 * 组装瀑布里的过滤器: 段 → 作废形态; 上下文 → 直接过滤。**先整体算好再赋值**(两句赋值之间不可能抛),
 * 任何异常 ⇒ 原样返回(不裁) + fatal 台账(节流) —— 指令面宁可多带, 不可静默丢。
 * 返回处置明细(存进 lastAssembly 供 explain_gate 读); 无 agent(非会话组装)返回 null。
 */
function applyContextFilter(assembly, agent, state = CTX_STATE) {
	if (!assembly || !Array.isArray(assembly.sections) || !Array.isArray(assembly.contexts)) return null;
	const agentId = agent?.id;
	if (!agentId) return null;
	const depth = agent?.session?.header?.delegationDepth ?? 0;
	const preset = agent?.session?.header?.agentPreset || "";
	const nowIso = new Date().toISOString();
	/* retiredBytes / filteredBytes = 本次被作废/过滤掉的**原文体量**(不是"本请求省下的字节"):
	 * 对从未提交过该段的会话(新 agent/新会话)它等于每步真实省下的量; 对已提交过的存量会话, 原文仍在历史里,
	 * 这里只是撤销其效力, 字节要到压缩重建后才真正降下来 —— 字段名与文档都按这个口径, 不夸大收益。 */
	const result = { ts: nowIso, depth, preset, sections: [], contexts: [], retired: [], filtered: [], keptRequired: [], keptProtected: [], skippedComplete: [], skippedEmpty: [], skippedUpstreamRetired: [], retiredBytes: 0, filteredBytes: 0, governed: false, changed: false };
	try {
		/* 清单采集(总是做; 新名默认放行, 只记账)。行对象按名入 Map, 下面 O(1) 取用(段名经宿主 assertDistinct 保证唯一)。 */
		const secRow = new Map(), ctxRow = new Map();
		for (const s of assembly.sections) {
			const name = String(s?.name || ""), bytes = contextBytesOf(s?.text);
			inventoryBump(state.inv.sections, name, { bytes });
			if (name) state.ever.sections.add(name);
			const row = { name, bytes };
			secRow.set(name, row); result.sections.push(row);
		}
		for (const c of assembly.contexts) {
			const name = String(c?.name || ""), bytes = contextBytesOf(c?.text), required = c?.required === true;
			inventoryBump(state.inv.contexts, name, { bytes, required });
			if (name) state.ever.contexts.add(name);
			const row = { name, bytes, required };
			ctxRow.set(name, row); result.contexts.push(row);
		}
		if (!state._ownSeen?.has(agentId)) { (state._ownSeen ??= new Set()).add(agentId); (state._driftAgents ??= new Set()).add(agentId); recordOwnToolsInventory(agent); }
		checkProtectedDrift(state);
		/* ★ [v0.19.1 修] 规则缺位且有重算登记 ⇒ 懒重算兜底(agents 服务不可用时, 段作废也靠这条路恢复; 见 lazyRegate) */
		const rule = state.rules.get(agentId) || lazyRegate(agent, state);
		if (rule && (rule.sections.size || rule.contexts.size)) result.governed = true;
		let secChanged = false;
		const sections = assembly.sections.map((s) => {
			const name = String(s?.name || ""), row = secRow.get(name);
			const tag = (action, extra) => { if (row) { row.action = action; if (extra) Object.assign(row, extra); } };
			if (!rule || !rule.sections.has(name)) { tag(s?.retire === true ? "retired(upstream)" : "active"); return s; }
			const bytes = contextBytesOf(s?.text);
			if (PROTECTED_CONTEXT_SET.has(name)) { result.keptProtected.push(name); tag("active(protected)"); return s; }
			/* complete 段 = 整份系统提示替换段(dsh-system-prompt:675-678, 708-709: 组装器拿它覆盖全部段);
			 * 作废它在瀑布后做不到, 强行改会错位 ⇒ 运行时保护 */
			if (s?.complete === true) { result.skippedComplete.push(name); tag("active(complete)"); return s; }
			/* 上游已作废(插件卸载的退休通知): 无可再撤, 保持上游那份 */
			if (s?.retire === true) { result.skippedUpstreamRetired.push(name); tag("retired(upstream)"); return s; }
			/* 空文本段(典型: prompt-slim 在子代 preset 作用域注册的同名空段, 靠宿主遮蔽机制丢弃):
			 * 没有可撤回的内容, 不把空段"非空化"成一条作废声明 —— 跳过并留痕 */
			if (bytes === 0) { result.skippedEmpty.push(name); tag("empty(skipped)"); return s; }
			result.retired.push(name); result.retiredBytes += bytes; tag("retire", { bytes, rule: rule.source });
			secChanged = true;
			return { ...s, text: retireTextFor(name), interpolate: false, retire: true };
		});
		const contexts = [];
		let ctxChanged = false;
		for (const c of assembly.contexts) {
			const name = String(c?.name || "");
			const row = ctxRow.get(name);
			const bytes = contextBytesOf(c?.text);
			const tag = (action, extra) => { if (row) { row.action = action; if (extra) Object.assign(row, extra); } };
			if (!rule || !rule.contexts.has(name)) { contexts.push(c); tag(c?.required === true ? "active(required)" : "active"); continue; }
			if (c?.required === true) { contexts.push(c); result.keptRequired.push(name); tag("active(required,kept)"); continue; }
			if (PROTECTED_CONTEXT_SET.has(name)) { contexts.push(c); result.keptProtected.push(name); tag("active(protected)"); continue; }
			result.filtered.push(name); result.filteredBytes += bytes; tag("filter", { bytes, rule: rule.source });
			ctxChanged = true;
		}
		/* 无命中不赋值(保持数组引用不变): 零规则时宿主拿回的就是它自己那两个数组 */
		if (secChanged) assembly.sections = sections;
		if (ctxChanged) assembly.contexts = contexts;
		result.changed = secChanged || ctxChanged;
		if (result.keptRequired.length && contextWarnOnce(agentId, "keptRequired")) {
			warn(`上下文名单命中必需上下文(不裁): ${result.keptRequired.join(",")} [${rule?.source}]`);
			try { audit({ ts: nowIso, agentId, depth, preset, ev: "context-filter-required", severity: "warn", names: result.keptRequired, source: rule?.source }); } catch { /* noop */ }
		}
		if (result.keptProtected.length && contextWarnOnce(agentId, "keptProtected")) {
			warn(`上下文名单在运行时再次命中核心保护集(不裁): ${result.keptProtected.join(",")}`);
			try { audit({ ts: nowIso, agentId, depth, preset, ev: "context-rule-protected", severity: "warn", scope: "runtime", names: result.keptProtected }); } catch { /* noop */ }
		}
		if (result.skippedComplete.length && contextWarnOnce(agentId, "skippedComplete")) {
			warn(`上下文名单命中 complete 段(整份提示替换段, 不可作废, 保持): ${result.skippedComplete.join(",")}`);
			try { audit({ ts: nowIso, agentId, depth, preset, ev: "context-filter-complete-skip", severity: "warn", names: result.skippedComplete }); } catch { /* noop */ }
		}
		if ((result.skippedEmpty.length || result.skippedUpstreamRetired.length) && contextWarnOnce(agentId, "skippedEmpty")) {
			warn(`上下文名单命中的段没有可撤回的文本(空段或上游已作废), 保持不动: ${[...result.skippedEmpty, ...result.skippedUpstreamRetired].join(",")}`);
			try { audit({ ts: nowIso, agentId, depth, preset, ev: "context-filter-empty-skip", severity: "warn", names: [...result.skippedEmpty, ...result.skippedUpstreamRetired] }); } catch { /* noop */ }
		}
	} catch (e) {
		/* 失败姿态: 指令面宁可多带。赋值语句在最后且不会抛 ⇒ 异常只可能发生在赋值之前, assembly 原样返回(不裁)。
		 * 明细不谎报(复审指出): 清掉已打上但并未实施的"作废/过滤"标记, 行动作统一记为 unknown(error)。
		 * 告警与台账**同节流**(只节流 console 不节流台账, 持续失败会按步刷盘)。 */
		result.error = String((e && e.message) || e).slice(0, 200);
		result.retired = []; result.filtered = []; result.retiredBytes = 0; result.filteredBytes = 0;
		for (const row of [...result.sections, ...result.contexts]) if (row.action && /^(retire|filter|active\(protected\)|active\(required,kept\))$/.test(row.action)) row.action = "unknown(error)";
		const now = Date.now();
		if (now - (state._lastErrAt || 0) > CTX_ERR_THROTTLE_MS) {
			state._lastErrAt = now;
			warn(`上下文过滤异常(本次不裁, 宁可多带指令): ${result.error}`);
			try { audit({ ts: nowIso, agentId, depth, preset, ev: "context-filter-error", severity: "fatal", err: result.error }); } catch { /* noop */ }
		}
	}
	state.lastAssembly.set(agentId, result);
	return result;
}

/** ★ [v0.19.1 修] 规则缺位时的懒重算: 本实例没有该 agent 的规则(典型=插件热重载后的存量 agent)且有重算登记 ⇒
 *  按登记的原始入参现算一份并落规则表(顺带恢复补挂豁免登记); 无登记返回 null(调用方按"无规则"处理)。
 *  每个agent 每 instance 至多一次; 重算走同一个 applyContextRule(台账与告警口径不变, source 带"(重挂载重算)")。 */
/** 按登记重算一个 agent 的规则, 并恢复归因标记: 使用点升级过的名字若此刻仍在自有层 ⇒ 保持「使用点确认」(不洗回「闸门确认」);
 *  若已不在自有层(迁走 / 注销) ⇒ 不恢复 = 不把升级粘成年永久治理(重算结果以此刻事实为准)。 */
function regateOne(agent, recipe) {
	/* [v0.19.2 §4.6] enabled:false ⇒ 不重算并清掉该 agent 的规则(闸门关着时不该给存量 agent 重新装上规则; 已作废的段/已隐藏的定义
	 * 是一次性动作, 不回滚 —— 与文案覆盖的「应急停手」同姿态)。返回 null(调用方按「无规则」处理)。 */
	const cfgR = readConfig();
	if (cfgR && cfgR.enabled === false) { try { CTX_STATE.rules.delete(agent?.id); } catch { /* noop */ } return null; }
	const rule = applyContextRule(agent, recipe.denyNames, `${recipe.source}${REGATE_SUFFIX}`, { known: Array.isArray(recipe.known) ? new Set(recipe.known) : undefined, ...(Array.isArray(recipe.ownAllow) ? { ownAllow: new Set(recipe.ownAllow) } : {}) });
	if (!rule || !(recipe.promoted instanceof Set)) return rule;
	const cur = RELOAD_REG.recipes.get(agent.id);
	for (const n of recipe.promoted) {
		if (!rule.ownTools.has(n)) continue;
		if (!(rule.promoted instanceof Set)) rule.promoted = new Set();
		rule.promoted.add(n);
		if (cur) (cur.promoted ||= new Set()).add(n);
	}
	return rule;
}
function lazyRegate(scope, state = CTX_STATE) {
	const id = scope?.id;
	const recipe = id ? RELOAD_REG.recipes.get(id) : null;
	if (!id || !recipe || state.rules.get(id) || LAZY_STATE.inflight.has(id) || LAZY_STATE.failed.has(id)) return null;
	LAZY_STATE.inflight.add(id);
	try {
		if (!CTX_STATE.registered.has(id) && RELOAD_REG.registered.has(id)) CTX_STATE.registered.set(id, new Set(RELOAD_REG.registered.get(id)));
		return regateOne(scope, recipe);
	} catch (e) {
		LAZY_STATE.failed.add(id);
		const msg = String((e && e.message) || e).slice(0, 200);
		warn(`懒重算失败(该 agent 在本实例内不再重试; 其自有层规则与段作废待下次 agent/created): ${msg}`);
		try { audit({ ts: new Date().toISOString(), agentId: id, ev: "context-rule-regate-failed", severity: "fatal", path: "lazy", err: msg }); } catch { /* noop */ }
		return null;
	} finally { LAZY_STATE.inflight.delete(id); }
}

/** ★ [v0.19.1 修] 重挂载重算: 插件(重新)挂载后, 对本进程内存活的 agent 按登记的原始入参重算上下文规则并恢复补挂豁免登记。
 *  只重算"随模块实例清零"的那部分(段作废 / 自有层规则 / 补挂豁免); restrict 与 guard 挂在 agent 作用域上, 重载不影响, **不重挂**
 *  (重挂=组装型子代的待定面已随重载丢失, 会被错当常规子代; guard 重复挂会重复记台账)。
 *  agents 服务不可用 ⇒ 记台账跳过(定义过滤侧仍有 lazyRegate 兜底; 段作废要等该 agent 下次 agent/created)。 */
function regateLiveAgents() {
	const rec = { restored: 0, fallback: 0, absent: 0, skipped: 0, failed: 0 };
	if (!RELOAD_REG.recipes.size && !RELOAD_REG.registered.size) return rec;   /* 进程首轮启动: 无事可做, 不留痕 */
	{   /* [v0.19.2 §4.6] enabled:false ⇒ 整批不重算并清规则(逐个调 regateOne 也只会得到 null), 不留痕 */
		const cfgR = readConfig();
		if (cfgR && cfgR.enabled === false) { try { for (const id of RELOAD_REG.recipes.keys()) CTX_STATE.rules.delete(id); } catch { /* noop */ } return rec; }
	}
	const finish = () => {
		try { audit({ ts: new Date().toISOString(), ev: "context-rule-regate", severity: "info", ...rec, recipes: RELOAD_REG.recipes.size, registered: RELOAD_REG.registered.size }); } catch { /* noop */ }
		log(`重挂载重算: 上下文规则 restored=${rec.restored} fallback=${rec.fallback} absent=${rec.absent} skipped=${rec.skipped} failed=${rec.failed}(登记表 recipes=${RELOAD_REG.recipes.size} registered=${RELOAD_REG.registered.size})`);
		return rec;
	};
	let list = null;
	try { const svc = ROOT_CTX?.get?.("agents"); list = typeof svc?.list === "function" ? svc.list() : null; } catch { list = null; }
	if (!Array.isArray(list)) {
		try { audit({ ts: new Date().toISOString(), ev: "context-rule-regate-skipped", severity: "warn", reason: "agents-service-unavailable" }); } catch { /* noop */ }
		warn("重挂载重算未能执行(宿主 agents 服务不可用): 存量 agent 的自有层规则按懒重算兜底(定义过滤侧), 段作废待其下次 agent/created");
		return rec;   /* 跳过只记 context-rule-regate-skipped, 不再记 context-rule-regate(免得面板把跳过算成已重算) */
	}
	const alive = new Map();
	for (const a of list) { const id = a?.id; if (id && !alive.has(id)) alive.set(id, a); }
	/* ★ 登记清理只走 agent/disposed 与超限两条路, 这里**不按枚举结果删登记**:
	 *   这里的枚举若不全(宿主过滤 / 懒加载 / 竞态), 删掉缺席者的登记 = 永久毁掉它的恢复能力(下次重载连懒重算都无登记可依)。
	 *   不在枚举里的 agent 这次不重算, 登记原样留着, 等它下次出现在枚举里或走到定义过滤侧的懒重算。 */
	for (const [id, names] of RELOAD_REG.registered) { if (alive.has(id) && !CTX_STATE.registered.has(id)) CTX_STATE.registered.set(id, new Set(names)); }
	for (const [id, r] of [...RELOAD_REG.recipes]) {
		const agent = alive.get(id);
		if (!agent) { rec.absent++; continue; }   /* 不在这次枚举里: 不重算、不删登记(非破坏性), 只计数供对账 */
		if (CTX_STATE.rules.has(id)) { rec.skipped++; continue; }   /* 本实例已派生(监听挂好之后新建的 agent) */
		try { const rule = regateOne(agent, r); if (rule && rule.fallback === true) rec.fallback++; else rec.restored++; }   /* 派生异常时 applyContextRule 不抛而是给保守回退规则: 单独计数, 验收看 restored=N 且 fallback=0 */
		catch (e) {
			rec.failed++;
			try { audit({ ts: new Date().toISOString(), agentId: id, ev: "context-rule-regate-failed", severity: "fatal", path: "mount", err: String((e && e.message) || e).slice(0, 200) }); } catch { /* noop */ }
		}
	}
	return finish();
}

/** 定义包装的核心: 从 definitions() 结果里剔除该 agent 规则点名的自有层工具。
 * ownTools = gate 时已确认; deferred = gate 时未知 ⇒ 仅当此刻核验为自有层才剔除。 */
function filterOwnToolDefs(defs, scope, state) {
	/* ★ [v0.19.1 修] 规则缺位(典型=插件热重载后的存量 agent)且有重算登记 ⇒ 懒重算兜底(见 lazyRegate); 无登记 ⇒ 维持"无规则不过滤" */
	const rule = (scope?.id ? state.rules.get(scope.id) : null) || lazyRegate(scope, state);
	if (!rule || !Array.isArray(defs) || defs.length === 0) return defs;
	/* [tools-guard] 统一 MCP 策略(模型面): 命中 ⇒ 该件**不发给模型**(只删条目, 不改定义 ⇒ 不破坏 ToolStep.declares() 的身份比对)。 */
	const mcp = rule.mcp && rule.mcp.active ? rule.mcp : null;
	if (rule.ownTools.size === 0 && rule.deferred.size === 0 && !(rule.ownAllow instanceof Set) && !mcp) return defs;
	/* 纵深防御(复核指出): 派生端已把这三类排除, 下流再挡一次 —— 即便规则对象被别处构造, 也不隐藏它们 */
	const reg = state.registered.get(scope.id);
	/* [tools-guard] mcp__ 件不再**一律**豁免: 命中统一 MCP 策略的照隐藏(未命中 ⇒ 仍豁免 ⇒ 存量行为不变)。 */
	const exempt = (n) => FORCED_NAMES.has(n) || (MCP_NAME_RE.test(n) && !(mcp && evaluateMcpPolicy(mcp, n).hit)) || !!(reg && reg.has(n));
	const hide = new Set();
	let needVerify = false;
	for (const d of defs) {
		const n = d?.name;
		if (typeof n !== "string") continue;
		/* ① [tools-guard] 统一 MCP 策略: 命中即从模型面摘掉(整组 server 的全部件 + 点名的具体件) */
		if (mcp) { const v = evaluateMcpPolicy(mcp, n); if (v.hit) { hide.add(n); state.hiddenByMcp = (state.hiddenByMcp || 0) + 1; continue; } }
		if (exempt(n)) continue;
		if (rule.ownAllow instanceof Set && !rule.ownAllow.has(n)) { hide.add(n); continue; }   /* [2026-12-16 二轮修 P1-1] composed keep-only own 层白名单: 名单外=定义隐藏 */
		if (rule.ownTools.has(n)) hide.add(n);
		else if (rule.deferred.has(n)) needVerify = true;
	}
	if (needVerify) {
		/* 核验失败时 ownLayerOf 自己告警+台账; 这里按"无法核验 ⇒ 不隐藏"处理(定义侧宁可多带), guard 侧保守拒调 */
		const own = ownLayerNamesOf(scope);
		if (own) for (const d of defs) {
			const n = d?.name;
			/* ★ [v0.19.1 修] 核验为自有层 ⇒ 就地升级(此后走 ownTools 直判, 不再每步核验; 台账 own-tool-promote 每名一次) */
			if (typeof n === "string" && !exempt(n) && rule.deferred.has(n) && own.has(n)) { hide.add(n); promoteOwnTool(rule, scope.id, n); }
		}
	}
	if (hide.size === 0) return defs;
	state.hiddenDefs += hide.size;
	return defs.filter((d) => !hide.has(d?.name));
}
/* ★ 过滤函数挂在 state 上: 原型包装闭包**只经 state 间接调用**(见 installDefinitionsWrap)。
 * 初版让闭包直接引用本模块的 filterOwnToolDefs —— 探针 E 组坐实为缺陷: 模块重载产生新实例后,
 * "重绑 state"只换了数据没换函数, 核验分支仍去问**旧实例**的 TOOLS(死对象) ⇒ 自检通过但过滤落空。
 * 现在每个模块实例的 state 自带自己的 filter(连同它的 TOOLS/规则), 换 state = 换整套。 */
CTX_STATE.filter = filterOwnToolDefs;

/** 降级姿态(只降"自有层工具治理"的**定义隐藏**这一块; 段/上下文过滤不依赖包装, 照常工作;
 * guard 也不依赖包装 —— 降级态下自有层工具"定义仍可见但调用仍被拒", 沙箱 A7 实测)。 */
function degradeContextGate(reason, state = CTX_STATE) {
	state.wrap = "failed"; state.wrapErr = reason; state.wrapKind = "degraded";
	warn(`上下文控制面降级(自有层工具的定义不再隐藏, 调用仍被 guard 拒; 段/上下文过滤不受影响; 稍后在 agent 创建/面板读取时重试): ${reason}`);
	try { audit({ ts: new Date().toISOString(), ev: "context-gate-degraded", severity: "fatal", scope: "definitions-wrap", err: String(reason).slice(0, 300) }); } catch { /* noop */ }
	try {
		mkdirSync(AUDIT_DIR, { recursive: true });
		const file = join(AUDIT_DIR, "DEGRADED");
		const line = `dsh-depth-tool-gate 上下文控制面降级(自有层工具治理) [进程 ${BOOT_ID} 实例 ${state.id}]\n时间: ${new Date().toISOString()}\n原因: ${reason}\n`;
		/* 同一实例、同一原因只留一块(持续降级时每 30s 重试一次, 不按次追加; 恢复后由 clearContextDegradedMarker 清掉自己的块, 之后再降级才重新写) */
		if (existsSync(file)) {
			const own = readFileSync(file, "utf8").split(/\n(?=dsh-depth-tool-gate )/).filter((b) => b.includes(`[进程 ${BOOT_ID} 实例 ${state.id}]`));
			if (own.some((b) => b.includes(`原因: ${reason}\n`))) return;
			appendFileSync(file, "\n" + line, "utf8");
		} else writeFileSync(file, line, "utf8");
	} catch { /* noop */ }
}

/**
 * 启动自检 + 包装宿主**模型面清单**方法(模型面清单 = 最终发给模型的工具定义清单)。
 *
 * ★ [v0.18.8] 包装目标随宿主形状变 —— 这是 alpha.2 ⇄ alpha.3 双兼容的核心:
 *   - 0.2.3-alpha.2: `ToolsService.prototype.definitions(scope, toolSet)` —— 发给模型的定义清单。
 *   - 0.2.3-alpha.3: `definitions()` 已被移除(官方指南 tool-registry-roots); 发给模型的清单改由
 *     `ctx.tools.getAll(scope)` 提供 —— AgentLoop 每步 `ToolStep.capture(ctx.tools, agent)` →
 *     `getAll(agent)` → 系统提示组装器取 schemas。⇒ alpha.3 下"把自有层工具从模型面剔掉"的
 *     **唯一**抓手就是 getAll(与 alpha.2 包装 definitions 同义; 官方迁移指南第 5 条同款口径:
 *     "schemas() 与 definitions() 没有替代方法: ctx.tools.getAll() 列出的是根注册表的条目")。
 *   - 形状未知 ⇒ **不装**(fail-loud): 包装落空时自有层工具治理会**静默失效**(名单配了却照旧可见)。
 * 为什么必须自检: 这是对官方服务打补丁 —— 宿主升级后方法可能改名/挪到实例/变 getter,
 * 包装落空时自有层工具治理会**静默失效**。任一步失败 ⇒ 降级(fail-loud)。
 * 幂等与重载: 已包装(本实例或上个实例)⇒ 把包装上的 state 指针重绑到当前实例再自检。
 * 参数可注入(tools/state): 探针用假对象模拟"原型上没有 definitions"来验证降级路径(A7)。
 */
function installDefinitionsWrap(tools = TOOLS, state = CTX_STATE) {
	let installedHere = false, rebound = null, fn = null;
	try {
		if (!tools || typeof tools !== "object") throw new Error("tools 服务未就绪");
		const shape = detectHostShape(tools);
		state.hostShape = shape.shape;
		const target = modelListMethod(shape);
		if (!target) {
			throw new Error(`宿主工具服务形状未知(shape=${shape.shape}: definitions=${shape.hasDefinitions} getAll=${shape.hasGetAll} setRoot=${shape.hasSetRoot}) —— 模型面清单包装无法安装`);
		}
		state.wrapTarget = target;
		const proto = shape.proto || Object.getPrototypeOf(tools);
		const desc = proto ? Object.getOwnPropertyDescriptor(proto, target) : null;
		if (!desc || typeof desc.value !== "function") {
			const inst = Object.prototype.hasOwnProperty.call(tools, target);
			throw new Error(`ToolsService 原型上没有自有方法 ${target}(${inst ? "挪到了实例上" : "不存在或改了名"}; 宿主升级后需复核)`);
		}
		if (desc.writable === false) throw new Error(`${target} 属性不可写`);
		const existing = desc.value;
		if (existing.__dtgContextWrapped) {
			/* 所有权仲裁(复审指出: 绑定槽只有一个, 两个存活实例会互相重绑拉锯): 另一实例仍存活 ⇒ 本实例不抢,
			 * 如实降级(本实例的自有层"定义隐藏"不可用, guard 照拒); 对方卸载后由懒装重试接管。 */
			const bound = existing.__dtgContextState || null;
			if (bound && bound !== state && bound._alive) {
				/* 带"让渡"标记抛出: catch 里与"降级"分开处理(让渡不是故障, 不写 fatal 台账与 DEGRADED 文件) */
				const held = new Error("包装由另一个存活实例持有(本实例不抢占; 自有层工具的定义隐藏在本实例不可用, 调用仍被 guard 拒)");
				held.dtgHeldByOther = true;
				throw held;
			}
			rebound = bound;
			existing.__dtgContextState = state;
			fn = existing;
			state._wrapFn = existing; state._wrapProto = proto;   /* 复用也让本实例能在卸载时还原(原始描述符挂在包装上) */
			state.wrapVia = "prototype(复用已包装, 已重绑 state)";
		} else {
			const original = existing;
			/* ★ 统一签名: 两个宿主形状的清单方法都是 (scope, ...) ⇒ 过滤只看**第一个入参**。
			 *   alpha.2 = definitions(scope, toolSet); alpha.3 = getAll(scope)。 */
			const wrapped = function (...args) {
				/* ★ 入口计数(与 original 的成败解耦): 自检判据是"包装真的被走到" —— 若宿主的清单方法(空参) 抛错,
				 *   过滤函数不会执行, 计数放在过滤函数里就会把"入参不兼容"误判成"包装无效"(复审指出)。 */
				const st = wrapped.__dtgContextState;
				if (st) st.wrapCalls++;
				const defs = original.apply(this, args);
				/* ★ 只经 state 间接取过滤函数(不直接引用本模块的函数): 重载后的新实例靠重绑 state 接管整套。 */
				try { return st && typeof st.filter === "function" ? st.filter(defs, args[0], st) : defs; }
				catch (e) {
					/* 过滤异常 ⇒ 原样下发(宁可多带; guard 侧仍拒调), 但**不静默**: 节流告警 + fatal 台账 */
					const now = Date.now();
					if (st && now - (st._filterErrAt || 0) > CTX_ERR_THROTTLE_MS) {
						st._filterErrAt = now;
						const msg = String((e && e.message) || e).slice(0, 200);
						warn(`自有层工具定义过滤异常(本次原样下发; 调用仍被 guard 拒): ${msg}`);
						try { audit({ ts: new Date().toISOString(), ev: "context-filter-error", severity: "fatal", scope: "definitions", err: msg }); } catch { /* noop */ }
					}
					return defs;
				}
			};
			/* 函数名跟宿主方法同名(栈追踪可读; 纯装饰, 失败也不影响功能) */
			try { Object.defineProperty(wrapped, "name", { value: target, configurable: true }); } catch { /* noop */ }
			Object.defineProperty(wrapped, "__dtgContextWrapped", { value: true });
			Object.defineProperty(wrapped, "__dtgContextState", { value: state, writable: true });
			/* 原始描述符挂在包装上: 任何实例(含重载后的新实例)卸载时都能还原 */
			Object.defineProperty(wrapped, "__dtgContextOriginalDesc", { value: desc });
			Object.defineProperty(proto, target, { ...desc, value: wrapped });
			installedHere = true;
			fn = wrapped;
			state._wrapFn = wrapped; state._wrapProto = proto;
			state.wrapVia = "prototype";
		}
		/* 自检: 经**实例句柄**空参调用一次。判据 = "包装真的被走到"(calls ≥ 1) —— 区分两种失败(复核指出初版一刀切误降级):
		 *   没走进包装(calls=0) ⇒ 包装无效(句柄没走原型) ⇒ 降级;
		 *   走进了但调用抛错/返回非数组 ⇒ 只是自检入参与该宿主不合, 包装本身有效 ⇒ 不降级, 记备注。 */
		const callsBefore = state.wrapCalls;
		let probeNote = null;
		try { const probe = tools[target](undefined, undefined); if (!Array.isArray(probe)) probeNote = "自检入参返回非数组(包装仍有效)"; }
		catch (e) {
			const msg = String((e && e.message) || e).slice(0, 60);
			probeNote = state.hostShape === HOST_SHAPE.ROOT_REGISTRY
				/* alpha.3: getAll 需要"已选定的根注册表"; 未选定时报 TOOL_REGISTRY_UNAVAILABLE 是正常中间态 */
				? `自检入参不被该宿主接受(${msg}); 包装仍有效(alpha.3 的 getAll 需已选定根注册表, 选定后即生效)`
				: `自检入参不被该宿主接受(${msg}); 包装仍有效`;
		}
		if (state.wrapCalls - callsBefore < 1) throw new Error("自检: 调用未经包装(句柄未走原型)");
		const live = contextWrapLiveness(state);
		if (!live.ok) throw new Error(`自检: 原型上不是本实例的包装(${live.reason})`);
		const wasDown = state.wrap === "failed";
		state.wrap = "ok"; state.wrapErr = null; state.wrapNote = probeNote; state.wrapKind = null; state._yieldErr = null;
		/* 同一模块实例"卸载后再 apply"时, 顶层的 `CTX_STATE.filter = filterOwnToolDefs` 不会再执行(卸载已把它置空) —— 每次安装成功都在此重挂,
		 * 否则自检通过(计数在包装入口)而过滤函数为 null ⇒ 定义隐藏落空(第四轮复审查出) */
		state.filter = filterOwnToolDefs;
		clearContextDegradedMarker(state);
		if (wasDown) { try { audit({ ts: new Date().toISOString(), ev: "context-gate-restored", severity: "info", scope: "definitions-wrap" }); } catch { /* noop */ } }
		log(`上下文控制面: ${target} 已包装(${state.wrapVia}), 自检通过${probeNote ? `〔${probeNote}〕` : ""}`);
		return true;
	} catch (e) {
		/* 回滚(复核指出初版降级不彻底): 本次装上的包装拆回原样; 复用场景把 state 绑定还给上一个实例
		 * —— 否则"声明不可裁"的同时包装仍在裁, 或一次自检失败毁掉本可用的门控。 */
		try {
			if (installedHere) restoreDefinitionsWrap(state);
			else if (rebound && fn && fn.__dtgContextWrapped) fn.__dtgContextState = rebound;
		} catch { /* noop */ }
		const reason = String((e && e.message) || e);
		if (e && e.dtgHeldByOther) yieldDefinitionsWrap(reason, state);   /* 让渡 ≠ 降级: 分开表达(不写 fatal 台账与 DEGRADED 文件) */
		else degradeContextGate(reason, state);
		return false;
	}
}

/** 让渡(不是故障): 原型包装正由另一个存活实例持有, 本实例不抢占。与 degradeContextGate 分开(复审查出两者混在一起会误报):
 *  不写 DEGRADED 文件、不记 fatal —— 只记一条 severity=warn 的台账, 且同一原因只记一次(重试不再刷);
 *  wrap 仍为 "failed"(面板降级条照常显示: 本实例的自有层"定义隐藏"确实不可用, guard 照拒);
 *  对方卸载后由 ensureDefinitionsWrap 的重试接管(接管成功走正常的 ok + 清降级标记)。 */
function yieldDefinitionsWrap(reason, state = CTX_STATE) {
	state.wrap = "failed"; state.wrapErr = reason; state.wrapKind = "held";
	clearContextDegradedMarker(state);   /* 先真降级、后让渡: 让渡不是故障, 本实例之前留下的降级标记要清掉(否则文件与实际状态不一致) */
	if (state._yieldErr === reason) return;
	state._yieldErr = reason;
	warn(`上下文控制面让渡: ${reason}; 对方卸载后自动接管`);
	try { audit({ ts: new Date().toISOString(), ev: "context-gate-held", severity: "warn", scope: "definitions-wrap", err: String(reason).slice(0, 300) }); } catch { /* noop */ }
}

/** 成功(重)装或让渡后清掉**本实例**写过的降级标记(块头带 `[实例 <id>]`; 别的实例仍然有效的降级块原样保留)。 */
function clearContextDegradedMarker(state = CTX_STATE) {
	try {
		const file = join(AUDIT_DIR, "DEGRADED");
		if (!existsSync(file)) return;
		const text = readFileSync(file, "utf8");
		/* 旧格式块(本版之前写入, 块头不带 [实例 id])不属于任何现存实例, 一并清掉 */
		const mine = (b) => {
			if (!b.includes("上下文控制面降级")) return false;
			const m = /\[进程 ([0-9a-f]+) 实例 ([0-9a-f]+)\]/.exec(b);
			if (!m) return true;   /* 旧格式块(本版之前写入): 不属于任何现存实例 */
			return m[1] !== BOOT_ID || m[2] === state.id;   /* 别的进程代际写的(那些实例已不存在), 或本进程内本实例写的; 同进程别的实例的块保留 */
		};
		const blocks = text.split(/\n(?=dsh-depth-tool-gate )/).filter((b) => b.trim() && !mine(b));
		if (blocks.length) writeFileSync(file, blocks.join("\n").replace(/\n*$/, "\n"), "utf8");
		else unlinkSync(file);
	} catch { /* noop */ }
}

/** 还原原型上的包装(插件卸载 / 自检失败回滚)。只在"包装仍是我们的、且仍绑定**本**实例"时才动 ——
 * 重载后新实例已接管(重绑 state)时, 旧实例卸载不得把它拆掉。 */
function restoreDefinitionsWrap(state = CTX_STATE) {
	const fn = state._wrapFn, proto = state._wrapProto;
	state._wrapFn = null; state._wrapProto = null;
	if (typeof fn !== "function" || !fn.__dtgContextWrapped || fn.__dtgContextState !== state) return;
	const desc = fn.__dtgContextOriginalDesc;
	const target = state.wrapTarget || "definitions";
	if (!desc || !proto || proto[target] !== fn) return;   /* 已被别人换掉: 不碰 */
	try { Object.defineProperty(proto, target, desc); log(`上下文控制面: ${target} 包装已还原`); } catch { /* noop */ }
}

/** 存活探测: 原型上现在挂的是否仍是我们的包装、且绑定到当前实例(复核指出初版 wrap=ok 后再无探测, 被顶替即静默失效)。 */
function contextWrapLiveness(state = CTX_STATE) {
	try {
		if (!TOOLS) return { ok: false, reason: "tools 服务未就绪" };
		const target = state.wrapTarget || "definitions";
		const fn = Object.getPrototypeOf(TOOLS)?.[target];
		if (typeof fn !== "function" || !fn.__dtgContextWrapped) return { ok: false, reason: `原型上的 ${target} 已不是本插件的包装(被顶替或原型链漂移)` };
		if (fn.__dtgContextState !== state) return { ok: false, reason: "包装绑定的不是当前实例" };
		return { ok: true };
	} catch (e) { return { ok: false, reason: String((e && e.message) || e) }; }
}

/** 懒装 / 存活探测 / 重试: apply 时 TOOLS 未就绪、或探测发现包装被顶替时, 在 agent 创建与面板读取时恢复。
 * 存活探测只是一次属性读取 ⇒ **不节流**(不留"被顶替后 30s 内不自愈"的窗口); 只有**重装动作**按节流(防持续失败时刷日志)。 */
function ensureDefinitionsWrap(state = CTX_STATE) {
	if (!TOOLS && ROOT_CTX) { try { TOOLS = ROOT_CTX.get("tools"); } catch { /* keep */ } }
	/* [v0.18.8] 兼容 view 的懒装/重试: alpha.3 下宿主没有 view ⇒ 原型上装兼容 view。
	 * 形状不是 alpha.3 时**不装**(宿主自带 view 或形状未知) ⇒ alpha.2 路径零变化。 */
	try { ensureCompatView(state); } catch { /* noop */ }
	if (state.wrap === "ok") {
		const live = contextWrapLiveness(state);
		if (live.ok) return true;
		try { audit({ ts: new Date().toISOString(), ev: "context-wrap-lost", severity: "fatal", err: live.reason }); } catch { /* noop */ }
		state.wrap = "none";
		const nowLost = Date.now();
		if (nowLost - (state._lostWarnAt || 0) > CTX_ERR_THROTTLE_MS) { state._lostWarnAt = nowLost; warn(`上下文控制面: 包装存活探测失败 —— ${live.reason}; 尝试重装`); }   /* 告警节流, 台账每次都记 */
	}
	const now = Date.now();
	if (now - (state._ensureAt || 0) < CTX_ENSURE_THROTTLE_MS) return false;
	state._ensureAt = now;
	if (!TOOLS) return false;
	const installed = installDefinitionsWrap(TOOLS, state);
	/* 让渡不计入节流: 对方一卸载, 下一次面板读取/agent 创建就接管(不必等 30s); 让渡期间的重试只是一次属性读取, 且告警已按原因去重 */
	if (installed === false && state._yieldErr && state._yieldErr === state.wrapErr) state._ensureAt = 0;
	return installed;
}

/** [v0.18.8] 兼容 view 的安装/重试(alpha.3 专用; alpha.2 直接返回"宿主自带, 不介入")。
 *  幂等: 装过就复用(登记本实例令牌); 形状未知 ⇒ 不装 + 记 fatal 台账(fail-loud, 不静默)。 */
function ensureCompatView(state = CTX_STATE) {
	if (!TOOLS) return null;
	const r = installViewCompat(TOOLS, state.id);
	state.compatView = r;
	if (!r.ok) {
		try { audit({ ts: new Date().toISOString(), ev: "context-compat-view-failed", severity: "fatal", scope: "view-compat", err: String(r.reason || "").slice(0, 200) }); } catch { /* noop */ }
		return r;
	}
	if (r.installed) log(`上下文控制面: 兼容 view 已装(${r.reason}; 宿主形状=${r.shape})`);
	return r;
}

/** guard 判定(自有层工具部分; 与 ondemandGuardDecision 的 MCP 部分拼在一起用):
 *  ownTools 命中 ⇒ 拒; deferred 命中 ⇒ 现取 view 核验: 自有层 ⇒ 拒; 核验失败 ⇒ fail-closed 拒(工具裁剪缺位必须保守);
 *  不是自有层却此刻可见(晚于裁剪才注册进继承层) ⇒ 执行侧补拒。
 *  FORCED / dtg 自补挂件在此再挡一次(纵深防御, 与派生端同口径)。
 *  ★ [tools-guard] mcp__ 件不再一律豁免: 命中统一 MCP 策略的**在自有层也拒**(此前 MCP 件一律放行给 ondemand guard 那条通道)。 */
function ownToolGuardDecision(name, policy, exec) {
	if (typeof name !== "string" || !policy) return undefined;
	/* [tools-guard] 统一 MCP 策略优先(自有层 / 晚注册 / on-demand 加载进来的都拒) */
	const mcpDenial = mcpPolicyDenial(policy, name);
	if (mcpDenial !== undefined) return mcpDenial;
	const reg = exec?.agent?.id ? CTX_STATE.registered.get(exec.agent.id) : null;
	if (FORCED_NAMES.has(name) || MCP_NAME_RE.test(name) || !!(reg && reg.has(name))) return undefined;
	if (policy.ownTools instanceof Set && policy.ownTools.has(name)) return `dtg guard: ${name} 是本会话自有层工具且在负面清单内, 不可调用`;
	if (policy.deferred instanceof Set && policy.deferred.has(name)) {
		/* 封闭放行出口(复审指出): 无从定位调用方 agent / 核验失败 / 二次视图抛错 ⇒ 一律保守拒绝,
		 * 只有"核验成功且确认既非自有层、此刻也不可见(真缺名)"才放行。 */
		if (!exec?.agent) return `dtg guard: ${name} 在负面名单内(待核验), 此刻无法定位调用方 agent, 按保守姿态拒绝`;
		const r = ownLayerOf(exec.agent);     /* 失败时它自己会告警+台账 */
		if (r === null) return `dtg guard: ${name} 在负面清单内, 此刻无法核验其注册层, 按保守姿态拒绝`;
		if (r.names.has(name)) {
			/* ★ [v0.19.1 修] 使用点核验为自有层 ⇒ 升级该 agent 的**现行**规则(重挂载重算会换一组新 Set, 故不要求与策略同组; 现行规则的 deferred 已不含该名=已升级过, 自然不重复记账) */
			const rule = CTX_STATE.rules.get(exec.agent.id);
			if (rule && rule.deferred.has(name)) promoteOwnTool(rule, exec.agent.id, name);
			return `dtg guard: ${name} 是本会话自有层工具且在负面清单内, 不可调用`;
		}
		/* 不是自有层却此刻可见: 晚于裁剪才注册进继承层(restrict 当时按未知名跳过) ⇒ 执行侧补拒, 不留缺口 */
		let visible = false;
		const ed = execDefinition(exec);
		if (ed.supported) {
			/* [v0.18.8] alpha.3: 宿主在策略/守卫**之前**就把"本次调用所运行的定义"挂在 exec.definition 上
			 * (官方迁移指南第 5 条: 策略里的 ctx.tools.get(exec.name, exec.agent) 改用 exec.definition)。
			 * ⇒ 有它就用它, **不再按名二次查询**视图:
			 *   - 有定义 ⇒ 该调用确实解析到了定义(此刻可派发) ⇒ 视为可见 ⇒ 执行侧补拒;
			 *   - 无定义 ⇒ 该调用本就派发不出去(UNKNOWN_TOOL) ⇒ 无需补拒(这是确定答案, 不是核验失败)。 */
			visible = ed.definition !== undefined;
			if (!visible) return undefined;
		} else try { visible = !!TOOLS.view(exec.agent).visible.has(name); }
		catch { return `dtg guard: ${name} 在负面清单内, 此刻无法核验其可见性, 按保守姿态拒绝`; }
		if (visible) {
			if (contextWarnOnce(exec.agent.id, "deferredLateRegistered")) {
				warn(`负面名单里的 ${name} 晚于裁剪才注册进继承层(restrict 当时按未知名跳过) —— 执行侧补拒`);
				try { audit({ ts: new Date().toISOString(), agentId: exec.agent.id, ev: "deferred-late-registered", severity: "warn", name }); } catch { /* noop */ }
			}
			return `dtg guard: ${name} 在负面名单内(登记晚于裁剪), 执行侧补拒`;
		}
	}
	return undefined;
}

/** 面板快照: 清单 + 当前配置在"主会话(无角色)/子代理(无角色)"两个视角下的上下文规则。 */
function contextGateSnapshot() {
	const cfg = readConfig() || {};
	/* 面板读取顺带做存活探测/懒装重试(探测每次都做, 重装按节流): 包装被顶替/兼容 view 缺失时, 在这里自愈或如实报 lost。
	 * ★ [v0.18.8] 顺序: 必须**先**自愈再读快照 —— alpha.3 下快照读的是"兼容 view", 缺了它就读不到全局面。 */
	try { ensureDefinitionsWrap(); } catch { /* noop */ }
	const snap = snapshotNames();
	const restrictable = new Set(snap?.restrictable || []);
	const own = new Set(CTX_STATE.inv.ownTools.keys());
	const view = (names, source) => {
		const r = deriveContextRule(names, { known: restrictable, ownNow: own, source });
		const s = (x) => [...x].sort();
		const unobserved = unobservedOf(r).sort();
		return { sections: s(r.sections), contexts: s(r.contexts), ownTools: s(r.ownTools), deferred: s(r.deferred), protectedHit: r.protectedHit, invalid: r.invalid, suspicious: r.suspicious, unobserved, source,
			note: "两个视角都只看 main_deny / baseline_deny(无角色通道: preset_extra_deny / main_preset_extra_deny / preset_rules.deny 未计入); 自有层清单是跨 agent 的累计并集, 以 agent 实际派生为准(explain_gate)" };
	};
	const top = (map, extra) => [...map.entries()].map(([name, v]) => ({ name, bytes: v.bytes || 0, samples: v.samples || 0, firstSeen: v.firstSeen, lastSeen: v.lastSeen, ...(extra ? extra(v) : {}) }))
		.sort((a, b) => b.bytes - a.bytes || a.name.localeCompare(b.name));
	return {
		ok: true,
		wrap: CTX_STATE.wrap, wrapKind: CTX_STATE.wrapKind, wrapErr: CTX_STATE.wrapErr, wrapNote: CTX_STATE.wrapNote, wrapCalls: CTX_STATE.wrapCalls, hiddenDefs: CTX_STATE.hiddenDefs,
		prefixes: { section: SECTION_PREFIX, context: CONTEXT_PREFIX },
		protected: [...PROTECTED_CONTEXT], retireText: RETIRE_TEXT_TEMPLATE,
		sections: top(CTX_STATE.inv.sections), contexts: top(CTX_STATE.inv.contexts, (v) => ({ required: v.required === true })), ownTools: top(CTX_STATE.inv.ownTools),
		rules: { main: view(cfg.main_deny, "main_deny"), sub: view(Array.isArray(cfg.baseline_deny) ? cfg.baseline_deny : DEFAULT_BASELINE, "baseline_deny") },
	};
}

/* ── [text-override] v0.19.0 工具文案覆盖(config.tool_text_override) ─────────────────
 * 目的: 第三方 MCP 工具的 description / 参数说明改不了源 ⇒ 在 DSH 侧用一层覆盖:
 *       精简冗长说明、把合法取值写清楚、纠正逼模型滥用的措辞。配置即唯一事实源(docs/tool-text-override.md)。
 *
 * ★ 挂点为什么是 SystemPrompt.prototype.assemble 的**后置**处理, 而不是既有的模型面清单包装
 *   (installDefinitionsWrap 包 ToolsService 的 getAll / definitions):
 *   宿主 0.2.3-alpha.3 的 ToolStep.capture(tools, agent) 用**同一个** getAll(agent) 结果建
 *   「本步声明的条目」表, 执行时 declares() 是**对象身份比对**(entries.get(name) === definition),
 *   而 root.get() 取的是注册原件 ⇒ 在 getAll 层把定义换成改写副本 ⇒ 被覆盖工具的**每次调用都判
 *   UNKNOWN_TOOL**(既有包装因此只能删元素, 不能换元素; 探针 B 组在真宿主件上实测坐实)。assemble() 返回值里的
 *   tools 则是 projectToolSchema + structuredClone 出来的**游离副本**(只发给模型), 且**不进** system-prompt/assemble
 *   瀑布(瀑布的 assembly 只有 sections/contexts/variables, tools 在瀑布之后才并入) ⇒ 既有的瀑布监听器
 *   够不着, 只能后置包装。⇒ 只改模型面文案: 不碰注册定义 / 身份比对 / 执行路径 / 可见性。
 * ★ 缓存约束: assembly.tools 进 request/header(agent-loop buildRequest), 文案变 = 记 reason:"change" 的新
 *   header = provider 缓存前缀失效 ⇒ 覆盖表按 agent 在 agent/created **冻结**(snapshotTextOverride),
 *   不逐轮热读 —— 与上下文规则「规则随 agent 固定」同一纪律。
 *   ★ 由此推出「运行中的 agent 文案永不变化」(不只是「配置改了不波及」): 包装不可用(failed / held / 丢失 /
 *   卸载)期间创建或存活的 agent 一律**冻结为空**(freezeTextOverrides), 否则恢复后同一个运行中的 agent 会从
 *   原文变成覆盖文(请求头中途变化)。⇒ 只有「包装可用期间创建」的 agent 才覆盖。
 * ★ 懒装: 配置里没有有效条目 ⇒ 连包装都不装(零行为变化); 首个表非空的 agent 诞生时才装。
 * ★ 只允许替换 description 文本(工具级 + parameters 沿 properties / items 链上的节点);
 *   name / type / enum / required / additionalProperties 等结构字段一律不碰 —— 条目里出现 ⇒ 忽略 + 告警一次。
 * ★ 键名安全: 这是「配置驱动的按属性名下钻对象树」⇒ 键名来自用户配置。一切读子节点只认**自有属性**
 *   (Object.hasOwn)、子节点表用 Map、写回副本用 Object.defineProperty; `__proto__` / `constructor` / `prototype`
 *   三个键名一律告警忽略。否则 `obj[key] ||=` / `obj.properties[name]` 会沿原型链读写到 Object.prototype /
 *   Object(进程级污染, 卸载也留; 2026-12-06 独立评审 B1 实测)。
 * ★ 失败姿态: 任何一步出错都只影响「文案覆盖」本身(原文照发), 绝不连累裁剪与组装; 且不静默(告警 + 台账 + 面板可见)。
 */
const TEXT_TAG = "[dtg-text-override]";
const TEXT_WRAP_TARGET = "assemble"; /* 模型面工具 schema 的唯一出处 = SystemPrompt.assemble 返回值的 tools */
/** 危险键名: 沿对象原型链下钻时会读写到内置对象(Object.prototype / Object / 函数的 prototype) ⇒ 一律告警忽略。 */
const TEXT_UNSAFE_KEYS = new Set(["__proto__", "constructor", "prototype"]);
/** JSON Schema 结构关键字里「合法值本身就可以是对象 / 数组」的一类 ⇒ 无法与「同名的真实属性」区分, 一律按结构字段。 */
const TEXT_ALWAYS_STRUCTURAL = new Set([
	"enum", "const", "required", "additionalProperties", "patternProperties", "propertyNames", "default", "examples", "contains",
	"oneOf", "anyOf", "allOf", "not", "if", "then", "else", "$defs", "definitions",
]);
/** JSON Schema 结构关键字全集(出现在覆盖条目里 ⇒ 想改结构 ⇒ 忽略 + 告警)。后一半的合法值恒为字符串 / 数字 / 布尔。 */
const TEXT_STRUCTURAL_KEYS = new Set([...TEXT_ALWAYS_STRUCTURAL,
	"type", "title", "minimum", "maximum", "exclusiveMinimum", "exclusiveMaximum", "multipleOf", "minLength", "maxLength", "pattern", "format",
	"minItems", "maxItems", "uniqueItems", "minProperties", "maxProperties", "$ref", "nullable", "deprecated", "readOnly", "writeOnly",
]);
const TEXT_FACE_TTL_MS = 30_000;          /* 现行工具面缓存里「各 agent 可见面」的刷新间隔(全局面每次读都刷新) */
const TEXT_UNVERIFIED_GRACE_MS = 120_000; /* 「此刻未注册」到「判未知工具」的宽限期(留给晚注册的 MCP 连接) */
const TEXT_WARNED = new Set();      /* 已出过的告警签名(进程内去重: 同一问题只告警一次; 面板读取时另按当前配置现算完整清单) */
const isPlainObj = (v) => !!v && typeof v === "object" && !Array.isArray(v);
const textBytes = (s) => Buffer.byteLength(typeof s === "string" ? s : "", "utf8");
/** 补丁路径的展示形: properties.properties.Query.items.properties.prompt → "Query.items.prompt" */
const textPathStr = (path) => path.filter((s) => s !== "properties").join(".");
function textWarn(sig, msg) {
	if (TEXT_WARNED.has(sig)) return;
	TEXT_WARNED.add(sig);
	warn(`${TEXT_TAG} ${msg}`);
}

/**
 * 把 config.tool_text_override 归一化成内部表(纯函数; 运行时快照与面板读取共用, 永不分叉)。
 *   { "<toolName>": { "description"?: string, "parameters"?: { <属性名>?: <节点规格>, properties?: {...}, items?: <节点规格> }, "_note"?: string } }
 *   节点规格 = { "description"?: string, "properties"?: { <属性名>: 节点规格 }, "items"?: 节点规格, "_note"?: string };
 *   节点里的其它键 = 子属性名快捷写法(≡ properties.<键>)。
 * @param {Function} [onWarn] (签名, 文案) —— 同一签名由调用方决定是否去重
 * @param {{hasParam?: (tool:string, path:string[], key:string) => boolean}} [opts] hasParam: 现行 schema 的这一层是否有同名的真实属性(只影响告警文案)
 * @returns {{table: Map<string, {name:string, description:string|null, patches:Array<{path:string[], description:string}>, note:string, tree?:object}>, entries:number}}
 *   entries = 裸条目数(含无效条目); table 只收**至少有一个有效文本**的条目。
 */
function normalizeTextOverride(raw, onWarn = textWarn, opts = {}) {
	const table = new Map();
	if (raw === undefined || raw === null) return { table, entries: 0 };
	if (!isPlainObj(raw)) {
		onWarn("shape", `tool_text_override 必须是对象(收到 ${Array.isArray(raw) ? "数组" : typeof raw}), 整表忽略`);
		return { table, entries: 0 };
	}
	let entries = 0;
	for (const [tool, entry] of Object.entries(raw)) {
		if (tool === "_note") continue;   /* 表级注释键: 不算条目 */
		if (TEXT_UNSAFE_KEYS.has(tool)) { onWarn(`unsafe-tool:${tool}`, `忽略危险键名(工具名) ${tool}(__proto__ / constructor / prototype 一律不认)`); continue; }
		if (!tool.trim()) { onWarn("empty-name", `条目的工具名为空, 已忽略`); continue; }
		if (!isPlainObj(entry)) { onWarn(`entry:${tool}`, `条目非法: ${tool} 必须是对象(收到 ${Array.isArray(entry) ? "数组" : typeof entry}), 已忽略`); continue; }
		entries++;
		const rec = { name: tool, description: null, patches: [], note: typeof entry._note === "string" ? entry._note : "" };
		for (const [k, v] of Object.entries(entry)) {
			if (k === "_note") continue;
			if (k === "description") {
				if (typeof v !== "string" || !v.trim()) { onWarn(`desc:${tool}`, `条目非法: ${tool}.description 必须是非空字符串, 已忽略`); continue; }
				rec.description = v;
			} else if (k === "parameters") {
				if (!isPlainObj(v)) { onWarn(`params:${tool}`, `条目非法: ${tool}.parameters 必须是对象, 已忽略`); continue; }
				collectTextPatches(v, [], rec, { onWarn, tool, hasParam: opts.hasParam });
			} else if (TEXT_UNSAFE_KEYS.has(k)) {
				onWarn(`unsafe:${tool}.${k}`, `忽略危险键名 ${tool}.${k}(__proto__ / constructor / prototype 一律不认)`);
			} else if (TEXT_STRUCTURAL_KEYS.has(k)) {
				onWarn(`struct:${tool}.${k}`, `忽略结构性字段 ${tool}.${k}(只允许替换 description 文本; name/type/enum/required/additionalProperties 等结构以现行工具定义为准)`);
			} else {
				onWarn(`unknown:${tool}.${k}`, `忽略无法识别的字段 ${tool}.${k}(工具级只认 description / parameters / _note)`);
			}
		}
		if (rec.description !== null || rec.patches.length) table.set(tool, rec);
		else onWarn(`empty:${tool}`, `条目 ${tool} 没有任何有效的 description 文本, 不生效`);
	}
	return { table, entries };
}

/** 把一个 schema 节点规格展开成补丁列表(路径段 ∈ "properties" | "<属性名>" | "items")。
 *  节点规格里「有专门含义」的键只有四个: description(替换本节点说明) / properties(进入某属性) / items(进入数组元素) / _note(忽略);
 *  其余键一律按子属性名的**快捷写法**处理(≡ properties.<键>)。 */
function collectTextPatches(node, path, rec, ctx) {
	const { onWarn, tool } = ctx;
	const loc = () => `${tool}.parameters${path.length ? "." + textPathStr(path) : ""}`;
	const nodeOf = (v, where) => {
		if (isPlainObj(v)) return true;
		onWarn(`node:${tool}:${where}`, `条目非法: ${where} 必须是覆盖规格对象(收到 ${Array.isArray(v) ? "数组" : typeof v}), 已忽略`);
		return false;
	};
	const unsafe = (where) => onWarn(`unsafe:${tool}:${where}`, `忽略危险键名 ${where}(__proto__ / constructor / prototype 会沿原型链读写到内置对象, 一律不认; 若它真是属性名, 本功能不支持覆盖它)`);
	for (const [k, v] of Object.entries(node)) {
		if (k === "description") {
			const where = path.length ? `${loc()}.description` : `${tool}.parameters.description`;
			if (typeof v !== "string" || !v.trim()) { onWarn(`desc:${tool}:${where}`, `条目非法: ${where} 必须是非空字符串, 已忽略`); continue; }
			rec.patches.push({ path, description: v });
		} else if (k === "_note") { /* 注释键: 不参与 */
		} else if (k === "properties") {
			if (!nodeOf(v, `${loc()}.properties`)) continue;
			for (const [name, sub] of Object.entries(v)) {
				if (TEXT_UNSAFE_KEYS.has(name)) { unsafe(`${loc()}.properties.${name}`); continue; }
				if (!nodeOf(sub, `${loc()}.properties.${name}`)) continue;   /* 写成了字符串等: 点名到属性, 不让它落进逐字符误报 */
				collectTextPatches(sub, [...path, "properties", name], rec, ctx);
			}
		} else if (k === "items") {
			if (!nodeOf(v, `${loc()}.items`)) continue;
			collectTextPatches(v, [...path, "items"], rec, ctx);
		} else if (TEXT_UNSAFE_KEYS.has(k)) {
			unsafe(`${loc()}.${k}`);
		} else if (TEXT_STRUCTURAL_KEYS.has(k)) {
			if (!TEXT_ALWAYS_STRUCTURAL.has(k) && isPlainObj(v)) {
				/* 与结构关键字**同名**的真实属性(如参数名就叫 type / title / format): 其 schema 值恒为字符串 / 数字 / 布尔,
				 * 不会是「覆盖规格对象」⇒ 值是对象就按子属性名的快捷写法处理 */
				collectTextPatches(v, [...path, "properties", k], rec, ctx);
			} else {
				const has = typeof ctx.hasParam === "function" ? ctx.hasParam(tool, path, k) === true : false;
				onWarn(`struct:${tool}:${path.join("/")}.${k}`, `忽略结构性字段 ${loc()}.${k}(只允许替换 description 文本; 结构以现行工具定义为准)`
					+ (has ? `。注意: 现行 schema 的这一层恰有名为 "${k}" 的属性 —— 若你是想替换它的说明, 请把值写成对象 { "description": "…" }(按属性处理), 或写全 "properties": { "${k}": { "description": "…" } }` : ""));
			}
		} else {
			/* 子属性名快捷写法: parameters.Query ≡ parameters.properties.Query */
			if (!nodeOf(v, `${loc()}.${k}`)) continue;
			collectTextPatches(v, [...path, "properties", k], rec, ctx);
		}
	}
}

/** 取 schema 里某条补丁路径指向的节点; 路径不存在(或中途不是对象)返回 null。只认**自有属性**(防 __proto__ 沿原型链读到内置对象)。 */
function textNodeAt(schema, path) {
	let n = schema;
	for (let i = 0; i < path.length; i++) {
		const seg = path[i];
		if (!isPlainObj(n)) return null;
		if (seg === "properties") {
			const name = path[++i];
			if (typeof name !== "string" || TEXT_UNSAFE_KEYS.has(name) || !isPlainObj(n.properties) || !Object.hasOwn(n.properties, name) || !isPlainObj(n.properties[name])) return null;
			n = n.properties[name];
		} else if (seg === "items") {
			if (!isPlainObj(n.items)) return null;   /* 数组形态的 items(元组)不处理 */
			n = n.items;
		} else return null;
	}
	return isPlainObj(n) ? n : null;
}

/** 把补丁列表组织成树: 节点 = { here?: 补丁, kids: Map<段, 节点> }。★ kids 必须是 Map —— 用普通对象 + `obj[key] ||=` 时,
 *  段名为 "__proto__" / "constructor" 会取到 Object.prototype / Object 并往上写(原型污染)。 */
function textTree(patches) {
	const root = { kids: new Map() };
	for (const p of patches) {
		let cur = root;
		for (const seg of p.path) {
			let n = cur.kids.get(seg);
			if (!n) { n = { kids: new Map() }; cur.kids.set(seg, n); }
			cur = n;
		}
		cur.here = p;
	}
	return root;
}

/** 递归改写一个 schema 节点(结构共享: 只有被改路径上的节点才复制, 其余子树保持原引用)。返回 [节点, 是否有变]。
 *  读子节点只认自有属性; 写回副本用 Object.defineProperty(`props["__proto__"] = x` 会触发 setter 改掉副本的原型)。 */
function textPatchNode(node, tree) {
	let out = node, changed = false;
	if (tree.here && node.description !== tree.here.description) { out = { ...node, description: tree.here.description }; changed = true; }
	if (!tree.kids || tree.kids.size === 0) return [out, changed];
	for (const [seg, sub] of tree.kids) {
		if (seg === "properties") {
			let props = null;
			for (const [name, ss] of sub.kids) {
				const child = TEXT_UNSAFE_KEYS.has(name) || !isPlainObj(node.properties) || !Object.hasOwn(node.properties, name) ? undefined : node.properties[name];
				if (!isPlainObj(child)) continue;   /* 现行 schema 无此属性 / 危险键名: 未命中(快照时已告警) */
				const [c2, ch] = textPatchNode(child, ss);
				if (ch) {
					if (!props) props = { ...node.properties };
					Object.defineProperty(props, name, { value: c2, enumerable: true, writable: true, configurable: true });
					changed = true;
				}
			}
			if (props) out = { ...out, properties: props };
		} else if (seg === "items") {
			if (!isPlainObj(node.items)) continue;
			const [c2, ch] = textPatchNode(node.items, sub);
			if (ch) { out = { ...out, items: c2 }; changed = true; }
		}
	}
	return [out, changed];
}

/**
 * 对一份「模型面工具 schema 数组」(assemble().tools: 每项 { name, description, parameters, deferLoading? })应用覆盖表。
 * **不改入参**: 需要改的工具返回新对象, 其余保持原引用; 只会写 description 字符串。
 * @returns {{schemas: object[], changed:boolean, touched:string[]}} changed=false 时 schemas 即入参原数组。
 */
function applyTextOverrideToSchemas(schemas, table) {
	if (!Array.isArray(schemas) || !table || table.size === 0) return { schemas, changed: false, touched: [] };
	const touched = [];
	const out = schemas.map((schema) => {
		const rec = isPlainObj(schema) ? table.get(schema.name) : undefined;
		if (!rec) return schema;
		let next = schema, changed = false;
		if (rec.description !== null && schema.description !== rec.description) { next = { ...next, description: rec.description }; changed = true; }
		if (rec.patches.length && isPlainObj(next.parameters)) {
			const [p2, ch] = textPatchNode(next.parameters, rec.tree || (rec.tree = textTree(rec.patches)));   /* 补丁树在快照时预建, 这里直接复用 */
			if (ch) { next = { ...next, parameters: p2 }; changed = true; }
		}
		if (!changed) return schema;
		touched.push(rec.name);
		return next;
	});
	return touched.length ? { schemas: out, changed: true, touched } : { schemas, changed: false, touched };
}

/** 组装后处理(原型包装**只经 state 间接调用**): 按 agent 取**冻结快照**, 改写 result.tools; 无快照 / 表为空 ⇒ 原对象原样返回。 */
function applyTextOverrideToAssembly(result, context, state = CTX_STATE) {
	const tools = result?.tools;
	if (!Array.isArray(tools)) return result;
	const agent = context?.agent ?? context?.toolStep?.agent ?? (isPlainObj(context?.scope) ? context.scope : null);
	const snap = agent?.id ? state.textOverride.get(agent.id) : null;
	if (!snap || !snap.table?.size) return result;
	const r = applyTextOverrideToSchemas(tools, snap.table);
	if (!r.changed) return result;
	snap.applied = (snap.applied || 0) + 1;
	state.textApplied++;
	return { ...result, tools: r.schemas };
}

/**
 * 现行工具面(只读): { ok, defs: Map<名, 定义>, known: Set<名> }。
 * 全局面每次调用都刷新(极廉; 晚注册的 MCP 工具一出现就能看到); 各 agent 可见面(O(会话数 × 面大小))按 TEXT_FACE_TTL_MS 节流。
 * 视图不可用 ⇒ ok=false, 调用方**跳过**存在性核对(不把「此刻读不到面」误判成「未知工具」)。
 */
function textFace(state = CTX_STATE) {
	const now = Date.now();
	const face = (state._textFace ||= { at: 0, ok: false, defs: new Map(), known: new Set() });
	try {
		const g = TOOLS?.view ? TOOLS.view(undefined) : null;
		if (g) {
			face.ok = true;
			for (const n of g.knownNames || []) face.known.add(n);
			for (const n of g.restrictableNames || []) face.known.add(n);
			for (const [n, d] of g.visible || []) if (d) face.defs.set(n, d);
		}
	} catch { /* keep */ }
	if (!face.ok) return face;
	if (now - face.at > TEXT_FACE_TTL_MS) {
		face.at = now;
		try {
			const agents = ROOT_CTX?.get?.("agents");
			if (agents?.list) {
				for (const a of agents.list()) {
					try {
						const v = TOOLS.view(a);
						for (const n of v?.knownNames || []) face.known.add(n);
						for (const [n, d] of v?.visible || []) if (d) face.defs.set(n, d);
					} catch { /* keep */ }
				}
			}
		} catch { /* keep */ }
	}
	return face;
}

/** 存在性核对(快照与面板共用): 返回 { known, verified, missed[] }。
 *  视图不可用, 或名字此刻不在现行面 ⇒ verified=false(**不下结论**: 读不到面 / MCP 工具可能晚注册); 已知名但取不到定义 ⇒ 只知其名, 路径无从核对。 */
function textCheckRec(rec, def, faceOk, onWarn) {
	const res = { known: false, verified: false, missed: [] };
	if (!faceOk || !def) return res;
	res.known = true; res.verified = true;
	if (!rec.patches.length) return res;
	if (!isPlainObj(def.parameters)) {
		res.missed.push(`${rec.name}.parameters`);
		onWarn(`miss:${rec.name}:`, `覆盖未命中: ${rec.name}.parameters(现行定义没有参数对象; 条目保留)`);
		return res;
	}
	for (const p of rec.patches) {
		if (!textNodeAt(def.parameters, p.path)) {
			res.missed.push(`${rec.name}.${textPathStr(p.path)}`);
			onWarn(`miss:${rec.name}:${p.path.join("/")}`, `覆盖未命中: ${rec.name}.parameters.${textPathStr(p.path)}(现行 schema 无此属性; 条目保留, 该属性出现后按路径生效)`);
		}
	}
	return res;
}

/** 存在性核对的延后裁定: 快照时「读不到面 / 此刻未注册」的名字不下结论; 过了宽限期、在后续 agent 创建或面板读取时再看一次 ——
 *  已出现(晚注册)⇒ 撤销待核; 仍不在现行面 ⇒ 告警一次「未知工具」。 */
function verifyTextUnverified(state = CTX_STATE) {
	if (state.textOverride.size === 0) return;
	const face = textFace(state);
	if (!face.ok) return;
	const now = Date.now();
	for (const snap of state.textOverride.values()) {
		if (!snap || !snap.unverified?.size) continue;
		if (now - (Date.parse(snap.ts) || 0) < TEXT_UNVERIFIED_GRACE_MS) continue;
		for (const name of [...snap.unverified]) {
			snap.unverified.delete(name);
			if (face.defs.has(name) || face.known.has(name)) continue;   /* 晚注册: 已出现, 不是问题 */
			textWarn(`unknown:${name}`, `未知工具 ${name}(创建 ${Math.round(TEXT_UNVERIFIED_GRACE_MS / 1000)} 秒后仍不在注册面; 条目保留, 该工具出现后按名生效)`);
		}
	}
}

/** 把**所有**非空冻结表清空(冻结为空), 返回受影响的 agent 数。用于「包装曾失效」的每一条恢复路径(丢失 / 装不上 / 从未被走到 / 卸载):
 *  失效期间这些 agent 的组装走的是原文; 若恢复后继续给它们套覆盖文, 同一个运行中的 agent 的请求头会中途变化(缓存前缀失效一次)。
 *  ⇒ 一律放弃: 只有失效**之后**创建的 agent 才覆盖。 */
function freezeTextOverrides(state = CTX_STATE, reason = "") {
	let n = 0;
	for (const [id, snap] of state.textOverride) if (snap) { state.textOverride.set(id, null); n++; }
	if (n > 0) { try { warn(`${TEXT_TAG} ${reason}: 已放弃 ${n} 个运行中 agent 的文案覆盖(它们保持原文; 只有之后创建的 agent 才覆盖)`); } catch { /* noop */ } }
	return n;
}

/**
 * agent 诞生时冻结该 agent 的文案覆盖表(与裁剪的 peer 就绪与否无关: 文案覆盖不依赖 peer)。
 * @param {object} agent
 * @param {object} [cfgIn] 调用方已读好的配置(gateAgent 顶部读一次, 与下文裁剪共用; 不传则自读)
 * @returns {{table:Map, ts:string, applied:number, unverified?:Set}|null}
 */
function snapshotTextOverride(agent, cfgIn) {
	const id = agent?.id;
	if (!id) return null;
	try {
		const cfg = cfgIn !== undefined ? cfgIn : readConfig();
		/* 总开关 enabled=false = 应急停手(与裁剪同语义): 新创建的 agent 不覆盖; 运行中的 agent 带着各自的冻结表走到结束 */
		if (!cfg || cfg.enabled === false) { CTX_STATE.textOverride.set(id, null); return null; }
		try { verifyTextUnverified(); } catch { /* noop */ } /* 顺带裁定早先「此刻未注册」的名字(过了宽限期仍不在 ⇒ 告警一次) */
		/* 包装只要不是「从未装过」, 每次创建都探一次活: 被顶替要尽早发现并清空存量快照(见 freezeTextOverrides) */
		if (CTX_STATE.textWrap !== "none") { try { ensureTextOverrideWrap(); } catch { /* noop */ } }
		const face = textFace();
		const hasParam = (tool, path, key) => {
			const def = face.defs.get(tool);
			const node = def && isPlainObj(def.parameters) ? textNodeAt(def.parameters, path) : null;
			return !!(node && isPlainObj(node.properties) && Object.hasOwn(node.properties, key));
		};
		const { table } = normalizeTextOverride(cfg.tool_text_override, textWarn, { hasParam });
		if (!table.size) { CTX_STATE.textOverride.set(id, null); return null; }   /* 冻结为空: 之后配置再加条目也不波及本 agent(缓存约束) */
		try { ensureTextOverrideWrap(); } catch { /* noop */ }   /* 懒装: 首个表非空的 agent 诞生时才装 */
		/* ★ 包装此刻不可用 ⇒ 本 agent 冻结为空: 否则恢复后同一个运行中的 agent 会从原文变成覆盖文(请求头中途变化) */
		if (CTX_STATE.textWrap !== "ok") {
			const why = `${CTX_STATE.textWrap}${CTX_STATE.textWrapErr ? "(" + String(CTX_STATE.textWrapErr).slice(0, 120) + ")" : ""}`;
			CTX_STATE.textOverride.set(id, null);
			textWarn(`suspended:${why}`, `文案覆盖此刻不可用(组装包装状态 ${why}) —— 本 agent 起冻结为空、原文照发; 恢复后只对之后创建的 agent 生效`);
			try { audit({ ts: new Date().toISOString(), agentId: id, depth: agent?.session?.header?.delegationDepth ?? 0, preset: agent?.session?.header?.agentPreset || "", ev: "text-override", suspended: true, wrap: CTX_STATE.textWrap, reason: CTX_STATE.textWrapErr ? String(CTX_STATE.textWrapErr).slice(0, 200) : "", tools: table.size }); } catch { /* noop */ }
			return null;
		}
		const unverified = new Set(), missed = [];
		for (const rec of table.values()) {
			rec.tree = textTree(rec.patches);   /* 预建补丁树: 之后每次组装直接用, 不重建 */
			const chk = textCheckRec(rec, face.defs.get(rec.name) || null, face.ok, textWarn);
			if (!chk.verified) unverified.add(rec.name);
			missed.push(...chk.missed);
		}
		const snap = { table, ts: new Date().toISOString(), applied: 0, ...(unverified.size ? { unverified } : {}) };
		CTX_STATE.textOverride.set(id, snap);
		try {
			audit({ ts: snap.ts, agentId: id, depth: agent?.session?.header?.delegationDepth ?? 0, preset: agent?.session?.header?.agentPreset || "", ev: "text-override",
				tools: table.size, fields: [...table.values()].reduce((n, r) => n + (r.description !== null ? 1 : 0) + r.patches.length, 0),
				...(unverified.size ? { unverified: [...unverified] } : {}), ...(missed.length ? { missed } : {}) });
		} catch { /* noop */ }
		return snap;
	} catch (e) {
		CTX_STATE.textSnapshotErrors++;
		try { CTX_STATE.textOverride.delete(id); } catch { /* noop */ }
		const msg = String((e && e.message) || e).slice(0, 200);
		try { warn(`${TEXT_TAG} 文案覆盖快照失败(本 agent 不覆盖, 原文照发; 其余功能不受影响): ${msg}`); } catch { /* noop */ }
		try { audit({ ts: new Date().toISOString(), agentId: id, ev: "text-override-error", severity: "fatal", scope: "snapshot", err: msg }); } catch { /* noop */ }
		return null;
	}
}

/**
 * 包装宿主的 SystemPrompt.prototype.assemble(模型面工具 schema 的唯一出处), 在其后改写 result.tools。
 * 与 installDefinitionsWrap 同一手法: 改原型(所有 isolate 共享) / 标记位 / 原始描述符挂包装上 / 所有权仲裁(另一存活实例持有 ⇒ 让渡不抢) /
 * 重载后的新实例靠**重绑 state** 接管整套。失败 ⇒ 回滚 + 状态 failed(面板可见), 不抛。
 * ★ 自检是**被动**的: 不主动调一次 assemble(那会无端触发全部 system-prompt/assemble 监听器), 只做结构核验
 *   (实例句柄取到的方法上读得到包装标记 —— 代理感知写法, 见函数内注释); 「装了却从未被走到」由 textOverrideTraversedCheck 在面板读取时判定。
 */
function installTextOverrideWrap(state = CTX_STATE) {
	let installedHere = false, rebound = null, fn = null;
	try {
		const svc = ROOT_CTX?.get?.("systemPrompt");
		if (!svc || typeof svc !== "object") throw new Error("systemPrompt 服务未就绪");
		const target = TEXT_WRAP_TARGET;
		const proto = Object.getPrototypeOf(svc);
		const desc = proto ? Object.getOwnPropertyDescriptor(proto, target) : null;
		if (!desc || typeof desc.value !== "function") {
			const inst = Object.prototype.hasOwnProperty.call(svc, target);
			throw new Error(`SystemPrompt 原型上没有自有方法 ${target}(${inst ? "挪到了实例上" : "不存在或改了名"}; 宿主升级后需复核)`);
		}
		if (desc.writable === false) throw new Error(`${target} 属性不可写`);
		const existing = desc.value;
		if (existing.__dtgTextWrapped) {
			const bound = existing.__dtgTextState || null;
			if (bound && bound !== state && bound._alive) {
				const held = new Error("包装由另一个存活实例持有(本实例不抢占; 本实例的文案覆盖不生效)");
				held.dtgTextHeldByOther = true;
				throw held;
			}
			rebound = bound;
			existing.__dtgTextState = state;
			fn = existing;
			state._textFn = existing; state._textProto = proto;
			state.textWrapNote = "prototype(复用已包装, 已重绑 state)";
		} else {
			const original = existing;
			const wrapped = async function (...args) {
				const st = wrapped.__dtgTextState;
				if (st) st.textWrapCalls++;
				const result = await original.apply(this, args);
				if (!st || typeof st.textApply !== "function") return result;
				try { return st.textApply(result, args[0], st); }
				catch (e) {
					/* 改写异常 ⇒ 原结果照发(宁可原文), 但不静默: 计数 + 节流告警 + fatal 台账 */
					st.textApplyErrors++;
					const now = Date.now();
					if (now - (st._textErrAt || 0) > CTX_ERR_THROTTLE_MS) {
						st._textErrAt = now;
						const msg = String((e && e.message) || e).slice(0, 200);
						try { warn(`${TEXT_TAG} 文案覆盖改写异常(本次原文照发): ${msg}`); } catch { /* noop */ }
						try { audit({ ts: new Date().toISOString(), ev: "text-override-error", severity: "fatal", scope: "assemble", err: msg }); } catch { /* noop */ }
					}
					return result;
				}
			};
			try { Object.defineProperty(wrapped, "name", { value: target, configurable: true }); } catch { /* noop */ }
			Object.defineProperty(wrapped, "__dtgTextWrapped", { value: true });
			Object.defineProperty(wrapped, "__dtgTextState", { value: state, writable: true });
			Object.defineProperty(wrapped, "__dtgTextOriginalDesc", { value: desc });   /* 原始描述符挂在包装上: 任何实例卸载时都能还原 */
			Object.defineProperty(proto, target, { ...desc, value: wrapped });
			installedHere = true;
			fn = wrapped;
			state._textFn = wrapped; state._textProto = proto;
			state.textWrapNote = null;
		}
		state.textApply = applyTextOverrideToAssembly;   /* 每次安装成功都重挂(卸载时置空过) */
		const via = state.textWrapNote;
		/* 结构自检(**代理感知**): cordis 的 ctx.get() 返回的是 traceable 代理 —— 从句柄取到的方法是「影子方法代理」,
		 * 每次取都现查原型(不缓存, 所以事后改原型它看得见), 但与原型上的包装函数**不恒等** ⇒ 不能用恒等判;
		 * 读它的属性会转发到包装函数本身 ⇒ 用标记位判。(2026-12-06 真宿主件实测: 恒等判恒假, 标记位可读到) */
		const viaHandle = svc[target];
		const handleOk = typeof viaHandle === "function" && viaHandle.__dtgTextWrapped === true;
		const note = handleOk ? null : "实例句柄取到的 assemble 上读不到本插件的包装标记(服务句柄可能被别的代理改道): 以真实调用的计数为准";
		const wasDown = state.textWrap === "failed";
		state.textWrap = "ok"; state.textWrapErr = null; state._textHeldErr = null; state.textWrapNote = note;
		state._textInstalledAt = Date.now();
		if (wasDown) { try { audit({ ts: new Date().toISOString(), ev: "text-override-restored", severity: "info" }); } catch { /* noop */ } }
		log(`${TEXT_TAG} SystemPrompt.${target} 已包装(${via || "prototype"}), 覆盖只作用于发给模型的工具 schema${note ? `〔${note}〕` : ""}`);
		return true;
	} catch (e) {
		/* 回滚: 本次装上的包装拆回原样; 复用场景把 state 绑定还给上一个实例 */
		try { if (installedHere) restoreTextOverrideWrap(state); else if (rebound && fn && fn.__dtgTextWrapped) fn.__dtgTextState = rebound; } catch { /* noop */ }
		const reason = String((e && e.message) || e);
		if (e && e.dtgTextHeldByOther) {
			state.textWrap = "held";
			if (state._textHeldErr !== reason) {
				state._textHeldErr = reason; state.textWrapErr = reason;
				try { warn(`${TEXT_TAG} 文案覆盖包装让渡: ${reason}; 对方卸载后自动接管`); } catch { /* noop */ }
				try { audit({ ts: new Date().toISOString(), ev: "text-override-held", severity: "warn", err: reason.slice(0, 300) }); } catch { /* noop */ }
			}
		} else {
			state.textWrap = "failed"; state.textWrapErr = reason;
			try { warn(`${TEXT_TAG} 文案覆盖包装未装上(覆盖不生效, 原文照发; 裁剪与组装不受影响; 将在 agent 创建/面板读取时重试): ${reason}`); } catch { /* noop */ }
			try { audit({ ts: new Date().toISOString(), ev: "text-override-wrap-failed", severity: "fatal", err: reason.slice(0, 300) }); } catch { /* noop */ }
		}
		return false;
	}
}

/** 懒装 / 存活探测 / 重试: 包装被顶替 ⇒ 记 lost、**清空存量快照**(恢复后不得改写运行中的 agent)、再重装。
 *  探测每次都做; **重装**按节流, 防持续失败刷日志 —— 但让渡不计入节流(对方一卸载, 下一次 agent 创建/面板读取就接管)。 */
function ensureTextOverrideWrap(state = CTX_STATE) {
	if (state.textWrap === "ok") {
		if (state._textFn && state._textProto && state._textProto[TEXT_WRAP_TARGET] === state._textFn) return true;
		let dropped = 0;
		try { dropped = freezeTextOverrides(state, "文案覆盖包装已丢失"); } catch { /* noop */ }
		try { audit({ ts: new Date().toISOString(), ev: "text-override-wrap-lost", severity: "fatal", err: "原型上的 assemble 已不是本插件的包装(被顶替或原型链漂移)", dropped }); } catch { /* noop */ }
		state.textWrap = "none";
		const nowLost = Date.now();
		if (nowLost - (state._textLostWarnAt || 0) > CTX_ERR_THROTTLE_MS) { state._textLostWarnAt = nowLost; try { warn(`${TEXT_TAG} 包装存活探测失败(原型上的 assemble 已不是本插件的包装), 尝试重装`); } catch { /* noop */ } }
	}
	const now = Date.now();
	if (now - (state._textEnsureAt || 0) < CTX_ENSURE_THROTTLE_MS) return false;
	state._textEnsureAt = now;
	const installed = installTextOverrideWrap(state);
	/* 让渡不计入节流: 让渡期间的重试只是一次属性读取, 且告警已按原因去重 */
	if (installed === false && state.textWrap === "held") state._textEnsureAt = 0;
	return installed;
}

/** 行为级自检(被动, 面板读取时做): 包装已装、其后确有带 agent 的组装发生过(上下文过滤器的 lastAssembly 记账), 却一次都没经过包装
 *  ⇒ 服务句柄没走原型 ⇒ fail-loud(状态转 failed + 清空存量快照 + 告警 + fatal 台账)。返回 true = 未发现问题。 */
function textOverrideTraversedCheck(state = CTX_STATE) {
	if (state.textWrap !== "ok" || state.textWrapCalls > 0 || !state._textInstalledAt) return true;
	let assembled = false;
	for (const r of state.lastAssembly.values()) { const t = Date.parse(r?.ts || ""); if (Number.isFinite(t) && t >= state._textInstalledAt) { assembled = true; break; } }
	if (!assembled) return true;
	const reason = "包装已装, 但其后的组装调用一次都没经过包装(服务句柄未走原型; 宿主形状可能已变)";
	state.textWrap = "failed"; state.textWrapErr = reason;
	let dropped = 0;
	try { dropped = freezeTextOverrides(state, "文案覆盖包装未被走到"); } catch { /* noop */ }
	try { warn(`${TEXT_TAG} ${reason} —— 覆盖不生效, 原文照发`); } catch { /* noop */ }
	try { audit({ ts: new Date().toISOString(), ev: "text-override-wrap-failed", severity: "fatal", err: reason, dropped }); } catch { /* noop */ }
	return false;
}

/** 还原原型上的包装(插件卸载 / 自检失败回滚)。只在「包装仍是我们的、且仍绑定**本**实例」时才动(重载后新实例已接管时不拆)。
 *  本实例卸载 ⇒ 存量快照全部冻结为空(重新启用后不得改写这些运行中的 agent), 状态回 none 并**清重装节流**
 *  (卸载后同一模块实例马上再 apply 时, 30s 节流窗口会挡住重装, 还会被存活探测误记一条「包装被顶替」; 2026-12-06 探针 A9d 抓到)。 */
function restoreTextOverrideWrap(state = CTX_STATE) {
	const fn = state._textFn, proto = state._textProto;
	state._textFn = null; state._textProto = null;
	if (typeof fn === "function" && fn.__dtgTextWrapped && state.textWrap !== "held") { state.textWrap = "none"; state.textWrapErr = null; state._textEnsureAt = 0; }
	if (typeof fn !== "function" || !fn.__dtgTextWrapped || fn.__dtgTextState !== state) return;
	try { freezeTextOverrides(state, "文案覆盖包装已卸载"); } catch { /* noop */ }
	const desc = fn.__dtgTextOriginalDesc;
	if (!desc || !proto || proto[TEXT_WRAP_TARGET] !== fn) return;   /* 已被别人换掉: 不碰 */
	try { Object.defineProperty(proto, TEXT_WRAP_TARGET, desc); log(`${TEXT_TAG} SystemPrompt.${TEXT_WRAP_TARGET} 包装已还原`); } catch { /* noop */ }
}

/** 面板状态位(status / textOverrideInfo 共用)。 */
function textOverrideStatus(state = CTX_STATE) {
	let agents = 0;
	for (const v of state.textOverride.values()) if (v && v.table?.size) agents++;
	return { wrap: state.textWrap, wrapErr: state.textWrapErr, wrapNote: state.textWrapNote, wrapCalls: state.textWrapCalls, applied: state.textApplied, agents,
		snapshotErrors: state.textSnapshotErrors, applyErrors: state.textApplyErrors };
}
/* [v0.4] main_deny 初始名单(蓝本): 若干 MCP 工具——主会话直调频率近 0 而定义体量大,
 * 适合放在主会话禁用面。仅作参考蓝本, 运行期以 config.main_deny 为准。 */
const PKG_VERSION = (() => { try { return JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf8")).version || ""; } catch { return ""; } })(); /* [v0.11] 版本单一权威源(package.json) */
/* [v0.18.3·R17] **宿主侧代码指纹**: 判「宿主跑的是不是盘上那份代码」。
 * ★ 为什么要有它(盲审 r1 P0): 能力位判据对「宿主改了代码但没新增能力位」**失明**
 *   (改 bug / 改裁剪逻辑 / 改语义表 ⇒ 能力位没变 ⇒ 徽标绿灯 ⇒ 该重启不提示)。
 *   指纹与能力位**正交**: 指纹答「宿主是不是当前代码」, 能力位答「缺什么能力」。
 * ★ 范围**不含 client.js** ⇒ 纯面板升版(只改面板)不触发 ⇒ 不误报「该重启」。
 * ★ 生产是源仓直跑(软链到仓工作树)⇒ 盘上代码随时可能比内存新 ⇒ 这正是要提示的。
 * ★ 加载时算一次(那时读的就是盘上) ⇒ 与之后 status 时重算的盘上指纹比对。
 *   同版本 hotfix 也能测出(版本号测不出) ⇒ 比版本号判据准。 */
const HOST_CODE_FILES = ["host.v2.mjs", "host-compat.mjs", "composed-render.mjs", "face-core.mjs", "prompt-slim.mjs", "role-briefs.mjs", "peer-resolver.mjs"];
function hostCodeFingerprint() {
	try {
		const h = createHash("sha256");
		for (const f of HOST_CODE_FILES) {
			try { h.update(readFileSync(new URL("./" + f, import.meta.url))); }
			catch { h.update("[miss:" + f + "]"); }
		}
		return h.digest("hex").slice(0, 16);
	} catch { return ""; }
}
const HOST_CODE_HASH_LOADED = hostCodeFingerprint(); /* 加载时的盘上快照 */
let _codeStaleCache = { at: 0, val: null };
function codeStale() {
	const now = Date.now();
	if (_codeStaleCache.val !== null && now - _codeStaleCache.at < 3000) return _codeStaleCache.val;
	const cur = hostCodeFingerprint();
	const val = !!(HOST_CODE_HASH_LOADED && cur && cur !== HOST_CODE_HASH_LOADED);
	_codeStaleCache = { at: now, val };
	return val;
}
/* [v0.18.3] **面板接口能力位**: 宿主**支持**的面板能力集合(随代码走)。
 * ★ 为什么不用版本号判「宿主待重启」(R17): 版本号相等是**巧合**不是保证 ——
 *   ① 纯面板升版(只改 client.js)时宿主号不变而面板号变 ⇒ 按版本号必误报「宿主待重启」;
 *   ② 同版本号下改了宿主代码又测不出来(假阴性)。
 *   ⇒ 改**能力位**判定: 面板声明所需(CLIENT_APIS), 宿主下发实际支持的;
 *     缺任一项 ⇒ 宿主没重启到能支持该能力的代码 ⇒ 真需要重启(点名缺哪项)。
 *   宿主重启后新常量自动生效 ⇒ 判据随代码走, 不随版本号猜。
 *   能力位语义(新增位时同步写在这里 + client.js 的 CLIENT_APIS + 探针):
 *     ctx_gate  — v0.17.0 上下文控制面(宿主派生规则 + 执行裁剪 + status.context_gate)
 *     ctx_role  — v0.18.0 按角色派生上下文规则(角色页「上下文治理(本角色)」表)
 *     cap_tags  — 能力标签(宿主下发 default_capabilities / 读 config.capabilities)
 *     text_override — 工具文案覆盖只读页签(host gateSvc.textOverrideInfo + status.text_override; 面板只读)
 *   ⚠ 面板新增**依赖宿主新能力**的功能时, 必须同时在两处加位 —— 漏加则面板与宿主
 *     静默不一致(宿主没重启却看不出来)。探针 probe-panel-version 断言两处一致。 */
/* [v0.19.2] 能力位增 config_safety(面板保存加固: status.hash / save 的 expectHash·confirmProtected·preview 与拒存 reason) 与 overview(插件总览页)。
 * 两端一致性由 smoke-readme-facts 断言(client.js 的 CLIENT_APIS 同步); 面板只按能力位判「宿主是否支持加固流程」, 不比版本号。 */
/* [作用域裁决] 能力位增 scoped_rule(按作用域裁决: status().lock.scoped / gateSvc.rule 的 opts.scope·opts.preset 与 rulings 凭据回传)。 */
const CLIENT_APIS_SUPPORTED = ["ctx_gate", "ctx_role", "cap_tags", "text_override", "config_safety", "overview", "scoped_rule"];

function log(msg) { console.log(`[${NAME}] ${msg}`); }
function warn(msg) { console.warn(`[${NAME}] ${msg}`); }

/* ── 默认负面清单(治理蓝本: 10-12 image-tool-gates 实执行的画廊6 + 10-16 B类26
 *    + 本次 11-06 审计的高位/低语义件; 与调研文档 §5.4 Tier1 同源)
 *    ★ 共 40 件(画廊6 + MoA9 + 管家5 + goal/schedule8 + 派单3 + 编排1 + MCP维护8);
 *      分组件数与清单件数必须一致 —— 由 scripts/probe-baseline-sync.mjs 守卫
 *      (含 config.default.json 与本表「同源同值」的逐件同序比对)。 ── */
const DEFAULT_BASELINE = [
	/* 文生图/画布 6(10-12 实执行名单原文) */
	"generate_image", "generate_images", "edit_image", "find_inspiration", "canvas_state", "view_canvas",
	/* MoA 9(对抗审查由主会话决策发起, 不在树内自发; 多套餐并行降幻觉=主会话级 MoA 已保障) */
	"moa_analyze", "moa_loop", "moa_hunt", "moa_hunt_2a", "moa_hunt_2b", "moa_hunt_full",
	"moa_roadmap", "moa_health", "moa_cache_probe",
	/* 宿主管家 4(宿主生命周期/治理权力不下放) */
	"dsh_web_restart", "plugin_manager", "provenance_audit", "video_cap_probe",
	/* goal/schedule 8(长任务/定时是主会话职权; schedule 工具名为宿主实际注册名) */
	"create_goal", "get_goal", "update_goal", "set_goal_durable",
	"schedule_create", "schedule_edit", "schedule_list", "schedule_view",
	/* 派单系 3(平级外送是主会话职权) */
	"illus_subagent", "preset_dispatch", "preset_send_message",
	/* 编排 1(多代理编排风暴入口) */
	"workflow",
	/* MCP 维护类 8(10-16 审计 C-2: 2,128 会话注入 0 使用; 检索类全保留) */
	"mcp__research-tools__add_whitelist", "mcp__research-tools__auto_refresh_auth",
	"mcp__research-tools__cleanup_browser_auth", "mcp__research-tools__clear_cache",
	"mcp__research-tools__test_network", "mcp__research-tools__get_whitelist",
	"mcp__zotero__discover", "mcp__zotero__similar",
];

let _lastCorruptAuditAt = 0;
function normPresetMap(v, { keepEmpty = false } = {}) { /* 逐键校验: 只收「键→字符串数组」, 坏键丢弃。默认丢空数组(= 未配置);
	 * keepEmpty 时保留显式空数组(= 「该角色在此键上明确为空」)—— [v0.18.0] 只给 main_preset_extra_deny 用: 运行时 pickArr 本就认 [] 为「不回落」, 此前保存一过就丢,
	 * 面板「取消最后一条专属加裁」在共用键非空时会回落复活(R13)。main_preset_allow 不开: 它的 [] 是「裁掉全部」, 不能因保存而突然生效。 */
	if (!v || typeof v !== "object" || Array.isArray(v)) return null;
	const out = {};
	for (const [k, arr] of Object.entries(v)) { if (Array.isArray(arr)) { const a = arr.map(String).filter(Boolean); if (a.length || keepEmpty) out[k] = a; } }
	return out;
}

/** [v0.19.2] 配置损坏告警文案(如实陈述后果; 规格 §4.5): 三段运行期后果 + 面板各入口的可用性。 */
const CONFIG_CORRUPT_WARN = "配置文件损坏: 已按内置缺省继续 —— 主会话闸门跳过(不裁、不挂 guard); 子代按内置底线裁剪; 面板预览/拆分不可用直至修复; 面板保存会按草稿整份重建并自动备份损坏原文";
function readConfig() {
	try {
		if (!existsSync(CFG_PATH())) return null;
		const c = JSON.parse(readFileSync(CFG_PATH(), "utf8"));
		return (c && typeof c === "object") ? c : null;
	} catch (e) {
		try { /* [v0.11.1] warn 与 audit 同入 60s 节流(防损坏期日志刷屏) */
			if (Date.now() - (_lastCorruptAuditAt || 0) > 60000) {
				_lastCorruptAuditAt = Date.now();
				warn(`${CONFIG_CORRUPT_WARN}(路径 ${CFG_PATH()}; 原始错误: ${String((e && e.message) || e)})`);
				audit({ ts: new Date().toISOString(), ev: "config-corrupt", path: CFG_PATH(), err: String((e && e.message) || e).slice(0, 160) });
			}
		} catch { /* noop */ }
		return null;
	}
}

/* ── [v0.19.1] 默认配置模板 + 首次启动落盘 ────────────────────────────────
 * 包内 config.default.json 的绝对路径(模块级常量: 同 BUNDLED_PATCH_PATH 的理由 ——
 * import.meta 只能在 ESM 顶层用; 探针可按名注入覆盖)。 */
const DEFAULT_CFG_TEMPLATE_PATH = (() => {
	try { return fileURLToPath(new URL("./config.default.json", import.meta.url)); } catch { return ""; }
})();
/** 读默认配置模板。模板缺失/损坏 ⇒ 抛错(由调用方告警)。
 * [v0.19.2·用户裁决] 新装默认**治理主会话**: 落盘内容**不带 main_gate 键**(= resolveMainGate 的「未设置」= 有配置文件即治理主会话) ——
 * 模板本就不带该键, 这里再剥一次, 保证模板被改回 false 时首启也不写。**只影响全新安装**(配置文件不存在的首启);
 * 已有配置文件(含用户 / 旧版首启写下的 false)原样不动。 */
function buildDefaultConfig(templatePath = DEFAULT_CFG_TEMPLATE_PATH) {
	if (!templatePath || !existsSync(templatePath)) throw new Error("包内 config.default.json 缺失: " + String(templatePath));
	const tpl = JSON.parse(readFileSync(templatePath, "utf8"));
	if (!tpl || typeof tpl !== "object" || Array.isArray(tpl)) throw new Error("config.default.json 不是 JSON 对象");
	const out = { ...tpl };
	delete out.main_gate;
	return out;
}
/**
 * 首次启动落盘默认配置: 配置文件**不存在**时才写(tmp+rename 原子替换)。
 * ★ 已存在绝不覆盖 —— 含「存在但损坏」(损坏文件里有用户的数据, 覆盖=静默清空用户配置)。
 * ★ 写失败只告警 + 台账, 绝不阻断启动(插件没有否决宿主的资格)。
 * @returns {"exists"|"written"|"failed"}
 */
function ensureDefaultConfig() {
	try {
		const cfgPath = CFG_PATH();
		if (existsSync(cfgPath)) return "exists";
		const data = JSON.stringify(buildDefaultConfig(), null, 1);
		mkdirSync(profileDir(), { recursive: true });
		const tmp = cfgPath + ".tmp-" + Date.now();
		writeFileSync(tmp, data, "utf8");
		/* 写 tmp 期间文件若已出现(面板保存 / 并发实例) ⇒ 丢弃 tmp, 不覆盖 */
		if (existsSync(cfgPath)) { try { unlinkSync(tmp); } catch { /* noop */ } return "exists"; }
		renameSync(tmp, cfgPath);
		log(`首次启动: 已落盘默认配置 ${cfgPath}(不带 main_gate 键: 新装默认治理主会话 —— 有配置文件即治理; 子代理治理按默认名单生效; 只影响全新安装, 已有配置不动)`);
		try { audit({ ts: new Date().toISOString(), ev: "config-default-written", path: cfgPath, main_gate: null, main_gate_effective: true }); } catch { /* noop */ }
		return "written";
	} catch (e) {
		warn("默认配置落盘失败(不阻断; 面板保存时再建配置文件): " + String((e && e.message) || e));
		try { audit({ ts: new Date().toISOString(), ev: "config-default-write-failed", err: String((e && e.message) || e).slice(0, 200) }); } catch { /* noop */ }
		return "failed";
	}
}

/* ── [v0.19.1] 主会话闸门三态(config.main_gate) ───────────────────────────
 * 纯函数: gateMain / status / save / explain_gate 共用一份取值逻辑(探针可真调)。 */
/**
 *   cfg.main_gate === true   ⇒ on  (显式治理)
 *   cfg.main_gate === false  ⇒ off (主会话闸门跳过; 子代理治理照常)
 *   键缺省 / null            ⇒ on  (state "unset": 沿用旧行为 —— 有配置文件即治理主会话)
 *   其它类型(非法)           ⇒ 按「未设置」处理 + invalid=该值(调用方告警 + 台账, 不静默)
 * @param {object|null} cfg 生效配置
 * @returns {{raw:boolean|null, on:boolean, state:"on"|"off"|"unset", invalid:any}}
 */
function resolveMainGate(cfg) {
	const v = cfg?.main_gate;
	if (v === true) return { raw: true, on: true, state: "on", invalid: null };
	if (v === false) return { raw: false, on: false, state: "off", invalid: null };
	if (v === undefined || v === null) return { raw: null, on: true, state: "unset", invalid: null };
	return { raw: null, on: true, state: "unset", invalid: v };
}
const MAIN_GATE_NOTE = "三态: 未设置(键缺省)=沿用旧行为, 有配置文件即治理主会话; true=治理; false=主会话闸门跳过(子代理治理照常)。新装首次启动落盘的默认配置不带该键(=治理主会话)。";
let _lastMainGateInvalidAt = 0;
function reportMainGateInvalid(mg, where) {
	try {
		if (Date.now() - _lastMainGateInvalidAt <= 60000) return; /* 60s 节流(同 config-corrupt) */
		_lastMainGateInvalidAt = Date.now();
		warn(`config.main_gate 非法(应为 true/false/null, 实得 ${typeof mg.invalid}: ${JSON.stringify(mg.invalid)}) —— 按「未设置」处理(沿用旧行为) [${where}]`);
		audit({ ts: new Date().toISOString(), ev: "main-gate-invalid", severity: "warn", value: String(mg.invalid).slice(0, 60), where });
	} catch { /* noop */ }
}

/* ── lock 闸门文件(版本化发现台账; 唯一写者=本插件) ──
 * 结构: { version:1, autoDenyNew:true, updatedAt, tools: {
 *   "<name>": { state:"seen|pending|forced", firstSeen, ruledAt? } } }
 *   seen    = 已认领(裁决权威在 config.json, lock 只记历史)
 *   pending = 运行时新见且未裁决 → autoDenyNew 时并入裁剪(预先闸门)
 *   forced  = preset-scoped, restrict 不可达(面板灰显, 无法关闭)
 * 失效名(配置在/运行时无)不删不降级——保留可见性与未来重装复效(便于来源恢复后自动生效)。 */
function emptyLock(anchorPending = false) { return { version: 1, autoDenyNew: true, updatedAt: new Date().toISOString(), tools: {}, ...(anchorPending ? { anchorPending: true } : {}) }; }
/* [作用域裁决] rulings 形态非法(非数组 / 元素非对象)⇒ 读侧忽略并告警一次(不抛、不改写): 凭据判定(face-core.hasRuling / scopedRulings)一律当没有裁决。 */
const BAD_RULINGS_WARNED = new Set();
function warnBadRulings(tools) {
	if (!tools || typeof tools !== "object") return;
	for (const [name, e] of Object.entries(tools)) {
		if (!e || typeof e !== "object" || !("rulings" in e)) continue;
		const kind = !Array.isArray(e.rulings) ? "非数组" : e.rulings.some((r) => !r || typeof r !== "object" || Array.isArray(r)) ? "含非对象元素" : "";
		if (!kind) continue;
		const sig = `${name}|${kind}`;
		if (BAD_RULINGS_WARNED.has(sig)) continue;
		BAD_RULINGS_WARNED.add(sig);
		warn(`lock 条目 ${name} 的 rulings 形态非法(${kind}): 已忽略(读侧不改写 lock)`);
	}
}
function readLock() {
	try {
		if (!existsSync(LOCK_PATH())) return emptyLock();
		const l = JSON.parse(readFileSync(LOCK_PATH(), "utf8"));
		if (!l || typeof l !== "object" || !l.tools || typeof l.tools !== "object") {
			/* [v0.8.4 P1 锚定] 结构损坏不再静默重建空闸门(旧路径经 syncLock 首次建档
			 * 全员标 seen=闸门重置放行)——改锚定锁(anchorPending): 空 tools + 重建时
			 * 全员 pending(拦截方向), 并留台账可对账。 */
			warn("lock 结构损坏(锚定重建: 新名按 pending 拦截)");
			audit({ ts: new Date().toISOString(), ev: "lock-corrupt", mode: "anchor-pending" });
			return emptyLock(true);
		}
		warnBadRulings(l.tools);
		return { version: 1, autoDenyNew: l.autoDenyNew !== false, updatedAt: l.updatedAt || "", tools: l.tools };
	} catch (e) {
		warn("lock 读取失败(锚定重建: 新名按 pending 拦截): " + String((e && e.message) || e));
		audit({ ts: new Date().toISOString(), ev: "lock-corrupt", mode: "anchor-pending", err: String((e && e.message) || e).slice(0, 120) });
		return emptyLock(true);
	}
}
/* [v0.8.4 P1 原子写] tmp+rename: 防"写一半中断"产生半文件(半文件经 readLock 锚定
 * 虽不再重置闸门, 但会全员 pending 扰动); rename 在同目录=同卷原子替换。 */
function atomicWrite(file, data) {
	const tmp = file + ".tmp-" + Date.now();
	writeFileSync(tmp, data, "utf8");
	renameSync(tmp, file);
}
/* [2026-12-16 二轮修 P2-6] 配置写专用互斥锁: 覆盖 readConfigState→atomicWrite 的读改写链(防 lost update)。
 * 锁文件=同目录 *.lock, open("wx") 独占创建; >60s 视崩溃残留可回收; 5s 超时抛错(调用方按普通 error 兜)。
 * Node 单线程内本无并发窗口, 防的是跨进程(另一个 dsh 实例/脚本)在两读之间插写。 */
const CONFIG_WRITE_LOCK_PATH = () => CFG_PATH() + ".lock";
let __configWriteLockDepth = 0;
function withConfigWriteLock(fn) {
	if (__configWriteLockDepth > 0) return fn();   /* 同栈重入(rule→scopedRule): 外层已持锁 */
	mkdirSync(profileDir(), { recursive: true });
	const lp = CONFIG_WRITE_LOCK_PATH(), t0 = Date.now();
	let fd = null;
	for (;;) {
		try { fd = openSync(lp, "wx"); break; }
		catch (e) {
			if (!e || e.code !== "EEXIST") throw e;
			try { if (Date.now() - statSync(lp).mtimeMs > 60000) unlinkSync(lp); } catch { /* 已被抢删 */ }
			if (Date.now() - t0 > 5000) throw new Error("配置写锁忙(超时 5s): " + lp);
			try { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 20); } catch { /* 非共享内存环境 */ }
		}
	}
	try { __configWriteLockDepth++; return fn(); }
	finally { __configWriteLockDepth--; try { closeSync(fd); } catch { /* noop */ } try { unlinkSync(lp); } catch { /* noop */ } }
}
function writeLock(lock, lockPath = null) {
	try {
		lock.updatedAt = new Date().toISOString();
		const p = lockPath || LOCK_PATH();
		mkdirSync(dirname(p), { recursive: true });
		delete lock.anchorPending; /* 锚定标记不落盘 */
		atomicWrite(p, JSON.stringify(lock, null, 1));
		return { ok: true, err: null };
	} catch (e) {
		const err = String((e && e.message) || e);
		warn("lock 写入失败(闸门降级为内存态): " + err);
		return { ok: false, err };   /* [作用域裁决] 需要写 lock 的通道(按作用域裁决 / 拆分补凭据)据此判成败; 其余调用方沿用「失败只告警」 */
	}
}

/**
 * [v0.15 P1a] preset_rules 落盘前的**整体校验**（保存路径专用）。
 *
 * ★ 与运行期 resolvePresetRules 同口径（同一套取值域校验），但**语义不同**:
 *   resolvePresetRules   = 读侧 fail-safe（非法 ⇒ 该 preset 规则不生效, 但会话照跑）
 *   normalizePresetRules = 写侧 fail-loud（非法 ⇒ **拒绝整次保存**, 不落盘）
 *   ⇒ 两层口径一致, 不会出现「保存成功但运行期忽略」的错位。
 *
 * @param {*} raw payload.preset_rules
 * @returns {{ok:boolean, value:object, errors:string[]}}
 */
function normalizePresetRules(raw) {
	const errors = [];
	if (raw === undefined || raw === null) return { ok: true, value: {}, errors };
	if (typeof raw !== "object" || Array.isArray(raw)) {
		return { ok: false, value: {}, errors: ["preset_rules 必须是对象(按 preset id 索引)"] };
	}
	const out = {};
	for (const [p, rec] of Object.entries(raw)) {
		const pid = String(p).trim();
		if (!pid) { errors.push("preset_rules 里有空的 preset id"); continue; }
		if (!rec || typeof rec !== "object" || Array.isArray(rec)) {
			errors.push(`preset_rules["${pid}"] 必须是对象`);
			continue;
		}
		const cur = {};
		if (rec.deny !== undefined && rec.deny !== null) {
			if (!Array.isArray(rec.deny)) errors.push(`preset_rules["${pid}"].deny 必须是数组`);
			else cur.deny = rec.deny.map(String).filter(Boolean);
		}
		if (rec.exempt !== undefined && rec.exempt !== null) {
			if (!Array.isArray(rec.exempt)) errors.push(`preset_rules["${pid}"].exempt 必须是数组`);
			else {
				const ex = rec.exempt.map(String).filter(Boolean);
				for (const e of ex) {
					if (!EXEMPT_SUPPORTED.has(e)) {
						errors.push(`preset_rules["${pid}"].exempt 含未实现的取值 "${e}" —— 本期只支持 ${[...EXEMPT_SUPPORTED].map((x) => `"${x}"`).join("/")}; 底线闸豁免档未实现, 拒绝保存(不静默忽略)`);
					}
				}
				cur.exempt = ex;
			}
		}
		if (rec.allow !== undefined && rec.allow !== null) {
			if (!Array.isArray(rec.allow)) errors.push(`preset_rules["${pid}"].allow 必须是数组或 null`);
			else cur.allow = rec.allow.map(String).filter(Boolean);
		}
		/* 只有显式给出的键才落盘(未给 = 用默认) */
		out[pid] = cur;
	}
	return { ok: errors.length === 0, value: out, errors };
}

/* [v0.15 §3.3] preset_rules 解析与语义
 *
 * 用户要的「每个 preset 一份专属工具过滤配置」:
 *   preset_rules[p] = { deny: string[], exempt: string[], allow: string[]|null }
 *
 * 三条通道**互相独立**(不同语义不得合并进同一张表的不同解释):
 *   ① deny   = 用户显式禁用该 preset 内的这批工具 —— **最强, 无豁免**
 *   ② exempt = 豁免哪些自动机制; 本期**只支持 "auto"**(豁免 autoDenyNew 自动闸门)
 *   ③ allow  = 严格 keep-only 正面清单 —— **可选, 默认不启用**(见下)
 *
 * ★ 裁决①(2026-11-14 09:34): exempt 只做档1。
 *   档2("baseline", 连底线闸一起豁免)**本期不实现**, 且必须 **fail-loud**:
 *   配了就**拒绝**并明确报错, 绝不"接受后当没看见" ——
 *   「配了却不生效」正是本插件自己批判过的静默失败族。
 *
 * ★ 裁决③ + 五路盲审: allow(严格 keep-only)**默认 null(不启用)**。
 *   理由: keep-only 正面清单会裁掉域 preset 自己的工具(preset 层 = agent 父层
 *   ⇒ 在 restrictableNames 内 ⇒ allow 缺项即裁), 生产先例 = role-briefs v0.7.1
 *   「allow 17 ⇒ visible 6」。它唯一的独有能力(新工具默认不可见)改为
 *   「默认不可见 + 可观测」的表述(严格说"不可能"不成立: own 层裁不掉、
 *   exempt 本身是设计的合法漏洞)。
 */

/* 本期支持的 exempt 取值域(其它取值 ⇒ fail-loud) */
const EXEMPT_SUPPORTED = new Set(["auto"]);

/**
 * 解析单个 preset 的规则(逐项校验, 坏值不静默通过)。
 * @param {object} cfg 生效配置
 * @param {string} preset preset id
 * @returns {{ok:boolean, deny:string[], exempt:string[], allow:string[]|null, errors:string[]}}
 */
function resolvePresetRules(cfg, preset) {
	const errors = [];
	let deny = [], exempt = [], allow = null;
	const raw = cfg?.preset_rules && typeof cfg.preset_rules === "object" ? cfg.preset_rules[preset] : undefined;
	if (raw === undefined || raw === null) return { ok: true, deny, exempt, allow, errors };
	if (typeof raw !== "object" || Array.isArray(raw)) {
		errors.push(`preset_rules["${preset}"] 必须是对象(收到 ${Array.isArray(raw) ? "数组" : typeof raw})`);
		return { ok: false, deny, exempt, allow, errors };
	}
	/* deny —— [v0.18.0·第五轮⑦] null 与 undefined 同为「未给」: 保存侧 normalizePresetRules 对 null 跳过不落盘, allow 也早已认 null; 此前运行时把 null 判非法 ⇒ 记录整体作废, 手改一次保存又被悄悄修正 */
	if (raw.deny !== undefined && raw.deny !== null) {
		if (!Array.isArray(raw.deny)) errors.push(`preset_rules["${preset}"].deny 必须是数组`);
		else deny = raw.deny.map(String).filter(Boolean);
	}
	/* exempt —— [v0.18.0·第五轮⑦] null 同「未给」(同 deny) */
	if (raw.exempt !== undefined && raw.exempt !== null) {
		if (!Array.isArray(raw.exempt)) errors.push(`preset_rules["${preset}"].exempt 必须是数组`);
		else {
			exempt = raw.exempt.map(String).filter(Boolean);
			for (const e of exempt) {
				if (!EXEMPT_SUPPORTED.has(e)) {
					errors.push(`preset_rules["${preset}"].exempt 含未实现的取值 "${e}" —— 本期只支持 ${[...EXEMPT_SUPPORTED].map((x) => `"${x}"`).join("/")}(豁免自动发现闸门); 底线闸豁免档未实现, 拒绝静默忽略`);
				}
			}
		}
	}
	/* allow: null = 不启用严格面; 数组 = 启用 */
	if (raw.allow !== undefined && raw.allow !== null) {
		if (!Array.isArray(raw.allow)) errors.push(`preset_rules["${preset}"].allow 必须是数组或 null`);
		else allow = raw.allow.map(String).filter(Boolean);
	}
	return { ok: errors.length === 0, deny, exempt, allow, errors };
}

/**
 * 规则是否豁免了自动发现闸门(exempt 含 "auto")。
 * ★ 注意: 豁免只影响 **pending(自动发现)** 通道, **不影响** baseline_deny /
 *   preset_extra_deny / 显式 deny —— 档1 的定义就是「不被自动闸门管,
 *   但底线闸与显式禁用照生效」。
 */
function exemptsAuto(rules) {
	return Array.isArray(rules?.exempt) && rules.exempt.includes("auto");
}

/* [v0.15 §3.4] 来源感知 pending 的闸门收窄。
 * 规则豁免了 auto ⇒ 该 preset 的 pending 件不并入它的 deny 集。
 * ★ 注意作用域: 这是 **per-preset** 的, 不是全局关闭 autoDenyNew ——
 *   别的 preset 仍照常被自动闸门管(全局闸门不能被单个 preset 关掉)。 */
function pendingDenyFor(lock, cfg, preset, rules) {
	if (exemptsAuto(rules)) return [];
	return pendingDeny(lock, cfg);
}

/* ── [v0.15 §3.2] 来源归属表 ───────────────────────────────────────────────
 *
 * 为什么需要(docs/preset-policy.md §3.2):
 *   1) 面板要能按 preset 展示「天然完整面」⇒ 用户不写工具名;
 *   2) 自动归类要按 MCP server 成组 ⇒ 新装 MCP 自动有组可归(取代硬编码 7 组 40 件);
 *   3) 「某件工具属于哪个 preset 自带的」是**运行时事实**, 静态推不出
 *      (MCP 工具名由 server 的 tools/list 决定)。
 *
 * ★ 归属的运行时权威来源:
 *   `agentPresets.composedPreset(ctx)`(dsh-agent-preset-registry:733-735)
 *   = 该 ctx 实际绑定的 preset id(沿 generationFor → scopeParentOf 解析,
 *   composeFrom 继承分支也正确解析)⇒ 官方只读入口, 无需自建解析。
 *   工具归属 = view(agent).knownNames ∖ view(undefined).knownNames
 *   (即该 agent 看得到、但**不在全局层**的名字 ⇒ 必来自其 preset 层)。
 *
 * ★ 为什么不用 view(presetScopeKey):
 *   registry.generations 是**私有 Map**, 无「按 preset id 取 scope key」的公开入口
 *   ⇒ 面板无法用 scope key 推导面。改用「逐 agent 运行时观测 + 增量并入」,
 *   随会话创建自动补全, 无需碰宿主私有结构。
 *
 * 落盘形态: { version:1, updatedAt, presets: { <id>: { tools:[...], servers:[...] } } }
 */
function emptyOrigin() { return { version: 1, updatedAt: new Date().toISOString(), presets: {} }; }

function readOrigin() {
	try {
		if (!existsSync(ORIGIN_PATH())) return emptyOrigin();
		const o = JSON.parse(readFileSync(ORIGIN_PATH(), "utf8"));
		if (!o || typeof o !== "object" || !o.presets || typeof o.presets !== "object") {
			warn("origin 表结构损坏 —— 重建(重建只丢归属缓存, 不影响裁剪)");
			return emptyOrigin();
		}
		return { version: 1, updatedAt: o.updatedAt || "", presets: o.presets };
	} catch (e) {
		warn("origin 表读取失败(重建): " + String((e && e.message) || e));
		return emptyOrigin();
	}
}

/* ── [v0.16.0 §1] 工具标注台账(Annotations) ─────────────────────────────────
 * 目标: **每件工具都有一句人类可读的用途说明**; 发现即自动初标;
 *       没写好的进「待标注」队列, 由面板提示人工补写。
 *
 * 落盘结构(annotations.json, profile 目录):
 *   { version:1, updatedAt, tools: { "<name>": { note, source, at, quality } } }
 *     source : "auto"(运行时 description 自动初标) | "manual"(人工补写, 永不被覆盖)
 *     quality: "ok" | "thin"(说明不达口径) | "missing"(无说明)
 *
 * ★ 自动初标 = 取运行时 definition.description 的**首句**(权威来源, 不另造事实):
 *   官方工具的 description 本就是模型面向的说明; 但它可能很长
 *   (实测原生件中位 317B / 最长 2011B) ⇒ 抽首句 + 截断, 供**决策面**一行阅读。
 *
 * ★ 质量闸(「良好说明」的可执行判据, 四条全过才 ok —— 非主观打分):
 *   ① 非空; ② 字节长度 ≥ ANNOT_MIN_BYTES(短于此表达不了用途);
 *   ③ 不是把工具名原样重念一遍(换算后与名相等 ⇒ 无信息);
 *   ④ 含**动作性**(命中动作词表; 纯标题式描述如 "Search tool." 判 thin)。
 *   不满足 ⇒ 该件 quality≠ok ⇒ 进「待标注」队列(面板计数 + 可编辑)。
 *
 * ★ 失效名(运行时已无)**保留不删**: 与 lock 同口径 —— 来源停用后再装回即自动复效。
 */
const ANNOT_MIN_BYTES = 12;   /* 质量闸②: 说明最短字节 */
const ANNOT_MAX_BYTES = 160;  /* 自动初标截断上限(决策面一行可读, 按**字节**计) */
/* 动作词表(质量闸④): 中文动词 + 英文动词词干。命中即视为有动作性。
 *
 * ★★ [v0.16.0 MoA 盲审 P1 修] 原词表有**大缺口**: 生产实测 35/35 件 thin
 *   **全部**是词表缺口(而非说明真的没动作)—— 「召回/物化/添加/实测/克隆/装配/
 *   引用/派发/评审/翻译/解析/统计…」这些**明确的动作**都不在表里
 *   ⇒ 待标注队列 71% 假阳性 ⇒ 面板那个「待标注 N 件」只能当弱信号。
 *   ⇒ 修法: 按**生产实测出现的真实动作**补齐(不是凭想象加词)。
 *
 * ★ 英文侧加了**词尾约束**: 原 `\bset\w*` 会命中名词形态("Settings manager"
 *   ⇒ 假 ok)⇒ 改为要求动词形态(ing/ed/s/e/base), 减少名词误命中。 */
/* ── [v0.16.0 MoA 盲审 P1 修·二轮] 质量闸④ = **信息增益**判据 ─────────────
 * ★★ 为什么换掉「动作词表」当硬闸: 词表在生产语料上**假阳性率 100%** ——
 *   初版 35 件 thin 全是词表缺口; 按实测扩表后 30 件 thin **仍然 100%** 是缺口
 *   ("Interactive…" / "Delegate…" / "Continue…" / "流水线" / "元数据" …)
 *   ⇒ 词表当硬闸 = 需要不断维护、且永远滞后 ⇒ 「待标注 N 件」只是噪音。
 *   ⇒ 改用**信息增益**: 说明里必须有**工具名之外的实词**。
 *   实测同批 120 件: ok=118 / thin=2, 且那 2 件恰是**真该人工补写**的
 *   ("PaddleOCR paddleocr_vl tool" 纯重念 / "Use only in plan mode" 说的是约束非用途)
 *   ⇒ 判据精准, 且**不依赖任何需维护的词表**。
 */

/* 英文停用词(信息增益判据用): 这些词不携带「用途」信息。 */
const ANNOT_STOPWORDS = new Set(("the this that with for and or but not use only in on to from is are was be been it its a an of by at as one any all can may you your when what where which some etc into via per up out no yes do does did so if then than thus also more most less such each both while during after before between onto about over under through please note notes usage tool tools default user users description descriptions readme file files path paths string string value values name names list lists get set new old true false null undefined").split(" "));

/* 把文本切成「英文词 + 中文词组」两类 token。 */
function annotTokens(s) {
	const low = String(s || "").toLowerCase();
	const en = (low.match(/[a-z0-9]+/g) || []).filter((t) => t.length >= 3 && !ANNOT_STOPWORDS.has(t));
	const zh = (low.match(/[\u4e00-\u9fa5]{2,}/g) || []);
	return { en, zh };
}

/* 说明相对工具名是否有信息增益(说明里有工具名之外的实词)。 */
function noteHasInfoGain(name, note) {
	const nt = annotTokens(name);
	const dt = annotTokens(note);
	const nameEn = new Set(nt.en);
	const nameZh = new Set(nt.zh);
	const extraEn = dt.en.filter((t) => !nameEn.has(t));
	const extraZh = dt.zh.filter((t) => !nameZh.has(t));
	return extraEn.length > 0 || extraZh.length > 0;
}

const ANNOT_MEM = new Map();   /* 内存缓存: name → {note,source,at,quality}(热路径不读盘) */

function emptyAnnotations() { return { version: 1, updatedAt: new Date().toISOString(), tools: {} }; }

function readAnnotations() {
	try {
		if (!existsSync(ANNOT_PATH())) return emptyAnnotations();
		const a = JSON.parse(readFileSync(ANNOT_PATH(), "utf8"));
		if (!a || typeof a !== "object" || !a.tools || typeof a.tools !== "object") {
			warn("标注台账结构损坏 —— 重建(只丢说明缓存, 不影响裁剪)");
			return emptyAnnotations();
		}
		const tools = {};
		for (const [k, v] of Object.entries(a.tools)) {
			if (typeof k !== "string" || !k) continue;
			if (!v || typeof v !== "object") continue;
			const note = typeof v.note === "string" ? v.note : "";
			const source = v.source === "manual" ? "manual" : v.source === "auto" ? "auto" : "";
			if (!note && !source) continue;
			tools[k] = {
				note,
				source,
				at: String(v.at || ""),
				quality: v.quality === "ok" ? "ok" : v.quality === "thin" ? "thin" : "missing",
			};
		}
		return { version: 1, updatedAt: a.updatedAt || "", tools };
	} catch (e) {
		warn("标注台账读取失败(重建): " + String((e && e.message) || e));
		return emptyAnnotations();
	}
}

/* 载入台账到内存缓存(启动一次 + 面板拉取时兜底)。 */
function loadAnnotations() {
	const a = readAnnotations();
	ANNOT_MEM.clear();
	for (const [k, v] of Object.entries(a.tools)) ANNOT_MEM.set(k, v);
	return a;
}

/* 从 description 抽**完整用途说明**(首句 + 去前缀噪声 + **不截断**)。
 *
 * ★★★ 设计修正(v0.16.0, 用户裁定 2026-11-15 06:08):
 *   上一版把说明截断到 160B, 理由是「决策面一行可读」。**实测证明这是错的**:
 *   主会话面 98 件里 **93 件被截断**, 累计丢掉 **31,297B**
 *   (原始 description 共 40,811B → 落盘仅 10,938B, 丢了 77%)。
 *   而且被砍掉的恰是**区分维度**:
 *     · explain_gate 的归因档位清单(preset_rules.deny/main_deny/… 被砍到只剩前两个)
 *     · read_tool_result 的 "by callId"(调用方式是关键信息)
 *     · dsh_web_restart 的 "连鉴权网关、frp 链路" 等后果说明
 *   ⇒ 说明被砍短 ⇒ 模型按残缺语义分配工具 ⇒ **抑制可用性与分配精度**。
 *
 *   ⇒ 修法: **存储层不截断**(保留完整说明, 供模型查阅与人工补写);
 *     短摘要**只在显示层派生**(面板列表用), 不回写台账。
 *
 * ★ 保留「首句 + 去前缀噪声」: 它们去掉的是**噪声**(如 "Word: " 前缀),
 *   不是信息 ⇒ 不影响分配精度。
 */
function deriveNote(description) {
	const s = String(description || "").replace(/\s+/g, " ").trim();
	if (!s) return "";
	let head = s;
	/* 切在第一个句末标点(中英文都切); 切点为 0 时不动(说明本身就是短句)。 */
	const cut = head.search(/[。；;]|\.(?:\s|$)/);
	if (cut > 0) head = head.slice(0, cut);
	/* 去「Word: 」这类前缀噪声。 */
	head = head.replace(/^[A-Za-z][A-Za-z ]{0,24}:\s*/, "").trim();
	return head;
}

/* 显示层短摘要(面板列表用): 从完整说明派生, **不回写台账**。
 * ★ 与存储层分离的理由: 面板要「一行可扫」, 但模型查阅/人工补写要**完整说明**
 *   ⇒ 两者不能共用一份数据(共用 ⇒ 必有一方被截断 ⇒ 另一方受损)。 */
function deriveSummary(note) {
	const s = String(note || "").trim();
	if (!s) return "";
	if (Buffer.byteLength(s, "utf8") <= ANNOT_MAX_BYTES) return s;
	const ellipsis = "…";
	const ellBytes = Buffer.byteLength(ellipsis, "utf8");
	let cut = 0, bytes = 0;
	for (const ch of s) {
		const b = Buffer.byteLength(ch, "utf8");
		if (bytes + b > ANNOT_MAX_BYTES - ellBytes) break;
		bytes += b; cut += ch.length;
	}
	return s.slice(0, cut) + ellipsis;
}

/* 质量闸: 这条说明算不算「良好」。返 "ok" | "thin" | "missing"。
 * ★ [v0.16.0 MoA 盲审 P1 修·二轮] 判据④ 换掉:
 *   原判据 = 「必须命中动作词表」⇒ 生产实测**假阳性率 100%**
 *   (35/35 thin 全是词表缺口; 扩词表后 30/30 仍是词表缺口)⇒ 该判据不可用。
 *   新判据 = **信息增益**: 说明里必须含**工具名之外的实词**;
 *   动作词命中只作**正向信号**(命中 ⇒ 直接 ok, 不再因词表缺口误伤)。
 *   实测同批 120 件: ok=118 / thin=2, 且那 2 件恰是**真该人工补写**的
 *   ("PaddleOCR paddleocr_vl tool" 纯重念 / "Use only in plan mode" 说的是约束非用途)。
 */
function noteQuality(name, note) {
	const s = String(note || "").trim();
	if (!s) return "missing";
	if (Buffer.byteLength(s, "utf8") < ANNOT_MIN_BYTES) return "thin";
	/* ④ 信息增益(**主判据**): 说明里必须有**工具名之外的实词**。
	 *   ★ 这条**不需要维护任何词表** ⇒ 词表过时不会造成假绿/假红。
	 *   ★ 它同时**覆盖**了「只是重念工具名」这个旧判据:
	 *     说明只由工具名自身的词组成 ⇒ 相对工具名零增益 ⇒ 这里就判 thin。
	 *   (实测: 去掉旧的「重念名」判据后, A2c/A2d 两例的判定**不变** ⇒ 旧判据冗余。) */
	if (!noteHasInfoGain(name, s)) return "thin";
	return "ok";
}

/**
 * 把一次观测到的 (工具名 → definition) 并入标注台账。
 * manual 条目**永不被覆盖**(人工优先); auto 条目内容不变则不写盘。
 * @param {Map<string, object>} observed 工具名 → definition(或含 description 的对象)
 * @returns {boolean} 是否变化(变化才写盘)
 */
function mergeAnnotations(observed) {
	if (!observed || !observed.size) return false;
	let changed = false;
	const now = new Date().toISOString();
	for (const [name, def] of observed) {
		if (typeof name !== "string" || !name) continue;
		const cur = ANNOT_MEM.get(name);
		if (cur && cur.source === "manual") continue;   /* 人工优先: 永不覆盖 */
		const desc = typeof def?.description === "string" ? def.description : "";
		const note = deriveNote(desc);
		const quality = noteQuality(name, note);
		if (cur && cur.note === note && cur.quality === quality) continue;
		ANNOT_MEM.set(name, { note, source: "auto", at: now, quality });
		changed = true;
	}
	if (!changed) return false;
	writeAnnotations();
	return true;
}

/* 落盘台账(唯一写者)。 */
function writeAnnotations() {
	try {
		const d = { version: 1, updatedAt: new Date().toISOString(), tools: Object.fromEntries(ANNOT_MEM) };
		mkdirSync(profileDir(), { recursive: true });
		atomicWrite(ANNOT_PATH(), JSON.stringify(d, null, 1));
	} catch (e) { warn("标注台账写入失败(说明缓存缺失, 不影响裁剪): " + String((e && e.message) || e)); }
}

/**
 * 人工标注: 写一句说明(覆盖自动初标)。空说明 = 清除人工标注(回落到自动初标)。
 * @returns {{ok:boolean, error?:string}}
 */
function setAnnotation(name, note) {
	const n = String(name || "").trim();
	if (!n) return { ok: false, error: "工具名为空" };
	const text = String(note ?? "").trim();
	const now = new Date().toISOString();
	if (!text) {
		/* 清除人工标注 ⇒ 回到自动初标(重新从 description 派生)。 */
		const cur = ANNOT_MEM.get(n);
		if (cur?.source === "manual") { ANNOT_MEM.delete(n); writeAnnotations(); return { ok: true, cleared: true }; }
		return { ok: true, cleared: false };
	}
	ANNOT_MEM.set(n, { note: text, source: "manual", at: now, quality: noteQuality(n, text) });
	writeAnnotations();
	return { ok: true, quality: noteQuality(n, text) };
}

/* 采集一次标注观测: 工具名 → definition。
 * @param {boolean} includeAgents 是否遍历各 agent 可见面(取 preset 层域工具)
 * @returns {Map<string, object>}
 */
function collectAnnotationDefs(includeAgents = true) {
	const out = new Map();
	try {
		if (!TOOLS) return out;
		try {
			const gv = TOOLS.view(undefined);
			for (const [n, d] of gv?.visible || []) if (d) out.set(n, d);
		} catch { /* keep */ }
		if (includeAgents) {
			const agents = ROOT_CTX?.get?.("agents");
			if (agents?.list) {
				for (const a of agents.list()) {
					try {
						const v = TOOLS.view(a);
						for (const [n, d] of v?.visible || []) if (d) out.set(n, d);
					} catch { /* keep */ }
				}
			}
		}
	} catch (e) { warn("标注采集失败: " + String((e && e.message) || e)); }
	return out;
}

/* [v0.16.0 §1] agent 诞生时的初标(决定性覆盖点)。
 *
 * ★ 成本分层(agent/created 是**串行事件**, 慢监听=会话创建卡死):
 *   ① 全局层扫描(view(undefined), O(面大小))—— 每次都做, 极廉;
 *   ② 遍历各 agent 可见面(O(会话数 × 面大小))—— **只在台账缺名时才做**。
 * ★★★ 「新名出现」的判据必须**双轨**(预演指出, 属实, 已修):
 *   只看全局层 ⇒ 主会话 97 件全在全局层 ⇒ 稳态下**永不做全量遍历**
 *   ⇒ word/excel/ppt/illustrator 等**域工具(preset 层)**永远不被标注。
 *   ⇒ 判据 = 全局层有新名 **或 该 agent 自己的面有新名**:
 *     · 前者覆盖「宿主/插件新装全局工具」;
 *     · 后者覆盖「本 preset 才有的工具」(域会话创建时该 agent 面上出现域工具)。
 *
 * @param {object} agent 新生 agent
 */
function annotateOnAgentCreated(agent) {
	/* ① 全局层: 廉价, 每次都做。 */
	const global = collectAnnotationDefs(false);
	if (!global.size) return false;
	/* ② 新名判据(双轨): 全局层有新名, 或**本 agent 自己的面**有新名。 */
	let agentHasNew = false;
	try {
		const v = TOOLS.view(agent);
		for (const n of v?.visible?.keys?.() || []) {
			if (!ANNOT_MEM.has(n)) { agentHasNew = true; break; }
		}
	} catch { /* keep: 判据失败时按「无新名」处理(保守, 少扫一次) */ }
	const globalHasNew = [...global.keys()].some((n) => !ANNOT_MEM.has(n));
	const defs = (globalHasNew || agentHasNew) ? collectAnnotationDefs(true) : global;
	return mergeAnnotations(defs);
}

/* 落盘能力标签目录(供 role-briefs 注入决策面 brief)。
 * 单一真相源: 生成逻辑只在 host 侧; brief 侧只读文件(不复制生成逻辑)。 */
const CATALOG_PATH = () => join(profileDir(), "capability-catalog.txt");
function writeCapabilityCatalog(text) {
	try {
		mkdirSync(profileDir(), { recursive: true });
		atomicWrite(CATALOG_PATH(), text);
		return true;
	} catch (e) { warn("能力标签目录落盘失败(brief 少了目录段, 不影响引导): " + String((e && e.message) || e)); return false; }
}

/* ── [v0.16.0 §2] 能力标签目录(决策面用) ──────────────────────────────────
 * 目标: 让**决策面**(router / lead)知道自己能派哪些能力、每个能干什么,
 *       而不必为此携带全量工具 schema。
 *
 * ★ 为什么不是「剥参数」: 宿主 projectToolSchema() 与 validateArgs() 读的是
 *   **同一个** definition.parameters 字段(dsh-tools:367 / :321)⇒ 剥了参数,
 *   模型照样调, 执行时校验必挂 ⇒ 那是制造错调, 不是省 token。
 *   ⇒ 正确形态 = **决策面不带工具 schema, 改带一份紧凑目录**;
 *     真正要执行的工具由**执行面**(worker)带完整 schema。
 *
 * ★ 实测收益(2026-11-15, 真实会话 request/header 拆包):
 *   主会话 cordis-deep: 98 件 / desc 40,811B + param 47,136B = 87,947B;
 *   cordis-router 面 19 件: desc 10,805B + param 10,224B = 21,029B;
 *   本目录(9 标签, 覆盖 44 件工具的语义): **487B**。
 *   ⇒ router 用 487B 换来「全部 9 个标签 + 每个的用途」, 而原代价是 21,029B
 *     且只知道 19 个工具名(不知道那些标签能干什么)。
 *
 * ★ 形态选择: 部署期**静态**生成(不随会话动态变)——
 *   11-06 实测: cacheR 中位 86.3%, 会话内动态换面盈亏平衡 ≈16 轮/会话,
 *   而实测每会话目录重发中位数仅 4 次 ⇒ 会话内换面**必然亏本**。
 *   ⇒ 正确形态 = 「部署期静态定面 + 会话期只增不减」。
 */

/* 标签语义表(人工一句式用途; 与 client.js 的能力标签页同源)。
 * ★ 未知标签走空串 ⇒ 目录里标「(待补语义)」, 不假装有说明。 */
/* [v0.19.1] 文案与内置表对齐: 内置 literature 系只含出厂部分(本机 MCP 名已清出, 见 DEFAULT_CAPABILITIES
 *   上方注释); ocr 条目随标签移除。用户在 config.capabilities 里自定义的标签仍可命中本表的语义句。 */
const CAPABILITY_PURPOSE = {
	literature: "文献检索面(出厂部分: web 检索 + 网页抓取 + 文件读; 学术库 MCP 需在 config.capabilities 自行接入)",
	reader: "网页与文件轻读(只读面, 不写不派)",
	"reader-lead": "轻读面 + 可再派一级(带队长)",
	"literature-lead": "文献检索面(出厂部分, 学术库 MCP 需自行接入) + 可再派一级(带队长)",
	docs: "文档作业最小面: 读写编辑 + 检索 + shell(含 draw.io 导出) + 看图自检",
	orchestrator: "纯编排: 只有派单权与任务清单",
	bio: "生信命令行作业(shell + 文件读写)",
	"web-report": "检索 + 读写成稿(网页报告)",
	router: "路由者: 派单 + 沟通 + 调度(不含执行面)",
};

/**
 * 生成能力标签目录(紧凑文本)。
 * @param {object} cfg 生效配置
 * @returns {string} 目录文本(空串 = 无可组装标签)
 */
function buildCapabilityCatalog(cfg) {
	const caps = (cfg && typeof cfg.capabilities === "object" && Object.keys(cfg.capabilities).length)
		? cfg.capabilities
		: DEFAULT_CAPABILITIES;
	const rows = Object.entries(caps).map(([tag, list]) => {
		const n = Array.isArray(list) ? list.length : 0;
		const purpose = CAPABILITY_PURPOSE[tag] || "(待补语义)";
		return `- ${tag}(${n} 件): ${purpose}`;
	});
	if (!rows.length) return "";
	return [
		"# 能力标签目录(部署期静态; 组装面 = 标签并集, 单件可作补丁)",
		"# 组装 = dispatch_composed(capabilities=[标签]); 标签即整面, 不用写工具名",
		...rows,
	].join("\n");
}

/**
 * 把一次观测到的 (preset → 工具名集合) 并入归属表。
 * @param {Map<string, Set<string>>} delta preset id → 新增工具名集合
 * @returns {boolean} 是否变化(变化才写盘)
 */
function mergeOrigin(delta) {
	if (!delta || !delta.size) return false;
	const o = readOrigin();
	let changed = false;
	for (const [p, names] of delta) {
		if (!p || !names || !names.size) continue;
		const cur = o.presets[p] && typeof o.presets[p] === "object" ? o.presets[p] : {};
		const list = Array.isArray(cur.tools) ? cur.tools.map(String) : [];
		const set = new Set(list);
		for (const n of names) { if (!set.has(n)) { set.add(n); changed = true; } }
		if (changed) o.presets[p] = { ...cur, tools: [...set] };
	}
	if (!changed) return false;
	o.updatedAt = new Date().toISOString();
	try {
		mkdirSync(profileDir(), { recursive: true });
		atomicWrite(ORIGIN_PATH(), JSON.stringify(o, null, 1));
	} catch (e) { warn("origin 表写入失败(归属缓存缺失, 不影响裁剪): " + String((e && e.message) || e)); }
	return true;
}

/**
 * 采集一次归属: 取当前所有 agent 的 (有效 preset → 非全局层工具名)。
 * @param {object} tools 服务句柄
 * @returns {Map<string, Set<string>>}
 */
function collectOrigin(toolSvc) {
	const delta = new Map();
	try {
		const agents = ROOT_CTX?.get?.("agents");
		if (!agents?.list) return delta;
		const globalNames = globalToolNames();
		if (!globalNames) return delta;
		const presetSvc = ROOT_CTX?.get?.("agentPresets");
		for (const a of agents.list()) {
			const ctx = a?.ctx;
			if (!ctx) continue;
			/* ★ 官方入口: 该 agent 实际绑定的 preset(沿 composeFrom 继承链解析) */
			let pid = "";
			try { pid = presetSvc?.composedPreset?.(ctx) || ""; } catch { /* keep */ }
			if (!pid) {
				/* 兜底: header 上的 preset 名(手开会话/投影缺失时) */
				pid = a?.session?.header?.agentPreset || "";
			}
			if (!pid) continue;
			let view = null;
			try { view = toolSvc.view(a); } catch { continue; }
			if (!view?.knownNames) continue;
			let set = delta.get(pid);
			if (!set) { set = new Set(); delta.set(pid, set); }
			for (const n of view.knownNames) {
				if (!globalNames.has(n)) set.add(n);
			}
		}
	} catch (e) {
		warn("collectOrigin 失败: " + String((e && e.message) || e));
	}
	return delta;
}

/**
 * [v0.15 §3.2 静态兜底] 从 profile patch / 包内 patch 提取 preset → MCP serverName 映射。
 *
 * ★ 为什么需要静态兜底:
 *   运行时观测(knownNames 差集)只能覆盖**已开过会话**的 preset;
 *   静态声明能覆盖**尚未 mount** 的 preset(面板要列出全部 26 个 ——
 *   registry.generations 是私有 Map, 无 scope key 可查, 源码坐实 M9)。
 *
 * ★ 静态只能给到 **serverName**(MCP 工具的真实名字由 server 的 tools/list 决定,
 *   静态推不出)⇒ 静态产出的是「前缀归属」而非逐件名单:
 *   serverName=s ⇒ 该 preset 拥有 mcp__s__* 系列的工具。
 *   面板据此把「该 preset 尚未观测到但声明了 server」标出来(诚实显示"未观测"),
 *   不伪造具体工具名。
 *
 * @param {string} bundledPatch 包内 patch 路径(模块级常量注入, 便于探针注入)
 * @returns {Map<string, string[]>} preset id → serverName 列表
 */
function scanPresetServers(bundledPatch = BUNDLED_PATCH_PATH) {
	const out = new Map();
	const files = [];
	/* ① profile patch(profile 级 preset 声明) */
	const profilePatch = join(profileDir(), "cordis.patch.yml");
	if (existsSync(profilePatch)) files.push(profilePatch);
	/* ② 包内 patch(dtg 自带的 cordis-sub / dtg-shell / cordis-router; [v0.19.1] sci-lite 已移出包内, 改由 profile 级 patch 提供) */
	if (bundledPatch && existsSync(bundledPatch)) files.push(bundledPatch);
	for (const f of files) {
		try {
			const src = readFileSync(f, "utf8");
			/* 行扫描(不引 yaml 依赖): preset 块起点 = "- id: preset-xxx",
			 * 块内 "serverName: X" 归属该 preset。 */
			const lines = src.split("\n");
			let cur = null;
			for (const line of lines) {
				const pm = /^\s*- id: (preset-[A-Za-z0-9_-]+)\s*$/.exec(line);
				if (pm) { cur = pm[1].replace(/^preset-/, ""); continue; }
				/* 非 preset 块的顶层 insert(- id: xxx, 缩进为 0)⇒ 结束当前 preset 块 */
				if (cur && /^- id: /.test(line)) cur = null;
				if (!cur) continue;
				const sm = /serverName:\s*'?([A-Za-z0-9_-]+)'?\s*$/.exec(line);
				if (!sm) continue;
				if (!out.has(cur)) out.set(cur, []);
				if (!out.get(cur).includes(sm[1])) out.get(cur).push(sm[1]);
			}
		} catch (e) {
			warn(`preset server 扫描失败(${f}): ${String((e && e.message) || e).slice(0, 120)}`);
		}
	}
	return out;
}

/* [v0.15 §3.2] 按 MCP server 自动成组(取代 client.js 硬编码 7 组 40 件)。
 * 规则: mcp__<server>__<tool> ⇒ 按 server 成组; dsh_* ⇒ 第三方插件组;
 *       moa_* ⇒ MoA 组; 其余 ⇒ 宿主原生组。
 * ⇒ 新装 MCP server 的工具**自动有组可归**, 不必改代码。
 * @param {string[]} names 工具名列表
 * @returns {Array<{key:string,title:string,names:string[],note:string}>}
 */
function autoGroups(names) {
	const buckets = new Map();
	const push = (key, title, note, n) => {
		if (!buckets.has(key)) buckets.set(key, { key, title, note, names: [] });
		buckets.get(key).names.push(n);
	};
	for (const n of names || []) {
		const m = /^mcp__([^_]+(?:_[^_]+)*?)__/.exec(n);
		if (m) { push(`mcp:${m[1]}`, `🔌 MCP ${m[1]}`, `按 MCP server 自动归组`, n); continue; }
		if (n.startsWith("moa_")) { push("moa", "🔬 多模型协作", "moa_ 前缀", n); continue; }
		if (n.startsWith("dsh_")) { push("dsh", "🧩 第三方插件", "dsh_ 前缀", n); continue; }
		push("native", "⚙️ 宿主原生", "其余工具", n);
	}
	return [...buckets.values()].map((g) => ({ ...g, names: g.names.sort() }));
}

/* [v0.15 §0] 全局层工具名集(来源感知 pending 的判据)。
 * 全局视角 = view(undefined)(dsh-tools:477-508: inherited 从 layers.global.tools 起算,
 * 无 scope ⇒ 层链为空 ⇒ 只剩全局层)。不造临时 scope ⇒ 降级态也可用。
 * 返回 null 表示取不到(TOOLS 未就绪)⇒ 调用方须走退回路径并告警。 */
function globalToolNames() {
	if (!TOOLS) return null;
	try {
		const v = TOOLS.view(undefined);
		const s = v?.knownNames || v?.restrictableNames;
		return s ? new Set(s) : null;
	} catch (e) {
		warn("globalToolNames 失败: " + String((e && e.message) || e));
		return null;
	}
}

/* 把运行时观测合并进 lock: 新名→pending; forced 名补标。返回是否变化(变化才写盘)。
 *
 * [v0.15 P0 修·来源感知 pending] 参数语义变更:
 *   - knownSet      : 本会话的**可裁集**(全局层 + preset 层), 用于记账与 forced 判定
 *   - globalNames   : **全局层**工具名集合(view(undefined).knownNames)。
 *                     只有全局层的新名才建 pending(= 自动闸门只拦全局层新增);
 *                     preset 层新名建 state:"preset"(只记账, 不进 deny 集)。
 *   - globalNames 缺失(降级/取不到)⇒ 退回旧行为(全部新名→pending)并告警。
 *
 * ★ 为什么必须分两路(而不是只按 knownSet):
 *   域 preset 自带工具(illustrator/word/excel/ppt)本来就不该被自动闸门管,
 *   但它们**必须继续被记账**(面板要能看见「这个 preset 带了哪些工具」)。
 *   ⇒ 记账用全集, 执法用全局层。
 */
function syncLock(lock, knownSet, cfg, globalNames = null, lockPath = null) {
	const autoDenyNew = cfg?.autoDenyNew !== false && lock.autoDenyNew !== false;
	let changed = false;
	const now = new Date().toISOString();
	/* 全局层判据: null ⇒ 取不到(降级), 退回旧行为并告警 */
	const isGlobal = globalNames ? (n) => globalNames.has(n) : (n) => { return true; };
	if (globalNames === null) {
		warn("syncLock: 全局层名集不可用 ⇒ 自动闸门退回「全部新名即 pending」(域 preset 工具可能被误杀, 降级态才应出现)");
	}
	for (const n of knownSet) {
		if (lock.tools[n]) continue;
		/* [v0.15 P0] 全局层新名 → pending(自动闸门拦); preset 层新名 → preset(只记账) */
		lock.tools[n] = isGlobal(n)
			? { state: "pending", firstSeen: now }
			: { state: "preset", firstSeen: now };
		changed = true;
	}
	/* [v0.15 P0] **存量 pending 重判**(关键: 改入参不会让已存在的 pending 消失)。
	 * 生产 lock 有 280 个 pending, 其中 278 件是域 preset 自带工具 —— 它们是
	 * 旧实现(把可裁集当全局集)误建的。若不重判, P0 上线后这些件仍会被裁,
	 * 故障 A 照旧 ⇒ 「改了入参就修好了」是错的。
	 *
	 * 重判规则(仅降级方向, 不反向):
	 *   pending 且 **不属于全局层** ⇒ state 改为 "preset"(只记账, 不进 deny 集)
	 *   ⇒ 域工具立即恢复可见; 记账与面板可见性不丢(不删条目, 保留来源历史)。
	 *
	 * ★ 不反向(preset → pending): 已经判为全局层的件不该因为本次视图变化被拉黑;
	 *   反向会把「用户显式裁决过的全局件」误降级。
	 * ★ 只动 pending, 不动 seen/forced: seen=已裁决(权威在 config), forced=preset 注册不可达。
	 */
	if (globalNames) {
		for (const [n, r] of Object.entries(lock.tools)) {
			if (r?.state === "pending" && !globalNames.has(n)) {
				r.state = "preset";
				r.reclassifiedAt = now;
				r.reclassifiedFrom = "pending";
				changed = true;
			}
		}
	}
	/* 首次建档: 继承现状——lock 不改变建档前已有的子代理可见面, known 全员标 seen
	 * (baseline 内=已裁决禁, 其余=存量放行); pending 只对"建档后的新增"生效
	 * ——闸门语义=拦新不拦旧(只特判 baseline 会把其余存量工具误拦)。
	 *
	 * [v0.15 P0 不变量] 本块只处理 state==="pending"; 而 pending 态**只可能出现在
	 *   全局层新名上**(preset 层新名直接建 "preset" 态, 见上)⇒ 首次建档时
	 *   域 preset 工具**保持 preset 态**, 不会被打成 "seen"(丢来源标记)。
	 *   ★ 这一点是必需的: 重判块只处理 pending ⇒ 一旦被打成 seen 就再也拿不回
	 *   来源标记, 面板与台账将永久失明于「这件是哪个 preset 自带的」。 */
	if (changed && !lock.anchorPending && Object.keys(lock.tools).length <= knownSet.size) {
		for (const n of knownSet) {
			if (lock.tools[n] && lock.tools[n].state === "pending") { lock.tools[n].state = "seen"; lock.tools[n].ruledAt = now; }
		}
	}
	lock.autoDenyNew = autoDenyNew;
	if (changed) writeLock(lock, lockPath);
	/* [v0.16.0 §1] 自动初标: **发现即标注**(与闸门同一发现点, 不另开轮询)。
	 * 采集的是**运行时 definition**(权威 description)⇒ 新工具一被发现就有初标;
	 * 初标不达质量闸 ⇒ 进「待标注」队列(面板提示人工补写)。
	 * ★ 不阻断裁剪: 标注失败/缺失**不影响**闸门行为(台账只是说明缓存)。
	 * ★ manual 条目在 mergeAnnotations 内保护(人工优先, 永不被自动覆盖)。
	 * ★★ 这**不是**决定性覆盖点(实测: 只覆盖子代路径能看到的工具; 主会话面
	 *   与域 preset 工具要靠 gateAgent 入口那一次 + 面板采集点)。
	 *   决定性覆盖点见 annotateOnAgentCreated 的注释。 */
	try { mergeAnnotations(collectAnnotationDefs()); } catch (e) { warn("自动初标失败(不影响裁剪): " + String((e && e.message) || e)); }
	return changed;
}

/* pending 件名单(autoDenyNew 时并入裁剪; preset_allow 豁免照常作用)
 *
 * [v0.15 P0 修·来源感知] 自动发现闸门**只管全局层新增**。
 *
 * ★ 根因(2026-11-13 23:35 北京 实测坐实):
 *   preset 行注册的工具落在 **preset 层 = agent 的父层**(非 own 层)
 *   ⇒ 工具名进 view(agent).restrictableNames(dsh-tools:489-491)
 *   ⇒ 旧实现把「本会话可裁集」当「全局新增集」⇒ 域 preset 自己的工具
 *     (illustrator 67 / illustrator-vec 29 / word 120 / excel 59 / ppt 3)
 *     全部落进 pending ⇒ 被自己的闸门整批裁掉。
 *   实测: preset_dispatch(illus-deep) 会话仅 60 件工具, 96 件绘图工具全灭,
 *   而该 preset 的岗位引导明确承诺「67 绘图工具」——
 *   台账 preset=illus-deep/denied=154/pendingDenied 含全部 96 件/visibleAfter=60。
 *   生产 lock 409 件量化: pending 280 / ∩baseline_deny=0 / 其中域工具 278 / G∩P=0。
 *
 * ★ 修法: pending 作用域收窄为**全局层**(view(undefined).knownNames)。
 *   域 preset 自带工具不进 pending ⇒ 不被自动闸门误杀;
 *   新装全局 MCP 工具仍被自动拦(原意保留);
 *   preset 层新名改标 state:"preset"(只记账 + 面板可见, 不进 deny 集)
 *   ⇒ 避免「P0 单独上线 ⇒ 审计盲区」这一 fail-open 摆钟(见 docs/preset-policy.md §3.4)。
 *
 * ★ 静态兜底: 若全局层取不到(peer 未就绪/降级), 退回旧的「全部可裁集」行为,
 *   但**明确告警**(降级时治理本就停用, 此路径实际不会走到)。
 */
function pendingDeny(lock, cfg) {
	if (cfg?.autoDenyNew === false || lock.autoDenyNew === false) return [];
	return Object.entries(lock.tools).filter(([, r]) => r && r.state === "pending").map(([n]) => n);
}

/* 子代侧 deny 集合成 —— 存量语义**逐字保真** + preset_rules 增量。
 *
 * 合成公式(docs/preset-policy.md §3.3):
 *   deny = (baseline_deny ∪ pending ∪ preset_extra_deny[p])
 *            ∖ (preset_allow[p] ∪ preset_extra_allow[p])   ← 存量豁免(语义不变) + 角色专属豁免(按作用域裁决的落键, 不参与主会话回落)
 *            ∪ preset_extra_deny[p]      ← 存量: 无条件叠加(豁免权无效, 位置不变)
 *            ∪ preset_rules[p].deny      ← 新增: 显式禁用(无豁免, 最强者胜)
 *
 * ★ exempt 档1("auto")的作用范围 = **只影响 pending 通道**:
 *   该 preset 不被「自动发现闸门」拦; baseline_deny / preset_extra_deny /
 *   显式 deny **照常生效**。⇒ 全局闸门不会被单个 preset 关掉(闸门是全局的,
 *   豁免是 per-preset 的)。
 *
 * @param {object} cfg   生效配置
 * @param {string} preset preset id
 * @param {object} lock  lock 台账(可空)
 * @param {object} rules resolvePresetRules() 的结果(可省 ⇒ 无 preset_rules 增量)
 */
function effectiveDeny(cfg, preset, lock, rules = null) {
	const base = Array.isArray(cfg?.baseline_deny) ? cfg.baseline_deny : DEFAULT_BASELINE;
	/* [v0.18.0] 手写配置的值不一定是数组: 非数组按空处理。此前 new Set(数字/对象) 会抛错, 把子代裁剪整段打进
	 * gateChild 的 fail-open catch(baseline 一起失效, 只留一条 gate-error 台账)—— 面板写入的恒为数组, 这里兜的是手写配置。 */
	/* 豁免 = 共用键 preset_allow[p] ∪ 角色专属键 preset_extra_allow[p](后者只作用于子代, 主会话正面清单的回落不读它)。 */
	const exempt = new Set([
		...(Array.isArray(cfg?.preset_allow?.[preset]) ? cfg.preset_allow[preset] : []),
		...(Array.isArray(cfg?.preset_extra_allow?.[preset]) ? cfg.preset_extra_allow[preset] : []),
	]);
	/* [v0.18.0·第六轮] 豁免集的减法按宿主裸名口径比较(与派生侧 bareContextName 的 trim 同义): 手写「section: foo 」与「section:foo」同一条,
	 * 若按原字符串 Set.has, 这种写法的放行会落空(面板按同口径显示「角色放行」而宿主照裁)。非前缀条目的裸名为空串 ⇒ 不进 exemptBare ⇒ 仍按原样比较。 */
	const exemptBare = new Set([...exempt].map(bareContextKey).filter(Boolean));
	const extra = Array.isArray(cfg?.preset_extra_deny?.[preset]) ? cfg.preset_extra_deny[preset] : [];
	/* pending 通道: exempt 档1 ⇒ 该 preset 不被自动闸门拦 */
	const pending = lock ? pendingDenyFor(lock, cfg, preset, rules) : [];
	/* 存量语义逐字保真: (base ∪ pending) − exempt, 然后无条件并入 extra */
	const legacy = [...new Set([...base, ...pending].filter((n) => !exempt.has(n) && !(exemptBare.size && exemptBare.has(bareContextKey(n)))).concat(extra))];
	/* 新增通道: 显式 deny(无豁免, 最强者胜 ⇒ 最后并入) */
	const explicit = Array.isArray(rules?.deny) ? rules.deny : [];
	return [...new Set([...legacy, ...explicit])];
}

/* [v0.14.0 P2] 台账归档轮转: 当前档超阈值 ⇒ 轮转为 archive/audit-<ts>.jsonl。
 * **归档不删历史**: 轮转是改名(历史整份保留), 不是截断或清空。
 * 只有归档档数超 AUDIT_MAX_ARCHIVES 时才清最老的一档(极长期运行的兜底)。
 * 失败不阻断写入(审计写失败不能连累裁剪), 但会告警 —— 静默是本插件最大的
 * 历史教训(见 versions.md 的静默失败族)。
 *
 * 参数可注入(默认取模块常量): 让探针能**真调本函数**并指向隔离目录,
 * 而不是把逻辑再抄一份进测试 —— 抄副本正是本插件历史上的"同构副本假绿"陷阱
 * (48f222d → 71d4698 三轮才消灭)。 */
function rotateAuditIfNeeded(auditPath = AUDIT_PATH, archiveDir = AUDIT_ARCHIVE_DIR, maxBytes = AUDIT_MAX_BYTES) {
	try {
		if (!existsSync(auditPath)) return;
		const size = statSync(auditPath).size;
		if (size < maxBytes) return;
		mkdirSync(archiveDir, { recursive: true });
		/* [v0.14.0 P2 修] 档名唯一化: 毫秒时间戳**会撞**(同毫秒两次轮转 ⇒ 同名 ⇒
		 * renameSync 覆盖 ⇒ 静默丢整档历史, 直接违背"历史一条不丢"的承诺)。
		 * 修法: 目标已存在时**绝不覆盖**, 追加单调序号直到不冲突;
		 * 再加进程内序号兜底同毫秒内多次轮转。 */
		const stamp = new Date().toISOString().replace(/[:.]/g, "-");
		let seq = 0;
		let dest = join(archiveDir, `audit-${stamp}.jsonl`);
		while (existsSync(dest)) {
			seq += 1;
			dest = join(archiveDir, `audit-${stamp}-${seq}.jsonl`);
			if (seq > 9999) { /* 理论不可能; 仍不覆盖, 直接放弃本轮轮转 */
				warn("台账归档档名冲突次数异常, 本轮不轮转");
				return;
			}
		}
		renameSync(auditPath, dest);
		log(`台账归档: ${(size / 1024).toFixed(0)}KB → ${dest}`);
		/* [v0.14.0 P2 修] 归档档数兜底: 有界保留(上限 AUDIT_MAX_ARCHIVES 档),
		 * 超出时清最老档 —— **删档必须留痕**(台账事件), 否则"历史一条不丢"就是假话。
		 * 诚实口径: 常规轮转一条不丢; 只有长期运行导致档数超上限时, 最老的档会被清理,
		 * 且清理动作本身进台账可见。 */
		try {
			const arch = readdirSync(archiveDir).filter((f) => f.startsWith("audit-") && f.endsWith(".jsonl")).sort();
			while (arch.length > AUDIT_MAX_ARCHIVES) {
				const oldest = arch.shift();
				try {
					unlinkSync(join(archiveDir, oldest));
					log(`台账归档档数超上限, 清最老档: ${oldest}`);
					try { audit({ ts: new Date().toISOString(), ev: "archive-pruned", severity: "warn", file: oldest, kept: AUDIT_MAX_ARCHIVES }); } catch { /* noop */ }
				} catch { /* noop */ }
			}
		} catch { /* noop */ }
	} catch (e) {
		warn("台账归档失败(继续写入当前档): " + String((e && e.message) || e));
	}
}

function audit(record) {
	try {
		mkdirSync(AUDIT_DIR, { recursive: true });
		/* [v0.14.0 P2] 轮转检查节流: audit 是热路径(每次 agent 诞生都写),
		 * 每写一次都 statSync 会把 IO 放大到与写入同频。用计数节流:
		 * 每 64 次写才查一次大小(命中阈值时立即轮转, 不等计数)。 */
		if ((AUDIT_WRITES = (AUDIT_WRITES || 0) + 1) % 64 === 0) rotateAuditIfNeeded();
		appendFileSync(AUDIT_PATH, JSON.stringify(record) + "\n", "utf8");
	} catch (e) { warn("台账写入失败(裁剪已生效): " + String((e && e.message) || e)); }
}

/* [v0.14.0 P2 修] 真·尾读: 只读文件末尾若干字节, 向前回退到行边界。
 *
 * ★ 为什么必须真尾读(独立复核实测的缺陷): 旧实现注释写"尾读(只取文件末尾若干行)",
 *   实际是 `readFileSync(整个文件)` —— **注释与实现不符**。实测 24 档 × 5MB 时,
 *   limit=30 仍会同步读满 **120MB**, 阻塞宿主事件循环(冷盘更糟)。
 *   注释即契约: 说尾读就必须尾读。
 *
 * 算法: open → fstat 取大小 → 从末尾向前按块读, 每次块首若不是行边界就再往前
 *   退一行 —— 直到凑够 n 条记录或读到文件头。块大小按需增长(64KB 起)。
 *
 * 参数可注入(同 rotateAuditIfNeeded): 探针真调本函数指向隔离目录。 */
function readTailEntries(filePath, want) {
	const out = [];
	let fd = null;
	try {
		fd = openSync(filePath, "r");
		const size = fstatSync(fd).size;
		if (size <= 0) return out;
		let blockSize = 64 * 1024;
		let pos = size;
		let buf = "";
		/* 逐块向前读, 拼成 buf; 从 buf 末尾往前解析行。 */
		while (pos > 0 && out.length < want) {
			const readLen = Math.min(blockSize, pos);
			pos -= readLen;
			const chunk = Buffer.allocUnsafe(readLen);
			readSync(fd, chunk, 0, readLen, pos);
			buf = chunk.toString("utf8") + buf;
			/* 行切分: buf 可能是半个 UTF-8 字符(多字节被块边界切开)——
			 * 只影响首行解析, 极端情况下该行 JSON.parse 失败会被跳过, 不影响其余。 */
			const lines = buf.split("\n");
			/* 最后一段可能是"未读完的前半段", 留到下一轮; 其余是完整行。 */
			const tail = lines.pop();
			for (let i = lines.length - 1; i >= 0 && out.length < want; i--) {
				const l = lines[i].trim();
				if (!l) continue;
				try { const e = JSON.parse(l); if (e) out.push(e); } catch { /* 跳过坏行 */ }
			}
			buf = tail ?? "";
			if (pos > 0 && out.length < want) blockSize = Math.min(blockSize * 2, 4 * 1024 * 1024);
		}
		/* 收尾: buf 里还剩一段(文件头侧或最后一行) */
		if (out.length < want && buf) {
			const lines = buf.split("\n");
			for (let i = lines.length - 1; i >= 0 && out.length < want; i--) {
				const l = lines[i].trim();
				if (!l) continue;
				try { const e = JSON.parse(l); if (e) out.push(e); } catch { /* 跳过坏行 */ }
			}
		}
	} catch { /* noop */ }
	finally { try { if (fd !== null) closeSync(fd); } catch { /* noop */ } }
	return out;
}

/* [v0.14.0 P2] 跨档读取: 当前档 + 归档档(新→旧), 按时间倒序取最近 n 条。
 * 参数可注入(同 rotateAuditIfNeeded): 探针真调本函数指向隔离目录。 */
function readRecentAudit(limit, auditPath = AUDIT_PATH, archiveDir = AUDIT_ARCHIVE_DIR) {
	const n = Math.max(1, Math.min(200, Number(limit) || 30));
	const out = [];
	/* ① 当前档: 真尾读 */
	try {
		if (existsSync(auditPath)) {
			for (const e of readTailEntries(auditPath, n)) { out.push(e); if (out.length >= n) break; }
		}
	} catch { /* noop */ }
	if (out.length >= n) return out;
	/* ② 归档档: 由新到旧逐档补齐(每档也是真尾读) */
	try {
		if (existsSync(archiveDir)) {
			const arch = readdirSync(archiveDir)
				.filter((f) => f.startsWith("audit-") && f.endsWith(".jsonl"))
				.sort()
				.reverse();
			for (const f of arch) {
				if (out.length >= n) break;
				try {
					for (const e of readTailEntries(join(archiveDir, f), n - out.length)) {
						out.push(e);
						if (out.length >= n) break;
					}
				} catch { /* 跳过读不了的档 */ }
			}
		}
	} catch { /* noop */ }
	return out;
}

/* [v0.15 §10] 主会话正面清单取值链 —— 抽为**纯函数**以便探针**真调**
 * (照 rotateAuditIfNeeded 的参数注入范式; 字符串抽取 eval 会因片段截断在
 *  语句中间而脆断, 且变异锚点易撞子串 ⇒ 假绿/假红都可能出现)。
 *
 * ★ 双语义拆键(裁决③, 2026-11-14)的语义核心, 三条判据都落在这里:
 *   I9  拆分前后正面清单逐件一致 ⇒ 回落读与显式 main_preset_allow 同义
 *   I10 未拆分的 preset 仍回落且**必发告警**(不静默)
 *   I11 子代侧 preset_allow 语义不变(在 effectiveDeny 里, 不在此函数)
 *
 * @param {object} cfg   生效配置
 * @param {string} preset 该会话的 preset id(空串=无 preset)
 * @returns {{allowCfg: string[]|null, allowFallback: boolean, source: string}}
 *   allowCfg      = 正面清单(已去重); null=不启用正面清单制
 *   allowFallback = true ⇒ 该值来自共用键 preset_allow(回落, 双语义未拆)
 *   source        = "main_preset_allow" | "preset_allow(fallback)" | "none"
 */
function resolveMainAllow(cfg, preset) {
	/* 合法性回落(pick-first-valid)取代 ?? nullish 回落: main 键存在但非数组时回落共用键,
	 * 杜绝「非法值遮蔽合法共用键→静默 fail-open」; [] 仍=显式空正面清单(不回落) */
	const pickArr = (...cands) => { for (const c of cands) if (Array.isArray(c)) return c; return null; };
	const mAllow = cfg?.main_preset_allow?.[preset];
	const allowSrc = preset ? pickArr(mAllow, cfg?.preset_allow?.[preset]) : null;
	const allowCfg = allowSrc ? [...new Set(allowSrc)] : null;
	const allowFallback = !!(allowCfg && !Array.isArray(mAllow));
	const source = Array.isArray(mAllow) ? "main_preset_allow" : (allowCfg ? "preset_allow(fallback)" : "none");
	return { allowCfg, allowFallback, source };
}

/* ── [v0.19.2] 两级保护: 运行时剔除 + 写侧判定(gate 路径 / save / rule / preview_gate 共用同一批函数) ──
 * ★ 硬保护与软保护的判据只此一份: 保存侧与写前仿真调同一函数 ⇒ 「预览说会拒」与「保存真拒」永不分叉。 */
/** 同一份(scope|名单)只告警一次的签名集; 台账不受此去重影响(每次剔除都记)。 */
const SELF_STRIP_WARNED = new Set();
/** 上面签名集的条目上限(设计值: 名单组合有限, 上限只防极端情况下无界增长; 超出删最旧)。 */
const SELF_STRIP_WARN_CAP = 64;
/**
 * 从负面名单里剔除 dtg 自注册工具(PROTECTED_SELF)。names 为数组或 Set, 返回同型。
 * 有剔除且给了 agentId ⇒ 记台账 self-protected-strip(info: agentId / scope / depth / 被剔除名);
 * agentId 为空 = 纯剔除不记账(执法纯函数内部 / 只读仿真用: 它们复算执法名单, 但不该留「裁剪」痕迹)。
 * @param {string[]|Set<string>} names 负面名单(deny ∪ pending 并集)
 * @param {string|null} agentId 留痕用; 空 = 不记账
 * @param {{scope?: string, depth?: number, set?: Set<string>}} meta 台账附带的路径标识与深度; set = 本次生效的保护集合(缺省 PROTECTED_SELF)
 */
function stripSelfProtected(names, agentId = null, meta = {}) {
	const wasSet = names instanceof Set;
	const set = (meta.set instanceof Set) ? meta.set : PROTECTED_SELF;   /* 本次生效的保护集合(缺省 PROTECTED_SELF; 调用方可给 selfProtectedSet(cfg)) */
	const kept = [], stripped = [];
	for (const n of (wasSet ? names : Array.isArray(names) ? names : [])) {
		const bucket = set.has(n) ? stripped : kept;
		if (!bucket.includes(n)) bucket.push(n);   /* 去重: 台账里同一件只出现一次 */
	}
	if (stripped.length) recordSelfProtectedStrip(agentId, stripped, meta);
	return wasSet ? new Set(kept) : kept;
}
/** 记一次自身工具剔除: 告警按签名去重, 台账每次都记(给 agentId 时)。 */
function recordSelfProtectedStrip(agentId, names, { scope = "", depth } = {}) {
	if (!Array.isArray(names) || names.length === 0) return;
	const list = [...names];
	const sig = `${scope}|${list.slice().sort().join(",")}`;
	if (!SELF_STRIP_WARNED.has(sig)) {
		SELF_STRIP_WARNED.add(sig);
		while (SELF_STRIP_WARNED.size > SELF_STRIP_WARN_CAP) { const k = SELF_STRIP_WARNED.values().next().value; SELF_STRIP_WARNED.delete(k); }
		warn(`名单点名了 dtg 自注册工具(硬保护: 已剔除, 不裁): ${list.join(",")}${scope ? ` [${scope}]` : ""}`);
	}
	if (agentId) { try { audit({ ts: new Date().toISOString(), agentId, ...(depth !== undefined ? { depth } : {}), ev: "self-protected-strip", severity: "info", ...(scope ? { scope } : {}), names: list }); } catch { /* noop */ } }
}
/** [审查 B2 修 2026-12-07] create_goal 影子是否对**这个**主会话生效: 与影子注册同一口径(decideGoalShadow —— 仅主会话且
 *  preset ∈ 允许集)。无 preset / 不在名单的 preset ⇒ false: 不并入、不剔除、不记 strip(名单非空不再全局生效)。 */
function goalShadowAppliesToMain(cfg, preset) {
	const p = String(preset || "");
	if (!p) return false;
	return resolveGoalShadowPresets(cfg).has(p);
}
/** 本次生效的硬保护集合: PROTECTED_SELF + (该主会话 preset ∈ create_goal 影子名单时的 create_goal)。
 * ★ [审查 B2] 必须带 preset: 影子只注册在名单内 preset 的主会话 ⇒ 名单外的 preset 与无 preset 主会话不并入
 *   (旧实现「名单非空即并入」会在 main_deny 含 create_goal 时把**所有**主会话的官方 create_goal 重新放出)。
 *   内置底线 DEFAULT_BASELINE 含 create_goal 裁的是子代侧的官方件, 子代侧永不并入。preset 省略 / 空 ⇒ 只有 PROTECTED_SELF。 */
function selfProtectedSet(cfg, preset = "") {
	return goalShadowAppliesToMain(cfg, preset) ? new Set([...PROTECTED_SELF, PROTECTED_SELF_SHADOW]) : PROTECTED_SELF;
}
/**
 * [tools-guard] 保护判定的入参变换: 把 config.mcp_policy.deny_tools **视同 main_deny**。
 * ★ 为什么必须: 两级保护(硬 PROTECTED_SELF / 软 PROTECTED_MAIN)按「主会话有效面」判定, 只认既有名单键;
 *   若不并入, 「经 mcp_policy.deny_tools 点名 core 工具」会绕过写侧保护(运行时 gateMain 仍会 stripSelfProtected,
 *   但保存/预览会报「没命中」⇒ 预览与实际分叉)。
 *   只用于**保护判定**: 不影响落盘内容, 也不影响面计算(面计算由 previewFace 直接读 cfg.mcp_policy)。
 *   deny_servers 的展开结果只会是 mcp__ 名 ⇒ 不可能命中保护集, 无需并入。
 */
function withMcpPolicyDeny(cfg) {
	if (!cfg || typeof cfg !== "object") return cfg;
	const extra = Array.isArray(cfg.mcp_policy?.deny_tools) ? cfg.mcp_policy.deny_tools : [];
	if (!extra.length) return cfg;
	return { ...cfg, main_deny: [...new Set([...(Array.isArray(cfg.main_deny) ? cfg.main_deny : []), ...extra])] };
}
/**
 * 硬保护命中(写侧; save / rule / preview_gate 共用)—— 按**主会话有效面**判定(状态判定: 入参 = 合并后的整份配置),
 * 与 gateMain 的剔除条件同一条(lead 裁定 C, 2026-12-07: 保护对象是管理入口所在的主会话, 不是所有角色):
 *   · 无 keep-only 清单的主会话(deny 模式): PROTECTED_SELF 件被 main_deny ∪ 角色加裁 ∪ preset_rules[p].deny 点名 ⇒ 丢失 ⇒ selfHit(保存拒存)。
 *     手改 JSON 写进去的也在此列 —— 运行时 gateMain 照常剔除(仍可见), 面板保存则要求把它从名单里去掉。
 *   · 有 keep-only 清单的 preset(严格面 / main_preset_allow[p] / 回落的 preset_allow[p]): 视为用户「另开的 preset」, 按清单走, 不强制
 *     ⇒ 清单外的自身工具记 selfHitByKeepOnly(只提示, 不拒存、不升档)。
 *   · 子代侧名单键(baseline_deny / preset_extra_deny / preset_deny)点名自身工具 = 允许(子代照常受治理, 不在本函数范围)。
 *   · **显式空**正面清单(= 该 preset 主会话全裁; lead 边角修正 2026-12-07): 不算「另开的 preset」—— 全裁是合法操作, 不拒存;
 *     运行时 gateMain 把自身工具并回 allow(管理入口不随全裁消失)⇒ 记 emptyKeepOnly, 只供 warnings.info 告知。
 * ★ 判定顺序镜像 gateMain: 先看有没有正面清单(有 ⇒ keep-only 域), 没有才看负面名单。
 * @param {object} cfg 待判定的完整配置
 * @param {Map<string, Set<string>>|null} knownByPreset mainKnownSets(); null ⇒ 不按注册面过滤
 * @returns {{selfHit: Hit[], selfHitByKeepOnly: Hit[], emptyKeepOnly: {key: string, preset: string}[]}}  Hit = { key, name, preset: string|null, line }
 *   key 形如 "main_deny" / "main_preset_extra_deny[p]" / "preset_extra_deny[p](回落)" / "preset_rules[p].deny" /
 *   "preset_rules[p].allow" / "main_preset_allow[p]" / "preset_allow[p](回落)"
 */
function selfProtectedHits(cfg, knownByPreset = null) {
	const selfHit = [], selfHitByKeepOnly = [], emptyKeepOnly = [];   /* emptyKeepOnly = 显式空正面清单的 preset(全裁; 自身工具仍保留, 只告知) */
	if (!cfg || typeof cfg !== "object") return { selfHit, selfHitByKeepOnly, emptyKeepOnly };
	const obj = (v) => (v && typeof v === "object" && !Array.isArray(v) ? v : {});
	/* protectedSet 按 preset 现算(见下方循环; [审查 B2] 影子件带 preset 维度; 无 preset 的主会话只有 PROTECTED_SELF) */
	const mainDeny = Array.isArray(cfg.main_deny) ? cfg.main_deny : [];
	const globalKnown = knownByPreset ? knownByPreset.get("*") : null;
	const push = (bucket, name, key, preset) => {
		if (bucket.some((h) => h.name === name && h.preset === preset)) return;
		const who = preset === null ? "无 preset 的主会话" : `preset "${preset}" 的主会话`;
		bucket.push({ key, name, preset, line: `${who}将丢失 dtg 自注册工具 ${name}(经 ${key})` });
	};
	/* 无 preset 的主会话只有 main_deny 一张名单(恒为 deny 模式); main_deny 对一切 deny 模式的主会话生效 ⇒ 按件报一次, preset 记 null */
	for (const n of mainDeny) if (PROTECTED_SELF.has(n) && (!globalKnown || globalKnown.has(n))) push(selfHit, n, "main_deny", null);
	const presets = new Set([
		...Object.keys(obj(cfg.main_preset_allow)), ...Object.keys(obj(cfg.main_preset_extra_deny)),
		...Object.keys(obj(cfg.preset_allow)), ...Object.keys(obj(cfg.preset_extra_allow)), ...Object.keys(obj(cfg.preset_extra_deny)), ...Object.keys(obj(cfg.preset_rules)),
	]);
	for (const p of presets) {
		if (p === "_note") continue;   /* config.default.json 的说明键不是 preset */
		const known = knownByPreset ? (knownByPreset.get(p) ?? null) : null;
		const live = (n) => !known || known.has(n);
		const rulesRes = resolvePresetRules(cfg, p);
		const rules = rulesRes.ok ? rulesRes : null;
		const strictAllow = rules && Array.isArray(rules.allow) ? rules.allow : null;
		const explicitDenyAll = rules && Array.isArray(rules.deny) ? rules.deny : [];
		const protectedSet = selfProtectedSet(cfg, p);   /* [审查 B2] 影子件只对名单内 preset 的主会话生效 */
		const { allowCfg } = resolveMainAllow(cfg, p);
		const effectiveAllow = strictAllow !== null ? strictAllow : allowCfg;
		if (effectiveAllow) {
			/* keep-only 域: 不强制 —— 清单外的自身工具只提示。成因按取值优先级归因: 严格面 > main_preset_allow[p] > 回落的共用键 preset_allow[p] */
			const listKey = strictAllow !== null ? `preset_rules[${p}].allow`
				: (Array.isArray(obj(cfg.main_preset_allow)[p]) ? `main_preset_allow[${p}]` : `preset_allow[${p}](回落)`);
			if (effectiveAllow.length === 0) {
				/* [v0.19.2·lead 边角修正] 显式空正面清单 = 该 preset 主会话全裁: 全裁是合法操作, 不拒存; 但空清单不是「另开的名单制 preset」——
				 * 运行时 gateMain 会把 dtg 自注册工具并回 allow(管理入口不随全裁消失)⇒ 这里只记一笔, 供 warnings.info 如实告知, 不进 selfHitByKeepOnly(它们仍可见)。 */
				emptyKeepOnly.push({ key: listKey, preset: p });
				continue;
			}
			for (const n of protectedSet) {
				if (!live(n)) continue;
				if (explicitDenyAll.includes(n)) push(selfHitByKeepOnly, n, `preset_rules[${p}].deny`, p);
				else if (!effectiveAllow.includes(n)) push(selfHitByKeepOnly, n, listKey, p);
			}
			continue;
		}
		/* deny 域: 角色加裁(main_preset_extra_deny[p], 未配则回落 preset_extra_deny[p]) ∪ preset_rules[p].deny。
		 * main_deny 里的自身工具已由上方全局循环按「无 preset 的主会话」报过(那里只认 PROTECTED_SELF): 影子件按 preset 判 —— 名单内 preset 在 main_deny
		 * 点名 create_goal 时写侧不报、运行时仍保留(lead 裁决 2026-12-07, 《配置修订规范》已知限制第 10 条), 所以下面跳过 mainDeny 里的名不会漏报。 */
		const ownExtra = obj(cfg.main_preset_extra_deny)[p];
		const extraDeny = Array.isArray(ownExtra) ? ownExtra : (Array.isArray(obj(cfg.preset_extra_deny)[p]) ? obj(cfg.preset_extra_deny)[p] : []);
		const extraKey = Array.isArray(ownExtra) ? `main_preset_extra_deny[${p}]` : `preset_extra_deny[${p}](回落)`;
		for (const n of protectedSet) {
			if (!live(n) || mainDeny.includes(n)) continue;
			if (explicitDenyAll.includes(n)) push(selfHit, n, `preset_rules[${p}].deny`, p);
			else if (extraDeny.includes(n)) push(selfHit, n, extraKey, p);
		}
	}
	return { selfHit, selfHitByKeepOnly, emptyKeepOnly };
}
/** keep-only 域 preset 的自身工具提示行(不拒存; 文案按 lead 裁定 C 第 3 条)。 */
function selfProtectedInfoLines(list) {
	return (Array.isArray(list) ? list : []).map((h) => `preset "${h.preset}" 走名单制, dtg 自身工具 ${h.name} 不可见(经 ${h.key}); 需要时请放行或另开 preset`);
}

/** 显式空正面清单(= 该 preset 主会话全裁)的告知行(不拒存; lead 边角修正 2026-12-07): 自身工具运行时仍保留, 如实告知。 */
function emptyKeepOnlyInfoLines(list) {
	return (Array.isArray(list) ? list : []).map((h) => `preset "${h.preset}" 名单为空(主会话全裁), dtg 自身工具仍保留(经 ${h.key})`);
}
/** [v0.19.2·lead] 「写侧不看闸门开关」(与脚本通道统一的规范): 总开关关 / 主会话闸门跳过时硬保护**照常拒存**, 只在拒存文案末尾追加这句。 */
const GATE_OFF_SELF_PROTECT_NOTE = "闸门当前关闭, 但开启后将使 dtg 自身工具不可见";
/** 配置是否处于「总开关关(enabled:false)」或「主会话闸门跳过(resolveMainGate().on === false, 同 gateMain 的早退条件)」态。 */
function gateOffForSelfProtect(cfg) {
	if (!cfg || typeof cfg !== "object") return false;
	if (cfg.enabled === false) return true;
	try { return resolveMainGate(cfg).on === false; } catch { return false; }
}
/** 拒存 error 末尾的追加句(闸门开着 ⇒ 空串)。 */
function gateOffSelfProtectNote(cfg) {
	return gateOffForSelfProtect(cfg) ? `; ${GATE_OFF_SELF_PROTECT_NOTE}` : "";
}

/**
 * [v0.19.2·用户裁决] 拆分 / 撤销拆分的写盘链(与 save 同款): CAS(expectHash) → 原拆分 / 合并逻辑 → 保护检查(新致差分) →
 * 自动备份(失败即不写) → 原子写 → 台账 config-saved。两操作是结构性的(有效面不变), 保护检查无命中才对 ——
 * 命中 = 这次操作改变了面 ⇒ 拒存并报 reason(本通道无确认键: 要改面请走面板保存)。
 * @param {"split"|"unsplit"} kind
 * @param {string} preset
 * @param {{expectHash?: string}|null} opts 缺省 / 不带 expectHash = 不做 CAS(旧面板兼容)
 */
function splitUnsplitOpLocked(kind, preset, opts) { return withConfigWriteLock(() => splitUnsplitOp(kind, preset, opts)); }
function splitUnsplitOp(kind, preset, opts) {
	const who = kind === "unsplit" ? "unsplit" : "split";
	try {
		const p = String(preset || "").trim();
		if (!p) return saveRejected("invalid", "preset id 为空", { who });
		const o = (opts && typeof opts === "object") ? opts : {};
		const st = readConfigState();
		if (st.corrupt === true) { try { readConfig(); } catch { /* noop */ } }   /* 只为触发节流内的 config-corrupt 告警与台账(写法与 save / rule 的探针变异锚点区分) */
		if (o.expectHash !== undefined && o.expectHash !== null && o.expectHash !== "") {
			if (typeof o.expectHash !== "string" || o.expectHash !== st.hash) {
				return saveRejected("config-changed", `expectHash=${String(o.expectHash).slice(0, 32)} ≠ 磁盘现状 ${st.hash === null ? "(文件缺失)" : st.hash}`, { who, currentHash: st.hash });
			}
		}
		const cur = st.raw;
		if (!cur) return saveRejected("config-corrupt", "配置文件不可读(损坏或缺失): 拆分 / 撤销须在完整配置上进行, 请先用面板保存重建", { who, currentHash: st.hash });
		const obj = (v) => (v && typeof v === "object" && !Array.isArray(v) ? v : {});
		const pa = obj(cur.preset_allow), ma = obj(cur.main_preset_allow);
		let next, counts, count;
		if (who === "split") {
			if (!Array.isArray(pa[p])) return saveRejected("invalid", `preset "${p}" 未配 preset_allow(无可拆分的共用键)`, { who, currentHash: st.hash });
			if (Array.isArray(ma[p])) return { ok: true, alreadySplit: true, preset: p, count: ma[p].length, hash: st.hash };   /* 幂等: 已拆分 ⇒ 不写盘 */
			next = { ...cur, main_preset_allow: { ...ma, [p]: [...new Set(pa[p].map(String).filter(Boolean))] } };
			count = next.main_preset_allow[p].length;
			counts = { main_preset_allow: { [p]: { before: null, after: count } } };
		} else {
			if (!Array.isArray(ma[p])) return { ok: true, alreadyUnsplit: true, preset: p, hash: st.hash };   /* 幂等: 未拆分 ⇒ 不写盘 */
			const nextMa = { ...ma };
			delete nextMa[p];
			next = { ...cur, main_preset_allow: nextMa };
			counts = { main_preset_allow: { [p]: { before: ma[p].length, after: null } } };
		}
		/* 保护检查(新致差分, 与 save 同款): 结构性操作不应有任何命中 */
		const known = mainKnownSets();
		const sd = selfProtectedDiff(cur, next, known);
		if (sd.selfHit.length) {
			return saveRejected("self-protected", `${[...new Set(sd.selfHit.map((h) => h.name))].join(",")} 将从主会话丢失(经 ${[...new Set(sd.selfHit.map((h) => h.key))].join(" / ")}); 拆分 / 撤销不应改变有效面`, { who, names: sd.selfHit.map((h) => h.name), currentHash: st.hash, selfHit: sd.selfHit });
		}
		const pd = protectedDiff(cur, next, known);
		if (pd.mainHit.length) {
			return saveRejected("protected-unconfirmed", `${pd.mainHit.map((h) => h.name).join(",")} 将对主会话不可见; 拆分 / 撤销不应改变有效面, 请改走面板保存(可确认)`, { who, names: pd.mainHit.map((h) => h.name), currentHash: st.hash, warnings: { protected: pd.mainHit.map((h) => h.line) }, mainHit: pd.mainHit });
		}
		/* [二审 S2] 与 save 同口径: 拆分 / 合并后任一角色 added 非空 ⇒ expanded 入返回体与台账 config-saved;
		 * 面板操作 = 用户亲自操作 ⇒ 视为已确认(expandedConfirmed:true), 不另设确认键。 */
		const exp = faceExpansion(cur, next);
		const expanded = exp.expanded;
		/* 自动备份(文件在才备份; 备份失败 ⇒ 不写) */
		mkdirSync(profileDir(), { recursive: true });
		let backup = null;
		if (st.exists) {
			const bk = backupConfigFile(st.buf);
			if (!bk.ok) return saveRejected("backup-failed", `${bk.error}(备份目录 ${CONFIG_BACKUP_DIR()})`, { who, currentHash: st.hash });
			backup = bk.backup;
		}
		/* [作用域裁决] 拆分把 preset_allow[p] 里的 pending 件一并复制进 main_preset_allow[p](此后经它对主会话@p 可见)⇒ 先给它们补凭据(via:"split")。
		 * 先 lock 后配置: 凭据闲置无害; 反序会留下「有豁免、无凭据」。没有要补的 ⇒ 不碰 lock; 配置写失败 ⇒ 回滚 lock。 */
		let lock0 = null;
		if (who === "split") {
			const cur0 = readLock();
			const planned = withSplitRulings(cur, cur0, p);
			if (planned !== cur0) {
				const wl = writeLock({ ...planned });
				if (!wl.ok) return saveRejected("lock-write-failed", `拆分所需的裁决凭据写入失败: ${wl.err}(配置未写)`, { who, currentHash: st.hash });
				lock0 = cur0;
			}
		}
		const out = JSON.stringify({ _note: cur._note, ...next }, null, 1);   /* 与加固前的落盘形态逐字一致 */
		try { atomicWrite(CFG_PATH(), out); } catch (e) {
			if (lock0) writeLock({ ...lock0 });
			return saveRejected("config-write-failed", `${String((e && e.message) || e)}${lock0 ? "(lock 凭据已回滚)" : ""}`, { who, currentHash: st.hash });
		}
		const newHash = configHash(Buffer.from(out, "utf8"));
		const keys = ["main_preset_allow"];
		try { audit({ ts: new Date().toISOString(), ev: "config-saved", severity: "info", who, preset: p, keys, changed: true, beforeHash: st.hash, afterHash: newHash, backup, expanded, expandedConfirmed: expanded.length ? true : null, ...(exp.partial ? { expandedPartial: true } : {}), normalized: [], counts }); } catch { /* noop */ }
		try { audit({ ts: new Date().toISOString(), ev: who === "split" ? "allow-split" : "allow-unsplit", preset: p, ...(who === "split" ? { count } : {}) }); } catch { /* noop */ }
		log(who === "split" ? `拆分双语义键: main_preset_allow["${p}"] ← preset_allow["${p}"] (${count} 件)` : `撤销拆分: 已删 main_preset_allow["${p}"] ⇒ 回落共用键`);
		return { ok: true, preset: p, hash: newHash, backup, keys, expanded, counts, ...(who === "split" ? { count } : {}) };
	} catch (e) { return { ok: false, error: String((e && e.message) || e) }; }
}
/** 软保护的「新致差分」(lead 裁定 2026-12-07): 只有本次保存**新致**不可见的核心件才需要确认; 保存前就不可见的只告知(info)。
 *  按 (preset, name) 配对比较; curCfg 为空对象(缺失 / 损坏态重建)⇒ 保存后不可见的全部算新致。 */
function protectedDiff(curCfg, nextCfg, knownByPreset = null) {
	const id = (h) => `${h.preset ?? ""}\u0000${h.name}`;
	const before = new Set(mainProtectedInvisible(curCfg, knownByPreset).map(id));
	const after = mainProtectedInvisible(nextCfg, knownByPreset);
	return { mainHit: after.filter((h) => !before.has(id(h))), protectedExisting: after.filter((h) => before.has(id(h))) };
}
/**
 * 硬保护的「新致差分」(规格 §6.1 第 12 条, 盲审后修订 2026-12-07; 与软保护 protectedDiff 同款):
 *   盘上**既有**的自身工具违规不再拦(运行时已强制保留入口; 状态判定会让一切保存 / 修订被拒且无合规清理出路),
 *   只有本次**新致**的丢失才拒存(self-protected)。按 (preset, name) 配对比较; curCfg 为空对象(缺失 / 损坏态重建)⇒ 全部算新致。
 *   keep-only 三态与影子按 preset 的口径不变(只对 selfHit 桶求差分; keep-only / 空清单两桶不参与)。
 * @returns {{selfHit: Hit[], selfHitExisting: Hit[]}}  selfHit = 本次新致(拦); selfHitExisting = 盘上既有(只告知)
 */
function selfProtectedDiff(curCfg, nextCfg, knownByPreset = null) {
	const id = (h) => `${h.preset ?? ""}\u0000${h.name}`;
	const before = new Set(selfProtectedHits(curCfg, knownByPreset).selfHit.map(id));
	const all = selfProtectedHits(nextCfg, knownByPreset).selfHit;
	return { selfHit: all.filter((h) => !before.has(id(h))), selfHitExisting: all.filter((h) => before.has(id(h))) };
}
/** 盘上既有违规的 info 行(不拦)。 */
function selfHitExistingLines(list) {
	return (Array.isArray(list) ? list : []).map((h) => `${h.line} —— 盘上既有(运行时已强制保留入口), 本次未新致, 不拦`);
}
/**
 * 各主会话的可裁名集(软保护判定用): 全局层(view(undefined).restrictableNames)∪ 该 preset 自带工具(origin 归属表)。
 * "*" = 全局层; TOOLS 不可用 ⇒ 返回 null(不按注册面过滤: 拿不到注册面时宁可多报, 不漏报)。
 * @returns {Map<string, Set<string>>|null}
 */
function mainKnownSets() {
	const snap = snapshotNames();
	if (!snap) return null;
	const global = new Set(snap.restrictable);
	const out = new Map([["*", global]]);
	try {
		const origin = readOrigin();
		for (const [p, rec] of Object.entries(origin?.presets || {})) {
			if (p === "_note") continue;
			out.set(p, new Set([...global, ...(Array.isArray(rec?.tools) ? rec.tools : [])]));
		}
	} catch { /* 归属表只是缓存: 读不到就只有全局层 */ }
	return out;
}
/**
 * 软保护判定(写侧; save / rule / preview_gate 共用): 按给定配置复算**主会话有效面**, 返回 PROTECTED_MAIN 里
 * 将对主会话不可见的件及其成因。取值链逐项镜像 gateMain: resolveMainAllow(main_preset_allow[p] → 回落共用键
 * preset_allow[p], keep-only) / resolvePresetRules(严格面 allow 优先; deny 无豁免) / 角色加裁 pickArr 回落。
 * ★ 按有效面判定、不按键名(规格 §3 修订): 回落读导致核心件不可见同样计入, 成因键标明「(回落)」。
 * ★ 只算主会话: preset 内子代侧名单不受本门限制(用户裁定: preset 内其它工具可全禁)。
 * @param {object} cfg 待判定的完整配置
 * @param {Map<string, Set<string>>|null} knownByPreset mainKnownSets(); null ⇒ 不按注册面过滤
 * @returns {{name: string, loses: string, key: string, preset: string|null, line: string}[]}
 */
function mainProtectedInvisible(cfg, knownByPreset = null) {
	const out = [];
	if (!cfg || typeof cfg !== "object") return out;
	const obj = (v) => (v && typeof v === "object" && !Array.isArray(v) ? v : {});
	const mainDeny = Array.isArray(cfg.main_deny) ? cfg.main_deny : [];
	const globalKnown = knownByPreset ? knownByPreset.get("*") : null;
	const push = (name, key, preset) => {
		if (out.some((h) => h.name === name && h.preset === preset)) return;
		const loses = PROTECTED_MAIN_LOSES[name] || "官方核心工具能力";
		out.push({ name, loses, key, preset, line: `${name} — 将失去: ${loses} — 经 ${key} 对主会话不可见; ${PROTECTED_MAIN_HINT}` });
	};
	/* main_deny 对一切 deny 模式的主会话生效(无 preset 的主会话只有这一张名单) ⇒ 按件报一次, preset 记 null */
	for (const n of mainDeny) if (PROTECTED_MAIN.has(n) && (!globalKnown || globalKnown.has(n))) push(n, "main_deny", null);
	const presets = new Set([
		...Object.keys(obj(cfg.main_preset_allow)), ...Object.keys(obj(cfg.main_preset_extra_deny)),
		...Object.keys(obj(cfg.preset_allow)), ...Object.keys(obj(cfg.preset_extra_allow)), ...Object.keys(obj(cfg.preset_extra_deny)), ...Object.keys(obj(cfg.preset_rules)),
	]);
	for (const p of presets) {
		if (p === "_note") continue;   /* config.default.json 的说明键不是 preset */
		const known = knownByPreset ? (knownByPreset.get(p) ?? null) : null;
		const live = (n) => !known || known.has(n);
		const rulesRes = resolvePresetRules(cfg, p);
		const rules = rulesRes.ok ? rulesRes : null;
		const strictAllow = rules && Array.isArray(rules.allow) ? rules.allow : null;
		const explicitDeny = rules && Array.isArray(rules.deny) ? rules.deny : [];
		const { allowCfg } = resolveMainAllow(cfg, p);
		const effectiveAllow = strictAllow !== null ? strictAllow : allowCfg;
		if (effectiveAllow) {
			/* keep-only: 清单外的件不可见。成因按取值优先级归因: 严格面 > main_preset_allow[p] > 回落的共用键 preset_allow[p] */
			const listKey = strictAllow !== null ? `preset_rules[${p}].allow`
				: (Array.isArray(obj(cfg.main_preset_allow)[p]) ? `main_preset_allow[${p}]` : `preset_allow[${p}](回落)`);
			for (const n of PROTECTED_MAIN) {
				if (!live(n)) continue;
				if (explicitDeny.includes(n)) push(n, `preset_rules[${p}].deny`, p);
				else if (!effectiveAllow.includes(n)) push(n, listKey, p);
			}
			continue;
		}
		/* deny 模式: main_deny(已全局报过) ∪ 角色加裁(main_preset_extra_deny[p], 未配则回落 preset_extra_deny[p]) ∪ preset_rules[p].deny */
		const ownExtra = obj(cfg.main_preset_extra_deny)[p];
		const extraDeny = (Array.isArray(ownExtra) ? ownExtra : (Array.isArray(obj(cfg.preset_extra_deny)[p]) ? obj(cfg.preset_extra_deny)[p] : []));
		const extraKey = Array.isArray(ownExtra) ? `main_preset_extra_deny[${p}]` : `preset_extra_deny[${p}](回落)`;
		for (const n of PROTECTED_MAIN) {
			if (!live(n) || mainDeny.includes(n)) continue;
			if (explicitDeny.includes(n)) push(n, `preset_rules[${p}].deny`, p);
			else if (extraDeny.includes(n)) push(n, extraKey, p);
		}
	}
	return out;
}

/* ── v0.4 主会话裁剪: depth0 专用(只裁显式 main_deny + main_preset_extra_deny 名单,
 *     不进 lock/pending; v0.14.3 起 PROTECTED_MAIN 仅警示不剔除; 求交预过滤同子代理款,
 *     未知名静默记 missing 不炸) ── */
/* [v0.16.14] 当前生效 preset 读取: 优先宿主 agentPresets 的 Session projection
 * (presetForSession, 同步、随会话日志重建 ⇒ 重启 resume 后仍是最新选择), 回落 header.agentPreset(创建值)。
 * ★ 为什么不用 header: DSH 手选 preset 只 append agent-preset/selected 事件 + 更新 projection,
 *   **不改 header.agentPreset**(registry:42 明示"读 projection 不读 header") ⇒ header 冻结在创建值。
 *   旧版 gateMain/explain_gate 读 header ⇒ 切 preset 后工具面与归因都停在创建 preset
 *   (实测 session-<id>: cordis-deep→aigen-deep 不重裁, 生成四件仍被裁)。 */
function currentPreset(agent) {
	try {
		const reg = ROOT_CTX?.get?.("agentPresets");
		if (reg && typeof reg.presetForSession === "function" && agent?.session) {
			const p = reg.presetForSession(agent.session);
			if (typeof p === "string" && p) return p;
		}
	} catch { /* projection 未就绪/服务缺失 ⇒ 回落 header */ }
	return agent?.session?.header?.agentPreset || "";
}
function gateMain(agent, presetOverride) {
	let gateScopedRef = null; /* [2026-12-16 二轮修 P2-4] 失败回滚: 未登记 SCOPES 的新建 scope 必须 dispose */
	try {
		const cfg = readConfig();
		if (cfg && cfg.enabled === false) return { skipped: "disabled(配置开关)" };
		/* [v0.19.1] 主会话闸门三态(见 resolveMainGate): false ⇒ 主会话闸门跳过, 子代理治理照常
		 * (子代走 gateAgent 的 depth>0 分支, 根本不进本函数); 键缺省 ⇒ 沿用旧行为, 老用户零变化。 */
		const mg = resolveMainGate(cfg);
		if (mg.invalid !== null) reportMainGateInvalid(mg, "gateMain");
		if (!mg.on) return { skipped: "main_gate=false(主会话闸门显式关闭; 子代理治理照常)" };
		/* v0.7: preset 级治理上手开会话(depth0)——header.agentPreset 与子代路径同源
		 * (dsh-session :1055/:1840, 手选 preset 创建会话时写入)。语义:
		 *  - preset_allow[preset] 存在 → 正面清单制(restrict({allow}), main_deny 不再叠加
		 *    ——名单即意图; 治理手开 router/域会话的全局行工具叠加税);
		 *  - preset_extra_deny[preset] → 并入 main_deny 一起 deny(负面叠加制);
		 *  - 无 preset/无键 → 原 main_deny 逻辑不动(默认主会话行为不变)。 */
		const preset = (typeof presetOverride === "string" && presetOverride) ? presetOverride : currentPreset(agent);
		/* [v0.11] 主会话按角色独立键: main_preset_* 优先; 未配置回落 v0.7 共用键(手开场景现行为不变);
		 * 共用键今后语义=子代侧(Tab👥), main_preset_*=主会话侧(Tab🧭)——两场景可分别配置 */
		const mExtra = cfg?.main_preset_extra_deny?.[preset];
		/* 合法性回落(pick-first-valid)取代 ?? nullish 回落: main 键存在但非数组时回落共用键,
		 * 杜绝「非法值遮蔽合法共用键→静默 fail-open」; [] 仍=显式空正面清单(不回落) */
		const pickArr = (...cands) => { for (const c of cands) if (Array.isArray(c)) return c; return null; };
		/* [v0.15 §10] 正面清单取值链 = 纯函数 resolveMainAllow(可被探针真调;
		 * gateMain 不再自带一份取值逻辑 ⇒ 探针与生产**永不分叉**)。 */
		const { allowCfg, allowFallback } = resolveMainAllow(cfg, preset);
		/* [v0.15 §10 修·拆键] 回落可见化: 主会话侧未配 main_preset_allow 时回落共用键
		 * preset_allow[preset], 且该键在主会话侧是 keep-only 语义(main_deny 不叠加)
		 * —— 与子代理侧的"豁免"语义相反。
		 *
		 * ★ v0.15 变更(裁决③): 回落**行为不变**(行为逐字保真 ⇒ 零缩面),
		 *   但从「仅 warn 提示」升级为「**显式回落标记 + 台账事件 + 面板可见**」:
		 *   一张表两种强度是本插件的结构性缺陷, 回落读必须**可见可查**,
		 *   否则用户永远不知道自己配的 preset_allow 在主会话侧其实是正面清单。
		 *   台账记 allow-fallback 事件(列名+preset+件数)⇒ 面板可对账。
		 *   拆分动作(把 preset_allow[p] 复制成 main_preset_allow[p])由面板提供,
		 *   拆完后不再回落、不再告警 —— 见 gateSvc.splitAllow()。 */
		if (allowFallback) {
			warn(`主会话 preset "${preset}" 未配 main_preset_allow, 回落共用键 preset_allow[${preset}] → 该键在主会话侧按 keep-only 生效(main_deny 不叠加)【v0.15: 建议在面板执行「拆分」以消除双语义】`);
			try { audit({ ts: new Date().toISOString(), agentId: agent?.id, depth: 0, ev: "allow-fallback", scope: "main", preset, count: allowCfg.length }); } catch { /* noop */ }
		}
		const extraDeny = preset ? (pickArr(mExtra, cfg?.preset_extra_deny?.[preset]) || []) : [];
		/* [v0.15 §3.3] preset_rules(主会话侧) —— fail-loud 同子代侧。
		 * ★ exempt("auto") 在主会话侧**不适用**: gateMain 根本不查 lock/pending
		 *   (主会话无自动发现闸门)⇒ exempt 只对子代侧有意义, 配了也不改变主会话行为。
		 *   为免"配了像没配"的错觉, 这里显式提示一次。
		 * ★ allow(严格面)若已配 ⇒ 该 preset 的正面清单由它决定(显式 opt-in 严格模式);
		 *   未配 ⇒ 沿用存量 main_preset_allow / preset_allow(回落)。
		 */
		const mainRules = resolvePresetRules(cfg, preset);
		if (!mainRules.ok) {
			warn(`preset_rules["${preset}"] 配置非法 —— 该 preset 的 preset_rules **整体不生效**(不部分接受): ${mainRules.errors.join("; ")}`);
			try { audit({ ts: new Date().toISOString(), agentId: agent?.id, depth: 0, ev: "preset-rules-invalid", scope: "main", preset, errors: mainRules.errors.slice(0, 5) }); } catch { /* noop */ }
		}
		const mainRulesEff = mainRules.ok ? mainRules : null;
		if (mainRulesEff?.exempt?.length) {
			warn(`preset_rules["${preset}"].exempt 在主会话侧不适用(主会话无自动发现闸门)⇒ 已忽略该项(子代侧仍生效)`);
		}
		const strictAllow = Array.isArray(mainRulesEff?.allow) ? mainRulesEff.allow : null;
		const explicitDenyAll = Array.isArray(mainRulesEff?.deny) ? mainRulesEff.deny : [];
		/* [v0.19.2 §3·lead 裁定 C(2026-12-07)] 自身工具硬保护只在**无 keep-only 清单**的主会话生效: 正面清单不存在(下式为空)⇒ 从显式禁用里
		 * 剔除 dtg 自注册工具; 有清单(严格面 / main_preset_allow[preset] / 回落的 preset_allow[preset])= 用户另开的 preset, 按清单走, 不强制。
		 * 这里只剔不留痕 —— 留痕统一在下方 deny 模式分支的 wantedRaw 一处(三张负面名单合并后一次记)。 */
		const explicitDeny = (strictAllow !== null ? strictAllow : allowCfg) ? explicitDenyAll
			: stripSelfProtected(explicitDenyAll, null, { set: selfProtectedSet(cfg, preset) });
		/* 语义: 只认 config 显式名单(无 config/无字段=不裁; DEFAULT_MAIN_DENY 仅蓝本) */
		const deny = [...new Set([...(Array.isArray(cfg?.main_deny) ? cfg.main_deny : []), ...extraDeny, ...explicitDeny])];
		/* 正面清单来源优先级: 显式严格面(preset_rules.allow) > 存量 main_preset_allow/回落 */
		const effectiveAllow = strictAllow !== null ? strictAllow : allowCfg;
		if (!effectiveAllow && !deny.length) return { skipped: "depth0(无 main_deny/无 preset 键)" };
		const parentCtx = agent?.ctx;
		if (!parentCtx || typeof parentCtx.extend !== "function") {
			warn(`main.ctx 缺失 —— 跳过 ${agent?.id}`);
			return { skipped: "no-agent-ctx" };
		}
		const scoped = createScope(parentCtx, agent);
		gateScopedRef = scoped;
		const sctx = scoped.ctx;
		const tools = sctx.get("tools");
		if (!tools || typeof tools.restrict !== "function" || typeof tools.view !== "function") {
			try { scoped.dispose?.(); } catch { /* noop */ }
			warn(`main scoped tools 句柄缺失 —— 跳过 ${agent?.id}`);
			return { skipped: "no-tools-service" };
		}
		/* v0.4.6: view 参数=scope key(agent 对象); 传 sctx 是错参(恒读纯全局层) */
		const known = tools.view(agent).restrictableNames;
		/* [tools-guard] 统一 MCP 策略(单一事实源)。
		 *   展开腿的来源 = 该 agent 此刻已注册的**全部**工具名(继承层 + 自有层): eager 模式的 MCP 工具在继承层,
		 *   按需加载(on-demand)的在自有层 —— 两者都靠这一份名集展开成具体名。
		 *   前缀腿(mcp__<server>__)覆盖「尚未注册」的那些(展开不出来 ⇒ 只能靠前缀)。 */
		const mcpPol = mcpPolicyOf(cfg);
		const allKnown = (() => { try { return tools.view(agent)?.knownNames || known; } catch { return known; } })();
		const mcpDenyNames = mergeMcpDeny([], mcpPol, allKnown);
		const mcpDenySet = new Set(mcpDenyNames);
		const mcpCatalog = mcpCatalogEntries(mcpPol);   /* hide_catalog ⇒ 目录段(section:mcp:<server>:tools)作废条目 */
		let mode = "deny", applicable = [], missing = [], blocked = [];
		/* [v0.17.0] 该 agent 的自有层名集(gate 时已知的那部分; 晚注册件进 rule.deferred) */
		const ownNow = ownLayerNamesOf(agent);
		let ctxRule = null;
		/* [R8] wanted 提升为函数级: deny 分支的完整名单(含 missing), 块外的执行 guard 要引用它。
		 * ★ 不能留在 else{} 内声明 —— 块级 const 在块外不可见(实测 node 最小复现: deny 模式必抛
		 *   ReferenceError: wanted is not defined; allow 模式因不求值而侥幸不抛 ⇒ 探针只红 deny 场景)。 */
		let wanted = [];
		let selfKept = [];   /* [v0.19.2] 显式空正面清单(全裁)时仍保留可见的 dtg 自注册工具(写回 allow / 台账 / 日志用) */
		if (effectiveAllow) {
			mode = "allow";
			/* ★ [v0.15 §3.3] keep-only 与显式 deny 的叠加语义:
			 *   keep-only(正面清单)=「只留清单内的件」; 显式 deny = 「再把这几件也去掉」。
			 *   ⇒ 最终面 = 正面清单 ∖ 显式 deny。
			 *   ★ 两通道**不合并成一张表**: 正面清单决定"保留谁", deny 决定"再去掉谁",
			 *     两者在不同层表达不同意图(用户明确要求的能力 vs 明确不要的能力)。
			 *   实现: 先按 allow 收窄, 再对 allow∩deny 的件**单独**用 deny 通道裁 ——
			 *     但 restrict() 的 allow/deny 在同一次调用里是**并集语义**
			 *     (dsh-tools:392-394: allow 未命中 ⇒ 不准入; deny 命中 ⇒ 不准入)
			 *     ⇒ 一次调用同时给 allow 与 deny 即可实现 ∖。
			 *   ⚠ 但 deny 里若含**不在 allow 内**的件, 它们已被 allow 裁掉 ⇒ 无影响。
			 */
			/* [v0.17.0] keep-only 是工具面的正面清单, 对段/上下文没有「名单外全裁」的定义 ⇒ 不猜(那会把 harness:identity 等一并裁掉)。
			 * [v0.20.1 改义·用户裁决 2026-12-09「手开的 cua-deep 应该可以正常 CUA」] 正面清单里**显式点名**的段/上下文 =
			 *   该角色主会话的**显式保留**: 负面名单(main_deny / 角色加裁)里的同名条目不再作废它。
			 *   此前(v0.17.0 起)这里是「不支持 ⇒ 忽略 + 台账 context-rule-unsupported」, 而 v0.18.7 又让负面名单里的段全量生效
			 *   ⇒ 想连工具带配套段一起保留的角色(手开 cua-deep: 清单里有 cua_run_code 与 section:computer-use:dsh-cua)
			 *   被 main_deny 的同名段作废成「工具在、指引没了」。保留语义与工具面的「名单即意图」同源;
			 *   名单外的段仍不猜(只裁负面名单里点名的)。
			 * ★ 优先级: preset_rules[p].deny 显式点名的段/上下文**照裁**(显式 deny = 明确不要, 与工具面的「正面清单 ∖ 显式 deny」同序)。 */
			const ctxKept = [...new Set(effectiveAllow.filter(isContextName))];
			/* 保留判定按「种类:裸名」规范化键比较 —— 与 applyContextRule 的段/上下文匹配同口径(别名「section: x 」≡「section:x」);
			 * 按原样字符串比较会让别名条目「保留了却保留不住」(负面名单按裸名裁、保留按原样不认)。 */
			const ctxKeptKeys = new Set(ctxKept.map(bareContextKey).filter(Boolean));
			if (ctxKept.length) {
				log(`主会话 preset "${preset}" 的正面清单显式保留段/上下文(负面名单里的同名条目不再作废它; preset_rules.deny 点名的仍裁): ${ctxKept.join(",")}`);
				try { audit({ ts: new Date().toISOString(), agentId: agent?.id, depth: 0, preset, ev: "context-rule-keep", severity: "info", scope: "main", mode: "allow", names: ctxKept }); } catch { /* noop */ }
			}
			const allowTools = effectiveAllow.filter((n) => !isContextName(n));
			/* [tools-guard] 统一 MCP 策略命中件**不留在正面清单里**(全局硬策略 ⇒ keep-only 也裁它;
			 *   未命中时 applicable 与改动前逐条一致)。 */
			applicable = allowTools.filter((n) => known.has(n) && !mcpDenySet.has(n));
			missing = allowTools.filter((n) => !known.has(n));
			/* allow 模式(正面清单制)下传给上下文/自有层规则的名单 —— 与下面的 restrict / guard 分工:
			 *   ① 段/上下文前缀条目: 取负面名单(main_deny + preset_extra_deny + preset_rules.deny)里点名的全部前缀条目,
			 *      再剔除正面清单显式保留的(见上 ctxKept; preset_rules.deny 点名的仍裁 —— [v0.20.1])。
			 *      "main_deny 不叠加"是存量语义, 但它只约束**工具面**(allow ∖ 显式 deny 由 restrict 实现), 不该连带
			 *      段/上下文一起放过: 否则同名工具本体被裁、配套说明段却每个工具步反复下发(实测 2026-12-05:
			 *      standard preset 带 main_preset_allow.standard ⇒ main_deny 里的 section:computer-use:dsh-cua 被忽略,
			 *      该段 13,850B 占全会话 23,358B 的 59%)⇒「工具裁了、配套段没裁」的半裁状态。
			 *      不扩大裁剪面: 正面清单对段/上下文仍无「名单外全裁」的定义(见上方 ctxKept 处"不猜名单外的段全裁"),
			 *      这里只让**负面名单里已显式点名**的段/上下文被裁。
			 *   ② 工具名: **只取显式 deny 通道**(preset_rules.deny)。
			 *      原因: restrict({allow, deny}) 只够得着可裁集(全局/preset 层)里的件; 显式 deny 点名的**自有层**
			 *      非 MCP 件(如 cua_run_code)不在可裁集 ⇒ restrict 够不着, 必须经自有层规则(定义隐藏 + guard 拒调)
			 *      才与「最终面 = 正面清单 ∖ 显式 deny」一致。
			 *   ③ main_deny / main_preset_extra_deny 里的工具名**不传**: 正面清单制下这两档不叠加(存量语义);
			 *      deriveContextRule 对工具名只加不减(known 命中即跳过; 非 known 的进 ownTools/deferred,
			 *      会影响自有层工具可见性与 guard 判定)⇒ 传了会借自有层通道越权多裁。 */
			const ctxNegative = [...new Set([
				...(Array.isArray(cfg?.main_deny) ? cfg.main_deny : []),
				...extraDeny,
			])].filter(isContextName);
			const ctxDenyAll = [...new Set([
				...ctxNegative.filter((n) => !ctxKeptKeys.has(bareContextKey(n))),   /* [v0.20.1] 正面清单显式保留的段/上下文不再被负面名单作废(按规范化键比较) */
				...explicitDeny.filter(isContextName),                 /* 显式 deny 点名的照裁(与保留同名者也裁: 显式 deny 胜) */
				...explicitDeny.filter((n) => !isContextName(n)),     /* 显式 deny 点名的自有层工具名(见下 ②) */
				...mcpDenyNames,                                       /* [tools-guard] 统一 MCP 策略(展开腿 + deny_tools) */
				...mcpCatalog,                                         /* [tools-guard] hide_catalog ⇒ on-demand 目录段作废 */
			])];
			ctxRule = applyContextRule(agent, ctxDenyAll, "main_deny+preset_extra_deny+preset_rules.deny(keep-only 模式: 段/上下文取负面名单点名的条目, 正面清单显式保留的除外)∪mcp_policy", { known, ownNow, mcp: mcpPol });
			const denyHit = applicable.filter((n) => explicitDeny.includes(n));
			blocked = denyHit.filter((n) => PROTECTED_MAIN.has(n));
			if (blocked.length) warn(`preset_rules.deny 含主会话核心能力(已照裁, 提醒): ${blocked.join(",")}`);
			/* [v0.18.0] 无条件 restrict(含 applicable=[]): dsh-tools 的 allow 是「不在集合内即不准入」
			 * (dsh-tools:393) ⇒ `allow: []` = 可裁集全裁, 与 composed 子代款(「allowList 允许为空=裁光全局层」)同义。
			 * 旧守卫 `if (applicable.length > 0)` 让「正面清单为空 / 清单内工具均未注册」的主会话**一件不裁**
			 * (继承层全可见 = fail-open, 与「名单即全部」的承诺相反; 只剩 MCP guard 还在按清单拒)。
			 * 面板保存会丢弃空清单 ⇒ 该态只能由手写配置产生; 现网清单均非空且含已注册件 ⇒ 零存量影响。 */
			if (applicable.length === 0) {
				/* [v0.18.0·第六轮] 全裁态必须可见: 没有这条, 用户只能从「工具全没了」反推。missing 非空 = 清单里的名字此刻都没注册(工具改名 / 拼写), 同样如实报。 */
				warn(`主会话 preset "${preset}" 的正面清单为空或清单内工具均未注册(allow=${allowTools.length} missing=${missing.length}) ⇒ 可裁集全裁(只留不可裁件与自有层件; 按需 MCP 件仍由 guard 按清单拒)`);
				try { audit({ ts: new Date().toISOString(), agentId: agent?.id, depth: 0, ev: "keep-only-empty", scope: "main", preset, allow: allowTools.length, missing: missing.slice(0, 20) }); } catch { /* noop */ }
			}
			{
				/* 显式 deny 与正面清单求交(∖); 不在 allow 内的 deny 件无需再传(已被裁) */
				const effectiveDenyList = explicitDeny.filter((n) => applicable.includes(n));
				/* [v0.19.2·lead 边角修正] 显式**空**正面清单 = 该 preset 主会话全裁, 但不是「另开的名单制 preset」: 全裁场景正是要保留管理入口的情形 ⇒
				 * 仍注册的 dtg 自注册工具并回 allow(restrict({allow}) 本会把可裁集全裁, 自身工具也在其中); 显式 deny 点名的自身工具也不走 deny 通道
				 * (上面的求交按用户清单算, 空清单 ⇒ 恒空)。记台账 self-protected-strip(info)。清单非空 ⇒ 维持名单制(清单外的自身工具不可见, 仅写侧提示)。 */
				if (Array.isArray(effectiveAllow) && effectiveAllow.length === 0) {
					selfKept = [...selfProtectedSet(cfg, preset)].filter((n) => known.has(n) && !applicable.includes(n));
					if (selfKept.length) {
						for (const n of selfKept) applicable.push(n);
						const key = strictAllow !== null ? `preset_rules[${preset}].allow` : (allowFallback ? `preset_allow[${preset}](回落)` : `main_preset_allow[${preset}]`);
						warn(`主会话 preset "${preset}" 的正面清单为空(可裁集全裁), dtg 自注册工具照常可见(硬保护: 管理入口不随全裁消失; 经 ${key}): ${selfKept.join(",")}`);
						try { audit({ ts: new Date().toISOString(), agentId: agent?.id, depth: 0, preset: preset || "(main)", ev: "self-protected-strip", severity: "info", scope: "main:depth0", key, names: selfKept.slice() }); } catch { /* noop */ }
					}
				}
				if (effectiveDenyList.length > 0) tools.restrict({ allow: applicable, deny: effectiveDenyList });
				else tools.restrict({ allow: applicable });
			}
		} else {
			/* [v0.14.3 修·用户裁定] 保护集从**硬剔除**改为**警示但不阻断**。
			 * 旧形态: main_deny / main_preset_extra_deny 里的保护件被**直接剔除**
			 *   ⇒ 用户勾了没反应(host 悄悄丢弃)⇒ "保存成功却没生效"的回弹错觉,
			 *   且与正面清单通道(main_preset_allow)行为矛盾(实测: 同一件 read,
			 *   负面路径禁不掉、正面路径能禁掉)⇒ 同一能力两种结果, 不可解释。
			 * 新形态: 保护件**照裁**, 但 warn + 台账记 blockedProtected 名单, 让用户
			 *   知道"你禁的是主会话核心能力, 会话可能瘫"。用户裁定: **所有工具都应
			 *   能在 preset 中禁用; 全禁只剩 chatbot 也没问题** ⇒ 工具面治理不该
			 *   替用户做"手滑保护"决定, 只该如实执行并告知后果。
			 * ★ 保留 PROTECTED_MAIN 这个集合的**唯一用途**降级为"警示白名单"
			 *   (前端也用它做提示文案), 不再是裁剪闸。 */
			/* [tools-guard] 统一 MCP 策略并入本路径的负面名单(展开腿 + deny_tools; 位置在豁免集之外 ⇒ 不被豁免)。 */
			const wantedRaw = stripSelfProtected([...new Set([...deny, ...explicitDenyAll, ...mcpDenyNames])], agent?.id, { scope: "main:depth0", depth: 0, set: selfProtectedSet(cfg, preset) });   /* [v0.19.2] 自身工具硬保护(仅无 keep-only 的主会话, 即本 deny 模式分支): 从 main_deny ∪ 角色加裁 ∪ preset_rules.deny 的并集里剔除 dtg 自注册工具并留痕 */
			blocked = wantedRaw.filter((n) => PROTECTED_MAIN.has(n));
			if (blocked.length) warn(`main_deny 含主会话核心能力(已照裁, 提醒): ${blocked.join(",")}`);
			wanted = wantedRaw;   /* [v0.14.3] 不再剔除保护件; [R8] 改赋值(声明已提升至函数级) */
			/* [v0.17.0] 名单分流: 带前缀的进上下文规则; 不带前缀且属自有层的进自有层规则; 其余照旧走 restrict */
			/* [tools-guard] 目录段条目(hide_catalog)与策略件一并进上下文规则 ⇒ 段作废 + 自有层/按需件隐藏与拒调。 */
			const denyWithMcp = [...new Set([...wantedRaw, ...mcpCatalog])];
			ctxRule = applyContextRule(agent, denyWithMcp, "main_deny∪角色加裁(main_preset_extra_deny)∪preset_rules.deny∪mcp_policy", { known, ownNow, mcp: mcpPol });
			wanted = splitContextNames(denyWithMcp).tools;
			applicable = wanted.filter((n) => known.has(n));
			missing = wanted.filter((n) => !known.has(n) && !ctxRule.ownTools.has(n));
			if (applicable.length > 0) tools.restrict({ deny: applicable });
		}
		const visibleAfter = tools.view(agent).visible.size;
		/* [R8] 执行 guard: 治理 MCP 按需加载进来的 own 层工具。策略与上面的 restrict 同模式同集合:
		 *   deny  模式 ⇒ 名单 = wanted(main_deny ∪ preset_extra_deny ∪ preset_rules.deny), **含 missing** ——
		 *          未加载的 on-demand 工具此刻就在 missing 里(restrict 因未知名用不上它们), 由 guard 接住;
		 *   allow  模式 ⇒ 名单 = effectiveAllow(keep-only: 不在面内的 MCP 工具一律拒)。
		 * [v0.17.0] 策略多带 ownTools/deferred: 名单点名的自有层工具(非 MCP)调用即拒。
		 * guard 绑在 scoped.ctx 的 fiber 上, 随 SCOPES 的 dispose 自动卸载。 */
		let guardRec = null;
		if (mode === "deny") guardRec = attachOndemandGuard(tools, { mode: "deny", names: new Set(wanted), ownTools: ctxRule.ownTools, deferred: ctxRule.deferred, mcp: mcpPol }, agent.id);
		else if (mode === "allow") guardRec = attachOndemandGuard(tools, { mode: "allow", names: new Set(effectiveAllow.filter((n) => !isContextName(n))), ownTools: ctxRule.ownTools, deferred: ctxRule.deferred, mcp: mcpPol }, agent.id);
		SCOPES.set(agent.id, scoped);
		const rec = { ts: new Date().toISOString(), agentId: agent.id, depth: 0, preset: preset || "(main)", mode, denied: mode === "allow" ? effectiveAllow.length : applicable.length, allowed: mode === "allow" ? applicable.length : undefined, pendingDenied: [], missing, visibleAfter, ...(blocked.length ? { blockedProtected: blocked } : {}) };
		/* [tools-guard] 统一 MCP 策略的生效痕迹(只在策略启用时记; 未启用 ⇒ 台账与改动前逐条一致) */
		if (mcpPol.active) rec.mcpPolicy = { denyServers: mcpPol.denyServers, denyTools: mcpPol.denyTools, hideCatalog: mcpPol.hideCatalog, expanded: mcpDenyNames.length };
		if (guardRec) rec.ondemandGuard = mode;
		const ctxSum = contextRuleSummary(ctxRule);
		if (ctxSum.sections || ctxSum.contexts || ctxSum.ownTools || ctxSum.deferred) rec.contextRule = ctxSum;
		/* 降级标注: 仅当本会话名单里确有 MCP 件时才记(避免每条台账都带噪声)。
		 * ★ effectiveAllow 在 deny 模式下为 null, 必须兜数组再展开(直接展开 null 会抛 TypeError,
		 *   把这里变成「主会话裁剪异常」)。 */
		else if ([...missing, ...applicable, ...(Array.isArray(effectiveAllow) ? effectiveAllow : [])].some((n) => MCP_NAME_RE.test(String(n))) ) rec.ondemandGuard = "unavailable";
		/* [v0.15 §10] 回落标记入台账 ⇒ 面板可对账「哪些 preset 还在用双语义回落」 */
		if (allowFallback) rec.allowFallback = true;
		/* [v0.15 §3.3] preset_rules 生效痕迹 */
		if (mainRulesEff) {
			if (explicitDeny.length) rec.rulesDeny = explicitDeny.length;
			if (strictAllow !== null) rec.rulesStrictAllow = strictAllow.length;
		}
		audit(rec);
		log(`主会话裁剪: ${agent.id.slice(0, 24)} preset=${preset || "(main)"} mode=${mode} ${mode === "allow" ? `allow=${applicable.length}/${effectiveAllow.length}${selfKept.length ? ` 自身工具保留=${selfKept.length}` : ""}` : `deny=${applicable.length}`}${missing.length ? ` 缺名=${missing.length}` : ""}${blocked.length ? ` 核心能力照裁=${blocked.length}` : ""}${allowFallback ? " [allow回落]" : ""}${strictAllow !== null ? " [严格面]" : ""} 面=${rec.visibleAfter}${rec.contextRule ? ` 上下文[段${rec.contextRule.sections}/文${rec.contextRule.contexts}/自有层${rec.contextRule.ownTools}${rec.contextRule.deferred ? "/待核验" + rec.contextRule.deferred : ""}]` : ""}`);
		return rec;
	} catch (e) {
		/* fail-open: 主会话裁剪失败绝不阻断启动; [v0.8.4 P1] 补台账让失败可对账 */
		if (gateScopedRef && SCOPES.get(agent?.id) !== gateScopedRef) { try { gateScopedRef.dispose?.(); } catch { /* noop */ } }
		warn(`主会话裁剪异常(${agent?.id}): ${String((e && e.message) || e)}`);
		try { audit({ ts: new Date().toISOString(), agentId: agent?.id, depth: 0, ev: "gate-error", scope: "main", err: String((e && e.message) || e).slice(0, 200) }); } catch { /* noop */ }
		return { error: String((e && e.message) || e) };
	}
}

/* [2026-12-16 二轮修 P2-2] 沿 parentSession/agent lineage 找祖先主会话(depth0); 找不到返回 null。
 * 取代旧的「在 agents.list() 里挑 visible 最大的 depth0」——后者跨会话取定义会污染补挂源。 */
function agentById(agents, id) {
	if (!id) return null;
	try { if (typeof agents?.get === "function") { const a = agents.get(id); if (a) return a; } } catch { /* noop */ }
	try {
		const list = typeof agents?.list === "function" ? agents.list() : null;
		if (Array.isArray(list)) for (const a of list) {
			const sid = a?.session?.id ?? a?.session?.header?.id ?? a?.session?.header?.sessionId ?? a?.id;
			if (String(sid) === String(id) || String(a?.id) === String(id)) return a;
		}
	} catch { /* noop */ }
	return null;
}
function lineageMainAgent(start, agents) {
	let cur = start;
	const seen = new Set();
	for (let i = 0; i < 16 && cur; i++) {
		const h = cur?.session?.header;
		if ((h?.delegationDepth ?? 1) === 0) return cur;
		const pid = h?.parentSession;
		if (!pid || seen.has(String(pid))) break;
		seen.add(String(pid));
		cur = agentById(agents, pid);
	}
	return null;
}

/* [v0.13.2] 派发时快照主会话的工具定义(补挂源)。
 * 为什么在派发侧抓而不是在子代创建时读实时面:
 *   子代创建时读主会话实时面 → 主会话面一变(改 main_deny / pending 进件 /
 *   新工具出现), 补挂就补不上 → 子代理面跟着漂移(实测同标签 literature-lead
 *   的面在 23 与 25 之间跳)。快照后, 已派出的子代理(含续派/冷恢复)都用这份
 *   快照补挂 → 面稳定不变, 与主会话此后怎么变无关。
 *
 * 取法: 借父 agent 的 ctx 建一个临时 scope 拿 tools 句柄, 再沿 parentSession lineage
 * 找祖先主会话(找不到用父自身视图; 不在全局 agents.list() 里跨会话挑 visible 最大)。
 * 失败不阻断派发 —— gateComposed 会回落到实时面。
 *
 * @param {object} parent 派发的父 agent
 * @param {Array<Set<string>>} allowLists 各子代理的 allow 名单(取并集抓定义)
 * @returns {Map<string, object>|null} 工具名 → 定义
 */
function captureMainToolDefs(parent, allowLists) {
	try {
		const names = new Set();
		for (const s of allowLists) for (const n of s) names.add(n);
		if (!names.size) return null;
		const parentCtx = parent?.ctx;
		if (!parentCtx || typeof parentCtx.extend !== "function") return null;
		const scoped = createScope(parentCtx, parent);
		try {
			const sctx = scoped.ctx;
			/* sctx 可能是裁剪过的 scope, 不保证有 get —— 缺了就退回父 ctx / ROOT_CTX */
			const sGet = (n) => {
				if (typeof sctx?.get === "function") { try { return sctx.get(n); } catch { /* fallthrough */ } }
				try { return parentCtx.get?.(n); } catch { /* fallthrough */ }
				return ROOT_CTX?.get?.(n);
			};
			const tools = sGet("tools");
			if (!tools || typeof tools.view !== "function") return null;
			/* [2026-12-16 二轮修 P2-2] 只沿 parentSession lineage 找祖先主会话; 不再在全局 agents.list() 里
			 * 按 visible 最大跨会话挑选(会把别的会话的自有层定义带过来)。找不到 ⇒ 用父自己的面兜底。 */
			const agents = sGet("agents");
			const lineageMain = lineageMainAgent(parent, agents);
			const viewSrc = lineageMain ? tools.view(lineageMain) : tools.view(parent);
			const defs = new Map();
			for (const n of names) {
				try {
					const def = viewSrc?.visible?.get(n) || viewSrc?.registrations?.get(n)?.definition;
					if (def) defs.set(n, def);
				} catch { /* 单个名字失败不影响其余 */ }
			}
			return defs.size ? defs : null;
		} finally {
			try { scoped.dispose?.(); } catch { /* noop */ }
		}
	} catch (e) {
		warn(`composed 快照采集失败(退回实时面): ${String((e && e.message) || e)}`);
		return null;
	}
}

/* ── composed 子代裁剪: allow(keep-only)+补挂双轨 ──────────────────────
 * 宿主 API 语义(源码核实):
 *   ① restrict({allow}) 只作用继承层(全局+祖先层); own 层(子代自注册=preset 行/
 *      补挂)豁免 restrictions 且直接 visible;
 *   ② view(scope) 参数是 **scope key(agent 对象)**——传 ctx 则层链为空,
 *      恒读纯全局层(错参会让裁剪结果读不出来; restrict 自身按 scope 正确解析
 *      key, 故常规 deny 裁剪一直真实生效);
 *   ③ 子代绑空壳(dtg-shell, 零工具行) ⇒ own 层无 preset 工具行,
 *      最终面 = 全局层×allow裁剪 + 补挂 own 层, 精确可控;
 *   ④ 补挂定义来源: 任意 tools 实例 .view(mainAgent)——层注册表是单例,
 *      按传入 key 寻址与调用实例无关; 主会话 own 层
 *      (preset 行 web/read 等)的定义由此取得, tools.register(def) 注册到
 *      子代 own 层(scopeOf(sctx)=agent key)。 */
function gateComposed(agent, cap, depth) {
	log(`[composed-debug] gateComposed 入口 agent.id=${agent?.id} label=${cap.label}`);
	/* [v0.19.2 §4.6] enabled:false ⇒ 组装闸门不裁: 与 gateMain / gateAgent 同口径 —— 不建作用域、不动工具面、
	 * 不留 PENDING_CAPS(否则 explainOndemandGuard 会按「组装子代」给这个 agent 报 guard 策略, 与实际不符)。 */
	const cfgG = readConfig();
	if (cfgG && cfgG.enabled === false) { PENDING_CAPS.delete(agent?.id); return { skipped: "disabled(配置开关)" }; }   /* [审查 S7] 早退前清预挂, 避免重新启用后残留 */
	let scopedBuilt = null;   /* [v0.17.0 复核修] 记住本次建的作用域: 异常落回常规裁剪时必须拆掉(见 catch) */
	try {
		const parentCtx = agent?.ctx;
		if (!parentCtx || typeof parentCtx.extend !== "function") {
			PENDING_CAPS.delete(agent?.id);
			warn(`composed.ctx 缺失 —— 退常规裁剪 ${agent?.id}`);
			return { skipped: "no-agent-ctx" };
		}
		const scoped = createScope(parentCtx, agent);
		scopedBuilt = scoped;
		const sctx = scoped.ctx;
		const tools = sctx.get("tools");
		if (!tools || typeof tools.restrict !== "function" || typeof tools.view !== "function" || typeof tools.register !== "function") {
			try { scoped.dispose?.(); } catch { /* noop */ }
			PENDING_CAPS.delete(agent.id);
			warn(`composed tools 句柄缺失 —— 退常规裁剪 ${agent.id}`);
			return { skipped: "no-tools-service" };
		}
		/* [2026-12-16 二轮修 P2-2] 补挂定义来源: 只沿 parentSession lineage 找祖先主会话
		 * (不再全局 visible 最大挑选); 找不到用 cap.parent(派发父)自身视图兜底。 */
		let mainAgent = null;
		try {
			const agents = sctx.get("agents") || ROOT_CTX?.get?.("agents");
			mainAgent = lineageMainAgent(agent, agents);
			if (!mainAgent && cap?.parent) mainAgent = cap.parent;
		} catch (e) { warn(`agents 枚举失败(补挂降级为纯裁剪): ${String((e && e.message) || e)}`); }
		const known = tools.view(agent).restrictableNames;
		/* [v0.13.4 P0-B] baseline 兜底差集(防御纵深第二层): 入口闸已拒绝 baseline
		 * 件, 这里兜旧版残留预挂/派发后配置变更/异常构造的 cap —— 不入 keep-only、
		 * 不补挂, warn+audit(不静默)。dispatch_composed 单件豁免与入口闸同口径
		 * (级联机制自身受双闸闭环, 保 lead 标签工作)。baseline 以 readConfig 生效值
		 * 为准, 勿硬编码常量。 */
		/* cfgG 已在函数顶部读取(§4.6 enabled 早退用), 此处不再重读 */
		const BASE = new Set(Array.isArray(cfgG?.baseline_deny) ? cfgG.baseline_deny : DEFAULT_BASELINE);
		BASE.delete("dispatch_composed");
		const blockedBase = [...cap.allow].filter((n) => BASE.has(n));
		if (blockedBase.length) {
			warn(`composed baseline 底线拦截(label=${cap.label}): ${blockedBase.join(",")} —— 不入 allow/不补挂`);
			try { audit({ ts: new Date().toISOString(), agentId: agent.id, depth, ev: "composed-baseline-block", label: cap.label, names: blockedBase }); } catch { /* noop */ }
		}
		const allowList = [...cap.allow].filter((n) => known.has(n) && !BASE.has(n));
		const dropped = cap.allow.size - allowList.length - blockedBase.length;
		/* ① 裁继承层: keep-only(allowList 允许为空=裁光全局层, 面全靠补挂) */
		tools.restrict({ allow: allowList });
		/* ② 补挂: 不在可裁集的目标名(preset 行工具), 从**派发时快照的定义**注册到
		 * 子代 own 层(豁免 restrictions, 直接 visible)。
		 * [v0.13.2] 优先用快照(cap.defs): 派发时抓一次主会话的定义, 之后子代理面
		 * 与主会话实时面解耦 —— 续派/并行时主会话面变了也不影响子代理面
		 * (旧形态取实时主会话面 → 同标签的子代理面在 23 与 25 之间漂移)。
		 * 快照缺失时回落实时主会话面(兼容旧预挂记录)。 */
		const supplemented = [];
		let mainView = null;
		if (mainAgent) { try { mainView = tools.view(mainAgent); } catch (e) { warn(`主会话 view 失败: ${String((e && e.message) || e)}`); } }
		const snap = cap.defs instanceof Map ? cap.defs : null;
		let fromSnap = 0, fromLive = 0;
		for (const name of cap.allow) {
			if (BASE.has(name)) continue; /* baseline 兜底已拦(上文 warn+audit), 双保险不 register */
			if (known.has(name)) continue; /* 已在可裁集, restrict 已保留 */
			try {
				const def = (snap && snap.get(name)) || mainView?.visible?.get(name) || mainView?.registrations?.get(name)?.definition;
				if (def) {
					tools.register(def); /* 注册到子代 own 层(scopeOf(sctx)=agent) */
					supplemented.push(name);
					markDtgRegistered(agent.id, name); /* [v0.17.0] dtg 自己补挂的 own 层件豁免自有层治理 */
					if (snap && snap.has(name)) fromSnap++; else fromLive++;
				} else {
					warn(`composed 补挂无定义(${name}): 快照与主会话面都没有 —— 弃(面外)`);
				}
			} catch (e) {
				warn(`composed 补挂失败(${name}): ${String((e && e.message) || e)}`);
			}
		}
		const visibleAfter = tools.view(agent).visible.size;
		/* [R8] 执行 guard(keep-only 口径): composed 子代的面 = cap.allow ∖ baseline 兜底差集。
		 * 不在其中的 mcp__ 工具 —— 含之后经 load_tools 加载进 own 层的 —— 调用即拒。
		 * 用**原始 cap.allow**(扣除 BASE)而非过滤后的 allowList: allowList 已剔除「派发时未注册」的名,
		 * 而 on-demand 工具恰属此类, 用它会误拒本就在面内的件; 但 baseline 件必须扣除,
		 * 否则被入口闸明确拦下的底线件可经 load_tools 绕过。dtg 补挂的 own 层工具均在面内 ⇒ 放行。 */
		/* [v0.17.0] 上下文/自有层规则: composed 子代的负面通道 = baseline ∖ dispatch_composed(与入口闸/兜底同口径);
		 * 补挂件已登记 registered ⇒ 豁免。放在补挂之后: 规则派生要看到完整的自有层名集。 */
		const composedAllow = composedGuardNames(cap.allow, BASE); const mcpPolC = mcpPolicyOf(cfgG); const mcpDenyC = mergeMcpDeny([], mcpPolC, (() => { try { return tools.view(agent)?.knownNames || known; } catch { return known; } })());
		const ctxRule = applyContextRule(agent, [...BASE, ...mcpDenyC, ...mcpCatalogEntries(mcpPolC)], "baseline_deny(composed 子代; dispatch_composed 豁免)∪mcp_policy", { known, ownNow: ownLayerNamesOf(agent), ownAllow: composedAllow, mcp: mcpPolC }); /* [2026-12-16 二轮修 P1-1] composed keep-only 的 own 层白名单(guard 与定义过滤同集) */
		const guardRec = attachOndemandGuard(tools, { mode: "allow", names: composedAllow, ownAllow: composedAllow, ownTools: ctxRule.ownTools, deferred: ctxRule.deferred, mcp: mcpPolC }, agent.id);
		SCOPES.set(agent.id, scoped);
		const rec = {
			ts: new Date().toISOString(), agentId: agent.id, depth,
			preset: `(composed:${cap.label})`, allowed: allowList.length,
			droppedUnknown: dropped, baselineBlocked: blockedBase.length, visibleAfter, knownCount: known.size,
			supplemented: supplemented.length, supplementedNames: supplemented,
			ondemandGuard: guardRec ? "allow" : "unavailable",
			/* [v0.13.2] 补挂来源与认领次数: 快照优先(面稳定), used>1 = 该子代理被续派过 */
			supplementedFromSnapshot: fromSnap, supplementedFromLive: fromLive, claimCount: cap.used || 1,
		};
		{ const s = contextRuleSummary(ctxRule); if (s.sections || s.contexts || s.ownTools || s.deferred) rec.contextRule = s; }
		audit(rec);
		log(`composed 裁剪: ${agent.id.slice(0, 24)} 面标签=${cap.label} allow=${allowList.length}/${known.size}(可裁)+补挂${supplemented.length} 面=${rec.visibleAfter}${dropped ? ` 丢弃未知=${dropped}` : ""}${blockedBase.length ? ` baseline拦=${blockedBase.length}` : ""}`);
		return rec;
	} catch (e) {
		PENDING_CAPS.delete(agent?.id);
		/* [2026-12-16 二轮修 P1-2] composed 失败不得回退常规 deny 面(比 keep-only 宽): 退最小面——
		 * 在本次作用域上把可裁集全裁(restrict allow:[]) + ownAllow 空集规则(自有层定义隐藏) + 空白名单 guard(调用拒)。
		 * 最小面兜底失败才退回旧 {error}(调用方会落常规 deny)。 */
		let minimal = false;
		try {
			const fbTools = scopedBuilt && scopedBuilt.ctx ? scopedBuilt.ctx.get("tools") : null;
			if (fbTools && typeof fbTools.restrict === "function" && typeof fbTools.view === "function") {
				let fbKnown = null; try { fbKnown = fbTools.view(agent)?.restrictableNames || null; } catch { /* noop */ }
				try { fbTools.restrict({ allow: [] }); minimal = true; } catch { try { fbTools.restrict({ deny: fbKnown ? [...fbKnown] : [] }); minimal = true; } catch { /* noop */ } }
				if (minimal) {
					try { applyContextRule(agent, [...BASE], "composed-fallback 最小面(全裁)", { known: fbKnown, ownNow: ownLayerNamesOf(agent), ownAllow: new Set() }); } catch { /* noop */ }
					try { attachOndemandGuard(fbTools, { mode: "allow", names: new Set(), ownAllow: new Set(), ownTools: new Set(), deferred: new Set() }, agent?.id); } catch { /* noop */ }
					try { SCOPES.set(agent?.id, scopedBuilt); } catch { /* noop */ }
				}
			}
		} catch { /* noop */ }
		if (!minimal && scopedBuilt) {
			/* 最小面兜底做不了(无 tools 句柄等): 仍按旧法拆干净作用域, 不留下双 guard */
			try { if (SCOPES.get(agent?.id) === scopedBuilt) SCOPES.delete(agent?.id); } catch { /* noop */ }
			try { scopedBuilt.dispose?.(); } catch { /* noop */ }
		}
		/* 留痕: composed 失败退最小面(不再回退常规 deny 面) */
		try { audit({ ts: new Date().toISOString(), agentId: agent?.id, depth, ev: "composed-fallback", severity: "warn", fallback: minimal ? "minimal" : "none", err: String((e && e.message) || e).slice(0, 200) }); } catch { /* noop */ }
		warn(`composed 裁剪异常(${agent?.id}, ${minimal ? "退最小面" : "退常规"}): ${String((e && e.message) || e)}`);
		if (minimal) return { composedFallback: "minimal" };
		return { error: String((e && e.message) || e) };
	}
}

/* ── lossless JSON 净化(v0.13.3)──────────────────────────────────────────
 * 宿主 dsh-tools/lib/pipeline.js:797 snapshotToolValue 对 execute 返回值做
 * snapshotJsonValue; dsh-util-values/lib/index.js:676 walkJsonValue:701
 * 判定「任一属性值为 undefined / NaN / ±Infinity / -0 ⇒ 整个对象非法」,
 * 宿主随即抛 ToolOutputError「value is not lossless JSON」。
 *
 * 生产事故(2026-11-11): dispatch_composed 的 wait=true 路径把
 * stopReason / error 以 undefined 写入返回值 ⇒ 每次 wait=true 必炸
 * 「returned invalid output: value is not lossless JSON」(子代理其实已派出、
 * 结果也正常异步投递, 只是工具返回值非法)。
 *
 * 修法: 出口统一净化 —— 剔掉 undefined 值(键整个不写)、非有限数转 null、
 * 数组里的 undefined 转 null、非 JSON 对象**显式映射**为可读形态。
 *
 * ── [v0.14.0 修] 为什么不能"静默丢弃"(盲审 + 独立复核指出的缺陷) ──────────
 * 初版对非普通原型对象(Date/Map/Error/class 实例)**整个键省略**。实测:
 *   toLossless({ error: new Error("boom") }) ⇒ { }   ← **error 键消失**
 * 调用方拿到残缺对象却**没有任何错误指示** —— 一条失败被渲染成"成功且无错误",
 * 正是本插件自己批判过的"静默失败"族。深度超 12 也是静默变 null。
 * 现改为**显式映射**:
 *   Error      → { __lossless: "Error", name, message, stack? }
 *   Date       → { __lossless: "Date", iso }
 *   Map/Set    → { __lossless: "Map"|"Set", size, entries? }
 *   RegExp     → { __lossless: "RegExp", source, flags }
 *   其他对象   → { __lossless: "<构造名>", } + 可枚举自有属性(尽力而为)
 *   深度超限   → { __lossless: "DepthExceeded" }
 * ⇒ 值总在, 且**带标记**, 调用方与面板都能看出"这里原本不是 JSON 值"。
 */
function toLossless(value, depth = 0) {
	if (value === null) return null;
	const t = typeof value;
	if (t === "string" || t === "boolean") return value;
	if (t === "number") return Number.isFinite(value) ? (Object.is(value, -0) ? 0 : value) : null;
	if (t === "bigint") return Number(value);
	if (t === "undefined" || t === "function" || t === "symbol") return undefined;
	if (depth > 12) return { __lossless: "DepthExceeded", depth };
	if (Array.isArray(value)) return value.map((v) => { const x = toLossless(v, depth + 1); return x === undefined ? null : x; });
	if (t === "object") {
		const proto = Object.getPrototypeOf(value);
		if (proto !== Object.prototype && proto !== null) {
			/* [v0.14.0 修] 非普通原型 ⇒ **显式映射**, 不静默丢键。 */
			const ctor = (value.constructor && value.constructor.name) || "Object";
			if (value instanceof Error) {
				const e = { __lossless: "Error", name: String(value.name || "Error"), message: String(value.message || "") };
				if (typeof value.stack === "string") e.stack = value.stack;
				return e;
			}
			if (value instanceof Date) return { __lossless: "Date", iso: Number.isNaN(value.getTime()) ? null : value.toISOString() };
			if (value instanceof RegExp) return { __lossless: "RegExp", source: String(value.source), flags: String(value.flags) };
			if (value instanceof Map) return { __lossless: "Map", size: value.size, entries: [...value.entries()].map(([k, v]) => [toLossless(k, depth + 1), toLossless(v, depth + 1)]) };
			if (value instanceof Set) return { __lossless: "Set", size: value.size, values: [...value.values()].map((v) => toLossless(v, depth + 1)) };
			/* 其它(class 实例 / 宿主句柄): 标记 + 尽力枚举自有可枚举属性。
			 * 宿主句柄(如 AbortController)的属性多为不可枚举, 拿不到就只留标记 ——
			 * 至少"这里原本不是 JSON 值"这件事不会被吞掉。 */
			const out = { __lossless: ctor };
			try {
				for (const [k, v] of Object.entries(value)) {
					const x = toLossless(v, depth + 1);
					if (x !== undefined) out[k] = x;
				}
			} catch { /* getter 抛错: 保留标记即可 */ }
			return out;
		}
		const out = {};
		for (const [k, v] of Object.entries(value)) {
			const x = toLossless(v, depth + 1);
			if (x !== undefined) out[k] = x;
		}
		return out;
	}
	return undefined;
}

/* ── [v0.14.0 P1] 工具注册统一入口: 出口强制 lossless 净化 ────────────────
 * 结构性修法, 取代 v0.13.3 的"只给 dispatch_composed 加出口净化"——
 * 那次只修了**已踩坑的那一个工具**, 另三个仍是裸返回, 于是同一类缺陷留着复发面。
 *
 * 统一入口的价值: 以后**新增**工具走 registerTool() ⇒ 出口自动净化,
 * 不可能漏(逐个加守卫则每次新增都要记得加, 迟早再漏一次)。
 *
 * 净化契约(与 toLossless 一致): 剔掉 undefined 值(键整个不写)、非有限数→null、
 * 数组内 undefined→null、丢弃非普通原型对象(宿主句柄等)。语义不变,
 * 只保证返回值是宿主能接受的 lossless JSON。
 *
 * 兜底: 净化后若整体不可用(例如返回值本身就是 undefined), 返回一个可读的
 * 错误对象而不是让宿主抛 "value is not lossless JSON"(后者对用户不可读)。
 */
/** 撤销一次工具注册。宿主 `tools.register()` 返回的是 disposer **函数**(dsh-tools 0.2.3-alpha.2 实测:
 *  `typeof reg === "function"`, 无 dispose 方法); 这里兼容"带 dispose 方法的对象"形态。
 * ★ 初版 5 处都写成 `reg?.dispose?.()` —— 对函数形态是空操作 ⇒ 插件卸载后这些工具残留在全局层(仍可调, 而裁剪与预挂已停),
 *  再次 apply 时同名注册一律 already registered(第五轮复审查出, 真宿主实跑复现)。 */
const disposeRegistration = (reg) => { try { if (typeof reg === "function") reg(); else reg?.dispose?.(); } catch { /* noop */ } };
function registerTool(ctx, definition, label) {
	const orig = definition.execute;
	if (typeof orig !== "function") return ctx.tools.register(definition);
	const wrapped = {
		...definition,
		async execute(args, exec) {
			const out = await orig.call(definition, args, exec);
			const clean = toLossless(out);
			if (clean === undefined) {
				return { ok: false, error: `${label} 返回值无法净化为 lossless JSON(宿主会拒收)` };
			}
			return clean;
		},
	};
	return ctx.tools.register(wrapped);
}

/* ── [v0.16.15+ R8] 执行 guard 通道: 治理 MCP 按需加载进来的工具 ─────────────
 * ★ 为什么 restrict() 不够(路线图 R8 / preset-policy M13, 2026-11-25 真闭包实测
 *   probe-ondemand-guard.mjs 35/0):
 *   dsh-mcp-client 的 toolLoading:'on-demand' 让工具**不进**注册表, 模型调
 *   mcp__<server>__load_tools 后, 被加载工具注册到**调用方 agent 的 own 层**
 *   (tool-loading.ts: createScope(this.ctx, agent) → register)。而
 *     ① restrict() 只裁继承层, own 层不进 restrictableNames ⇒ 事后也裁不到;
 *     ② dtg 的闸门在 agent/created —— 那时这些工具尚未注册, 把它们写进
 *        restrict({deny}) 会因 M11(未知名整体 throw) 直接炸 ⇒ 名单只能丢弃。
 *   ⇒ 「闸门靠前」对本通道结构性失效, 必须补一道**执行期**的闸。
 *
 * ★ 用宿主的 tools.guard(): 真闭包实测 —— 从 **agent scoped ctx**(与 restrict 同一
 *   个 scoped.ctx)注册的 guard, 经 chainLayers(exec.agent) 能取到, 因此可拦该 agent
 *   对 own 层工具的调用; 不跨 agent(Q2c); 从根 ctx 注册会污染全部 agent(Q3), 不采用。
 *   guard 绑在 scope fiber 上 ⇒ SCOPES 的 dispose(agent/disposed / preset 重裁)自动卸载,
 *   无需另管生命周期。
 *
 * ★ 判定只看 **mcp__ 前缀**名: 守卫的职责边界 = 「restrict 够不着的那一类」。
 *   非 MCP 工具仍完全由 restrict 治理; dtg 自己补挂到 own 层的工具(composed/supplement)
 *   都在各路径的「生效集合」内 ⇒ 放行。
 *   ★ [tools-guard] 统一 MCP 策略(mcp_policy)在此之上再加一层: 前缀腿 + deny_tools,
 *     命中即拒 —— 不再需要「是不是 MCP 件」这种特判来放行。
 *
 * policy 两种形态(与各路径的 restrict 模式一一对应):
 *   { mode:"deny",  names:Set }  名在集合内 ⇒ 拒绝(负面名单; 未加载名也在内)
 *   { mode:"allow", names:Set }  名不在集合内 ⇒ 拒绝(keep-only)
 *   (+ mcp: 归一后的 mcp_policy; attachOndemandGuard 合成统一策略时补入)
 */
/* MCP_NAME_RE 已由 tools-guard.mjs 提供(同一份, 不在此重复定义)。 */
/* composed 子代的 guard 生效面: 原始 cap.allow 保留「派发时未注册」的面内件, 但扣除 baseline 底线。
 * gateComposed 与 explainOndemandGuard 共用, 防止两处名单构造分叉。 */
function composedGuardNames(capAllow, baselineDeny) {
	const base = new Set(baselineDeny instanceof Set ? [...baselineDeny] : Array.isArray(baselineDeny) ? baselineDeny : DEFAULT_BASELINE);
	base.delete("dispatch_composed");
	return new Set([...(capAllow || [])].filter((n) => !base.has(n)));
}
function ondemandGuardDecision(name, policy, exec) {
	/* [tools-guard] 统一 MCP 策略**优先**判(覆盖 MCP / 自有层 / 晚注册 / 按需加载 / 程序内调用四种来源):
	 *   前缀腿(mcp__<server>__)拦 on-demand 与晚注册的件; deny_tools 拦点名的具体件。 */
	const mcpDenial = mcpPolicyDenial(policy, name);
	if (mcpDenial !== undefined) return mcpDenial;
	/* [v0.17.0] 自有层工具(非 MCP)优先判: 名单点名的 own 层件不可调(可见性另由 definitions 包装处理) */
	const ownDenial = ownToolGuardDecision(name, policy, exec);
	if (ownDenial !== undefined) return ownDenial;
	if (!MCP_NAME_RE.test(String(name || ""))) {
		/* [2026-12-15] deny 模式补足晚注册自有层通道: MCP resource 等共享工具可在 gate 后才注册进 caller 自有层,
		 * 出生时的 restrict 不裁自有层; 只要名字在最终 deny 集且本次调用已解析到定义, 就仍须拒调。
		 * allow 模式不变(非 MCP 仍只由 restrict 与显式 own-layer deny 治理)。 */
		if (policy?.mode === "deny" && policy.names instanceof Set && policy.names.has(name) && exec?.definition !== undefined) {
			return `dtg guard: ${name} 在本会话负面名单内, 不可调用`;
		}
		/* [2026-12-16 二轮修 P1-1] composed keep-only: 非 MCP 自有层晚注册件也按 allow 白名单默认拒(白名单外=拒)。
		 * 豁免与 ownToolGuardDecision 同口径: FORCED_NAMES / dtg 补挂登记(registered); 名单内放行。 */
		if (policy?.mode === "allow" && policy.ownAllow instanceof Set) {
			const regA = exec?.agent?.id ? CTX_STATE.registered.get(exec.agent.id) : null;
			if (!FORCED_NAMES.has(name) && !(regA && regA.has(name)) && !policy.ownAllow.has(name)) return `dtg guard: ${name} 不在本会话生效面内(keep-only), 按需加载后仍不可调用`;
		}
		return undefined;
	}
	if (!policy || !(policy.names instanceof Set)) return undefined;  /* 无策略: fail-open(与 restrict 缺省不裁一致) */
	const hit = policy.names.has(name);
	if (policy.mode === "deny") return hit ? `dtg guard: ${name} 在本会话负面清单内, 按需加载后仍不可调用` : undefined;
	if (policy.mode === "allow") return hit ? undefined : `dtg guard: ${name} 不在本会话生效面内(keep-only), 按需加载后仍不可调用`;
	return undefined;
}
/* 在 agent scoped ctx 的 tools 句柄上挂 guard。宿主无 guard() ⇒ 记 warn 返回 null(不抛:
 * agent/created 是串行事件)。返回 disposer(由 scope fiber 回收, 调用方不必手动 dispose)。
 * ★ [tools-guard] 这里挂的是**统一策略**: 既有 deny/allow 名单 + 归一后的 mcp_policy(前缀腿 + deny_tools)
 *   合成一份(工具-guard.mjs 的 unifyPolicy)⇒ 模型面 / 执行面 / 目录面读同一份。
 *   同一份登记进 RELOAD_REG.policies ⇒ 公共 API policyFor(agentId) 复用它(不另算一份)。 */
function attachOndemandGuard(tools, policy, agentId) {
	if (!tools || typeof tools.guard !== "function") {
		warn(`宿主 tools.guard 不可用 —— 按需加载治理未挂(${String(agentId || "").slice(0, 24)}); restrict 治理不受影响`);
		return null;
	}
	if (!policy || !(policy.names instanceof Set)) return null;
	const unified = unifyPolicy(policy, policy.mcp ? policy.mcp : currentMcpPolicy());
	storeAgentPolicy(agentId, unified);
	let hits = 0;
	const dispose = tools.guard((exec) => {
		const denial = ondemandGuardDecision(exec?.name, unified, exec);
		if (denial !== undefined) {
			hits++;
			try { audit({ ts: new Date().toISOString(), agentId, depth: exec?.agent?.session?.header?.delegationDepth ?? 0, ev: "ondemand-guard-denied", name: exec?.name, mode: unified.mode, ...(unified.ownTools instanceof Set && unified.ownTools.has(exec?.name) ? { kind: "own-tool" } : {}) }); } catch { /* noop */ }
		}
		return denial;
	});
	return { dispose, get hits() { return hits; } };
}

/* [R8] explain_gate 侧: 重建该 agent 的 guard 策略并判定其 own 层的 mcp__ 件。
 * ★ 为什么读时重算而非把策略对象存在 scope 上: 四条路径的策略都是 readConfig()+lock+preset 的
 *   纯函数结果 —— 读时调**同一批函数**即与挂载时同源(同构副本指「把逻辑抄一份」, 不是「调同一函数两次」);
 *   且读时重算能反映配置热改后的当前意图, 快照会过期。
 * ★ 判据须与四处挂载点逐一对应(gateMain deny/allow、gateComposed、preset_deny 早退、gateAgent 常规):
 *   下面每条分支旁标注对应的挂载点, 改其一时必须同步另一处(probe-ondemand-guard G 段 + 沙箱端到端守门)。
 * 返回 { blocked:[{name,reason}], allowed:[name], policy } —— blocked 与 explain_gate 的 denied(不可见)
 *   是两维: 被拦的件**可见但调不动**, 不能混进 denied 污染「可见 X/Y | 裁 N 件」的口径。 */
function explainOndemandGuard(agent, cfg, lock, view) {
	const out = { blocked: [], allowed: [], policy: null, ownTools: [] };
	try {
		const header = agent?.session?.header;
		const depth = header?.delegationDepth ?? 0;
		/* ★ preset 来源须与各挂载点逐一对应: 主会话用 currentPreset(读宿主投影, 切 preset 后对齐 —— 同 gateMain);
		 *   子代用 header.agentPreset(创建时冻结 —— 同 gateAgent 的 preset_deny 与常规分支)。混用会在投影变化后报出与实际 guard 不同的结论。 */
		const presetMain = currentPreset(agent);
		const preset = depth <= 0 ? presetMain : (header?.agentPreset || "");
		/* view 由调用方(explain_gate)传入: 与「可见 X/Y」读同一份视图, 不另取(省一次作用域操作, 且不会两者读到不同瞬时状态)。 */
		if (!view?.knownNames || !view?.restrictableNames) return out;
		/* [tools-guard] 统一 MCP 策略(读时现算; 与挂载时同一份归一函数 ⇒ 口径不分叉) */
		const mcpPol = mcpPolicyOf(cfg);
		let policy = null;
		if (depth <= 0) {
			/* ← 对应 gateMain: effectiveAllow 非空 ⇒ allow; 否则 deny(wanted = main_deny ∪ extraDeny ∪ explicitDeny) */
			const { allowCfg } = resolveMainAllow(cfg, preset);
			const mRules = resolvePresetRules(cfg, preset);
			const strictAllow = mRules.ok && Array.isArray(mRules.allow) ? mRules.allow : null;
			const effectiveAllow = strictAllow !== null ? strictAllow : allowCfg;
			if (effectiveAllow) policy = { mode: "allow", names: new Set(effectiveAllow), mcp: mcpPol };
			else {
				const pickArr = (...cands) => { for (const c of cands) if (Array.isArray(c)) return c; return null; };
				const extraDeny = preset ? (pickArr(cfg?.main_preset_extra_deny?.[preset], cfg?.preset_extra_deny?.[preset]) || []) : [];
				const explicitDeny = mRules.ok && Array.isArray(mRules.deny) ? mRules.deny : [];
				policy = { mode: "deny", names: stripSelfProtected(new Set([...(Array.isArray(cfg?.main_deny) ? cfg.main_deny : []), ...extraDeny, ...explicitDeny]), null, { set: selfProtectedSet(cfg, preset) }), mcp: mcpPol };   /* [v0.19.2] 与 gateMain 同源: deny 模式(= 无 keep-only 清单)的主会话不裁 dtg 自注册工具(不留痕) */
			}
		} else if (PENDING_CAPS.has(agent?.id)) {
			/* ← 对应 gateComposed: allow = 原始 cap.allow ∖ baseline 兜底差集(保留未注册的面内件, 但底线件绝不放行) */
			const cap = PENDING_CAPS.get(agent.id);
			const composedAllow = composedGuardNames(cap?.allow || [], cfg?.baseline_deny); policy = { mode: "allow", names: composedAllow, ownAllow: composedAllow, mcp: mcpPol }; /* [2026-12-16 二轮修 P1-1] 与 gateComposed 同源: 非 MCP 自有层白名单同集 */
		} else if (preset && Array.isArray(cfg?.preset_deny) && cfg.preset_deny.includes(preset)) {
			/* ← 对应 preset_deny 早退分支: allow = 最小回报面 */
			policy = { mode: "allow", names: new Set(["note_search", "send_message"]), mcp: mcpPol };
		} else {
			/* ← 对应 gateAgent 常规收尾: deny = effectiveDeny(含 pending) */
			const rules = resolvePresetRules(cfg, preset);
			policy = { mode: "deny", names: new Set(effectiveDeny(cfg, preset, lock, rules.ok ? rules : null)), mcp: mcpPol };
		}
		out.policy = { mode: policy.mode, size: policy.names.size };
		/* [tools-guard] 统一 MCP 策略的只读摘要(附加字段; 不改既有字段与口径) */
		out.mcpPolicy = { active: !!mcpPol.active, denyServers: mcpPol.denyServers, denyTools: mcpPol.denyTools, hideCatalog: mcpPol.hideCatalog };
		/* [v0.17.0] 自有层工具: 以该 agent **实际生效**的规则为准(CTX_STATE.rules; 规则随 agent 固定)。
		 * 不读时重算 —— 重算得到的是"现在的配置会怎样", 不是"这个 agent 身上生效着什么"。 */
		const ctxRule = CTX_STATE.rules.get(agent?.id) || null;
		const regNames = CTX_STATE.registered.get(agent?.id);
		/* [v0.19.1] deferred 件此刻是否真在**本 agent** 自有层 —— 只在需要时现算一次(核验失败=未知 ⇒ 归「待核验」, 不冒充已核验) */
		let ownNow, ownNowTried = false;
		const ownNowOnce = () => { if (!ownNowTried) { ownNowTried = true; ownNow = ownLayerOf(agent)?.names || null; } return ownNow; };
		for (const n of view.knownNames) {
			/* ★ [v0.19.1 修] 自有层为主; 但规则里 deferred 的件即便此刻登记在继承层也要列出来(归因为"继承层晚注册"), 否则这类件在诊断里凭空消失 */
			const inDeferred = !!ctxRule && ctxRule.deferred.has(n);
			if ((view.restrictableNames.has(n) || FORCED_NAMES.has(n)) && !inDeferred) continue;   /* 只看 own 层(例外: deferred 的继承层件) */
			if (inDeferred && regNames?.has(n)) {
				/* [v0.19.1] dtg 补挂件凭豁免登记不受自有层治理(定义可见): 只列状态, 不进 blocked, 不冒报「定义不可见+调用被拒」 */
				out.ownTools.push({ name: n, bucket: "dtg-supplement", state: "visible(dtg补挂)" });
				continue;
			}
			if (ctxRule && (ctxRule.ownTools.has(n) || ctxRule.deferred.has(n))) {
			/* 包装状态三分: ok = 定义不可见; held = 让渡(定义隐藏由另一个存活实例负责); 其余 failed = 降级(定义仍可见) —— 此前只看 wrap, 让渡态被写成"治理降级" */
			const w = CTX_STATE.wrap, held = w === "failed" && CTX_STATE.wrapKind === "held";
			const wrapText = w === "ok" ? "定义不可见+调用被拒" : held ? "调用被拒(定义隐藏由另一个存活实例负责: 让渡)" : "调用被拒(定义仍可见: 自有层治理降级)";
			const wrapState = w === "ok" ? "hidden" : held ? "hidden(让渡: 由另一个存活实例负责)" : "visible(降级: 定义仍可见)";
			/* ★ [v0.19.1 修] 归因分三桶(此前两桶合并报"自有层工具·负面名单", 闸门时未注册的件被说成闸门确认):
			 *   gate = 闸门时已在自有层; use-point = 闸门时未注册、此刻核验为自有层(含已就地升级的 promoted);
			 *   inherited-late = 此刻登记在继承层(晚于裁剪才注册: 定义不隐藏, 执行侧补拒);
			 *   pending = 此刻既不在本 agent 自有层、也不在继承层(只在别的 agent 的自有层里, 或视图核验失败): 定义不隐藏, 调用时由 guard 现判。 */
			const bucket = ctxRule.ownTools.has(n) ? ((ctxRule.promoted instanceof Set && ctxRule.promoted.has(n)) ? "use-point" : "gate")
				: (ownNowOnce()?.has(n) ? "use-point" : (view.restrictableNames.has(n) ? "inherited-late" : "pending"));
			if (bucket === "pending") {
				/* 两档文案: 核验失败时 guard 实际按保守姿态拒调(不是"现判放行"), 不能写反 */
				out.blocked.push({ name: n, bucket, reason: ownNowOnce() === null
					? `待核验·负面名单(${ctxRule.source})·自有层核验失败(定义侧不隐藏; 执行侧 guard 按保守姿态拒调)`
					: `待核验·负面名单(${ctxRule.source})·闸门时未注册, 此刻既不在本 agent 自有层也不在继承层(定义不隐藏; 调用时由 guard 现判)` });
				continue;
			}
			if (bucket === "inherited-late") {
				/* 只进 blocked, 不进 ownTools[]: 面板对 ownTools[] 统一按「自有层工具: 定义不可见且调用被拒」展示, 而这类件定义可见 */
				out.blocked.push({ name: n, bucket, reason: `继承层晚注册·负面名单(${ctxRule.source})·调用被拒(执行侧补拒; 定义不隐藏)` });
				continue;
			}
			out.blocked.push({ name: n, bucket, reason: `自有层工具·负面名单(${ctxRule.source})·${bucket === "gate" ? "闸门确认" : "使用点确认"}·${wrapText}` });
			out.ownTools.push({ name: n, bucket, state: wrapState });
				continue;
			}
			const reason = ondemandGuardDecision(n, policy);
			const compHidden = reason !== undefined && policy.ownAllow instanceof Set && !policy.ownAllow.has(n);   /* [2026-12-16 二轮修 P1-1] composed own 白名单外=定义已隐藏 */
			out.ownTools.push({ name: n, state: compHidden ? "hidden" : (regNames?.has(n) ? "visible(dtg补挂)" : "visible") });
			if (reason !== undefined) out.blocked.push({ name: n, reason });
			else if (MCP_NAME_RE.test(String(n))) out.allowed.push(n);
		}
	} catch (e) { warn(`explainOndemandGuard 失败(不阻断 explain_gate): ${String((e && e.message) || e)}`); }
	return out;
}

/* ── 核心裁剪: 同步、纯内存+偶发小文件、微秒~毫秒级(agent/created serial 事件不可阻塞) ── */
function gateAgent(agent) {
	try {
		/* [v0.14.0 P0] 降级守卫: peer 未就绪 ⇒ 治理**停用**。
		 *
		 * ★ 姿态修正(MoA 三路盲审一致 + 独立复核实测): 初版是
		 *   `return { skipped: "peer-missing(降级)" }` = **fail-open** ——
		 *   agent 拿到完整工具面, 而治理看起来"正常"(只是 skip 了一下)。
		 *   这与本插件自己批判过的"静默失败"根因**自相矛盾**:
		 *   裁剪是**安全控制**, 缺位必须 fail-closed, 不能 fail-open。
		 *   现行为: 该 agent **显式拒绝裁剪**(error 而非 skipped) + 台账记
		 *   severity=fatal + 降级事实走**不依赖 peer/profileContext 的通道**。
		 *
		 * ★ 为什么不阻断宿主启动: 实测宿主 boot 的 installFailLoud 路径 ——
		 *   插件树加载失败会**杀死整个 profile**。插件没有否决宿主的资格,
		 *   所以降级只停"治理", 不停宿主。
		 * ★ 为什么不卸面板: 面板是唯一能让人看见"治理没生效"的通道,
		 *   把它一起卸掉 = 自断观测通路(盲审指出的"观测通道与失败源同源"缺陷)。
		 *   面板改为**始终挂载**, 用 status() 的 degraded 字段报告。
		 */
		/* [text-override] 文案覆盖快照放在降级守卫**之前**: 它不依赖 peer / profileContext(只读 config + 组装后处理),
		 * 宿主 peer 未就绪时裁剪停用, 但「把工具说明改对」没有理由跟着停。失败只影响本 agent 的覆盖(原文照发), 不影响下面任何分支。 */
		/* ★ 配置在这里读**一次**, 与下文的裁剪共用(同一同步函数内配置不会变; 此前文案覆盖快照与 gateAgent 各读一次 ⇒ 每个子代诞生读两遍)。
		 *   depth0 路径仍由 gateMain 自己读配置(不扩它的签名: 既有探针按其调用字面量定位分支), 读取次数与加本功能之前相同。 */
		const cfgEarly = readConfig();
		try { snapshotTextOverride(agent, cfgEarly); } catch { /* noop: 快照函数内部已自带告警与台账 */ }
		if (!peersReady()) {
			const reason = String(peerError() || "宿主 peer 未就绪");
			try { audit({ ts: new Date().toISOString(), agentId: agent?.id, ev: "gate-degraded", severity: "fatal", scope: "peer-missing", err: reason.slice(0, 200) }); } catch { /* noop */ }
			/* 独立可见通道: 不依赖 peer、不依赖 profileContext(审计写失败时仍能报)。 */
			try { writeFileSync(join(AUDIT_DIR, "DEGRADED"), `dsh-depth-tool-gate 治理降级\n时间: ${new Date().toISOString()}\n原因: ${reason}\n`, "utf8"); } catch { /* noop */ }
			return { error: `治理降级(宿主 peer 未就绪): ${reason.slice(0, 160)}` };
		}
		const header = agent?.session?.header;
		const depth = header?.delegationDepth ?? 0;
		/* [v0.16.0 §1] ★★★ **决定性初标点**(覆盖主会话与子代两条路径)。
		 *
		 * ★★ 为什么必须是这里(逐层实测排除, 前两版都错):
		 *   ① apply 的立即执行段 ⇒ 只看得到同步注册的第三方插件工具(实测 17 件);
		 *   ② ctx.effect 回调内 ⇒ 仍只有 17 件(实测: 重启后 annotations.json
		 *      的 updatedAt 纹丝不动)⇒ 各插件的 effect 彼此独立调度,
		 *      **没有「所有插件都注册完」这个信号**可等;
		 *   ③ agent/created ⇒ ★ **工具面此时已完整**(原生插件早已 apply 完,
		 *      且该 agent 自己的 preset 层工具已挂载)⇒ 此刻采集 = 全量。
		 *   ⇒ 三层时序问题在此收口: 把初标挂在「agent 诞生」这个**运行时事实**上,
		 *     而不是「插件加载完成」这个**没有信号**的概念上。
		 *
		 * ★ 成本分层(agent/created 是**串行事件**, 慢监听=会话创建卡死):
		 *   采集分两级 —— ①全局层(view(undefined), O(面大小))每次都做, 极廉;
		 *   ②遍历各 agent 可见面(O(会话数 × 面大小))**只在台账有新增名时才做**。
		 *   ⇒ 稳态下每次 agent 诞生只付一次全局层扫描。
		 * ★ 失败不影响裁剪(台账只是说明缓存)。 */
		try { annotateOnAgentCreated(agent); } catch (e) { warn("初标失败(不影响裁剪): " + String((e && e.message) || e)); }
		if (depth <= 0) return gateMain(agent); /* [v0.4] depth0 也过闸(main_deny 显式名单) */
		const cap = PENDING_CAPS.get(agent?.id);
		log(`[composed-debug] agent.id=${agent?.id} PENDING_CAPS.size=${PENDING_CAPS.size} keys=${[...PENDING_CAPS.keys()].map(k=>k.slice(0,12)).join(",")} hit=${!!cap}`);
		if (cap) {
			/* [v0.13.2] 认领后**不删除**预挂: 续派/冷恢复会重新物化 agent 并再次
			 * 触发 agent/created, 命中同一份 allow 名单 → 工具面保持不变。
			 * 旧形态在这里 delete, 于是续派时认领失败 → 落回普通 deny 裁剪 →
			 * 面完全变了(实测 109 → 5)。清理交给 TTL 清扫。 */
			cap.used = (cap.used || 0) + 1;
			const r = gateComposed(agent, cap, depth);
			if (!r?.error && !r?.skipped) return r; /* 失败/缺件 → 落回下文常规 deny 裁剪兜底 */
		} /* [v0.4.2] dispatch_composed 预挂子代 */
		const cfg = cfgEarly; /* [text-override] 复用顶部读的那份(与文案覆盖快照同一份配置) */
		if (cfg && cfg.enabled === false) return { skipped: "disabled(配置开关)" };
		const parentCtx = agent?.ctx;
		if (!parentCtx || typeof parentCtx.extend !== "function") {
			warn(`agent.ctx 缺失/不可 extend —— 跳过 ${agent?.id}`);
			audit({ ts: new Date().toISOString(), agentId: agent?.id, depth, skipped: "no-agent-ctx" });
			return { skipped: "no-agent-ctx" };
		}
		/* 作用域构造(两连修正定案, 详见 v0.2 注释): createScope(agent.ctx, agent)
		 * 造真 scoped ctx, restrict() 内 scopeOf 命中; scope 随 agent 存活。 */
		const scoped = createScope(parentCtx, agent);
		const sctx = scoped.ctx;
		const tools = sctx.get("tools");
		if (!tools || typeof tools.restrict !== "function" || typeof tools.view !== "function") {
			warn(`scoped tools 句柄缺失 —— 跳过 ${agent?.id}`);
			try { scoped.dispose?.(); } catch {}
			audit({ ts: new Date().toISOString(), agentId: agent?.id, depth, skipped: "no-tools-service" });
			return { skipped: "no-tools-service" };
		}
		const known = tools.view(agent).restrictableNames; /* key=agent 对象 */
		/* [tools-guard] 统一 MCP 策略(单一事实源): 展开腿取该 agent 此刻已注册的全部工具名(继承层 + 自有层),
		 *   前缀腿覆盖尚未注册的按需加载件。缺省(未配置 mcp_policy)⇒ 全部为空 ⇒ 存量行为逐条不变。 */
		const mcpPol = mcpPolicyOf(cfg);
		const allKnownG = (() => { try { return tools.view(agent)?.knownNames || known; } catch { return known; } })();
		const mcpDenyNames = mergeMcpDeny([], mcpPol, allKnownG);
		const mcpCatalog = mcpCatalogEntries(mcpPol);
		/* [v0.15 P0] 全局层名集(来源感知 pending 的判据)。
		 * 全局视角就是 view(undefined)(见 snapshotNames 注释: 不造 scope ⇒ 降级态也可用)。
		 * view(undefined) 的 knownNames 与 restrictableNames 同集(继承层只有全局层)。 */
		const globalNames = globalToolNames();
		/* preset_deny: preset 访问控制——名单内 preset 不允许作为子代被派单调用
		 * (不论通道)。实现=创建时 restrict 到最小回报面; 台账记 preset-denied;
		 * 不 throw(agent/created 为串行事件, 监听不可炸)。depth0 主会话/手开会话不受限。
		 * fail-closed: minimal 不在 known 或 restrict 抛错时兜底 deny 全部已知工具
		 * ——被禁子代绝不保留完整面; SCOPES.set/syncLock 前置(早退不泄 fiber/不跳发现);
		 * 台账带 degraded 标志。 */
		SCOPES.set(agent.id, scoped);
		const lock = readLock();
		/* [v0.15 P0] 来源感知: syncLock 内含「分类新名」+「重判存量 pending」两件事。
		 * 必须在 effectiveDeny 之前完成 —— 否则域 preset 自己的工具仍会被裁。 */
		const newSeen = syncLock(lock, known, cfg, globalNames);
		/* [v0.15 §3.2] 归属表增量采集(每次 agent 创建时补全一次)。
		 * 归属 = 该 agent 看得到、但不在全局层的工具名 ⇒ 必来自其 preset 层。
		 * ★ 用 composedPreset(ctx) 判定有效 preset(composeFrom 继承分支也正确);
		 *   采集失败不阻断裁剪(归属表只是缓存, 不参与执法)。
		 * ★ 只在子代路径采集(depth>0): 主会话路径的 agent 也在 agents.list() 里,
		 *   但主会话的 preset 归属同样需要 —— 故两处都采集(此处 + gateMain)。 */
		try {
			const presetSvc = sctx.get?.("agentPresets") || ROOT_CTX?.get?.("agentPresets");
			let pid = "";
			try { pid = presetSvc?.composedPreset?.(parentCtx) || ""; } catch { /* keep */ }
			if (!pid) pid = header?.agentPreset || "";
			if (pid && globalNames) {
				const own = new Set();
				for (const n of known) if (!globalNames.has(n)) own.add(n);
				if (own.size) mergeOrigin(new Map([[pid, own]]));
			}
		} catch { /* 归属采集失败不阻断裁剪 */ }
		const childPreset = header?.agentPreset || "";
		if (childPreset && Array.isArray(cfg?.preset_deny) && cfg.preset_deny.includes(childPreset)) {
			let applied = false, degraded = false;
			try {
				const minimal = ["note_search", "send_message"].filter((n) => known.has(n));
				if (minimal.length > 0) {
					tools.restrict({ allow: minimal });
					const after = tools.view(agent);
					applied = !!(after && minimal.every((n) => after.visible.has(n)));
				}
				if (!applied) { tools.restrict({ deny: [...known] }); degraded = true; }
			} catch (e) {
				try { tools.restrict({ deny: [...known] }); degraded = true; } catch (e2) { warn(`preset_deny fail-closed 兑底也失败: ${String(e2)}`); }
				warn(`preset_deny restrict 异常(已兑底): ${String(e)}`);
			}
			warn(`[preset_deny] 子代 preset "${childPreset}" 在禁用名单 —— ${degraded ? "deny 全量兑底" : "已限制到最小回报面"}`);
			/* [R8] 执行 guard: 本分支限制到最小回报面(note_search/send_message, 均非 MCP)后早退,
			 * 走不到常规收尾的 guard ⇒ 不补的话, 被禁 preset 的子代可经 load_tools 加载 MCP 工具绕过。
			 * 策略 = allow 模式、名单 = 最小回报面 ⇒ 等价于「拒绝一切 MCP 工具」。挂在 try 之外:
			 * 即便 restrict 走了 fail-closed 兜底, guard 仍独立生效。 */
			/* [v0.17.0] 本分支早退不走常规收尾 ⇒ 上下文/自有层规则在此单独派生(名单与常规分支同源)。 */
			const pdRules = resolvePresetRules(cfg, childPreset);
			const pdCtxRule = applyContextRule(agent, [...effectiveDeny(cfg, childPreset, lock, pdRules.ok ? pdRules : null), ...mcpDenyNames, ...mcpCatalog], "preset_deny 早退分支: baseline∪pending∪角色加裁∪preset_rules.deny∪mcp_policy", { known, ownNow: ownLayerNamesOf(agent), mcp: mcpPol });
			const pdGuard = attachOndemandGuard(tools, { mode: "allow", names: new Set(["note_search", "send_message"]), ownTools: pdCtxRule.ownTools, deferred: pdCtxRule.deferred, mcp: mcpPol }, agent?.id);
			const pdCtxSum = contextRuleSummary(pdCtxRule);
			audit({ ts: new Date().toISOString(), agentId: agent?.id, depth, ev: "preset-denied", preset: childPreset, degraded, restrictApplied: !degraded, ondemandGuard: pdGuard ? "allow" : "unavailable", ...((pdCtxSum.sections || pdCtxSum.contexts || pdCtxSum.ownTools || pdCtxSum.deferred) ? { contextRule: pdCtxSum } : {}) });
			return { denied: "preset_deny", degraded, ondemandGuard: pdGuard ? "allow" : "unavailable" };
		}
		/* [v0.15 §3.3] preset_rules 解析(子代侧) —— ★ fail-loud: 非法值不静默通过。
		 * 校验失败 ⇒ 该 preset 的规则**整体不生效**(不做"部分接受": 部分接受会让
		 * 用户以为配上了其实没配上), 并 warn + 台账, 面板可对账。
		 * 存量行为不受影响(未配 preset_rules 时 rules 为空 ⇒ 合成结果与 v0.14.5 逐件一致)。 */
		const childPresetName = header?.agentPreset || "";
		const rules = resolvePresetRules(cfg, childPresetName);
		if (!rules.ok) {
			warn(`preset_rules["${childPresetName}"] 配置非法 —— 该 preset 的 preset_rules **整体不生效**(不部分接受): ${rules.errors.join("; ")}`);
			try { audit({ ts: new Date().toISOString(), agentId: agent?.id, depth, ev: "preset-rules-invalid", preset: childPresetName, errors: rules.errors.slice(0, 5) }); } catch { /* noop */ }
		}
		const rulesEff = rules.ok ? rules : null;   /* 非法 ⇒ 退化为「无 preset_rules 增量」 */
		/* wanted∩missing 中的 forced 名 → lock 标 forced(探针记录) */
		const wanted0 = effectiveDeny(cfg, childPresetName, lock, rulesEff);
		const missing0 = wanted0.filter((n) => !known.has(n));
		let forcedChanged = false;
		for (const n of missing0) {
			if (FORCED_NAMES.has(n) && lock.tools[n] && lock.tools[n].state !== "forced") { lock.tools[n].state = "forced"; forcedChanged = true; }
		}
		if (forcedChanged) writeLock(lock);
		/* 最终名单: pending 并入后与运行时求交(未知名已被交集预过滤, 0.2.2 throw 不触发)
		 * [v0.17.0] 名单分流(与同路径 restrict/guard 同一份 wantedFull): 带前缀的进上下文规则,
		 * 不带前缀且属自有层的进自有层规则, 其余(wanted)照旧求交后 restrict。 */
		const wantedFull = [...new Set([...effectiveDeny(cfg, childPresetName, lock, rulesEff), ...mcpDenyNames])];   /* [tools-guard] 统一 MCP 策略并入(展开腿 + deny_tools; 不受豁免集影响) */
				const ownNow = ownLayerNamesOf(agent);
		const ctxRule = applyContextRule(agent, [...wantedFull, ...mcpCatalog], "baseline_deny∪pending∪角色加裁(preset_extra_deny)∪preset_rules.deny∪mcp_policy", { known, ownNow, mcp: mcpPol });
		const wanted = splitContextNames(wantedFull).tools;
		const applicable = wanted.filter((n) => known.has(n));
		const missing = wanted.filter((n) => !known.has(n) && !ctxRule.ownTools.has(n));
		const pendingDenied = applicable.filter((n) => lock.tools[n]?.state === "pending");
		if (applicable.length > 0) tools.restrict({ deny: applicable });
		/* [v0.8] preset_supplement: 名单内 preset 的外送会话按 preset_allow 正面清单
		 * 补挂缺件(复用 composed 补挂机制: 定义取 depth0 主会话 view, 注册 own 层
		 * 豁免 restrictions 直接 visible)。动因: preset_dispatch/illus provider 开的
		 * 平级会话不挂 preset 行集, 面仅剩"全局层∩通道域裁剪∩dtg 裁剪"(cordis-router
		 * 实测 6/19 件); 补挂后外送与 UI 手开(自治理 restrict)面一致。 */
		const supRec = { count: 0, names: [] };
		if (Array.isArray(cfg?.preset_supplement) && cfg.preset_supplement.includes(header?.agentPreset || "")
			&& Array.isArray(cfg?.preset_allow?.[header.agentPreset]) && typeof tools.register === "function") {
			/* [2026-12-16 二轮修 P2-2] 只沿 lineage 找祖先主会话 → 找不到用 parent 自身视图 */
			let mainView = null;
			try {
				const agents = sctx.get("agents") || ROOT_CTX?.get?.("agents");
				const lineageMain = lineageMainAgent(agent, agents);
				const parentAgent = lineageMain || agentById(agents, agent?.session?.header?.parentSession) || agent;
				if (parentAgent) { try { mainView = tools.view(parentAgent); } catch { /* keep null */ } }
			} catch (e) { warn(`supplement agents 枚举失败: ${String((e && e.message) || e)}`); }
			if (mainView) {
				for (const name of cfg.preset_allow[header.agentPreset]) {
					/* [v0.8.3] 只认 visible: known(restrictableNames)含"注册表存在但本会话
					 * 行集未挂"的名字, deny 模式下 restrict 不会保留它们 —— known 跳过是
					 * gateComposed(keep-only)语义误植, 2/13 补挂失败根因(已实测终验 19/19)。 */
					if (tools.view(agent).visible.has(name)) continue;
					try {
						const def = mainView.visible?.get(name) || mainView.registrations?.get(name)?.definition;
						if (def) { tools.register(def); supRec.count++; supRec.names.push(name); markDtgRegistered(agent.id, name); } /* [v0.17.0] dtg 自己补挂的 own 层件豁免自有层治理 */
						else warn(`supplement 补挂无定义(${name}): 主会话面也没有 —— 弃`);
					} catch (e) { warn(`supplement 补挂失败(${name}): ${String((e && e.message) || e)}`); }
				}
			}
		}
		const visibleAfter = tools.view(agent).visible.size; /* v0.4.6: key=agent */
		/* restriction 落在 ScopedLayers.scoped(Map, 键=agent 对象), disposer 绑在
		 * scope fiber 上——scope 必须随 agent 存活: agent/disposed 才 dispose。 */
		/* [R8] 执行 guard(deny 口径): 名单 = wanted(= effectiveDeny: baseline ∪ preset_extra_deny ∪
		 * preset_rules.deny ∪ pending), 与上面 restrict({deny: applicable}) 同一份名单的**未过滤版** ——
		 * applicable 已剔除「此刻未注册」的名, 而经 load_tools 之后才出现的 on-demand 工具正落在
		 * 被剔除的那部分里, 由 guard 接住。pending 件(新工具待裁决)一并拒: 自动发现闸门的语义就是
		 * 「裁决前不可用」, 不能因换了加载方式而绕过。
		 * [v0.17.0] 策略多带 ownTools/deferred: 名单点名的自有层工具(非 MCP)调用即拒。 */
		const guardRec = attachOndemandGuard(tools, { mode: "deny", names: new Set(wanted), ownTools: ctxRule.ownTools, deferred: ctxRule.deferred, mcp: mcpPol }, agent.id);
		SCOPES.set(agent.id, scoped);
		const rec = {
			ts: new Date().toISOString(), agentId: agent.id, depth,
			preset: header?.agentPreset || "", denied: applicable.length,
			pendingDenied, missing, visibleAfter,
			ondemandGuard: guardRec ? "deny" : "unavailable",
			/* [tools-guard] 统一 MCP 策略的生效痕迹(只在策略启用时记) */
			...(mcpPol.active ? { mcpPolicy: { denyServers: mcpPol.denyServers, denyTools: mcpPol.denyTools, hideCatalog: mcpPol.hideCatalog, expanded: mcpDenyNames.length } } : {}),
		};
		{ const s = contextRuleSummary(ctxRule); if (s.sections || s.contexts || s.ownTools || s.deferred) rec.contextRule = s; } /* [v0.17.0] 上下文规则痕迹入台账 */
		if (supRec.count) { rec.supplemented = supRec.count; rec.supplementedNames = supRec.names; }
		if (newSeen) rec.lockNewNames = Object.entries(lock.tools).filter(([, r]) => r?.state === "pending").map(([n]) => n).length;
		/* [v0.15 §3.3] preset_rules 生效痕迹入台账 ⇒ 面板可对账「这个 preset 用了哪条通道」 */
		if (rulesEff) {
			if (rulesEff.deny?.length) rec.rulesDeny = rulesEff.deny.length;
			if (rulesEff.exempt?.length) rec.rulesExempt = rulesEff.exempt;
		}
		audit(rec);
		log(`子代理裁剪: ${agent.id.slice(0, 24)} depth=${depth} preset=${rec.preset || "-"} deny=${applicable.length}(pending ${pendingDenied.length}) 面=${rec.visibleAfter}${missing.length ? ` 缺名=${missing.length}` : ""}${newSeen ? " [lock+new]" : ""}${supRec.count ? ` 补挂=${supRec.count}(${supRec.names.slice(0, 5).join(",")}${supRec.names.length > 5 ? "…" : ""})` : ""}${rec.contextRule ? ` 上下文[段${rec.contextRule.sections}/文${rec.contextRule.contexts}/自有层${rec.contextRule.ownTools}${rec.contextRule.deferred ? "/待核验" + rec.contextRule.deferred : ""}]` : ""}`);
		return rec;
	} catch (e) {
		/* fail-open: 裁剪失败绝不阻断子代理启动; [v0.8.4 P1] 补台账让失败可对账 */
		warn(`裁剪异常(${agent?.id}): ${String((e && e.message) || e)}`);
		try { audit({ ts: new Date().toISOString(), agentId: agent?.id, ev: "gate-error", scope: "child", err: String((e && e.message) || e).slice(0, 200) }); } catch { /* noop */ }
		return { error: String((e && e.message) || e) };
	}
}

/* ── 运行时快照(面板"自动发现面"与 lock 对账的数据源) ──
 * 取**全局视角**的 restrictableNames(全局行+host 插件行, 不含 preset-scoped 名)。
 *
 * [v0.14.0 修] 旧形态是 `createScope(ROOT_CTX, 合成key)` + `tools.view(sctx)`:
 *   ① view() 的参数必须是 **scope key**, 传 ctx 只会读**纯全局层**(实测
 *      view(sctx)/view(ctx)/view(undefined) 三者等价, 只有 view(agent) 才读 agent 层);
 *   ② 为了拿"全局名"去造一个临时 scope 是多余的 —— 全局视角就是 view(undefined)。
 * 现在直接用全局工具服务的 view(undefined): 不造 scope ⇒ 也不依赖 peer ⇒
 * **降级模式下依然可用**(面板的"自动发现面"不因治理降级而瞎)。
 * (原实现的 visibleCount 取的是全局可见数, 注释写的"depth-0 视角"与实现不符,
 *  顺手改正: 全局视角就是全局视角。) */
function snapshotNames() {
	if (!ROOT_CTX || !TOOLS) return null;
	try {
		const view = TOOLS.view(undefined);
		return { restrictable: [...view.restrictableNames].sort(), visibleCount: view.visible?.size ?? null, ts: new Date().toISOString() };
	} catch (e) {
		warn("snapshot 失败: " + String((e && e.message) || e));
		return null;
	}
}

/* ── [v0.19.2] 配置写入安全块: CAS / 自动备份 / 变更摘要 / 写侧保护判定(gateSvc.save / rule / preview_gate 共用) ──
 * ★ 一次保存的固定顺序(与 docs/config-revision-guide.md《配置修订规范》一致; 拒存即返回对应 reason, 任一步拒绝都**不写盘**):
 *   ① CAS(expectHash ⇒ config-changed) → ② 组装 next(保留盘上 _note / 缺省键不重置 / 规范化并告知) → ③ 内容校验
 *   → ④ 硬保护(self-protected) → ⑤ 软保护未确认(protected-unconfirmed) → ⑥ 备份失败(backup-failed) → ⑦ 原子写 → ⑧ 台账 config-saved。 */
/** 配置 hash 长度: sha256 十六进制前 N 位。与 scripts/config-revise.mjs 的 plan / apply --expect-hash 同算法同长度。 */
const CONFIG_HASH_LEN = 16;
/** 备份文件名里的 hash 长度(只为区分同一秒内的不同原文)。 */
const CONFIG_BACKUP_HASH_LEN = 8;
/** 落盘前自动备份目录(profile 目录下; 与 scripts/config-revise.mjs 同一个目录, 便于一起核对与清理)。 */
const CONFIG_BACKUP_DIR = () => join(profileDir(), "._backup", "depth-tool-gate");
/** 拒存原因(面板按 reason 分支提示; 键名与《配置修订规范》固定顺序一致, 改名须同步面板与规范文档)。 */
const SAVE_REASON = Object.freeze({
	"config-changed": "配置已被其它窗口或 agent 修改, 未保存(请重新载入后再改)",
	"self-protected": "名单点名了 dtg 自注册工具(硬保护, 不可裁), 未保存",
	"protected-unconfirmed": "本次保存会使主会话核心工具不可见且未经确认, 未保存",
	"backup-failed": "落盘前备份失败, 未保存(不写没有备份的配置)",
	"config-corrupt": "配置文件损坏, 未保存",
	"invalid": "配置内容非法, 未保存",
	/* [作用域裁决] 按作用域裁决(gateSvc.rule 带 opts.preset)专用的拒存原因, 顺序同裁决步骤 */
	"ruling-unsupported": "该作用域对这次裁决无动作可做(默认已可见 / 默认已不可见 / 没有可写的键), 未写入",
	"expanded-unconfirmed": "放行会让该作用域的工具面扩大且未经确认, 未写入",
	"scope-not-pure": "裁决会波及目标作用域以外的工具面, 未写入",
	"lock-write-failed": "裁决凭据(lock)写入失败, 未写入",
	"config-write-failed": "配置写入失败(已回滚), 未写入",
	"verify-failed": "落盘后读回复算与规划不符(已回滚), 未写入",
});
/** rule 可写的目标键(「裁决」只动这一个键; 其余键原样保留)。 */
const RULE_TARGETS = Object.freeze({ baseline_deny: "子代负面名单(所有 depth>0)", main_deny: "主会话显式裁剪名单(depth0)" });
/** 配置文件顶层 _note 的缺省值(文件缺失 / 盘上无 _note 且草稿未给时使用; 盘上已有则**保留现值**)。 */
const CONFIG_NOTE_DEFAULT = "子代理工具面负面清单(dsh-depth-tool-gate)。baseline=depth>0 全裁; preset_allow=按 preset 豁免; preset_extra_allow=子代按角色专属豁免(不参与主会话回落); preset_extra_deny=按 preset 加裁; main_deny=depth0 主会话显式裁(官方核心工具可裁, 保存时提醒与确认, 要禁用建议另开 preset; dtg 自注册工具在无 keep-only 清单的主会话硬保护不可裁); autoDenyNew=lock 新见工具默认拦截; capabilities=能力标签表(dispatch_composed 动态面, 对象非空才整体覆盖内置, `{}` 或删键恢复内置)。[v0.17.0] 名单里的 section:<段名>/context:<上下文名> 条目=裁系统提示段(作废声明)/动态上下文(直接过滤); 不带前缀的自有层工具名(如 cua_run_code)=定义不可见+调用被拒。面板保存前预览确认、自动备份并记台账; 保存即生效(仅之后创建的 agent)。preset_rules=每 preset 专属配置(见 docs/preset-policy.md §3.3)。tool_text_override=工具文案覆盖: 只替换发给模型的工具说明/参数说明(description)文本, 不改任何结构字段; 缺省或为空=完全不介入(见 docs/tool-text-override.md)。main_gate=主会话闸门三态: 键缺省=沿用旧行为(有配置文件即治理主会话); true=治理; false=主会话闸门跳过(子代理治理照常); 新装默认治理主会话: 安装本插件即希望治理与管控; 面板可显式改 true/false; 此缺省只影响全新安装(配置文件不存在的首启), 已有配置文件里的 main_gate 原样保留。";
/** 配置原文的 hash(sha256 前 CONFIG_HASH_LEN 位; 入参为 Buffer / 字符串 / 空皆可)。 */
function configHash(buf) {
	return createHash("sha256").update(Buffer.isBuffer(buf) ? buf : Buffer.from(String(buf ?? ""), "utf8")).digest("hex").slice(0, CONFIG_HASH_LEN);
}
/** 配置文件现状(CAS 与备份都拿它):
 *  exists=文件在; raw=解析出的配置对象(缺失 / 损坏 ⇒ null); corrupt=文件在但解析不出对象; hash / buf=原文(缺失 ⇒ null)。
 *  ★ 文件在但读内容抛错(I/O)⇒ 原样抛给调用方的 catch: 不当「缺失」处理, 否则面板草稿会覆盖读不出来的用户数据。 */
function readConfigState() {
	const p = CFG_PATH();
	if (!existsSync(p)) return { exists: false, corrupt: false, raw: null, hash: null, buf: null };
	const buf = readFileSync(p);
	let raw = null;
	try { const c = JSON.parse(buf.toString("utf8")); if (c && typeof c === "object" && !Array.isArray(c)) raw = c; } catch { raw = null; }
	return { exists: true, corrupt: raw === null, raw, hash: configHash(buf), buf };
}
/** 备份文件主名: <yyyyMMdd-HHmmss>-<hash8>(本地时间; 只是给人看的排序键, 真正防撞名的是落盘时的存在性检查)。 */
function backupStamp(buf) {
	const d = new Date();
	const z = (n) => String(n).padStart(2, "0");
	return `${d.getFullYear()}${z(d.getMonth() + 1)}${z(d.getDate())}-${z(d.getHours())}${z(d.getMinutes())}${z(d.getSeconds())}-${configHash(buf).slice(0, CONFIG_BACKUP_HASH_LEN)}`;
}
/** 把原文复制进备份目录, **写后读回比对**(防备份写坏); 同名已存在 ⇒ 追加 -2 / -3…。
 *  返回 { ok:true, backup:<全路径> } 或 { ok:false, backup:null, error }(失败时尽量删掉半成品)。 */
function backupConfigFile(buf) {
	let file = null;
	try {
		mkdirSync(CONFIG_BACKUP_DIR(), { recursive: true });
		file = join(CONFIG_BACKUP_DIR(), `${backupStamp(buf)}.config.json`);
		for (let i = 2; existsSync(file); i++) file = join(CONFIG_BACKUP_DIR(), `${backupStamp(buf)}-${i}.config.json`);
		writeFileSync(file, buf);
		if (Buffer.compare(readFileSync(file), buf) !== 0) throw new Error("备份读回与原文不一致");
		return { ok: true, backup: file };
	} catch (e) {
		if (file) { try { unlinkSync(file); } catch { /* noop */ } }
		return { ok: false, backup: null, error: String((e && e.message) || e) };
	}
}
/** 拒存统一出口: 返回体带 reason(面板按它分支) + 台账 config-save-rejected(warn, 每次都记 —— 被拒是用户要看到的)。 */
function saveRejected(reason, error, extra = {}) {
	const { who, names, ...rest } = extra;
	try { audit({ ts: new Date().toISOString(), ev: "config-save-rejected", severity: "warn", reason, ...(who ? { who } : {}), err: String(error || "").slice(0, 240), ...(rest.currentHash ? { hash: rest.currentHash } : {}), ...(Array.isArray(names) && names.length ? { names: names.slice(0, 20) } : {}) }); } catch { /* noop */ }
	return { ok: false, reason, error: `${SAVE_REASON[reason] || reason}: ${error}`, ...rest };
}
const sameConfigVal = (a, b) => JSON.stringify(a) === JSON.stringify(b);
/** 数组键摘要: before / after = 件数; added / removed = 增删名(按值比较, 顺序变化不计增删)。 */
function arrayDiff(before, after) {
	const b = Array.isArray(before) ? before : [], a = Array.isArray(after) ? after : [];
	const bs = new Set(b), as = new Set(a);
	return { before: b.length, after: a.length, added: a.filter((n) => !bs.has(n)), removed: b.filter((n) => !as.has(n)) };
}
/** { preset: 名单 } 型键摘要: before / after = 子键数; added / removed = 「子键: +增名 -删名」描述串(整键增删只给子键名)。 */
function mapDiff(before, after) {
	const b = (before && typeof before === "object" && !Array.isArray(before)) ? before : {};
	const a = (after && typeof after === "object" && !Array.isArray(after)) ? after : {};
	const added = [], removed = [];
	for (const k of [...new Set([...Object.keys(b), ...Object.keys(a)])].sort()) {
		if (sameConfigVal(b[k], a[k])) continue;
		if (Array.isArray(a[k]) || Array.isArray(b[k])) {
			const d = arrayDiff(b[k], a[k]);
			const parts = [];
			if (d.added.length) parts.push(`+${d.added.join("+")}`);
			if (d.removed.length) parts.push(`-${d.removed.join("-")}`);
			added.push(`${k}: ${parts.length ? parts.join(" ") : "顺序/重复项变化"}`);
		} else if (!(k in b)) added.push(k);
		else if (!(k in a)) removed.push(k);
		else added.push(`${k}: 改`);
	}
	return { before: Object.keys(b).length, after: Object.keys(a).length, added, removed };
}
/** 变更摘要(所有会变的顶层键, 按 key 排序; _note 是说明键不计): 数组键 ⇒ 件数+增删名; {preset:…} 键 ⇒ 子键摘要;
 *  标量键 ⇒ before/after = 旧值/新值(键被删 ⇒ null), added/removed 为空。preview 返回体与台账 counts 同源。 */
function configChanges(cur, next) {
	const out = [];
	for (const key of [...new Set([...Object.keys(cur || {}), ...Object.keys(next || {})])].filter((k) => k !== "_note").sort()) {
		const bv = cur?.[key], av = next?.[key];
		if (sameConfigVal(bv, av)) continue;
		if (Array.isArray(bv) || Array.isArray(av)) out.push({ key, ...arrayDiff(bv, av) });
		else if ((bv && typeof bv === "object") || (av && typeof av === "object")) out.push({ key, ...mapDiff(bv, av) });
		else out.push({ key, before: bv === undefined ? null : bv, after: av === undefined ? null : av, added: [], removed: [] });
	}
	return out;
}
/** 「规范化不静默」: 面板草稿里被 normPresetMap 丢掉的子键(显式 [] = 恢复为「该 preset 不设名单」; 非名单值)。
 *  keepEmpty 与 normPresetMap 同参(main_preset_extra_deny 保留 [], 不报)。 */
function presetMapNormalized(v, key, { keepEmpty = false } = {}) {
	const out = [];
	if (!v || typeof v !== "object" || Array.isArray(v)) return out;
	for (const [p, arr] of Object.entries(v)) {
		if (!Array.isArray(arr)) out.push(`${key}[${p}]: 非名单值已忽略`);
		else if (!keepEmpty && !arr.map(String).filter(Boolean).length) out.push(`${key}[${p}]: 显式 [] 已丢弃(=该 preset 不设名单)`);
	}
	return out;
}
/** 盘上 _note 的保留规则: 草稿显式给了字符串 ⇒ 用草稿; 否则保留盘上现值; 都没有 ⇒ 缺省说明串。 */
function resolveConfigNote(draft, cur) {
	if (draft && typeof draft === "object" && "_note" in draft && typeof draft._note === "string") return draft._note;
	return (cur && typeof cur._note === "string" && cur._note) ? cur._note : CONFIG_NOTE_DEFAULT;
}

/* ── [v0.19.2] preview_gate: 写前仿真(规格 §4.7)。纯计算: 不写任何文件、不 restrict、不记台账 ──
 * ★ 复用执法纯函数与 previewFace 的面计算, 不另写一套语义; 保护命中与 save / rule 共用同一批判定函数
 *   ⇒「预览说会拒」与「保存真拒」永不分叉。注册见 apply() 内 describe_tools 之后(同款: 插件根 ctx = 全局层)。 */
/** preview_gate 输出里的「何时生效」说明(与 save 的「保存即生效(仅之后创建的 agent)」同口径)。 */
const PREVIEW_TAKES_EFFECT_TEXT = "新建会话/子代理即时; 运行中会话不追溯; 重启后恢复的旧会话按新配置重裁";
/** preview_gate 仿真的两个角色(组装型子代的面按派单时的 cap 另算, 不在此仿真)。 */
const PREVIEW_ROLES = Object.freeze({ main: "主会话", child: "子代" });
/** [v0.19.2·用户裁决] save 的「自身面扩张」清单要复算的 preset 来源键(两份配置里出现过的 preset ∪ 影子名单 ∪ 无 preset 主会话 "")。 */
const EXPANSION_PRESET_KEYS = Object.freeze(["preset_allow", "preset_extra_allow", "preset_extra_deny", "main_preset_allow", "main_preset_extra_deny", "preset_rules"]);
/** 档位的处置要求(与《配置修订规范》tier 表一致)。 */
const PREVIEW_TIER_NOTE = Object.freeze({ reject: "不得写入; 改候选", high: "须独立审查; 自身面扩张一律用户确认", normal: "自检 + 用户确认; 用户可要求审查" });
/** save / preview_gate 载荷里不参与面计算的控制键(浅合并后剔除)。 */
const SAVE_CONTROL_KEYS = Object.freeze(["expectHash", "confirmProtected", "preview"]);
/** draft 把 lock 的 pending 件**新**放进了哪些 allow 类键(= 绕过新工具闸门; 脚本通道拒绝, 这里如实列出):
 *  preset_allow[p] / main_preset_allow[p] / preset_rules[p].allow / preset_extra_allow[p]。已在盘上该键里的不重复报。
 *  [作用域裁决] 其中**有现行裁决凭据**的(经裁决通道写入: 按作用域放行 / 保存补凭 / 拆分补凭)不算绕过 ⇒ 归 ruledPlacements; 判定走 face-core 的
 *  allowKeyScope / hasRuling(与脚本同一份判据)。 */
function previewNewPlacements(cur, draft, lock) {
	const tools = (lock && lock.tools && typeof lock.tools === "object") ? lock.tools : {};
	const pending = new Set(Object.entries(tools).filter(([, r]) => r && r.state === "pending").map(([n]) => n));
	const out = [];
	if (!pending.size) return out;
	const presetOfKey = new Map();   /* 键 → preset(凭据判定的三元组要它) */
	const put = (key, preset, before, list) => {
		presetOfKey.set(key, preset);
		const old = Array.isArray(before) ? before : [];
		for (const n of (Array.isArray(list) ? list : [])) if (pending.has(n) && !old.includes(n)) out.push({ key, name: n });
	};
	const recOf = (o, k) => (o && typeof o === "object" && !Array.isArray(o) && o[k] && typeof o[k] === "object" && !Array.isArray(o[k])) ? o[k] : null;
	for (const key of ["preset_allow", "main_preset_allow", "preset_extra_allow"]) {
		const m = recOf(draft, key);
		if (!m) continue;
		for (const [p, list] of Object.entries(m)) { const old = recOf(cur, key); put(`${key}[${p}]`, p, old ? old[p] : null, list); }
	}
	const pr = recOf(draft, "preset_rules");
	if (pr) {
		for (const [p, rec] of Object.entries(pr)) {
			const oldRec = recOf(recOf(cur, "preset_rules"), p);
			put(`preset_rules[${p}].allow`, p, oldRec ? oldRec.allow : null, (rec && typeof rec === "object" && !Array.isArray(rec)) ? rec.allow : null);
		}
	}
	/* 凭据判定: 同一 (作用域, preset, 键) 三元组末条为 allow ⇒ 这一格已经裁决过 */
	return out.map((x) => {
		const scope = allowKeyScope(x.key), preset = presetOfKey.get(x.key);
		const entry = tools[x.name];
		return { ...x, scope, preset, ruled: hasRuling(entry, scope, preset, x.key), ruling: scope ? lastRuling(entry, scope, preset, x.key) : null };
	});
}
function previewPendingBypass(cur, draft, lock) {
	return previewNewPlacements(cur, draft, lock).filter((x) => !x.ruled).map(({ key, name }) => ({ key, name }));
}
/** [作用域裁决] 本次新放进**且带现行凭据**的 pending 落点(已经裁决过的放行, 只告知): [{ name, key, by: { scope, preset, via, at } }]。 */
function previewRuledPlacements(cur, draft, lock) {
	return previewNewPlacements(cur, draft, lock).filter((x) => x.ruled)
		.map((x) => ({ name: x.name, key: x.key, by: { scope: x.scope, preset: x.preset, via: x.ruling?.via ?? "", at: x.ruling?.at ?? "" } }));
}
/** 闸门早退的镜像: enabled=false ⇒ 主会话与子代都不裁; main_gate=false ⇒ 只有主会话不裁。 */
function faceGateOff(cfg, role) {
	return cfg.enabled === false || (role === "main" && resolveMainGate(cfg).on === false);
}
/** 闸门关闭的归因文案(added.from 的后缀用)。 */
const faceOffWhy = (cfg, role) => (cfg.enabled === false ? "总开关关闭(enabled=false): 两面全可见" : "主会话闸门关闭(main_gate=false): 主会话面全可见");
/** [v0.19.2·用户裁决] 某角色在给定配置下的有效可见集(preview_gate 的 before/after 与 save 的 expanded 共用这一份)。 */
function previewRoleFace(pf, role, cfg, allKnown) {
	return faceGateOff(cfg, role) ? new Set(allKnown) : new Set((pf.rows || []).filter((r) => r[role] === "keep").map((r) => r.name));
}
/** [v0.19.2] 一个 preset 的 before→after 两张面 + 逐角色差分(preview_gate 与 save 共用; 面计算不可用 ⇒ { ok:false, error })。 */
function faceRoleDiff(cur, next, p, lock) {
	const before = gateSvc.previewFace(p, { cfg: cur, lock }), after = gateSvc.previewFace(p, { cfg: next, lock });
	if (!before.ok || !after.ok) return { ok: false, error: `面计算不可用: ${(before.ok ? after : before).error}` };
	const allKnown = [...new Set([...(before.rows || []), ...(after.rows || [])].map((r) => r.name))].sort();
	const roles = {};
	for (const role of Object.keys(PREVIEW_ROLES)) {
		const bv = previewRoleFace(before, role, cur, allKnown), av = previewRoleFace(after, role, next, allKnown);
		roles[role] = { before: [...bv].sort(), after: [...av].sort(), removed: [...bv].filter((n) => !av.has(n)).sort(), added: [...av].filter((n) => !bv.has(n)).sort() };   /* 同 previewGateCompute 原逐角色差分 */
	}
	return { ok: true, roles, before, after };   /* 连带两张原始面: L3 归因取其自带的 mainWhy / childWhy */
}
/** [v0.19.2·用户裁决] 自身面扩张清单: 只列 added 非空的角色 —— [{ role, preset, added:[…] }](空 = 无任何角色新增可见)。 */
const expandedOf = (roles, p) => Object.keys(PREVIEW_ROLES).filter((role) => roles[role].added.length).map((role) => ({ role, preset: p, added: roles[role].added }));
/**
 * [v0.19.2·用户裁决] save 用: 对配置里出现过的每个 preset(含无 preset 主会话 "")× 每个角色求扩张清单。
 * 面算不出的 preset(tools 服务未就绪)跳过并置 partial —— 不臆造「无扩张」。 */
function expansionPresets(cur, next, extra = []) {
	const presets = new Set([""]);
	for (const cfg of [cur, next]) {
		if (!cfg || typeof cfg !== "object") continue;
		for (const k of EXPANSION_PRESET_KEYS) {
			const m = cfg[k];
			if (!m || typeof m !== "object" || Array.isArray(m)) continue;
			for (const p of Object.keys(m)) if (p && !p.startsWith("_")) presets.add(p);
		}
		for (const p of resolveGoalShadowPresets(cfg)) if (p) presets.add(p);
	}
	for (const p of extra) if (p) presets.add(String(p));
	return [...presets].sort();
}
/** [L3 归因] 取面计算自带的归因(previewFace 的 mainWhy / childWhy: 与 explain_gate 的归因档位同一批键、同一判定顺序 —— 不另写语义)。 */
const faceWhy = (pf, role, name) => {
	const row = (pf && Array.isArray(pf.rows) ? pf.rows : []).find((r) => r.name === name);
	return row ? (row[`${role}Why`] || "dtg-unknown") : "仿真注册面无此工具";
};
function faceExpansion(cur, next) {
	const expanded = [];
	let partial = false;
	for (const p of expansionPresets(cur, next)) {
		const fr = faceRoleDiff(cur, next, p);
		if (!fr.ok) { partial = true; continue; }
		expanded.push(...expandedOf(fr.roles, p));
	}
	return { expanded, partial };
}
/* ── [草稿入参] preview_gate 的 draftPath: 读 plan --draft-out 落盘的草稿文件(「评估 → 仿真」之间的草稿此前靠模型手工原样抄进工具调用, 既耗上下文又可能抄错) ── */
/**
 * [作用域裁决] 按作用域裁决 pending 件的写盘链(gateSvc.rule 在 opts.preset 非空时转入; 与 save / rule 同一批保护 / CAS / 备份 / 台账,
 * 不成为绕过保护的旁门):
 *   ① 现状与 CAS(expectHash), 配置损坏 ⇒ 拒 → ② 规划(face-core.planScopedRuling; 制式 / 回落 / 可见集由本文件的取值链算出)
 *   → ③ 保护(与 save 同一组: contextProtectedHits / selfProtectedDiff / protectedDiff; 禁用型软命中须 opts.confirmProtected)
 *   → ④ 作用域纯度自检(composeRoleFaces 复算: 目标作用域恰 ±N, 另一角色与其它 preset 逐件不变)
 *   → ⑤ 扩张确认(放行型须 opts.confirmExpanded) → ⑥ 备份配置与 lock → ⑦ 落盘 → ⑧ 读回复算 → ⑨ 台账。
 *   ⑦ 的顺序: 记录型只写 lock; 禁用型先配置后 lock(现状顺序); 放行型**先 lock(凭据追加, state 不变)后配置** —— 中途崩溃只会多一条闲置凭据
 *   (子代仍被拦, fail-closed); 反序会留下「有豁免、无凭据」(违反凭据不变量, 此后任何 plan 都报 4)。配置写失败 ⇒ 回滚 lock 并拒。
 * 失败一律经 saveRejected(记 config-save-rejected); 成功记 lock-scoped-rule(落了配置键时另记 config-saved)。
 *   state 恒保持 pending: 带 preset 范围的裁决只改配置名单与凭据, 不改「子代 × 全局」的裁决状态(那是现状 rule 的职责)。
 * @param {string[]} list     工具名(已去重)
 * @param {"allow"|"deny"} action
 * @param {{scope?: string, preset: string, expectHash?: string, confirmProtected?: boolean, confirmExpanded?: boolean}} opts
 * @returns {{ok:true, ruled:number, action, scope, preset, decision, key, splitFirst, materializeFirst, state, beforeHash, afterHash, backup, warnings, placements, notes?}
 *          | {ok:false, reason:string, error:string, currentHash?: string|null, warnings?: object, mainHit?: object[], selfHit?: object[]}}
 */
function scopedRule(list, action, opts) { return withConfigWriteLock(() => scopedRuleImpl(list, action, opts)); }
function scopedRuleImpl(list, action, opts) {
	const o = (opts && typeof opts === "object") ? opts : {};
	const scope = o.scope === "main" ? "main" : "child";   /* 缺省 child */
	const X = String(o.preset ?? "").trim();
	const meta = { who: "rule", names: list, scope, preset: X };
	const label = `${PREVIEW_ROLES[scope]}@${X}`;
	const other = scope === "main" ? "child" : "main";
	const sameNames = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
	try {
		/* ① 现状与 CAS(与 rule 的 deny 分支同款) */
		const st = readConfigState();
		if (o.expectHash !== undefined && o.expectHash !== null && o.expectHash !== "") {
			if (typeof o.expectHash !== "string" || o.expectHash !== st.hash) {
				return saveRejected("config-changed", `expectHash=${String(o.expectHash).slice(0, 32)} ≠ 磁盘现状 ${st.hash === null ? "(文件缺失)" : st.hash}`, { ...meta, currentHash: st.hash });
			}
		}
		if (st.corrupt === true) {   /* 写法区别于 rule() 的同款判定: 探针 M-R4 只钉 rule 通道那一处 */
			readConfig();   /* 触发节流内的 config-corrupt 告警与台账 */
			return saveRejected("config-corrupt", "无法在完整配置上按作用域裁决(本通道无草稿可重建); 请先用面板保存重建或修复 JSON", { ...meta, currentHash: st.hash });
		}
	let cur = st.raw;
		if (!cur) { try { cur = buildDefaultConfig(); } catch { cur = {}; } }   /* 文件缺失: 以包内默认模板为首建底稿(与 rule 同源) */
		const lock0 = readLock();
		/* ② 规划: 制式 / 回落由取值链算出; 可见集把待裁决件一并算作在册(两侧同口径) */
		const rulesRes = resolvePresetRules(cur, X);
		const strictFace = Array.isArray((rulesRes.ok ? rulesRes : null)?.allow);
		const { allowCfg, allowFallback } = resolveMainAllow(cur, X);
		const mainStyle = (strictFace || allowCfg) ? "keep-only" : "deny";
		const extraFallback = !Array.isArray(cur.main_preset_extra_deny?.[X]) && Array.isArray(cur.preset_extra_deny?.[X]);
		const known = [...new Set([...((gateSvc.previewFace(X, { cfg: cur, lock: lock0 }).rows) || []).map((r) => r.name), ...list])].sort();
		const faceOf = (cfg, lock, role) => (faceGateOff(cfg, role) ? new Set(known) : new Set((gateSvc.previewFace(X, { cfg, lock, known }).rows || []).filter((r) => r[role] === "keep").map((r) => r.name)));
		const visibleNow = { main: faceOf(cur, lock0, "main"), child: faceOf(cur, lock0, "child") };
		const plan = planScopedRuling({ cfg: cur, lock: lock0, names: list, scope, preset: X, action, mainStyle, mainAllowFallback: allowFallback, extraFallback, strictFace, visibleNow, via: "panel", at: new Date().toISOString() });
		if (!plan.ok) return saveRejected("ruling-unsupported", plan.error, { ...meta, currentHash: st.hash });
		const nextCfg = plan.nextCfg;
		const cfgWrite = JSON.stringify(nextCfg) !== JSON.stringify(cur);
		/* ③ 保护(与 save 同一组检查) */
		const ctxHits = contextProtectedHits(nextCfg);
		if (ctxHits.length) {
			try { audit({ ts: new Date().toISOString(), ev: "context-rule-protected", severity: "warn", scope: "rule", names: ctxHits }); } catch { /* noop */ }
			return saveRejected("invalid", `上下文名单命中核心保护集(不可裁: ${PROTECTED_CONTEXT.join(", ")}), 已拒绝写入(未落盘): ${ctxHits.join(", ")}`, { ...meta, currentHash: st.hash, field: "context_rules", names: ctxHits });
		}
		const knownMain = mainKnownSets();
		const sd = selfProtectedDiff(cur, nextCfg, knownMain);
		if (sd.selfHit.length) {
			return saveRejected("self-protected", `${[...new Set(sd.selfHit.map((h) => h.name))].join(",")} 是 dtg 自注册工具(硬保护, 不可裁)${gateOffSelfProtectNote(nextCfg)}`, { ...meta, names: sd.selfHit.map((h) => h.name), currentHash: st.hash, selfHit: sd.selfHit });
		}
		const pd = protectedDiff(cur, nextCfg, knownMain);
		const warnings = {};
		if (sd.selfHitExisting.length) warnings.selfHitExisting = selfHitExistingLines(sd.selfHitExisting);
		if (pd.protectedExisting.length) warnings.protectedExisting = pd.protectedExisting.map((h) => h.line);
		if (pd.mainHit.length) {
			warnings.protected = pd.mainHit.map((h) => h.line);
			if (o.confirmProtected !== true) {
				return saveRejected("protected-unconfirmed", `${pd.mainHit.map((h) => h.name).join(",")} 将对主会话不可见; 请确认后带 confirmProtected:true 重试, 或改候选(${PROTECTED_MAIN_HINT})`, { ...meta, names: pd.mainHit.map((h) => h.name), currentHash: st.hash, warnings, mainHit: pd.mainHit });
			}
		}
		/* ④ 作用域纯度自检: 目标作用域恰为「放行 +N / 禁用 −(可见的那部分)」, 另一角色与其它 preset 逐件不变 */
		const after = { main: faceOf(nextCfg, lock0, "main"), child: faceOf(nextCfg, lock0, "child") };
		const diff = (a, b) => ({ added: [...b].filter((n) => !a.has(n)).sort(), removed: [...a].filter((n) => !b.has(n)).sort() });
		const mine = diff(visibleNow[scope], after[scope]);
		const theirs = diff(visibleNow[other], after[other]);
		const wantAdd = action === "allow" ? [...list].sort() : [];
		const wantRemove = action === "deny" ? list.filter((n) => visibleNow[scope].has(n)).sort() : [];
		const stray = [];
		for (const q of expansionPresets(cur, nextCfg, [X, ""])) {
			if (q === X) continue;
			const fr = faceRoleDiff(cur, nextCfg, q, lock0);
			if (!fr.ok) continue;
			for (const role of Object.keys(PREVIEW_ROLES)) if (fr.roles[role].added.length || fr.roles[role].removed.length) stray.push({ role, preset: q, added: fr.roles[role].added, removed: fr.roles[role].removed });
		}
		const pure = !theirs.added.length && !theirs.removed.length && !stray.length && sameNames(mine.added, wantAdd) && sameNames(mine.removed, wantRemove);
		if (!pure) {
			const hint = action === "allow" && !mine.added.length ? `; ${label} 放行后仍不可见(该 preset 可能处于访问控制 preset_deny, 或件被加裁点名)` : "";
			return saveRejected("scope-not-pure", `按作用域裁决未得到预期效果: ${label} 新增可见 [${mine.added.join(",")}] 将不可见 [${mine.removed.join(",")}]; ${PREVIEW_ROLES[other]}@${X} 新增 [${theirs.added.join(",")}] 将不可见 [${theirs.removed.join(",")}]; 其它会话类型变化 ${stray.length} 处${hint}`, { ...meta, currentHash: st.hash, actual: { target: mine, other: theirs, stray } });
		}
		/* ⑤ 扩张确认: 放行型是自身面扩张 ⇒ 须用户当轮确认(面板确认框带 confirmExpanded:true) */
		if (action === "allow" && o.confirmExpanded !== true) {
			return saveRejected("expanded-unconfirmed", `放行会让 ${label} 的工具面扩大(新增可见: ${list.join(",")}); 请确认后带 confirmExpanded:true 重试`, { ...meta, currentHash: st.hash, expanded: [{ role: scope, preset: X, added: [...list] }] });
		}
		/* ⑥ 备份: 配置(要写配置且文件在)+ lock(文件在; 裁决会追加凭据) */
		mkdirSync(profileDir(), { recursive: true });
		let backup = null;
		if (cfgWrite && st.exists) {
			const bk = backupConfigFile(st.buf);
			if (!bk.ok) return saveRejected("backup-failed", `${bk.error}(备份目录 ${CONFIG_BACKUP_DIR()})`, { ...meta, currentHash: st.hash });
			backup = bk.backup;
		}
		const lockFile = LOCK_PATH(), lockExisted = existsSync(lockFile), lockRaw = lockExisted ? readFileSync(lockFile) : null;   /* 回滚按写前原文字节还原 */
		let lockBackup = null;
		if (lockExisted) {
			try {
				lockBackup = `${lockFile}.bak-${new Date().toISOString().replace(/[:.]/g, "-")}-scoped-rule`;
				copyFileSync(lockFile, lockBackup);
			} catch (e) { return saveRejected("backup-failed", `lock 备份失败: ${String((e && e.message) || e)}`, { ...meta, currentHash: st.hash }); }
		}
		/* ⑦ 落盘(记录型只写 lock; 禁用型先配置后 lock; 放行型先 lock 后配置, 配置写失败回滚 lock) */
		const writeCfg = () => { const out = JSON.stringify({ _note: resolveConfigNote(null, cur), ...nextCfg }, null, 1); atomicWrite(CFG_PATH(), out); return configHash(Buffer.from(out, "utf8")); };
		const restoreCfg = () => { if (st.exists) atomicWrite(CFG_PATH(), st.buf); else { try { unlinkSync(CFG_PATH()); } catch { /* noop */ } } };
		const restoreLock = () => { if (lockExisted) atomicWrite(lockFile, lockRaw); else { try { unlinkSync(lockFile); } catch { /* noop */ } } };
		let newHash = st.hash, cfgWritten = false;
		try {
			if (action === "allow" || !cfgWrite) {
				const wl = writeLock({ ...plan.nextLock });
				if (!wl.ok) return saveRejected("lock-write-failed", `裁决凭据写入失败: ${wl.err}(配置未写)`, { ...meta, currentHash: st.hash });
				if (cfgWrite) {
					try { newHash = writeCfg(); cfgWritten = true; } catch (e) { restoreLock(); return saveRejected("config-write-failed", `${String((e && e.message) || e)}(lock 凭据已回滚)`, { ...meta, currentHash: st.hash }); }
				}
			} else {
				try { newHash = writeCfg(); cfgWritten = true; } catch (e) { return saveRejected("config-write-failed", String((e && e.message) || e), { ...meta, currentHash: st.hash }); }
				const wl = writeLock({ ...plan.nextLock });
				if (!wl.ok) warnings.lockWrite = `lock 写入失败(名单已写入, 裁决记录未留; 重发同一裁决可补记): ${wl.err}`;
			}
		} catch (e) { return saveRejected("config-write-failed", String((e && e.message) || e), { ...meta, currentHash: st.hash }); }
		/* ⑧ 读回复算: 落盘后的 (cfg', lock') 须让目标作用域的面与规划一致, 且放行的件都带现行凭据(凭据不变量) */
		const lock2 = readLock();
		const cfg2 = readConfigState().raw || {};
		const afterRead = { main: faceOf(cfg2, lock2, "main"), child: faceOf(cfg2, lock2, "child") };
		const credOk = action !== "allow" || list.every((n) => hasRuling(lock2.tools?.[n], scope, X, plan.key));
		const faceOk = sameNames([...afterRead.main].sort(), [...after.main].sort()) && sameNames([...afterRead.child].sort(), [...after.child].sort());
		if (!credOk || !faceOk) {
			if (cfgWritten) restoreCfg();
			restoreLock();
			return saveRejected("verify-failed", `落盘后读回复算与规划不符(已回滚; 配置与 lock 均未改变): ${label} 实际新增可见 [${diff(visibleNow[scope], afterRead[scope]).added.join(",")}] 将不可见 [${diff(visibleNow[scope], afterRead[scope]).removed.join(",")}]${credOk ? "" : "; 放行件缺现行凭据"}`, { ...meta, currentHash: st.hash });
		}
		/* ⑨ 台账 */
		const ts = new Date().toISOString();
		try { audit({ ts, ev: "lock-scoped-rule", severity: "info", who: "rule", names: list, scope, preset: X, decision: plan.decision, key: plan.key, ...(plan.splitFirst ? { splitFirst: true } : {}), ...(plan.materializeFirst ? { materializeFirst: true } : {}), expandedConfirmed: action === "allow" ? true : null, stateBefore: "pending", stateAfter: "pending", beforeHash: st.hash, afterHash: newHash, ...(backup ? { backup } : {}), placements: plan.placements }); } catch { /* noop */ }
		if (cfgWritten) {
			const changes = configChanges(cur, nextCfg);
			try { audit({ ts, ev: "config-saved", severity: "info", who: "rule", scope, preset: X, key: plan.key, decision: plan.decision, keys: changes.map((c) => c.key), changed: true, beforeHash: st.hash, afterHash: newHash, backup, protectedConfirmed: pd.mainHit.length ? true : null, protected: pd.mainHit.map((h) => h.name), normalized: [], counts: Object.fromEntries(changes.map((c) => [c.key, { before: c.before, after: c.after }])) }); } catch { /* noop */ }
		}
		log(`作用域裁决 ${list.length} 件 → ${action}(${label}; ${plan.key ? `写 ${plan.key}` : "仅记录裁决"})`);
		return { ok: true, ruled: list.length, action, scope, preset: X, decision: plan.decision, key: plan.key, splitFirst: plan.splitFirst, materializeFirst: plan.materializeFirst, state: "pending", beforeHash: st.hash, afterHash: newHash, backup, placements: plan.placements, ...(Object.keys(warnings).length ? { warnings } : {}), ...(plan.warnings.length ? { notes: plan.warnings } : {}) };
	} catch (e) { return { ok: false, error: String((e && e.message) || e) }; }
}
/** [草稿入参] 草稿文件上限(与脚本 writeDraftFile 同名同值): 超限先 stat 拒, 不读入内存。 */
const PREVIEW_DRAFT_MAX_BYTES = 1048576;
/** [草稿入参] draft-unknown-keys 错误里列出的未知顶层键名上限。 */
const DRAFT_UNKNOWN_KEYS_SHOWN = 5;
/** [草稿入参] 草稿允许的顶层键 = 配置键白名单(scripts/config-revise.mjs 的 KEY_SPECS 键集, 顺序同源) ∪ 不落盘的控制键。
 *  新增配置键时同步三处: 脚本 KEY_SPECS、本常量、config.default.json 的键说明(常量同步守卫锁住两侧逐字相等)。 */
const DRAFT_TOP_KEYS = Object.freeze([
	"_note", "enabled", "main_gate", "autoDenyNew", "main_deny", "baseline_deny", "preset_deny", "preset_supplement", "create_goal_shadow_presets",
	"preset_allow", "preset_extra_allow", "preset_extra_deny", "main_preset_allow", "main_preset_extra_deny", "preset_rules", "tool_text_override", "capabilities",
	...SAVE_CONTROL_KEYS,
]);
/**
 * [草稿入参] preview_gate 的草稿入参解析(纯读文件系统, 探针可真调):
 *   draft(内联对象) 与 draftPath(plan --draft-out 产出的草稿文件)二选一; 都不给 = 仿真现状面(现状行为不变)。
 *   只对 draftPath 从严(模型看得见自己传的内联对象, 看不见文件内容, 工具替它把关), 按固定顺序检查, 任一失败 ⇒ { ok:false, reason, error }:
 *     draft-conflict(同给) → draft-path-invalid(非空 / 绝对路径 / 常规文件且非符号链接 / 不指向配置·lock·台账自身 / .json)
 *     → draft-file-missing / draft-file-too-large → draft-file-encoding → draft-file-parse → draft-file-shape → draft-unknown-keys
 *   内联 draft 只查一条: 给了就必须是普通对象(数组 / 字符串 / 数字 ⇒ draft-inline-invalid; 此前静默当空草稿 ⇒「配了像没配」)。
 *   错误文本一律不回显文件内容(JSON 解析错误只留位置数字; 未知键只列键名, 至多 DRAFT_UNKNOWN_KEYS_SHOWN 个)。
 * 成功 ⇒ { ok:true, draft, draftSource }: { kind:"file", path, bytes, sha(文件字节 sha256 前 16 位 = plan 的 draftHash), keys } | { kind:"inline", bytes, keys } | { kind:"none" }。
 */
function loadDraftInput({ draft, draftPath } = {}) {
	const given = (v) => v !== undefined && v !== null;
	const keysOf = (o) => Object.keys(o).sort();
	if (given(draft) && given(draftPath)) return { ok: false, reason: "draft-conflict", error: "draft 与 draftPath 只能给一个(两者语义等价, 静默取其一会落入「配了像没配」)" };
	if (!given(draftPath)) {
		if (!given(draft)) return { ok: true, draft: {}, draftSource: { kind: "none" } };
		if (!isPlainObj(draft)) return { ok: false, reason: "draft-inline-invalid", error: `内联 draft 必须是普通对象(顶层键的候选值), 实得 ${Array.isArray(draft) ? "数组" : typeof draft}` };
		return { ok: true, draft, draftSource: { kind: "inline", bytes: Buffer.byteLength(JSON.stringify(draft), "utf8"), keys: keysOf(draft) } };
	}
	if (typeof draftPath !== "string" || !draftPath.trim()) return { ok: false, reason: "draft-path-invalid", error: "draftPath 必须是非空字符串(草稿 JSON 文件的绝对路径)" };
	const raw = draftPath.trim();
	if (raw.startsWith("~") || !isAbsolute(raw)) return { ok: false, reason: "draft-path-invalid", error: "draftPath 必须是绝对路径(盘符 / UNC / POSIX 根; 不展开 ~, 不解析相对路径)" };
	const abs = resolvePath(raw);
	const norm = (p) => { try { const r = resolvePath(String(p)); return process.platform === "win32" ? r.toLowerCase() : r; } catch { return ""; } };
	const selfs = [["配置文件", CFG_PATH()], ["lock 文件", LOCK_PATH()], ["台账文件", AUDIT_PATH]];
	const self = selfs.find(([, p]) => norm(p) && norm(p) === norm(abs));
	if (self) return { ok: false, reason: "draft-path-invalid", error: `draftPath 不得指向${self[0]}自身` };
	if (extname(abs).toLowerCase() !== ".json") return { ok: false, reason: "draft-path-invalid", error: "draftPath 的扩展名必须是 .json" };
	let st;
	try { st = lstatSync(abs); } catch (e) { return { ok: false, reason: "draft-file-missing", error: `草稿文件不存在或不可访问: ${abs}(${(e && e.code) || "lstat 失败"})` }; }
	if (!st.isFile() || st.isSymbolicLink()) return { ok: false, reason: "draft-path-invalid", error: "draftPath 必须是常规文件(不接受目录 / 符号链接 / 目录联接)" };
	if (st.size > PREVIEW_DRAFT_MAX_BYTES) return { ok: false, reason: "draft-file-too-large", error: `草稿文件 ${st.size} 字节, 超过上限 ${PREVIEW_DRAFT_MAX_BYTES} 字节` };
	let buf;
	try { buf = readFileSync(abs); } catch (e) { return { ok: false, reason: "draft-file-missing", error: `草稿文件不可读: ${(e && e.code) || "读取失败"}` }; }
	if (buf.length > PREVIEW_DRAFT_MAX_BYTES) return { ok: false, reason: "draft-file-too-large", error: `草稿文件 ${buf.length} 字节, 超过上限 ${PREVIEW_DRAFT_MAX_BYTES} 字节` };
	const body = (buf.length >= 3 && buf[0] === 0xef && buf[1] === 0xbb && buf[2] === 0xbf) ? buf.subarray(3) : buf;   /* 剥 UTF-8 BOM */
	let text;
	try { text = new TextDecoder("utf-8", { fatal: true }).decode(body); } catch { return { ok: false, reason: "draft-file-encoding", error: "草稿文件不是合法的 UTF-8(严格解码失败)" }; }
	let parsed;
	try { parsed = JSON.parse(text); } catch (e) { const m = /position (\d+)/.exec(String((e && e.message) || "")); return { ok: false, reason: "draft-file-parse", error: `草稿 JSON 解析失败${m ? `(position ${m[1]})` : ""}` }; }
	if (!isPlainObj(parsed)) return { ok: false, reason: "draft-file-shape", error: "草稿文件须是 JSON 对象(形态① = plan 的 previewDraft; 形态② = plan --json 的输出对象)" };
	const obj = (parsed.cmd === "plan" && isPlainObj(parsed.previewDraft)) ? parsed.previewDraft : parsed;   /* 形态②: plan --json 的输出对象 ⇒ 取其 previewDraft */
	const unknown = keysOf(obj).filter((k) => !DRAFT_TOP_KEYS.includes(k));
	if (unknown.length) return { ok: false, reason: "draft-unknown-keys", error: `草稿含未知顶层键(不在配置键白名单): ${unknown.slice(0, DRAFT_UNKNOWN_KEYS_SHOWN).join(", ")}${unknown.length > DRAFT_UNKNOWN_KEYS_SHOWN ? `(另 ${unknown.length - DRAFT_UNKNOWN_KEYS_SHOWN} 个)` : ""}` };
	return { ok: true, draft: obj, draftSource: { kind: "file", path: abs, bytes: buf.length, sha: configHash(buf), keys: keysOf(obj) } };
}
/**
 * preview_gate 的纯计算(不写任何文件、不 restrict、不记台账):
 *   1) next = 当前配置 ⊕ draft 的浅合并(只换 draft 点名的顶层键; 对象展开不会触发 __proto__ setter);
 *   2) before / after 两张面 = gateSvc.previewFace(preset, { cfg }) —— 与面板「生效面预览」同一份面计算;
 *      enabled=false ⇒ 两面全可见, main_gate=false ⇒ 主会话面全可见(镜像 gateMain / gateAgent 的早退);
 *   3) 保护命中与 save / rule 共用 selfProtectedHits / mainProtectedInvisible;
 *   4) 档位: selfHit 非空 ⇒ reject; 任一角色 REVISION_CHAIN 件可见性下降、或自身面扩张(added 非空)⇒ high; 否则 normal。
 *      [v0.19.2·用户裁决] 自身面扩张另以 expanded([{role,preset,added}]) 出参 —— 须用户确认(面板保存视为已确认, 记台账 expandedConfirmed)。
 *   5) [用户裁决 C] scope(缺省 "all" / "preset"): all = 对全部会话类型分层输出 —— L1 汇总 tier(取高)/rejectReasons/affected/unchangedRoles/expanded,
 *      L2 details[].beforeCount/afterCount/added[]/removed[], L3 归因 removed[].by / added[].from(取面计算自带的归因, 不另写语义)。
 * 面计算不可用(tools 服务未就绪 / 配置不可读)⇒ { ok:false, error }。
 * @param {object} draft 配置片段(顶层键候选值)
 * @param {string} preset 目标 preset(空串 = 无 preset)
 * @param {{cfg?: object, lock?: object, hash?: string|null, scope?: string, draftPath?: string}} opts 探针注入用(缺省读磁盘现状); draftPath = 草稿文件(与 draft 二选一)
 */
function previewGateCompute(draft, preset, opts = {}) {
	const cur = (opts.cfg !== undefined) ? opts.cfg : readConfig();
	if (!cur || typeof cur !== "object") return { ok: false, error: "配置文件不可读(损坏或缺失): 无法仿真" };
	/* [草稿入参] draft / draftPath 二选一(同给 ⇒ draft-conflict); 都不给 = 仿真现状面(现状行为不变); 内联 draft 非对象 ⇒ 报错(不再静默当空草稿)。 */
	const dIn = loadDraftInput({ draft, draftPath: opts.draftPath });
	if (!dIn.ok) return { ok: false, error: `[preview_gate] 草稿不可用(${dIn.reason}): ${dIn.error}`, draftReason: dIn.reason };
	const d = dIn.draft;
	const lock = (opts.lock !== undefined) ? opts.lock : readLock();
	const p = String(preset ?? "").trim();
	const scope = opts.scope === "preset" ? "preset" : "all";   /* [用户裁决 C] 缺省 all = 全部会话类型分层输出; 其它取值一律按 all */
	const hash = (opts.hash !== undefined) ? opts.hash : (() => { try { return readConfigState().hash; } catch { return null; } })();
	const next = { ...cur, ...d };
	for (const k of SAVE_CONTROL_KEYS) delete next[k];
	const fr = faceRoleDiff(cur, next, p, lock);   /* 两张面 + 逐角色差分(与 save 的 expanded 同一份面计算) */
	if (!fr.ok) return { ok: false, error: fr.error };
	const focusKnown = fr.after.knownCount ?? fr.before.knownCount ?? null;   /* [可见数口径] 分母 = 焦点 preset 的在册可裁集件数 */
	const roles = Object.fromEntries(Object.entries(fr.roles).map(([role, r]) => [role, { ...r, knownCount: focusKnown }]));   /* roles[*] 增 knownCount(绝对数的分母) */
	const knownMain = mainKnownSets();
	const selfProt = selfProtectedHits(withMcpPolicyDeny(next), knownMain);
	const selfDiff = selfProtectedDiff(withMcpPolicyDeny(cur), withMcpPolicyDeny(next), knownMain);
	const selfHit = selfDiff.selfHit;   /* 仅本次新致 ⇒ reject 档; 盘上既有违规列 selfHitExisting(info), 不升档 */
	const { mainHit, protectedExisting } = protectedDiff(withMcpPolicyDeny(cur), withMcpPolicyDeny(next), knownMain);   /* 软保护: 与 save 同一「新致差分」口径 */
	const pendingBypass = previewPendingBypass(cur, d, lock);
	const ruledPlacements = previewRuledPlacements(cur, d, lock);   /* [作用域裁决] 新放进且有凭据的 pending 落点(不算绕过) */
	const ctxHits = contextProtectedHits(next);   /* [二审 S1] 上下文核心保护集(不可裁): 与 save 的 invalid 拒存同源 ⇒ 命中即 reject 档 */
	const tierReasons = [];
	if (selfHit.length) tierReasons.push(`硬保护命中: ${[...new Set(selfHit.map((h) => h.name))].join(",")} 被名单点名`);
	if (ctxHits.length) tierReasons.push(`上下文名单命中核心保护集(不可裁: ${PROTECTED_CONTEXT.join(", ")}): ${ctxHits.join(", ")}`);
	/* [用户裁决 C] 分层: L1 汇总(affected 只列有变化者 / unchangedRoles / expanded; 档位对全部会话类型取高) · L2 逐「角色×preset」计数 ·
	 * L3 归因(removed[].by = 本次被哪条键 / 规则裁掉; added[].from = 此前因何不可见 —— 取面计算自带的归因, 不另写语义)。
	 * scope:"preset" = 只看目标 preset 这一个会话类型(现状形态); 缺省 all = 全部会话类型(配置里出现过的 preset ∪ 影子名单 ∪ 目标 preset ∪ 无 preset)。 */
	const targets = scope === "preset" ? [p] : expansionPresets(cur, next, [p]);
	const seen = new Map([[p, fr]]);
	const affected = [], details = [];
	let unchangedRoles = 0, partial = false;
	for (const q of targets) {
		let fq = seen.get(q);
		if (!fq) {
			fq = faceRoleDiff(cur, next, q, lock);
			if (!fq.ok) { partial = true; continue; }   /* 该会话类型面算不出: 跳过并标注, 不臆造「无变化」 */
			seen.set(q, fq);
		}
		for (const role of Object.keys(PREVIEW_ROLES)) {
			const { added, removed, before, after } = fq.roles[role];
			if (!added.length && !removed.length) { unchangedRoles++; continue; }
			const label = (scope === "preset" || !q) ? PREVIEW_ROLES[role] : `${PREVIEW_ROLES[role]}(preset ${q})`;
			const gone = removed.filter((n) => REVISION_CHAIN.includes(n));
			if (gone.length) tierReasons.push(`${label}的写/验证/回滚链可见性下降: ${gone.join(",")}`);
			if (added.length) tierReasons.push(`${label}自身面扩张(出现原本不可见的工具): ${added.join(",")}`);
			const afterOff = faceGateOff(next, role);
		affected.push({ role, preset: q, added, removed });
		details.push({ role, preset: q, beforeCount: before.length, afterCount: after.length,
			knownCount: fq.after.knownCount ?? fq.before.knownCount ?? null,   /* [可见数口径] 该 preset 的在册可裁集件数(绝对数的分母; scope:all 也在每个角色行里带) */
			added: added.map((n) => ({ name: n, from: `${faceWhy(fq.before, role, n)}${afterOff ? `; ${faceOffWhy(next, role)}` : ""}` })),
			removed: removed.map((n) => ({ name: n, by: faceWhy(fq.after, role, n) })) });
		}
	}
	const expanded = details.filter((x) => x.added.length).map((x) => ({ role: x.role, preset: x.preset, added: x.added.map((a) => a.name) }));
	const tier = (selfHit.length || ctxHits.length) ? "reject" : (tierReasons.length ? "high" : "normal");
	const rejectReasons = tierReasons.filter((r) => r.startsWith("硬保护命中") || r.startsWith("上下文名单命中核心保护集"));   /* [用户裁决 C] reject 原因(硬保护句子; 空 = 无) */
	const notes = [];
	if (selfHit.length && gateOffForSelfProtect(next)) notes.push(GATE_OFF_SELF_PROTECT_NOTE);
	for (const h of selfDiff.selfHitExisting) notes.push(selfHitExistingLines([h])[0]);   /* 盘上既有违规: 只告知 */   /* [v0.19.2·lead] 闸门关闭不改变 reject 档, 只追加提示(与 save / rule / 脚本通道同句) */
	for (const h of selfProt.selfHitByKeepOnly) notes.push(selfProtectedInfoLines([h])[0]);   /* keep-only 域: 只提示 */
	for (const h of selfProt.emptyKeepOnly) notes.push(emptyKeepOnlyInfoLines([h])[0]);   /* 显式空清单(全裁): 只告知 */
	if ("enabled" in d) notes.push("draft 含 enabled: 总开关由人独占(脚本通道拒绝写入; 面板通道可改)");
	if (pendingBypass.length) notes.push("draft 把 lock 的 pending 件放进了 allow 类键且无裁决凭据 = 绕过新工具闸门: 脚本通道拒绝(退出码 4); 请先经裁决通道裁决该件(面板「按作用域裁决」或 config-revise.mjs rule)");
	if (typeof d.expectHash === "string" && d.expectHash !== hash) notes.push(`draft.expectHash(${d.expectHash}) ≠ 当前配置 hash(${hash}): 真保存会被 CAS 拒绝(config-changed), 请重新载入后再改`);
	/* [作用域裁决] lock 节: pendingBypass(本次新放进且无凭据) / ruledPlacements(本次新放进且有凭据) / scoped(pending 件在各作用域的裁决状态; 与脚本 plan 同一份 scopedRulings ⇒ 同一 lock 必得同一输出) */
	const out = { ok: true, scope, baselineHash: hash, preset: p, basis: { universe: "registered" }, draftSource: dIn.draftSource, roles, expanded, protection: { selfHit, selfHitByKeepOnly: selfProt.selfHitByKeepOnly, emptyKeepOnly: selfProt.emptyKeepOnly, selfHitExisting: selfDiff.selfHitExisting, mainHit, mainHitExisting: protectedExisting, contextHits: ctxHits }, lock: { pendingBypass, ruledPlacements, scoped: scopedRulings(lock, { preset: scope === "preset" ? p : "", max: PREVIEW_GATE_PENDING_LIST_MAX }) }, takesEffect: PREVIEW_TAKES_EFFECT_TEXT, tier, tierReasons, rejectReasons, affected, unchangedRoles, details, notes };
	if (partial) out.partial = true;   /* 有会话类型面算不出: 如实标注, 不冒充「无变化」 */
	return out;
}

/* ── 面板数据面(闭包服务对象 + 网关双通道, 照 shim-panel 范式) ── */
const gateSvc = {
	status() {
		/* [v0.17.0] 面板读取顺带做包装存活探测/懒装重试(节流内至多一次) */
		try { ensureDefinitionsWrap(); } catch { /* noop */ }
		const cfg = readConfig();
		const mg = resolveMainGate(cfg); /* [v0.19.1] 主会话闸门三态(面板显示用) */
		/* [text-override] 同理: 配置里有**有效覆盖条目**时, 面板读取顺带做文案覆盖包装的存活探测 / 行为级自检 / 懒装重试。
		 * ★ 表为空(无键 / 空对象 / 仅 _note)时这三步都必须是零操作 —— 尤其不能因为「面板被读过」就把包装装上
		 *   (2026-12-06 探针 A5c 抓到: 初版只判了键是否存在, 空表也会装 ⇒ 违反「无配置零行为变化」)。 */
		let textOvCount = 0;
		try { textOvCount = normalizeTextOverride(cfg.tool_text_override).table.size; } catch { /* noop */ }
		if (textOvCount > 0 && cfg?.enabled !== false) { /* 总开关关闭 = 应急停手: 面板读取也不去装 / 探包装 */
			try { textOverrideTraversedCheck(); } catch { /* noop */ }
			try { ensureTextOverrideWrap(); } catch { /* noop */ }
			try { verifyTextUnverified(); } catch { /* noop */ } /* 延后的「未知工具」裁定(快照时未下结论的名字) */
		}
		/* [v0.15 §10] 双语义回落清单直接进 status() ⇒ 面板一眼可见。
		 * 判定: 配了 preset_allow[p] 但未配 main_preset_allow[p] ⇒ 主会话侧
		 * 仍在回落共用键(该键主会话侧=keep-only 正面清单, 子代侧=baseline 豁免集)。 */
		const allowFallbacks = (() => {
			try {
				const pa = cfg?.preset_allow && typeof cfg.preset_allow === "object" ? cfg.preset_allow : {};
				const ma = cfg?.main_preset_allow && typeof cfg.main_preset_allow === "object" ? cfg.main_preset_allow : {};
				const rows = [];
				for (const [p, list] of Object.entries(pa)) {
					if (!Array.isArray(list)) continue;
					if (Array.isArray(ma[p])) continue;
					rows.push({ preset: p, count: list.length });
				}
				return rows;
			} catch { return []; }
		})();
		return {
			/* [v0.19.2] 写侧状态: hash = 配置原文 hash(面板载入草稿时记下, 保存时作 expectHash; 缺失 ⇒ null; 损坏态 = 损坏原文的 hash);
			 * config_corrupt = 文件在但解析不出(面板据此显示「保存将按草稿整份重建」); protected_self = 硬保护名单; backup_dir = 自动备份目录。
			 * 原文读不出(I/O)⇒ hash:null + config_corrupt:true(面板无 hash 可带 ⇒ 不做 CAS, 但保存时 readConfigState 会抛 ⇒ 不会覆盖)。 */
			hash: (() => { try { return readConfigState().hash; } catch { return null; } })(),
			config_corrupt: (() => { try { return readConfigState().corrupt; } catch { return true; } })(),
			protected_self: [...PROTECTED_SELF], protected_main_hint: PROTECTED_MAIN_HINT, backup_dir: CONFIG_BACKUP_DIR(),
			ok: true, enabled: cfg?.enabled !== false, config_path: CFG_PATH(),
			/* [v0.19.1] 主会话闸门三态: main_gate = 配置里的原值(缺省 null = 「未设置」, 面板据此显示);
			 * main_gate_effective = 实际是否治理主会话; main_gate_state = on/off/unset; main_gate_note = 说明。 */
			main_gate: mg.raw, main_gate_effective: mg.on, main_gate_state: mg.state,
			main_gate_note: `${MAIN_GATE_NOTE} 当前: ${mg.state === "unset" ? "未设置(沿用旧行为)" : mg.on ? "治理" : "关闭"}。`,
			config: cfg || { baseline_deny: DEFAULT_BASELINE },
			/* [tools-guard] 统一 MCP 策略状态(只读; 缺省/为空 ⇒ active=false ⇒ 零行为变化) */
			mcp_policy: (() => { const p = mcpPolicyOf(cfg); return { active: p.active, deny_servers: p.denyServers, deny_tools: p.denyTools, hide_catalog: p.hideCatalog, errors: p.errors }; })(),
			default_baseline: DEFAULT_BASELINE,
			default_capabilities: DEFAULT_CAPABILITIES, /* Tab5 能力标签编辑的数据源 */
			audit_path: AUDIT_PATH, lock_path: LOCK_PATH(),
			/* [作用域裁决] lock.scoped = pending 件在各作用域的裁决状态(面板 pending 行的「现状列」; 与 preview_gate / plan 的 lock.scoped 同一份 scopedRulings):
			 * { total, items: [{ name, state, rulings, allowedIn: ["child@x"], deniedIn: ["main@x"], rest: ["main", "child", …] }](最多 PREVIEW_GATE_PENDING_LIST_MAX 条), truncated, max } */
			lock: { path: LOCK_PATH(), scoped: scopedRulings(readLock(), { max: PREVIEW_GATE_PENDING_LIST_MAX }) },
				/* [v0.11] 单一权威源下发: 版本与保护集以 host 为准, 客户端镜像仅回退 */
				version: PKG_VERSION, protected_main: [...PROTECTED_MAIN],
				/* [v0.18.3·R17] 宿主**代码新鲜度**: true = 盘上代码比运行中的新 ⇒ 该重启 */
				code_stale: codeStale(), host_code_hash: HOST_CODE_HASH_LOADED,
				/* [v0.18.3] 宿主支持的**面板接口能力位**(R17: 徽标按能力位判「宿主待重启」, 不按版本号) */
				client_apis: [...CLIENT_APIS_SUPPORTED],
			/* [text-override] 工具文案覆盖状态(面板降级条 / 只读页签的头部; 明细走 textOverrideInfo) */
			text_override: { ...textOverrideStatus(), enabled: cfg?.enabled !== false }, /* enabled: 总开关(=false 时新 agent 冻结为空) */
			/* [v0.17.0] 上下文控制面状态: 自有层工具治理(定义包装)自检结果 + 保护集 + 前缀(面板降级条/只读展示) */
			context_gate: { wrap: CTX_STATE.wrap, wrapKind: CTX_STATE.wrapKind, wrapErr: CTX_STATE.wrapErr, wrapNote: CTX_STATE.wrapNote, wrapCalls: CTX_STATE.wrapCalls, hiddenDefs: CTX_STATE.hiddenDefs, hiddenByMcp: CTX_STATE.hiddenByMcp || 0, protected: [...PROTECTED_CONTEXT], prefixes: { section: SECTION_PREFIX, context: CONTEXT_PREFIX }, saveKeepsEmptyRoleKey: true,
				/* [v0.18.8] 宿主形状与包装目标(可观测位): alpha2 ⇒ 包 definitions; alpha3 ⇒ 包 getAll;
				 * compatView = 兼容 view 的安装结果(宿主自带/已装/复用/失败原因)。 */
				hostShape: CTX_STATE.hostShape, wrapTarget: CTX_STATE.wrapTarget, compatView: CTX_STATE.compatView ? { ok: CTX_STATE.compatView.ok, installed: CTX_STATE.compatView.installed, shape: CTX_STATE.compatView.shape, reason: CTX_STATE.compatView.reason } : null },   /* [v0.18.0] 能力位: 保存保留 main_preset_extra_deny 的显式空数组(面板据此决定能否用 [] 表达「主会话侧不叠加」) */
				/* [v0.15 §10] 双语义回落清单(preset_allow 未拆分的那些) */
				allow_fallbacks: allowFallbacks,
				allow_fallback_count: allowFallbacks.length,
				/* [v0.14.0 P0] 降级可见性: peer 未就绪 ⇒ 治理停用, 面板必须显示出来。
				 * (静默不裁剪 = fail-open 假装正常, 比崩更危险) */
				degraded: !peersReady(),
				degraded_reason: peersReady() ? null : String(peerError() || "宿主 peer 未就绪"),
				peer_layout: PEER_LAYOUT,
		};
	},
	save(payload) {
		/* [v0.19.2] 面板保存加固(规格 §4.2): 入参新增三个**不落盘**的控制键(均可缺省, 兼容旧面板):
		 *   expectHash       = 载入草稿时的配置原文 hash(status().hash); 给了且与磁盘现状不等 ⇒ config-changed, 不写
		 *   confirmProtected = 用户已在确认框勾选「官方核心工具将不可见」; 软保护命中而无此键 ⇒ protected-unconfirmed, 不写
		 *   preview          = true ⇒ 只返回变更摘要与 warnings, 不写盘(供确认弹窗用; 与真保存走同一条校验链 ⇒ 永不分叉)
		 * 损坏态(文件在但解析不出): 保留「按草稿整份重建」为恢复通道 —— CAS 取损坏原文 hash、自动备份损坏原文、
		 *   台账带 rebuiltFromCorrupt:true(§4.2 第 10 项)。文件缺失 ⇒ 同样按草稿首建(无原文可备份)。 */
		try {
			return withConfigWriteLock(() => {
			const draft = (payload && typeof payload === "object" && !Array.isArray(payload)) ? payload : {};
			const has = (k) => Object.prototype.hasOwnProperty.call(draft, k);
			/* ① CAS 先行: 重读磁盘原文算 hash(不走缓存) */
			const st = readConfigState();
			if (st.corrupt) readConfig();   /* 只为触发节流内的 config-corrupt 告警与台账(文案见 CONFIG_CORRUPT_WARN) */
			if (draft.expectHash !== undefined && draft.expectHash !== null && draft.expectHash !== "") {
				if (typeof draft.expectHash !== "string" || draft.expectHash !== st.hash) {
					return saveRejected("config-changed", `expectHash=${String(draft.expectHash).slice(0, 32)} ≠ 磁盘现状 ${st.hash === null ? "(文件缺失)" : st.hash}`, { who: "panel", currentHash: st.hash });
				}
			}
			const curCfg = st.raw || {};   /* 损坏 / 缺失态: 以面板草稿为准(原值不可读; 重建可追溯, 见下) */
			/* [v0.11.1 MoA P1] 重建可追溯的 config-rebuilt-from-panel 台账已移到真正写盘之前(审查 S8: preview 只算不写 ⇒ 零留痕) */
			/* ② 组装 next。[v0.8.4 P0-A 修复] spread 保真: 未透传键(如 preset_supplement 及未来新增)一律保留
			 * —— 白名单式重建会静默抹掉面板不认识的键。 */
			const { _note: _omitNote, ...curRest } = curCfg;
			const rawMap = (v) => (v && typeof v === "object" && !Array.isArray(v) ? v : {});
			const next = {
				...curRest,
				/* [v0.19.2·lead 抽查] 总开关与「自动拒绝新工具」缺省保留现值(与下三键同款): 请求**不带**该键时不得把盘上的 enabled:false(急停)
				 * 静默解除成 true; 带了才按草稿(仅显式 false 为关); 盘上也没有该键 ⇒ 视为 true(「删键 = 开启」语义不变);
				 * 损坏 / 缺失态 curCfg={} ⇒ 两者为 true(与此前一致)。 */
				enabled: has("enabled") ? draft.enabled !== false : (curCfg.enabled !== false),
				autoDenyNew: has("autoDenyNew") ? draft.autoDenyNew !== false : (curCfg.autoDenyNew !== false),
				/* [v0.19.2 §4.2-5] 缺省键不重置: baseline_deny / preset_allow / preset_extra_deny 仅草稿**显式携带**时覆盖,
				 * 否则保留盘上现值(盘上也没有 ⇒ 内置缺省)。此前不带这三键的旧保存会把它们清回缺省。 */
				baseline_deny: has("baseline_deny") ? (Array.isArray(draft.baseline_deny) ? draft.baseline_deny.map(String).filter(Boolean) : DEFAULT_BASELINE)
					: (Array.isArray(curCfg.baseline_deny) ? curCfg.baseline_deny : DEFAULT_BASELINE),
			preset_allow: has("preset_allow") ? ((draft.preset_allow && typeof draft.preset_allow === "object") ? draft.preset_allow : {}) : rawMap(curCfg.preset_allow),   /* 现状透传(显式 [] 原样保留 = 子代侧无豁免; 未拆分时同名主会话回落成空 keep-only —— 软保护会在保存时要求确认) */
				preset_extra_allow: has("preset_extra_allow") ? ((draft.preset_extra_allow && typeof draft.preset_extra_allow === "object") ? draft.preset_extra_allow : {}) : rawMap(curCfg.preset_extra_allow),   /* [作用域裁决] 子代专属豁免: 与 preset_allow 同款透传(草稿显式携带才覆盖, 否则保留现值); 不参与主会话回落 */
			preset_extra_deny: has("preset_extra_deny") ? ((draft.preset_extra_deny && typeof draft.preset_extra_deny === "object") ? draft.preset_extra_deny : {}) : rawMap(curCfg.preset_extra_deny),
				/* [v0.4] main_deny 透传: payload 未给(旧面板保存)时保留现值, 不清空 */
				main_deny: Array.isArray(draft.main_deny) ? draft.main_deny.map(String).filter(Boolean) : (Array.isArray(curCfg.main_deny) ? curCfg.main_deny : []),
				/* [v0.11] 主会话按角色两键透传(同 main_deny 模式: payload 未给→保留现值) */
					main_preset_allow: normPresetMap(draft.main_preset_allow) ?? normPresetMap(curCfg.main_preset_allow) ?? {},
					main_preset_extra_deny: normPresetMap(draft.main_preset_extra_deny, { keepEmpty: true }) ?? normPresetMap(curCfg.main_preset_extra_deny, { keepEmpty: true }) ?? {},   /* [v0.18.0] 显式空数组 = 该角色主会话侧明确不叠加(不回落共用键) */
					/* [v0.9] preset_deny 透传(同 main_deny 模式) */
				preset_deny: Array.isArray(draft.preset_deny) ? draft.preset_deny.map(String).filter(Boolean) : (Array.isArray(curCfg.preset_deny) ? curCfg.preset_deny : []),
				/* [v0.5] capabilities 透传(能力标签表, config 存在则整体覆盖内置):
				 * 显式传表→校验落盘; 显式传 null→恢复内置(清 config 键); 未给(键不存在)→保留现值 */
				...("capabilities" in draft
					? (draft.capabilities && typeof draft.capabilities === "object" && !Array.isArray(draft.capabilities)
						? { capabilities: Object.fromEntries(Object.entries(draft.capabilities)
							.filter(([, v]) => Array.isArray(v) && v.length > 0)
							.map(([k, v]) => [String(k).trim(), v.map(String).filter(Boolean)])) }
						: {})
					: (curCfg.capabilities && typeof curCfg.capabilities === "object" ? { capabilities: curCfg.capabilities } : {})),
				/* [v0.15 P1a] preset_rules 透传(每 preset 一份专属配置)。
				 * ★ ★ 白名单式重建会**静默丢弃**面板不认识的键 —— 面板提交 {...draft}
				 *   会带上 preset_rules, 但若此处不显式透传, 用户在面板配的规则会
				 *   **保存成功却完全不生效**(静默丢失, 本插件最批判的失败族)。
				 *   ⇒ 显式透传 + **落盘前逐 preset 校验**(与运行期 resolvePresetRules 同口径):
				 *   非法项(含未实现的 exempt 取值)⇒ **拒绝整次保存并报错**,
				 *   绝不「接受后当没看见」(§3.6 硬约束)。
				 *   payload 未给 preset_rules ⇒ 保留现值(与 main_deny 同模式)。 */
				...("preset_rules" in draft
					? (normalizePresetRules(draft.preset_rules).ok
						? { preset_rules: normalizePresetRules(draft.preset_rules).value }
						: {})
					: (curCfg.preset_rules && typeof curCfg.preset_rules === "object" ? { preset_rules: curCfg.preset_rules } : {})),
				/* [tools-guard] mcp_policy 透传(缺省键不重置, 与 baseline_deny 同款纪律):
				 *   草稿**显式携带**才覆盖; 不带该键的保存不得清掉盘上既有的 mcp_policy(lead 抽查纪律)。
				 *   显式 null ⇒ 删键(回到「未配置」= 零行为变化); 非法形态 ⇒ 下方校验拒存(不落盘半份配置)。 */
				...(has("mcp_policy")
					? (draft.mcp_policy === null ? {} : { mcp_policy: (draft.mcp_policy && typeof draft.mcp_policy === "object" && !Array.isArray(draft.mcp_policy)) ? draft.mcp_policy : {} })
					: (curCfg.mcp_policy && typeof curCfg.mcp_policy === "object" && !Array.isArray(curCfg.mcp_policy) ? { mcp_policy: curCfg.mcp_policy } : {})),
			};
			/* [v0.19.2 §4.2-4] 规范化不静默: normPresetMap 维持现状 —— main_preset_allow 的显式 [] 在面板保存时丢弃(= 该 preset 主会话裁全部,
			 * 面板清空应恢复为「不设名单」而非全裁), 但把被丢弃的子键列进返回体与台账的 normalized。盘上被顺带规范化的同样告知。
			 * preset_allow / preset_extra_deny / main_preset_extra_deny 不经 normPresetMap 丢空(前两者原样透传, 后者 keepEmpty)⇒ 无可告知项。 */
			const normalized = [
				...presetMapNormalized(draft.main_preset_allow, "main_preset_allow"),
				...(!has("main_preset_allow") ? presetMapNormalized(curCfg.main_preset_allow, "main_preset_allow") : []),
			];
			/* ③ 内容校验。[v0.19.1] main_gate 三态透传(白名单合并): payload 给 true/false ⇒ 落盘; 显式 null ⇒ 删键(回到「未设置');
			 * 未给 ⇒ 保留现值(上方 ...curRest 已带回); 其它类型 ⇒ **拒绝整次保存**(不落盘半份配置, 与 preset_rules 同款姿态)。 */
			if ("main_gate" in draft) {
				const mv = draft.main_gate;
				if (mv === null) delete next.main_gate;
				else if (mv === true || mv === false) next.main_gate = mv;
				else {
					const msg = `main_gate 必须是布尔(true/false)或 null(=未设置), 已拒绝保存(未落盘): 实得 ${typeof mv}`;
					try { audit({ ts: new Date().toISOString(), ev: "main-gate-invalid-save", value: String(mv).slice(0, 60) }); } catch { /* noop */ }
					return saveRejected("invalid", msg, { who: "panel", currentHash: st.hash, field: "main_gate" });   /* [v0.19.2·lead 抽查] 三处校验失败统一走 saveRejected ⇒ 记 config-save-rejected 台账(上面各自的事件照旧); field = 出错的键 */
				}
			}
			/* [v0.15 P1a] preset_rules 校验失败 ⇒ **拒绝保存**(不落盘半份配置)。
			 * ★ 放在写盘之前: 否则非法配置会落盘, 而运行期又 fail-loud 忽略它
			 *   ⇒ 用户看到"保存成功"但规则不生效(静默失败)。 */
			if ("preset_rules" in draft) {
				const nr = normalizePresetRules(draft.preset_rules);
				if (!nr.ok) {
					const msg = `preset_rules 配置非法, 已拒绝保存(未落盘): ${nr.errors.join("; ")}`;
					try { audit({ ts: new Date().toISOString(), ev: "preset-rules-invalid-save", errors: nr.errors.slice(0, 5) }); } catch { /* noop */ }
					return saveRejected("invalid", msg, { who: "panel", currentHash: st.hash, field: "preset_rules" });
				}
			}
			/* [tools-guard] mcp_policy 校验(与 preset_rules 同款姿态: 非法 ⇒ 拒存, 不落盘半份配置)。
			 *   归一后写回规范形(未知子键丢弃、数组去重、hide_catalog 落成显式布尔)。 */
			if (has("mcp_policy") && draft.mcp_policy !== null) {
				const mp = normalizeMcpPolicy(draft.mcp_policy);
				if (mp.errors.length) {
					const msg = `mcp_policy 配置非法, 已拒绝保存(未落盘): ${mp.errors.join("; ")}`;
					try { audit({ ts: new Date().toISOString(), ev: "mcp-policy-invalid-save", errors: mp.errors.slice(0, 5) }); } catch { /* noop */ }
					return saveRejected("invalid", msg, { who: "panel", currentHash: st.hash, field: "mcp_policy" });
				}
				next.mcp_policy = { deny_servers: mp.denyServers, deny_tools: mp.denyTools, hide_catalog: mp.hideCatalog };
			}
			/* [v0.17.0] 上下文保护集校验(写侧 fail-loud): 任何名单里的 section:/context: 条目命中核心保护集
			 * ⇒ 拒绝整次保存(不落盘半份配置; 与 preset_rules 同款姿态)。"配了却不生效"必须在保存那一刻说清。 */
			const protectedHits = contextProtectedHits(next);
			if (protectedHits.length) {
				const msg = `上下文名单命中核心保护集(不可裁: ${PROTECTED_CONTEXT.join(", ")}), 已拒绝保存(未落盘): ${protectedHits.join(", ")}`;
				try { audit({ ts: new Date().toISOString(), ev: "context-rule-protected", severity: "warn", scope: "save", names: protectedHits }); } catch { /* noop */ }
				return saveRejected("invalid", msg, { who: "panel", currentHash: st.hash, field: "context_rules", names: protectedHits });
			}
			/* ④ 硬保护(§3·lead 裁定 C, 2026-12-07): draft 使某个**无 keep-only 清单**的 preset 的主会话有效面丢失 dtg 自注册工具 ⇒ 拒存
			 * (状态判定: 生产默认面本就可见自身工具, 状态与差分等价)。有 keep-only 清单的 preset 不拒存, 只在 warnings.info 提示;
			 * 子代侧名单(baseline_deny / preset_extra_deny / preset_deny)点名自身工具 = 允许。 */
			const knownMain = mainKnownSets();
			/* [tools-guard] 两级保护按「主会话有效面」判定 ⇒ mcp_policy.deny_tools 必须视同 main_deny 一并参与,
			 *   否则「经 mcp_policy 点名 core 工具」会绕过写侧保护(运行时仍 strip ⇒ 预览与实际分叉)。 */
			const selfProt = selfProtectedHits(withMcpPolicyDeny(next), knownMain);
			const selfDiff = selfProtectedDiff(withMcpPolicyDeny(curCfg), withMcpPolicyDeny(next), knownMain);   /* [§6.1-12] 只拒本次新致; 盘上既有违规 ⇒ warnings.selfHitExisting(info) */
			const selfHit = selfDiff.selfHit;
			if (selfHit.length) {
				return saveRejected("self-protected", `${[...new Set(selfHit.map((h) => h.name))].join(",")} 将从 ${[...new Set(selfHit.map((h) => (h.preset === null ? "无 preset 的主会话" : `preset ${h.preset} 的主会话`)))].join(" / ")}丢失(经 ${[...new Set(selfHit.map((h) => h.key))].join(" / ")}); dtg 自注册工具不可裁, 请从名单里去掉这些名${gateOffSelfProtectNote(next)}`, { who: "panel", names: selfHit.map((h) => h.name), currentHash: st.hash, selfHit });
			}
			/* ⑤ 软保护(§3·lead 裁定「新致差分」, 2026-12-07): 对本次保存 before→after 的主会话有效面求差分 —— **本次新致**不可见的核心件才进
			 * warnings.protected 并要求 confirmProtected:true; 保存前就不可见的列入 warnings.protectedExisting(info, 展示但不阻塞)。
			 * 判定函数 mainProtectedInvisible 按主会话有效面(执法函数对配置复算, 含 preset_allow 回落读), 不按键名。 */
			const { mainHit, protectedExisting } = protectedDiff(withMcpPolicyDeny(curCfg), withMcpPolicyDeny(next), knownMain);
			const selfInfo = [...selfProtectedInfoLines(selfProt.selfHitByKeepOnly), ...emptyKeepOnlyInfoLines(selfProt.emptyKeepOnly)];   /* keep-only 域提示 + 显式空清单告知(都只告知不拦) */
			const warnings = mainHit.length ? { protected: mainHit.map((h) => h.line) } : {};
			if (protectedExisting.length) warnings.protectedExisting = protectedExisting.map((h) => h.line);
			if (selfInfo.length) warnings.info = selfInfo;
			if (selfDiff.selfHitExisting.length) warnings.selfHitExisting = selfHitExistingLines(selfDiff.selfHitExisting);
			const changes = configChanges(curCfg, next);
			/* [用户裁决] 自身面扩张可审计: 各 (角色, preset) 的 before→after 新增可见件(面计算与 preview_gate 同一份 faceRoleDiff);
			 * 无改动 ⇒ 必无扩张, 不复算。preview / 成功返回都带 expanded; 面板保存 = 用户亲自操作 ⇒ 台账记 expandedConfirmed。 */
			const exp = changes.length ? faceExpansion(curCfg, next) : { expanded: [], partial: false };
			const expanded = exp.expanded;
			/* [作用域裁决] 草稿把 pending 件**新**放进 allow 类键: 面板保存 = 用户亲手操作(保存前已就这份清单弹过确认) ⇒ 用户确认即裁决, 落盘后自动补凭据(via:"save")。
			 * preview 与落盘结果都带 pendingPlacements(将补 / 已补凭据的落点); 带现行凭据的落点只告知(ruledPlacements)。清单与 preview_gate 同一份(previewNewPlacements)。 */
			const lockNow = readLock();
			const pendingPlacements = previewNewPlacements(curCfg, next, lockNow).filter((x) => !x.ruled).map(({ name, key, scope, preset }) => ({ name, key, scope, preset }));
			const ruledPlacements = previewRuledPlacements(curCfg, next, lockNow);
			if (draft.preview === true) {
				return { ok: true, preview: true, hash: st.hash, changes, expanded, warnings, normalized, mainHit, selfHit: [], selfHitExisting: selfDiff.selfHitExisting, pendingPlacements, ruledPlacements, ...(st.corrupt ? { rebuiltFromCorrupt: true } : {}) };
			}
			if (mainHit.length && draft.confirmProtected !== true) {
				return saveRejected("protected-unconfirmed", `${mainHit.map((h) => h.name).join(",")} 将对主会话不可见; 请确认后带 confirmProtected:true 重试, 或改候选(${PROTECTED_MAIN_HINT})`, { who: "panel", names: mainHit.map((h) => h.name), currentHash: st.hash, warnings, mainHit });
			}
			/* ⑥ 自动备份(文件在才备份; 备份失败 ⇒ 不保存 —— 不写没有备份的配置) */
			mkdirSync(profileDir(), { recursive: true });
			let backup = null;
			if (st.exists) {
				const bk = backupConfigFile(st.buf);
				if (!bk.ok) return saveRejected("backup-failed", `${bk.error}(备份目录 ${CONFIG_BACKUP_DIR()})`, { who: "panel", currentHash: st.hash });
				backup = bk.backup;
			}
			if (!st.raw) { try { audit({ ts: new Date().toISOString(), ev: "config-rebuilt-from-panel", note: st.corrupt ? "损坏态下的面板保存: 按草稿整份重建(损坏原文已自动备份)" : "缺失态下的面板保存: 按草稿首建" }); } catch { /* noop */ } } /* [v0.11.1 MoA P1] 重建可追溯; [审查 S8] 放在备份成功之后、写盘之前 —— preview 不经过这里 */
			/* ⑦ 原子写(顶层 _note 保留盘上现值; 草稿显式给了才覆盖; 都没有用缺省说明串) */
			const out = JSON.stringify({ _note: resolveConfigNote(draft, curCfg), ...next }, null, 1);
			atomicWrite(CFG_PATH(), out);
			invalidateMcpPolicyCache();   /* [tools-guard] 配置已变 ⇒ 统一策略缓存立即失效(下一次读现算) */
			const newHash = configHash(Buffer.from(out, "utf8"));
			/* 裁决权威=config: 保存后把 baseline 全员在 lock 建/标 seen(消 pending,
			 * 含此前不在 lock 的手动新加名——否则下个 syncLock 会误弹 pending)
			 * [v0.17.0] 前缀名不是工具, 不进 lock(闸门文件只记工具) */
			const lock = readLock(); const now = new Date().toISOString();
			for (const n of next.baseline_deny) {
				if (isContextName(n)) continue;
				if (lock.tools[n]) { lock.tools[n].state = "seen"; lock.tools[n].ruledAt = now; }
				else lock.tools[n] = { state: "seen", firstSeen: now, ruledAt: now };
			}
			lock.autoDenyNew = next.autoDenyNew;
			/* [作用域裁决] 给本次新放进的 pending 件补凭据(via:"save"): 配置已落盘 ⇒ 此后 plan / preview_gate 不再把它报成绕过 */
			for (const x of pendingPlacements) {
				if (x.scope) lock.tools[x.name] = appendRuling(lock.tools[x.name], { scope: x.scope, preset: x.preset, decision: "allow", key: x.key, via: "save", at: now });
			}
			const lockWrote = writeLock(lock);
			if (!lockWrote.ok) warnings.lockWrite = `lock 写入失败(配置已保存): ${lockWrote.err}${pendingPlacements.length ? "; 待裁决件的放行凭据未写入, 下次 plan / preview_gate 会把这些落点报成绕过(重新保存一次可补)" : ""}`;
			/* [v0.16.0 §2] 保存后**重生成决策面目录**(写穿透)。
			 * ★ 缺陷(MoA 盲审 P1 实测指出): 目录原有两个写点 —— apply 启动期与
			 *   面板拉取 capabilityCatalog(); **save() 不写** ⇒ 用户改了能力标签表
			 *   并「保存(热生效)」后, 若不重启、也不打开面板, 新建的 router 会话
			 *   读到的仍是**旧目录** ⇒ 窗口可无限期持续 ⇒ 与「热生效」文案矛盾。
			 * ⇒ 修法: 配置落盘后立刻按**新配置**重生成目录。
			 * ★ 目录内容只依赖 config.capabilities ⇒ 用 next(刚落盘的配置)即可。 */
			try { writeCapabilityCatalog(buildCapabilityCatalog(next)); } catch (e) { warn("目录重生成失败(不影响配置保存): " + String((e && e.message) || e)); }
			/* ⑧ 台账 config-saved(info): 谁 / 改了哪些键 / 前后 hash / 备份 / 软保护是否经确认 / 规范化告知 */
			try { audit({ ts: new Date().toISOString(), ev: "config-saved", severity: "info", who: "panel", keys: changes.map((c) => c.key), changed: changes.length > 0, beforeHash: st.hash, afterHash: newHash, backup, protectedConfirmed: mainHit.length ? true : null, protected: mainHit.map((h) => h.name), selfHitExisting: selfDiff.selfHitExisting.map((h) => h.name), expanded, expandedConfirmed: expanded.length ? true : null, ...(exp.partial ? { expandedPartial: true } : {}), normalized, counts: Object.fromEntries(changes.map((c) => [c.key, { before: c.before, after: c.after }])), ...(st.corrupt ? { rebuiltFromCorrupt: true } : {}) }); } catch { /* noop */ }
			try { if (pendingPlacements.length || ruledPlacements.length) audit({ ts: new Date().toISOString(), ev: "lock-scoped-rule", severity: "info", who: "panel", via: "save", names: pendingPlacements.map((x) => x.name), placements: pendingPlacements, ruledPlacements }); } catch { /* noop */ }
			return { ok: true, hash: newHash, backup, changed: changes.length > 0, keys: changes.map((c) => c.key), normalized, expanded, pendingPlacements, ruledPlacements, ...(Object.keys(warnings).length ? { warnings } : {}), ...(st.corrupt ? { rebuiltFromCorrupt: true } : {}) };
			});
		} catch (e) { return { ok: false, error: String((e && e.message) || e) }; }
	},
	/* 运行时快照 + lock 对账: 面板两栏(配置裁决面 vs 自动发现面)的数据源 */
	snapshot() {
		try {
			const snap = snapshotNames();
			const cfg = readConfig();
			const lock = readLock();
			if (!snap) return { ok: false, error: "tools 服务不可用(插件根 ctx 未就绪)" };
			const restrictable = new Set(snap.restrictable);
			const base = new Set(Array.isArray(cfg?.baseline_deny) ? cfg.baseline_deny : DEFAULT_BASELINE);
			const extraAll = new Set(Object.values(cfg?.preset_extra_deny || {}).flat());
			const ruled = [...restrictable].filter((n) => base.has(n) || extraAll.has(n));
			const undiscovered = snap.restrictable.filter((n) => !base.has(n) && !extraAll.has(n));
			/* [v0.17.0] 前缀名不是工具、自有层工具不在可裁集 ⇒ 都不算"失效条目" */
			const stale = [...base, ...extraAll].filter((n) => !restrictable.has(n) && !FORCED_NAMES.has(n) && !isContextName(n) && !CTX_STATE.inv.ownTools.has(n));
			const pending = Object.entries(lock.tools).filter(([, r]) => r?.state === "pending").map(([n]) => n).filter((n) => restrictable.has(n));
			const forced = [...FORCED_NAMES];
			/* [v0.15 §3.5] 逐 preset 归属面 + 自动分组下发(P1b 的数据源)。
			 * presetFaces[p].tools = 该 preset 自带的工具(归属集);
			 * presetFaces[p].face   = 天然完整面 = 全局层 ∪ 归属集(用户不写工具名);
			 * groups                = 按 MCP server 自动成组(取代 client.js 硬编码 7 组)。
			 * ★ 归属表是**缓存**, 缺它不影响裁剪; 面板据此展示「这个 preset 能有什么」。 */
			const origin = readOrigin();
			const globalSet = new Set(snap.restrictable);
			/* 静态兜底: preset 块声明的 MCP serverName(覆盖尚未 mount 的 preset) */
			const servers = scanPresetServers();
			const presetFaces = {};
			for (const [p, rec] of Object.entries(origin.presets || {})) {
				const own = Array.isArray(rec?.tools) ? rec.tools.filter((n) => typeof n === "string" && n) : [];
				presetFaces[p] = {
					tools: own,
					face: [...new Set([...snap.restrictable, ...own])].sort(),
					ownCount: own.length,
					servers: servers.get(p) || [],
				};
			}
			/* 静态声明了 server 但尚未观测到工具的 preset ⇒ 也要列出来(诚实标未观测) */
			for (const [p, srv] of servers) {
				if (presetFaces[p]) { presetFaces[p].servers = srv; continue; }
				presetFaces[p] = { tools: [], face: [...snap.restrictable].sort(), ownCount: 0, servers: srv, unobserved: true };
			}
			const groups = autoGroups(snap.restrictable);
			/* [v0.16.0 §1] 标注台账并入快照: 面板一处拿到
			 *   ① 每件工具的一句说明 ② 待标注队列(质量不达标) ③ 质量计数。
			 * ★ 现读现算(无缓存): 人工刚标注完刷新面板即可见(热生效)。 */
			/* ★★ [v0.16.10 修·用户报告] 这里**必须**写成 `gateSvc.annotationsInfo()`。
			 * 缺陷(2026-11-16 实测坐实): 裸调 `annotationsInfo()` ⇒ ReferenceError
			 *   (annotationsInfo 只是 gateSvc 的**对象方法**, 模块作用域无同名函数)
			 *   ⇒ 整个 snapshot() 抛错 ⇒ 网关返回 {ok:false, error:"annotationsInfo is not defined"}
			 *   ⇒ 面板 `snap` 为 null ⇒ **分组退化成 client.js 硬编码回退表**
			 *   ⇒ 「➕ 配置内未分组」把 73 件里的 34 件全塞进兜底组(生产实测: 34/14
			 *     恰等于回退表算式 73−39 与 20−6 ⇒ 反证当时用的就是回退表)
			 *   ⇒ **面板整整 3 天显示的是错的分组**(v0.16.0 引入, 11-15 02:21 落盘)。
			 * ★ 这条为什么 46 套探针全绿也没抓到: 没有任何一支探针**真调过
			 *   snapshot()** —— 探针只做静态断言, 探不到运行期 ReferenceError。
			 *   ⇒ 新增 probe-snapshot-live.mjs 真调用闸(见该文件头注)。
			 * ★ 兜底: 即使标注台账这一步再出岔子, 也不能连累**整个快照**
			 *   (快照是面板的数据源, 一坏则整页退化成回退表且用户看不出来)⇒ 独立 try。 */
			let annot = { ok: false, error: "未采集" };
			try { annot = gateSvc.annotationsInfo(); }
			catch (e) { warn("快照采集标注台账失败(不影响快照其余部分): " + String((e && e.message) || e)); }
		/* [v0.17.0] 上下文治理数据面(运行时清单 + 两视角规则); 独立 try: 它坏了不能连累整页快照 */
		let contextGateSafe = { ok: false, error: "未采集" };
		try { contextGateSafe = contextGateSnapshot(); } catch (e) { warn("快照采集上下文治理数据失败(不影响快照其余部分): " + String((e && e.message) || e)); }
			return { ok: true, ...snap, ruledCount: ruled.length, undiscovered, stale, pending, forced, presetFaces, groups, contextGate: contextGateSafe, originUpdatedAt: origin.updatedAt || null, annotations: annot && annot.ok ? annot : { ok: false, error: (annot && annot.error) || "未采集" } };
		} catch (e) { return { ok: false, error: String((e && e.message) || e) }; }
	},
	/* [v0.15 §3.2] 归属表(逐 preset 自带工具)—— 面板数据源 + 可单独拉取。 */
	originInfo() {
		try {
			const o = readOrigin();
			const counts = {};
			for (const [p, rec] of Object.entries(o.presets || {})) {
				counts[p] = Array.isArray(rec?.tools) ? rec.tools.length : 0;
			}
			return { ok: true, presets: o.presets || {}, counts, updatedAt: o.updatedAt || null, path: ORIGIN_PATH() };
		} catch (e) { return { ok: false, error: String((e && e.message) || e) }; }
	},
	/* [v0.9] usageStats: tool/call 频率(内存态, per-tool 总量 + per-preset 分桶)。
	 * 数据源=⑩ 采集器(session/event); top N 降序。 */
	usageStats(topN = 30) {
		const sortEntries = (m) => [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, topN);
		const result = {
			ok: true,
			totalCalls: [...USAGE_TOTAL.values()].reduce((a, b) => a + b, 0),
			distinctTools: USAGE_TOTAL.size,
			top: sortEntries(USAGE_TOTAL).map(([name, count]) => ({ name, count })),
			byPreset: Object.fromEntries([...USAGE_BY_PRESET.entries()].map(([preset, m]) => [preset, {
				total: [...m.values()].reduce((a, b) => a + b, 0),
				top: sortEntries(m).map(([name, count]) => ({ name, count })),
			}])),
			/* [v0.11] 会话明细(按 last 倒序, 最近 40 个; id 只露后 8 位) */
			bySession: [...USAGE_BY_SESSION.values()].sort((a, b) => (b.last || "").localeCompare(a.last || "")).slice(0, 40)
				.map((s) => ({ id: s.id.length > 8 ? "…" + s.id.slice(-8) : s.id, preset: s.preset, total: s.total, first: s.first, last: s.last, top: [...s.tools.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10).map(([name, count]) => ({ name, count })) })),
		};
		flushUsage(); /* 拉取即落盘(快照对齐用户所见); 原实现置于 return 之后=死码, 落盘从未生效 */
		return result;
	},
	/* ── [v0.16.0 §1] 标注台账服务方法(面板数据面) ───────────────────────── */
	/* annotationsInfo: 全量标注 + 质量队列计数 + 逐件运行时状态。
	 * ★ 与 lock/origin 同口径: 失效名保留(来源停用后再装回即自动复效)。 */
	annotationsInfo(topN = 0) {
		try {
			/* ★★ 面板读取时**先采集一次**(确定性覆盖点)。
			 *   工具注册是**惰性**的(各插件 apply 时注册)⇒ 本插件自己 apply 阶段
			 *   能看到的工具集取决于**插件加载顺序**, 不保证完整。
			 *   (实测: 重启后未建过子代时, annotations.json 干脆不存在 —— 目录文件
			 *    正常生成 ⇒ 是注册时序, 不是配置问题。)
			 *   ⇒ 面板被拉取时所有插件早已 apply 完 ⇒ 此刻采集才是全量。
			 * ★ 这一步也是「面板打开即自愈」: 缺标注不必等新工具被发现。
			 * ★ 与 gateAgent 入口那次的分工: 面板采集覆盖**当前活跃会话**的面
			 *   (含域 preset 工具); gateAgent 那次覆盖「agent 诞生」这个时机。 */
			try { mergeAnnotations(collectAnnotationDefs()); } catch (e) { warn("面板采集标注失败(不影响面板其余部分): " + String((e && e.message) || e)); }
			const a = loadAnnotations();
			const snap = snapshotNames();
			const live = new Set(snap?.restrictable || []);
			const rows = Object.entries(a.tools || {}).map(([name, v]) => ({
				name,
				/* ★ [v0.16.0 用户裁定 2026-11-15 06:08] 双字段:
				 *   note    = **完整说明**(存储层; 供模型查阅与人工补写, **不截断**);
				 *   summary = **显示层短摘要**(面板列表一行可扫; 由 note 派生, **不回写**)。
				 * ★ 两者分离的理由: 共用一份 ⇒ 必有一方被截断 ⇒ 另一方受损
				 *   (实测: 截断版 93/98 件被砍, 累计丢 31,297B, 且被砍的恰是
				 *   **区分维度** —— explain_gate 的归因档位清单、read_tool_result 的
				 *   "by callId" 等 ⇒ 说明残缺 ⇒ 模型按残缺语义分配 ⇒ 抑制可用性与分配精度)。 */
				note: v.note || "",
				summary: deriveSummary(v.note || ""),
				source: v.source || "auto",
				quality: v.quality || "missing",
				at: v.at || "",
				runtime: live.has(name),
			}));
			rows.sort((x, y) => x.name.localeCompare(y.name));
			const counts = { total: rows.length, ok: 0, thin: 0, missing: 0, manual: 0, auto: 0, stale: 0 };
			for (const r of rows) {
				if (r.quality === "ok") counts.ok++; else if (r.quality === "thin") counts.thin++; else counts.missing++;
				if (r.source === "manual") counts.manual++; else counts.auto++;
				if (!r.runtime) counts.stale++;
			}
			/* 待标注队列 = 质量不达标者(人工未补写); 已在运行时不可见的排在后面(不急)。 */
			const need = rows.filter((r) => r.quality !== "ok").sort((x, y) => (x.runtime === y.runtime ? 0 : x.runtime ? -1 : 1));
			return {
				ok: true,
				path: ANNOT_PATH(),
				updatedAt: a.updatedAt || "",
				counts,
				need: need.slice(0, topN > 0 ? topN : need.length),
				rows: topN > 0 ? rows.slice(0, topN) : rows,
				/* 质量闸判据(面板展示用, 让人知道「良好」的准绳是什么) */
				gate: { minBytes: ANNOT_MIN_BYTES, maxBytes: ANNOT_MAX_BYTES },
			};
		} catch (e) { return { ok: false, error: String((e && e.message) || e) }; }
	},
	/* 人工标注: 写一句说明(覆盖自动初标); 空串 = 清除人工标注回落自动。 */
	annotate(name, note) {
		try {
			const r = setAnnotation(name, note);
			if (!r.ok) return r;
			try { audit({ ts: new Date().toISOString(), ev: "annotation-set", name: String(name), source: "manual", quality: r.quality || null }); } catch { /* noop */ }
			return { ...r, count: ANNOT_MEM.size };
		} catch (e) { return { ok: false, error: String((e && e.message) || e) }; }
	},
	/* [v0.16.0 §2] 能力标签目录(决策面用): 紧凑文本 + 体积账。 */
	capabilityCatalog() {
		try {
			const cfg = readConfig();
			const text = buildCapabilityCatalog(cfg);
			/* 拉取即重生成并落盘 ⇒ 热生效(改标签表后刷新面板即可, 无需重启)。 */
			writeCapabilityCatalog(text);
			const caps = (cfg && typeof cfg.capabilities === "object" && Object.keys(cfg.capabilities).length)
				? cfg.capabilities : DEFAULT_CAPABILITIES;
			const names = new Set(Object.values(caps).flat());
			return {
				ok: true,
				text,
				bytes: Buffer.byteLength(text, "utf8"),
				tags: Object.keys(caps),
				toolCount: names.size,
			};
		} catch (e) { return { ok: false, error: String((e && e.message) || e) }; }
	},
	/* pending 裁决: deny=入 config baseline(继承 preset 例外体系); allow=仅消 pending */
	rule(names, action, target = "baseline_deny", opts = {}) {
		return withConfigWriteLock(() => {
		/* [v0.19.2 §4.3] deny 落盘 = 在**当前完整配置**上只给目标键追加名(其余键原样保留 —— 此前落盘只写 _note / baseline_deny /
		 * enabled / autoDenyNew 四项, 用户配置的其它键被静默丢掉)。target 可选 main_deny(只影响主会话); 缺省 baseline_deny(所有 depth>0)。
		 * 与 save 同一条保护 / 备份 / 台账链: 新名命中 PROTECTED_SELF ⇒ self-protected; 新名属 PROTECTED_MAIN 且将使主会话不可见 ⇒
		 * protected-unconfirmed(本通道无确认框, 提示走面板保存); 文件在 ⇒ 先备份, 失败即不写; 台账 config-saved(who:"rule")。
		 * [v0.19.2·lead 补充] 软保护同 save: 新致核心件不可见 ⇒ 须 confirmProtected:true(第三参给对象 { target, confirmProtected } 或第四参 opts),
	 * 否则 protected-unconfirmed 不写; 自身工具落点 main_deny ⇒ self-protected, 落点 baseline_deny ⇒ 允许。
	 * allow 分支不写配置(只消 lock 的 pending), 行为不变。 */
		try {
						/* [v0.19.2·lead 补充] 第三参也可给对象 { target, confirmProtected }(面板单件「禁用」的确认随请求带); 第四参 opts 同义且优先。
			 * 必须先归一再校验 target。 */
		if (target && typeof target === "object") { opts = { ...target, ...(opts || {}) }; target = opts.target ?? "baseline_deny"; }
		/* [作用域裁决] opts.preset 非空 ⇒ 按作用域裁决(scopedRule: 写该作用域对应的配置名单键 + lock 追加凭据, state 不变)。
		 * preset 为空 ⇒ 全局范围, 走现状路径逐字不变(子代两动作 = 本函数; 主会话禁 = target:"main_deny")。两处只做防呆:
		 *   · 点明「主会话 × 全局 + 放行」⇒ 拒(该格对新工具默认可见, 无动作; 不能落进现状的「子代全局放行」)；
		 *   · 点明 scope:"main" 的全局禁用而没给 target ⇒ 目标键取 main_deny(现状缺省是 baseline_deny = 裁子代, 与所点的层级相反)。 */
		const scPreset = String((opts && opts.preset) ?? "").trim();
		if (!scPreset && opts && opts.scope === "main") {   /* 全局路径的防呆; 按作用域裁决(带 preset)另有自己的校验 */
			if (action === "allow") return { ok: false, reason: "ruling-unsupported", error: `${SAVE_REASON["ruling-unsupported"]}: 主会话 × 全局 —— 新工具对主会话默认可见, 没有「放行」可写(要按 preset 放行请给 opts.preset)` };
			if (action === "deny" && !Object.prototype.hasOwnProperty.call(opts, "target")) target = "main_deny";
		}
		const confirmed = !!(opts && opts.confirmProtected === true);
const list = Array.isArray(names) ? names.map(String).filter(Boolean) : [String(names || "")].filter(Boolean);
			if (!list.length) return { ok: false, error: "names 为空" };
			if (action !== "deny" && action !== "allow") return { ok: false, error: "action 只认 deny|allow" };
			if (scPreset) return scopedRule(list, action, opts);   /* list 校验之后再分流(此处 list 已初始化; target 校验与写盘属于全局路径) */
			if (!Object.prototype.hasOwnProperty.call(RULE_TARGETS, target)) return { ok: false, error: `target 只认 ${Object.keys(RULE_TARGETS).join("|")}` };
			let newHash = null, backup = null, ruleWarnings = null;
			if (action === "deny") {
				const st = readConfigState();
				/* [v0.19.2] CAS(与 save 同算法): opts.expectHash 给了且 ≠ 磁盘现状 ⇒ config-changed, 不写 */
				if (opts && opts.expectHash !== undefined && opts.expectHash !== null && opts.expectHash !== "") {
					if (typeof opts.expectHash !== "string" || opts.expectHash !== st.hash) {
						return saveRejected("config-changed", `expectHash=${String(opts.expectHash).slice(0, 32)} ≠ 磁盘现状 ${st.hash === null ? "(文件缺失)" : st.hash}`, { who: "rule", names: list, currentHash: st.hash });
					}
				}
				if (st.corrupt) {
					readConfig();   /* 触发节流内的 config-corrupt 告警与台账 */
					return saveRejected("config-corrupt", "无法在完整配置上追加(本通道无草稿可重建); 请先用面板保存(按草稿整份重建并自动备份损坏原文)或修复 JSON", { who: "rule", names: list, currentHash: st.hash });
				}
				/* 文件缺失: 以包内默认模板为首建底稿(与首次启动落盘同源); 模板也读不到 ⇒ 空对象 */
				let cur = st.raw;
				if (!cur) { try { cur = buildDefaultConfig(); } catch { cur = {}; } }
				const next = { ...cur };
				next[target] = [...new Set([...(Array.isArray(cur[target]) ? cur[target] : (target === "baseline_deny" ? DEFAULT_BASELINE : [])), ...list])];
				/* [二审 S1] 上下文核心保护集(与 save 的 invalid 拒存同源): 本次点名的名、或落盘后的任一名单命中 section:/context: 保护集条目 ⇒ 拒, 不写
					 * (审查实测: 此前 rule 可把 context:approval:policy 直接写进 main_deny / baseline_deny)。 */
				const ctxHitsOfRule = contextProtectedHits(next);
				if (ctxHitsOfRule.length) {
					const msg = `上下文名单命中核心保护集(不可裁: ${PROTECTED_CONTEXT.join(", ")}), 已拒绝写入(未落盘): ${ctxHitsOfRule.join(", ")}`;
					try { audit({ ts: new Date().toISOString(), ev: "context-rule-protected", severity: "warn", scope: "rule", names: ctxHitsOfRule }); } catch { /* noop */ }
					return saveRejected("invalid", msg, { who: "rule", names: list, currentHash: st.hash, field: "context_rules" });
				}
				/* 只看**本次新加的名**: 盘上既有的命中不由这次操作造成, 不在这里拒(由面板保存 / 脚本通道兜)。 */
				const selfDiff = selfProtectedDiff(cur, next, mainKnownSets());   /* [§6.1-12] 只拒本次新致(且是本次点名的那几件); 盘上既有违规 ⇒ 返回 warnings.selfHitExisting(info) */
				const selfHit = selfDiff.selfHit.filter((h) => list.includes(h.name) && h.key === target);
				if (selfHit.length) {
					return saveRejected("self-protected", `${selfHit.map((h) => h.name).join(",")} 是 dtg 自注册工具(硬保护, 不可裁)${gateOffSelfProtectNote(next)}`, { who: "rule", names: selfHit.map((h) => h.name), currentHash: st.hash, selfHit });
				}
				if (selfDiff.selfHitExisting.length) ruleWarnings = { ...(ruleWarnings || {}), selfHitExisting: selfHitExistingLines(selfDiff.selfHitExisting) };
				const mainHit = protectedDiff(cur, next, mainKnownSets()).mainHit.filter((h) => list.includes(h.name));   /* 只看本次新加的名: 既有的不可见不由这次操作造成 */
				/* [v0.19.2·lead 补充] 软保护同 save 机制: 新致核心件不可见 ⇒ 请求须带 confirmProtected:true 才落盘(面板单件「禁用」的确认弹窗);
				 * 目标是 baseline_deny(子代侧)时 mainHit 恒空(主会话有效面不看子代名单)⇒ 不需确认。 */
				const warnings = mainHit.length ? { protected: mainHit.map((h) => h.line) } : {};
				if (mainHit.length && !confirmed) {
					return saveRejected("protected-unconfirmed", `${mainHit.map((h) => h.name).join(",")} 将对主会话不可见; 请确认后带 confirmProtected:true 重试, 或改候选(${PROTECTED_MAIN_HINT})`, { who: "rule", names: mainHit.map((h) => h.name), currentHash: st.hash, warnings, mainHit });
				}
				if (mainHit.length) ruleWarnings = { ...(ruleWarnings || {}), ...warnings };
				mkdirSync(profileDir(), { recursive: true });
				if (st.exists) {
					const bk = backupConfigFile(st.buf);
					if (!bk.ok) return saveRejected("backup-failed", `${bk.error}(备份目录 ${CONFIG_BACKUP_DIR()})`, { who: "rule", currentHash: st.hash });
					backup = bk.backup;
				}
				const out = JSON.stringify({ _note: resolveConfigNote(null, cur), ...next }, null, 1);
				atomicWrite(CFG_PATH(), out);
				newHash = configHash(Buffer.from(out, "utf8"));
				try { audit({ ts: new Date().toISOString(), ev: "config-saved", severity: "info", who: "rule", target, keys: [target], changed: true, beforeHash: st.hash, afterHash: newHash, backup, added: list, protectedConfirmed: mainHit.length ? true : null, protected: mainHit.map((h) => h.name), normalized: [], counts: { [target]: { before: Array.isArray(cur[target]) ? cur[target].length : null, after: next[target].length } } }); } catch { /* noop */ }
			} else {
				const cfg = readConfig() || {};
				const base = new Set(Array.isArray(cfg.baseline_deny) ? cfg.baseline_deny : DEFAULT_BASELINE);
				const clash = list.filter((n) => base.has(n));
				if (clash.length) return { ok: false, error: `${clash.join(",")} 已在 baseline_deny 中——放行请走面板取消勾选(rule 只裁决 pending 新件)` };
			}
			const now = new Date().toISOString();
			const lock = readLock();
			for (const n of list) {
				if (isContextName(n)) continue; /* [v0.17.0] 前缀名不是工具, 不进 lock */
				if (lock.tools[n]) { lock.tools[n].state = "seen"; lock.tools[n].ruledAt = now; }
				else lock.tools[n] = { state: "seen", firstSeen: now, ruledAt: now };
			}
			writeLock(lock);
			log(`裁决 ${list.length} 件 → ${action}${action === "deny" ? `(${target})` : ""}`);
			return { ok: true, ruled: list.length, action, target, ...(action === "deny" ? { hash: newHash, backup } : {}), ...(ruleWarnings ? { warnings: ruleWarnings } : {}) };
		} catch (e) { return { ok: false, error: String((e && e.message) || e) }; }
		});
	},
	/* lock 全文(面板闸门页签) */
	lockInfo() {
		const lock = readLock();
		return { ok: true, lock, forced: [...FORCED_NAMES], path: LOCK_PATH() };
	},
	/* [v0.15 §10] 列出「仍在双语义回落」的 preset —— 面板对账入口。
	 *
	 * 判定: 配了 preset_allow[p] 但**未配** main_preset_allow[p] ⇒
	 *   主会话侧仍在回落共用键(该键在主会话侧是 keep-only 正面清单,
	 *   在子代侧是 baseline 豁免集)⇒ 一张表两种强度。
	 * 已配 main_preset_allow[p] 的 ⇒ 语义已显式拆分, 不在此列。 */
	allowFallbacks() {
		try {
			const cfg = readConfig() || {};
			const pa = cfg.preset_allow && typeof cfg.preset_allow === "object" ? cfg.preset_allow : {};
			const ma = cfg.main_preset_allow && typeof cfg.main_preset_allow === "object" ? cfg.main_preset_allow : {};
			const rows = [];
			for (const [p, list] of Object.entries(pa)) {
				if (!Array.isArray(list)) continue;
				if (Array.isArray(ma[p])) continue;   /* 已拆分 */
				rows.push({ preset: p, count: list.length, names: list });
			}
			return { ok: true, fallbacks: rows, count: rows.length };
		} catch (e) { return { ok: false, error: String((e && e.message) || e), fallbacks: [] }; }
	},
	/* [v0.15 §10] 拆分动作: 把 preset_allow[p] 显式复制为 main_preset_allow[p]。
	 *
	 * ★ 语义**不变**(拆分前后主会话面逐件一致, 见 docs/preset-policy.md §10.4):
	 *   拆分前主会话回落读 preset_allow[p](keep-only); 拆分后主会话读
	 *   main_preset_allow[p](内容相同、语义同为 keep-only)⇒ 可见面不变。
	 *   preset_allow[p] **保留**(子代侧豁免语义照旧)。
	 *
	 * ★ 幂等: 重复调用不产生差异(已拆分则返回 alreadySplit, 不写盘)。
	 * ★ 可逆: 删除 main_preset_allow[p] 即回到回落(面板提供撤销)。
	 * ★ 显式: 只在用户点「拆分」时执行, 插件启动**不自动改**用户 config。 */
	splitAllow(preset, opts) { return splitUnsplitOpLocked("split", preset, opts); },
	/* [v0.15 §10] 撤销拆分: 删 main_preset_allow[p] ⇒ 回到回落(行为逐字保真)。
	 * [v0.19.2·用户裁决] 两方法都改走 splitUnsplitOp —— 与 save 同款的写盘链(CAS / 保护检查 / 备份 / 原子写 / 台账 config-saved); 第二参 opts = { expectHash }。 */
	unsplitAllow(preset, opts) { return splitUnsplitOpLocked("unsplit", preset, opts); },
	/* [v0.16.12] 生效面预览(纯只读仿真): 给定 preset, 按**已保存配置**复算其主会话(depth0 手开)
	 * 与子会话(被派单 subagent)的**最终工具面**, 供面板只读观察(√/×)。
	 * ★ 复用执法权威纯函数(effectiveDeny/resolveMainAllow/resolvePresetRules/pendingDenyFor),
	 *   集合组合逻辑镜像 gateMain/gateChild, 有一致性探针对账 ⇒ 永不分叉。
	 * ★ 不创建 agent、不 restrict、不写台账 —— 纯计算, 零副作用。 */
	previewFace(preset, opts = {}) {
		try {
			const p = String(preset || "").trim();
			/* [v0.19.2] 可选第二参 { cfg, lock }: preview_gate 用「草稿浅合并后的配置」复算面(同一份面计算, 不另写一套语义);
			 * 不传 = 读磁盘现状(面板 previewFace 行为不变)。 */
		const cfg = (opts && opts.cfg && typeof opts.cfg === "object") ? opts.cfg : readConfig();
		if (!cfg) return { ok: false, error: "配置文件不可读" };
		const lock = (opts && opts.lock) || readLock();
		const given = (opts && (Array.isArray(opts.known) || opts.known instanceof Set)) ? opts.known : null;
		let known, globalSet;
		if (given) {
			/* opts.known 给了(数组或 Set)⇒ 不读注册面: 在册可裁全集 = 调用方给的集合(对拍探针注入 / 作用域裁决把待裁决件一并算作在册)。 */
			known = [...new Set(given)].sort();
			globalSet = new Set(known);
		} else {
			const snap = snapshotNames();
			if (!snap) return { ok: false, error: "tools 服务不可用(插件根 ctx 未就绪)" };
			globalSet = new Set(snap.restrictable);
			const origin = readOrigin();
			const own = Array.isArray(origin.presets?.[p]?.tools) ? origin.presets[p].tools.filter((n) => typeof n === "string" && n) : [];
			known = [...new Set([...snap.restrictable, ...own])].sort();
		}
		const knownSet = new Set(known);
		const rulesRes = resolvePresetRules(cfg, p);
		const rulesEff = rulesRes.ok ? rulesRes : null;
		/* [tools-guard] 统一 MCP 策略: 展开腿(在册可裁全集里该 server 的件)+ deny_tools ⇒ 并入两面 ⇒ preview_gate 立刻可见。 */
		const mcpPol = mcpPolicyOf(cfg);
		const mcpNames = mergeMcpDeny([], mcpPol, known);
		const mcpSet = new Set(mcpNames);
		const pickArr = (...c) => { for (const x of c) if (Array.isArray(x)) return x; return null; };
		/* 子会话面(镜像 gateChild): preset_deny ⇒ 最小回报面; 否则 known − effectiveDeny */
		const childAccessDenied = Array.isArray(cfg.preset_deny) && cfg.preset_deny.includes(p);
		const deny = new Set([...effectiveDeny(cfg, p, lock, rulesEff), ...mcpNames]);
		/* 主会话面(镜像 gateMain): 正面清单命中 ⇒ keep-only; 否则 known − (main_deny∪角色extra∪显式deny) */
		const { allowCfg, allowFallback, source } = resolveMainAllow(cfg, p);
		const strictAllow = Array.isArray(rulesEff?.allow) ? rulesEff.allow : null;
		const effectiveAllow = strictAllow !== null ? strictAllow : allowCfg;
		const mExtra = pickArr(cfg.main_preset_extra_deny?.[p], cfg.preset_extra_deny?.[p]) || [];
		const explicitDeny = Array.isArray(rulesEff?.deny) ? rulesEff.deny : [];
		const mainDeny = [...new Set([...(Array.isArray(cfg.main_deny) ? cfg.main_deny : []), ...mExtra, ...explicitDeny, ...mcpNames])];
		/* 两张面的集合组合走 face-core.composeRoleFaces(与脚本 roleFace 同一份 ⇒ 结构上不分叉); 各路集合仍由本文件的取值链算出。
		 * 显式空正面清单 = 全裁时 dtg 自注册工具并回、负面清单制下点名的自身工具照常可见 —— 两条都由 composeRoleFaces 按入参 selfSet 实现(与 gateMain 同源)。 */
		const faces = composeRoleFaces({ known, forced: FORCED_NAMES, child: { accessDenied: childAccessDenied, denySet: deny }, main: { effectiveAllow, explicitDeny, denySet: mainDeny, selfSet: selfProtectedSet(cfg, p) } });
		const childMode = faces.child.mode, childFace = faces.child.visible;
		const mainMode = faces.main.mode, mainFace = faces.main.visible;
		const baseSet = new Set(Array.isArray(cfg.baseline_deny) ? cfg.baseline_deny : []);
		const extraSet = new Set((cfg.preset_extra_deny && cfg.preset_extra_deny[p]) || []);
		const extraAllowSet = new Set(Array.isArray(cfg?.preset_extra_allow?.[p]) ? cfg.preset_extra_allow[p] : []);   /* 角色专属豁免(只作用于子代) */
		const pendSet = new Set(lock ? pendingDenyFor(lock, cfg, p, rulesEff) : []);
		const rows = known.map((n) => {
			const forced = FORCED_NAMES.has(n);
			let main = mainFace.has(n) ? "keep" : "deny";
			let child = childFace.has(n) ? "keep" : "deny";
			/* forced 件的恒可见已并入 composeRoleFaces 的面(preset-scoped, restrict 够不着) */
			let childWhy = "", mainWhy = "";
				if (child === "deny") {
					childWhy = childAccessDenied ? "preset 访问控制(最小回报面)"
						: mcpSet.has(n) ? "mcp_policy(统一 MCP 策略)"   /* [tools-guard] */
						: baseSet.has(n) ? "baseline_deny"
						: extraSet.has(n) ? "角色加裁 preset_extra_deny"
						: (rulesEff?.deny || []).includes(n) ? "preset_rules.deny 显式禁用"
						: pendSet.has(n) ? "闸门 pending 待裁决" : "deny 名单";
				} else if (extraAllowSet.has(n) && !forced && !childAccessDenied) childWhy = "角色专属豁免 preset_extra_allow";   /* 可见件也给出归因: 靠专属豁免才从 baseline / pending 里放出来 */
				if (main === "deny") {
					mainWhy = mcpSet.has(n) ? "mcp_policy(统一 MCP 策略)"   /* [tools-guard] */
						: effectiveAllow ? "不在正面清单(keep-only)"
						: (Array.isArray(cfg.main_deny) && cfg.main_deny.includes(n)) ? "main_deny"
						/* 归因写**实际生效的键**: 主会话@p 配了自己的加裁键就是它; 没配而经共用键回落生效的, 如实写共用键并说明经回落作用于主会话 */
						: mExtra.includes(n) ? (Array.isArray(cfg.main_preset_extra_deny?.[p]) ? "角色加裁 main_preset_extra_deny"
							: "角色加裁 preset_extra_deny(回落生效: 主会话@本 preset 未配 main_preset_extra_deny, 共用键经回落作用于主会话)")
						: explicitDeny.includes(n) ? "preset_rules.deny 显式禁用" : "deny 名单";
				}
				return { name: n, main, child, forced, own: !globalSet.has(n), mainWhy, childWhy };
			});
			return { ok: true, preset: p, knownCount: known.length, mainMode, childMode, mainSource: source, allowFallback, rulesValid: rulesRes.ok, rows };
		} catch (e) { return { ok: false, error: String((e && e.message) || e) }; }
	},
	/* [text-override] 「✏️ 文案覆盖」只读页签的数据源(**只读**: 只读 config 与现行工具定义, 不写任何东西)。
	 * 字节数口径: origBytes / newBytes = 被 replacement 的那段原文 / 覆盖文的 UTF-8 字节;
	 *   schemaBytesBefore / After = 整个工具 schema(name + description + parameters, 同模型面投影)改写前 / 后的 JSON 字节数
	 *   —— 便于与外部 token 测量脚本对账。
	 * 原文取自**现行注册定义**(textFace, 缓存); 取不到(工具未注册 / 未知名)⇒ known=false、原文 null、字节数 0。
	 * warnings = 按**当前配置**现算的完整告警清单(控制台只出一次, 这里每次读都给全) + 存在性结论(与运行时同一口径:
	 *   视图不可用 / 名字此刻不在现行面 ⇒ 不判「未知工具」—— MCP 工具可能晚注册 —— 只如实说明无法核对)。
	 * 不再每次读取都遍历全部 agent 的可见面(各 agent 面按 TEXT_FACE_TTL_MS 缓存, 全局面每次刷新)。 */
	textOverrideInfo() {
		const info = { ok: true, readonly: true, doc: (typeof BUNDLED_DOC_TOOL_TEXT_OVERRIDE === "string" && BUNDLED_DOC_TOOL_TEXT_OVERRIDE) || "docs/tool-text-override.md" };
		try {
			const cfg = readConfig() || {};
			info.config_path = CFG_PATH();
			info.enabled = cfg.enabled !== false;
			const face = textFace();
			const st = textOverrideStatus();
			const warnings = [];
			const hasParam = (tool, path, key) => {
				const def = face.defs.get(tool);
				const node = def && isPlainObj(def.parameters) ? textNodeAt(def.parameters, path) : null;
				return !!(node && isPlainObj(node.properties) && Object.hasOwn(node.properties, key));
			};
			const { table, entries } = normalizeTextOverride(cfg.tool_text_override, (_sig, msg) => warnings.push(msg), { hasParam });
			/* 存活探测 / 行为级自检 / 懒装重试 / 延后的「未知工具」裁定: 与 status() 同一套(表为空时全是零操作, 不碰原型) */
			try { if (table.size && info.enabled) { textOverrideTraversedCheck(); ensureTextOverrideWrap(); verifyTextUnverified(); } } catch { /* noop */ }
			const one = new Map();
			info.entries = entries;
			info.tools = [...table.values()].map((rec) => {
				const def = face.defs.get(rec.name) || null;
				const known = !!def || face.known.has(rec.name);
				const row = { name: rec.name, known, description: rec.description !== null,
					params: rec.patches.map((p) => textPathStr(p.path)),
					origBytes: 0, newBytes: 0, schemaBytesBefore: 0, schemaBytesAfter: 0, fields: [], note: rec.note };
				if (def) {
					const proj = { name: def.name, description: def.description, parameters: def.parameters };   /* 同宿主 projectToolSchema 的模型面投影 */
					row.schemaBytesBefore = textBytes(JSON.stringify(proj));
					one.set(rec.name, rec);
					const r = applyTextOverrideToSchemas([proj], one);   /* 仿真只动副本(结构共享), 不碰注册件; 危险键名在归一化时已丢弃 */
					row.schemaBytesAfter = textBytes(JSON.stringify(r.schemas[0]));
				}
				if (rec.description !== null) row.fields.push({ key: "description", orig: def ? (def.description ?? null) : null, now: rec.description });
				for (const p of rec.patches) {
					const node = def && isPlainObj(def.parameters) ? textNodeAt(def.parameters, p.path) : null;
					row.fields.push({ key: `parameters.${textPathStr(p.path)}`, orig: node ? (node.description ?? null) : null, now: p.description });
				}
				for (const f of row.fields) { row.origBytes += textBytes(f.orig); row.newBytes += textBytes(f.now); }
				/* 存在性结论(每次读取都如实给; 口径同运行时快照) */
				textCheckRec(rec, def, face.ok, (_sig, msg) => warnings.push(msg));
				if (face.ok && !known) warnings.push(`未知工具 ${rec.name}(现行注册面未见此名; 条目保留, 该工具出现后按名生效${st.wrap === "ok" ? "; 刚建立连接的 MCP 工具可能尚未注册, 稍后刷新再看" : ""})`);
				else if (face.ok && !def && rec.patches.length) warnings.push(`${rec.name}: 现行面无该工具的定义(可能只对部分角色可见), 无法核对参数路径`);
				else if (!face.ok && rec.patches.length) warnings.push(`${rec.name}: 工具面视图不可用, 跳过存在性核对(条目保留)`);
				return row;
			});
			if (table.size && !info.enabled) warnings.push("总开关 enabled=false: 文案覆盖对新创建的 agent 不生效(应急停手; 已在运行中的 agent 带着各自的冻结表走到结束)");
			info.warnings = warnings;
			Object.assign(info, st);
			return info;
		} catch (e) {
			return { ...info, ok: false, error: String((e && e.message) || e) };
		}
	},
	recent(limit) {
		try {
			/* [v0.14.0 P2] 跨档读取: 当前档 + 归档档(归档不删历史)。 */
			const entries = readRecentAudit(limit);
			return { ok: true, entries, archive_dir: AUDIT_ARCHIVE_DIR };
		} catch (e) { return { ok: false, error: String((e && e.message) || e), entries: [] }; }
	},
	/* ── [tools-guard] 统一 MCP 工具策略的公共 API ────────────────────────────
	 * 挂在**已存在**的 ctx.provide("depthToolGate", gateSvc) 上 ⇒ 随公开包发布即可被其它插件 /
	 * 面板 / 子代理调用(无需另起服务)。网关侧同名方法见 ctx.remote.depthToolGate。
	 * ★ 与执法**同源**: policy(agentId) 返回的就是挂 guard 那**一份**(RELOAD_REG.policies),
	 *   check() 用 tools-guard.mjs 的同一批纯函数 ⇒ 诊断口径与实际执法永不分叉。
	 * ★ 作用域纪律: scope() 只影响那一个 agent(挂在它的 scoped ctx 上, 随作用域销毁自动失效);
	 *   不落盘、不进 lock/pending 体系、不参与主会话回落 —— 与 preset_extra_allow 的作用域语义一致。 */
	toolsGuard: {
		version: 1,
		/** 只读: 某 agent 的某工具在当前策略下是否可见/可调用。缺 agentId ⇒ 按全局策略判。 */
		check(agentId, toolName) {
			try {
				const name = String(toolName || "");
				if (!name) return { ok: false, error: "toolName 缺省" };
				const pol = policyFor(agentId);
				const v = evaluatePolicy(pol, name);
				/* 可见性: 能定位到 agent 时读它此刻的视图; 定位不到 ⇒ visible=null(如实说「不知道」, 不假装) */
				let visible = null, layer = "unknown";
				const agent = agentId ? agentById(ROOT_CTX?.get?.("agents"), String(agentId)) : null;
				if (agent && TOOLS) {
					try {
						const view = buildView(TOOLS, agent);
						if (view?.knownNames) {
							visible = !!view.visible?.has(name);
							layer = (view.knownNames.has(name) && !view.restrictableNames?.has(name)) ? "own"
								: (view.restrictableNames?.has(name) ? "inherited" : "unknown");
						}
					} catch { /* 视图取不到 ⇒ visible 保持 null */ }
				}
				return {
					ok: true, agentId: agentId || null, name,
					mode: pol.mode, hit: v.hit, visible, callable: !v.hit,
					reason: v.reason || "", source: v.source || pol.source || "",
					layer, policySource: pol.source || "", ts: pol.ts,
				};
			} catch (e) { return { ok: false, error: String((e && e.message) || e) }; }
		},
		/** 只读: 某 agent 的生效策略(与 explain_gate / 执法同源)。 */
		policy(agentId) {
			try {
				const pol = policyFor(agentId);
				return {
					ok: true, agentId: agentId || null, mode: pol.mode,
					exact: [...pol.names].sort(), prefix: [...(pol.prefix || [])].sort(),
					ownTools: [...pol.ownTools].sort(), deferred: [...pol.deferred].sort(),
					mcp: pol.mcp
						? { active: true, denyServers: pol.mcp.denyServers, denyTools: pol.mcp.denyTools, hideCatalog: pol.mcp.hideCatalog }
						: { active: false, denyServers: [], denyTools: [], hideCatalog: false },
					source: pol.source || "", ts: pol.ts,
				};
			} catch (e) { return { ok: false, error: String((e && e.message) || e) }; }
		},
		/** 写: 给一个 agent 追加**会话级**规则(立即生效; agent 销毁时随作用域自动失效; 不落盘)。 */
		scope(agentId, opts = {}) {
			try {
				const id = String(agentId || "");
				if (!id) return { ok: false, error: "agentId 缺省" };
				const deny = new Set((Array.isArray(opts?.deny) ? opts.deny : []).map(String).filter(Boolean));
				const allow = new Set((Array.isArray(opts?.allow) ? opts.allow : []).map(String).filter(Boolean));
				const prefixDeny = (Array.isArray(opts?.prefixDeny) ? opts.prefixDeny : []).map(String).filter(Boolean);
				if (!deny.size && !allow.size && !prefixDeny.length) return { ok: false, error: "deny / allow / prefixDeny 全空(无事可做)" };
				const scoped = SCOPES.get(id);
				if (!scoped) return { ok: false, error: `该 agent 无登记作用域(未创建或已销毁): ${id.slice(0, 24)}` };
				const tools = scoped.ctx?.get?.("tools");
				if (!tools || typeof tools.guard !== "function") return { ok: false, error: "tools.guard 不可用(宿主形状漂移?)" };
				const dispose = tools.guard((exec) => {
					const n = String(exec?.name || "");
					if (!n) return undefined;
					const pfx = prefixDeny.find((p) => p && n.startsWith(p));
					if (pfx !== undefined) return `dtg guard(会话级): ${n} 命中前缀禁用(${pfx}), 不可调用`;
					if (deny.has(n)) return `dtg guard(会话级): ${n} 在本会话禁用名单内, 不可调用`;
					if (allow.size && !allow.has(n)) return `dtg guard(会话级): ${n} 不在本会话允许名单内, 不可调用`;
					return undefined;
				});
				try { audit({ ts: new Date().toISOString(), agentId: id, ev: "tools-guard-scope", severity: "info", deny: [...deny], allow: [...allow], prefixDeny }); } catch { /* noop */ }
				return { ok: true, agentId: id, deny: [...deny], allow: [...allow], prefixDeny, disposer: typeof dispose === "function" ? dispose : null };
			} catch (e) { return { ok: false, error: String((e && e.message) || e) }; }
		},
		/** 写: 全局规则(对**所有** agent 生效)。慎用: 会绕过 preset 维度, 且不可按会话撤销(只能靠 disposer)。 */
		globalDeny(names = []) {
			try {
				const list = (Array.isArray(names) ? names : []).map(String).filter(Boolean);
				if (!list.length) return { ok: false, error: "names 为空" };
				const tools = ROOT_CTX?.get?.("tools");
				if (!tools || typeof tools.guard !== "function") return { ok: false, error: "tools.guard 不可用(宿主形状漂移?)" };
				const set = new Set(list);
				const dispose = tools.guard((exec) => {
					const n = String(exec?.name || "");
					return set.has(n) ? `dtg guard(全局): ${n} 在全局禁用名单内, 不可调用` : undefined;
				});
				warn(`toolsGuard.globalDeny: 全局禁用 ${list.length} 件(对所有 agent 生效; 绕过 preset 维度; 慎用): ${list.slice(0, 10).join(",")}${list.length > 10 ? "…" : ""}`);
				try { audit({ ts: new Date().toISOString(), ev: "tools-guard-global-deny", severity: "warn", names: list.slice(0, 50), count: list.length }); } catch { /* noop */ }
				return { ok: true, count: list.length, names: list, disposer: typeof dispose === "function" ? dispose : null };
			} catch (e) { return { ok: false, error: String((e && e.message) || e) }; }
		},
		/** 只读: 某 server 当前的登记面与被裁情况(面板/台账用)。 */
		serverView(serverName) {
			try {
				const s = String(serverName || "").trim();
				if (!s) return { ok: false, error: "serverName 缺省" };
				const pol = currentMcpPolicy();
				const out = {
					ok: true, server: s, prefix: mcpPublicPrefix(s), catalogSection: mcpCatalogSection(s),
					registered: [], hidden: [], offered: [],
					policy: { active: !!pol.active, denyServers: pol.denyServers, denyTools: pol.denyTools, hideCatalog: pol.hideCatalog },
					note: "registered = 此刻**已注册**的该 server 工具(公共名); offered = 目录里列的 raw 名(宿主侧不可枚举 ⇒ 与 registered 同源如实给出)",
				};
				const names = globalToolNames();
				if (names) for (const n of names) if (mcpServerOf(n) === s) out.registered.push(n);
				out.registered.sort();
				out.hidden = out.registered.filter((n) => evaluateMcpPolicy(pol, n).hit);
				out.offered = out.registered.slice();
				return out;
			} catch (e) { return { ok: false, error: String((e && e.message) || e) }; }
		},
	},
};

/* ── [v0.19.1] create_goal 影子工具: 允许集 / 决策 / 按 agent 注册 ──────────────
 * 定义本体是 apply 内的 goalShadowDef 工厂; 是否注册由下面的纯函数按 agent 决策。
 * ★ 不在插件根 ctx(全局层)注册: 那会让面内没有官方 create_goal 的会话凭空多出一件建目标工具,
 *   且在官方 tool-goal 为全局行的 profile(出厂 base)上同名同层冲突。 */
/** 允许集: config.create_goal_shadow_presets = preset id 数组; 缺省 / 非法 ⇒ 空集(= 不注册)。 */
function resolveGoalShadowPresets(cfg) {
	const v = cfg?.create_goal_shadow_presets;
	if (!Array.isArray(v)) return new Set();
	return new Set(v.filter((x) => typeof x === "string" && x.trim()).map((x) => x.trim()));
}
/**
 * 纯决策: 该 agent 是否应挂 create_goal 影子。
 * @param {object|null} cfg 生效配置
 * @param {{depth:number, preset:string, hasCreateGoal:boolean}} info
 * @returns {{register:boolean, reason:string}}
 */
function decideGoalShadow(cfg, info) {
	const allow = resolveGoalShadowPresets(cfg);
	if (!allow.size) return { register: false, reason: "off(未配置 create_goal_shadow_presets)" };
	if ((info?.depth ?? 0) > 0) return { register: false, reason: "depth>0(子代不挂)" };
	const preset = String(info?.preset || "");
	if (!preset || !allow.has(preset)) return { register: false, reason: `preset 不在允许集(${preset || "(无 preset)"})` };
	if (info?.hasCreateGoal) return { register: false, reason: "面内已有 create_goal(官方版或其它层提供, 不遮蔽)" };
	return { register: true, reason: "allowed" };
}
const GOAL_SHADOW_SCOPES = new Map(); /* agentId → { scoped, reg } */
/** 拆掉某 agent 的影子(幂等)。返回是否真拆了。 */
function disposeGoalShadow(agentId) {
	const rec = GOAL_SHADOW_SCOPES.get(agentId);
	if (!rec) return false;
	GOAL_SHADOW_SCOPES.delete(agentId);
	try { disposeRegistration(rec.reg); } catch { /* noop */ }
	try { rec.scoped?.dispose?.(); } catch { /* noop */ }
	return true;
}
/**
 * 按 agent 决策并(在允许时)把 create_goal 影子注册到**该 agent 自己的层**。
 * 两道闸缺一不可: preset ∈ 允许集(只主会话) **且** 面内没有别的 create_goal ——
 * 后者保证永不遮蔽官方版(注册在 agent 层比 preset 层更近, 没有这道闸就会顶掉官方 create_goal,
 * 改变本机生产现有效果)。任何失败只告警, 不影响会话。
 * @param {object} agent
 * @param {() => object} defFactory 返回工具定义
 * @returns {{register:boolean, reason:string}}
 */
function maybeRegisterGoalShadow(agent, defFactory) {
	try {
		if (!agent?.id) return { register: false, reason: "no-agent" };
		const cfg = readConfig();
		const depth = agent?.session?.header?.delegationDepth ?? 0;
		const preset = currentPreset(agent);
		const pre = decideGoalShadow(cfg, { depth, preset, hasCreateGoal: false });
		if (!pre.register) return pre; /* off / 子代 / preset 不在允许集: 不建作用域(零成本) */
		if (!peersReady()) return { register: false, reason: "peer-missing(治理降级, 影子不挂)" };
		const parentCtx = agent?.ctx;
		if (!parentCtx || typeof parentCtx.extend !== "function") return { register: false, reason: "no-agent-ctx" };
		disposeGoalShadow(agent.id); /* 重入(resume / 切 preset 回来): 先拆旧的再判 */
		let has = false;
		try { const v = TOOLS?.view?.(agent); has = !!(v?.knownNames?.has?.("create_goal") || v?.visible?.has?.("create_goal")); } catch { has = false; }
		const d = decideGoalShadow(cfg, { depth, preset, hasCreateGoal: has });
		if (!d.register) return d;
		const scoped = createScope(parentCtx, agent);
		let reg;
		try {
			const t = scoped.ctx.get("tools"); /* scoped ctx 未必 inject 了 tools ⇒ 用 get() 不用属性访问 */
			if (!t || typeof t.register !== "function") throw new Error("scoped tools 句柄缺失");
			reg = registerTool({ tools: t }, defFactory(), "create_goal");
		} catch (e) {
			try { scoped.dispose?.(); } catch { /* noop */ }
			return { register: false, reason: "register-failed: " + String((e && e.message) || e) };
		}
		GOAL_SHADOW_SCOPES.set(agent.id, { scoped, reg });
		log(`create_goal 影子工具已挂到 ${String(agent.id).slice(0, 24)}(preset=${preset}; 该面内无其它 create_goal)`);
		try { audit({ ts: new Date().toISOString(), agentId: agent.id, depth, ev: "goal-shadow-registered", preset }); } catch { /* noop */ }
		return { register: true, reason: "allowed" };
	} catch (e) {
		warn("create_goal 影子工具注册异常(不影响会话): " + String((e && e.message) || e));
		return { register: false, reason: "error: " + String((e && e.message) || e) };
	}
}

export function apply(ctx) {
	ROOT_CTX = ctx;
	CTX_STATE._alive = true;   /* 原型包装单槽的所有权仲裁: 存活期间别的实例不抢; 卸载还原时置回 false */
	/* [v0.14.0 P0] 宿主 peer 解析(必须在 apply 内做: profileContext 此时才可取)。
	 * 失败 ⇒ **降级模式**: 裁剪/组装停用 + 台账记 peer-missing + 面板显示原因。
	 * 不抛(插件加载期崩溃会连累整个 profile), 但降级是 fail-loud 的: 面板与台账
	 * 都能看见"治理未生效", 不静默假装正常。 */
	try {
		const pc = ctx?.get?.("profileContext");
		/* 锚点键 = 本次 apply 的锚点组签名(按它键控, 不用单一模块级 bool ——
		 * 否则同模块实例下第二次 apply 会复用首次结果, 降级路径走不到)。 */
		PEER_KEY = anchorKey(pc ?? null);
		const pr = resolvePeers(pc ?? null);
		if (pr.ok) {
			/* 布局与 dsh-tools 版本写进启动日志: 宿主升级后看这一行即可判断安装布局有没有变。 */
			PEER_LAYOUT = { anchor: pr.anchor, layout: pr.layout || null, tools_version: pr.toolsVersion || null, tools_pkg: pr.toolsPkg || null };
			log(`宿主 peer 已就绪(${pr.anchor}; dsh-tools ${pr.toolsVersion || "版本未知"} · 布局 ${pr.layout || "未知"} · ${pr.toolsPkg || "位置未知"})`);
		}
		else {
			PEER_LAYOUT = null;
			warn("宿主 peer 解析失败 —— 治理降级(裁剪 fail-closed): " + pr.error);
			try { audit({ ts: new Date().toISOString(), ev: "peer-missing", severity: "fatal", scope: "plugin", err: String(pr.error).slice(0, 300) }); } catch { /* noop */ }
		}
	} catch (e) {
		PEER_KEY = null;
		PEER_LAYOUT = null;
		warn("宿主 peer 解析异常 —— 治理降级: " + String((e && e.message) || e));
	}
	/* 频率快照载入: 必须在此处(而非模块加载期)——profileContext 此时才可取,
	 * 否则按缺省 profile 解析目录会读错文件(跨 profile 污染)。 */
	try { loadUsageSnapshot(); } catch { /* 载入失败已在内部告警 */ }
	/* [v0.19.1] 首次启动落盘默认配置: 必须在 loadUsageSnapshot 之后(profileContext 此时才可取)、
	 * 在能力目录生成之前(目录与之后的闸门都读配置)。已存在绝不覆盖; 失败只告警不阻断。 */
	try { ensureDefaultConfig(); } catch { /* 内部已告警 */ }
	/* [v0.16.0 §1] 标注台账**载入**(初标另见 TOOLS 就绪之后)。
	 * ★ 为什么不只靠「agent 诞生时初标」: 面板要在**没建过子代**时也能看到
	 *   全量工具的说明与待标注队列(否则新装 profile 打开面板是一片空白,
	 *   而这正是用户最需要「哪些工具没说明好」的时刻)。
	 * ★ 初标只读 definition.description, 不写任何用户配置 ⇒ 零副作用。
	 * ★★ 载入与初标**必须分开**: 初标要读运行时工具面, 而 TOOLS 在本文件
	 *   后面的 ctx.get("tools") 处才就绪 ⇒ 在此调用 collectAnnotationDefs()
	 *   必然拿到空集(实测: 重启后 annotations.json 根本没生成)。 */
	try { loadAnnotations(); } catch { /* 载入失败已在内部告警 */ }
	/* [v0.16.0 §2] 落盘能力标签目录(决策面 brief 的数据源)。
	 * ★ 现生成现落盘(与 readConfig 同源)⇒ 改 config 后重启即更新;
	 *   面板拉取 capabilityCatalog() 时也会重生成(热生效)。
	 * ★ 部署期静态形态: 目录不随会话变(11-06 实测会话内动态换面必然亏本)。 */
	try { writeCapabilityCatalog(buildCapabilityCatalog(readConfig())); } catch { /* 生成失败已在内部告警 */ }
	/* [v0.14.0 P2] 启动即检查台账体积: 超阈值立即归档(不必等 64 次写才触发)。 */
	try { rotateAuditIfNeeded(); } catch { /* 归档失败已在内部告警 */ }

	/* ★★ [v0.16.10 修·可观测性] 启动期打**版本标记** —— 为什么必须加这一行:
	 *   缺陷 A(snapshot() 的 ReferenceError)之所以能静默 3 天, 根因是
	 *   「生产侧零痕迹」: host 的 catch 只 `return {ok:false, error}` **不落盘**
	 *   ⇒ 日志里 grep 不到任何东西 ⇒ 只能靠「进程起于源码变更之前」这种**间接**判据
	 *   (canary C1) ⇒ 而 C1 只说「应该没加载」, **不能证明「加载了哪一版」**。
	 *   ⇒ 加一条**启动即打、含精确版本号**的标记:
	 *     · 人工/脚本可精确 grep「宿主版本 0.16.10」判断跑的是哪一版;
	 *     · canary 可断言「最近一次启动标记的版本 == 源仓 package.json 版本」
	 *       ⇒ 把 C1 从**间接推断**升级为**直接判定**。
	 *   ★ 判别力: 旧码**没有**这一行 ⇒ grep 不到 ⇒ 断言必红(不会假绿)。
	 *   ★ 格式固定: `宿主版本 <ver>` —— 版本号取 PKG_VERSION(package.json 单一权威源)。
	 */
	log(`宿主版本 ${PKG_VERSION || "?"}`);

	/* usageStats 采集器: tool/call 频率统计。
	 * session/event 全局可达(同款模式): 全局 ctx.on 收所有会话(含子代)事件按
	 * subject 自筛。O(1) Map 计数, 只记工具名与次数, 不落 arguments(敏感 + 体积);
	 * 快照落盘, 重启不清零。 */
	ctx.effect(() => {
		const off = ctx.on("session/event", (session, event) => {
			try {
				if (event?.type !== "tool/call") return;
				let name = event?.data?.name;
				if (typeof name !== "string" || !name) return;
				if (!USAGE_TOTAL.has(name) && USAGE_TOTAL.size >= 4096) name = "__overflow__"; /* v0.9.1 键空间上限 */
USAGE_TOTAL.set(name, (USAGE_TOTAL.get(name) || 0) + 1);
				const h = session?.header;
				const preset = h?.agentPreset || ((h?.delegationDepth ?? 0) === 0 ? "__main__" : "?"); /* v0.9.1: 口径统一 undefined=0=主会话 */
				let m = USAGE_BY_PRESET.get(preset);
				if (!m) { m = new Map(); USAGE_BY_PRESET.set(preset, m); }
				m.set(name, (m.get(name) || 0) + 1);
				/* [v0.11] per-session 分桶(id 防御式取, cap 500 淘汰最旧; 每 500 次调用落盘) */
				const sid = String(session?.id || session?.header?.id || session?.header?.sessionId || "") || "?";
				let s = USAGE_BY_SESSION.get(sid);
				if (!s) {
					if (USAGE_BY_SESSION.size >= 500) {
						let ok = null, okLast = Infinity;
						for (const [k, v] of USAGE_BY_SESSION) if ((v.last || "").slice(0, 19) < String(okLast)) { ok = k; okLast = v.last || ""; }
						if (ok) USAGE_BY_SESSION.delete(ok);
					}
					s = { id: sid, preset, total: 0, first: new Date().toISOString(), last: "", tools: new Map() };
					USAGE_BY_SESSION.set(sid, s);
				}
				s.total++; s.last = new Date().toISOString(); if (!s.preset || s.preset === "?") s.preset = preset;
				s.tools.set(name, (s.tools.get(name) || 0) + 1);
				if (++USAGE_DIRTY >= 500) flushUsage();
			} catch { /* 采集绝不影响主流程 */ }
		});
		return () => { try { off?.(); } catch { /* noop */ } };
	}, "dsh-depth-tool-gate.usageCollector()");
	try { TOOLS = ctx.get("tools"); } catch (e) { warn("ctx.get(tools) 失败(插件空转, 不影响宿主): " + String((e && e.message) || e)); TOOLS = null; }
	/* [v0.17.0] 自有层工具治理: 包装 ToolsService.prototype.definitions + 启动自检。
	 * 必须在 TOOLS 就绪之后、任何 agent 诞生之前; 失败 ⇒ 降级(DEGRADED + fatal 台账 + 面板降级条),
	 * 段/上下文过滤不依赖它, 照常挂载。 */
	/* [v0.18.8] 宿主形状探测 + 兼容 view(alpha.3 专用): 宿主没有 view() ⇒ 原型上装兼容层,
	 * 让本插件 18 处 TOOLS.view(scope) 调用点零改动继续工作; alpha.2 宿主自带 view ⇒ 兼容层不介入。
	 * 必须在包装安装**之前**: 视图是"自有层工具"判定的来源, 缺了它过滤与核验都落空。 */
	try { ensureCompatView(CTX_STATE); } catch { /* noop */ }
	if (TOOLS) installDefinitionsWrap(TOOLS); else degradeContextGate("ctx.get(tools) 失败: tools 服务不可用(将在 agent 创建/面板读取时重试)");
	/* 卸载还原: 插件被禁用/重载时把原型上的包装拆回原样(只拆仍绑定本实例的那一个; 段监听由其 effect 自行卸载)
	 * —— 否则"段过滤已停、定义仍被隐藏", 治理前后不一致(复核指出)。 */
	ctx.effect(() => () => {
		CTX_STATE._alive = false;
		try { clearContextDegradedMarker(CTX_STATE); } catch { /* noop */ }   /* 实例退役: 自己写过的降级标记一并带走 */
		CTX_STATE.filter = null;     /* 即使包装因故没拆掉(已被别人换走), 也不再经本实例过滤 */
		try { restoreDefinitionsWrap(CTX_STATE); } catch { /* noop */ }
		/* [text-override] 同理: 组装后处理摘掉 + 还原 SystemPrompt.assemble 上的包装(仍由本实例持有才拆; 已被重载后的新实例接管则不动) */
		CTX_STATE.textApply = null;
		try { restoreTextOverrideWrap(CTX_STATE); } catch { /* noop */ }
		/* [v0.18.8] 释放兼容 view(令牌计数: 仍有别的存活实例在用 ⇒ 不拆) */
		try { const r = releaseViewCompat(CTX_STATE.id); if (r?.released) log(`上下文控制面: ${r.reason}`); } catch { /* noop */ }
	}, "dsh-depth-tool-gate.contextWrapRestore()");
	/* [v0.17.0] 组装瀑布过滤器: 段 → 作废形态; 上下文 → 直接过滤。
	 * 签名照官方先例(dsh-working-directory): (assembly, context, next), 在 next() 之后原地改并返回。
	 * 根上下文(无作用域标签)监听对任何作用域的组装都被准入(dsh-scope:329-334) ⇒ 一个监听管全部 agent。
	 * 规则随 agent 固定(applyContextFilter 读 CTX_STATE.rules), 不逐轮变化 ⇒ 不扰动前缀缓存。 */
	ctx.effect(() => {
		const off = ctx.on("system-prompt/assemble", async (_assembly, context, next) => {
			const assembly = await next();
			applyContextFilter(assembly, context?.agent);
			return assembly;
		});
		log("system-prompt/assemble 过滤器已挂(上下文控制面: 段作废 / 上下文过滤)");
		return () => { try { off?.(); } catch { /* noop */ } };
	}, "dsh-depth-tool-gate.contextFilter()");
	/* [v0.18.6] 子代问答转发: 让**子代理**的问答卡片投递到**父会话**面板, 而不是被拒。
	 *
	 * ★ 问题(2026-11-28 实测坐实): dsh-user-questions 的 assertLiveRoot 对
	 *   `agent.session.header.origin === "subagent"` 一律抛 DELEGATED_CALLER
	 *   (dsh-user-questions/lib/index.js:543) ⇒ 子代理**弹不出问答卡片**(用户不在那个会话里)。
	 *   ⇒ CUA 的应用授权(select → questions.ask)因此对子代理必然失败:
	 *   dsh-cua/lib/index.js:1189 把 DELEGATED_CALLER 转成 APP_APPROVAL_UNAVAILABLE
	 *   ⇒ cua-deep 域会话**永远拿不到应用授权** ⇒ 其「唯一执行面」实际做不了真桌面操作
	 *   (实测: 域会话穷举 cua 原型链 ⇒ 只有 5 个只读发现方法可调, getApp 一被拦,
	 *    其余 18 项(观察/截图/输入)全在 App/Window 实例上 ⇒ 整条链断死)。
	 *
	 * ★ 修法: **只改「卡片投递到哪个会话」**, 不改任何授权语义。
	 *   猴补 userQuestions.ask: 若 request.agent 是 origin=subagent 且有**活的**父会话
	 *   ⇒ 把 request.agent 换成父 agent 再调原实现 ⇒ 卡片出现在父会话面板(用户熟悉的地方),
	 *   回答经**同一个 waterfall Promise** 回到原 await 点 ⇒ 子代的调用照样收到回答。
	 *   ★ 授权记录仍写 app.sessions[调用方 agent.id](dsh-cua/lib/index.js:1211-1220) ⇒ 语义不变,
	 *     只是「谁来答」变了 ⇒ **零授权语义风险**。
	 *
	 * ★ 为什么改**原型**而不是实例: Cordis 的 service 按 isolate 分实例
	 *   (cordis/lib/index.js:1187-1189 `ctx[symbols.root][symbols.isolate][name] ??= Symbol(name)`)
	 *   ⇒ dtg 的 ctx 与 dsh-cua 的 ctx 拿到的**可能不是同一个实例** ⇒ 改实例会漏;
	 *   改原型 ⇒ 所有 isolate 共享 ⇒ 必然生效(与本仓「definitions 已包装(prototype)」同一手法)。
	 *
	 * ★ 判据(为什么是「有活的父会话」): 域会话的 header 带 parentSession
	 *   (dsh-subagent/lib/index.js:308 childSessionMeta 设 `parentSession: parentHeader.id`),
	 *   用 agents.get(parentSession) 取活 agent(dsh-agent 的 agents.get(id): Agent|undefined);
	 *   取不到(父已退/被回收) ⇒ **原样调用**(宁可失败也不投错会话)。
	 *
	 * ★ 失败模式一律 fail-safe: 服务不可得/原型无 ask/取父失败 ⇒ 原样放行, 不抛。
	 */
	ctx.effect(() => {
		let restore = null;
		let timer = null;
		/* ★ 服务**可能晚于本插件就绪**(沙箱实测: 首挂时 userQuestions 尚不可得 ⇒
		 *   「userQuestions 服务不可得(子代问答转发未挂)」) ⇒ 必须**轮询重试**直到服务出现。
		 *   一次不中就永久放弃 = 功能静默失效(本仓「静默失败族」教训)。 */
		const tryMount = () => {
			if (restore) return true;                 /* 已挂 */
			try {
				const svc = ctx.get("userQuestions");
				if (!svc) return false;
				const proto = Object.getPrototypeOf(svc);
				const orig = proto?.ask;
				if (typeof orig !== "function") return false;
				/* 幂等: 已被别人包装过就不叠第二层(叠了会把转发做两次) */
				if (orig.__dtgParentForward) { log("子代问答转发已存在(不叠包装)"); restore = () => {}; return true; }
				const agents = ctx.get("agents");
				const patched = async function (request) {
					try {
						const a = request?.agent;
						const parentId = a?.session?.header?.parentSession;
						if (a && a.session?.header?.origin === "subagent" && parentId && agents?.get) {
							const parent = agents.get(parentId);
							/* ★ 必须是**活着的、就是注册表里那个** agent(与 assertLiveRoot 同口径) */
							if (parent && parent.session?.header?.origin !== "subagent") {
								return await orig.call(this, { ...request, agent: parent });
							}
						}
					} catch { /* 转发判定出错 ⇒ 原样放行 */ }
					return await orig.call(this, request);
				};
				patched.__dtgParentForward = true;
				patched.__dtgOrig = orig;
				proto.ask = patched;
				restore = () => { try { if (proto.ask === patched) proto.ask = orig; } catch { /* noop */ } };
				log("子代问答转发已挂(子代卡片投父会话面板; 授权语义不变)");
				return true;
			} catch (e) { warn("子代问答转发挂载失败(不影响其他功能): " + String((e && e.message) || e)); return false; }
		};
		if (!tryMount()) {
			/* 服务未就绪 ⇒ 轮询重试(上限约 60s; 期间不影响任何其他功能) */
			let tries = 0;
			timer = setInterval(() => {
				tries++;
				if (tryMount() || tries > 60) {
					clearInterval(timer); timer = null;
					if (!restore) warn("子代问答转发未挂上(userQuestions 服务始终不可得; 其余功能不受影响)");
				}
			}, 1000);
			try { timer.unref?.(); } catch { /* noop */ }
			log("userQuestions 服务尚未就绪(子代问答转发稍后重试挂载)");
		}
		return () => {
			try { if (timer) clearInterval(timer); } catch { /* noop */ }
			try { restore?.(); } catch { /* noop */ }
		};
	}, "dsh-depth-tool-gate.subagentAskForward()");
	/* [v0.16.0 §1] 启动期**不在此初标**(前两版都错, 已由生产实测逐层排除):
	 *   ① apply 的立即执行段 ⇒ 只看得到同步注册的第三方插件工具(实测 17 件);
	 *   ② ctx.effect 回调内 ⇒ 仍只有 17 件(实测: 重启后 annotations.json 的
	 *      updatedAt 纹丝不动)⇒ 各插件的 effect 彼此独立调度,
	 *      **没有「所有插件都注册完」这个信号**可等。
	 *   ⇒ 初标挂在 **agent/created**(gateAgent 入口)—— 那时工具面已完整。
	 *   详见 annotateOnAgentCreated 的注释。
	 * ★ 这里只**载入台账**(内存缓存先就位), 不初标。 */
	ctx.effect(() => {
		try { loadAnnotations(); } catch (e) { warn("标注台账载入失败(不影响裁剪): " + String((e && e.message) || e)); }
	}, "dsh-depth-tool-gate.loadAnnotations()");
	ctx.effect(() => ctx.provide("depthToolGate", gateSvc), "dsh-depth-tool-gate.provideSvc()");

	/* ⑤ list_agent_presets: preset 能力目录(运行时注册表权威)——主会话按任务
	 *    选型 subagent preset 的枚举入口, 替代三代必漂移的文档清单。只读。 */
	ctx.effect(() => {
		try {
			const reg = registerTool(ctx, {
				name: "list_agent_presets",
				description: "枚举当前 DSH profile 已注册且未被 preset_deny 隐藏的 agent preset(id/name/description/order, 含默认标记)。用于按任务特征选型子代理角色(科研检索/生信/视觉/工头/办公/绘图等), 选定后经 preset_dispatch 的 preset 参数或 subagent 派单引用。数据=运行时注册表(权威, 随 preset 声明热更新); 未注册 ID 不在列。面板「子代理工具面」同源。",
				timeoutMs: undefined,
				parameters: { type: "object", properties: {} },
				output: {
					schema: { type: "object", additionalProperties: true },
					render: (_a, value) => {
						try {
							const rows = (typeof value === "string" ? JSON.parse(value) : value)?.presets || [];
							return [{ type: "text", text: ["[agent preset 注册表] " + rows.length + " 个:", ...rows.map((p) => `  ${p.isDefault ? "★" : "·"} ${p.id}${p.name ? " — " + p.name : ""}${p.description ? "\n      " + p.description : ""}${p.broken ? "\n      ⚠broken: " + p.broken : ""}`)].join("\n") }];
						} catch (e) { return [{ type: "text", text: "[dsh-depth-tool-gate] preset render 失败: " + String(e) }]; }
					},
				},
				async execute() {
					/* remoteExportList() 本身返回 {presets:[...]}——不可再包一层,
					 * 否则 render 取 .presets 得对象 → rows.map TypeError */
					let svc = null;
					try { svc = ctx.get("agentPresets"); } catch { svc = null; }
					if (!svc || typeof svc.remoteExportList !== "function") {
						try { svc = ROOT_CTX?.get?.("agentPresets") ?? svc; } catch { /* keep */ }
					}
					if (svc && (typeof svc.remoteExportList === "function" || typeof svc.list === "function")) {
					/* 单次拉取(防双调用)+两分支统一过滤(防回退分支泄露)+失败显式报错 */
					let raw = null;
					try { raw = typeof svc.remoteExportList === "function" ? await svc.remoteExportList() : { presets: (await svc.list()).map((p) => ({ ...p, isDefault: false })) }; }
					catch (e) { return { error: "preset 注册表拉取失败: " + String((e && e.message) || e) }; }
					try {
						const denied = readConfig()?.preset_deny;
						if (Array.isArray(denied) && denied.length > 0) {
							const presets = (raw?.presets || []).filter((p) => !denied.includes(p.id));
							return { ...raw, presets, _note: `${denied.length} 个 preset 因 preset_deny 隐藏` };
						}
					} catch { /* 过滤失败=返回全量(降级) */ }
					return raw;
				}
					return { error: "agentPresets 服务不可用(注册表未挂载?)" };
				},
			}, "list_agent_presets");
			log("list_agent_presets 工具已注册(preset 能力目录)");
			return () => disposeRegistration(reg);
		} catch (e) { warn("list_agent_presets 注册失败(枚举不可用, 裁剪不受影响): " + String((e && e.message) || e)); return () => {}; }
	}, "dsh-depth-tool-gate.presetLister()");

	/* ⑪ [v0.9] explain_gate: 只读诊断——解释当前 agent 的工具面治理状态
	 * (可见数/被裁名单+原因归因: baseline/main_deny/preset deny/lock pending)。
	 * 派单失败诊断与子代理自检入口; 自身不受所报闸门约束(只读)。 */
	ctx.effect(() => {
		try {
			const reg = registerTool(ctx, {
				name: "explain_gate",
				description: "只读解释当前 agent 的工具面治理: 返回可见工具数、被 dtg 裁掉的工具名与原因归因(preset_rules.deny 用户显式禁用/main_deny/main_preset_extra_deny/baseline_deny/preset_extra_deny/preset_allow 豁免集外(子代侧 preset_allow 是豁免语义, 非正面清单; preset_extra_allow 为子代按角色专属豁免, 一并计入豁免集)/lock pending 待裁决/lock preset 自带工具不在本会话挂载范围/host-restrict 宿主或上游插件裁剪·非 dtg 通道), 以及 own 层按需加载 MCP 工具的执行 guard 拦截状态(可见但被拒/面内可调用)。派单失败诊断、子代理自检、面板口径对账用。不修改任何状态。",
				timeoutMs: undefined,
				parameters: { type: "object", properties: {} },
				output: {
					schema: { type: "object", additionalProperties: true },
					render: (_a, value) => {
						try {
							const v = typeof value === "string" ? JSON.parse(value) : value;
							const denied = Array.isArray(v?.denied) ? v.denied : [];
							/* ★ [v0.15.2 修] 输出截断缺陷(实测坐实):
							 *   原实现只展开前 **20** 条明细, 但抬头报的是**全量**件数
							 *   ⇒ 域会话自查时看到「裁 61 件」却只有 20 条明细 ⇒ **看不到全貌**。
							 *   (实测: word-deep 域会话裁 61 件只列出 20 条 —— 由该域子代理自行发现)
							 *   ⇒ 这在「域会话自查」这个**本工具的核心用途**上是硬伤: 自查的价值就在于
							 *     「完整地知道我缺了什么、被谁裁的」。
							 *
							 * ⇒ 改两层输出:
							 *   ① **按归因分组的完整汇总**(件数永不截断)—— 这是「缺了什么」的完整答案,
							 *     且紧凑(几十件往往只落在几个 reason 上);
							 *   ② 逐件明细提高上限, 且**显式标注**还有多少件未展开。
							 *   ★ 铁律: 绝不出现「报 N 件只列 M 条(M<N)且不声明」这种计数与明细不符的输出。
							 */
							const byReason = new Map();
							for (const it of denied) {
								const r = String(it?.reason || "dtg-unknown");
								if (!byReason.has(r)) byReason.set(r, []);
								byReason.get(r).push(String(it?.name || "?"));
							}
							const gsum = [...byReason.entries()].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]))
								.map(([r, ns]) => `    · ${r} — ${ns.length} 件`).join("\n");
							const LIMIT = 200;
							const shown = denied.slice(0, LIMIT);
							const rest = denied.length - shown.length;
							const detail = shown.map((it) => `  ✂ ${it?.name} — ${it?.reason}`).join("\n");
							const tail = rest > 0 ? `\n  ★ 还有 ${rest} 件未展开(其归因分布见上方汇总)` : "";
							/* [R8] 执行 guard 段(独立一维, 只在 own 层确有 mcp__ 件时出现 —— 无按需加载件时零噪声):
							 *   被拦的件**可见但调不动**, 与上面「裁」(不可见)是两回事, 分开报。 */
							const gb = Array.isArray(v?.guardBlocked) ? v.guardBlocked : [];
							const ga = Array.isArray(v?.guardAllowed) ? v.guardAllowed : [];
							let guardSec = "";
							if (gb.length || ga.length) {
								const lines = [
									...gb.map((it) => `  ⛔ ${it?.name} — ${it?.reason}`),
									...ga.map((n) => `  ✔ ${n} — 按需加载·在本会话生效面内(可调用)`),
								];
								guardSec = `\n  执行 guard(own 层·按需加载件, 策略=${v?.guardPolicy?.mode ?? "?"}):\n${lines.join("\n")}`;
							}
							/* [v0.17.0] 上下文治理段: 只在有治理动作/被保护项/降级时出现(零噪声) */
							let cg = v?.contextGate;
							/* 没有上下文规则的 agent 也要能看到"包装不可用"(降级 / 让渡): 补一个空规则壳, 后面只会渲染 ⚠ 那一行 */
							if (cg && !cg.rule && cg.wrap === "failed") cg = { ...cg, rule: { sections: [], contexts: [], ownTools: [], deferred: [], invalid: [], suspicious: [], unobserved: [], source: "(本 agent 无上下文规则)", since: "-" } };
							/* [v0.19.1] 主会话闸门三态: 关着时要能从诊断里看出来(否则「名单配了却不生效」无解) */
						const gateSec = (v?.mainGate && v.mainGate.on === false)
							? `\n  主会话闸门: 关闭(config.main_gate=false —— main_deny / main_preset_* / preset_rules 对本主会话不生效; 子代理治理照常)`
							: "";
						let ctxSec = "";
							if (cg && cg.rule && ((cg.rule.sections || []).length || (cg.rule.contexts || []).length || (cg.rule.ownTools || []).length || (cg.rule.deferred || []).length || (cg.rule.invalid || []).length || cg.wrap === "failed")) {
								const la = cg.last || null;
								const act = (kind, n) => ((la && la[kind]) || []).find((r) => r && r.name === n)?.action || "待下次组装";
								const lines = [
									...(cg.rule.sections || []).map((n) => `  ✂ section:${n} — 作废: 新 agent 整段不再渲染, 存量会话追加作废声明(${act("sections", n)})`),
									...(cg.rule.contexts || []).map((n) => `  ✂ context:${n} — 直接过滤(${act("contexts", n)})`),
									...(cg.rule.ownTools || []).map((n) => `  ✂ ${n} — 自有层工具·${(cg.rule.promoted || []).includes(n) ? "使用点确认(闸门时未注册, 出现后核验为自有层)" : "闸门确认"}·${cg.wrap === "ok" ? "定义不可见+调用被拒" : "定义仍可见但调用被拒(定义隐藏不可用: 降级或让渡)"}`),
									...(cg.rule.deferred || []).length ? [`  ⏳ 待核验(gate 时未注册; 出现后若属自有层即隐藏+拒调, 若晚注册进继承层则执行侧补拒): ${(cg.rule.deferred || []).join(", ")}`] : [],
									...(cg.rule.invalid || []).length ? [`  ⚠ 名单里的畸形条目(已忽略, 前缀须为小写 section:/context: 且后跟非空名字): ${(cg.rule.invalid || []).join(", ")}`] : [],
									/* 未观测名单已在 unobservedOf 里按类型(段/上下文)读时现算 —— 这里不再做二次过滤:
								 * 初版在此用"名字在最近一次组装的段+上下文里出现过"整条抑制告警, 是跨类型比对(段名命中会掩盖同名上下文未观测)⇒ 真值入口假阴性 */
								...((cg.rule.unobserved || []).length ? [`  ⚠ 名单点名但本进程已观测的组装中尚未出现(拼错、宿主已改名, 或只在尚未出现的 agent 类别里; 出现之前规则不会命中): ${(cg.rule.unobserved || []).join(", ")}`] : []),
									...((cg.rule.suspicious || []).length ? [`  ⚠ 名单里像前缀笔误的条目(已按工具名处理): ${(cg.rule.suspicious || []).join(", ")}`] : []),
									...(cg.rule.fallback ? ["  ⚠ 本规则来自派生异常后的保守回退(不带前缀的件全部按待核验处理)"] : []),
									...((la && la.keptRequired) || []).map((n) => `  ✔ context:${n} — 必需上下文, 名单命中但不裁`),
									...((la && la.keptProtected) || []).map((n) => `  ✔ ${n} — 核心保护集, 不裁`),
									...((la && la.skippedComplete) || []).map((n) => `  ✔ section:${n} — complete 段(整份提示替换), 不可作废`),
									...[...((la && la.skippedEmpty) || []), ...((la && la.skippedUpstreamRetired) || [])].map((n) => `  ✔ section:${n} — 空段/上游已作废, 无可撤回, 保持不动`),
									...(la && la.error ? [`  ⚠ 最近一次组装过滤异常(本次未裁): ${la.error}`] : []),
									...(cg.wrap === "failed" ? [cg.wrapKind === "held" ? `  ⚠ 自有层工具定义隐藏由另一个存活实例负责(本实例让渡、不抢占; 调用仍被 guard 拒; 对方卸载后自动接管; ${cg.wrapErr})` : `  ⚠ 自有层工具定义隐藏降级(调用仍被 guard 拒; ${cg.wrapErr})`] : []),
								];
								ctxSec = `\n  上下文治理(规则来源=${cg.rule.source || "-"}; 生效于 ${cg.rule.since || "?"}; 最近一次组装: 作废段原文 ${(la && la.retiredBytes) || 0} 字节 / 过滤上下文原文 ${(la && la.filteredBytes) || 0} 字节 —— 新 agent 每步真省, 存量会话只撤销效力、字节到压缩重建后才降):\n${lines.join("\n")}`;
							}
							return [{ type: "text", text: `[explain_gate] 可见 ${v?.visibleCount ?? "?"}/${v?.restrictableCount ?? "?"} | 裁 ${denied.length} 件\n  按归因汇总:\n${gsum || "    (无)"}\n  逐件明细:\n${detail || "    (无裁剪)"}${tail}${guardSec}${ctxSec}${gateSec}` }];
						} catch (e) { return [{ type: "text", text: "[explain_gate] render 失败: " + String(e) }]; }
					},
				},
				async execute(_args, exec) {
					try {
						const agent = exec?.agent;
						if (!agent) return { error: "exec.agent 不可用" };
						const scoped = createScope(agent.ctx, agent);
						try {
							const tools = scoped.ctx.get("tools");
							if (!tools?.view) return { error: "tools 服务不可用" };
							const view = tools.view(agent);
							const visible = view?.visible;
							const restrictable = view?.restrictableNames;
							if (!visible || !restrictable) return { error: "view 不可用" };
							const cfg = readConfig();
							const lock = readLock();
							/* [tools-guard] 统一 MCP 策略(展开腿来源 = 该 agent 此刻已注册的全部工具名) */
							const mcpPol = mcpPolicyOf(cfg);
							const mcpNames = mergeMcpDeny([], mcpPol, view?.knownNames || restrictable);
							const mcpSet = new Set(mcpNames);
							const header = agent?.session?.header;
							const depth = header?.delegationDepth ?? 0;
							const preset = currentPreset(agent); /* [v0.16.14] projection 而非冻结 header, 切 preset 后归因对齐 */
							const mainGateInfo = depth === 0 ? resolveMainGate(cfg) : null; /* [v0.19.1] 主会话闸门三态(只读诊断) */
							const base = new Set(Array.isArray(cfg?.baseline_deny) ? cfg.baseline_deny : DEFAULT_BASELINE);
							const mainDeny = new Set(Array.isArray(cfg?.main_deny) ? cfg.main_deny : []);
							const extra = new Set(Array.isArray(cfg?.preset_extra_deny?.[preset]) ? cfg.preset_extra_deny[preset] : []);
							/* [v0.14.2 修] 主会话按角色禁用(main_preset_extra_deny)此前**完全没被归因**
							 * ⇒ depth0 主会话里被该表裁掉的工具, explain_gate 一律报 "dtg-unknown"
							 * ⇒ 用户看到"被禁了但说不出为什么" = 报告缺失(不透明)。
							 * 补齐它, 与 host 侧实际裁剪路径(host.v2.mjs:566 deny = [...main_deny, ...extraDeny])
							 * **同源同序**: main_deny 先判, 再判本表。 */
							/* [v0.18.5] 角色加裁按 host 的 pickArr **回落口径**取值(main_preset_extra_deny 缺则回落 preset_extra_deny):
							 *   与 gateMain 同源 ⇒ 回落件不再落 dtg-unknown(旧口径: 只读 main_preset_extra_deny)。 */
							const mainExtraRaw = preset ? cfg?.main_preset_extra_deny?.[preset] : undefined;
							const mainExtraFallRaw = preset ? cfg?.preset_extra_deny?.[preset] : undefined;
							const mainExtraArr = Array.isArray(mainExtraRaw) ? mainExtraRaw : (Array.isArray(mainExtraFallRaw) ? mainExtraFallRaw : []);
							const mainExtra = new Set(mainExtraArr);
							/* [作用域裁决] 豁免集 = preset_allow[X] ∪ preset_extra_allow[X](后者 = 子代按角色专属豁免, 经按作用域放行写入; 归因文案不变) */
							const paList = Array.isArray(cfg?.preset_allow?.[preset]) ? cfg.preset_allow[preset] : [];
							const xaList = Array.isArray(cfg?.preset_extra_allow?.[preset]) ? cfg.preset_extra_allow[preset] : [];
							const allowCfg = (Array.isArray(cfg?.preset_allow?.[preset]) || Array.isArray(cfg?.preset_extra_allow?.[preset])) ? new Set([...paList, ...xaList]) : null;
							/* [v0.18.5] 主会话是否走 keep-only(正面清单)模式 —— 此时 main_deny **不叠加**(host 执法如此),
							 *   归因链必须同步: 否则会把「正面清单外」误报成「用户显式禁用」(旧口径会撒谎)。 */
							let mainAllowActive = false;
							/* [v0.15 §3.3] preset_rules 的显式 deny 也要有归因 ——
							 * 否则被 preset_rules 禁掉的件一律报 "dtg-unknown" = 报告缺失
							 * (与 v0.14.2 修 main_preset_extra_deny 同类问题)。 */
							const prRules = resolvePresetRules(cfg, preset);
							const rulesDeny = new Set(prRules.ok && Array.isArray(prRules.deny) ? prRules.deny : []);
							/* [v0.18.5] 主会话是否走 keep-only(正面清单)模式 —— 此时 main_deny **不叠加**(host 执法如此),
							 *   归因链必须同步: 否则会把「正面清单外」误报成「用户显式禁用」(旧口径会撒谎)。
							 *   ★ 判定口径与 gateMain 同源: 严格面(preset_rules.allow)优先, 否则回落 resolveMainAllow。 */
							try {
								const strictAllowR = prRules.ok && Array.isArray(prRules.allow) ? prRules.allow : null;
								mainAllowActive = strictAllowR !== null ? true : resolveMainAllow(cfg, preset).allowCfg !== null;
							} catch { /* 取不到 ⇒ 按 deny 模式处理 */ }
							/* [v0.18.5] dtg **自己**裁掉的集合(dtgOwnCut) —— 用来把「非 dtg 通道裁的」与「dtg 裁的」分开。
							 * ★ v0.18.4 的判据(view(undefined).knownNames = 全局层)是**错的**(生产 canary 实测红):
							 *   宿主 tool-todo 是 preset 级插件 ⇒ todo_write 注册在**祖先 scope 层**,
							 *   全局层视角里没有它 ⇒ 判据永不命中。
							 * ★ 正确判据 = 「不可见」+「不在 dtgOwnCut 里」+「knownNames 里有(注册过)」。
							 *   dtgOwnCut 按执法路径逐分支复刻: depth0 deny = main_deny ∪ 角色加裁 ∪ 显式禁用;
							 *   depth0 allow(keep-only) = knownNames ∖ 正面清单; depth>0 = effectiveDeny(同 gateChild);
							 *   preset_deny 早退 = knownNames ∖ 最小回报面。
							 *   取不到(降级/宿主形状漂移) ⇒ null ⇒ 兜底档不触发, 落回 dtg-unknown(安全)。 */
							let dtgOwnCut = null;
							try {
								const knownAll = view?.knownNames ?? null;
								if (depth === 0) {
									/* 角色加裁按 host 的 pickArr 回落口径(main_preset_extra_deny 缺则回落 preset_extra_deny) */
									const mExtraRaw = preset ? cfg?.main_preset_extra_deny?.[preset] : undefined;
									const pExtraRaw = preset ? cfg?.preset_extra_deny?.[preset] : undefined;
									const extraDeny = Array.isArray(mExtraRaw) ? mExtraRaw : (Array.isArray(pExtraRaw) ? pExtraRaw : []);
									const strictAllow = prRules.ok && Array.isArray(prRules.allow) ? prRules.allow : null;
									const explicitDeny = prRules.ok && Array.isArray(prRules.deny) ? prRules.deny : [];
									const resolvedMain = resolveMainAllow(cfg, preset);
									const allowList = strictAllow !== null ? strictAllow : resolvedMain.allowCfg;
									if (allowList) {
										/* keep-only: 裁掉的是「不在正面清单里」的件 */
										dtgOwnCut = new Set();
										for (const n of knownAll ?? []) if (!allowList.includes(n)) dtgOwnCut.add(n);
									} else {
										dtgOwnCut = stripSelfProtected(new Set([...mainDeny, ...extraDeny, ...explicitDeny, ...mcpNames]), null, { set: selfProtectedSet(cfg, preset) });   /* [v0.19.2] 与 gateMain 同源: dtg 自注册工具不在 dtg 裁掉的集合里(硬保护 ⇒ 不落「dtg 裁」归因) */
									}
								} else {
									/* preset_deny 早退分支: 该 preset 被禁 ⇒ 只留最小回报面 */
									if (preset && Array.isArray(cfg?.preset_deny) && cfg.preset_deny.includes(preset)) {
										const minimal = new Set(["note_search", "send_message"]);
										dtgOwnCut = new Set();
										for (const n of knownAll ?? []) if (!minimal.has(n)) dtgOwnCut.add(n);
									} else {
										dtgOwnCut = new Set([...effectiveDeny(cfg, preset, lock, prRules.ok ? prRules : null), ...mcpNames]);
									}
								}
							} catch { dtgOwnCut = null; }
							const denied = [];
							for (const n of restrictable) {
								if (visible.has(n)) continue;
								let reason = "dtg-unknown";
								if (rulesDeny.has(n)) reason = `preset_rules.deny(${preset})(用户显式禁用)`;
								else if (mcpSet.has(n)) reason = "mcp_policy(统一 MCP 策略)";   /* [tools-guard] 显式全局硬策略(归因优先于各档名单, 不落 dtg-unknown) */
								else if (depth === 0 && mainDeny.has(n) && !mainAllowActive) reason = "main_deny(主会话显式名单)";
								else if (depth === 0 && mainExtra.has(n)) reason = `main_preset_extra_deny(${preset})(主会话按角色禁用)`;
								else if (depth > 0 && base.has(n)) reason = "baseline_deny(子代基线)";
								else if (depth > 0 && extra.has(n)) reason = `preset_extra_deny(${preset})`;
								/* [v0.18.6 修·归因误判] 「不在 dtg 豁免集内」这一档**只对 dtg 自己裁的件成立**。
								 *   原判据 `allowCfg && !allowCfg.has(n)` = 「不在豁免集里」⇒ 把**任何**不可见件都算成 dtg 的责任;
								 *   且**排在 host-restrict 兜底档之前** ⇒ 抢在本不属于它的档位上。
								 *   实测(2026-11-27 cua-deep 域会话): timeline_tree/tasks/pull/read/reply 5 件不可见,
								 *   归因落「preset_allow 正面清单外(cua-deep)」; 但 dtg 的四张名单
								 *   (baseline_deny / preset_extra_deny / pending / preset_rules.deny) **都没裁它们** ——
								 *   真裁者是**宿主 dsh-timeline**(tools.restrict({deny: planningTools}) 让位给 timeline_*)
								 *   ⇒ 归因**误判**(与 v0.18.5 修的 host-restrict 档同一个病, 只是发生在 depth>0)。
								 *   ★ 修法: 该档以「**dtg 确实裁了它**(落在 dtgOwnCut 里)」为前提才成立;
								 *     dtg 没裁 ⇒ 不落这一档 ⇒ 继续往下, 让真正裁它的通道(host-restrict 兜底档)接手。
								 *   ★ 文案更正: 子代侧 preset_allow 的真实语义是**豁免**(deny 合成里做 ∖ 减法), 不是正面清单
								 *     ⇒ 「正面清单外」措辞不准, 一并更正为「不在 dtg 豁免集内」。
								 */
								else if (depth > 0 && allowCfg && !allowCfg.has(n) && dtgOwnCut && dtgOwnCut.has(n)) reason = `preset_allow 豁免集外(${preset})(dtg 裁·非名单通道)`;
								else if (lock.tools[n]?.state === "pending") reason = "lock pending(新工具待裁决)";
								/* [v0.15 补] preset 态归因(来源感知 pending 引入的新状态):
								 *   lock 的 state 有四态: seen / pending / forced / **preset**。
								 *   preset = 该工具由**某个 preset 自行声明**(域 MCP 等), 按来源感知
								 *   规则不进自动闸门 ⇒ 它若不可见, 原因必在**其它**通道(上面已判完)
								 *   或来自别的 preset 的挂载。
								 *   ⇒ 补这一档, 避免落到 "dtg-unknown"(报告缺失)。
								 *   注意: 顺序放在最后 —— preset 态是「归属」而非「裁剪原因」,
								 *   不能盖住上面更具体的归因。 */
								else if (lock.tools[n]?.state === "preset") reason = `preset 自带工具(${preset})(不在本会话的挂载范围)`;
								/* [v0.18.3] 兜底档: 已注册却不可见 ⇒ **非 dtg 通道**裁的。
								 *   典型: 宿主 dsh-timeline 用 tools.restrict({deny:['todo_write']}) 让位给 timeline_*
								 *   ⇒ dtg 的四张名单全不命中 ⇒ 此前一律落 dtg-unknown(= 报告缺失, 文档口径视为缺陷信号)。
								 *   判据: 宿主全局视角 view(undefined).knownNames = 全局注册集; 在集内却不可见
								 *   ⇒ 必然被某个 restriction 层 deny。
								 *   ★ 顺序放在 lock 两档之后: preset/pending 是归属与具体通道, 优先级更高(denied 态本插件从不写入, 该历史残留档已清)。
								 *   ★ hostRegistered 取不到(宿主降级/TOOLS 未就绪) ⇒ 该档不触发, 落回 dtg-unknown(安全)。 */
								else if (dtgOwnCut && !dtgOwnCut.has(n) && (view?.knownNames?.has(n) ?? false)) reason = "host-restrict(宿主/上游插件裁剪·非 dtg 通道)";
								denied.push({ name: n, reason });
							}
							/* [R8] 第二维: own 层(按需加载等)的 mcp__ 件 —— 可见但可能被执行 guard 拦。
							 * 与 denied(不可见)严格分开: 混在一起会污染「可见 X/Y | 裁 N 件」的口径。 */
							const guardView = explainOndemandGuard(agent, cfg, lock, view);
							/* [v0.17.0] 上下文治理状态: 该 agent 实际生效的规则(随 agent 固定) + 最近一次组装的处置明细 */
							const ctxRule = CTX_STATE.rules.get(agent?.id) || null;
							const lastAsm = CTX_STATE.lastAssembly.get(agent?.id) || null;
							const contextGate = {
								wrap: CTX_STATE.wrap, wrapKind: CTX_STATE.wrapKind, wrapErr: CTX_STATE.wrapErr, wrapNote: CTX_STATE.wrapNote,
								rule: ctxRule ? { since: ctxRule.ts, source: ctxRule.source, fallback: ctxRule.fallback === true, sections: [...ctxRule.sections], contexts: [...ctxRule.contexts], ownTools: [...ctxRule.ownTools], promoted: [...(ctxRule.promoted || [])], deferred: [...ctxRule.deferred], protectedHit: [...ctxRule.protectedHit], invalid: [...(ctxRule.invalid || [])], suspicious: [...(ctxRule.suspicious || [])], unobserved: unobservedOf(ctxRule) } : null,
								/* retiredBytes / filteredBytes = 被作废/过滤的原文体量(新 agent 每步真省; 存量会话只撤销效力) */
								last: lastAsm ? { ts: lastAsm.ts, retiredBytes: lastAsm.retiredBytes, filteredBytes: lastAsm.filteredBytes, changed: lastAsm.changed, error: lastAsm.error || null, retired: lastAsm.retired, filtered: lastAsm.filtered, sections: lastAsm.sections, contexts: lastAsm.contexts, keptRequired: lastAsm.keptRequired, keptProtected: lastAsm.keptProtected, skippedComplete: lastAsm.skippedComplete, skippedEmpty: lastAsm.skippedEmpty, skippedUpstreamRetired: lastAsm.skippedUpstreamRetired } : null,
							};
							return {
								ok: true, depth, preset,
								visibleCount: visible.size, restrictableCount: restrictable.size,
								deniedCount: denied.length, denied,
								guardBlockedCount: guardView.blocked.length, guardBlocked: guardView.blocked,
								guardAllowed: guardView.allowed, guardPolicy: guardView.policy,
								ownTools: guardView.ownTools, contextGate,
								/* [tools-guard] 统一 MCP 策略的只读摘要(附加字段; 不改既有字段) */
								mcpPolicy: { active: !!mcpPol.active, denyServers: mcpPol.denyServers, denyTools: mcpPol.denyTools, hideCatalog: mcpPol.hideCatalog, expanded: mcpNames.length },
							...(mainGateInfo ? { mainGate: { value: mainGateInfo.raw, state: mainGateInfo.state, on: mainGateInfo.on } } : {}),
							};
						} finally { try { scoped.dispose?.(); } catch { /* noop */ } }
					} catch (e) { return { error: String((e && e.message) || e) }; }
				},
			}, "explain_gate");
			log("explain_gate 工具已注册(工具面只读诊断)");
			return () => disposeRegistration(reg);
		} catch (e) { warn("explain_gate 注册失败: " + String((e && e.message) || e)); return () => {}; }
	}, "dsh-depth-tool-gate.explainGate()");

	/* ⑫ [v0.16.0] describe_tools: **模型侧**查询工具的用途说明(不改配置/权限; 会维护说明台账 annotations.json)。
	 * ★ 为什么需要它(用户裁定 2026-11-15 06:08 的必要配套):
	 *   完整说明存于 annotations.json, 但那个文件**只有面板读** ⇒ 模型看不到
	 *   ⇒ 「保存完整说明」若没有模型侧出口, 就只是存了一堆模型读不到的文本
	 *   ⇒ 用户诉求(说明要完整、要能提升分配精度)等于没落地。
	 *   ⇒ 本工具给模型一个**按需查询**入口: 想知道某件工具干什么时查它的**完整说明**
	 *     (不截断), 而不是靠被砍短的首句去猜。
	 * ★ 设计取舍(与决策面目录同源):
	 *   - 说明**不进系统提示**(否则每轮都带全量 ⇒ 成本高且挤占注意力);
	 *   - 改成**按需查询**: 模型在"不确定某工具干什么"时调一次, 拿完整说明。
	 *   ⇒ 零常驻成本 + 完整信息可得。
	 * ★ 参数: names(工具名数组, 空 = 列全库说明, 每件带 visible 标注是否在当前工具面内)。
	 *   keyword(可选): 按关键词过滤(如 "读取"/"search"), 用于"我想找能做某事的工具"。
	 */
	ctx.effect(() => {
		try {
			const reg = registerTool(ctx, {
				name: "describe_tools",
				description: "查询工具的用途说明（不改配置/权限；会顺带维护说明台账 annotations.json）: 返回指定工具的**完整**一句话用途说明(不截断), 以及它们是否在你的当前工具面内、说明质量(达标/简略/缺)。用于「不确定某件工具到底能干什么」时按需查证, 避免靠被截断的短描述误用工具。不给 names 时返回**全库**说明（每件带 visible 标注是否在你的当前工具面内）; 给 keyword 时按关键词过滤(中英文均可)。",
				timeoutMs: undefined,
				parameters: {
					type: "object",
					properties: {
						names: { type: "array", items: { type: "string" }, description: "要查询的工具名(可省略 = 全库说明, 逐件标注 visible)" },
						keyword: { type: "string", description: "按关键词过滤说明(如 读取/search/派单); 不给则不过滤" },
					},
				},
				output: {
					schema: { type: "object", additionalProperties: true },
					render: (_a, value) => {
						try {
							const v = typeof value === "string" ? JSON.parse(value) : value;
							const rows = Array.isArray(v?.tools) ? v.tools : [];
							if (!rows.length) return [{ type: "text", text: "[describe_tools] 没有匹配的说明(工具名可能拼错, 或 keyword 无命中)。" }];
							const head = `[describe_tools] ${rows.length} 件工具的说明:`;
							const body = rows.map((r) => {
								const flags = [];
								if (!r.visible) flags.push("不在你的工具面内");
								if (r.quality !== "ok") flags.push(r.quality === "missing" ? "说明缺失" : "说明简略");
								return `  · ${r.name}${flags.length ? ` [${flags.join("; ")}]` : ""}\n    ${r.note || "(无说明)"}`;
							}).join("\n");
							return [{ type: "text", text: `${head}\n${body}` }];
						} catch (e) { return [{ type: "text", text: "[describe_tools] render 失败: " + String(e) }]; }
					},
				},
				async execute(_args, exec) {
					try {
						/* 采集一次(顺带补齐新工具的初标)。 */
						try { mergeAnnotations(collectAnnotationDefs()); } catch { /* 不影响查询 */ }
						const a = loadAnnotations();
						/* 当前可见面(用于标注"可见/不可见")。 */
						let visibleSet = new Set();
						try {
							const agent = exec?.agent;
							if (agent) {
								const scoped = createScope(agent.ctx, agent);
								try { visibleSet = new Set(scoped.ctx.get("tools")?.view(agent)?.visible?.keys?.() || []); }
								finally { try { scoped.dispose?.(); } catch { /* noop */ } }
							}
						} catch { /* 取不到就当全不可见(只影响标注) */ }
						const want = Array.isArray(_args?.names) && _args.names.length
							? _args.names.map(String)
							: Object.keys(a.tools || {});
						const kw = String(_args?.keyword || "").trim().toLowerCase();
						const rows = [];
						for (const n of want) {
							const rec = (a.tools || {})[n];
							const note = rec?.note || "";
							if (kw && !(n.toLowerCase().includes(kw) || note.toLowerCase().includes(kw))) continue;
							rows.push({
								name: n,
								note,
								summary: deriveSummary(note),
								quality: rec?.quality || "missing",
								source: rec?.source || "auto",
								visible: visibleSet.has(n),
							});
						}
						return { ok: true, count: rows.length, tools: rows };
					} catch (e) { return { error: String((e && e.message) || e) }; }
				},
			}, "describe_tools");
			log("describe_tools 工具已注册(模型侧查工具用途说明)");
			return () => disposeRegistration(reg);
		} catch (e) { warn("describe_tools 注册失败(查说明不可用, 不影响裁剪): " + String((e && e.message) || e)); return () => {}; }
	}, "dsh-depth-tool-gate.describeTools()");

		/* ⑧b [v0.19.2] preview_gate: 写前仿真(只读工具)。注册方式同 describe_tools(插件根 ctx = 全局层, 故同在 PROTECTED_SELF 里)。
	 *    不写任何文件 / 不 restrict / 不记台账; 结果是估算(注册面与 lock 随时变), 判定生效以 explain_gate 为准。 */
	ctx.effect(() => {
		try {
			const reg = registerTool(ctx, {
				name: "preview_gate",
				description: "写前仿真(只读, 不修改任何状态, 不落盘): 把 draft(配置片段)浅合并到当前磁盘配置上, 复算指定 preset 的主会话 / 子代有效面 diff(before/after/removed/added)、保护命中(硬保护 selfHit 非空 = 档位 reject; 软保护 mainHit = 保存须 confirmProtected)、lock pending 绕过(本次新放进 allow 类键且无裁决凭据)、pending 件在各作用域的裁决状态(lock.scoped)与档位 tier(reject/high/normal)。用于改配置前评估影响面并汇报; 结果是估算(注册面与 lock 随时变), 判定生效以 explain_gate 为准。入参: draft=顶层键的候选值(不要带 expectHash/confirmProtected/preview)或 draftPath=草稿文件绝对路径(plan --draft-out 产出; 与 draft 互斥, 都不给=仿真现状面), preset=可选, 缺省=当前会话 preset。 draft 应为候选键合并后的完整目标值（可由 scripts/config-revise.mjs plan 的 previewDraft 取得），不是增量 patch。缺省按全部会话类型分层输出各角色将可见的工具；scope:\"preset\" 看单一会话类型的全量前后。",
				timeoutMs: undefined,
				parameters: {
					type: "object",
					properties: {
						draft: { type: "object", description: "配置片段(内联): 顶层键的候选值(候选键合并后的完整目标值, 不是增量 patch), 浅合并到当前磁盘配置上(只换你点名的键)。与 draftPath 互斥(同给报 draft-conflict); 两者都不给 = 仿真当前配置的现状面。草稿较大时改用 draftPath(plan --draft-out 落盘的草稿文件), 不必把草稿抄进调用" },
						draftPath: { type: "string", description: "候选草稿 JSON 文件的绝对路径(由 scripts/config-revise.mjs plan --draft-out 产出; 也可直接给 plan --json 的输出文件)。与 draft 互斥; 只读该文件, 不写。校验: 绝对路径 / 常规文件 / .json / 不超过 1 MiB / 顶层键须在配置键白名单内; 返回体 draftSource 给出字节数、sha(= plan 的 draftHash)与草稿动了哪些键" },
						preset: { type: "string", description: "可选; 缺省=当前会话 preset" },
						scope: { type: "string", enum: ["all", "preset"], description: "all(缺省)=对全部会话类型(主会话 / 子代 × 各 preset, 含无 preset)分层输出受影响角色: 汇总 affected/unchangedRoles/expanded(档位取高) + details(逐角色×preset 的 beforeCount/afterCount/added[].from/removed[].by 归因); preset=只看 preset 参数这一个会话类型的全量前后(roles.main / roles.child)" },
					},
				},
				output: {
					schema: { type: "object", additionalProperties: true },
					render: (_a, value) => {
					try {
						const v = typeof value === "string" ? JSON.parse(value) : value;
						if (!v || v.ok !== true) {
							/* [草稿入参] 草稿不可用(draftPath 校验失败 / 内联 draft 非对象 / 同给): 固定句式, 不回显文件内容 */
							if (v && typeof v.draftReason === "string") return [{ type: "text", text: `[preview_gate] 草稿不可用(${v.draftReason}): ${(v && v.error) || "无说明"}` }];
							return [{ type: "text", text: `[preview_gate] 仿真不可用: ${(v && v.error) || "无返回"}` }];
						}
						const lines = [`[preview_gate] preset=${v.preset || "(无)"} 档位=${v.tier} —— ${PREVIEW_TIER_NOTE[v.tier] || ""}`];
						/* [草稿入参] 首行交代草稿来源(文件: 路径 / 字节 / sha / 动了哪些键; 内联 / 无) */
						const ds = v.draftSource || { kind: "none" };
						lines.unshift(ds.kind === "file" ? `草稿: 文件 ${ds.path}(${ds.bytes} 字节, sha=${ds.sha}; 键: ${(ds.keys || []).join(", ") || "(无)"})`
							: ds.kind === "inline" ? `草稿: 内联(${ds.bytes} 字节; 键: ${(ds.keys || []).join(", ") || "(无)"})` : "草稿: 无(现状面)");
						/* [可见数口径] 角色行带分母: 在册 = 该 preset 的在册可裁集件数; 变化量叫「将不可见 / 新增可见」(与脚本 plan 同措辞; JSON 字段名 removed / added 不变) */
						const denom = (x) => `/在册 ${x.knownCount ?? "?"}`;
						const changes = (r) => `${(r.removed || []).length ? `; 将不可见: ${r.removed.join(",")}` : ""}${(r.added || []).length ? `; 新增可见: ${r.added.join(",")}` : ""}`;
						for (const role of Object.keys(PREVIEW_ROLES)) {
							const r = (v.roles && v.roles[role]) || {};
							lines.push(`  ${PREVIEW_ROLES[role]}: 可见 ${(r.before || []).length}${denom(r)} → ${(r.after || []).length}${denom(r)}${changes(r)}`);
						}
						/* [用户裁决 C] 分层输出: all 时在目标会话类型两行之后追加 L1 汇总 + 受影响角色逐行(L2 计数 + L3 归因) */
						if (v.scope !== "preset") {
							lines.push(`  汇总: 受影响角色 ${(v.affected || []).length} 个 / 未变 ${v.unchangedRoles ?? 0} 个 / 自身面扩张 ${(v.expanded || []).length} 处${v.partial ? "(部分会话类型面算不出, 结果不完整)" : ""}`);
							for (const x of v.affected || []) {
								const dt = (v.details || []).find((y) => y.role === x.role && y.preset === x.preset) || {};
								const nm = (list, tag) => (list || []).map((r) => (typeof r === "string" ? r : `${r.name}[${r[tag] || "?"}]`)).join(",");
								lines.push(`  ${PREVIEW_ROLES[x.role] || x.role}${x.preset ? `(preset ${x.preset})` : ""}: 可见 ${dt.beforeCount ?? "?"}${denom(dt)} → ${dt.afterCount ?? "?"}${denom(dt)}${x.removed.length ? `; 将不可见: ${nm(dt.removed, "by")}` : ""}${x.added.length ? `; 新增可见: ${nm(dt.added, "from")}` : ""}`);
							}
						}
						const selfHit = (v.protection && v.protection.selfHit) || [], mainHit = (v.protection && v.protection.mainHit) || [];
						lines.push(selfHit.length ? `  ✗ 硬保护命中(不得写入): ${selfHit.map((h) => `${h.name}@${h.key}`).join("; ")}` : "  硬保护: 未命中");
						lines.push(mainHit.length ? `  ⚠ 主会话核心工具将不可见(保存须 confirmProtected): ${mainHit.map((h) => h.line).join("; ")}` : "  主会话核心工具: 无不可见");
						const ctxH = (v.protection && v.protection.contextHits) || [];   /* [二审 S1] 上下文核心保护集命中(不得写入) */
						if (ctxH.length) lines.push(`  ✗ 上下文名单命中核心保护集(不得写入, 与保存同拒): ${ctxH.join("; ")}`);
						const mhe = (v.protection && v.protection.mainHitExisting) || [], skb = (v.protection && v.protection.selfHitByKeepOnly) || [];
						/* 同一件对多个 preset 各报一次 ⇒ 按名去重、排序并标件数 */
						if (mhe.length) { const names = [...new Set(mhe.map((h) => h.name))].sort(); lines.push(`  ℹ 保存前就不可见的主会话核心工具(本次不新致, 不需确认) 共 ${names.length} 件: ${names.join(",")}`); }
						if (skb.length) lines.push(`  ℹ keep-only 域 preset 的 dtg 自身工具不可见(走名单制, 不拒存): ${skb.map((h) => `${h.name}@${h.preset}`).join("; ")}`);
						const pb = (v.lock && v.lock.pendingBypass) || [];
						if (pb.length) lines.push(`  ⚠ lock pending 绕过: ${pb.map((h) => `${h.name}@${h.key}`).join("; ")}`);
						/* [作用域裁决] 已有凭据的 pending 落点(不算绕过)与 pending 件在各作用域的裁决状态 */
						const rp = (v.lock && v.lock.ruledPlacements) || [];
						if (rp.length) lines.push(`  ℹ 已有裁决凭据的 pending 落点(不算绕过): ${rp.map((h) => `${h.name}@${h.key}(经 ${h.by?.scope}@${h.by?.preset}, ${h.by?.via})`).join("; ")}`);
						const sc = (v.lock && v.lock.scoped) || null;
						if (sc && sc.total) {
							lines.push(`  lock 作用域裁决: 待裁决 ${sc.total} 件${sc.truncated ? `(只列前 ${(sc.items || []).length} 件)` : ""}`);
							for (const it of sc.items || []) lines.push(`    ${it.name}: 已放行 [${(it.allowedIn || []).join(", ") || "无"}]; 已禁用 [${(it.deniedIn || []).join(", ") || "无"}]; 未裁决 [${(it.rest || []).join(", ") || "无"}]`);
						}
						for (const r of v.tierReasons || []) lines.push(`  档位依据: ${r}`);
						for (const n of v.notes || []) lines.push(`  备注: ${n}`);
						lines.push(`  生效: ${v.takesEffect}; 当前配置 hash=${v.baselineHash || "(无)"}`);
						lines.push("  以上为估算(注册面与 lock 随时变); 是否真生效以 explain_gate 为准。本工具只读, 不落盘。");
						return [{ type: "text", text: lines.join("\n") }];
					} catch (e) { return [{ type: "text", text: "[preview_gate] render 失败: " + String(e) }]; }
				},
			},
			async execute(args, exec) {
				try {
					const preset = (args && args.preset !== undefined && args.preset !== null) ? args.preset : currentPreset(exec?.agent);
					const out = previewGateCompute(args?.draft, preset, { scope: args?.scope, draftPath: args?.draftPath });
					/* [草稿入参] 草稿不可用 ⇒ 留一行日志(含 reason 与路径; 不回显文件内容) */
					if (out && out.ok !== true && typeof out.draftReason === "string") log(`preview_gate 草稿不可用(${out.draftReason}): ${args?.draftPath ? `路径 ${String(args.draftPath).slice(0, 260)}; ` : (args?.draft === undefined ? "未给草稿; " : "内联草稿; ")}${String(out.error || "").slice(0, 200)}`);
					return out;
				} catch (e) { return { ok: false, error: String((e && e.message) || e) }; }
			},
		}, "preview_gate");
			log("preview_gate 工具已注册(模型侧写前仿真, 只读)");
			return () => disposeRegistration(reg);
		} catch (e) { warn("preview_gate 注册失败(写前仿真不可用, 不影响裁剪): " + String((e && e.message) || e)); return () => {}; }
	}, "dsh-depth-tool-gate.previewGate()");

/* ⑨ [v0.4.2] dispatch_composed: 动态工具面组装派单(wrapper 工具)。
	 *    流程: 标签→allow 并集 → reserved childId 预挂 PENDING_CAPS →
	 *    subagents.startActivation(spawn) → agent/created 时 gateComposed 应用
	 *    restrict({allow}) → 等子代跑完返回其最终文本。API 形态照 workflow-ptc
	 *    startChild 先例(:330-348); exec.agent = 当前 agent(dsh-tools :338/:658)。 */
	ctx.effect(() => {
		try {
			const reg = registerTool(ctx, {
				name: "dispatch_composed",
				description: "按能力标签组装临时工具面并派生子代理执行任务(动态 preset)。capabilities 从配置标签表取(内置标签只含出厂 DSH 自带工具: literature=文献检索面(web 检索+网页抓取+文件读; 学术库需自行接入)/reader=轻读面/reader-lead=轻读面且可再派一级/literature-lead=文献检索面且可再派一级/docs=文档作业最小面(读写编辑+检索+shell+看图); 标签表可由 config.capabilities 整体覆盖, 自定义标签可接入 MCP 工具名, 以实际可用标签为准, 未知标签会直接报错并列出可用项); tools 直传显式工具名(与标签并集, 打补丁式追加)。子代理创建时按 allow 名单裁剪继承层, 未知名丢弃; 该机制非执行沙箱: 自有层不受 restrict 管辖(composed 另有 ownAllow 守卫), 组装异常按最小面收口, 续派 60 秒后可能变面; 关键权限仍须宿主审批与基线约束。适用于: 任务只需要一小片工具面、且没有现成细粒度 preset 的场景; 有现成 preset 时优先 preset 派单。\n并行派单: 传 tasks[] 数组(每项含自己的 prompt 与可选 capabilities/tools/description), 一次派出多个独立子代理 —— 各自工具面互不影响、互不等待, 同一轮里可并行跑多件任务; 顶层 prompt/capabilities/tools 作为各任务的默认值。单任务时用顶层 prompt。\n异步语义(默认): 本工具**立即返回**各子代理 id, 不等它们跑完; 各子代理完成时, 结果由宿主作为一条消息投递给本会话(与原生 subagent 工具同范式)。若需要当场拿到结果再继续, 传 wait=true(会等到全部完成, 期间本工具阻塞)。",
				timeoutMs: undefined,
				parameters: {
					type: "object",
					properties: {
						prompt: { type: "string", description: "派给子代理的完整自包含任务全文(单个任务时用)" },
						capabilities: { type: "array", items: { type: "string" }, description: "能力标签列表(可组合, 取并集; 与 tools 至少给其一)" },
						tools: { type: "array", items: { type: "string" }, description: "显式工具名直传(与能力标签并集; 名字须运行时可补挂, 未知名在补挂阶段丢弃并日志警示)" },
						description: { type: "string", description: "短标签(展示用, 如 '文献速查×3')" },
						tasks: {
							type: "array",
							description: "批量并行派单: 每项一个独立子代理(各自的 prompt/能力面), 一次发出、互不等待、互不影响。用于把多件同类任务并行交给子代理。",
							items: {
								type: "object",
								properties: {
									prompt: { type: "string", description: "该子代理的完整自包含任务全文" },
									capabilities: { type: "array", items: { type: "string" }, description: "该子代理的能力标签(不填则用顶层 capabilities)" },
									tools: { type: "array", items: { type: "string" }, description: "该子代理的直传工具名(不填则用顶层 tools)" },
									description: { type: "string", description: "该子代理的短标签" },
								},
								required: ["prompt"],
							},
						},
						wait: { type: "boolean", description: "批量派单后是否等待全部完成再返回(默认 false = 立即返回各子代理 id, 完成结果由宿主异步投递给本会话)" },
					},
					required: [],
				},
				output: {
					schema: { type: "object", additionalProperties: true },
					/* 渲染实现提到 composed-render.mjs —— host 与测试共用同一份真代码,
					 * 不再维护"同构副本"(旧形态实测会漂移: 改 host 不改副本 → 测试假绿)。 */
					render: (_a, value) => renderComposed(value, { dshHome: DSH_HOME }),
				},
				async execute(args, exec) {
					/* [v0.13.3] 出口净化: 宿主要求工具返回值必须是 lossless JSON
					 * (dsh-tools/lib/pipeline.js:797 → snapshotJsonValue → walkJsonValue:701,
					 *  任一属性值为 undefined/NaN ⇒ 整对象非法 ⇒ 宿主抛
					 *  「value is not lossless JSON」)。
					 * [v0.14.0 P1] 本层的净化已由**统一注册入口** registerTool() 兜住
					 * (四个工具全部经它注册, 出口自动净化)。此处保留本层是**双保险**:
					 * 本函数还可能被内部复用, 且它是历史上真实炸过的路径 —— 宁可多重
					 * 净化一次(幂等)也不要再赌一次宿主判定。
					 * 探针 scripts/probe-tool-returns.mjs 断言四个工具都在统一入口内。 */
					const out = await executeComposed(args, exec);
					const clean = toLossless(out);
					return clean === undefined ? { ok: false, error: "dispatch_composed 返回值无法净化" } : clean;
				},
			}, "dispatch_composed");
			log("dispatch_composed 工具已注册(动态工具面组装)");
			return () => disposeRegistration(reg);
		} catch (e) { warn("dispatch_composed 注册失败(动态组装不可用, 裁剪不受影响): " + String((e && e.message) || e)); return () => {}; }
	}, "dsh-depth-tool-gate.composedDispatcher()");

	/* execute 的真实实现(独立函数, 便于出口统一净化)。 */
	async function executeComposed(args, exec) {
					try {
						const cfg = readConfig();
						if (cfg && cfg.enabled === false) return { ok: false, error: "dsh-depth-tool-gate 已禁用" };
						/* [2026-12-16 二轮修 P2-1] peer 未就绪 ⇒ 治理降级(无裁剪能力): 拒绝派发, 不创建无裁子代理。
						 * (agent/created 的返回值只是 serial bail, 不拒 announce ⇒ 必须在 spawn 前闸) */
						if (!peersReady()) { try { audit({ ts: new Date().toISOString(), ev: "composed-dispatch-refused", severity: "warn", reason: "peer-missing" }); } catch { /* noop */ } return { ok: false, error: "dsh-depth-tool-gate 治理降级(宿主 peer 未就绪): 拒绝派发(不创建无裁剪子代理)" }; }
						const capsTable = (cfg?.capabilities && typeof cfg.capabilities === "object" && Object.keys(cfg.capabilities).length) ? cfg.capabilities : DEFAULT_CAPABILITIES;
						let subagents = null;
						try { subagents = ctx.get("subagents"); } catch { subagents = null; }
						if (!subagents || typeof subagents.startActivation !== "function") {
							try { subagents = ROOT_CTX?.get?.("subagents") ?? subagents; } catch { /* keep */ }
						}
						if (!subagents || typeof subagents.startActivation !== "function") return { ok: false, error: "subagents 服务不可用(spawn 通道未挂载?)" };
						const parent = exec?.agent;
						if (!parent) return { ok: false, error: "exec.agent 不可用(无法定父)" };

						/* 任务清单: 批量(tasks[]) 或单任务(顶层 prompt/capabilities/tools)。
						 * 每项一个独立子代理 = 独立工具面 = 互不影响 = 可并行。 */
						const rawTasks = Array.isArray(args?.tasks) ? args.tasks : [];
						const specs = rawTasks.length
							? rawTasks.map((t, i) => ({
								prompt: String(t?.prompt ?? ""),
								tags: Array.isArray(t?.capabilities) ? t.capabilities.map(String).filter(Boolean)
									: (Array.isArray(args?.capabilities) ? args.capabilities.map(String).filter(Boolean) : []),
								extraTools: Array.isArray(t?.tools) ? t.tools.map(String).filter(Boolean)
									: (Array.isArray(args?.tools) ? args.tools.map(String).filter(Boolean) : []),
								label: String(t?.description || `任务${i + 1}`).slice(0, 48),
							}))
							: [{
								prompt: String(args?.prompt ?? ""),
								tags: Array.isArray(args?.capabilities) ? args.capabilities.map(String).filter(Boolean) : [],
								extraTools: Array.isArray(args?.tools) ? args.tools.map(String).filter(Boolean) : [],
								label: String(args?.description || "").slice(0, 48),
							}];

						/* 逐项算 allow 集(标签未知 → 硬失败, 整批不派) */
						/* [v0.13.4 P0-B] baseline 底线闸(入口层, fail-loud): 组装面命中
						 * baseline_deny 件 → 派发即报错点名标签与件名, 不静默剔除(静默会让
						 * 孙孙代莫名缺工具)。防: 含 dispatch_composed 权限的 lead 孙代经
						 * tools 直传/自定义标签使孙孙代合法获得 baseline 高危件(keep-only
						 * 放行 + 补挂双通道绕过, 2026-11 审计 P0-B)。
						 * dispatch_composed 单件豁免: 它是本通道级联机制(lead 标签 v0.4.7
						 * 设计, 生产 config baseline 含它 + lead 标签含它是并存现状), 豁免后
						 * 风险闭环 —— 孙代持有它也组不出任何 baseline 件(本闸 + gateComposed
						 * 兜底双拦)。baseline 以 readConfig 生效值为准, 勿硬编码常量。 */
						const baseSet = new Set(Array.isArray(cfg?.baseline_deny) ? cfg.baseline_deny : DEFAULT_BASELINE);
						baseSet.delete("dispatch_composed");
						const plans = [];
						for (const sp of specs) {
							if (!sp.tags.length && !sp.extraTools.length) return { ok: false, error: "capabilities 与 tools 至少给其一" };
							const allow = new Set();
							for (const t of sp.tags) {
								const list = capsTable[t];
								if (!Array.isArray(list)) return { ok: false, error: `未知能力标签: ${t}。可用: ${Object.keys(capsTable).join(", ")}` };
								for (const n of list) allow.add(n);
							}
							for (const n of sp.extraTools) allow.add(n);
							if (!sp.prompt.trim()) return { ok: false, error: "prompt 为空" };
							const violations = [];
							for (const t of sp.tags) {
								const hit = capsTable[t].filter((n) => baseSet.has(n));
								if (hit.length) violations.push(`标签 ${t} 含 [${hit.join(",")}]`);
							}
							const hitTools = sp.extraTools.filter((n) => baseSet.has(n));
							if (hitTools.length) violations.push(`tools 直传含 [${hitTools.join(",")}]`);
							if (violations.length) return { ok: false, error: `baseline_deny 是治理底线, 不接受 composed 组装 —— ${violations.join("; ")}` };
							plans.push({ ...sp, allow });
						}

						/* 逐项 spawn —— 各自独立预挂与独立面, 不互相等待。 */
						/* [v0.13.2] 派发时**快照**主会话的工具定义(补挂源):
						 * 旧形态在子代创建时读主会话**实时**面 → 主会话面一变(改 main_deny /
						 * pending 进件 / 新工具出现), 补挂就补不上 → 子代理面跟着漂移
						 * (台账实测同标签 literature-lead 的面在 23 与 25 之间跳)。
						 * 快照后: 已派出的子代理(含续派/冷恢复)都用这份快照补挂 → 面稳定。
						 * 快照失败不阻断派发(gateComposed 会回落实时面)。 */
						const snapDefs = captureMainToolDefs(parent, plans.map((p) => p.allow));
						const spawned = [];
						for (const plan of plans) {
							const childId = "dc-" + randomUUID();
							const label = String(plan.label || (plan.tags.length ? plan.tags.join("+") : `custom-${plan.extraTools.length}件`)).slice(0, 48);
							PENDING_CAPS.set(childId, { allow: plan.allow, label, expires: Date.now() + CAP_TTL_MS, defs: snapDefs, used: 0, parent });
							/* ★ 双形状兼容(2026-11-25, DSH alpha.2 升级遗留修复):
							 *   宿主 dsh-subagent 的 startActivation 参数形状在 rc.1→rc.5 之间换了形态——
							 *   rc.1 读嵌套 spec.request.*; rc.5+/alpha.2 读顶层扁平 spec.*, 且 alpha.2
							 *   已无 spec.request 残留(全文件命中 0), 其 startActivation 开头即读
							 *   spec.parent.id ⇒ 传嵌套时 parent 为 undefined ⇒ 抛
							 *   「Cannot read properties of undefined (reading 'id')」= dispatch_composed
							 *   任何形态都「spawn 失败」(2026-11-25 生产实测, 批量与单任务同症)。
							 *   ⇒ 两种形状同时传, 各自版本读各自的, 无需版本分支(与 moa/host.mjs
							 *   startSubagentCompat 同款; assertCapabilities 两版逐字相同, 只查
							 *   agentPreset/agentOptions/outputSchema/maxDepth, 多出的键不被拒)。
							 *   ⚠ request 键写在 ...request 展开之前(被展开对象不含 request 键, 无自引用)。 */
							const request = {
								prompt: [{ type: "text", text: plan.prompt }],
								parent,
								/* 关键(v0.4.6): 绑空壳 dtg-shell(零工具行)——preset 工具行注册到子代 own 层,
								 * own 层不在 restrictableNames(dsh-tools view :497-505), 绑 cordis-sub
								 * 则其 tool 行永远裁不掉(面不精确); 空壳面=全局层×allow+补挂(精确),
								 * web/read 等定义经 gateComposed 从主会话 view 补挂。 */
								agentPreset: "dtg-shell",
								/* R1 缓解: allow 够不着 preset-scoped 名(subagent 系继承自父面),
								 * maxDepth 钉死到子代自身 depth → 意外级联被总闸拒。 */
								maxDepth: ((parent?.session?.header?.delegationDepth ?? 0) + 1) + (plan.allow.has("dispatch_composed") ? 1 : 0), /* v0.4.7: lead 面含 dispatch_composed 时+1 级联预算(总闸12仍管) */
							};
							let run;
							try {
								run = await subagents.startActivation({
									provider: "spawn",
									childId,
									label: `composed:${label}`,
									/* [v0.13.2] delivery 改 "parent": 结果由宿主异步投递给本会话(与原生
									 * subagent 工具同范式 —— 它也是 "immediately returns its id, the
									 * runtime notifies you when it finishes"), 不再占用调用者等待
									 * → 同一轮里可连发多个子代理并行跑。原 "caller" 语义是
									 * "caller delivery only returns the result" → 必须 await 到结束,
									 * 串行的根因就在这里。 */
									delivery: "parent",
									signal: new AbortController().signal,
									request,
									...request,
								});
							} catch (e) {
								PENDING_CAPS.delete(childId);
								spawned.push({ ok: false, label, error: "spawn 失败: " + String((e && e.message) || e) });
								continue;
							}
							if (run?.childId && run.childId !== childId) {
								/* reserved childId 未被采纳(后端语义漂移) → 迁移预挂并警示 */
								warn(`reserved childId 未采纳(=${String(run.childId).slice(0, 24)}), 迁移预挂`);
								const moved = PENDING_CAPS.get(childId); PENDING_CAPS.delete(childId);
								if (moved) PENDING_CAPS.set(run.childId, moved);
							}
							spawned.push({
								ok: true, childId: run?.childId || childId, label,
								capabilities: plan.tags, toolsExtra: plan.extraTools.length, allowed: plan.allow.size,
								run,
							});
						}

						const failed = spawned.filter((s) => !s.ok);
						const live = spawned.filter((s) => s.ok);
						/* 批量: 默认立即返回(并行), wait=true 才等全部完成 */
						const wantWait = args?.wait === true || (specs.length === 1 && args?.wait === true);
						/* [v0.19.1] 条件去掉 `&& live.length`: 全部 spawn 失败 + wait=true 此前落到下面的非阻塞返回
						 * (带 async:true 与「已派出」提示 —— 与事实相反); 现统一走 wait 形状回执(逐项 ✗)。 */
						if (wantWait) {
							const outs = [];
							for (const s of live) {
								try {
									const result = await s.run.result;
									const reply = Array.isArray(result?.output)
										? result.output.filter((b) => b?.type === "text").map((b) => b.text).join("")
										: "";
									/* [v0.13.3] 缺值一律**省略键**, 不写 undefined。
									 * 宿主 dsh-tools/lib/pipeline.js:797 snapshotToolValue →
									 * snapshotJsonValue → dsh-util-values walkJsonValue:701
									 * `if (typeof current !== "object") return void 0`
									 * ⇒ 任一属性值为 undefined ⇒ 整个对象快照失败 ⇒ 宿主抛
									 * 「value is not lossless JSON」(生产实测: wait=true 必炸,
									 *  非阻塞路径因为不写这些键而正常)。
									 * 探针 scripts/probe-lossless.mjs 用宿主真函数坐实:
									 *  undefined=非法 / 缺失键=合法 / null=合法。 */
									const o = { ...s, reply: reply || "(子代理无文本输出)" };
									delete o.run;
									if (result?.stopReason !== undefined && result?.stopReason !== null) o.stopReason = result.stopReason;
									outs.push(o);
								} catch (e) {
									const o = { ...s, ok: false, error: String((e && e.message) || e) };
									delete o.run;
									outs.push(o);
								} finally { try { await s.run?.dispose?.(); } catch { /* noop */ } }
							}
							/* [v0.19.1] spawn 失败项并入回执。此前本分支只遍历 live ⇒ 批量派 3 个其中 1 个 spawn 失败时,
							 * 回执只列 2 个且 ok=true(失败项静默消失; 非阻塞分支则如实带 {label, error} 且 ok=false)。
							 * 形状与非阻塞分支的失败项一致(label + error); 顺序 = 成功派出的在前、spawn 失败的在后。
							 * spawnFailed 只是内部标记, 不写入返回值。 */
							for (const f of failed) outs.push({ spawnFailed: true, label: f.label, error: f.error });
							return {
								ok: failed.length === 0 && outs.every((o) => o.ok), batch: true, count: specs.length,
								/* 每个子项也走同一纪律: 只写有值的键 */
								dispatched: outs.map((o) => {
									/* spawn 失败项没有 childId: 只写 label + error(与非阻塞分支的失败项同形) */
									if (o.spawnFailed) return { label: o.label, error: o.error };
									const d = { childId: o.childId, label: o.label, capabilities: o.capabilities, allowed: o.allowed };
									if (o.stopReason !== undefined && o.stopReason !== null) d.stopReason = o.stopReason;
									if (o.reply !== undefined && o.reply !== null) d.reply = o.reply;
									if (o.error !== undefined && o.error !== null) d.error = o.error;
									return d;
								}),
							};
						}
						/* 非阻塞: 立即返回各子代理 id; 完成结果由宿主投递(delivery=parent) */
						return {
							ok: failed.length === 0, batch: specs.length > 1, count: spawned.length,
							async: true,
							dispatched: spawned.map((s) => s.ok
								? { childId: s.childId, label: s.label, capabilities: s.capabilities, toolsExtra: s.toolsExtra, allowed: s.allowed }
								: { label: s.label, error: s.error }),
							note: "已派出; 各子代理完成时结果由宿主投递给本会话(异步)。需要同步结果请再派一次并设 wait=true。",
						};
					} catch (e) {
						return { ok: false, error: String((e && e.message) || e) };
					}
	}

	/* goal 全周期守护自动化(v0.4.4 起): create_goal 影子工具 —— 创建后自动写
	 * armed-goals.json(durable 白名单)——免去手动 set_goal_durable 补登记(goal 存活周期内都应守护)。
	 * 原逻辑=ctx.goals.create(execution.agent, {objective, maxGoalRounds})照抄官方;
	 * 自动登记=写 ~/.dsh/self-repair/armed-goals.json(与 set_goal_durable 工具同格式)。
	 *
	 * ★★ [v0.19.1] 注册姿态从「插件根 ctx 全局层无条件注册」改为「**显式 opt-in + 按 agent 决策**」
	 *   (见顶部 [v0.19.1] ③; 决策与注册在 maybeRegisterGoalShadow)。依据:
	 *     ① 宿主规则 = 离 agent 最近的那一层提供者决定该名字(dsh-tools: "The nearest place offering
	 *        a name decides it")。官方 tool-goal 行挂在 preset 层(出厂 web profile 与本机 profile 皆然)
	 *        ⇒ 比 dtg 的全局层更近 ⇒ 面内有官方 create_goal 的会话, 影子**永远不被执行**。
	 *        生产实测(只读台账): web-run.log 窗口内「create_goal 自动化已注册」49 次启动、
	 *        「goal 自动 durable」执行 0 次; 17 个会话 56 次 create_goal 调用的结果全是官方形状;
	 *        armed-goals.json 现存与备份里「auto-durable by dtg」条目 0 条 —— 白名单的实际写入方
	 *        是 long-goal 的 set_goal_durable(111 次)。
	 *     ② 影子唯一能生效的面 = 面内没有官方 create_goal 的面(出厂 minimal、零执行编排面、子代)
	 *        —— 正是「不该凭空多出建目标工具」的面; 出厂 base profile 里 tool-goal 是全局行,
	 *        还会与影子同名同层冲突。
	 *   ⇒ 缺省不注册; config.create_goal_shadow_presets 列入的 preset 的主会话, 且其面内没有别的
	 *     create_goal 时, 才在该 agent 自己的层注册(永不遮蔽官方版)。自愈守护链不依赖本工具。 */
	const goalShadowDef = () => ({
				name: "create_goal",
				description: "Create a persisted goal that keeps this session working across automatic continuation rounds. Use it when the direct human request is a long-running objective, even if the user did not say \"goal\"; not for single-turn work. [dtg v0.4.4: 自动登记 durable 白名单, 重启后 self-repair-guard 自动 resume 续跑][dtg v0.19.1: 影子版, 仅 opt-in preset 的主会话可见]",
				timeoutMs: undefined,
				parameters: {
					type: "object",
					properties: {
						objective: { type: "string", description: "The concrete completion objective inferred from the direct human request." },
						max_goal_rounds: { type: "number", description: "Optional positive safe-integer limit on automatic continuation rounds." },
					},
					required: ["objective"],
				},
				output: {
					schema: { type: "object", additionalProperties: true },
					render: (_a, value) => {
						try {
							const v = typeof value === "string" ? JSON.parse(value) : value;
							const g = v?.goal;
							return [{ type: "text", text: `[create_goal ✓] ${g?.id || "?"} phase=${g?.phase || "?"} rounds=0/${g?.maxGoalRounds || "?"}${v?.autoDurable ? " [durable✓]" : ""}` }];
						} catch (e) { return [{ type: "text", text: "[create_goal] render 失败: " + String(e) }]; }
					},
				},
				async execute(args, exec) {
					try {
						const agent = exec?.agent;
						if (!agent) return { error: "exec.agent 不可用" };
						let goals = null;
						try { goals = ctx.get("goals"); } catch { goals = null; }
						if (!goals || typeof goals.create !== "function") {
							try { goals = ROOT_CTX?.get?.("goals") ?? goals; } catch { /* keep */ }
						}
						if (!goals || typeof goals.create !== "function") return { error: "goals 服务不可用" };
						const goal = goals.create(agent, {
							objective: args.objective,
							...args.max_goal_rounds !== void 0 ? { maxGoalRounds: args.max_goal_rounds } : {},
						});
						/* 自动 durable: 写 armed-goals.json(与 set_goal_durable 同格式) */
						let autoDurable = false;
						try {
							const armPath = join(DSH_HOME, "self-repair", "armed-goals.json");
							const armDir = join(DSH_HOME, "self-repair");
							mkdirSync(armDir, { recursive: true });
							let arm = { sessions: {}, version: 1, paused: {} };
							try { arm = JSON.parse(readFileSync(armPath, "utf8")); }
							catch (e) {
								/* [v0.8.4 P1 锚定] 坏/缺文件: 缺失=正常新建; 损坏=备份取证再新建,
								 * 不静默覆盖(旧路径会把既有白名单整表清丢)。 */
								if (existsSync(armPath)) {
									try { renameSync(armPath, armPath + ".corrupt-" + Date.now()); warn("armed-goals.json 损坏, 已备份取证后重建"); }
									catch { warn("armed-goals.json 损坏且备份失败: " + String((e && e.message) || e)); }
								}
							}
							arm.sessions = arm.sessions || {};
							arm.sessions[agent.id] = {
								goalId: goal.id,
								note: `auto-durable by dtg v0.4.4: ${String(args.objective).slice(0, 80)}`,
								addedAt: new Date().toISOString(),
							};
							atomicWrite(armPath, JSON.stringify(arm, null, 1));
							autoDurable = true;
							log(`goal 自动 durable: ${goal.id} → armed-goals.json`);
						} catch (e) {
							warn(`goal 自动 durable 失败(goal 已建, 白名单未写): ${String((e && e.message) || e)}`);
						}
						return { goal: { id: goal.id, revision: goal.revision ?? 1, objective: goal.objective, phase: goal.phase ?? "active", roundsStarted: 0, maxGoalRounds: goal.maxGoalRounds ?? args.max_goal_rounds ?? 10 }, activation: "armed", autoDurable };
					} catch (e) {
						return { error: String((e && e.message) || e) };
					}
				},
	});
	/* [v0.19.1] 启动期把影子的注册姿态打出来(不静默): 缺省 = 未启用 */
	{
		const allowNow = resolveGoalShadowPresets(readConfig());
		if (allowNow.size) log(`create_goal 影子工具 opt-in: 仅 preset [${[...allowNow].join(", ")}] 的主会话可见(且面内无其它 create_goal 时)`);
		else log("create_goal 影子工具未启用(缺省: 不在全局层注册 create_goal; 需要时配置 create_goal_shadow_presets)");
	}

	/* PENDING_CAPS 清扫(R4): 周期回收 TTL 过期条目(spawn 失败/abort 残留) */
	ctx.effect(() => {
		const timer = setInterval(() => {
			const now = Date.now();
			for (const [k, v] of PENDING_CAPS) if (v?.expires < now) PENDING_CAPS.delete(k);
		}, CAP_TTL_MS);
		/* [2026-12-16 二轮修 P2-5] 不 clear 共享表: 重载后 60 秒内仍命中同一份 allow(过期由 TTL 清扫) */
		return () => { clearInterval(timer); };
	}, "dsh-depth-tool-gate.capSweeper()");

	/* 主监听: agent/created = 任何 agent 诞生(新建/resume/spawn/fork/member) */
	ctx.effect(() => {
		ctx.on("agent/created", ({ agent }) => {
			const gateRec = gateAgent(agent);   /* 同步快速返回: serial 事件, 慢监听=会话创建卡死 */
			/* [2026-12-16 二轮修 P2-1] 治理降级: 返回非 null ⇒ cordis serial isBailed 短路后续 listener。
			 * 注意: 返回值不拒 announce(agent 已诞生) ⇒ 真正的门在 executeComposed 的 peersReady 前置闸。 */
			if (gateRec?.error) return gateRec;
			/* [v0.19.1] create_goal 影子工具(显式 opt-in): 按 agent 决策, 见 maybeRegisterGoalShadow */
			try { maybeRegisterGoalShadow(agent, goalShadowDef); } catch { /* 内部已告警 */ }
		});
		ctx.on("agent/disposed", ({ agent }) => {
			const s = SCOPES.get(agent?.id);
			if (s) { SCOPES.delete(agent.id); try { s.dispose?.(); } catch { /* noop */ } }
			if (agent?.id) { freeContextState(agent.id); disposeGoalShadow(agent.id); } /* [v0.17.0] 上下文规则/组装明细/补挂登记随 agent 回收; [v0.19.1] 影子工具同收 */
		});
		/* [v0.16.14] preset 切换重裁: DSH 手选 preset 会 append agent-preset/selected 并由 registry
		 * 重 emit(sessionId, preset)(registry:467)。旧版无此监听 ⇒ 主会话工具面冻结在创建 preset。
		 * 这里: 定位该 session 的 depth0 主 agent → dispose 旧 dtg scope(restrict 是**追加/交集**语义,
		 * 不 dispose 旧 deny 永不解除) → 以新 preset 重裁。仅 depth0(子代出生即裁, 无中途切换)。
		 * fail-safe: 绝不抛(串行事件); peer 未就绪则保留旧面不重裁(避免 fail-open 全量面)。 */
		ctx.on("agent-preset/selected", (sessionId, preset) => {
			try {
				if (typeof preset !== "string" || !preset) return;
				if (!peersReady()) { try { audit({ ts: new Date().toISOString(), ev: "preset-regate-skipped", sessionId: String(sessionId), preset, reason: "peer-missing" }); } catch { /* noop */ } return; }
				const agents = ROOT_CTX?.get?.("agents");
				if (!agents || typeof agents.list !== "function") return;
				let target = null;
				for (const a of agents.list()) {
					const sid = a?.session?.id ?? a?.session?.header?.id ?? a?.session?.header?.sessionId;
					if (String(sid) === String(sessionId) && (a?.session?.header?.delegationDepth ?? 0) <= 0) { target = a; break; }
				}
				if (!target) return;
				const old = SCOPES.get(target.id);
				/* [2026-12-16 二轮修 P2-4] 先建后拆(staged swap): 不先删/拆旧 scope。gateMain 成功会
				 * SCOPES.set 换成新 scope(旧 scope 仍活到此处) → 才 dispose 旧; 失败/未换 → 旧面保留=回滚。 */
				const rec = gateMain(target, preset);
				const swapped = SCOPES.get(target.id) !== old;
				if (swapped && old) { try { old.dispose?.(); } catch { /* noop */ } }
				if (swapped) { try { const vt = SCOPES.get(target.id)?.ctx?.get?.("tools"); const vs = vt?.view?.(target)?.visible?.size; if (typeof vs === "number") rec.visibleAfter = vs; } catch { /* noop */ } }
				if (!swapped) { try { audit({ ts: new Date().toISOString(), agentId: target.id, depth: 0, ev: "preset-regate-rollback", sessionId: String(sessionId), preset, error: rec?.error, skipped: rec?.skipped }); } catch { /* noop */ } }
				/* [v0.19.1] create_goal 影子随 preset 重判(允许集按 preset): 先拆旧影子, 再按新 preset 决策 */
				try { if (disposeGoalShadow(target.id)) log(`preset 切换: 已拆旧 create_goal 影子 ${String(target.id).slice(0, 24)}`); maybeRegisterGoalShadow(target, goalShadowDef); } catch { /* 内部已告警 */ }
				try { audit({ ts: new Date().toISOString(), agentId: target.id, depth: 0, ev: "preset-regate", sessionId: String(sessionId), preset, mode: rec?.mode, visibleAfter: rec?.visibleAfter, skipped: rec?.skipped, error: rec?.error }); } catch { /* noop */ }
				log(`preset 切换重裁: ${String(target.id).slice(0, 24)} → ${preset} mode=${rec?.mode || rec?.skipped || rec?.error} 面=${rec?.visibleAfter ?? "?"}`);
			} catch (e) { warn("preset 切换重裁异常(不阻断): " + String((e && e.message) || e)); }
		});
		log("agent/created 监听已挂(负面清单裁剪; agent/disposed 回收 scope; agent-preset/selected 重裁[v0.16.14])");
		/* ★ [v0.19.1 修] 监听挂好之后再做重挂载重算: 此前新建的 agent 走正常 agent/created, 此前已存在的按登记重算(见 regateLiveAgents) */
		try { regateLiveAgents(); } catch (e) { warn("重挂载重算异常(不阻断; 定义过滤侧仍有懒重算兜底): " + String((e && e.message) || e)); }
		return () => {};
	}, "dsh-depth-tool-gate.onCreated");

	/* 面板数据面网关 */
	ctx.effect(() => {
		try {
			/* [v0.14.0 P0] 面板**始终挂载**。
			 * 初版是"peer 未就绪 ⇒ 不挂网关", 被盲审判为缺陷: 面板是唯一能让人
			 * 看见"治理没生效"的通道, 把它一起卸掉 = 自断观测通路
			 * (观测通道与失败源同源 ⇒ 降级静默不可见)。
			 * 现在: peer 在 ⇒ 用宿主那份 TypertRemoteService(同一实例);
			 *       peer 不在 ⇒ 用**兜底基类**(只提供面板读状态所需的最小面),
			 *       面板照样能打开并显示 degraded + 原因。
			 * 注: TypertRemoteService 继承自 Cordis Service, 兜底基类也继承 Service,
			 *     以免破坏 ctx.provide("depthToolGate") 之外的注册语义。 */
			const peers = PEER_KEY ? getPeers(PEER_KEY) : null;
			let Base;
			if (peers) {
				Base = peers.typert.TypertRemoteService;
			} else {
				warn("宿主 peer 未就绪 —— 面板改用兜底基类(治理降级, 面板仍可读状态)");
				/* 兜底基类: TypertRemoteService 继承自 Cordis Service(构造要 ctx.reflect.provide)。
				 * 这里不能凭空造一个"像 Service 的类" —— 宿主网关的 remote-methods 发现
				 * 依赖 Service 的注册语义。故兜底基类直接继承宿主那份 Cordis Service
				 * (从 dsh-typert-protocol 的依赖里拿不到时, 再退到最小实现)。 */
				Base = class FallbackRemoteService {
					constructor(c, serviceKey) {
						this.ctx = c;
						this.name = serviceKey;
						/* 尽力按 Cordis Service 的语义注册自己(宿主网关靠这个发现服务) */
						try { c?.reflect?.provide?.(serviceKey, this, undefined); } catch { /* 注册不了也不崩 */ }
					}
					dispose() { /* noop */ }
				};
			}
			class GateGateway extends Base {
				constructor(c) { super(c, "depthToolGateGw", { namespace: "depthToolGate" }); }
			}
			Object.defineProperty(GateGateway.prototype, "@deepseek-ai/dsh-typert-protocol/remote-methods", { value: { version: 1, methods: [
				{ method: "status", invocation: { kind: "direct" } },
				{ method: "save", invocation: { kind: "direct" } },
				{ method: "recent", invocation: { kind: "direct" } },
				{ method: "snapshot", invocation: { kind: "direct" } },
				{ method: "usageStats", invocation: { kind: "direct" } },
				{ method: "rule", invocation: { kind: "direct" } },
				{ method: "lockInfo", invocation: { kind: "direct" } },
				/* ★ [v0.16.4 修] 补暴露 4 个方法 —— 原先只暴露 7 个, 而 client 的 callGate
				 *   调用 11 个 ⇒ `annotationsInfo` / `annotate` / `capabilityCatalog` /
				 *   `splitAllow` **网关侧不存在** ⇒ client 落到 `throw new Error("未知 op")`
				 *   ⇒ 面板「📝 工具说明」页(v0.16.0 头号新功能)**完全不可用**,
				 *   人工补写说明**从未成功落过一次**(生产台账 `annotation-set` 实测 0 条)。
				 *   ⇒ 这是**功能缺陷**, 不是文案问题。 */
				{ method: "annotationsInfo", invocation: { kind: "direct" } },
				{ method: "annotate", invocation: { kind: "direct" } },
				{ method: "capabilityCatalog", invocation: { kind: "direct" } },
				{ method: "splitAllow", invocation: { kind: "direct" } },
				{ method: "unsplitAllow", invocation: { kind: "direct" } },
				{ method: "previewFace", invocation: { kind: "direct" } },
				{ method: "textOverrideInfo", invocation: { kind: "direct" } }, /* [text-override] 文案覆盖只读页签(无参, 只读) */
				/* [tools-guard] 统一 MCP 工具策略的只读查询(可被其它插件 / 子代理调用):
				 *   toolsGuardCheck(agentId, toolName) / toolsGuardPolicy(agentId)
				 *   wire 契约: 方法源码参数名 = wire 字段(同 shim-panel 10-12 事故教训)。 */
				{ method: "toolsGuardCheck", invocation: { kind: "direct" } },
				{ method: "toolsGuardPolicy", invocation: { kind: "direct" } },
			] } });
			const pick = () => { try { const s = ctx.get("depthToolGate"); if (s && typeof s.status === "function") return s; } catch { /* 回落闭包 */ } return gateSvc; };
			GateGateway.prototype.status = async () => { try { return pick().status(); } catch (e) { return { ok: false, error: String((e && e.message) || e) }; } };
			/* wire 契约: 方法源码参数名 = wire 字段(shim-panel 10-12 事故教训) */
			GateGateway.prototype.save = async (payload) => { try { return pick().save(payload); } catch (e) { return { ok: false, error: String((e && e.message) || e) }; } };
			GateGateway.prototype.recent = async (limit) => { try { return pick().recent(limit); } catch (e) { return { ok: false, error: String((e && e.message) || e), entries: [] }; } };
			GateGateway.prototype.snapshot = async () => { try { return pick().snapshot(); } catch (e) { return { ok: false, error: String((e && e.message) || e) }; } };
			GateGateway.prototype.usageStats = async () => { try { return pick().usageStats(); } catch (e) { return { ok: false, error: String((e && e.message) || e) }; } };
			GateGateway.prototype.rule = async (names, action, target, opts) => { try { return pick().rule(names, action, target, opts); } catch (e) { return { ok: false, error: String((e && e.message) || e) }; } };
			GateGateway.prototype.lockInfo = async () => { try { return pick().lockInfo(); } catch (e) { return { ok: false, error: String((e && e.message) || e) }; } };
			/* ★ [v0.16.4 修] 补暴露 4 个方法(见上方 remote-methods 处的同款说明)。
			 *   wire 契约: 方法源码参数名 = wire 字段(shim-panel 10-12 事故教训)
			 *   ⇒ 参数名必须与 client 的 `callGate(op, arg)` 取字段名一致:
			 *     annotationsInfo(arg?.topN) / annotate(arg?.name, arg?.note)
			 *     capabilityCatalog() / splitAllow(selectedPreset) */
			GateGateway.prototype.annotationsInfo = async (topN) => { try { return pick().annotationsInfo(topN); } catch (e) { return { ok: false, error: String((e && e.message) || e) }; } };
			GateGateway.prototype.annotate = async (name, note) => { try { return pick().annotate(name, note); } catch (e) { return { ok: false, error: String((e && e.message) || e) }; } };
			GateGateway.prototype.capabilityCatalog = async () => { try { return pick().capabilityCatalog(); } catch (e) { return { ok: false, error: String((e && e.message) || e) }; } };
			GateGateway.prototype.splitAllow = async (preset, opts) => { try { return pick().splitAllow(preset, opts); } catch (e) { return { ok: false, error: String((e && e.message) || e) }; } };
			GateGateway.prototype.unsplitAllow = async (preset, opts) => { try { return pick().unsplitAllow(preset, opts); } catch (e) { return { ok: false, error: String((e && e.message) || e) }; } };
			GateGateway.prototype.previewFace = async (preset) => { try { return pick().previewFace(preset); } catch (e) { return { ok: false, error: String((e && e.message) || e) }; } };
			GateGateway.prototype.textOverrideInfo = async () => { try { return pick().textOverrideInfo(); } catch (e) { return { ok: false, error: String((e && e.message) || e) }; } }; /* [text-override] 只读 */
			/* [tools-guard] 统一 MCP 策略: 只读查询(wire 名逐字 = 宿主形参名: agentId / toolName) */
			GateGateway.prototype.toolsGuardCheck = async (agentId, toolName) => { try { return pick().toolsGuard.check(agentId, toolName); } catch (e) { return { ok: false, error: String((e && e.message) || e) }; } };
			GateGateway.prototype.toolsGuardPolicy = async (agentId) => { try { return pick().toolsGuard.policy(agentId); } catch (e) { return { ok: false, error: String((e && e.message) || e) }; } };
			const gw = new GateGateway(ctx);
			log("remote 网关已挂载(depthToolGate → ctx.remote.depthToolGate)");
			return () => { try { if (typeof gw.dispose === "function") gw.dispose(); } catch { /* noop */ } };
		} catch (e) {
			console.error("[dsh-depth-tool-gate] 网关挂载失败(面板不可用, 裁剪本体不受影响):", e);
			return () => {};
		}
	}, "dsh-depth-tool-gate.gateway");
}

/* ── [tools-guard] 测试/探针用的内部出口 ────────────────────────────────────
 * ★ 为什么显式导出: 本仓铁律「探针必须**真调生产实现**, 不许复刻同构副本」(同构副本会随生产漂移 ⇒ 假绿)。
 *   既有探针用 probe-kit 的 extract() 从源码文本抽取函数再 eval —— 那是**退路**(要手工注入全部自由标识符,
 *   依赖一多就脆)。统一策略这批函数依赖可控(纯函数 + 少量注入)⇒ 直接导出更稳、更真。
 * ★ 只增不改: 运行时行为不受影响(DSH 插件只用 apply / inject / name 三个导出; 其余为附加出口)。
 *   导出项: 策略归一(tools-guard.mjs 的纯函数) + 三个执法判定 + 名单合并 + 策略登记。
 */
export {
	deriveContextRule, filterOwnToolDefs, ondemandGuardDecision, ownToolGuardDecision,
	attachOndemandGuard, mergeMcpDeny, mcpPolicyOf, mcpCatalogEntries, policyFor,
	currentMcpPolicy, unifyPolicy, withMcpPolicyDeny,
};
