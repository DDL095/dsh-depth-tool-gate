/* dtg-prompt-slim — 子代理系统提示去冗余(preset scope 内同名空段遮蔽全局注入)
 *
 * 机制(dsh-system-prompt :248-251 白纸黑字): scoped section/context 同名遮蔽全局段;
 * 空文本段渲染时被过滤(:120/:157)——注入空段=原段在该 preset 的 agent 里完全消失。
 *
 * 遮蔽清单(2026-11-08 provenance 归因, 对子代约 4.6KB 纯冗余):
 * ★ 标「本机定制」的段名在出厂 DSH 闭包里不存在(来源 = 本机插件 / 全局指令),
 *   注册空段无害, 但对 npm 用户不起任何作用; 保留在清单里只为不改本机生产行为。
 *   ui:deliverable-file-references — present/交付规范(子代无 present 工具)
 *   app:web-surface               — Web GUI/HMR 开发上下文(子代不与用户交互)
 *   long-goal-convention          — [本机定制] goal/schedule 通道(子代无此工具, 且与 dtg-shell
 *                                   persona 铁律(8)"不建跨轮目标"直接矛盾)
 *   sibling-dispatch-discipline   — [本机定制] 平级派单纪律(非 lead 面无派单工具)
 *   harness:source                — DSH checkout 开发上下文(子代不动 DSH 本体)
 *   tool:bash-terminal            — [本机定制] shell/pwsh 使用指引(子代面无 shell)
 *   restart-guard-discipline      — [本机定制] dsh_web_restart 重启纪律(子代无此工具)
 *   mcp-resource-servers          — MCP resource 服务器段(子代无 list_mcp_resources)
 *   mcp:research-tools            — MCP server 说明(面内无该 server 工具时纯噪声)
 *   context: skill-scout-hint     — [本机定制] skill 提示(子代理冒烟实测曾分神处理它)
 *   computer-use:dsh-cua          — DSH 0.3.0-rc.2 CUA 转正后 ui-cua 行注册的全局段(~12.4KB/轮;
 *                                   子代面内无 cua_run_code; cua-deep 域未挂本插件不受影响)
 * 保留(子代必需): context:file-reference(有 read 的面用 @ 路径)、approval/sandbox/
 *   working-directory 动态 context、persona/time-context 等行集自带段。
 *
 * 挂载: 随包三个 preset(cordis-router / dtg-shell / cordis-sub) 的 plugins 行(行内引用 = 裸包名子路径 dsh-depth-tool-gate/prompt-slim)。 */
export const name = "dtg-prompt-slim";
export const inject = ["systemPrompt"];

const HIDE_SECTIONS = [
	"ui:deliverable-file-references",
	"app:web-surface",
	"long-goal-convention",        /* 本机定制: 出厂闭包无此段, 对 npm 用户无效 */
	"sibling-dispatch-discipline", /* 本机定制: 出厂闭包无此段, 对 npm 用户无效 */
	"harness:source",
	"tool:bash-terminal",          /* 本机定制: 出厂闭包无此段, 对 npm 用户无效 */
	"restart-guard-discipline",    /* 本机定制: 出厂闭包无此段, 对 npm 用户无效 */
	"mcp-resource-servers",
	"mcp:research-tools",
	"computer-use:dsh-cua",        /* rc.2 新增全局段(provenance_audit 2026-12-14 首启复核) */
];
const HIDE_CONTEXTS = [
	"app:web-surface",
	"harness:source",
	"skill-scout-hint",            /* 本机定制: 出厂闭包无此段, 对 npm 用户无效 */
];

export function apply(ctx) {
	const sp = ctx.get("systemPrompt");
	if (!sp || typeof sp.section !== "function" || typeof sp.context !== "function") {
		console.warn("[dtg-prompt-slim] systemPrompt 服务不可用——跳过(提示冗余保留, 不影响功能)");
		return () => {};
	}
	const disposers = [];
	for (const name of HIDE_SECTIONS) {
		try { disposers.push(sp.section({ name, order: 700, text: "" })); } catch (e) {
			console.warn(`[dtg-prompt-slim] section 遮蔽失败(${name}): ${String((e && e.message) || e)}`);
		}
	}
	for (const name of HIDE_CONTEXTS) {
		try { disposers.push(sp.context({ name, order: 700, text: "" })); } catch (e) {
			console.warn(`[dtg-prompt-slim] context 遮蔽失败(${name}): ${String((e && e.message) || e)}`);
		}
	}
	return () => {
		for (const d of disposers) {
			try { if (d && typeof d === "function") d(); else d?.dispose?.(); } catch { /* noop */ }
		}
	};
}
