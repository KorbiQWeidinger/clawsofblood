#!/bin/sh
# Builds the page of Wavern into the folder given as the only argument. The package of Puddrake holds all three forms.
set -eu
cd "$(dirname "$0")"
../evolutions/alone.sh wavern "$1" puddrake
