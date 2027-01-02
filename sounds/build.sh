#!/bin/sh
# Builds the sound page, and sound.js for all other pages, into the folder given as the only argument.
set -eu
out=$1
cd "$(dirname "$0")"
mkdir -p "$out"
../modules.sh sounds
../build/sounds-bundle ../build/sounds.wasm "$out"
