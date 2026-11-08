# Pixel style assets

The user-selected visual reference is `designs/pixel-style-selected.png` (2026-11-07). Current atlases use complete authored cutouts and whole-character frames generated with the built-in ImageGen tool, followed by registered sprite extraction. No game-reference image is a product asset or a static scene background.

Current runtime image groups:

- Root: buildings, props, props-life, nature, seasons, paddling and the east-facing base animals.
- v2: facilities, effects, surfaces, nature variants, fences and additional animal directions/actions.
- v4: cargo contents held by real residents.
- v6: living shelters, facilities, objects, crops, cargo, woodland, crossings, goods, ducks and geese. Crossings use the corrected v7 metadata.
- v7: the corrected rabbit and fixed mill; v8: the opaque crane.
- v9: ten complete resident atlases, expansion structures, independent stalls and goods.
- v10: communal homes and flowering herbs.

Per-atlas JSON records frames, contact/seat anchors and material registration. Current reconstruction sources and prompts live under `designs/`; legacy test inputs live under `tests/fixtures/`, outside runtime delivery. Superseded actor sheets, waterwheel art and review media have been removed.

Retained PNGs were losslessly re-encoded: complete decoded RGBA, dimensions, alpha and original PNG color/profile chunks are unchanged. Encoded-file hashes are updated; verification is recorded in `docs/ASSET_COMPRESSION.json`. The renderer still performs its existing cutout normalization at load time. Original 3D assets and licensing remain available alongside Pixel.
