# adjustment-guide — 工具面调整模式指导（agent 操作向导）

> 面向**要动手调整 dtg 工具面**的 agent。本文是操作向导：想达成 X → 改哪个通道 → 语义陷阱 → 生效时点 → 怎么验 → 安全流程。
> 机制问答见 [agent-faq.md](./agent-faq.md)；字段字典见 [audit-schema.md](./audit-schema.md)；面板逐 Tab 见 [panel-guide.md](./panel-guide.md)；两名单治理模型见 [preset-policy.md](./preset-policy.md)。本文不复述它们，只给选型决策与操作纪律。
> 源码引用一律用**函数名**（不用行号，行号会随版本漂移）：`gateMain` / `resolveMainAllow` / `resolvePresetRules` / `gateAgent` / `gateComposed` / `readConfig`，均在 `host.v2.mjs`（子代路径的函数名是 `gateAgent`；源码注释与早期文档对这条路径旧称 `gateChild`，按名字 grep 时留意）。
> 两份规范：**改配置的受控流程**（授权 → `preview_gate` 仿真 → `scripts/config-revise.mjs` 写入 → 验证 → 回滚，含两级保护与配置键速查）见 [config-revision-guide.md](./config-revision-guide.md)（《配置修订规范》）；**只换工具说明文本**（配置键 `tool_text_override`）见 [tool-text-override.md](./tool-text-override.md)。本文的选型表指路，写入动作一律按这两份规范执行。

## 0. 动手前必读（三条硬约束）

1. **配置热读、只对之后创建/恢复的 agent 生效**（`readConfig` 每次现读磁盘、无缓存）。运行中会话不追溯 ⇒ 改完**别声称「现有会话立即生效」**（时点详见 §4）。
2. **keep-only 正面清单 = 名单即全部**：未列件全裁（含核心能力），且 `main_deny` **不叠加**。治理忠实执行 + 告知后果，不替用户做「手滑保护」。写入侧是**两级保护**（《配置修订规范》第 3 节）：① **硬保护** —— dtg 自注册工具（`explain_gate` / `describe_tools` / `dispatch_composed` / `list_agent_presets` / `preview_gate`）对**无 keep-only 清单的主会话**不可裁：保存拒存（reason `self-protected`，脚本退出码 3）+ 运行时剔除（台账 `self-protected-strip`）；子代与名单制（keep-only）会话不受此限。② **软保护** —— `PROTECTED_MAIN` 18 件可裁，但修订使它们对主会话**新致不可见**时须逐件确认（面板 `confirmProtected` / 脚本 `--confirm-protected`；修订前就不可见的只告知）；建议另开 preset 来禁用官方核心工具（提示而非硬约束，确认后仍可在原主会话禁用）。运行时执法不变：名单里的核心件照裁（用户裁定：所有工具都应能在 preset 中禁用，全禁只剩 chatbot 也可以）。
3. **改运行位配置走《配置修订规范》第 5 节的受控流程**：用户当轮明示授权 → `preview_gate` 写前仿真 → `node scripts/config-revise.mjs plan` / `apply` 写入（只改点名的键 + CAS + 自动备份到 `._backup/depth-tool-gate/` + 修订账本 + 保护检查）；禁手敲大块、禁 sed/echo 绕行。面板保存同样留痕（先预览再确认 + 备份 + 台账 `config-saved`）。运行位 = `~/.dsh/profiles/web/depth-tool-gate.config.json`（不在 git 仓；配置文件不存在时，首次启动把包内 `config.default.json` 落盘为该文件 —— 落盘不带 `main_gate` 键 = 新装默认治理主会话，之后绝不覆盖）。

## 1. 选型决策树（意图 → 通道）

| 我想… | 改哪个键 | 语义 | 作用层 |
|---|---|---|---|
| 主会话只留某几件能力（定制面） | `main_preset_allow[preset]` | keep-only | depth0 |
| 主会话全局禁某几件（所有 preset） | `main_deny` | deny 叠加 | depth0 |
| 主会话某 preset 额外禁几件 | `main_preset_extra_deny[preset]` | deny 叠加（该 preset 无 keep-only 时） | depth0 |
| 子代全局底线禁 | `baseline_deny` | deny | depth>0 |
| 子代某角色保住域工具（豁免底线） | `preset_allow[preset]` | **豁免**（子代侧） | depth>0 |
| 子代某角色额外禁 | `preset_extra_deny[preset]` | deny 叠加（未配 `main_preset_extra_deny[preset]` 时兼作主会话角色加裁的回落来源） | depth>0 |
| 只给某 preset 的子代豁免、不动它的主会话 | `preset_extra_allow[preset]` | **豁免**（子代专属，永不参与主会话回落） | depth>0 |
| 某 preset 不许被派单为子代 | `preset_deny[]` | 最小回报面 + roster 隐藏 | 派单链 |
| 某 preset 专属三通道 | `preset_rules[preset]{deny,exempt,allow}` | deny 最强无豁免；allow=严格 keep-only；exempt("auto") 仅子代 | 双层 |
| 临时最小面派单（不改 preset） | `dispatch_composed` 的 `capabilities` | keep-only 组装面 | 子代 |
| 新工具默认拦截子代 | `autoDenyNew` + lock | pending 闸 | depth>0 |
| 放行 / 禁用某件待裁决新工具，只给「某一层 × 全局或某个 preset」 | 面板「⚖ 按作用域裁决」或 `scripts/config-revise.mjs rule` | 作用域裁决：落键按该 preset 的制式定（配置承载），lock 条目只留凭据 | 按 scope |
| 只换工具说明 / 参数说明文本（不改可见性） | `tool_text_override` | 文案覆盖（按工具名合并；字段规则见 tool-text-override.md） | 主会话 + 子代（新 agent） |

## 2. 四个语义通道（最容易混，别合并）

- **keep-only**（主会话 `main_preset_allow` / `preset_rules.allow` / 组装面）：`restrict({allow})`，名单即全部，`main_deny` 不叠加。
- **豁免**（子代 `preset_allow` / `preset_extra_allow`）：从 `baseline ∪ pending` 里**豁免**这些名，其余照常裁。⚠ `preset_allow` 与主会话侧**同名键语义相反**；`preset_extra_allow` 只给子代，主会话取值链不读它。
- **deny 叠加**（`main_deny` / `*_extra_deny` / `baseline_deny` / `preset_rules.deny`）：`restrict({deny})`，多层求并。
- **访问控制**（`preset_deny`）：不是裁工具名单，是禁该 preset 作**派单目标**（fail-closed 最小面，绝不保留完整面）+ `list_agent_presets` roster 隐藏；**不影响人开主会话选它**。

⚠ **`preset_allow` 双语义回落**：主会话未配 `main_preset_allow[p]` 时回落共用 `preset_allow[p]`，且回落键在主会话侧按 **keep-only** 生效（台账 `allow-fallback`、面板可见）。消除双语义 → 面板「拆分」把它复制成 `main_preset_allow[p]`；**只想给子代加豁免 ⇒ 写 `preset_extra_allow[p]`**（子代专属豁免，不落回主会话）。
⚠ **`preset_extra_deny` 同样一键两义**：未配 `main_preset_extra_deny[p]` 时回落成主会话的角色加裁 —— 要只禁子代、不动主会话，两键都配。
⚠ **子代侧没有 keep-only**（`preset_allow` 恒为豁免集，`gateAgent` 无任何 `restrict({allow})`）。子代要 keep-only 走 `dispatch_composed`，不走 preset 名单。

## 3. 取值与边界（源码事实）

- 主会话正面清单取值链 `resolveMainAllow`：`main_preset_allow[p]`（须为数组）→ 回落 `preset_allow[p]` → 无则 `null`（走 deny 制）。**非法值（非数组）回落**共用键，不静默 fail-open。
- `preset_rules.allow`（严格面）**优先级最高**：配了它则该 preset 正面清单由它定（显式 opt-in 严格模式）；未配才沿用 `main_preset_allow` / 回落。`preset_rules` 非法 ⇒ 该 preset 的 rules **整体不生效**（不部分接受，台账 `preset-rules-invalid`）。
- keep-only 最终面 = `(allow ∩ known) ∖ preset_rules.deny`。`known` = 该会话挂载的可裁工具集（全局行 + preset 行）；`allow` 里不在 `known` 的名记 `missing`（只记账不报错），**面 = applicable，不是 allow 全长**。
- **`applicable` 为空时同样 restrict（v0.18.0 修）**：清单为空 `[]`，或清单里的名字此刻都没注册（全 `missing`）⇒ `restrict({ allow: [] })`，可裁集**全裁**（dsh-tools 的 allow = 「不在集合内即不准入」，与 composed 子代款同义）。旧版在这里**不施加 restrict**（继承层全可见 = fail-open，与面板「`[]`=裁全部」提示和 `previewFace` 派生视图都相反；探针 W6 / 变异 M37–M38 钉住）。`[]` 只能由手写配置或修订脚本产生（面板保存会丢弃空清单；修订脚本保留它，但须 `--confirm-empty-keep-only`）；要「全裁」也可用显式 deny 全量或 `preset_deny`。

## 4. 生效时点（最容易误判，务必区分新建 vs 现有）

- `readConfig` 现读无缓存 ⇒ 写盘后**新建 agent** 立即按新名单 gate。
- `gateMain` 触发点：`agent/created`（新建 / resume）+ `agent-preset/selected`（v0.16.14 重裁监听，仅 depth0、仅**首轮前**手选；先 dispose 旧 scope 再重裁——`restrict` 是**追加/交集**语义，不 dispose 旧 deny 永不解除）。
- registry **首轮后锁定 preset**（`agent-preset/locked`）⇒ 已过首轮的会话即使重选同 preset 也不触发重裁。
- **重启后所有会话变冷**；self-repair-guard 只自动 resume **有 armed goal / durable 白名单**的冷会话；其余冷会话待用户在 GUI **打开/续聊**才 resume → 重裁。
- ⇒ 改名单后：**新建会话即生效**；现有锁定会话需**重启 resume** 或**用户重新打开**才切新面。验证某冷会话新面，须等它 resume 后查台账（§6），别凭配置落盘就断言它会话已生效。

## 5. 安全调整流程（改运行位配置）

流程、命令与退出码表的权威出处是 [config-revision-guide.md](./config-revision-guide.md)（《配置修订规范》）第 5 节；这里只列骨架。写入只走 `scripts/config-revise.mjs`（它自己做 CAS、备份、保护检查与记账），不自写脚本、不手工备份：

1. **授权**：用户当轮明示，绑定具体键 + 预期效果；原话留给 `apply --auth`。
2. **读现状 + 仿真**：读配置与 `explain_gate` → 写候选 → `plan --draft-out <草稿.json>` 把草稿落盘 → 调 `preview_gate`（`draftPath` 指向该草稿，核 `draftSource.sha` = `plan` 的 `draftHash`；或内联 `draft`，浅合并）看各角色 `removed` / `added`、保护命中与档位；档位 `high`（写 / 验证 / 回滚链可见性下降，或任一角色有效面新增可见）须 fresh subagent 独立审查。
3. **写候选**：只含授权的顶层键；`{ preset: […] }` 型键按 preset 子键合并（`null` = 删子键），`tool_text_override` 按工具名合并，数组键 / `capabilities` / 标量键整体替换。
4. **`plan` → `apply`**：`plan --config <路径> --patch <候选> --preset <p> [--draft-out <草稿.json>]` 只读预演并打印当前 hash → `apply --config <路径> --patch <候选> --auth "<授权原话>" --session <id> --expect-hash <hash>`（缺 `--expect-hash` 即退出码 5，不写）。新致核心件不可见须加 `--confirm-protected`，显式空 keep-only 清单须加 `--confirm-empty-keep-only`；候选含 `enabled` 或白名单外的键 ⇒ 退出码 6。把待裁决的 pending 件直接写进 allow 类键 ⇒ 退出码 4 —— 这类放行 / 禁用改走作用域裁决：面板「⚖ 按作用域裁决」，或 `rule --tool <名> --action allow|deny --scope main|child --preset <id> --config <路径> --auth "<授权原话>" --session <id>`（放行型加 `--confirm-expanded`；先 `--dry-run` 看落键与是否拆分 / 物化）。
5. **验证生效**：新建会话 / 子代理调 `explain_gate`，或查 `audit.jsonl` 该会话的「主会话裁剪」/「子代理诞生裁剪」行（mode / allowed / visibleAfter）；`verify --config <路径>` 核对账本。要回滚：`rollback --config <路径> --entry <账本 id>`（键级前滚，同样备份 + 记账）。
6. **纯 config 改动不需重启**（新会话即生效）；**host 代码改动**才需重启 + 沙箱七步（见 `internal/docs/DEV-SOP.md` / 全局 AGENTS.md「DSH 本体修改·沙箱强制」）。

## 6. 验证与对账

- `explain_gate`（会话内只读）：可见数 + 逐件被裁归因（无对应规则 ⇒ `dtg-unknown`）。
- `audit.jsonl`（`~/.dsh/logs/depth-tool-gate/`）：gate 事件 mode / denied / allowed / missing / visibleAfter / `preset-regate` / `allow-fallback` / `preset-denied`。
- `scripts/canary-v015.mjs`：生产健康（C6 版本 / C3 无 DEGRADED / C4-C5 金基线对账）。⚠ **改 config ⇒ 指纹变 ⇒ C4/C5 跳过不判回归**（预期，非红）；要恢复逐组对账重采基线 `scripts/probe-golden-baseline.mjs --since <ISO>`。
- 面板「生效面预览」Tab（v0.16.12）：切 preset 看主/子最终面 √/×（host `previewFace` 只读仿真，复用执法函数）。
- **件数口径**：`preview_gate` 报「可见 N / 在册 M」（宿主在册口径），`plan` 报「未被名单裁掉 N」（名单宇宙口径），两者不可直接比较；对账比的是 `added` / `removed` 的名字（「新增可见 / 将不可见」）。

## 7. 常见误操作与教训

- **面板误改名单**（实例：aigen-deep 102→61，误删 understand_image/paddleocr_vl/present）：先**三方对比**（当前 vs 备份 vs 原始写入脚本）定位实际改动，别凭记忆归因。
- **「某 preset 被误改」类报告**（实例：报 standard 被误改，实际盘上 standard 专属键从未变、改的是 aigen）：先查备份时间线 + 专属键证据；**无证据不擅自改**，如实报告并问清意图。
- **keep-only 名单要含验证/交付件**（read_image / understand_image / paddleocr_vl / present），别只留生图件——否则生图通但验证链断。
- **孤儿工具单独留无用**：moa_hunt_2b（无 hunt/2a 前置）⇒ 裁。（skill-supply 已合并为单件 skill_supply，孤儿工具例子不再适用。）
- **preset 设计口径**：aigen-deep 是派单域面，人开绘画会话用 paint-deep / gallery-deep；给主会话分区配 `main_preset_allow` 时别漏（漏了 ⇒ 走 `main_deny` 反被裁掉域工具）。

## 权威数据源

- 配置 `~/.dsh/profiles/web/depth-tool-gate.config.json`（热读）；lock `depth-tool-gate.lock.json`（四态 pending/seen/forced/preset；条目带 `rulings[]` 裁决凭据，字段见 audit-schema.md）；台账 `~/.dsh/logs/depth-tool-gate/audit.jsonl`。
- 源码 `host.v2.mjs`：`gateMain` / `resolveMainAllow` / `resolvePresetRules` / `gateAgent` / `gateComposed` / `readConfig` / `agent-preset/selected` 监听。
- 发布链 `internal/docs/release-guide.md`；开发 SOP `internal/docs/DEV-SOP.md`。
