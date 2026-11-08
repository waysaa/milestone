# Living world pixel assets · v6

Generated with the built-in OpenAI image generation tool on 2026-11-07 for this prototype. The selected rich isometric pixel reference remains `designs/pixel-style-selected.png`. These are complete authored cutouts and animal poses; inhabitants continue to use the retained ten whole-image human appearances and motions in v4.

- `shelters`: 18 complete shelters across six capacity classes and three structural choices.
- `facilities`: 24 structures for eight functional facilities, three each.
- `objects`: 21 distinct new static element designs plus four refined daily-life objects. Crossing elements use the directional crossing atlas at runtime.
- `crops`: ten different crop/plant clumps; saved field boundaries govern arrangement.
- `woodland`: twelve natural/flower/berry cutouts.
- `crossings`: three primitive crossing types with four complete authored orientations each, fitted to real bank endpoints.
- `cargo` and `goods`: sixteen visible goods/containers, linked to actual runtime stocks and handoffs.
- `duck`, `rabbit`, `goose`, `crane`: thirty authored whole-animal poses each (five views, four walk phases, idle and feeding). Mirroring supplies the other directions. Original 3D uses these four species as whole-image billboards; the retained ten species keep their skinned 3D models.

Original generated PNG pixels are retained. `scripts/index-living-atlases.py` writes bounds and semantic anchors only; loading removes faint transparent export halos and animal loading downsamples each whole pose to the shared pixel scale. It does not construct animals or humans from separate body parts. `manifest.json` records PNG hashes, dimensions and frame counts.

Exact prompts are preserved in PROMPTS.md. Existing actor/animal/model provenance remains with its own retained source manifests. Technical completeness and the author's design brief do not constitute user visual acceptance.
