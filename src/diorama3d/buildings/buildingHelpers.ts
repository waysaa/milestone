import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { clothBannerMaterial, glowMaterial, toonMaterial } from '../toonMaterials.ts';

export const P = {
  wood: '#8f623d',
  woodDark: '#69472c',
  woodWarm: '#aa774c',
  woodPale: '#c29b6f',
  barkRoof: '#885a3d',
  barkDark: '#6d472e',
  bamboo: '#83aa56',
  wattle: '#aa824e',
  reedThatch: '#8c9d62',
  goldenThatch: '#cbb062',
  thatch: '#c6a95b',
  thatchGold: '#d8bc69',
  thatchDark: '#9f8243',
  hideCream: '#e0cca9',
  hideTan: '#c69868',
  hideRusset: '#996241',
  earthMound: '#6f8e48',
  earthMoss: '#5f803d',
  earthSoil: '#866643',
  plaster: '#dfd1b6',
  plasterWarm: '#ceb796',
  stone: '#919793',
  stoneDark: '#6b716d',
  stoneWarm: '#aba290',
  clay: '#c57249',
  brick: '#b96441',
  wicker: '#cfa464',
  linen: '#ede2c9',
  darkInterior: '#221811',
  ropeCord: '#cfb173',
  leaf: '#5c9543',
  leafLight: '#7ab254',
  indigo: '#456a94',
  madder: '#be5544',
  ochre: '#d49438',
  sage: '#6d945f',
  ember: '#ff7b28',
  flame: '#ffbe46',
  window: '#ffdf8c',
  cauldron: '#342c27',
};

export const mats = {
  wood: () => toonMaterial(P.wood, { rim: 0.52, texture: 'wood' }),
  woodDark: () => toonMaterial(P.woodDark, { rim: 0.42, texture: 'wood' }),
  woodWarm: () => toonMaterial(P.woodWarm, { rim: 0.56, texture: 'wood' }),
  woodPale: () => toonMaterial(P.woodPale, { rim: 0.58, texture: 'wood' }),
  bark: () => toonMaterial(P.woodDark, { rim: 0.45, texture: 'bark' }),
  barkRoof: () => toonMaterial(P.barkRoof, { rim: 0.65, texture: 'bark' }),
  barkDark: () => toonMaterial(P.barkDark, { rim: 0.55, texture: 'bark' }),
  bamboo: () => toonMaterial(P.bamboo, { rim: 0.7, texture: 'wood' }),
  wattle: () => toonMaterial(P.wattle, { rim: 0.62, texture: 'wicker' }),
  reedThatch: () => toonMaterial(P.reedThatch, { rim: 0.78, texture: 'thatch' }),
  thatch: () => toonMaterial(P.thatch, { rim: 0.82, texture: 'thatch' }),
  thatchGold: () => toonMaterial(P.thatchGold, { rim: 0.84, texture: 'thatch' }),
  thatchDark: () => toonMaterial(P.thatchDark, { rim: 0.72, texture: 'thatch' }),
  hideCream: () => toonMaterial(P.hideCream, { rim: 0.68, texture: 'plaster' }),
  hideTan: () => toonMaterial(P.hideTan, { rim: 0.65, texture: 'plaster' }),
  hideRusset: () => toonMaterial(P.hideRusset, { rim: 0.58, texture: 'plaster' }),
  earthMound: () => toonMaterial(P.earthMound, { rim: 0.68, texture: 'soil' }),
  earthMoss: () => toonMaterial(P.earthMoss, { rim: 0.65, texture: 'foliage' }),
  earthSoil: () => toonMaterial(P.earthSoil, { rim: 0.55, texture: 'soil' }),
  plaster: () => toonMaterial(P.plaster, { rim: 0.62, texture: 'plaster' }),
  plasterWarm: () => toonMaterial(P.plasterWarm, { rim: 0.6, texture: 'plaster' }),
  stone: () => toonMaterial(P.stone, { rim: 0.54, texture: 'stone' }),
  stoneDark: () => toonMaterial(P.stoneDark, { rim: 0.48, texture: 'stone' }),
  stoneWarm: () => toonMaterial(P.stoneWarm, { rim: 0.56, texture: 'cobble' }),
  clay: () => toonMaterial(P.clay, { rim: 0.68, texture: 'plaster' }),
  brick: () => toonMaterial(P.brick, { rim: 0.64, texture: 'stone' }),
  wicker: () => toonMaterial(P.wicker, { rim: 0.7, texture: 'wicker' }),
  linen: () => toonMaterial(P.linen, { rim: 0.78, texture: 'cloth' }),
  darkInterior: () => toonMaterial(P.darkInterior, { rim: 0.15 }),
  rope: () => toonMaterial(P.ropeCord, { rim: 0.68, texture: 'wicker' }),
  leaf: () => toonMaterial(P.leaf, { rim: 0.72, texture: 'foliage' }),
  leafLight: () => toonMaterial(P.leafLight, { rim: 0.76, texture: 'foliage' }),
  cauldron: () => toonMaterial(P.cauldron, { rim: 0.4, texture: 'stone' }),
  windowGlow: () => glowMaterial(P.window, 1.35),
  emberGlow: () => glowMaterial(P.ember, 1.85),
  flameGlow: () => glowMaterial(P.flame, 2.0),
};

export function part(
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  x = 0,
  y = 0,
  z = 0,
  rx = 0,
  ry = 0,
  rz = 0,
  cast = true,
) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  m.castShadow = cast;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

/** Normalize geometry attributes & apply local transform before merging. */
function normalizeForMerge(geo: THREE.BufferGeometry, matrix: THREE.Matrix4): THREE.BufferGeometry {
  const out = geo.index ? geo.toNonIndexed() : geo.clone();
  out.applyMatrix4(matrix);
  const pos = out.getAttribute('position');
  if (!out.getAttribute('normal')) {
    out.computeVertexNormals();
  }
  if (!out.getAttribute('uv') && pos) {
    out.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(pos.count * 2), 2));
  }
  for (const attrName of Object.keys(out.attributes)) {
    if (attrName !== 'position' && attrName !== 'normal' && attrName !== 'uv') {
      out.deleteAttribute(attrName);
    }
  }
  return out;
}

/**
 * Merge all static child meshes inside `root` by `(material.uuid, castShadow, receiveShadow)`
 * into single draw calls, disposing intermediate temporary geometries.
 */
export function mergeGroupByMaterial(root: THREE.Group, elementId?: string): THREE.Group {
  const buckets = new Map<
    string,
    { material: THREE.Material; castShadow: boolean; receiveShadow: boolean; geos: THREE.BufferGeometry[] }
  >();
  const kept: THREE.Object3D[] = [];
  const toDispose: THREE.BufferGeometry[] = [];
  const tempMat = new THREE.Matrix4();

  const walk = (node: THREE.Object3D, parentMat: THREE.Matrix4) => {
    node.updateMatrix();
    const worldMat = node === root ? new THREE.Matrix4() : new THREE.Matrix4().multiplyMatrices(parentMat, node.matrix);

    if (node instanceof THREE.Mesh) {
      if (node.userData.noMerge) {
        node.matrix.copy(worldMat);
        node.position.setFromMatrixPosition(worldMat);
        node.quaternion.setFromRotationMatrix(worldMat);
        node.scale.setFromMatrixScale(worldMat);
        kept.push(node);
        return;
      }
      const mat = Array.isArray(node.material) ? node.material[0] : node.material;
      const key = `${mat.uuid}|${node.castShadow ? 1 : 0}|${node.receiveShadow ? 1 : 0}`;
      let b = buckets.get(key);
      if (!b) {
        b = { material: mat, castShadow: node.castShadow, receiveShadow: node.receiveShadow, geos: [] };
        buckets.set(key, b);
      }
      b.geos.push(normalizeForMerge(node.geometry, worldMat));
      if (!node.geometry.userData?.sharedGeo) {
        toDispose.push(node.geometry);
      }
      return;
    }

    for (const child of node.children) {
      walk(child, tempMat.copy(worldMat));
    }
  };

  walk(root, new THREE.Matrix4());
  root.clear();

  for (const geo of toDispose) {
    geo.dispose();
  }

  for (const bucket of buckets.values()) {
    const merged = mergeGeometries(bucket.geos, false);
    for (const g of bucket.geos) g.dispose();
    if (!merged) continue;
    merged.computeBoundingSphere();
    const mesh = new THREE.Mesh(merged, bucket.material);
    mesh.castShadow = bucket.castShadow;
    mesh.receiveShadow = bucket.receiveShadow;
    if (elementId) mesh.userData.elementId = elementId;
    root.add(mesh);
  }

  for (const k of kept) {
    if (elementId) k.userData.elementId = elementId;
    root.add(k);
  }

  return root;
}

/** Merge a standalone array of meshes by material for terrain/road/shore/field batching. */
export function mergeMeshesByMaterial(meshes: THREE.Mesh[], elementId?: string): THREE.Mesh[] {
  const buckets = new Map<
    string,
    { material: THREE.Material; castShadow: boolean; receiveShadow: boolean; geos: THREE.BufferGeometry[] }
  >();
  for (const m of meshes) {
    m.updateMatrix();
    const mat = Array.isArray(m.material) ? m.material[0] : m.material;
    const key = `${mat.uuid}|${m.castShadow ? 1 : 0}|${m.receiveShadow ? 1 : 0}`;
    let b = buckets.get(key);
    if (!b) {
      b = { material: mat, castShadow: m.castShadow, receiveShadow: m.receiveShadow, geos: [] };
      buckets.set(key, b);
    }
    b.geos.push(normalizeForMerge(m.geometry, m.matrix));
    if (!m.geometry.userData?.sharedGeo) m.geometry.dispose();
  }

  const out: THREE.Mesh[] = [];
  for (const b of buckets.values()) {
    const merged = mergeGeometries(b.geos, false);
    for (const g of b.geos) g.dispose();
    if (!merged) continue;
    merged.computeBoundingSphere();
    const mesh = new THREE.Mesh(merged, b.material);
    mesh.castShadow = b.castShadow;
    mesh.receiveShadow = b.receiveShadow;
    if (elementId) mesh.userData.elementId = elementId;
    out.push(mesh);
  }
  return out;
}

// ---------------------------------------------------------------------------
// Authentic Ancient / Prehistoric Primitive Building Blocks
// ---------------------------------------------------------------------------

/** Natural compacted dirt floor pad inside/around ancient structures. */
export function addEarthPad(g: THREE.Group, rx: number, rz: number, y = 0.015) {
  const m = part(g, new THREE.CylinderGeometry(rx, rx * 1.06, 0.032, 14), mats.earthSoil(), 0, y, 0, 0, 0, 0, false);
  m.scale.set(1, 1, rz / Math.max(0.1, rx));
}

/** Circle or oval of natural boulders anchoring primitive tents/huts (v6/shelters). */
export function addStoneRingBase(g: THREE.Group, rx: number, rz: number, count: number, seed = 1, stoneSize = 0.085) {
  const sm = [mats.stone(), mats.stoneWarm(), mats.stoneDark()];
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + (seed % 7) * 0.14;
    // Leave small gap at the front entrance (+Z)
    if (Math.sin(a) > 0.72 && Math.abs(Math.cos(a)) < 0.55) continue;
    const j = Math.sin(seed * 3.1 + i * 7.7) * 0.06;
    const x = Math.cos(a) * (rx + j);
    const z = Math.sin(a) * (rz + j);
    const s = stoneSize * (0.85 + ((i * 5 + seed) % 4) * 0.14);
    const rock = part(g, new THREE.DodecahedronGeometry(s, 0), sm[i % 3], x, s * 0.45, z, i * 0.4, seed + i, 0, false);
    rock.scale.set(1.2, 0.65, 1.0);
  }
}

/** Natural log post with slightly tapered bark shaft & rope collar near top. */
export function addLogPost(
  g: THREE.Group,
  x: number,
  y: number,
  z: number,
  h: number,
  r = 0.055,
  rx = 0,
  rz = 0,
  mat: THREE.Material = mats.woodDark(),
) {
  part(g, new THREE.CylinderGeometry(r * 0.84, r * 1.05, h, 7), mat, x, y + h * 0.5, z, rx, 0, rz);
  part(g, new THREE.TorusGeometry(r * 1.04, r * 0.24, 5, 10), mats.rope(), x, y + h * 0.86, z, Math.PI / 2 + rx, 0, rz);
}

/** Timber piling topped with conical stone/clay rat-guard disc (iconic ancient granary). */
export function addRatGuardPiling(g: THREE.Group, x: number, z: number, h: number, r = 0.068) {
  part(g, new THREE.CylinderGeometry(r * 0.88, r * 1.1, h, 7), mats.woodDark(), x, h * 0.5, z);
  part(g, new THREE.ConeGeometry(r * 2.55, 0.1, 10), mats.stoneWarm(), x, h * 0.72, z);
}

/** Crossed protruding peak X-poles tied with rope cord at gable/cone crests. */
export function addCrossedRidgePoles(
  g: THREE.Group,
  zPos: number,
  halfSpanX: number,
  baseY: number,
  peakY: number,
  r = 0.045,
  mat: THREE.Material = mats.woodDark(),
) {
  const dx = halfSpanX;
  const dy = peakY - baseY;
  const len = Math.hypot(dx, dy) + 0.34;
  const tilt = Math.atan2(dx, dy);
  const cx = dx * 0.42;
  const cy = baseY + dy * 0.55;
  part(g, new THREE.CylinderGeometry(r * 0.78, r, len, 6), mat, -cx, cy, zPos, 0, 0, -tilt);
  part(g, new THREE.CylinderGeometry(r * 0.78, r, len, 6), mat, cx, cy, zPos, 0, 0, tilt);
  part(g, new THREE.SphereGeometry(r * 1.35, 6, 5), mats.rope(), 0, peakY + 0.02, zPos);
}

/** Recessed doorway frame (either lashed log jambs+lintel OR megalithic stone dolmen portal) + dark opening. */
export function addAncientDoorway(
  g: THREE.Group,
  x: number,
  y: number,
  z: number,
  w = 0.38,
  h = 0.54,
  ry = 0,
  stoneDolmen = false,
) {
  const door = new THREE.Group();
  door.position.set(x, y, z);
  door.rotation.y = ry;
  if (stoneDolmen) {
    part(door, new THREE.BoxGeometry(0.14, h * 0.96, 0.18), mats.stone(), -w * 0.5 - 0.04, h * 0.48, 0);
    part(door, new THREE.BoxGeometry(0.14, h * 0.96, 0.18), mats.stoneWarm(), w * 0.5 + 0.04, h * 0.48, 0);
    part(door, new THREE.BoxGeometry(w + 0.28, 0.13, 0.22), mats.stone(), 0, h + 0.04, 0, 0, 0, 0.02);
  } else {
    part(door, new THREE.CylinderGeometry(0.045, 0.055, h, 7), mats.woodDark(), -w * 0.5, h * 0.5, 0);
    part(door, new THREE.CylinderGeometry(0.045, 0.055, h, 7), mats.woodDark(), w * 0.5, h * 0.5, 0);
    part(door, new THREE.CylinderGeometry(0.045, 0.045, w + 0.18, 7), mats.wood(), 0, h + 0.02, 0, 0, 0, Math.PI / 2);
    part(door, new THREE.TorusGeometry(0.055, 0.016, 5, 8), mats.rope(), -w * 0.5, h, 0, Math.PI / 2);
    part(door, new THREE.TorusGeometry(0.055, 0.016, 5, 8), mats.rope(), w * 0.5, h, 0, Math.PI / 2);
  }
  part(door, new THREE.BoxGeometry(w * 0.88, h * 0.92, 0.14), mats.darkInterior(), 0, h * 0.46, -0.06, 0, 0, 0, false);
  g.add(door);
}

/** Layered overlapping bark-shingle A-frame roof resting near ground or on low side posts. */
export function addSteppedBarkGable(
  g: THREE.Group,
  w: number,
  d: number,
  eaveY: number,
  ridgeH: number,
  barkMat: THREE.Material = mats.barkRoof(),
) {
  const halfW = w * 0.54;
  const slopeLen = Math.hypot(halfW, ridgeH) + 0.06;
  const pitch = Math.atan2(ridgeH, halfW);
  const layers = 3;

  for (const side of [-1, 1] as const) {
    for (let l = 0; l < layers; l++) {
      const t = (l + 0.5) / layers;
      const sy = eaveY + t * ridgeH;
      const sx = side * (halfW * (1 - t) + 0.02);
      const segLen = slopeLen / layers + 0.1;
      part(
        g,
        new THREE.BoxGeometry(segLen, 0.055, d + (l === 0 ? 0.08 : 0.02)),
        l % 2 === 0 ? barkMat : mats.barkDark(),
        sx,
        sy,
        0,
        0,
        0,
        side * -pitch,
      );
    }
  }
  // Ridge beam + lashed finials
  part(g, new THREE.CylinderGeometry(0.055, 0.06, d + 0.24, 7), mats.woodDark(), 0, eaveY + ridgeH + 0.03, 0, Math.PI / 2);
  for (const sz of [-d * 0.48, d * 0.48]) {
    addCrossedRidgePoles(g, sz, halfW * 0.55, eaveY + ridgeH * 0.42, eaveY + ridgeH + 0.12, 0.04);
  }
}

/** Steep reed-bundle A-frame or pitched canopy roof. */
export function addReedGableRoof(
  g: THREE.Group,
  w: number,
  d: number,
  eaveY: number,
  ridgeH: number,
  mat: THREE.Material = mats.reedThatch(),
) {
  const halfW = w * 0.54;
  const slopeLen = Math.hypot(halfW, ridgeH) + 0.08;
  const pitch = Math.atan2(ridgeH, halfW);
  for (const side of [-1, 1] as const) {
    part(g, new THREE.BoxGeometry(slopeLen, 0.08, d + 0.12), mat, side * (halfW * 0.5 + 0.01), eaveY + ridgeH * 0.5, 0, 0, 0, side * -pitch);
  }
  part(g, new THREE.CylinderGeometry(0.055, 0.055, d + 0.22, 8), mats.wood(), 0, eaveY + ridgeH + 0.03, 0, Math.PI / 2);
  part(g, new THREE.CylinderGeometry(0.072, 0.072, d + 0.12, 8), mats.thatchDark(), 0, eaveY + ridgeH + 0.02, 0, Math.PI / 2);
}

/** Stitched two-tone animal-hide draped roof over crossed A-frame ridge poles. */
export function addHideAFrameTent(
  g: THREE.Group,
  w: number,
  d: number,
  ridgeH: number,
  baseY = 0,
) {
  const halfW = w * 0.52;
  const slopeLen = Math.hypot(halfW, ridgeH);
  const pitch = Math.atan2(ridgeH, halfW);
  const hideMats = [mats.hideCream(), mats.hideTan(), mats.hideRusset()];

  for (const side of [-1, 1] as const) {
    part(g, new THREE.BoxGeometry(slopeLen, 0.045, d + 0.04), mats.hideTan(), side * halfW * 0.5, baseY + ridgeH * 0.5, 0, 0, 0, side * -pitch);
    // Patchwork overlapping hide pelts
    for (let i = 0; i < 3; i++) {
      const zOff = (i - 1) * (d * 0.31);
      const t = 0.34 + (i % 2) * 0.25;
      part(
        g,
        new THREE.BoxGeometry(slopeLen * 0.72, 0.05, d * 0.36),
        hideMats[(i + (side > 0 ? 1 : 0)) % 3],
        side * halfW * (0.48 + t * 0.08),
        baseY + ridgeH * (0.58 - t * 0.12),
        zOff,
        0,
        0,
        side * -pitch,
      );
    }
  }
  part(g, new THREE.CylinderGeometry(0.048, 0.052, d + 0.36, 7), mats.wood(), 0, baseY + ridgeH + 0.02, 0, Math.PI / 2);
  for (const sz of [-d * 0.49, d * 0.49]) {
    addCrossedRidgePoles(g, sz, halfW, baseY, baseY + ridgeH + 0.16, 0.045);
  }
  // Tapered triangular shadow hollow strictly inside A-frame end peak
  part(g, new THREE.CylinderGeometry(0.02, w * 0.36, ridgeH * 0.72, 4), mats.darkInterior(), 0, baseY + ridgeH * 0.36, 0, 0, Math.PI / 4, 0, false).scale.set(1, 1, (d * 0.65) / (w * 0.45));
}

/** Lush multi-clustered green leafy bough slope over twig A-frame (v6/shelters col 0). */
export function addLeafyBoughSlope(g: THREE.Group, halfW: number, d: number, baseY: number, ridgeH: number, oneSideOnly = false) {
  const sides = oneSideOnly ? [1] : [-1, 1];
  const lMats = [mats.leaf(), mats.leafLight()];
  for (const side of sides) {
    const slopeLen = Math.hypot(halfW, ridgeH);
    const pitch = Math.atan2(ridgeH, halfW);
    part(g, new THREE.BoxGeometry(slopeLen, 0.04, d), mats.woodDark(), side * halfW * 0.5, baseY + ridgeH * 0.5, 0, 0, 0, side * -pitch);
    const rows = 3;
    const cols = 4;
    for (let r = 0; r < rows; r++) {
      const f = (r + 0.35) / rows;
      for (let c = 0; c < cols; c++) {
        const z = ((c + 0.5) / cols - 0.5) * d * 0.92;
        const bx = side * halfW * (1 - f * 0.85) + side * 0.03;
        const by = baseY + f * ridgeH + 0.05;
        const blob = part(g, new THREE.DodecahedronGeometry(0.18 + ((r + c) % 2) * 0.05, 0), lMats[(r + c) % 2], bx, by, z, 0, r * 0.7 + c, 0);
        blob.scale.set(1.15, 0.58, 1.15);
      }
    }
  }
}

/** Bundled woven reed beehive or vertical-wall dome with horizontal rope hoops + smoke oculus (v6/shelters col 2). */
export function addReedBeehiveDome(g: THREE.Group, r: number, h: number, doorway = true) {
  const pts = [
    new THREE.Vector2(r * 1.02, 0),
    new THREE.Vector2(r * 1.04, h * 0.25),
    new THREE.Vector2(r * 0.96, h * 0.55),
    new THREE.Vector2(r * 0.72, h * 0.82),
    new THREE.Vector2(r * 0.34, h * 0.98),
    new THREE.Vector2(r * 0.16, h),
  ];
  part(g, new THREE.LatheGeometry(pts, 14), mats.reedThatch(), 0, 0, 0);
  // Horizontal lashed reed binding hoops
  for (const frac of [0.22, 0.48, 0.72, 0.92]) {
    const hoopR = r * (1.03 - frac * frac * 0.7);
    part(g, new THREE.TorusGeometry(hoopR, 0.025, 5, 16), mats.rope(), 0, h * frac, 0, Math.PI / 2);
  }
  // Dark smoke oculus at peak
  part(g, new THREE.CylinderGeometry(r * 0.17, r * 0.17, 0.05, 10), mats.darkInterior(), 0, h - 0.01, 0, 0, 0, 0, false);
  if (doorway) {
    addAncientDoorway(g, 0, 0, r * 0.95, 0.36, Math.min(0.5, h * 0.58), 0, false);
  }
}

/** Grassy turf earth-mound dome with boulders, dark floor recess & wildflower tufts. */
export function addEarthMound(g: THREE.Group, rx: number, ry: number, rz: number, withFlowers = true) {
  const mound = part(g, new THREE.SphereGeometry(1, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.54), mats.earthMound(), 0, -0.02, 0);
  mound.scale.set(rx, ry, rz);
  // Grassy tufts + moss patches
  const lMats = [mats.leaf(), mats.leafLight()];
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + 0.3;
    const rad = i % 2 === 0 ? 0.55 : 0.78;
    const x = Math.cos(a) * rx * rad;
    const z = Math.sin(a) * rz * rad;
    const y = ry * Math.sqrt(Math.max(0.05, 1 - rad * rad)) - 0.02;
    part(g, new THREE.ConeGeometry(0.11, 0.12, 5), lMats[i % 2], x, y + 0.03, z);
    if (withFlowers && i % 2 === 0) {
      part(
        g,
        new THREE.DodecahedronGeometry(0.045, 0),
        toonMaterial(i % 4 === 0 ? '#f0ebd2' : '#d892a8', { rim: 0.7 }),
        x + 0.04,
        y + 0.08,
        z,
      );
    }
  }
}

/** Curved woven horizontal twig wattle half-wall or open sanctuary ring. */
export function addWattleArc(
  g: THREE.Group,
  radius: number,
  height: number,
  startAngle: number,
  endAngle: number,
  posts = 7,
) {
  const span = endAngle - startAngle;
  const segs = Math.max(4, posts - 1);
  const segLen = (radius * Math.abs(span)) / segs + 0.04;
  for (let i = 0; i < segs; i++) {
    const a = startAngle + ((i + 0.5) / segs) * span;
    const cx = Math.cos(a) * radius;
    const cz = Math.sin(a) * radius;
    part(g, new THREE.BoxGeometry(segLen, height, 0.06), mats.wattle(), cx, height * 0.5, cz, 0, -a + Math.PI / 2, 0);
  }
  for (let i = 0; i <= segs; i++) {
    const a = startAngle + (i / segs) * span;
    addLogPost(g, Math.cos(a) * radius, 0, Math.sin(a) * radius, height + 0.1, 0.042, 0, 0, mats.woodDark());
  }
}

/** Bulbous woven wicker basket (iconic ancient storage/grain vessel). */
export function addWovenBasket(
  g: THREE.Group,
  x: number,
  y: number,
  z: number,
  radius = 0.18,
  height = 0.28,
  fillColor: string | null = P.thatchGold,
) {
  const pts = [
    new THREE.Vector2(radius * 0.65, 0),
    new THREE.Vector2(radius * 1.0, height * 0.42),
    new THREE.Vector2(radius * 0.96, height * 0.8),
    new THREE.Vector2(radius * 0.86, height),
  ];
  part(g, new THREE.LatheGeometry(pts, 10), mats.wicker(), x, y, z);
  part(g, new THREE.TorusGeometry(radius * 0.88, radius * 0.1, 5, 10), mats.rope(), x, y + height, z, Math.PI / 2);
  if (fillColor) {
    part(
      g,
      new THREE.SphereGeometry(radius * 0.78, 8, 5, 0, Math.PI * 2, 0, Math.PI * 0.5),
      toonMaterial(fillColor, { rim: 0.75, texture: 'wicker' }),
      x,
      y + height * 0.86,
      z,
    ).scale.set(1, 0.45, 1);
  }
}

/** Lathe-turned ancient terracotta amphora, dye vat, stone bowl, or black soot cauldron. */
export function addClayVessel(
  g: THREE.Group,
  x: number,
  y: number,
  z: number,
  scale = 1,
  kind: 'amphora' | 'jar' | 'vat' | 'bowl' | 'cauldron' = 'jar',
  liquidColor?: string,
) {
  let pts: THREE.Vector2[];
  let mat: THREE.Material = mats.clay();
  if (kind === 'vat') {
    pts = [
      new THREE.Vector2(0.16 * scale, 0),
      new THREE.Vector2(0.24 * scale, 0.14 * scale),
      new THREE.Vector2(0.25 * scale, 0.28 * scale),
      new THREE.Vector2(0.22 * scale, 0.32 * scale),
    ];
  } else if (kind === 'bowl') {
    pts = [
      new THREE.Vector2(0.08 * scale, 0),
      new THREE.Vector2(0.15 * scale, 0.08 * scale),
      new THREE.Vector2(0.17 * scale, 0.13 * scale),
    ];
    mat = mats.stoneWarm();
  } else if (kind === 'cauldron') {
    pts = [
      new THREE.Vector2(0.09 * scale, 0),
      new THREE.Vector2(0.18 * scale, 0.09 * scale),
      new THREE.Vector2(0.19 * scale, 0.19 * scale),
      new THREE.Vector2(0.14 * scale, 0.24 * scale),
      new THREE.Vector2(0.17 * scale, 0.27 * scale),
    ];
    mat = mats.cauldron();
  } else if (kind === 'amphora') {
    pts = [
      new THREE.Vector2(0.07 * scale, 0),
      new THREE.Vector2(0.16 * scale, 0.16 * scale),
      new THREE.Vector2(0.14 * scale, 0.3 * scale),
      new THREE.Vector2(0.07 * scale, 0.38 * scale),
      new THREE.Vector2(0.1 * scale, 0.43 * scale),
    ];
  } else {
    pts = [
      new THREE.Vector2(0.09 * scale, 0),
      new THREE.Vector2(0.16 * scale, 0.12 * scale),
      new THREE.Vector2(0.14 * scale, 0.24 * scale),
      new THREE.Vector2(0.1 * scale, 0.29 * scale),
      new THREE.Vector2(0.12 * scale, 0.32 * scale),
    ];
  }
  part(g, new THREE.LatheGeometry(pts, 10), mat, x, y, z);
  if (liquidColor) {
    const topR = kind === 'vat' ? 0.22 * scale : 0.13 * scale;
    const topY = kind === 'vat' ? 0.26 * scale : 0.11 * scale;
    part(
      g,
      new THREE.CylinderGeometry(topR, topR, 0.02, 10),
      toonMaterial(liquidColor, { rim: 0.7 }),
      x,
      y + topY,
      z,
      0,
      0,
      0,
      false,
    );
  }
}

/** Ring of hearth stones + charred firewood + glowing embers + optional 3-pole tripod cauldron. */
export function addHearthPit(
  g: THREE.Group,
  x: number,
  y: number,
  z: number,
  radius = 0.28,
  withTripodCauldron = false,
  fireAnchors?: THREE.Vector3[],
) {
  const hGrp = new THREE.Group();
  hGrp.position.set(x, y, z);
  const count = 9;
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    const r = 0.068 * (radius / 0.28) * (0.88 + (i % 2) * 0.22);
    part(hGrp, new THREE.DodecahedronGeometry(r, 0), i % 2 === 0 ? mats.stone() : mats.stoneDark(), Math.cos(a) * radius, r * 0.55, Math.sin(a) * radius, i * 0.4, i, 0, false).scale.set(1.2, 0.72, 1);
  }
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI;
    part(hGrp, new THREE.CylinderGeometry(0.025, 0.03, radius * 1.15, 6), mats.woodDark(), 0, 0.03, 0, Math.PI / 2, a);
  }
  part(hGrp, new THREE.SphereGeometry(radius * 0.45, 7, 5), mats.emberGlow(), 0, 0.02, 0, 0, 0, 0, false).scale.set(1, 0.38, 1);
  part(hGrp, new THREE.ConeGeometry(radius * 0.26, radius * 0.65, 6), mats.flameGlow(), 0, radius * 0.28, 0, 0, 0, 0, false);

  if (withTripodCauldron) {
    const legH = 0.74;
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + 0.3;
      const lx = Math.cos(a) * (radius * 0.65);
      const lz = Math.sin(a) * (radius * 0.65);
      part(hGrp, new THREE.CylinderGeometry(0.022, 0.028, legH, 6), mats.woodDark(), lx, legH * 0.46, lz, Math.sin(a) * -0.45, 0, Math.cos(a) * 0.45);
    }
    part(hGrp, new THREE.CylinderGeometry(0.012, 0.012, 0.32, 5), mats.rope(), 0, legH * 0.68, 0);
    addClayVessel(hGrp, 0, 0.22, 0, 0.92, 'cauldron');
  }
  g.add(hGrp);
  if (fireAnchors) fireAnchors.push(new THREE.Vector3(x, y + 0.14, z));
}

/** Tied wooden rung ladder resting against raised granary deck. */
export function addLadder(g: THREE.Group, x: number, y: number, z: number, h = 0.7, w = 0.28, leanRad = 0.35, ry = 0) {
  const lad = new THREE.Group();
  lad.position.set(x, y, z);
  lad.rotation.set(-leanRad, ry, 0);
  for (const sx of [-w * 0.5, w * 0.5]) {
    part(lad, new THREE.CylinderGeometry(0.024, 0.028, h, 6), mats.woodWarm(), sx, h * 0.5, 0);
  }
  const rungs = Math.max(3, Math.floor(h / 0.15));
  for (let i = 0; i < rungs; i++) {
    const ryPos = ((i + 0.6) / (rungs + 0.2)) * h;
    part(lad, new THREE.CylinderGeometry(0.018, 0.018, w + 0.04, 5), mats.woodPale(), 0, ryPos, 0, 0, 0, Math.PI / 2);
  }
  g.add(lad);
}

/** Rustic tied golden grain sheaf (`grainMill`, `doughHut`, `reed-barn`). */
export function addGrainSheaf(g: THREE.Group, x: number, y: number, z: number, scale = 1, rx = 0, ry = 0, rz = 0) {
  const s = new THREE.Group();
  s.position.set(x, y, z);
  s.rotation.set(rx, ry, rz);
  part(s, new THREE.CylinderGeometry(0.08 * scale, 0.13 * scale, 0.22 * scale, 7), mats.thatchGold(), 0, 0.11 * scale, 0);
  part(s, new THREE.ConeGeometry(0.11 * scale, 0.2 * scale, 7), mats.thatchGold(), 0, 0.3 * scale, 0);
  part(s, new THREE.TorusGeometry(0.085 * scale, 0.018 * scale, 5, 10), mats.rope(), 0, 0.18 * scale, 0, Math.PI / 2);
  g.add(s);
}

/** Hanging craft items (whole fish, herb bundles, hide pelts, indigo/cream cloth, honeycombs, axes, sandals). */
export function addHangingItems(
  g: THREE.Group,
  x: number,
  y: number,
  z: number,
  span: number,
  kind: 'fish' | 'herbs' | 'hide' | 'cloth' | 'honey' | 'axes' | 'sandals',
  count = 4,
  ry = 0,
) {
  const row = new THREE.Group();
  row.position.set(x, y, z);
  row.rotation.y = ry;
  for (let i = 0; i < count; i++) {
    const ix = count === 1 ? 0 : ((i / (count - 1)) - 0.5) * span;
    if (kind === 'fish') {
      part(row, new THREE.SphereGeometry(0.045, 7, 5), toonMaterial('#9aa6ae', { rim: 0.72 }), ix, -0.14, 0).scale.set(0.65, 2.3, 0.45);
      part(row, new THREE.ConeGeometry(0.042, 0.06, 4), toonMaterial('#7b8790', { rim: 0.6 }), ix, -0.25, 0, Math.PI);
    } else if (kind === 'herbs') {
      const col = i % 3 === 0 ? '#7965a3' : i % 2 === 0 ? '#5c9446' : '#85a659';
      part(row, new THREE.ConeGeometry(0.065, 0.24, 6), toonMaterial(col, { rim: 0.7 }), ix, -0.13, 0);
      part(row, new THREE.TorusGeometry(0.032, 0.01, 4, 8), mats.rope(), ix, -0.02, 0, Math.PI / 2);
    } else if (kind === 'hide') {
      const hMat = i % 2 === 0 ? mats.hideCream() : mats.hideTan();
      part(row, new THREE.BoxGeometry(0.24, 0.28, 0.03), hMat, ix, -0.15, 0, 0, 0, ((i % 2) - 0.5) * 0.14);
    } else if (kind === 'cloth') {
      const cMat = i % 2 === 0 ? mats.linen() : toonMaterial(P.indigo, { rim: 0.72, texture: 'cloth' });
      part(row, new THREE.BoxGeometry(0.22, 0.34, 0.04), cMat, ix, -0.16, 0);
    } else if (kind === 'honey') {
      part(row, new THREE.DodecahedronGeometry(0.085, 0), toonMaterial('#e8aa32', { rim: 0.8 }), ix, -0.12, 0).scale.set(0.95, 1.35, 0.5);
    } else if (kind === 'axes') {
      part(row, new THREE.CylinderGeometry(0.018, 0.02, 0.34, 5), mats.woodWarm(), ix, -0.17, 0);
      part(row, new THREE.BoxGeometry(0.14, 0.075, 0.035), mats.stone(), ix + 0.04, -0.06, 0);
    } else if (kind === 'sandals') {
      part(row, new THREE.BoxGeometry(0.065, 0.13, 0.03), mats.thatchGold(), ix - 0.04, -0.11, 0);
      part(row, new THREE.BoxGeometry(0.065, 0.13, 0.03), mats.thatchGold(), ix + 0.04, -0.11, 0);
    }
  }
  g.add(row);
}

/** Heavy flat stone table/anvil or wooden workbench. */
export function addWorkBench(g: THREE.Group, x: number, y: number, z: number, w = 0.72, d = 0.42, h = 0.34, stoneTop = false) {
  if (stoneTop) {
    part(g, new THREE.BoxGeometry(w * 0.36, h * 0.78, d * 0.8), mats.stoneDark(), x - w * 0.28, y + h * 0.39, z);
    part(g, new THREE.BoxGeometry(w * 0.36, h * 0.78, d * 0.8), mats.stoneDark(), x + w * 0.28, y + h * 0.39, z);
    part(g, new THREE.BoxGeometry(w, 0.1, d), mats.stoneWarm(), x, y + h * 0.84, z);
  } else {
    part(g, new THREE.BoxGeometry(w, 0.055, d), mats.woodWarm(), x, y + h, z);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        part(g, new THREE.CylinderGeometry(0.03, 0.036, h, 6), mats.woodDark(), x + sx * (w * 0.4), y + h * 0.5, z + sz * (d * 0.36));
      }
    }
  }
}

// ---------------------------------------------------------------------------
// Backwards-compatible aliases (restyled to prehistoric/ancient look)
// ---------------------------------------------------------------------------

export function addStonePlinth(g: THREE.Group, w: number, d: number, h = 0.08, timberSill = false) {
  addEarthPad(g, Math.max(0.55, w * 0.56), Math.max(0.55, d * 0.56), 0.015);
  addStoneRingBase(g, w * 0.5, d * 0.5, 10, Math.round((w + d) * 10), 0.075);
  if (timberSill) {
    part(g, new THREE.BoxGeometry(w, 0.04, d), mats.woodDark(), 0, h * 0.4, 0);
  }
  return 0.03;
}

export function addTimberCabinWalls(g: THREE.Group, w: number, d: number, h = 0.65, baseY = 0) {
  // Ancient wattle-and-daub round/oval wall shelter (never modern glass windows!)
  addEarthPad(g, w * 0.55, d * 0.55, baseY + 0.01);
  part(g, new THREE.BoxGeometry(w, h, d), mats.wattle(), 0, baseY + h * 0.5, 0);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      addLogPost(g, sx * w * 0.5, baseY, sz * d * 0.5, h + 0.06, 0.045);
    }
  }
  addAncientDoorway(g, 0, baseY, d * 0.5, 0.36, Math.min(0.52, h * 0.85), 0);
}

export function addPitchedThatchRoof(
  g: THREE.Group,
  w: number,
  d: number,
  eaveY: number,
  ridgeH = 0.55,
  mat: THREE.Material = mats.barkRoof(),
) {
  addSteppedBarkGable(g, w, d, eaveY, ridgeH, mat);
}

export function addConicalThatchRoof(
  g: THREE.Group,
  r: number,
  h: number,
  baseY: number,
  mat: THREE.Material = mats.reedThatch(),
) {
  part(g, new THREE.ConeGeometry(r * 1.04, h, 12), mat, 0, baseY + h * 0.5, 0);
  part(g, new THREE.TorusGeometry(r * 0.66, 0.028, 5, 14), mats.rope(), 0, baseY + h * 0.36, 0, Math.PI / 2);
  part(g, new THREE.TorusGeometry(r * 0.34, 0.025, 5, 12), mats.rope(), 0, baseY + h * 0.68, 0, Math.PI / 2);
  part(g, new THREE.CylinderGeometry(0.05, 0.08, 0.22, 7), mats.thatchDark(), 0, baseY + h + 0.06, 0);
}

export function addOpenShedCanopy(
  g: THREE.Group,
  w: number,
  d: number,
  postH = 0.68,
  baseY = 0,
  mat: THREE.Material = mats.reedThatch(),
  slope = true,
) {
  addEarthPad(g, w * 0.56, d * 0.56, baseY + 0.01);
  const backH = slope ? postH + 0.28 : postH;
  const frontH = postH;
  for (const sx of [-1, 1]) {
    addLogPost(g, sx * (w * 0.45), baseY, -d * 0.4, backH, 0.045);
    addLogPost(g, sx * (w * 0.45), baseY, d * 0.4, frontH, 0.042);
  }
  part(g, new THREE.CylinderGeometry(0.036, 0.036, w + 0.18, 6), mats.wood(), 0, baseY + backH, -d * 0.4, 0, 0, Math.PI / 2);
  part(g, new THREE.CylinderGeometry(0.036, 0.036, w + 0.18, 6), mats.wood(), 0, baseY + frontH, d * 0.4, 0, 0, Math.PI / 2);
  if (slope) {
    const tilt = Math.atan2(backH - frontH, d * 0.8);
    // Rafters underneath slope + stepped irregular roof thatch/bark overhang
    for (let i = -1; i <= 1; i++) {
      part(g, new THREE.CylinderGeometry(0.024, 0.028, d + 0.3, 5), mats.woodDark(), i * (w * 0.34), baseY + (backH + frontH) * 0.5, 0, Math.PI / 2 + tilt);
    }
    part(g, new THREE.BoxGeometry(w + 0.26, 0.065, d + 0.28), mat, 0, baseY + (backH + frontH) * 0.5 + 0.055, 0, tilt);
    part(g, new THREE.BoxGeometry(w + 0.2, 0.04, d * 0.58), mat, 0, baseY + (backH + frontH) * 0.5 + 0.095, -d * 0.16, tilt);
  } else {
    addReedGableRoof(g, d + 0.2, w + 0.2, baseY + frontH, 0.44, mat);
  }
}

export function addBarrelOrJar(
  g: THREE.Group,
  x: number,
  y: number,
  z: number,
  kind: 'jar' | 'barrel' | 'basket',
  color = P.clay,
) {
  if (kind === 'basket') {
    addWovenBasket(g, x, y, z, 0.13, 0.21, P.thatchGold);
  } else if (kind === 'barrel') {
    addClayVessel(g, x, y, z, 0.85, 'vat');
  } else {
    const pts = [new THREE.Vector2(0.06, 0), new THREE.Vector2(0.11, 0.08), new THREE.Vector2(0.075, 0.17), new THREE.Vector2(0.095, 0.2)];
    part(g, new THREE.LatheGeometry(pts, 8), toonMaterial(color, { rim: 0.65, texture: 'plaster' }), x, y, z);
  }
}

export function addLanternPost(g: THREE.Group, x: number, y: number, z: number, h = 1.05) {
  // Prehistoric wooden torch stake with resin flame instead of iron lantern!
  part(g, new THREE.CylinderGeometry(0.03, 0.04, h, 6), mats.woodDark(), x, y + h * 0.5, z);
  part(g, new THREE.SphereGeometry(0.05, 6, 5), mats.emberGlow(), x, y + h + 0.03, z);
}

export function addClothBanner(g: THREE.Group, x: number, y: number, z: number, color: string, w = 0.22, h = 0.56, ry = 0) {
  part(g, new THREE.PlaneGeometry(w, h), clothBannerMaterial(color), x, y, z, 0, ry, 0, false);
}
