/* host-compat.mjs — DSH 宿主工具面形状兼容层(0.2.3-alpha.2 ⇄ 0.2.3-alpha.3+; 2026-12-14 复核
 * DSH 0.3.0-rc.1 仍为 ROOT_REGISTRY 形状: definitions=0 / view=0 / getAll=10 / setRoot=4 /
 * names=6 / visible=2 / registered=4, alpha3View 三读口全在位 —— 本层零改动继续有效)
 *
 * ── 为什么需要这一层 ──────────────────────────────────────────────────────
 * DSH 0.2.3-alpha.3 把"工具执行器"改成"根注册表"(官方迁移指南 tool-registry-roots):
 *   ① `ToolsService.prototype.definitions()` **被移除** —— 发给模型的工具清单改由
 *      `ctx.tools.getAll(scope)` 提供(AgentLoop 每步 `ToolStep.capture(ctx.tools, agent)`
 *      → `getAll(agent)` → 系统提示组装器取 schemas)。
 *   ② `ToolsService.prototype.view()`(alpha.2 里是 TS-private, 运行期是普通原型方法)
 *      **被移除** —— alpha.2 的 `view(scope)` 返回 {visible, registrations, knownNames,
 *      restrictableNames}, 是本插件判定"自有层工具"的唯一来源(18 处调用点)。
 *   ③ 执行契约新增 `ToolExecution.definition`(alpha.3 特有): 宿主在策略/守卫**之前**
 *      捕获的"本次调用所运行的定义"(alpha.2 没有这个字段)。
 *
 * ── 本模块只做三件事(不做别的) ─────────────────────────────────────────────
 *   ① detectHostShape(tools): 读宿主形状(alpha.2 / alpha.3 / 未知)。**纯读**, 不改任何东西。
 *   ② buildView(tools, scope): 产出 **alpha.2 形状**的视图, 让本插件 18 处
 *      `TOOLS.view(scope)` 调用点零改动继续工作。形状取不到 ⇒ **抛错**(fail-loud),
 *      绝不返回"看起来像但内容空"的视图 —— 那会让治理静默失效(fail-open)。
 *   ③ installViewCompat / releaseViewCompat: alpha.3 下宿主没有 view ⇒ 在**原型**上
 *      装一个兼容 view(与本插件既有的"包装 ToolsService.prototype"同一手法),
 *      按实例令牌计数回收(多实例并存时不会被某一个实例的卸载拆掉)。
 *
 * ── 读口名称演进(rc.4 → 0.4.0-rc.1)─────────────────────────────────
 * rc.4 及更早: 按名解析工具定义的原型方法是 `registered(name, scope)`;
 * 0.4.0-rc.1: 同实现方法改名为 `getRegistration(name, scope)`(函数体逐行相同,
 * 均走 resolveToolCandidate(name, layers.chainLayers/peek + admits 判定))。
 * 本层两个名字都认(优先 registered, 缺失时回落 getRegistration), 双版本兼容。
 *
 * ── 诚实边界(明确不假装) ──────────────────────────────────────────────────
 *   ★ alpha.3 的 `ctx.tools` 上**没有任何 API 能列出 PTC 根注册表的程序绑定**
 *     (官方指南明写: "ctx.tools 上没有任何 API 能列出 PTC 根注册表的绑定")。
 *     本模块的兼容视图只覆盖**注册表层**(宿主 `names()/visible()/registered()` 三个
 *     内部读口所见), **不**枚举 PTC 绑定; 宿主自己的 `getAll()` 在 PTC 根下也只返回
 *     `run_code` —— 本模块不假装能做得比宿主更多。
 *   ★ alpha.3 的 `names()/visible()/registered()` 是 TS-private(运行期是普通原型方法)。
 *     本模块按"运行时形状"使用它们; 探测不到 ⇒ 抛错(fail-loud), 不静默降级。
 *   ★ alpha.2 的形状**完全不动**: 宿主自带 view ⇒ 兼容层不介入(零行为变化)。
 */

/** 宿主工具面形状。键名按**形状**起(与具体版本号解耦: 宿主再升级时只有注释里的版本范围要改, 键名不动)。 */
export const HOST_SHAPE = Object.freeze({
	/** 旧式读口: definitions()/view() 在, 无根注册表(0.2.3-alpha.2)。 */
	LEGACY_DEFINITIONS: "alpha2",
	/** 根注册表: getAll()/setRoot(), 无 definitions()/view()(0.2.3-alpha.3 起, alpha.4 复核未变)。 */
	ROOT_REGISTRY: "alpha3",
	/** 两种都不像(宿主再升级): 一律 fail-loud。 */
	UNKNOWN: "unknown",
	/* 同值别名(旧键名): 值不变 ⇒ 对外可比性、日志口径与既有探针不受影响; 本仓代码一律用上面的形状名。 */
	ALPHA2: "alpha2",
	ALPHA3: "alpha3",
});

/** 兼容 view 的标记(装在原型上的那个函数上; 用来区分"宿主自带 view"与"本插件装的")。 */
const COMPAT_VIEW_FLAG = "__dtgCompatView";

/**
 * 探测宿主工具服务的形状(只读; 不改任何东西)。
 * @param {object|null} tools - 宿主 tools 服务句柄(全局实例或 scoped 句柄都行: 原型相同)。
 * @returns {{shape:string, proto:object|null, hasDefinitions:boolean, hasGetAll:boolean,
 *            hasSetRoot:boolean, hasView:boolean, hasNames:boolean, hasVisible:boolean,
 *            hasRegistered:boolean, hasRegLegacy:boolean, hasGetRegistration:boolean}}
 *            形状与各读口的存在性(hasRegistered 在 0.4.0-rc.1 下表示有等价读口 getRegistration)。
 */
export function detectHostShape(tools) {
	let proto = null;
	try { proto = tools && typeof tools === "object" ? Object.getPrototypeOf(tools) : null; } catch { proto = null; }
	/* 只认**原型上的自有方法**: 实例上的同名属性不算(宿主可能把方法挪到实例上)。 */
	const own = (n) => {
		if (!proto) return false;
		try { const d = Object.getOwnPropertyDescriptor(proto, n); return !!(d && typeof d.value === "function"); } catch { return false; }
	};
	const hasDefinitions = own("definitions");
	const hasGetAll = own("getAll");
	const hasSetRoot = own("setRoot");
	const hasView = own("view");
	let shape = HOST_SHAPE.UNKNOWN;
	/* alpha.2: definitions + view, 且没有根注册表入口。 */
	if (hasDefinitions && hasView && !hasSetRoot) shape = HOST_SHAPE.LEGACY_DEFINITIONS;
	/* alpha.3: 根注册表(getAll + setRoot), 且没有 definitions。 */
	else if (hasGetAll && hasSetRoot && !hasDefinitions) shape = HOST_SHAPE.ROOT_REGISTRY;
	const hasRegLegacy = own("registered");
	const hasGetRegistration = own("getRegistration");
	return {
		shape, proto,
		hasDefinitions, hasGetAll, hasSetRoot, hasView,
		hasNames: own("names"), hasVisible: own("visible"),
		hasRegistered: hasRegLegacy || hasGetRegistration, hasRegLegacy, hasGetRegistration,
	};
}

/**
 * 模型面清单方法名(本插件的"定义包装"目标)。
 * @param {{shape:string}} info - detectHostShape 的结果。
 * @returns {string|null} "definitions"(alpha.2) / "getAll"(alpha.3) / null(未知)。
 */
export function modelListMethod(info) {
	if (info?.shape === HOST_SHAPE.LEGACY_DEFINITIONS) return "definitions";
	if (info?.shape === HOST_SHAPE.ROOT_REGISTRY) return "getAll";
	return null;
}

/** 那个函数是不是本插件装的兼容 view(而不是宿主自带的)。 */
function isCompatView(fn) {
	return typeof fn === "function" && fn[COMPAT_VIEW_FLAG] === true;
}

/**
 * 产出 alpha.3 的等价视图(读宿主三个内部读口)。
 * @param {object} tools - 宿主 tools 服务句柄。
 * @param {object|undefined} scope - 观察作用域(agent 对象); undefined = 全局视角。
 * @param {object} info - detectHostShape 的结果。
 * @returns {{visible:Map<string,object>, registrations:Map<string,object>, knownNames:Set<string>, restrictableNames:Set<string>}}
 * @throws Error 内部读口缺失时(fail-loud, 不返回空壳)。
 */
function alpha3View(tools, scope, info) {
	if (!info.hasNames || !info.hasVisible || !info.hasRegistered) {
		throw new Error("宿主 ROOT_REGISTRY 工具服务缺少兼容读口(names/visible/registered|getRegistration) —— 无法产出等价视图(宿主再升级, 需复核)");
	}
	const lookup = typeof tools.registered === "function" ? tools.registered : tools.getRegistration;
	const names = tools.names(scope);
	const candidates = tools.visible(scope);
	const visible = new Map();
	const registrations = new Map();
	for (const name of candidates.keys()) {
		let def;
		/* 歧义名(同层多个定义)在宿主自己解析时也会抛 ⇒ 这里跳过该名, 不猜。 */
		try { def = lookup.call(tools, name, scope); } catch { continue; }
		if (!def) continue;
		visible.set(name, def);
		/* alpha.2 的 registrations 项是 {definition, when}; alpha.3 没有 when(条件注册已移除) ⇒ 只给 definition。 */
		registrations.set(name, { definition: def });
	}
	return {
		visible,
		registrations,
		knownNames: new Set(names?.known ?? []),
		restrictableNames: new Set(names?.restrictable ?? []),
	};
}

/**
 * 取一个作用域的 **alpha.2 形状**视图(本插件所有 view 调用点的唯一入口)。
 * @param {object} tools - 宿主 tools 服务句柄。
 * @param {object|undefined} scope - 观察作用域(agent 对象); undefined = 全局视角。
 * @returns {object} {visible, registrations, knownNames, restrictableNames}。
 * @throws Error 宿主形状未知/读口缺失时(fail-loud)。
 */
export function buildView(tools, scope) {
	const info = detectHostShape(tools);
	/* alpha.2: 宿主自带 view ⇒ 原样使用(零行为变化)。 */
	if (info.hasView && !isCompatView(tools.view)) {
		const v = tools.view(scope);
		if (!v || !v.knownNames || !v.restrictableNames) {
			throw new Error("宿主 view() 返回的形状不含 knownNames/restrictableNames(宿主升级后需复核)");
		}
		return v;
	}
	if (info.shape === HOST_SHAPE.ROOT_REGISTRY) return alpha3View(tools, scope, info);
	throw new Error(`宿主工具服务形状未知(shape=${info?.shape}) —— 无法产出兼容视图(调用方须按 fail-loud 处理)`);
}

/* 兼容 view 的**跨模块实例**共享账(热重载后新旧实例各持一份 state ⇒ 用 globalThis 共享):
 * tokens = 正在使用兼容 view 的实例令牌; record = 本插件装的那一个(原型/函数/原描述符)。 */
const VIEW_STATE = (() => {
	try { return (globalThis.__dtgViewCompat ||= { tokens: new Set(), record: null }); } catch { return { tokens: new Set(), record: null }; }
})();

/**
 * 装上兼容 view(alpha.3 用; alpha.2 直接返回"宿主自带, 不介入")。
 * @param {object} tools - 宿主 tools 服务句柄。
 * @param {string|object} token - 本模块实例的令牌(卸载时用来释放)。
 * @returns {{ok:boolean, installed:boolean, owned:boolean, shape:string, reason:string}}
 */
export function installViewCompat(tools, token) {
	const info = detectHostShape(tools);
	if (info.shape === HOST_SHAPE.LEGACY_DEFINITIONS) {
		return { ok: true, installed: false, owned: false, shape: info.shape, reason: "宿主自带 view(0.2.3-alpha.2) —— 兼容层不介入" };
	}
	if (info.shape !== HOST_SHAPE.ROOT_REGISTRY) {
		return { ok: false, installed: false, owned: false, shape: info.shape, reason: "宿主工具面形状未知 —— 不装兼容 view(调用方须 fail-loud)" };
	}
	if (!info.proto) {
		return { ok: false, installed: false, owned: false, shape: info.shape, reason: "取不到宿主原型 —— 装不上兼容 view" };
	}
	/* ★ 读口缺失 ⇒ **不装**: 装一个"每次调用都抛"的 view 会把"形状漂移"变成"每次读视图都炸"的噪声,
	 *   反而掩盖真正的降级原因。宁可明确报"宿主又改了形状"(fail-loud, 走降级 + fatal 台账)。 */
	if (!info.hasNames || !info.hasVisible || !info.hasRegistered) {
		return { ok: false, installed: false, owned: false, shape: info.shape, reason: "宿主 ROOT_REGISTRY 形状缺兼容读口(names/visible/registered|getRegistration) —— 装不上兼容 view(宿主又改了形状, 需复核)" };
	}
	const proto = info.proto;
	const cur = Object.getOwnPropertyDescriptor(proto, "view");
	if (cur && typeof cur.value === "function" && isCompatView(cur.value)) {
		/* 已装过(可能另一个存活实例装的): 复用, 只登记本实例的令牌。 */
		VIEW_STATE.tokens.add(token);
		return { ok: true, installed: false, owned: false, shape: info.shape, reason: "兼容 view 已存在(复用)" };
	}
	if (cur && cur.writable === false && cur.configurable === false) {
		return { ok: false, installed: false, owned: false, shape: info.shape, reason: "原型 view 既不可写也不可配置 —— 装不上兼容 view" };
	}
	const originalDesc = cur || null;
	const shim = function view(scope) { return alpha3View(this, scope, detectHostShape(this)); };
	Object.defineProperty(shim, COMPAT_VIEW_FLAG, { value: true });
	Object.defineProperty(proto, "view", { configurable: true, writable: true, enumerable: false, value: shim });
	VIEW_STATE.record = { proto, shim, originalDesc };
	VIEW_STATE.tokens.add(token);
	return { ok: true, installed: true, owned: true, shape: info.shape, reason: "兼容 view 已装(原型)" };
}

/**
 * 释放兼容 view(插件卸载时)。仍有别的存活实例在用 ⇒ 不拆。
 * @param {string|object} token - 本模块实例的令牌。
 * @returns {{released:boolean, reason:string}}
 */
export function releaseViewCompat(token) {
	VIEW_STATE.tokens.delete(token);
	if (VIEW_STATE.tokens.size > 0) return { released: false, reason: "仍有其他存活实例在用兼容 view —— 不拆" };
	const rec = VIEW_STATE.record;
	if (!rec) return { released: false, reason: "无本插件装的兼容 view" };
	VIEW_STATE.record = null;
	try {
		const cur = Object.getOwnPropertyDescriptor(rec.proto, "view");
		if (!cur || cur.value !== rec.shim) return { released: false, reason: "原型上的 view 已不是本插件的兼容层(被顶替) —— 不碰" };
		if (rec.originalDesc) Object.defineProperty(rec.proto, "view", rec.originalDesc);
		else delete rec.proto.view;
		return { released: true, reason: "兼容 view 已还原" };
	} catch (e) {
		return { released: false, reason: "还原失败: " + String((e && e.message) || e) };
	}
}

/**
 * 读一次执行契约里的"本次调用所运行的定义"(alpha.3 有, alpha.2 没有)。
 * @param {object|undefined} exec - ToolExecution。
 * @returns {{supported:boolean, definition:object|undefined}} supported = 宿主是否提供该字段。
 */
export function execDefinition(exec) {
	/* alpha.3: 宿主在 prepare 阶段把解析到的定义挂在 exec.definition 上(派发用的就是它)。
	 * alpha.2: ToolExecution 没有这个字段 ⇒ supported=false(调用方走旧路径)。 */
	if (!exec || typeof exec !== "object") return { supported: false, definition: undefined };
	if (!("definition" in exec)) return { supported: false, definition: undefined };
	return { supported: true, definition: exec.definition };
}
