#!/bin/sh
# Builds the page of the bold Hoozap into the folder given as the only argument.
set -eu
out=$1
cd "$(dirname "$0")"
mkdir -p "$out" ../../build
../../scripts.sh compile
blood build bold.root -o ../../build/bold.wasm --emit cdylib --target wasm32-unknown-unknown
blood run bold.bundle.main -- ../../build/bold.wasm "$out/index.html"
cp ../hoozap/inspiration.png "$out/inspiration.png"
