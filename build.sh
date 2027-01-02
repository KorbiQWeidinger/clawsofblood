#!/bin/sh
# Builds the whole site into dist/: every page as an index.html in the folder of its address, plus public/.
# site/pages.txt says which folder is at which address. The site is served from / when live and from
# /pr-preview/pr-<number>/ as a preview, so pages may only use relative addresses.
#   ./build.sh                builds everything
#   ./build.sh FOLDER...      builds only the pages made from these folders, such as `play`, and leaves the rest of dist/ as it is.
#                             The index, its pictures and the list of pages are only made with everything.
set -eu
cd "$(dirname "$0")"
table=build/site/pages.txt

# Takes a row of the table apart, without starting a program for each of its many rows. Neither an address nor a folder has spaces.
parts() { address=${1%%[ |]*} folder=${1#*|}; folder=${folder#"${folder%%[! ]*}"}; folder=${folder%%[ |]*}; }
up() { [ "$1" = . ] || printf '%s\n' "$1" | sed 's|[^/][^/]*|..|g;s|$|/|'; } # the way from an address back to the start: a/b gives ../../

# The pages made from one folder, one address after the other, because they may share files on the way.
# A page's build.sh gets the folder to write its index.html into. For the second address of a folder it also gets the way
# from there to the first one, to load the files from there instead of having them twice; it may ignore that. What the first one
# compiled is still there then, so BUILT is set, see modules.sh.
pages() {
  from=$1 first= tabs=build/site/tabs-$(echo "$1" | tr / -)
  while IFS= read -r row <&3; do
    parts "$row"
    [ "$folder" = "$from" ] || continue
    echo "== $address, from $folder"
    out=$(pwd)/build/pages/$address/@page
    rm -rf "$out"
    mkdir -p "$out" "dist/$address"
    if [ -z "$first" ]; then first=$address; (cd "$folder" && ./build.sh "$out")
    elif [ "$first" = . ]; then (cd "$folder" && BUILT=1 ./build.sh "$out" "$(up "$address")")
    else (cd "$folder" && BUILT=1 ./build.sh "$out" "$(up "$address")$first/"); fi
    # Pages are written as if they were at the path of their folder. What all pages share is found from where they really are.
    (cd "$out" && find . -name index.html) | sed 's|^\./||;s|/*index\.html$||' | while IFS= read -r below; do
      here=$address${below:+/$below} file=$out${below:+/$below}/index.html
      root=$(up "$here")
      sed -E -e "s#(\.\./)+(claws\.png|apple-touch-icon\.png|manifest\.webmanifest|look\.css|look\.js)#$root\2#g" -e "s#(\.\./)+sounds/sound\.js#${root}assets/sounds/sound.js#g" "$file" > "$file.new"
      mv "$file.new" "$file"
      if grep -q '<!--tabs-->' "$file"; then
        awk -v here="$address" -v only=tabs -f site/list.awk build/site/facts.txt "$table" > "$tabs"
        sed -e "/<!--tabs-->/{r $tabs" -e 'd;}' "$file" > "$file.new" && mv "$file.new" "$file"
      fi
      for old in $(printf '%s\n' "$row" | cut -d'|' -f5); do
        old=$old${below:+/$below}
        mkdir -p "dist/$old"
        sed "s|@@TO@@|$(up "$old")$here/|g" site/moved.html > "dist/$old/index.html"
      done
    done
    rm -rf "dist/$address/v" # the version before, see play/build.sh
    cp -R "$out/." "dist/$address/"
  done 3< "$table"
}
if [ "${1:-}" = --pages ]; then pages "$2"; exit; fi

[ $# != 0 ] || rm -rf dist build/pages build/site
mkdir -p build/pages build/site dist
cp -R public/. dist/
cp -R site/look.css site/404.html site/fonts dist/

# What the index says about creatures, from the game's own numbers.
(cd site/facts && blood run facts.main) > build/site/facts.txt

# The table, without what does not exist yet, plus every folder with a build.sh that it does not know.
grep -v '^#' site/pages.txt | while IFS= read -r row; do
  parts "$row"
  case $folder in
  list | link) ;;
  creature) [ -e "creatures/${address##*/}/build.sh" ] || continue ;;
  biome) [ -e "biomes/${address##*/}/build.sh" ] || continue ;;
  *) [ -e "$folder/build.sh" ] || { echo "not here yet: $folder" >&2; continue; } ;;
  esac
  printf '%s\n' "$row"
  # The assets of a biome: address | asset | name | description | | number | kind | the versions to show first.
  # They stand in ASSETS in its gallery.blood.
  [ "$folder" != biome ] || awk -F'|' -v at="$address" '
    /^pub const ASSETS/ { on = 1; next } /^"""/ { on = 0 }
    on { print at "/" $2 " | asset | " $3 " | " $9 " | | " $1 " | " $8 " | " ($7 == "" ? "1,2,3,4,5,6" : $7) }' "biomes/${address##*/}/gallery.blood"
done > "$table"
for script in $(find play net creatures biomes sounds -name build.sh 2>/dev/null | sort); do
  folder=$(dirname "$script")
  cut -d'|' -f2 "$table" | grep -qx " *$folder *" || echo "$folder | $folder | $folder | Not in site/pages.txt yet. |" >> "$table"
done

scripts() { cp build/js/engine/look.js build/js/site/live.js build/js/engine/drops/drops.js dist/; }

if [ $# != 0 ]; then
  for folder in "$@"; do
    folder=${folder%/}
    cut -d'|' -f2 "$table" | grep -qx " *$folder *" || { echo "no page is made from $folder, see site/pages.txt" >&2; exit 2; }
    pages "$folder"
  done
  scripts
  exit
fi

# First all modules, then all pages, each side by side. The modules of the game come from the one world, see biomes/world.sh.
with_entry() { find "$@" -name package.blood -exec grep -l '^ *entry:' {} + | sed 's|/package\.blood$||' | sort; }
./modules.sh build/world/play $(with_entry biomes | sed 's|^|build/world/|') build/world/play/trailer $(with_entry net engine/drops creatures biomes sounds)
export BUILT=1
scripts
# The drops of blood that the index holds its creatures in, see site/live.ts.
cp build/drops.wasm dist/
sed 's/^[^|]*| *//;s/ *|.*//' "$table" | grep -vxE 'link|list|creature|biome|asset' | awk '!seen[$0]++' | ./side.sh ./build.sh --pages

# The index draws the creatures live, from the modules themselves. See site/live.ts and creatures/live.ts.
live=dist/assets/creatures/live
mkdir -p "$live"
cp build/js/creatures/evolutions/form.js build/js/creatures/live.js "$live/"
for name in $(grep -E '^[^|]*\| *creature ' "$table" | cut -d'|' -f1); do
  name=$(basename "$name")
  # A later form may grow from the package of an earlier one, see GROWN_FROM in creatures/evolutions/form.ts.
  [ -e "creatures/$name/package.blood" ] || continue
  cp "build/$name.wasm" "$live/"
done
mark=$(cat "$live"/* dist/live.js dist/look.js dist/drops.js dist/drops.wasm | cksum | cut -d' ' -f1)

# The index and its entries. They come last, because they take the live assets of a biome from its page of parts.
marks=$(grep -E '^[^|]*\| *biome ' "$table" | cut -d'|' -f1 | while IFS= read -r address; do
  address=$(echo $address)
  echo "$(basename "$address")=$(cat "dist/$address/parts/"*.js "dist/$address/parts/"*.wasm | cksum | cut -d' ' -f1)"
done | tr '\n' ' ')
while IFS= read -r row; do
  parts "$row"
  case $folder in list | creature | biome | asset) ;; *) continue ;; esac
  mkdir -p "dist/$address"
  awk -v here="$address" -v mark="$mark" -v marks="$marks" -f site/list.awk build/site/facts.txt "$table" > "dist/$address/index.html"
done < "$table"

# What the previews of pull requests link to.
awk -F'|' 'function t(s) { gsub(/^ +| +$/, "", s); gsub(/["\\]/, "", s); return s }
  BEGIN { printf "[" }
  t($2) != "link" { printf "%s\n  {\"address\": \"%s\", \"folder\": \"%s\", \"name\": \"%s\"}", n++ ? "," : "", t($1), t($2), t($3) }
  END { print "\n]" }' "$table" > dist/pages.json
