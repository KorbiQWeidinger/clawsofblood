#!/bin/sh
# Builds the page of all evolutions into the folder given as the only argument.
set -eu
out=$1
cd "$(dirname "$0")"
mkdir -p "$out"
# Every package that a form named in evolutions.ts grows from.
forms="hoozap hoovolt thunderhoo puddrake slizzle pebbleat flurrup scorpyst"
../../modules.sh creatures/evolutions $(printf "creatures/%s " $forms)
../../build/evolutions-bundle evolutions "$out/index.html" $forms
