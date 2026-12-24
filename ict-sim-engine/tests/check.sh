#!/usr/bin/env bash
# Build + all unit tests and contract checks, then any engine tests named as arguments, one at a time.
# Prints one PASS/FAIL line per step and the tail of the output only on failure.
#   bash ict-sim-engine/tests/check.sh                  # build + unit tests + contract checks
#   bash ict-sim-engine/tests/check.sh eng_io0238.py    # + one engine test
set -u
cd "$(dirname "$0")/../.." || exit 1
export PYTHONUTF8=1
# local builds only need placeholder keys; CI builds with the real secrets
export SUPABASE_URL="${SUPABASE_URL:-https://testlocal0000.supabase.co}"
export SUPABASE_ANON_KEY="${SUPABASE_ANON_KEY:-sb_publishable_testlocal}"
T=ict-sim-engine/tests
log=$(mktemp)
trap 'rm -f "$log"' EXIT
failed=0
run() {
  local name=$1; shift
  if "$@" >"$log" 2>&1; then
    echo "PASS  $name"
  else
    echo "FAIL  $name"; tail -n 25 "$log" | sed 's/^/      /'; failed=1
  fi
}
run build npm --prefix ict-sim-engine/engine run build
run "unit tests + contract checks" node "$T/run_checks.mjs" --built
# Browser tests of task behavior run against the all-tasks test build (dist-test/); pulled_ui.py checks the real one.
if [ $# -gt 0 ]; then
  run build-all-tasks env VITAL_ALL_TASKS=1 npm --prefix ict-sim-engine/engine run build
  all=$(python -c "import pathlib;print(pathlib.Path('ict-sim-engine/engine/dist-test/ict_sim_engine.html').resolve().as_uri())")
fi
for t in "$@"; do
  if [ "$t" = pulled_ui.py ]; then run "$t" python "$T/$t"; else run "$t" env ICT_URL="$all" python "$T/$t"; fi
done
exit $failed
