# Pomodoro Fix - 一键部署
# 用法: 右键 -> 使用 PowerShell 运行
# 自动备份原版 DLL 并替换为修复版

$gameDir = "$PSScriptRoot"
if (-not (Test-Path "$gameDir\MemoryOfMemorie.exe")) {
    # 尝试找 Steam 库
    $gameDir = "E:\SteamLibrary\steamapps\common\Memory_of_Memorie"
    if (-not (Test-Path "$gameDir\MemoryOfMemorie.exe")) {
        Write-Host "请将此脚本放在游戏根目录运行" -ForegroundColor Red
        pause; exit 1
    }
}

$dllDir = "$gameDir\BepInEx\plugins\MemoryOfMemorieCodexBridge"
$dll = "$dllDir\MemoryOfMemorieCodexBridge.dll"
$fixDll = "$PSScriptRoot\MemoryOfMemorieCodexBridge.dll"

if (-not (Test-Path $fixDll)) {
    Write-Host "未找到修复版 DLL，请将 MemoryOfMemorieCodexBridge.dll 放在脚本同目录" -ForegroundColor Red
    pause; exit 1
}

# 确保 Wallpaper 关闭
$cfg = "$dllDir\config.json"
if (Test-Path $cfg) {
    $json = Get-Content $cfg -Raw | ConvertFrom-Json
    if ($json.Wallpaper.Enabled) {
        $json.Wallpaper.Enabled = $false
        $json | ConvertTo-Json -Depth 5 | Set-Content $cfg -Encoding utf8
        Write-Host "已关闭 Wallpaper 模式" -ForegroundColor Yellow
    }
}

# 备份（仅首次）
if (-not (Test-Path "$dll.orig")) {
    Copy-Item $dll "$dll.orig" -Force
    Write-Host "已备份原版 DLL -> .orig" -ForegroundColor Green
}

# 部署修复版
Copy-Item $fixDll $dll -Force
Write-Host "修复版 DLL 已部署" -ForegroundColor Green
Write-Host "重启游戏生效" -ForegroundColor Cyan
pause
