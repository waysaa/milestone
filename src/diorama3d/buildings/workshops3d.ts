import * as THREE from 'three';
import type { WorldElement } from '../../world.ts';
import { communalStyle } from '../../homeAppearance.ts';
import {
  addAncientDoorway,
  addClayVessel,
  addCrossedRidgePoles,
  addEarthMound,
  addEarthPad,
  addGrainSheaf,
  addHangingItems,
  addHearthPit,
  addHideAFrameTent,
  addLadder,
  addLeafyBoughSlope,
  addLogPost,
  addOpenShedCanopy,
  addReedBeehiveDome,
  addReedGableRoof,
  addSteppedBarkGable,
  addStoneRingBase,
  addWattleArc,
  addWorkBench,
  addWovenBasket,
  mats,
  mergeGroupByMaterial,
  P,
  part,
} from './buildingHelpers.ts';
import { toonMaterial } from '../toonMaterials.ts';

function addChimneySmoke(smokeAnchors: THREE.Vector3[], x: number, y: number, z: number) {
  smokeAnchors.push(new THREE.Vector3(x, y, z));
}

function buildCommunalHome3D(style: number, seed: number): THREE.Group {
  const g = new THREE.Group();
  switch (style % 9) {
    case 0: {
      // Top-left v10/homes: Large stitched-hide ridge-pole longhouse
      addEarthPad(g, 1.35, 0.92);
      addStoneRingBase(g, 1.25, 0.85, 16, seed);
      addHideAFrameTent(g, 1.95, 1.68, 1.08, 0);
      addAncientDoorway(g, 0.2, 0, 0.72, 0.4, 0.56, 0, false);
      addWovenBasket(g, -0.78, 0, 0.65, 0.14, 0.22);
      break;
    }
    case 1: {
      // Top-mid v10/homes: Twin-domed mossy turf house with dry-stone wall & stone lintel
      addEarthPad(g, 1.38, 0.94);
      part(g, new THREE.CylinderGeometry(1.18, 1.24, 0.42, 14), mats.stone(), 0, 0.2, 0).scale.set(1.06, 1, 0.72);
      part(g, new THREE.SphereGeometry(0.75, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), mats.earthMound(), -0.38, 0.36, -0.02).scale.set(1.05, 0.75, 0.88);
      part(g, new THREE.SphereGeometry(0.72, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), mats.earthMound(), 0.4, 0.36, -0.02).scale.set(1.0, 0.7, 0.88);
      addStoneRingBase(g, 1.28, 0.88, 14, seed + 2, 0.09);
      addAncientDoorway(g, 0.16, 0, 0.78, 0.42, 0.5, 0, true);
      for (let i = 0; i < 6; i++) {
        part(g, new THREE.DodecahedronGeometry(0.045, 0), toonMaterial(i % 2 === 0 ? '#f0ebd0' : '#d88aa4', { rim: 0.7 }), -0.65 + i * 0.26, 0.74 + (i % 2) * 0.06, -0.05);
      }
      break;
    }
    case 2: {
      // Top-right v10/homes: Elongated vaulted sage-reed ribbed wigwam longhouse
      addEarthPad(g, 1.35, 0.9);
      addStoneRingBase(g, 1.28, 0.82, 14, seed + 3);
      const hull = part(g, new THREE.CylinderGeometry(0.78, 0.82, 2.0, 12, 1, false, 0, Math.PI), mats.reedThatch(), 0, 0.02, 0, 0, Math.PI / 2, Math.PI / 2);
      hull.scale.set(1.05, 1, 0.92);
      for (const sx of [-0.95, 0.95]) {
        part(g, new THREE.SphereGeometry(0.76, 10, 7, 0, Math.PI * 2, 0, Math.PI * 0.5), mats.reedThatch(), sx, 0.02, 0).scale.set(0.55, 0.98, 0.92);
      }
      for (let i = -2; i <= 2; i++) {
        part(g, new THREE.TorusGeometry(0.79, 0.026, 5, 12, Math.PI), mats.rope(), i * 0.42, 0.04, 0, 0, Math.PI / 2, 0);
      }
      addAncientDoorway(g, 0.35, 0, 0.66, 0.4, 0.52, 0, false);
      break;
    }
    case 3: {
      // Mid-left v10/homes: Sweeping low dark-bark shingle longhouse with gnarled ridge beam
      addEarthPad(g, 1.38, 0.95);
      addStoneRingBase(g, 1.3, 0.85, 12, seed + 4);
      addSteppedBarkGable(g, 1.85, 2.1, 0.14, 0.96, mats.barkRoof());
      // Open front post gallery bay
      for (let i = -1; i <= 1; i++) {
        addLogPost(g, i * 0.68, 0, 0.72, 0.62, 0.055);
      }
      part(g, new THREE.BoxGeometry(1.5, 0.52, 1.15), mats.darkInterior(), 0, 0.26, -0.05, 0, 0, 0, false);
      break;
    }
    case 4: {
      // Mid-mid v10/homes: Mud-daub/wattle twin-wing rounded house topped by leafy bough domes
      addEarthPad(g, 1.38, 0.92);
      part(g, new THREE.CylinderGeometry(1.16, 1.24, 0.52, 14), mats.hideTan(), 0, 0.26, 0).scale.set(1.06, 1, 0.74);
      for (const frac of [0.16, 0.32, 0.46]) {
        part(g, new THREE.TorusGeometry(1.2, 0.022, 5, 18), mats.rope(), 0, frac, 0, Math.PI / 2).scale.set(1.06, 0.74, 1);
      }
      for (const sx of [-0.46, 0.46]) {
        const crown = part(g, new THREE.DodecahedronGeometry(0.68, 1), sx < 0 ? mats.leaf() : mats.leafLight(), sx, 0.68, 0);
        crown.scale.set(1.12, 0.58, 0.92);
      }
      addAncientDoorway(g, 0, 0, 0.86, 0.44, 0.52, 0, false);
      addStoneRingBase(g, 1.32, 0.9, 12, seed + 5);
      break;
    }
    case 5: {
      // Mid-right v10/homes: Oval woven-twig wattle longhouse with flowering leafy vine dome
      addEarthPad(g, 1.36, 0.9);
      addWattleArc(g, 0.96, 0.5, 0.28 * Math.PI, 2.02 * Math.PI, 12);
      const dome = part(g, new THREE.CylinderGeometry(0.75, 0.75, 1.9, 10, 1, false, 0, Math.PI), mats.leaf(), 0, 0.42, 0, 0, Math.PI / 2, Math.PI / 2);
      dome.scale.set(0.62, 1, 1.05);
      for (let i = 0; i < 6; i++) {
        part(g, new THREE.DodecahedronGeometry(0.055, 0), toonMaterial('#f4efe0', { rim: 0.75 }), -0.75 + i * 0.3, 0.88 - (i % 2) * 0.08, 0.22 - (i % 3) * 0.14);
      }
      addAncientDoorway(g, 0.24, 0, 0.86, 0.4, 0.52, 0, false);
      break;
    }
    case 6: {
      // Bot-left v10/homes: Broad low stitched hide longhouse with TWO timber doorways
      addEarthPad(g, 1.4, 0.95);
      addStoneRingBase(g, 1.35, 0.9, 16, seed + 6);
      addHideAFrameTent(g, 2.05, 1.85, 0.94, 0);
      addAncientDoorway(g, -0.46, 0, 0.74, 0.36, 0.48, 0, false);
      addAncientDoorway(g, 0.46, 0, 0.74, 0.36, 0.48, 0, false);
      break;
    }
    case 7: {
      // Bot-mid v10/homes: Ochre-clay dome earth-lodge with grassy moss cap & protruding tunnel doorway
      addEarthPad(g, 1.34, 0.98);
      part(g, new THREE.SphereGeometry(1.06, 14, 9, 0, Math.PI * 2, 0, Math.PI * 0.5), mats.clay(), 0, -0.04, 0).scale.set(1.12, 0.78, 0.92);
      part(g, new THREE.SphereGeometry(0.98, 12, 7, 0, Math.PI * 2, 0, Math.PI * 0.42), mats.earthMound(), 0, 0.26, 0).scale.set(1.06, 0.62, 0.88);
      addAncientDoorway(g, 0.18, 0, 0.86, 0.44, 0.54, 0, false);
      addStoneRingBase(g, 1.28, 0.92, 14, seed + 7);
      break;
    }
    default: {
      // Bot-right v10/homes: Round conical multi-layered bark-shingle pavilion lodge
      addEarthPad(g, 1.34, 1.34);
      addStoneRingBase(g, 1.26, 1.26, 14, seed + 8);
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        if (Math.sin(a) > 0.75 && Math.abs(Math.cos(a)) < 0.45) continue;
        addLogPost(g, Math.cos(a) * 1.0, 0, Math.sin(a) * 1.0, 0.52, 0.052);
      }
      addWattleArc(g, 0.98, 0.42, 0.32 * Math.PI, 2.08 * Math.PI, 10);
      part(g, new THREE.ConeGeometry(1.25, 0.48, 12), mats.barkDark(), 0, 0.64, 0);
      part(g, new THREE.ConeGeometry(0.96, 0.56, 12), mats.barkRoof(), 0, 0.96, 0);
      part(g, new THREE.CylinderGeometry(0.05, 0.07, 0.28, 6), mats.woodDark(), 0, 1.28, 0, 0, 0, 0.14);
      part(g, new THREE.CylinderGeometry(0.05, 0.07, 0.28, 6), mats.woodDark(), 0, 1.28, 0, 0, 0, -0.14);
      addAncientDoorway(g, 0, 0, 0.96, 0.44, 0.54, 0, false);
      break;
    }
  }
  return mergeGroupByMaterial(g);
}

export function buildShelter3D(
  e: WorldElement,
  smokeAnchors: THREE.Vector3[],
  _fireAnchors: THREE.Vector3[],
): THREE.Group {
  if (e.variant % 6 === 4) {
    return buildCommunalHome3D(communalStyle(e), e.variant + e.model);
  }

  const g = new THREE.Group();
  const col = e.variant % 6;
  const row = e.model % 3;

  switch (col) {
    case 0: {
      // Branch & Leaf A-frame Lean-tos (v6/shelters col 0)
      addEarthPad(g, 1.08, 0.96);
      addStoneRingBase(g, 1.0, 0.88, 10, e.variant + row);
      if (row === 0) {
        addLeafyBoughSlope(g, 0.92, 1.56, 0, 1.02);
        addCrossedRidgePoles(g, 0.78, 0.92, 0, 1.06, 0.045);
        addCrossedRidgePoles(g, -0.78, 0.92, 0, 1.06, 0.045);
        part(g, new THREE.CylinderGeometry(0.048, 0.052, 1.82, 7), mats.woodDark(), 0, 1.03, 0, Math.PI / 2);
        part(g, new THREE.BoxGeometry(0.75, 0.62, 1.28), mats.darkInterior(), 0, 0.31, -0.05, 0, 0, 0, false);
      } else if (row === 1) {
        // Tunnel-log leaf lean-to
        part(g, new THREE.CylinderGeometry(0.14, 0.19, 2.05, 8), mats.wood(), 0, 0.94, 0, Math.PI / 2 + 0.06);
        addLeafyBoughSlope(g, 0.88, 1.62, 0, 0.92, false);
        for (const sz of [-0.72, 0.72]) {
          addLogPost(g, -0.68, 0, sz, 0.95, 0.05, 0, -0.45);
          addLogPost(g, 0.68, 0, sz, 0.95, 0.05, 0, 0.45);
        }
        part(g, new THREE.BoxGeometry(0.72, 0.56, 1.32), mats.darkInterior(), 0, 0.28, -0.04, 0, 0, 0, false);
      } else {
        // Tall conical tripod leaf teepee
        part(g, new THREE.ConeGeometry(0.95, 1.35, 9), mats.leaf(), 0, 0.68, 0);
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          part(g, new THREE.DodecahedronGeometry(0.24, 0), i % 2 === 0 ? mats.leafLight() : mats.leaf(), Math.cos(a) * 0.58, 0.42 + (i % 2) * 0.18, Math.sin(a) * 0.58);
        }
        addCrossedRidgePoles(g, 0, 0.88, 0, 1.38, 0.042);
        addAncientDoorway(g, 0, 0, 0.72, 0.38, 0.56, 0, false);
      }
      break;
    }
    case 1: {
      // Sewn Animal-Hide Tents (v6/shelters col 1)
      addEarthPad(g, 1.12, 0.96);
      addStoneRingBase(g, 1.04, 0.9, 12, e.variant + row);
      if (row === 0) {
        // Low rounded sewn-pelt dome hut
        part(g, new THREE.SphereGeometry(0.92, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.52), mats.hideCream(), 0, 0, 0).scale.set(1.06, 0.88, 0.96);
        part(g, new THREE.SphereGeometry(0.84, 10, 6, 0.5, 2.2, 0.1, 1.2), mats.hideTan(), 0.06, 0.04, -0.04).scale.set(1.05, 0.88, 0.96);
        part(g, new THREE.SphereGeometry(0.85, 8, 6, 3.3, 1.8, 0.2, 1.1), mats.hideRusset(), -0.05, 0.03, 0).scale.set(1.04, 0.88, 0.96);
        addAncientDoorway(g, 0, 0, 0.82, 0.36, 0.48, 0, false);
      } else {
        addHideAFrameTent(g, 1.66, 1.56, row === 1 ? 1.06 : 0.94, 0);
        addAncientDoorway(g, 0.08, 0, 0.74, 0.38, 0.5, 0, false);
      }
      break;
    }
    case 2: {
      // Woven Reed Beehive Huts & Tees (v6/shelters col 2)
      addEarthPad(g, 1.1, 1.1);
      addStoneRingBase(g, 1.02, 1.02, 12, e.variant + row);
      if (row === 2) {
        // Conical bundled-reed teepee with gathered top tuft
        part(g, new THREE.ConeGeometry(0.95, 1.42, 12), mats.reedThatch(), 0, 0.71, 0);
        for (const frac of [0.22, 0.48, 0.72]) {
          part(g, new THREE.TorusGeometry(0.96 * (1 - frac * 0.9), 0.025, 5, 14), mats.rope(), 0, frac * 1.42, 0, Math.PI / 2);
        }
        part(g, new THREE.CylinderGeometry(0.11, 0.05, 0.28, 7), mats.thatchDark(), 0, 1.46, 0);
        addAncientDoorway(g, 0, 0, 0.72, 0.34, 0.48, 0, false);
      } else {
        addReedBeehiveDome(g, row === 0 ? 0.92 : 1.05, row === 0 ? 1.04 : 0.86, true);
      }
      addChimneySmoke(smokeAnchors, 0, 1.15, 0);
      break;
    }
    case 3: {
      // Grassy Earth-Mound & Stone Pit-Houses (v6/shelters col 3)
      addEarthPad(g, 1.18, 1.05);
      addStoneRingBase(g, 1.1, 0.96, 12, e.variant + row, 0.1);
      if (row === 2) {
        // Flatter turf bunker with massive squared stone slab doorway
        addEarthMound(g, 1.08, 0.74, 0.98, true);
        addAncientDoorway(g, 0, 0, 0.82, 0.42, 0.5, 0, true);
      } else {
        addEarthMound(g, 1.02, 0.92, 0.96, true);
        addAncientDoorway(g, 0, 0, 0.84, 0.4, 0.52, 0, true);
      }
      addChimneySmoke(smokeAnchors, 0, 0.96, -0.1);
      break;
    }
    default: {
      // Col 5: Open Wattle & Flowering Vine Garden Bowers (v6/shelters col 5)
      addEarthPad(g, 1.05, 1.02);
      addStoneRingBase(g, 0.98, 0.94, 8, e.variant + row);
      if (row === 2) {
        // Arched leafy flower tunnel arbor
        for (let i = -2; i <= 2; i++) {
          part(g, new THREE.TorusGeometry(0.76, 0.042, 6, 12, Math.PI), mats.wood(), 0, 0, i * 0.34);
        }
        const canopy = part(g, new THREE.CylinderGeometry(0.84, 0.84, 1.48, 12, 1, false, 0, Math.PI), mats.leafLight(), 0, 0.02, 0, 0, Math.PI / 2, Math.PI / 2);
        canopy.scale.set(1.02, 1, 0.92);
        for (let i = 0; i < 6; i++) {
          part(g, new THREE.DodecahedronGeometry(0.055, 0), toonMaterial('#f5efe0', { rim: 0.7 }), -0.45 + (i % 3) * 0.42, 0.72 + (i % 2) * 0.12, -0.4 + Math.floor(i / 3) * 0.65);
        }
      } else {
        // Horseshoe woven wattle wall + arched vine bower
        addWattleArc(g, 0.86, 0.58, 0.18 * Math.PI, 1.82 * Math.PI, 8);
        const topLeaf = part(g, new THREE.TorusGeometry(0.86, 0.16, 6, 14, Math.PI), mats.leafLight(), 0, 0.58, -0.05, 0, 0, 0);
        topLeaf.scale.set(1, 0.82, 1.3);
      }
      break;
    }
  }
  return mergeGroupByMaterial(g);
}

export function buildWorkshopOrFacility3D(
  e: WorldElement,
  fireAnchors: THREE.Vector3[],
  smokeAnchors: THREE.Vector3[],
): THREE.Group | null {
  const g = new THREE.Group();
  const kind = e.kind;
  const model = e.model % 3;

  switch (kind) {
    // --- Core Living Facilities (v6/facilities.webp) ---
    case 'granary': {
      addEarthPad(g, 1.05, 0.96);
      const stiltH = 0.48;
      for (const sx of [-0.62, 0.62]) {
        for (const sz of [-0.46, 0.46]) {
          addLogPost(g, sx, 0, sz, stiltH, 0.055);
        }
      }
      // Deck platform
      part(g, new THREE.BoxGeometry(1.52, 0.08, 1.18), mats.woodWarm(), 0, stiltH, 0);
      if (model === 0) {
        // Open stilt platform filled with grain baskets + bark gable roof
        for (const sx of [-0.58, 0.58]) {
          for (const sz of [-0.42, 0.42]) {
            addLogPost(g, sx, stiltH, sz, 0.55, 0.042);
          }
        }
        addWovenBasket(g, -0.34, stiltH + 0.04, 0.05, 0.19, 0.3, P.thatchGold);
        addWovenBasket(g, 0.06, stiltH + 0.04, -0.06, 0.21, 0.34, P.thatch);
        addWovenBasket(g, 0.42, stiltH + 0.04, 0.12, 0.17, 0.28, P.ochre);
        addSteppedBarkGable(g, 1.48, 1.24, stiltH + 0.52, 0.48);
      } else if (model === 1) {
        // Enclosed woven-reed basket box granary on stilts + reed gable
        part(g, new THREE.BoxGeometry(1.3, 0.62, 0.95), mats.wicker(), 0, stiltH + 0.34, 0);
        addReedGableRoof(g, 1.44, 1.16, stiltH + 0.64, 0.44);
      } else {
        // Bark-clad cabin granary on stilts
        part(g, new THREE.BoxGeometry(1.3, 0.62, 0.95), mats.barkRoof(), 0, stiltH + 0.34, 0);
        addAncientDoorway(g, 0, stiltH + 0.04, 0.47, 0.34, 0.48, 0, false);
        addSteppedBarkGable(g, 1.44, 1.16, stiltH + 0.64, 0.44);
      }
      addWovenBasket(g, -0.45, 0, 0.38, 0.18, 0.26, P.thatchGold);
      addLadder(g, 0.48, 0, 0.62, 0.65, 0.24, 0.32);
      break;
    }

    case 'kilnHut': {
      addEarthPad(g, 1.15, 1.05);
      if (model === 2) {
        // Low semicircular dry-stone wall surrounding open-air clay kiln + amphorae
        for (let i = 0; i < 9; i++) {
          const a = Math.PI * 0.9 + (i / 8) * Math.PI * 1.2;
          part(g, new THREE.BoxGeometry(0.28, 0.34, 0.18), i % 2 === 0 ? mats.stone() : mats.stoneWarm(), Math.cos(a) * 0.82, 0.17, Math.sin(a) * 0.72, 0, -a + Math.PI / 2, 0);
        }
      } else if (model === 1) {
        addOpenShedCanopy(g, 1.75, 1.15, 0.82, 0, mats.barkRoof(), true);
      } else {
        addHideAFrameTent(g, 1.72, 1.28, 1.18, 0);
      }
      const kilns = model === 1 ? [-0.36, 0.36] : [0];
      for (const kx of kilns) {
        part(g, new THREE.SphereGeometry(0.46, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.56), mats.clay(), kx, 0, -0.05).scale.set(1, 1.32, 0.98);
        part(g, new THREE.CylinderGeometry(0.14, 0.18, 0.2, 9), mats.brick(), kx, 0.62, -0.05);
        part(g, new THREE.SphereGeometry(0.16, 8, 6), mats.emberGlow(), kx, 0.12, 0.32, 0, 0, 0, false);
        addChimneySmoke(smokeAnchors, kx, 0.85, -0.05);
        fireAnchors.push(new THREE.Vector3(kx, 0.16, 0.35));
      }
      for (let i = 0; i < 3; i++) {
        part(g, new THREE.CylinderGeometry(0.05, 0.05, 0.5, 6), mats.woodDark(), -0.64, 0.06 + i * 0.07, 0.34, 0, 0.2, Math.PI / 2);
      }
      addClayVessel(g, 0.58, 0, 0.36, 1.0, 'amphora');
      addClayVessel(g, 0.74, 0, 0.15, 0.85, 'jar');
      break;
    }

    case 'loomHut': {
      addEarthPad(g, 1.05, 0.98);
      addStoneRingBase(g, 0.98, 0.88, 10, 21);
      // Leafy overhead vine/bough trellis on inclined log posts
      for (const sx of [-0.62, 0.62]) {
        addLogPost(g, sx, 0, -0.38, 1.12, 0.052, 0.08);
        addLogPost(g, sx, 0, 0.38, 1.04, 0.052, -0.08);
      }
      addLeafyBoughSlope(g, 0.78, 1.15, 1.02, 0.25, false);
      // Tall upright wooden frame loom with patterned cream/madder cloth
      for (const sx of [-0.38, 0.38]) {
        part(g, new THREE.CylinderGeometry(0.036, 0.04, 1.02, 6), mats.woodWarm(), sx, 0.52, 0.02);
      }
      part(g, new THREE.CylinderGeometry(0.032, 0.032, 0.88, 6), mats.wood(), 0, 0.96, 0.02, 0, 0, Math.PI / 2);
      part(g, new THREE.CylinderGeometry(0.032, 0.032, 0.88, 6), mats.wood(), 0, 0.2, 0.02, 0, 0, Math.PI / 2);
      part(g, new THREE.BoxGeometry(0.56, 0.68, 0.03), mats.linen(), 0, 0.58, 0.02);
      part(g, new THREE.BoxGeometry(0.57, 0.1, 0.035), toonMaterial(P.madder, { rim: 0.7 }), 0, 0.36, 0.02);
      part(g, new THREE.BoxGeometry(0.57, 0.08, 0.035), toonMaterial(P.indigo, { rim: 0.7 }), 0, 0.66, 0.02);
      addWovenBasket(g, -0.62, 0, 0.35, 0.16, 0.24, '#e7dbc0');
      addHangingItems(g, 0.58, 0.82, 0.08, 0.26, 'cloth', 2, Math.PI / 2);
      break;
    }

    case 'kitchen': {
      addEarthPad(g, 1.15, 1.08);
      addStoneRingBase(g, 1.08, 1.0, 10, 33);
      if (model === 1) {
        // Curved earthen hearth alcove shell
        part(g, new THREE.CylinderGeometry(0.95, 1.02, 0.92, 12, 1, false, Math.PI * 0.2, Math.PI * 1.6), mats.clay(), 0, 0.46, 0);
        addEarthMound(g, 1.05, 0.4, 0.98, false);
        addClayVessel(g, -0.58, 0, 0.42, 0.95, 'amphora');
        addClayVessel(g, 0.58, 0, 0.42, 0.95, 'jar');
      } else {
        // 4-pole conical cream hide canopy over cooking hearth
        for (const sx of [-0.72, 0.72]) {
          for (const sz of [-0.62, 0.62]) {
            addLogPost(g, sx, 0, sz, 0.86, 0.048, -sz * 0.22, sx * 0.22);
          }
        }
        part(g, new THREE.ConeGeometry(1.12, 0.58, 10), mats.hideCream(), 0, 1.08, 0);
        part(g, new THREE.CylinderGeometry(0.035, 0.035, 0.3, 6), mats.woodDark(), 0, 1.38, 0, 0, 0, 0.24);
        part(g, new THREE.CylinderGeometry(0.035, 0.035, 0.3, 6), mats.woodDark(), 0, 1.38, 0, 0, 0, -0.24);
      }
      addHearthPit(g, 0, 0, 0.08, 0.3, true, fireAnchors);
      addChimneySmoke(smokeAnchors, 0, 1.25, 0.08);
      addWorkBench(g, 0.58, 0, -0.15, 0.5, 0.34, 0.32);
      addHangingItems(g, -0.45, 0.82, 0.12, 0.3, 'herbs', 3);
      break;
    }

    case 'meetingHouse': {
      addEarthPad(g, 1.48, 1.25);
      addStoneRingBase(g, 1.38, 1.15, 14, 44);
      if (model === 1) {
        // Open woven wicker beehive dome council hall
        part(g, new THREE.SphereGeometry(1.18, 14, 8, Math.PI * 0.22, Math.PI * 1.56, 0, Math.PI * 0.54), mats.wicker(), 0, 0, -0.12).scale.set(1.12, 0.92, 0.96);
        part(g, new THREE.SphereGeometry(1.12, 12, 7, Math.PI * 0.25, Math.PI * 1.5, 0, Math.PI * 0.42), mats.leafLight(), 0, 0.24, -0.14).scale.set(1.08, 0.72, 0.94);
      } else {
        // Curved open-front bark-shingle semicircular council dome with bent ribs
        for (let i = 0; i < 6; i++) {
          const a = -0.75 + (i / 5) * 1.5;
          part(g, new THREE.TorusGeometry(0.95, 0.048, 6, 12, Math.PI), mats.woodDark(), 0, 0, -0.1, 0, a, 0);
        }
        part(g, new THREE.SphereGeometry(1.22, 14, 8, Math.PI * 0.22, Math.PI * 1.56, 0, Math.PI * 0.54), mats.barkRoof(), 0, 0, -0.1).scale.set(1.12, 0.95, 0.96);
      }
      // Interior semicircle of stump seats + central council table
      for (let i = 0; i < 6; i++) {
        const a = Math.PI + (i / 5 - 0.5) * Math.PI * 1.3;
        part(g, new THREE.CylinderGeometry(0.12, 0.14, 0.24, 7), mats.woodWarm(), Math.cos(a) * 0.68, 0.12, Math.sin(a) * 0.52);
      }
      addHearthPit(g, 0, 0, 0.15, 0.26, false, fireAnchors);
      part(g, new THREE.CylinderGeometry(0.22, 0.25, 0.28, 8), mats.wood(), 0, 0.14, -0.25);
      addChimneySmoke(smokeAnchors, 0, 1.05, 0.15);
      break;
    }

    case 'toolHut': {
      addEarthPad(g, 1.15, 1.0);
      addOpenShedCanopy(g, 1.56, 1.08, 0.78, 0, model === 1 ? mats.leaf() : mats.barkRoof(), true);
      addWorkBench(g, -0.08, 0, 0, 0.92, 0.46, 0.34, true);
      // 3 stone celt/axe blades propped upright on stone anvil
      for (let i = 0; i < 3; i++) {
        part(g, new THREE.CylinderGeometry(0.022, 0.024, 0.44, 5), mats.woodWarm(), -0.32 + i * 0.22, 0.52, -0.04, -0.24);
        part(g, new THREE.BoxGeometry(0.16, 0.075, 0.04), mats.stone(), -0.32 + i * 0.22, 0.68, -0.1, 0, 0, 0.1);
      }
      // A-frame grindstone wheel on right
      part(g, new THREE.CylinderGeometry(0.2, 0.2, 0.08, 10), mats.stoneWarm(), 0.52, 0.34, 0.22, 0, 0, Math.PI / 2);
      part(g, new THREE.BoxGeometry(0.32, 0.28, 0.08), mats.woodDark(), 0.52, 0.16, 0.22);
      addWovenBasket(g, -0.58, 0, 0.35, 0.15, 0.22, P.stone);
      break;
    }

    case 'healingHut': {
      addEarthPad(g, 1.15, 1.02);
      addStoneRingBase(g, 1.08, 0.95, 12, 66);
      // Mossy earth-arch alcove opening front
      part(g, new THREE.SphereGeometry(0.95, 12, 8, Math.PI * 0.18, Math.PI * 1.64, 0, Math.PI * 0.54), mats.earthMound(), 0, 0, -0.05).scale.set(1.06, 0.88, 0.94);
      addAncientDoorway(g, 0, 0, 0.42, 0.58, 0.66, 0, false);
      // Flanking blooming lavender stone planter beds (v6/facilities m1/m2)
      for (const sx of [-0.62, 0.62]) {
        part(g, new THREE.BoxGeometry(0.36, 0.18, 0.36), mats.stoneWarm(), sx, 0.09, 0.46);
        part(g, new THREE.DodecahedronGeometry(0.14, 0), mats.leafLight(), sx, 0.24, 0.46);
        part(g, new THREE.ConeGeometry(0.06, 0.14, 5), toonMaterial('#866eb8', { rim: 0.7 }), sx, 0.34, 0.46);
      }
      // Stone mortar & pestle on central stump + hanging herbs
      part(g, new THREE.CylinderGeometry(0.14, 0.16, 0.28, 7), mats.wood(), -0.1, 0.14, 0.15);
      addClayVessel(g, -0.1, 0.28, 0.15, 0.85, 'bowl');
      addHangingItems(g, 0, 0.72, 0.35, 0.45, 'herbs', 3);
      break;
    }

    case 'hideHut': {
      addEarthPad(g, 1.15, 1.02);
      // Crossed timber A-frames holding hide drying rack + hide scraping horse + soaking tub
      addCrossedRidgePoles(g, -0.35, 0.68, 0, 1.06, 0.048);
      addCrossedRidgePoles(g, 0.35, 0.68, 0, 1.06, 0.048);
      part(g, new THREE.CylinderGeometry(0.04, 0.04, 1.48, 6), mats.woodWarm(), 0, 1.02, 0, Math.PI / 2);
      addHangingItems(g, 0, 0.96, 0, 0.86, 'hide', 3, Math.PI / 2);
      // Inclined scraping log beam in front
      part(g, new THREE.CylinderGeometry(0.09, 0.1, 0.76, 8), mats.wood(), 0.22, 0.28, 0.36, 0.42, 0, Math.PI / 2);
      part(g, new THREE.BoxGeometry(0.38, 0.04, 0.26), mats.hideCream(), 0.22, 0.36, 0.36);
      addClayVessel(g, -0.46, 0, 0.42, 1.05, 'vat', '#6d94aa');
      break;
    }

    case 'grainMill': {
      // Iconic v7/mill.webp: Crossed log A-frame hide canopy + TWIN rotary stone querns + grain sacks + flour table!
      addEarthPad(g, 1.2, 1.04);
      addStoneRingBase(g, 1.14, 0.96, 12, 77);
      addHideAFrameTent(g, 1.72, 1.38, 1.12, 0);
      // Twin stone rotary quern bases & top runners with upright wooden handles
      for (const [mx, mz] of [[-0.36, 0.12], [0.22, -0.08]] as const) {
        part(g, new THREE.CylinderGeometry(0.28, 0.32, 0.18, 10), mats.stoneDark(), mx, 0.09, mz);
        part(g, new THREE.CylinderGeometry(0.22, 0.22, 0.14, 10), mats.stoneWarm(), mx, 0.24, mz);
        part(g, new THREE.CylinderGeometry(0.025, 0.028, 0.28, 5), mats.woodWarm(), mx + 0.12, 0.42, mz + 0.06, 0, 0, -0.18);
      }
      addWorkBench(g, 0.48, 0, 0.42, 0.56, 0.34, 0.24);
      addClayVessel(g, 0.42, 0.27, 0.42, 0.8, 'bowl', '#f2ebdb');
      addWovenBasket(g, -0.68, 0, 0.32, 0.18, 0.26, P.thatchGold);
      addGrainSheaf(g, -0.66, 0, 0.62, 0.9, 0.45, 0.3);
      break;
    }

    // --- Craft Facilities & Workshops (v6/objects + v2/facilities + props-life) ---
    case 'smokehouse': {
      addEarthPad(g, 1.02, 0.98);
      addStoneRingBase(g, 0.95, 0.9, 10, 88);
      addSteppedBarkGable(g, 1.32, 1.35, 0, 0.95, mats.barkDark());
      part(g, new THREE.BoxGeometry(0.95, 0.56, 1.05), mats.barkDark(), 0, 0.28, -0.05);
      // Stone chimney flue emitting smoke
      part(g, new THREE.CylinderGeometry(0.1, 0.13, 0.42, 7), mats.stone(), 0.24, 1.02, -0.18);
      addChimneySmoke(smokeAnchors, 0.24, 1.28, -0.18);
      // Rack of smoked fish visible across open doorway
      addHangingItems(g, 0, 0.58, 0.52, 0.58, 'fish', 4);
      addHearthPit(g, 0, 0, 0.42, 0.2, false, fireAnchors);
      break;
    }

    case 'rootCellar': {
      addEarthPad(g, 1.05, 1.05);
      addEarthMound(g, 0.98, 0.78, 0.94, true);
      addAncientDoorway(g, 0, 0, 0.8, 0.44, 0.54, 0, true);
      addWovenBasket(g, -0.52, 0, 0.68, 0.15, 0.22, '#c88c4b');
      break;
    }

    case 'dyeWorkshop': {
      addEarthPad(g, 1.08, 0.96);
      addCrossedRidgePoles(g, 0, 0.65, 0, 1.0, 0.042);
      for (const sz of [-0.45, 0.45]) {
        addCrossedRidgePoles(g, sz, 0.55, 0, 0.96, 0.042);
      }
      part(g, new THREE.CylinderGeometry(0.036, 0.036, 1.15, 6), mats.wood(), 0, 0.92, 0, Math.PI / 2);
      addHangingItems(g, 0, 0.88, 0, 0.55, 'cloth', 2, Math.PI / 2);
      addClayVessel(g, -0.26, 0, 0.45, 1.1, 'vat', P.indigo);
      addClayVessel(g, 0.28, 0, 0.45, 1.1, 'vat', P.madder);
      break;
    }

    case 'fermentingJars': {
      addEarthPad(g, 1.02, 0.86);
      addOpenShedCanopy(g, 1.48, 0.9, 0.74, 0, mats.leaf(), true);
      for (let i = -1; i <= 1; i++) {
        addClayVessel(g, i * 0.42, 0, 0.08, 1.25, 'amphora');
        // Pale cloth lid cap
        part(g, new THREE.CylinderGeometry(0.11, 0.14, 0.08, 8), mats.linen(), i * 0.42, 0.54, 0.08);
      }
      break;
    }

    case 'saltHearth': {
      addEarthPad(g, 1.08, 0.96);
      // Conical clay brine furnace + twin shallow grey stone evaporation pans
      part(g, new THREE.SphereGeometry(0.36, 10, 7, 0, Math.PI * 2, 0, Math.PI * 0.6), mats.clay(), 0.44, 0, -0.1).scale.set(1, 1.35, 1);
      part(g, new THREE.SphereGeometry(0.14, 6, 5), mats.emberGlow(), 0.44, 0.1, 0.22, 0, 0, 0, false);
      addChimneySmoke(smokeAnchors, 0.44, 0.64, -0.1);
      fireAnchors.push(new THREE.Vector3(0.44, 0.14, 0.24));
      for (const [px, pz] of [[-0.3, -0.18], [-0.25, 0.34]] as const) {
        part(g, new THREE.CylinderGeometry(0.32, 0.34, 0.14, 10), mats.stone(), px, 0.07, pz);
        part(g, new THREE.CylinderGeometry(0.26, 0.26, 0.04, 10), mats.linen(), px, 0.14, pz, 0, 0, 0, false);
      }
      break;
    }

    case 'reedWorkshop': {
      addEarthPad(g, 1.0, 0.96);
      // Woven reed floor mat + inclined reed-mat weaving frame + bundle of cut reeds
      part(g, new THREE.BoxGeometry(0.95, 0.035, 0.85), mats.reedThatch(), -0.06, 0.02, 0.08);
      for (const sx of [-0.36, 0.24]) {
        part(g, new THREE.CylinderGeometry(0.032, 0.035, 0.72, 6), mats.woodDark(), sx, 0.36, -0.25);
      }
      part(g, new THREE.BoxGeometry(0.6, 0.46, 0.04), mats.wicker(), -0.06, 0.36, -0.25, -0.25);
      part(g, new THREE.CylinderGeometry(0.14, 0.14, 0.68, 8), mats.reedThatch(), 0.56, 0.14, 0.15, Math.PI / 2, 0.4);
      break;
    }

    case 'ochreWorkshop': {
      addEarthPad(g, 1.0, 0.95);
      const ochreMat = toonMaterial('#b84f36', { rim: 0.55, texture: 'stone' });
      part(g, new THREE.DodecahedronGeometry(0.32, 0), ochreMat, -0.42, 0.22, -0.24).scale.set(1.2, 0.9, 1.0);
      part(g, new THREE.DodecahedronGeometry(0.22, 0), ochreMat, -0.68, 0.14, 0.06);
      // Flat grinding stone dusted with red pigment + muller stone
      part(g, new THREE.BoxGeometry(0.68, 0.12, 0.54), mats.stoneWarm(), 0.18, 0.06, 0.06);
      part(g, new THREE.CylinderGeometry(0.22, 0.22, 0.02, 10), toonMaterial('#cc583c', { rim: 0.6 }), 0.18, 0.13, 0.06, 0, 0, 0, false);
      part(g, new THREE.SphereGeometry(0.1, 7, 5), mats.stone(), 0.22, 0.18, 0.08).scale.set(1.2, 0.65, 1.0);
      addClayVessel(g, 0.62, 0, 0.32, 0.78, 'bowl', '#c85038');
      break;
    }

    case 'charcoalPit': {
      // Conical earth-covered kiln mound with dark vent holes & smoke (v6/objects 19)
      addEarthPad(g, 1.05, 1.05);
      part(g, new THREE.ConeGeometry(0.92, 0.72, 12), mats.earthSoil(), 0, 0.36, 0);
      part(g, new THREE.CylinderGeometry(0.12, 0.16, 0.14, 8), mats.darkInterior(), 0, 0.72, 0);
      for (const a of [0.4, 2.3, 4.2]) {
        part(g, new THREE.BoxGeometry(0.14, 0.14, 0.1), mats.darkInterior(), Math.cos(a) * 0.68, 0.12, Math.sin(a) * 0.68, 0, -a + Math.PI / 2, 0);
      }
      addChimneySmoke(smokeAnchors, 0, 0.82, 0);
      break;
    }

    case 'clayPit': {
      // Irregular dug earth pit with rocky boulder mound rim & wicker clay baskets (v6/objects 16)
      addEarthPad(g, 1.12, 1.02);
      part(g, new THREE.CylinderGeometry(0.76, 0.82, 0.05, 11), toonMaterial('#8a5f49', { rim: 0.55 }), -0.06, 0.04, 0.04, 0, 0, 0, false);
      const rimMats = [mats.brick(), mats.earthSoil(), mats.stone()];
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const rx = 0.88 + (i % 3) * 0.08;
        const rz = 0.76 + ((i + 1) % 3) * 0.07;
        part(g, new THREE.DodecahedronGeometry(0.22 + (i % 2) * 0.06, 0), rimMats[i % 3], Math.cos(a) * rx, 0.12, Math.sin(a) * rz, i * 0.3, i, 0).scale.set(1.2, 0.65, 1.0);
      }
      addWovenBasket(g, 0.44, 0.06, 0.24, 0.18, 0.26, P.clay);
      addWovenBasket(g, 0.6, 0.05, -0.16, 0.15, 0.22, P.clay);
      break;
    }

    case 'stoneQuarry': {
      addEarthPad(g, 1.12, 1.02);
      part(g, new THREE.DodecahedronGeometry(0.58, 0), mats.stone(), -0.34, 0.42, -0.26).scale.set(1.2, 0.95, 1.0);
      part(g, new THREE.BoxGeometry(0.36, 0.22, 0.34), mats.stoneWarm(), 0.26, 0.11, 0.12);
      part(g, new THREE.BoxGeometry(0.32, 0.18, 0.3), mats.stone(), -0.08, 0.09, 0.38, 0, 0.25, 0);
      part(g, new THREE.BoxGeometry(0.28, 0.2, 0.26), mats.stoneDark(), 0.42, 0.1, -0.18, 0, -0.3, 0);
      break;
    }

    case 'woodYard': {
      addEarthPad(g, 1.05, 0.95);
      part(g, new THREE.CylinderGeometry(0.14, 0.2, 1.25, 8), mats.wood(), -0.22, 0.16, -0.22, Math.PI / 2, 0.55);
      for (let i = 0; i < 4; i++) {
        part(g, new THREE.CylinderGeometry(0.048, 0.052, 0.68, 6), i % 2 === 0 ? mats.woodWarm() : mats.woodDark(), 0.26 + (i % 2) * 0.14, 0.06 + Math.floor(i / 2) * 0.1, 0.24, Math.PI / 2, -0.25);
      }
      part(g, new THREE.CylinderGeometry(0.16, 0.18, 0.24, 8), mats.woodWarm(), -0.35, 0.12, 0.32);
      break;
    }

    case 'threshingFloor': {
      addEarthPad(g, 1.1, 1.02);
      // Elevated slatted drying table on 6 short stilts covered in golden grain (v6/objects 5)
      for (const sx of [-0.55, 0, 0.55]) {
        for (const sz of [-0.38, 0.38]) {
          addLogPost(g, sx, 0, sz, 0.34, 0.042);
        }
      }
      part(g, new THREE.BoxGeometry(1.36, 0.07, 0.96), mats.woodWarm(), 0, 0.35, 0);
      part(g, new THREE.BoxGeometry(1.22, 0.06, 0.82), mats.thatchGold(), 0, 0.4, 0);
      break;
    }

    // --- All 20 Expansion Craft Buildings (v9/structures.webp) ---
    case 'fishingShelter': {
      addOpenShedCanopy(g, 1.38, 1.0, 0.78, 0, mats.barkRoof(), true);
      part(g, new THREE.BoxGeometry(1.28, 0.55, 0.06), mats.wattle(), 0, 0.28, -0.4);
      addWorkBench(g, -0.18, 0, 0.12, 0.64, 0.32, 0.28, true);
      addWovenBasket(g, 0.44, 0, 0.18, 0.16, 0.24, '#8aa3b0');
      break;
    }
    case 'netMakingHut': {
      addEarthPad(g, 1.08, 0.96);
      addHideAFrameTent(g, 1.48, 1.24, 1.04, 0);
      // Slanted diagonal diamond fishing net stretched down front center!
      const netMat = toonMaterial('#c8b68c', { rim: 0.72, texture: 'wicker', transparent: true, opacity: 0.92, side: THREE.DoubleSide });
      part(g, new THREE.PlaneGeometry(0.76, 0.92), netMat, 0, 0.52, 0.25, -0.42);
      addWorkBench(g, 0, 0, 0.54, 0.78, 0.26, 0.22);
      addWovenBasket(g, -0.52, 0, 0.22, 0.15, 0.24, '#a2b086');
      break;
    }
    case 'fishDryingHut': {
      // Tall narrow A-frame rack hanging two rows of fish!
      addEarthPad(g, 0.95, 0.88);
      for (const sx of [-0.55, 0.55]) {
        addLogPost(g, sx, 0, -0.25, 1.32, 0.048);
        addLogPost(g, sx, 0, 0.25, 1.32, 0.048);
      }
      addReedGableRoof(g, 0.82, 1.35, 1.26, 0.32, mats.barkRoof());
      addHangingItems(g, 0, 1.18, 0, 0.92, 'fish', 5);
      addHangingItems(g, 0, 0.76, 0, 0.92, 'fish', 5);
      addWorkBench(g, 0, 0, 0.15, 0.82, 0.3, 0.22);
      break;
    }
    case 'shellfishHut': {
      addOpenShedCanopy(g, 1.44, 1.02, 0.8, 0, mats.reedThatch(), false);
      addWattleArc(g, 0.65, 0.44, 1.1 * Math.PI, 1.9 * Math.PI, 5);
      // Large stone washing trough filled with bluish water + white clam baskets
      part(g, new THREE.BoxGeometry(0.76, 0.3, 0.48), mats.stone(), -0.1, 0.15, 0.08);
      part(g, new THREE.BoxGeometry(0.64, 0.04, 0.36), toonMaterial('#689db2', { rim: 0.75 }), -0.1, 0.31, 0.08);
      addWovenBasket(g, 0.44, 0, 0.28, 0.16, 0.22, '#ebe4d2');
      addWovenBasket(g, -0.55, 0, 0.32, 0.14, 0.2, '#ebe4d2');
      break;
    }
    case 'nutCrackingHut': {
      addEarthPad(g, 1.04, 0.96);
      part(g, new THREE.SphereGeometry(0.95, 12, 8, Math.PI * 0.2, Math.PI * 1.6, 0, Math.PI * 0.56), mats.barkRoof(), 0, 0, -0.05).scale.set(1.06, 0.92, 0.95);
      part(g, new THREE.BoxGeometry(0.45, 0.28, 0.38), mats.stoneWarm(), 0, 0.14, 0.08);
      addWovenBasket(g, -0.44, 0, 0.22, 0.18, 0.26, '#9c6e44');
      addWovenBasket(g, 0.44, 0, 0.24, 0.16, 0.22, '#c89b5b');
      break;
    }
    case 'oilPressHut': {
      addOpenShedCanopy(g, 1.48, 1.08, 0.9, 0, mats.hideTan(), true);
      // Circular stone oil press basin + wooden press lever beam + oil jars
      part(g, new THREE.CylinderGeometry(0.32, 0.36, 0.24, 12), mats.stoneDark(), -0.12, 0.12, 0.06);
      part(g, new THREE.CylinderGeometry(0.24, 0.24, 0.2, 10), mats.stoneWarm(), -0.12, 0.32, 0.06);
      part(g, new THREE.CylinderGeometry(0.045, 0.045, 1.05, 6), mats.wood(), -0.25, 0.56, 0.06, 0, 0, Math.PI / 2 - 0.18);
      addClayVessel(g, 0.42, 0, 0.18, 1.05, 'amphora');
      addClayVessel(g, 0.58, 0, -0.06, 0.9, 'jar');
      break;
    }
    case 'doughHut': {
      addEarthPad(g, 1.08, 0.96);
      part(g, new THREE.BoxGeometry(1.36, 0.58, 0.12), mats.clay(), 0, 0.29, -0.42);
      part(g, new THREE.BoxGeometry(0.12, 0.58, 0.9), mats.clay(), -0.62, 0.29, 0);
      addOpenShedCanopy(g, 1.48, 1.05, 0.78, 0, mats.earthMound(), true);
      addWorkBench(g, 0.04, 0, 0.16, 0.82, 0.42, 0.28, true);
      for (const lx of [-0.18, 0.06, 0.26]) {
        part(g, new THREE.SphereGeometry(0.095, 7, 5), mats.hideCream(), lx, 0.34, 0.16).scale.set(1.2, 0.6, 1.0);
      }
      addClayVessel(g, -0.52, 0, 0.35, 0.8, 'jar');
      break;
    }
    case 'brewingHut': {
      addEarthPad(g, 1.08, 0.96);
      addHideAFrameTent(g, 1.54, 1.15, 0.96, 0);
      for (const [bx, bz, s] of [[-0.25, 0.08, 1.25], [0.12, 0.04, 1.35], [0.46, 0.15, 1.1]] as const) {
        addClayVessel(g, bx, 0, bz, s, 'amphora');
      }
      part(g, new THREE.CylinderGeometry(0.24, 0.22, 0.26, 10), mats.woodWarm(), -0.56, 0.13, 0.24);
      break;
    }
    case 'milkingHut': {
      addOpenShedCanopy(g, 1.45, 1.05, 0.82, 0, mats.barkRoof(), true);
      // Wooden milking stanchion fence inside
      part(g, new THREE.BoxGeometry(0.95, 0.06, 0.06), mats.woodDark(), 0.1, 0.42, 0.04);
      part(g, new THREE.BoxGeometry(0.95, 0.06, 0.06), mats.woodDark(), 0.1, 0.22, 0.04);
      part(g, new THREE.CylinderGeometry(0.1, 0.11, 0.18, 8), mats.woodPale(), -0.15, 0.09, 0.32);
      addWovenBasket(g, 0.26, 0, 0.34, 0.12, 0.2, '#f5efe2');
      break;
    }
    case 'cheeseHut': {
      addOpenShedCanopy(g, 1.44, 1.02, 0.84, 0, mats.leaf(), true);
      part(g, new THREE.BoxGeometry(1.22, 0.42, 0.18), mats.stone(), 0, 0.21, -0.34);
      // Hanging white whey draining cloth sack + stone cheese press + pale cheese wheels
      part(g, new THREE.SphereGeometry(0.14, 7, 6), mats.linen(), -0.32, 0.54, 0.06).scale.set(0.85, 1.35, 0.85);
      addWorkBench(g, 0.22, 0, 0.14, 0.58, 0.36, 0.28, false);
      for (const cx of [0.1, 0.32]) {
        part(g, new THREE.CylinderGeometry(0.1, 0.1, 0.06, 8), mats.linen(), cx, 0.34, 0.14);
      }
      break;
    }
    case 'salveHut': {
      addOpenShedCanopy(g, 1.38, 1.0, 0.78, 0, mats.earthMound(), false);
      part(g, new THREE.BoxGeometry(1.22, 0.56, 0.1), mats.clay(), 0, 0.28, -0.4);
      addWorkBench(g, 0.05, 0, 0.2, 0.74, 0.34, 0.26);
      addClayVessel(g, -0.2, 0.29, 0.2, 0.8, 'bowl', '#6ea055');
      addHangingItems(g, 0, 0.72, -0.1, 0.65, 'herbs', 4);
      break;
    }
    case 'sandalHut': {
      addOpenShedCanopy(g, 1.44, 1.0, 0.82, 0, mats.hideTan(), true);
      addWorkBench(g, 0.05, 0, 0.12, 0.78, 0.34, 0.24);
      addHangingItems(g, 0, 0.78, 0.24, 0.72, 'sandals', 4);
      addGrainSheaf(g, -0.52, 0, 0.15, 0.9);
      break;
    }
    case 'bowlHut': {
      addOpenShedCanopy(g, 1.46, 1.02, 0.78, 0, mats.barkDark(), true);
      // Hollowed giant log carving trough + finished wooden bowls
      part(g, new THREE.CylinderGeometry(0.24, 0.26, 0.82, 9), mats.woodWarm(), 0.04, 0.22, 0.06, 0, 0, Math.PI / 2);
      addClayVessel(g, -0.44, 0, 0.3, 0.72, 'bowl');
      addClayVessel(g, 0.44, 0, 0.28, 0.72, 'bowl');
      break;
    }
    case 'axeHut': {
      addOpenShedCanopy(g, 1.42, 0.98, 0.8, 0, mats.hideTan(), true);
      addWorkBench(g, -0.2, 0, 0.08, 0.62, 0.34, 0.26, true);
      addHangingItems(g, 0.1, 0.78, -0.15, 0.72, 'axes', 4);
      part(g, new THREE.CylinderGeometry(0.18, 0.2, 0.26, 8), mats.woodDark(), 0.44, 0.13, 0.22);
      break;
    }
    case 'bambooPipeHut': {
      addOpenShedCanopy(g, 1.48, 1.0, 0.8, 0, mats.reedThatch(), true);
      // Long green bamboo stalks resting across splitting trestle
      for (const sx of [-0.4, 0.4]) {
        part(g, new THREE.BoxGeometry(0.1, 0.34, 0.42), mats.woodDark(), sx, 0.17, 0.12);
      }
      for (let i = 0; i < 4; i++) {
        part(g, new THREE.CylinderGeometry(0.036, 0.04, 1.18, 7), mats.bamboo(), 0, 0.38 + (i % 2) * 0.05, 0.04 + i * 0.06, 0, 0.05, Math.PI / 2);
      }
      break;
    }
    case 'barkContainerHut': {
      addOpenShedCanopy(g, 1.44, 1.0, 0.8, 0, mats.hideCream(), true);
      part(g, new THREE.BoxGeometry(1.24, 0.56, 0.06), mats.wattle(), 0, 0.28, -0.4);
      addWorkBench(g, 0, 0, 0.1, 0.78, 0.36, 0.26);
      for (const sx of [-0.24, 0.2]) {
        part(g, new THREE.CylinderGeometry(0.12, 0.13, 0.24, 8), mats.barkRoof(), sx, 0.4, 0.1);
      }
      break;
    }
    case 'brickDryingHut': {
      // Low adobe enclosure + thatch lean-to + checkerboard sun-drying mud bricks!
      addEarthPad(g, 1.25, 1.08);
      addOpenShedCanopy(g, 1.28, 0.72, 0.7, 0, mats.reedThatch(), true);
      part(g, new THREE.BoxGeometry(1.52, 0.22, 0.12), mats.clay(), 0, 0.11, -0.52);
      for (let r = 0; r < 2; r++) {
        for (let c = 0; c < 4; c++) {
          part(g, new THREE.BoxGeometry(0.22, 0.075, 0.16), mats.brick(), -0.45 + c * 0.3, 0.04, 0.32 + r * 0.24);
        }
      }
      break;
    }
    case 'daubHut': {
      addEarthPad(g, 1.22, 1.05);
      addHideAFrameTent(g, 1.12, 0.92, 0.85, 0);
      // Circular stone-rimmed mud & straw mixing basin in front
      part(g, new THREE.TorusGeometry(0.46, 0.08, 6, 14), mats.stone(), 0.16, 0.08, 0.34, Math.PI / 2);
      part(g, new THREE.CylinderGeometry(0.42, 0.42, 0.06, 12), mats.earthSoil(), 0.16, 0.06, 0.34, 0, 0, 0, false);
      addGrainSheaf(g, -0.62, 0, 0.32, 0.95);
      break;
    }
    case 'packFrameHut': {
      addOpenShedCanopy(g, 1.48, 1.0, 0.86, 0, mats.barkRoof(), true);
      for (const px of [-0.36, 0, 0.36]) {
        part(g, new THREE.CylinderGeometry(0.02, 0.02, 0.48, 5), mats.woodWarm(), px - 0.08, 0.44, 0.08, -0.15, 0, -0.2);
        part(g, new THREE.CylinderGeometry(0.02, 0.02, 0.48, 5), mats.woodWarm(), px + 0.08, 0.44, 0.08, -0.15, 0, 0.2);
      }
      addWorkBench(g, 0, 0, 0.32, 0.82, 0.28, 0.22);
      break;
    }
    case 'ferryShelter': {
      addOpenShedCanopy(g, 1.45, 1.0, 0.84, 0, mats.reedThatch(), false);
      for (const sz of [-0.24, 0.24]) {
        part(g, new THREE.BoxGeometry(0.95, 0.07, 0.24), mats.woodWarm(), 0, 0.24, sz);
        part(g, new THREE.CylinderGeometry(0.04, 0.04, 0.22, 6), mats.woodDark(), -0.35, 0.11, sz);
        part(g, new THREE.CylinderGeometry(0.04, 0.04, 0.22, 6), mats.woodDark(), 0.35, 0.11, sz);
      }
      break;
    }

    // --- Open-Air Ancient Props & Facilities (props-life + v6/objects) ---
    case 'fire': {
      addHearthPit(g, 0, 0, 0, 0.34, false, fireAnchors);
      addChimneySmoke(smokeAnchors, 0, 0.45, 0);
      break;
    }
    case 'earthOven': {
      addEarthPad(g, 0.72, 0.72);
      part(g, new THREE.SphereGeometry(0.46, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.56), mats.clay(), 0, 0, 0).scale.set(1.06, 1.05, 0.96);
      part(g, new THREE.BoxGeometry(0.24, 0.22, 0.16), mats.darkInterior(), 0, 0.11, 0.38, 0, 0, 0, false);
      part(g, new THREE.SphereGeometry(0.11, 6, 5), mats.emberGlow(), 0, 0.09, 0.34, 0, 0, 0, false);
      addChimneySmoke(smokeAnchors, 0, 0.56, 0);
      fireAnchors.push(new THREE.Vector3(0, 0.14, 0.36));
      break;
    }
    case 'pottery': {
      part(g, new THREE.CylinderGeometry(0.56, 0.62, 0.1, 9), mats.stoneWarm(), 0, 0.05, 0);
      addClayVessel(g, -0.18, 0.1, 0.06, 1.05, 'amphora');
      addClayVessel(g, 0.18, 0.1, -0.06, 0.85, 'jar');
      addClayVessel(g, 0.16, 0.1, 0.22, 0.72, 'bowl');
      break;
    }
    case 'grindingStone': {
      part(g, new THREE.DodecahedronGeometry(0.38, 0), mats.stoneDark(), 0, 0.12, 0).scale.set(1.25, 0.55, 1.1);
      part(g, new THREE.CylinderGeometry(0.22, 0.24, 0.11, 10), mats.stoneWarm(), 0, 0.25, 0);
      part(g, new THREE.CylinderGeometry(0.025, 0.025, 0.26, 5), mats.wood(), 0.1, 0.38, 0, 0, 0, -0.16);
      addWovenBasket(g, -0.36, 0, 0.18, 0.13, 0.2, P.thatchGold);
      break;
    }
    case 'mortar': {
      part(g, new THREE.CylinderGeometry(0.18, 0.21, 0.38, 9), mats.wood(), 0, 0.19, 0);
      part(g, new THREE.CylinderGeometry(0.036, 0.044, 0.44, 6), mats.woodWarm(), 0.1, 0.36, 0.08, 0, 0, -0.38);
      break;
    }
    case 'baskets': {
      addWovenBasket(g, 0, 0, 0, 0.24, 0.28, null);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        part(g, new THREE.CylinderGeometry(0.012, 0.012, 0.28, 4), mats.wicker(), Math.cos(a) * 0.2, 0.35, Math.sin(a) * 0.2);
      }
      part(g, new THREE.CylinderGeometry(0.09, 0.09, 0.58, 7), mats.reedThatch(), 0.34, 0.09, 0.16, Math.PI / 2, 0.5);
      break;
    }
    case 'smokingRack': {
      addCrossedRidgePoles(g, -0.36, 0.38, 0, 0.78, 0.036);
      addCrossedRidgePoles(g, 0.36, 0.38, 0, 0.78, 0.036);
      part(g, new THREE.CylinderGeometry(0.03, 0.03, 0.84, 5), mats.wood(), 0, 0.74, 0, Math.PI / 2);
      addHangingItems(g, 0, 0.72, 0, 0.62, 'fish', 4, Math.PI / 2);
      addHearthPit(g, 0, 0, 0, 0.24, false, fireAnchors);
      break;
    }
    case 'drying': {
      addCrossedRidgePoles(g, -0.4, 0.34, 0, 0.76, 0.036);
      addCrossedRidgePoles(g, 0.4, 0.34, 0, 0.76, 0.036);
      part(g, new THREE.CylinderGeometry(0.03, 0.03, 0.92, 5), mats.wood(), 0, 0.72, 0, Math.PI / 2);
      addHangingItems(g, 0, 0.7, 0, 0.68, 'herbs', 4, Math.PI / 2);
      break;
    }
    case 'groundLoom': {
      part(g, new THREE.BoxGeometry(0.76, 0.04, 0.64), mats.wood(), 0, 0.04, 0);
      part(g, new THREE.BoxGeometry(0.62, 0.03, 0.58), mats.linen(), 0, 0.065, 0);
      part(g, new THREE.BoxGeometry(0.62, 0.032, 0.12), toonMaterial(P.madder, { rim: 0.7 }), 0, 0.068, 0);
      break;
    }
    case 'ropeFrame': {
      addCrossedRidgePoles(g, -0.35, 0.34, 0, 0.74, 0.035);
      addCrossedRidgePoles(g, 0.35, 0.34, 0, 0.74, 0.035);
      part(g, new THREE.CylinderGeometry(0.045, 0.045, 0.82, 7), mats.reedThatch(), 0, 0.66, 0, Math.PI / 2);
      for (const sx of [-0.18, 0.18]) {
        part(g, new THREE.TorusGeometry(0.14, 0.045, 6, 12), mats.rope(), sx, 0.06, 0.22, Math.PI / 2);
      }
      break;
    }
    case 'toolRack': {
      addCrossedRidgePoles(g, -0.36, 0.34, 0, 0.76, 0.034);
      addCrossedRidgePoles(g, 0.36, 0.34, 0, 0.76, 0.034);
      part(g, new THREE.CylinderGeometry(0.028, 0.028, 0.84, 5), mats.wood(), 0, 0.72, 0, Math.PI / 2);
      addHangingItems(g, 0, 0.7, 0, 0.62, 'axes', 3, Math.PI / 2);
      break;
    }
    case 'scrapingBeam': {
      addLogPost(g, -0.3, 0, 0, 0.56, 0.042);
      addLogPost(g, 0.3, 0, 0, 0.56, 0.042);
      part(g, new THREE.CylinderGeometry(0.045, 0.045, 0.76, 6), mats.woodWarm(), 0, 0.54, 0, 0, 0, Math.PI / 2);
      part(g, new THREE.BoxGeometry(0.44, 0.28, 0.04), mats.hideCream(), 0, 0.42, 0.02);
      break;
    }
    case 'laundry': {
      part(g, new THREE.BoxGeometry(0.86, 0.14, 0.54), mats.stone(), 0, 0.07, 0);
      part(g, new THREE.BoxGeometry(0.38, 0.04, 0.28), mats.linen(), -0.1, 0.15, 0.04);
      addWovenBasket(g, 0.54, 0, 0.18, 0.15, 0.22, '#e8dcc0');
      break;
    }
    case 'clothesline': {
      addLogPost(g, -0.52, 0, 0, 0.86, 0.038);
      addLogPost(g, 0.52, 0, 0, 0.86, 0.038);
      part(g, new THREE.CylinderGeometry(0.015, 0.015, 1.06, 5), mats.rope(), 0, 0.78, 0, 0, 0, Math.PI / 2);
      addHangingItems(g, 0, 0.76, 0, 0.72, 'cloth', 3);
      break;
    }
    case 'storyCircle': {
      const r = 0.78;
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        if (i % 2 === 0) {
          part(g, new THREE.CylinderGeometry(0.11, 0.12, 0.38, 6), mats.woodWarm(), Math.cos(a) * r, 0.14, Math.sin(a) * r, Math.PI / 2, -a + Math.PI / 2, 0);
        } else {
          part(g, new THREE.DodecahedronGeometry(0.18, 0), mats.stone(), Math.cos(a) * r, 0.12, Math.sin(a) * r).scale.set(1.2, 0.7, 1.1);
        }
      }
      break;
    }
    case 'ritualPole': {
      addStoneRingBase(g, 0.34, 0.34, 6, 99, 0.09);
      part(g, new THREE.CylinderGeometry(0.13, 0.16, 1.48, 8), mats.woodDark(), 0, 0.74, 0);
      part(g, new THREE.CylinderGeometry(0.038, 0.038, 0.92, 6), mats.woodWarm(), 0, 1.12, 0, 0, 0, Math.PI / 2);
      for (const sx of [-0.36, -0.22, 0.22, 0.36]) {
        part(g, new THREE.BoxGeometry(0.09, 0.24, 0.025), sx < 0 ? toonMaterial(P.madder, { rim: 0.7 }) : toonMaterial(P.indigo, { rim: 0.7 }), sx, 0.94, 0.02);
      }
      part(g, new THREE.SphereGeometry(0.16, 8, 6), mats.wood(), 0, 1.48, 0).scale.set(1, 1.25, 0.9);
      break;
    }
    case 'restMat': {
      // Leaned shade tree over woven reed floor mat & water jar (v6/objects 2)
      part(g, new THREE.CylinderGeometry(0.08, 0.13, 0.95, 7), mats.woodDark(), -0.45, 0.45, -0.2, 0.15, 0, -0.42);
      part(g, new THREE.DodecahedronGeometry(0.55, 1), mats.leafLight(), 0.05, 0.92, -0.1).scale.set(1.25, 0.65, 1.05);
      part(g, new THREE.BoxGeometry(0.76, 0.03, 0.66), mats.reedThatch(), 0.1, 0.02, 0.14);
      addClayVessel(g, 0.48, 0, 0.34, 0.95, 'jar');
      break;
    }
    case 'beeTree': {
      // Gnarled ancient hollow trunk with flared roots, forked side boughs, bark-framed warm ember/honey cavity & leafy twig (v6/objects)
      addEarthPad(g, 0.72, 0.65);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 + 0.3;
        part(g, new THREE.CylinderGeometry(0.06, 0.12, 0.42, 6), mats.woodDark(), Math.cos(a) * 0.28, 0.14, Math.sin(a) * 0.26, Math.sin(a) * 0.65, 0, -Math.cos(a) * 0.65);
      }
      part(g, new THREE.CylinderGeometry(0.22, 0.32, 1.08, 8), mats.woodDark(), 0, 0.54, -0.02);
      // Protruding left/right forked branch stubs
      part(g, new THREE.CylinderGeometry(0.055, 0.095, 0.48, 6), mats.woodDark(), -0.26, 0.88, -0.02, 0, 0, 0.72);
      part(g, new THREE.CylinderGeometry(0.06, 0.1, 0.54, 6), mats.woodDark(), 0.28, 0.94, 0, 0, 0, -0.64);
      // Bark hollow jambs framing the recessed golden glowing hive cavity (no z-fighting!)
      part(g, new THREE.CylinderGeometry(0.055, 0.075, 0.44, 6), mats.wood(), -0.14, 0.48, 0.24);
      part(g, new THREE.CylinderGeometry(0.055, 0.075, 0.44, 6), mats.wood(), 0.14, 0.48, 0.24);
      part(g, new THREE.CylinderGeometry(0.16, 0.16, 0.09, 8), mats.woodDark(), 0, 0.48, 0.18, Math.PI / 2, 0, 0);
      part(g, new THREE.DodecahedronGeometry(0.11, 0), toonMaterial('#eba934', { rim: 0.95 }), 0, 0.5, 0.25).scale.set(0.88, 1.25, 0.75);
      // Leafy twig accents sprouting from top & right branch
      part(g, new THREE.DodecahedronGeometry(0.22, 0), mats.leafLight(), 0.36, 1.18, 0.04).scale.set(1.2, 0.75, 1.1);
      part(g, new THREE.DodecahedronGeometry(0.16, 0), mats.leaf(), -0.22, 1.14, -0.04).scale.set(1.1, 0.75, 1.1);
      break;
    }
    default: {
      return null;
    }
  }
  return mergeGroupByMaterial(g, e.id);
}
