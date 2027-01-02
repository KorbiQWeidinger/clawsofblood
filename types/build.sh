#!/bin/sh
# Builds the page of the types into the folder given as the only argument. What there is to show comes from site/facts/types.blood.
set -eu
out=$1
cd "$(dirname "$0")"
mkdir -p "$out"
[ "${BUILT:-}" ] || ../scripts.sh compile
root=$(cd .. && pwd)
(cd ../site/facts && blood run facts.types.main -- "$root/types/page.html" "$root/build/js/types/host.js" "$out/index.html")
