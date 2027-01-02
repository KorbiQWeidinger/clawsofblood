#!/bin/sh
# Builds the page of Joltlynx's moves into the folder given as the only argument.
set -eu
out=$1
cd "$(dirname "$0")"
mkdir -p "$out"
../../../modules.sh creatures/joltlynx/moves creatures/joltlynx creatures/evolutions
cd ../../evolutions && ../../build/evolutions-bundle moves "$out/index.html" Joltlynx joltlynx hoozap/moves/bolt joltlynx/moves/jolt joltlynx/moves/spark joltlynx/moves/moves
