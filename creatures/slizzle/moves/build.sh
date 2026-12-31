#!/bin/sh
# Builds the page of the fire snakes' moves into the folder given as first argument. With a
# second one the page has been built already, for another form's address.
set -eu
out=$1
cd "$(dirname "$0")"
mkdir -p "$out" ../../../build
if [ $# = 1 ]; then
  ../../../scripts.sh compile
  blood build slizzle_moves.root -o ../../../build/slizzle_moves.wasm --emit cdylib --target wasm32-unknown-unknown
  (cd .. && blood build slizzle.root -o ../../build/slizzle.wasm --emit cdylib --target wasm32-unknown-unknown)
fi
out=$(cd "$out" && pwd)
(cd ../page && blood run slizzle_page.bundle.main -- "$out/index.html")
