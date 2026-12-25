#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p dist
file=dist/com.551uk.chatgptgecko_0.19.0-135_iphoneos-arm64.deb
curl -fL --retry 3 https://github.com/551UK/ChatGPT-App-iOS16/releases/download/chatgpt-v135/com.551uk.chatgptgecko_0.19.0-135_iphoneos-arm64.deb -o "$file"
echo "3ab80c1ed7dcdc4cd78a1dc3246085246ff1c77f4c88598a07cdaac9c64f1bbd  $file" | sha256sum -c -
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
dpkg-deb -x "$file" "$work"
embedded=$(find "$work" -path '*/extensions/readerview/chatgpt-app-shell.js' -type f)
test -n "$embedded"
cmp web/chatgpt-app-shell.js "$embedded"
test "$(dpkg-deb -f "$file" Version)" = "0.19.0-135"
echo "Verified exact released v1.35 package and matching presentation source"
