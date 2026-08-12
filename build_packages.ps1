$ErrorActionPreference = "Stop"

$RepoRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$DistDir = Join-Path $RepoRoot "dist"
$Packages = @(
    @{ Source = "tools\yellow-game-trainer"; Archive = "yellow-game-trainer.zip" },
    @{ Source = "tools\witch30-save21"; Archive = "witch30-save21.zip" }
)

New-Item -ItemType Directory -Force -Path $DistDir | Out-Null

foreach ($package in $Packages) {
    $sourceDir = Join-Path $RepoRoot $package.Source
    $archivePath = Join-Path $DistDir $package.Archive

    if (-not (Test-Path -LiteralPath $sourceDir -PathType Container)) {
        throw "Package source was not found: $sourceDir"
    }

    Compress-Archive -Path (Join-Path $sourceDir "*") -DestinationPath $archivePath -CompressionLevel Optimal -Force
    Write-Host "Built: $archivePath"
}
