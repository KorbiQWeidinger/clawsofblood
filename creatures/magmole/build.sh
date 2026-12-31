#!/bin/sh
# Builds the page of Magmole into the folder given as the only argument.
set -eu
cd "$(dirname "$0")"
../evolutions/alone.sh magmole "$1"
