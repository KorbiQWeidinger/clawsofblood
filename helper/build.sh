#!/bin/sh
# Gathers what the helper consists of in build/helper/: the worker, its settings and those rules of the game it judges by.
set -eu
cd "$(dirname "$0")/.."
out=$(pwd)/build/helper
rm -rf "$out" && mkdir -p "$out/rules/play" "$out/rules/biomes" "$out/rules/creatures/hoozap"
cp package.lock "$out/rules/"
sed "s|members: .*|members: [\"biomes/voltwood\", \"creatures/hoozap/moves\", \"play\"]|" workspace.blood > "$out/rules/workspace.blood"
cp -r biomes/voltwood "$out/rules/biomes/"
cp -r creatures/hoozap/moves "$out/rules/creatures/hoozap/"
cp play/package.blood play/kept.blood play/powers.blood "$out/rules/play/"
cp helper/rules.blood "$out/rules/play/root.blood"
(cd "$out/rules/play" && blood build play.root -o "$out/rules.wasm" --emit cdylib --opt s --target wasm32-unknown-unknown)
rm -r "$out/rules"
rules=$(sed -n 's/^pub const RULES: u32 = \([0-9]*\).*/\1/p' play/kept.blood)
cp helper/worker.ts "$out/"
sed "s/@@RULES@@/$rules/" helper/wrangler.json > "$out/wrangler.json"
