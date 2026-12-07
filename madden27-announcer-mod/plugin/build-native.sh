#!/usr/bin/env bash
# Builds the native probe DLL with MinGW-w64 (Linux or WSL), statically linked
# so it needs no extra runtime files on Windows.
#   Debian/Ubuntu: sudo apt install g++-mingw-w64-x86-64-posix
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p bin
x86_64-w64-mingw32-g++-posix -std=c++17 -O2 -Wall -Wextra -shared \
  -static -static-libgcc -static-libstdc++ \
  -o bin/MaddenAnnouncerProbe.dll native/probe.cpp -lpsapi
sha256sum bin/MaddenAnnouncerProbe.dll | cut -d' ' -f1 > bin/MaddenAnnouncerProbe.dll.sha256
echo "Built bin/MaddenAnnouncerProbe.dll ($(cat bin/MaddenAnnouncerProbe.dll.sha256))"
