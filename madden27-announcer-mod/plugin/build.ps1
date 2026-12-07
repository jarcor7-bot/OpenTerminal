# Builds and (optionally) installs the announcer load-test plugin (Madden 27 / College Football 27).
# Run on your Windows PC from this folder:
#   powershell -ExecutionPolicy Bypass -File .\build.ps1 -FrostyFolder "C:\Path\To\Frosty" -Install
# -FrostyFolder is your mod manager's folder: the one containing FrostyCore.dll and FrostySdk.dll
# (Frosty Mod Manager for Madden 27, MMC / MMCModManager.exe for College Football 27).
# Run it once per mod manager if you use both.
param(
    [Parameter(Mandatory = $true)][string]$FrostyFolder,
    [switch]$Install
)
$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot

# The C# compiler that ships with Windows (.NET Framework 4); no Visual Studio needed.
$csc = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
if (-not (Test-Path $csc)) { throw "C# compiler not found at $csc. Install .NET Framework 4.8 from Microsoft." }
foreach ($name in 'FrostyCore.dll', 'FrostySdk.dll') {
    if (-not (Test-Path (Join-Path $FrostyFolder $name))) {
        throw "$name not found in $FrostyFolder. Use the folder that contains FrostyModManager.exe or MMCModManager.exe."
    }
}

# The probe DLL is prebuilt (see build-native.sh); refuse a file that differs from the recorded hash.
$native = Join-Path $root 'bin\MaddenAnnouncerProbe.dll'
$hash = (Get-FileHash -Algorithm SHA256 $native).Hash
$recorded = (Get-Content (Join-Path $root 'bin\MaddenAnnouncerProbe.dll.sha256') -Raw).Trim()
if ($hash -ne $recorded) { throw "bin\MaddenAnnouncerProbe.dll does not match bin\MaddenAnnouncerProbe.dll.sha256." }

$obj = Join-Path $root 'obj'
$out = Join-Path $root 'dist\Plugins'
New-Item -ItemType Directory -Force $obj, (Join-Path $out 'MaddenAnnouncer') | Out-Null
"namespace MaddenAnnouncer { internal static class BuildInfo { public const string NativeSha256 = `"$hash`"; } }" |
    Set-Content -Encoding UTF8 (Join-Path $obj 'BuildInfo.cs')

& $csc /nologo /target:library /platform:x64 /optimize+ `
    ('/out:' + (Join-Path $out 'MaddenAnnouncer.dll')) `
    ('/reference:' + (Join-Path $FrostyFolder 'FrostyCore.dll')) `
    ('/reference:' + (Join-Path $FrostyFolder 'FrostySdk.dll')) `
    (Join-Path $root 'src\AnnouncerPlugin.cs') (Join-Path $obj 'BuildInfo.cs')
if ($LASTEXITCODE -ne 0) { throw 'C# build failed (see the errors above).' }
Copy-Item $native (Join-Path $out 'MaddenAnnouncer\MaddenAnnouncerProbe.dll') -Force
Write-Host "Built $out"

if ($Install) {
    $plugins = Join-Path $FrostyFolder 'Plugins'
    if (-not (Test-Path $plugins)) { throw "No Plugins folder in $FrostyFolder." }
    if (Get-Process -Name 'FrostyModManager', 'MMCModManager' -ErrorAction SilentlyContinue) { throw 'Close the mod manager (Frosty Mod Manager / MMC) first.' }
    Copy-Item (Join-Path $out 'MaddenAnnouncer.dll') $plugins -Force
    New-Item -ItemType Directory -Force (Join-Path $plugins 'MaddenAnnouncer') | Out-Null
    Copy-Item (Join-Path $out 'MaddenAnnouncer\MaddenAnnouncerProbe.dll') (Join-Path $plugins 'MaddenAnnouncer') -Force
    Write-Host "Installed into $plugins. Logs will appear in $plugins\MaddenAnnouncer."
}
