# Authored pixel structures and atmosphere

Created with the built-in `image_gen.imagegen` tool from `designs/pixel-style-selected.png`; nature also uses the original `public/pixel/nature.png` as a palette/species reference. Original generated PNG bytes are preserved. Full prompts and source generation paths are stored beside each atlas in `*-prompt.json` files. No CLI/API fallback was used.

| Atlas | Layout | Authored contents |
| --- | --- | --- |
| shelters.png | 6×3 | 18 structurally different shelters, index `model*6+variant%6`, six existing capacity families |
| facilities.png | 6×5 | 18 functional work areas, six market/barter structures, four same-stand waterwheel rotation frames, bare hearth and landing |
| effects.png | 6×5 | Three opaque sky textures, clouds, sun/moon, shadows, six smoke frames, four flame frames, four fading ripples, wake, glint and dust |
| natureVariants.png | 6×5 | Ten distinguishable species × three genuinely different trunk/canopy structures, index `model*10+species` |

## Metadata contract

Every frame uses atlas-global `rect` and `anchor` coordinates. `baseW` remains `image.width/cols` so per-frame crop width does not change rendering scale. Shelters, facilities and trees are detected as complete global 8-connected alpha≥96 components, with two pixels of safe crop padding. Some generated objects cross nominal cell boundaries; cropping strictly to the cell would truncate outlines. There are exactly 18/30/30 substantial connected components respectively.

Nature ground anchors use the actual root pixels in the bottom ten opaque rows, rather than the canopy center. This keeps leaning trunks attached to their world positions. Facilities contain global `chimneyAnchor` and `fireAnchor` metadata measured from the actual sprite. Their source art has no baked smoke or flame.

Effects use per-frame alpha thresholds because smoke, water ripples and shadows deliberately fade. `frame.alphaCutoff` overrides atlas `alphaCutoff`. In particular ripple frames21/22 have low maximum alpha and must retain their lower cutoffs8/3. Sky frames0–2 are opaque and exclude the four-pixel export border. Smoke and flame frames retain a fixed source emitter origin through their full loop.

`src/pixelStructures.ts` provides the index maps and simple selectors. This asset package does not mutate world generation, saves, animation clocks or simulated production. Runtime integration and desktop/user visual acceptance are separate from the atlas metadata checks.

## Fence, bank and market-back extension

`fences.png/json` adds24 authored cutouts in6×4 order: four connected branchrail orientations, four opengate views, four lowwattle orientations, four naturalshore transition clumps, four marketback variants and four everydaycommons props. Fence/gate/wattle frames0–11 include atlas-global `endA`/`endB` postfoot coordinates and `screenAngle`; choose an appropriate orientation instead of rotating verticalstakes. Opengate7 is a diagonal rather than a perfectrecedingvertical view, so its actualangle is recorded. Marketbacks16–19 have closednear-sidebackrails with goods partlyvisiblebehind. `FENCE_FRAMES` maps the keys.

This sheet has46 connectedcomponents because open gates have detachedposts and the pebbles are individualrocks. Metadata groups completecomponents perobject and never clips to a nominalcell. All24rectangles,12endpointpairs and unchanged originalPNGbytes were verified. Runtime fencejoining andbankblend acceptance require a later integrated screenshot.
