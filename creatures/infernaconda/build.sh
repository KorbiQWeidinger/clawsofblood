#!/bin/sh
# Builds the page of Infernaconda into the folder given as the only argument.
set -eu
cd "$(dirname "$0")"
../evolutions/alone.sh infernaconda "$1" slizzle
