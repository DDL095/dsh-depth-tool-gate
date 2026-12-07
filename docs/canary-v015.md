# 上线 canary 结论（v0.15.0 起）

> 状态：**上线确认，故障 A 已修**。本文只记当前态与证据，演变史进 git commit。
> 判据工具：`scripts/canary-v015.mjs`、`scripts/probe-p0-prodlock.mjs`、
> `scripts/probe-golden-baseline.mjs`。
>
> ★ **§一 是 v0.15.0 上线时刻的历史快照**（保留原样作证据，不回改）；
> 当前态见下表。

## 〇、当前态（v0.16.5，2026-11-16 14:3x 北京）

| 判据 | 结果 |
|---|---|
| canary 脚本 | **5 passed / 0 failed / 2 skipped**，退出码 0 |
| 生产包版本 | 0.16.5（开发形态：生产位 = 源仓 symlink ⇒ 版本断言无判别力，如实标 skip） |
| 3080 进程 | 起于 2026-11-16 12:44:17 北京；`host.v2.mjs` 最后**内容变更** commit @2026-11-16 03:36:49Z ⇒ 早于进程启动 ⇒ **host 侧已加载新码**；`client.js` 变更晚于进程启动，但 client 由浏览器加载 ⇒ **刷新浏览器即生效**（无需重启） |
| 治理降级 | 无 `DEGRADED` 标记 |
| 缩面回归 | **0 组**（逐组对账；`word-deep` 174 → 177、illus-deep 60 → 158、`cordis-deep` 98 → 99、`cordis-sub` 54 → 56、`moa-referee` 31 → 32 均显示 🟢 变大） |
| golden 配置指纹 | 基线 `bf54712e` vs 现 `a10e9a89` ⇒ **已变** ⇒ 报「不可比」而非「回归」（改了配置就不拿旧基线判回归 = 可比性闸的正确行为） |
| 生产 lock 分布 | seen **128** / pending 0 / forced 2 / preset **280**（域工具 278/278 全 preset 态） |
| 域会话 `explain_gate` | ✅ 可见且调用成功；输出两层格式（按归因汇总 + 逐件明细上限 200 且超出显式声明） |
| 探针 | **43 套 probe + 1 套 canary + 1 套事实闸**，全绿零异常 |

★ **C1 判据的 client/host 分离（v0.16.5 修·判据盲区）**：旧判据取
`["host.v2.mjs", "client.js", "config.default.json"]` 里 mtime 最新的一个，
再要求「进程启动时间 > 该文件最后内容变更时刻」⇒ 把 **client 侧与 host 侧同等**
要求「进程重启」⇒ **只改 client.js 时判红 = 假红**（v0.16.5 实测踩出）。
事实依据：`client.js` 由**浏览器**加载，且 `dsh-client-modules` 的 rev 由
`framedHash("plugin-artifact", [mtimeMs, ctimeMs, size])` 派生（**不哈希内容**）
⇒ 文件落盘即换 rev ⇒ **刷新浏览器**即生效；`host.v2.mjs` 在宿主进程内 ⇒ 需重启 3080。
⇒ 现拆成两条：host 侧判「进程已重启」、client 侧判「文件已在盘上（刷新即生效）」。
★ **判别力自证**（注入未提交改动 → 判据必须转红/转绿 → 复原）：
① host 侧注入改动 ⇒ **判红**（真红仍能抓到，没失守）；
② client 侧注入改动 ⇒ **判绿**且如实说明「刷新浏览器即生效」；
③ 复原后回到 5 passed / 0 failed。

★ **重启判据已修一次假红**（v0.16.4）：原判据只看**文件 mtime** ⇒ 生产位是 symlink
（开发形态）时，任何一次拷贝/同步触碰文件（哪怕**内容一字未变**）都会让 mtime 变新 ⇒
误报「进程仍是旧码」。现判据 = **该文件最后一次内容变更的时刻** vs 进程启动时间
（有未提交改动时取 max(commit 时间, mtime)）。
★ 变异测试自证：注入未提交改动 ⇒ 立即转红「有内容改动未加载」；恢复 ⇒ 全绿。

★ **判行尾必须用字节级手段**（v0.16.5 实测）：Git Bash 的 `grep -c $'\r'` 在 MSYS
文本模式下会把 CR 当行尾处理，输出行数**不是** `\r` 的真实个数 ⇒ 本轮一度报
「release-out 1262 行 CRLF」的**虚警**，字节级判定实为 **0**。⇒ 用 Node 读 Buffer
或 `git ls-files --eol`。

## 一、结论（v0.15.0 上线时刻快照）

| 判据 | 结果 |
|---|---|
| canary 脚本（`node scripts/canary-v015.mjs`） | **7 passed / 0 failed / 0 skipped**，退出码 0 |
| 生产包版本 | 0.15.0 |
| 3080 进程 | 起于 2026-11-14 17:37:11 北京（改动落盘之后 ⇒ 已加载新码） |
| 治理降级 | 无 `DEGRADED` 标记（peer 就绪） |
| 缩面回归 | **0 组**（逐组对账） |
| golden 配置指纹 | 基线 `bf54712e` = 现值 ⇒ 对账有效 |

## 二、故障 A 的三层证据

### ① 数据级 —— 生产 lock 分布与预期逐项一致

| 状态 | 迁移前 | 预期 | 实测 |
|---|---|---|---|
| seen | 128 | 128 | **128** ✓ |
| pending | 280 | 0 | **0** ✓ |
| forced | 2 | 2 | **2** ✓ |
| preset | 0 | 280 | **280** ✓ |

- **域工具 278/278 全部改判 preset**（illustrator 96 / word 120 / excel 59 / ppt 3）
  ⇒ 不再被自动发现闸门误杀；
- **全局层 62 件（一律 `seen`）与 `subagent`/`subagent_fork`（`forced`）一字未动**
  ⇒ 自动闸门的「拦新不拦旧」原意不受影响。

### ② 行为级 —— 真会话自报（用的就是生产宿主）

| preset | 迁移前面 | 迁移后面 | 域工具可见性 |
|---|---|---|---|
| illus-deep | 60 | **158** | illustrator **67 件全部可见** + illustrator-vec **29 件全部可见**（此前 0 件） |
| word-deep | 174 | **176** | word 120 件可见；**excel/ppt 零泄漏**（域隔离正确） |

台账逐字坐实：`{"preset":"illus-deep","denied":56,"pendingDenied":0,"visibleAfter":158}`。

### ③ 归属级 —— `origin.json` 与子代理自报逐件吻合

| preset | 归属构成 |
|---|---|
| illus-deep | illustrator 67 + illustrator-vec 29 + 原生 33 = **129** |
| word-deep | word 120 + 原生 33 = **153** |
| cordis-sub | 原生 25 |

⇒ 归属表的来源判定（`knownNames ∖ 全局层`）与运行时实测一致。

## 三、零缩面 —— 其余 preset 面一字不变

| preset × depth | 迁移前 | 迁移后 |
|---|---|---|
| cordis-deep@0 | 98 | 98 |
| cordis-sub@1 | 54 | 54 |
| excel-deep@1 | 113 | 113 |
| ppt-deep@1 | 57 | 57 |
| aigen-deep@1 | 60 | 60 |
| moa-referee@1 | 31 | 31 |
| word-deep@1 | 174 | **176** |
| illus-deep@1 | 60 | **158** |

只有域 preset 变大（= 域工具恢复），其余**一字未动** ⇒ 迁移零副作用。

## 四、两份 golden 基线的角色

| 目录 | 角色 | 覆盖面 |
|---|---|---|
| `2026-11-14T02-29-55-995Z` | **v0.15.0 迁移的闸门基准**（迁移前采集） | 8 组 |
| `2026-11-14T09-45-35-161Z` | v0.15.0 生效态快照（下一轮迁移的起点参照） | 3 组 |

⇒ 新基线覆盖面窄（仅重启后开过会话的 preset），**不可取代**旧基线作闸门基准。

## 五、已知边界（如实记录）

- `origin.json` 的 `servers` 字段为空是**设计如此**：server 名在 `snapshot()` 响应里
  实时派生（`scanPresetServers()`），不落盘（落盘的只有运行时观测到的 `tools`）。
- ~~`explain_gate` 在域会话里不可见~~ ⇒ **v0.15.2 已解除**（挪出 `baseline_deny`，见 §七）。
  ★ **v0.16.3 起进一步解除**：组装子代也不再有例外 —— **`explain_gate` 已进入**每一个能力标签
  的 allow 名单（内建 5 组 + 生产 9 组逐个核过都含），因此「动态组装子代不可见」这条边界
  **已消失**（`role-briefs` 的「缺工具先自查」铁律因此才能在组装面真正执行）。

---

## 六、`explain_gate` 是什么

**一句话**：它是 dtg 的**只读诊断工具** —— 回答「我（这个 agent）现在看得见哪些工具、
看不见的那些是被哪条规则裁掉的」。

| 项 | 值 |
|---|---|
| 状态 | **只读**，不改任何状态（不写 config、不动 lock、不改工具面） |
| 调用方 | 派单失败诊断 / 子代理自检 / 面板口径对账 |
| 输入 | 无参数（自动取**调用者自己**的 agent 上下文） |
| 输出 | `{visibleCount, restrictableCount, deniedCount, denied:[{name, reason}]}`；**渲染为两层**（按归因分组的完整汇总 + 逐件明细，明细上限 200 且显式声明未展开数）—— v0.15.2 起 |
| 可见性 | **主会话可见；域会话可见**（v0.15.2 起已挪出 `baseline_deny`）。★ **v0.16.3 起组装子代也可见** —— `explain_gate` 已进**每一个**能力标签的 allow 名单（内建 5 组 + 生产 9 组逐个核过都含）⇒ 「缺工具先自查」铁律在组装面也能真正执行 |

**`reason` 的归因链**（按优先级，命中即止）—— 每一档都对应一个**可改的配置键**
⇒ 这张表本身就是「怎么修订」的指引：

| reason | 含义 | 修订动作（主会话在面板执行） |
|---|---|---|
| `preset_rules.deny(<preset>)(用户显式禁用)` | 用户在该 preset 的专属配置里显式禁的 | 改该 preset 的 `preset_rules.deny`（角色页「🎛 专属配置」） |
| `main_deny(主会话显式名单)` | 主会话全局禁用名单 | 改 `main_deny`（主会话按角色页） |
| `main_preset_extra_deny(<preset>)(主会话按角色禁用)` | 主会话按角色的额外禁用 | 改 `main_preset_extra_deny[preset]` |
| `baseline_deny(子代基线)` | 子代全局底线闸 | 改 `baseline_deny`；或对**某档 preset** 用 `preset_allow[preset]` 豁免（角色页勾「不禁用」自动写该表） |
| `preset_extra_deny(<preset>)` | 该 preset 的额外加裁 | 改 `preset_extra_deny[preset]`（角色页勾「禁用」自动写该表） |
| `preset_allow 豁免集外(<preset>)` | dtg 裁的件, 但走的不是名单通道(子代侧 preset_allow 是**豁免**语义, 非正面清单) | 检查该 preset 的 `preset_extra_deny` / 显式禁用通道 |
| `lock pending(新工具待裁决)` | 自动发现的新工具，等你裁决 | 面板裁决（决定 seen / 禁用 / 强制） |
| `lock preset 自带工具(<preset>)(不在本会话的挂载范围)` | 该工具由**别的** preset 声明，本会话没挂载 | 换用声明它的 preset / 挂载它；不是「被禁」而是「没挂」 |
| `host-restrict(宿主/上游插件裁剪·非 dtg 通道)` | **不是 dtg 裁的**：宿主或上游插件用 `tools.restrict()` 裁的。生产实测：`dsh-timeline` 在 agent scope 上 `restrict({ deny: [...] })` 把它自己那组工具之外的件裁掉 —— 子代面实测命中 6 件（`timeline_tree` / `timeline_tasks` / `timeline_pull` / `timeline_read` / `timeline_reply` / `todo_write`） | 属宿主行为，dtg 面板改不了；若确实需要某件工具，先查是哪个上游插件裁的（`tools.restrict()` **只能裁 inherited 层**工具，own 层工具裁不动） |
| `dtg-unknown` | 以上都没命中（= 报告缺失，视为缺陷信号） | **报缺陷** ⇒ 每条档位都是这条链的分支，出现它说明归因链漏了一条通道 |

★ `explain_gate` **只读**（不写 config / 不动 lock / 不改任何 agent 的工具面）
⇒ 修订一律由**主会话**在面板执行；域子代的职责是「查清并如实报告归因」。

**为什么要它**：工具面治理最怕「工具不见了但说不出为什么」。`explain_gate` 把
「被裁 + 为什么裁」一起给出 ⇒ 派单失败时能立刻定位是哪条规则、哪个 preset。

## 七、把 `explain_gate` 挪出 `baseline_deny` —— **v0.15.2 已实施**

**原状态**：`explain_gate` 在 `baseline_deny` 里 ⇒ **子代（含所有域会话）都看不到它**
⇒ 域会话无法自查工具面（v0.15.0 验证 illus-deep 时就是靠子代理**口头自报**
工具清单，才确认 67 件 illustrator 恢复可见）。

**实施**（用户裁决 2026-11-14 22:5x 采纳方案 A）：生产 `baseline_deny` 删掉
`explain_gate` 一项 ⇒ **71 → 70 件**。

| | 原状态 | 实施后 |
|---|---|---|
| 主会话 | 可用 | 可用（不变；`explain_gate` 从不在 `main_deny` 里） |
| 域会话（word-deep 等） | **不可见** | **可见** ⇒ 子代理能自查「我有多少工具、少了哪些、为什么少」 |
| 工具面税 | 0（它本来就被裁） | +1 件（每个域会话多一个只读诊断工具） |
| 安全影响 | 无 | **无** —— 它是只读的：不能改 config、不能改 lock、不能改任何 agent 的工具面 |
| 对 baseline 底线闸的意义 | 它不属于「高危执行类」 | 已归位 —— 底线闸的定位是**拦住能动手的工具**，诊断工具不在此列 |

**实测证据**（v0.15.2 上线后）：

- `preset_dispatch(word-deep)` 内 `explain_gate` **可见且调用成功**；
- 域会话面 **176 → 177**（自报 `可见 177/238 | 裁 61 件`）；
- canary 退出码 0：C4 逐组比对 `word-deep` 174 → 177（🟢 变大）/ 缩面 **0 组**；
- 改动最小侵入：与备份逐行 diff **只有 1 行差异**，其余 887 行逐字节未动。

**为何选方案 A 而不是 B**（B = 在各域 preset 的 `preset_allow` 里逐档加回）：

- A = 改**规则**（分类修正）；B = 加**例外**（`preset_allow` 里每一项都是
  「我特批这一件豁免」的例外清单）⇒ 例外清单天生比规则脆弱，且需逐档维护、漏了无提示；
- A 覆盖**所有**子代（含未来新装的 preset）；B 只覆盖显式加过的那几档；
- ★ A 之后仍可用 B 做**单点收紧**（某 preset 确需压到最小面时单独关掉）⇒ 不是二选一。

**生效机制（实测）**：`readConfig` **现读无缓存** + 裁剪发生在 `agent/created`
⇒ 改 config 对**之后创建的 agent** 立即生效，**无需重启**（host 代码改动才需重启）。

**边界**：`dispatch_composed` 的动态组装子代走 keep-only 精确 allow 名单，
`explain_gate` 不在任何能力标签名单里 ⇒ 那类子代仍不可见
（**非缺陷**，是「精确指定的面」的固有语义）。

**配套：岗位引导**（`agents-briefs/_common.md` 增「缺工具先自查」条）——
原先域子代只能报告「面内无此工具」，报告不出「被谁裁的」⇒ 缺了归因，主会话无法定位。
现引导：先调 `explain_gate` 看缺了什么、被哪条规则裁的，并给出 reason ↔ 修订动作对应；
`explain_gate` 只读，**修订一律由主会话在面板执行**。

**配套：输出完整性修复**（v0.15.2，★ 由域子代理实测发现）——
旧 render 只展开前 **20** 条明细却报全量件数 ⇒ 域会话看到「裁 61 件」只有 20 条
⇒ **看不到全貌**，违反铁律「报 N 件必须列 M 条(M<N) 且不声明」。
现两层输出：**按归因分组的完整汇总**（件数永不截断）+ 逐件明细上限 200 且显式声明未展开数。
实测：61 件 ⇒ 汇总 1 档 61 件、明细 61 条，**三者一致**（177 + 61 = 238 自洽）。

---

## 八、附:本批遗留与建议

| 项 | 性质 | 状态 |
|---|---|---|
| `explain_gate` 不在域会话可见 | 能力缺口 | ✅ **v0.15.2 已实施**（挪出 `baseline_deny`，见 §七）；含岗位引导「缺工具先自查」+ 输出完整性修复 |
| `explain_gate` 归因链补 `preset` 态 | 已修 | **v0.15.1** 补（域工具不在本会话挂载范围）；可达性与优先级由 `scripts/probe-explain-preset-attr.mjs` 坐实（8 项 + 变异通道） |
| `explain_gate` 输出只列前 20 条 | 已修 | **v0.15.2** 修（两层输出：归因汇总 + 明细上限 200 且显式声明未展开数）；由 `scripts/probe-explain-render-full.mjs` 坐实（11 项 + 2 变异通道） |
| `config.default.json` 补 `preset_rules` 样板 | 已修 | **v0.15.1** 补（新用户照着填） |
| 档 2 豁免（连底线闸一起豁免） | ~~治理授权~~ → **已澄清** | ⚠️ 旧表述「需治理授权」**与事实不符**（见 `docs/preset-policy.md` §3.6 更正）：该能力**早已由 `preset_allow` 承担**且已在生产使用 ⇒ 不需新授权。真正缺的是**独立配置入口**，且建议**先拆 `preset_allow` 双语义**，档 2 随之自动落地 |
| `preset_allow` 子代侧语义残留双义 | 已知边界 | 子代侧语义**逐字保真**（豁免制），不影响正确性；若要彻底拆需独立立项 |
| `allow` 严格面（keep-only） | 默认关闭 | 保持关闭（启用会裁掉域 preset 自己的工具） |

