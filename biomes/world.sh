#!/bin/sh
# The one world, in which the biomes lie beside each other: a copy of the code in which `OPEN` in biomes/border is true.
#   biomes/world.sh copy             makes the copy in build/world/
#   biomes/world.sh build NAME...    makes it and builds modules from it: border voltwood coralmere cinderscar rimefall echospire play
set -eu
cd "$(dirname "$0")/.."
world=$(pwd)/build/world
mkdir -p "$world/creatures/hoozap" "$world/biomes"
sync() { mkdir -p "$world/$1"; (cd "$1" && find . -name '*.blood' -o -name '*.lock' | sed 's|^\./||') | while IFS= read -r file; do
  mkdir -p "$world/$1/$(dirname "$file")"; cmp -s "$1/$file" "$world/$1/$file" || cp "$1/$file" "$world/$1/$file"
done
# What is gone here goes there too: a file that was moved would be there twice.
(cd "$world/$1" && find . -name '*.blood' | sed 's|^\./||') | while IFS= read -r file; do [ -f "$1/$file" ] || rm "$world/$1/$file"; done; }
for folder in biomes creatures engine play site/facts; do sync "$folder"; done
cp workspace.blood package.lock "$world/"
sed 's/^pub const OPEN: bool = false/pub const OPEN: bool = true/' biomes/border/border.blood > "$world/border.new"
grep -q '^pub const OPEN: bool = true' "$world/border.new"
cmp -s "$world/border.new" "$world/biomes/border/border.blood" || cp "$world/border.new" "$world/biomes/border/border.blood"
[ "${1:-}" = build ] || exit 0
shift
for name in "$@"; do
  folder=biomes/$name; [ "$name" != play ] || folder=play
  entry=$(sed -n 's/^ *entry: "\(.*\)".*/\1/p' "$folder/package.blood")
  (cd "$world/$folder" && blood build "$entry" -o "$world/$name.wasm" --emit cdylib --target wasm32-unknown-unknown)
done
