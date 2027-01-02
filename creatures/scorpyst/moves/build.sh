#!/bin/sh
# Builds the page of Scorpyst's moves into the folder given as the only argument.
set -eu
out=$1
cd "$(dirname "$0")"
mkdir -p "$out"
../../../modules.sh creatures/scorpyst/moves creatures/scorpyst creatures/evolutions
cd ../../evolutions && ../../build/evolutions-bundle moves "$out/index.html" Scorpyst scorpyst scorpyst/moves/moves
