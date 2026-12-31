#!/bin/sh
# Builds the page of Howlstice into the folder given as the only argument.
set -eu
cd "$(dirname "$0")"
../evolutions/alone.sh howlstice "$1" flurrup
