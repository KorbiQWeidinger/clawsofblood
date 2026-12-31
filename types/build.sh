#!/bin/sh
# Builds the page of the types into the folder given as the only argument. What there is to show comes from play/types.blood.
set -eu
out=$1
cd "$(dirname "$0")"
mkdir -p "$out"
../scripts.sh compile
root=$(cd .. && pwd)
(cd ../play && blood run play.types.main -- "$root/types/page.html" "$root/build/js/types/host.js" "$out/index.html")
