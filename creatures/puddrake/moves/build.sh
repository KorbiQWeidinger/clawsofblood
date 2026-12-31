#!/bin/sh
# Builds the page of the water dragon's moves into the folder given as the only argument. All three forms use the same page.
set -eu
out=$1
cd "$(dirname "$0")"
mkdir -p "$out" ../../../build
../../../scripts.sh compile
blood build puddrake_moves.root -o ../../../build/puddrake_moves.wasm --emit cdylib --target wasm32-unknown-unknown
(cd .. && blood build puddrake.root -o ../../build/puddrake.wasm --emit cdylib --target wasm32-unknown-unknown)
out=$(cd "$out" && pwd)
(cd ../page && blood run puddrake_page.bundle.main -- "$out/index.html")
