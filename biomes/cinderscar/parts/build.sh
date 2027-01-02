#!/bin/sh
# Builds the page that shows an asset of Cinderscar from all sides into the folder given as the only argument, see biomes/parts/page.sh.
set -eu
cd "$(dirname "$0")"
../../parts/page.sh Cinderscar '#0b0609' 'draw parts/pieces ../parts/assets parts/stage' "$@"
