#!/usr/bin/env bash
# Crea dist/chessking-<versione>.zip pronto per il caricamento sul Chrome Web Store (motore lite, senza i file da ~95 MB).
set -euo pipefail
cd "$(dirname "$0")/.."
ver=$(python3 -c "import json;print(json.load(open('extension/manifest.json'))['version'])")
mkdir -p dist
out="dist/chessking-$ver.zip"
stage=$(mktemp -d); trap 'rm -rf "$stage"' EXIT
cp -r extension/. "$stage/"
rm -f "$stage"/engine/stockfish-19-single.* "$stage/icons/icon.svg"
sed -i 's/HAS_FULL = true/HAS_FULL = false/' "$stage/build.js"
rm -f "$out"
(cd "$stage" && zip -qr "$OLDPWD/$out" . -x "*.DS_Store")
echo "Creato $out ($(du -h "$out" | cut -f1))"
unzip -l "$out" | tail -n +4 | head -40
