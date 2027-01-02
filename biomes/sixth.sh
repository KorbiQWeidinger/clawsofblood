#!/bin/sh
# Proves the list "To add a biome" in docs/worlds.md: copies the code into a folder of its own, adds a sixth biome there with exactly
# those lines and nothing else, a copy of Coralmere by another name, and builds and tests the game with it. Nothing here is changed.
#   biomes/sixth.sh [FOLDER]   about four minutes; the folder is kept if it is named, to look at the game in its dist/
set -eu
cd "$(dirname "$0")/.."
here=$(pwd) to=${1:-}
if [ -z "$to" ]; then to=$(mktemp -d); trap 'rm -rf "$to"' EXIT; fi
mkdir -p "$to"
git ls-files --cached --others --exclude-standard | while IFS= read -r file; do [ ! -f "$file" ] || printf '%s\n' "$file"; done | tar cf - -T - | tar xf - -C "$to"
[ ! -d node_modules ] || cp -R node_modules "$to/"
cd "$to"

# Its own folder.
cp -R biomes/coralmere biomes/sixth
find biomes/sixth -type f \( -name '*.blood' -o -name '*.ts' -o -name '*.sh' -o -name '*.html' \) -exec sed -i.old 's/coralmere/sixth/g;s/CORALMERE/SIXTH/g;s/Coralmere/Sixth/g;s/HAZE2/HAZE6/g' {} +
# In `file` puts the line after every line that matches.
after() { awk -v at="$2" -v line="$3" '{ print } $0 ~ at { print line; n++ } END { exit n != 1 }' "$1" > "$1.new" && mv "$1.new" "$1" || { echo "$1 has changed: $2" >&2; exit 1; }; }
swap() { grep -q "$2" "$1" || { echo "$1 has changed: $2" >&2; exit 1; }; sed -i.old "s|$2|$3|" "$1"; }

# 1. workspace.blood and play/package.blood
swap workspace.blood '"biomes/rimefall", ' '"biomes/rimefall", "biomes/sixth", '
after play/package.blood 'name: "echospire"' '        Dep { name: "sixth", source: .Path { path: "../biomes/sixth" }, caps: [], allow_ffi: true }'
# 2. biomes/border/border.blood
after biomes/border/border.blood '^pub const ECHOSPIRE' 'pub const SIXTH: u32 = 6'
swap biomes/border/border.blood 'u32; 5\] = \[\(.*\)\]' 'u32; 6] = [\1, SIXTH]'
# 3. biomes/border/looks.blood: the row of Coralmere, where its number stands and its soil is called
swap biomes/border/looks.blood '\[Look; 5\]' '[Look; 6]'
awk '/biome: CORALMERE/ { on = 1; row = "    Look {" } on { row = row "\n" $0 } /^    },/ { on = 0 } /^\]/ && row { print row; row = "" } { print }' biomes/border/looks.blood |
  awk '/biome: CORALMERE/ && seen++ { on = 1 } /^    },/ { on = 0 }
    on { gsub(/CORALMERE/, "SIXTH"); gsub(/HAZE2/, "HAZE6"); gsub(/WAY2/, "WAY6"); gsub(/S2;/, "S6;"); gsub(/fill2/, "fill6"); gsub(/far2/, "far6"); gsub(/haze2/, "haze6"); gsub(/sand/, "beach"); gsub(/w\[1\]/, "w[5]") }
    { print }' > looks.new && mv looks.new biomes/border/looks.blood
# 4. play/biomes.blood
after play/biomes.blood '^        border.RIMEFALL => Land' '        border.SIXTH => Land { spot: sixth.spot, summit: sixth.SUMMIT, heat: sixth.HEAT, home: in_sixth, pillars: sixth.pillars_in, rising: sixth.rising, ..bare(biome) },'
after play/biomes.blood '^fn in_echospire' 'fn in_sixth() -> Habitat { Habitat { lives: [Dweller { family: DRAGONS, of_hundred: 35 }] } }'
# 5. biomes/lands.ts
after biomes/lands.ts "name: 'echospire'" "  { biome: 6, name: 'sixth', bring: async (canvas, base, mark, host) => Sixth(canvas, base, mark, false, host) },"
# 6. biomes/sums.js and site/pages.txt
after biomes/sums.js '^  echospire: {' "  sixth: { land: 'square', middle: [-1300, 0], stands: [[0], [1]], gallery: (x, b, kind, n, lod) => x.sixth_shape(...b, kind * 10000 + n, lod) },"
after site/pages.txt '^assets/biomes/echospire/parts ' 'assets/biomes/sixth | biome | Sixth | A copy. | | 6 | Copy | island:1
assets/biomes/sixth/3d | biomes/sixth | Sixth in 3D | A copy. |
assets/biomes/sixth/parts | biomes/sixth/parts | One asset | A copy. |'
find . -name '*.old' -not -path './node_modules/*' -exec rm {} +

# Those tests of the one world that hold on every map. Ten others look at places that were picked on today's map, and who lives
# where is not asked, because the copy takes its creatures from Coralmere.
blood check
blood test --release border
blood test --release -k 'complete row'
biomes/world.sh copy
for rule in 'at a border the ground' 'nothing stands on a border' 'he flies over every border' 'a new visit begins' 'whoever was beaten comes back' 'whoever has feet crosses' 'no ground is higher' 'from the sea a dragon'; do
  (cd build/world && blood test --release -k "the one world: $rule")
done
# The game, with the sixth biome in it.
./build.sh play
for file in sixth.wasm sixth.js; do ls dist/v/*/"$file" > /dev/null; done
grep -q '/sixth.js"' dist/index.html
echo "ok: six biomes"
