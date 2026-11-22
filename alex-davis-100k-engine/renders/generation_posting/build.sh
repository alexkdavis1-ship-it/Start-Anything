#!/usr/bin/env bash
# Usage: ./build.sh /path/to/background_clip.mp4 [start_seconds]
# Renders generation_posting_v1.mp4 (with text) and generation_posting_bg.mp4 (no text), 1080x1920, 7s, 30fps, no audio.
set -euo pipefail
cd "$(dirname "$0")"
CLIP="$1"; START="${2:-0}"
node shot.js
VF="scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,fps=30,eq=brightness=-0.04"
ffmpeg -v error -y -ss "$START" -t 7 -i "$CLIP" -vf "$VF" -an -c:v libx264 -crf 18 -pix_fmt yuv420p -movflags +faststart generation_posting_bg.mp4
ffmpeg -v error -y -ss "$START" -t 7 -i "$CLIP" -i overlay.png -filter_complex "[0:v]$VF[b];[b][1:v]overlay=0:0" -an -c:v libx264 -crf 18 -pix_fmt yuv420p -movflags +faststart generation_posting_v1.mp4
