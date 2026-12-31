#!/bin/sh
# Builds the page of Puddrake into the folder given as the only argument.
set -eu
cd "$(dirname "$0")"
../evolutions/alone.sh puddrake "$1"
