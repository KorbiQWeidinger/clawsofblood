#!/bin/sh
# Builds the page of Scorpyst into the folder given as the only argument.
set -eu
cd "$(dirname "$0")"
../evolutions/alone.sh scorpyst "$1"
