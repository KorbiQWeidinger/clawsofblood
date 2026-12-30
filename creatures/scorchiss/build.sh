#!/bin/sh
# Builds the page of Scorchiss into the folder given as the only argument.
set -eu
cd "$(dirname "$0")"
../evolutions/alone.sh scorchiss "$1" slizzle
