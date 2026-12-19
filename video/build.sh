#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
here=$(pwd)
fonts=../node_modules/@fontsource-variable
mkdir -p remotion/public/fonts
cp "$fonts"/fraunces/files/fraunces-latin-wght-{normal,italic}.woff2 "$fonts"/inter/files/inter-latin-wght-normal.woff2 remotion/public/fonts/
[ -d manim/.venv ] || { python3 -m venv manim/.venv && manim/.venv/bin/pip install -q manim edge-tts numpy fonttools brotli; }
(cd remotion && npm install --no-audit --no-fund && npx remotion browser ensure)
manim/.venv/bin/python tools/voice.py
manim/.venv/bin/python tools/music.py
manim/render.sh
if [ ! -f remotion/public/ui/santa.png ]; then
  (cd .. && VITE_BACKEND=mock node node_modules/vite/bin/vite.js --port 5199 --strictPort >/dev/null 2>&1 & echo $! > "$here/.vite.pid")
  sleep 5
  (cd .. && node video/tools/capture.mjs)
  kill "$(cat .vite.pid)" && rm .vite.pid
fi
cd remotion && npx remotion render SantaShuffle out/santa-shuffle.mp4 --codec=h264
../manim/.venv/bin/python ../tools/captions.py
