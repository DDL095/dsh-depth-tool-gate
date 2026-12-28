# 🚧 dsh-depth-tool-gate

<div align="center">

**Tool-surface governance for DeepSeek Harness — cut every subagent's tools down to what its job needs, and its prompt down to what it must read.**

<p>
  <a href="https://www.npmjs.com/package/dsh-depth-tool-gate"><img src="https://img.shields.io/npm/v/dsh-depth-tool-gate?style=flat-square&color=cb3837" alt="npm version"></a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/license-MIT-10b981?style=flat-square" alt="MIT License"></a>
  <img src="https://img.shields.io/badge/Node-%3E%3D24.9-f59e0b?style=flat-square" alt="Node >= 24.9">
</p>

<p><b>English</b> · <a href="README.zh.md"><b>中文说明</b></a></p>

<img src="./docs/banner.svg" alt="dsh-depth-tool-gate banner" width="920">

</div>

---

**dsh-depth-tool-gate** is a governance plugin for [DeepSeek Harness](https://www.npmjs.com/package/@deepseek-ai/dsh) (DSH). It controls **which tools each agent can see** and **how much instruction text each agent carries** — at the host level, where it cannot be talked out of.

A DSH subagent inherits the main session's entire tool catalog and the full global instruction set, whether it needs them or not. A "read these three papers" worker ends up holding image-generation, plugin-management, system-restart and scheduling tools it will never use — each one carrying a schema that is re-sent on every turn. dsh-depth-tool-gate cuts that down by policy, records what it did, and lets you audit the result.

> **Quick start** — DSH `>=0.2.2-rc.1 <0.5.0-0`, Node ≥ 24.9.0. **Recommended:** in a DSH session that has the `plugin_manager` tool, run `plugin_manager(action="install_bundle", target="dsh-depth-tool-gate")` — one call installs the package into the active profile *and* registers the bundle. Read the `application` field it returns: `applied` = already live; `restart-required` = restart DSH now; anything else = follow its `nextStep`. No `plugin_manager` tool? Use the official CLI `dsh plugin --profile <name> add dsh-depth-tool-gate`, or by hand: `npm i dsh-depth-tool-gate` in the profile directory and **append** `"dsh-depth-tool-gate"` to `dsh.profile.bundles` (append, don't replace), then restart DSH. Open **Settings → 子代理工具面** (the plugin's panel) and ask your agent to call `explain_gate`. Full steps and prerequisites: [Install](#install).
>
> **After a fresh install the plugin governs the main session and subagents alike** — main-session governance is **on** by default (the default config written on first launch carries no `main_gate` key). To stop governing the main session, open the plugin panel, set **主会话治理总开关** to **关** and save. **Upgrading from an earlier version changes nothing**: the plugin never rewrites an existing config, so a config that already carries `main_gate: false` keeps it, and a config without the key behaves as before (main session governed).

**Current version v0.21.0** · 中文说明见 [README.zh.md](README.zh.md) · 中文文档 `docs/*.md`

> ⚠ **npm registry `latest` may lag behind this README** — this README documents the source-repo 0.21.0. If `npm i` / `install_bundle` installs an older version, use the GitHub Release tarball `dsh-depth-tool-gate-0.21.0.tgz` or the source repo for 0.21.0.

---

## The problem, concretely

| | Without a gate | With dsh-depth-tool-gate |
|---|---|---|
| **Tool catalog** | Every subagent inherits the host's full global tool set — measured at 90 tools ≈ 33k tokens of schemas, re-sent every turn (measured on DSH 0.2.2-rc.1) | Each agent sees only what its role needs — the `reader` capability tag resolves to 9 tools, i.e. ≈29k tokens less per turn |
| **New tools appearing** | A DSH upgrade or a newly installed plugin silently widens every subagent's surface | New tool names are held in a **pending gate** and blocked until you rule on them |
| **Prompt budget** | Subagents inherit the full global instruction file (tens of KB) plus injected sections about tools they do not have | Per-role briefs replace the bulk of it (1.8–3.4 KB in the shipped presets), and sections about absent tools are masked out (≈4.4 KB of dead sections dropped, measured with `provenance_audit`) |
| **Wasted capability** | A subagent holds "restart the whole system" or "install software" next to "read a file" | Dangerous and irrelevant tools are denied by name, per role |
| **Auditability** | Whatever the tool surface is, it is invisible | Every decision is written to an append-only JSONL ledger, with a panel that replays it |
| **On-demand minimalism** | A task needs one narrow tool set, so it gets all of them | `dispatch_composed` assembles a temporary minimal surface from capability tags |

---

## How it works

![Gating flow](docs/gating-flow.svg)

![Context governance flow](docs/context-gate-flow.svg)

<sub>中文版：[上下文治理流程](docs/context-gate-flow.zh.svg)</sub>

Everything happens on `agent/created` — the moment the host finishes creating an agent, before it starts working:

1. **Compute** the effective deny set for that agent from the seven policy lists below.
2. **Branch** on depth — a main session (depth 0) and a subagent (depth > 0) read different lists: the main session reads `main_deny` / `main_preset_*`, a subagent reads `baseline_deny` ∪ `pending` with `preset_allow` / `preset_extra_allow` acting as exemption sets.
3. **Apply** the result through the host's `tools.restrict()` API, and inject the per-role brief and the prompt masking.
4. **Log** the decision to the append-only ledger, whether or not anything was cut.

---

## What it actually does

### 1. Deny-list gating (the core)

On `agent/created`, the plugin computes the effective deny list for that agent and applies it through the host's `tools.restrict()` API.

Seven lists, each with its own scope. The subtle one is `preset_allow`, because its effect depends on **which side** it is read from:

| List | Applies to | Meaning |
|---|---|---|
| `baseline_deny` | all subagents (depth > 0) | the floor — tools no worker should have |
| `preset_extra_deny[preset]` | one role | additional denies for that role (also the fallback source of that preset's main-session role denies when `main_preset_extra_deny[preset]` is not set) |
| `preset_allow[preset]` | one role | for a **subagent**: an **exemption list** — these names are removed from the deny floor, everything else still gets denied. When `main_preset_allow[preset]` is not set, the **main session** falls back to reading this same key as keep-only (see below) |
| `preset_extra_allow[preset]` | one role | **subagent-only exemption list**: same effect as `preset_allow[preset]` on the subagent side, never read on the main-session path — use it to exempt a role's subagents without touching that preset's main session |
| `main_deny` | the main session (depth 0) | tools you don't want in your own session either |
| `main_preset_extra_deny[preset]` | a main session opened with that preset | role-specific denies layered on top of `main_deny` |
| `main_preset_allow[preset]` | a main session opened with that preset | **keep-only** for that main session: only the listed tools stay visible |

Order of application for a **subagent**: `baseline_deny` ∪ `pending` → minus (`preset_allow[preset]` ∪ `preset_extra_allow[preset]`) → plus `preset_extra_deny[preset]`.

> ★ **There is no "mounts `role-briefs` ⇒ keep-only" rule.** An earlier version (v0.7.1) did apply `preset_allow[brief]` as a keep-only list from the brief module, but it was **removed in v0.14.5**: it wrote its restriction on the preset *generation* layer (shared by every session under that preset) and read the tool set through a scope-less view, so the router's visible surface collapsed to 6 tools and its main dispatch channel never showed up. The plugin now only injects prompt briefs; **all trimming authority lives in the host side**. A subagent that needs a keep-only surface gets one through `dispatch_composed`, not through a preset list.

For a **main session**: if an allow-list applies it becomes keep-only (and `main_deny` is not layered on); otherwise `main_deny` ∪ `main_preset_extra_deny[preset]` is denied. Note that `main_preset_allow` falls back to the shared `preset_allow[preset]` key when the former is not set — and the shared key is keep-only on the main-session path too. The plugin logs a warning when that fallback happens, so you can spot it in the host log. To exempt only a role's subagents, use `preset_extra_allow[preset]`: it never takes part in that fallback, so the main session is untouched.

A `PROTECTED_MAIN` set (18 core tools: file access, planning, the user-interaction tools…) **can be trimmed, but a save explains and asks for confirmation**: when a revision newly makes one of them invisible to a main session (on the keep-only path `main_preset_allow` just the same), the save lists what will be lost per tool and writes only after confirmation (suggestion, not a hard constraint: open a separate preset to disable official core tools). Once saved the list is executed faithfully with a warning about the consequence (a crippled session), and the audit trail records it as `blockedProtected`. Tool-surface governance executes the user's choice faithfully and reports the outcome; it does not make "slip protection" decisions on the user's behalf (the user explicitly requires that every tool stay disable-able per preset).

**Timing:** configuration is hot-read, but a change applies only to agents **created or resumed** after it — running sessions keep the surface they were born with.

**First run:** the gate seeds itself from the tools already present at install time and marks them `seen`, so the *new-tool gate* does not block anything on day one (your configured deny lists still apply, of course). Only tools that appear *later* (a DSH upgrade, a newly installed plugin) enter `pending`. If the pending list is empty right after installation, that is the expected state, not a broken gate.

### 2. The new-tool gate (lock)

Any tool name the runtime has never seen before is recorded as `pending`. With `autoDenyNew` on (the default), pending names are denied to subagents until you rule on them.

```
pending  →  denied to subagents, waiting for a ruling
seen     →  already ruled (allowed or denied), stays as-is
forced   →  registered by a preset, so restrict() cannot reach it — shown greyed out
```

Stale entries are **never cleaned up**: if a plugin you disabled comes back, the gate remembers and it takes effect again.

**Ruling by scope.** A pending tool can be allowed or denied for exactly one *layer × scope* cell — main session or subagent × global or one preset. You pick the cell; the plugin decides which list key receives it (a main session with a keep-only preset writes `main_preset_allow[preset]`, splitting that preset first if it is still on the fallback; a subagent × preset allow always writes `preset_extra_allow[preset]`). The ruling lands in the config lists — still the single source of truth — and the lock entry only gains a receipt (`rulings`). Apart from the chosen cell, every role's surface stays item-for-item identical (recomputed before writing; anything else is rejected). Channels: the panel's「⚖ 按作用域裁决」control, or `scripts/config-revise.mjs rule` (`--tool`, `--action allow|deny`, `--scope main|child`, `--preset`, plus `--auth` and `--session`). Details: [docs/config-revision-guide.md](docs/config-revision-guide.md) §6.

### 3. Preset access control

You can forbid a preset from being used as a subagent. The child is still spawned (the block happens after creation, so a slot is briefly consumed), then restricted to a minimal reporting surface (`note_search`, `send_message`); the event is recorded in the ledger as `preset-denied`. This fails **closed**: if the restriction cannot be applied, the child gets *no* tools rather than all of them.

> Known limitations: the block happens after the child is created, so the spawn still consumes a slot (entry-point validation is a planned improvement); and hiding is limited to the `list_agent_presets` tool — the host's own preset list in the UI still shows the preset.

> Note the name collision: `preset_deny` is about **presets**, while `preset_allow` / `preset_extra_deny` are about **tools**. Putting a preset id into a tool list does not disable the preset.

### 4. On-demand minimal surfaces (`dispatch_composed`)

Instead of picking a preset, you can assemble a surface from capability tags:

```js
dispatch_composed({
  prompt: "Extract the key findings from these papers and write them to findings.md",
  capabilities: ["literature"],       // union of tag allow-lists
  tools: ["write"],                     // extra names, merged in
  description: "literature digest ×1"
})
```

The child is created with the `capabilities`/`tools` union applied as a filter on inherited tools; unknown tool names are omitted from the union. This is not a sandbox: own-layer tools are not subject to `restrict` (composed children have a separate `ownAllow` guard), an assembly failure fails closed to a minimal surface, and a follow-up keeps the same allow list only for 60 seconds after dispatch. Critical permissions still need host approval, baseline lists and context governance. A non-empty `capabilities` object in the config **replaces** the built-in tag table wholesale. A tag whose allow-list contains `dispatch_composed` additionally lets the child spawn one more generation; the built-in `reader-lead` and `literature-lead` tags do. There is no `-lead` suffix parser — "lead" is simply a property of the tag's tool list.

**Parallel dispatch.** Pass `tasks[]` to spawn several independent children at once — each with its own prompt and its own surface, none waiting on the others:

```js
dispatch_composed({
  tasks: [
    { prompt: "Read paper A and summarise its findings", capabilities: ["reader"], description: "paper A" },
    { prompt: "Read paper B and summarise its findings", capabilities: ["reader"], description: "paper B" },
    { prompt: "Extract every DOI from the bibliography", capabilities: ["literature"], description: "DOIs" },
  ]
})
```

**Async by default.** The call returns the children's ids immediately; each child's result arrives later as a message from the host — the same shape as the host's own `subagent` tool. Pass `wait: true` when you need the results in hand before continuing (that blocks until all of them finish; `count` is the number you requested, and a child that failed to spawn comes back as a `{label, error}` item with `ok: false` — it is never dropped).

**A resumed child keeps its surface — within a limit.** Sending a follow-up to a child that already finished re-materialises it; while its pre-mounted allow-list is still valid (60 s from dispatch, not renewed when claimed) the gate re-applies the *same* allow-list rather than falling back to the generic deny list. After that window the re-materialised child is cut by the regular deny list instead, so its surface may differ.

The complete rules — validation, assembly, the two receipt shapes, ledger fields, custom tags and MCP — live in one place: **[docs/composed-dispatch.md](docs/composed-dispatch.md)**.

### 5. Per-role instruction briefs (`role-briefs`)

Instead of loading the whole global instruction file into every subagent, each role gets a compact brief: a shared `_common.md` plus a role-specific file, injected as a system-prompt section (so it can be attributed byte-precisely by `provenance_audit`). Budget target: ≤3 KB per child. A missing brief degrades in steps: if only the role file is missing, the shared `_common.md` section is still injected and a warning plus a `role-brief-missing` ledger event (`reason: role-missing`) is recorded; only when both files are missing does that agent run with no brief at all.

### 6. Prompt-section masking (`prompt-slim`)

A preset can mask named global system-prompt sections by registering same-named empty sections — the host's scoped-shadow mechanism then drops them entirely for that preset. A child that has no scheduling tools does not need the scheduling instructions.

### 7. The panel (11 tabs)

Settings → **子代理工具面** (the plugin's panel; its tab names are Chinese). A **version badge** sits at the right of the panel title (since v0.16.8): it shows both the client version (the panel UI) and the host version (the trimming/gate/ledger code actually running); a "host pending restart" flag is raised only when host-side code is stale (`code_stale` fingerprint: on-disk code newer than the running copy) or a required host capability bit (`client_apis`) is missing — two orthogonal conditions, see docs/release-state-machine.md §4; the version numbers are display-only and never decide it. Editing `client.js` takes effect on a browser refresh; host-side code changes (the fingerprint moves) are what call for a DSH restart.

| Tab | What it does |
|---|---|
| 🏠 插件总览 / Plugin overview | **Read-only**: a static table of capability surface → which key / file to change → which spec governs it → when it takes effect (the same wording as this section); the「复制修订委托提示词」button at the top copies a self-contained revision-delegation prompt to the clipboard (paste it into a new session; the procedure is in [docs/config-revision-guide.md](docs/config-revision-guide.md); the template's flow has `plan --draft-out` write the draft to a file and `preview_gate` read it back through `draftPath`) |
| 📋 全局工具面 / Global tool surface | Three top-level zones: **disabled list (subagent deny)** / **disabled list (main-session deny)** / **🟢 runtime tool surface (common tools + not-yet-ruled-on)** — since v0.16.11 the last two are merged into ONE resident zone (common-tools subsection with per-tool purpose + both checkboxes on top; not-yet-ruled-on subsection with source filter, per-tool explainer, batch prompt below). Un-denying a tool lands it back in this always-visible zone; checking it moves it to the disabled list above — every tool's in/out is traceable, nothing vanishes. Each disabled layer owns its own zone (fallback group collects only that layer's entries ⇒ no double render); a summary line breaks the overlap into "denied in both N / subagent only N / main-session only N". Also holds the bulk `main_deny` editor |
| 🧭 主会话与访问 / Main session & access | Which presets may be dispatched at all; plus per-role denies for main sessions. Both are top-level collapsible zones, each with its **effective-logic explainer**. Since v0.16.11 the per-role zone also has a **per-tool checkbox editor for `main_preset_allow`** (keep-only positive list: check = keep the tool; enable seeds from the current effective face (or restores your last selection); disable remembers your choice then deletes the key back to fallback; a clear-to-empty option lets you check only the few tools you want; warns that unchecked tools are all trimmed incl. core, and an empty list `[]` trims everything). The raw-JSON editor remains as an advanced fallback. v0.16.11 also fixed the `splitAllow` client wiring (the split button used to throw "unknown op") |
| 👥 子代理按角色 / Subagents by role | The final deny surface per role, and the raw list editors. A「⚠跨层」badge marks edits that also change the same-named main session — to exempt only the role's subagents, write `preset_extra_allow[preset]` (pending tools go through「⚖ 按作用域裁决」, which lands in that same key) |
| 🧪 能力标签 / Capability tags | The tag → allow-list table used by `dispatch_composed`. The **default tag table ships with the plugin** (so anyone who installs it has the tags, no manual setup); the decision-surface catalogue is **generated automatically and written to disk** (re-generated on refresh ⇒ hot), and it is injected only into decision-surface roles |
| 📝 工具说明 / Tool annotations | The per-tool purpose ledger: how many annotations are on file, how many pass the quality gate, and the queue of tools still needing one — editable in place |
| 📊 调用频率 / Call frequency | Per-tool and per-preset call counts, plus the most recent 40 sessions (per-session breakdown; older sessions drop out of the list) |
| 📜 裁剪台账 / Audit ledger | One row per agent creation, plus red rows for governance events (lock corruption, config corruption, gate errors, missing briefs) |
| 🚦 闸门与发现 / Gate & discovery | Pending rulings (four actions per tool), a per-item reason for every stale list entry, and a「⚖ 按作用域裁决」section that allows / denies a pending tool for one layer × scope (allows ask for confirmation; the config list is written and the lock entry gains a receipt; ruled tools show a「⚖ 已裁决」badge) |
| 🔍 生效面预览 / Effective-face preview | Read-only observation (no checkboxes): pick a preset and see, after all governance logic on the saved config, each tool's final state √ visible / × trimmed, in two columns — main session (hand-opened depth0 with that preset) and child session (dispatched subagent). Hover √/× for the reason. The header shows "visible N / registered M", and tools allowed through a scoped ruling carry a「⚖ 已裁决」badge. Backed by host `previewFace`, a pure read-only simulation reusing the enforcement functions |
| ✏️ 文案覆盖 / Tool text overrides | **Read-only** (no inputs, no buttons): lists the tools whose description text is overridden via config key `tool_text_override` — which fields are overridden, the replaced text's original → new UTF-8 byte counts, and the whole tool schema's before → after bytes; each row expands to the original / overridden text and its `_note`. The header shows the assembly-wrap state, how many assemblies went through the wrapper (and how many actually rewrote text), and how many live agents carry an override table; config problems are listed as warnings. Only the description text sent to the model is replaced — never structural fields — and it applies only to agents created afterwards. Edits are made by the agent following `docs/tool-text-override.md` |

### 8. Read-only diagnosis (`explain_gate`)

`explain_gate` is a **tool that agents call inside a DSH session** — it is not a shell command. It explains the *current* agent's surface and the reason for every cut, without changing anything:

```
[explain_gate] 可见 99/116 | 裁 17 件
  按归因汇总:
    · main_deny(主会话显式名单) — 17 件
  逐件明细:
  ✂ generate_image — main_deny(主会话显式名单)
  ✂ mcp__codex__codex — main_deny(主会话显式名单)
```

The output has two layers: a **per-reason summary** (counts are never truncated — that is the complete answer to "what am I missing") and then the **per-tool detail** (up to 200 lines; if more remain it says so explicitly, rather than showing a short list under a larger count).

(Each line names the list responsible for the cut. The reasons are mutually exclusive per scope: a **main session** can report `main_deny`, a **subagent** reports `baseline_deny` / `preset_extra_deny` / `preset_allow 豁免集外` / `lock pending`. A cut made by the **host or another plugin** — not by dtg — is reported as `host-restrict` (e.g. `dsh-timeline` masks `todo_write` to make room for `timeline_*`). Ask the agent in your session to run it, or call it from a tool-use turn. The counts above are illustrative; they depend on your own lists.)

### 9. Per-tool purpose annotations (`describe_tools`)

Every governed tool gets a **one-line statement of what it is for**, maintained automatically as tools are discovered:

| Stage | Rule |
|---|---|
| **Discovered → annotated** | When a tool is first seen by the runtime (the same point the gate sees it), its `definition.description` is reduced to its first sentence → an annotation exists immediately |
| **Stored in full** | The ledger keeps the **complete** description, not a truncated one. A short summary is derived only for the panel's list view and is never written back |
| **Manual wins** | A note you write in the panel is never overwritten by the automatic pass; clearing it falls back to automatic |
| **Quality gate** | Non-empty · ≥12 bytes · **information gain over the tool name** (the note must contain a real word besides the tool's own name). Failing tools land in a *needs annotation* queue |
| **Model-side lookup** | `describe_tools` returns the **full** note on demand — `names` to ask about specific tools, `keyword` to find tools by what they do, neither to list the whole ledger (each row is labelled visible = whether it is in your current tool face). It does **not** go into the system prompt, so it costs nothing when unused |

> **Why the full description is kept.** Truncating a tool's description to a name-matching token destroys exactly the dimension that distinguishes tools — measured on the real session: 93 of 98 tools truncated, 31,297 bytes lost, and what was lost was the differentiating half of each note. A short note does not just save tokens; it suppresses tool availability and assignment precision.

The ledger is **whole-registry** ("visible" is only a label), so a decision-facing agent can look up the notes of tools outside its own surface.

### 10. The capability catalogue (a decision face does not need schemas)

A router needs to know **which capabilities it can dispatch and what each one does** — not dozens of tool schemas. The plugin therefore maintains a compact catalogue (`profiles/<profile>/capability-catalog.txt`). With the built-in tag table it reads:

```
# 能力标签目录(部署期静态; 组装面 = 标签并集, 单件可作补丁)
# 组装 = dispatch_composed(capabilities=[标签]); 标签即整面, 不用写工具名
- literature(8 件): 文献检索面(出厂部分: web 检索 + 网页抓取 + 文件读; 学术库 MCP 需在 config.capabilities 自行接入)
- reader(9 件): 网页与文件轻读(只读面, 不写不派)
- reader-lead(10 件): 轻读面 + 可再派一级(带队长)
- literature-lead(9 件): 文献检索面(出厂部分, 学术库 MCP 需自行接入) + 可再派一级(带队长)
- docs(11 件): 文档作业最小面: 读写编辑 + 检索 + shell(含 draw.io 导出) + 看图自检
```

Measured once on the author's machine with a customised nine-tag table: the main session carried **87,947 bytes** of tool definitions (40,811 descriptions + 47,136 parameters); the router face carried **21,029 bytes** and knew only 19 tool *names* — nothing about what those tools did. That catalogue covered the same ground in **753 bytes**; the built-in one above is smaller still.

It is regenerated when the plugin loads and after every panel save, and injected into decision-facing role briefs (the injection whitelist currently covers **only `cordis-router`**), because switching surfaces mid-session loses more than it saves (measured cache hit rate: 86.3%; break-even is ~16 turns, while the catalogue is re-sent a median of 4 times per session).

### 11. The context gate (`section:` / `context:` / own-layer tools, v0.17.0)

Beyond tools, three other kinds of content ride along on **every request of every agent**, and `tools.restrict` could not reach any of them. From v0.17.0 the same deny lists govern them:

| What | Example | How to write it in a list | What happens |
|---|---|---|---|
| Static system-prompt section | `computer-use:dsh-cua` (12,782 bytes per request) | `section:computer-use:dsh-cua` | Rewritten into the **retired form**: in a new session the whole section never appears; in an existing session one retirement notice is appended (170 bytes, measured in the sandbox) |
| Dynamic context (re-rendered every step) | `skill-supply-update-notice` | `context:skill-supply-update-notice` | Filtered out; entries marked `required` are kept and reported |
| Agent own-layer tool | `cua_run_code` (registered in the agent's own scope; `restrict` exempts it and throws if you name it) | just the tool name `cua_run_code` | Its definition is no longer sent to the model, and calling it is denied by the guard |

- **No new config keys**: prefixed entries go into the existing five lists (`main_deny` for the main session, `baseline_deny` for all subagents, `*_extra_deny` / `preset_rules.deny` per role). The panel's「全局工具面 → 上下文治理」section lists the sections / contexts / own-layer tools observed at runtime, sorted by bytes, with a main-session and a subagent checkbox each. **v0.18.0 — per role, like tools:** the two role pages (「子代理按角色」 for subagent roles, 「主会话与访问」 for main-session roles) each get a「上下文治理(本角色)」table with the same tick semantics as the tool tables — a tick writes that role's existing lists (`preset_extra_deny` / `preset_allow` / `preset_rules.deny` on the subagent side; `main_preset_extra_deny` on the main-session side, and only `preset_rules.deny` when that role uses a keep-only list), and the global section marks each row with「角色例外」(the roles whose final state differs from the global one). The host derives the context rule from the whole deny list of the role and changes in only five places: (1) a hand-written non-array value in a role list used to make the subagent gate throw and fall open (the whole baseline was skipped, with one `gate-error` audit event) and is now treated as an empty list; (2) saving now keeps an explicit empty `main_preset_extra_deny[role] = []` (it used to be dropped, so the host fell back to the shared list and a just-removed entry came back) — an empty `main_preset_allow` is still dropped, and the panel treats it by its **post-save meaning, "not configured"** (a cleared draft gets its own warning; a hand-written `[]` at runtime is enforced as "cut everything"); (3) a keep-only list that is empty, or whose tools are all unregistered, used to trim **nothing** (the whole inherited layer stayed visible = fail-open, the opposite of "the list is everything"); it is now restricted as usual (the restrictable set is cut entirely, same as the composed surface; probe W6); (4) `deny` / `exempt` set to `null` in `preset_rules[role]` now mean "not given" both at runtime and on save (they used to be invalid at runtime and silently fixed by the next save); (5) the exempt-set subtraction compares by the host bare-name convention (a hand-written `section:x ` with trailing space used to be ignored, so the exemption never applied while the panel showed it as exempt) — and a keep-only list that cuts everything now warns and audits `keep-only-empty` (it used to cut nothing, silently). One deliberate guard, applied the same way in the role tables and the tools table: while the same-named main-session role has no explicit keep-only list, `preset_allow[role]` doubles as its keep-only list, so a tick that would create or empty that key asks for confirmation first (the message spells out what flips; **group toggles judge the whole-group effect**, not member by member), a tick that only adds/removes a bare tool name inside the key carries a「⚠跨层」badge and runs, ticks that only touch prefixed entries do neither (the main session ignores those), and a tick whose extra deny reaches the same-named main-session role through fallback carries「⚠跨层」too with the destination spelled out. Operations that would silently change the other layer are locked and explained as well (an explicit-deny channel shared by both layers is annotated on every row); on a host older than 0.18.0, removing the last role-specific deny while a non-empty shared list exists is locked too, because that host drops the empty key on save. Every row shows the same state the host enforces — verified by a differential probe that runs the panel and the real host module side by side on 12 fixtures (see `docs/context-adjudication-guide.md`).
- **v0.18.1 — fold, group, ask, copy (panel only, host unchanged):** the context-governance block on both role pages is now a collapsible section (collapsed by default; the title always shows the counts); inside the global section and the role pages, the four tables (sections / dynamic contexts / own-layer tools / protected set) each fold independently and share their state across pages. Rows are grouped by the **colon prefix** of the name (`tool:`, `mcp:`, `ui:`, `harness:` …, no-prefix entries last). The prefix is a **semantic category, not the injector** — the panel says so and never guesses the source. Every row has 🔍, every group and every table has 🤖 (≤ 8 per batch, byte top-8 for a table; rows the host would never cut are left out of batch prompts). A click generates a self-contained **adjudication prompt** — the panel's known facts (bytes, observations, first/last seen, agents, the current state on both layers or for this role and why, coupling flags), the verdict channel (`baseline_deny|main_deny|both|keep` globally, `deny|keep` per role) and where to tick afterwards — and **copies it to the clipboard immediately** (the popup still shows it; if the clipboard is unavailable the popup is selected for Ctrl+C). Hard rules in the prompt: do not paraphrase a section whose text was not read, name+bytes-only advice is capped at confidence 0.4 and marked as inference in the machine-readable `VERDICT … | 依据:` slot, `need-info` when provenance is unavailable. All tool-side 🔍 / 🤖 buttons copy the same way. Spec and the one review round: `docs/context-adjudication-guide.md`.
- **v0.18.6 — subagent-side attribution misjudgement fixed:** the reason slot "not in the role exemption set" (formerly "not in the positive list") fired on **every** invisible tool and sat **ahead of** the `host-restrict` fallback ⇒ tools cut by the host (not by dtg) were always reported as dtg's doing. Measured in production (a real cua-deep role session): `timeline_tree/tasks/pull/read/reply` were invisible with that reason, yet **none** of dtg's four lists (baseline_deny / preset_extra_deny / pending / preset_rules.deny) cuts them — the host's `dsh-timeline` does (`tools.restrict({ deny: planningTools })`, to make room for `timeline_*`). The slot now fires only for what **dtg itself cut** (inside `dtgOwnCut`); anything else falls through to `host-restrict`. Wording corrected too: on the subagent side `preset_allow` is an **exemption** (a subtraction in `deny = (base ∪ pending ∪ extra) ∖ allow`), not a positive list ⇒ "positive list" → "exemption set". New probe `scripts/probe-subagent-attr.mjs` (18/0: static judgement + mutation channel + five scenarios evaluated against the real host source); the existing `probe-explain-preset-attr.mjs` (which extracts the chain from the real host source) adapts to the new judgement and gains a reverse assertion (13/0). Host change = the attribution chain and its wording only, **no enforcement change**; client = version constant only.
- **v0.18.4 — `explain_gate` gains the `host-restrict` reason:** a tool that this host has registered but that is invisible in the current session used to be reported as `dtg-unknown` (= a missing reason, treated as a defect signal); it is now reported as `host-restrict(宿主/上游插件裁剪·非 dtg 通道)` — that cut came from the host or another plugin, not from dtg. Measured in production: `todo_write` is masked by the host's `dsh-timeline` (`tools.restrict({ deny: ['todo_write'] })`) to make room for `timeline_*`. **v0.18.5 corrected the judgement**: the first cut read the host's *global* view (`view(undefined).knownNames`), but `todo_write` is registered on an **ancestor scope layer** (the host's `tool-todo` is a preset-level plugin), so the global view never contains it and the reason never fired — the production canary was red. The judgement is now *"not cut by dtg"*: the plugin recomputes the set dtg itself cuts (`dtgOwnCut`, per enforcement branch) and reports `host-restrict` only for what is **outside** that set yet still invisible; two further口径 fixes came with it (the role-extra deny now follows the host's fallback, and keep-only mode no longer reports `main_deny`, which does not apply there). New probe `scripts/probe-host-restrict-scope.mjs` (real ToolsService, the production ancestor-scope topology, plus a mutation channel that must turn red). Host change = the attribution chain only, no enforcement change; client = version constant only.
- **v0.18.2 — `docs` tag, adjudication guide, governance flow diagram:** (1) a new built-in capability tag `docs` — the minimal surface for a documentation subagent: `read` / `write` / `edit` + `glob` / `grep` + `shell` (so draw.io CLI export works) + `read_image` to self-check the exported image, plus `working_directory`, `todo_write`, `describe_tools`, `explain_gate`; **no dispatch right**. ⚠ The face includes `shell` (can run arbitrary commands) and `write` / `edit` (can write any path) — **it is not a read-only face**; keep-only only trims *which tools are visible*, it provides no execution boundary. Also: **the allowed count is not the visible count**, and they are not a subset relation — a listed tool with no definition on this host is **dropped** (the composed log says "弃(面外)"), while a tool registered in the agent's own layer (e.g. `cua_run_code`) is **not on the list yet cannot be trimmed**, so it leaks into the face. Measured in production (10 allowed): 10 visible = 9 listed + 1 own-layer leak; the listed `todo_write` is not visible because this host has no definition for it. It is a plain entry in the built-in table: a config that already defines `capabilities` replaces that table wholesale and must add `docs` itself. (2) `docs/context-adjudication-guide.md` — what an agent does with the adjudication prompt the panel has just copied: the seven-step loop (read the prompt → `provenance_audit` → find and read the injected source text → the four questions → a `VERDICT` line in its four slots, per item → back to the panel / the list channel → **write only after the user confirms** → verify with `explain_gate`). **The agent proposes; it never edits the runtime config on its own.** (3) `docs/context-gate-flow(.zh).svg` — the context-governance flow (three kinds of governed objects → list channels → enforcement → the panel's read-and-copy loop → observation and verification), with draw.io sources and PNG exports. (4) Roadmap revised: starting-line statement, R9 marked with its verified scope, new R18 (minimal-division subagent). A new Q9 was added to [agent-faq](docs/agent-faq.md) (how context governance is governed). Host change = two constant tables only (tag table + purpose table), no enforcement change; client = version constant only.
- Where the names come from: `provenance_audit` (section and context names with byte counts) or the panel list; `explain_gate` reports the rule **actually in effect** for the current agent plus the disposition of the most recent assembly.
- **v0.17.0 ships with no context or own-layer rules at all** — the model-visible payload right after upgrading is byte-for-byte identical to 0.16.15 (verified by running the committed previous version and this one through the same scenario: identical full-text hashes for the system prompt and the tool definitions); you opt in per item.
- **The byte savings land on newly created agents / sessions** (subagents are always new, which is the main use case): for an existing session that already committed the section, the original text stays in the history and the retirement only revokes its effect — the bytes actually drop after the next compaction rebuild.
- Guard rails: the core protected set (`harness:identity` / `deployment:persona-*` / `working-directory:current` / `approval:policy` / `sandbox:policy` / `subagent:identity`) can never be cut by any list (the panel refuses to save, and it is audited); `mcp__` tools keep using their existing channel; rules apply to agents **created or resumed afterwards** (an existing session picks them up on its next resume).
- Own-layer tool gating works by wrapping the host's `ToolsService.prototype.definitions` (it only affects the definitions sent to the model, never the execution path). That is a patch on an official service, so a startup self-check must pass — otherwise the plugin **degrades** (DEGRADED file + fatal audit event + a banner in the panel; section/context filtering is unaffected) instead of failing silently. If the wrap is held by **another live instance** of the plugin (two instances loaded at once), this instance **yields** instead of fighting for it: one warn-level audit event (`context-gate-held`, deduplicated), no DEGRADED file, and the panel says so (`wrapKind: "held"` — the other instance owns the hiding; calls are still denied by the guard; the wrap is taken over as soon as the other instance unloads).
- **Known, not yet verified — read before relying on it:** the retirement of a section for *real* subagents (depth > 0) is covered by source-level probes plus a real-host main-session run in the sandbox, not by a real subagent run yet; running alongside `prompt-slim`, the compaction-rebuild path, and prompt-cache behaviour have not been measured. Disabling and re-enabling the plugin without a process restart: **tool trimming (restrict / guard)** lives on the agent scope, so a reload neither affects nor re-attaches it — already-running agents are only re-governed at their next `agent/created` (existing behaviour); **context rules** (section retirement / own-layer rules / supplement exemption) are recomputed by the new instance from the recorded original inputs (ledger `context-rule-regate`, reload self-heal; it does not read new config); the normal production path, a process restart, re-materialises sessions and is not affected. And a retirement is a **soft withdrawal**: a statement the model is asked to honour, on top of a hard removal of the section for sessions that have not committed it yet — it is not a hard deletion of text that an existing history already contains.

---

## Install

**Recommended — let the host do it.** In any DSH session that has the `plugin_manager` tool:

```
plugin_manager(action="install_bundle", target="dsh-depth-tool-gate")
```

`install_bundle` installs the package into the active profile **and** registers the bundle, in one step. Read the `application` field of the result before doing anything else:

| `application` | Meaning | Your next step |
|---|---|---|
| `applied` | installed, registered, and already live | none — no restart needed |
| `restart-required` | saved, but not live yet (`restartReason` says why) | restart DSH, then verify |
| `failed` | nothing changed (`error.code` plus a `nextStep`) | follow `nextStep`; `already-installed` means the package is there — to reload it after an in-place change, call `set_plugin` with `enabled: true` on its entry from `list_plugins` |
| `cancelled` | the installation was cancelled and its files restored | nothing changed; retry |
| `overridden` | saved, but a higher-priority layer (such as the agent preset) overrides it | it is not in effect — tell the user |

**Without `plugin_manager`**, use the official CLI: `dsh plugin --profile <name> add dsh-depth-tool-gate`.

**By hand (last resort).** Four steps:

**Step 1 — add the package to your DSH profile** (run this in your DSH profile directory, e.g. `~/.dsh/profiles/web`, so the dependency lands in that profile's `package.json`):

```bash
cd ~/.dsh/profiles/web        # your profile dir
npm i dsh-depth-tool-gate
```

**Step 2 — register the bundle.** Edit the *same* profile `package.json`: add `"dsh-depth-tool-gate"` to the **end of the existing `dsh.profile.bundles` array** — append, don't replace. Keep the entries you already have: the array is replaced wholesale if you paste a shorter list over it.

```jsonc
{
  "dependencies": {
    "dsh-depth-tool-gate": "^0.21.0"
  },
  "dsh": {
    "profile": {
      "bundles": [
        "@deepseek-ai/dsh-base",
        "@deepseek-ai/dsh-web-app",
        "dsh-depth-tool-gate"        // ← append, don't replace the list
      ]
    }
  }
}
```

**Step 3 — restart DSH** (a by-hand edit is not live until the host starts again), then open **Settings → 子代理工具面** (the plugin's panel; its tab names are Chinese). If that panel is missing, the bundle did not load — check that the package is installed in *this* profile and that the name is spelled exactly `dsh-depth-tool-gate`.

**Step 4 — verify.** Ask your agent to call `explain_gate`; it should report a visible count and the tools it cut, with a reason for each.

**First launch vs. upgrade.** A fresh install starts with main-session governance **on**: the default config the plugin writes on first launch carries no `main_gate` key (a config file means the main session is governed). To stop governing the main session, open the plugin panel, set **主会话治理总开关** to **关** and save. An upgraded profile is left as it is — the new default only affects fresh installs; the plugin never rewrites an existing config, and a config without the `main_gate` key behaves as before (main session governed).

### Install it with an agent (copy-paste prompt)

If you would rather let an agent do the whole thing, paste this prompt into any DSH session. It goes through `plugin_manager` when the session has it and falls back to the CLI — then to the by-hand steps — only when it does not. It stops before any restart so you can see what changed:

```
Install the DSH plugin "dsh-depth-tool-gate" for me.

Do exactly this, and nothing else:
1. If you have the plugin_manager tool, call
   plugin_manager(action="install_bundle", target="dsh-depth-tool-gate")
   and report the `application` field verbatim, then stop. "applied" means it
   is live. "restart-required" means I will restart DSH myself. Anything else:
   tell me the nextStep and stop.
2. Without plugin_manager, determine my active DSH profile (the profile whose
   package.json contains dsh.profile.bundles; do not assume ~/.dsh/profiles/web)
   and use the official CLI:
   dsh plugin --profile <my profile> add dsh-depth-tool-gate
3. Only if that CLI is unavailable too: in my active profile directory run
   `npm i dsh-depth-tool-gate`, then add "dsh-depth-tool-gate" to the END of the
   existing dsh.profile.bundles array in that profile's package.json. Keep every
   entry that is already there — append, never replace the list. Show me the
   diff of package.json and stop.

Do NOT restart DSH yourself — I will do that. Do NOT edit any other file.
Once it is live, I will ask you to call explain_gate to verify.
```

> **Why the "append, don't replace" wording matters.** `dsh.profile.bundles` is replaced
> wholesale if a shorter list is pasted over it — the profile then loads without
> `@deepseek-ai/dsh-base` and the harness comes up broken. This is the single
> most common way a profile install goes wrong.

### Requirements

- **DSH `>=0.2.2-rc.1 <0.5.0-0`** — the plugin relies on four host-internal behaviours: `tools.restrict()` / `tools.view()` exist and fail loudly on unknown names (on host shapes since 0.2.3-alpha.3 the native `tools.view()` is gone — the plugin installs an equivalent compat view at startup with the same semantics; see [docs/compatibility.md](docs/compatibility.md)), `view()` takes a scope key, the "own" layer is exempt from restrictions, and restrictions compose as an intersection. It also uses `createScope()` from `@deepseek-ai/dsh-scope`, passing only the context and key (its third `options` argument is not used).
- **Version gate (`engines.dsh`)** — the manifest declares `"dsh": ">=0.2.2-rc.1 <0.5.0-0"` (upper bound widened in v0.21.0; previously `<0.4.0-0` from v0.20.2; originally `<0.3.0-0` since the first release after 0.16.15): DSH upgrades within the 0.3.x and 0.4.x lines pass the host compatibility gate (0.3.0-rc.1 and 0.4.0-rc.1 production-tested); crossing into 0.5.x is blocked fail-loud at install/boot until the plugin is re-verified and re-released (or an exact-version exemption is granted). Gate semantics, compatibility matrix and upgrade discipline: [docs/compatibility.md](docs/compatibility.md).
- **Node ≥ 24.9.0** (matches the host).
- Peer packages are provided by the host: `@deepseek-ai/dsh-scope`, `@deepseek-ai/dsh-typert-protocol`. They are declared as optional peer dependencies, and **since v0.14.0 the plugin resolves them at runtime instead of importing them statically** — it asks the host for its own copy via `profileContext.installAnchor`, so the plugin and the host share one instance (two instances would give `dsh-scope` two different scope tags and silently break `tools.restrict()`). Nothing to install by hand. If the host cannot be reached, the plugin refuses to pretend it governs: it logs `peer-missing`, marks the panel degraded with the reason, and records it in the audit ledger.

---

## Configuration

`$DSH_HOME/profiles/<profile>/depth-tool-gate.config.json` — hot-read, and rewritten by the panel.

The file itself must be **strict JSON** (no comments, no `…` placeholders). The block below is annotated for reading only; the panel writes a valid file for you:

```jsonc
{
  "enabled": true,
  "autoDenyNew": true,                // block tool names that appear later, until ruled on
  "baseline_deny": ["tool_name", "section:computer-use:dsh-cua"],  // the floor for all subagents; a section:/context: prefix cuts a prompt section / context (see §11)
  "preset_allow": { "my-role": ["tool_name"] },        // exemption from the floor, per role
  "preset_extra_allow": { "my-role": ["tool_name"] },  // subagent-only exemption, per role; never read on the main-session path
  "preset_extra_deny": { "my-role": ["tool_name"] },  // extra denies, per role
  "main_deny": ["tool_name", "cua_run_code"],          // the main session only; an own-layer tool is written as its bare name (definition hidden + calls denied)
  "main_preset_allow": { "my-preset": ["tool_name"] },        // keep-only, main session
  "main_preset_extra_deny": { "my-preset": ["tool_name"] },  // extra denies, main session
  "preset_deny": ["some-preset"],     // this preset may not be used as a child
  "preset_supplement": ["some-preset"],  // re-attach this preset's tools to externally dispatched sessions
  "main_gate": true,                   // true = also govern the main session (the default: a fresh install simply omits the key); false = govern subagents only; omit the key = main session governed
  "create_goal_shadow_presets": [],    // presets whose main session (depth 0) may get a create_goal tool when its surface has none; empty = off
  "capabilities": { "my-tag": ["tool_name"] },  // tags for dispatch_composed; non-empty ⇒ replaces the built-in table wholesale
  "tool_text_override": { "_note": "table-level note (optional)", "<tool name>": { "description": "<replaces the tool description wholesale>" } }  // tool text overrides: replaces only the description text sent to the model; never structure or visibility (see docs/tool-text-override.md)
}
```

**How to change it**: the config file is the **single editable source of truth** for the policy you want. Revisions follow **[the config revision guide](docs/config-revision-guide.md)** — the user's explicit in-turn authorisation → the agent simulates the change first with the read-only `preview_gate` tool (per-role visible-surface diff, protection hits, risk tier) → `scripts/config-revise.mjs plan` / `apply` writes it (only the named keys, automatic backup, revision ledger, protection checks; `plan --draft-out <file>` writes the simulated draft to disk so `preview_gate` can read it through `draftPath`). Allowing or denying a pending new tool for one layer × scope goes through the scoped-ruling channel (the panel's「⚖ 按作用域裁决」or `config-revise.mjs rule`), never through a hand-written allow-list entry. Panel saves are for observation and temporary adjustments, and they **leave a trail**: preview then confirm, concurrency detection (a save is rejected with `config-changed` when another window or agent modified the file meanwhile), an automatic backup before writing, and a `config-saved` audit event. Two protection levels: the plugin's own tools (`explain_gate` / `describe_tools` / `dispatch_composed` / `list_agent_presets` / `preview_gate`) cannot be cut from a main session that has no keep-only list (save refused + stripped at runtime); the official core tools (`PROTECTED_MAIN`, 18 tools) can be cut, but a revision that newly makes them invisible needs a per-tool confirmation (suggestion, not a hard constraint: open a separate preset to disable them).

Key notes:

- Entries starting with `section:` / `context:` cut a system-prompt section / dynamic context rather than a tool (see §11 above); an own-layer tool such as `cua_run_code` is written as its bare name. Prefixed entries inside a keep-only allow list (`main_preset_allow` / the fallback `preset_allow` / `preset_rules.allow`) are **explicit keeps** (since v0.20.1; previously unsupported and ignored): the same name in the negative lists (`main_deny` / role extras) no longer retires them, audited as `context-rule-keep`; a name in `preset_rules[p].deny` is still cut. To keep a tool together with its companion section (e.g. a hand-opened `cua-deep` session), list the section / context and the tool name in the allow list.
- `preset_supplement` exists for presets whose sessions are dispatched through a channel that does not mount the preset's own rows (for example a flat peer session). For those, the preset's `preset_allow` list is re-attached as missing tools. Leave it empty unless you know you need it.
- `capabilities` **replaces** the built-in tag table when it is present **and non-empty** (an empty object falls back to the built-in table). Built-in tags:

  | Tag | Tools | Of those, MCP tools |
  |---|---|---|
  | `literature` | 8 | 0 |
  | `reader` | 9 | 0 |
  | `reader-lead` | 10 | 0 |
  | `literature-lead` | 9 | 0 |
  | `docs` | 11 | 0 |

  ★ These are the **built-in** table, not a limit: the moment you define `capabilities` in your config, your table replaces it wholesale and the built-in one is never consulted again — so a custom table must re-list every built-in tag you still want. A production profile commonly runs a wider table that adds `orchestrator`, `bio`, `web-report` and `router`; on a fresh install those four names are unknown tags. The rules that govern the table, the dispatch and the receipts are specified in [docs/composed-dispatch.md](docs/composed-dispatch.md).

  Every tag carries `describe_tools` (a read-only lookup of every governed tool's one-line purpose), so a composed agent can check what a tool actually does before calling it — **including orchestration tags** (`router`, `orchestrator`): a dispatcher that cannot see what the tools do cannot compose them reliably, so it needs the same lookup entry point as an executor.

  Every tag also carries `explain_gate` (a read-only diagnostic that reports which tools were cut and by which rule). It is what lets a composed agent honour the "if a tool is missing, self-diagnose before reporting" rule: a keep-only surface hides everything outside its allow-list, so without `explain_gate` in the list the agent can only say "I don't have that tool" — without the attribution that tells the parent where to look. `explain_gate` is read-only and **hard-protected as one of the plugin's own tools** (a main session without a keep-only list cannot cut it), and it is not on the deny floor, so listing it carries no governance risk.

  No built-in tag names an MCP tool: `literature` is the stock web search plus file reading. To reach an MCP server (literature databases, OCR, …) define your own tags — their tool names have the form `mcp__<server>__<tool>`. A name that does not exist in the current environment is dropped when the child's surface is assembled and a warning is logged; the remaining tools still apply, so the dispatch itself does not fail — but in the extreme case the child's surface can end up empty. After dispatching, have the child confirm its key tools with `describe_tools`, or read `visibleAfter` in the ledger.
- Names on the `baseline_deny` floor cannot be composed in: the dispatch is a hard error as well (see the spec document).
- An **unknown** capability tag is a hard error: the dispatch is rejected with `未知能力标签: <tag>` and the list of available tags. It does not silently fall back.
- `tool_text_override` absent / an empty object / only `_note` = the plugin stays out of the way entirely; per tool name it replaces the description text sent to the model wholesale (structural fields are always ignored with a warning), and it applies only to agents created afterwards. Field rules, writing rules and the review tiers: [docs/tool-text-override.md](docs/tool-text-override.md). The panel tab for this key is read-only; revisions follow the config revision guide.
- `mcp_policy` absent / both arrays empty = the plugin stays out of the way entirely (zero behaviour change). It is a **global hard policy**: it removes MCP tools by server (`deny_servers`) or by single tool (`deny_tools`) from **both** the model-facing tool list and the execution path, and it is **not** exempted by any preset allow-list; `hide_catalog` additionally retires the on-demand catalog section `mcp:<server>:tools`. It closes the host gap that `restrict` cannot reach the **own layer** (tools loaded on demand) — matching runs in two legs (expanded names + server prefix). Rules, acceptance criteria and rollback: [docs/tools-guard.md](docs/tools-guard.md).

Companion files, all under `$DSH_HOME`:

| Path | Role |
|---|---|
| `profiles/<profile>/depth-tool-gate.config.json` | policy (above) |
| `profiles/<profile>/depth-tool-gate.lock.json` | the new-tool gate state — maintained by the plugin, do not hand-edit; entries carry `rulings` receipts written by the scoped-ruling channel |
| `profiles/<profile>/depth-tool-gate.revision-log.jsonl` | revision ledger — appended by `scripts/config-revise.mjs`; one line = one agent revision or rollback (authorisation quote, before/after hashes, backup path) |
| `profiles/<profile>/._backup/depth-tool-gate/` | automatic pre-write backups — shared by panel saves and the revision script; file names `<yyyyMMdd-HHmmss>-<hash8>.config.json` |
| `profiles/<profile>/depth-tool-gate.usage.json` | call-frequency snapshot |
| `logs/depth-tool-gate/audit.jsonl` | append-only audit ledger |
| `logs/depth-tool-gate/spill/composed-reply-*.md` | full text of a `dispatch_composed` reply that exceeded the inline reply limit (65,536 characters) — the agent gets the path back and can read it |
| `profiles/<profile>/capability-catalog.txt` | the capability catalogue (§10) — written by the plugin, read it for reference only |
| `node_modules/dsh-depth-tool-gate/agents-briefs/` | the role briefs the `role-briefs` plugin reads — `_common.md` plus one file per role |

The briefs live **inside the installed package**, next to `role-briefs.mjs` — not in your profile. To add your own role, drop a `<role>.md` file in that `agents-briefs/` directory and reference it from a preset row with `config: { brief: "<role>" }`. Two caveats: files added there live under `node_modules`, so **an npm upgrade replaces them** — keep your own copies elsewhere and re-add them; and a brief that cannot be read is **not** fatal: the plugin records a `role-brief-missing` ledger event and continues. If only the role file is unreadable, the shared `_common.md` section is still injected; only when both files are missing does that agent run with no brief — so check the ledger if a subagent seems to be missing its instructions.

### Presets included in the bundle

| Preset | Purpose |
|---|---|
| `dtg-shell` | an empty shell used as the base for `dispatch_composed` children (required by that feature) |
| `cordis-sub` | a general-purpose subagent preset with a brief injected |
| `cordis-router` | a dispatch-only main session preset: no execution tools, delegation only |

> **Start here if you just installed this**: [New-user framework](docs/new-user-framework.md) —
> what you got, who reports to whom, and how to dispatch work.

---

## Privacy

- The call-frequency collector records **tool names and counts only**. Arguments and tool content are never stored.
- The audit ledger records agent ids, depths, preset names, counts and rule decisions — not what the agents said or did. It does let you reconstruct *when* a given preset spawned which agents, so treat it as operational metadata.
- A `dispatch_composed` reply longer than 65,536 characters is written in full to `logs/depth-tool-gate/spill/composed-reply-*.md` — that file contains the subagent's **actual output text**. It stays on disk until you delete it.
- All data stays on your machine under `$DSH_HOME`: no telemetry, no network calls, no install scripts.
- All timestamps are stored in UTC and displayed in your local timezone.

---

## Documentation

| Document | What it covers |
|---|---|
| [New-user framework](docs/new-user-framework.md) | **start here** — the architecture you get after installing: roles, faces, dispatch paths, boundaries |
| [dispatch_composed spec](docs/composed-dispatch.md) | **the single source for `dispatch_composed`**: tag table, validation, assembly, receipts, catalogue, custom tags and MCP |
| [Panel guide](docs/panel-guide.md) | every tab, field by field |
| [Agent FAQ](docs/agent-faq.md) | how the mechanism works, from an agent's point of view |
| [Adjustment guide](docs/adjustment-guide.md) | **how to adjust** — intent→channel decision tree, semantics traps, effect timing, safe workflow |
| [Config revision guide](docs/config-revision-guide.md) | **how to change the config** — the two protection levels (own tools hard-protected / official core tools soft-protected), the key reference, the agent's revision procedure (`preview_gate` simulation → `config-revise.mjs` write → verify → rollback), scoped rulings for new tools (`config-revise.mjs rule`), the panel-save audit trail, independent review |
| [Release state machine](docs/release-state-machine.md) | **which layer did I change, when does it take effect, how do I verify** — client vs host vs config, the capability-bit badge, the release chain |
| [Context adjudication guide](docs/context-adjudication-guide.md) | **after the panel copies an adjudication prompt** — how to verify, the four questions, give a `VERDICT`, write it back and verify: the seven-step loop |
| [Context governance v0.17.0 spec](docs/context-gate-v0.17.0.md) | context control plane: governed objects, prefix namespaces, enforcement forms, protected set |
| [Context governance v0.18.0 spec](docs/context-gate-v0.18.0.md) | per-role differentiation: channel formulas, panel interaction, empty-array semantics |
| [Context governance v0.18.1 spec](docs/context-gate-v0.18.1.md) | fold / group / copy-the-prompt: panel changes and the review disposition |
| [Compatibility matrix](docs/compatibility.md) | **which DSH versions** — engines.dsh gate semantics, tested-version matrix, upgrade discipline & exemption |
| [Troubleshooting](docs/troubleshooting.md) | silent-degradation family first: what to check, in what order |
| [Audit schema](docs/audit-schema.md) | every field of the ledger and the lock file |
| [Tool annotations](docs/tool-annotations.md) | what each governed tool is, and why it is governed |
| [Tool text overrides](docs/tool-text-override.md) | **replacing a tool's description text** (config key `tool_text_override`): table structure, writing rules, the agent's step-by-step procedure, review rules, known limits — the panel tab for it is read-only |
| [Unified MCP tool policy](docs/tools-guard.md) | **the global hard policy for MCP tools** (config key `mcp_policy`): the two matching legs, the model-side hiding and the execution-side refusal, the public API, the acceptance criteria and the rollback |
| [Preset policy](docs/preset-policy.md) | the two-list governance model and the per-preset keys |
| [Roadmap](docs/roadmap.md) | **not implemented yet** — open items with the evidence behind each |
| [Changelog](versions.md) | release history |

---

## Development

The repository is the single source of truth; `scripts/release-export.mjs` produces the publishable snapshot (staged, assertion-checked, then swapped atomically).

```bash
node --check host.v2.mjs && node --check client.js   # syntax
node scripts/smoke-save-nopresetmap.mjs                # host regression smoke
node scripts/smoke-readme-facts.mjs                    # README-vs-code fact gate
node scripts/client-smoke.mjs                          # client-side contract smoke
node scripts/probe-save-runtime.mjs                    # save() runtime probe
node scripts/release-export.mjs                        # build + assert the release snapshot
```

Release notes are in [versions.md](versions.md). The package ships the runtime, the client half, the locale files, the bundle patch, the role briefs, the `docs/` guides listed above, the diagrams and the changelog.

Development-only assets — surgery scripts, archaeology notes, the internal release manual — live under `internal/` in the repository and are **not published** in the npm package.

---

## License

MIT — see [LICENSE](./LICENSE).

The plugin is an independent community project for DSH; it is not affiliated with or endorsed by DeepSeek.
