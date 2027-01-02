#!/bin/sh
# What pages are made from: all scripts into build/js/, and the modules of the given packages into build/<name>.wasm.
# The program in a bundle.blood, which folds a page into one file, goes into build/<name>-bundle.
#   ./modules.sh FOLDER...
# A folder in build/world/ is a package in the one world, see biomes/world.sh. Its module goes into build/world/.
# Within ./build.sh, which makes the modules of all pages before the pages, there is nothing left to do: then BUILT is set.
set -eu
[ -z "${BUILT:-}" ] || exit 0
cd "$(dirname "$0")"
if [ "$1" != --one ]; then
  ./scripts.sh compile
  case " $* " in *" build/world/"*) biomes/world.sh copy ;; esac
  printf '%s\n' "$@" | ./side.sh --compile ./modules.sh --one
  exit
fi
folder=${2#build/world/} to=$(pwd)/build slot=
[ "$folder" = "$2" ] || to=$to/world
entry=$(sed -n 's/^ *entry: "\(.*\)".*/\1/p' "$folder/package.blood")
# Blood lets only one process at a time into the store of a workspace. So each of its packages gets a store of its own here.
case " $(sed -n 's/^ *members: \[\(.*\)\].*/\1/p' workspace.blood | tr -d '",') " in *" $folder "*) slot="--slot $(echo "$folder" | tr / -)" ;; esac
cd "$2"
name=$(sed -n 's/^ *name: "\(.*\)".*/\1/p' package.blood)
blood $slot build "$entry" -o "$to/$name.wasm" --emit cdylib --target wasm32-unknown-unknown
[ ! -e bundle.blood ] || blood $slot build "$name.bundle.main" -o "$to/$name-bundle"
