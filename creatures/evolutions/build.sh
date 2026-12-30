#!/bin/sh
# Builds the page of all evolutions into the folder given as the only argument.
set -eu
out=$1
cd "$(dirname "$0")"
mkdir -p "$out" ../../build
../../scripts.sh compile
blood build evolutions.root -o ../../build/evolutions.wasm --emit cdylib --target wasm32-unknown-unknown
# Every form that a step in evolutions.ts names.
forms="hoozap hoovolt thunderhoo"
for name in $forms; do (cd "../$name" && blood build "$name.root" -o "../../build/$name.wasm" --emit cdylib --target wasm32-unknown-unknown); done
blood run evolutions.bundle.main -- evolutions "$out/index.html" $forms
