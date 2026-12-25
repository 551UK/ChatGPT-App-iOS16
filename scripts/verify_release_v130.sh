#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p dist
file=dist/com.551uk.chatgptgecko_0.19.0-133_iphoneos-arm64.deb
curl -fL --retry 3 https://github.com/551UK/ChatGPT-App-iOS16/releases/download/chatgpt-v133/com.551uk.chatgptgecko_0.19.0-133_iphoneos-arm64.deb -o "$file"
echo "234c3a7d34605536051babfd80f632fffca80458faaf184c46c901a5ede7d458  $file" | sha256sum -c -
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
dpkg-deb -x "$file" "$work"
embedded=$(find "$work" -path '*/extensions/readerview/chatgpt-app-shell.js' -type f)
test -n "$embedded"
cmp web/chatgpt-app-shell.js "$embedded"
test "$(dpkg-deb -f "$file" Version)" = "0.19.0-133"
echo "Verified exact released v1.33 package and matching presentation source"
