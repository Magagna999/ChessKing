#!/usr/bin/env bash
# Crea dist/chessking-full-<versione>.zip con il motore completo (richiede scripts/fetch-full-engine.sh).
set -euo pipefail
cd "$(dirname "$0")/.."
[ -f extension/engine/stockfish-19-single.wasm ] || { echo "Esegui prima scripts/fetch-full-engine.sh" >&2; exit 1; }
ver=$(python3 -c "import json;print(json.load(open('extension/manifest.json'))['version'])")
mkdir -p dist
out="dist/chessking-full-$ver.zip"
rm -f "$out"
(cd extension && zip -qr "../$out" . -x "*.DS_Store" "icons/icon.svg" )
echo "Creato $out ($(du -h "$out" | cut -f1))"
unzip -l "$out" | tail -n +4 | head -40
