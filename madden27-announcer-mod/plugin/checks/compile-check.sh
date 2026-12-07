#!/usr/bin/env bash
# Compiles the plugin as C# 5 against stand-in Frosty types (needs mono-mcs),
# then runs the settings parser checks. Catches syntax and API mistakes before
# a Windows build; it does not prove the plugin works with real Frosty.
set -euo pipefail
cd "$(dirname "$0")/.."
out=$(mktemp -d)
printf 'namespace MaddenAnnouncer { internal static class BuildInfo { public const string NativeSha256 = "%s"; } }\n' \
  "$(cat bin/MaddenAnnouncerProbe.dll.sha256)" > "$out/BuildInfo.cs"
mcs -langversion:5 -target:library -warnaserror -out:"$out/FrostyStubs.dll" checks/FrostyStubs.cs
mcs -langversion:5 -target:library -warnaserror -platform:x64 -r:"$out/FrostyStubs.dll" \
  -out:"$out/MaddenAnnouncer.dll" src/AnnouncerPlugin.cs "$out/BuildInfo.cs"
mcs -langversion:5 -warnaserror -r:"$out/MaddenAnnouncer.dll" -r:"$out/FrostyStubs.dll" \
  -out:"$out/SettingsChecks.exe" checks/SettingsChecks.cs
cp "$out"/*.dll "$out/SettingsChecks.exe" "$out/" 2>/dev/null || true
(cd "$out" && mono SettingsChecks.exe)
rm -rf "$out"
echo "Compile check passed."
