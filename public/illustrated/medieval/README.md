# Illustrated medieval art

Generated whole-sprite illustration assets for the approved spacious 2.5D visual direction, 2026-11-12. Smooth hand-drawn contours, no nearest-neighbour scale conversion. Authoring reference was the approved town concept, not the rejected pixel implementation.

- `structures`: 48 independent sprites. Index order matches `MEDIEVAL_DESIGNS`: 36 architecture silhouettes (18 residential), then 12 workshop/market props.
- `workshops`: 12 function-specific sprites matching `MEDIEVAL_WORKSHOP_DESIGNS`.
- `nature`: 0 oak, 1 lime, 2 flowering orchard, 3 cypress, 4 flowering shrub, 5 willow.
- All atlases use 384px cells, six columns, smooth alpha. Metadata gives crop bounds, foot anchors, entrance anchors and normalized interaction contacts.
- `manifest-records.json` supplies exact encoded hashes and dimensions for the central asset manifest. It does not itself replace that manifest.

Built-in image generation produced the whole cutouts. `scripts/pack-illustrated-medieval.py` only crops/resamples/packs the supplied generated images; it does not synthesize building geometry. Source images and composited QA sheets remain outside runtime/Git in the local review directory. The script currently refers to those executor-local sources; preserve them before moving work to another computer.

Windmill and watermill are currently complete static sprites. Do not combine them with the retired pixel motion layers. New matching animation layers require separate art work.

Visual QA: checked on a neutral green surface at reduced game-like size; all 48 structures have distinct RGBA hashes. Soft-alpha backgrounds verified. Functional frontages are initial manual registrations and still require scene-level merchant/worker contact validation.
