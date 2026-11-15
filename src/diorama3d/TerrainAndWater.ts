import * as THREE from 'three';
import { groundHeight, waterDistance } from '../terrain.ts';
import { elementBoundary, isField, type World } from '../world.ts';
import { designedRoads, roundedRoadPoints } from '../roadDesign.ts';
import { fieldLayout } from '../fieldWork.ts';
import { onBridge, samplePolyline } from '../navigation.ts';
import { marketsFor } from '../markets.ts';
import { random, hash } from '../random.ts';
import { toonMaterial } from './toonMaterials.ts';
import { mergeGroupByMaterial } from './buildings/buildingHelpers.ts';

function terracedHeight(x: number, z: number, seed: number) {
  const h = groundHeight(x, z, seed);
  if (h <= 0.18) return h;
  // Soft Ghibli diorama contour terracing on higher slopes without affecting riverbanks.
  const step = 0.45;
  const scaled = (h - 0.18) / step;
  const f = Math.floor(scaled);
  const t = scaled - f;
  const smooth = t * t * (3 - 2 * t);
  const terraced = 0.18 + (f + Math.pow(smooth, 2.2)) * step;
  return h * 0.35 + terraced * 0.65;
}

export function surfaceHeight(x: number, z: number, seed: number) {
  return terracedHeight(x, z, seed);
}

/** Sculpted vertex-colored terrain mesh + animated water shader attribute. */
export function buildTerrainGeometry(world: World, season: number) {
  const halfW = 110, halfD = 96, segX = 220, segZ = 190;
  const geo = new THREE.PlaneGeometry(halfW * 2, halfD * 2, segX, segZ);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position as THREE.BufferAttribute;
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const waterDistAttr = new Float32Array(pos.count);

  const autumn = season >= 2;
  const cDeep = new THREE.Color('#2c584e');
  const cSand = new THREE.Color('#dfc895');
  const cMeadow = new THREE.Color(autumn ? '#a3ad56' : '#7ab265');
  const cSunlit = new THREE.Color(autumn ? '#cdb05b' : '#a1cc74');
  const cHill = new THREE.Color(autumn ? '#bc8c4f' : '#639957');
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const wd = waterDistance(x, z, world.seed);
    const h = wd < 0 ? Math.min(-0.14, groundHeight(x, z, world.seed) - 0.16) : terracedHeight(x, z, world.seed);
    pos.setY(i, h);
    // Clean world-space UVs so painterly grass strokes never stretch near edges.
    uv.setXY(i, x * 0.14, z * 0.14);
    waterDistAttr[i] = wd;

    const patch = Math.sin(x * 0.21 + world.seed) * Math.cos(z * 0.18 - world.seed) * 0.5 + 0.5;
    if (wd < 0.02) {
      tmp.copy(cDeep);
    } else if (wd < 0.72) {
      const u = Math.max(0, Math.min(1, (wd - 0.02) / 0.7));
      tmp.copy(cSand).lerp(cMeadow, u * u);
    } else if (h > 0.55) {
      const u = Math.min(1, (h - 0.55) / 1.6);
      tmp.copy(cMeadow).lerp(cHill, u * 0.76);
    } else {
      tmp.copy(cMeadow).lerp(cSunlit, patch * 0.72);
    }
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.setAttribute('aWaterDist', new THREE.BufferAttribute(waterDistAttr, 1));
  geo.computeVertexNormals();
  return geo;
}

export function buildWaterGeometry(world: World) {
  const halfW = 110, halfD = 96, segX = 200, segZ = 170;
  const geo = new THREE.PlaneGeometry(halfW * 2, halfD * 2, segX, segZ);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const dists = new Float32Array(pos.count);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    dists[i] = waterDistance(x, z, world.seed);
  }
  geo.setAttribute('aWaterDist', new THREE.BufferAttribute(dists, 1));
  return geo;
}

export function createWaterShaderMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uDeep: { value: new THREE.Color('#1d7a8c') },
      uShallow: { value: new THREE.Color('#69d2c7') },
      uFoam: { value: new THREE.Color('#f4fcf9') },
      uSunTint: { value: new THREE.Color('#fff2cc') },
      uNight: { value: 0 },
    },
    vertexShader: `
      attribute float aWaterDist;
      varying float vWaterDist;
      varying vec3 vWorld;
      void main(){
        vWaterDist = aWaterDist;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorld = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uDeep;
      uniform vec3 uShallow;
      uniform vec3 uFoam;
      uniform vec3 uSunTint;
      uniform float uNight;
      varying float vWaterDist;
      varying vec3 vWorld;

      void main(){
        if(vWaterDist > 0.25) discard;
        float edgeMask = 1.0 - smoothstep(-0.06, 0.22, vWaterDist);
        float depthT = clamp(-vWaterDist / 2.2, 0.0, 1.0);
        vec3 base = mix(uShallow, uDeep, smoothstep(0.0, 1.0, depthT));

        float flow = uTime * 0.9;
        float w1 = sin(vWorld.x * 2.4 + vWorld.z * 1.9 - flow * 1.5);
        float w2 = cos(vWorld.x * 3.7 - vWorld.z * 2.8 + flow * 1.15);
        float w3 = sin(vWorld.x * 1.3 - vWorld.z * 4.2 - flow * 0.85);
        float ripple = smoothstep(0.62, 0.95, (w1 * 0.4 + w2 * 0.4 + w3 * 0.2) * 0.5 + 0.5);
        float caustic = smoothstep(0.58, 0.92, abs(w1 + w2) * 0.5) * (1.0 - depthT * 0.65);

        float shoreWave = sin(vWorld.z * 2.5 + vWorld.x * 1.2 + uTime * 2.0) * 0.045;
        float foamBand = 1.0 - smoothstep(0.0, 0.34, abs(vWaterDist + 0.04 + shoreWave));
        float glint = smoothstep(0.87, 0.99, sin(vWorld.x * 4.7 + flow * 2.1) * cos(vWorld.z * 4.2 - flow * 1.4));

        vec3 color = mix(base, uShallow * 1.16, ripple * 0.36 + caustic * 0.16);
        color = mix(color, uSunTint, glint * 0.32 * (1.0 - uNight * 0.72));
        color = mix(color, uFoam, foamBand * 0.74);
        color *= mix(1.0, 0.42, uNight);

        float alpha = clamp((0.83 + depthT * 0.13) * edgeMask, 0.0, 0.96);
        gl_FragColor = vec4(color, alpha);
      }
    `,
  });
}

/** Continuous elevated dirt/stone path ribbons with UVs hugging the sculpted terrain. */
export function buildRoadMeshes(world: World) {
  const roads = designedRoads(world);
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const colors: number[] = [];
  const cDirt = new THREE.Color('#d7b782');
  const cStone = new THREE.Color('#cbc2b1');
  const cGarden = new THREE.Color('#c7a978');

  for (const road of roads) {
    const pts = samplePolyline(roundedRoadPoints(road, roads), 0.32);
    if (pts.length < 2) continue;
    const col = road.surface === 'stone' ? cStone : road.surface === 'boardwalk' ? cGarden : cDirt;
    const half = Math.max(0.18, road.width * 0.45);
    let dist = 0;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      if (i > 0) dist += Math.hypot(p.x - pts[i - 1].x, p.z - pts[i - 1].z);
      const prev = pts[Math.max(0, i - 1)], next = pts[Math.min(pts.length - 1, i + 1)];
      const tx = next.x - prev.x, tz = next.z - prev.z, len = Math.hypot(tx, tz) || 1;
      const nx = -tz / len, nz = tx / len;
      const onBr = world.bridges.some((b) => onBridge(p, b));
      const yOff = onBr ? -0.2 : 0.082;
      const lx = p.x + nx * half, lz = p.z + nz * half, rx = p.x - nx * half, rz = p.z - nz * half;
      const ly = surfaceHeight(lx, lz, world.seed) + yOff;
      const ry = surfaceHeight(rx, rz, world.seed) + yOff;
      const base = positions.length / 3;
      positions.push(lx, ly, lz, rx, ry, rz);
      uvs.push(lx * 0.25, lz * 0.25, rx * 0.25, rz * 0.25);
      colors.push(col.r, col.g, col.b, col.r * 0.94, col.g * 0.94, col.b * 0.94);
      if (i > 0) {
        indices.push(base - 2, base - 1, base, base - 1, base + 1, base);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Build sculpted terraced field beds + 3D stone/wooden borders + expressive 3D crops. */
export function buildFieldsGroup(world: World) {
  const group = new THREE.Group();
  const soilMat = toonMaterial('#7e5b3d', { rim: 0.35, texture: 'soil', repeat: [2, 2] });
  const wetSoilMat = toonMaterial('#506e67', { rim: 0.4, texture: 'soil', repeat: [2, 2] });
  const poolMat = toonMaterial('#5cb7b2', { rim: 0.85, transparent: true, opacity: 0.87 });
  const stoneMat = toonMaterial('#a1a7a2', { rim: 0.55, texture: 'stone' });
  const woodMat = toonMaterial('#865b39', { rim: 0.5, texture: 'wood' });

  const wheatMat = toonMaterial('#e7be4c', { sway: 0.08, rim: 0.95 });
  const milletMat = toonMaterial('#cfa947', { sway: 0.08, rim: 0.85 });
  const grainHeadMat = toonMaterial('#f4d87c', { sway: 0.09, rim: 1.0 });
  const cabbageMat = toonMaterial('#76ae52', { rim: 0.9 });
  const leafDarkMat = toonMaterial('#4e843e', { rim: 0.72 });
  const flaxMat = toonMaterial('#7d95cb', { sway: 0.06, rim: 0.92 });
  const herbMat = toonMaterial('#6aa367', { sway: 0.05, rim: 0.82 });
  const lotusMat = toonMaterial('#f298a8', { rim: 1.05 });
  const gourdMat = toonMaterial('#db8b36', { rim: 0.92 });

  const stalkGeo = new THREE.ConeGeometry(0.058, 0.36, 5);
  stalkGeo.translate(0, 0.18, 0);
  stalkGeo.userData.sharedGeo = true;
  const headSpikeGeo = new THREE.SphereGeometry(0.052, 6, 5);
  headSpikeGeo.scale(0.85, 1.45, 0.85);
  headSpikeGeo.userData.sharedGeo = true;
  const cabGeo = new THREE.IcosahedronGeometry(0.135, 1);
  cabGeo.userData.sharedGeo = true;
  const pebbleGeo = new THREE.DodecahedronGeometry(0.11, 0);
  pebbleGeo.userData.sharedGeo = true;
  const stakeGeo = new THREE.CylinderGeometry(0.036, 0.044, 0.24, 6);
  stakeGeo.translate(0, 0.12, 0);
  stakeGeo.userData.sharedGeo = true;

  for (const e of world.elements) {
    if (!isField(e.kind)) continue;
    const fg = new THREE.Group();
    const poly = elementBoundary(e);
    if (poly.length < 3) continue;
    const centerY = surfaceHeight(e.x, e.z, world.seed);
    const wet = ['rice', 'lotus', 'taro'].includes(e.kind);

    const shape = new THREE.Shape();
    poly.forEach((p, idx) => {
      const lx = p.x - e.x, lz = -(p.z - e.z);
      if (idx === 0) shape.moveTo(lx, lz);
      else shape.lineTo(lx, lz);
    });
    shape.closePath();

    const bedGeo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.085,
      bevelEnabled: true,
      bevelThickness: 0.03,
      bevelSize: 0.04,
      bevelSegments: 1,
    });
    bedGeo.rotateX(-Math.PI / 2);
    const bed = new THREE.Mesh(bedGeo, wet ? wetSoilMat : soilMat);
    bed.position.set(e.x, centerY - 0.01, e.z);
    bed.receiveShadow = true;
    bed.userData.elementId = e.id;
    fg.add(bed);

    if (wet) {
      const poolGeo = new THREE.ShapeGeometry(shape);
      poolGeo.rotateX(-Math.PI / 2);
      const pool = new THREE.Mesh(poolGeo, poolMat);
      pool.position.set(e.x, centerY + 0.11, e.z);
      pool.receiveShadow = true;
      pool.userData.elementId = e.id;
      fg.add(pool);
    }

    const r = random(hash(e.id));
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length];
      // Corner garden post
      const post = new THREE.Mesh(stakeGeo, woodMat);
      post.position.set(a.x, surfaceHeight(a.x, a.z, world.seed) + 0.02, a.z);
      post.castShadow = true;
      fg.add(post);

      const segLen = Math.hypot(b.x - a.x, b.z - a.z);
      const count = Math.max(2, Math.round(segLen / 0.34));
      for (let j = 0; j < count; j++) {
        const u = j / count;
        const px = a.x + (b.x - a.x) * u, pz = a.z + (b.z - a.z) * u;
        const stone = new THREE.Mesh(pebbleGeo, wet || e.kind === 'vegetables' ? stoneMat : woodMat);
        const s = 0.85 + r() * 0.52;
        stone.scale.set(s * 1.25, s * (wet ? 0.78 : 0.96), s);
        stone.position.set(px, surfaceHeight(px, pz, world.seed) + 0.06, pz);
        stone.rotation.set(r() * 0.28, r() * 6.28, r() * 0.28);
        stone.castShadow = true;
        stone.receiveShadow = true;
        fg.add(stone);
      }
    }

    // Bamboo irrigation feeder pipe into wet paddies
    if (wet && poly.length > 0) {
      const p0 = poly[0];
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.8, 7), toonMaterial('#8eb465', { rim: 0.7 }));
      pipe.rotation.z = Math.PI / 2 - 0.12;
      pipe.position.set(p0.x + 0.1, surfaceHeight(p0.x, p0.z, world.seed) + 0.22, p0.z);
      pipe.castShadow = true;
      fg.add(pipe);
    }

    const layout = fieldLayout(e);
    for (const [idx, cp] of layout.crops.entries()) {
      const cy = surfaceHeight(cp.x, cp.z, world.seed) + (wet ? 0.11 : 0.09);
      if (e.kind === 'wheat' || e.kind === 'millet' || e.kind === 'rice' || e.kind === 'hemp') {
        const m = e.kind === 'wheat' ? wheatMat : e.kind === 'millet' ? milletMat : e.kind === 'rice' ? cabbageMat : leafDarkMat;
        for (let k = 0; k < 3; k++) {
          const sx = cp.x + (k - 1) * 0.075;
          const sz = cp.z + (((idx + k) % 2) - 0.5) * 0.065;
          const tuft = new THREE.Mesh(stalkGeo, m);
          tuft.position.set(sx, cy, sz);
          const sc = 0.88 + (idx % 3) * 0.16;
          tuft.scale.set(1, sc, 1);
          tuft.rotation.z = (k - 1) * 0.11;
          tuft.castShadow = true;
          fg.add(tuft);
          if (e.kind === 'wheat' || e.kind === 'millet') {
            const ear = new THREE.Mesh(headSpikeGeo, grainHeadMat);
            ear.position.set(sx - (k - 1) * 0.03, cy + 0.34 * sc, sz);
            fg.add(ear);
          }
        }
      } else if (e.kind === 'vegetables' || e.kind === 'taro') {
        const outer = new THREE.Mesh(cabGeo, leafDarkMat);
        outer.position.set(cp.x, cy + 0.055, cp.z);
        outer.scale.set(1.38, 0.58, 1.38);
        outer.castShadow = true;
        fg.add(outer);
        const head = new THREE.Mesh(cabGeo, e.kind === 'taro' ? leafDarkMat : cabbageMat);
        head.position.set(cp.x, cy + 0.09, cp.z);
        head.scale.set(0.95, 0.85, 0.95);
        head.castShadow = true;
        fg.add(head);
      } else if (e.kind === 'lotus') {
        const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.025, 10), leafDarkMat);
        pad.position.set(cp.x, cy + 0.01, cp.z);
        fg.add(pad);
        if (idx % 2 === 0) {
          const bloom = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.1, 6), lotusMat);
          bloom.position.set(cp.x, cy + 0.055, cp.z);
          fg.add(bloom);
        }
      } else if (e.kind === 'gourd') {
        const leaf = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.02, 7), leafDarkMat);
        leaf.position.set(cp.x, cy + 0.02, cp.z);
        fg.add(leaf);
        const fruit = new THREE.Mesh(cabGeo, gourdMat);
        fruit.position.set(cp.x + 0.03, cy + 0.09, cp.z);
        fruit.scale.set(0.95, 1.15, 0.95);
        fruit.castShadow = true;
        fg.add(fruit);
      } else {
        const sprig = new THREE.Mesh(stalkGeo, e.kind === 'flax' ? flaxMat : herbMat);
        sprig.position.set(cp.x, cy, cp.z);
        sprig.scale.set(1.25, 0.9, 1.25);
        sprig.castShadow = true;
        fg.add(sprig);
        if (e.kind === 'flax' || e.kind === 'herbs') {
          const flower = new THREE.Mesh(pebbleGeo, e.kind === 'flax' ? flaxMat : lotusMat);
          flower.scale.set(0.6, 0.45, 0.6);
          flower.position.set(cp.x, cy + 0.27, cp.z);
          fg.add(flower);
        }
      }
    }
    mergeGroupByMaterial(fg, e.id);
    group.add(fg);
  }
  stalkGeo.dispose();
  headSpikeGeo.dispose();
  cabGeo.dispose();
  pebbleGeo.dispose();
  stakeGeo.dispose();
  return group;
}

/** Cobblestone civic plazas, market squares, mossy river boulders, cattails, lily pads & wildflowers. */
export function buildShorelineDetails(world: World) {
  const group = new THREE.Group();
  const rockMat = toonMaterial('#97a09c', { rim: 0.72, texture: 'stone' });
  const mossRockMat = toonMaterial('#7d9475', { rim: 0.75, texture: 'stone' });
  const reedMat = toonMaterial('#689b55', { sway: 0.08, rim: 0.8 });
  const cattailHeadMat = toonMaterial('#5a3925', { sway: 0.08, rim: 0.5 });
  const lilyMat = toonMaterial('#4f8a4b', { rim: 0.7 });
  const lilyBloomMat = toonMaterial('#f6b4c2', { rim: 0.95 });
  const cobblePlazaMat = toonMaterial('#ded4be', { rim: 0.32, texture: 'cobble', repeat: [2.4, 2.4] });
  const curbStoneMat = toonMaterial('#a89f8d', { rim: 0.48, texture: 'stone' });

  const rockGeo = new THREE.DodecahedronGeometry(0.24, 1);
  rockGeo.userData.sharedGeo = true;
  const reedGeo = new THREE.ConeGeometry(0.036, 0.66, 5);
  reedGeo.translate(0, 0.33, 0);
  reedGeo.userData.sharedGeo = true;
  const cattailGeo = new THREE.CapsuleGeometry(0.03, 0.12, 4, 6);
  cattailGeo.userData.sharedGeo = true;
  const curbGeo = new THREE.DodecahedronGeometry(0.16, 0);
  curbGeo.userData.sharedGeo = true;

  const addCobbledPlaza = (cx: number, cz: number, radius: number) => {
    const cy = surfaceHeight(cx, cz, world.seed) + 0.056;
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius * 1.07, 0.082, 24), cobblePlazaMat);
    disc.position.set(cx, cy, cz);
    disc.receiveShadow = true;
    group.add(disc);
    const curbCount = Math.max(10, Math.round(radius * 7.5));
    for (let i = 0; i < curbCount; i++) {
      const a = (i / curbCount) * Math.PI * 2;
      const sx = cx + Math.cos(a) * (radius + 0.03);
      const sz = cz + Math.sin(a) * (radius + 0.03);
      const curb = new THREE.Mesh(curbGeo, curbStoneMat);
      curb.scale.set(1.25, 0.55, 0.95);
      curb.position.set(sx, surfaceHeight(sx, sz, world.seed) + 0.05, sz);
      curb.rotation.y = -a;
      curb.castShadow = true;
      curb.receiveShadow = true;
      group.add(curb);
    }
  };

  // Market & settlement plazas
  for (const s of world.settlements) {
    addCobbledPlaza(s.center.x, s.center.z, s.role === 'main' ? 3.2 : 2.1);
  }
  for (const m of marketsFor(world)) {
    addCobbledPlaza(m.center.x, m.center.z, 3.05);
  }

  // Stone plaza discs under central hearth/meetingHouse/ritualPole.
  for (const e of world.elements) {
    if (!['meetingHouse', 'storyCircle', 'ritualPole', 'fire'].includes(e.kind)) continue;
    const r = e.kind === 'meetingHouse' ? 2.75 : e.kind === 'ritualPole' ? 2.15 : e.kind === 'storyCircle' ? 1.85 : 1.1;
    addCobbledPlaza(e.x, e.z, r);
  }

  // Scatter rounded riverbed stones, mossy boulders, cattail reeds & floating water lilies.
  const r = random(world.seed + 9182);
  const flowerColors = ['#f6df68', '#f29eb6', '#9ab8f2', '#faf3de'].map((c) => toonMaterial(c, { sway: 0.07, rim: 0.9 }));
  const stemGeo = new THREE.CylinderGeometry(0.015, 0.015, 0.14, 4);
  stemGeo.userData.sharedGeo = true;
  const petalGeo = new THREE.DodecahedronGeometry(0.055, 0);
  petalGeo.userData.sharedGeo = true;

  for (let gx = -46; gx <= 46; gx += 1.65) {
    for (let gz = -34; gz <= 34; gz += 1.65) {
      const px = gx + (r() - 0.5) * 1.15;
      const pz = gz + (r() - 0.5) * 1.15;
      const wd = waterDistance(px, pz, world.seed);

      if (wd > -0.62 && wd < 0.44 && r() > 0.5) {
        if (r() > 0.44) {
          const rock = new THREE.Mesh(rockGeo, r() > 0.48 ? mossRockMat : rockMat);
          const s = 0.52 + r() * 1.05;
          rock.scale.set(s * 1.25, s * 0.64, s);
          rock.position.set(px, wd < 0 ? -0.07 : surfaceHeight(px, pz, world.seed) + 0.03, pz);
          rock.rotation.set((r() - 0.5) * 0.25, r() * 6.28, (r() - 0.5) * 0.25);
          rock.castShadow = true;
          rock.receiveShadow = true;
          group.add(rock);
        } else if (wd > -0.26 && wd < 0.24) {
          for (let k = 0; k < 4; k++) {
            const ox = px + (k - 1.5) * 0.09;
            const oz = pz + ((k % 2) - 0.5) * 0.09;
            const by = wd < 0 ? -0.08 : surfaceHeight(ox, oz, world.seed);
            const stalk = new THREE.Mesh(reedGeo, reedMat);
            stalk.position.set(ox, by, oz);
            stalk.rotation.z = (k - 1.5) * 0.11;
            group.add(stalk);
            if (k % 2 === 0) {
              const tip = new THREE.Mesh(cattailGeo, cattailHeadMat);
              tip.position.set(ox - (k - 1.5) * 0.06, by + 0.58, oz);
              tip.rotation.z = (k - 1.5) * 0.11;
              group.add(tip);
            }
          }
        }
      } else if (wd < -0.25 && wd > -1.2 && r() > 0.88) {
        // Floating water lily pads & blossoms in calm shallows
        const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.02, 9), lilyMat);
        pad.position.set(px, -0.03, pz);
        group.add(pad);
        if (r() > 0.45) {
          const bloom = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.08, 6), lilyBloomMat);
          bloom.position.set(px + 0.03, 0.015, pz);
          group.add(bloom);
        }
      } else if (wd > 1.3 && r() > 0.88) {
        const y = surfaceHeight(px, pz, world.seed);
        if (y < 0.85) {
          // Tiny wildflower meadow tuft
          const colMat = flowerColors[Math.floor(r() * flowerColors.length)];
          for (let k = 0; k < 3; k++) {
            const fx = px + (r() - 0.5) * 0.25;
            const fz = pz + (r() - 0.5) * 0.25;
            const fy = surfaceHeight(fx, fz, world.seed);
            const st = new THREE.Mesh(stemGeo, reedMat);
            st.position.set(fx, fy + 0.06, fz);
            group.add(st);
            const fl = new THREE.Mesh(petalGeo, colMat);
            fl.scale.set(1, 0.55, 1);
            fl.position.set(fx, fy + 0.14, fz);
            group.add(fl);
          }
        }
      }
    }
  }
  mergeGroupByMaterial(group);
  rockGeo.dispose();
  reedGeo.dispose();
  cattailGeo.dispose();
  curbGeo.dispose();
  stemGeo.dispose();
  petalGeo.dispose();
  return group;
}
