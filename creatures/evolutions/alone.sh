#!/bin/sh
# Builds the page of one later form, such as Hoovolt, alone: alone.sh NAME FOLDER
set -eu
name=$1 out=$2
cd "$(dirname "$0")/../$name"
mkdir -p "$out" ../../build
../../scripts.sh compile
blood build "$name.root" -o "../../build/$name.wasm" --emit cdylib --target wasm32-unknown-unknown
cd ../evolutions
blood run evolutions.bundle.main -- alone "$out/index.html" "$name"
cp "../$name/inspiration.png" "$out/inspiration.png"
