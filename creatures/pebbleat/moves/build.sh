#!/bin/sh
# Builds the page of the ram's moves into the folder given as the only argument. All its forms use the same page.
set -eu
out=$1
cd "$(dirname "$0")"
mkdir -p "$out"
../../../modules.sh creatures/pebbleat/moves creatures/pebbleat creatures/evolutions
cd ../../evolutions && ../../build/evolutions-bundle moves "$out/index.html" "Stone ram" pebbleat pebbleat/moves/moves
