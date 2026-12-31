#!/bin/sh
# Builds the page of Preysicle into the folder given as the only argument.
set -eu
cd "$(dirname "$0")"
../evolutions/alone.sh preysicle "$1"
