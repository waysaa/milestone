import * as THREE from 'three';
import { isAnimal, isCrossing, isField, type ElementKind } from '../catalog.ts';
import { elementBoundary, type World, type WorldElement } from '../world.ts';
import { dockSurfaces } from '../waterfront.ts';
import { marketsFor } from '../markets.ts';
import { savedLandmarkDesign } from '../landmarks.ts';
import { surfaceHeight } from './TerrainAndWater.ts';
import { mats, mergeGroupByMaterial, part } from './buildings/buildingHelpers.ts';
import { buildLandmark3D } from './buildings/landmarks3d.ts';
import { buildShelter3D, buildWorkshopOrFacility3D } from './buildings/workshops3d.ts';
import {
  buildBridge3D,
  buildDock3D,
  buildInstancedScenery,
  buildMarketStall3D,
  buildPropsAndNature3D,
  buildTree3D,
} from './buildings/stallsAndNature3d.ts';

export type StructureBuildResult = {
  group: THREE.Group;
  sceneryGroup: THREE.Group;
  hitBoxes: { id: string; box: THREE.Box3 }[];
  fireAnchors: { x: number; y: number; z: number; strength: number }[];
  smokeAnchors: { x: number; y: number; z: number }[];
};

function tagElement(obj: THREE.Object3D, id: string) {
  obj.userData.elementId = id;
  obj.traverse((child) => {
    child.userData.elementId = id;
  });
}

function appendTransformedAnchors(
  targetFires: StructureBuildResult['fireAnchors'],
  targetSmokes: StructureBuildResult['smokeAnchors'],
  localFires: THREE.Vector3[],
  localSmokes: THREE.Vector3[],
  wx: number,
  wy: number,
  wz: number,
  rotY: number,
  strength = 1.0,
) {
  const c = Math.cos(rotY);
  const s = Math.sin(rotY);
  for (const v of localFires) {
    targetFires.push({
      x: wx + v.x * c + v.z * s,
      y: wy + v.y,
      z: wz - v.x * s + v.z * c,
      strength,
    });
  }
  for (const v of localSmokes) {
    targetSmokes.push({
      x: wx + v.x * c + v.z * s,
      y: wy + v.y,
      z: wz - v.x * s + v.z * c,
    });
  }
}

/** Build all crafted 3D buildings, landmarks, workshops, stalls, bridges, docks, fences, and woodland trees. */
export function buildArchitectureAndNature(world: World, season: number): StructureBuildResult {
  const group = new THREE.Group();
  const fireAnchors: StructureBuildResult['fireAnchors'] = [];
  const smokeAnchors: StructureBuildResult['smokeAnchors'] = [];
  const hitBoxes: { id: string; box: THREE.Box3 }[] = [];

  // Spatial 3x3 chunk map so all static buildings merge per material with frustum culling
  const chunks = new Map<string, THREE.Group>();
  const addToChunk = (obj: THREE.Object3D, id: string, wx: number, wz: number) => {
    obj.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(obj);
    if (!box.isEmpty()) hitBoxes.push({ id, box });
    const cx = Math.floor(wx / 32);
    const cz = Math.floor(wz / 24);
    const key = `${cx},${cz}`;
    let chunk = chunks.get(key);
    if (!chunk) {
      chunk = new THREE.Group();
      chunks.set(key, chunk);
    }
    chunk.add(obj);
  };

  // 1. Perimeter forest & seeded natural scenery (instanced for high FPS)
  const sceneryGroup = buildInstancedScenery(world, season);
  group.add(sceneryGroup);

  // 2. World elements (buildings, landmarks, fences, workshops, trees, plants)
  for (const e of world.elements) {
    if (
      e.kind === 'person' ||
      isAnimal(e.kind) ||
      isField(e.kind) ||
      isCrossing(e.kind) ||
      e.kind === 'canoeLanding' ||
      e.kind === 'cargoCanoe'
    ) {
      continue;
    }

    const ey = surfaceHeight(e.x, e.z, world.seed);

    if (e.kind === 'corral' || e.kind === 'gardenFence' || e.kind === 'stoneWall') {
      const poly = elementBoundary(e);
      const fg = new THREE.Group();
      const postGeo = new THREE.CylinderGeometry(0.04, 0.048, 0.5, 6);
      const stoneGeo = new THREE.DodecahedronGeometry(0.14, 0);
      for (let i = 0; i < poly.length; i++) {
        const a = poly[i];
        const b = poly[(i + 1) % poly.length];
        if (e.kind === 'corral' && i === 0) continue; // Keep corral gate opening clear
        const len = Math.hypot(b.x - a.x, b.z - a.z);
        const n = Math.max(1, Math.round(len / 0.68));
        const ang = Math.atan2(b.x - a.x, b.z - a.z);
        for (let j = 0; j < n; j++) {
          const px = a.x + ((b.x - a.x) * j) / n;
          const pz = a.z + ((b.z - a.z) * j) / n;
          const py = surfaceHeight(px, pz, world.seed);
          if (e.kind === 'stoneWall') {
            const st = part(fg, stoneGeo, j % 2 === 0 ? mats.stone() : mats.stoneWarm(), px, py + 0.16, pz, 0, ang, 0);
            st.scale.set(1.35, 1.05, 1.15);
          } else {
            part(fg, postGeo, mats.woodDark(), px, py + 0.25, pz);
          }
        }
        if (e.kind !== 'stoneWall') {
          const mx = (a.x + b.x) / 2;
          const mz = (a.z + b.z) / 2;
          const my = surfaceHeight(mx, mz, world.seed);
          part(fg, new THREE.BoxGeometry(0.045, 0.055, len), mats.woodWarm(), mx, my + 0.34, mz, 0, ang, 0);
          part(fg, new THREE.BoxGeometry(0.045, 0.055, len), mats.wood(), mx, my + 0.18, mz, 0, ang, 0);
        }
      }
      mergeGroupByMaterial(fg, e.id);
      tagElement(fg, e.id);
      addToChunk(fg, e.id, e.x, e.z);
      continue;
    }

    const rotY = e.rotation ?? 0;
    const localFires: THREE.Vector3[] = [];
    const localSmokes: THREE.Vector3[] = [];
    let mesh: THREE.Group | null = null;

    if (e.landmark) {
      const designId = savedLandmarkDesign(e) ?? 'council-original';
      mesh = buildLandmark3D(designId, localFires);
    } else if (e.kind === 'shelter') {
      mesh = buildShelter3D(e, localSmokes, localFires);
    } else if (e.kind === 'orchard' || e.kind === 'willow' || e.kind === 'hazel') {
      mesh = buildTree3D(e, season);
    } else {
      mesh = buildWorkshopOrFacility3D(e, localFires, localSmokes);
      if (!mesh) {
        mesh = buildPropsAndNature3D(e, world, season, localFires);
      }
    }

    mesh.position.set(e.x, ey, e.z);
    mesh.rotation.y = rotY;
    tagElement(mesh, e.id);
    addToChunk(mesh, e.id, e.x, e.z);

    appendTransformedAnchors(
      fireAnchors,
      smokeAnchors,
      localFires,
      localSmokes,
      e.x,
      ey,
      e.z,
      rotY,
      e.landmark ? 1.35 : 0.95,
    );
  }

  // 3. All Market Stalls (all 20 STALL_DESIGNS)
  for (const market of marketsFor(world)) {
    for (const stall of market.stalls) {
      const sy = surfaceHeight(stall.x, stall.z, world.seed);
      const stallMesh = buildMarketStall3D(stall);
      stallMesh.position.set(stall.x, sy, stall.z);
      stallMesh.rotation.y = stall.rotation ?? 0;
      tagElement(stallMesh, stall.id);
      addToChunk(stallMesh, stall.id, stall.x, stall.z);
    }
  }

  // 4. Bridges (arched timber-stone bridges + stepping stones)
  for (const b of world.bridges) {
    const bg = buildBridge3D(b, world.seed);
    const id = b.id ?? `bridge-${b.x}`;
    tagElement(bg, id);
    addToChunk(bg, id, b.x, b.z);
  }

  // 5. Wooden piers / canoe docks
  for (const dock of dockSurfaces(world)) {
    const dg = buildDock3D(dock);
    const id = dock.elementId ?? `dock-${Math.round(dock.land.x * 10)}`;
    if (dock.elementId) tagElement(dg, dock.elementId);
    addToChunk(dg, id, dock.land.x, dock.land.z);
  }

  // Batch merge every static spatial chunk per material
  for (const chunk of chunks.values()) {
    mergeGroupByMaterial(chunk);
    group.add(chunk);
  }

  return { group, sceneryGroup, hitBoxes, fireAnchors, smokeAnchors };
}
