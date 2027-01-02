#!/bin/sh
# The one world, in which the biomes lie beside each other: a copy of the code in which `OPEN` in biomes/border is true.
#   biomes/world.sh copy    makes the copy in build/world/; `modules.sh` builds modules from it
set -eu
cd "$(dirname "$0")/.."
world=$(pwd)/build/world
folders="biomes creatures engine play site/facts"
for folder in $folders; do mkdir -p "$world/$folder"; done
# Only what differs is copied, and what is gone here goes there too: a file that was moved would be there twice.
# One list of checksums for each side, because a process for every file took seconds.
list() { (cd "$1" && find $folders \( -name '*.blood' -o -name '*.lock' \) ! -path biomes/border/border.blood -type f -exec cksum {} + | LC_ALL=C sort); }
list . > "$world/here"
list "$world" > "$world/there"
LC_ALL=C comm -13 "$world/here" "$world/there" | cut -d' ' -f3- | while IFS= read -r file; do rm "$world/$file"; done
LC_ALL=C comm -23 "$world/here" "$world/there" | cut -d' ' -f3- | while IFS= read -r file; do mkdir -p "$world/${file%/*}"; cp "$file" "$world/$file"; done
cp workspace.blood package.lock "$world/"
sed 's/^pub const OPEN: bool = false/pub const OPEN: bool = true/' biomes/border/border.blood > "$world/border.new"
grep -q '^pub const OPEN: bool = true' "$world/border.new"
cmp -s "$world/border.new" "$world/biomes/border/border.blood" || cp "$world/border.new" "$world/biomes/border/border.blood"
