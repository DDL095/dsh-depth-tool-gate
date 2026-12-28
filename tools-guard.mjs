/* tools-guard.mjs — DTG 统一 MCP 工具策略(纯函数层; host.v2.mjs 与测试共用同一份实现)
 *
 * ── 为什么单独一个模块 ────────────────────────────────────────────────────
 * 本仓铁律: 探针/测试必须**真调生产实现**, 不许复刻「同构副本」(同构副本会随生产漂移 ⇒ 假绿)。
 * 统一策略的判定函数是纯函数(无 I/O、无全局读)⇒ 天然可单测、可被面板/其它插件同源复用。
 *
 * ── 策略模型(一份 Policy, 三个面) ────────────────────────────────────────
 *   模型面(getAll 过滤)  命中 ⇒ 模型看不见(只删条目, 不改定义 ⇒ 不破坏 ToolStep.declares() 的身份比对)
 *   执行面(tools.guard)  命中 ⇒ 调不动(含 on-demand / 晚注册 / 自有层 / 程序内调用)
 *   目录面(系统提示段)    命中 ⇒ 目录里看不见(mcp:<server>:tools 段作废)
 * 三者共用同一份判定 ⇒ 不会出现「看不见却能调」或「能调却看不见」的分裂。
 *
 * ── 两腿(server 级 deny 的必要设计) ──────────────────────────────────────
 *   展开腿: 把**已注册**的该 server 的工具展开成具体名(mcp__<server>__<tool>)
 *           ⇒ eager 模式与可观测性(restrict / 面板 / explain_gate / preview_gate / 统计)立刻生效
 *   前缀腿: 前缀 mcp__<server>__ 直接命中
 *           ⇒ on-demand(工具尚未注册 ⇒ 展开不出来)/ 晚注册 / 自有层 的唯一可靠做法
 *           (raw↔public 名反查在超长名加 hash 时不可逆 ⇒ 目录行过滤不能替代前缀腿)
 *
 * ── 缺省零行为变化 ───────────────────────────────────────────────────────
 *   mcp_policy 缺省 / 为空 ⇒ active=false ⇒ 所有判定恒不命中 ⇒ 生产行为与本模块引入前逐条一致。
 */

export const MCP_NAME_RE = /^mcp__/;
const MCP_HEAD = "mcp__";
const SEP = "__";

/**
 * 工具名 → MCP server 名。
 * 公共名格式 = mcp__<server>__<raw>(dsh-mcp-client/src/tools.ts:publicToolName);
 * server 名受 SERVER_NAME_PATTERN = /^[A-Za-z0-9_-]{1,32}$/ 约束 ⇒ server 名本身可含 "-"/"_"。
 * ⇒ 切分规则: 去掉 "mcp__" 后**第一个** "__" 之前即 server 名(其后是 raw 名)。
 * @param {string} name
 * @returns {string|null} server 名; 非 MCP 名返回 null
 */
export function mcpServerOf(name) {
	if (typeof name !== "string" || !name.startsWith(MCP_HEAD)) return null;
	const rest = name.slice(MCP_HEAD.length);
	const i = rest.indexOf(SEP);
	if (i <= 0) return null;
	return rest.slice(0, i);
}

/**
 * server 名 → 公共名前缀(mcp__<server>__)。
 * @param {string} server
 * @returns {string}
 */
export function mcpPublicPrefix(server) {
	const s = String(server || "").trim();
	return s ? `${MCP_HEAD}${s}${SEP}` : "";
}

/**
 * 归一 config.mcp_policy。
 * 缺省 / 非法 ⇒ 不启用(active=false); 非法项收集进 errors 供调用方 fail-loud 报告(不抛)。
 * @param {unknown} raw config.mcp_policy 原值
 * @returns {{active:boolean, denyServers:string[], denyTools:string[], hideCatalog:boolean, errors:string[], raw:unknown}}
 */
export function normalizeMcpPolicy(raw) {
	const errors = [];
	const denyServers = [];
	const denyTools = [];
	let hideCatalog = false;
	const base = { active: false, denyServers, denyTools, hideCatalog, errors, raw: raw === undefined ? null : raw };
	if (raw === undefined || raw === null) return base;
	if (typeof raw !== "object" || Array.isArray(raw)) { errors.push("mcp_policy 不是对象(已忽略)"); return base; }
	const srv = raw.deny_servers;
	if (srv !== undefined && srv !== null) {
		if (!Array.isArray(srv)) errors.push("mcp_policy.deny_servers 不是数组(已忽略)");
		else for (const s of srv) {
			if (typeof s !== "string" || !s.trim()) { errors.push("mcp_policy.deny_servers 含非法条目(已忽略)"); continue; }
			const t = s.trim();
			if (!denyServers.includes(t)) denyServers.push(t);
		}
	}
	const tl = raw.deny_tools;
	if (tl !== undefined && tl !== null) {
		if (!Array.isArray(tl)) errors.push("mcp_policy.deny_tools 不是数组(已忽略)");
		else for (const t of tl) {
			if (typeof t !== "string" || !t.trim()) { errors.push("mcp_policy.deny_tools 含非法条目(已忽略)"); continue; }
			const s = t.trim();
			if (!denyTools.includes(s)) denyTools.push(s);
		}
	}
	if (raw.hide_catalog !== undefined && raw.hide_catalog !== null) {
		if (typeof raw.hide_catalog !== "boolean") errors.push("mcp_policy.hide_catalog 不是布尔(已忽略)");
		else hideCatalog = raw.hide_catalog;
	}
	/* active 只由「有东西可裁」决定: 光配 hide_catalog 而不裁任何 server/tool ⇒ 无事可做(零行为变化)。 */
	base.hideCatalog = hideCatalog;   /* ★ 必须回写: base 在解析前就已建好, 直接返回会把 hideCatalog 丢回初始 false */
	base.active = denyServers.length > 0 || denyTools.length > 0;
	return base;
}

/**
 * 展开腿: 把已注册的该 server 的工具展开成具体公共名。
 * @param {object} policy normalizeMcpPolicy 的结果
 * @param {Iterable<string>} names 当前已注册的工具名(全局层 + 自有层)
 * @returns {{names:string[], byServer:Map<string,string[]>}}
 */
export function expandMcpPolicy(policy, names) {
	const out = { names: [], byServer: new Map() };
	if (!policy || !policy.active) return out;
	const servers = new Set(policy.denyServers);
	for (const n of names || []) {
		if (typeof n !== "string" || !n) continue;
		const s = mcpServerOf(n);
		if (!s || !servers.has(s)) continue;
		if (!out.byServer.has(s)) out.byServer.set(s, []);
		out.byServer.get(s).push(n);
		out.names.push(n);
	}
	return out;
}

/**
 * 统一 MCP 策略对一个名字的判定(前缀腿 + 工具腿)。
 * @param {object} policy normalizeMcpPolicy 的结果(null/未启用 ⇒ 恒不命中)
 * @param {string} name 工具名
 * @returns {{hit:boolean, exact:boolean, prefix:string|null, server:string|null, reason:string}}
 */
export function evaluateMcpPolicy(policy, name) {
	const miss = { hit: false, exact: false, prefix: null, server: null, reason: "" };
	if (!policy || !policy.active || typeof name !== "string" || !name) return miss;
	if (policy.denyTools.includes(name)) {
		return { hit: true, exact: true, prefix: null, server: mcpServerOf(name), reason: `mcp_policy.deny_tools 点名(${name})` };
	}
	const s = mcpServerOf(name);
	if (s && policy.denyServers.includes(s)) {
		return { hit: true, exact: false, prefix: mcpPublicPrefix(s), server: s, reason: `mcp_policy.deny_servers 整组(${s})` };
	}
	return miss;
}

/**
 * 把「某闸门路径的名单」与「归一后的 mcp_policy」合成**一份**统一策略。
 * @param {{mode?:string, names?:Set<string>|string[], ownTools?:Set<string>, deferred?:Set<string>, ownAllow?:Set<string>, source?:string}} base
 * @param {object|null} mcp normalizeMcpPolicy 的结果
 */
export function unifyPolicy(base, mcp) {
	const b = base || {};
	const names = b.names instanceof Set ? b.names : new Set(Array.isArray(b.names) ? b.names : []);
	const active = !!(mcp && mcp.active);
	return {
		mode: b.mode === "allow" ? "allow" : "deny",
		names,
		ownTools: b.ownTools instanceof Set ? b.ownTools : new Set(),
		deferred: b.deferred instanceof Set ? b.deferred : new Set(),
		ownAllow: b.ownAllow instanceof Set ? b.ownAllow : null,
		mcp: active ? mcp : null,
		prefix: active ? mcp.denyServers.map(mcpPublicPrefix) : [],
		source: String(b.source || ""),
		ts: new Date().toISOString(),
	};
}

/**
 * 统一策略判定(含名录语义; 公共 API / 面板与执法同源)。
 * allow 模式 = keep-only: 不在白名单内即命中(被裁)。
 * @param {object} policy unifyPolicy 的结果
 * @param {string} name
 * @returns {{hit:boolean, exact:boolean, prefix:string|null, reason:string, source:string}}
 */
export function evaluatePolicy(policy, name) {
	const miss = { hit: false, exact: false, prefix: null, reason: "", source: "" };
	if (!policy || typeof name !== "string" || !name) return miss;
	const m = evaluateMcpPolicy(policy.mcp, name);
	if (m.hit) return { hit: true, exact: m.exact, prefix: m.prefix, reason: m.reason, source: "mcp_policy" };
	const inNames = policy.names instanceof Set ? policy.names.has(name) : false;
	const src = String(policy.source || "");
	if (policy.mode === "allow") {
		return inNames
			? { ...miss, source: src }
			: { hit: true, exact: false, prefix: null, reason: "不在 keep-only 白名单内", source: src };
	}
	return inNames
		? { hit: true, exact: true, prefix: null, reason: "命中负面清单", source: src }
		: { ...miss, source: src };
}

/**
 * 统一 MCP 策略的拒绝理由(执行面用; 未命中返回 undefined)。
 * ★ 只覆盖**新增的 MCP 策略维度**: 既有 deny/allow 名单的消息文案不在此改动(保持存量口径不变)。
 * @param {object} policy unifyPolicy 的结果
 * @param {string} name
 * @returns {string|undefined}
 */
export function mcpPolicyDenial(policy, name) {
	const v = evaluateMcpPolicy(policy?.mcp, name);
	if (!v.hit) return undefined;
	return `dtg guard: ${name} 命中统一 MCP 策略(${v.reason}), 不可调用`;
}

/**
 * 目录段名(on-demand 目录段的真实段名; dsh-mcp-client/src/tool-loading.ts:59)。
 * @param {string} server
 * @returns {string}
 */
export function mcpCatalogSection(server) {
	const s = String(server || "").trim();
	return s ? `mcp:${s}:tools` : "";
}
