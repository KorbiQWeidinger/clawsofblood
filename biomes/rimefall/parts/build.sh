#!/bin/sh
# Builds the page that shows an asset of Rimefall from all sides into the folder given as the only argument, see biomes/parts/page.sh.
set -eu
cd "$(dirname "$0")"
../../parts/page.sh Rimefall '#0d1326' 'host parts/pieces ../parts/assets parts/stage' "$@"
