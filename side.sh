#!/bin/sh
# Runs a command for every line of its input, side by side:
#   printf '%s\n' a b | ./side.sh COMMAND       runs `COMMAND a` and `COMMAND b`
#   ... | ./side.sh --compile COMMAND           for commands that compile: each `blood` gets two workers, and half as many run at a time
# JOBS is how much may work at a time, all in all. Without it that is half the cores on a Mac, but no more than 6, because
# somebody works on it, and all cores elsewhere.
# What they print comes when all are done, in the order of the lines and not of the clock. What failed comes last, and then this fails too.
set -eu
if [ "${JOBS:-}" ]; then jobs=$JOBS
elif [ "$(uname)" = Darwin ]; then jobs=$(($(sysctl -n hw.ncpu) / 2)); [ "$jobs" -le 6 ] || jobs=6
else jobs=$(nproc 2>/dev/null || echo 2); fi
export BLOOD_JOBS=1
if [ "$1" = --compile ]; then shift; BLOOD_JOBS=2 jobs=$((jobs / 2)); fi
[ "$jobs" -ge 1 ] || jobs=1
SIDE=$(mktemp -d) COMMAND=$*
export SIDE COMMAND
trap 'rm -rf "$SIDE"' EXIT
trap 'exit 1' INT TERM
awk 'NF { print ++n, $1 }' > "$SIDE/lines"
xargs -n 2 -P "$jobs" sh -c '$COMMAND "$2" > "$SIDE/$1" 2>&1 && mv "$SIDE/$1" "$SIDE/$1.done" || { echo "exit code $?" >> "$SIDE/$1"; exit 1; }' side < "$SIDE/lines" || true
failed=
while read -r n line; do
  if [ -e "$SIDE/$n.done" ]; then cat "$SIDE/$n.done"; else failed="$failed $n"; fi
done < "$SIDE/lines"
[ "$failed" ] || exit 0
for n in $failed; do
  echo "== failed: $(sed -n "$n s/^[0-9]* //p" "$SIDE/lines")"
  [ ! -e "$SIDE/$n" ] || cat "$SIDE/$n"
done >&2
exit 1
