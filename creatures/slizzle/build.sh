#!/bin/sh
# Builds the page of Slizzle into the folder given as the only argument.
set -eu
cd "$(dirname "$0")"
../evolutions/alone.sh slizzle "$1"
