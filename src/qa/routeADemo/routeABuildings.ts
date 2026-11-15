import * as THREE from 'three';
import { bakeVerticalAO, makePbrMaterial } from './routeAMaterials.ts';

export type DemoMaterials = ReturnType<typeof createDemoMaterials>;

export interface AnchorPoint {
  x: number;
  y: number;
  z: number;
  color?: string;
  intensity?: number;
  distance?: number;
}

export function createDemoMaterials() {
  return {
    plasterWarm: makePbrMaterial('plaster', {
      color: '#f7ebd5',
      roughness: 0.88,
      bumpScale: 0.03,
      vertexColors: true,
      repeat: [2, 2],
    }),
    plasterOchre: makePbrMaterial('plaster', {
      color: '#ebd09f',
      roughness: 0.88,
      bumpScale: 0.03,
      vertexColors: true,
      repeat: [2, 2],
    }),
    plasterSage: makePbrMaterial('plaster', {
      color: '#dce2d1',
      roughness: 0.88,
      bumpScale: 0.03,
      vertexColors: true,
      repeat: [2, 2],
    }),
    stoneWall: makePbrMaterial('stone', {
      color: '#cfc7ba',
      roughness: 0.9,
      bumpScale: 0.07,
      vertexColors: true,
      repeat: [2, 2],
    }),
    stoneDark: makePbrMaterial('stone', {
      color: '#9b948a',
      roughness: 0.92,
      bumpScale: 0.07,
      vertexColors: true,
      repeat: [2, 2],
    }),
    cobble: makePbrMaterial('cobble', {
      color: '#ddd4c5',
      roughness: 0.92,
      bumpScale: 0.06,
      vertexColors: true,
      repeat: [4, 4],
    }),
    woodDark: makePbrMaterial('wood', {
      color: '#6e4a31',
      roughness: 0.82,
      bumpScale: 0.04,
      vertexColors: true,
      repeat: [1, 1],
    }),
    woodWarm: makePbrMaterial('wood', {
      color: '#9c6e46',
      roughness: 0.8,
      bumpScale: 0.04,
      vertexColors: true,
      repeat: [1, 1],
    }),
    roofTerra: makePbrMaterial('terracotta', {
      color: '#df7853',
      roughness: 0.78,
      bumpScale: 0.06,
      vertexColors: true,
      repeat: [2, 2],
    }),
    roofSlate: makePbrMaterial('slate', {
      color: '#667a8f',
      roughness: 0.76,
      bumpScale: 0.05,
      vertexColors: true,
      repeat: [2, 2],
    }),
    roofMoss: makePbrMaterial('terracotta', {
      color: '#8f694b',
      roughness: 0.84,
      bumpScale: 0.06,
      vertexColors: true,
      repeat: [2, 2],
    }),
    awningRed: makePbrMaterial('awningRed', {
      roughness: 0.85,
      bumpScale: 0.02,
      side: THREE.DoubleSide,
    }),
    awningBlue: makePbrMaterial('awningBlue', {
      roughness: 0.85,
      bumpScale: 0.02,
      side: THREE.DoubleSide,
    }),
    awningGold: makePbrMaterial('awningGold', {
      roughness: 0.85,
      bumpScale: 0.02,
      side: THREE.DoubleSide,
    }),
    windowGlow: new THREE.MeshStandardMaterial({
      color: '#ffe6a8',
      emissive: new THREE.Color('#ffaa3b'),
      emissiveIntensity: 1.45,
      roughness: 0.3,
    }),
    lanternFlame: new THREE.MeshStandardMaterial({
      color: '#fff6d6',
      emissive: new THREE.Color('#ffae42'),
      emissiveIntensity: 2.3,
      roughness: 0.2,
    }),
    iron: new THREE.MeshStandardMaterial({
      color: '#343942',
      roughness: 0.55,
      metalness: 0.65,
    }),
    gold: new THREE.MeshStandardMaterial({
      color: '#e8b954',
      roughness: 0.35,
      metalness: 0.72,
    }),
    sailCanvas: new THREE.MeshStandardMaterial({
      color: '#f5ebd8',
      roughness: 0.9,
      side: THREE.DoubleSide,
    }),
    foliageGreen: new THREE.MeshStandardMaterial({
      color: '#6da34d',
      roughness: 0.86,
      vertexColors: true,
    }),
    flowerCoral: new THREE.MeshStandardMaterial({ color: '#e66c5c', roughness: 0.7 }),
    flowerGold: new THREE.MeshStandardMaterial({ color: '#f0c44d', roughness: 0.7 }),
    fountainWater: new THREE.MeshStandardMaterial({
      color: '#5ec0c4',
      roughness: 0.15,
      metalness: 0.1,
      transparent: true,
      opacity: 0.86,
    }),
  };
}

function addMesh(
  parent: THREE.Group,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  pos: [number, number, number] = [0, 0, 0],
  rot: [number, number, number] = [0, 0, 0],
  aoOpts?: { bottomDark?: number; topBright?: number; baseColor?: string },
) {
  if ((mat as THREE.MeshStandardMaterial).vertexColors) {
    bakeVerticalAO(geo, aoOpts);
  }
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(...pos);
  mesh.rotation.set(...rot);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function createPitchedRoofGeo(width: number, depth: number, height: number, overhang = 0.22) {
  const hw = width * 0.5 + overhang;
  const hd = depth * 0.5 + overhang;
  const ridge = Math.max(0.2, hd - hw * 0.32);

  // Clean trapezoidal gabled prism with beveled ridge
  const shape = new THREE.Shape();
  shape.moveTo(-hw, 0);
  shape.lineTo(0, height);
  shape.lineTo(hw, 0);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: hd * 2,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.04,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -hd);
  void ridge;
  return geo;
}

function addHalfTimberFrames(
  parent: THREE.Group,
  w: number,
  h: number,
  d: number,
  yBase: number,
  mat: THREE.Material,
) {
  const postT = 0.11;
  // 4 corner posts
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      addMesh(
        parent,
        new THREE.BoxGeometry(postT, h, postT),
        mat,
        [sx * (w * 0.5 - 0.02), yBase + h * 0.5, sz * (d * 0.5 - 0.02)],
      );
    }
  }
  // Horizontal sill & top plates
  for (const py of [yBase + 0.05, yBase + h - 0.05]) {
    for (const sz of [-1, 1]) {
      addMesh(parent, new THREE.BoxGeometry(w + 0.05, postT, postT), mat, [0, py, sz * (d * 0.5 - 0.02)]);
    }
    for (const sx of [-1, 1]) {
      addMesh(parent, new THREE.BoxGeometry(postT, postT, d + 0.05), mat, [sx * (w * 0.5 - 0.02), py, 0]);
    }
  }
  // Intermediate vertical studs on front/back
  for (const sz of [-1, 1]) {
    addMesh(parent, new THREE.BoxGeometry(postT * 0.85, h, postT * 0.85), mat, [0, yBase + h * 0.5, sz * (d * 0.5 - 0.01)]);
  }
}

function addWindowWithBox(
  parent: THREE.Group,
  m: DemoMaterials,
  pos: [number, number, number],
  rotY = 0,
  flowerBox = true,
) {
  const g = new THREE.Group();
  g.position.set(...pos);
  g.rotation.y = rotY;
  // Wood frame
  addMesh(g, new THREE.BoxGeometry(0.5, 0.58, 0.08), m.woodDark, [0, 0, 0]);
  // Glowing glass pane
  const pane = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.44, 0.1), m.windowGlow);
  pane.position.set(0, 0, 0.01);
  g.add(pane);
  // Mullion cross
  addMesh(g, new THREE.BoxGeometry(0.38, 0.04, 0.12), m.woodDark, [0, 0, 0.01]);
  addMesh(g, new THREE.BoxGeometry(0.04, 0.46, 0.12), m.woodDark, [0, 0, 0.01]);

  if (flowerBox) {
    addMesh(g, new THREE.BoxGeometry(0.56, 0.12, 0.18), m.woodWarm, [0, -0.34, 0.09]);
    addMesh(g, new THREE.BoxGeometry(0.5, 0.1, 0.14), m.foliageGreen, [0, -0.26, 0.1]);
    for (let i = -1; i <= 1; i++) {
      const fl = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.055, 0),
        i === 0 ? m.flowerGold : m.flowerCoral,
      );
      fl.position.set(i * 0.15, -0.21, 0.12);
      g.add(fl);
    }
  }
  parent.add(g);
}

function addLantern(
  parent: THREE.Group,
  m: DemoMaterials,
  pos: [number, number, number],
  worldLights: AnchorPoint[],
  worldPos: THREE.Vector3,
  intensity = 2.6,
) {
  const g = new THREE.Group();
  g.position.set(...pos);
  addMesh(g, new THREE.CylinderGeometry(0.045, 0.06, 0.9, 6), m.iron, [0, 0.45, 0]);
  addMesh(g, new THREE.CylinderGeometry(0.09, 0.09, 0.08, 6), m.iron, [0, 0.04, 0]);
  const bulb = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), m.lanternFlame);
  bulb.position.set(0, 0.98, 0);
  g.add(bulb);
  addMesh(g, new THREE.ConeGeometry(0.16, 0.14, 6), m.iron, [0, 1.11, 0]);
  parent.add(g);

  worldLights.push({
    x: worldPos.x + pos[0],
    y: worldPos.y + pos[1] + 1.0,
    z: worldPos.z + pos[2],
    color: '#ffab48',
    intensity,
    distance: 9.5,
  });
}

/** Central Town Hall + Clocktower overlooking the Civic Plaza. */
export function buildClocktowerHall(
  m: DemoMaterials,
  origin: [number, number, number],
  lights: AnchorPoint[],
  smokes: AnchorPoint[],
) {
  const g = new THREE.Group();
  g.position.set(...origin);

  // Raised stone terrace plinth + wide civic front stairs
  addMesh(g, new THREE.BoxGeometry(6.8, 0.55, 5.4), m.stoneWall, [0, 0.275, 0], [0, 0, 0], { bottomDark: 0.62 });
  addMesh(g, new THREE.BoxGeometry(2.6, 0.26, 0.7), m.stoneDark, [0, 0.13, 3.0], [0, 0, 0], { bottomDark: 0.6 });
  addMesh(g, new THREE.BoxGeometry(2.2, 0.44, 0.4), m.stoneDark, [0, 0.22, 2.65], [0, 0, 0], { bottomDark: 0.6 });

  // Ground floor stone hall
  addMesh(g, new THREE.BoxGeometry(5.6, 1.9, 4.2), m.stoneWall, [0, 1.5, 0], [0, 0, 0], { bottomDark: 0.68 });
  // Upper overhanging half-timbered hall
  addMesh(g, new THREE.BoxGeometry(5.9, 1.7, 4.4), m.plasterWarm, [0, 3.3, 0], [0, 0, 0], { bottomDark: 0.72 });
  addHalfTimberFrames(g, 5.9, 1.7, 4.4, 2.45, m.woodDark);

  // Pitched slate main roof
  addMesh(g, createPitchedRoofGeo(5.9, 4.4, 1.85, 0.34), m.roofSlate, [0, 4.12, 0], [0, 0, 0], { bottomDark: 0.72 });

  // Tall Clocktower rising prominently on the front-left corner of Town Hall
  const tower = new THREE.Group();
  tower.position.set(-2.05, 0, 0.95);
  addMesh(tower, new THREE.BoxGeometry(2.15, 5.2, 2.15), m.stoneWall, [0, 3.15, 0], [0, 0, 0], { bottomDark: 0.62 });
  addMesh(tower, new THREE.BoxGeometry(2.42, 1.75, 2.42), m.plasterOchre, [0, 6.62, 0], [0, 0, 0], { bottomDark: 0.72 });
  addHalfTimberFrames(tower, 2.42, 1.75, 2.42, 5.74, m.woodDark);
  // Spire roof
  addMesh(tower, new THREE.ConeGeometry(2.02, 2.85, 4), m.roofSlate, [0, 8.9, 0], [0, Math.PI / 4, 0], { bottomDark: 0.68 });
  // Golden finial
  addMesh(tower, new THREE.CylinderGeometry(0.04, 0.05, 0.85, 8), m.gold, [0, 10.55, 0]);
  addMesh(tower, new THREE.OctahedronGeometry(0.16, 0), m.gold, [0, 10.95, 0]);

  // Clock faces (front and right)
  for (const [cx, cz, ry] of [
    [0, 1.26, 0],
    [1.26, 0, Math.PI / 2],
  ] as [number, number, number][]) {
    const cg = new THREE.Group();
    cg.position.set(cx, 6.62, cz);
    cg.rotation.y = ry;
    addMesh(cg, new THREE.CylinderGeometry(0.62, 0.62, 0.08, 24), m.gold, [0, 0, 0], [Math.PI / 2, 0, 0]);
    const dial = new THREE.Mesh(
      new THREE.CylinderGeometry(0.5, 0.5, 0.1, 24),
      new THREE.MeshStandardMaterial({ color: '#fdf5df', emissive: '#ffcf78', emissiveIntensity: 0.45, roughness: 0.4 }),
    );
    dial.rotation.x = Math.PI / 2;
    cg.add(dial);
    addMesh(cg, new THREE.BoxGeometry(0.06, 0.34, 0.13), m.iron, [0, 0.12, 0.02]);
    addMesh(cg, new THREE.BoxGeometry(0.26, 0.05, 0.13), m.iron, [0.1, 0, 0.02]);
    tower.add(cg);
  }
  g.add(tower);

  // Grand arched wooden entrance door + balcony overhang
  addMesh(g, new THREE.BoxGeometry(1.35, 1.5, 0.25), m.woodDark, [0.55, 1.3, 2.08]);
  addMesh(g, new THREE.BoxGeometry(1.75, 0.2, 0.8), m.woodWarm, [0.55, 2.25, 2.38]);
  // Windows
  addWindowWithBox(g, m, [-0.5, 3.3, 2.22], 0, true);
  addWindowWithBox(g, m, [1.5, 3.3, 2.22], 0, true);
  addWindowWithBox(g, m, [2.98, 3.3, 0.8], Math.PI / 2, true);
  addWindowWithBox(g, m, [2.98, 3.3, -0.8], Math.PI / 2, false);

  // Chimney
  addMesh(g, new THREE.BoxGeometry(0.65, 2.1, 0.65), m.stoneDark, [1.85, 5.3, -1.1]);
  smokes.push({ x: origin[0] + 1.85, y: origin[1] + 6.5, z: origin[2] - 1.1 });

  // Porch lanterns
  const wp = new THREE.Vector3(...origin);
  addLantern(g, m, [-0.6, 0.55, 2.65], lights, wp, 3.1);
  addLantern(g, m, [1.7, 0.55, 2.65], lights, wp, 3.1);

  return g;
}

/** Central Octagonal Stone Plaza Fountain. */
export function buildPlazaFountain(m: DemoMaterials, origin: [number, number, number]) {
  const g = new THREE.Group();
  g.position.set(...origin);

  addMesh(g, new THREE.CylinderGeometry(2.3, 2.5, 0.22, 8), m.stoneDark, [0, 0.11, 0], [0, 0, 0], { bottomDark: 0.62 });
  addMesh(g, new THREE.CylinderGeometry(1.85, 1.95, 0.52, 8), m.stoneWall, [0, 0.45, 0], [0, 0, 0], { bottomDark: 0.65 });
  const water = new THREE.Mesh(new THREE.CylinderGeometry(1.62, 1.62, 0.1, 16), m.fountainWater);
  water.position.set(0, 0.64, 0);
  g.add(water);
  addMesh(g, new THREE.CylinderGeometry(0.32, 0.48, 1.35, 8), m.stoneWall, [0, 1.15, 0]);
  addMesh(g, new THREE.CylinderGeometry(0.95, 0.52, 0.28, 8), m.stoneWall, [0, 1.65, 0]);
  addMesh(g, new THREE.CylinderGeometry(0.16, 0.26, 0.72, 8), m.stoneWall, [0, 2.1, 0]);
  const topWater = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.76, 0.06, 12), m.fountainWater);
  topWater.position.set(0, 1.78, 0);
  g.add(topWater);
  return g;
}

/** Twin-Tower Medieval Gatehouse & Crenellated Stone City Wall. */
export function buildGatehouseAndWalls(
  m: DemoMaterials,
  origin: [number, number, number],
  lights: AnchorPoint[],
) {
  const g = new THREE.Group();
  g.position.set(...origin);
  g.rotation.y = 0.56; // Angled nicely on front-left edge

  // Twin circular stone towers
  for (const sx of [-1, 1]) {
    const tx = sx * 2.15;
    addMesh(g, new THREE.CylinderGeometry(1.18, 1.34, 4.3, 12), m.stoneWall, [tx, 2.15, 0], [0, 0, 0], { bottomDark: 0.58 });
    addMesh(g, new THREE.CylinderGeometry(1.32, 1.24, 0.55, 12), m.stoneDark, [tx, 4.4, 0]);
    addMesh(g, new THREE.ConeGeometry(1.52, 2.1, 12), m.roofSlate, [tx, 5.7, 0], [0, 0, 0], { bottomDark: 0.72 });
    addMesh(g, new THREE.OctahedronGeometry(0.12, 0), m.gold, [tx, 6.82, 0]);
  }

  // Gate bridge span + battlements
  addMesh(g, new THREE.BoxGeometry(3.2, 2.1, 1.65), m.stoneWall, [0, 2.9, 0], [0, 0, 0], { bottomDark: 0.64 });
  addMesh(g, new THREE.BoxGeometry(1.8, 1.85, 1.72), m.woodDark, [0, 0.95, 0]); // Portcullis / wood doors
  for (let i = -2; i <= 2; i++) {
    addMesh(g, new THREE.BoxGeometry(0.42, 0.45, 0.36), m.stoneDark, [i * 0.68, 4.15, 0.68]);
    addMesh(g, new THREE.BoxGeometry(0.42, 0.45, 0.36), m.stoneDark, [i * 0.68, 4.15, -0.68]);
  }

  // Extending curtain walls on both sides
  for (const dir of [-1, 1]) {
    const wallLen = 7.5;
    const wx = dir * (2.15 + wallLen * 0.5 + 0.5);
    addMesh(g, new THREE.BoxGeometry(wallLen, 2.9, 1.15), m.stoneWall, [wx, 1.45, 0], [0, 0, 0], { bottomDark: 0.58 });
    addMesh(g, new THREE.BoxGeometry(wallLen, 0.25, 1.32), m.stoneDark, [wx, 2.98, 0]);
    for (let k = -3; k <= 3; k++) {
      addMesh(g, new THREE.BoxGeometry(0.55, 0.45, 0.34), m.stoneDark, [wx + k * 1.0, 3.28, 0.48]);
      addMesh(g, new THREE.BoxGeometry(0.55, 0.45, 0.34), m.stoneDark, [wx + k * 1.0, 3.28, -0.48]);
    }
  }

  // Gate lanterns in world coordinates
  const cos = Math.cos(g.rotation.y);
  const sin = Math.sin(g.rotation.y);
  for (const lx of [-1.25, 1.25]) {
    const lz = 1.1;
    const wx = origin[0] + lx * cos + lz * sin;
    const wz = origin[2] - lx * sin + lz * cos;
    const lg = new THREE.Group();
    lg.position.set(lx, 0, lz);
    addMesh(lg, new THREE.CylinderGeometry(0.05, 0.06, 1.4, 6), m.iron, [0, 0.7, 0]);
    const bulb = new THREE.Mesh(new THREE.OctahedronGeometry(0.12, 0), m.lanternFlame);
    bulb.position.set(0, 1.48, 0);
    lg.add(bulb);
    g.add(lg);
    lights.push({ x: wx, y: origin[1] + 1.5, z: wz, color: '#ffab48', intensity: 3.0, distance: 10 });
  }

  return g;
}

/** Foreground Multi-Arch Stone River Bridge. */
export function buildStoneArchBridge(
  m: DemoMaterials,
  origin: [number, number, number],
  rotY: number,
  lights: AnchorPoint[],
) {
  const g = new THREE.Group();
  g.position.set(...origin);
  g.rotation.y = rotY;

  const span = 12.2;
  const width = 3.2;
  // Arched deck built from segmented tilted planks for natural stone camber
  const segs = 12;
  for (let i = 0; i < segs; i++) {
    const t0 = i / segs - 0.5;
    const t1 = (i + 1) / segs - 0.5;
    const tm = (t0 + t1) * 0.5;
    const segLen = span / segs + 0.08;
    const y0 = Math.cos(t0 * Math.PI) * 1.15;
    const y1 = Math.cos(t1 * Math.PI) * 1.15;
    const ym = (y0 + y1) * 0.5;
    const tilt = Math.atan2(y1 - y0, span / segs);

    addMesh(
      g,
      new THREE.BoxGeometry(segLen, 0.45, width),
      m.cobble,
      [tm * span, ym + 0.55, 0],
      [0, 0, tilt],
      { bottomDark: 0.7 },
    );
    // Low stone parapets on front/back edges
    for (const sz of [-1, 1]) {
      addMesh(
        g,
        new THREE.BoxGeometry(segLen, 0.65, 0.28),
        m.stoneWall,
        [tm * span, ym + 1.0, sz * (width * 0.5 - 0.14)],
        [0, 0, tilt],
        { bottomDark: 0.65 },
      );
    }
  }

  // Stone piers resting in river water + arch support spandrels
  for (const px of [-4.6, -1.6, 1.6, 4.6]) {
    const archH = Math.cos((px / span) * Math.PI) * 1.15 + 0.65;
    addMesh(
      g,
      new THREE.BoxGeometry(0.95, archH + 1.1, width + 0.35),
      m.stoneDark,
      [px, (archH - 1.1) * 0.5, 0],
      [0, 0, 0],
      { bottomDark: 0.5 },
    );
  }

  // 4 Bridge lanterns on stone posts
  const cos = Math.cos(rotY);
  const sin = Math.sin(rotY);
  for (const lx of [-4.4, 4.4]) {
    for (const sz of [-1, 1]) {
      const lz = sz * (width * 0.5 - 0.14);
      const ly = Math.cos((lx / span) * Math.PI) * 1.15 + 1.3;
      const wx = origin[0] + lx * cos + lz * sin;
      const wz = origin[2] - lx * sin + lz * cos;
      const post = new THREE.Group();
      post.position.set(lx, ly, lz);
      addMesh(post, new THREE.CylinderGeometry(0.04, 0.05, 0.72, 6), m.iron, [0, 0.36, 0]);
      const bulb = new THREE.Mesh(new THREE.OctahedronGeometry(0.1, 0), m.lanternFlame);
      bulb.position.set(0, 0.78, 0);
      post.add(bulb);
      g.add(post);
      lights.push({ x: wx, y: origin[1] + ly + 0.8, z: wz, color: '#ffae45', intensity: 2.3, distance: 8.5 });
    }
  }

  return g;
}

/** Versatile Medieval Half-Timbered House / Bakery / Tavern. */
export function buildMedievalBuilding(
  m: DemoMaterials,
  opts: {
    origin: [number, number, number];
    rotY?: number;
    w: number;
    d: number;
    h1: number;
    h2: number;
    plaster: THREE.Material;
    roof: THREE.Material;
    hasChimney?: boolean;
    hasSign?: boolean;
    hasOven?: boolean;
    lights: AnchorPoint[];
    smokes: AnchorPoint[];
  },
) {
  const g = new THREE.Group();
  g.position.set(...opts.origin);
  const rotY = opts.rotY ?? 0;
  g.rotation.y = rotY;

  // Stone foundation skirt
  addMesh(
    g,
    new THREE.BoxGeometry(opts.w + 0.24, 0.45, opts.d + 0.24),
    m.stoneDark,
    [0, 0.225, 0],
    [0, 0, 0],
    { bottomDark: 0.56 },
  );
  // Ground floor
  addMesh(
    g,
    new THREE.BoxGeometry(opts.w, opts.h1, opts.d),
    m.stoneWall,
    [0, 0.45 + opts.h1 * 0.5, 0],
    [0, 0, 0],
    { bottomDark: 0.66 },
  );
  // Overhanging half-timbered upper floor
  const uw = opts.w + 0.22;
  const ud = opts.d + 0.22;
  const y2 = 0.45 + opts.h1;
  addMesh(
    g,
    new THREE.BoxGeometry(uw, opts.h2, ud),
    opts.plaster,
    [0, y2 + opts.h2 * 0.5, 0],
    [0, 0, 0],
    { bottomDark: 0.72 },
  );
  addHalfTimberFrames(g, uw, opts.h2, ud, y2, m.woodDark);

  // Steep pitched roof
  const roofH = Math.max(1.3, opts.w * 0.46);
  addMesh(
    g,
    createPitchedRoofGeo(uw, ud, roofH, 0.24),
    opts.roof,
    [0, y2 + opts.h2 - 0.02, 0],
    [0, 0, 0],
    { bottomDark: 0.72 },
  );

  // Front wood door + step
  addMesh(g, new THREE.BoxGeometry(0.74, 1.15, 0.16), m.woodDark, [0, 1.02, opts.d * 0.5 + 0.02]);
  addMesh(g, new THREE.BoxGeometry(1.1, 0.18, 0.45), m.stoneDark, [0, 0.09, opts.d * 0.5 + 0.25]);

  // Glowing windows
  addWindowWithBox(g, m, [-uw * 0.24, y2 + opts.h2 * 0.52, ud * 0.5 + 0.03], 0, true);
  addWindowWithBox(g, m, [uw * 0.24, y2 + opts.h2 * 0.52, ud * 0.5 + 0.03], 0, true);
  addWindowWithBox(g, m, [uw * 0.5 + 0.03, y2 + opts.h2 * 0.52, 0], Math.PI / 2, false);

  if (opts.hasChimney) {
    const cx = opts.w * 0.28;
    const cz = -opts.d * 0.22;
    const topY = y2 + opts.h2 + roofH + 0.45;
    addMesh(g, new THREE.BoxGeometry(0.55, roofH + 1.2, 0.55), m.stoneDark, [cx, topY - (roofH + 1.2) * 0.5, cz]);
    const cos = Math.cos(rotY);
    const sin = Math.sin(rotY);
    opts.smokes.push({
      x: opts.origin[0] + cx * cos + cz * sin,
      y: opts.origin[1] + topY + 0.25,
      z: opts.origin[2] - cx * sin + cz * cos,
    });
  }

  if (opts.hasOven) {
    // Glowing brick bakery dome beside building
    addMesh(g, new THREE.CylinderGeometry(0.68, 0.75, 0.85, 10), m.stoneDark, [opts.w * 0.5 + 0.65, 0.45, 0.2]);
    addMesh(g, new THREE.SphereGeometry(0.68, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), m.roofTerra, [opts.w * 0.5 + 0.65, 0.85, 0.2]);
    const glow = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.34, 0.25), m.lanternFlame);
    glow.position.set(opts.w * 0.5 + 0.65, 0.58, 0.86);
    g.add(glow);
    const cos = Math.cos(rotY);
    const sin = Math.sin(rotY);
    const lx = opts.w * 0.5 + 0.65;
    const lz = 1.2;
    opts.lights.push({
      x: opts.origin[0] + lx * cos + lz * sin,
      y: opts.origin[1] + 0.75,
      z: opts.origin[2] - lx * sin + lz * cos,
      color: '#ff9638',
      intensity: 2.8,
      distance: 8,
    });
  }

  if (opts.hasSign) {
    addMesh(g, new THREE.BoxGeometry(0.08, 0.08, 0.65), m.iron, [0.55, 2.05, opts.d * 0.5 + 0.32]);
    addMesh(g, new THREE.BoxGeometry(0.06, 0.42, 0.46), m.woodWarm, [0.55, 1.78, opts.d * 0.5 + 0.52]);
  }

  // Front door sconce light
  const cos = Math.cos(rotY);
  const sin = Math.sin(rotY);
  const lz = opts.d * 0.5 + 0.28;
  const bulb = new THREE.Mesh(new THREE.OctahedronGeometry(0.09, 0), m.lanternFlame);
  bulb.position.set(-0.55, 1.75, opts.d * 0.5 + 0.14);
  g.add(bulb);
  opts.lights.push({
    x: opts.origin[0] - 0.55 * cos + lz * sin,
    y: opts.origin[1] + 1.75,
    z: opts.origin[2] + 0.55 * sin + lz * cos,
    color: '#ffae48',
    intensity: 1.9,
    distance: 7.5,
  });

  return g;
}

/** Colorful Striped Market Stall with crates, barrels & baskets. */
export function buildMarketStall(
  m: DemoMaterials,
  origin: [number, number, number],
  rotY: number,
  variant: 'red' | 'blue' | 'gold',
) {
  const g = new THREE.Group();
  g.position.set(...origin);
  g.rotation.y = rotY;

  const awningMat =
    variant === 'red' ? m.awningRed : variant === 'blue' ? m.awningBlue : m.awningGold;

  // 4 corner posts
  for (const sx of [-0.92, 0.92]) {
    for (const sz of [-0.55, 0.55]) {
      addMesh(g, new THREE.CylinderGeometry(0.055, 0.065, 1.65, 6), m.woodDark, [sx, 0.82, sz]);
    }
  }
  // Wooden counter + wares
  addMesh(g, new THREE.BoxGeometry(1.85, 0.58, 0.85), m.woodWarm, [0, 0.32, 0.08], [0, 0, 0], { bottomDark: 0.65 });
  // Sloped fabric canopy
  addMesh(g, new THREE.BoxGeometry(2.15, 0.07, 1.45), awningMat, [0, 1.68, 0], [0.22, 0, 0]);
  // Crates & barrel beside stall
  addMesh(g, new THREE.BoxGeometry(0.42, 0.42, 0.42), m.woodWarm, [-1.22, 0.21, 0.15], [0, 0.3, 0]);
  addMesh(g, new THREE.CylinderGeometry(0.22, 0.2, 0.52, 10), m.woodDark, [1.22, 0.26, -0.1]);
  // Colorful goods on counter
  for (let i = -2; i <= 2; i++) {
    const good = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.11, 0),
      i % 2 === 0 ? m.flowerGold : m.flowerCoral,
    );
    good.position.set(i * 0.32, 0.68, 0.15);
    g.add(good);
  }
  return g;
}

/** Harbor Stone Quay Wall, Timber Pier & Docked Sailing Boat. */
export function buildHarborAndBoat(
  m: DemoMaterials,
  origin: [number, number, number],
  lights: AnchorPoint[],
) {
  const g = new THREE.Group();
  g.position.set(...origin);

  // Stepped stone harbor quay platform
  addMesh(g, new THREE.BoxGeometry(7.2, 1.3, 4.6), m.stoneWall, [0, 0.15, 0], [0, 0, 0], { bottomDark: 0.5 });
  addMesh(g, new THREE.BoxGeometry(7.3, 0.2, 4.7), m.cobble, [0, 0.85, 0], [0, 0, 0], { bottomDark: 0.72 });

  // Timber pier jutting out over the river
  addMesh(g, new THREE.BoxGeometry(2.6, 0.16, 4.4), m.woodWarm, [-0.8, 0.82, 4.2], [0, 0, 0], { bottomDark: 0.75 });
  for (const sx of [-1.8, 0.2]) {
    for (const sz of [2.5, 4.2, 5.9]) {
      addMesh(g, new THREE.CylinderGeometry(0.11, 0.12, 1.8, 8), m.woodDark, [sx, 0.05, sz]);
    }
  }
  // Stacked cargo crates & barrels on quay
  addMesh(g, new THREE.BoxGeometry(0.7, 0.65, 0.7), m.woodWarm, [1.6, 1.28, 0.8], [0, 0.2, 0]);
  addMesh(g, new THREE.BoxGeometry(0.55, 0.55, 0.55), m.woodDark, [2.25, 1.22, 0.65], [0, -0.4, 0]);
  addMesh(g, new THREE.BoxGeometry(0.5, 0.5, 0.5), m.woodWarm, [1.85, 1.85, 0.75], [0, 0.1, 0]);
  for (let i = 0; i < 3; i++) {
    addMesh(g, new THREE.CylinderGeometry(0.24, 0.22, 0.6, 10), m.woodDark, [-2.3 + i * 0.52, 1.25, 1.4]);
  }

  // Quay lantern
  addLantern(g, m, [-1.8, 0.9, 5.9], lights, new THREE.Vector3(...origin), 2.8);

  // Wooden harbor boat (returned separately so it can bob on the water!)
  const boat = new THREE.Group();
  boat.position.set(origin[0] - 3.6, -0.18, origin[2] + 5.2);
  boat.rotation.y = -0.95;
  addMesh(boat, new THREE.BoxGeometry(1.55, 0.75, 4.1), m.woodDark, [0, 0.25, 0], [0, 0, 0], { bottomDark: 0.55 });
  addMesh(boat, new THREE.ConeGeometry(0.85, 1.35, 4), m.woodDark, [0, 0.28, 2.55], [Math.PI / 2, Math.PI / 4, 0]);
  addMesh(boat, new THREE.BoxGeometry(1.3, 0.15, 3.6), m.woodWarm, [0, 0.62, 0]);
  // Mast & billowing sail
  addMesh(boat, new THREE.CylinderGeometry(0.08, 0.11, 4.1, 8), m.woodDark, [0, 2.55, 0.15]);
  addMesh(boat, new THREE.BoxGeometry(2.3, 0.08, 0.08), m.woodWarm, [0, 3.85, 0.2]);
  const sailGeo = new THREE.PlaneGeometry(2.1, 2.2, 8, 8);
  const pos = sailGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const belly = Math.cos((x / 1.1) * Math.PI * 0.5) * Math.cos((y / 1.15) * Math.PI * 0.5) * 0.45;
    pos.setZ(i, belly);
  }
  sailGeo.computeVertexNormals();
  addMesh(boat, sailGeo, m.sailCanvas, [0, 2.75, 0.28]);
  // Boat lantern
  const bBulb = new THREE.Mesh(new THREE.OctahedronGeometry(0.1, 0), m.lanternFlame);
  bBulb.position.set(0, 1.05, 2.05);
  boat.add(bBulb);

  return { quay: g, boat };
}

/** Wooden Horse Cart that drives along the main cobblestone street. */
export function buildHorseCart(m: DemoMaterials) {
  const g = new THREE.Group();
  // Cart bed
  addMesh(g, new THREE.BoxGeometry(0.95, 0.38, 1.45), m.woodWarm, [0, 0.52, -0.3]);
  // Cargo sacks/crates
  addMesh(g, new THREE.BoxGeometry(0.45, 0.35, 0.45), m.woodDark, [-0.18, 0.85, -0.45]);
  addMesh(g, new THREE.CylinderGeometry(0.2, 0.18, 0.42, 8), m.woodWarm, [0.22, 0.88, -0.18]);
  // Wheels
  for (const sx of [-0.54, 0.54]) {
    addMesh(g, new THREE.CylinderGeometry(0.32, 0.32, 0.1, 12), m.woodDark, [sx, 0.32, -0.3], [0, 0, Math.PI / 2]);
  }
  // Draft horse in front
  const horseMat = new THREE.MeshStandardMaterial({ color: '#7e4d30', roughness: 0.8 });
  addMesh(g, new THREE.BoxGeometry(0.44, 0.48, 0.95), horseMat, [0, 0.68, 0.95]);
  addMesh(g, new THREE.BoxGeometry(0.28, 0.46, 0.36), horseMat, [0, 1.02, 1.38], [0.4, 0, 0]);
  for (const lx of [-0.14, 0.14]) {
    for (const lz of [0.62, 1.24]) {
      addMesh(g, new THREE.BoxGeometry(0.1, 0.48, 0.1), horseMat, [lx, 0.24, lz]);
    }
  }
  return g;
}
