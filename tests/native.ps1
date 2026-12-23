param([switch]$SkipWeb)
$ErrorActionPreference = 'Stop'
Set-Location (Split-Path -Parent $PSScriptRoot)
& '.\tools\desktop.ps1' -Smoke -SkipWeb:$SkipWeb
$smokeDir = Join-Path (Resolve-Path 'build').Path ('smoke-' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $smokeDir | Out-Null
$program = (Resolve-Path 'build\testapp\PyGrove.exe').Path
$job = Start-Process -FilePath $program -WorkingDirectory $smokeDir -WindowStyle Hidden -PassThru
if (!$job.WaitForExit(140000)) {
    if (!$job.HasExited) { $job.Kill() }
    throw 'Native smoke test timed out.'
}
Write-Output $smokeDir
$failed = Join-Path $smokeDir 'smoke-error.txt'
if (Test-Path -LiteralPath $failed) { throw ([IO.File]::ReadAllText($failed)) }
if ($job.ExitCode -ne 0) { throw "Application exit code $($job.ExitCode)" }
Get-Content -LiteralPath (Join-Path $smokeDir 'smoke-ok.txt') -Encoding UTF8
