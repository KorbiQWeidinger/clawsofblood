#!/bin/sh
# Checks and tests every Blood package, then the types of the browser side.
set -eu
# The packages of workspace.blood are tested together, by the first of them. Their blood-lint.json is the one next to it: it
# allows exports that nothing in the workspace uses, because engine/rules is also there for the packages outside of it.
members=" $(sed -n 's/^ *members: \[\(.*\)\].*/\1/p' workspace.blood | tr -d '",') " together=
for package in $(find play net site engine creatures biomes sounds earlier -name package.blood 2>/dev/null | sort); do
  folder=$(dirname "$package")
  echo "== $folder"
  (cd "$folder" && blood check && blood lint)
  case $members in *" $folder "*)
    if [ "$together" ]; then echo "tested with $together"; continue; fi
    together=$folder ;;
  esac
  (cd "$folder" && blood test --release)
done
# In the one world the biomes lie beside each other, see biomes/world.sh.
echo "== the one world"
biomes/world.sh copy
(cd build/world/play && blood test --release -k 'the one world:')
echo "== TypeScript"
./scripts.sh check
# The helper judges by rules it takes out of the game, see helper/build.sh. It has to go on fitting together.
echo "== helper"
helper/build.sh
