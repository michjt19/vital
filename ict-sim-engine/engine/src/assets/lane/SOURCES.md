# Trauma lane scene files: where they come from

| File | What it is | Source and licence |
|---|---|---|
| `soldier.json` | Body, face, hands, shirt, trousers and boots of the Soldier, with skin weights | MakeHuman system assets, CC0 1.0 (`makehuman_system_assets_cc0.zip` from files2.makehumancommunity.org, sha256 `b542127a8e25547c7c29c19f2d1d2adb9a664c80396ecd694095dbc8028a0107`); body shape and skin weights from MPFB2, github.com/makehumancommunity/mpfb2, `src/mpfb/data`, commit `30c159e4632ce72a6c0c6ec9650987cf432608cc`, CC0 1.0. Fitted by `tools/fit_soldier.mjs` |
| `../patient.json` | Skin, eyes, brows and lashes of the casualty (body, pictures), shared with the sick-call tasks | The same two sources, CC0 1.0. Built by `tools/bake_patient.py` |
| `suit-normal.webp`, `suit-shade.webp`, `boot-normal.webp` | Cloth folds and their shade | MakeHuman system assets, CC0 (same file), made smaller |
| `light.json` | Stored light and shade for the scene | Our own, made by `tools/bake_light.py`. Run it again whenever a shape in the scene changes |

Armor, helmet, aid bag, trench, weapons, medical items, textures and sounds are made in code (`src/trauma/`). Nothing is loaded from another site.
The original downloads stay out of git, in `.local/lane-source/`. The CC0 1.0 text that came with the MPFB2 data is in `LICENSE.CC0.md`.
