#!/bin/sh
# Checks and tests every Blood package, then the types of the browser side.
set -eu
# The packages of workspace.blood are tested together, by the first of them.
members=" $(sed -n 's/^ *members: \[\(.*\)\].*/\1/p' workspace.blood | tr -d '",') " together=
for package in $(find play net creatures biomes sounds earlier -name package.blood 2>/dev/null | sort); do
  folder=$(dirname "$package")
  echo "== $folder"
  (cd "$folder" && blood check && blood lint)
  case $members in *" $folder "*)
    if [ "$together" ]; then echo "tested with $together"; continue; fi
    together=$folder ;;
  esac
  (cd "$folder" && blood test --release)
done
echo "== TypeScript"
./scripts.sh check
