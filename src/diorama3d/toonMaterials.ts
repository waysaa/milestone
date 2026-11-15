import * as THREE from 'three';
import { proceduralTexture, type TextureKind } from './materialTextures.ts';

let gradientTexture: THREE.DataTexture | null = null;
function toonGradient() {
  if (gradientTexture) return gradientTexture;
  // Five smooth painterly gouache cel steps so shadows feel soft and volumetric rather than harsh bands.
  const values = new Uint8Array([102, 118, 148, 182, 214, 236, 250, 255]);
  const data = new Uint8Array(values.length * 4);
  for (let i = 0; i < values.length; i++) {
    data[i * 4] = values[i];
    data[i * 4 + 1] = values[i];
    data[i * 4 + 2] = values[i];
    data[i * 4 + 3] = 255;
  }
  const tex = new THREE.DataTexture(data, values.length, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  gradientTexture = tex;
  return tex;
}

export const dioramaUniforms = {
  uTime: { value: 0 },
  uRimColor: { value: new THREE.Color('#ffe4ae') },
  uRimStrength: { value: 0.28 },
  uWind: { value: 0.3 },
};

const materialCache = new Map<string, THREE.Material>();

export type ToonOptions = {
  rim?: number;
  sway?: number;
  vertexColors?: boolean;
  side?: THREE.Side;
  emissive?: string;
  emissiveIntensity?: number;
  transparent?: boolean;
  opacity?: number;
  texture?: TextureKind;
  repeat?: [number, number];
};

/** Cached painterly cel-shaded material with procedural hand-painted texture, warm Fresnel rim & optional wind sway. */
export function toonMaterial(color: string, options: ToonOptions = {}) {
  const repX = options.repeat?.[0] ?? 1;
  const repY = options.repeat?.[1] ?? 1;
  const key = JSON.stringify([
    color,
    options.rim ?? 1,
    options.sway ?? 0,
    !!options.vertexColors,
    options.side ?? THREE.FrontSide,
    options.emissive ?? '',
    options.emissiveIntensity ?? 0,
    !!options.transparent,
    options.opacity ?? 1,
    options.texture ?? '',
    repX,
    repY,
  ]);
  const existing = materialCache.get(key);
  if (existing) return existing;

  const map = options.texture ? proceduralTexture(options.texture, repX, repY) : undefined;

  const mat = new THREE.MeshToonMaterial({
    color: new THREE.Color(color),
    gradientMap: toonGradient(),
    ...(map ? { map } : {}),
    vertexColors: !!options.vertexColors,
    side: options.side ?? THREE.FrontSide,
    transparent: !!options.transparent,
    opacity: options.opacity ?? 1,
    ...(options.emissive
      ? { emissive: new THREE.Color(options.emissive), emissiveIntensity: options.emissiveIntensity ?? 1 }
      : {}),
  });

  const rimFactor = options.rim ?? 1;
  const sway = options.sway ?? 0;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = dioramaUniforms.uTime;
    shader.uniforms.uRimColor = dioramaUniforms.uRimColor;
    shader.uniforms.uRimStrength = dioramaUniforms.uRimStrength;
    shader.uniforms.uWind = dioramaUniforms.uWind;

    if (sway > 0) {
      shader.vertexShader = `uniform float uTime;\nuniform float uWind;\n` + shader.vertexShader;
      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         float swayAmt = max(0.0, position.y) * ${sway.toFixed(3)} * (0.4 + uWind);
         transformed.x += sin(uTime * 2.1 + position.z * 1.9 + position.y * 1.3) * swayAmt;
         transformed.z += cos(uTime * 1.7 + position.x * 1.7) * swayAmt * 0.65;`,
      );
    }
    if (rimFactor > 0) {
      shader.vertexShader = `varying vec3 vWorldPos;\n` + shader.vertexShader;
      shader.vertexShader = shader.vertexShader.replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
         vWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
      );
      shader.fragmentShader =
        `uniform vec3 uRimColor;\nuniform float uRimStrength;\nvarying vec3 vWorldPos;\n` + shader.fragmentShader;
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <dithering_fragment>',
        `vec3 rimNormal = normalize(vNormal);
         vec3 rimView = normalize(vViewPosition);
         float fresnel = pow(1.0 - clamp(dot(rimNormal, rimView), 0.0, 1.0), 2.7);
         float topLift = clamp(rimNormal.y * 0.55 + 0.45, 0.0, 1.0);
         gl_FragColor.rgb += uRimColor * fresnel * uRimStrength * topLift * ${rimFactor.toFixed(2)};
         #include <dithering_fragment>`,
      );
    }
  };
  mat.customProgramCacheKey = () => `diorama-toon-${rimFactor}-${sway}`;
  materialCache.set(key, mat);
  return mat;
}

export function glowMaterial(color: string, intensity = 1.4) {
  const key = `glow:${color}:${intensity}`;
  const existing = materialCache.get(key);
  if (existing) return existing;
  const mat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(color).multiplyScalar(intensity),
    toneMapped: false,
  });
  materialCache.set(key, mat);
  return mat;
}

export function clothBannerMaterial(color: string) {
  const key = `cloth:${color}`;
  const existing = materialCache.get(key);
  if (existing) return existing;
  const mat = toonMaterial(color, { side: THREE.DoubleSide, sway: 0.09, rim: 0.85, texture: 'cloth' });
  materialCache.set(key, mat);
  return mat;
}
