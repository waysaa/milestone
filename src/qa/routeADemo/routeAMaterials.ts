import * as THREE from 'three';

export type RouteATextureKind =
  | 'cobble'
  | 'dirt'
  | 'grass'
  | 'plaster'
  | 'stone'
  | 'slate'
  | 'terracotta'
  | 'wood'
  | 'awningRed'
  | 'awningBlue'
  | 'awningGold';

type MapPair = {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
};

const pairCache = new Map<RouteATextureKind, MapPair>();

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function wrapDraw(ctx: CanvasRenderingContext2D, size: number, fn: () => void) {
  for (let dx = -1; dx <= 1; dx++) {
    for (let dy = -1; dy <= 1; dy++) {
      ctx.save();
      ctx.translate(dx * size, dy * size);
      fn();
      ctx.restore();
    }
  }
}

function finalizeTexture(canvas: HTMLCanvasElement, isColor: boolean, repeatX = 1, repeatY = 1) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 8;
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createPair(kind: RouteATextureKind): MapPair {
  const size = 512;
  const albedo = document.createElement('canvas');
  albedo.width = size;
  albedo.height = size;
  const ctx = albedo.getContext('2d')!;

  const bump = document.createElement('canvas');
  bump.width = size;
  bump.height = size;
  const bctx = bump.getContext('2d')!;

  const rng = mulberry32(
    kind.split('').reduce((acc, ch) => acc * 131 + ch.charCodeAt(0), 42),
  );

  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);

  if (kind === 'cobble') {
    ctx.fillStyle = '#6f675d';
    ctx.fillRect(0, 0, size, size);
    bctx.fillStyle = '#303030';
    bctx.fillRect(0, 0, size, size);

    const rows = 12;
    const cols = 10;
    const rh = size / rows;
    const cw = size / cols;
    const tones = ['#c8bfb0', '#bdb3a4', '#b2a696', '#d1c7b8', '#a99e8f', '#c2b6a4'];
    for (let r = 0; r < rows; r++) {
      const offset = (r % 2) * (cw * 0.5);
      for (let c = 0; c < cols; c++) {
        const x = c * cw + offset + (rng() - 0.5) * 4;
        const y = r * rh + (rng() - 0.5) * 3;
        const w = cw * (0.82 + rng() * 0.1);
        const h = rh * (0.78 + rng() * 0.12);
        const col = tones[Math.floor(rng() * tones.length)];
        const bVal = 175 + Math.floor(rng() * 55);
        wrapDraw(ctx, size, () => {
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.roundRect(x, y, w, h, 8);
          ctx.fill();
          ctx.fillStyle = 'rgba(255,248,235,0.22)';
          ctx.beginPath();
          ctx.roundRect(x + 2, y + 2, w - 4, h * 0.4, 5);
          ctx.fill();
        });
        wrapDraw(bctx, size, () => {
          bctx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
          bctx.beginPath();
          bctx.roundRect(x, y, w, h, 8);
          bctx.fill();
        });
      }
    }
  } else if (kind === 'stone') {
    ctx.fillStyle = '#79746c';
    ctx.fillRect(0, 0, size, size);
    bctx.fillStyle = '#383838';
    bctx.fillRect(0, 0, size, size);

    const rows = 8;
    const rh = size / rows;
    const tones = ['#bbb4a7', '#afa79a', '#c5beb1', '#a39b8e', '#b7afa1'];
    for (let r = 0; r < rows; r++) {
      let cx = (r % 2) * 36;
      while (cx < size) {
        const bw = 54 + rng() * 44;
        const w = Math.min(bw, size - cx + 20);
        const col = tones[Math.floor(rng() * tones.length)];
        const bVal = 170 + Math.floor(rng() * 60);
        const x = cx;
        const y = r * rh + 2;
        const h = rh - 5;
        wrapDraw(ctx, size, () => {
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.roundRect(x + 2, y, w - 4, h, 5);
          ctx.fill();
          ctx.fillStyle = 'rgba(255,250,240,0.18)';
          ctx.fillRect(x + 4, y + 2, w - 8, 5);
          ctx.fillStyle = 'rgba(40,36,30,0.14)';
          ctx.fillRect(x + 4, y + h - 5, w - 8, 4);
        });
        wrapDraw(bctx, size, () => {
          bctx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
          bctx.beginPath();
          bctx.roundRect(x + 2, y, w - 4, h, 5);
          bctx.fill();
        });
        cx += bw;
      }
    }
  } else if (kind === 'terracotta' || kind === 'slate') {
    const isTerra = kind === 'terracotta';
    ctx.fillStyle = isTerra ? '#8d3c28' : '#3a4654';
    ctx.fillRect(0, 0, size, size);
    bctx.fillStyle = '#484848';
    bctx.fillRect(0, 0, size, size);

    const rows = 14;
    const cols = 12;
    const rh = size / rows;
    const cw = size / cols;
    const palette = isTerra
      ? ['#c95b3c', '#bd4e32', '#d26b48', '#b0452b', '#c6613f', '#a6412a']
      : ['#546578', '#4b5b6d', '#607286', '#465465', '#5a6b7e', '#697a8d'];

    for (let r = 0; r < rows; r++) {
      const shift = (r % 2) * (cw * 0.5);
      for (let c = 0; c < cols; c++) {
        const x = c * cw + shift;
        const y = r * rh;
        const col = palette[Math.floor(rng() * palette.length)];
        const bVal = 155 + Math.floor(rng() * 75);
        wrapDraw(ctx, size, () => {
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.roundRect(x + 1.5, y + 1, cw - 3, rh + 3, [2, 2, 10, 10]);
          ctx.fill();
          ctx.fillStyle = 'rgba(255,244,225,0.14)';
          ctx.fillRect(x + 3, y + 2, cw - 6, 4);
          ctx.fillStyle = 'rgba(18,12,10,0.26)';
          ctx.fillRect(x + 1, y + rh - 3, cw - 2, 3);
        });
        wrapDraw(bctx, size, () => {
          bctx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
          bctx.beginPath();
          bctx.roundRect(x + 1.5, y + 1, cw - 3, rh + 2, [2, 2, 10, 10]);
          bctx.fill();
        });
      }
    }
  } else if (kind === 'plaster') {
    ctx.fillStyle = '#f2e8d5';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 160; i++) {
      const x = rng() * size;
      const y = rng() * size;
      const r = 12 + rng() * 36;
      const warm = rng() > 0.5;
      wrapDraw(ctx, size, () => {
        ctx.fillStyle = warm ? 'rgba(255,250,242,0.18)' : 'rgba(214,196,170,0.16)';
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      });
      wrapDraw(bctx, size, () => {
        bctx.fillStyle = warm ? 'rgba(155,155,155,0.18)' : 'rgba(105,105,105,0.16)';
        bctx.beginPath();
        bctx.arc(x, y, r * 0.8, 0, Math.PI * 2);
        ctx.fill();
      });
    }
  } else if (kind === 'wood') {
    ctx.fillStyle = '#765033';
    ctx.fillRect(0, 0, size, size);
    const planks = 8;
    const pw = size / planks;
    for (let p = 0; p < planks; p++) {
      const x = p * pw;
      const shade = ['#7c5436', '#704b30', '#865b3b', '#69452c'][p % 4];
      ctx.fillStyle = shade;
      ctx.fillRect(x + 1, 0, pw - 2, size);
      ctx.fillStyle = '#3c2516';
      ctx.fillRect(x, 0, 2, size);
      bctx.fillStyle = '#a8a8a8';
      bctx.fillRect(x + 2, 0, pw - 4, size);
      bctx.fillStyle = '#404040';
      bctx.fillRect(x, 0, 2, size);
      for (let g = 0; g < 18; g++) {
        const gx = x + 4 + rng() * (pw - 8);
        ctx.strokeStyle = 'rgba(42,24,12,0.22)';
        ctx.lineWidth = 1 + rng() * 1.5;
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.bezierCurveTo(gx + (rng() - 0.5) * 6, size * 0.33, gx + (rng() - 0.5) * 6, size * 0.66, gx, size);
        ctx.stroke();
      }
    }
  } else if (kind === 'grass') {
    ctx.fillStyle = '#739f4f';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 220; i++) {
      const x = rng() * size;
      const y = rng() * size;
      const r = 10 + rng() * 34;
      const col = rng() > 0.45 ? 'rgba(148,187,94,0.22)' : 'rgba(84,128,58,0.22)';
      wrapDraw(ctx, size, () => {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      });
    }
    for (let i = 0; i < 520; i++) {
      const x = rng() * size;
      const y = rng() * size;
      const h = 7 + rng() * 10;
      const lean = (rng() - 0.5) * 5;
      wrapDraw(ctx, size, () => {
        ctx.strokeStyle = rng() > 0.4 ? 'rgba(164,202,102,0.45)' : 'rgba(65,105,46,0.35)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + lean * 0.5, y - h * 0.5, x + lean, y - h);
        ctx.stroke();
      });
    }
  } else if (kind === 'dirt') {
    ctx.fillStyle = '#c4a678';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 180; i++) {
      const x = rng() * size;
      const y = rng() * size;
      const r = 8 + rng() * 26;
      wrapDraw(ctx, size, () => {
        ctx.fillStyle = rng() > 0.5 ? 'rgba(218,192,148,0.24)' : 'rgba(154,122,82,0.22)';
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      });
    }
    for (let i = 0; i < 160; i++) {
      const x = rng() * size;
      const y = rng() * size;
      const r = 1.5 + rng() * 3;
      wrapDraw(ctx, size, () => {
        ctx.fillStyle = 'rgba(120,98,74,0.36)';
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      });
    }
  } else {
    const colors: Record<string, [string, string]> = {
      awningRed: ['#c9493b', '#f4ead8'],
      awningBlue: ['#3b6992', '#f4ead8'],
      awningGold: ['#d49736', '#f4ead8'],
    };
    const [c1, c2] = colors[kind] ?? ['#c9493b', '#f4ead8'];
    const stripes = 8;
    const sw = size / stripes;
    for (let i = 0; i < stripes; i++) {
      ctx.fillStyle = i % 2 === 0 ? c1 : c2;
      ctx.fillRect(i * sw, 0, sw, size);
    }
    ctx.fillStyle = 'rgba(80,60,40,0.08)';
    for (let y = 0; y < size; y += 6) ctx.fillRect(0, y, size, 1);
  }

  return {
    map: finalizeTexture(albedo, true),
    bumpMap: finalizeTexture(bump, false),
  };
}

export function getTexturePair(kind: RouteATextureKind): MapPair {
  let pair = pairCache.get(kind);
  if (!pair) {
    pair = createPair(kind);
    pairCache.set(kind, pair);
  }
  return pair;
}

export function makePbrMaterial(
  kind: RouteATextureKind,
  opts: {
    color?: string;
    roughness?: number;
    metalness?: number;
    bumpScale?: number;
    repeat?: [number, number];
    vertexColors?: boolean;
    side?: THREE.Side;
    emissive?: string;
    emissiveIntensity?: number;
  } = {},
) {
  const base = getTexturePair(kind);
  const map = base.map.clone();
  map.needsUpdate = true;
  const bumpMap = base.bumpMap.clone();
  bumpMap.needsUpdate = true;
  if (opts.repeat) {
    map.repeat.set(opts.repeat[0], opts.repeat[1]);
    bumpMap.repeat.set(opts.repeat[0], opts.repeat[1]);
  }
  return new THREE.MeshStandardMaterial({
    color: new THREE.Color(opts.color ?? '#ffffff'),
    map,
    bumpMap,
    bumpScale: opts.bumpScale ?? 0.04,
    roughness: opts.roughness ?? 0.84,
    metalness: opts.metalness ?? 0.03,
    vertexColors: opts.vertexColors ?? false,
    side: opts.side ?? THREE.FrontSide,
    ...(opts.emissive
      ? { emissive: new THREE.Color(opts.emissive), emissiveIntensity: opts.emissiveIntensity ?? 1 }
      : {}),
  });
}

/**
 * Bake vertical & radial ambient occlusion into a geometry's vertex colors so
 * roof eaves, base walls, arch undersides, and stone steps feel physically grounded.
 */
export function bakeVerticalAO(
  geometry: THREE.BufferGeometry,
  options: { bottomDark?: number; topBright?: number; centerDark?: number; baseColor?: string } = {},
) {
  geometry.computeBoundingBox();
  const bb = geometry.boundingBox!;
  const minY = bb.min.y;
  const spanY = Math.max(0.001, bb.max.y - bb.min.y);
  const cx = (bb.min.x + bb.max.x) * 0.5;
  const cz = (bb.min.z + bb.max.z) * 0.5;
  const maxR = Math.max(0.001, Math.hypot(bb.max.x - cx, bb.max.z - cz));

  const pos = geometry.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const bottomDark = options.bottomDark ?? 0.58;
  const topBright = options.topBright ?? 1.04;
  const centerDark = options.centerDark ?? 0.0;
  const base = new THREE.Color(options.baseColor ?? '#ffffff');

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const ty = THREE.MathUtils.clamp((y - minY) / spanY, 0, 1);
    const radial = THREE.MathUtils.clamp(Math.hypot(x - cx, z - cz) / maxR, 0, 1);
    const ao =
      THREE.MathUtils.lerp(bottomDark, topBright, Math.pow(ty, 0.72)) *
      (1 - centerDark * (1 - radial));
    colors[i * 3] = Math.min(1.1, base.r * ao);
    colors[i * 3 + 1] = Math.min(1.1, base.g * ao);
    colors[i * 3 + 2] = Math.min(1.1, base.b * ao);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geometry;
}

export function createStylizedWaterMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    uniforms: {
      uTime: { value: 0 },
      uShallowColor: { value: new THREE.Color('#479f9a') },
      uDeepColor: { value: new THREE.Color('#1f5762') },
      uSunColor: { value: new THREE.Color('#fff0c2') },
      uSunDir: { value: new THREE.Vector3(0.6, 0.65, 0.45).normalize() },
      uNight: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      varying vec2 vUv;
      uniform float uTime;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        wp.y += sin(wp.x * 0.7 + uTime * 1.4) * 0.025 + cos(wp.z * 0.9 - uTime * 1.1) * 0.02;
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vWorldPos;
      varying vec2 vUv;
      uniform float uTime;
      uniform vec3 uShallowColor;
      uniform vec3 uDeepColor;
      uniform vec3 uSunColor;
      uniform vec3 uSunDir;
      uniform float uNight;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      void main() {
        vec2 p = vWorldPos.xz * 0.38;
        float w1 = noise(p + vec2(uTime * 0.16, uTime * 0.09));
        float w2 = noise(p * 2.1 - vec2(uTime * 0.12, -uTime * 0.15));
        float ripple = w1 * 0.6 + w2 * 0.4;

        // Channel depth gradient across river cross-section
        float bankFactor = abs(vUv.y - 0.5) * 2.0;
        float shallowMix = smoothstep(0.45, 0.95, bankFactor);
        vec3 base = mix(uDeepColor, uShallowColor, shallowMix);
        base = mix(base, base * vec3(0.42, 0.5, 0.72), uNight * 0.72);

        // Caustic shimmer & subtle shore foam lines
        float crest = smoothstep(0.66, 0.84, ripple);
        vec3 col = mix(base, uSunColor * 0.88, crest * (0.18 - uNight * 0.1));

        float foamBand = smoothstep(0.82, 0.96, bankFactor + (ripple - 0.5) * 0.16);
        col = mix(col, vec3(0.92, 0.96, 0.97), foamBand * (0.48 - uNight * 0.28));

        // Sun specular sparkles
        vec3 nrm = normalize(vec3((w1 - 0.5) * 0.35, 1.0, (w2 - 0.5) * 0.35));
        vec3 viewDir = normalize(vec3(0.5, 0.8, 0.7));
        vec3 halfVec = normalize(uSunDir + viewDir);
        float spec = pow(max(dot(nrm, halfVec), 0.0), 48.0);
        col += uSunColor * spec * (0.55 - uNight * 0.4);

        gl_FragColor = vec4(col, 0.9);
      }
    `,
  });
}

/** Custom Tilt-Shift + Soft Vignette post-processing shader for miniature diorama feel. */
export const TiltShiftVignetteShader = {
  uniforms: {
    tDiffuse: { value: null },
    uResolution: { value: new THREE.Vector2(1440, 900) },
    uBlurAmount: { value: 1.65 },
    uVignette: { value: 0.22 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform vec2 uResolution;
    uniform float uBlurAmount;
    uniform float uVignette;
    varying vec2 vUv;

    void main() {
      float focusDist = abs(vUv.y - 0.48);
      float blurFactor = smoothstep(0.16, 0.52, focusDist) * uBlurAmount;
      vec2 texel = (1.0 / max(uResolution, vec2(1.0))) * blurFactor;

      vec4 sum = texture2D(tDiffuse, vUv) * 0.28;
      sum += texture2D(tDiffuse, vUv + vec2(texel.x, 0.0)) * 0.12;
      sum += texture2D(tDiffuse, vUv - vec2(texel.x, 0.0)) * 0.12;
      sum += texture2D(tDiffuse, vUv + vec2(0.0, texel.y)) * 0.12;
      sum += texture2D(tDiffuse, vUv - vec2(0.0, texel.y)) * 0.12;
      sum += texture2D(tDiffuse, vUv + vec2(texel.x, texel.y)) * 0.06;
      sum += texture2D(tDiffuse, vUv + vec2(-texel.x, texel.y)) * 0.06;
      sum += texture2D(tDiffuse, vUv + vec2(texel.x, -texel.y)) * 0.06;
      sum += texture2D(tDiffuse, vUv + vec2(-texel.x, -texel.y)) * 0.06;

      // Gentle miniature warm vignette
      vec2 centered = vUv - 0.5;
      float vig = 1.0 - dot(centered, centered) * uVignette * 1.4;
      sum.rgb *= vig;
      gl_FragColor = sum;
    }
  `,
};
