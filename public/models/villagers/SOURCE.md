# Villager model sources

- Creator: Kay Lousberg / KayKit Game Assets.
- Pack: KayKit — Adventurers Character Pack 1.0.
- Official repository: https://github.com/KayKit-Game-Assets/KayKit-Character-Pack-Adventures-1.0
- Source revision: 672074b73ba276876a19e8816ecdc5241817ab47.
- Creator's current pack: https://kaylousberg.itch.io/kaykit-adventurers
- License: CC0 1.0 Universal; the original license is included as LICENSE.txt.
- Imported source models: Characters/gltf/Barbarian.glb and Characters/gltf/Rogue.glb.
- Local changes: retained seventeen relevant authored animation clips and repacked referenced buffer data. Added a per-vertex region attribute sampled from the embedded atlas for skin, hair and cloth recoloring. Head hair and beard vertices are explicitly classified as hair rather than leather, so hair color and silhouette variation remain independent of clothes. Runtime hides fantasy equipment and the tailored source torso outfit, adds rough hide/woven ponchos skinned to the same skeleton, varies the original hair geometry and tied hairstyles, and attaches activity props.

The base body, face and limb topology, skin weights, bone hierarchies, embedded atlas textures and selected authored animation tracks come from the original artist-made models. The additional garment meshes and appearance variations are local adaptations. Canoe paddling is a local looping quaternion animation based on the authored two-handed grip, layered over the original seated pose; the paddle stays attached to the hand. The previous procedurally assembled human bodies are no longer used.
