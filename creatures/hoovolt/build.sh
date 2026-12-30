#!/bin/sh
# Builds the page of Hoovolt into the folder given as the only argument.
set -eu
cd "$(dirname "$0")"
../evolutions/alone.sh hoovolt "$1"
