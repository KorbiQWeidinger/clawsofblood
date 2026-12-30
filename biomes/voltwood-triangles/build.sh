#!/bin/sh
# Builds the island page, where trees, stones and ground of the triangle forest stand on a small stage,
# into the folder given as the only argument. It is the forest's page with one word changed.
set -eu
out=${1:?usage: build.sh OUTPUT_FOLDER}
cd "$(dirname "$0")"
../voltwood-forest/build.sh "$out"
sed -i.bak -e 's|<html|<html data-world="island"|' -e 's|Voltwood forest from triangles|Voltwood island|' "$out/index.html"
rm "$out/index.html.bak"
