#!/bin/sh
# Builds the page of the water dragon's moves into the folder given as the only argument. All three forms use the same page.
set -eu
out=$1
cd "$(dirname "$0")"
mkdir -p "$out"
../../../modules.sh creatures/puddrake/moves creatures/puddrake creatures/evolutions
cd ../../evolutions && ../../build/evolutions-bundle moves "$out/index.html" "Water dragon" puddrake puddrake/moves/pour puddrake/moves/water puddrake/moves/moves
