#!/bin/sh
# Checks and tests every Blood package, then the types of the browser side. Every lane says in one line how long it took; what
# a lane that failed had to say comes at the end, and all of it is kept in build/check/.
#   ./check.sh         everything, needed before a merge
#   ./check.sh quick   while working: only what the files changed since origin/main can affect
# JOBS says how many things may run at the same time.
set -eu
cd "$(dirname "$0")"
logs=$(pwd)/build/check
if [ -z "${JOBS:-}" ]; then
  if [ "$(uname)" = Darwin ]; then JOBS=$(($(sysctl -n hw.ncpu) / 2)); [ "$JOBS" -le 6 ] || JOBS=6; else JOBS=$(nproc); fi
fi
# Two rows of lanes run side by side, each with half of them.
half=$((JOBS / 2)); [ "$half" -ge 1 ] || half=1
# On a busy machine a long test needs more than the 30 seconds Blood gives it.
export BLOOD_TEST_TIMEOUT_MS="${BLOOD_TEST_TIMEOUT_MS:-120000}"
threads() { export BLOOD_JOBS="$1" BLOOD_THREADS="$1"; }

# One package outside of the workspace, for the lane `packages`. What it says stays together.
if [ "${1:-}" = package ]; then
  if said=$(cd "$2" && blood check 2>&1 && blood lint 2>&1 && blood test --release 2>&1); then failed=0; else failed=1; fi
  printf '== %s\n%s\n' "$2" "$said"
  exit $failed
fi

members=$(sed -n 's/^ *members: \[\(.*\)\].*/\1/p' workspace.blood | tr -d '",')
inside="^($(echo $members | tr ' ' '|'))/"
outside=$(find play net site engine creatures biomes sounds -name package.blood | sed 's|/package.blood$||' | sort | grep -vxF "$(printf '%s\n' $members)")
lanes="workspace types packages helper plugs lands world" targets=
case ${1:-} in
'') ;;
quick)
  # Without origin/main this stops here, instead of finding nothing to check.
  base=$(git merge-base origin/main HEAD)
  changed=$(git diff --name-only --no-renames "$base" && git ls-files --others --exclude-standard)
  touched() { printf '%s\n' "$changed" | grep -qE "$1"; }
  if ! touched '^check\.sh$'; then
    lanes="plugs lands"
    blood=$(printf '%s\n' "$changed" | grep -E "$inside.*\.blood$" || true)
    settings='^(workspace\.blood|package\.lock|blood-lint\.json)$'
    if [ "$blood" ] || touched "$settings"; then
      lanes="workspace world helper plugs lands"
      # Only the tests that reach a changed file, unless a file is gone or the settings of a package changed.
      touched "$settings|^biomes/world\.sh$" || targets=$blood
      for file in $targets; do case $file in */package.blood) targets= ; break ;; esac; [ -f "$file" ] || { targets=; break; }; done
    else
      ! touched '^biomes/world\.sh$' || lanes="world $lanes"
      ! touched '^helper/' || lanes="helper $lanes"
    fi
    ! touched '\.(blood|ts)$|^(workspace\.blood|package\.lock|scripts\.sh|engine/doors\.awk|tsconfig\.json|package(-lock)?\.json)$' || lanes="types $lanes"
    outside=$(for folder in $outside; do ! printf '%s\n' "$changed" | grep -E "^$folder/" | grep -qvE "$inside|\.ts$" || echo "$folder"; done)
    [ -z "$outside" ] || lanes="packages $lanes"
  fi ;;
*) echo "usage: check.sh [quick]" >&2; exit 2 ;;
esac

# Runs the tests named in the options, with `targets` only those that reach one of them, which may be none.
tests() {
  [ "$targets" ] || { blood test --release "$@"; return; }
  if said=$(blood test --release --all-reaching "$@" $targets 2>&1); then failed=0; else failed=$?; fi
  printf '%s\n' "$said"
  case $failed$said in 2*"no matching tests"*) return 0 ;; esac
  return $failed
}

# The packages of workspace.blood are checked, linted and tested together. Their blood-lint.json is the one next to it: it
# allows exports that nothing in the workspace uses, because engine/rules is also there for the packages outside of it.
workspace() { threads "$half"; blood check && blood lint && tests; }

# In the one world the biomes lie beside each other, see biomes/world.sh.
world() { threads "$JOBS"; biomes/world.sh copy && cd build/world && tests -k 'the one world:'; }

packages() { threads 1; printf '%s\n' $outside | xargs -n 1 -P "$half" ./check.sh package; }

types() { threads 1; JOBS=$half ./scripts.sh check; }

# The helper judges by rules it takes out of the game, see helper/build.sh. It has to go on fitting together.
helper() { threads "$half"; helper/build.sh; }

# A plugged creature is named only in its own folder and where it is registered, see play/kin.blood and play/plugs.ts.
plugs() {
  for name in $(ls play/creatures); do
    # All its forms too. Left out: what every creature still shares from creatures/hoozap, above all the types in hoozap_moves, and the
    # old names of what is kept on the device, of the sound of whoever is too tired, and of the address of the page to try moves in.
    forms=$(sed -n "s/.*key: '\([a-z]*\)'.*/\1/p" "play/creatures/$name/plug.ts" | paste -sd'|' -)
    named=$(grep -in '' play/*.blood play/*.ts play/*.sh play/page.html | grep -v -e '^[^:]*_tests\.blood:' -e '^play/kin\.blood:' -e '^play/families\.blood:' -e '^play/package\.blood:' \
      | sed "s/hoozap_moves//g;s|creatures/hoozap/||g;s/'wildbeat\.hoozap'//;s/'hoozap\.tired'//;s/get('hoozap')//" | grep -iE "$forms|$name" || true)
    if [ -n "$named" ]; then printf 'a shared file of the game names the plugged creature %s:\n%s\n' "$name" "$named"; return 1; fi
    for file in game.blood plug.ts; do [ -f "play/creatures/$name/$file" ] || { echo "play/creatures/$name has no $file"; return 1; }; done
  done
}

# Every biome of the world is known where no compiler and no test would miss it, see "To add a biome" in docs/worlds.md.
lands() {
  number=0 missing=
  for name in $(sed -n 's/^pub const ALL: .* = \[\(.*\)\].*/\1/p' biomes/border/border.blood | tr -d , | tr A-Z a-z); do
    number=$((number + 1))
    [ -f "biomes/$name/host.ts" ] || [ -f "biomes/$name/draw.ts" ] || missing="$missing\nbiomes/$name has neither a host.ts nor a draw.ts"
    [ "$name" = voltwood ] || grep -q "^  { biome: $number, name: '$name'," biomes/lands.ts || missing="$missing\n$name has no line with the number $number in LANDS in biomes/lands.ts"
    grep -q "^  $name: {" biomes/sums.js || missing="$missing\n$name has no line in BIOMES in biomes/sums.js"
    grep -q "^assets/biomes/$name  *| biome " site/pages.txt || missing="$missing\n$name has no line in site/pages.txt"
  done
  [ "$number" -gt 0 ] || missing="\nno biome is found in ALL in biomes/border/border.blood"
  [ -z "$missing" ] || { printf "$missing\n"; return 1; }
}

# Those of the named lanes that are wanted, one after the other.
row() {
  for lane in "$@"; do
    case " $lanes " in *" $lane "*) ;; *) continue ;; esac
    began=$(date +%s)
    if ("$lane") > "$logs/$lane" 2>&1; then said=ok; : > "$logs/$lane.ok"; else said=FAILED; fi
    awk -v lane="$lane" -v said="$said" -v seconds=$(($(date +%s) - began)) '
      match($0, /picked=[0-9]+/) { tests += substr($0, RSTART + 7, RLENGTH - 7) }
      END { printf "%-6s %-9s %4d s%s\n", said, lane, seconds, tests ? "  " tests " tests" : "" }' "$logs/$lane"
  done
}

# Ctrl-C ends everything this script has started.
stop() { set -- "$1" $(pgrep -P "$1"); [ "$1" = $$ ] || kill "$1" 2>/dev/null || true; shift; for child in "$@"; do (stop "$child"); done; }
trap 'trap - INT TERM; stop $$; exit 130' INT TERM
rm -rf "$logs" && mkdir -p "$logs"
row workspace &
row types packages helper plugs lands &
wait
# Two long runs of tests side by side slow each other down to less than one after the other, so this one comes last.
row world &
wait
failed=0
for lane in $lanes; do
  # A lane that never ran has not passed either.
  if ! [ -f "$logs/$lane.ok" ]; then failed=1; echo; echo "== $lane failed"; cat "$logs/$lane" || true; fi
done
exit $failed
