#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
out=../remotion/public/manim
mkdir -p "$out"
for pair in seal:Seal stepfn:StepFunctions derangement:Derangement; do
  file=${pair%%:*}
  scene=${pair##*:}
  .venv/bin/manim -r 1920,1080 --fps 30 --disable_caching --progress_bar none "$file.py" "$scene" &
done
wait
for pair in seal:Seal stepfn:StepFunctions derangement:Derangement; do
  cp "media/videos/${pair%%:*}/1080p30/${pair##*:}.mp4" "$out/${pair%%:*}.mp4"
done
