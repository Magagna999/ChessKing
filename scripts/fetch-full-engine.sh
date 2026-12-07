#!/usr/bin/env bash
# Scarica Stockfish 19 "full" (più forte, ~99 MB) dal pacchetto npm `stockfish` in extension/engine/.
# I file NON sono nel repository né nel pacchetto per il Chrome Web Store: servono solo per la build "full".
set -euo pipefail
cd "$(dirname "$0")/.."
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
(cd "$tmp" && npm pack stockfish@19.0.1 --silent >/dev/null && tar xzf stockfish-*.tgz)
src="$tmp/package/bin"
for f in stockfish-19-single.js stockfish-19-single.wasm; do
  [ -f "$src/$f" ] || { echo "File mancante nel pacchetto: $f" >&2; ls "$src" >&2; exit 1; }
  cp "$src/$f" extension/engine/
done
sed -i 's/HAS_FULL = false/HAS_FULL = true/' extension/build.js   # attiva il menu «Motore» (non committare questa modifica)
ls -lh extension/engine/stockfish-19-single.*
