#!/bin/sh
# Builds the page of Hoozap's moves into the folder given as the only argument. It is his own page with one more module.
set -eu
out=$1
cd "$(dirname "$0")"
mkdir -p "$out"
../../../modules.sh creatures/hoozap/moves creatures/hoozap
cd ..
../../build/hoozap-bundle ../../build/hoozap.wasm "$out/index.html" ../../build/hoozap_moves.wasm
