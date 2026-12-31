#!/bin/sh
# Builds the page of Joltlynx into the folder given as the only argument.
set -eu
cd "$(dirname "$0")"
../evolutions/alone.sh joltlynx "$1"
