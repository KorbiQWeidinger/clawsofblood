#!/bin/sh
# Builds the page of the ice wolf's moves into the folder given as the only argument. All three forms use the same page.
set -eu
out=$1
cd "$(dirname "$0")"
mkdir -p "$out"
../../../modules.sh creatures/flurrup/moves creatures/flurrup creatures/evolutions
cd ../../evolutions && ../../build/evolutions-bundle moves "$out/index.html" "Ice wolf" flurrup flurrup/moves/frost flurrup/moves/moves
