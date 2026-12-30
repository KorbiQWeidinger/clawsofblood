#!/bin/sh
# Builds the sound page, and sound.js for all other pages, into the folder given as the only argument.
set -eu
out=$1
cd "$(dirname "$0")"
mkdir -p "$out" ../build
../scripts.sh compile
blood build sounds.root -o ../build/sounds.wasm --emit cdylib --target wasm32-unknown-unknown
blood run sounds.bundle.main -- ../build/sounds.wasm "$out"
