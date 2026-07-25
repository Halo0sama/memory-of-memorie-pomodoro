# Memory of Memorie Pomodoro Fix

修复 Codex Bridge 番茄钟启停失效的问题。基于 Chizer77 的 [Memory of Memorie Codex Bridge](https://github.com/Chizer77/Memory-of-Memorie-Codex-Bridge) v0.3.0。

## 问题

原版通过 `Button.Press()` 触发番茄钟，但游戏按钮的 `onClick` 为空（游戏使用 R3 ReactiveProperty 状态机，不走 Unity Button 事件链），导致命令发出但计时器不动。

## 修复

改动 `PomodoroController.PressPomodoroButton()` 方法，绕过按钮事件，直接操作 `PomodoroTimerView` 内部状态机：

- **Start**：设 `m_stateRP.Value = State.Working (1)`
- **Stop**：调 `PauseTimer()` + 设 `m_stateRP.Value = State.Default (0)`

## 安装

1. 备份 `BepInEx/plugins/MemoryOfMemorieCodexBridge/MemoryOfMemorieCodexBridge.dll`
2. 用本目录的 `MemoryOfMemorieCodexBridge.dll` 替换
3. 确保 `config.json` 中 `Wallpaper.Enabled` 为 `false`
4. 重启游戏

每次游戏更新或被 Steam 文件校验还原后，重新替换 DLL 即可。也可运行 `部署修复.ps1` 自动备份和部署。

## 许可

GPL-3.0-or-later

本项目部分代码移植自 Memory of Memorie Codex Bridge：https://github.com/Chizer77/Memory-of-Memorie-Codex-Bridge
在 DeepSeek V4 的协助下完成开发。

修复者：[Halo](https://github.com/Halo0sama) & Hanako
