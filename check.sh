#!/bin/sh
# Checks and tests the root package and every package below creatures/ and biomes/ and of sounds/, then the types of the browser side.
set -eu
for package in ./package.blood $(find creatures biomes sounds -name package.blood 2>/dev/null | sort); do
  folder=$(dirname "$package")
  echo "== $folder"
  (cd "$folder" && blood check && blood lint && blood test --release)
done
echo "== TypeScript"
./scripts.sh check
