import * as THREE from 'three';
import type { World, WorldElement } from '../world.ts';
import type { VillageRuntime, AnimalState } from '../villageRuntime.ts';
import type { ResidentState, BoatState } from '../simulation.ts';
import { pathHeight } from '../navigation.ts';
import { waterDistance } from '../terrain.ts';
import { villagerLook } from '../visualIdentity.ts';
import { toonMaterial, glowMaterial } from './toonMaterials.ts';
import { surfaceHeight } from './TerrainAndWater.ts';
import { mergeGroupByMaterial } from './buildings/buildingHelpers.ts';

function setElementId(obj: THREE.Object3D, id: string) {
  obj.userData.elementId = id;
  obj.traverse((child) => {
    child.userData.elementId = id;
    if ((child as THREE.Mesh).isMesh) {
      const mesh = child as THREE.Mesh;
      if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere();
      const radius = mesh.geometry.boundingSphere?.radius ?? 0.2;
      mesh.castShadow = radius >= 0.085;
      mesh.receiveShadow = true;
    }
  });
}

export interface ArmChain3D {
  shoulder: THREE.Group;
  elbow: THREE.Group;
}

export interface LegChain3D {
  hip: THREE.Group;
  knee: THREE.Group;
  ankle: THREE.Group;
}

export interface VillagerRig3D {
  id: string;
  root: THREE.Group;
  pelvis: THREE.Group;
  torso: THREE.Group;
  chest: THREE.Group;
  headGroup: THREE.Group;
  armL: ArmChain3D;
  armR: ArmChain3D;
  legL: LegChain3D;
  legR: LegChain3D;
  cargoGroup: THREE.Group;
  toolGroup?: THREE.Group;
  lanternOrb: THREE.Mesh;
  chatBadge: THREE.Mesh;
  pelvisBaseY: number;
}

export interface AnimalRig3D {
  id: string;
  kind: string;
  root: THREE.Group;
  body: THREE.Group;
  head: THREE.Group;
  tail?: THREE.Group;
  legs: THREE.Group[];
  wings?: THREE.Group[];
  isHopper?: boolean;
  isWaterBird?: boolean;
}

export interface BoatRig3D {
  id: string;
  root: THREE.Group;
  cargoMesh: THREE.Group;
  paddle: THREE.Group;
}

export interface RigPool3D {
  group: THREE.Group;
  villagers: Map<string, VillagerRig3D>;
  animals: Map<string, AnimalRig3D>;
  boats: Map<string, BoatRig3D>;
}

const EYE_SCLERA = new THREE.SphereGeometry(0.036, 7, 6);
EYE_SCLERA.userData.sharedGeo = true;
const EYE_PUPIL = new THREE.SphereGeometry(0.024, 6, 5);
EYE_PUPIL.userData.sharedGeo = true;
const EYE_SPEC = new THREE.SphereGeometry(0.01, 5, 4);
EYE_SPEC.userData.sharedGeo = true;

function buildExpressiveFace(headGroup: THREE.Group, skinColor: string, hairColor: string, hasBeard: boolean, hairstyle: number) {
  const skinMat = toonMaterial(skinColor, { rim: 0.78 });
  const hairMat = toonMaterial(hairColor, { rim: 0.65 });
  const eyeWhite = toonMaterial('#faf7f0', { rim: 0.3 });
  const eyeDark = toonMaterial('#241812', { rim: 0.15 });
  const specMat = glowMaterial('#ffffff', 1.1);
  const blushMat = toonMaterial('#eb9185', { rim: 0.4, transparent: true, opacity: 0.52 });

  // Slightly rounded expressive head
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.185, 14, 12), skinMat);
  skull.scale.set(1.03, 0.98, 1.0);
  headGroup.add(skull);

  // Ears
  const earGeo = new THREE.SphereGeometry(0.044, 6, 5);
  for (const sx of [-1, 1]) {
    const ear = new THREE.Mesh(earGeo, skinMat);
    ear.scale.set(0.65, 1.0, 0.75);
    ear.position.set(sx * 0.18, -0.01, 0.01);
    headGroup.add(ear);
  }

  // Cute sculpted nose button & warm blush cheeks
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.028, 6, 5), skinMat);
  nose.position.set(0, -0.025, 0.186);
  headGroup.add(nose);

  const cheekGeo = new THREE.CylinderGeometry(0.034, 0.034, 0.012, 7);
  for (const sx of [-1, 1]) {
    const cheek = new THREE.Mesh(cheekGeo, blushMat);
    cheek.rotation.x = Math.PI / 2;
    cheek.rotation.z = sx * -0.18;
    cheek.position.set(sx * 0.098, -0.048, 0.152);
    headGroup.add(cheek);
  }

  // Eyes with sclera, dark iris, bright highlight catchlight & eyebrow
  const browGeo = new THREE.BoxGeometry(0.055, 0.014, 0.016);
  for (const sx of [-1, 1]) {
    const sclera = new THREE.Mesh(EYE_SCLERA, eyeWhite);
    sclera.scale.set(1.0, 1.15, 0.65);
    sclera.position.set(sx * 0.068, 0.012, 0.158);
    headGroup.add(sclera);

    const pupil = new THREE.Mesh(EYE_PUPIL, eyeDark);
    pupil.scale.set(0.92, 1.1, 0.7);
    pupil.position.set(sx * 0.068, 0.01, 0.171);
    headGroup.add(pupil);

    const spec = new THREE.Mesh(EYE_SPEC, specMat);
    spec.position.set(sx * 0.068 + 0.01, 0.022, 0.184);
    headGroup.add(spec);

    const brow = new THREE.Mesh(browGeo, hairMat);
    brow.position.set(sx * 0.068, 0.062, 0.168);
    brow.rotation.z = sx * -0.08;
    headGroup.add(brow);
  }

  // Hair cap + swept bangs + distinct hairstyles
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.194, 12, 9, 0, Math.PI * 2, 0, Math.PI * 0.6), hairMat);
  cap.rotation.x = -0.22;
  cap.position.y = 0.02;
  headGroup.add(cap);

  for (const [bx, bz, ry] of [[-0.08, 0.14, 0.3], [0.06, 0.15, -0.25], [0, 0.16, 0]] as const) {
    const bang = new THREE.Mesh(new THREE.SphereGeometry(0.065, 7, 5), hairMat);
    bang.scale.set(1.3, 0.65, 0.7);
    bang.position.set(bx, 0.11, bz);
    bang.rotation.y = ry;
    headGroup.add(bang);
  }

  const style = hairstyle % 5;
  if (style === 1) {
    // High topknot bun
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.082, 8, 7), hairMat);
    bun.position.set(0, 0.21, -0.05);
    headGroup.add(bun);
  } else if (style === 2) {
    // Twin side buns
    for (const sx of [-1, 1]) {
      const sb = new THREE.Mesh(new THREE.SphereGeometry(0.072, 7, 6), hairMat);
      sb.position.set(sx * 0.18, 0.1, -0.04);
      headGroup.add(sb);
    }
  } else if (style === 3) {
    // Long back braid tail
    const braid = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.18, 4, 6), hairMat);
    braid.position.set(0, -0.05, -0.18);
    braid.rotation.x = 0.24;
    headGroup.add(braid);
  } else if (style === 4) {
    // Fluffy wavy shoulder hair
    for (const sx of [-1, 1]) {
      const curl = new THREE.Mesh(new THREE.SphereGeometry(0.082, 7, 6), hairMat);
      curl.position.set(sx * 0.145, -0.02, -0.09);
      headGroup.add(curl);
    }
  }

  if (hasBeard) {
    const beard = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.14, 8), hairMat);
    beard.rotation.x = Math.PI - 0.18;
    beard.position.set(0, -0.125, 0.1);
    headGroup.add(beard);
  }
}

function buildToolMesh(tool: string): THREE.Group {
  const tg = new THREE.Group();
  const wood = toonMaterial('#7b5234', { rim: 0.45, texture: 'wood' });
  const stone = toonMaterial('#8a9696', { rim: 0.6, texture: 'stone' });
  const wicker = toonMaterial('#cca366', { rim: 0.7, texture: 'wicker' });

  if (tool === 'rod') {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.018, 0.92, 6), wood);
    pole.position.y = 0.44;
    tg.add(pole);
  } else if (tool === 'staff' || tool === 'hoe') {
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.02, 0.74, 6), wood);
    handle.position.y = 0.34;
    tg.add(handle);
    if (tool === 'hoe') {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.04, 0.17), stone);
      blade.position.set(0, 0.7, 0.06);
      tg.add(blade);
    }
  } else if (tool === 'hammer') {
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.42, 6), wood);
    handle.position.y = 0.2;
    tg.add(handle);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.075, 0.18), stone);
    head.position.set(0, 0.4, 0.02);
    tg.add(head);
  } else if (tool === 'ladle') {
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.46, 5), wood);
    handle.position.y = 0.22;
    tg.add(handle);
    const scoop = new THREE.Mesh(new THREE.SphereGeometry(0.055, 6, 5), wood);
    scoop.scale.set(1, 0.6, 1);
    scoop.position.y = 0.45;
    tg.add(scoop);
  } else if (tool === 'jar' || tool === 'basket') {
    const prop = new THREE.Mesh(
      tool === 'jar' ? new THREE.CylinderGeometry(0.085, 0.065, 0.16, 8) : new THREE.CylinderGeometry(0.11, 0.075, 0.12, 8),
      tool === 'jar' ? toonMaterial('#c87049', { texture: 'plaster' }) : wicker,
    );
    prop.position.set(0, 0.06, 0.04);
    tg.add(prop);
  }
  return mergeGroupByMaterial(tg);
}

function buildArmChain(
  side: -1 | 1,
  skinMat: THREE.Material,
  sleeveMat: THREE.Material,
  tool?: string,
): { chain: ArmChain3D; toolGroup?: THREE.Group } {
  const shoulder = new THREE.Group();
  shoulder.position.set(side * 0.21, 0.28, 0);

  // Rounded shoulder cap + upper sleeve arm
  const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.12, 5, 8), sleeveMat);
  upper.position.set(side * 0.02, -0.09, 0);
  shoulder.add(upper);

  const elbow = new THREE.Group();
  elbow.position.set(side * 0.025, -0.18, 0);
  shoulder.add(elbow);

  // Forearm + sculpted hand
  const fore = new THREE.Mesh(new THREE.CapsuleGeometry(0.042, 0.11, 5, 8), skinMat);
  fore.position.set(0, -0.085, 0);
  elbow.add(fore);

  const hand = new THREE.Mesh(new THREE.SphereGeometry(0.046, 7, 6), skinMat);
  hand.position.set(0, -0.175, 0.01);
  elbow.add(hand);

  let toolGroup: THREE.Group | undefined;
  if (tool && tool !== 'none') {
    toolGroup = buildToolMesh(tool);
    toolGroup.position.set(0, -0.175, 0.02);
    toolGroup.rotation.x = Math.PI / 2 - 0.15;
    elbow.add(toolGroup);
  }

  return { chain: { shoulder, elbow }, toolGroup };
}

function buildLegChain(side: -1 | 1, trouserMat: THREE.Material, bootMat: THREE.Material): LegChain3D {
  const hip = new THREE.Group();
  hip.position.set(side * 0.088, 0, 0);

  const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.12, 5, 8), trouserMat);
  thigh.position.set(0, -0.095, 0);
  hip.add(thigh);

  const knee = new THREE.Group();
  knee.position.set(0, -0.185, 0);
  hip.add(knee);

  const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.11, 5, 8), trouserMat);
  shin.position.set(0, -0.08, 0);
  knee.add(shin);

  const ankle = new THREE.Group();
  ankle.position.set(0, -0.165, 0);
  knee.add(ankle);

  const boot = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.07, 0.155), bootMat);
  boot.position.set(0, -0.01, 0.028);
  ankle.add(boot);

  return { hip, knee, ankle };
}

export function createVillagerRig(
  e: WorldElement,
  world: World,
  state?: ResidentState,
): VillagerRig3D {
  const look = villagerLook(e, state, world);
  const root = new THREE.Group();
  root.scale.set(look.widthScale * 1.06, look.heightScale * 1.08, look.widthScale * 1.06);

  const skinMat = toonMaterial(look.skin, { rim: 0.78 });
  const tunicMat = toonMaterial(look.tunic, { rim: 0.76, texture: 'cloth' });
  const accentMat = toonMaterial(look.accent, { rim: 0.76, texture: 'cloth' });
  const trouserMat = toonMaterial('#5a4637', { rim: 0.5, texture: 'cloth' });
  const bootMat = toonMaterial('#453123', { rim: 0.45, texture: 'wood' });

  const pelvisBaseY = 0.37;
  const pelvis = new THREE.Group();
  pelvis.position.set(0, pelvisBaseY, 0);
  root.add(pelvis);

  // Articulated 2-segment legs
  const legL = buildLegChain(-1, trouserMat, bootMat);
  const legR = buildLegChain(1, trouserMat, bootMat);
  pelvis.add(legL.hip, legR.hip);

  const torso = new THREE.Group();
  pelvis.add(torso);

  // Chest breathing sub-group
  const chest = new THREE.Group();
  torso.add(chest);

  // Merge static torso clothes per material (drops ~7 draw calls -> ~3 per villager)
  const chestStatic = new THREE.Group();

  // Tunic body & flared skirt hem + waist leather belt & satchel pouch
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.215, 0.36, 10), tunicMat);
  body.position.y = 0.16;
  chestStatic.add(body);

  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.032, 5, 10), accentMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 0.32;
  chestStatic.add(collar);

  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.182, 0.186, 0.052, 10), bootMat);
  belt.position.y = 0.11;
  chestStatic.add(belt);

  const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.05), toonMaterial('#a76e3e', { rim: 0.6 }));
  pouch.position.set(0.17, 0.08, 0.04);
  chestStatic.add(pouch);

  if (look.apron) {
    const apronMat = toonMaterial(look.apron, { rim: 0.7, texture: 'cloth' });
    const apron = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.28, 0.05), apronMat);
    apron.position.set(0, 0.13, 0.155);
    chestStatic.add(apron);
  }
  if (look.cloak) {
    const cloakMat = toonMaterial(look.cloak, { rim: 0.6, side: THREE.DoubleSide, texture: 'cloth' });
    const cloak = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.25, 0.34, 8, 1, true, Math.PI * 0.55, Math.PI * 0.9), cloakMat);
    cloak.position.set(0, 0.16, -0.02);
    chestStatic.add(cloak);
  }
  mergeGroupByMaterial(chestStatic);
  chest.add(chestStatic);

  // Head & expressive Ghibli face
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.49, 0);
  headGroup.scale.setScalar(look.headScale);
  chest.add(headGroup);

  buildExpressiveFace(headGroup, look.skin, look.hair, look.hasBeard, look.hairstyle);

  // Woven & cloth headwear
  if (look.hat === 'conical' || look.hat === 'straw') {
    const hatMat = toonMaterial('#d9b664', { rim: 0.92, texture: 'wicker', side: THREE.DoubleSide });
    const brim = new THREE.Mesh(
      new THREE.ConeGeometry(look.hat === 'straw' ? 0.31 : 0.27, look.hat === 'conical' ? 0.18 : 0.11, 14),
      hatMat,
    );
    brim.position.y = 0.16;
    headGroup.add(brim);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.155, 0.04, 12), accentMat);
    band.position.y = 0.14;
    headGroup.add(band);
  } else if (look.hat === 'headscarf' || look.hat === 'hood') {
    const scarfMat = toonMaterial(look.accent, { rim: 0.72, texture: 'cloth' });
    const wrap = new THREE.Mesh(new THREE.SphereGeometry(0.205, 11, 8, 0, Math.PI * 2, 0, Math.PI * 0.58), scarfMat);
    wrap.rotation.x = -0.32;
    wrap.position.y = 0.03;
    headGroup.add(wrap);
  } else if (look.hat === 'flowerCrown') {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.025, 6, 12), toonMaterial('#68a252'));
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.11;
    headGroup.add(ring);
    const flowerGeo = new THREE.DodecahedronGeometry(0.038, 0);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const fl = new THREE.Mesh(flowerGeo, toonMaterial(i % 2 === 0 ? '#f49bb4' : '#f7db68'));
      fl.position.set(Math.cos(a) * 0.175, 0.12, Math.sin(a) * 0.175);
      headGroup.add(fl);
    }
  } else if (look.hat === 'furCap') {
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.21, 0.12, 10), toonMaterial('#70533c', { rim: 0.55 }));
    cap.position.y = 0.14;
    headGroup.add(cap);
  }
  mergeGroupByMaterial(headGroup);

  // Articulated 2-segment arms + hand-held villager tool
  const builtL = buildArmChain(-1, skinMat, tunicMat);
  const builtR = buildArmChain(1, skinMat, tunicMat, look.tool);
  chest.add(builtL.chain.shoulder, builtR.chain.shoulder);

  // Cargo basket carried in front hands
  const cargoGroup = new THREE.Group();
  cargoGroup.position.set(0, 0.17, 0.28);
  const crate = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.095, 0.15, 9), toonMaterial('#cfa568', { rim: 0.72, texture: 'wicker' }));
  cargoGroup.add(crate);
  const goods = new THREE.Mesh(new THREE.SphereGeometry(0.09, 7, 5), toonMaterial('#e7c35d', { rim: 0.9 }));
  goods.position.y = 0.07;
  cargoGroup.add(goods);
  cargoGroup.visible = false;
  chest.add(cargoGroup);

  // Warm paper lantern orb during evening strolls
  const lanternOrb = new THREE.Mesh(new THREE.SphereGeometry(0.068, 8, 6), glowMaterial('#ffd478', 1.9));
  lanternOrb.position.set(-0.24, 0.15, 0.26);
  lanternOrb.visible = false;
  chest.add(lanternOrb);

  // Chat indicator sphere
  const chatBadge = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 6), glowMaterial('#fff4cc', 1.4));
  chatBadge.position.set(0, 0.35, 0.12);
  chatBadge.visible = false;
  headGroup.add(chatBadge);

  setElementId(root, e.id);
  return {
    id: e.id,
    root,
    pelvis,
    torso,
    chest,
    headGroup,
    armL: builtL.chain,
    armR: builtR.chain,
    legL,
    legR,
    cargoGroup,
    toolGroup: builtR.toolGroup,
    lanternOrb,
    chatBadge,
    pelvisBaseY,
  };
}

function createAnimalRig(e: WorldElement): AnimalRig3D {
  const root = new THREE.Group();
  const body = new THREE.Group();
  const head = new THREE.Group();
  const legs: THREE.Group[] = [];
  const k = e.kind;
  let tail: THREE.Group | undefined;
  let wings: THREE.Group[] | undefined;
  let isHopper = false;
  let isWaterBird = false;

  const palettes: Record<string, { main: string; trim: string }> = {
    sheep: { main: '#f4efe2', trim: '#3e332b' },
    pig: { main: '#f0b1a4', trim: '#d48276' },
    chicken: { main: '#f6ebd0', trim: '#dc5b48' },
    cow: { main: '#efe8da', trim: '#4b382e' },
    horse: { main: '#a8673e', trim: '#3a2519' },
    donkey: { main: '#95918a', trim: '#48433e' },
    dog: { main: '#cf9155', trim: '#634128' },
    deer: { main: '#be834f', trim: '#f2e6cf' },
    fox: { main: '#dc6b38', trim: '#f6f0e4' },
    wolf: { main: '#7b8288', trim: '#4d5258' },
    duck: { main: '#f2ead4', trim: '#e69b3a' },
    rabbit: { main: '#eee4d6', trim: '#e8a2a8' },
    goose: { main: '#ebe0c8', trim: '#df852e' },
    crane: { main: '#e6dfd0', trim: '#3b4248' },
  };
  const pal = palettes[k] ?? { main: '#c8b08a', trim: '#6b533b' };
  const mainMat = toonMaterial(pal.main, { rim: 0.85, texture: k === 'horse' || k === 'deer' || k === 'dog' ? 'cloth' : undefined });
  const trimMat = toonMaterial(pal.trim, { rim: 0.65 });
  const eyeMat = toonMaterial('#241812', { rim: 0.2 });

  if (k === 'chicken' || k === 'duck' || k === 'goose' || k === 'crane') {
    isWaterBird = k === 'duck' || k === 'goose';
    const scale = k === 'crane' ? 1.25 : k === 'goose' ? 1.08 : k === 'duck' ? 0.86 : 0.72;
    body.scale.setScalar(scale);

    const torso = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), mainMat);
    torso.scale.set(0.92, 0.85, 1.32);
    torso.position.y = k === 'crane' ? 0.48 : 0.24;
    body.add(torso);

    head.position.set(0, k === 'crane' ? 0.68 : k === 'goose' ? 0.44 : 0.36, 0.16);
    if (k === 'goose' || k === 'crane') {
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.056, k === 'crane' ? 0.32 : 0.22, 7), mainMat);
      neck.position.set(0, -0.06, -0.02);
      head.add(neck);
    }
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.088, 9, 7), mainMat);
    head.add(skull);
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.1, 6), trimMat);
    beak.rotation.x = Math.PI / 2;
    beak.position.set(0, -0.01, 0.1);
    head.add(beak);
    for (const sx of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.016, 5, 4), eyeMat);
      eye.position.set(sx * 0.06, 0.025, 0.055);
      head.add(eye);
    }
    if (k === 'chicken') {
      const comb = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.055, 0.075), trimMat);
      comb.position.set(0, 0.09, 0.01);
      head.add(comb);
    }
    mergeGroupByMaterial(head);
    body.add(head);

    wings = [-1, 1].map((sx) => {
      const wPivot = new THREE.Group();
      wPivot.position.set(sx * 0.14, k === 'crane' ? 0.5 : 0.26, 0);
      const wing = new THREE.Mesh(new THREE.SphereGeometry(0.11, 7, 6), k === 'crane' ? trimMat : mainMat);
      wing.scale.set(0.32, 0.72, 1.32);
      wPivot.add(wing);
      body.add(wPivot);
      return wPivot;
    });

    for (const sx of [-1, 1]) {
      const leg = new THREE.Group();
      leg.position.set(sx * 0.068, k === 'crane' ? 0.36 : 0.14, 0);
      const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, k === 'crane' ? 0.36 : 0.14, 5), trimMat);
      shin.position.y = k === 'crane' ? -0.18 : -0.07;
      leg.add(shin);
      legs.push(leg);
      body.add(leg);
    }
  } else if (k === 'rabbit') {
    isHopper = true;
    const torso = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), mainMat);
    torso.scale.set(0.88, 0.92, 1.24);
    torso.position.y = 0.15;
    body.add(torso);
    head.position.set(0, 0.25, 0.12);
    head.add(new THREE.Mesh(new THREE.SphereGeometry(0.088, 8, 7), mainMat));
    for (const sx of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.CapsuleGeometry(0.025, 0.11, 4, 6), trimMat);
      ear.position.set(sx * 0.044, 0.12, -0.02);
      ear.rotation.z = sx * -0.15;
      head.add(ear);
    }
    body.add(head);
    tail = new THREE.Group();
    tail.position.set(0, 0.14, -0.16);
    tail.add(new THREE.Mesh(new THREE.SphereGeometry(0.052, 6, 5), toonMaterial('#ffffff')));
    body.add(tail);
  } else {
    // Articulated quadrupeds (sheep, pig, cow, horse, donkey, dog, deer, fox, wolf)
    const big = k === 'cow' || k === 'horse' || k === 'deer';
    const med = k === 'sheep' || k === 'pig' || k === 'donkey' || k === 'wolf';
    const sc = big ? 1.05 : med ? 0.78 : 0.68;
    body.scale.setScalar(sc);

    const legH = big ? 0.36 : k === 'pig' ? 0.18 : 0.26;
    const bodyY = legH + 0.16;

    const bodyStatic = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 0.34, 6, 9), mainMat);
    trunk.rotation.x = Math.PI / 2;
    trunk.position.y = bodyY;
    bodyStatic.add(trunk);

    if (k === 'sheep') {
      for (const [ox, oy, oz] of [[-0.08, 0.09, 0.05], [0.09, 0.08, -0.04], [0, 0.11, -0.12]] as const) {
        const puff = new THREE.Mesh(new THREE.SphereGeometry(0.11, 7, 6), mainMat);
        puff.position.set(ox, bodyY + oy, oz);
        bodyStatic.add(puff);
      }
    } else if (k === 'cow') {
      const patch = new THREE.Mesh(new THREE.SphereGeometry(0.14, 7, 6), trimMat);
      patch.scale.set(1.12, 0.75, 1.0);
      patch.position.set(0.07, bodyY + 0.06, -0.04);
      bodyStatic.add(patch);
    }
    mergeGroupByMaterial(bodyStatic);
    body.add(bodyStatic);

    head.position.set(0, bodyY + (big ? 0.18 : 0.09), 0.28);
    if (k === 'horse' || k === 'deer' || k === 'donkey') {
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.115, 0.26, 8), mainMat);
      neck.rotation.x = 0.56;
      neck.position.set(0, -0.06, -0.08);
      head.add(neck);
      if (k === 'horse') {
        const mane = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.24, 0.08), trimMat);
        mane.rotation.x = 0.56;
        mane.position.set(0, -0.02, -0.13);
        head.add(mane);
      }
    }

    const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.12, 9, 7), k === 'sheep' ? trimMat : mainMat);
    cranium.scale.set(0.92, 0.9, 1.24);
    head.add(cranium);

    const snout = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.085, 0.11), k === 'pig' || k === 'fox' ? trimMat : mainMat);
    snout.position.set(0, -0.02, 0.12);
    head.add(snout);

    for (const sx of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.018, 5, 4), eyeMat);
      eye.position.set(sx * 0.072, 0.036, 0.08);
      head.add(eye);
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.036, k === 'donkey' ? 0.14 : 0.08, 5), trimMat);
      ear.position.set(sx * 0.075, 0.1, -0.02);
      ear.rotation.z = sx * -0.45;
      head.add(ear);
    }

    if (k === 'cow') {
      for (const sx of [-1, 1]) {
        const horn = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.11, 5), toonMaterial('#e8dcb8'));
        horn.position.set(sx * 0.085, 0.11, 0.02);
        horn.rotation.z = sx * -0.78;
        head.add(horn);
      }
    } else if (k === 'deer') {
      const antMat = toonMaterial('#7b573b');
      for (const sx of [-1, 1]) {
        const main = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.02, 0.24, 5), antMat);
        main.position.set(sx * 0.08, 0.18, 0);
        main.rotation.z = sx * -0.42;
        head.add(main);
      }
    }
    mergeGroupByMaterial(head);
    body.add(head);

    tail = new THREE.Group();
    tail.position.set(0, bodyY + 0.04, -0.24);
    const tailMesh = new THREE.Mesh(
      new THREE.CapsuleGeometry(k === 'fox' ? 0.052 : 0.026, k === 'horse' ? 0.26 : 0.14, 4, 6),
      trimMat,
    );
    tailMesh.rotation.x = 0.78;
    tailMesh.position.set(0, -0.04, -0.08);
    tail.add(tailMesh);
    body.add(tail);

    for (const [lx, lz] of [[-0.088, 0.16], [0.088, 0.16], [-0.088, -0.16], [0.088, -0.16]] as const) {
      const leg = new THREE.Group();
      leg.position.set(lx, legH, lz);
      const cyl = new THREE.Mesh(new THREE.CapsuleGeometry(0.036, legH * 0.78, 4, 6), k === 'sheep' || k === 'fox' ? trimMat : mainMat);
      cyl.position.y = -legH / 2;
      leg.add(cyl);
      legs.push(leg);
      body.add(leg);
    }
  }

  root.add(body);
  setElementId(root, e.id);
  return { id: e.id, kind: k, root, body, head, tail, legs, wings, isHopper, isWaterBird };
}

function createBoatRig(id: string): BoatRig3D {
  const root = new THREE.Group();
  const hullMat = toonMaterial('#8f5e39', { rim: 0.72, texture: 'wood' });
  const trimMat = toonMaterial('#5c3921', { rim: 0.45, texture: 'wood' });

  const hull = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 1.18, 6, 12), hullMat);
  hull.scale.set(1.02, 0.56, 1.0);
  hull.rotation.x = Math.PI / 2;
  hull.position.y = 0.08;
  root.add(hull);

  for (const bz of [-0.3, 0.2]) {
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.035, 0.14), trimMat);
    seat.position.set(0, 0.16, bz);
    root.add(seat);
  }

  const cargoMesh = new THREE.Group();
  cargoMesh.position.set(0, 0.2, -0.06);
  const crate = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.14, 9), toonMaterial('#cfa568', { rim: 0.7, texture: 'wicker' }));
  cargoMesh.add(crate);
  const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.06, 0.15, 8), toonMaterial('#c26842', { rim: 0.7 }));
  jar.position.set(0.11, 0.02, 0.05);
  cargoMesh.add(jar);
  root.add(cargoMesh);

  const paddle = new THREE.Group();
  paddle.position.set(0.18, 0.2, 0.14);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.78, 6), trimMat);
  shaft.rotation.z = 0.35;
  paddle.add(shaft);
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.22, 0.02), hullMat);
  blade.position.set(0.13, -0.34, 0);
  blade.rotation.z = 0.35;
  paddle.add(blade);
  root.add(paddle);

  setElementId(root, id);
  return { id, root, cargoMesh, paddle };
}

export function createRigPool3D(world: World, runtime: VillageRuntime): RigPool3D {
  const group = new THREE.Group();
  const villagers = new Map<string, VillagerRig3D>();
  const animals = new Map<string, AnimalRig3D>();
  const boats = new Map<string, BoatRig3D>();

  for (const e of world.elements) {
    if (e.kind === 'person') {
      const rig = createVillagerRig(e, world, runtime.simulation.actors.get(e.id));
      villagers.set(e.id, rig);
      group.add(rig.root);
    } else if (runtime.animals.has(e.id)) {
      const rig = createAnimalRig(e);
      animals.set(e.id, rig);
      group.add(rig.root);
    }
  }

  for (const boat of runtime.simulation.boats.values()) {
    const rig = createBoatRig(boat.id);
    boats.set(boat.id, rig);
    group.add(rig.root);
  }

  return { group, villagers, animals, boats };
}

function resetRigPose(rig: VillagerRig3D) {
  rig.pelvis.position.set(0, rig.pelvisBaseY, 0);
  rig.pelvis.rotation.set(0, 0, 0);
  rig.torso.position.set(0, 0, 0);
  rig.torso.rotation.set(0, 0, 0);
  rig.chest.scale.set(1, 1, 1);
  rig.headGroup.rotation.set(0, 0, 0);

  rig.armL.shoulder.rotation.set(0, 0, 0.08);
  rig.armL.elbow.rotation.set(-0.22, 0, 0);
  rig.armR.shoulder.rotation.set(0, 0, -0.08);
  rig.armR.elbow.rotation.set(-0.22, 0, 0);

  rig.legL.hip.rotation.set(0, 0, 0);
  rig.legL.knee.rotation.set(0, 0, 0);
  rig.legL.ankle.rotation.set(0, 0, 0);
  rig.legR.hip.rotation.set(0, 0, 0);
  rig.legR.knee.rotation.set(0, 0, 0);
  rig.legR.ankle.rotation.set(0, 0, 0);
}

export function syncAndAnimateRigs3D(
  pool: RigPool3D,
  world: World,
  runtime: VillageRuntime,
  t: number,
  isNight: boolean,
) {
  const elementById = new Map<string, WorldElement>();
  for (const e of world.elements) elementById.set(e.id, e);

  for (const [id, rig] of pool.villagers) {
    const state: ResidentState | undefined = runtime.simulation.actors.get(id);
    const elem = elementById.get(id);
    if (!state || !elem) {
      rig.root.visible = false;
      continue;
    }

    rig.root.visible = !state.inside;
    if (state.inside) continue;

    const gx = state.x;
    const gz = state.z;
    const groundY = state.y !== undefined ? state.y : pathHeight({ x: gx, z: gz }, world.seed, world.bridges);
    rig.root.position.set(gx, groundY, gz);
    rig.root.rotation.y = state.facing;

    const seedOff = (elem.variant % 23) * 0.43;
    const phase = t * 6.8 + seedOff;
    const moving =
      state.mode === 'travel' ||
      (state.mode === 'visit' && state.route.length > 0) ||
      state.mode === 'board' ||
      state.mode === 'land';

    rig.cargoGroup.visible = Boolean(state.cargo);
    if (rig.toolGroup) rig.toolGroup.visible = !state.cargo && !state.seated;
    rig.lanternOrb.visible = isNight && (moving || state.activity !== 'rest');
    rig.chatBadge.visible = state.mode === 'chat' || state.mode === 'greet';

    resetRigPose(rig);

    if (state.seated) {
      rig.pelvis.position.y = 0.14;
      rig.legL.hip.rotation.x = -1.28;
      rig.legL.knee.rotation.x = 1.18;
      rig.legR.hip.rotation.x = -1.28;
      rig.legR.knee.rotation.x = 1.18;

      if (state.paddling) {
        const stroke = Math.sin(t * 4.2 + seedOff);
        const dip = Math.cos(t * 4.2 + seedOff);
        rig.torso.rotation.x = 0.2 + stroke * 0.18;
        rig.torso.rotation.y = dip * 0.14;
        rig.armL.shoulder.rotation.x = -0.82 + stroke * 0.42;
        rig.armL.elbow.rotation.x = -0.55 + dip * 0.25;
        rig.armR.shoulder.rotation.x = -0.82 + stroke * 0.42;
        rig.armR.elbow.rotation.x = -0.55 + dip * 0.25;
      } else {
        rig.armL.shoulder.rotation.x = -0.34;
        rig.armL.elbow.rotation.x = -0.45;
        rig.armR.shoulder.rotation.x = -0.34;
        rig.armR.elbow.rotation.x = -0.45;
      }
    } else if (moving) {
      const s = Math.sin(phase);
      const liftL = Math.max(0, Math.sin(phase - 0.75));
      const liftR = Math.max(0, Math.sin(phase + Math.PI - 0.75));

      rig.legL.hip.rotation.x = s * 0.66;
      rig.legL.knee.rotation.x = liftL * 0.88;
      rig.legL.ankle.rotation.x = -liftL * 0.35;

      rig.legR.hip.rotation.x = -s * 0.66;
      rig.legR.knee.rotation.x = liftR * 0.88;
      rig.legR.ankle.rotation.x = -liftR * 0.35;

      rig.pelvis.position.y = rig.pelvisBaseY + Math.abs(Math.cos(phase)) * 0.036;
      rig.pelvis.rotation.z = s * 0.045;
      rig.torso.rotation.x = 0.09;
      rig.torso.rotation.y = -s * 0.13;
      rig.headGroup.rotation.y = s * 0.08;

      if (state.cargo) {
        rig.armL.shoulder.rotation.set(-0.78, 0.18, 0.08);
        rig.armL.elbow.rotation.x = -0.78;
        rig.armR.shoulder.rotation.set(-0.78, -0.18, -0.08);
        rig.armR.elbow.rotation.x = -0.78;
      } else {
        rig.armL.shoulder.rotation.x = -s * 0.62;
        rig.armL.elbow.rotation.x = -0.32 - Math.max(0, -s) * 0.45;
        rig.armR.shoulder.rotation.x = s * 0.62;
        rig.armR.elbow.rotation.x = -0.32 - Math.max(0, s) * 0.45;
      }
    } else if (state.mode === 'work') {
      const act = state.activity;
      const wt = t * 4.0 + seedOff;
      const swing = Math.sin(wt);

      if (act === 'chop' || act === 'haft' || act === 'split') {
        // Sharp overhead chop curve with torso coil & knee recoil
        const strike = Math.pow(Math.max(0, Math.sin(wt)), 2.2);
        rig.legL.hip.rotation.x = -0.22;
        rig.legL.knee.rotation.x = 0.28;
        rig.legR.hip.rotation.x = 0.24;
        rig.torso.rotation.x = 0.1 + strike * 0.34;
        rig.torso.rotation.y = -0.18 + strike * 0.3;
        rig.armR.shoulder.rotation.set(-1.75 + strike * 1.65, -0.15, -0.15);
        rig.armR.elbow.rotation.x = -0.35 - strike * 0.3;
        rig.armL.shoulder.rotation.set(-1.55 + strike * 1.5, 0.22, 0.12);
        rig.armL.elbow.rotation.x = -0.45 - strike * 0.3;
      } else if (act === 'plant' || act === 'sow' || act === 'harvest' || act === 'water') {
        rig.legL.hip.rotation.x = -0.32;
        rig.legL.knee.rotation.x = 0.42;
        rig.legR.hip.rotation.x = 0.26;
        rig.pelvis.position.y = rig.pelvisBaseY - 0.04;
        rig.torso.rotation.x = 0.36 + swing * 0.1;
        rig.armR.shoulder.rotation.set(-0.92 + swing * 0.44, -0.15, -0.05);
        rig.armR.elbow.rotation.x = -0.48 + Math.cos(wt) * 0.25;
        rig.armL.shoulder.rotation.set(-0.55 - swing * 0.18, 0.1, 0.08);
        rig.armL.elbow.rotation.x = -0.62;
        rig.headGroup.rotation.x = 0.16;
      } else if (act === 'fish' || act === 'angle') {
        rig.torso.rotation.x = 0.12;
        rig.legR.hip.rotation.x = -0.14;
        rig.legR.knee.rotation.x = 0.18;
        rig.armR.shoulder.rotation.set(-0.78 + Math.sin(t * 1.6 + seedOff) * 0.09, 0, -0.08);
        rig.armR.elbow.rotation.x = -0.42 + Math.sin(t * 3.1 + seedOff) * 0.12;
        rig.armL.shoulder.rotation.set(-0.28, 0.15, 0.12);
        rig.armL.elbow.rotation.x = -0.6;
      } else if (act === 'celebrate') {
        const hop = Math.abs(Math.sin(t * 5.2 + seedOff));
        rig.pelvis.position.y = rig.pelvisBaseY + hop * 0.11;
        rig.legL.knee.rotation.x = (1 - hop) * 0.35;
        rig.legR.knee.rotation.x = (1 - hop) * 0.35;
        rig.armL.shoulder.rotation.set(-2.35 + Math.sin(t * 6.4) * 0.35, 0, 0.32);
        rig.armL.elbow.rotation.x = -0.25;
        rig.armR.shoulder.rotation.set(-2.35 - Math.sin(t * 6.4) * 0.35, 0, -0.32);
        rig.armR.elbow.rotation.x = -0.25;
        rig.headGroup.rotation.z = Math.sin(t * 4.5) * 0.12;
      } else if (act === 'cook' || act === 'brew' || act === 'strain' || act === 'mixSalve' || act === 'smoke') {
        // Rhythmic cauldron stirring orbit
        const orbX = Math.sin(wt) * 0.22;
        const orbZ = Math.cos(wt) * 0.22;
        rig.torso.rotation.x = 0.18;
        rig.torso.rotation.y = orbX * 0.45;
        rig.armR.shoulder.rotation.set(-0.92 + orbZ, orbX, -0.12);
        rig.armR.elbow.rotation.x = -0.58 - orbZ * 0.4;
        rig.armL.shoulder.rotation.set(-0.62, 0.2, 0.12);
        rig.armL.elbow.rotation.x = -0.78;
        rig.headGroup.rotation.x = 0.22;
      } else if (act === 'weave' || act === 'net' || act === 'braid' || act === 'rope' || act === 'fold') {
        // Horizontal loom shuttle & braiding hand pass
        rig.torso.rotation.y = swing * 0.18;
        rig.armL.shoulder.rotation.set(-0.82, 0.25 + swing * 0.35, 0.15);
        rig.armL.elbow.rotation.x = -0.78 + Math.cos(wt) * 0.2;
        rig.armR.shoulder.rotation.set(-0.82, -0.25 + swing * 0.35, -0.15);
        rig.armR.elbow.rotation.x = -0.78 - Math.cos(wt) * 0.2;
        rig.headGroup.rotation.x = 0.14;
      } else if (act === 'hang') {
        rig.armL.shoulder.rotation.x = -1.65 + swing * 0.28;
        rig.armL.elbow.rotation.x = -0.25;
        rig.armR.shoulder.rotation.x = -1.65 - swing * 0.28;
        rig.armR.elbow.rotation.x = -0.25;
      } else {
        // Pottery, kneading, grinding, carving, pressing, milking, sorting shells
        rig.torso.rotation.x = 0.2 + Math.abs(swing) * 0.08;
        rig.armR.shoulder.rotation.set(-0.92 + swing * 0.36, -0.14, -0.06);
        rig.armR.elbow.rotation.x = -0.72 + Math.cos(wt) * 0.34;
        rig.armL.shoulder.rotation.set(-0.92 - swing * 0.36, 0.14, 0.06);
        rig.armL.elbow.rotation.x = -0.72 - Math.cos(wt) * 0.34;
        rig.headGroup.rotation.x = 0.2;
      }
    } else if (state.mode === 'chat' || state.mode === 'greet') {
      const gesture = Math.sin(t * 3.4 + seedOff);
      const gesture2 = Math.cos(t * 2.9 + seedOff);
      rig.pelvis.rotation.z = gesture * 0.03;
      rig.torso.rotation.y = gesture * 0.12;
      rig.armL.shoulder.rotation.set(-0.45 + gesture * 0.22, 0.12, 0.15);
      rig.armL.elbow.rotation.x = -0.78 + gesture2 * 0.25;
      rig.armR.shoulder.rotation.set(-0.52 + gesture2 * 0.24, -0.12, -0.15);
      rig.armR.elbow.rotation.x = -0.82 + gesture * 0.28;
      rig.headGroup.rotation.y = Math.sin(t * 1.9 + seedOff) * 0.22;
      rig.headGroup.rotation.x = Math.sin(t * 4.2 + seedOff) * 0.08;
      rig.chatBadge.position.y = 0.36 + Math.sin(t * 4.5) * 0.035;
    } else {
      // Natural idle breathing, hip weight shift & curious head look
      const breath = Math.sin(t * 2.1 + seedOff);
      const lookAround = Math.sin(t * 0.68 + seedOff);
      rig.chest.scale.set(1 + breath * 0.02, 1 + breath * 0.025, 1 + breath * 0.02);
      rig.pelvis.rotation.z = lookAround * 0.035;
      rig.armL.shoulder.rotation.set(breath * 0.04, 0, 0.1);
      rig.armL.elbow.rotation.x = -0.26 - breath * 0.04;
      rig.armR.shoulder.rotation.set(-breath * 0.04, 0, -0.1);
      rig.armR.elbow.rotation.x = -0.28 + breath * 0.04;
      rig.headGroup.rotation.y = lookAround * 0.24;
      rig.headGroup.rotation.z = lookAround * 0.05;
    }
  }

  for (const [id, rig] of pool.boats) {
    const boat: BoatState | undefined = runtime.simulation.boats.get(id);
    if (!boat) {
      rig.root.visible = false;
      continue;
    }
    rig.root.visible = true;
    const bob = Math.sin(t * 2.4 + boat.x) * 0.025;
    if (boat.reservedBy) {
      rig.root.position.set(boat.x, 0.015 + bob, boat.z);
      rig.root.rotation.y = boat.facing;
    } else {
      // Float neatly beside the pier end in clear view, parallel to the river bank
      const d = 0.25;
      const gdx = waterDistance(boat.x + d, boat.z, world.seed) - waterDistance(boat.x - d, boat.z, world.seed);
      const gdz = waterDistance(boat.x, boat.z + d, world.seed) - waterDistance(boat.x, boat.z - d, world.seed);
      const gn = Math.hypot(gdx, gdz) || 1;
      const nx = gdx / gn;
      const nz = gdz / gn;
      const tx = -nz;
      const tz = nx;
      rig.root.position.set(boat.x - nx * 0.48 + tx * 0.68, 0.045 + bob, boat.z - nz * 0.48 + tz * 0.68);
      rig.root.rotation.y = Math.atan2(tx, tz);
    }
    rig.root.rotation.z = Math.sin(t * 1.9 + boat.z) * 0.045;
    rig.cargoMesh.visible = Boolean(boat.cargo);
    if (boat.reservedBy) {
      rig.paddle.rotation.set(Math.sin(t * 4.2) * 0.48, 0, 0);
      rig.paddle.position.set(0.18, 0.2, 0.14);
    } else {
      // Lay paddle cleanly rested inside boat hull when moored
      rig.paddle.rotation.set(Math.PI / 2, 0, 0.35);
      rig.paddle.position.set(0.06, 0.17, -0.05);
    }
  }

  for (const [id, rig] of pool.animals) {
    const st: AnimalState | undefined = runtime.animals.get(id);
    if (!st) {
      rig.root.visible = false;
      continue;
    }
    rig.root.visible = true;
    const surface = Math.max(0, surfaceHeight(st.x, st.z, world.seed));
    rig.root.position.set(st.x, surface, st.z);
    rig.root.rotation.y = st.facing;

    const animPhase = t * (st.walking ? 8.8 : 2.4) + st.x * 1.7;
    if (st.walking) {
      if (rig.isHopper) {
        const hop = Math.abs(Math.sin(animPhase));
        rig.body.position.y = hop * 0.15;
        rig.body.rotation.x = Math.cos(animPhase) * 0.2;
      } else {
        rig.body.position.y = rig.isWaterBird ? Math.sin(animPhase * 0.5) * 0.016 : Math.abs(Math.sin(animPhase)) * 0.026;
        rig.body.rotation.x = 0;
        for (let i = 0; i < rig.legs.length; i++) {
          const sign = i % 2 === 0 ? 1 : -1;
          const pair = i >= 2 ? -1 : 1;
          rig.legs[i].rotation.x = Math.sin(animPhase) * 0.56 * sign * pair;
        }
      }
      if (rig.wings) {
        for (const [wi, w] of rig.wings.entries()) {
          w.rotation.z = (wi === 0 ? -1 : 1) * (0.1 + Math.abs(Math.sin(animPhase * 1.2)) * 0.24);
        }
      }
      rig.head.rotation.x = Math.sin(animPhase * 0.5) * 0.08;
    } else {
      for (const leg of rig.legs) leg.rotation.x = 0;
      if (rig.wings) {
        for (const w of rig.wings) w.rotation.z = 0;
      }
      if (st.behavior === 'rest') {
        rig.body.position.y = -0.07;
        rig.head.rotation.x = 0.22 + Math.sin(animPhase) * 0.04;
      } else if (st.behavior === 'lower' || st.behavior === 'feed' || st.behavior === 'raise') {
        rig.body.position.y = 0;
        rig.head.rotation.x = 0.65 + Math.sin(t * 4.8 + st.z) * 0.18;
      } else {
        rig.body.position.y = 0;
        rig.head.rotation.x = Math.sin(animPhase) * 0.09;
        rig.head.rotation.y = Math.sin(t * 0.9 + st.z) * 0.18;
      }
    }

    if (rig.tail) {
      rig.tail.rotation.y = Math.sin(t * (rig.kind === 'dog' ? 9.5 : 3.2) + st.x) * 0.38;
    }
  }
}
