#!/bin/sh
# Builds the page of the fire snakes' moves into the folder given as the only argument. All its forms use the same page.
set -eu
out=$1
cd "$(dirname "$0")"
mkdir -p "$out"
../../../modules.sh creatures/slizzle/moves creatures/slizzle
cd ..
../../build/slizzle-bundle "$out/index.html"
