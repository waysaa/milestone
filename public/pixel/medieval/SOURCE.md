# Medieval authored pixel assets

Generated for this project's independent medieval era with the built-in image-generation tool on 2026-11-12. The source prompts requested complete isometric pixel buildings, consistent front/right elevated view, upper-left light, cream plaster / pale stone / dark timber, distinct muted roof palettes, transparent background and no terrain platforms. Each six-cell architectural sheet described six different structural silhouettes, not color variants.

Runtime catalog: 36 distinct complete architectural silhouettes, including 18 residential designs, plus six compact street workstations and six market canopy/stock variants; sixteen complete horse-cart sprites (four directions, two gait poses, loaded and empty versions). Raw generated sheets remain outside Git; the compiled WebP, transparent crop/entrance metadata and packing script are the runtime sources of truth. No existing ancient assets are replaced.

Packing uses authored whole-sprite alpha, removes detached cross-cell export crumbs, nearest-neighbor reduction to 192-pixel architectural cells / 96-pixel vehicle cells, and quality-92 WebP. Alpha is lossless after the deliberate binary cutout step. The manifest's `beforeBytes` for these two new packed atlases is the total of their authored source-sheet PNG bytes, not a claim of same-size lossless compression. Output is approximately 578 KB combined.

Generation sheets, ordered by runtime frame index:

- 0–5: stone cottage, narrow townhouse, courtyard house, corner shop, double-gable house, riverside house.
- 6–11: smithy, bakery, granary, weaver, pottery kiln, carpenter.
- 12–17: guildhall, clocktower, compact keep, gatehouse, market hall, inn.
- 18–23: apothecary, warehouse, windmill, watermill, stable, fountain.
- 24–29: ochre porch house, external-stair stone house, steep gable house, merchant courtyard, turret townhouse, gambrel house.
- 36–41: pottery bench, basket bench, standing loom, brick oven, smoking counter, town well.
- 42–47: striped bread/grain, produce, fish, textile, pottery and tool market stalls. These six share market-stall anatomy but have purpose-specific stock and canopies, and are not counted as six residential silhouettes.
- 30–35: paired townhouses, battlement cottage, stair-tower house, catslide cottage, brick stepped-gable house, stone manor.

Visual checks performed: all packed silhouettes inspected together at runtime resolution, actual alpha verified, accidental neighboring-cell fragments removed, catalog/metadata counts and pixel hashes checked. These checks are not user aesthetic acceptance. The scene must also be reviewed at normal/farthest zoom for scale, entrances and obstruction.

Vehicle cargo is a generic sack load. Routing distinguishes cargo purpose, but the visible sack load is not a distinct per-commodity inventory. Windmill sails and waterwheel are part of whole authored structures, currently static. Four-direction two-pose horse gait is intentionally small and bounded, not a claim of eight-direction high-frame animation.

## Residents: authored-pose cloth material (2026-11-12)

Medieval residents retain the complete v9 authored actor poses and all original
foot/seat/grip registration. `medievalActorClothes.ts` supplies an era-only dyed
cloth material, restricted by source linen chroma and pose-specific torso rows.
Six pale/cool-cloth identities receive muted blue, green, ochre or russet cloth;
four already warm-clothed identities remain unchanged, since safely separating
their cloth from skin by chroma is ambiguous. This is **not** a new long-sleeved
costume, hat set, segmented-body renderer or replacement animation library.
The original ancient atlas is never modified. Only bounded complete-pose canvas
copies are cached (96 per identity, about 1.2 MB native RGBA each at capacity).
Face, hand, foot and silhouette preservation are conservative: no warm skin,
dark outlines, low-alpha pixels or rows outside each pose's garment area change.
A 10-identity × 5-action before/after contact sheet was reviewed outside Git;
unit checks cover exclusion masks, alpha, mirrored and seated registration.

## Windmill motion layers

- Built-in image generation edit produced an independent clean tower and detached four-sail rotor from the authored windmill (static structure index 20). The edit preserves the stone tower, red roof, ivy and pixel-art direction, removes all old sail geometry from the base, and delivers one coherent complete rotor rather than segmented synthetic blades.
- Runtime assets: `motion.webp` / `motion.json`, two registered 192px cells, lossless WebP (~34KB). `scripts/build-medieval-motion.py` performs only deterministic connected-cutout extraction, packing, resampling and axle registration. The original structures atlas remains unchanged.
- Shared animation time rotates the cached rotor over the clean base once every 40 simulation seconds. Pausing/freezing the shared clock stops motion; reduced motion fixes the rotor angle. There are no per-frame asset allocations or additional timers.
- Four-angle offline composite review confirmed axle alignment, four sails only and no residual static sails. Runtime screenshot/motion checks remain a separate acceptance step; the watermill is not animated or claimed as an implemented water-wheel production system.
