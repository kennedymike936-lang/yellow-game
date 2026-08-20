$script:TargetGameFolderName = "RJ01175290"
$script:TargetGameTitlePattern = "存在感薄弱|存在感薄い|简单生活|簡単生活"

function Test-GameDir($Path) {
    if ([string]::IsNullOrWhiteSpace($Path)) { return $false }

    $Path = $Path.Trim().Trim('"')
    if (Test-Path -LiteralPath $Path -PathType Leaf) {
        $Path = Split-Path -Parent $Path
    }

    return (Test-Path -LiteralPath (Join-Path $Path "Game.exe") -PathType Leaf) -and
           (Test-Path -LiteralPath (Join-Path $Path "www\js\plugins.js") -PathType Leaf) -and
           (Test-Path -LiteralPath (Join-Path $Path "www\js\plugins") -PathType Container)
}

function Resolve-GameDir($Path) {
    if ([string]::IsNullOrWhiteSpace($Path)) { return $null }

    $Path = $Path.Trim().Trim('"')
    if (Test-Path -LiteralPath $Path -PathType Leaf) {
        $Path = Split-Path -Parent $Path
    }

    if (Test-GameDir $Path) {
        return (Resolve-Path -LiteralPath $Path).Path
    }
    return $null
}

function Test-TargetGameIdentity($Path) {
    if (-not (Test-GameDir $Path)) { return $false }
    if ((Split-Path -Leaf $Path) -ieq $script:TargetGameFolderName) { return $true }
    if ($Path -match [regex]::Escape($script:TargetGameFolderName)) { return $true }

    $systemJson = Join-Path $Path "www\data\System.json"
    if (Test-Path -LiteralPath $systemJson -PathType Leaf) {
        try {
            $titleData = [System.IO.File]::ReadAllText($systemJson, [System.Text.Encoding]::UTF8)
            if ($titleData -match $script:TargetGameTitlePattern) { return $true }
        } catch {
        }
    }

    return $false
}

function Get-ShortcutTarget($Path) {
    try {
        if (-not (Test-Path -LiteralPath $Path -PathType Leaf)) { return $null }
        $shell = New-Object -ComObject WScript.Shell
        return $shell.CreateShortcut($Path).TargetPath
    } catch {
        return $null
    }
}

function Get-RunningGameDirs {
    $results = New-Object System.Collections.Generic.List[string]
    try {
        Get-CimInstance Win32_Process -Filter "Name='Game.exe' OR Name='nw.exe'" -ErrorAction Stop | ForEach-Object {
            $resolved = Resolve-GameDir $_.ExecutablePath
            if ($resolved -and -not $results.Contains($resolved)) {
                $results.Add($resolved)
            }
        }
    } catch {
        Get-Process -Name "Game", "nw" -ErrorAction SilentlyContinue | ForEach-Object {
            try {
                $resolved = Resolve-GameDir $_.Path
                if ($resolved -and -not $results.Contains($resolved)) {
                    $results.Add($resolved)
                }
            } catch {
            }
        }
    }
    return $results
}

function Get-ShortcutGameDirs {
    $results = New-Object System.Collections.Generic.List[string]
    $shortcutRoots = @(
        [Environment]::GetFolderPath("Desktop"),
        [Environment]::GetFolderPath("CommonDesktopDirectory"),
        [Environment]::GetFolderPath("StartMenu"),
        [Environment]::GetFolderPath("CommonStartMenu"),
        (Join-Path $env:APPDATA "Microsoft\Internet Explorer\Quick Launch\User Pinned")
    ) | Where-Object { $_ -and (Test-Path -LiteralPath $_ -PathType Container) } | Select-Object -Unique

    foreach ($root in $shortcutRoots) {
        Get-ChildItem -LiteralPath $root -Recurse -Filter "*.lnk" -ErrorAction SilentlyContinue | ForEach-Object {
            $shortcutLooksRight = ($_.BaseName -match $script:TargetGameTitlePattern) -or
                                  ($_.BaseName -match [regex]::Escape($script:TargetGameFolderName))
            if (-not $shortcutLooksRight) { return }

            $resolved = Resolve-GameDir (Get-ShortcutTarget $_.FullName)
            if ($resolved -and -not $results.Contains($resolved)) {
                $results.Add($resolved)
            }
        }
    }
    return $results
}

function Find-GameFolderUnderRoot($Root, $MaxDepth) {
    $results = Find-GameFoldersUnderRoot $Root $MaxDepth
    if ($results.Count -gt 0) { return $results[0] }
    return $null
}

function Find-GameFoldersUnderRoot($Root, $MaxDepth) {
    $results = New-Object System.Collections.Generic.List[string]
    if (-not (Test-Path -LiteralPath $Root -PathType Container)) { return $null }

    $queue = New-Object System.Collections.Queue
    $queue.Enqueue([pscustomobject]@{ Path = (Resolve-Path -LiteralPath $Root).Path; Depth = 0 })
    $skipNames = @('$Recycle.Bin', 'System Volume Information', 'Windows', 'WinSxS', 'node_modules')
    $visited = 0
    $timer = [System.Diagnostics.Stopwatch]::StartNew()

    while ($queue.Count -gt 0 -and $visited -lt 50000 -and $timer.Elapsed.TotalSeconds -lt 12) {
        $current = $queue.Dequeue()
        $visited++

        if ((Split-Path -Leaf $current.Path) -ieq $script:TargetGameFolderName) {
            $resolved = Resolve-GameDir $current.Path
            if ($resolved -and -not $results.Contains($resolved)) {
                $results.Add($resolved)
            }
        }

        if ($current.Depth -ge $MaxDepth) { continue }

        try {
            foreach ($child in [System.IO.Directory]::EnumerateDirectories($current.Path)) {
                $name = Split-Path -Leaf $child
                if ($skipNames -contains $name) { continue }

                try {
                    $attributes = [System.IO.File]::GetAttributes($child)
                    if (($attributes -band [System.IO.FileAttributes]::ReparsePoint) -ne 0) { continue }
                } catch {
                    continue
                }

                $queue.Enqueue([pscustomobject]@{ Path = $child; Depth = $current.Depth + 1 })
            }
        } catch {
        }
    }

    return $results
}

function Add-UniqueGameDir($List, $Path) {
    $resolved = Resolve-GameDir $Path
    if ($resolved -and -not $List.Contains($resolved)) {
        $List.Add($resolved)
    }
}

function Select-GameDir($Candidates, $SourceLabel, [switch]$AllowSingleUnidentified) {
    $unique = New-Object System.Collections.Generic.List[string]
    foreach ($candidate in @($Candidates)) {
        Add-UniqueGameDir $unique $candidate
    }

    if ($unique.Count -eq 0) { return $null }

    $identified = @($unique | Where-Object { Test-TargetGameIdentity $_ })
    if ($identified.Count -eq 1) {
        Write-Host "Found the game from ${SourceLabel}: $($identified[0])"
        return $identified[0]
    }

    if ($unique.Count -eq 1 -and $AllowSingleUnidentified) {
        Write-Host "Found one RPG Maker game from ${SourceLabel}: $($unique[0])"
        return $unique[0]
    }

    if ($identified.Count -gt 1) {
        Write-Host "Multiple matching game folders were found from ${SourceLabel}:"
        foreach ($candidate in $identified) {
            Write-Host " - $candidate"
        }
        Write-Host "To avoid installing into the wrong copy, drag the correct game folder onto install_trainer.cmd."
    }

    return $null
}

function Find-GameDir($ScriptDir, $PreferredPath) {
    foreach ($candidate in @($PreferredPath, $env:YELLOW_GAME_DIR, $ScriptDir, (Split-Path -Parent $ScriptDir))) {
        $resolved = Resolve-GameDir $candidate
        if ($resolved) {
            Write-Host "Found game folder: $resolved"
            return $resolved
        }
    }

    $runningDirs = @(Get-RunningGameDirs)
    $identifiedRunningDirs = @($runningDirs | Where-Object { Test-TargetGameIdentity $_ })
    if ($identifiedRunningDirs.Count -eq 1) {
        Write-Host "Found the running game: $($identifiedRunningDirs[0])"
        return $identifiedRunningDirs[0]
    }
    if ($runningDirs.Count -eq 1) {
        Write-Host "Found one running RPG Maker game: $($runningDirs[0])"
        return $runningDirs[0]
    }

    $shortcutDirs = @(Get-ShortcutGameDirs)
    $selected = Select-GameDir -Candidates $shortcutDirs -SourceLabel "a shortcut"
    if ($selected) {
        return $selected
    }

    $drives = @(Get-CimInstance Win32_LogicalDisk -Filter "DriveType=3" -ErrorAction SilentlyContinue | ForEach-Object { $_.DeviceID + "\" })
    if ($drives.Count -eq 0) {
        $drives = @(Get-PSDrive -PSProvider FileSystem | ForEach-Object { $_.Root })
    }

    $commonParents = @('', 'yx', 'Game', 'Games', 'RPG', 'RPGGame', 'DLsite', 'Downloads')
    $driveCandidates = New-Object System.Collections.Generic.List[string]
    foreach ($drive in $drives) {
        foreach ($parent in $commonParents) {
            $candidate = if ($parent) {
                Join-Path (Join-Path $drive $parent) $script:TargetGameFolderName
            } else {
                Join-Path $drive $script:TargetGameFolderName
            }
            Add-UniqueGameDir $driveCandidates $candidate
        }
    }
    $selected = Select-GameDir -Candidates $driveCandidates -SourceLabel "common drive locations"
    if ($selected) {
        return $selected
    }

    $userRoots = @(
        [Environment]::GetFolderPath("Desktop"),
        [Environment]::GetFolderPath("MyDocuments"),
        (Join-Path $env:USERPROFILE "Downloads")
    ) | Where-Object { $_ -and (Test-Path -LiteralPath $_ -PathType Container) } | Select-Object -Unique

    $userCandidates = New-Object System.Collections.Generic.List[string]
    foreach ($root in $userRoots) {
        $found = Find-GameFoldersUnderRoot $root 5
        foreach ($candidate in @($found)) {
            Add-UniqueGameDir $userCandidates $candidate
        }
    }
    $selected = Select-GameDir -Candidates $userCandidates -SourceLabel "user folders"
    if ($selected) {
        return $selected
    }

    $fullDriveCandidates = New-Object System.Collections.Generic.List[string]
    foreach ($drive in $drives) {
        $found = Find-GameFoldersUnderRoot $drive 4
        foreach ($candidate in @($found)) {
            Add-UniqueGameDir $fullDriveCandidates $candidate
        }
    }
    $selected = Select-GameDir -Candidates $fullDriveCandidates -SourceLabel "fixed drives"
    if ($selected) {
        return $selected
    }

    Write-Host "Game folder was not found automatically."
    Write-Host "Start the game and run this installer again, or drag/paste the game folder below."
    $manual = Read-Host "Game folder"
    $resolved = Resolve-GameDir $manual
    if ($resolved) { return $resolved }
    throw "Invalid game folder. It must contain Game.exe and www\js\plugins.js"
}
