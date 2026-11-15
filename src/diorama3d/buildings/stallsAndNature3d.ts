import * as THREE from 'three';
import type { World, WorldElement } from '../../world.ts';
import type { MarketStall } from '../../markets.ts';
import {
  addClayVessel,
  addCrossedRidgePoles,
  addEarthPad,
  addHangingItems,
  addLogPost,
  addWovenBasket,
  mats,
  mergeGroupByMaterial,
  P,
  part,
} from './buildingHelpers.ts';
import { toonMaterial } from '../toonMaterials.ts';
import { random, hash } from '../../random.ts';
import { surfaceHeight } from '../TerrainAndWater.ts';
import type { Bridge } from '../../navigation.ts';
import type { DockSurface } from '../../waterfront.ts';
import type { SceneryItem } from '../../woodland.ts';

function normalizeKind(kind: string) {
  return kind.startsWith('stall') ? kind.slice(5, 6).toLowerCase() + kind.slice(6) : kind;
}

const STALL_STYLES: Record<string, { roof: 'hide' | 'reed' | 'rack'; counter: 'log' | 'wicker' | 'stone' | 'twin'; accent: string }> = {
  grain: { roof: 'hide', counter: 'log', accent: '#e5be5e' },
  vegetables: { roof: 'hide', counter: 'twin', accent: '#62a246' },
  fruit: { roof: 'rack', counter: 'stone', accent: '#c94842' },
  nuts: { roof: 'reed', counter: 'wicker', accent: '#9d7448' },
  freshFish: { roof: 'hide', counter: 'log', accent: '#8ca5b4' },
  driedFish: { roof: 'rack', counter: 'twin', accent: '#9ca8b0' },
  shellfish: { roof: 'rack', counter: 'stone', accent: '#eae2d0' },
  meal: { roof: 'reed', counter: 'wicker', accent: '#c96c45' },
  milk: { roof: 'hide', counter: 'log', accent: '#f3efe0' },
  cheese: { roof: 'hide', counter: 'twin', accent: '#edd892' },
  honey: { roof: 'rack', counter: 'stone', accent: '#e8aa32' },
  oil: { roof: 'reed', counter: 'wicker', accent: '#d89d3e' },
  drinks: { roof: 'hide', counter: 'log', accent: '#944a62' },
  pottery: { roof: 'hide', counter: 'twin', accent: '#c46f48' },
  textiles: { roof: 'rack', counter: 'stone', accent: '#54739a' },
  woven: { roof: 'reed', counter: 'wicker', accent: '#cfa666' },
  cordage: { roof: 'hide', counter: 'log', accent: '#9db07a' },
  woodenware: { roof: 'hide', counter: 'twin', accent: '#83aa56' },
  stoneTools: { roof: 'rack', counter: 'stone', accent: '#8e9692' },
  sandals: { roof: 'reed', counter: 'wicker', accent: '#cfb373' },
};

export function buildMarketStall3D(stall: MarketStall): THREE.Group {
  const g = new THREE.Group();
  const k = normalizeKind(stall.kind);
  const style = STALL_STYLES[k] ?? { roof: 'reed', counter: 'wicker', accent: '#cfa568' };

  addEarthPad(g, 0.85, 0.65);
  // Counter base (v9/stalls.webp: log stack, wicker counter, stone table, or twin low tables)
  if (style.counter === 'wicker') {
    part(g, new THREE.BoxGeometry(1.16, 0.42, 0.56), mats.wicker(), 0, 0.21, 0);
  } else if (style.counter === 'stone') {
    part(g, new THREE.BoxGeometry(0.4, 0.36, 0.48), mats.stoneDark(), -0.34, 0.18, 0);
    part(g, new THREE.BoxGeometry(0.4, 0.36, 0.48), mats.stoneDark(), 0.34, 0.18, 0);
    part(g, new THREE.BoxGeometry(1.18, 0.09, 0.58), mats.stone(), 0, 0.39, 0);
  } else if (style.counter === 'twin') {
    for (const sx of [-0.36, 0.36]) {
      part(g, new THREE.BoxGeometry(0.5, 0.06, 0.46), mats.woodWarm(), sx, 0.36, 0.02);
      part(g, new THREE.CylinderGeometry(0.03, 0.035, 0.34, 6), mats.woodDark(), sx - 0.18, 0.17, 0.02);
      part(g, new THREE.CylinderGeometry(0.03, 0.035, 0.34, 6), mats.woodDark(), sx + 0.18, 0.17, 0.02);
    }
  } else {
    for (let i = 0; i < 3; i++) {
      part(g, new THREE.CylinderGeometry(0.075, 0.08, 1.18, 7), i % 2 === 0 ? mats.woodWarm() : mats.wood(), 0, 0.1 + i * 0.13, 0.05, 0, 0, Math.PI / 2);
    }
    part(g, new THREE.BoxGeometry(1.22, 0.055, 0.56), mats.woodDark(), 0, 0.42, 0);
  }

  // Posts + roof canopy / rack
  if (style.roof === 'rack') {
    addLogPost(g, -0.58, 0, -0.18, 1.16, 0.04);
    addLogPost(g, 0.58, 0, -0.18, 1.16, 0.04);
    part(g, new THREE.CylinderGeometry(0.032, 0.032, 1.32, 6), mats.woodWarm(), 0, 1.08, -0.18, 0, 0, Math.PI / 2);
    if (k === 'driedFish') addHangingItems(g, 0, 1.06, -0.18, 0.88, 'fish', 5);
    else if (k === 'honey') addHangingItems(g, 0, 1.06, -0.18, 0.72, 'honey', 4);
    else if (k === 'textiles') addHangingItems(g, 0, 1.06, -0.18, 0.78, 'cloth', 3);
    else if (k === 'stoneTools') addHangingItems(g, 0, 1.06, -0.18, 0.86, 'axes', 4);
    else if (k === 'fruit') addHangingItems(g, 0, 1.06, -0.18, 0.76, 'herbs', 3);
  } else {
    addLogPost(g, -0.56, 0, -0.26, 1.12, 0.04);
    addLogPost(g, 0.56, 0, -0.26, 1.12, 0.04);
    addLogPost(g, -0.56, 0, 0.28, 0.94, 0.038);
    addLogPost(g, 0.56, 0, 0.28, 0.94, 0.038);
    const roofMat = style.roof === 'hide' ? mats.hideCream() : mats.reedThatch();
    part(g, new THREE.BoxGeometry(1.36, 0.055, 0.78), roofMat, 0, 1.04, 0, 0.26);
  }

  // Add warm back timber shelf rail + tiered goods boxes so every stall reads bustling & stocked
  part(g, new THREE.BoxGeometry(1.1, 0.045, 0.24), mats.wood(), 0, 0.68, -0.14);
  for (const sx of [-0.3, 0.3]) {
    addWovenBasket(g, sx, 0.7, -0.14, 0.11, 0.14, style.accent);
  }
  part(g, new THREE.CylinderGeometry(0.055, 0.068, 0.14, 7), mats.clay(), 0, 0.77, -0.14);

  // Distinct displayed goods matching each stall kind
  if (k === 'grain' || k === 'nuts' || k === 'fruit' || k === 'vegetables') {
    addWovenBasket(g, -0.34, 0.44, 0.04, 0.14, 0.18, style.accent);
    addWovenBasket(g, 0.04, 0.44, 0.06, 0.15, 0.2, k === 'fruit' ? '#e0a43b' : style.accent);
    addWovenBasket(g, 0.38, 0.44, 0.02, 0.13, 0.17, style.accent);
    for (const [fx, fz] of [[-0.36, 0.12], [-0.28, 0.04], [0.02, 0.12], [0.36, 0.08]] as const) {
      part(g, new THREE.SphereGeometry(0.052, 6, 5), toonMaterial(style.accent, { rim: 0.75 }), fx, 0.54, fz);
    }
  } else if (k === 'freshFish' || k === 'driedFish') {
    for (let i = -2; i <= 2; i++) {
      part(g, new THREE.SphereGeometry(0.04, 6, 5), toonMaterial('#9fb0ba', { rim: 0.75 }), i * 0.2, 0.48, 0.04).scale.set(0.65, 0.45, 2.2);
    }
  } else if (k === 'pottery' || k === 'drinks' || k === 'oil' || k === 'milk') {
    addClayVessel(g, -0.28, 0.42, 0.04, 0.85, k === 'drinks' ? 'amphora' : 'jar');
    addClayVessel(g, 0.04, 0.42, 0.06, 0.95, 'jar');
    addClayVessel(g, 0.34, 0.42, 0.04, 0.75, 'bowl', k === 'milk' ? '#f4f0e4' : style.accent);
  } else if (k === 'cheese') {
    for (const cx of [-0.28, 0, 0.28]) {
      part(g, new THREE.CylinderGeometry(0.11, 0.11, 0.08, 8), mats.linen(), cx, 0.43, 0.04);
    }
  } else if (k === 'meal') {
    addClayVessel(g, -0.18, 0.42, 0.04, 0.95, 'cauldron');
    addClayVessel(g, 0.24, 0.42, 0.06, 0.78, 'bowl', '#db8e44');
  } else if (k === 'textiles') {
    part(g, new THREE.BoxGeometry(0.32, 0.12, 0.24), toonMaterial(P.indigo, { rim: 0.7, texture: 'cloth' }), -0.22, 0.48, 0.04);
    part(g, new THREE.BoxGeometry(0.32, 0.12, 0.24), mats.linen(), 0.2, 0.48, 0.04);
  } else if (k === 'woven' || k === 'cordage') {
    addWovenBasket(g, -0.26, 0.44, 0.04, 0.15, 0.22, null);
    part(g, new THREE.TorusGeometry(0.14, 0.045, 6, 12), mats.rope(), 0.2, 0.49, 0.05, Math.PI / 2);
  } else if (k === 'woodenware') {
    for (const bx of [-0.28, 0.02, 0.3]) {
      addClayVessel(g, bx, 0.4, 0.04, 0.72, 'bowl');
    }
    part(g, new THREE.CylinderGeometry(0.032, 0.034, 0.72, 6), mats.bamboo(), 0, 0.48, -0.06, 0, 0, Math.PI / 2);
  } else if (k === 'sandals') {
    addHangingItems(g, 0, 0.85, 0.18, 0.78, 'sandals', 4);
    addWovenBasket(g, -0.28, 0.44, 0.04, 0.14, 0.16, P.thatchGold);
  } else {
    addClayVessel(g, -0.18, 0.42, 0.05, 0.8, 'bowl', style.accent);
    addWovenBasket(g, 0.22, 0.42, 0.05, 0.14, 0.18, style.accent);
  }

  return mergeGroupByMaterial(g, stall.id);
}

export function buildTree3D(e: WorldElement, season: number): THREE.Group {
  const g = new THREE.Group();
  const isWillow = e.kind === 'willow';
  const foliage =
    season === 2
      ? isWillow ? '#8ba255' : '#ca843c'
      : season === 3
        ? isWillow ? '#7b9150' : '#b27442'
        : isWillow ? '#73a35c' : '#5e9643';
  const leafMat = toonMaterial(foliage, { rim: 0.75, sway: 0.03, texture: 'foliage' });
  const leafHi = toonMaterial(season >= 2 ? '#dea04c' : '#7cb458', { rim: 0.8, sway: 0.035, texture: 'foliage' });

  part(g, new THREE.CylinderGeometry(0.09, 0.16, 1.15, 7), mats.bark(), 0, 0.56, 0);
  if (isWillow) {
    part(g, new THREE.DodecahedronGeometry(0.68, 1), leafMat, 0, 1.38, 0).scale.set(1.22, 0.78, 1.22);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      part(g, new THREE.CylinderGeometry(0.055, 0.025, 0.78, 5), leafHi, Math.cos(a) * 0.55, 0.92, Math.sin(a) * 0.55);
    }
  } else {
    part(g, new THREE.DodecahedronGeometry(0.64, 1), leafMat, 0, 1.34, 0).scale.set(1.18, 0.82, 1.18);
    part(g, new THREE.DodecahedronGeometry(0.46, 1), leafHi, 0.28, 1.48, 0.16);
    if (e.kind === 'orchard') {
      const fruitMat = toonMaterial(e.variant % 2 === 0 ? '#d24e42' : '#ebb648', { rim: 0.75 });
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        part(g, new THREE.SphereGeometry(0.065, 6, 5), fruitMat, Math.cos(a) * 0.52, 1.2 + (i % 2) * 0.16, Math.sin(a) * 0.52);
      }
    }
  }
  return mergeGroupByMaterial(g, e.id);
}

export function buildPropsAndNature3D(
  e: WorldElement,
  world: World,
  season: number,
  fireAnchors?: THREE.Vector3[],
): THREE.Group {
  const g = new THREE.Group();
  const kind = e.kind;
  const leafColor = season === 2 ? '#c28c45' : season === 3 ? '#9f7b4b' : '#5e9643';
  const foliageMat = toonMaterial(leafColor, { rim: 0.75, sway: 0.03, texture: 'foliage' });

  if (kind === 'corral' || kind === 'gardenFence' || kind === 'stoneWall') {
    const poly =
      e.boundary && e.boundary.length >= 3
        ? e.boundary.map((p) => ({
            x: Math.cos(e.rotation) * p.x - Math.sin(e.rotation) * p.z,
            z: Math.sin(e.rotation) * p.x + Math.cos(e.rotation) * p.z,
          }))
        : [
            { x: -1.1, z: -0.9 },
            { x: 1.1, z: -0.9 },
            { x: 1.1, z: 0.9 },
            { x: -1.1, z: 0.9 },
          ];
    const h = kind === 'corral' ? 0.58 : kind === 'gardenFence' ? 0.4 : 0.44;
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i];
      const b = poly[(i + 1) % poly.length];
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const len = Math.hypot(dx, dz);
      const angle = Math.atan2(dx, dz);
      const midX = (a.x + b.x) * 0.5;
      const midZ = (a.z + b.z) * 0.5;
      if (kind === 'stoneWall') {
        part(g, new THREE.BoxGeometry(0.24, h, len), mats.stone(), midX, h * 0.5, midZ, 0, angle, 0);
      } else {
        const posts = Math.max(2, Math.round(len / 0.85));
        for (let p = 0; p < posts; p++) {
          const t = p / posts;
          part(g, new THREE.CylinderGeometry(0.036, 0.044, h + 0.1, 6), mats.woodDark(), a.x + dx * t, (h + 0.1) * 0.5, a.z + dz * t);
        }
        if (kind === 'corral') {
          part(g, new THREE.BoxGeometry(0.055, h * 0.72, len), mats.wattle(), midX, h * 0.42, midZ, 0, angle, 0);
        } else {
          part(g, new THREE.BoxGeometry(0.04, 0.045, len), mats.woodWarm(), midX, h * 0.78, midZ, 0, angle, 0);
          part(g, new THREE.BoxGeometry(0.04, 0.045, len), mats.woodWarm(), midX, h * 0.4, midZ, 0, angle, 0);
        }
      }
    }
    return mergeGroupByMaterial(g, e.id);
  }

  if (kind === 'waterSteps') {
    for (let i = 0; i < 3; i++) {
      part(g, new THREE.BoxGeometry(0.84 - i * 0.08, 0.16, 0.42), mats.stoneWarm(), 0, 0.08 + i * 0.14, (1 - i) * 0.28);
    }
    addClayVessel(g, 0.38, 0.2, -0.1, 0.85, 'jar');
  } else if (kind === 'flume' || kind === 'irrigation') {
    const channelLen = kind === 'irrigation' ? 1.5 : 1.15;
    if (kind === 'flume') {
      for (const sz of [-0.36, 0, 0.36]) addLogPost(g, 0, 0, sz, 0.48, 0.04);
      part(g, new THREE.BoxGeometry(0.24, 0.12, channelLen), mats.woodWarm(), 0, 0.48, 0, 0.08);
    } else {
      part(g, new THREE.BoxGeometry(0.32, 0.06, channelLen), mats.stone(), 0, 0.03, 0);
      part(g, new THREE.BoxGeometry(0.2, 0.04, channelLen - 0.08), toonMaterial('#68a2b8', { rim: 0.7 }), 0, 0.06, 0);
    }
  } else if (kind === 'fishingNet') {
    addCrossedRidgePoles(g, -0.38, 0.34, 0, 0.84, 0.035);
    addCrossedRidgePoles(g, 0.38, 0.34, 0, 0.84, 0.035);
    part(g, new THREE.CylinderGeometry(0.03, 0.03, 0.9, 5), mats.wood(), 0, 0.8, 0, Math.PI / 2);
    const netMat = toonMaterial('#cdb98d', { rim: 0.7, texture: 'wicker', transparent: true, opacity: 0.88, side: THREE.DoubleSide });
    part(g, new THREE.PlaneGeometry(0.76, 0.65), netMat, 0, 0.46, 0, 0, Math.PI / 2, 0);
  } else if (kind === 'fishTrap') {
    part(g, new THREE.CylinderGeometry(0.18, 0.12, 0.62, 8), mats.wicker(), 0, 0.18, 0, Math.PI / 2, 0.35);
  } else if (kind === 'fishWeir') {
    for (let i = -3; i <= 3; i++) {
      part(g, new THREE.CylinderGeometry(0.025, 0.03, 0.65, 5), mats.woodDark(), i * 0.16, 0.25, Math.abs(i) * 0.06);
    }
    part(g, new THREE.BoxGeometry(1.12, 0.42, 0.06), mats.wattle(), 0, 0.22, 0.04);
  } else if (kind === 'boatRepair') {
    for (const sz of [-0.36, 0.36]) addCrossedRidgePoles(g, sz, 0.32, 0, 0.45, 0.035);
    part(g, new THREE.CylinderGeometry(0.18, 0.22, 1.32, 9), mats.wood(), 0, 0.38, 0, Math.PI / 2);
  } else if (kind === 'feeder') {
    addCrossedRidgePoles(g, -0.3, 0.3, 0, 0.56, 0.032);
    addCrossedRidgePoles(g, 0.3, 0.3, 0, 0.56, 0.032);
    part(g, new THREE.BoxGeometry(0.42, 0.22, 0.66), mats.thatchGold(), 0, 0.32, 0);
  } else if (kind === 'trough') {
    part(g, new THREE.CylinderGeometry(0.16, 0.18, 0.82, 8), mats.wood(), 0, 0.16, 0, 0, 0, Math.PI / 2);
    part(g, new THREE.BoxGeometry(0.68, 0.04, 0.2), toonMaterial('#689eb5', { rim: 0.75 }), 0, 0.28, 0);
  } else if (kind === 'haystack') {
    part(g, new THREE.ConeGeometry(0.46, 0.64, 10), mats.thatchGold(), 0, 0.32, 0);
    part(g, new THREE.CylinderGeometry(0.46, 0.44, 0.18, 10), mats.thatch(), 0, 0.09, 0);
  } else if (kind === 'bedding') {
    part(g, new THREE.TorusGeometry(0.32, 0.12, 6, 12), mats.thatchGold(), 0, 0.08, 0, Math.PI / 2);
  } else if (kind === 'bamboo') {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const h = 1.05 + (i % 3) * 0.26;
      part(g, new THREE.CylinderGeometry(0.035, 0.045, h, 6), mats.bamboo(), Math.cos(a) * 0.16, h * 0.5, Math.sin(a) * 0.16);
    }
    part(g, new THREE.DodecahedronGeometry(0.34, 0), mats.leafLight(), 0, 1.32, 0).scale.set(1.2, 0.55, 1.2);
  } else if (kind === 'reeds') {
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      part(g, new THREE.CylinderGeometry(0.015, 0.025, 0.68, 5), mats.reedThatch(), Math.cos(a) * 0.18, 0.34, Math.sin(a) * 0.18, 0.1 * Math.sin(a), 0, 0.1 * Math.cos(a));
    }
  } else if (kind === 'flowers' || kind === 'herbs') {
    const col = kind === 'herbs' ? '#866eb8' : ['#f08898', '#f2da72', '#82aee8'][e.variant % 3];
    part(g, new THREE.DodecahedronGeometry(0.26, 0), foliageMat, 0, 0.12, 0).scale.set(1.3, 0.55, 1.3);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      part(g, new THREE.SphereGeometry(0.055, 5, 4), toonMaterial(col, { rim: 0.75 }), Math.cos(a) * 0.18, 0.22, Math.sin(a) * 0.18);
    }
  } else if (kind === 'berries' || kind === 'hazel') {
    part(g, new THREE.DodecahedronGeometry(0.34, 0), foliageMat, 0, 0.26, 0).scale.set(1.25, 0.78, 1.2);
    const bMat = toonMaterial(kind === 'berries' ? '#b83c48' : '#b2874b', { rim: 0.7 });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      part(g, new THREE.SphereGeometry(0.045, 5, 4), bMat, Math.cos(a) * 0.26, 0.28 + (i % 2) * 0.1, Math.sin(a) * 0.26);
    }
  } else if (kind === 'mushrooms') {
    const capMat = toonMaterial('#c88b5b', { rim: 0.75 });
    for (const [mx, mz, s] of [[0, 0, 1], [-0.18, 0.12, 0.72], [0.18, -0.08, 0.62]] as const) {
      part(g, new THREE.CylinderGeometry(0.04 * s, 0.05 * s, 0.22 * s, 6), mats.linen(), mx, 0.11 * s, mz);
      part(g, new THREE.ConeGeometry(0.15 * s, 0.12 * s, 8), capMat, mx, 0.24 * s, mz);
    }
  } else if (kind === 'fern' || kind === 'moss') {
    part(g, new THREE.DodecahedronGeometry(0.32, 0), foliageMat, 0, 0.12, 0).scale.set(1.35, 0.45, 1.25);
  } else if (kind === 'fallenLog') {
    part(g, new THREE.CylinderGeometry(0.16, 0.2, 1.15, 8), mats.woodDark(), 0, 0.16, 0, Math.PI / 2, 0.35);
    part(g, new THREE.DodecahedronGeometry(0.14, 0), mats.earthMound(), -0.15, 0.24, 0.12);
  } else if (kind === 'hollowStump') {
    part(g, new THREE.CylinderGeometry(0.24, 0.34, 0.56, 8), mats.woodDark(), 0, 0.28, 0);
    part(g, new THREE.CylinderGeometry(0.16, 0.16, 0.1, 7), mats.darkInterior(), 0, 0.54, 0, 0, 0, 0, false);
  } else if (kind === 'birdNest') {
    part(g, new THREE.DodecahedronGeometry(0.26, 0), foliageMat, 0, 0.16, 0);
    part(g, new THREE.TorusGeometry(0.14, 0.055, 5, 10), mats.wicker(), 0, 0.34, 0, Math.PI / 2);
  } else if (kind === 'rockShelter') {
    part(g, new THREE.DodecahedronGeometry(0.68, 0), mats.stone(), 0, 0.38, -0.15).scale.set(1.3, 0.9, 1.1);
    part(g, new THREE.BoxGeometry(0.55, 0.4, 0.45), mats.darkInterior(), 0, 0.2, 0.22, 0, 0, 0, false);
    if (fireAnchors) fireAnchors.push(new THREE.Vector3(0, 0.15, 0.55));
  } else if (kind === 'stones') {
    part(g, new THREE.BoxGeometry(0.36, 0.58, 0.2), mats.stone(), 0, 0.28, 0);
    part(g, new THREE.DodecahedronGeometry(0.16, 0), mats.stoneWarm(), -0.26, 0.1, 0.12);
  } else if (kind === 'gate') {
    addLogPost(g, -0.44, 0, 0, 0.72, 0.048);
    addLogPost(g, 0.44, 0, 0, 0.72, 0.048);
    part(g, new THREE.BoxGeometry(0.84, 0.42, 0.06), mats.wattle(), 0, 0.36, 0);
  } else {
    part(g, new THREE.DodecahedronGeometry(0.26, 0), mats.stone(), 0, 0.15, 0);
  }

  return mergeGroupByMaterial(g, e.id);
}

export function buildBridge3D(b: Bridge, seed: number): THREE.Group {
  const g = new THREE.Group();
  const len = b.length;
  const c = Math.cos(b.rotation);
  const s = Math.sin(b.rotation);
  const angle = Math.atan2(c, -s);
  const baseH = b.deckHeight ?? Math.max(surfaceHeight(b.x, b.z, seed), 0.16);
  const rise = (b.rise ?? 0.32) + 0.16;

  g.position.set(b.x, baseH, b.z);
  g.rotation.y = angle;

  if (b.kind === 'steppingStones') {
    const count = Math.max(4, Math.round(len / 0.65));
    for (let i = 0; i < count; i++) {
      const t = count === 1 ? 0.5 : i / (count - 1);
      const z = (t - 0.5) * len;
      part(g, new THREE.CylinderGeometry(0.26, 0.32, 0.22, 8), i % 2 === 0 ? mats.stone() : mats.stoneWarm(), (i % 2 - 0.5) * 0.1, -0.06, z);
    }
  } else if (b.kind === 'wetlandWalk') {
    const segs = Math.max(4, Math.round(len / 0.5));
    part(g, new THREE.BoxGeometry(0.76, 0.09, len + 0.12), mats.reedThatch(), 0, 0.08, 0);
    for (let i = 0; i <= segs; i++) {
      const z = (i / segs - 0.5) * len;
      part(g, new THREE.CylinderGeometry(0.042, 0.05, 0.38, 6), mats.woodDark(), -0.36, -0.05, z);
      part(g, new THREE.CylinderGeometry(0.042, 0.05, 0.38, 6), mats.woodDark(), 0.36, -0.05, z);
    }
  } else {
    // Log bridge (v6/crossings 0-3) — solid lashed timber logs without deck gaps
    const planks = Math.max(12, Math.ceil(len / 0.19));
    for (let i = 0; i < planks; i++) {
      const t = i / (planks - 1);
      const z = (t - 0.5) * len;
      const archY = Math.sin(t * Math.PI) * rise;
      part(g, new THREE.CylinderGeometry(0.11, 0.11, 0.94, 6), i % 2 === 0 ? mats.woodWarm() : mats.wood(), 0, archY, z, 0, 0, Math.PI / 2);
    }
    const posts = Math.max(3, Math.round(len / 1.1));
    for (let i = 0; i <= posts; i++) {
      const t = i / posts;
      const z = (t - 0.5) * len;
      const archY = Math.sin(t * Math.PI) * rise;
      part(g, new THREE.CylinderGeometry(0.048, 0.055, 0.58 + archY, 6), mats.woodDark(), -0.44, archY * 0.5 + 0.16, z);
      part(g, new THREE.CylinderGeometry(0.048, 0.055, 0.58 + archY, 6), mats.woodDark(), 0.44, archY * 0.5 + 0.16, z);
    }
    part(g, new THREE.CylinderGeometry(0.04, 0.04, len, 6), mats.woodWarm(), -0.44, rise * 0.65 + 0.38, 0, Math.PI / 2);
    part(g, new THREE.CylinderGeometry(0.04, 0.04, len, 6), mats.woodWarm(), 0.44, rise * 0.65 + 0.38, 0, Math.PI / 2);
  }

  return mergeGroupByMaterial(g, b.id);
}

export function buildDock3D(dock: DockSurface): THREE.Group {
  const g = new THREE.Group();
  const dx = dock.water.x - dock.land.x;
  const dz = dock.water.z - dock.land.z;
  const len = Math.max(1.2, Math.hypot(dx, dz));
  g.position.set((dock.land.x + dock.water.x) * 0.5, dock.height, (dock.land.z + dock.water.z) * 0.5);
  g.rotation.y = Math.atan2(dx, dz);

  const logs = Math.max(5, Math.round(len / 0.25));
  for (let i = 0; i < logs; i++) {
    const z = ((i / (logs - 1)) - 0.5) * len;
    part(g, new THREE.CylinderGeometry(0.09, 0.09, 1.08, 6), i % 2 === 0 ? mats.woodWarm() : mats.wood(), 0, 0.04, z, 0, 0, Math.PI / 2);
  }
  for (const sx of [-0.46, 0.46]) {
    for (const sz of [-len * 0.42, 0, len * 0.42]) {
      part(g, new THREE.CylinderGeometry(0.06, 0.07, 0.85, 6), mats.woodDark(), sx, -0.15, sz);
    }
  }
  addWovenBasket(g, 0.28, 0.12, -len * 0.18, 0.15, 0.22, P.thatchGold);
  return mergeGroupByMaterial(g, dock.elementId);
}

// ---------------------------------------------------------------------------
// High-Performance Instanced Woodland & Wildflowers (1,054 scenery -> 12 draw calls!)
// ---------------------------------------------------------------------------

function buildTreeArchetype(
  kind: 'oak' | 'pine' | 'birch' | 'blossom' | 'willow',
  leafColor: string,
  barkMat: THREE.Material,
) {
  const g = new THREE.Group();
  const leafMat = toonMaterial(leafColor, { rim: 0.78, sway: 0.03, texture: 'foliage' });

  if (kind === 'pine') {
    part(g, new THREE.CylinderGeometry(0.065, 0.145, 1.15, 6), barkMat, 0, 0.56, 0);
    part(g, new THREE.ConeGeometry(0.68, 0.85, 7), leafMat, 0, 1.0, 0);
    part(g, new THREE.ConeGeometry(0.5, 0.74, 7), leafMat, 0, 1.48, 0);
    part(g, new THREE.ConeGeometry(0.32, 0.54, 6), leafMat, 0, 1.88, 0);
  } else if (kind === 'willow') {
    part(g, new THREE.CylinderGeometry(0.08, 0.15, 1.05, 6), barkMat, 0, 0.52, 0, 0.08, 0, 0.06);
    part(g, new THREE.DodecahedronGeometry(0.62, 0), leafMat, 0.06, 1.24, 0).scale.set(1.24, 0.72, 1.22);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      part(g, new THREE.CylinderGeometry(0.065, 0.025, 0.76, 5), leafMat, Math.cos(a) * 0.52, 0.86, Math.sin(a) * 0.52);
    }
  } else if (kind === 'blossom') {
    part(g, new THREE.CylinderGeometry(0.075, 0.135, 0.94, 6), barkMat, 0, 0.46, 0, 0, 0, 0.08);
    part(g, new THREE.DodecahedronGeometry(0.54, 0), leafMat, 0, 1.18, 0).scale.set(1.26, 0.74, 1.2);
    part(g, new THREE.DodecahedronGeometry(0.36, 0), leafMat, -0.34, 1.14, 0.14).scale.set(1.12, 0.75, 1.12);
    part(g, new THREE.DodecahedronGeometry(0.36, 0), leafMat, 0.34, 1.24, -0.14).scale.set(1.12, 0.78, 1.12);
  } else if (kind === 'birch') {
    part(g, new THREE.CylinderGeometry(0.058, 0.105, 1.22, 6), barkMat, 0, 0.6, 0);
    part(g, new THREE.DodecahedronGeometry(0.46, 0), leafMat, 0, 1.38, 0).scale.set(1.02, 1.12, 1.02);
    part(g, new THREE.DodecahedronGeometry(0.32, 0), leafMat, -0.22, 1.28, 0.14).scale.set(1.05, 0.95, 1.05);
    part(g, new THREE.DodecahedronGeometry(0.34, 0), leafMat, 0.24, 1.48, -0.12).scale.set(1.05, 0.95, 1.05);
  } else {
    // Broad ancient spreading oak with gnarled side branch + multi-lobe crown
    part(g, new THREE.CylinderGeometry(0.095, 0.18, 1.02, 6), barkMat, 0, 0.5, 0);
    part(g, new THREE.CylinderGeometry(0.045, 0.075, 0.45, 5), barkMat, 0.2, 0.85, 0.08, 0, 0, -0.55);
    part(g, new THREE.DodecahedronGeometry(0.62, 0), leafMat, 0, 1.22, 0).scale.set(1.25, 0.78, 1.18);
    part(g, new THREE.DodecahedronGeometry(0.42, 0), leafMat, -0.38, 1.16, 0.18).scale.set(1.12, 0.82, 1.08);
    part(g, new THREE.DodecahedronGeometry(0.45, 0), leafMat, 0.36, 1.26, -0.14).scale.set(1.15, 0.84, 1.1);
    part(g, new THREE.DodecahedronGeometry(0.36, 0), leafMat, 0.04, 1.54, 0.06).scale.set(1.1, 0.76, 1.08);
  }
  mergeGroupByMaterial(g);
  return g;
}

export function buildInstancedScenery(world: World, season: number): THREE.Group {
  const group = new THREE.Group();
  const foliageCol = season === 2 ? '#c98e40' : season === 3 ? '#a6824d' : season === 1 ? '#5f9845' : '#6ea84f';
  const pineCol = season === 2 ? '#6f8f44' : '#44723d';
  const blossomCol = season === 0 ? '#eb9ab4' : season === 1 ? '#70ab4c' : season === 2 ? '#df993f' : '#b28246';
  const woodlandBark = toonMaterial('#7b5638', { rim: 0.55, texture: 'bark' });
  const birchBark = toonMaterial('#dfd6c4', { rim: 0.65, texture: 'bark' });

  const flowers: SceneryItem[] = [];
  const oaks: SceneryItem[] = [];
  const pines: SceneryItem[] = [];
  const birches: SceneryItem[] = [];
  const blossoms: SceneryItem[] = [];
  const willows: SceneryItem[] = [];

  for (const t of world.scenery) {
    if (t.botany === 'flower') flowers.push(t);
    else if (t.species % 5 === 1) pines.push(t);
    else if (t.species % 5 === 2) birches.push(t);
    else if (t.species % 5 === 3) willows.push(t);
    else if (t.species % 7 === 0) blossoms.push(t);
    else oaks.push(t);
  }

  const dummy = new THREE.Object3D();
  const color = new THREE.Color();

  const populateTreeArchetype = (
    items: SceneryItem[],
    archetype: THREE.Group,
    trunkMat: THREE.Material,
    paletteTint: string[],
  ) => {
    if (!items.length) return;
    for (const srcMesh of archetype.children) {
      if (!(srcMesh instanceof THREE.Mesh)) continue;
      const inst = new THREE.InstancedMesh(srcMesh.geometry, srcMesh.material, items.length);
      inst.castShadow = srcMesh.castShadow;
      inst.receiveShadow = srcMesh.receiveShadow;
      const isFoliage = srcMesh.material !== trunkMat;
      const ids: string[] = [];

      items.forEach((t, idx) => {
        const y = surfaceHeight(t.x, t.z, world.seed);
        const s = (t.scale ?? 1) * 0.94;
        dummy.position.set(t.x, y - 0.03, t.z);
        dummy.rotation.set(0, ((hash(t.id) % 360) * Math.PI) / 180, 0);
        dummy.scale.set(s, s, s);
        dummy.updateMatrix();
        inst.setMatrixAt(idx, dummy.matrix);
        if (isFoliage) {
          color.set(paletteTint[hash(t.id) % paletteTint.length]);
          inst.setColorAt(idx, color);
        } else {
          inst.setColorAt(idx, color.set('#ffffff'));
        }
        ids.push(t.id);
      });
      inst.instanceMatrix.needsUpdate = true;
      if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
      inst.userData.instanceIds = ids;
      group.add(inst);
    }
  };

  const oakArch = buildTreeArchetype('oak', foliageCol, woodlandBark);
  const pineArch = buildTreeArchetype('pine', pineCol, woodlandBark);
  const birchArch = buildTreeArchetype('birch', season === 2 ? '#dfb14e' : '#7eb658', birchBark);
  const blossomArch = buildTreeArchetype('blossom', blossomCol, woodlandBark);
  const willowArch = buildTreeArchetype('willow', season === 2 ? '#98a656' : '#6ea257', woodlandBark);

  const leafTints =
    season === 2
      ? ['#ffffff', '#f5dca8', '#ecc28b', '#e6e8b8']
      : season === 3
        ? ['#ffffff', '#e6d4b2', '#d9d9c2']
        : ['#ffffff', '#eaf5d2', '#d7ecc2', '#f2f6d6'];

  populateTreeArchetype(oaks, oakArch, woodlandBark, leafTints);
  populateTreeArchetype(pines, pineArch, woodlandBark, ['#ffffff', '#dcecd5', '#ecf4e5']);
  populateTreeArchetype(birches, birchArch, birchBark, leafTints);
  populateTreeArchetype(blossoms, blossomArch, woodlandBark, season === 0 ? ['#ffffff', '#f9dce6', '#fff2d8'] : leafTints);
  populateTreeArchetype(willows, willowArch, woodlandBark, leafTints);

  // Batch wildflowers into 2 instanced meshes (foliage base + colorful blossom heads)
  if (flowers.length) {
    const bushGeo = new THREE.DodecahedronGeometry(0.18, 0);
    bushGeo.scale(1.25, 0.55, 1.25);
    const bushMat = toonMaterial('#5f9446', { rim: 0.72, sway: 0.025 });
    const petalGeo = new THREE.DodecahedronGeometry(0.08, 0);
    const petalMat = toonMaterial('#ffffff', { rim: 0.8 });

    const bushInst = new THREE.InstancedMesh(bushGeo, bushMat, flowers.length);
    const petalInst = new THREE.InstancedMesh(petalGeo, petalMat, flowers.length);
    const ids: string[] = [];
    const petalPalette = ['#f299a8', '#f5e178', '#89b4eb', '#f5f0e2'];

    flowers.forEach((f, idx) => {
      const y = surfaceHeight(f.x, f.z, world.seed);
      const s = (f.scale ?? 1) * 0.92;
      dummy.position.set(f.x, y + 0.08 * s, f.z);
      dummy.rotation.set(0, ((hash(f.id) % 360) * Math.PI) / 180, 0);
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      bushInst.setMatrixAt(idx, dummy.matrix);

      dummy.position.y += 0.1 * s;
      dummy.updateMatrix();
      petalInst.setMatrixAt(idx, dummy.matrix);
      petalInst.setColorAt(idx, color.set(petalPalette[f.species % petalPalette.length]));
      ids.push(f.id);
    });
    bushInst.instanceMatrix.needsUpdate = true;
    petalInst.instanceMatrix.needsUpdate = true;
    if (petalInst.instanceColor) petalInst.instanceColor.needsUpdate = true;
    bushInst.userData.instanceIds = ids;
    petalInst.userData.instanceIds = ids;
    group.add(bushInst, petalInst);
  }

  return group;
}

export function buildWoodlandTree3D(t: SceneryItem, season: number): THREE.Group {
  const g = new THREE.Group();
  const rng = random(hash(t.id));
  const tint = season === 2 ? '#d09042' : season === 3 ? '#a6824d' : '#659d4a';
  part(g, new THREE.CylinderGeometry(0.08, 0.14, 0.92, 6), mats.bark(), 0, 0.46, 0);
  part(g, new THREE.DodecahedronGeometry(0.54, 1), toonMaterial(tint, { rim: 0.72, texture: 'foliage' }), 0, 1.1, 0).scale.set(1.15, 0.85, 1.15);
  const s = (t.scale ?? 1) * (0.9 + rng() * 0.15);
  g.scale.set(s, s, s);
  return mergeGroupByMaterial(g, t.id);
}
