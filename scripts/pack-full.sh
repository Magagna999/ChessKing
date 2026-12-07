#!/usr/bin/env bash
# Crea dist/chessking-full-<versione>.zip con il motore completo (richiede prima scripts/fetch-full-engine.sh).
set -euo pipefail
cd "$(dirname "$0")/.."
[ -f extension/engine/stockfish-19-single.wasm ] || { echo "Esegui prima scripts/fetch-full-engine.sh" >&2; exit 1; }
ver=$(python3 -c "import json;print(json.load(open('extension/manifest.json'))['version'])")
mkdir -p dist
out="dist/chessking-full-$ver.zip"
stage=$(mktemp -d); trap 'rm -rf "$stage"' EXIT
cp -r extension/. "$stage/"
rm -f "$stage/icons/icon.svg"
sed -i 's/HAS_FULL = false/HAS_FULL = true/' "$stage/build.js"
rm -f "$out"
(cd "$stage" && zip -qr "$OLDPWD/$out" . -x "*.DS_Store")
echo "Creato $out ($(du -h "$out" | cut -f1))"
