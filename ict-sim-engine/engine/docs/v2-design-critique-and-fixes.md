# ICT Sim Engine — v2 design critique & fix map

Reviewer lens: graphics / game designer, checked against the project non-negotiables (validated interaction, ICT traceability, offline-first, safety framing, accessibility minimums). Every finding below was fixed in prototype v2 unless marked open.

## 1. Bodies and devices

| # | v1 problem | Why it matters | v2 fix |
|---|---|---|---|
| 1 | Casualty built from capsules and tubes ("sausage limbs"); IO arm was a hinged cylinder. | Soldiers can't relate primitives to a real patient. Landmarks (2–3 in above the wound, humeral head) mean nothing on a tube. | Rigged CC0 human (MakeHuman/MPFB2 base mesh, 53-bone game rig) baked to the engine format: GPU skinning, skin/hair/eye/uniform shading, trauma-sheared sleeve, wound and blood run-off shaders. |
| 2 | Validation used hand-typed coordinates that only fit the primitive body. | Swapping the body would silently break GO/NO-GO. | Anatomy is **measured at load**: limb cross-section profiles, joint positions, landmark vertices, polar skin sections (raycast). Same asset + pose → same numbers (deterministic). Validators unchanged. |
| 3 | Tourniquet band was a scaled ellipse that sank into or floated off the leg. | Breaks the "band on skin" standard visually. | Band geometry is fitted per placement to the real skin cross-section at both band edges. |
| 4 | Devices were boxes and cylinders; driver looked like a toy. | Low credibility; trainees can't recognize kit. | `engine/devices.js`: lathe/extruded/rounded PBR models — knurled windlass, U-clip, woven webbing with bump, pistol-grip IO driver with overmold and trigger, luer needle hub, graduated syringe with ribbed stopper, sharps container with biohazard label, stabilizer, extension set. No brand trade dress. |
| 5 | Kit tray used flat SVG clip-art unrelated to the 3D items. | Mismatch between what you pick and what appears. | Tray, task page and catalog images are **rendered from the same 3D models** (offscreen render → thumbnail). SVG remains as the required fallback image. |
| 6 | No life: static casualty, items popped in. | Feels like a diagram, not a patient. | Breathing (rate scales with blood loss), settle-in placement easing for devices, driver vibration while drilling (deterministic). All visual-only; disabled with Reduce motion. |
| 7 | Blood smear rendered as a red band across *both* legs. | Wrong-limb cue = negative training. | Run-off is gated to the injured limb, follows gravity, breaks into rivulets. |

## 2. Environment and camera

| # | v1 problem | v2 fix |
|---|---|---|
| 8 | Dark muddy ground + flat poncho; heavy fog; shadows only near origin. | Neutral simulation-bay floor with subtle 10 cm scale grid, OD litter pad auto-centred under the casualty, theme-aware background, shadow frustum follows the camera target (sharper shadows everywhere). |

## 3. Theme, layout, IA

| # | v1 problem | v2 fix |
|---|---|---|
| 9 | "Tactical console" black/gold theme, corner brackets, glow, scan-grid — read as a game skin. | Professional design system: neutral slate surfaces, one accent (Army gold) for primary action/selection only, semantic status colors, 10 px radius cards, light **and** dark themes (system default). |
| 10 | Tiny all-caps monospace labels everywhere (11–12 px). | Sentence case, system UI font, 13 px minimum, monospace only for task numbers and data. |
| 11 | Google Fonts loaded from the network. | Violated offline-first. Removed; system font stack only. |
| 12 | Three tabs; no task page, help, settings or about. | Sidebar app shell (drawer on mobile) with Home, Task catalog, Task detail, My training, Help & tutorials, Instructor, Settings, About + global task search. |
| 13 | Holographic capsule "skill map". | Gimmick. Replaced by a task map rendered from the real casualty mesh with status markers projected from the skeleton. |
| 14 | Catalog accordion of text rows. | MOS sidebar + task cards with rendered device images, status, MOS chips; in-development tasks clearly separated and unnumbered. |
| 15 | No first-run experience. | 4-step onboarding (welcome → profile → display → orientation). |
| 16 | No way to learn controls before being graded. | **Orientation package** (9 validated steps: orbit, zoom, drop zone, tap, hold, drag onto body, pull, rotate, align). Not scored; logged as `orientation.completed`. |

## 4. In-task HUD

| # | v1 problem | v2 fix |
|---|---|---|
| 17 | Full-width black bar, mono text, separate progress line. | Floating glass HUD: back, "Step n of N", step title, segmented progress (done/current), mode chip, time/errors, quiet utility buttons. |
| 18 | Feedback toast pinned at top — far from where the learner acted. | Feedback anchors at the point of the last action (drop/tap/release), falls back to top-center. |
| 19 | Dashed drop zones looked like placeholders. | Solid glass tiles with icons; hover/cue/done states. |
| 20 | Intro sheet was a long wall of text with buttons at the very bottom. | Card panel with sticky footer (mode choice + Begin always visible). |
| 21 | Drill audio played for any hold. | Hold definitions can opt out (`sound: false`). |

## 5. Accessibility & performance

- Text-size (Large), reduce-motion, sound and graphics-quality settings, persisted per device.
- Focus rings on all controls; dialogs labelled; status never conveyed by color alone (text + icon).
- Battery-saver graphics (pixel ratio 1, 1024 shadows). Full-screen screens pause GPU work.

## Open items
- SME verification of both ICT packages (content still flagged pending).
- Hands are not modeled on the learner side (actions are tool-driven). Candidate for v3.
- Wound/IO site detail could use authored decals once an asset pipeline is approved.
