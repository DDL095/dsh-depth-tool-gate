# 统一 MCP 工具策略（tools.guard）

> 版本：随插件 v0.21.0 落地。配置键：`mcp_policy`（可选，缺省即零行为变化）。
> 相关：`docs/parameters.md`（键总表）、`docs/config-revision-guide.md`（怎么改配置）、`docs/tool-text-override.md`（只换文案不改可见性，与本策略正交）。

## 0. 一句话

`mcp_policy` 是一条**全局硬策略**：对**所有 agent**（主会话与全部子代），把指定的 MCP server / 指定的 MCP 工具，从**模型面**（发给模型的工具定义清单）与**执行面**（调用拦截）同时摘掉，并且**不被任何 preset 豁免集放行**。

缺省（键不存在 / 两个数组都空）= 策略未启用 = 插件行为与启用前**逐件相同**（见 §7 验收）。

## 1. 为什么需要它（它补的是哪个缺口）

宿主的工具面有两层：

| 层 | 谁注册进来的 | `tools.restrict({deny})` 能不能裁 |
|---|---|---|
| 继承层（inherited） | 全局注册的件，eager 加载的 MCP 工具在此 | **能** |
| 自有层（own） | `createScope(ctx, agent)` 作用域里注册的件，**on-demand 加载**的 MCP 工具在此 | **不能**（宿主 `visible()` 把自有层候选无条件并入，绕过 `admits()`） |

于是：把一个 MCP server 写进 `main_deny` / `baseline_deny` 只能裁掉**此刻已在面上**的名字；**之后**经 `load_tools` 按需加载进来的同名 server 工具仍然可见、仍然可调。`mcp_policy` 就是为这个缺口设的——它同时管住两件事：**模型面看不见**、**调也调不动**。

## 2. 配置

```jsonc
{
  "mcp_policy": {
    "deny_servers": ["some-server"],              // 禁用整组 server（两腿，见 §3）
    "deny_tools":   ["mcp__other__dangerous"],    // 精确禁用单件
    "hide_catalog": true                          // 连带作废 on-demand 目录段 mcp:<server>:tools
  }
}
```

| 字段 | 类型 | 语义 |
|---|---|---|
| `deny_servers` | `string[]` | server 名（不含 `mcp__` 前缀，如 `word-mcp-live`）。命中该 server 的**全部**工具（含之后注册的）被裁。 |
| `deny_tools` | `string[]` | 完整公共工具名（`mcp__<server>__<tool>`）。精确点名。 |
| `hide_catalog` | `boolean` | 为 `true` 时，把命中 server 的 on-demand **目录段** `mcp:<server>:tools` 一并作废（模型不再看到该 server 的目录）。 |

非法项（非字符串 / 空串 / 数组里混入非串）**忽略并告警**，合法项照常生效；经面板 / `save` 通道写入时则**整次拒存**（`saveRejected("invalid", {field:"mcp_policy"})`），避免「半条策略落盘」。

## 3. 匹配规则：两条腿

1. **展开腿**：对当前已注册的 MCP 工具名逐件匹配 `deny_tools` 与 `deny_servers`（把已知名展开成精确集合）。
2. **前缀腿**：对 `mcp__<server>__` 做前缀匹配。server 名取第一个 `__` 之前的部分（server 名本身允许含 `-` 与 `_`）。

**为什么必须有前缀腿**：宿主的公共名在总长超过 64 字符时会在尾部追加哈希（`publicToolName`），raw↔public 反查**不可逆** ⇒ 对「还没注册进来的件」无法先算出名字再精确点名；只有前缀是可靠的。

两腿口径一致：**策略命中即裁，不看豁免集**。

## 4. 三个面各做什么

| 面 | 落点 | 行为 |
|---|---|---|
| 模型面（定义清单） | `filterOwnToolDefs` | 命中件**只从清单里删条目**，不改任何定义（留下的仍是原对象，宿主 `ToolStep.declares()` 的身份比对不破）；计数进 `status.context_gate.hiddenByMcp` |
| 目录段 | `deriveContextRule` / 上下文规则 | `hide_catalog` ⇒ 把 `section:mcp:<server>:tools` 塞进作废名单（复用既有段作废机制，不另造行级过滤） |
| 执行面 | `ownToolGuardDecision` / `ondemandGuardDecision` | 在所有既有豁免（FORCED / MCP / registered / preset 豁免）**之前**先判策略 ⇒ 自有层与按需加载件同样拒调 |
| 归因面 | `explain_gate` / `preview_gate` / `previewFace` | 新增归因档 `mcp_policy(统一 MCP 策略)`；`explain_gate` 返回体带 `mcpPolicy`；`status()` 带 `mcp_policy` |

## 5. 与既有机制的关系

| 机制 | 关系 |
|---|---|
| `main_deny` / `baseline_deny` / `*_extra_deny` / `preset_rules.deny` | 名单仍照旧工作；策略命中件被**追加并入**这些路径的负面名单（并入位置在豁免集减法**之后**） |
| `preset_allow` / `preset_extra_allow`（豁免集） | **不能放行策略命中的件**（全局硬策略）。理由：前缀腿在执行期无法逐件豁免，两腿口径必须一致 |
| keep-only（正面清单）模式 | 策略命中件同样从 `applicable` 剔除 |
| `tool_text_override` | 正交：只换发给模型的 description 文本，不改可见性 |
| 上下文治理（段 / 上下文 / 自有层工具） | 正交；`hide_catalog` 复用它的段作废通道 |
| on-demand guard（`attachOndemandGuard`） | 策略与该 guard 合成同一份策略（`unifyPolicy`），一处判定 |

## 6. 公共 API

```js
// 插件服务（ctx.get("depthToolGate").toolsGuard）
toolsGuard.check(agentId, toolName)   // 只读裁决：{ ok, hit, visible, callable, reason, layer, mode, source }
toolsGuard.policy(agentId)            // 只读：某 agent 的生效策略（与 explain_gate / 执法同源）
toolsGuard.scope(agentId, { deny, allow, prefixDeny })   // 写：会话级规则（随作用域失效，不落盘）
toolsGuard.globalDeny(names)          // 写：全局禁用（对所有 agent 生效，绕过 preset 维度，慎用）
toolsGuard.serverView(serverName)     // 只读：某 server 的策略视图
```

网关端点（面板与其它插件可调，与 host `remote-methods` 同步声明）：

- `toolsGuardCheck(agentId, toolName)`
- `toolsGuardPolicy(agentId)`

缺 `agentId` ⇒ 按**全局策略**判。面板「🏠 插件总览 → 🧩 统一 MCP 工具策略(只读)」即走这两个端点（只读，不改配置）。

## 7. 上线步骤与验收判据

1. **写配置**（`mcp_policy`）—— 走《配置修订规范》：先 `preview_gate` 仿真，再 `scripts/config-revise.mjs plan` / `apply`。
2. **重启宿主**：host 侧代码与策略缓存只在重启 / 重新装载后对**之后创建的 agent** 生效（已存在的会话不会追溯）。
3. **验收（逐条实测）**：
   - `explain_gate`：命中件的归因为 `mcp_policy(统一 MCP 策略)`；
   - 面板「🔍 生效面预览」：命中件不在面内；
   - `status().mcp_policy` 与 `context_gate.hiddenByMcp` 计数非零；
   - 试着调用命中件 ⇒ 拒绝理由含「统一 MCP 策略」。
4. **何时可以开 `toolLoading: on-demand`**：策略**先**落盘并验收通过之后再开。反序的话，on-demand 打开后新加载进来的件会走自有层——而自有层正是 `restrict` 裁不到的那一层（§1）。
5. **回滚**：删掉 `mcp_policy` 键（或把两个数组清空）即回到零行为变化，无需改代码。

## 8. 已知限制

- **配置只对之后创建的 agent 生效**（与所有名单键同口径）；已存在的会话需要重开。
- **`hide_catalog` 的字节收益取决于是否开了 on-demand**：eager 加载时目录段根本不存在 ⇒ 今天为 0 收益；它是**为 on-demand 准备的**。
- `toolsGuard.globalDeny` **绕过 preset 维度**（对所有 agent 一刀切），调用方自担风险，面板不提供该入口。
- 策略缓存 1s TTL：保存后立即失效（`invalidateMcpPolicyCache`），跨进程仍是「保存后下一次装载生效」。
