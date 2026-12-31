#!/bin/sh
# Builds the page of Pebbleat into the folder given as the only argument.
set -eu
cd "$(dirname "$0")"
../evolutions/alone.sh pebbleat "$1"
