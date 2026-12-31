#!/bin/sh
# Builds the page of Flurrup into the folder given as the only argument.
set -eu
cd "$(dirname "$0")"
../evolutions/alone.sh flurrup "$1"
