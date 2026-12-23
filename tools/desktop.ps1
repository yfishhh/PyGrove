param([switch]$Smoke,[switch]$SkipWeb,[switch]$Release)
$ErrorActionPreference = 'Stop'
# Load the built-in modules of this host even if npm inherited another PowerShell version.
if ($PSVersionTable.PSVersion.Major -le 5) {
    Import-Module "$PSHOME\Modules\Microsoft.PowerShell.Utility\Microsoft.PowerShell.Utility.psd1"
    Import-Module "$PSHOME\Modules\Microsoft.PowerShell.Archive\Microsoft.PowerShell.Archive.psd1"
}
Set-Location (Split-Path -Parent $PSScriptRoot)
if (!$SkipWeb) {
    & node tools/build.mjs
    if ($LASTEXITCODE -ne 0) {throw 'Web build failed'}
}
$version = '1.0.4402.50'
$hash = 'CE932A5FC2E49A050839434EEC3D31F8FF0B7CB8E2FFCC79CB541B256F4B1F2B'
if (!(Test-Path -LiteralPath 'build\webview2.zip')) {
    Invoke-WebRequest -Uri "https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/$version/microsoft.web.webview2.$version.nupkg" -OutFile 'build\webview2.zip'
}
if ((Get-FileHash -LiteralPath 'build\webview2.zip').Hash -ne $hash) {throw 'WebView2 SDK hash mismatch'}
if (!(Test-Path -LiteralPath 'build\sdk\lib\net462\Microsoft.Web.WebView2.Core.dll')) {
    Expand-Archive -LiteralPath 'build\webview2.zip' -DestinationPath 'build\sdk'
}
if ($Smoke -and $Release) {throw 'Choose either Smoke or Release'}
$dest = if ($Smoke) {'build\testapp'} elseif ($Release) {'build\release-app'} else {'app'}
New-Item -ItemType Directory -Path $dest -Force | Out-Null
$refs = @('Microsoft.Web.WebView2.Core.dll','Microsoft.Web.WebView2.WinForms.dll')
foreach ($ref in $refs) {Copy-Item -LiteralPath "build\sdk\lib\net462\$ref" -Destination $dest -Force}
Copy-Item -LiteralPath 'build\sdk\runtimes\win-x64\native\WebView2Loader.dll' -Destination $dest -Force
$compiler = "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
$flags = @('/nologo','/codepage:65001','/target:winexe','/platform:x64','/optimize+','/win32manifest:desktop\app.manifest','/win32icon:build\PyGrove.ico','/resource:index.html,index.html','/reference:System.Web.Extensions.dll','/reference:System.Windows.Forms.dll','/reference:System.Drawing.dll',"/out:$dest\PyGrove.exe")
foreach ($ref in $refs) {$flags += "/reference:$dest\$ref"}
if ($Smoke) {$flags += '/define:SMOKE','tests\Smoke.cs'}
& $compiler @flags desktop\App.cs
if ($LASTEXITCODE -ne 0) {throw 'Native build failed'}
& node tools/notices.mjs $dest
if ($LASTEXITCODE -ne 0) {throw 'Third-party notices failed'}
Write-Output (Resolve-Path "$dest\PyGrove.exe").Path
