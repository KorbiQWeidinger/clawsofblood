#!/bin/sh
# Builds the game into docs/index.html, one self-contained page.
set -eu
mkdir -p build docs
blood build wildbeat.root -o build/wildbeat.wasm --emit cdylib --target wasm32-unknown-unknown
blood run wildbeat.bundle.main -- build/wildbeat.wasm docs/index.html
