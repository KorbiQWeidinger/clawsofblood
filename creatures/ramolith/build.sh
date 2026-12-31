#!/bin/sh
# Builds the page of Ramolith into the folder given as the only argument. Its shape is in creatures/pebbleat.
set -eu
cd "$(dirname "$0")"
../evolutions/alone.sh ramolith "$1" pebbleat
