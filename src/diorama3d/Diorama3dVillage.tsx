import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { World, WorldElement } from '../world.ts';
import type { VillageRuntime } from '../villageRuntime.ts';
import { environmentAt } from '../environment.ts';
import { fromPlane, planePoint, shiftedWorld } from '../pixelProjection.ts';
import { clampPlanView } from '../worldPlan.ts';
import { fitPixelCamera } from '../pixelRenderer.ts';
import { MAX_ZOOM, stepZoomCamera, revealCameraPoint } from '../cameraControls.ts';
import { sceneAtmosphere } from '../visualIdentity.ts';
import { dioramaUniforms, toonMaterial } from './toonMaterials.ts';
import {
  buildFieldsGroup,
  buildRoadMeshes,
  buildShorelineDetails,
  buildTerrainGeometry,
  buildWaterGeometry,
  createWaterShaderMaterial,
  surfaceHeight,
} from './TerrainAndWater.ts';
import { buildArchitectureAndNature } from './Architecture3D.ts';
import { createRigPool3D, syncAndAnimateRigs3D } from './Rigs3D.ts';
import { Atmosphere3D } from './Atmosphere3D.tsx';

const YAW = -0.16;
const CY = Math.cos(YAW);
const SY = Math.sin(YAW);

export interface Diorama3dVillageProps {
  world: World;
  runtime: VillageRuntime;
  selectedId?: string;
  onSelect: (id?: string) => void;
  focusTarget?: { id: string; tick: number };
  onCameraMove?: () => void;
  viewKey?: string;
}

function findElementId(obj: THREE.Object3D | null): string | undefined {
  let cur: THREE.Object3D | null = obj;
  while (cur) {
    if (typeof cur.userData?.elementId === 'string') return cur.userData.elementId;
    cur = cur.parent;
  }
  return undefined;
}

function DioramaScene({
  world,
  runtime,
  selectedId,
  onSelect,
  focusTarget,
  onCameraMove,
  viewKey = 'diorama-compare',
}: Diorama3dVillageProps) {
  const { camera, size, gl, scene } = useThree();
  const rootGroupRef = useRef<THREE.Group>(null);
  const rigContainerRef = useRef<THREE.Group>(null);
  const selectRingRef = useRef<THREE.Mesh>(null);
  const hoverRingRef = useRef<THREE.Mesh>(null);

  const [hoveredId, setHoveredId] = useState<string | undefined>(undefined);
  const hoveredIdRef = useRef<string | undefined>(undefined);

  const env = environmentAt(world.environment, world.seed);
  const season = env.season;
  const atmosphere = useMemo(() => sceneAtmosphere(env), [
    env.season,
    env.daylight,
    env.rain,
    env.weather,
    env.hour,
  ]);
  const mainId = world.settlements[0]?.id ?? '';

  // Build world meshes (memoized by world seed, season, and element count)
  const terrainGeo = useMemo(
    () => buildTerrainGeometry(world, season),
    [world.seed, season, world.elements.length],
  );
  const waterGeo = useMemo(() => buildWaterGeometry(world), [world.seed]);
  const waterMat = useMemo(() => createWaterShaderMaterial(), []);
  const roadGeo = useMemo(
    () => buildRoadMeshes(world),
    [world.seed, world.elements.length, world.bridges.length],
  );
  const fieldsGroup = useMemo(
    () => buildFieldsGroup(world),
    [world.seed, world.elements.length],
  );
  const shoreGroup = useMemo(() => buildShorelineDetails(world), [world.seed, world.elements.length]);
  const terrainMat = useMemo(
    () => toonMaterial('#ffffff', { vertexColors: true, texture: 'grass', rim: 0.14 }),
    [],
  );
  const roadMat = useMemo(() => {
    const m = toonMaterial('#ffffff', { vertexColors: true, texture: 'soil', side: THREE.DoubleSide, rim: 0.25 });
    m.polygonOffset = true;
    m.polygonOffsetFactor = -1;
    m.polygonOffsetUnits = -2;
    return m;
  }, []);
  const arch = useMemo(
    () => buildArchitectureAndNature(world, season),
    [world.seed, season, world.elements.length],
  );
  const rigPool = useMemo(
    () => createRigPool3D(world, runtime),
    [world.seed, world.elements.length, runtime.simulation.boats.size],
  );

  useEffect(() => {
    const container = rigContainerRef.current;
    if (!container) return;
    container.clear();
    container.add(rigPool.group);
    return () => {
      container.clear();
    };
  }, [rigPool]);

  // Cleanup GPU geometries on unmount
  useEffect(() => {
    return () => {
      terrainGeo.dispose();
      waterGeo.dispose();
      roadGeo.dispose();
      waterMat.dispose();
      const disposeTree = (root: THREE.Object3D) => {
        root.traverse((obj) => {
          if (obj instanceof THREE.Mesh) obj.geometry.dispose();
        });
      };
      disposeTree(fieldsGroup);
      disposeTree(shoreGroup);
      disposeTree(arch.group);
    };
  }, [terrainGeo, waterGeo, roadGeo, waterMat, fieldsGroup, shoreGroup, arch]);

  // Initialize runtime.view cleanly if missing or NaN
  useEffect(() => {
    if (!size.width || !size.height) return;
    const base = fitPixelCamera(world, size.width, size.height, true, mainId, null);
    if (!runtime.view || !Number.isFinite(runtime.view.x) || !Number.isFinite(runtime.view.zoom)) {
      runtime.view = { context: viewKey, x: base.x, y: base.y, zoom: base.scale };
    }
  }, [world, runtime, size.width, size.height, viewKey, mainId]);

  // Listen to global zoom / recenter events so top-level HUD buttons drive both engines
  useEffect(() => {
    const onZoom = (event: Event) => {
      const steps = Number((event as CustomEvent<{ steps?: number }>).detail?.steps ?? 0);
      if (!steps || !size.width || !size.height) return;
      const base = fitPixelCamera(world, size.width, size.height, true, mainId, null);
      const curScale = runtime.view?.zoom ?? base.scale;
      const curX = runtime.view?.x ?? base.x;
      const curY = runtime.view?.y ?? base.y;
      const next = stepZoomCamera(
        world,
        { x: curX, y: curY, scale: curScale, width: size.width, height: size.height },
        steps,
        base.scale,
      );
      runtime.view = { context: viewKey, x: next.x, y: next.y, zoom: next.scale };
      onCameraMove?.();
    };

    const onRecenter = () => {
      if (!size.width || !size.height) return;
      const base = fitPixelCamera(world, size.width, size.height, true, mainId, null);
      runtime.view = { context: viewKey, x: base.x, y: base.y, zoom: base.scale };
      onCameraMove?.();
    };

    window.addEventListener('village-zoom', onZoom);
    window.addEventListener('village-recenter', onRecenter);
    return () => {
      window.removeEventListener('village-zoom', onZoom);
      window.removeEventListener('village-recenter', onRecenter);
    };
  }, [world, runtime, size.width, size.height, viewKey, mainId, onCameraMove]);

  // Reveal target when requested by inspector / focus buttons
  useEffect(() => {
    if (!focusTarget || !size.width || !size.height) return;
    const elem = world.elements.find((e) => e.id === focusTarget.id);
    if (!elem) return;
    const base = fitPixelCamera(world, size.width, size.height, true, mainId, null);
    const curScale = runtime.view?.zoom ?? base.scale;
    const targetPlane = planePoint(elem.x, 0, elem.z);
    const next = revealCameraPoint(
      world,
      {
        x: runtime.view?.x ?? base.x,
        y: runtime.view?.y ?? base.y,
        scale: curScale,
        width: size.width,
        height: size.height,
      },
      targetPlane,
      base.scale,
      base.scale * MAX_ZOOM,
    );
    runtime.view = { context: viewKey, x: next.x, y: next.y, zoom: next.scale };
    onCameraMove?.();
  }, [focusTarget, world, runtime, size.width, size.height, viewKey, mainId, onCameraMove]);

  // Pointer drag pan & click selection
  useEffect(() => {
    const dom = gl.domElement;
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let dragging = false;
    let moved = 0;
    let lastX = 0;
    let lastY = 0;

    const hitIdAt = (clientX: number, clientY: number): string | undefined => {
      const rect = dom.getBoundingClientRect();
      if (!rect.width || !rect.height) return undefined;
      pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      let bestId: string | undefined;
      let bestDist = Infinity;
      const boxHitPt = new THREE.Vector3();

      // 1. Fast CPU ray-box test against chunk-merged static buildings/stalls/bridges/docks
      for (const hb of arch.hitBoxes) {
        if (raycaster.ray.intersectBox(hb.box, boxHitPt)) {
          const d = raycaster.ray.origin.distanceToSquared(boxHitPt);
          if (d < bestDist) {
            bestDist = d;
            bestId = hb.id;
          }
        }
      }

      // 2. Raycast animated villager/animal rigs, crop fields, and instanced woodland scenery
      const targets: THREE.Object3D[] = [rigPool.group, fieldsGroup, arch.sceneryGroup];
      const hits = raycaster.intersectObjects(targets, true);
      for (const hit of hits) {
        const dSq = hit.distance * hit.distance;
        if (dSq >= bestDist) break;
        if (hit.object instanceof THREE.InstancedMesh && hit.instanceId !== undefined) {
          const ids = hit.object.userData.instanceIds as string[] | undefined;
          if (ids?.[hit.instanceId]) return ids[hit.instanceId];
        }
        const id = findElementId(hit.object);
        if (id) return id;
      }
      return bestId;
    };

    const onDown = (ev: PointerEvent) => {
      if (ev.button !== 0) return;
      dragging = true;
      moved = 0;
      lastX = ev.clientX;
      lastY = ev.clientY;
      try {
        dom.setPointerCapture(ev.pointerId);
      } catch {}
    };

    const onMove = (ev: PointerEvent) => {
      if (dragging && size.width && size.height) {
        const dx = ev.clientX - lastX;
        const dy = ev.clientY - lastY;
        lastX = ev.clientX;
        lastY = ev.clientY;
        moved += Math.hypot(dx, dy);
        if (moved > 2) {
          const base = fitPixelCamera(world, size.width, size.height, true, mainId, null);
          const scale = runtime.view?.zoom ?? base.scale;
          const curX = runtime.view?.x ?? base.x;
          const curY = runtime.view?.y ?? base.y;
          const clamped = clampPlanView(world, curX - dx / scale, curY + dy / scale, {
            x: curX,
            y: curY,
            width: size.width,
            height: size.height,
            scale,
            close: true,
          });
          runtime.view = { context: viewKey, x: clamped.x, y: clamped.y, zoom: scale };
          onCameraMove?.();
        }
        return;
      }
      const id = hitIdAt(ev.clientX, ev.clientY);
      if (id !== hoveredIdRef.current) {
        hoveredIdRef.current = id;
        setHoveredId(id);
      }
      dom.style.cursor = id ? 'pointer' : 'grab';
    };

    const onUp = (ev: PointerEvent) => {
      if (!dragging) return;
      dragging = false;
      if (dom.hasPointerCapture(ev.pointerId)) {
        dom.releasePointerCapture(ev.pointerId);
      }
      if (moved < 6) {
        const id = hitIdAt(ev.clientX, ev.clientY);
        onSelect(id);
      }
    };

    dom.addEventListener('pointerdown', onDown);
    dom.addEventListener('pointermove', onMove);
    dom.addEventListener('pointerup', onUp);
    dom.addEventListener('pointercancel', onUp);
    return () => {
      dom.removeEventListener('pointerdown', onDown);
      dom.removeEventListener('pointermove', onMove);
      dom.removeEventListener('pointerup', onUp);
      dom.removeEventListener('pointercancel', onUp);
    };
  }, [gl, camera, world, runtime, arch, rigPool, fieldsGroup, size.width, size.height, viewKey, onSelect, onCameraMove]);

  const elementMap = useMemo(() => {
    const m = new Map<string, WorldElement>();
    for (const e of world.elements) m.set(e.id, e);
    return m;
  }, [world.elements]);

  const focusRef = useRef({ x: 0, z: 0 });

  useFrame(() => {
    const t = runtime.animationTime;
    const liveEnv = environmentAt(world.environment, world.seed);
    const liveAtmos = sceneAtmosphere(liveEnv);

    // Update sky background and gentle atmospheric depth haze
    if (scene.background instanceof THREE.Color) {
      scene.background.set(liveAtmos.skyBottom);
    } else {
      scene.background = new THREE.Color(liveAtmos.skyBottom);
    }
    const fogDensity = 0.0022 + liveEnv.rain * 0.0022 + liveAtmos.nightMix * 0.0012;
    if (scene.fog instanceof THREE.FogExp2) {
      scene.fog.color.set(liveAtmos.skyBottom);
      scene.fog.density = fogDensity;
    } else {
      scene.fog = new THREE.FogExp2(liveAtmos.skyBottom, fogDensity);
    }

    // Update shader uniforms
    dioramaUniforms.uTime.value = t;
    dioramaUniforms.uRimColor.value.set(liveAtmos.sunColor);
    dioramaUniforms.uRimStrength.value = 0.25 + liveAtmos.goldenMix * 0.25;
    dioramaUniforms.uWind.value = 0.8 + liveEnv.rain * 1.4;

    waterMat.uniforms.uTime.value = t;
    waterMat.uniforms.uSunTint.value.set(liveAtmos.sunColor);
    waterMat.uniforms.uNight.value = liveAtmos.nightMix;

    // Sync villagers, animals, boats at 60fps
    syncAndAnimateRigs3D(rigPool, world, runtime, t, liveEnv.night);

    // Sync camera strictly to runtime.view using identical basis to 2D
    if (size.width && size.height) {
      const base = fitPixelCamera(world, size.width, size.height, true, mainId, null);
      const scale = runtime.view?.zoom ?? base.scale;
      const vx = runtime.view?.x ?? base.x;
      const vy = runtime.view?.y ?? base.y;
      const focus = fromPlane(vx, vy, 0);
      focusRef.current = focus;
      const rx = focus.x * CY + focus.z * SY;
      const rz = -focus.x * SY + focus.z * CY;
      camera.position.set(rx + 55, 66, rz + 80);
      camera.lookAt(rx, 0, rz);
      if ((camera as THREE.OrthographicCamera).isOrthographicCamera) {
        const ortho = camera as THREE.OrthographicCamera;
        if (Math.abs(ortho.zoom - scale) > 1e-4) {
          ortho.zoom = scale;
          ortho.updateProjectionMatrix();
        }
      }
    }

    // Expose lightweight live GPU diagnostics for QA performance verification
    (window as unknown as { __dioramaStats?: unknown }).__dioramaStats = {
      calls: gl.info.render.calls,
      triangles: gl.info.render.triangles,
      geometries: gl.info.memory.geometries,
      programs: gl.info.programs?.length ?? 0,
    };

    // Update ground selection ring
    const placeRing = (mesh: THREE.Mesh | null, id: string | undefined, pulse: boolean) => {
      if (!mesh) return;
      if (!id) {
        mesh.visible = false;
        return;
      }
      const actor = runtime.simulation.actors.get(id);
      const animal = runtime.animals.get(id);
      const boat = runtime.simulation.boats.get(id);
      const elem = elementMap.get(id);
      const pt = actor ?? animal ?? boat ?? elem;
      if (!pt) {
        mesh.visible = false;
        return;
      }
      mesh.visible = true;
      const gy = surfaceHeight(pt.x, pt.z, world.seed);
      mesh.position.set(pt.x, gy + 0.08, pt.z);
      const s = pulse ? 1 + Math.sin(t * 4.5) * 0.08 : 1;
      mesh.scale.set(s, s, 1);
    };

    placeRing(selectRingRef.current, selectedId, true);
    placeRing(hoverRingRef.current, hoveredId !== selectedId ? hoveredId : undefined, false);
  });

  const liveEnv = environmentAt(world.environment, world.seed);
  const focus = focusRef.current;

  const sunAng = ((liveEnv.hour - 6) / 12) * Math.PI;
  const sunDirection = {
    x: Math.cos(sunAng) * 0.75,
    y: Math.max(0.28, Math.sin(sunAng) * 0.85),
    z: 0.45,
  };

  return (
    <>
      <Atmosphere3D
        atmosphere={atmosphere}
        fireAnchors={arch.fireAnchors}
        smokeAnchors={arch.smokeAnchors}
        animTime={runtime.animationTime}
        focus={focus}
        sunDirection={sunDirection}
        rainIntensity={liveEnv.rain}
      />

      <group ref={rootGroupRef} rotation={[0, YAW, 0]}>
        <mesh geometry={terrainGeo} material={terrainMat} receiveShadow />

        <mesh geometry={waterGeo} material={waterMat} receiveShadow />

        <mesh geometry={roadGeo} material={roadMat} receiveShadow />

        <primitive object={fieldsGroup} />
        <primitive object={shoreGroup} />
        <primitive object={arch.group} />
        <group ref={rigContainerRef} />

        {/* Selection and Hover rings */}
        <mesh ref={selectRingRef} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
          <ringGeometry args={[0.56, 0.72, 24]} />
          <meshBasicMaterial color="#fff3b8" transparent opacity={0.95} side={THREE.DoubleSide} />
        </mesh>
        <mesh ref={hoverRingRef} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
          <ringGeometry args={[0.5, 0.6, 20]} />
          <meshBasicMaterial color="#ffffff" transparent opacity={0.55} side={THREE.DoubleSide} />
        </mesh>
      </group>
    </>
  );
}

export function Diorama3dVillage(props: Diorama3dVillageProps) {
  const env = environmentAt(props.world.environment, props.world.seed);
  const atmos = sceneAtmosphere(env);

  return (
    <div
      className="diorama3d-stage"
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        background: `linear-gradient(180deg, ${atmos.skyTop}, ${atmos.skyBottom})`,
        overflow: 'hidden',
        userSelect: 'none',
      }}
    >
      <Canvas
        shadows
        orthographic
        dpr={[1, 1.5]}
        gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.04 }}
        camera={{ near: -200, far: 400, position: [55, 66, 80], zoom: 18 }}
      >
        <DioramaScene {...props} />
      </Canvas>
    </div>
  );
}

export { planePoint };
