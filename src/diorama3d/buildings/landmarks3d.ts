import * as THREE from 'three';
import {
  addAncientDoorway,
  addClayVessel,
  addCrossedRidgePoles,
  addEarthMound,
  addEarthPad,
  addGrainSheaf,
  addHearthPit,
  addLadder,
  addLogPost,
  addRatGuardPiling,
  addReedGableRoof,
  addSteppedBarkGable,
  addStoneRingBase,
  addWattleArc,
  addWovenBasket,
  mats,
  mergeGroupByMaterial,
  P,
  part,
} from './buildingHelpers.ts';
import { toonMaterial } from '../toonMaterials.ts';

export function buildLandmark3D(designId: string, fireAnchors: THREE.Vector3[]): THREE.Group {
  const g = new THREE.Group();

  switch (designId) {
    case 'council-original': {
      // Towering A-frame bark-shingle conical lodge with giant crossed logs, inner carved totem & hearth (v11/landmarks 0)
      addEarthPad(g, 1.85, 1.75);
      addStoneRingBase(g, 1.78, 1.65, 16, 101, 0.11);
      addSteppedBarkGable(g, 3.1, 2.75, 0.02, 2.15, mats.barkRoof());
      addCrossedRidgePoles(g, 1.38, 1.48, 0, 2.55, 0.085, mats.woodDark());
      addCrossedRidgePoles(g, -1.38, 1.48, 0, 2.55, 0.085, mats.woodDark());
      // Open front interior with carved wooden totem pillar + council stump seats + fire pit
      part(g, new THREE.CylinderGeometry(0.18, 0.22, 1.95, 9), mats.woodWarm(), 0, 0.98, -0.35);
      part(g, new THREE.TorusGeometry(0.21, 0.032, 6, 12), mats.rope(), 0, 1.35, -0.35, Math.PI / 2);
      part(g, new THREE.BoxGeometry(1.9, 1.15, 1.45), mats.darkInterior(), 0, 0.58, -0.45, 0, 0, 0, false);
      for (let i = 0; i < 6; i++) {
        const a = Math.PI + (i / 5 - 0.5) * Math.PI * 1.15;
        part(g, new THREE.CylinderGeometry(0.13, 0.15, 0.26, 7), mats.woodWarm(), Math.cos(a) * 0.9, 0.13, Math.sin(a) * 0.72);
      }
      addHearthPit(g, 0, 0, 0.55, 0.34, false, fireAnchors);
      break;
    }

    case 'granary-original': {
      // Grand 2-bay raised woven-wicker granary on 6 rat-guard pilings + ramp + baskets (v11/landmarks 1)
      addEarthPad(g, 1.95, 1.55);
      const stiltH = 0.85;
      for (const sx of [-1.25, 0, 1.25]) {
        for (const sz of [-0.68, 0.68]) {
          addRatGuardPiling(g, sx, sz, stiltH, 0.075);
        }
      }
      part(g, new THREE.BoxGeometry(3.05, 0.11, 1.72), mats.woodWarm(), 0, stiltH, 0);
      // Center + wing woven bays + forked corner posts
      part(g, new THREE.BoxGeometry(2.65, 0.78, 1.34), mats.wicker(), 0, stiltH + 0.42, -0.05);
      for (const sx of [-1.34, -0.44, 0.44, 1.34]) {
        addLogPost(g, sx, stiltH, 0.68, 0.92, 0.068);
        addLogPost(g, sx, stiltH, -0.68, 0.92, 0.068);
      }
      addReedGableRoof(g, 1.95, 3.25, stiltH + 0.88, 0.72, mats.thatchDark());
      // Grain baskets on deck and under deck + sloped plank ramp
      addWovenBasket(g, -0.65, stiltH + 0.06, 0.45, 0.22, 0.34, P.thatchGold);
      addWovenBasket(g, 0.15, stiltH + 0.06, 0.48, 0.24, 0.38, P.ochre);
      addWovenBasket(g, 0.52, 0, 0.32, 0.22, 0.32, P.thatchGold);
      addWovenBasket(g, -0.48, 0, -0.1, 0.2, 0.28, P.thatch);
      addLadder(g, 0.68, 0, 0.96, 1.05, 0.4, 0.54);
      break;
    }

    case 'ritual-original': {
      // Three sacred spiral-carved tall trunks bound with rope & vines over stepped stone altar (v11/landmarks 2)
      addEarthPad(g, 1.9, 1.9);
      const specs = [
        { x: 0, z: -0.58, r: 0.22, h: 2.75 },
        { x: -0.92, z: -0.18, r: 0.16, h: 2.05 },
        { x: 0.92, z: -0.18, r: 0.16, h: 2.05 },
      ];
      for (const s of specs) {
        part(g, new THREE.CylinderGeometry(s.r * 0.76, s.r * 1.18, s.h, 9), mats.woodDark(), s.x, s.h * 0.5, s.z);
        for (const rh of [0.45, 0.72]) {
          part(g, new THREE.TorusGeometry(s.r * 1.05, 0.032, 5, 12), mats.rope(), s.x, s.h * rh, s.z, Math.PI / 2);
        }
        part(g, new THREE.DodecahedronGeometry(s.r * 3.1, 1), mats.leaf(), s.x, s.h + 0.15, s.z).scale.set(1.25, 0.55, 1.15);
      }
      // Stepped stone altar mound + standing spiral stone tablet + circle of stone seats
      part(g, new THREE.CylinderGeometry(1.12, 1.34, 0.2, 10), mats.stone(), 0, 0.1, 0.04);
      part(g, new THREE.CylinderGeometry(0.75, 0.92, 0.22, 10), mats.stoneWarm(), 0, 0.3, -0.02);
      part(g, new THREE.BoxGeometry(0.46, 0.72, 0.18), mats.stone(), 0, 0.72, -0.14);
      for (let i = 0; i < 6; i++) {
        const a = Math.PI * 0.12 + (i / 5) * Math.PI * 0.76;
        part(g, new THREE.CylinderGeometry(0.18, 0.2, 0.14, 7), mats.stoneWarm(), Math.cos(a) * 1.12, 0.07, Math.sin(a) * 0.95 + 0.25);
      }
      break;
    }

    case 'reed-hall': {
      // Dual-wing open reed-thatch gable pavilion + draped hide curtains + stump ring (v12/landmarks 0)
      addEarthPad(g, 1.75, 1.55);
      addStoneRingBase(g, 1.68, 1.48, 14, 11);
      addWattleArc(g, 1.38, 0.56, 0.25 * Math.PI, 2.05 * Math.PI, 12);
      addReedGableRoof(g, 2.6, 2.7, 0.68, 0.78, mats.reedThatch());
      for (const sx of [-1.05, 0, 1.05]) {
        for (const sz of [-0.95, 0.95]) {
          addLogPost(g, sx, 0, sz, 0.76, 0.058);
        }
      }
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        part(g, new THREE.CylinderGeometry(0.12, 0.14, 0.22, 7), mats.woodWarm(), Math.cos(a) * 0.65, 0.11, Math.sin(a) * 0.52);
      }
      addHearthPit(g, 0, 0, 0.08, 0.24, false, fireAnchors);
      break;
    }

    case 'round-house': {
      // Circular conical bark-shingle pavilion over low woven wicker wall + open hide entry (v12/landmarks 1)
      addEarthPad(g, 1.72, 1.72);
      addStoneRingBase(g, 1.62, 1.62, 14, 12);
      addWattleArc(g, 1.34, 0.54, 0.34 * Math.PI, 1.98 * Math.PI, 12);
      part(g, new THREE.ConeGeometry(1.66, 0.56, 14), mats.barkRoof(), 0, 0.8, 0);
      part(g, new THREE.ConeGeometry(1.24, 0.62, 14), mats.barkDark(), 0, 1.15, 0);
      addCrossedRidgePoles(g, 0, 0.35, 1.25, 1.58, 0.045);
      addHearthPit(g, 0, 0, 0.15, 0.28, false, fireAnchors);
      break;
    }

    case 'hide-canopy': {
      // Tall center-mast cream hide marquee tent over low wattle half-wall + mats & hearth (v12/landmarks 2)
      addEarthPad(g, 1.78, 1.62);
      addStoneRingBase(g, 1.7, 1.55, 14, 13);
      addWattleArc(g, 1.38, 0.44, 0.3 * Math.PI, 2.0 * Math.PI, 12);
      part(g, new THREE.CylinderGeometry(0.08, 0.1, 1.95, 7), mats.woodDark(), 0, 0.98, -0.15);
      part(g, new THREE.ConeGeometry(1.75, 1.12, 6), mats.hideCream(), 0, 1.24, -0.05);
      part(g, new THREE.ConeGeometry(1.1, 0.65, 6), mats.hideTan(), 0, 1.48, -0.05);
      addHearthPit(g, 0, 0, 0.26, 0.3, false, fireAnchors);
      break;
    }

    case 'stone-court': {
      // Circular tiered dry-stone amphitheater ring + reed cushions + small shade canopy (v12/landmarks 3)
      addEarthPad(g, 1.8, 1.8);
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        if (Math.sin(a) > 0.78 && Math.abs(Math.cos(a)) < 0.42) continue;
        part(g, new THREE.BoxGeometry(0.46, 0.34, 0.28), i % 2 === 0 ? mats.stone() : mats.stoneWarm(), Math.cos(a) * 1.45, 0.17, Math.sin(a) * 1.45, 0, -a + Math.PI / 2, 0);
        if (i % 3 !== 0) {
          part(g, new THREE.BoxGeometry(0.38, 0.08, 0.24), mats.reedThatch(), Math.cos(a) * 1.18, 0.12, Math.sin(a) * 1.18, 0, -a + Math.PI / 2, 0);
        }
      }
      for (const sx of [-0.62, 0.62]) {
        addLogPost(g, sx, 0.28, -1.35, 0.78, 0.045);
      }
      part(g, new THREE.BoxGeometry(1.48, 0.05, 0.82), mats.hideCream(), 0, 1.05, -1.25, 0.18);
      break;
    }

    case 'branch-arbor': {
      // Open braided curved-bough pavilion with visible interior log seats, vine clusters along arches & cream apex hide canopy (v12/landmarks 4)
      addEarthPad(g, 1.72, 1.65);
      part(g, new THREE.CylinderGeometry(1.42, 1.48, 0.05, 16), mats.earthMound(), 0, 0.025, 0);
      addStoneRingBase(g, 1.56, 1.5, 12, 15);
      addWattleArc(g, 1.32, 0.56, 0.36 * Math.PI, 1.94 * Math.PI, 10);
      // Open braided wooden ribs arching up over the interior without closing off the front archway
      for (const rz of [0.52, -0.34]) {
        part(g, new THREE.TorusGeometry(1.24, 0.072, 6, 16, Math.PI), mats.woodDark(), 0, 0.04, rz);
      }
      for (const ry of [Math.PI * 0.35, Math.PI * 0.65]) {
        part(g, new THREE.TorusGeometry(1.28, 0.058, 6, 16, Math.PI), mats.woodWarm(), 0, 0.04, 0, 0, ry, 0);
      }
      // Patchy leafy vine clusters draped over sides and rear crown (keeping front arch open to view log seats)
      for (const [lx, ly, lz, sc] of [
        [-1.08, 0.72, 0.18, 0.42],
        [1.08, 0.72, 0.18, 0.42],
        [-0.95, 1.04, -0.35, 0.44],
        [0.95, 1.04, -0.35, 0.44],
        [-0.48, 1.24, -0.62, 0.46],
        [0.48, 1.24, -0.62, 0.46],
        [0, 1.32, -0.45, 0.48],
      ] as const) {
        part(g, new THREE.DodecahedronGeometry(sc, 0), mats.leafLight(), lx, ly, lz).scale.set(1.18, 0.72, 1.12);
      }
      // Distinct draped cream hide apex canopy
      part(g, new THREE.BoxGeometry(0.95, 0.06, 0.72), mats.hideCream(), 0.05, 1.38, -0.08, 0.1, 0.12, -0.14);
      part(g, new THREE.BoxGeometry(0.55, 0.05, 0.42), mats.hideTan(), -0.38, 1.28, 0.06, 0.12, 0, 0.42);
      for (const [cx, cz] of [[-0.46, 0.12], [0, -0.28], [0.46, 0.12]] as const) {
        part(g, new THREE.CylinderGeometry(0.15, 0.17, 0.3, 8), mats.woodWarm(), cx, 0.15, cz);
      }
      break;
    }

    case 'basket-store': {
      // Stilt reed-thatch shed on flat stone padstones holding THREE huge bulging woven grain baskets (v12/landmarks 5)
      addEarthPad(g, 1.75, 1.35);
      const stiltH = 0.38;
      for (const sx of [-1.15, -0.38, 0.38, 1.15]) {
        for (const sz of [-0.58, 0.58]) {
          part(g, new THREE.CylinderGeometry(0.13, 0.16, 0.1, 8), mats.stone(), sx, 0.05, sz);
          addLogPost(g, sx, 0.08, sz, stiltH, 0.048);
        }
      }
      part(g, new THREE.BoxGeometry(2.65, 0.09, 1.48), mats.woodWarm(), 0, stiltH + 0.06, 0);
      part(g, new THREE.BoxGeometry(2.45, 0.72, 0.08), mats.wicker(), 0, stiltH + 0.44, -0.62);
      for (const sx of [-0.75, 0, 0.75]) {
        addWovenBasket(g, sx, stiltH + 0.1, 0.04, 0.3, 0.58, P.thatchGold);
      }
      addReedGableRoof(g, 1.65, 2.85, stiltH + 0.85, 0.56, mats.reedThatch());
      break;
    }

    case 'clay-silos': {
      // Trio of bulbous ochre-terracotta clay silo domes capped with conical straw rain hats (v12/landmarks 6)
      addEarthPad(g, 1.78, 1.55);
      const specs = [
        { x: 0, z: -0.25, r: 0.62, h: 1.35 },
        { x: -0.95, z: 0.12, r: 0.44, h: 0.96 },
        { x: 0.95, z: 0.12, r: 0.44, h: 0.96 },
      ];
      for (const s of specs) {
        part(g, new THREE.SphereGeometry(s.r, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.65), mats.clay(), s.x, 0, s.z).scale.set(1, s.h / s.r, 1);
        part(g, new THREE.ConeGeometry(s.r * 0.78, s.r * 0.58, 10), mats.thatchGold(), s.x, s.h + s.r * 0.18, s.z);
      }
      addAncientDoorway(g, 0, 0, 0.38, 0.48, 0.56, 0, false);
      part(g, new THREE.BoxGeometry(0.95, 0.03, 0.72), mats.thatchGold(), 0, 0.02, 0.82);
      addWovenBasket(g, -0.56, 0, 0.76, 0.18, 0.28, P.thatchGold);
      break;
    }

    case 'reed-barn': {
      // Asymmetric steep reed-thatch open barn stuffed with giant baskets + maize drying rack (v12/landmarks 7)
      addEarthPad(g, 1.78, 1.48);
      addWattleArc(g, 1.35, 0.6, 0.9 * Math.PI, 2.1 * Math.PI, 8);
      for (const sx of [-1.2, 0, 1.2]) {
        addLogPost(g, sx, 0, 0.65, 0.92, 0.055);
        addLogPost(g, sx, 0, -0.65, 1.32, 0.058);
      }
      addReedGableRoof(g, 1.72, 2.88, 1.05, 0.64, mats.reedThatch());
      for (const sx of [-0.68, 0, 0.68]) {
        addWovenBasket(g, sx, 0, 0.08, 0.24, 0.44, P.thatchGold);
      }
      addCrossedRidgePoles(g, 0.82, 0.35, 0, 0.62, 0.035);
      addGrainSheaf(g, 1.05, 0, 0.62, 0.95, 0.25);
      break;
    }

    case 'root-vault': {
      // Sloped grassy turf mound framed by battered dry-stone cheeks & timber doorway + baskets (v12/landmarks 8)
      addEarthPad(g, 1.75, 1.55);
      addEarthMound(g, 1.58, 1.15, 1.35, true);
      for (const sx of [-0.62, 0.62]) {
        part(g, new THREE.BoxGeometry(0.48, 0.66, 0.56), mats.stone(), sx, 0.32, 0.88, 0, sx * 0.25, sx * -0.18);
      }
      addAncientDoorway(g, 0, 0, 1.04, 0.58, 0.66, 0, false);
      addWovenBasket(g, -0.62, 0, 1.12, 0.18, 0.28, '#c88c4b');
      addWovenBasket(g, 0.62, 0, 1.12, 0.18, 0.28, '#b57b45');
      break;
    }

    case 'harvest-house': {
      // Open L-corner pole shelter with white-and-ochre trimmed hide awning + giant rotary quern + winnowing trays (v12/landmarks 9)
      addEarthPad(g, 1.75, 1.55);
      for (const sx of [-1.2, 0, 1.2]) {
        addLogPost(g, sx, 0, -0.78, 1.24, 0.058);
      }
      addLogPost(g, -1.2, 0, 0.68, 1.05, 0.055);
      addLogPost(g, 1.2, 0, 0.68, 1.05, 0.055);
      part(g, new THREE.BoxGeometry(2.75, 0.06, 1.78), mats.hideCream(), 0, 1.18, -0.05, 0.12);
      part(g, new THREE.BoxGeometry(2.78, 0.065, 0.14), mats.clay(), 0, 1.08, 0.8, 0.12);
      part(g, new THREE.CylinderGeometry(0.42, 0.46, 0.26, 12), mats.stone(), 0, 0.13, 0.15);
      part(g, new THREE.CylinderGeometry(0.32, 0.32, 0.16, 12), mats.stoneWarm(), 0, 0.32, 0.15);
      addWovenBasket(g, -0.75, 0, 0.25, 0.24, 0.36, P.thatchGold);
      addWovenBasket(g, 0.72, 0, -0.1, 0.22, 0.34, P.thatchGold);
      break;
    }

    case 'standing-stones': {
      // Monumental prehistoric trilithon boulder gate wrapped with sacred braided rope (v12/landmarks 10)
      addEarthPad(g, 1.65, 1.35);
      addStoneRingBase(g, 1.52, 1.2, 10, 21, 0.11);
      part(g, new THREE.BoxGeometry(0.58, 1.65, 0.5), mats.stone(), -0.78, 0.82, 0, 0, 0, -0.04);
      part(g, new THREE.BoxGeometry(0.58, 1.65, 0.5), mats.stoneWarm(), 0.78, 0.82, 0, 0, 0, 0.04);
      part(g, new THREE.BoxGeometry(2.38, 0.44, 0.62), mats.stone(), 0, 1.72, 0);
      part(g, new THREE.TorusGeometry(0.32, 0.06, 6, 12), mats.rope(), 0, 1.55, 0.28, 0, 0, 0);
      for (const sz of [0.58, 0.92]) {
        part(g, new THREE.CylinderGeometry(0.34, 0.38, 0.09, 8), mats.stoneWarm(), 0, 0.04, sz);
      }
      break;
    }

    case 'ancestor-cairn': {
      // Mound of piled ancestral boulders + carved wooden memorial post + offering bowls & mat (v12/landmarks 11)
      addEarthPad(g, 1.68, 1.48);
      const sMats = [mats.stone(), mats.stoneWarm(), mats.stoneDark()];
      for (let i = 0; i < 20; i++) {
        const ring = i < 11 ? 0.95 : i < 17 ? 0.58 : 0.24;
        const y = i < 11 ? 0.2 : i < 17 ? 0.5 : 0.76;
        const a = i * 1.15;
        const rock = part(g, new THREE.DodecahedronGeometry(0.28 + (i % 3) * 0.08, 0), sMats[i % 3], Math.cos(a) * ring, y, Math.sin(a) * ring * 0.82, i * 0.3, i * 0.7, 0);
        rock.scale.set(1.22, 0.72, 1.0);
      }
      part(g, new THREE.BoxGeometry(0.18, 0.58, 0.12), mats.woodWarm(), -0.66, 0.3, 0.78);
      part(g, new THREE.BoxGeometry(0.76, 0.03, 0.54), mats.reedThatch(), 0.12, 0.02, 0.95);
      addClayVessel(g, -0.25, 0, 0.95, 0.85, 'bowl');
      addClayVessel(g, -0.05, 0, 1.08, 0.75, 'bowl');
      break;
    }

    case 'reed-circle': {
      // Circular woven reed palisade sanctuary with twin tall banner poles & stone altar bowl (v12/landmarks 12)
      addEarthPad(g, 1.72, 1.72);
      addWattleArc(g, 1.38, 0.72, 0.62 * Math.PI, 2.38 * Math.PI, 16);
      for (const sx of [-0.74, 0.74]) {
        addLogPost(g, sx, 0, -0.82, 2.05, 0.056);
        part(g, new THREE.CylinderGeometry(0.032, 0.032, 0.56, 6), mats.woodWarm(), sx, 1.82, -0.82, 0, 0, Math.PI / 2);
        part(g, new THREE.BoxGeometry(0.36, 0.88, 0.035), mats.linen(), sx, 1.36, -0.82);
        part(g, new THREE.BoxGeometry(0.37, 0.12, 0.04), toonMaterial(P.madder, { rim: 0.65, texture: 'cloth' }), sx, 1.62, -0.82);
      }
      part(g, new THREE.CylinderGeometry(0.32, 0.38, 0.14, 9), mats.stone(), 0, 0.07, 0);
      addClayVessel(g, 0, 0.14, 0, 1.05, 'bowl');
      break;
    }

    case 'ceremonial-hearth': {
      // Octagonal pointed bark-shingle pavilion on stout Y-forked posts + hide wind-screens + hearth ring (v12/landmarks 13)
      addEarthPad(g, 1.8, 1.8);
      addStoneRingBase(g, 1.7, 1.7, 14, 24);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        addLogPost(g, Math.cos(a) * 1.42, 0, Math.sin(a) * 1.42, 1.05, 0.065);
      }
      addWattleArc(g, 1.36, 0.5, 0.28 * Math.PI, 1.98 * Math.PI, 10);
      part(g, new THREE.ConeGeometry(1.75, 0.96, 8), mats.barkRoof(), 0, 1.46, 0);
      part(g, new THREE.CylinderGeometry(0.05, 0.06, 0.32, 6), mats.woodDark(), 0, 2.02, 0, 0, 0, 0.18);
      part(g, new THREE.CylinderGeometry(0.05, 0.06, 0.32, 6), mats.woodDark(), 0, 2.02, 0, 0, 0, -0.18);
      for (const sx of [-0.72, 0.72]) {
        part(g, new THREE.CylinderGeometry(0.11, 0.12, 0.75, 6), mats.woodWarm(), sx, 0.14, -0.1, Math.PI / 2, sx * 0.35);
      }
      addHearthPit(g, 0, 0, 0.1, 0.38, false, fireAnchors);
      break;
    }

    default: {
      // 'grove-arch': Twin living ancient trunks braided into a sweeping leafy arch (v12/landmarks 14)
      addEarthPad(g, 1.65, 1.3);
      addStoneRingBase(g, 1.5, 1.15, 10, 25, 0.11);
      part(g, new THREE.TorusGeometry(1.08, 0.14, 7, 16, Math.PI), mats.woodDark(), 0, 0.18, 0);
      part(g, new THREE.TorusGeometry(0.98, 0.1, 6, 16, Math.PI), mats.wood(), 0, 0.18, 0.08);
      for (let i = 0; i < 8; i++) {
        const a = 0.25 + (i / 7) * (Math.PI - 0.5);
        part(g, new THREE.DodecahedronGeometry(0.28, 0), i % 2 === 0 ? mats.leaf() : mats.leafLight(), Math.cos(a) * 1.16, Math.sin(a) * 1.16 + 0.18, 0);
      }
      part(g, new THREE.CylinderGeometry(0.32, 0.36, 0.12, 8), mats.stoneWarm(), 0, 0.06, 0.1);
      break;
    }
  }

  return mergeGroupByMaterial(g);
}
