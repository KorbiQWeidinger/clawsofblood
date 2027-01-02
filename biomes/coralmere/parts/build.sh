#!/bin/sh
# Builds the page that shows an asset of Coralmere from all sides into the folder given as the only argument, see biomes/parts/page.sh.
set -eu
cd "$(dirname "$0")"
../../parts/page.sh Coralmere '#0a2a33' 'host parts/pieces ../parts/assets parts/stage' "$@"
