#!/bin/sh
# Builds the flying page into the folder given as the only argument. It brings two modules: the bird and his flight.
set -eu
out=$1
cd "$(dirname "$0")"
mkdir -p "$out" ../../build
../../scripts.sh compile
(cd ../hoozap-bold && blood build bold.root -o ../../build/bold.wasm --emit cdylib --target wasm32-unknown-unknown)
blood build flight.root -o ../../build/flight.wasm --emit cdylib --target wasm32-unknown-unknown
blood run flight.bundle.main -- ../../build/flight.wasm ../../build/bold.wasm "$out/index.html"
