# VITAL app source

Online, browser-based Army ICT training platform. `npm run build` produces `dist/`, which is served as the VITAL website (GitHub Pages) with sign-in and account sync through Supabase. Learners need a modern browser and an internet connection; nothing to install.

**Training aid only.** Supplements hands-on training. Real care follows current guidelines and unit SOPs. Sam approves each task before it ships; `TASK.verified` in source records clinical SME sign-off and stays `false` until it is given.

Rules: [`CLAUDE.md`](../../CLAUDE.md). How it runs and ships: [`docs/OPERATIONS.md`](../../docs/OPERATIONS.md). Decisions, sources and status: [`docs/doctrine-2026/`](docs/doctrine-2026/).

## Set up and build
1. Install Node.js 24 (the version CI uses).
2. In this folder: `npm ci`
3. Set `SUPABASE_URL` and `SUPABASE_ANON_KEY` (they live in the git-ignored `.env.local` at the repo root), then `npm run build`.

| Command | Result |
|---|---|
| `npm run build` | `dist/`: the real site. Only tasks listed in `LIVE` (`src/catalog.js`) are switched on. |
| `VITAL_ALL_TASKS=1 npm run build` | `dist-test/`: every task switched on, for tests. Never deployed. |
| `VITAL_PREVIEW=<ids> npm run build` | `dist-test/`: only the named tasks switched on. Never deployed. |
| `npm run dev` | Local server that rebuilds as files change. |
| `npm test` | All unit tests and contract checks (no browser needed). |

## Layout
| Path | What |
|---|---|
| `template.html` | Page HTML and CSS; the bundle is injected at `/*__BUNDLE__*/`, the fonts at `/*__FONTS__*/` |
| `build.mjs`, `dev.mjs` | esbuild bundle placed into the template, asset files copied; local server |
| `src/main.js` | Start-up, router and pages (home, tasks, records, lanes, admin, help, settings, about) |
| `src/*.js` | Account, sync, lanes, badges, validation tracker, tour: mostly pure modules, each described in its first line |
| `src/engine/` | Shared engine: `runner.js` (hands-on step tasks), `caseplayer.js` + `casescene.js` (sick-call tasks), `render.js`, `casualty.js`, `scoring.js`, `store.js` (event-sourced records), `registry.js` (package checks), `aliases.js` (old package ids) |
| `src/ict/<name>/` | One folder per task package (table below) |
| `src/assets/`, `assets/` | Built-in casualty mesh and brand marks; files served beside the page (patients, reference pages, fonts) |
| `tools/` | Python scripts that bake the patient models |
| `docs/` | Doctrine decisions and sources, the placement policy (v2.3), the Clinical theme (v2.6) |
| `../tests/` | Unit tests (`*_unit.mjs`), contract checks, and browser tests (Python + Playwright) |

| Folder | Package id | Task |
|---|---|---|
| `derm` | `derm-0125` | 081-68W-0125 Dermatological Complaint |
| `gyn` | `gyn-0165` | 081-68W-0165 Gynecological Complaint |
| `tele` | `tele-0167` | 081-68W-0167 Employ Telemedicine |
| `dental` | `dental-0168` | 081-68W-0168 Dental Emergencies |
| `gi` | `gi-0239` | 081-68W-0239 Gastrointestinal Complaint |
| `io` | `io-0238` (was `io-0237`) | 081-000-0238 Intraosseous Device |
| `mh` | `mh-0125` | 081-000-0125 Massive Hemorrhage |
| `ci` | `ci-0037` | 081-000-0037 Chest Injury |
| `tq` | `skill-tourniquet` (was `tq-tfc`) | Additional skill (Non-ICT): Limb Tourniquet |
| `nd` | `skill-ncd` (was `nd-ncd`) | Additional skill (Non-ICT): Needle Chest Decompression |
| `orient` | not registered | First-run orientation (not an ICT) |

Which of these soldiers can open is decided only by `LIVE` in `src/catalog.js`.

## Browser tests
`python -m pip install --require-hashes -r ict-sim-engine/tests/requirements.txt && python -m playwright install chromium` (from the repo root), then
`bash ict-sim-engine/tests/check.sh <suite.py>`: it builds, runs the unit tests and contract checks, then the suites you name.
