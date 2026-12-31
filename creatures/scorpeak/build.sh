#!/bin/sh
# Builds the page of Scorpeak into the folder given as the only argument.
set -eu
cd "$(dirname "$0")"
../evolutions/alone.sh scorpeak "$1" scorpyst
