"""run_eng.py - run every eng_*.py in a subprocess; print PASS/FAIL name; exit 1 on any failure.
Run from repo root: python ict-sim-engine/tests/run_eng.py [name ...]
A script fails on non-zero exit (failed check, uncaught exception). Output is shown for failures."""
import subprocess, sys, pathlib, os
sys.stdout.reconfigure(encoding='utf-8', errors='replace')
here = pathlib.Path(__file__).resolve().parent
# These walkthroughs cover tasks that are switched off on the live site, so they need the all-tasks test build.
ALL = here.parent / 'engine' / 'dist-test' / 'ict_sim_engine.html'
if 'ICT_URL' not in os.environ and not ALL.exists(): sys.exit('No test build. In ict-sim-engine/engine run: VITAL_ALL_TASKS=1 node build.mjs')
ENV = dict(os.environ, PYTHONIOENCODING='utf-8', ICT_URL=os.environ.get('ICT_URL') or ALL.as_uri())
names = sys.argv[1:]
scripts = sorted(p for p in here.glob('eng_*.py') if p.name != 'eng_common.py' and (not names or p.stem in names))
bad = 0
for s in scripts:
    try:
        r = subprocess.run([sys.executable, str(s)], capture_output=True, text=True, timeout=900, encoding='utf-8', errors='replace', env=ENV)
        ok, out = r.returncode == 0, (r.stdout + r.stderr)
    except subprocess.TimeoutExpired:
        ok, out = False, 'TIMEOUT'
    print(('PASS ' if ok else 'FAIL ') + s.stem, flush=True)
    if not ok:
        bad += 1; print('\n'.join('    ' + l for l in out.strip().splitlines()[-15:]), flush=True)
sys.exit(1 if bad else 0)
