#!/bin/sh
# Checks and tests every Blood package, then the types of the browser side.
set -eu
# The packages of workspace.blood are tested together, by the first of them. Their blood-lint.json is the one next to it: it
# allows exports that nothing in the workspace uses, because engine/rules is also there for the packages outside of it.
members=" $(sed -n 's/^ *members: \[\(.*\)\].*/\1/p' workspace.blood | tr -d '",') " together=
for package in $(find play net site engine creatures biomes sounds -name package.blood 2>/dev/null | sort); do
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
# A plugged creature is named only in its own folder and where it is registered, see play/kin.blood and play/plugs.ts.
echo "== plugged creatures"
for name in $(ls play/creatures); do
  named=$(grep -il "$name" play/*.blood play/*.ts play/*.sh play/page.html | grep -v -e '_tests\.blood$' -e '^play/kin\.blood$' -e '^play/families\.blood$' -e '^play/package\.blood$' || true)
  if [ -n "$named" ]; then echo "a shared file of the game names the plugged creature $name:" $named >&2; exit 1; fi
  for file in game.blood plug.ts; do [ -f "play/creatures/$name/$file" ] || { echo "play/creatures/$name has no $file" >&2; exit 1; }; done
done
echo "== TypeScript"
./scripts.sh check
# The helper judges by rules it takes out of the game, see helper/build.sh. It has to go on fitting together.
echo "== helper"
helper/build.sh
