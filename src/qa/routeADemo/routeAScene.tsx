import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import {
  createStylizedWaterMaterial,
  makePbrMaterial,
  TiltShiftVignetteShader,
} from './routeAMaterials.ts';
import {
  buildClocktowerHall,
  buildGatehouseAndWalls,
  buildHarborAndBoat,
  buildHorseCart,
  buildMarketStall,
  buildMedievalBuilding,
  buildPlazaFountain,
  buildStoneArchBridge,
  createDemoMaterials,
  type AnchorPoint,
} from './routeABuildings.ts';

export type LightingPreset = 'golden' | 'noon' | 'dusk';

export interface RouteASceneProps {
  preset: LightingPreset;
  postFx: boolean;
  initialView?: 'overview' | 'plaza';
  cameraActionTick: { action: 'reset' | 'zoomIn' | 'zoomOut' | 'plaza'; tick: number };
  onStats?: (stats: { calls: number; triangles: number; treesLoaded: number }) => void;
}

function riverCenterZ(x: number) {
  return 13.6 + Math.sin(x * 0.09 + 0.5) * 2.1 + Math.max(0, x) * 0.08;
}

function riverHalfWidth(x: number) {
  return 3.2 + Math.max(0, (x - 4) * 0.14);
}

function terrainHeight(x: number, z: number) {
  const rz = riverCenterZ(x);
  const hw = riverHalfWidth(x);
  const dist = Math.abs(z - rz);
  if (dist < hw) {
    const t = dist / hw;
    return -1.45 * (1 - t * t);
  }
  const bankFade = THREE.MathUtils.clamp((dist - hw) / 2.2, 0, 1);
  // Gentle hills behind town (negative z) and across river
  const backdropHill = z < -13 ? Math.pow((-13 - z) * 0.18, 1.35) * 0.55 : 0;
  const rolling =
    (Math.sin(x * 0.11) * Math.cos(z * 0.12) * 0.35 +
      Math.sin(x * 0.24 + 1.2) * 0.12) *
    THREE.MathUtils.clamp((Math.hypot(x, z) - 7) / 10, 0, 1);
  // Keep central town plaza & street level flat and crisp
  const inTownCore = Math.hypot(x * 0.72, z + 1.5) < 12.5 ? 0 : 1;
  return (0.28 + backdropHill + rolling * inTownCore) * bankFade;
}

function isPlazaOrRoad(x: number, z: number) {
  // Central civic cobblestone plaza
  if (Math.hypot(x, z + 0.5) < 6.4) return true;
  // Street from Gatehouse (-14, 6) to Plaza (0, 0)
  const dGate = pointToSegmentDist(x, z, -15, 7, 0, 0.5);
  if (dGate < 1.85) return true;
  // Street from Plaza (0, 0) south-east toward Bridge (3.5, 11.5)
  const dBridge = pointToSegmentDist(x, z, 0, 1.5, 4.5, 12);
  if (dBridge < 1.8) return true;
  // Street from Plaza east to Harbor (12, 5.5)
  const dHarbor = pointToSegmentDist(x, z, 0.5, 0.5, 11.5, 5.5);
  if (dHarbor < 1.65) return true;
  // Street north-east toward residential & tavern block
  const dNorth = pointToSegmentDist(x, z, -5, -1, 10, -5);
  if (dNorth < 1.55) return true;
  return false;
}

function pointToSegmentDist(px: number, pz: number, x1: number, z1: number, x2: number, z2: number) {
  const dx = x2 - x1;
  const dz = z2 - z1;
  const len2 = dx * dx + dz * dz || 1;
  const t = THREE.MathUtils.clamp(((px - x1) * dx + (pz - z1) * dz) / len2, 0, 1);
  return Math.hypot(px - (x1 + t * dx), pz - (z1 + t * dz));
}

function buildTerrainMesh() {
  const geo = new THREE.PlaneGeometry(92, 72, 180, 140);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);

  const cGrass = new THREE.Color('#70a04a');
  const cLush = new THREE.Color('#86b458');
  const cBank = new THREE.Color('#c7ae7c');
  const cBed = new THREE.Color('#4d6859');
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = terrainHeight(x, z);
    pos.setY(i, y);

    const rz = riverCenterZ(x);
    const hw = riverHalfWidth(x);
    const dist = Math.abs(z - rz);
    if (dist < hw * 0.72) {
      tmp.copy(cBed);
    } else if (dist < hw + 1.15) {
      const f = THREE.MathUtils.clamp((dist - hw * 0.72) / (hw * 0.28 + 1.15), 0, 1);
      tmp.copy(cBed).lerp(cBank, f);
    } else if (dist < hw + 2.5) {
      const f = THREE.MathUtils.clamp((dist - (hw + 1.15)) / 1.35, 0, 1);
      tmp.copy(cBank).lerp(cGrass, f);
    } else {
      const patch = Math.sin(x * 0.19) * Math.cos(z * 0.17) * 0.5 + 0.5;
      tmp.copy(cGrass).lerp(cLush, patch);
    }
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const mat = makePbrMaterial('grass', {
    color: '#ffffff',
    vertexColors: true,
    roughness: 0.92,
    bumpScale: 0.04,
    repeat: [14, 11],
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  return mesh;
}

function buildCobbleRoadsMesh() {
  const group = new THREE.Group();
  const cobbleMat = makePbrMaterial('cobble', {
    color: '#e0d6c6',
    roughness: 0.88,
    bumpScale: 0.06,
    repeat: [5, 5],
  });
  cobbleMat.polygonOffset = true;
  cobbleMat.polygonOffsetFactor = -2;
  cobbleMat.polygonOffsetUnits = -4;

  // Central Plaza Disc
  const plazaGeo = new THREE.CylinderGeometry(6.5, 6.7, 0.08, 36);
  const plaza = new THREE.Mesh(plazaGeo, cobbleMat);
  plaza.position.set(0, 0.29, -0.5);
  plaza.receiveShadow = true;
  group.add(plaza);

  // Stone curb ring around plaza
  const curbMat = makePbrMaterial('stone', { color: '#c4bcb0', roughness: 0.9, repeat: [12, 1] });
  const curbGeo = new THREE.TorusGeometry(6.55, 0.16, 6, 48);
  curbGeo.rotateX(Math.PI / 2);
  const curb = new THREE.Mesh(curbGeo, curbMat);
  curb.position.set(0, 0.34, -0.5);
  curb.receiveShadow = true;
  curb.castShadow = true;
  group.add(curb);

  // Curved street strips connecting landmarks
  const addStreet = (pts: [number, number][], width: number, repeatLen: number) => {
    const curve = new THREE.CatmullRomCurve3(
      pts.map(([x, z]) => new THREE.Vector3(x, terrainHeight(x, z) + 0.06, z)),
    );
    const segs = 36;
    const roadPts = curve.getPoints(segs);
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];

    for (let i = 0; i <= segs; i++) {
      const p = roadPts[i];
      const tangent = curve.getTangent(i / segs);
      const nx = -tangent.z;
      const nz = tangent.x;
      const len = Math.hypot(nx, nz) || 1;
      const rx = (nx / len) * (width * 0.5);
      const rz = (nz / len) * (width * 0.5);
      positions.push(p.x - rx, p.y, p.z - rz);
      positions.push(p.x + rx, p.y, p.z + rz);
      const v = (i / segs) * repeatLen;
      uvs.push(0, v, 1, v);
      if (i < segs) {
        const b = i * 2;
        indices.push(b, b + 2, b + 1, b + 1, b + 2, b + 3);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    const stMat = makePbrMaterial('cobble', {
      color: '#d9cfbe',
      roughness: 0.9,
      bumpScale: 0.05,
      side: THREE.DoubleSide,
    });
    stMat.polygonOffset = true;
    stMat.polygonOffsetFactor = -3;
    const mesh = new THREE.Mesh(geo, stMat);
    mesh.receiveShadow = true;
    group.add(mesh);
  };

  addStreet(
    [
      [-14.5, 4.8],
      [-9.5, 2.8],
      [-4.2, 1.2],
      [0, -0.2],
    ],
    2.9,
    6,
  );
  addStreet(
    [
      [0, 0.5],
      [1.8, 5.2],
      [2.6, 8.6],
    ],
    2.7,
    3.5,
  );
  addStreet(
    [
      [5.0, 18.8],
      [6.8, 22.0],
      [10.5, 25.0],
    ],
    2.6,
    3.5,
  );
  addStreet(
    [
      [0.5, -0.2],
      [6.4, 2.2],
      [11.4, 5.8],
    ],
    2.4,
    4,
  );
  addStreet(
    [
      [-5.2, -1.2],
      [1.5, -3.5],
      [9.5, -4.6],
    ],
    2.3,
    4.5,
  );

  return group;
}

function buildWaterRibbonMesh(waterMat: THREE.ShaderMaterial) {
  const segX = 120;
  const segZ = 18;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let ix = 0; ix <= segX; ix++) {
    const x = -46 + (ix / segX) * 92;
    const rz = riverCenterZ(x);
    const hw = riverHalfWidth(x) + 0.6;
    for (let iz = 0; iz <= segZ; iz++) {
      const v = iz / segZ;
      const z = rz + (v - 0.5) * hw * 2;
      positions.push(x, -0.18, z);
      uvs.push(ix / segX, v);
    }
  }
  const row = segZ + 1;
  for (let ix = 0; ix < segX; ix++) {
    for (let iz = 0; iz < segZ; iz++) {
      const a = ix * row + iz;
      const b = (ix + 1) * row + iz;
      const c = ix * row + (iz + 1);
      const d = (ix + 1) * row + (iz + 1);
      indices.push(a, c, b, b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, waterMat);
}

/** GPU-instanced swaying grass tufts & wildflowers for tactile miniature ground richness. */
function buildInstancedMeadow(timeUniform: { value: number }) {
  const group = new THREE.Group();

  // Tapered grass tuft geometry (2 crossed curved blades)
  const bladeGeo = new THREE.PlaneGeometry(0.18, 0.42, 1, 2);
  bladeGeo.translate(0, 0.21, 0);
  const pos = bladeGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    if (pos.getY(i) > 0.35) pos.setX(i, pos.getX(i) * 0.25);
  }
  bladeGeo.computeVertexNormals();

  const grassMat = new THREE.MeshStandardMaterial({
    color: '#82b552',
    roughness: 0.85,
    side: THREE.DoubleSide,
  });
  grassMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = timeUniform;
    shader.vertexShader =
      `uniform float uTime;\n` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         vec4 instOrigin = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
         float bend = max(0.0, position.y) * 0.28;
         transformed.x += sin(uTime * 1.9 + instOrigin.x * 0.55 + instOrigin.z * 0.45) * bend;
         transformed.z += cos(uTime * 1.5 + instOrigin.z * 0.5) * bend * 0.6;`,
      );
  };

  const grassCount = 3400;
  const grassMesh = new THREE.InstancedMesh(bladeGeo, grassMat, grassCount);
  grassMesh.receiveShadow = true;

  const flowerGeo = new THREE.DodecahedronGeometry(0.11, 0);
  const flowerMat = new THREE.MeshStandardMaterial({ roughness: 0.72 });
  const flowerCount = 460;
  const flowerMesh = new THREE.InstancedMesh(flowerGeo, flowerMat, flowerCount);

  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  const flowerPalette = ['#f3cb57', '#eb7a64', '#f4efe2', '#95b2e8'];

  let gi = 0;
  let fi = 0;
  let seed = 101;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (let tries = 0; tries < 14000 && (gi < grassCount || fi < flowerCount); tries++) {
    const x = (rand() - 0.5) * 66;
    const z = (rand() - 0.5) * 52;
    const distRiver = Math.abs(z - riverCenterZ(x));
    if (distRiver < riverHalfWidth(x) + 1.2) continue;
    if (isPlazaOrRoad(x, z)) continue;
    // Skip directly under main building pads
    if (Math.hypot(x, z + 8.5) < 4.2) continue;
    if (Math.hypot(x - 11.5, z - 4.2) < 4.0) continue;

    const y = terrainHeight(x, z);
    if (gi < grassCount) {
      dummy.position.set(x, y - 0.02, z);
      dummy.rotation.set(0, rand() * Math.PI, 0);
      const sc = 0.75 + rand() * 0.85;
      dummy.scale.set(sc, sc * (0.8 + rand() * 0.5), sc);
      dummy.updateMatrix();
      grassMesh.setMatrixAt(gi, dummy.matrix);
      color.set('#7db14f').offsetHSL((rand() - 0.5) * 0.05, (rand() - 0.5) * 0.1, (rand() - 0.5) * 0.08);
      grassMesh.setColorAt(gi, color);
      gi++;
    } else if (fi < flowerCount && rand() > 0.6) {
      dummy.position.set(x, y + 0.12, z);
      dummy.rotation.set(0, rand() * Math.PI, 0);
      dummy.scale.setScalar(0.7 + rand() * 0.7);
      dummy.updateMatrix();
      flowerMesh.setMatrixAt(fi, dummy.matrix);
      flowerMesh.setColorAt(fi, color.set(flowerPalette[fi % flowerPalette.length]));
      fi++;
    }
  }
  grassMesh.count = gi;
  grassMesh.instanceMatrix.needsUpdate = true;
  if (grassMesh.instanceColor) grassMesh.instanceColor.needsUpdate = true;
  flowerMesh.count = fi;
  flowerMesh.instanceMatrix.needsUpdate = true;
  if (flowerMesh.instanceColor) flowerMesh.instanceColor.needsUpdate = true;

  group.add(grassMesh);
  group.add(flowerMesh);
  return group;
}

/** Stylized animated villager strolling the town. */
function createVillagerWalker(tunicColor: string, hatColor: string | null) {
  const g = new THREE.Group();
  const skinMat = new THREE.MeshStandardMaterial({ color: '#f0c8a4', roughness: 0.75 });
  const tunicMat = new THREE.MeshStandardMaterial({ color: tunicColor, roughness: 0.82 });
  const legMat = new THREE.MeshStandardMaterial({ color: '#4d3a2c', roughness: 0.85 });

  const legL = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.34, 0.11), legMat);
  legL.position.set(-0.08, 0.17, 0);
  legL.castShadow = true;
  const legR = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.34, 0.11), legMat);
  legR.position.set(0.08, 0.17, 0);
  legR.castShadow = true;
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.19, 0.44, 8), tunicMat);
  torso.position.set(0, 0.54, 0);
  torso.castShadow = true;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), skinMat);
  head.position.set(0, 0.88, 0);
  head.castShadow = true;

  g.add(legL, legR, torso, head);
  if (hatColor) {
    const hatMat = new THREE.MeshStandardMaterial({ color: hatColor, roughness: 0.85 });
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.04, 10), hatMat);
    brim.position.set(0, 0.98, 0);
    const crown = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.18, 10), hatMat);
    crown.position.set(0, 1.07, 0);
    g.add(brim, crown);
  }
  return { root: g, legL, legR };
}

export function RouteAScene({ preset, postFx, initialView = 'overview', cameraActionTick, onStats }: RouteASceneProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const presetRef = useRef(preset);
  presetRef.current = preset;
  const postFxRef = useRef(postFx);
  postFxRef.current = postFx;

  const controlsRef = useRef<OrbitControls | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);

  useEffect(() => {
    const cam = cameraRef.current;
    const ctrl = controlsRef.current;
    if (!cam || !ctrl || cameraActionTick.tick === 0) return;
    if (cameraActionTick.action === 'reset') {
      cam.position.set(23, 24, 34);
      ctrl.target.set(0.5, 1.4, 3.2);
    } else if (cameraActionTick.action === 'plaza') {
      cam.position.set(9.5, 10.5, 13.5);
      ctrl.target.set(-0.8, 2.4, -2.5);
    } else if (cameraActionTick.action === 'zoomIn') {
      const dir = cam.position.clone().sub(ctrl.target);
      dir.multiplyScalar(0.78);
      if (dir.length() > 11) cam.position.copy(ctrl.target).add(dir);
    } else if (cameraActionTick.action === 'zoomOut') {
      const dir = cam.position.clone().sub(ctrl.target);
      dir.multiplyScalar(1.25);
      if (dir.length() < 62) cam.position.copy(ctrl.target).add(dir);
    }
    ctrl.update();
  }, [cameraActionTick]);

  useEffect(() => {
    const host = mountRef.current;
    if (!host) return;
    const width = host.clientWidth || 1280;
    const height = host.clientHeight || 800;

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    host.innerHTML = '';
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#d7e6ee');
    scene.fog = new THREE.FogExp2('#dfeaf0', 0.009);

    const camera = new THREE.PerspectiveCamera(32, width / height, 0.5, 220);
    if (initialView === 'plaza') {
      camera.position.set(9.5, 10.5, 13.5);
    } else {
      camera.position.set(23, 24, 34);
    }
    cameraRef.current = camera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    if (initialView === 'plaza') {
      controls.target.set(-0.8, 2.4, -2.5);
    } else {
      controls.target.set(0.5, 1.4, 3.2);
    }
    controls.minDistance = 11;
    controls.maxDistance = 62;
    controls.maxPolarAngle = Math.PI * 0.44;
    controls.minPolarAngle = Math.PI * 0.16;
    controls.update();
    controlsRef.current = controls;

    // Post-processing Composer: Render -> Subtle Warm Bloom -> Tilt-Shift Miniature -> ACES Output
    const composer = new EffectComposer(renderer);
    const renderPass = new RenderPass(scene, camera);
    const bloomPass = new UnrealBloomPass(new THREE.Vector2(width, height), 0.28, 0.55, 0.86);
    const tiltPass = new ShaderPass(TiltShiftVignetteShader);
    tiltPass.uniforms.uResolution.value.set(width, height);
    const outputPass = new OutputPass();
    composer.addPass(renderPass);
    composer.addPass(bloomPass);
    composer.addPass(tiltPass);
    composer.addPass(outputPass);

    // Three-point outdoor sky lighting
    const hemiLight = new THREE.HemisphereLight('#cfe8ff', '#6d7750', 0.82);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight('#fff0c8', 2.45);
    sunLight.position.set(28, 34, 22);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(2048, 2048);
    sunLight.shadow.camera.near = 2;
    sunLight.shadow.camera.far = 110;
    sunLight.shadow.camera.left = -30;
    sunLight.shadow.camera.right = 30;
    sunLight.shadow.camera.top = 28;
    sunLight.shadow.camera.bottom = -28;
    sunLight.shadow.bias = -0.0005;
    scene.add(sunLight);

    const fillLight = new THREE.DirectionalLight('#9abde8', 0.48);
    fillLight.position.set(-24, 14, -18);
    scene.add(fillLight);

    // Materials & Shared Uniforms
    const timeUniform = { value: 0 };
    const mats = createDemoMaterials();
    const waterMat = createStylizedWaterMaterial();
    const lights: AnchorPoint[] = [];
    const smokes: AnchorPoint[] = [];

    // 1. Terrain, Cobblestone Streets, Water & Swaying Meadow
    scene.add(buildTerrainMesh());
    scene.add(buildCobbleRoadsMesh());
    scene.add(buildWaterRibbonMesh(waterMat));
    scene.add(buildInstancedMeadow(timeUniform));

    // 2. Central Civic Square: Clocktower Town Hall + Fountain + Market Stalls
    scene.add(buildClocktowerHall(mats, [-1.2, 0.28, -7.8], lights, smokes));
    scene.add(buildPlazaFountain(mats, [0.2, 0.28, -0.4]));
    scene.add(buildMarketStall(mats, [-4.3, 0.28, -2.5], 0.5, 'red'));
    scene.add(buildMarketStall(mats, [4.6, 0.28, -2.2], -0.45, 'blue'));
    scene.add(buildMarketStall(mats, [-3.8, 0.28, 2.8], 2.5, 'gold'));
    scene.add(buildMarketStall(mats, [4.2, 0.28, 2.6], -2.4, 'red'));

    // 3. Front-Left Twin-Tower Gatehouse & City Walls (safely on dry bank)
    scene.add(buildGatehouseAndWalls(mats, [-14.2, 0.28, 4.2], lights));

    // 4. Foreground Multi-Arch Stone Bridge
    scene.add(buildStoneArchBridge(mats, [3.8, 0.2, 14.0], -1.24, lights));

    // 5. Lower-Right River Harbor & Sailing Boat
    const { quay, boat } = buildHarborAndBoat(mats, [12.5, 0.28, 6.8], lights);
    scene.add(quay);
    scene.add(boat);

    // 6. Surrounding Street-Facing Medieval Blocks (Bakery, Tavern, Townhouses)
    scene.add(
      buildMedievalBuilding(mats, {
        origin: [-8.6, 0.28, -6.2],
        rotY: 0.42,
        w: 3.4,
        d: 3.1,
        h1: 1.5,
        h2: 1.45,
        plaster: mats.plasterOchre,
        roof: mats.roofTerra,
        hasChimney: true,
        hasOven: true,
        lights,
        smokes,
      }),
    );
    scene.add(
      buildMedievalBuilding(mats, {
        origin: [7.8, 0.28, -6.4],
        rotY: -0.35,
        w: 4.1,
        d: 3.4,
        h1: 1.7,
        h2: 1.6,
        plaster: mats.plasterWarm,
        roof: mats.roofTerra,
        hasChimney: true,
        hasSign: true,
        lights,
        smokes,
      }),
    );
    scene.add(
      buildMedievalBuilding(mats, {
        origin: [11.6, 0.28, -1.8],
        rotY: -1.1,
        w: 3.1,
        d: 2.8,
        h1: 1.4,
        h2: 1.35,
        plaster: mats.plasterSage,
        roof: mats.roofSlate,
        hasChimney: true,
        lights,
        smokes,
      }),
    );
    scene.add(
      buildMedievalBuilding(mats, {
        origin: [-10.8, 0.28, -1.2],
        rotY: 1.15,
        w: 3.2,
        d: 2.8,
        h1: 1.4,
        h2: 1.35,
        plaster: mats.plasterWarm,
        roof: mats.roofTerra,
        hasChimney: true,
        lights,
        smokes,
      }),
    );
    scene.add(
      buildMedievalBuilding(mats, {
        origin: [15.4, 0.28, 1.5],
        rotY: -1.35,
        w: 3.4,
        d: 3.0,
        h1: 1.5,
        h2: 1.3,
        plaster: mats.plasterOchre,
        roof: mats.roofMoss,
        hasChimney: false,
        lights,
        smokes,
      }),
    );
    // Across-the-river cottage by bridge approach
    scene.add(
      buildMedievalBuilding(mats, {
        origin: [10.4, terrainHeight(10.4, 21.8), 21.8],
        rotY: -2.4,
        w: 3.0,
        d: 2.6,
        h1: 1.35,
        h2: 1.25,
        plaster: mats.plasterWarm,
        roof: mats.roofTerra,
        hasChimney: true,
        lights,
        smokes,
      }),
    );

    // 7. Create Warm PointLight Pool (up to 10 closest / primary lanterns)
    const pointLights: { light: THREE.PointLight; baseIntensity: number }[] = [];
    for (const anchor of lights.slice(0, 10)) {
      const pl = new THREE.PointLight(anchor.color ?? '#ffab48', anchor.intensity ?? 2.2, anchor.distance ?? 9, 1.6);
      pl.position.set(anchor.x, anchor.y, anchor.z);
      scene.add(pl);
      pointLights.push({ light: pl, baseIntensity: anchor.intensity ?? 2.2 });
    }

    // 8. Rising Chimney Smoke Particles
    const smokeGeo = new THREE.DodecahedronGeometry(0.28, 1);
    const smokeMat = new THREE.MeshStandardMaterial({
      color: '#f2ece3',
      transparent: true,
      opacity: 0.45,
      roughness: 1,
      depthWrite: false,
    });
    const smokeCount = Math.max(1, smokes.length * 5);
    const smokeMesh = new THREE.InstancedMesh(smokeGeo, smokeMat, smokeCount);
    scene.add(smokeMesh);

    // 9. Animated Horse Cart + Strolling Villagers
    const cart = buildHorseCart(mats);
    scene.add(cart);
    const cartCurve = new THREE.CatmullRomCurve3(
      [
        new THREE.Vector3(-13.8, 0.34, 4.4),
        new THREE.Vector3(-6.2, 0.34, 1.8),
        new THREE.Vector3(0.4, 0.34, 2.2),
        new THREE.Vector3(6.8, 0.34, 2.4),
        new THREE.Vector3(11.4, 1.08, 6.2),
      ],
      false,
    );

    const walkers = [
      { rig: createVillagerWalker('#b84d3b', '#87633c'), path: new THREE.CatmullRomCurve3([new THREE.Vector3(-3, 0.33, -3.5), new THREE.Vector3(3.5, 0.33, -3.2), new THREE.Vector3(3.2, 0.33, 2.8), new THREE.Vector3(-3.2, 0.33, 2.4)], true), speed: 0.06, phase: 0.1 },
      { rig: createVillagerWalker('#3d6c8e', null), path: new THREE.CatmullRomCurve3([new THREE.Vector3(-4.5, 0.33, 0.5), new THREE.Vector3(0.5, 0.33, 3.8), new THREE.Vector3(5.0, 0.33, 0.2), new THREE.Vector3(0.2, 0.33, -4.4)], true), speed: 0.055, phase: 0.45 },
      { rig: createVillagerWalker('#c9953b', '#5b422a'), path: new THREE.CatmullRomCurve3([new THREE.Vector3(2.2, 0.4, 8.0), new THREE.Vector3(3.8, 1.55, 13.8), new THREE.Vector3(5.4, 0.4, 19.5), new THREE.Vector3(3.8, 1.55, 13.8)], true), speed: 0.045, phase: 0.72 },
      { rig: createVillagerWalker('#5c8252', null), path: new THREE.CatmullRomCurve3([new THREE.Vector3(-7.2, 0.33, -4.8), new THREE.Vector3(-1.5, 0.33, -4.2), new THREE.Vector3(-2.0, 0.33, 0.8)], true), speed: 0.05, phase: 0.28 },
    ];
    for (const w of walkers) scene.add(w.rig.root);

    // 10. Load Real GLB Woodland Trees & Animals from public/models/
    const loader = new GLTFLoader();
    let treesLoaded = 0;
    const treePlacements: { x: number; z: number; scale: number; file: string; rot: number; tint?: string }[] = [
      { x: -18, z: -12, scale: 2.6, file: 'tree_oak.glb', rot: 0.4, tint: '#639644' },
      { x: -13, z: -14, scale: 2.9, file: 'tree_detailed.glb', rot: 1.2, tint: '#70a149' },
      { x: -6, z: -15, scale: 2.8, file: 'tree_pineRoundA.glb', rot: 2.1, tint: '#4a7a44' },
      { x: 2, z: -16, scale: 3.1, file: 'tree_oak.glb', rot: 0.8, tint: '#c58b3c' },
      { x: 11, z: -14, scale: 2.8, file: 'tree_pineRoundB.glb', rot: 1.5, tint: '#4f7f46' },
      { x: 17, z: -10, scale: 2.7, file: 'tree_detailed.glb', rot: 2.7, tint: '#6b9d47' },
      { x: 21, z: -4, scale: 2.5, file: 'tree_fat.glb', rot: 0.9, tint: '#79a84c' },
      { x: -19, z: -3, scale: 2.5, file: 'tree_pineRoundA.glb', rot: 1.9, tint: '#4b7b43' },
      { x: -22, z: 3, scale: 2.8, file: 'tree_oak.glb', rot: 0.3, tint: '#659444' },
      { x: -16, z: 16, scale: 2.6, file: 'tree_pineRoundB.glb', rot: 1.1, tint: '#4a7a44' },
      { x: -10, z: 20, scale: 2.8, file: 'tree_detailed.glb', rot: 2.4, tint: '#74a44b' },
      { x: -2, z: 22, scale: 2.6, file: 'tree_oak.glb', rot: 0.7, tint: '#cc9341' },
      { x: 15, z: 23, scale: 2.7, file: 'tree_pineRoundA.glb', rot: 1.6, tint: '#4b7b43' },
      { x: 22, z: 17, scale: 2.9, file: 'tree_detailed.glb', rot: 2.8, tint: '#689a46' },
      { x: 14, z: -6, scale: 2.2, file: 'tree_default.glb', rot: 0.2, tint: '#74a34c' },
      { x: -7, z: 4.5, scale: 2.1, file: 'tree_fat.glb', rot: 1.0, tint: '#78a84c' },
      { x: -16, z: -7, scale: 2.4, file: 'tree_detailed.glb', rot: 0.6, tint: '#c98e3d' },
      { x: 8, z: -11, scale: 2.3, file: 'tree_oak.glb', rot: 2.0, tint: '#639644' },
    ];

    const uniqueFiles = [...new Set(treePlacements.map((t) => t.file))];
    const glbGroup = new THREE.Group();
    scene.add(glbGroup);
    let cancelled = false;

    for (const file of uniqueFiles) {
      loader.load(
        `/public/models/woodland/${file}`,
        (gltf) => {
          if (cancelled) return;
          const template = gltf.scene;
          for (const tp of treePlacements) {
            if (tp.file !== file) continue;
            const inst = template.clone();
            const gy = terrainHeight(tp.x, tp.z);
            inst.position.set(tp.x, gy - 0.08, tp.z);
            inst.rotation.y = tp.rot;
            inst.scale.setScalar(tp.scale);
            inst.traverse((obj) => {
              if ((obj as THREE.Mesh).isMesh) {
                const mesh = obj as THREE.Mesh;
                mesh.castShadow = true;
                mesh.receiveShadow = true;
                const oldMat = mesh.material as THREE.MeshStandardMaterial;
                const matName = (oldMat?.name ?? '').toLowerCase();
                const isTrunk = matName.includes('bark') || matName.includes('trunk') || matName.includes('wood');
                mesh.material = new THREE.MeshStandardMaterial({
                  color: isTrunk
                    ? new THREE.Color('#6a4830')
                    : new THREE.Color(tp.tint ?? '#6a9d47'),
                  roughness: 0.88,
                  metalness: 0.02,
                });
              }
            });
            glbGroup.add(inst);
            treesLoaded++;
          }
        },
        undefined,
        () => {
          // Graceful fallback sphere-cluster tree if model path unavailable
          for (const tp of treePlacements) {
            if (tp.file !== file) continue;
            const fb = new THREE.Group();
            const gy = terrainHeight(tp.x, tp.z);
            fb.position.set(tp.x, gy, tp.z);
            const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.25, 1.4, 7), mats.woodDark);
            trunk.position.y = 0.7;
            trunk.castShadow = true;
            const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(1.15, 1), mats.foliageGreen);
            crown.position.y = 1.9;
            crown.castShadow = true;
            fb.add(trunk, crown);
            fb.scale.setScalar(tp.scale * 0.8);
            glbGroup.add(fb);
          }
        },
      );
    }

    // Load dog & sheep GLB for lively plaza companion
    for (const animal of [
      { file: 'dog.glb', pos: [-1.4, 0.33, 1.1] as [number, number, number], rot: 0.8, scale: 0.26 },
      { file: 'sheep.glb', pos: [-11.5, terrainHeight(-11.5, -8.5), -8.5] as [number, number, number], rot: -0.4, scale: 0.36 },
      { file: 'sheep.glb', pos: [-12.6, terrainHeight(-12.6, -7.6), -7.6] as [number, number, number], rot: 1.1, scale: 0.34 },
    ]) {
      loader.load(`/public/models/animals/${animal.file}`, (gltf) => {
        if (cancelled) return;
        const m = gltf.scene;
        m.position.set(...animal.pos);
        m.rotation.y = animal.rot;
        m.scale.setScalar(animal.scale);
        m.traverse((c) => {
          if ((c as THREE.Mesh).isMesh) {
            c.castShadow = true;
            c.receiveShadow = true;
          }
        });
        glbGroup.add(m);
      });
    }

    const onResize = () => {
      if (!host) return;
      const nw = host.clientWidth || 1280;
      const nh = host.clientHeight || 800;
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
      composer.setSize(nw, nh);
      bloomPass.resolution.set(nw, nh);
      tiltPass.uniforms.uResolution.value.set(nw, nh);
    };
    window.addEventListener('resize', onResize);

    const dummy = new THREE.Object3D();
    const clock = new THREE.Clock();
    let raf = 0;
    let lastStatsReport = -1;

    const animate = () => {
      raf = requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);
      timeUniform.value += dt;
      const t = timeUniform.value;

      // Apply selected lighting preset smoothly
      const mode = presetRef.current;
      if (mode === 'golden') {
        (scene.background as THREE.Color).set('#dfd0bc');
        (scene.fog as THREE.FogExp2).color.set('#e5d5bf');
        (scene.fog as THREE.FogExp2).density = 0.0042;
        sunLight.color.set('#ffd08a');
        sunLight.intensity = 2.85;
        sunLight.position.set(28, 22, 18);
        hemiLight.color.set('#d5e8ff');
        hemiLight.groundColor.set('#7a6b48');
        hemiLight.intensity = 0.86;
        waterMat.uniforms.uNight.value = 0.06;
        waterMat.uniforms.uSunColor.value.set('#ffe4a3');
        mats.windowGlow.emissiveIntensity = 1.25;
        mats.lanternFlame.emissiveIntensity = 2.1;
        bloomPass.strength = 0.24;
        for (const p of pointLights) p.light.intensity = p.baseIntensity * 0.72;
      } else if (mode === 'noon') {
        (scene.background as THREE.Color).set('#cfe6f4');
        (scene.fog as THREE.FogExp2).color.set('#d7ebf6');
        (scene.fog as THREE.FogExp2).density = 0.0038;
        sunLight.color.set('#fff8e6');
        sunLight.intensity = 2.55;
        sunLight.position.set(22, 38, 18);
        hemiLight.color.set('#d9f0ff');
        hemiLight.groundColor.set('#6d8552');
        hemiLight.intensity = 0.96;
        waterMat.uniforms.uNight.value = 0.0;
        waterMat.uniforms.uSunColor.value.set('#fffbe8');
        mats.windowGlow.emissiveIntensity = 0.25;
        mats.lanternFlame.emissiveIntensity = 0.8;
        bloomPass.strength = 0.14;
        for (const p of pointLights) p.light.intensity = p.baseIntensity * 0.2;
      } else {
        // Dusk & Warm Lanterns (#01 Torchlight / #06 Against the Storm look)
        (scene.background as THREE.Color).set('#26324d');
        (scene.fog as THREE.FogExp2).color.set('#2b3854');
        (scene.fog as THREE.FogExp2).density = 0.0085;
        sunLight.color.set('#84a4db');
        sunLight.intensity = 0.78;
        sunLight.position.set(-22, 20, -14);
        hemiLight.color.set('#556ea8');
        hemiLight.groundColor.set('#282d3d');
        hemiLight.intensity = 0.62;
        waterMat.uniforms.uNight.value = 0.78;
        waterMat.uniforms.uSunColor.value.set('#9ec2ff');
        mats.windowGlow.emissiveIntensity = 2.2;
        mats.lanternFlame.emissiveIntensity = 3.2;
        bloomPass.strength = 0.44;
        for (let i = 0; i < pointLights.length; i++) {
          const flicker = 1 + Math.sin(t * 7 + i * 1.9) * 0.08;
          pointLights[i].light.intensity = pointLights[i].baseIntensity * 1.65 * flicker;
        }
      }

      waterMat.uniforms.uTime.value = t;
      waterMat.uniforms.uSunDir.value.copy(sunLight.position).normalize();

      // Gentle sailing boat bobbing at harbor pier
      boat.position.y = -0.18 + Math.sin(t * 1.6) * 0.045;
      boat.rotation.z = Math.sin(t * 1.2) * 0.025;

      // Horse cart driving back and forth between Gatehouse and Harbor
      const rawCart = (t * 0.065) % 2;
      const cartU = rawCart <= 1 ? rawCart : 2 - rawCart;
      const cartPos = cartCurve.getPointAt(cartU);
      const cartTan = cartCurve.getTangentAt(cartU);
      cart.position.copy(cartPos);
      const dirSign = rawCart <= 1 ? 1 : -1;
      cart.rotation.y = Math.atan2(cartTan.x * dirSign, cartTan.z * dirSign);

      // Animate villagers along plaza/bridge paths
      for (const w of walkers) {
        const u = (t * w.speed + w.phase) % 1;
        const p = w.path.getPointAt(u);
        const tan = w.path.getTangentAt(u);
        w.rig.root.position.copy(p);
        w.rig.root.rotation.y = Math.atan2(tan.x, tan.z);
        const stride = Math.sin(t * 8.5 + w.phase * 12) * 0.45;
        w.rig.legL.rotation.x = stride;
        w.rig.legR.rotation.x = -stride;
      }

      // Chimney smoke puffs rising
      let si = 0;
      for (let a = 0; a < smokes.length; a++) {
        const anchor = smokes[a];
        for (let k = 0; k < 5 && si < smokeCount; k++) {
          const cycle = (t * 0.28 + a * 0.21 + k * 0.2) % 1;
          dummy.position.set(
            anchor.x + cycle * 0.8 + Math.sin(cycle * 4 + a) * 0.16,
            anchor.y + cycle * 2.8,
            anchor.z - cycle * 0.35,
          );
          const sc = Math.sin(cycle * Math.PI) * (0.45 + cycle * 0.65);
          dummy.scale.setScalar(Math.max(0.001, sc));
          dummy.updateMatrix();
          smokeMesh.setMatrixAt(si++, dummy.matrix);
        }
      }
      smokeMesh.instanceMatrix.needsUpdate = true;

      controls.update();
      const shouldReportStats = onStats && (lastStatsReport < 0 || t - lastStatsReport > 0.5);
      if (postFxRef.current && !shouldReportStats) {
        composer.render();
      } else {
        renderer.render(scene, camera);
        if (shouldReportStats) {
          lastStatsReport = t;
          onStats({
            calls: renderer.info.render.calls,
            triangles: renderer.info.render.triangles,
            treesLoaded,
          });
        }
        if (postFxRef.current) composer.render();
      }
    };

    animate();

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
      controls.dispose();
      composer.dispose();
      renderer.dispose();
    };
  }, [onStats]);

  return <div ref={mountRef} style={{ width: '100%', height: '100%' }} />;
}
