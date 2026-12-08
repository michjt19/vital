# ICT Sim Engine — prototype v2 engine changes

Supplements `engine/prototype-v1-architecture.md`. The v1 package contract still holds; v2 adds the items below. Nothing here changes how GO / NO-GO is decided.

## New engine modules
| Module | Purpose |
|---|---|
| `engine/casualty.js` | Rigged CC0 human (decoded once): GPU-skinned mesh + CPU-skinned collider. API: `hit`, `probe`, `section(x, yc, zc, n, bones)` (polar skin radii by raycast), `limbProfile` (±12 mm windowed min/max, smoothed), `landmark`, `jointWorld`, `blend(from, to, t, bones)`, `bakeCollider`, `animate(dt,{rate,depth})` (breathing). Auto-centres the litter pad (`R.pad`). |
| `engine/devices.js` | Procedural PBR device library (`MAT`, `rbox`, tourniquet parts, `ioDriver`, needle hub/flange, `syringeParts`, `sharpsContainer`, stabilizer, extension set) and `DEVICE_MODELS` for thumbnails. `createSettler()` = visual-only placement easing (respects reduce-motion). |
| `engine/thumbs.js` | `kitThumb(R, pkg, toolId)` → cached PNG rendered from `pkg.toolModel(id)`; `toolImg()` falls back to the package SVG icon. |
| `render.js` additions | `snapshot(obj, {w,h,dir,up,ortho,pad})` → `{url, project(p)}` offscreen render (2× supersampled); `setTheme('dark'|'light')`; `setQuality('high'|'low')`; `pad`. |

## Package contract additions (optional unless noted)
- `toolModel(id)` → THREE.Object3D for kit images. `heroTool` → tool id used for catalog/task/home imagery.
- `kind: 'orientation'` → not an ICT: excluded from catalog/KPIs, no question bank required, every step **must** name its `control`; completion logs `orientation.completed` and shows the orientation done screen.
- Step hook `onCamera(c, S, tol, A)` with `c = {turnedDeg, dist, dist0, zoom}` — camera-goal steps (orbit/zoom). Measured only while the learner controls the camera (not during fly-to tweens). Registry accepts it as both validator and interaction.
- Hold definitions: `sound: false` suppresses drill audio.

## Runner changes
- `open(pkg, {mode})` pre-selects the intro mode (task page "Practice" vs "Evaluate").
- Segmented step progress in the HUD (`#hSeg`); "Step n of N".
- Feedback toast anchors to the last pointer-up point for 1.5 s (world-anchored feedback).
- `setPrefs({sound})` from Settings.

## Shell (main.js)
Routes: `#dashboard`, `#catalog[-<mos>]`, `#task-<id>`, `#records`, `#instructor`, `#help`, `#settings`, `#about`, `#ict-<id>`. Device-local prefs (`ictse.prefs.v1`): theme, text size, motion, sound, graphics, onboarded, primary MOS. First-run onboarding opens on shell routes only (never over a deep link into a task).

## Test coverage (Playwright + SwiftShader)
- `eng_run.py` — TQ: catalog → task page → evaluation → pulse-present regression loop → GO → knowledge check → completion → records.
- `eng_io.py` — IO: full GO run, failed test → remediation practice → retake → completion; overdrill critical NO-GO.
- `eng_orient.py` — orientation: all 9 control lessons including real orbit/zoom input → done screen → home card cleared.
- `ui_shots.py` — every shell page + onboarding, desktop and 390 px mobile.
