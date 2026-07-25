# Memory of Memorie 番茄钟

Hana 插件 ID: `memory-of-memorie-pomodoro`
作者: [Halo](https://github.com/Halo0sama) & Hanako

将 Memory of Memorie 游戏与 AI Agent 的工作节奏自动同步——当 Agent 开始处理请求时，游戏中的番茄钟自动启动，人物开始工作动画；当 Agent 完成工作时，番茄钟自动停止，人物也随之休息。

## 前置条件

1. 已安装 [Memory of Memorie](https://store.steampowered.com/app/4337440/) 游戏
2. 已安装 [Memory of Memorie Codex Bridge](https://github.com/Chizer77/Memory-of-Memorie-Codex-Bridge) v0.3.0+ 游戏插件（BepInEx）
3. 游戏正在运行，HTTP API 已启动（默认 `http://127.0.0.1:29461/`）

## 功能

- 🍅 **自动同步**: 通过 EventBus 监听 Agent 工作状态，自动启动/停止游戏番茄钟
- 🛠 **手动控制**: 提供 start-pomodoro / stop-pomodoro / pomodoro-status 三个工具供显式调用
- 📋 **Skill 指令**: 内置 SKILL.md，指导 Agent 在工作开始/结束时自动调用番茄钟
- 🔌 **全平台兼容**: Based on the [Memory of Memorie Codex Bridge](https://github.com/Chizer77/Memory-of-Memorie-Codex-Bridge) 的统一 HTTP API，Hana、Codex、Claude Code、OpenCode 均可使用。
  - **Hana Agent**：安装本插件，通过 EventBus 自动同步工作状态 + Skill 指令兜底，无需手动操作。
  - **Codex / Claude Code / OpenCode**：使用 Codex Bridge 自带的 [hooks](https://github.com/Chizer77/Memory-of-Memorie-Codex-Bridge/blob/main/hooks/README.md) 直接调用 API，无需本插件。

## 工具

| 工具 | 描述 |
|------|------|
| `start-pomodoro` | 启动番茄钟，可选 `minutes` 参数 |
| `stop-pomodoro` | 停止番茄钟 |
| `pomodoro-status` | 查看番茄钟当前状态 |

## 配置

通过 Hana 插件设置界面修改：

- `gameApiUrl`: 游戏 API 地址（默认 `http://127.0.0.1:29461/`）
- `workMinutes`: 默认工作时长（默认 25 分钟）
- `enableAutoStart`: 自动启动开关（默认 true）
- `enableAutoStop`: 自动停止开关（默认 true）

## 工作原理

```
Agent 开始工作
    │
    ├─→ EventBus 检测到活动 ──→ 自动 POST /v1/commands {id:"pomodoro.ui-start"}
    │
    ├─→ Skill 指令兜底 ──→ Agent 调用 start-pomodoro 工具
    │
    ▼
游戏人物开始工作动画 + 番茄钟倒计时

    ...（Agent 处理请求中）...

Agent 完成工作
    │
    ├─→ EventBus 检测到空闲 ──→ 自动 POST /v1/commands {id:"pomodoro.ui-stop"}
    │
    ├─→ Skill 指令兜底 ──→ Agent 调用 stop-pomodoro 工具
    │
    ▼
游戏人物停止工作 + 番茄钟结算
```

双轨机制确保即使 EventBus 自动检测失效，Skill 指令也能保证番茄钟正常工作。

## 安装游戏插件

```powershell
# 1. 下载最新 Release
# https://github.com/Chizer77/Memory-of-Memorie-Codex-Bridge/releases/latest

# 2. 解压到游戏目录
Expand-Archive -Path "Memory-of-Memorie-Codex-Bridge-v0.3.0-*.zip" -DestinationPath "E:\SteamLibrary\steamapps\common\Memory_of_Memorie" -Force

# 3. 启动游戏一次（生成 BepInEx interop 文件）
# 4. 验证 API: Invoke-RestMethod http://127.0.0.1:29461/health
```

## 许可

GPL-3.0-or-later

本项目部分代码移植自 Memory of Memorie Codex Bridge：https://github.com/Chizer77/Memory-of-Memorie-Codex-Bridge
在 DeepSeek V4 的协助下完成开发。
