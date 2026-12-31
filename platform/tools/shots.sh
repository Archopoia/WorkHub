#!/usr/bin/env bash
# tools/shots.sh <name> <query1> <query2> ... : tiles several viewpoints into one image
set -e
S=${SHOTS_DIR:-/tmp/shots}; mkdir -p "$S"; name=$1; shift; i=0; files=()
for q in "$@"; do i=$((i+1)); f="$S/${name}_$i.png"; node "$(dirname "$0")/shot.mjs" "$f" "$q" "${W:-1280}" "${H:-720}" | grep -v 'GPU stall' || true; files+=("$f"); done
montage "${files[@]}" -tile 2x -geometry 960x540+4+4 "$S/$name.png"
