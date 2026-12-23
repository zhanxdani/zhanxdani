#!/bin/bash
# Builds the hall, bakes its light and packs it for the site, start to finish: about a quarter of an
# hour on four cores, or a few minutes of rough light with `quick`. What it needs: README, "The rebuilt hall".
#
#   PYTHON=.venv/bin/python KTX=/path/to/ktx ./all.sh [quick]
set -euo pipefail
cd "$(dirname "$0")"
py=${PYTHON:-python3}

# Blender talks a lot: keep the bake's own lines and anything that went wrong
step() { "$py" -W ignore bake.py "$@" 2>&1 | grep --line-buffered -E '^BAKE|Error|Traceback|^  File'; }
# two at a time: one leaves the processor idle between objects
both() { local a=$1 b=$2; step $a & local p=$!; step $b & local q=$!; wait $p; wait $q; }

if [ "${1:-}" = quick ]; then paint=4 light='24 512' probe='24 512'; else paint=10 light='192 1024' probe='96 1024'; fi

"$py" maps.py
step mesh
step glb
step floor
both "color props $paint" "orm props $paint"
for what in shell props; do
  both "lamps $what $light" "sky $what $light"
done
both "own shell $light" "own props $light"
step probe $probe
"$py" -W ignore pack.py
