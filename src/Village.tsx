import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState, Component, type ReactNode } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { counts, islandRadius, placements, random, riverX, type World, type TaskType } from './world';

const BOX = new THREE.BoxGeometry(1, 1, 1);
const ROCK = new THREE.IcosahedronGeometry(1, 0);
const ROUND = new THREE.IcosahedronGeometry(1, 1);
const CYLINDER = new THREE.CylinderGeometry(1, 1, 1, 7);
const CONE = new THREE.ConeGeometry(1, 1, 5);
const materials = new Map<string, THREE.MeshStandardMaterial>();
function material(color: string) {
  if (!materials.has(color)) materials.set(color, new THREE.MeshStandardMaterial({ color, roughness: 0.94, flatShading: true }));
  return materials.get(color)!;
}
type V3 = [number, number, number];
function Part({ color, at = [0, 0, 0], size = [1, 1, 1], turn = [0, 0, 0], shape = 'box' }: { color: string; at?: V3; size?: V3; turn?: V3; shape?: 'box' | 'rock' | 'round' | 'cylinder' | 'cone' }) {
  const geo = { box: BOX, rock: ROCK, round: ROUND, cylinder: CYLINDER, cone: CONE }[shape];
  return <mesh position={at} scale={size} rotation={turn} geometry={geo} material={material(color)} castShadow receiveShadow />;
}

const ROOF = (() => {
  const shape = new THREE.Shape();
  shape.moveTo(-0.75, 0); shape.lineTo(0.75, 0); shape.lineTo(0, 0.72); shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 1.42, bevelEnabled: false });
  geo.translate(0, 0, -0.71);
  return geo;
})();

const THATCH = (() => {
  const rand = random(74);
  const parts: THREE.BufferGeometry[] = [];
  const palette = ['#e8b044', '#edb94e', '#e0a339', '#efbc56'].map(c => new THREE.Color(c));
  for (const side of [-1, 1]) for (let row = 0; row < 3; row++) for (let tile = 0; tile < 7; tile++) {
    const d = 0.15 + row * 0.255;
    const part = new THREE.BoxGeometry(0.43 + rand() * 0.055, 0.055, 0.222 + rand() * 0.015);
    part.rotateZ(-side * 0.765);
    part.translate(side * d, 0.75 - d * 0.96 + row * 0.018, (tile - 3) * 0.21 + (row % 2) * 0.01);
    const color = palette[Math.floor(rand() * palette.length)], colors: number[] = [];
    for (let i = 0; i < part.getAttribute('position').count; i++) colors.push(color.r, color.g, color.b);
    part.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    parts.push(part);
  }
  const result = mergeGeometries(parts)!;
  parts.forEach(p => p.dispose());
  return result;
})();
const THATCH_MATERIAL = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true });

function Arrival({ children, born }: { children: ReactNode; born: boolean }) {
  const ref = useRef<THREE.Group>(null);
  const start = useRef<number | null>(null);
  useEffect(() => { start.current = null; if (!born) ref.current?.scale.setScalar(1); }, [born]);
  useFrame(({ clock }) => {
    if (!born || !ref.current) return;
    if (start.current === null) start.current = clock.elapsedTime;
    const t = Math.min((clock.elapsedTime - start.current) / 0.75, 1);
    const s = t === 1 ? 1 : 1 - Math.pow(1 - t, 3) + Math.sin(t * Math.PI) * 0.12;
    ref.current.scale.setScalar(Math.max(s, 0.01));
  });
  return <group ref={ref}>{children}</group>;
}

const House = memo(function House({ x, z, variant, rotation, born, upgrade, onSelect }: { x: number; z: number; variant: number; rotation: number; born: boolean; upgrade: number; onSelect: () => void }) {
  const wall = ['#cbac7c', '#d8b886', '#bfa27b', '#d9bf98'][variant];
  const straw = ['#e7b64e', '#dba446', '#edbe63', '#d8a64c'][variant];
  return <group position={[x, 0.15, z]} rotation={[0, rotation, 0]} onClick={e => { e.stopPropagation(); onSelect(); }}>
    <Arrival born={born}>
      <Part color="#a58a66" at={[0, 0.045, 0]} size={[1.16, 0.1, 1.06]} />
      <Part color={wall} at={[0, 0.48, 0]} size={[1.02, 0.88, 0.98]} />
      <mesh geometry={ROOF} position={[0, 0.91, 0]} material={material(straw)} castShadow receiveShadow />
      <mesh geometry={THATCH} position={[0, 0.91, 0]} material={THATCH_MATERIAL} castShadow receiveShadow />
      {[-0.48, 0.48].flatMap(x => [-0.48, 0.48].map(z => <Part key={`${x}-${z}`} color="#836341" at={[x, 0.5, z]} size={[0.075, 0.95, 0.07]} />))}
      <Part color="#71533a" at={[0, 0.34, 0.501]} size={[0.28, 0.62, 0.018]} />
      <Part color="#a17b4e" at={[-0.16, 0.36, 0.53]} size={[0.055, 0.7, 0.07]} />
      <Part color="#a17b4e" at={[0.16, 0.36, 0.53]} size={[0.055, 0.7, 0.07]} />
      <Part color="#997145" at={[0, 0.69, 0.53]} size={[0.4, 0.06, 0.07]} />
      <Part color="#66523c" at={[0.516, 0.56, 0.05]} size={[0.018, 0.23, 0.23]} />
      <Part color="#9e7948" at={[0.54, 0.56, 0.05]} size={[0.04, 0.27, 0.035]} />
      <Part color="#a47b4d" at={[0, 1.65, 0]} size={[0.065, 0.065, 1.56]} />
      {[-0.65, 0.65].map(z => <group key={z}>
        <Part color="#86603c" at={[0, 1.68, z]} size={[0.055, 0.38, 0.055]} turn={[0, 0, 0.8]} />
        <Part color="#86603c" at={[0, 1.68, z]} size={[0.055, 0.38, 0.055]} turn={[0, 0, -0.8]} />
      </group>)}
      <Part color="#ac744d" at={[0.43, 0.15, 0.7]} size={[0.12, 0.16, 0.12]} shape="round" />
      <Part color="#795c3d" at={[0.43, 0.29, 0.7]} size={[0.055, 0.028, 0.055]} shape="cylinder" />
      {variant % 2 === 0 && <group position={[-0.75, 0.1, 0.15]}>
        {[0, 1, 2].map(i => <Part key={i} color="#b48a55" at={[0, i * 0.09, 0]} size={[0.07, 0.38, 0.07]} shape="cylinder" turn={[Math.PI / 2, 0, 0]} />)}
      </group>}
      {upgrade > 0 && <group>
        <Part color="#ae8554" at={[0, 0.065, 0.78]} size={[0.83, 0.08, 0.52]} />
        <Part color={['#c9a26b', '#a9ac75', '#c58d6c'][Math.floor((upgrade - 1) / 3) % 3]} at={[0, 0.85, 0.77]} size={[0.9, 0.06, 0.58]} turn={[0.13, 0, 0]} />
        {[-0.39, 0.39].map(x => <Part key={x} color="#9f784c" at={[x, 0.45, 1]} size={[0.045, 0.8, 0.045]} />)}
      </group>}
      {upgrade > 1 && [-0.38, 0.38].map(x => <group key={x} position={[x, 0.12, 1.12]}><Part color="#a87851" size={[0.09, 0.1, 0.09]} shape="cylinder" /><Part color="#87964d" at={[0, 0.11, 0]} size={[0.12, 0.12, 0.12]} shape="rock" /></group>)}
      {upgrade > 2 && <Part color="#9d987b" at={[-0.72, 0.08, 0.7]} size={[0.29, 0.05, 0.45]} shape="rock" />}
    </Arrival>
  </group>;
});

function Terrain({ seed }: { seed: number }) {
  const geometry = useMemo(() => {
    const rand = random(seed + 78);
    const positions: number[] = [], colors: number[] = [];
    const segments = 54, rings = 16;
    const verts: THREE.Vector3[][] = [];
    const palette = (seed % 3 === 0 ? ['#9fb460', '#98ab53', '#a6b968', '#99ad59'] : ['#a4b763', '#acbd6c', '#9caf58', '#9fb05c']).map(c => new THREE.Color(c));
    for (let r = 0; r <= rings; r++) {
      verts[r] = [];
      for (let a = 0; a < segments; a++) {
        const angle = a / segments * Math.PI * 2;
        const radius = islandRadius(angle, seed) * r / rings;
        const x = Math.cos(angle) * radius;
        const z = Math.sin(angle) * radius;
        const distance = Math.abs(x - riverX(z, seed));
        const y = distance < 0.65 ? -0.12 : 0.12 + rand() * 0.055;
        verts[r].push(new THREE.Vector3(x, y, z));
      }
    }
    const tri = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, color: THREE.Color) => {
      for (const v of [a, b, c]) { positions.push(v.x, v.y, v.z); colors.push(color.r, color.g, color.b); }
    };
    for (let r = 0; r < rings; r++) for (let a = 0; a < segments; a++) {
      const b = (a + 1) % segments;
      tri(verts[r][a], verts[r + 1][b], verts[r + 1][a], palette[Math.floor(rand() * palette.length)]);
      tri(verts[r][a], verts[r][b], verts[r + 1][b], palette[Math.floor(rand() * palette.length)]);
    }
    const earth = ['#ae8b60', '#a48258', '#b5986a', '#95774f', '#b49567'].map(c => new THREE.Color(c));
    const bottom = verts[rings].map((v, a) => new THREE.Vector3(v.x * 0.94, -0.85 + Math.sin(a * 1.7 + seed) * 0.07, v.z * 0.94));
    for (let a = 0; a < segments; a++) {
      const b = (a + 1) % segments;
      const topA = verts[rings][a], topB = verts[rings][b];
      const lowA = bottom[a], lowB = bottom[b];
      tri(topA, topB, lowA, earth[a % earth.length]); tri(topB, lowB, lowA, earth[(a + 2) % earth.length]);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    return geo;
  }, [seed]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return <mesh geometry={geometry} receiveShadow castShadow><meshStandardMaterial vertexColors roughness={1} flatShading side={THREE.DoubleSide} /></mesh>;
}

function Stream({ seed }: { seed: number }) {
  const geometry = useMemo(() => {
    const vertices: number[] = [], colors: number[] = [];
    const palette = ['#6cb6aa', '#78c5b6', '#8aceba', '#68b2a4'].map(c => new THREE.Color(c));
    for (let i = 0; i < 54; i++) {
      const z = -6.7 + i * 13.4 / 54, next = z + 13.4 / 54;
      const x = riverX(z, seed), nx = riverX(next, seed);
      const clip = (px: number, pz: number) => {
        const radius = Math.hypot(px, pz), edge = islandRadius(Math.atan2(pz, px), seed) - 0.06;
        const scale = Math.min(1, edge / radius);
        return [px * scale, 0.018, pz * scale];
      };
      const left = clip(x - 0.47, z), right = clip(x + 0.47, z);
      const nl = clip(nx - 0.47, next), nr = clip(nx + 0.47, next);
      [left, nl, right, right, nl, nr].forEach((point, j) => { const color = palette[(i + (j < 3 ? 0 : 1)) % palette.length]; vertices.push(...point); colors.push(color.r, color.g, color.b); });
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3)); g.computeVertexNormals(); return g;
  }, [seed]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return <group>
    <mesh geometry={geometry} receiveShadow><meshStandardMaterial vertexColors roughness={0.45} side={THREE.DoubleSide} /></mesh>
    {Array.from({ length: 14 }, (_, i) => {
      const z = -5.5 + i * 0.85;
      return <Part key={i} color="#c3e0cc" at={[riverX(z, seed) + Math.sin(i) * 0.22, 0.027, z]} size={[0.15 + i % 3 * 0.07, 0.004, 0.018]} />;
    })}
  </group>;
}

const Tree = memo(function Tree({ x, z, scale, variant }: { x: number; z: number; scale: number; variant: number }) {
  const greens = ['#7d9445', '#91a452', '#a9af4b', '#708c48', '#b6ac51'];
  return <group position={[x, 0.15, z]} scale={scale}>
    <Part color="#947145" at={[0, 0.75, 0]} size={[0.12, 1.5, 0.12]} shape="cylinder" />
    <Part color="#947145" at={[0.23, 1.05, 0]} size={[0.065, 0.7, 0.065]} turn={[0, 0, -0.65]} shape="cylinder" />
    <Part color={greens[variant % greens.length]} at={[0, 1.65, 0]} size={[0.85, 0.83, 0.76]} shape="rock" />
    <Part color={greens[(variant + 1) % greens.length]} at={[0.49, 1.5, 0.07]} size={[0.6, 0.63, 0.61]} shape="rock" />
    <Part color={greens[(variant + 3) % greens.length]} at={[-0.42, 1.43, 0.15]} size={[0.54, 0.56, 0.58]} shape="rock" />
  </group>;
});

function Road({ points, width = 0.36 }: { points: [number, number][]; width?: number }) {
  const geo = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3(points.map(([x, z]) => new THREE.Vector3(x, 0.178, z)));
    const vertices: number[] = [];
    for (let i = 0; i < 20; i++) {
      const p = curve.getPoint(i / 20), q = curve.getPoint((i + 1) / 20);
      const t = curve.getTangent(i / 20), u = curve.getTangent((i + 1) / 20);
      const n = new THREE.Vector3(-t.z, 0, t.x).multiplyScalar(width / 2), m = new THREE.Vector3(-u.z, 0, u.x).multiplyScalar(width / 2);
      for (const v of [p.clone().add(n), q.clone().add(m), p.clone().sub(n), p.clone().sub(n), q.clone().add(m), q.clone().sub(m)]) vertices.push(v.x, v.y, v.z);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3)); g.computeVertexNormals(); return g;
  }, [JSON.stringify(points), width]);
  useEffect(() => () => geo.dispose(), [geo]);
  return <mesh geometry={geo} receiveShadow><meshStandardMaterial color="#d8c19a" roughness={1} side={THREE.DoubleSide} /></mesh>;
}

function Crops() {
  return <group position={[-4.4, 0.18, 1.6]} rotation={[0, -0.12, 0]}>
    {[0, 1].map(plot => <group key={plot} position={[0, 0, plot * 1.7]}>
      <Part color="#947147" at={[0, 0.02, 0]} size={[1.37, 0.06, 1.4]} />
      {Array.from({ length: 20 }, (_, i) => {
        const x = (i % 4 - 1.5) * 0.3, z = (Math.floor(i / 4) - 2) * 0.24;
        return <group key={i} position={[x, 0.05, z]}>
          <Part color={plot ? '#81944f' : '#c3aa54'} at={[0, plot ? 0.12 : 0.26, 0]} size={[0.025, plot ? 0.25 : 0.5, 0.025]} shape="cylinder" />
          <Part color={plot ? '#81994c' : '#e3ba52'} at={[0, plot ? 0.2 : 0.5, 0]} size={plot ? [0.12, 0.1, 0.12] : [0.055, 0.15, 0.055]} shape="rock" />
        </group>;
      })}
      {[-0.78, 0.78].map(x => <group key={x}>
        {[-0.72, 0, 0.72].map(z => <Part key={z} color="#b38b54" at={[x, 0.23, z]} size={[0.07, 0.46, 0.07]} />)}
        <Part color="#bca06a" at={[x, 0.3, 0]} size={[0.045, 0.07, 1.5]} />
      </group>)}
    </group>)}
  </group>;
}

function Bridge({ seed, level }: { seed: number; level: number }) {
  const x = riverX(1.5, seed);
  return <group position={[x, 0.2, 1.5]}>
    {Array.from({ length: 15 }, (_, i) => <Part key={i} color={i % 3 ? '#b28b56' : '#c39b65'} at={[(i - 7) * 0.135, Math.sin(i / 14 * Math.PI) * 0.07, 0]} size={[0.127, 0.1, 0.81 + Math.min(level, 5) * 0.025]} />)}
    {[-0.8, 0.8].flatMap(px => [-0.43, 0.43].map(pz => <Part key={`${px}-${pz}`} color="#896c47" at={[px, 0.19, pz]} size={[0.085, 0.66, 0.085]} />))}
    {level > 0 && [-0.43, 0.43].map(z => <Part key={z} color="#c19b65" at={[0, 0.43, z]} size={[1.95, 0.085, 0.07]} />)}
    {level > 1 && [-0.43, 0.43].map(z => <Part key={z} color="#a47b4d" at={[0, 0.25, z]} size={[1.95, 0.06, 0.05]} />)}
    {level > 2 && [-1, 1].map(px => <Part key={px} color="#b4b0a0" at={[px, -0.03, 0]} size={[0.24, 0.2, 0.6]} shape="rock" />)}
    {Array.from({ length: Math.min(level, 12) }, (_, i) => <Part key={`step-${i}`} color="#c4bc9e" at={[(i % 2 ? 1 : -1) * (1.15 + Math.floor(i / 2) * 0.15), -0.005, Math.sin(i) * 0.2]} size={[0.12, 0.045, 0.14]} shape="rock" />)}
  </group>;
}

function Memorial({ level, onSelect }: { level: number; onSelect: () => void }) {
  return <group position={[-3.7, 0.18, -3.8]} onClick={e => { e.stopPropagation(); onSelect(); }}>
    {Array.from({ length: Math.min(3 + level, 18) }, (_, i) => {
      const a = i / 9 * Math.PI * 2;
      const radius = 0.72 + Math.floor(i / 9) * 0.3;
      const extra = Math.max(0, level - 15);
      const inscriptions = Math.floor(extra / 18) + (i < extra % 18 ? 1 : 0);
      return <group key={i} position={[Math.cos(a) * radius, 0, Math.sin(a) * radius]} rotation={[0, -a, (i % 3 - 1) * 0.08]}>
        <Part color={i % 2 ? '#aaa99a' : '#bdb7a3'} at={[0, 0.43, 0]} size={[0.24, 0.85 + i % 2 * 0.15, 0.18]} />
        {i >= 3 && <Part color="#7a8065" at={[0, 0.56, 0.095]} size={[0.1, 0.035, 0.01]} />}
        {i >= 3 && <Part color="#7a8065" at={[0, 0.46, 0.095]} size={[0.07, 0.035, 0.01]} />}
        {Array.from({ length: Math.min(inscriptions, 4) }, (_, n) => <Part key={n} color={['#7e8c6d', '#a28a5e', '#839294'][Math.floor(inscriptions / 4) % 3]} at={[0, 0.72 - n * 0.12, 0.1]} size={[0.14, 0.035, 0.015]} />)}
      </group>;
    })}
    {level > 3 && <Part color="#beb8a7" at={[0.3, 1.01, 0.6]} size={[0.9, 0.18, 0.35]} turn={[0, 0.5, -0.08]} />}
  </group>;
}

function Fence({ seed, level }: { seed: number; level: number }) {
  return <group>{Array.from({ length: Math.min(5 + level * 4, 64) }, (_, i) => {
    const a = i / 64 * Math.PI * 2 + 0.4;
    const x = Math.cos(a) * 5.72, z = Math.sin(a) * 5.72;
    if (Math.abs(x - riverX(z, seed)) < 0.85) return null;
    const extra = Math.max(0, level - 15) * 4;
    const tier = Math.floor(extra / 64) + (i < extra % 64 ? 1 : 0);
    return <group key={i} position={[x, 0.15, z]} rotation={[0, -a, 0]}>
      <Part color="#ab8958" at={[0, 0.27, 0]} size={[0.065, 0.55, 0.065]} />
      <Part color="#b99c6b" at={[0.01, 0.36, -0.28]} size={[0.045, 0.075, 0.58]} />
      <Part color="#a88b5b" at={[0.01, 0.18, -0.28]} size={[0.04, 0.06, 0.58]} />
      {tier > 0 && <Part color="#9f7f4f" at={[0.01, 0.27, -0.28]} size={[0.055, 0.05, 0.6]} turn={[0.34, 0, 0]} />}
      {tier > 1 && <Part color="#c0b399" at={[0, 0.55, 0]} size={[0.1, 0.12, 0.1]} shape="cone" />}
      {tier > 2 && <Part color={['#b1ae76', '#c49a71', '#97a682'][Math.floor(tier / 3) % 3]} at={[0, 0.58, -0.13]} size={[0.025, 0.16, 0.2]} />}
    </group>;
  })}</group>;
}

function Person({ x, z, variant = 0 }: { x: number; z: number; variant?: number }) {
  const ref = useRef<THREE.Group>(null);
  useFrame(({ clock }) => { if (ref.current) ref.current.rotation.z = Math.sin(clock.elapsedTime * 1.3 + variant * 2) * 0.045; });
  const shirts = ['#a67645', '#c79755', '#b76f42', '#d6c294', '#8f9a70', '#ba975c'];
  return <group position={[x, 0.19, z]} rotation={[0, variant * 0.8, 0]}>
    <Part color="#775e42" at={[-0.065, 0.12, 0]} size={[0.075, 0.24, 0.085]} />
    <Part color="#775e42" at={[0.065, 0.12, 0]} size={[0.075, 0.24, 0.085]} />
    <group ref={ref} position={[0, 0.25, 0]}>
      <Part color={shirts[variant % shirts.length]} at={[0, 0.12, 0]} size={[0.23, 0.27, 0.16]} />
      <Part color="#c99e73" at={[0, 0.38, 0]} size={[0.14, 0.15, 0.13]} shape="round" />
      <Part color="#554637" at={[0, 0.46, -0.02]} size={[0.14, 0.09, 0.13]} shape="rock" />
      <Part color="#c99e73" at={[-0.17, 0.08, 0.04]} size={[0.07, 0.24, 0.07]} turn={[0.3, 0, -0.3]} />
      <Part color="#c99e73" at={[0.17, 0.08, 0.04]} size={[0.07, 0.24, 0.07]} turn={[0.3, 0, 0.3]} />
      {variant % 2 === 0 && <Part color="#ac8250" at={[0, 0.1, 0.18]} size={[0.31, 0.13, 0.12]} shape="cylinder" turn={[0, 0, Math.PI / 2]} />}
    </group>
  </group>;
}

function Fire() {
  const flame = useRef<THREE.Group>(null);
  const smoke = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (flame.current) flame.current.scale.set(1 + Math.sin(t * 5) * 0.06, 1 + Math.sin(t * 7) * 0.12, 1);
    smoke.current?.children.forEach((p, i) => { p.position.y = 0.9 + ((t * 0.14 + i * 0.31) % 1.6); p.position.x = Math.sin(t * 0.5 + i) * 0.11 + (p.position.y - 0.9) * 0.16; });
  });
  return <group position={[-1.25, 0.2, 0.65]}>
    {Array.from({ length: 9 }, (_, i) => <Part key={i} color={i % 2 ? '#aaa38b' : '#b9b19c'} at={[Math.cos(i / 9 * Math.PI * 2) * 0.35, 0.07, Math.sin(i / 9 * Math.PI * 2) * 0.35]} size={[0.12, 0.1, 0.11]} shape="rock" />)}
    <Part color="#775433" at={[0, 0.09, 0]} size={[0.09, 0.57, 0.09]} shape="cylinder" turn={[1.4, 0, 0.6]} />
    <Part color="#8f673c" at={[0, 0.09, 0]} size={[0.09, 0.54, 0.09]} shape="cylinder" turn={[1.5, 0, -0.6]} />
    <group ref={flame}>
      <mesh position={[0, 0.34, 0]}><coneGeometry args={[0.2, 0.6, 5]} /><meshBasicMaterial color="#eb9845" /></mesh>
      <mesh position={[0.06, 0.27, 0.07]} rotation={[0, 0, -0.2]}><coneGeometry args={[0.13, 0.42, 5]} /><meshBasicMaterial color="#f6c25f" /></mesh>
    </group>
    <group ref={smoke}>{Array.from({ length: 4 }, (_, i) => <mesh key={i} scale={0.08 + i * 0.02} geometry={ROUND}><meshBasicMaterial color="#eee9d8" transparent opacity={0.32 - i * 0.05} depthWrite={false} /></mesh>)}</group>
    <Part color="#9c774b" at={[-0.75, 0.12, 0.4]} size={[0.15, 0.25, 0.15]} shape="cylinder" />
    <Part color="#b18b59" at={[-0.75, 0.25, 0.4]} size={[0.18, 0.035, 0.18]} shape="cylinder" />
  </group>;
}

function Scenery({ seed }: { seed: number }) {
  const items = useMemo(() => {
    const rand = random(seed + 79);
    const trees = Array.from({ length: 13 }, (_, i) => {
      const a = i / 13 * Math.PI * 2 + rand() * 0.15;
      return { x: Math.cos(a) * (5.8 + rand() * 0.3), z: Math.sin(a) * (5.8 + rand() * 0.3), scale: 0.6 + rand() * 0.45, variant: Math.floor(rand() * 5) };
    }).filter(p => Math.abs(p.x - riverX(p.z, seed)) > 0.85 && !(p.x < -3.5 && p.z > 0.8 && p.z < 4));
    const rocks = Array.from({ length: 28 }, () => {
      const a = rand() * Math.PI * 2, radius = 5.7 + rand() * 0.65;
      return { x: Math.cos(a) * radius, z: Math.sin(a) * radius, scale: 0.12 + rand() * 0.17 };
    });
    return { trees, rocks };
  }, [seed]);
  return <group>
    {items.trees.map((t, i) => <Tree key={i} {...t} />)}
    {items.rocks.map((p, i) => <Part key={i} color={i % 2 ? '#a9a894' : '#b9b6a3'} at={[p.x, 0.21, p.z]} size={[p.scale * 1.4, p.scale, p.scale]} shape="rock" />)}
    {Array.from({ length: 18 }, (_, i) => {
      const z = -5.7 + i * 0.65, x = riverX(z, seed) + (i % 2 ? -0.67 : 0.67);
      return <Part key={`bank-${i}`} color={i % 3 ? '#b9b8a1' : '#aaa58e'} at={[x, 0.09, z]} size={[0.15, 0.11, 0.2]} shape="rock" />;
    })}
  </group>;
}

const GRASS_GEOMETRY = new THREE.ConeGeometry(0.07, 0.19, 3);
const GRASS_MATERIAL = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, flatShading: true });
function GroundCover({ seed }: { seed: number }) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const patches = useMemo(() => {
    const rand = random(seed + 991), lots = placements(seed), result: { x: number; z: number; angle: number; scale: number }[] = [];
    for (let i = 0; i < 200; i++) {
      const a = rand() * Math.PI * 2, r = 2.5 + rand() * 3.65;
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (Math.abs(x - riverX(z, seed)) < 0.9 || lots.some(p => Math.hypot(p.x - x, p.z - z) < 0.85)) continue;
      if (x < -3.35 && z > 0.65 && z < 4) continue;
      for (let j = 0; j < 3; j++) result.push({ x: x + j * 0.075, z: z + (j % 2) * 0.05, angle: rand() * 6, scale: 0.6 + rand() * 0.6 });
    }
    return result;
  }, [seed]);
  useLayoutEffect(() => {
    if (!mesh.current) return;
    const transform = new THREE.Object3D();
    const palette = ['#81964c', '#8ea34f', '#b1b859'].map(c => new THREE.Color(c));
    patches.forEach((p, i) => {
      transform.position.set(p.x, 0.22 + p.scale * 0.05, p.z); transform.rotation.set(0, p.angle, 0.12); transform.scale.setScalar(p.scale); transform.updateMatrix();
      mesh.current!.setMatrixAt(i, transform.matrix); mesh.current!.setColorAt(i, palette[i % palette.length]);
    });
    mesh.current.instanceMatrix.needsUpdate = true;
    if (mesh.current.instanceColor) mesh.current.instanceColor.needsUpdate = true;
    mesh.current.computeBoundingSphere();
  }, [patches]);
  return <instancedMesh ref={mesh} args={[GRASS_GEOMETRY, GRASS_MATERIAL, patches.length]} receiveShadow />;
}

function Camera() {
  const { camera, size, invalidate } = useThree();
  useEffect(() => {
    if (camera instanceof THREE.OrthographicCamera) {
      camera.zoom = Math.min(size.width / 17.5, size.height / 10.7);
      camera.position.set(11, 13.2, 16);
      camera.lookAt(0, 0, 0);
      camera.updateProjectionMatrix();
      invalidate();
    }
  }, [camera, size.width, size.height, invalidate]);
  return null;
}

function FrameClock() {
  const invalidate = useThree(state => state.invalidate);
  useEffect(() => {
    const reduce = matchMedia('(prefers-reduced-motion: reduce)');
    const tick = () => { if (!document.hidden) invalidate(); };
    const timer = setInterval(tick, reduce.matches ? 250 : 40);
    return () => clearInterval(timer);
  }, [invalidate]);
  return null;
}

function BuildPulse({ position }: { position: V3 }) {
  const group = useRef<THREE.Group>(null);
  const ring = useRef<THREE.Mesh>(null);
  const dust = useRef<THREE.Group>(null);
  const started = useRef<number | null>(null);
  useFrame(({ clock }) => {
    if (started.current === null) started.current = clock.elapsedTime;
    const t = Math.min((clock.elapsedTime - started.current) / 1.9, 1);
    if (group.current) group.current.visible = t < 1;
    if (ring.current) {
      ring.current.scale.setScalar(0.65 + t * 1.2);
      (ring.current.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.65;
    }
    dust.current?.children.forEach((mesh, i) => {
      const a = i / 10 * Math.PI * 2;
      mesh.position.set(Math.cos(a) * (0.3 + t * 0.6), 0.1 + Math.sin(t * Math.PI) * (0.7 + i % 3 * 0.2), Math.sin(a) * (0.3 + t * 0.6));
      mesh.scale.setScalar((1 - t) * 0.055);
    });
  });
  return <group ref={group} position={position}>
    <mesh ref={ring} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.07, 0]}><torusGeometry args={[0.65, 0.012, 6, 48]} /><meshBasicMaterial color="#c4aa5e" transparent depthWrite={false} /></mesh>
    <group ref={dust}>{Array.from({ length: 10 }, (_, i) => <mesh key={i} geometry={ROCK} material={material(i % 2 ? '#dec887' : '#b6bd83')} />)}</group>
  </group>;
}

function Scene({ world, recent, onSelect }: { world: World; recent: string | null; onSelect: (title: string, detail: string) => void }) {
  const c = counts(world);
  const lots = useMemo(() => placements(world.seed), [world.seed]);
  const houses = lots.slice(0, Math.min(5 + c.feature, lots.length));
  const latest = world.events.at(-1);
  const bridgeX = riverX(1.5, world.seed);
  const lastHouse = houses[houses.length - 1];
  const extras = Math.max(0, c.feature - (lots.length - 5));
  const featureLot = extras ? houses[(extras - 1) % houses.length] : lastHouse;
  const buildPosition: V3 | undefined = !latest ? undefined : {
    feature: [featureLot.x, 0.2, featureLot.z] as V3,
    fix: [-2.7, 0.22, 3.7] as V3,
    refactor: [bridgeX, 0.3, 1.5] as V3,
    docs: [-3.7, 0.2, -3.8] as V3,
    test: [3.8, 0.2, 4.3] as V3,
  }[latest.type];
  return <>
    <Camera /><FrameClock />
    <ambientLight intensity={0.45} color="#fff6dc" />
    <hemisphereLight args={['#fff9e6', '#b1af8c', 0.9]} />
    <directionalLight position={[-6, 18, 7]} intensity={1.9} color="#fff4d8" castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-10} shadow-camera-right={10} shadow-camera-top={10} shadow-camera-bottom={-10} shadow-normalBias={0.035} shadow-bias={-0.0002} shadow-radius={4} />
    <group rotation={[0, -0.16, 0]} position={[0, 0.1, 0]}>
      <Terrain seed={world.seed} /><Stream seed={world.seed} />
      <Scenery seed={world.seed} /><GroundCover seed={world.seed} /><Crops />
      <Road points={[[-4.5, 4.2], [-3.2, 2.2], [-1.25, 0.65], [-1.8, -1], [-2.6, -3.1]]} width={0.45} />
      <Road points={[[-1.25, 0.65], [bridgeX - 1.1, 1.5], [bridgeX + 1.1, 1.5], [3, 1.5], [4.5, 3.9]]} width={0.4} />
      {houses.map((p, i) => <group key={i}>
        <Road points={[[p.x, p.z + 0.7], [p.x * 0.8, p.z + 0.85], [p.x < riverX(p.z, world.seed) ? -1.25 : 3, p.x < riverX(p.z, world.seed) ? 0.65 : 1.5]]} width={0.28} />
        <House {...p} upgrade={Math.floor(extras / houses.length) + (i < extras % houses.length ? 1 : 0)} born={!extras && i === houses.length - 1 && latest?.id === recent && latest?.type === 'feature'} onSelect={() => onSelect(i < 5 ? '最初的草屋' : '新生的家', i < 5 ? '故事从这里开始。之后的每一次完成，都会为村落添上一点新生活。' : `这是第 ${Math.max(1, i - 4)} 次功能任务留下的痕迹。一个想法，在这里有了家。`)} />
      </group>)}
      <Bridge seed={world.seed} level={c.refactor} /><Memorial level={c.docs} onSelect={() => onSelect('记事林', c.docs ? `${c.docs} 次文档任务，让知识在这里留下了痕迹。` : '这片安静的石林，正等着记录你的第一个故事。')} />
      <Fence seed={world.seed} level={c.test} />
      {Array.from({ length: Math.min(c.fix * 4, 70) }, (_, i) => {
        const t = i / 70, z = 4.1 - t * 7.2;
        const x = -2.7 + Math.sin(t * Math.PI * 2.3) * 0.72;
        return <Part key={i} color={i % 2 ? '#c3bba3' : '#b6b49b'} at={[x + i % 2 * 0.13, 0.205, z]} size={[0.15, 0.027, 0.12]} shape="rock" />;
      })}
      <Fire />
      <Person x={-2.1} z={1.4} variant={0} /><Person x={-3.6} z={1.4} variant={1} />
      <Person x={2.8} z={2.2} variant={2} /><Person x={-1.8} z={-1.6} variant={3} />
      <Person x={bridgeX + 1.2} z={1.7} variant={4} /><Person x={3.7} z={-1.4} variant={5} />
      {recent && buildPosition && <BuildPulse key={recent} position={buildPosition} />}
    </group>
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -1, 0]} receiveShadow><planeGeometry args={[200, 200]} /><shadowMaterial transparent opacity={0.12} /></mesh>
  </>;
}

class SceneBoundary extends Component<{ children: ReactNode }, { error: boolean }> {
  state = { error: false };
  static getDerivedStateFromError() { return { error: true }; }
  render() { return this.state.error ? <div className="scene-error"><strong>这个世界需要 WebGL</strong><p>请在支持硬件加速的浏览器中打开，或刷新后重试。</p><button onClick={() => location.reload()}>重新打开</button></div> : this.props.children; }
}

export function Village({ world, recent, onSelect, onCanvas }: { world: World; recent: string | null; onSelect: (title: string, detail: string) => void; onCanvas: (canvas: HTMLCanvasElement) => void }) {
  const [ready, setReady] = useState(false);
  return <SceneBoundary>
    {!ready && <div className="scene-loading">正在唤醒这个小世界…</div>}
    <Canvas shadows orthographic frameloop="demand" dpr={[1, 1.8]} camera={{ position: [11, 13.2, 16], zoom: 48, near: 0.1, far: 100 }} gl={{ antialias: true, alpha: true, preserveDrawingBuffer: true, powerPreference: 'low-power' }} onCreated={({ gl }) => { gl.setClearColor('#f6f3ec', 0); gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1.05; gl.shadowMap.type = THREE.PCFSoftShadowMap; onCanvas(gl.domElement); setReady(true); }}>
      <Scene key={world.id} world={world} recent={recent} onSelect={onSelect} />
    </Canvas>
  </SceneBoundary>;
}
