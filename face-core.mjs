/* face-core.mjs — 宿主与脚本共用的纯函数模块(集合组合层 + 作用域裁决)
 *
 * 为什么独立成文件: previewFace(宿主)与 roleFace(脚本)是同一套名单语义的两处消费者,
 * 此前各写一份集合运算(靠探针事后对账); 现在两处都调本模块的 composeRoleFaces ⇒ 结构上不可能分叉。
 * 作用域裁决(planScopedRuling)同理: 宿主 gateSvc.rule 与脚本 rule 子命令共用同一份规划 ——
 * 「主会话 × 名单制」等组合落哪个键、要不要先拆分 / 先物化, 只在这里定义一次。
 *
 * 边界(本模块不做什么):
 *   · 不读盘、不读宿主、不取时钟缺省值以外的环境 —— 入参全部由调用方算好传入。
 *     取值链(resolvePresetRules / effectiveDeny / resolveMainAllow / selfProtectedSet)仍留在宿主与脚本两侧,
 *     由复刻漂移守卫逐字对账, 不搬进来。
 *   · 只做「集合组合」与「裁决规划」, 不落盘、不判保护 —— 硬保护 / 软保护 / 扩张确认 / 配置指纹由调用方在落盘前做。
 */

/** 子代最小回报面: 访问控制(preset_deny)触底时也必须留下的两件(查沉淀 + 回报)。 */
export const CHILD_MIN_FACE = Object.freeze(["note_search", "send_message"]);

/** lock.scoped 的条目数上限(preview_gate / status / plan 共用; 超出只列前 N 条并标 truncated)。 */
export const PREVIEW_GATE_PENDING_LIST_MAX = 50;

/** 裁决凭据的字段(写入 lock 条目 rulings[] 的每一条; 外传时也只带这些字段)。 */
const RULING_FIELDS = Object.freeze(["scope", "preset", "decision", "key", "via", "at"]);

const isPlain = (v) => !!v && typeof v === "object" && !Array.isArray(v);
const asSet = (v) => (v instanceof Set ? v : new Set(Array.isArray(v) ? v : []));
const normNames = (names) => [...new Set((Array.isArray(names) ? names : []).map((n) => String(n ?? "").trim()).filter(Boolean))];
/** 按键路径取名单(任一段缺失或非数组 ⇒ 空数组)。 */
const listAt = (o, path) => { let v = o; for (const k of path) v = isPlain(v) ? v[k] : undefined; return Array.isArray(v) ? v : []; };
const keyName = (path) => (path.length === 3 ? `${path[0]}[${path[1]}].${path[2]}` : `${path[0]}[${path[1]}]`);
const union = (list, add) => { const out = [...list]; for (const n of add) if (!out.includes(n)) out.push(n); return out; };
const ROLE_LABEL = Object.freeze({ main: "主会话", child: "子代" });

/**
 * 由「名单语义」已算好的各路集合组合出两个角色的可见面(宿主 previewFace 与脚本 roleFace 的共同内核)。
 * 入参全是集合 / 数组 —— 本函数不读配置形状, 取值由调用方用取值链算好:
 *   known          在册可裁全集(宿主: 可裁集 ∪ 该 preset 自有层; 脚本: 名单宇宙)
 *   forced         preset 级作用域够不着的件(restrict 够不着 ⇒ 恒可见), 只取其中在册的
 *   child          { accessDenied: 访问控制触底, denySet: effectiveDeny }
 *   main           { effectiveAllow: 正面清单数组(null = 负面清单制), explicitDeny: 清单制下的显式拒绝,
 *                    denySet: 负面集合(main_deny ∪ 角色加裁 ∪ 显式拒绝), selfSet: 本次生效的硬保护集合 }
 * 规则:
 *   子代: accessDenied ⇒ (最小回报面 ∩ 在册) ∪ 强制件; 否则 (在册 − denySet) ∪ 强制件。
 *   主会话: 正面清单 ⇒ (清单 − 显式拒绝) ∩ 在册; 清单**显式为空**(= 全裁)时并回 (硬保护 ∩ 在册); 再并强制件。
 *           无正面清单 ⇒ (在册 − (denySet − 硬保护)) ∪ 强制件(点名的自身工具照常可见)。
 * @returns {{ child: { mode: string, visible: Set<string> }, main: { mode: string, visible: Set<string> } }}
 */
export function composeRoleFaces({ known, forced, child, main }) {
	const knownSet = asSet(known);
	const forcedIn = new Set([...asSet(forced)].filter((n) => knownSet.has(n)));
	const c = isPlain(child) ? child : {};
	let childMode, childVisible;
	if (c.accessDenied) {
		childMode = "preset_deny(最小回报面)";
		childVisible = new Set(CHILD_MIN_FACE.filter((n) => knownSet.has(n)));
	} else {
		childMode = "deny(负面清单)";
		const deny = asSet(c.denySet);
		childVisible = new Set([...knownSet].filter((n) => !deny.has(n)));
	}
	for (const n of forcedIn) childVisible.add(n);
	const m = isPlain(main) ? main : {};
	const explicitDeny = asSet(m.explicitDeny);
	const selfSet = asSet(m.selfSet);
	let mainMode, mainVisible;
	const allow = m.effectiveAllow;
	if (Array.isArray(allow)) {
		mainMode = "keep-only(正面清单)";
		mainVisible = new Set([...new Set(allow)].filter((n) => knownSet.has(n) && !explicitDeny.has(n)));
		if (allow.length === 0) for (const n of selfSet) if (knownSet.has(n)) mainVisible.add(n);
	} else {
		mainMode = "deny(负面清单)";
		const denySet = asSet(m.denySet);
		mainVisible = new Set([...knownSet].filter((n) => !denySet.has(n) || selfSet.has(n)));
	}
	for (const n of forcedIn) mainVisible.add(n);
	return { child: { mode: childMode, visible: childVisible }, main: { mode: mainMode, visible: mainVisible } };
}

/* ── 作用域裁决: 键 → 作用域 / 凭据 / 落点清单 ─────────────────────────────────────────────────────────── */

/** allow 类键的作用域: 主会话正面清单类 ⇒ "main"; 子代豁免类 ⇒ "child"; 其余(非 allow 类键 / 写法不认识)⇒ null。 */
export function allowKeyScope(key) {
	const k = String(key ?? "");
	if (/^main_preset_allow\[[^\]]+\]$/.test(k) || /^preset_rules\[[^\]]+\]\.allow$/.test(k)) return "main";
	if (/^preset_(extra_)?allow\[[^\]]+\]$/.test(k)) return "child";
	return null;
}

/** 某条目里同一 (作用域, preset, 键) 三元组的**最末一条**裁决(= 现行有效的那条); 没有过 ⇒ null。 */
export function lastRuling(entry, scope, preset, key) {
	const rs = isPlain(entry) && Array.isArray(entry.rulings) ? entry.rulings : [];
	const want = key ?? null;
	for (let i = rs.length - 1; i >= 0; i--) {
		const r = rs[i];
		if (isPlain(r) && r.scope === scope && r.preset === preset && (r.key ?? null) === want) return r;
	}
	return null;
}

/** 该条目在 (作用域, preset, 键) 上是否有**现行有效**的放行凭据(三元组末条为 allow)。 */
export function hasRuling(entry, scope, preset, key) {
	return lastRuling(entry, scope, preset, key)?.decision === "allow";
}

/**
 * 给条目追加一条裁决凭据(不改原条目, 返回新条目)。同一三元组末条已是同一裁决 ⇒ 原样返回(重复点击不堆凭据)。
 * @param {object} entry   lock.tools[name](可空)
 * @param {{scope: string, preset: string, decision: "allow"|"deny"|"revoke", key: string|null, via: string, at: string}} ruling
 */
export function appendRuling(entry, ruling) {
	const prev = isPlain(entry) && Array.isArray(entry.rulings) ? entry.rulings : [];
	const rec = { scope: String(ruling?.scope ?? ""), preset: String(ruling?.preset ?? ""), decision: String(ruling?.decision ?? ""), key: ruling?.key ?? null, via: String(ruling?.via ?? ""), at: String(ruling?.at ?? "") };
	const last = lastRuling({ rulings: prev }, rec.scope, rec.preset, rec.key);
	if (last && last.decision === rec.decision) return entry;
	return { ...(isPlain(entry) ? entry : {}), rulings: [...prev, rec] };
}

/** lock 的不可变条目更新: 返回新 lock(不碰入参)。 */
const withEntry = (lock, name, entry) => ({ ...(isPlain(lock) ? lock : {}), tools: { ...(isPlain(lock?.tools) ? lock.tools : {}), [name]: entry } });

/** 配置的不可变名单更新: path 为两段(`k[p]`)或三段(`preset_rules[p].allow`)键路径, 返回新配置(不碰入参)。 */
function withList(cfg, path, list) {
	const c = isPlain(cfg) ? cfg : {};
	if (path.length === 2) {
		const parent = isPlain(c[path[0]]) ? c[path[0]] : {};
		return { ...c, [path[0]]: { ...parent, [path[1]]: list } };
	}
	if (path.length === 3) {
		const rules = isPlain(c[path[0]]) ? c[path[0]] : {};
		const rec = isPlain(rules[path[1]]) ? rules[path[1]] : {};
		return { ...c, [path[0]]: { ...rules, [path[1]]: { ...rec, [path[2]]: list } } };
	}
	throw new Error("withList: 只支持两段或三段键路径");
}

/**
 * 拆分(preset_allow[X] → main_preset_allow[X])时给被一并复制的 pending 件补凭据:
 * 它们此后经 main_preset_allow[X] 对主会话@X 可见, 属放行 —— 凭据 via 记 "split", 键指向 main_preset_allow[X]。
 * 已有现行放行凭据的不重复追加; 非待裁决件不记。返回新 lock(没有要补的 ⇒ 原样返回)。
 */
export function withSplitRulings(cfg, lock, preset, { via = "split", at = new Date().toISOString() } = {}) {
	const X = String(preset ?? "");
	const tools = isPlain(lock?.tools) ? lock.tools : {};
	const key = `main_preset_allow[${X}]`;
	let next = lock;
	for (const n of listAt(cfg, ["preset_allow", X])) {
		if (tools[n]?.state !== "pending" || hasRuling(tools[n], "main", X, key)) continue;
		next = withEntry(next, n, appendRuling(tools[n], { scope: "main", preset: X, decision: "allow", key, via, at }));
	}
	return next;
}

/**
 * 按作用域裁决一件或多件 pending 工具的**规划**(纯计算: 给出下一份配置 / 下一份 lock, 不落盘)。
 *
 * 两个通则(由「该作用域现在可见吗」推出, 调用方用 known ∪ names 算 visibleNow ⇒ 两侧口径一致):
 *   · 放行: 对该作用域已可见的件无动作 ⇒ 整单拒(ruling-unsupported)。
 *   · 禁用: 对该作用域本就不可见的件是**记录型**裁决(只追加凭据, key 为 null, 配置不变);
 *          已可见的件写该作用域的禁用键(或把它从放行键里移除)。
 * 落键矩阵(X = 目标 preset):
 *   主会话 × 名单制 X   放行 ⇒ main_preset_allow[X] += N(严格面在位 ⇒ 写 preset_rules[X].allow);
 *                        X 仍在回落(主会话读的是 preset_allow[X])⇒ 先拆分 main_preset_allow[X] = preset_allow[X]。
 *   主会话 × 负面清单制 X 放行 ⇒ 拒(默认可见, 没有按 preset 放行的键); 禁用 ⇒ main_preset_extra_deny[X] += N(回落中 ⇒ 先物化)。
 *   主会话 × 名单制 X   禁用(件可见时)⇒ 从正面清单移除。
 *   子代 × 任意 X       放行 ⇒ 一律写 preset_extra_allow[X](含名单制 preset, 不写 preset_allow);
 *                        禁用(件可见时)⇒ 在放行键里的移除, 否则写 preset_extra_deny[X]。
 *   被加裁(preset_extra_deny[X] / preset_rules[X].deny)点名的件放行后仍不可见 ⇒ 整单拒(fail-loud, 不写无效键)。
 * 全局范围(无 preset)不在此规划: 走现状通道。
 *
 * @param {object} p
 * @param {object} p.cfg                当前配置
 * @param {object} p.lock               当前 lock(tools[name].state 须为 "pending" 才收)
 * @param {string[]} p.names            工具名
 * @param {"main"|"child"} p.scope      作用域
 * @param {string} p.preset             目标 preset(非空)
 * @param {"allow"|"deny"} p.action     裁决动作
 * @param {"keep-only"|"deny"} p.mainStyle 主会话@X 的制式(调用方用取值链算好)
 * @param {boolean} p.mainAllowFallback  主会话@X 的正面清单是否来自回落(preset_allow[X] 双语义未拆)
 * @param {boolean} p.extraFallback      主会话@X 的角色加裁是否经回落生效(读的是 preset_extra_deny[X])
 * @param {boolean} [p.strictFace]      严格面在位(正面清单取自 preset_rules[X].allow)
 * @param {{main?: Set<string>, child?: Set<string>|null}} [p.visibleNow] 各作用域**现在**的可见集
 * @param {string} [p.via]              凭据来源: "panel" | "script" | "save" | "split"
 * @param {string} [p.at]               凭据时间(ISO)
 * @returns {{ok:true, decision:"allow"|"deny", key:string|null, nextCfg:object, nextLock:object, splitFirst:boolean, materializeFirst:boolean,
 *            placements: {name:string, key:string|null, scope:string, preset:string}[], warnings:string[]}
 *          | {ok:false, reason:"ruling-unsupported"|"not-pending", error:string}}
 */
export function planScopedRuling({ cfg, lock, names, scope, preset, action, mainStyle, mainAllowFallback, extraFallback, strictFace = false, visibleNow = null, via = "panel", at = new Date().toISOString() }) {
	const bad = (error) => ({ ok: false, reason: "ruling-unsupported", error });
	const X = String(preset ?? "").trim();
	const ns = normNames(names);
	if (scope !== "main" && scope !== "child") return bad("作用域必须是 main 或 child");
	if (!X) return bad("按作用域裁决必须指定 preset(全局范围的裁决走现状通道)");
	if (action !== "allow" && action !== "deny") return bad("动作必须是 allow 或 deny");
	if (!ns.length) return { ok: false, reason: "not-pending", error: "没有可裁决的工具名" };
	const tools = isPlain(lock?.tools) ? lock.tools : {};
	const notPending = ns.filter((n) => !isPlain(tools[n]) || tools[n].state !== "pending");
	if (notPending.length) return { ok: false, reason: "not-pending", error: `以下工具不是待裁决(pending)件, 不走作用域裁决: ${notPending.join(", ")}` };

	const c = isPlain(cfg) ? cfg : {};
	const who = `${ROLE_LABEL[scope]}@${X}`;
	const vis = asSet(isPlain(visibleNow) ? visibleNow[scope] : []);
	const rulesDeny = listAt(c, ["preset_rules", X, "deny"]);
	const extraDeny = listAt(c, ["preset_extra_deny", X]);
	const newAllow = listAt(c, ["preset_extra_allow", X]);
	const oldAllow = listAt(c, ["preset_allow", X]);
	let nextCfg = c, nextLock = isPlain(lock) ? lock : {};
	let key = null, splitFirst = false, materializeFirst = false;
	const placements = [], warnings = [];
	const rule = (n, decision, k) => {
		nextLock = withEntry(nextLock, n, appendRuling(nextLock.tools[n], { scope, preset: X, decision, key: k, via, at }));
		placements.push({ name: n, key: k ?? null, scope, preset: X });
	};
	const split = () => {   /* 回落中的 X: 先把主会话正面清单从共用键拆出来(面对主会话不变), 并给一并复制的 pending 件补凭据 */
		splitFirst = true;
		nextCfg = withList(nextCfg, ["main_preset_allow", X], [...listAt(c, ["preset_allow", X])]);
		nextLock = withSplitRulings(c, nextLock, X, { at });
	};

	if (action === "allow") {
		const already = ns.filter((n) => vis.has(n));
		if (already.length) return bad(`${who} 对这些工具已是可见, 无需放行: ${already.join(", ")}`);
		if (scope === "main") {
			if (mainStyle !== "keep-only") return bad(`${who} 走负面清单制: 新工具对主会话默认可见, 没有「按 preset 放行」的键可写`);
			const hard = ns.filter((n) => rulesDeny.includes(n));
			if (hard.length) return bad(`这些工具被 preset_rules.deny 显式禁用(最强者胜), 放行也看不到: ${hard.join(", ")}`);
			const path = strictFace ? ["preset_rules", X, "allow"] : ["main_preset_allow", X];
			key = keyName(path);
			if (!strictFace && mainAllowFallback) split();
			nextCfg = withList(nextCfg, path, union(listAt(nextCfg, path), ns));
		} else {
			const hard = ns.filter((n) => extraDeny.includes(n) || rulesDeny.includes(n));
			if (hard.length) return bad(`这些工具被角色加裁 / preset_rules.deny 点名(豁免权无效), 放行也看不到: ${hard.join(", ")}`);
			key = `preset_extra_allow[${X}]`;
			nextCfg = withList(nextCfg, ["preset_extra_allow", X], union(newAllow, ns));
		}
		for (const n of ns) rule(n, "allow", key);
		return { ok: true, decision: "allow", key, nextCfg, nextLock, splitFirst, materializeFirst, placements, warnings };
	}

	/* ── 禁用 ── */
	const toRecord = ns.filter((n) => !vis.has(n));
	const toHide = ns.filter((n) => vis.has(n));
	const keyOf = new Map(toRecord.map((n) => [n, null]));
	/* 本就不可见的件是记录型: 配置一个字节都不动。不能顺手写出一份「显式空清单 / 空加裁」—— 回落态下那等于
	 * 凭空造出主会话自己的键: 空正面清单 ⇒ 核心件对主会话全灭; 空加裁 ⇒ 共用加裁不再回落 ⇒ 主会话面反而放开。 */
	if (scope === "main") {
		if (toHide.length) {
			const denyPath = ["main_preset_extra_deny", X];
			if (mainStyle === "keep-only") {
				const allowPath = strictFace ? ["preset_rules", X, "allow"] : ["main_preset_allow", X];
				if (!strictFace && mainAllowFallback) split();   /* 回落中的 X: 主会话正面清单还在共用键里 ⇒ 先拆出来再裁, 子代面不变 */
				const list = listAt(nextCfg, allowPath);
				const missing = toHide.filter((n) => !list.includes(n));
				if (missing.length) return bad(`${who} 对这些工具的可见不来自正面清单(硬保护), 不能按作用域禁用: ${missing.join(", ")}`);
				nextCfg = withList(nextCfg, allowPath, list.filter((n) => !toHide.includes(n)));
				key = keyName(allowPath);
			} else {
				if (extraFallback) {   /* 回落中的 X: 角色加裁先物化到主会话自己的键, 再加件(子代面不变) */
					materializeFirst = true;
					nextCfg = withList(nextCfg, denyPath, [...extraDeny]);
				}
				nextCfg = withList(nextCfg, denyPath, union(listAt(nextCfg, denyPath), toHide));
				key = keyName(denyPath);
			}
			for (const n of toHide) keyOf.set(n, key);
		}
	} else {
		const inNew = toHide.filter((n) => newAllow.includes(n));
		const inOld = toHide.filter((n) => !inNew.includes(n) && oldAllow.includes(n));
		const rest = toHide.filter((n) => !inNew.includes(n) && !inOld.includes(n));
		/* 回落态下不得直接改共用键而波及主会话面 —— 先把主会话的那一份独立出来, 再动共用键:
		 *   · 子代清单在共用键 preset_allow[X] 里(主会话仍回落读它) ⇒ 先拆出 main_preset_allow[X](splitFirst);
		 *   · 子代加裁在共用键 preset_extra_deny[X] 里, 且主会话@X 走负面清单制、没有自己的加裁键
		 *     ⇒ 共用键一经写入就会经回落作用到主会话(**哪怕它此刻还不存在**: 判的是写完之后主会话怎么读, 不是现状)
		 *     ⇒ 先把主会话当前有效的加裁物化到 main_preset_extra_deny[X](materializeFirst; 共用键尚不存在时物化出来的是显式空表 = 明确不叠加)。 */
		if (inOld.length && mainAllowFallback) split();
		const mainNoOwnExtra = !Array.isArray(isPlain(c.main_preset_extra_deny) ? c.main_preset_extra_deny[X] : undefined);
		if (rest.length && mainStyle !== "keep-only" && mainNoOwnExtra) {
			materializeFirst = true;
			nextCfg = withList(nextCfg, ["main_preset_extra_deny", X], [...extraDeny]);
		}
		if (inNew.length) nextCfg = withList(nextCfg, ["preset_extra_allow", X], newAllow.filter((n) => !inNew.includes(n)));
		if (inOld.length) nextCfg = withList(nextCfg, ["preset_allow", X], oldAllow.filter((n) => !inOld.includes(n)));
		if (rest.length) nextCfg = withList(nextCfg, ["preset_extra_deny", X], union(extraDeny, rest));
		for (const [group, name] of [[inNew, `preset_extra_allow[${X}]`], [inOld, `preset_allow[${X}]`], [rest, `preset_extra_deny[${X}]`]]) for (const n of group) keyOf.set(n, name);
		key = toHide.length ? (keyOf.get(toHide[0]) ?? null) : null;
	}
	for (const n of ns) rule(n, "deny", keyOf.get(n) ?? null);
	if (!toHide.length) warnings.push(`记录型裁决: 这些工具对${who}本就不可见, 配置不变`);
	return { ok: true, decision: "deny", key, nextCfg, nextLock, splitFirst, materializeFirst, placements, warnings };
}

/** allow 类键的四种落点形态(顺序 = 报告顺序: 存量三处在前, 新键在后)。 */
const ALLOW_KEY_SHAPES = Object.freeze([
	{ map: "preset_allow", label: (p) => `preset_allow[${p}]`, list: (rec) => rec },
	{ map: "main_preset_allow", label: (p) => `main_preset_allow[${p}]`, list: (rec) => rec },
	{ map: "preset_rules", label: (p) => `preset_rules[${p}].allow`, list: (rec) => (isPlain(rec) ? rec.allow : null) },
	{ map: "preset_extra_allow", label: (p) => `preset_extra_allow[${p}]`, list: (rec) => rec },
]);

/**
 * 草稿把哪些 pending 件放进了 allow 类键, 以及每一处有没有现行凭据(宿主 previewPendingBypass 与脚本 pendingHits 的共同内核)。
 * @returns {{ name: string, key: string, scope: "main"|"child"|null, preset: string, isNew: boolean, ruled: boolean, ruling: object|null }[]}
 *   isNew = 该键在现状配置里没有这件(= 本次新放进); ruled = 三元组末条为 allow。
 */
export function pendingPlacements(cur, draft, lock) {
	const tools = isPlain(lock?.tools) ? lock.tools : {};
	const out = [];
	for (const shape of ALLOW_KEY_SHAPES) {
		const m = isPlain(draft?.[shape.map]) ? draft[shape.map] : null;
		if (!m) continue;
		for (const p of Object.keys(m)) {
			if (!p || p.startsWith("_")) continue;
			const list = shape.list(m[p]);
			if (!Array.isArray(list)) continue;
			const old = listAt(cur, shape.map === "preset_rules" ? ["preset_rules", p, "allow"] : [shape.map, p]);
			const key = shape.label(p), sc = allowKeyScope(key);
			for (const n of list) {
				const e = tools[n];
				if (!isPlain(e) || e.state !== "pending") continue;
				const ruling = sc ? lastRuling(e, sc, p, key) : null;
				out.push({ name: n, key, scope: sc, preset: p, isNew: !old.includes(n), ruled: ruling?.decision === "allow", ruling });
			}
		}
	}
	return out;
}

/**
 * pending 件在各作用域的裁决状态(preview_gate / status / plan 的 lock.scoped 共用这一份 ⇒ 同一 lock 必得同一输出)。
 * @param {object} lock
 * @param {{preset?: string, max?: number}} [opts] preset = 焦点 preset(给了 ⇒ 视野 = 全局两个作用域 + 焦点 preset 的两个作用域; 缺省 = 全局 + 各条凭据点名的 preset)
 * @returns {{ total: number, items: { name: string, state: string, rulings: object[], allowedIn: string[], deniedIn: string[], rest: string[] }[], truncated: boolean, max: number }}
 *   allowedIn / deniedIn = "role@preset"(三元组末条为 allow ⇒ allowedIn; 为 deny / revoke ⇒ deniedIn);
 *   rest = 视野内没有现行裁决的作用域: 子代侧 = pending(待裁决); 主会话侧 = visible(名单制下不可见, 由制式决定, 不逐件列入 deniedIn)。
 */
export function scopedRulings(lock, { preset = "", max = PREVIEW_GATE_PENDING_LIST_MAX } = {}) {
	const tools = isPlain(lock?.tools) ? lock.tools : {};
	const focus = String(preset ?? "").trim();
	const cap = Number.isInteger(max) && max >= 0 ? max : PREVIEW_GATE_PENDING_LIST_MAX;
	const view = ["main", "child", ...(focus ? [`main@${focus}`, `child@${focus}`] : [])];
	const items = [];
	let total = 0;
	for (const name of Object.keys(tools).sort()) {
		const e = tools[name];
		if (!isPlain(e) || e.state !== "pending") continue;
		total += 1;
		if (items.length >= cap) continue;
		const rulings = (Array.isArray(e.rulings) ? e.rulings : []).filter(isPlain)
			.filter((r) => !focus || r.preset === focus)
			.map((r) => Object.fromEntries(RULING_FIELDS.map((f) => [f, r[f] ?? null])));
		const eff = new Map();   /* 三元组 → 末条裁决 */
		for (const r of rulings) eff.set(`${r.scope}|${r.preset}|${r.key ?? ""}`, r);
		const allowedIn = [], deniedIn = [], covered = new Set();
		for (const r of eff.values()) {
			const id = r.preset ? `${r.scope}@${r.preset}` : r.scope;
			(r.decision === "allow" ? allowedIn : deniedIn).push(id);
			covered.add(id);
		}
		items.push({ name, state: e.state, rulings, allowedIn: allowedIn.sort(), deniedIn: deniedIn.sort(), rest: view.filter((id) => !covered.has(id)) });
	}
	return { total, items, truncated: total > items.length, max: cap };
}
