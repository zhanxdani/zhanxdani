#!/bin/bash
# Builds the pizzeria, bakes its light and packs it for the site, start to finish: about fifty minutes for the
# hall and ten for the outside on four cores, or eight and three of rough light with `quick`. What it needs:
# README, "The rebuilt hall".
#
#   PYTHON=.venv/bin/python KTX=/path/to/ktx ./all.sh [quick] [hall|front]
set -euo pipefail
cd "$(dirname "$0")"
py=${PYTHON:-python3}

quick= part=
for a in "$@"; do
  case $a in
    quick) quick=1 ;;
    hall | front) part=$a ;;
    *) sed -n '2,6p' "$0"; exit 2 ;;
  esac
done

# Blender talks a lot: keep the bake's own lines and anything that went wrong
step() { local file=$1; shift; "$py" -W ignore "$file.py" "$@" 2>&1 | grep --line-buffered -E '^BAKE|Error|Traceback|^  File'; }
# two at a time: one leaves the processor idle between objects
both() { local a=$1 b=$2; step $a & local p=$!; step $b & local q=$!; wait $p; wait $q; }

if [ "$quick" ]; then paint=4 light='24 512' probe='24 512' mask='6 1024' ground='64 256'
else paint=10 light='192 1024' probe='96 1024' mask='10 2048' ground='256 512'; fi

if [ "$part" != front ]; then
  "$py" maps.py
  step bake mesh
  step bake glb
  step bake floor
  both "bake color props $paint" "bake orm props $paint"
  both "bake color kitchen $paint" "bake orm kitchen $paint"
  for what in shell props kitchen; do
    both "bake lamps $what $light" "bake sky $what $light"
  done
  both "bake own shell $light" "bake own props $light"
  # the oven's core hardly reaches the walls: only what stands near it has a picture of its light
  step bake core kitchen $light
  both "bake probe lab $probe" "bake probe kitchen $probe"
  "$py" -W ignore pack.py
fi

if [ "$part" != hall ]; then
  step outside mesh
  step outside glb
  both "outside lamps $light" "outside sky $light"
  both "outside mask $mask" "outside ground $ground"
  "$py" -W ignore pack.py front
fi
