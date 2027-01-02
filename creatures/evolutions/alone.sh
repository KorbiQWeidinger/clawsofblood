#!/bin/sh
# Builds the page of one later form, such as Hoovolt, alone: alone.sh NAME FOLDER [PACKAGE]
# PACKAGE is the creature whose package holds the form, if it has none of its own.
set -eu
name=$1 out=$2 from=${3:-$1}
cd "$(dirname "$0")/../$from"
mkdir -p "$out"
../../modules.sh "creatures/$from" creatures/evolutions
cd ../evolutions
../../build/evolutions-bundle alone "$out/index.html" "$name" "$from"
cp "../$name/inspiration.png" "$out/inspiration.png"
