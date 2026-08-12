param(
    [string]$GameDir,
    [switch]$NoLaunchPrompt
)

$ErrorActionPreference = "Stop"

$TrainerName = "KNG_SimpleCheatPanel"
$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$PluginSource = Join-Path $ScriptDir "plugins\$TrainerName.js"
. (Join-Path $ScriptDir "game_locator.ps1")

function Read-TextUtf8($Path) {
    return [System.IO.File]::ReadAllText($Path, [System.Text.Encoding]::UTF8)
}

function Write-TextUtf8($Path, $Text) {
    $utf8NoBom = New-Object System.Text.UTF8Encoding($false)
    [System.IO.File]::WriteAllText($Path, $Text, $utf8NoBom)
}

if (!(Test-Path $PluginSource)) {
    throw "Missing plugin file: $PluginSource"
}

$GameDir = Find-GameDir -ScriptDir $ScriptDir -PreferredPath $GameDir
$PluginsJs = Join-Path $GameDir "www\js\plugins.js"
$PluginTarget = Join-Path $GameDir "www\js\plugins\$TrainerName.js"
$BackupDir = Join-Path $GameDir "www\js\Backup_by_trainer_installer"
$stamp = Get-Date -Format "yyyyMMdd_HHmmss"

New-Item -ItemType Directory -Force -Path $BackupDir | Out-Null
Copy-Item -LiteralPath $PluginsJs -Destination (Join-Path $BackupDir "plugins.js.$stamp.bak") -Force
if (Test-Path $PluginTarget) {
    Copy-Item -LiteralPath $PluginTarget -Destination (Join-Path $BackupDir "$TrainerName.js.$stamp.bak") -Force
}

Copy-Item -LiteralPath $PluginSource -Destination $PluginTarget -Force

$text = Read-TextUtf8 $PluginsJs
$pattern = '(?ms),?\s*\{\s*"name"\s*:\s*"' + [regex]::Escape($TrainerName) + '"\s*,\s*"status"\s*:\s*(?:true|false)\s*,\s*"description"\s*:\s*".*?"\s*,\s*"parameters"\s*:\s*\{\s*\}\s*\}\s*'
$text = [regex]::Replace($text, $pattern, "")
$entry = '{"name":"' + $TrainerName + '","status":true,"description":"Simple trainer panel for sister simple life","parameters":{}}'
$text = [regex]::Replace($text.TrimEnd(), '\s*\]\s*;\s*$', ",`r`n$entry`r`n];")
Write-TextUtf8 $PluginsJs $text

Write-Host ""
Write-Host "Installed successfully."
Write-Host "Game folder: $GameDir"
Write-Host "Backup folder: $BackupDir"
Write-Host ""
Write-Host "Hotkeys in game:"
Write-Host "F1/Insert panel, F2-F11 features, F12 recommended mode."
Write-Host "Numpad 0-9 also work."
Write-Host ""

if (-not $NoLaunchPrompt) {
    $launch = Read-Host "Launch the game now? (Y/N)"
    if ($launch -match '^(y|Y)') {
        Start-Process -FilePath (Join-Path $GameDir "Game.exe") -WorkingDirectory $GameDir
    }
}
