#!/bin/sh
# Builds the page that shows an asset of a biome from all sides, in as many versions as there are numbers. The biome's own
# parts/build.sh calls it, from its folder. The live tiles of the index load their scripts from there too. The module, the
# shaders and the drawing are the biome's own.
#   page.sh NAME COLOUR SCRIPTS OUTPUT_FOLDER
# SCRIPTS are loaded in that order, each named by its way from the biome's folder.
set -eu
name=$1 colour=$2 scripts=$3 out=${4:?usage: build.sh OUTPUT_FOLDER}
folder=$(basename "$(dirname "$(pwd)")")
here=$(cd "$(dirname "$0")" && pwd) root=../../..
mkdir -p "$out"
"$root/modules.sh" "biomes/$folder"
js=$root/build/js/biomes/$folder
cp "$root/build/$folder.wasm" "$js/parts/tiles.js" "$out/"
tags=
for script in $scripts; do
  cp "$js/$script.js" "$out/"
  tags="$tags<script src=\"${script##*/}.js?@@MARK@@\"></script>\\
"
done
mark=$(cat "$out/$folder.wasm" "$out/"*.js | cksum | cut -d' ' -f1)
sed -e "s|@@SCRIPTS@@|${tags%??}|" -e "s|@@NAME@@|$name|g" -e "s|@@COLOUR@@|$colour|g" "$here/page.html" | sed "s|@@MARK@@|$mark|g" > "$out/index.html"
