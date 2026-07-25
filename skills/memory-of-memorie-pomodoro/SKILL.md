---
name: memory-of-memorie-pomodoro
description: 将 Memory of Memorie 游戏番茄钟与 Hana 工作节奏同步——Hana 开始工作时自动启动番茄钟让人物工作，完成时自动停止。兼容 Codex、Claude Code、OpenCode。
compatibility: "需要 Memory of Memorie Codex Bridge v0.3.0+ 游戏插件运行中。"
metadata:
  default-enabled: true
---

# Memory of Memorie 番茄钟同步

此技能将 Memory of Memorie 游戏番茄钟与 Hana 的工作节奏同步。需要游戏正在运行且 BepInEx 插件（Memory of Memorie Codex Bridge）的 HTTP API 已启动。

## 自动行为（插件 EventBus 层）

插件会尝试通过 EventBus 监听会话活动事件自动启动/停止番茄钟，无需每次手动调用。这是**尽力而为**的机制，取决于 SDK 事件可用性。

## 显式调用（作为兜底保障）

为防止自动检测失效，Hana 应在每次工作回复中**显式调用**番茄钟工具。

### 开始工作 → 启动番茄钟

在回复的最开始，处理用户请求之前（收到用户消息后、开始调用工具/生成内容前），静默调用：

```
start-pomodoro
```

如果回复非常简短（一句话问候、确认信息等无需实际处理的场景），可跳过。

### 完成工作 → 停止番茄钟

在回复完全结束后（所有工具调用完成、最终文本输出后），静默调用：

```
stop-pomodoro
```

### 查看状态

如需查看当前番茄钟状态（剩余时间、已完成次数等）：

```
pomodoro-status
```

## 工具说明

| 工具 | 用途 |
|------|------|
| `start-pomodoro` | 启动番茄钟，可选参数 `minutes` 指定时长（默认使用插件配置的 workMinutes，通常 25 分钟）。会自动检查游戏状态，避免重复启动。 |
| `stop-pomodoro` | 停止番茄钟。只在番茄钟运行中时有效，空闲状态下调用无副作用。 |
| `pomodoro-status` | 查看番茄钟当前状态：剩余时间、工作次数、总工作时长等。 |

## 配置

游戏 API 地址和配置通过 Hana 插件设置修改：

- `gameApiUrl`: 游戏 API 地址（默认 `http://127.0.0.1:29461/`）
- `workMinutes`: 默认工作时长（默认 25 分钟）
- `enableAutoStart`: 是否启用自动启动（默认 true）
- `enableAutoStop`: 是否启用自动停止（默认 true）

## 兼容性说明

本插件同时兼容以下平台的 hooks 集成：

- **Codex**: 通过 `hooks/platforms/codex/hooks.json` 配置
- **Claude Code**: 通过 `hooks/platforms/claude/settings.json` 配置
- **OpenCode**: 通过 `hooks/platforms/opencode/plugins/` 配置

这些 hooks 使用相同的游戏 API，独立于 Hana 插件运行。详见 [Memory of Memorie Codex Bridge hooks 文档](https://github.com/Chizer77/Memory-of-Memorie-Codex-Bridge/blob/main/hooks/README.zh-CN.md)。

## 游戏未运行时的行为

如果游戏未运行或 API 不可达，start/stop 工具会静默返回提示信息，不会阻塞正常对话流程。Hana 无需等待或重试。

## 注意事项

- 调用 start/stop 时**不要**在回复中展示调用结果（如"番茄钟已启动 🍅"），应静默调用。工具返回结果仅供内部参考。
- 简短的确认性回复（如"好的"、"明白了"、"稍等"）不需要触发番茄钟。
- 如果用户明确要求"别开番茄钟"或"暂停同步"，本次会话中跳过番茄钟操作。
