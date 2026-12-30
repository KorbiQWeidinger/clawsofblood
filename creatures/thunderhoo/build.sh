#!/bin/sh
# Builds the page of Thunderhoo into the folder given as the only argument.
set -eu
cd "$(dirname "$0")"
../evolutions/alone.sh thunderhoo "$1"
