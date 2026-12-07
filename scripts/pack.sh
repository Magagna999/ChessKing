#!/usr/bin/env bash
# Crea dist/chessking-<versione>.zip pronto per il caricamento sul Chrome Web Store.
set -euo pipefail
cd "$(dirname "$0")/.."
ver=$(python3 -c "import json;print(json.load(open('extension/manifest.json'))['version'])")
mkdir -p dist
out="dist/chessking-$ver.zip"
rm -f "$out"
(cd extension && zip -qr "../$out" . -x "*.DS_Store" "icons/icon.svg" "engine/stockfish-19-single.*")
echo "Creato $out ($(du -h "$out" | cut -f1))"
unzip -l "$out" | tail -n +4 | head -40
