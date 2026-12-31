#!/bin/sh
# Builds the page of Coralray into the folder given as the only argument.
set -eu
cd "$(dirname "$0")"
../evolutions/alone.sh coralray "$1"
