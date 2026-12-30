#!/bin/sh
# Builds the page of Hoozap into the folder given as the only argument.
set -eu
out=$1
cd "$(dirname "$0")"
mkdir -p "$out" ../../build
../../scripts.sh compile
blood build hoozap.root -o ../../build/hoozap.wasm --emit cdylib --target wasm32-unknown-unknown
blood run hoozap.bundle.main -- ../../build/hoozap.wasm "$out/index.html"
cp inspiration.png "$out/inspiration.png"
