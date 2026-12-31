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
  rm -rf build/doors
  mkdir -p build/doors
  doors=$(pwd)/build/doors
  for package in $(find play net engine/drops creatures biomes sounds earlier -name package.blood 2>/dev/null | sort); do
    name=$(sed -n 's/^ *name: "\(.*\)".*/\1/p' "$package")
    entry=$(sed -n 's/^ *entry: "\(.*\)".*/\1/p' "$package")
    [ -n "$entry" ] || continue # a package that only others use has no exports
    (cd "$(dirname "$package")" && blood build "$entry" -o "$doors/$name.wasm" --emit cdylib --target wasm32-unknown-unknown --emit-header "$doors/$name.h")
    awk -v name="$name" -f engine/doors.awk "$doors/$name.h" > "$doors/$name.d.ts"
  done
  node_modules/.bin/tsc --noEmit
  ;;
*)
  echo "usage: scripts.sh compile|check" >&2
  exit 2
  ;;
esac
