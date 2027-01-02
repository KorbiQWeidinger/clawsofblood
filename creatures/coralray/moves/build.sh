#!/bin/sh
# Builds the page of Coralray's moves into the folder given as the only argument.
set -eu
out=$1
cd "$(dirname "$0")"
mkdir -p "$out"
../../../modules.sh creatures/coralray/moves creatures/coralray creatures/evolutions
cd ../../evolutions && ../../build/evolutions-bundle moves "$out/index.html" Coralray coralray puddrake/moves/pour puddrake/moves/water coralray/moves/surf coralray/moves/moves
