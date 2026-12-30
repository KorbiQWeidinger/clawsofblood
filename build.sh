#!/bin/sh
# Builds the game into docs/index.html, one self-contained page.
set -eu
mkdir -p build docs
blood build wilds.root -o build/wilds.wasm --emit cdylib --target wasm32-unknown-unknown
blood run wilds.bundle.main -- build/wilds.wasm docs/index.html
