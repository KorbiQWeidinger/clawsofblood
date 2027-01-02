#!/bin/sh
# Builds the page of Preysicle's moves into the folder given as the only argument.
set -eu
out=$1
cd "$(dirname "$0")"
mkdir -p "$out"
../../../modules.sh creatures/preysicle/moves creatures/preysicle creatures/evolutions
cd ../../evolutions && ../../build/evolutions-bundle moves "$out/index.html" Preysicle preysicle hoozap/moves/bolt preysicle/moves/frost preysicle/moves/moves
