# Compact village asset refinement · v7

Generated with the built-in OpenAI image generation tool on2026-11-08, editing the retained authored Pixel sources.

- `rabbit.png`: genuinely transparent replacement of the former white-matte six-by-five pose sheet. All thirty complete rabbit poses and five original views remain; native packing uses explicit actual body bounds and foot anchors. Runtime Pixel and Original3D billboard both load this version.
- `machines.png`: static waterwheel trestle/flume and an independent front-facing whole wheel. The support keeps one fixed transform; the wheel rotates around its registered axle in its local plane and is then projected. This replaces the former four differently drawn complete structures.
- `mill.png`: a primitive grain-milling shelter with two low grinding stones, grain baskets, flour bowl, rough branch posts and hide canopy, used by the actual `grainMill` facility and its grain→flour jobs.

PNGs retain the generated source pixels. `scripts/index-compact-assets.py` only writes semantic crop/anchor metadata and the PNG-hash manifest. The raw v2/v6 source images and the pre-refinement baseline remain available. Exact prompts are in `designs/compact-village-2026-11-08/PROMPTS.md`.

`crossings.json` re-registers the twelve retained v6 crossing images from whole connected cutouts and inspected deck endpoints. It fixes neighboring-image fragments and incorrect near-vertical endpoints; no PNG pixels are rewritten. `pixelBridge.ts` uses the saved ramp profile and separate back/front layers, cached independently of moving residents. Shelter lamp anchors are measured in the eighteen complete shelter cutouts.
