#!/bin/sh
# Builds the page of one later form, such as Hoovolt, alone: alone.sh NAME FOLDER [PACKAGE]
# PACKAGE is the creature whose package holds the form, if it has none of its own.
set -eu
name=$1 out=$2 from=${3:-$1}
cd "$(dirname "$0")/../$from"
mkdir -p "$out" ../../build
../../scripts.sh compile
blood build "$from.root" -o "../../build/$from.wasm" --emit cdylib --target wasm32-unknown-unknown
cd ../evolutions
blood run evolutions.bundle.main -- alone "$out/index.html" "$name" "$from"
cp "../$name/inspiration.png" "$out/inspiration.png"
