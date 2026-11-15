import * as THREE from 'three';

export type TextureKind =
  | 'grass'
  | 'soil'
  | 'cobble'
  | 'thatch'
  | 'wood'
  | 'bark'
  | 'plaster'
  | 'stone'
  | 'wicker'
  | 'cloth'
  | 'foliage';

const textureCache = new Map<string, THREE.CanvasTexture>();

function makeRng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function tileableWrap(ctx: CanvasRenderingContext2D, size: number, draw: (ox: number, oy: number) => void) {
  for (let dx = -1; dx <= 1; dx++) {
    for (let dy = -1; dy <= 1; dy++) {
      ctx.save();
      ctx.translate(dx * size, dy * size);
      draw(dx * size, dy * size);
      ctx.restore();
    }
  }
}

function buildTextureCanvas(kind: TextureKind): HTMLCanvasElement {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = makeRng(
    kind.split('').reduce((acc, ch) => acc * 31 + ch.charCodeAt(0), 17),
  );

  // Neutral bright base so material tint color preserves exact palette while revealing painted detail.
  ctx.fillStyle = '#f3f1ec';
  ctx.fillRect(0, 0, size, size);

  if (kind === 'grass') {
    ctx.fillStyle = '#efefef';
    ctx.fillRect(0, 0, size, size);
    // Soft painterly watercolor meadow patches
    for (let i = 0; i < 65; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 14 + rand() * 28;
      const tone = rand() > 0.45 ? 'rgba(255,255,255,0.22)' : 'rgba(195,212,188,0.24)';
      tileableWrap(ctx, size, () => {
        ctx.fillStyle = tone;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      });
    }
    // Fine grass blade brushstrokes & tiny clover tufts
    for (let i = 0; i < 320; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const h = 5 + rand() * 8;
      const lean = (rand() - 0.5) * 4;
      const shade = 205 + Math.floor(rand() * 45);
      tileableWrap(ctx, size, () => {
        ctx.strokeStyle = `rgba(${shade - 18},${shade},${shade - 22},0.42)`;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + lean * 0.5, y - h * 0.5, x + lean, y - h);
        ctx.stroke();
      });
    }
  } else if (kind === 'soil') {
    ctx.fillStyle = '#ede5d7';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 140; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 8 + rand() * 18;
      const v = 212 + Math.floor(rand() * 36);
      tileableWrap(ctx, size, () => {
        ctx.fillStyle = `rgba(${v},${v - 7},${v - 16},0.22)`;
        ctx.beginPath();
        ctx.ellipse(x, y, r, r * 0.78, rand() * Math.PI, 0, Math.PI * 2);
        ctx.fill();
      });
    }
    for (let i = 0; i < 120; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 1.2 + rand() * 2.4;
      const dark = rand() > 0.52;
      tileableWrap(ctx, size, () => {
        ctx.fillStyle = dark ? 'rgba(136,118,96,0.22)' : 'rgba(255,250,242,0.32)';
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      });
    }
  } else if (kind === 'cobble') {
    // Warm sandstone mortar + varied irregular polygonal flagstones
    ctx.fillStyle = '#c8bea9';
    ctx.fillRect(0, 0, size, size);
    const cols = 8;
    const rows = 8;
    const cw = size / cols;
    const ch = size / rows;
    for (let ry = 0; ry < rows; ry++) {
      for (let cx = 0; cx < cols; cx++) {
        const jx = (rand() - 0.5) * 6 + (ry % 2 === 1 ? cw * 0.48 : 0);
        const jy = (rand() - 0.5) * 5;
        const x = (cx + 0.5) * cw + jx;
        const y = (ry + 0.5) * ch + jy;
        const rx = cw * (0.42 + rand() * 0.08);
        const ryR = ch * (0.4 + rand() * 0.08);
        const warmShift = Math.floor(rand() * 18) - 8;
        const rC = 224 + warmShift;
        const gC = 217 + Math.floor(warmShift * 0.7);
        const bC = 203 + Math.floor(warmShift * 0.4);
        const rot = (rand() - 0.5) * 0.35;
        tileableWrap(ctx, size, () => {
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(rot);
          ctx.fillStyle = `rgb(${rC},${gC},${bC})`;
          ctx.beginPath();
          ctx.roundRect(-rx, -ryR, rx * 2, ryR * 2, 5);
          ctx.fill();
          ctx.strokeStyle = 'rgba(255,252,244,0.32)';
          ctx.lineWidth = 1.2;
          ctx.strokeRect(-rx + 1.5, -ryR + 1.5, rx * 2 - 3, ryR * 2 - 3);
          ctx.restore();
        });
      }
    }
  } else if (kind === 'thatch') {
    ctx.fillStyle = '#e7dfcf';
    ctx.fillRect(0, 0, size, size);
    // Horizontal overlapping reed tiers with vertical bundled straw strokes
    const tiers = 5;
    const tierH = size / tiers;
    for (let t = 0; t < tiers; t++) {
      const y0 = t * tierH;
      // Soft overlap shadow at bottom of tier
      const grad = ctx.createLinearGradient(0, y0, 0, y0 + tierH);
      grad.addColorStop(0, 'rgba(255,252,244,0.22)');
      grad.addColorStop(0.75, 'rgba(235,226,208,0.12)');
      grad.addColorStop(1, 'rgba(135,112,78,0.42)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, y0, size, tierH);
    }
    for (let i = 0; i < 620; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const len = 14 + rand() * 20;
      const v = 185 + Math.floor(rand() * 68);
      tileableWrap(ctx, size, () => {
        ctx.strokeStyle = `rgba(${v},${v - 10},${v - 28},0.48)`;
        ctx.lineWidth = 1.2 + rand() * 1.2;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + (rand() - 0.5) * 3.5, y + len);
        ctx.stroke();
      });
    }
  } else if (kind === 'wood') {
    ctx.fillStyle = '#e5dac8';
    ctx.fillRect(0, 0, size, size);
    const planks = 6;
    const ph = size / planks;
    for (let p = 0; p < planks; p++) {
      const y0 = p * ph;
      const base = 212 + Math.floor(rand() * 32);
      ctx.fillStyle = `rgb(${base},${base - 10},${base - 22})`;
      ctx.fillRect(0, y0, size, ph - 2);
      // Plank seam + woodgrain lines
      ctx.fillStyle = 'rgba(92,68,45,0.46)';
      ctx.fillRect(0, y0 + ph - 2.2, size, 2.2);
      ctx.fillStyle = 'rgba(255,250,240,0.34)';
      ctx.fillRect(0, y0 + 1, size, 1.4);
      for (let g = 0; g < 14; g++) {
        const gy = y0 + 3 + rand() * (ph - 8);
        ctx.strokeStyle = `rgba(128,98,68,${0.12 + rand() * 0.16})`;
        ctx.lineWidth = 1 + rand() * 1.1;
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.bezierCurveTo(size * 0.33, gy + (rand() - 0.5) * 4, size * 0.66, gy + (rand() - 0.5) * 4, size, gy);
        ctx.stroke();
      }
      // Vertical end joints staggered
      const jointX = ((p * 97 + 42) % size);
      ctx.fillStyle = 'rgba(92,68,45,0.38)';
      ctx.fillRect(jointX, y0, 2, ph);
    }
  } else if (kind === 'bark') {
    ctx.fillStyle = '#dcd0c0';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 180; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const h = 18 + rand() * 38;
      const dark = rand() > 0.42;
      tileableWrap(ctx, size, () => {
        ctx.strokeStyle = dark ? 'rgba(95,72,54,0.42)' : 'rgba(255,248,236,0.35)';
        ctx.lineWidth = 1.6 + rand() * 2.2;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + (rand() - 0.5) * 6, y + h * 0.5, x + (rand() - 0.5) * 4, y + h);
        ctx.stroke();
      });
    }
  } else if (kind === 'plaster') {
    ctx.fillStyle = '#f5efe4';
    ctx.fillRect(0, 0, size, size);
    // Warm trowel stipple & mud-lime texture
    for (let i = 0; i < 120; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 8 + rand() * 20;
      const v = 228 + Math.floor(rand() * 26);
      tileableWrap(ctx, size, () => {
        ctx.fillStyle = `rgba(${v},${v - 5},${v - 14},0.28)`;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      });
    }
    // Subtle straw chaff flecks inside mud daub
    for (let i = 0; i < 150; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const a = rand() * Math.PI;
      tileableWrap(ctx, size, () => {
        ctx.strokeStyle = 'rgba(182,158,118,0.28)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + Math.cos(a) * 5, y + Math.sin(a) * 5);
        ctx.stroke();
      });
    }
  } else if (kind === 'stone') {
    ctx.fillStyle = '#c8c3ba';
    ctx.fillRect(0, 0, size, size);
    const courses = 5;
    const ch = size / courses;
    for (let row = 0; row < courses; row++) {
      const y0 = row * ch;
      let xCur = (row % 2) * 26 - 26;
      while (xCur < size + 26) {
        const bw = 42 + rand() * 34;
        const v = 212 + Math.floor(rand() * 36);
        tileableWrap(ctx, size, () => {
          ctx.fillStyle = `rgb(${v},${v - 2},${v - 6})`;
          ctx.beginPath();
          ctx.roundRect(xCur + 2, y0 + 2, bw - 4, ch - 4, 5);
          ctx.fill();
          ctx.strokeStyle = 'rgba(255,255,255,0.34)';
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.moveTo(xCur + 6, y0 + 4);
          ctx.lineTo(xCur + bw - 8, y0 + 4);
          ctx.stroke();
        });
        xCur += bw;
      }
    }
  } else if (kind === 'wicker') {
    ctx.fillStyle = '#e5d4b6';
    ctx.fillRect(0, 0, size, size);
    const step = 16;
    for (let y = 0; y < size; y += step) {
      for (let x = 0; x < size; x += step) {
        const parity = ((x / step) + (y / step)) % 2 === 0;
        ctx.fillStyle = parity ? 'rgba(255,248,232,0.52)' : 'rgba(176,144,98,0.38)';
        ctx.fillRect(x + 1, y + 1, step - 2, step * 0.55);
        ctx.fillStyle = !parity ? 'rgba(255,248,232,0.45)' : 'rgba(155,124,80,0.42)';
        ctx.fillRect(x + 1, y + step * 0.55, step - 2, step * 0.42);
      }
    }
  } else if (kind === 'cloth') {
    ctx.fillStyle = '#f2ede4';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < size; i += 4) {
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.fillRect(i, 0, 1.5, size);
      ctx.fillStyle = 'rgba(180,170,155,0.14)';
      ctx.fillRect(0, i, size, 1.5);
    }
  } else if (kind === 'foliage') {
    ctx.fillStyle = '#ebeae2';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 240; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const rx = 8 + rand() * 14;
      const ry = 5 + rand() * 10;
      const ang = rand() * Math.PI;
      const light = rand() > 0.44;
      tileableWrap(ctx, size, () => {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(ang);
        ctx.fillStyle = light ? 'rgba(255,255,244,0.34)' : 'rgba(145,172,134,0.32)';
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });
    }
  }

  return canvas;
}

export function proceduralTexture(kind: TextureKind, repeatX = 1, repeatY = 1): THREE.CanvasTexture {
  const key = `${kind}:${repeatX.toFixed(2)}:${repeatY.toFixed(2)}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const baseKey = `${kind}:base`;
  let sourceTex = textureCache.get(baseKey);
  if (!sourceTex) {
    const canvas = buildTextureCanvas(kind);
    sourceTex = new THREE.CanvasTexture(canvas);
    sourceTex.colorSpace = THREE.SRGBColorSpace;
    sourceTex.wrapS = THREE.RepeatWrapping;
    sourceTex.wrapT = THREE.RepeatWrapping;
    sourceTex.anisotropy = 4;
    textureCache.set(baseKey, sourceTex);
  }

  if (repeatX === 1 && repeatY === 1) return sourceTex;

  const cloned = sourceTex.clone();
  cloned.repeat.set(repeatX, repeatY);
  cloned.needsUpdate = true;
  textureCache.set(key, cloned);
  return cloned;
}
