#!/bin/sh
# The browser side, written in TypeScript.
#   ./scripts.sh compile   every script of every page into build/js/, at the path it has here, without checking types
#   ./scripts.sh check     checks the types, among them every call from a page into Blood
set -eu
cd "$(dirname "$0")"
if ! [ node_modules/.package-lock.json -nt package-lock.json ]; then npm ci --ignore-scripts --no-audit --no-fund; fi
case ${1:-} in
compile)
  rm -rf build/js
  node_modules/.bin/tsc --noCheck
  ;;
check)
  # Blood lists a module's exports in a C header. Each header becomes a TypeScript interface, `HoozapModule` for the package `hoozap`.
  # Modules are built side by side. Those of one workspace would wait for each other, so every row has a store of its own.
  rm -rf build/doors
  mkdir -p build/doors
  doors=$(pwd)/build/doors
  rows=${JOBS:-3}
  row() {
    find play net engine/drops creatures biomes sounds -name package.blood | sort | awk -v row="$1" -v rows="$rows" 'NR % rows == row' | while IFS= read -r package; do
      name=$(sed -n 's/^ *name: "\(.*\)".*/\1/p' "$package")
      entry=$(sed -n 's/^ *entry: "\(.*\)".*/\1/p' "$package")
      [ -n "$entry" ] || continue # a package that only others use has no exports
      (cd "$(dirname "$package")" && blood build --slot "doors$1" "$entry" -o "$doors/$name.wasm" --emit cdylib --target wasm32-unknown-unknown --emit-header "$doors/$name.h")
      awk -v name="$name" -f engine/doors.awk "$doors/$name.h" > "$doors/$name.d.ts"
    done
  }
  started= number=0
  while [ "$number" -lt "$rows" ]; do row "$number" & started="$started $!"; number=$((number + 1)); done
  failed=0
  for one in $started; do wait "$one" || failed=1; done
  [ "$failed" = 0 ] || exit 1
  node_modules/.bin/tsc --noEmit
  ;;
*)
  echo "usage: scripts.sh compile|check" >&2
  exit 2
  ;;
esac
