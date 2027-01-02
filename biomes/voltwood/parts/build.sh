#!/bin/sh
# Builds the page that shows an asset of Voltwood from all sides into the folder given as the only argument, see biomes/parts/page.sh.
# The forest starts as soon as host.js is there, so that comes last.
set -eu
cd "$(dirname "$0")"
../../parts/page.sh Voltwood '#071417' 'parts/pieces ../parts/assets parts/stage host' "$@"
