param(
    [string]$GameDir
)

$ErrorActionPreference = "Stop"

$TrainerName = "KNG_SimpleCheatPanel"
$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
. (Join-Path $ScriptDir "game_locator.ps1")

function Read-TextUtf8($Path) {
    return [System.IO.File]::ReadAllText($Path, [System.Text.Encoding]::UTF8)
}

function Write-TextUtf8($Path, $Text) {
    $utf8NoBom = New-Object System.Text.UTF8Encoding($false)
    [System.IO.File]::WriteAllText($Path, $Text, $utf8NoBom)
}

function Unpatch-HotbarCooldown($GameDir, $BackupDir, $Stamp) {
    $hotbarPath = Join-Path $GameDir "www\js\plugins\Hendrix_Hotbar_Creator.js"
    if (!(Test-Path $hotbarPath)) { return }
    $text = Read-TextUtf8 $hotbarPath
    if ($text -notmatch "KNG_SimpleCheatPanel no-cooldown patch") { return }

    Copy-Item -LiteralPath $hotbarPath -Destination (Join-Path $BackupDir "Hendrix_Hotbar_Creator.js.before_uninstall.$Stamp.bak") -Force
    $text = $text.Replace("        // KNG_SimpleCheatPanel no-cooldown patch`r`n        if (window.KNGSimpleCheatPanel && window.KNGSimpleCheatPanel.state && window.KNGSimpleCheatPanel.state.noCooldown) return false;`r`n", "")
    $text = $text.Replace("        // KNG_SimpleCheatPanel no-cooldown patch`r`n        if (window.KNGSimpleCheatPanel && window.KNGSimpleCheatPanel.state && window.KNGSimpleCheatPanel.state.noCooldown) return;`r`n", "")
    $text = [regex]::Replace($text, "(?s)\s*// KNG_SimpleCheatPanel no-cooldown helper v2\s*function kngNoCooldownEnabled\(\) \{.*?\n\s*\}\s*\n\s*function kngClearAllCooldowns\(\) \{.*?\n\s*\}\s*\n", "`r`n")
    $text = $text.Replace("        // KNG_SimpleCheatPanel no-cooldown patch`r`n        if (kngNoCooldownEnabled()) {`r`n            kngClearAllCooldowns();`r`n            return false;`r`n        }`r`n", "")
    $text = $text.Replace("        // KNG_SimpleCheatPanel no-cooldown patch`r`n        if (kngNoCooldownEnabled()) {`r`n            kngClearAllCooldowns();`r`n            return;`r`n        }`r`n", "")
    $text = $text.Replace("        kngClearAllCooldowns();`r`n", "")
    Write-TextUtf8 $hotbarPath $text
}

$GameDir = Find-GameDir -ScriptDir $ScriptDir -PreferredPath $GameDir
$PluginsJs = Join-Path $GameDir "www\js\plugins.js"
$PluginTarget = Join-Path $GameDir "www\js\plugins\$TrainerName.js"
$BackupDir = Join-Path $GameDir "www\js\Backup_by_trainer_installer"
$stamp = Get-Date -Format "yyyyMMdd_HHmmss"

New-Item -ItemType Directory -Force -Path $BackupDir | Out-Null
Copy-Item -LiteralPath $PluginsJs -Destination (Join-Path $BackupDir "plugins.js.before_uninstall.$stamp.bak") -Force
Unpatch-HotbarCooldown $GameDir $BackupDir $stamp

$text = Read-TextUtf8 $PluginsJs
$pattern = '(?ms),?\s*\{\s*"name"\s*:\s*"' + [regex]::Escape($TrainerName) + '"\s*,\s*"status"\s*:\s*(?:true|false)\s*,\s*"description"\s*:\s*".*?"\s*,\s*"parameters"\s*:\s*\{\s*\}\s*\}\s*'
$text = [regex]::Replace($text, $pattern, "")
$text = [regex]::Replace($text, ',\s*\]\s*;\s*$', "`r`n];")
Write-TextUtf8 $PluginsJs $text

if (Test-Path $PluginTarget) {
    Remove-Item -LiteralPath $PluginTarget -Force
}

Write-Host ""
Write-Host "Uninstalled successfully."
Write-Host "Game folder: $GameDir"
Write-Host "Backup folder: $BackupDir"
