#!/bin/sh
# Builds the page of Fenrime into the folder given as the only argument.
set -eu
cd "$(dirname "$0")"
../evolutions/alone.sh fenrime "$1" flurrup
