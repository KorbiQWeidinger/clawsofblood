#!/bin/sh
# Builds the page of Hoozap into the folder given as the only argument.
set -eu
out=$1
cd "$(dirname "$0")"
mkdir -p "$out"
../../modules.sh creatures/hoozap
../../build/hoozap-bundle ../../build/hoozap.wasm "$out/index.html"
cp inspiration.png "$out/inspiration.png"
