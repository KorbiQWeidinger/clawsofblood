#!/bin/sh
# Builds the whole site into dist/: every page as a self-contained index.html in the folder of its address, plus public/.
# It is served from / when live and from /pr-preview/pr-<number>/ as a preview, so pages may only use relative addresses.
set -eu
rm -rf dist
mkdir -p build dist
cp -R public/. dist/
./scripts.sh compile
blood build wildbeat.root -o build/wildbeat.wasm --emit cdylib --target wasm32-unknown-unknown
blood run wildbeat.bundle.main -- build/wildbeat.wasm dist/index.html

# Every page below creatures/ and biomes/, and sounds/, has its own build.sh, which gets the folder to write its index.html into.
for script in $(find creatures biomes sounds -name build.sh 2>/dev/null | sort); do
  folder=$(dirname "$script")
  echo "== $folder"
  mkdir -p "dist/$folder"
  out=$(cd "dist/$folder" && pwd)
  (cd "$folder" && ./build.sh "$out")
done
