param([switch]$SkipBuild)
$ErrorActionPreference = 'Stop'
# Load the built-in modules of this host even if npm inherited another PowerShell version.
if ($PSVersionTable.PSVersion.Major -le 5) {
    Import-Module "$PSHOME\Modules\Microsoft.PowerShell.Utility\Microsoft.PowerShell.Utility.psd1"
    Import-Module "$PSHOME\Modules\Microsoft.PowerShell.Archive\Microsoft.PowerShell.Archive.psd1"
}
Set-Location (Split-Path -Parent $PSScriptRoot)
if (!$SkipBuild) {
    & node --test tests/engine.test.mjs
    if ($LASTEXITCODE -ne 0) {throw 'Logic checks failed'}
    & node tools/verify.mjs --limits
    if ($LASTEXITCODE -ne 0) {throw 'Content checks failed'}
    & node tests/models.mjs
    if ($LASTEXITCODE -ne 0) {throw 'Experiment checks failed'}
    & '.\tools\desktop.ps1' -Release
}
& node tools/syllabus.mjs
if ($LASTEXITCODE -ne 0) {throw 'Syllabus generation failed'}
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem

function Write-VerifiedArchive([string]$outputPath, [System.Collections.IDictionary]$entries) {
    $fullPath = [IO.Path]::GetFullPath((Join-Path (Get-Location).Path $outputPath))
    $fileStream = [IO.File]::Open($fullPath, [IO.FileMode]::Create, [IO.FileAccess]::ReadWrite)
    try {
        $archive = [IO.Compression.ZipArchive]::new($fileStream, [IO.Compression.ZipArchiveMode]::Create, $true, [Text.Encoding]::UTF8)
        try {
            foreach ($entry in $entries.Keys) {
                if ($entry.StartsWith('/') -or $entry.Contains('..') -or $entry.Contains(':')) {throw "Invalid entry $entry"}
                $path = (Resolve-Path -LiteralPath $entries[$entry]).Path
                [IO.Compression.ZipFileExtensions]::CreateEntryFromFile($archive, $path, $entry, [IO.Compression.CompressionLevel]::Optimal) | Out-Null
            }
        } finally { $archive.Dispose() }
        $fileStream.Position=0
        $test = [IO.Compression.ZipArchive]::new($fileStream, [IO.Compression.ZipArchiveMode]::Read, $true, [Text.Encoding]::UTF8)
        try {
            if ($test.Entries.Count -ne $entries.Count) {throw 'Incorrect number of files'}
            foreach ($item in $test.Entries) {
                $inputStream = $item.Open()
                try { $actual = (Get-FileHash -InputStream $inputStream -Algorithm SHA256).Hash }
                finally { $inputStream.Dispose() }
                if ($actual -ne (Get-FileHash -LiteralPath $entries[$item.FullName] -Algorithm SHA256).Hash) {throw "Archive differs: $($item.FullName)"}
            }
        } finally { $test.Dispose() }
    } finally { $fileStream.Dispose() }
    Write-Output "$outputPath / $($entries.Count) files verified / $((Get-Item -LiteralPath $fullPath).Length) bytes"
}
$root=(Get-Location).Path
$desktopDir='build\release-app'
$app=[ordered]@{}
foreach ($item in @('PyGrove.exe','WebView2Loader.dll','Microsoft.Web.WebView2.Core.dll','Microsoft.Web.WebView2.WinForms.dll','THIRD-PARTY-NOTICES.txt','LICENSE')){
    $app[$item]=Join-Path $desktopDir $item
}
$guide=(Get-ChildItem -LiteralPath $desktopDir -Filter '*.txt' -File | Where-Object {$_.Name -ne 'THIRD-PARTY-NOTICES.txt'})
if ($guide.Count -ne 1){throw 'Missing getting started guide'}
$app[$guide.Name]=$guide.FullName
$app['课程与知识点.md']='课程与知识点.md'
Write-VerifiedArchive 'PyGrove-Windows-x64.zip' $app

$web=[ordered]@{
    'index.html'='index.html'
    'LICENSE'='LICENSE'
    'THIRD-PARTY-NOTICES.txt'='build\web-notices.txt'
    '浏览器版说明.txt'='浏览器版说明.txt'
    '课程与知识点.md'='课程与知识点.md'
}
Write-VerifiedArchive 'PyGrove-Web.zip' $web

$source=[ordered]@{}
foreach ($dir in @('assets','data','desktop','runtime','src','tools','tests','预览','licenses')){
    if ($dir -eq '预览' -and !(Test-Path -LiteralPath $dir)){continue}
    foreach ($f in Get-ChildItem -LiteralPath $dir -Recurse -File){
        $rel=$f.FullName.Substring($root.Length+1).Replace('\','/')
        $source["PyGrove/$rel"]=$f.FullName
    }
}
foreach ($f in @('README.md','DESIGN.md','CONTRIBUTING.md','LICENSE','课程与知识点.md','.gitignore','.gitattributes','package.json','package-lock.json','浏览器版说明.txt',$guide.Name)){
    $source["PyGrove/$f"]=Join-Path $root $f
}
$source['PyGrove/THIRD-PARTY-NOTICES.txt']=Join-Path $desktopDir 'THIRD-PARTY-NOTICES.txt'
Write-VerifiedArchive 'PyGrove-source.zip' $source

$hashes=foreach ($zip in @('PyGrove-Windows-x64.zip','PyGrove-Web.zip','PyGrove-source.zip')) {
    $hash=(Get-FileHash -LiteralPath $zip -Algorithm SHA256).Hash.ToLowerInvariant()
    "$hash  $zip"
}
[IO.File]::WriteAllText((Join-Path $root 'SHA256SUMS.txt'), ($hashes -join "`n")+"`n", [Text.Encoding]::ASCII)
