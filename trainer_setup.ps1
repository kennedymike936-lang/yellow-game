param(
    [string]$GameDir,
    [switch]$Uninstall
)

$ErrorActionPreference = 'Stop'
$trainerName = 'KNG_SimpleCheatPanel'
$utf8 = New-Object System.Text.UTF8Encoding($false)

function Find-GameData([string]$Selection) {
    $base = Get-Item -LiteralPath $Selection
    if (-not $base.PSIsContainer) { $base = $base.Directory }
    foreach ($relative in @('bin\www', 'www', '.')) {
        $candidate = Join-Path $base.FullName $relative
        $systemFile = Join-Path $candidate 'data\System.json'
        $pluginsFile = Join-Path $candidate 'js\plugins.js'
        $engineFile = Join-Path $candidate 'js\rmmz_objects.js'
        if (!(Test-Path -LiteralPath $systemFile -PathType Leaf) -or
            !(Test-Path -LiteralPath $pluginsFile -PathType Leaf) -or
            !(Test-Path -LiteralPath $engineFile -PathType Leaf)) { continue }

        $version = [System.IO.File]::ReadAllText($systemFile) | ConvertFrom-Json
        if ($version.gameTitle -match '(?i)Unobtrusive (?:Sister|Girl).*?\bver\.?\s*1\.4\.\d+\b') {
            return (Get-Item -LiteralPath $candidate).FullName
        }
    }
    throw 'Choose the extracted Windows 1.4 RPG Maker MZ game folder.'
}

function Read-PluginList([string]$Text) {
    $config = [regex]::Match($Text, '(?s)\bvar\s+\$plugins\s*=\s*(\[.*\])\s*;\s*$')
    if (!$config.Success) { throw 'The game plugin list has an unsupported format.' }
    if ($PSVersionTable.PSVersion.Major -ge 7) {
        return (ConvertFrom-Json -InputObject $config.Groups[1].Value -AsHashtable)
    }
    Add-Type -AssemblyName System.Web.Extensions
    $decoder = New-Object System.Web.Script.Serialization.JavaScriptSerializer
    $decoder.MaxJsonLength = [int]::MaxValue
    return $decoder.DeserializeObject($config.Groups[1].Value)
}

function Write-Atomic([string]$Target, [byte[]]$Content, [string]$Backup) {
    $temporary = "$Target.$([guid]::NewGuid().ToString('N')).tmp"
    try {
        [System.IO.File]::WriteAllBytes($temporary, $Content)
        if (Test-Path -LiteralPath $Target) {
            [System.IO.File]::Replace($temporary, $Target, $Backup)
        } else {
            [System.IO.File]::Move($temporary, $Target)
        }
    } finally {
        if (Test-Path -LiteralPath $temporary) { [System.IO.File]::Delete($temporary) }
    }
}

if ([string]::IsNullOrWhiteSpace($GameDir)) {
    Add-Type -AssemblyName System.Windows.Forms
    $dialog = New-Object System.Windows.Forms.FolderBrowserDialog
    $dialog.Description = 'Select the extracted 1.4 game folder (the folder with Game.exe).'
    $dialog.ShowNewFolderButton = $false
    try {
        if ($dialog.ShowDialog() -ne [System.Windows.Forms.DialogResult]::OK) { return }
        $GameDir = $dialog.SelectedPath
    } finally { $dialog.Dispose() }
}

$dataRoot = Find-GameData $GameDir
$runtimeRoot = Split-Path -Parent $dataRoot
$topLevel = $runtimeRoot
if ((Split-Path -Leaf $runtimeRoot) -ieq 'bin') { $topLevel = Split-Path -Parent $runtimeRoot }
$possibleExecutables = @((Join-Path $topLevel 'Game.exe'), (Join-Path $runtimeRoot 'nw.exe'), (Join-Path $runtimeRoot 'Game.exe'))
foreach ($instance in Get-Process -Name Game,nw -ErrorAction SilentlyContinue) {
    if ($instance.Path -in $possibleExecutables) { throw 'Close the 1.4 game and run setup again.' }
}

$configPath = Join-Path $dataRoot 'js\plugins.js'
$pluginFile = Join-Path $dataRoot "js\plugins\$trainerName.js"
$pluginSource = Join-Path $PSScriptRoot "plugins\$trainerName.js"
$backupDir = Join-Path $dataRoot 'js\Backup_by_trainer_installer'
$sha = [System.Security.Cryptography.SHA256]::Create()
try {
    $lockId = [BitConverter]::ToString($sha.ComputeHash($utf8.GetBytes($configPath.ToUpperInvariant()))).Replace('-', '')
} finally { $sha.Dispose() }
$lock = New-Object System.Threading.Mutex($false, "KNG_Trainer14_$lockId")
$locked = $false
try {
    try { $locked = $lock.WaitOne(0) } catch [System.Threading.AbandonedMutexException] { $locked = $true }
    if (!$locked) { throw 'Another trainer setup is already using this folder.' }

    $original = [System.IO.File]::ReadAllText($configPath)
    $originalList = @(Read-PluginList $original)
    $trainerPattern = '(?s),?\s*\{\s*"name"\s*:\s*"' + [regex]::Escape($trainerName) + '"\s*,\s*"status"\s*:\s*(?:true|false)\s*,\s*"description"\s*:\s*"(?:[^"\\]|\\.)*"\s*,\s*"parameters"\s*:\s*\{\s*\}\s*\}'
    $changed = [regex]::Replace($original, $trainerPattern, '')
    $changed = [regex]::Replace($changed, '(?s)(\$plugins\s*=\s*\[)\s*,', '$1')
    $remaining = @($originalList | Where-Object { $_.name -cne $trainerName })
    $expected = $remaining.Count
    if (!$Uninstall) {
        $entry = '{"name":"' + $trainerName + '","status":true,"description":"Beginner trainer for 1.4","parameters":{}}'
        $separator = if ($expected) { ',' } else { '' }
        $changed = [regex]::Replace($changed, '\s*\]\s*;\s*$', "$separator`r`n$entry`r`n];`r`n")
        $expected++
    }
    $resultList = @(Read-PluginList $changed)
    $others = @($resultList | Where-Object { $_.name -cne $trainerName })
    if ($resultList.Count -ne $expected -or (ConvertTo-Json -InputObject $others -Depth 50 -Compress) -cne (ConvertTo-Json -InputObject $remaining -Depth 50 -Compress)) {
        throw 'Setup would change another plugin. The game files were left alone.'
    }

    New-Item -ItemType Directory -Force -Path $backupDir | Out-Null
    $stamp = (Get-Date -Format 'yyyyMMdd_HHmmss_fff') + '_' + [guid]::NewGuid().ToString('N').Substring(0, 6)
    $configBackup = Join-Path $backupDir "plugins.js.$stamp.bak"
    $pluginBackup = Join-Path $backupDir "$trainerName.js.$stamp.bak"
    if ($Uninstall) {
        if ($changed -cne $original) { Write-Atomic $configPath ($utf8.GetBytes($changed)) $configBackup }
        if (Test-Path -LiteralPath $pluginFile) { [System.IO.File]::Move($pluginFile, $pluginBackup) }
        Write-Host "Trainer removed from $dataRoot"
    } else {
        $pluginBytes = [System.IO.File]::ReadAllBytes($pluginSource)
        Write-Atomic $pluginFile $pluginBytes $pluginBackup
        try {
            if ($changed -cne $original) { Write-Atomic $configPath ($utf8.GetBytes($changed)) $configBackup }
        } catch {
            if (Test-Path -LiteralPath $pluginBackup) {
                Write-Atomic $pluginFile ([System.IO.File]::ReadAllBytes($pluginBackup)) (Join-Path $backupDir "setup_rollback.$stamp.bak")
            } else { [System.IO.File]::Delete($pluginFile) }
            throw
        }
        Write-Host "Trainer installed in $dataRoot"
        Write-Host 'Start the game and press F12 (or Numpad 0) for the recommended mode.'
    }
    Write-Host "Backups: $backupDir"
} finally {
    if ($locked) { $lock.ReleaseMutex() }
    $lock.Dispose()
}
