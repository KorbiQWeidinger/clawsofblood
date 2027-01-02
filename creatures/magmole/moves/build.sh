#!/bin/sh
# Builds the page of Magmole's moves into the folder given as the only argument.
set -eu
out=$1
cd "$(dirname "$0")"
mkdir -p "$out"
../../../modules.sh creatures/magmole/moves creatures/magmole creatures/evolutions
cd ../../evolutions && ../../build/evolutions-bundle moves "$out/index.html" Magmole magmole magmole/moves/moves
