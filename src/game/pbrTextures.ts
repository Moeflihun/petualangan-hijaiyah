import * as THREE from 'three';

export interface PbrTextureSet {
  map: THREE.CanvasTexture;
  normalMap: THREE.DataTexture;
  roughnessMap: THREE.CanvasTexture;
}

export interface FoliageCardSet {
  map: THREE.CanvasTexture;
  alphaMap: THREE.CanvasTexture;
  normalMap: THREE.DataTexture;
}

export interface PbrLibrary {
  grass: PbrTextureSet;
  dirt: PbrTextureSet;
  sand: PbrTextureSet;
  stone: PbrTextureSet;
  carvedStone: PbrTextureSet;
  wood: PbrTextureSet;
  bark: PbrTextureSet;
  foliage: PbrTextureSet;
  dinoScale: PbrTextureSet;
  goldMetal: PbrTextureSet;
  waterNormalA: THREE.DataTexture;
  waterNormalB: THREE.DataTexture;
  leafCard: FoliageCardSet;
  palmFrondCard: FoliageCardSet;
  grassBladeCard: FoliageCardSet;
  softParticle: THREE.CanvasTexture;
  dispose: () => void;
}

// ---------- Fast Seamless Procedural Noise Suite (Value, Gradient, fBM, Voronoi) ----------

function hash2(ix: number, iy: number, period: number, seed: number): number {
  const x = ((ix % period) + period) % period;
  const y = ((iy % period) + period) % period;
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}

function hash2Vec(ix: number, iy: number, period: number, seed: number): [number, number] {
  const a = hash2(ix, iy, period, seed);
  const b = hash2(ix, iy, period, seed + 17.3);
  return [a, b];
}

function tileNoise(u: number, v: number, freq: number, seed: number): number {
  const x = u * freq;
  const y = v * freq;
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy, freq, seed);
  const b = hash2(ix + 1, iy, freq, seed);
  const c = hash2(ix, iy + 1, freq, seed);
  const d = hash2(ix + 1, iy + 1, freq, seed);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

function tileFbm(u: number, v: number, baseFreq: number, octaves: number, seed: number): number {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let freq = baseFreq;
  for (let i = 0; i < octaves; i++) {
    sum += tileNoise(u, v, freq, seed + i * 19.3) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2;
  }
  return sum / Math.max(0.0001, norm);
}

/**
 * Seamless tileable Voronoi cellular noise returning [f1 (nearest dist), f2 - f1 (cell ridge edge)].
 */
function tileVoronoi(u: number, v: number, freq: number, seed: number): [number, number] {
  const x = u * freq;
  const y = v * freq;
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  let f1 = 10;
  let f2 = 10;

  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const [rx, ry] = hash2Vec(ix + dx, iy + dy, freq, seed);
      const px = dx + rx * 0.85 + 0.075 - fx;
      const py = dy + ry * 0.85 + 0.075 - fy;
      const d = Math.hypot(px, py);
      if (d < f1) {
        f2 = f1;
        f1 = d;
      } else if (d < f2) {
        f2 = d;
      }
    }
  }
  return [Math.min(1, f1), Math.min(1, f2 - f1)];
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function makeNormalFromHeight(
  height: Float32Array,
  size: number,
  strength: number,
  repeatX: number,
  repeatY: number,
): THREE.DataTexture {
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    const ym = (y - 1 + size) % size;
    const yp = (y + 1) % size;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;
      const dx = (height[y * size + xp] - height[y * size + xm]) * strength;
      const dy = (height[yp * size + x] - height[ym * size + x]) * strength;
      const nx = -dx;
      const ny = -dy;
      const nz = 1.0;
      const invLen = 1.0 / Math.hypot(nx, ny, nz);
      const idx = (y * size + x) * 4;
      data[idx] = Math.round((nx * invLen * 0.5 + 0.5) * 255);
      data[idx + 1] = Math.round((ny * invLen * 0.5 + 0.5) * 255);
      data[idx + 2] = Math.round((nz * invLen * 0.5 + 0.5) * 255);
      data[idx + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.needsUpdate = true;
  return tex;
}

function configureTexture(
  tex: THREE.CanvasTexture,
  isColor: boolean,
  repeatX: number,
  repeatY: number,
  anisotropy: number,
  clamp = false,
): THREE.CanvasTexture {
  tex.wrapS = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.wrapT = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  if (!clamp) tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

function buildPbrSet(
  size: number,
  repeatX: number,
  repeatY: number,
  anisotropy: number,
  normalStrength: number,
  sampler: (u: number, v: number) => {
    r: number;
    g: number;
    b: number;
    rough: number;
    height: number;
  },
): PbrTextureSet {
  const cAlbedo = document.createElement('canvas');
  cAlbedo.width = size;
  cAlbedo.height = size;
  const ctxA = cAlbedo.getContext('2d')!;
  const imgA = ctxA.createImageData(size, size);

  const cRough = document.createElement('canvas');
  cRough.width = size;
  cRough.height = size;
  const ctxR = cRough.getContext('2d')!;
  const imgR = ctxR.createImageData(size, size);

  const height = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const s = sampler(u, v);
      const p = (y * size + x) * 4;
      imgA.data[p] = Math.max(0, Math.min(255, Math.round(s.r)));
      imgA.data[p + 1] = Math.max(0, Math.min(255, Math.round(s.g)));
      imgA.data[p + 2] = Math.max(0, Math.min(255, Math.round(s.b)));
      imgA.data[p + 3] = 255;

      const rv = Math.max(0, Math.min(255, Math.round(s.rough * 255)));
      imgR.data[p] = rv;
      imgR.data[p + 1] = rv;
      imgR.data[p + 2] = rv;
      imgR.data[p + 3] = 255;

      height[y * size + x] = s.height;
    }
  }

  ctxA.putImageData(imgA, 0, 0);
  ctxR.putImageData(imgR, 0, 0);

  const map = configureTexture(new THREE.CanvasTexture(cAlbedo), true, repeatX, repeatY, anisotropy);
  const roughnessMap = configureTexture(new THREE.CanvasTexture(cRough), false, repeatX, repeatY, anisotropy);
  const normalMap = makeNormalFromHeight(height, size, normalStrength, repeatX, repeatY);
  normalMap.anisotropy = anisotropy;

  return { map, normalMap, roughnessMap };
}

function buildWaterNormalMap(size: number, seed: number, strength: number): THREE.DataTexture {
  const h = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const [v1] = tileVoronoi(u, v, 6, seed);
      const [v2] = tileVoronoi(u + 0.37, v + 0.19, 10, seed + 5.1);
      const swell = tileFbm(u, v, 4, 3, seed + 13.7);
      const ripple = Math.sin((u * 6 + v * 2 + swell * 1.4) * Math.PI * 2) * 0.12;
      h[y * size + x] = v1 * 0.42 + v2 * 0.24 + swell * 0.38 + ripple;
    }
  }
  const tex = makeNormalFromHeight(h, size, strength, 1, 1);
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  return tex;
}

// ---------- Alpha-Cutout Botanical Foliage Card Generators ----------

function buildAlphaAndNormalFromCanvas(
  colorCanvas: HTMLCanvasElement,
  anisotropy: number,
  normalStrength = 2.4,
): FoliageCardSet {
  const size = colorCanvas.width;
  const ctxC = colorCanvas.getContext('2d')!;
  const src = ctxC.getImageData(0, 0, size, size);

  const cAlpha = document.createElement('canvas');
  cAlpha.width = size;
  cAlpha.height = size;
  const ctxA = cAlpha.getContext('2d')!;
  const imgA = ctxA.createImageData(size, size);
  const height = new Float32Array(size * size);

  for (let i = 0; i < size * size; i++) {
    const p = i * 4;
    const a = src.data[p + 3];
    imgA.data[p] = a;
    imgA.data[p + 1] = a;
    imgA.data[p + 2] = a;
    imgA.data[p + 3] = 255;
    // Slight dome height proportional to luminance + edge alpha
    const lum = (src.data[p] * 0.299 + src.data[p + 1] * 0.587 + src.data[p + 2] * 0.114) / 255;
    height[i] = (a / 255) * (0.45 + lum * 0.55);
  }
  ctxA.putImageData(imgA, 0, 0);

  const map = configureTexture(new THREE.CanvasTexture(colorCanvas), true, 1, 1, anisotropy, true);
  const alphaMap = configureTexture(new THREE.CanvasTexture(cAlpha), false, 1, 1, anisotropy, true);
  const normalMap = makeNormalFromHeight(height, size, normalStrength, 1, 1);
  normalMap.wrapS = THREE.ClampToEdgeWrapping;
  normalMap.wrapT = THREE.ClampToEdgeWrapping;
  normalMap.anisotropy = anisotropy;

  return { map, alphaMap, normalMap };
}

/**
 * Generates a crisp botanical leaf-cluster cutout card (used for giant trees & hiding bushes!)
 * so canopies have rich jagged silhouettes and cast authentic dappled shadows.
 */
function createLeafClusterCard(anisotropy: number): FoliageCardSet {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  // Subtle dark woody stem fork inside center
  ctx.strokeStyle = '#3b6d2e';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(size * 0.5, size * 0.88);
  ctx.quadraticCurveTo(size * 0.48, size * 0.52, size * 0.5, size * 0.18);
  ctx.stroke();

  const leafCount = 19;
  for (let i = 0; i < leafCount; i++) {
    const t = i / leafCount;
    const angle = i * 2.39996;
    const dist = 16 + Math.sqrt(t) * 68;
    const lx = size * 0.5 + Math.cos(angle) * dist;
    const ly = size * 0.5 + Math.sin(angle) * dist * 0.92;
    const len = 36 + (i % 4) * 10;
    const wid = 17 + (i % 3) * 5;

    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(angle + ((i % 2) * 2 - 1) * 0.28);

    const grad = ctx.createLinearGradient(-len * 0.4, 0, len * 0.8, 0);
    if (i % 3 === 0) {
      grad.addColorStop(0, '#1e8a38');
      grad.addColorStop(0.55, '#4ade80');
      grad.addColorStop(1, '#a3f08c');
    } else if (i % 3 === 1) {
      grad.addColorStop(0, '#156c2c');
      grad.addColorStop(0.6, '#27b84e');
      grad.addColorStop(1, '#7de066');
    } else {
      grad.addColorStop(0, '#228232');
      grad.addColorStop(0.55, '#3ec758');
      grad.addColorStop(1, '#b6f285');
    }

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-len * 0.42, 0);
    ctx.quadraticCurveTo(0, -wid, len * 0.68, 0);
    ctx.quadraticCurveTo(0, wid, -len * 0.42, 0);
    ctx.closePath();
    ctx.fill();

    // Central luminous leaf vein
    ctx.strokeStyle = 'rgba(225, 255, 190, 0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-len * 0.34, 0);
    ctx.lineTo(len * 0.55, 0);
    ctx.stroke();

    ctx.restore();
  }

  return buildAlphaAndNormalFromCanvas(c, anisotropy, 2.2);
}

/**
 * Generates a crisp feathery palm/fern frond alpha-cutout texture radiating along +U (left -> right).
 */
function createPalmFrondCard(anisotropy: number): FoliageCardSet {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  const midY = size * 0.5;
  // Crisp serrated pinnae leaflets along both sides of central rachis
  const pairs = 15;
  for (let i = 0; i < pairs; i++) {
    const t = (i + 0.5) / pairs;
    const x = 14 + t * (size - 28);
    const envelope = Math.sin(Math.pow(t, 0.62) * Math.PI);
    const bladeLen = 18 + envelope * 94;
    const bladeW = 10 + envelope * 7;

    [-1, 1].forEach((side) => {
      ctx.save();
      ctx.translate(x, midY);
      ctx.rotate(side * (1.16 - t * 0.32));

      const grad = ctx.createLinearGradient(0, 0, bladeLen, 0);
      grad.addColorStop(0, '#1e7f34');
      grad.addColorStop(0.55, '#3fd156');
      grad.addColorStop(1, '#b9f57f');

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(bladeLen * 0.45, -bladeW * side, bladeLen, bladeLen * 0.08 * side);
      ctx.quadraticCurveTo(bladeLen * 0.45, bladeW * 0.5 * side, 0, 2 * side);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    });
  }

  // Central woody stem spine
  const spineGrad = ctx.createLinearGradient(0, 0, size, 0);
  spineGrad.addColorStop(0, '#5a8f2f');
  spineGrad.addColorStop(1, '#a9e66f');
  ctx.strokeStyle = spineGrad;
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(4, midY);
  ctx.lineTo(size - 10, midY);
  ctx.stroke();

  return buildAlphaAndNormalFromCanvas(c, anisotropy, 2.0);
}

/**
 * Generates an alpha-cutout wild grass tuft card (bottom root -> feathered curved blades top).
 */
function createGrassBladeCard(anisotropy: number): FoliageCardSet {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  const blades = [
    { x: 18, h: 74, lean: -14, w: 9 },
    { x: 34, h: 102, lean: -10, w: 10 },
    { x: 52, h: 118, lean: -4, w: 11 },
    { x: 68, h: 114, lean: 6, w: 11 },
    { x: 86, h: 98, lean: 12, w: 10 },
    { x: 104, h: 78, lean: 16, w: 9 },
  ];

  blades.forEach((b, i) => {
    const grad = ctx.createLinearGradient(b.x, size, b.x + b.lean, size - b.h);
    grad.addColorStop(0, '#1e6e2e');
    grad.addColorStop(0.45, i % 2 === 0 ? '#49c956' : '#3cb54a');
    grad.addColorStop(1, '#c8f57f');

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(b.x - b.w * 0.5, size);
    ctx.quadraticCurveTo(b.x - b.w * 0.1 + b.lean * 0.4, size - b.h * 0.55, b.x + b.lean, size - b.h);
    ctx.quadraticCurveTo(b.x + b.w * 0.35 + b.lean * 0.4, size - b.h * 0.55, b.x + b.w * 0.5, size);
    ctx.closePath();
    ctx.fill();
  });

  return buildAlphaAndNormalFromCanvas(c, anisotropy, 1.8);
}

export function createSoftParticleTexture(): THREE.CanvasTexture {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
  grad.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
  grad.addColorStop(0.28, 'rgba(255, 250, 235, 0.85)');
  grad.addColorStop(0.62, 'rgba(255, 244, 214, 0.28)');
  grad.addColorStop(1.0, 'rgba(255, 244, 214, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createPbrLibrary(maxAnisotropy: number): PbrLibrary {
  const aniso = Math.max(1, Math.min(8, maxAnisotropy));

  // 1. Rich mossy meadow grass (fBM + fine grass blades + subtle Voronoi clover clusters)
  const grass = buildPbrSet(256, 16, 16, aniso, 2.8, (u, v) => {
    const macro = tileFbm(u, v, 4, 3, 1.7);
    const fine = tileFbm(u, v, 16, 2, 11.3);
    const [clover] = tileVoronoi(u, v, 12, 23.4);
    const blades = Math.pow(tileNoise(u, v, 32, 29.1), 1.5);
    const val = 0.78 + macro * 0.2 + fine * 0.14 + blades * 0.09;
    return {
      r: 222 * val - blades * 8,
      g: 238 * val + blades * 9 + (1 - clover) * 6,
      b: 204 * val - macro * 18,
      rough: 0.76 + (1 - blades) * 0.18,
      height: macro * 0.36 + fine * 0.3 + blades * 0.22 + (1 - clover) * 0.12,
    };
  });

  // 2. Compacted dirt path with Voronoi gravel & grit
  const dirt = buildPbrSet(128, 6, 6, aniso, 3.6, (u, v) => {
    const n = tileFbm(u, v, 6, 3, 4.2);
    const [pCell, pEdge] = tileVoronoi(u, v, 14, 31.7);
    const pebble = pCell < 0.24 ? 1.0 - pCell * 2.5 : 0.0;
    const crack = smoothstep(0.08, 0.0, pEdge) * 0.35;
    return {
      r: 172 + n * 40 + pebble * 28 - crack * 38,
      g: 130 + n * 34 + pebble * 24 - crack * 32,
      b: 84 + n * 24 + pebble * 22 - crack * 24,
      rough: pebble > 0.2 ? 0.58 : 0.88 + n * 0.1,
      height: n * 0.55 + pebble * 0.4 - crack * 0.3,
    };
  });

  // 3. Sandy wind-rippled riverbank & beach texture
  const sand = buildPbrSet(128, 8, 8, aniso, 2.2, (u, v) => {
    const ripple = Math.sin((u * 8 + tileFbm(u, v, 4, 2, 12.1) * 2.1) * Math.PI * 2) * 0.5 + 0.5;
    const grain = tileNoise(u, v, 32, 44.3);
    const shell = grain > 0.94 ? 1.0 : 0.0;
    return {
      r: 226 + ripple * 22 + shell * 25,
      g: 204 + ripple * 20 + shell * 24,
      b: 148 + ripple * 16 + shell * 26,
      rough: shell ? 0.42 : 0.82 + grain * 0.12,
      height: ripple * 0.58 + grain * 0.22 + shell * 0.2,
    };
  });

  // 4. Stratified cave & boulder stone with Voronoi fracture cracks & subtle damp veins
  const stone = buildPbrSet(256, 2, 2, aniso, 4.4, (u, v) => {
    const warp = tileFbm(u, v, 4, 3, 7.5) * 0.14;
    const strata = Math.sin((v + warp) * Math.PI * 10) * 0.5 + 0.5;
    const detail = tileFbm(u, v, 10, 3, 19.2);
    const [, vEdge] = tileVoronoi(u, v, 6, 47.9);
    const fissure = smoothstep(0.06, 0.0, vEdge);
    const damp = smoothstep(0.6, 0.86, tileFbm(u, v, 3, 2, 41.0));
    const mossHint = smoothstep(0.72, 0.92, detail * strata);
    const lum = 108 + strata * 40 + detail * 42 - damp * 26 - fissure * 44;
    return {
      r: lum * (1 - mossHint * 0.2),
      g: lum * (1 + mossHint * 0.08),
      b: lum * (1.04 + damp * 0.12 - mossHint * 0.18),
      rough: Math.max(0.32, 0.88 - damp * 0.46 + detail * 0.08),
      height: strata * 0.44 + detail * 0.36 + damp * 0.08 - fissure * 0.35,
    };
  });

  // 5. Carved stone pedestal ashlar blocks with chiselled borders
  const carvedStone = buildPbrSet(128, 2, 2, aniso, 3.8, (u, v) => {
    const row = Math.floor(v * 4);
    const fu = (u * 2 + (row % 2) * 0.5) % 1;
    const fv = (v * 4) % 1;
    const mortar = fu < 0.05 || fu > 0.95 || fv < 0.08 || fv > 0.92 ? 0 : 1;
    const chisels = tileFbm(u, v, 12, 2, 91.2);
    const bevel = Math.min(fu, 1 - fu, fv, 1 - fv);
    const edge = smoothstep(0.02, 0.14, bevel);
    const lum = (118 + chisels * 46) * (0.62 + mortar * 0.38) * (0.85 + edge * 0.15);
    return {
      r: lum * 1.02,
      g: lum * 1.0,
      b: lum * 0.96,
      rough: mortar ? 0.68 + chisels * 0.2 : 0.94,
      height: mortar * (0.45 + edge * 0.35 + chisels * 0.2),
    };
  });

  // 6. Weathered warm wood grain planks
  const wood = buildPbrSet(256, 2, 2, aniso, 3.4, (u, v) => {
    const plankIdx = Math.floor(v * 4);
    const plankV = (v * 4) % 1;
    const seam = plankV < 0.05 || plankV > 0.95 ? 0 : 1;
    const grain = tileFbm(u + plankIdx * 0.37, v * 0.4, 8, 3, 13.5 + plankIdx * 3.1);
    const ring = Math.sin((u * 14 + grain * 4.5) * Math.PI) * 0.5 + 0.5;
    const knot = smoothstep(0.18, 0.02, Math.hypot((u - 0.32 - (plankIdx % 2) * 0.35) * 1.8, (plankV - 0.5) * 2.5));
    const shade = (0.55 + seam * 0.45) * (0.84 + ring * 0.2 + (plankIdx % 2) * 0.06 - knot * 0.22);
    return {
      r: 186 * shade,
      g: 124 * shade,
      b: 68 * shade,
      rough: seam ? 0.58 + ring * 0.26 : 0.96,
      height: seam * (0.65 + ring * 0.25 + grain * 0.1 - knot * 0.2),
    };
  });

  // 7. Fibrous palm & giant tree bark
  const bark = buildPbrSet(128, 2, 4, aniso, 4.0, (u, v) => {
    const fiber = tileFbm(u * 3.0, v * 0.6, 8, 3, 21.4);
    const ridge = Math.sin(v * Math.PI * 16 + fiber * 2.5) * 0.5 + 0.5;
    const furrow = tileFbm(u, v, 14, 2, 5.1);
    const lum = 0.68 + fiber * 0.28 + ridge * 0.18;
    return {
      r: 140 * lum,
      g: 91 * lum,
      b: 49 * lum,
      rough: 0.78 + (1 - ridge) * 0.18,
      height: ridge * 0.55 + fiber * 0.3 + furrow * 0.15,
    };
  });

  // 8. Lush stylized foliage surface texture
  const foliage = buildPbrSet(128, 2, 2, aniso, 2.2, (u, v) => {
    const vein = tileFbm(u, v, 8, 3, 33.7);
    const dapple = tileNoise(u, v, 16, 17.9);
    const val = 0.78 + vein * 0.24 + dapple * 0.16;
    return {
      r: 205 * val,
      g: 238 * val,
      b: 192 * val,
      rough: 0.5 + (1 - dapple) * 0.24,
      height: vein * 0.6 + dapple * 0.4,
    };
  });

  // 9. Voronoi pebbled organic dinosaur skin (crisp cellular scales!)
  const dinoScale = buildPbrSet(256, 3, 3, aniso, 3.0, (u, v) => {
    const [cell, edge] = tileVoronoi(u, v, 14, 53.2);
    const fine = tileFbm(u, v, 8, 2, 61.8);
    const bump = Math.max(0, 1 - cell * 1.15) * smoothstep(0.0, 0.18, edge);
    const tint = 0.85 + bump * 0.18 + fine * 0.08;
    return {
      r: 245 * tint,
      g: 245 * tint,
      b: 240 * tint,
      rough: 0.42 + (1 - bump) * 0.28,
      height: bump * 0.76 + fine * 0.24,
    };
  });

  // 10. Brushed metallic gold
  const goldMetal = buildPbrSet(128, 2, 2, aniso, 1.5, (u, v) => {
    const streak = tileNoise(u * 0.5, v * 4.0, 12, 71.1);
    const polish = tileFbm(u, v, 6, 2, 83.3);
    const sheen = 0.88 + streak * 0.12 + polish * 0.08;
    return {
      r: 255 * Math.min(1, sheen),
      g: 215 * Math.min(1, sheen),
      b: 92 * Math.min(1, sheen),
      rough: 0.14 + streak * 0.12,
      height: streak * 0.6 + polish * 0.4,
    };
  });

  // Animated scrolling water normal maps (two complementary Voronoi/fBM octaves)
  const waterNormalA = buildWaterNormalMap(256, 3.7, 3.4);
  const waterNormalB = buildWaterNormalMap(256, 17.9, 2.8);
  waterNormalA.anisotropy = aniso;
  waterNormalB.anisotropy = aniso;

  // Alpha-cutout botanical foliage cards
  const leafCard = createLeafClusterCard(aniso);
  const palmFrondCard = createPalmFrondCard(aniso);
  const grassBladeCard = createGrassBladeCard(aniso);
  const softParticle = createSoftParticleTexture();

  const disposeSet = (s: PbrTextureSet) => {
    s.map.dispose();
    s.normalMap.dispose();
    s.roughnessMap.dispose();
  };
  const disposeCard = (c: FoliageCardSet) => {
    c.map.dispose();
    c.alphaMap.dispose();
    c.normalMap.dispose();
  };

  return {
    grass,
    dirt,
    sand,
    stone,
    carvedStone,
    wood,
    bark,
    foliage,
    dinoScale,
    goldMetal,
    waterNormalA,
    waterNormalB,
    leafCard,
    palmFrondCard,
    grassBladeCard,
    softParticle,
    dispose: () => {
      disposeSet(grass);
      disposeSet(dirt);
      disposeSet(sand);
      disposeSet(stone);
      disposeSet(carvedStone);
      disposeSet(wood);
      disposeSet(bark);
      disposeSet(foliage);
      disposeSet(dinoScale);
      disposeSet(goldMetal);
      waterNormalA.dispose();
      waterNormalB.dispose();
      disposeCard(leafCard);
      disposeCard(palmFrondCard);
      disposeCard(grassBladeCard);
      softParticle.dispose();
    },
  };
}
