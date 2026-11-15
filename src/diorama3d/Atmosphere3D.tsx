import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { SceneAtmosphere } from '../visualIdentity.ts';

export interface FireAnchor {
  x: number;
  y: number;
  z: number;
  strength: number;
}

export interface SmokeAnchor {
  x: number;
  y: number;
  z: number;
}

interface Atmosphere3DProps {
  atmosphere: SceneAtmosphere;
  fireAnchors: FireAnchor[];
  smokeAnchors: SmokeAnchor[];
  animTime: number;
  focus: { x: number; z: number };
  sunDirection: { x: number; y: number; z: number };
  rainIntensity: number;
}

export function Atmosphere3D({
  atmosphere,
  fireAnchors,
  smokeAnchors,
  animTime,
  focus,
  sunDirection,
  rainIntensity,
}: Atmosphere3DProps) {
  const smokeMeshRef = useRef<THREE.InstancedMesh>(null);
  const sparkMeshRef = useRef<THREE.InstancedMesh>(null);
  const rainMeshRef = useRef<THREE.InstancedMesh>(null);
  const lifeParticleRef = useRef<THREE.InstancedMesh>(null);
  const lightRefs = useRef<(THREE.PointLight | null)[]>([]);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  // Select top 6 fire anchors closest to current camera focus for cozy warm pools
  const activeFires = useMemo(() => {
    if (atmosphere.fireStrength <= 0.05 || !fireAnchors.length) return [];
    return [...fireAnchors]
      .sort(
        (a, b) =>
          Math.hypot(a.x - focus.x, a.z - focus.z) -
          Math.hypot(b.x - focus.x, b.z - focus.z),
      )
      .slice(0, 6);
  }, [fireAnchors, focus.x, focus.z, atmosphere.fireStrength > 0.05]);

  const smokeCount = Math.min(Math.max(smokeAnchors.length * 4, 4), 64);
  const sparkCount = 24;
  const lifeCount = 22;
  const rainCount = 650;
  const isFireflies = atmosphere.nightMix > 0.25;

  useFrame(() => {
    // Flicker hearth lights softly
    for (let i = 0; i < activeFires.length; i++) {
      const light = lightRefs.current[i];
      if (!light) continue;
      const anchor = activeFires[i];
      const flicker =
        1 +
        Math.sin(animTime * 7.3 + i * 2.1) * 0.13 +
        Math.cos(animTime * 11.7 + i * 1.3) * 0.09;
      light.intensity = atmosphere.fireStrength * anchor.strength * 2.8 * flicker;
    }

    // Smoke puffs rising gently with wind
    const smokeMesh = smokeMeshRef.current;
    if (smokeMesh && smokeAnchors.length) {
      let idx = 0;
      for (let s = 0; s < smokeAnchors.length && idx < smokeCount; s++) {
        const a = smokeAnchors[s];
        for (let p = 0; p < 4 && idx < smokeCount; p++) {
          const cycle = (((animTime * 0.34 + s * 0.27 + p * 0.25) % 1) + 1) % 1;
          const rise = cycle * 2.25;
          const driftX = Math.sin(cycle * 3.1 + s) * 0.18 + cycle * 0.48;
          const driftZ = Math.cos(cycle * 2.4 + p) * 0.15 - cycle * 0.2;
          const scale = Math.sin(cycle * Math.PI) * (0.14 + cycle * 0.24);
          dummy.position.set(a.x + driftX, a.y + rise, a.z + driftZ);
          dummy.scale.setScalar(Math.max(0.001, scale));
          dummy.rotation.set(cycle * 0.8, cycle * 1.4, 0);
          dummy.updateMatrix();
          smokeMesh.setMatrixAt(idx, dummy.matrix);
          idx++;
        }
      }
      for (; idx < smokeCount; idx++) {
        dummy.scale.setScalar(0);
        dummy.updateMatrix();
        smokeMesh.setMatrixAt(idx, dummy.matrix);
      }
      smokeMesh.instanceMatrix.needsUpdate = true;
    }

    // Rising glowing hearth embers / sparks
    const sparkMesh = sparkMeshRef.current;
    if (sparkMesh) {
      let idx = 0;
      if (activeFires.length && atmosphere.fireStrength > 0.08) {
        for (let f = 0; f < activeFires.length && idx < sparkCount; f++) {
          const a = activeFires[f];
          for (let k = 0; k < 4 && idx < sparkCount; k++) {
            const cycle = (((animTime * 0.85 + f * 0.37 + k * 0.25) % 1) + 1) % 1;
            const rise = cycle * 1.45;
            const swirl = cycle * 5.2 + f + k;
            const rad = 0.08 + cycle * 0.18;
            const sc = (1 - cycle) * 0.035;
            dummy.position.set(a.x + Math.cos(swirl) * rad, a.y + 0.1 + rise, a.z + Math.sin(swirl) * rad);
            dummy.scale.setScalar(Math.max(0.001, sc));
            dummy.updateMatrix();
            sparkMesh.setMatrixAt(idx, dummy.matrix);
            idx++;
          }
        }
      }
      for (; idx < sparkCount; idx++) {
        dummy.scale.setScalar(0);
        dummy.updateMatrix();
        sparkMesh.setMatrixAt(idx, dummy.matrix);
      }
      sparkMesh.instanceMatrix.needsUpdate = true;
    }

    // Daytime butterflies or dusk/night fireflies fluttering around the valley
    const lifeMesh = lifeParticleRef.current;
    if (lifeMesh) {
      if (rainIntensity > 0.3) {
        lifeMesh.visible = false;
      } else {
        lifeMesh.visible = true;
        for (let i = 0; i < lifeCount; i++) {
          const a = i * 2.39996;
          const radius = 3.5 + (i % 7) * 2.4;
          const tMove = animTime * (isFireflies ? 0.35 : 0.75) + i * 1.7;
          const x = focus.x + Math.cos(a + Math.sin(tMove) * 0.4) * radius;
          const z = focus.z + Math.sin(a + Math.cos(tMove * 0.9) * 0.4) * radius;
          const y = 0.75 + Math.sin(animTime * 2.2 + i) * 0.45 + (i % 3) * 0.25;
          const pulse = isFireflies
            ? 0.025 + Math.max(0, Math.sin(animTime * 3.4 + i * 1.9)) * 0.045
            : 0.055;
          dummy.position.set(x, y, z);
          if (isFireflies) {
            dummy.scale.setScalar(pulse);
            dummy.rotation.set(0, 0, 0);
          } else {
            const flap = Math.abs(Math.sin(animTime * 14 + i));
            dummy.scale.set(pulse * (0.4 + flap * 0.8), pulse * 0.25, pulse * 1.1);
            dummy.rotation.set(0, tMove, 0);
          }
          dummy.updateMatrix();
          lifeMesh.setMatrixAt(i, dummy.matrix);
        }
        lifeMesh.instanceMatrix.needsUpdate = true;
      }
    }

    // Rain streaks around focus area
    const rainMesh = rainMeshRef.current;
    if (rainMesh) {
      if (rainIntensity <= 0.04) {
        rainMesh.visible = false;
      } else {
        rainMesh.visible = true;
        const activeDrops = Math.floor(rainCount * Math.min(1, rainIntensity * 1.1));
        for (let i = 0; i < rainCount; i++) {
          if (i >= activeDrops) {
            dummy.scale.setScalar(0);
            dummy.updateMatrix();
            rainMesh.setMatrixAt(i, dummy.matrix);
            continue;
          }
          const seed1 = Math.sin(i * 12.9898) * 43758.5453;
          const rx = (seed1 - Math.floor(seed1) - 0.5) * 30;
          const seed2 = Math.sin(i * 78.233) * 19341.123;
          const rz = (seed2 - Math.floor(seed2) - 0.5) * 30;
          const fall = (((animTime * 2.7 + (i % 29) / 29) % 1) + 1) % 1;
          const ry = (1 - fall) * 16 - 0.5;
          dummy.position.set(focus.x + rx - fall * 1.9, ry, focus.z + rz);
          dummy.rotation.set(0, 0, -0.18);
          dummy.scale.set(1, 0.8 + rainIntensity * 0.9, 1);
          dummy.updateMatrix();
          rainMesh.setMatrixAt(i, dummy.matrix);
        }
        rainMesh.instanceMatrix.needsUpdate = true;
      }
    }
  });

  const sunX = focus.x + sunDirection.x * 46;
  const sunY = Math.max(12, sunDirection.y * 46);
  const sunZ = focus.z + sunDirection.z * 46;

  const rainDim = 1 - Math.min(0.45, rainIntensity * 0.45);
  return (
    <>
      <hemisphereLight
        color={atmosphere.skyTop}
        groundColor={atmosphere.shadowTint}
        intensity={atmosphere.ambientIntensity * 1.18 * rainDim}
      />
      <ambientLight color={rainIntensity > 0.15 ? '#b9cadc' : atmosphere.ambientColor} intensity={atmosphere.ambientIntensity * 0.58} />

      <directionalLight
        castShadow
        position={[sunX, sunY, sunZ]}
        color={atmosphere.sunColor}
        intensity={atmosphere.sunIntensity * 1.48 * rainDim}
        shadow-mapSize={[1536, 1536]}
        shadow-bias={-0.0005}
        shadow-normalBias={0.03}
        shadow-camera-near={4}
        shadow-camera-far={165}
        shadow-camera-left={-38}
        shadow-camera-right={38}
        shadow-camera-top={38}
        shadow-camera-bottom={-38}
      />

      {/* Cool sky bounce fill from opposite azimuth for Ghibli stylized color contrast */}
      <directionalLight
        position={[focus.x - 28, 24, focus.z - 22]}
        color={atmosphere.shadowTint}
        intensity={0.5 + atmosphere.nightMix * 0.45}
      />

      {activeFires.map((anchor, i) => (
        <pointLight
          key={`${anchor.x.toFixed(1)}-${anchor.z.toFixed(1)}-${i}`}
          ref={(el) => {
            lightRefs.current[i] = el;
          }}
          position={[anchor.x, anchor.y + 0.55, anchor.z]}
          color="#ffaa4b"
          intensity={atmosphere.fireStrength * anchor.strength * 2.7}
          distance={7.2}
          decay={1.8}
        />
      ))}

      {smokeCount > 0 && (
        <instancedMesh ref={smokeMeshRef} args={[undefined, undefined, smokeCount]}>
          <dodecahedronGeometry args={[0.42, 1]} />
          <meshStandardMaterial
            color={atmosphere.nightMix > 0.4 ? '#9aa3b2' : '#f4efe6'}
            transparent
            opacity={0.46}
            roughness={1}
            depthWrite={false}
          />
        </instancedMesh>
      )}

      <instancedMesh ref={sparkMeshRef} args={[undefined, undefined, sparkCount]}>
        <dodecahedronGeometry args={[1, 0]} />
        <meshBasicMaterial color="#ffca5c" toneMapped={false} />
      </instancedMesh>

      <instancedMesh ref={lifeParticleRef} args={[undefined, undefined, lifeCount]}>
        <dodecahedronGeometry args={[1, 0]} />
        <meshBasicMaterial
          color={isFireflies ? '#ffe97d' : '#fff2b6'}
          toneMapped={false}
          transparent
          opacity={0.88}
        />
      </instancedMesh>

      <instancedMesh ref={rainMeshRef} args={[undefined, undefined, rainCount]}>
        <cylinderGeometry args={[0.024, 0.018, 1.45, 4]} />
        <meshBasicMaterial
          color="#dcecf9"
          transparent
          opacity={0.66}
          depthWrite={false}
        />
      </instancedMesh>
    </>
  );
}
