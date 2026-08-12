$ErrorActionPreference = "Stop"

try {
    [Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)
} catch {
}

function Write-Info($message) {
    Write-Host "[INFO] $message"
}

function Write-Ok($message) {
    Write-Host "[OK] $message" -ForegroundColor Green
}

function Write-Warn($message) {
    Write-Host "[TIP] $message" -ForegroundColor Yellow
}

function Show-ManualHelp {
    Write-Host ""
    Write-Warn "If auto import fails, try this:"
    Write-Host "1. Open the game."
    Write-Host "2. Start the game and pass the opening story."
    Write-Host "3. Save once in game."
    Write-Host "4. Run this script again."
    Write-Host ""
    Write-Host "Manual folder:"
    Write-Host "   $script:TargetDir"
    Write-Host "Then drag savedata21.json from this folder into it and overwrite."
}

$saveFileName = "savedata21.json"
$sourceFile = Join-Path -Path $PSScriptRoot -ChildPath $saveFileName

$appDataRoot = Join-Path -Path $env:USERPROFILE -ChildPath "AppData\LocalLow"
$targetDir = Join-Path -Path $appDataRoot -ChildPath "eroflashclub\witch30\Savedata"
$script:TargetDir = $targetDir
$targetFile = Join-Path -Path $targetDir -ChildPath $saveFileName

Write-Host "=============================================="
Write-Host " witch30 savedata21 one-click importer"
Write-Host "=============================================="
Write-Host ""

if (-not (Test-Path -LiteralPath $sourceFile -PathType Leaf)) {
    throw "$saveFileName was not found next to this script. Extract the whole folder and run again."
}

Write-Info "Target save folder: $targetDir"

if (-not (Test-Path -LiteralPath $targetDir -PathType Container)) {
    Write-Warn "Save folder was not found. Creating it now."
    New-Item -ItemType Directory -Force -Path $targetDir | Out-Null
}

if (Test-Path -LiteralPath $targetFile -PathType Leaf) {
    $timestamp = Get-Date -Format "yyyyMMdd_HHmmss"
    $backupDir = Join-Path -Path $targetDir -ChildPath "Backup_by_save_injector"
    $backupFile = Join-Path -Path $backupDir -ChildPath "$saveFileName.bak_$timestamp"

    New-Item -ItemType Directory -Force -Path $backupDir | Out-Null
    Copy-Item -LiteralPath $targetFile -Destination $backupFile -Force
    Write-Ok "Old save backed up: $backupFile"
} else {
    Write-Warn "No old $saveFileName was found. A new save file will be placed."
}

Copy-Item -LiteralPath $sourceFile -Destination $targetFile -Force

$sourceHash = (Get-FileHash -Algorithm SHA256 -LiteralPath $sourceFile).Hash
$targetHash = (Get-FileHash -Algorithm SHA256 -LiteralPath $targetFile).Hash

if ($sourceHash -ne $targetHash) {
    throw "Hash check failed after copy. Please copy $saveFileName manually."
}

Write-Ok "Import success: $targetFile"
Write-Host ""
Write-Info "Open the game and check save slot 21."

try {
    Start-Process explorer.exe -ArgumentList "`"$targetDir`""
} catch {
    Write-Warn "The save was imported, but the folder could not be opened automatically."
}

exit 0

trap {
    Write-Host ""
    Write-Host "[ERROR] $($_.Exception.Message)" -ForegroundColor Red
    Show-ManualHelp
    exit 1
}
