import * as THREE from 'three';
import { DinoSpecies, StageLetterInfo } from './hijaiyahData';
import {
  BRIDGE_HALF_LENGTH,
  BRIDGE_ZS,
  BushDef,
  CAVE_DEFS,
  GIANT_TREES,
  groundHeightAt,
  ISLAND_OBSTACLES,
  ISLAND_RADIUS,
  PLATFORM_DEFS,
  PLAYABLE_RADIUS,
  RIVER_HALF_WIDTH,
  riverCenterX,
  SafeZoneDef,
  TwigPatchDef,
} from './levels';
import { FoliageCardSet, PbrLibrary } from './pbrTextures';
import {
  applyFoliageSssShader,
  applyVolumetricHeightFog,
  applyWetStoneHighlight,
  createCoinAuraParticles,
  createSunbeamShafts,
  createVolumetricCloudPuffMaterial,
  createWaterShaderMaterial,
  WaterShaderMaterial,
  WorldShaderUniforms,
} from './shaders';

export interface PlayerRig {
  group: THREE.Group;
  body: THREE.Group;
  leftArm: THREE.Object3D;
  rightArm: THREE.Object3D;
  leftLeg: THREE.Object3D;
  rightLeg: THREE.Object3D;
  shadow: THREE.Mesh;
}

export interface DinoRig {
  group: THREE.Group;
  bodyGroup: THREE.Group;
  headGroup: THREE.Group;
  tailGroup: THREE.Group;
  legs: THREE.Object3D[];
  arms: THREE.Object3D[];
  visionCone: THREE.Mesh;
  visionMat: THREE.MeshBasicMaterial;
  alertSprite: THREE.Sprite;
  alertMat: THREE.SpriteMaterial;
  shadow: THREE.Mesh;
  species: DinoSpecies;
}

export interface LetterCoinRig {
  group: THREE.Group;
  coin: THREE.Group;
  haloRing: THREE.Mesh;
  haloMat: THREE.MeshBasicMaterial;
  beacon: THREE.Mesh;
  beaconMat: THREE.MeshBasicMaterial;
  baseY: number;
}

export interface SafeZoneRig {
  group: THREE.Group;
  starRing: THREE.Mesh;
  glowDisc: THREE.Mesh;
  glowMat: THREE.MeshBasicMaterial;
  shieldSprite: THREE.Sprite;
}

export interface BushRig {
  group: THREE.Group;
  foliage: THREE.Group;
  x: number;
  z: number;
  radius: number;
  rustleTimer: number;
}

export interface TwigPatchRig {
  group: THREE.Group;
  ring: THREE.Mesh;
  ringMat: THREE.MeshBasicMaterial;
  x: number;
  z: number;
  radius: number;
  rippleTimer: number;
}

export interface MakhrojGateDef {
  id: string;
  title: string;
  subtitle: string;
  x: number;
  z: number;
  accentHex: string;
}

export interface MakhrojGateRig {
  def: MakhrojGateDef;
  group: THREE.Group;
  portal: THREE.Mesh;
  portalMat: THREE.MeshBasicMaterial;
  signBoard: THREE.Mesh;
  shakeTimer: number;
}

export interface WorldHandles {
  worldGroup: THREE.Group;
  clouds: THREE.Group[];
  waterMesh: THREE.Mesh;
  waterMat: WaterShaderMaterial;
  grassMat: THREE.MeshStandardMaterial;
  sunbeamsGroup: THREE.Group;
  grassTufts: THREE.InstancedMesh | null;
  dispose?: () => void;
}

// ---------- Deterministic Procedural Helpers ----------

function seededNoise3(x: number, y: number, z: number, seed: number): number {
  return (
    Math.sin(x * 2.13 + y * 1.71 + seed * 3.17) * 0.5 +
    Math.cos(y * 2.77 + z * 1.93 - seed * 2.41) * 0.35 +
    Math.sin(z * 3.41 - x * 2.29 + seed * 1.13) * 0.25
  );
}

function makeOrganicRockGeometry(
  radius: number,
  detail: number,
  seed: number,
  squashY = 0.85,
  roughness = 0.2,
): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(radius, detail);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const len = Math.hypot(vx, vy, vz) || 1;
    const nx = vx / len;
    const ny = vy / len;
    const nz = vz / len;
    const disp = 1 + seededNoise3(nx * 1.8, ny * 2.2, nz * 1.8, seed) * roughness;
    const flatTop = ny > 0.65 ? 0.92 - (ny - 0.65) * 0.2 : 1.0;
    pos.setXYZ(i, vx * disp, vy * disp * squashY * flatTop, vz * disp);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates an arched curved botanical card extending outward along +X,
 * designed for alpha-cutout feathery palm fronds & ferns!
 */
function makeArchedCardGeometry(length: number, width: number, archDrop: number): THREE.BufferGeometry {
  const segL = 9;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segL; i++) {
    const t = i / segL;
    const x = t * length;
    const y = Math.sin(t * Math.PI * 0.72) * (length * 0.25) - t * t * archDrop;
    const vCup = width * 0.08 * Math.sin(t * Math.PI);

    positions.push(x, y - vCup, -width * 0.5);
    positions.push(x, y + vCup * 0.5, 0);
    positions.push(x, y - vCup, width * 0.5);

    uvs.push(t, 0);
    uvs.push(t, 0.5);
    uvs.push(t, 1);

    if (i < segL) {
      const r = i * 3;
      const n = (i + 1) * 3;
      indices.push(r, n, r + 1);
      indices.push(r + 1, n, n + 1);
      indices.push(r + 1, n + 1, r + 2);
      indices.push(r + 2, n + 1, n + 2);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Crossed botanical leaf-card cluster geometry for lush alpha-cut grass tufts & canopy puffs.
 */
function makeCrossedCardGeometry(width: number, height: number, cards = 2): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  let vOff = 0;

  for (let c = 0; c < cards; c++) {
    const ang = (c / cards) * Math.PI;
    const dx = Math.cos(ang) * width * 0.5;
    const dz = Math.sin(ang) * width * 0.5;
    positions.push(
      -dx, 0, -dz,
      dx, 0, dz,
      -dx, height, -dz,
      dx, height, dz,
    );
    uvs.push(0, 0, 1, 0, 0, 1, 1, 1);
    indices.push(vOff, vOff + 1, vOff + 2, vOff + 1, vOff + 3, vOff + 2);
    vOff += 4;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function makeAlphaDepthMaterial(card: FoliageCardSet, alphaTest = 0.44): THREE.MeshDepthMaterial {
  return new THREE.MeshDepthMaterial({
    depthPacking: THREE.RGBADepthPacking,
    alphaMap: card.alphaMap,
    alphaTest,
    side: THREE.DoubleSide,
  });
}

function makeDistantMountainGeometry(
  baseRadius: number,
  height: number,
  seed: number,
): THREE.BufferGeometry {
  const segsR = 26;
  const segsH = 10;
  const geo = new THREE.ConeGeometry(baseRadius, height, segsR, segsH, false);
  geo.translate(0, height * 0.5, 0);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);

  const cFoot = new THREE.Color(0x4d9a6d);
  const cMid = new THREE.Color(0x6c8899);
  const cPeak = new THREE.Color(0xdcebf7);
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const t = Math.max(0, Math.min(1, y / height));
    const angle = Math.atan2(z, x);
    const ridge =
      Math.abs(Math.sin(angle * 3.0 + seed)) * 0.3 +
      Math.abs(Math.cos(angle * 5.0 - seed * 1.4)) * 0.16;
    const radScale = (1 - t * 0.25) * (0.78 + ridge + Math.sin(t * 7 + seed) * 0.06);
    pos.setXYZ(i, x * radScale, y * (0.9 + Math.sin(angle * 2 + seed) * 0.14 * (1 - t)), z * radScale);

    if (t < 0.36) tmp.lerpColors(cFoot, cMid, t / 0.36);
    else if (t < 0.72) tmp.copy(cMid).offsetHSL(0, 0, Math.sin(t * 18 + seed) * 0.03);
    else tmp.lerpColors(cMid, cPeak, (t - 0.72) / 0.28);
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

function createStumpTopTexture(): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;
  const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, cx);
  grad.addColorStop(0, '#c88c4b');
  grad.addColorStop(0.55, '#e8be84');
  grad.addColorStop(0.88, '#c99352');
  grad.addColorStop(1, '#714320');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  for (let r = 12; r < cx - 10; r += 11) {
    ctx.strokeStyle = 'rgba(110, 62, 24, 0.35)';
    ctx.lineWidth = r % 22 === 0 ? 3 : 1.5;
    ctx.beginPath();
    ctx.ellipse(cx, cy, r, r * 0.94, 0.15, 0, Math.PI * 2);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function distToSegment(px: number, pz: number, ax: number, az: number, bx: number, bz: number): number {
  const dx = bx - ax;
  const dz = bz - az;
  const lenSq = dx * dx + dz * dz || 1;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / lenSq));
  return Math.hypot(px - (ax + t * dx), pz - (az + t * dz));
}

const DIRT_PATH_SEGMENTS: Array<[number, number, number, number]> = [
  [riverCenterX(-14), -14, -18, -14],
  [riverCenterX(-14), -14, 18, -14],
  [riverCenterX(2.5), 2.5, -16, 2.5],
  [riverCenterX(2.5), 2.5, 16, 2.5],
  [riverCenterX(20.5), 20.5, -17, 20.5],
  [riverCenterX(20.5), 20.5, 17, 20.5],
  [-18, -14, -16, 2.5],
  [-16, 2.5, -17, 20.5],
  [18, -14, 16, 2.5],
  [16, 2.5, 17, 20.5],
  [-18, -14, -29, -15],
  [18, -14, 29, -10],
  [17, 20.5, 0, -20],
  [-17, 20.5, -26, 24],
];

// ---------- Shared Procedural Textures ----------

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 8, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(12, 36, 20, 0.48)');
  grad.addColorStop(0.55, 'rgba(12, 36, 20, 0.2)');
  grad.addColorStop(1, 'rgba(12, 36, 20, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createGrassTexture(baseHex = '#62c952'): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 14);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createLetterFaceTexture(
  letter: StageLetterInfo,
  maxAnisotropy: number,
  isDecoy = false,
): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const bg = ctx.createRadialGradient(size / 2, size * 0.38, 36, size / 2, size / 2, size * 0.52);
  if (isDecoy) {
    bg.addColorStop(0, '#fffdf7');
    bg.addColorStop(0.7, '#fef3c7');
    bg.addColorStop(1, '#e8d59b');
  } else {
    bg.addColorStop(0, '#fffff8');
    bg.addColorStop(0.68, '#fef4c7');
    bg.addColorStop(1, '#f7d972');
  }
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size * 0.49, 0, Math.PI * 2);
  ctx.fill();

  ctx.lineWidth = 22;
  ctx.strokeStyle = isDecoy ? '#d97706' : letter.base.accentHex;
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size * 0.435, 0, Math.PI * 2);
  ctx.stroke();

  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size * 0.385, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#fff9db';
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(size / 2 + Math.cos(a) * 222, size / 2 + Math.sin(a) * 222, 5.5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const hasHarakat = letter.harakat !== 'none';
  ctx.font = hasHarakat
    ? '700 205px "Noto Naskh Arabic", "Amiri", "Geeza Pro", "Traditional Arabic", "Tahoma", serif'
    : '700 245px "Noto Naskh Arabic", "Amiri", "Geeza Pro", "Traditional Arabic", "Tahoma", serif';
  ctx.fillStyle = 'rgba(120, 74, 12, 0.24)';
  ctx.fillText(letter.displayGlyph, size / 2 + 2, (hasHarakat ? size * 0.46 : size * 0.45) + 4);
  ctx.fillStyle = '#132132';
  ctx.fillText(letter.displayGlyph, size / 2, hasHarakat ? size * 0.46 : size * 0.45);

  ctx.fillStyle = isDecoy ? '#475569' : letter.base.accentHex;
  ctx.font = '700 48px "Fredoka", system-ui, sans-serif';
  ctx.fillText(letter.displayName, size / 2, size * 0.8);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createLetterBumpTexture(letter: StageLetterInfo): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#707070';
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size * 0.435, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#f2f2f2';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const hasHarakat = letter.harakat !== 'none';
  ctx.font = hasHarakat
    ? '700 102px "Noto Naskh Arabic", "Amiri", "Geeza Pro", "Traditional Arabic", "Tahoma", serif'
    : '700 122px "Noto Naskh Arabic", "Amiri", "Geeza Pro", "Traditional Arabic", "Tahoma", serif';
  ctx.fillText(letter.displayGlyph, size / 2, hasHarakat ? size * 0.46 : size * 0.45);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  return tex;
}

export function createGateBannerTexture(def: MakhrojGateDef, maxAnisotropy: number): THREE.CanvasTexture {
  const w = 512;
  const h = 192;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = def.accentHex;
  ctx.beginPath();
  ctx.roundRect(12, 12, w - 24, h - 24, 28);
  ctx.fill();
  ctx.lineWidth = 12;
  ctx.strokeStyle = '#ffffff';
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 62px "Fredoka", system-ui, sans-serif';
  ctx.fillText(def.title, w / 2, h * 0.42);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.font = '600 32px "Fredoka", system-ui, sans-serif';
  ctx.fillText(def.subtitle, w / 2, h * 0.74);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createAlertTexture(symbol: '!' | '?' | 'happy'): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  ctx.fillStyle = symbol === '!' ? '#ef4444' : symbol === '?' ? '#38bdf8' : '#f59e0b';
  ctx.beginPath();
  ctx.arc(size / 2, size * 0.45, 92, 0, Math.PI * 2);
  ctx.fill();

  ctx.lineWidth = 14;
  ctx.strokeStyle = '#ffffff';
  ctx.stroke();

  ctx.fillStyle = symbol === '!' ? '#ef4444' : symbol === '?' ? '#38bdf8' : '#f59e0b';
  ctx.beginPath();
  ctx.moveTo(size / 2 - 22, size * 0.77);
  ctx.lineTo(size / 2 + 22, size * 0.77);
  ctx.lineTo(size / 2, size * 0.94);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (symbol === 'happy') {
    ctx.font = '700 112px "Fredoka", system-ui, sans-serif';
    ctx.fillText('^_^', size / 2, size * 0.46);
  } else {
    ctx.font = '700 142px "Fredoka", system-ui, sans-serif';
    ctx.fillText(symbol, size / 2, size * 0.47);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createShieldBadgeTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#10b981';
  ctx.beginPath();
  ctx.moveTo(size / 2, 24);
  ctx.quadraticCurveTo(222, 42, 214, 128);
  ctx.quadraticCurveTo(202, 200, size / 2, 236);
  ctx.quadraticCurveTo(54, 200, 42, 128);
  ctx.quadraticCurveTo(34, 42, size / 2, 24);
  ctx.closePath();
  ctx.fill();
  ctx.lineWidth = 14;
  ctx.strokeStyle = '#ffffff';
  ctx.stroke();

  ctx.fillStyle = '#fde047';
  const cx = size / 2;
  const cy = 128;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? 54 : 24;
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    if (i === 0) ctx.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    else ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createVisionConeGeometry(range: number, halfAngle: number): THREE.BufferGeometry {
  const segments = 24;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  positions.push(0, 0, 0);
  uvs.push(0.5, 0);

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const angle = -halfAngle + t * halfAngle * 2;
    positions.push(Math.sin(angle) * range, 0, Math.cos(angle) * range);
    uvs.push(t, 1);
  }

  for (let i = 1; i <= segments; i++) {
    indices.push(0, i + 1, i);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// ---------- Kid Explorer Character ----------

export function createPlayerRig(shadowTex: THREE.CanvasTexture, pbr?: PbrLibrary): PlayerRig {
  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);

  const skinMat = new THREE.MeshStandardMaterial({ color: 0xfad2b4, roughness: 0.56 });
  const tunicMat = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.62 });
  const scarfMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.52 });
  const shortsMat = new THREE.MeshStandardMaterial({ color: 0x7c4d2e, roughness: 0.78 });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0xc2610c, roughness: 0.58 });
  const hatMat = new THREE.MeshStandardMaterial({
    color: 0xecd2a6,
    roughness: 0.72,
    normalMap: pbr?.dirt.normalMap ?? null,
    normalScale: new THREE.Vector2(0.18, 0.18),
    side: THREE.DoubleSide,
  });
  const bandMat = new THREE.MeshStandardMaterial({ color: 0x10b981, roughness: 0.5 });
  const packMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.64 });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfcd34d,
    map: pbr?.goldMetal.map ?? null,
    roughnessMap: pbr?.goldMetal.roughnessMap ?? null,
    metalness: 0.88,
    roughness: 0.22,
  });
  const eyeMat = new THREE.MeshPhysicalMaterial({
    color: 0x0f172a,
    roughness: 0.08,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
  });
  const sparkleMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const cheekMat = new THREE.MeshStandardMaterial({ color: 0xfca5a5, roughness: 0.65 });

  const torsoPts = [
    new THREE.Vector2(0.0, 0.52),
    new THREE.Vector2(0.39, 0.54),
    new THREE.Vector2(0.42, 0.7),
    new THREE.Vector2(0.36, 1.0),
    new THREE.Vector2(0.28, 1.24),
    new THREE.Vector2(0.0, 1.28),
  ];
  const torso = new THREE.Mesh(new THREE.LatheGeometry(torsoPts, 18), tunicMat);
  torso.castShadow = true;
  body.add(torso);

  const belt = new THREE.Mesh(new THREE.TorusGeometry(0.39, 0.055, 8, 20), shortsMat);
  belt.rotation.x = Math.PI / 2;
  belt.position.y = 0.7;
  body.add(belt);
  const beltBuckle = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 0.08), goldMat);
  beltBuckle.position.set(0, 0.7, 0.4);
  body.add(beltBuckle);

  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.085, 10, 18), scarfMat);
  scarf.rotation.x = Math.PI / 2;
  scarf.position.y = 1.23;
  scarf.castShadow = true;
  body.add(scarf);
  const scarfTail = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.24, 6, 10), scarfMat);
  scarfTail.position.set(0.18, 1.08, -0.26);
  scarfTail.rotation.set(0.35, 0, -0.35);
  body.add(scarfTail);

  const pack = new THREE.Mesh(new THREE.CapsuleGeometry(0.26, 0.26, 8, 14), packMat);
  pack.scale.set(1.12, 1.0, 0.74);
  pack.position.set(0, 0.94, -0.38);
  pack.castShadow = true;
  body.add(pack);
  const packFlap = new THREE.Mesh(new THREE.SphereGeometry(0.25, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), packMat);
  packFlap.scale.set(1.12, 0.58, 0.74);
  packFlap.position.set(0, 1.07, -0.38);
  body.add(packFlap);

  const bedroll = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.36, 8, 12), bandMat);
  bedroll.rotation.z = Math.PI / 2;
  bedroll.position.set(0, 1.27, -0.38);
  bedroll.castShadow = true;
  body.add(bedroll);

  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.1, 0.06), goldMat);
  buckle.position.set(0, 0.96, -0.57);
  body.add(buckle);

  [-0.18, 0.18].forEach((sx) => {
    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.032, 6, 16, Math.PI), shortsMat);
    strap.rotation.y = Math.PI / 2;
    strap.position.set(sx, 0.95, -0.02);
    body.add(strap);
  });

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.42, 20, 16), skinMat);
  head.position.y = 1.56;
  head.castShadow = true;
  body.add(head);

  [-0.4, 0.4].forEach((ex) => {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8), skinMat);
    ear.position.set(ex, 1.53, -0.02);
    body.add(ear);
  });

  [-0.145, 0.145].forEach((ex) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.072, 12, 12), eyeMat);
    eye.position.set(ex, 1.57, 0.365);
    body.add(eye);
    const sparkle = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), sparkleMat);
    sparkle.position.set(ex + 0.025, 1.598, 0.422);
    body.add(sparkle);
  });

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 8), skinMat);
  nose.position.set(0, 1.5, 0.415);
  body.add(nose);

  [-0.24, 0.24].forEach((cx) => {
    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 8), cheekMat);
    cheek.scale.set(1.15, 0.62, 0.45);
    cheek.position.set(cx, 1.46, 0.34);
    body.add(cheek);
  });

  const smile = new THREE.Mesh(new THREE.TorusGeometry(0.078, 0.022, 8, 14, Math.PI), eyeMat);
  smile.rotation.x = Math.PI;
  smile.position.set(0, 1.45, 0.382);
  body.add(smile);

  const hatPts = [
    new THREE.Vector2(0.0, 2.25),
    new THREE.Vector2(0.22, 2.23),
    new THREE.Vector2(0.39, 2.08),
    new THREE.Vector2(0.45, 1.88),
    new THREE.Vector2(0.64, 1.82),
    new THREE.Vector2(0.65, 1.77),
    new THREE.Vector2(0.44, 1.8),
  ];
  const hat = new THREE.Mesh(new THREE.LatheGeometry(hatPts, 24), hatMat);
  hat.castShadow = true;
  body.add(hat);

  const hatBand = new THREE.Mesh(new THREE.CylinderGeometry(0.455, 0.458, 0.11, 22), bandMat);
  hatBand.position.y = 1.91;
  body.add(hatBand);

  const badge = new THREE.Mesh(new THREE.OctahedronGeometry(0.088, 1), goldMat);
  badge.scale.set(1, 1, 0.45);
  badge.position.set(0, 1.95, 0.445);
  body.add(badge);

  const createArm = (side: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.39, 1.12, 0);
    const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.105, 0.28, 6, 12), tunicMat);
    sleeve.position.y = -0.2;
    sleeve.castShadow = true;
    pivot.add(sleeve);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.105, 12, 10), skinMat);
    hand.position.y = -0.42;
    pivot.add(hand);
    return pivot;
  };
  const leftArm = createArm(-1);
  const rightArm = createArm(1);
  body.add(leftArm, rightArm);

  const createLeg = (side: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.17, 0.56, 0);
    const pant = new THREE.Mesh(new THREE.CapsuleGeometry(0.118, 0.18, 6, 12), shortsMat);
    pant.position.y = -0.17;
    pant.castShadow = true;
    pivot.add(pant);
    const boot = new THREE.Mesh(new THREE.CapsuleGeometry(0.115, 0.14, 6, 12), bootMat);
    boot.rotation.x = Math.PI / 2;
    boot.position.set(0, -0.42, 0.06);
    boot.castShadow = true;
    pivot.add(boot);
    const sole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.06, 12), shortsMat);
    sole.scale.set(0.95, 1, 1.45);
    sole.position.set(0, -0.49, 0.06);
    pivot.add(sole);
    return pivot;
  };
  const leftLeg = createLeg(-1);
  const rightLeg = createLeg(1);
  body.add(leftLeg, rightLeg);

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.55, 1.55),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.04;
  group.add(shadow);

  return { group, body, leftArm, rightArm, leftLeg, rightLeg, shadow };
}

// ---------- Dinosaurs with Voronoi Pebbled Skin & Subsurface Scattering Warm Rim Glow! ----------

export function createDinoRig(
  species: DinoSpecies,
  visionRange: number,
  visionHalfAngle: number,
  shadowTex: THREE.CanvasTexture,
  alertTex: THREE.CanvasTexture,
  pbr?: PbrLibrary,
  uniforms?: WorldShaderUniforms,
): DinoRig {
  const group = new THREE.Group();
  const bodyGroup = new THREE.Group();
  group.add(bodyGroup);

  const headGroup = new THREE.Group();
  const tailGroup = new THREE.Group();
  const legs: THREE.Object3D[] = [];
  const arms: THREE.Object3D[] = [];

  const scaleNorm = pbr?.dinoScale.normalMap ?? null;
  const scaleRough = pbr?.dinoScale.roughnessMap ?? null;
  const makeSkinMat = (hex: number, rough = 0.54, sssHex = 0xffe094, sssPower = 0.24) => {
    const mat = new THREE.MeshStandardMaterial({
      color: hex,
      roughness: rough,
      normalMap: scaleNorm,
      normalScale: new THREE.Vector2(0.75, 0.75),
      roughnessMap: scaleRough,
    });
    if (uniforms) {
      applyFoliageSssShader(mat, uniforms, {
        windStrength: 0,
        sssColor: sssHex,
        sssStrength: sssPower,
      });
    }
    return mat;
  };

  const eyeWhiteMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.14, clearcoat: 0.9 });
  const pupilMat = new THREE.MeshPhysicalMaterial({ color: 0x0f172a, roughness: 0.06, clearcoat: 1.0 });
  const catchlightMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

  const addGlossyEye = (parent: THREE.Object3D, x: number, y: number, z: number, r: number) => {
    const ew = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 12), eyeWhiteMat);
    ew.position.set(x, y, z);
    parent.add(ew);
    const pup = new THREE.Mesh(new THREE.SphereGeometry(r * 0.54, 12, 10), pupilMat);
    pup.position.set(x * 1.06, y, z + r * 0.72);
    parent.add(pup);
    const glint = new THREE.Mesh(new THREE.SphereGeometry(r * 0.18, 8, 8), catchlightMat);
    glint.position.set(x * 1.06 + (x > 0 ? 0.02 : -0.02), y + r * 0.24, z + r * 1.08);
    parent.add(glint);
  };

  if (species === 'trex') {
    const mainMat = makeSkinMat(0x45d678, 0.52, 0xc8ff8c, 0.26);
    const darkMat = makeSkinMat(0x169e4a, 0.58, 0x8ef58c, 0.2);
    const bellyMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.62 });
    const toothMat = new THREE.MeshStandardMaterial({ color: 0xfffef8, roughness: 0.25 });

    const torso = new THREE.Mesh(new THREE.SphereGeometry(1.06, 20, 16), mainMat);
    torso.scale.set(0.95, 1.12, 1.14);
    torso.position.set(0, 1.56, 0);
    torso.castShadow = true;
    bodyGroup.add(torso);

    const belly = new THREE.Mesh(new THREE.SphereGeometry(0.76, 16, 12), bellyMat);
    belly.scale.set(0.84, 1.04, 0.72);
    belly.position.set(0, 1.42, 0.57);
    bodyGroup.add(belly);

    for (let i = 0; i < 5; i++) {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.17 - i * 0.015, 0.36, 10), darkMat);
      spike.position.set(0, 2.4 - i * 0.26, -0.5 - i * 0.26);
      spike.rotation.x = -0.62;
      bodyGroup.add(spike);
    }

    headGroup.position.set(0, 2.48, 0.78);
    bodyGroup.add(headGroup);

    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.82, 20, 16), mainMat);
    skull.scale.set(0.92, 0.78, 1.05);
    skull.position.set(0, 0.24, 0.42);
    skull.castShadow = true;
    headGroup.add(skull);

    const snout = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 0.42, 8, 14), mainMat);
    snout.rotation.z = Math.PI / 2;
    snout.scale.set(0.78, 1.0, 1.08);
    snout.position.set(0, 0.04, 1.24);
    snout.castShadow = true;
    headGroup.add(snout);

    const jaw = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 0.36, 6, 12), bellyMat);
    jaw.rotation.z = Math.PI / 2;
    jaw.position.set(0, -0.25, 1.08);
    headGroup.add(jaw);

    [-0.22, 0.22].forEach((nx) => {
      const nostril = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), darkMat);
      nostril.position.set(nx, 0.22, 1.56);
      headGroup.add(nostril);
    });

    for (let i = -1; i <= 1; i++) {
      const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.18, 8), toothMat);
      tooth.rotation.x = Math.PI;
      tooth.position.set(i * 0.28, -0.22, 1.46);
      headGroup.add(tooth);
    }

    [-0.56, 0.56].forEach((side) => {
      addGlossyEye(headGroup, side, 0.46, 0.74, 0.23);
      const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.22, 6, 8), darkMat);
      brow.rotation.z = Math.PI / 2 + (side > 0 ? 0.18 : -0.18);
      brow.position.set(side, 0.72, 0.78);
      headGroup.add(brow);
    });

    [-0.86, 0.86].forEach((side) => {
      const armPivot = new THREE.Group();
      armPivot.position.set(side, 1.82, 0.78);
      const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.115, 0.34, 6, 10), mainMat);
      arm.rotation.x = Math.PI / 2.5;
      arm.position.set(0, -0.14, 0.22);
      armPivot.add(arm);
      bodyGroup.add(armPivot);
      arms.push(armPivot);
    });

    tailGroup.position.set(0, 1.25, -0.88);
    bodyGroup.add(tailGroup);
    const tailCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, -0.05, -0.65),
      new THREE.Vector3(0, 0.08, -1.3),
      new THREE.Vector3(0, 0.22, -1.9),
    ]);
    [
      { t: 0.16, r: 0.5 },
      { t: 0.46, r: 0.36 },
      { t: 0.74, r: 0.24 },
      { t: 0.94, r: 0.13 },
    ].forEach((s) => {
      const p = tailCurve.getPoint(s.t);
      const ball = new THREE.Mesh(new THREE.SphereGeometry(s.r, 12, 10), mainMat);
      ball.scale.set(0.95, 0.9, 1.35);
      ball.position.copy(p);
      ball.castShadow = true;
      tailGroup.add(ball);
    });

    [-0.58, 0.58].forEach((side) => {
      const legPivot = new THREE.Group();
      legPivot.position.set(side, 0.86, -0.05);
      const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.27, 0.34, 8, 12), darkMat);
      thigh.position.y = -0.32;
      thigh.castShadow = true;
      legPivot.add(thigh);
      const foot = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.32, 8, 12), mainMat);
      foot.rotation.x = Math.PI / 2;
      foot.scale.set(1.2, 1.0, 0.72);
      foot.position.set(0, -0.74, 0.2);
      foot.castShadow = true;
      legPivot.add(foot);
      bodyGroup.add(legPivot);
      legs.push(legPivot);
    });
  } else if (species === 'triceratops') {
    // Warm sunlit subsurface scattering on the orange dinosaur's thin frill, ears & skin edges!
    const mainMat = makeSkinMat(0xfb923c, 0.5, 0xffd088, 0.38);
    const frillMat = makeSkinMat(0xf97316, 0.52, 0xffbc68, 0.56);
    const spotMat = makeSkinMat(0xea580c, 0.58, 0xffbc68, 0.28);
    const hornMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.28 });

    const torso = new THREE.Mesh(new THREE.SphereGeometry(1.06, 20, 16), mainMat);
    torso.scale.set(0.96, 0.88, 1.34);
    torso.position.set(0, 1.24, 0);
    torso.castShadow = true;
    bodyGroup.add(torso);

    [
      { x: 0.45, y: 1.88, z: -0.15, r: 0.28 },
      { x: -0.44, y: 1.82, z: 0.32, r: 0.25 },
      { x: 0.12, y: 1.84, z: -0.68, r: 0.22 },
    ].forEach((sp) => {
      const spot = new THREE.Mesh(new THREE.SphereGeometry(sp.r, 12, 10), spotMat);
      spot.scale.set(1.1, 0.45, 1.1);
      spot.position.set(sp.x, sp.y, sp.z);
      bodyGroup.add(spot);
    });

    headGroup.position.set(0, 1.5, 1.25);
    bodyGroup.add(headGroup);

    const frill = new THREE.Mesh(new THREE.CylinderGeometry(1.14, 0.86, 0.24, 20), frillMat);
    frill.rotation.x = Math.PI / 2 - 0.26;
    frill.position.set(0, 0.36, -0.12);
    frill.castShadow = true;
    headGroup.add(frill);
    for (let b = 0; b < 7; b++) {
      const ang = -1.2 + (b / 6) * 2.4;
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), hornMat);
      knob.position.set(Math.sin(ang) * 1.1, 0.36 + Math.cos(ang) * 1.02, -0.26);
      headGroup.add(knob);
    }

    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.68, 18, 14), mainMat);
    skull.scale.set(0.95, 0.78, 1.12);
    skull.position.set(0, 0.02, 0.36);
    skull.castShadow = true;
    headGroup.add(skull);

    const beak = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.24, 8, 12), frillMat);
    beak.rotation.x = Math.PI / 2;
    beak.position.set(0, -0.1, 0.92);
    headGroup.add(beak);

    [-0.36, 0.36].forEach((side) => {
      const hornCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side, 0.38, 0.55),
        new THREE.Vector3(side * 1.1, 0.56, 0.88),
        new THREE.Vector3(side * 1.18, 0.72, 1.14),
      ]);
      const horn = new THREE.Mesh(new THREE.TubeGeometry(hornCurve, 8, 0.085, 8, false), hornMat);
      horn.castShadow = true;
      headGroup.add(horn);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.22, 8), hornMat);
      tip.position.set(side * 1.19, 0.77, 1.22);
      tip.rotation.x = Math.PI / 2 - 0.55;
      headGroup.add(tip);
    });
    const noseHorn = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.42, 10), hornMat);
    noseHorn.rotation.x = Math.PI / 2 - 0.5;
    noseHorn.position.set(0, 0.2, 0.98);
    headGroup.add(noseHorn);

    [-0.54, 0.54].forEach((side) => addGlossyEye(headGroup, side, 0.16, 0.58, 0.19));

    tailGroup.position.set(0, 1.06, -1.2);
    bodyGroup.add(tailGroup);
    for (let t = 0; t < 3; t++) {
      const seg = new THREE.Mesh(new THREE.SphereGeometry(0.38 - t * 0.1, 12, 10), mainMat);
      seg.scale.set(0.9, 0.85, 1.4);
      seg.position.set(0, -t * 0.04, -0.25 - t * 0.36);
      tailGroup.add(seg);
    }

    [
      [-0.62, 0.65],
      [0.62, 0.65],
      [-0.62, -0.68],
      [0.62, -0.68],
    ].forEach(([lx, lz]) => {
      const legPivot = new THREE.Group();
      legPivot.position.set(lx, 0.82, lz);
      const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.34, 8, 12), spotMat);
      leg.position.y = -0.34;
      leg.castShadow = true;
      legPivot.add(leg);
      const footPad = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.28, 0.16, 12), mainMat);
      footPad.position.y = -0.68;
      footPad.castShadow = true;
      legPivot.add(footPad);
      bodyGroup.add(legPivot);
      legs.push(legPivot);
    });
  } else {
    const mainMat = makeSkinMat(0x38bdf8, 0.46, 0xb5ecff, 0.32);
    const stripeMat = makeSkinMat(0x0284c7, 0.52, 0x80d8ff, 0.22);
    const crestMat = new THREE.MeshStandardMaterial({ color: 0xfde047, roughness: 0.42 });

    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.62, 0.68, 10, 16), mainMat);
    torso.rotation.x = Math.PI / 2 - 0.12;
    torso.scale.set(0.92, 1.0, 0.96);
    torso.position.set(0, 1.18, 0);
    torso.castShadow = true;
    bodyGroup.add(torso);

    headGroup.position.set(0, 1.68, 0.92);
    bodyGroup.add(headGroup);

    const neck = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.36, 8, 12), mainMat);
    neck.rotation.x = 0.38;
    neck.position.set(0, -0.22, -0.18);
    headGroup.add(neck);

    const skull = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 0.62, 8, 14), mainMat);
    skull.rotation.x = Math.PI / 2;
    skull.scale.set(1.08, 1.0, 0.88);
    skull.position.set(0, 0.14, 0.28);
    skull.castShadow = true;
    headGroup.add(skull);

    for (let i = 0; i < 4; i++) {
      const feather = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.48 - i * 0.04, 8), crestMat);
      feather.rotation.x = -0.62 - i * 0.18;
      feather.position.set(0, 0.5 - i * 0.08, -0.02 - i * 0.22);
      headGroup.add(feather);
    }

    [-0.33, 0.33].forEach((side) => addGlossyEye(headGroup, side, 0.22, 0.46, 0.175));

    [-0.56, 0.56].forEach((side) => {
      const armPivot = new THREE.Group();
      armPivot.position.set(side, 1.28, 0.55);
      const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.34, 6, 10), stripeMat);
      arm.rotation.x = Math.PI / 2 - 0.3;
      arm.position.set(0, -0.08, 0.22);
      armPivot.add(arm);
      bodyGroup.add(armPivot);
      arms.push(armPivot);
    });

    tailGroup.position.set(0, 1.15, -0.82);
    bodyGroup.add(tailGroup);
    const tailCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 0.04, -0.75),
      new THREE.Vector3(0, 0.14, -1.45),
      new THREE.Vector3(0, 0.2, -2.05),
    ]);
    const tailTube = new THREE.Mesh(new THREE.TubeGeometry(tailCurve, 12, 0.18, 10, false), mainMat);
    tailTube.castShadow = true;
    tailGroup.add(tailTube);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 10), crestMat);
    tip.scale.set(1.25, 0.38, 1.65);
    tip.position.set(0, 0.2, -2.02);
    tailGroup.add(tip);

    [-0.4, 0.4].forEach((side) => {
      const legPivot = new THREE.Group();
      legPivot.position.set(side, 0.88, -0.1);
      const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 0.42, 8, 10), stripeMat);
      thigh.position.y = -0.34;
      thigh.castShadow = true;
      legPivot.add(thigh);
      const foot = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.26, 6, 10), mainMat);
      foot.rotation.x = Math.PI / 2;
      foot.position.set(0, -0.76, 0.14);
      foot.castShadow = true;
      legPivot.add(foot);
      bodyGroup.add(legPivot);
      legs.push(legPivot);
    });
  }

  const coneGeo = createVisionConeGeometry(visionRange, visionHalfAngle);
  const visionMat = new THREE.MeshBasicMaterial({
    color: 0xfde047,
    transparent: true,
    opacity: 0.32,
    side: THREE.DoubleSide,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const visionCone = new THREE.Mesh(coneGeo, visionMat);
  visionCone.position.y = 0.12;
  group.add(visionCone);

  const alertMat = new THREE.SpriteMaterial({ map: alertTex, transparent: true, opacity: 0 });
  const alertSprite = new THREE.Sprite(alertMat);
  alertSprite.position.set(0, species === 'trex' ? 4.4 : species === 'triceratops' ? 3.5 : 3.2, 0.4);
  alertSprite.scale.set(1.5, 1.5, 1);
  alertSprite.visible = false;
  group.add(alertSprite);

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(species === 'raptor' ? 2.5 : 3.4, species === 'raptor' ? 2.5 : 3.4),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.04;
  group.add(shadow);

  return {
    group,
    bodyGroup,
    headGroup,
    tailGroup,
    legs,
    arms,
    visionCone,
    visionMat,
    alertSprite,
    alertMat,
    shadow,
    species,
  };
}

// ---------- Alpha-Cutout Botanical Hiding Bush Rig (Dappled Shadows + SSS!) ----------

export function createBushRig(
  def: BushDef,
  pbr?: PbrLibrary,
  uniforms?: WorldShaderUniforms,
): BushRig {
  const group = new THREE.Group();
  const y = groundHeightAt(def.x, def.z);
  group.position.set(def.x, y, def.z);

  const foliage = new THREE.Group();
  group.add(foliage);

  const leafCard = pbr?.leafCard;
  const leafMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: leafCard?.map ?? pbr?.foliage.map ?? null,
    alphaMap: leafCard?.alphaMap ?? null,
    normalMap: leafCard?.normalMap ?? pbr?.foliage.normalMap ?? null,
    alphaTest: leafCard ? 0.42 : 0,
    side: THREE.DoubleSide,
    roughness: 0.62,
  });
  if (uniforms) {
    applyFoliageSssShader(leafMat, uniforms, {
      windStrength: 0.16,
      heightScale: 0.72,
      sssColor: 0xbaf56e,
      sssStrength: 0.44,
    });
  }
  const depthMat = leafCard ? makeAlphaDepthMaterial(leafCard, 0.42) : undefined;

  // Compact inner core tinted dark green so bush hides player nicely while outer botanical cards break up silhouette!
  const coreMat = new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.85 });
  const core = new THREE.Mesh(makeOrganicRockGeometry(def.radius * 0.56, 1, def.x + def.z, 0.72, 0.14), coreMat);
  core.position.y = 0.68;
  core.castShadow = true;
  foliage.add(core);

  const cardGeo = new THREE.PlaneGeometry(1.78, 1.72);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const r = i < 6 ? def.radius * 0.62 : def.radius * 0.3;
    const h = i < 6 ? 0.88 + (i % 2) * 0.24 : 1.38;
    const card = new THREE.Mesh(cardGeo, leafMat);
    card.position.set(Math.cos(a) * r, h, Math.sin(a) * r);
    card.rotation.set(-0.28 + (i % 3) * 0.18, -a + Math.PI * 0.5, ((i % 2) * 2 - 1) * 0.12);
    card.castShadow = true;
    card.receiveShadow = true;
    if (depthMat) card.customDepthMaterial = depthMat;
    foliage.add(card);
  }

  const berryMat = new THREE.MeshPhysicalMaterial({ color: 0xf43f5e, roughness: 0.2, clearcoat: 0.9 });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.4;
    const berry = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), berryMat);
    berry.position.set(Math.cos(a) * 1.12, 0.84 + (i % 2) * 0.26, Math.sin(a) * 1.12);
    foliage.add(berry);
  }

  return { group, foliage, x: def.x, z: def.z, radius: def.radius, rustleTimer: 0 };
}

// ---------- Mud & Dry Twig Patch ----------

export function createTwigPatchRig(def: TwigPatchDef, pbr?: PbrLibrary): TwigPatchRig {
  const group = new THREE.Group();
  const y = groundHeightAt(def.x, def.z);
  group.position.set(def.x, y, def.z);

  const mudMat = new THREE.MeshStandardMaterial({
    color: 0x7c4a21,
    map: pbr?.dirt.map ?? null,
    normalMap: pbr?.dirt.normalMap ?? null,
    roughnessMap: pbr?.dirt.roughnessMap ?? null,
    roughness: 0.76,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const mud = new THREE.Mesh(new THREE.CylinderGeometry(def.radius * 0.9, def.radius, 0.08, 18), mudMat);
  mud.position.y = 0.04;
  mud.receiveShadow = true;
  group.add(mud);

  const twigMat = new THREE.MeshStandardMaterial({
    color: 0x451a03,
    normalMap: pbr?.bark.normalMap ?? null,
    roughness: 0.88,
  });
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    const twig = new THREE.Mesh(new THREE.CapsuleGeometry(0.036, 1.15, 4, 7), twigMat);
    twig.rotation.z = Math.PI / 2;
    twig.rotation.y = (i / 7) * Math.PI + 0.3;
    twig.position.set(Math.cos(a) * 0.55, 0.1, Math.sin(a) * 0.55);
    group.add(twig);
  }

  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xfb923c,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.8, 1.15, 28), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.15;
  group.add(ring);

  return { group, ring, ringMat, x: def.x, z: def.z, radius: def.radius, rippleTimer: 0 };
}

// ---------- Makhroj Stone Gate (With Selective Bloom Portal) ----------

export function createMakhrojGateRig(
  def: MakhrojGateDef,
  maxAnisotropy: number,
  pbr?: PbrLibrary,
): MakhrojGateRig {
  const group = new THREE.Group();
  const y = groundHeightAt(def.x, def.z);
  group.position.set(def.x, y, def.z);

  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0xbac4d0,
    map: pbr?.carvedStone.map ?? pbr?.stone.map ?? null,
    normalMap: pbr?.carvedStone.normalMap ?? pbr?.stone.normalMap ?? null,
    roughnessMap: pbr?.carvedStone.roughnessMap ?? pbr?.stone.roughnessMap ?? null,
    roughness: 0.72,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(def.accentHex),
    emissive: new THREE.Color(def.accentHex),
    emissiveIntensity: 0.9,
    roughness: 0.32,
    metalness: 0.35,
  });

  [-2.05, 2.05].forEach((side) => {
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.52, 4.1, 12), stoneMat);
    pillar.position.set(side, 2.0, 0);
    pillar.castShadow = true;
    pillar.receiveShadow = true;
    group.add(pillar);

    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.54, 0.36, 12), accentMat);
    cap.position.set(side, 4.15, 0);
    group.add(cap);
  });

  const lintel = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.82, 1.05), stoneMat);
  lintel.position.set(0, 4.48, 0);
  lintel.castShadow = true;
  group.add(lintel);

  const signTex = createGateBannerTexture(def, maxAnisotropy);
  const signBoard = new THREE.Mesh(
    new THREE.PlaneGeometry(4.4, 1.65),
    new THREE.MeshBasicMaterial({ map: signTex }),
  );
  signBoard.position.set(0, 5.45, 0.45);
  group.add(signBoard);

  const signBack = signBoard.clone();
  signBack.position.z = -0.45;
  signBack.rotation.y = Math.PI;
  group.add(signBack);

  const portalMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(def.accentHex).multiplyScalar(1.35),
    transparent: true,
    opacity: 0.42,
    side: THREE.DoubleSide,
    depthWrite: false,
    toneMapped: false,
  });
  const portal = new THREE.Mesh(new THREE.PlaneGeometry(3.3, 3.85), portalMat);
  portal.position.set(0, 1.95, 0);
  group.add(portal);

  return { def, group, portal, portalMat, signBoard, shakeTimer: 0 };
}

// ---------- Polished Brushed Gold Hijaiyah Token (Selective HDR Bloom Rim!) ----------

export function createLetterCoin(
  letter: StageLetterInfo,
  position: { x: number; z: number },
  maxAnisotropy: number,
  isDecoy = false,
  platformTopY?: number,
  pbr?: PbrLibrary,
  uniforms?: WorldShaderUniforms,
): LetterCoinRig {
  const group = new THREE.Group();
  const supportY =
    platformTopY !== undefined ? platformTopY : groundHeightAt(position.x, position.z);
  const baseY = supportY + 1.55;
  group.position.set(position.x, baseY, position.z);

  const coin = new THREE.Group();
  group.add(coin);

  // Polished metallic gold reflecting IBL + subtle emissive gold glint for crisp selective bloom!
  const rimMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(isDecoy ? '#f5b93a' : '#ffcf48'),
    map: pbr?.goldMetal.map ?? null,
    normalMap: pbr?.goldMetal.normalMap ?? null,
    roughnessMap: pbr?.goldMetal.roughnessMap ?? null,
    emissive: new THREE.Color('#ffbd2e'),
    emissiveIntensity: 0.45,
    roughness: 0.16,
    metalness: 0.92,
  });
  const collarMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(isDecoy ? '#f59e0b' : letter.base.accentHex),
    emissive: new THREE.Color(isDecoy ? '#f59e0b' : letter.base.accentHex),
    emissiveIntensity: 1.25,
    roughness: 0.2,
    metalness: 0.45,
    toneMapped: false,
  });

  const faceTex = createLetterFaceTexture(letter, maxAnisotropy, isDecoy);
  const faceBump = createLetterBumpTexture(letter);
  // Keep face luminance calibrated so dark Arabic ink stays razor-sharp with gentle warm parchment glow!
  const faceMat = new THREE.MeshStandardMaterial({
    map: faceTex,
    bumpMap: faceBump,
    bumpScale: 0.045,
    roughness: 0.26,
    metalness: 0.12,
    emissive: new THREE.Color('#ffebaa'),
    emissiveIntensity: 0.26,
  });

  const rim = new THREE.Mesh(new THREE.CylinderGeometry(1.16, 1.16, 0.3, 32), rimMat);
  rim.rotation.x = Math.PI / 2;
  rim.castShadow = true;
  coin.add(rim);

  [-0.145, 0.145].forEach((cz) => {
    const bevel = new THREE.Mesh(new THREE.TorusGeometry(1.08, 0.09, 12, 36), rimMat);
    bevel.position.z = cz;
    coin.add(bevel);
  });

  const outerRing = new THREE.Mesh(new THREE.TorusGeometry(1.18, 0.048, 8, 36), collarMat);
  coin.add(outerRing);

  const faceGeo = new THREE.CircleGeometry(1.02, 32);
  const frontFace = new THREE.Mesh(faceGeo, faceMat);
  frontFace.position.z = 0.165;
  coin.add(frontFace);

  const backFace = new THREE.Mesh(faceGeo, faceMat);
  backFace.position.z = -0.165;
  backFace.rotation.y = Math.PI;
  coin.add(backFace);

  const haloMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(isDecoy ? '#f59e0b' : letter.base.accentHex).multiplyScalar(1.25),
    transparent: true,
    opacity: 0.38,
    side: THREE.DoubleSide,
    depthWrite: false,
    toneMapped: false,
  });
  const haloRing = new THREE.Mesh(new THREE.RingGeometry(0.95, 1.38, 28), haloMat);
  haloRing.rotation.x = -Math.PI / 2;
  haloRing.position.y = -1.42;
  group.add(haloRing);

  // Kept invisible (gameplay rule: no guiding yellow beacon!)
  const beaconMat = new THREE.MeshBasicMaterial({
    color: 0xfde047,
    transparent: true,
    opacity: 0.24,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 1.25, 6.2, 12, 1, true), beaconMat);
  beacon.position.y = 1.6;
  beacon.visible = false;
  group.add(beacon);

  if (uniforms && pbr) {
    const aura = createCoinAuraParticles(
      uniforms,
      pbr.softParticle,
      isDecoy ? '#f59e0b' : letter.base.accentHex,
    );
    group.add(aura);
  }

  return { group, coin, haloRing, haloMat, beacon, beaconMat, baseY };
}

// ---------- Safe Zone Sanctuary (Glowing Emerald Bloom Arch + AO!) ----------

export function createSafeZoneRig(
  def: SafeZoneDef,
  shieldTex: THREE.CanvasTexture,
  pbr?: PbrLibrary,
): SafeZoneRig {
  const group = new THREE.Group();
  const y = groundHeightAt(def.x, def.z);
  group.position.set(def.x, y, def.z);

  const glowMat = new THREE.MeshBasicMaterial({
    color: 0x34d399,
    transparent: true,
    opacity: 0.34,
    side: THREE.DoubleSide,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const glowDisc = new THREE.Mesh(new THREE.CircleGeometry(def.radius, 36), glowMat);
  glowDisc.rotation.x = -Math.PI / 2;
  glowDisc.position.y = 0.09;
  group.add(glowDisc);

  const starRing = new THREE.Mesh(
    new THREE.RingGeometry(def.radius - 0.26, def.radius + 0.08, 36),
    new THREE.MeshBasicMaterial({
      color: new THREE.Color(0x34d399).multiplyScalar(1.35),
      transparent: true,
      opacity: 0.88,
      side: THREE.DoubleSide,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  starRing.rotation.x = -Math.PI / 2;
  starRing.position.y = 0.11;
  group.add(starRing);

  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0xc2cbd6,
    map: pbr?.carvedStone.map ?? pbr?.stone.map ?? null,
    normalMap: pbr?.carvedStone.normalMap ?? pbr?.stone.normalMap ?? null,
    roughnessMap: pbr?.carvedStone.roughnessMap ?? pbr?.stone.roughnessMap ?? null,
    roughness: 0.74,
  });
  const leafMat = new THREE.MeshStandardMaterial({
    color: 0x22c55e,
    map: pbr?.foliage.map ?? null,
    normalMap: pbr?.foliage.normalMap ?? null,
    emissive: new THREE.Color(0x10b981),
    emissiveIntensity: 0.36,
    roughness: 0.56,
  });
  const goldTrimMat = new THREE.MeshStandardMaterial({
    color: 0xfcd34d,
    map: pbr?.goldMetal.map ?? null,
    emissive: new THREE.Color(0xffbd2e),
    emissiveIntensity: 0.9,
    metalness: 0.85,
    roughness: 0.2,
  });

  [-1.9, 1.9].forEach((side) => {
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.42, 2.38, 12), stoneMat);
    pillar.position.set(side, 1.15, -def.radius + 0.55);
    pillar.castShadow = true;
    pillar.receiveShadow = true;
    group.add(pillar);

    const baseRing = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.54, 0.22, 12), stoneMat);
    baseRing.position.set(side, 0.11, -def.radius + 0.55);
    group.add(baseRing);

    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.055, 8, 16), goldTrimMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.set(side, 2.25, -def.radius + 0.55);
    group.add(collar);
  });

  const archCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-1.9, 2.28, -def.radius + 0.55),
    new THREE.Vector3(-1.25, 3.65, -def.radius + 0.55),
    new THREE.Vector3(0, 4.18, -def.radius + 0.55),
    new THREE.Vector3(1.25, 3.65, -def.radius + 0.55),
    new THREE.Vector3(1.9, 2.28, -def.radius + 0.55),
  ]);
  const arch = new THREE.Mesh(new THREE.TubeGeometry(archCurve, 22, 0.3, 10, false), leafMat);
  arch.castShadow = true;
  group.add(arch);

  const shieldSprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: shieldTex, transparent: true }),
  );
  shieldSprite.position.set(0, 5.0, -def.radius + 0.55);
  shieldSprite.scale.set(1.55, 1.55, 1);
  group.add(shieldSprite);

  return { group, starRing, glowDisc, glowMat, shieldSprite };
}

// ---------- High-Craft Prehistoric Island World Builder (Pass 2: All 9 Techniques!) ----------

export function buildIslandWorld(
  grassHex: number,
  pbr: PbrLibrary,
  uniforms: WorldShaderUniforms,
  shadowTex?: THREE.CanvasTexture,
): WorldHandles {
  const worldGroup = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  // 1. Sculpted Organic Island Terrain (Voronoi/fBM Grass + Sand + Dirt Trails + Height-Based Volumetric Fog)
  const segs = 98;
  const planeSize = ISLAND_RADIUS * 2.24;
  const terrainGeo = new THREE.PlaneGeometry(planeSize, planeSize, segs, segs);
  terrainGeo.rotateX(-Math.PI / 2);

  const posAttr = terrainGeo.attributes.position;
  const colors = new Float32Array(posAttr.count * 3);
  const cGrass = new THREE.Color(grassHex);
  const cLush = new THREE.Color(0x3ba842);
  const cHill = new THREE.Color(0x7dcf54);
  const cRockSlope = new THREE.Color(0x939e85);
  const cDirt = new THREE.Color(0xb88652);
  const cSand = new THREE.Color(0xf6df9b);
  const cBank = new THREE.Color(0xdfbf74);
  const tmpColor = new THREE.Color();

  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    const y = groundHeightAt(x, z);
    posAttr.setY(i, y);

    const dist = Math.hypot(x, z);
    const rDist = Math.abs(x - riverCenterX(z));

    if (dist > PLAYABLE_RADIUS - 0.8) {
      const t = Math.min(1, (dist - (PLAYABLE_RADIUS - 0.8)) / 2.8);
      tmpColor.lerpColors(cGrass, cSand, t);
    } else if (z >= -19.5 && rDist < RIVER_HALF_WIDTH + 1.05) {
      const t = Math.min(1, Math.max(0, 1 - (rDist - RIVER_HALF_WIDTH * 0.42) / 1.55));
      tmpColor.lerpColors(cGrass, cBank, t);
    } else if (y > 2.2) {
      const t = Math.min(1, (y - 2.2) / 2.6);
      tmpColor.lerpColors(cRockSlope, cHill, t);
    } else if (y > 0.65) {
      const t = Math.min(1, (y - 0.65) / 1.6);
      tmpColor.lerpColors(cGrass, cRockSlope, t * 0.48);
    } else {
      const patch = 0.5 + 0.5 * Math.sin(x * 0.19) * Math.cos(z * 0.21);
      tmpColor.lerpColors(cGrass, cLush, patch * 0.42);
    }

    if (dist < PLAYABLE_RADIUS - 1.2 && y < 1.2 && !(z >= -19.5 && rDist < RIVER_HALF_WIDTH + 0.5)) {
      let minPathD = 99;
      for (let s = 0; s < DIRT_PATH_SEGMENTS.length; s++) {
        const [ax, az, bx, bz] = DIRT_PATH_SEGMENTS[s];
        const d = distToSegment(x, z, ax, az, bx, bz);
        if (d < minPathD) minPathD = d;
      }
      if (minPathD < 2.2) {
        const warp = Math.sin(x * 0.65 + z * 0.55) * 0.35;
        const blend = Math.max(0, 1 - (minPathD + warp) / 2.1);
        tmpColor.lerp(cDirt, blend * blend * 0.68);
      }
    }

    colors[i * 3] = tmpColor.r;
    colors[i * 3 + 1] = tmpColor.g;
    colors[i * 3 + 2] = tmpColor.b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();

  const grassMat = new THREE.MeshStandardMaterial({
    map: pbr.grass.map,
    normalMap: pbr.grass.normalMap,
    normalScale: new THREE.Vector2(0.9, 0.9),
    roughnessMap: pbr.grass.roughnessMap,
    vertexColors: true,
    roughness: 0.88,
    metalness: 0.0,
  });
  applyVolumetricHeightFog(grassMat, uniforms, 0.08, 46, 175);
  const terrain = new THREE.Mesh(terrainGeo, grassMat);
  terrain.receiveShadow = true;
  worldGroup.add(terrain);
  disposables.push(terrainGeo, grassMat);

  // 2. Planar-Reflected Water Surface with Animated Dual Scrolling Normal Maps
  const waterGeo = new THREE.PlaneGeometry(340, 340, 72, 72);
  waterGeo.rotateX(-Math.PI / 2);
  const waterMat = createWaterShaderMaterial(
    uniforms,
    ISLAND_RADIUS,
    PLAYABLE_RADIUS,
    pbr.waterNormalA,
    pbr.waterNormalB,
  );
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.y = -0.2;
  waterMesh.renderOrder = 1;
  worldGroup.add(waterMesh);
  disposables.push(waterGeo, waterMat);

  // 3. Instanced Wooden Bridge Planks + Arched Beams, Pilings & Catenary Rope Railings
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: pbr.wood.map,
    normalMap: pbr.wood.normalMap,
    roughnessMap: pbr.wood.roughnessMap,
    roughness: 0.72,
  });
  const postMat = new THREE.MeshStandardMaterial({
    color: 0x804b20,
    map: pbr.bark.map,
    normalMap: pbr.bark.normalMap,
    roughness: 0.85,
  });
  const ropeMat = new THREE.MeshStandardMaterial({
    color: 0xf4dca1,
    normalMap: pbr.dirt.normalMap,
    roughness: 0.82,
  });

  const plankCount = 11;
  const totalW = (RIVER_HALF_WIDTH + 1.85) * 2;
  const plankStep = totalW / plankCount;
  const plankGeo = new THREE.BoxGeometry(plankStep * 0.86, 0.17, BRIDGE_HALF_LENGTH * 1.94);
  const plankInst = new THREE.InstancedMesh(plankGeo, woodMat, BRIDGE_ZS.length * plankCount);
  plankInst.castShadow = true;
  plankInst.receiveShadow = true;

  const pDummy = new THREE.Object3D();
  const pCol = new THREE.Color();
  let pIdx = 0;

  const aoMat = shadowTex
    ? new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.58 })
    : null;

  BRIDGE_ZS.forEach((bz, bi) => {
    const bx = riverCenterX(bz);
    const bridge = new THREE.Group();
    bridge.position.set(bx, 0.22, bz);

    // Batch every plank across all 3 bridges into a single InstancedMesh with subtle hue/tilt variation!
    for (let i = 0; i < plankCount; i++) {
      const t = i / (plankCount - 1);
      const px = -totalW / 2 + (i + 0.5) * plankStep;
      const archY = Math.sin(t * Math.PI) * 0.26;
      pDummy.position.set(bx + px, 0.22 + archY, bz);
      pDummy.rotation.set(0, ((bi * 13 + i) % 3 - 1) * 0.012, Math.cos(t * Math.PI) * -0.06);
      pDummy.scale.set(1, 0.96 + ((i + bi) % 3) * 0.04, 1);
      pDummy.updateMatrix();
      plankInst.setMatrixAt(pIdx, pDummy.matrix);
      pCol.setHSL(0.08 + ((i * 7 + bi) % 5) * 0.004, 0.08, 0.92 + ((i + bi * 3) % 4) * 0.04);
      plankInst.setColorAt(pIdx, pCol);
      pIdx++;
    }

    [-BRIDGE_HALF_LENGTH * 0.9, BRIDGE_HALF_LENGTH * 0.9].forEach((pz) => {
      const beamCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-totalW / 2, -0.06, pz),
        new THREE.Vector3(0, 0.18, pz),
        new THREE.Vector3(totalW / 2, -0.06, pz),
      ]);
      const beam = new THREE.Mesh(new THREE.TubeGeometry(beamCurve, 16, 0.11, 8, false), postMat);
      beam.castShadow = true;
      bridge.add(beam);

      const postXs = [-totalW / 2 + 0.32, 0, totalW / 2 - 0.32];
      postXs.forEach((px, idx) => {
        const postH = idx === 1 ? 1.4 : 1.25;
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.135, postH, 10), postMat);
        post.position.set(px, 0.38, pz);
        post.castShadow = true;
        bridge.add(post);

        const cap = new THREE.Mesh(new THREE.SphereGeometry(0.125, 10, 8), postMat);
        cap.scale.set(1.1, 0.6, 1.1);
        cap.position.set(px, 0.38 + postH * 0.5, pz);
        bridge.add(cap);

        const piling = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 1.6, 8), postMat);
        piling.position.set(px, -0.68, pz);
        bridge.add(piling);
      });

      for (let seg = 0; seg < postXs.length - 1; seg++) {
        const x0 = postXs[seg];
        const x1 = postXs[seg + 1];
        const midX = (x0 + x1) * 0.5;
        const ropeCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(x0, 0.94, pz),
          new THREE.Vector3(midX, 0.72, pz),
          new THREE.Vector3(x1, 0.94, pz),
        ]);
        const rope = new THREE.Mesh(new THREE.TubeGeometry(ropeCurve, 12, 0.048, 7, false), ropeMat);
        rope.castShadow = true;
        bridge.add(rope);
      }
    });

    if (aoMat) {
      const bridgeAo = new THREE.Mesh(new THREE.PlaneGeometry(totalW + 1.2, BRIDGE_HALF_LENGTH * 2.5), aoMat);
      bridgeAo.rotation.x = -Math.PI / 2;
      bridgeAo.position.set(0, -0.39, 0);
      bridge.add(bridgeAo);
    }

    worldGroup.add(bridge);
  });
  plankInst.instanceMatrix.needsUpdate = true;
  if (plankInst.instanceColor) plankInst.instanceColor.needsUpdate = true;
  worldGroup.add(plankInst);
  disposables.push(plankGeo, woodMat);

  // 4. Shared PBR Materials (Voronoi Stone, Wet Cave Stone, Alpha-Cutout Foliage Cards with SSS!)
  const rockMat = new THREE.MeshStandardMaterial({
    color: 0xc8d1da,
    map: pbr.stone.map,
    normalMap: pbr.stone.normalMap,
    normalScale: new THREE.Vector2(1.15, 1.15),
    roughnessMap: pbr.stone.roughnessMap,
    roughness: 0.82,
  });
  const dampRockMat = new THREE.MeshStandardMaterial({
    color: 0x7b8996,
    map: pbr.stone.map,
    normalMap: pbr.stone.normalMap,
    normalScale: new THREE.Vector2(1.35, 1.35),
    roughnessMap: pbr.stone.roughnessMap,
    roughness: 0.54,
  });
  applyWetStoneHighlight(dampRockMat, uniforms);

  const carvedStoneMat = new THREE.MeshStandardMaterial({
    color: 0xd0d4d8,
    map: pbr.carvedStone.map,
    normalMap: pbr.carvedStone.normalMap,
    normalScale: new THREE.Vector2(1.1, 1.1),
    roughnessMap: pbr.carvedStone.roughnessMap,
    roughness: 0.72,
  });

  const mossMat = new THREE.MeshStandardMaterial({
    color: 0x48c456,
    map: pbr.foliage.map,
    normalMap: pbr.foliage.normalMap,
    roughnessMap: pbr.foliage.roughnessMap,
    roughness: 0.76,
  });

  const trunkMat = new THREE.MeshStandardMaterial({
    color: 0xd0a272,
    map: pbr.bark.map,
    normalMap: pbr.bark.normalMap,
    normalScale: new THREE.Vector2(1.15, 1.15),
    roughnessMap: pbr.bark.roughnessMap,
    roughness: 0.86,
  });

  // Alpha-cutout feathery palm fronds & ferns with SSS + dappled shadows!
  const frondCardMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: pbr.palmFrondCard.map,
    alphaMap: pbr.palmFrondCard.alphaMap,
    normalMap: pbr.palmFrondCard.normalMap,
    alphaTest: 0.42,
    roughness: 0.56,
    side: THREE.DoubleSide,
  });
  applyFoliageSssShader(frondCardMat, uniforms, {
    windStrength: 0.24,
    heightScale: 0.52,
    sssColor: 0xc8ff68,
    sssStrength: 0.52,
  });
  const frondDepthMat = makeAlphaDepthMaterial(pbr.palmFrondCard, 0.42);

  // Alpha-cutout leafy tree canopy cards with SSS + dappled shadows!
  const canopyCardMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: pbr.leafCard.map,
    alphaMap: pbr.leafCard.alphaMap,
    normalMap: pbr.leafCard.normalMap,
    alphaTest: 0.42,
    roughness: 0.58,
    side: THREE.DoubleSide,
  });
  applyFoliageSssShader(canopyCardMat, uniforms, {
    windStrength: 0.18,
    heightScale: 0.34,
    sssColor: 0xbaf56e,
    sssStrength: 0.48,
  });
  const canopyDepthMat = makeAlphaDepthMaterial(pbr.leafCard, 0.42);

  const coconutMat = new THREE.MeshStandardMaterial({
    color: 0x6e3d12,
    normalMap: pbr.bark.normalMap,
    roughness: 0.68,
  });

  const sharedFrondGeo = makeArchedCardGeometry(3.4, 1.38, 1.05);
  const sharedFernGeo = makeArchedCardGeometry(1.9, 0.92, 0.58);
  const stumpTopTex = createStumpTopTexture();
  const stumpTopMat = new THREE.MeshStandardMaterial({ map: stumpTopTex, roughness: 0.72 });

  // 5. Island Obstacles (Boulders + Curved Palms with Alpha-Cut Fronds + Stumps + Alpha-Cut Ferns)
  ISLAND_OBSTACLES.forEach((obs, idx) => {
    const gy = groundHeightAt(obs.x, obs.z);
    const group = new THREE.Group();
    group.position.set(obs.x, gy, obs.z);
    if (obs.rotation) group.rotation.y = obs.rotation;

    if (obs.kind === 'boulder') {
      const mainGeo = makeOrganicRockGeometry(obs.radius * 0.96, 2, idx * 2.1 + 1.3, 0.82, 0.22);
      const main = new THREE.Mesh(mainGeo, rockMat);
      main.scale.set(1.06, obs.height / (obs.radius * 1.55), 0.96);
      main.position.y = obs.height * 0.36;
      main.castShadow = true;
      main.receiveShadow = true;
      group.add(main);

      const subGeo = makeOrganicRockGeometry(obs.radius * 0.48, 2, idx * 3.7 + 4.2, 0.72, 0.2);
      const sub = new THREE.Mesh(subGeo, dampRockMat);
      sub.position.set(obs.radius * 0.66, obs.radius * 0.22, obs.radius * 0.3);
      sub.castShadow = true;
      group.add(sub);

      const mossGeo = makeOrganicRockGeometry(obs.radius * 0.58, 1, idx + 9.4, 0.28, 0.14);
      const moss = new THREE.Mesh(mossGeo, mossMat);
      moss.position.y = obs.height * 0.74;
      group.add(moss);

      if (aoMat) {
        const ao = new THREE.Mesh(new THREE.PlaneGeometry(obs.radius * 2.5, obs.radius * 2.5), aoMat);
        ao.rotation.x = -Math.PI / 2;
        ao.position.y = 0.04;
        group.add(ao);
      }
    } else if (obs.kind === 'palm') {
      const leanX = 0.7 + (idx % 3) * 0.28;
      const leanZ = ((idx % 2) * 2 - 1) * 0.22;
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(leanX * 0.22, obs.height * 0.34, leanZ * 0.25),
        new THREE.Vector3(leanX * 0.68, obs.height * 0.68, leanZ * 0.6),
        new THREE.Vector3(leanX, obs.height, leanZ),
      ]);
      const trunkGeo = new THREE.TubeGeometry(curve, 14, 0.29, 10, false);
      const tPos = trunkGeo.attributes.position;
      for (let vi = 0; vi < tPos.count; vi++) {
        const yv = tPos.getY(vi);
        const f = Math.max(0, Math.min(1, yv / obs.height));
        const cp = curve.getPoint(f);
        const scale = 1.48 - f * 0.76 + Math.sin(f * Math.PI * 12) * 0.05;
        tPos.setXYZ(vi, cp.x + (tPos.getX(vi) - cp.x) * scale, yv, cp.z + (tPos.getZ(vi) - cp.z) * scale);
      }
      trunkGeo.computeVertexNormals();
      const trunk = new THREE.Mesh(trunkGeo, trunkMat);
      trunk.castShadow = true;
      trunk.receiveShadow = true;
      group.add(trunk);

      const crown = new THREE.Group();
      crown.position.set(leanX, obs.height, leanZ);
      const frondCount = 8;
      for (let f = 0; f < frondCount; f++) {
        const angle = (f / frondCount) * Math.PI * 2 + (idx % 3) * 0.25;
        const frond = new THREE.Mesh(sharedFrondGeo, frondCardMat);
        frond.customDepthMaterial = frondDepthMat;
        frond.rotation.y = angle;
        frond.rotation.z = f < 5 ? 0.14 : -0.18;
        frond.scale.setScalar(f < 5 ? 1.0 : 0.78);
        frond.castShadow = true;
        crown.add(frond);
      }
      for (let c = 0; c < 3; c++) {
        const a = (c / 3) * Math.PI * 2;
        const nut = new THREE.Mesh(new THREE.SphereGeometry(0.19, 10, 8), coconutMat);
        nut.position.set(Math.cos(a) * 0.24, -0.26, Math.sin(a) * 0.24);
        crown.add(nut);
      }
      group.add(crown);
    } else if (obs.kind === 'stump') {
      const stump = new THREE.Mesh(
        new THREE.CylinderGeometry(obs.radius * 0.82, obs.radius * 1.12, obs.height, 14),
        trunkMat,
      );
      stump.position.y = obs.height / 2;
      stump.castShadow = true;
      stump.receiveShadow = true;
      group.add(stump);

      const top = new THREE.Mesh(new THREE.CircleGeometry(obs.radius * 0.78, 16), stumpTopMat);
      top.rotation.x = -Math.PI / 2;
      top.position.y = obs.height + 0.015;
      group.add(top);

      for (let r = 0; r < 4; r++) {
        const a = (r / 4) * Math.PI * 2;
        const flare = new THREE.Mesh(new THREE.SphereGeometry(obs.radius * 0.34, 8, 8), trunkMat);
        flare.scale.set(1.2, 0.55, 0.7);
        flare.position.set(Math.cos(a) * obs.radius * 0.9, 0.12, Math.sin(a) * obs.radius * 0.9);
        flare.rotation.y = -a;
        group.add(flare);
      }
    } else if (obs.kind === 'fernCluster') {
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2;
        const leaf = new THREE.Mesh(sharedFernGeo, frondCardMat);
        leaf.customDepthMaterial = frondDepthMat;
        leaf.rotation.y = a;
        leaf.rotation.z = 0.28 + (i % 2) * 0.16;
        leaf.position.y = 0.12;
        leaf.castShadow = true;
        group.add(leaf);
      }
    }

    worldGroup.add(group);
  });

  // 6. Natural Rock Caves with Wet Damp Sheen, Stalactites, AO & HDR Bloom Crystals!
  const sunbeamSpots: Array<{ x: number; y: number; z: number; scale?: number }> = [];

  CAVE_DEFS.forEach((cave, ci) => {
    const gy = groundHeightAt(cave.x, cave.z);
    const cg = new THREE.Group();
    cg.position.set(cave.x, gy, cave.z);

    const floor = new THREE.Mesh(
      new THREE.CylinderGeometry(cave.innerRadius + 0.8, cave.innerRadius + 1.25, 0.18, 22),
      dampRockMat,
    );
    floor.position.y = 0.06;
    floor.receiveShadow = true;
    cg.add(floor);

    if (aoMat) {
      const caveAo = new THREE.Mesh(
        new THREE.PlaneGeometry(cave.innerRadius * 3.1, cave.innerRadius * 3.1),
        aoMat,
      );
      caveAo.rotation.x = -Math.PI / 2;
      caveAo.position.y = 0.16;
      cg.add(caveAo);
    }

    const segCount = 12;
    const rCenter = cave.innerRadius + cave.wallThickness * 0.52;
    for (let i = 0; i < segCount; i++) {
      const a = (i / segCount) * Math.PI * 2;
      let diff = a - cave.entranceAngle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      if (Math.abs(diff) < 0.8) continue;

      const isEdge = Math.abs(diff) < 1.15;
      const segH = isEdge ? cave.height * 0.74 : cave.height * (0.88 + (i % 3) * 0.12);
      const pillarGeo = makeOrganicRockGeometry(isEdge ? 1.95 : 2.25, 2, ci * 11 + i * 2.3, 0.9, 0.24);
      const pillar = new THREE.Mesh(pillarGeo, i % 2 === 0 ? rockMat : dampRockMat);
      pillar.scale.set(1.04, segH / 3.1, 1.02);
      pillar.position.set(Math.sin(a) * rCenter, segH * 0.44, Math.cos(a) * rCenter);
      pillar.rotation.y = a;
      pillar.castShadow = true;
      pillar.receiveShadow = true;
      cg.add(pillar);

      const mossGeo = makeOrganicRockGeometry(1.32, 1, ci * 7 + i, 0.42, 0.18);
      const moss = new THREE.Mesh(mossGeo, mossMat);
      moss.position.set(Math.sin(a) * rCenter, segH * 0.88, Math.cos(a) * rCenter);
      cg.add(moss);
    }

    const archX = Math.sin(cave.entranceAngle) * rCenter;
    const archZ = Math.cos(cave.entranceAngle) * rCenter;
    const archGroup = new THREE.Group();
    archGroup.position.set(archX, cave.height - 0.85, archZ);
    archGroup.rotation.y = cave.entranceAngle;

    const archSpan = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-3.3, -0.9, 0),
      new THREE.Vector3(-1.8, 0.45, 0),
      new THREE.Vector3(0, 0.85, 0),
      new THREE.Vector3(1.8, 0.45, 0),
      new THREE.Vector3(3.3, -0.9, 0),
    ]);
    const archStone = new THREE.Mesh(new THREE.TubeGeometry(archSpan, 18, 1.05, 10, false), dampRockMat);
    archStone.castShadow = true;
    archStone.receiveShadow = true;
    archGroup.add(archStone);

    const archMoss = new THREE.Mesh(makeOrganicRockGeometry(2.15, 2, ci + 4.4, 0.3, 0.22), mossMat);
    archMoss.scale.set(1.45, 1.0, 0.75);
    archMoss.position.set(0, 1.55, 0);
    archGroup.add(archMoss);

    [-1.75, -0.9, 0.05, 0.95, 1.85].forEach((sx, si) => {
      const len = 0.65 + (si % 2) * 0.35;
      const stala = new THREE.Mesh(new THREE.ConeGeometry(0.16, len, 7), dampRockMat);
      stala.rotation.x = Math.PI;
      stala.position.set(sx, 0.05 - Math.abs(sx) * 0.18, 0.55 - (si % 2) * 0.65);
      archGroup.add(stala);
    });
    cg.add(archGroup);

    // HDR Selective Bloom Crystals glowing softly inside cool cave mist!
    const crystalMat = new THREE.MeshStandardMaterial({
      color: cave.crystalHex,
      emissive: cave.crystalHex,
      emissiveIntensity: 1.65,
      roughness: 0.14,
      metalness: 0.1,
      toneMapped: false,
    });
    for (let k = 0; k < 6; k++) {
      const ca = cave.entranceAngle + Math.PI + (k - 2.5) * 0.58;
      const cr = cave.innerRadius - 0.65;
      const crystal = new THREE.Mesh(
        new THREE.ConeGeometry(0.36 + (k % 2) * 0.12, 1.5 + (k % 3) * 0.45, 6),
        crystalMat,
      );
      crystal.position.set(Math.sin(ca) * cr, 0.72, Math.cos(ca) * cr);
      crystal.rotation.z = (k - 2.5) * 0.14;
      crystal.rotation.x = Math.cos(ca) * 0.16;
      cg.add(crystal);
    }

    [-2.5, 2.5].forEach((side) => {
      const perp = cave.entranceAngle + Math.PI / 2;
      const lx = archX + Math.sin(perp) * side;
      const lz = archZ + Math.cos(perp) * side;
      const c = new THREE.Mesh(new THREE.OctahedronGeometry(0.48, 0), crystalMat);
      c.scale.set(0.85, 1.35, 0.85);
      c.position.set(lx, 1.48, lz);
      cg.add(c);
    });

    sunbeamSpots.push({ x: cave.x + archX * 1.15, y: gy, z: cave.z + archZ * 1.15, scale: 0.78 });
    worldGroup.add(cg);
  });

  // 7. Giant Climbable Canopy Trees with Alpha-Cut Leaf Cards + SSS + Dappled Shadows!
  const canopyClusterGeo = makeCrossedCardGeometry(3.4, 3.0, 2);

  GIANT_TREES.forEach((tree) => {
    const gy = groundHeightAt(tree.x, tree.z);
    const tg = new THREE.Group();
    tg.position.set(tree.x, gy, tree.z);

    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(tree.trunkRadius * 0.84, tree.trunkRadius * 1.24, tree.deckHeight + 0.55, 18),
      trunkMat,
    );
    trunk.position.y = (tree.deckHeight + 0.55) / 2;
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    tg.add(trunk);

    if (aoMat) {
      const tao = new THREE.Mesh(
        new THREE.PlaneGeometry(tree.trunkRadius * 5.2, tree.trunkRadius * 5.2),
        aoMat,
      );
      tao.rotation.x = -Math.PI / 2;
      tao.position.y = 0.05;
      tg.add(tao);
    }

    for (let r = 0; r < 6; r++) {
      const a = (r / 6) * Math.PI * 2;
      const rootCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(Math.cos(a) * tree.trunkRadius * 0.72, 1.85, Math.sin(a) * tree.trunkRadius * 0.72),
        new THREE.Vector3(Math.cos(a) * tree.trunkRadius * 1.12, 0.72, Math.sin(a) * tree.trunkRadius * 1.12),
        new THREE.Vector3(Math.cos(a) * tree.trunkRadius * 1.72, 0.08, Math.sin(a) * tree.trunkRadius * 1.72),
      ]);
      const root = new THREE.Mesh(new THREE.TubeGeometry(rootCurve, 10, 0.34, 8, false), trunkMat);
      root.castShadow = true;
      tg.add(root);
    }

    // Lush layered alpha-cutout botanical leaf clusters framing the deck (keeps explorer visible!)
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.25;
      const rad = 3.25 + (i % 2) * 0.55;
      const cardCluster = new THREE.Mesh(canopyClusterGeo, canopyCardMat);
      cardCluster.customDepthMaterial = canopyDepthMat;
      cardCluster.position.set(Math.cos(a) * rad, tree.deckHeight - 0.9 + (i % 2) * 0.4, Math.sin(a) * rad);
      cardCluster.rotation.set(0.28, -a, ((i % 2) * 2 - 1) * 0.16);
      cardCluster.scale.setScalar(0.95 + (i % 3) * 0.18);
      cardCluster.castShadow = true;
      cardCluster.receiveShadow = true;
      tg.add(cardCluster);
    }

    sunbeamSpots.push({ x: tree.x + 1.4, y: gy, z: tree.z + 1.2, scale: 1.05 });
    worldGroup.add(tg);
  });

  // 8. Carved Stone Pedestals & Beveled Jumpable Treehouse Pads
  const platWoodMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: pbr.wood.map,
    normalMap: pbr.wood.normalMap,
    roughnessMap: pbr.wood.roughnessMap,
    roughness: 0.68,
  });
  const platLeafMat = new THREE.MeshStandardMaterial({
    color: 0x4ade80,
    map: pbr.foliage.map,
    normalMap: pbr.foliage.normalMap,
    roughness: 0.6,
  });
  const pedestalGoldMat = new THREE.MeshStandardMaterial({
    color: 0xffd24d,
    map: pbr.goldMetal.map,
    normalMap: pbr.goldMetal.normalMap,
    roughnessMap: pbr.goldMetal.roughnessMap,
    emissive: new THREE.Color(0xffb81c),
    emissiveIntensity: 0.35,
    metalness: 0.9,
    roughness: 0.18,
  });

  PLATFORM_DEFS.forEach((p) => {
    const pg = new THREE.Group();
    const gy = groundHeightAt(p.x, p.z);
    pg.position.set(p.x, 0, p.z);

    if (p.kind === 'stone' || p.kind === 'pedestal') {
      const pillarH = Math.max(0.6, p.topY - gy + 0.3);
      const pillar = new THREE.Mesh(
        new THREE.CylinderGeometry(p.radius * 0.9, p.radius * 1.06, pillarH, 16),
        carvedStoneMat,
      );
      pillar.position.y = p.topY - pillarH / 2;
      pillar.castShadow = true;
      pillar.receiveShadow = true;
      pg.add(pillar);

      const baseCollar = new THREE.Mesh(
        new THREE.CylinderGeometry(p.radius * 1.12, p.radius * 1.2, 0.28, 16),
        dampRockMat,
      );
      baseCollar.position.y = gy + 0.12;
      pg.add(baseCollar);

      const cap = new THREE.Mesh(
        new THREE.CylinderGeometry(p.radius * 1.02, p.radius * 0.94, 0.28, 18),
        p.kind === 'pedestal' ? pedestalGoldMat : mossMat,
      );
      cap.position.y = p.topY - 0.14;
      cap.receiveShadow = true;
      pg.add(cap);

      const trim = new THREE.Mesh(
        new THREE.TorusGeometry(p.radius * 0.98, 0.065, 8, 22),
        p.kind === 'pedestal' ? pedestalGoldMat : carvedStoneMat,
      );
      trim.rotation.x = Math.PI / 2;
      trim.position.y = p.topY - 0.02;
      pg.add(trim);

      if (aoMat) {
        const pao = new THREE.Mesh(new THREE.PlaneGeometry(p.radius * 3.1, p.radius * 3.1), aoMat);
        pao.rotation.x = -Math.PI / 2;
        pao.position.y = gy + 0.05;
        pg.add(pao);
      }
    } else {
      const mat = p.kind === 'wood' ? platWoodMat : platLeafMat;
      const pad = new THREE.Mesh(
        new THREE.CylinderGeometry(p.radius, p.radius * 0.88, p.thickness, 18),
        mat,
      );
      pad.position.y = p.topY - p.thickness / 2;
      pad.castShadow = true;
      pad.receiveShadow = true;
      pg.add(pad);

      const trim = new THREE.Mesh(
        new THREE.TorusGeometry(p.radius * 0.96, 0.075, 8, 22),
        p.kind === 'wood' ? ropeMat : pedestalGoldMat,
      );
      trim.rotation.x = Math.PI / 2;
      trim.position.y = p.topY - 0.02;
      pg.add(trim);
    }

    worldGroup.add(pg);
  });

  // 9. Extensive Instancing Batching (Grass Tufts, Wildflowers, Pebbles, Path Borders, Small Rocks, Ferns, Distant Trees!)
  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  let grassTufts: THREE.InstancedMesh | null = null;

  // (a) Alpha-Cut Wind-Swaying Grass Tufts with SSS
  {
    const tuftGeo = makeCrossedCardGeometry(0.95, 0.88, 2);
    const tuftMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: pbr.grassBladeCard.map,
      alphaMap: pbr.grassBladeCard.alphaMap,
      alphaTest: 0.4,
      roughness: 0.68,
      side: THREE.DoubleSide,
    });
    applyFoliageSssShader(tuftMat, uniforms, {
      windStrength: 0.2,
      heightScale: 1.25,
      sssColor: 0xcff776,
      sssStrength: 0.48,
    });

    const pts: Array<{ x: number; y: number; z: number; s: number; rot: number }> = [];
    for (let i = 0; i < 650 && pts.length < 220; i++) {
      const a = (i * 2.39996) % (Math.PI * 2);
      const r = 3.5 + Math.sqrt((i % 251) / 251) * (PLAYABLE_RADIUS - 5.5);
      const tx = Math.cos(a) * r;
      const tz = Math.sin(a) * r;
      if (tz >= -19.5 && Math.abs(tx - riverCenterX(tz)) < RIVER_HALF_WIDTH + 1.05) continue;
      if (CAVE_DEFS.some((c) => Math.hypot(tx - c.x, tz - c.z) < c.innerRadius + 2.0)) continue;
      if (ISLAND_OBSTACLES.some((o) => Math.hypot(tx - o.x, tz - o.z) < o.radius + 0.7)) continue;
      pts.push({
        x: tx,
        y: groundHeightAt(tx, tz),
        z: tz,
        s: 0.76 + ((i * 37) % 100) * 0.006,
        rot: (i * 1.7) % (Math.PI * 2),
      });
    }
    const inst = new THREE.InstancedMesh(tuftGeo, tuftMat, pts.length);
    pts.forEach((p, idx) => {
      dummy.position.set(p.x, p.y - 0.04, p.z);
      dummy.rotation.set(0, p.rot, 0);
      dummy.scale.setScalar(p.s);
      dummy.updateMatrix();
      inst.setMatrixAt(idx, dummy.matrix);
      col.setHSL(0.28 + ((idx * 13) % 10) * 0.006, 0.25, 0.88 + (idx % 4) * 0.04);
      inst.setColorAt(idx, col);
    });
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    inst.receiveShadow = true;
    worldGroup.add(inst);
    grassTufts = inst;
    disposables.push(tuftGeo, tuftMat);
  }

  // (b) 110 Wildflowers (blooms + golden centers)
  {
    const flowerSpots: Array<{ x: number; y: number; z: number; hex: number }> = [];
    const flowerColors = [0xfef08a, 0xf9a8d4, 0xfdba74, 0xffffff, 0xc4b5fd];
    for (let i = 0; i < 110; i++) {
      const a = (i / 110) * Math.PI * 2 + 0.1;
      const r = PLAYABLE_RADIUS - 1.8 - (i % 7) * 4.8;
      const fx = Math.cos(a) * r;
      const fz = Math.sin(a) * r;
      if (fz >= -19.5 && Math.abs(fx - riverCenterX(fz)) < RIVER_HALF_WIDTH + 1.5) continue;
      if (CAVE_DEFS.some((c) => Math.hypot(fx - c.x, fz - c.z) < c.innerRadius + 1.6)) continue;
      flowerSpots.push({ x: fx, y: groundHeightAt(fx, fz), z: fz, hex: flowerColors[i % flowerColors.length] });
    }
    const petalGeo = new THREE.SphereGeometry(0.26, 8, 6);
    petalGeo.scale(1.15, 0.4, 1.15);
    const petalMat = new THREE.MeshStandardMaterial({ roughness: 0.55 });
    applyFoliageSssShader(petalMat, uniforms, { windStrength: 0.09, heightScale: 1.2, sssStrength: 0.28 });
    const centerGeo = new THREE.SphereGeometry(0.11, 7, 6);
    const centerMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.45 });

    const petalsInst = new THREE.InstancedMesh(petalGeo, petalMat, flowerSpots.length);
    const centersInst = new THREE.InstancedMesh(centerGeo, centerMat, flowerSpots.length);
    flowerSpots.forEach((f, idx) => {
      dummy.position.set(f.x, f.y + 0.24, f.z);
      dummy.rotation.set(0, idx * 0.9, 0);
      dummy.scale.setScalar(0.85 + (idx % 3) * 0.18);
      dummy.updateMatrix();
      petalsInst.setMatrixAt(idx, dummy.matrix);
      petalsInst.setColorAt(idx, col.setHex(f.hex));

      dummy.position.set(f.x, f.y + 0.31, f.z);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      centersInst.setMatrixAt(idx, dummy.matrix);
    });
    petalsInst.instanceMatrix.needsUpdate = true;
    if (petalsInst.instanceColor) petalsInst.instanceColor.needsUpdate = true;
    centersInst.instanceMatrix.needsUpdate = true;
    worldGroup.add(petalsInst, centersInst);
    disposables.push(petalGeo, petalMat, centerGeo, centerMat);
  }

  // (c) 180 Scattered Pebbles & Riverbank Stones + 96 Decorative Path Border Stones!
  {
    const pebGeo = makeOrganicRockGeometry(0.24, 1, 7.3, 0.56, 0.2);
    const pebMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: pbr.stone.map,
      normalMap: pbr.stone.normalMap,
      roughness: 0.66,
    });
    const list: Array<{ x: number; y: number; z: number; sx: number; sy: number; sz: number; rot: number; tint: number }> = [];

    // Riverbank & meadow pebbles
    for (let i = 0; i < 180; i++) {
      const a = (i * 2.39996) % (Math.PI * 2);
      const r = 3.2 + Math.sqrt((i % 131) / 131) * (PLAYABLE_RADIUS - 2.0);
      const px = i % 3 === 0 ? riverCenterX(-18 + (i % 56)) + ((i % 2 === 0 ? 1 : -1) * (RIVER_HALF_WIDTH + 0.2 + (i % 5) * 0.22)) : Math.cos(a) * r;
      const pz = i % 3 === 0 ? -18 + (i % 56) : Math.sin(a) * r;
      const sc = 0.6 + (i % 5) * 0.26;
      list.push({
        x: px,
        y: groundHeightAt(px, pz) + 0.03,
        z: pz,
        sx: sc * 1.15,
        sy: sc * 0.62,
        sz: sc * 0.92,
        rot: i * 1.1,
        tint: i % 3 === 0 ? 0xcfd6dc : 0xbec5cc,
      });
    }

    // Decorative path border stones edging the compacted soil trails
    DIRT_PATH_SEGMENTS.forEach(([ax, az, bx, bz], si) => {
      const dx = bx - ax;
      const dz = bz - az;
      const len = Math.hypot(dx, dz) || 1;
      const nx = -dz / len;
      const nz = dx / len;
      const steps = 3;
      for (let k = 1; k <= steps; k++) {
        const t = k / (steps + 1);
        [-1.65, 1.65].forEach((side) => {
          const sx = ax + dx * t + nx * side;
          const sz = az + dz * t + nz * side;
          if (sz >= -19.5 && Math.abs(sx - riverCenterX(sz)) < RIVER_HALF_WIDTH + 0.5) return;
          list.push({
            x: sx,
            y: groundHeightAt(sx, sz) + 0.05,
            z: sz,
            sx: 1.3 + ((k + si) % 3) * 0.25,
            sy: 0.78,
            sz: 1.05,
            rot: si + k * 0.8,
            tint: 0xd8cfc2,
          });
        });
      }
    });

    const pebInst = new THREE.InstancedMesh(pebGeo, pebMat, list.length);
    list.forEach((p, idx) => {
      dummy.position.set(p.x, p.y, p.z);
      dummy.rotation.set(0, p.rot, 0);
      dummy.scale.set(p.sx, p.sy, p.sz);
      dummy.updateMatrix();
      pebInst.setMatrixAt(idx, dummy.matrix);
      pebInst.setColorAt(idx, col.setHex(p.tint));
    });
    pebInst.instanceMatrix.needsUpdate = true;
    if (pebInst.instanceColor) pebInst.instanceColor.needsUpdate = true;
    pebInst.receiveShadow = true;
    worldGroup.add(pebInst);
    disposables.push(pebGeo, pebMat);
  }

  // (d) 44 Instanced Small Decorative Rocks around hill bases & beach edges
  {
    const sRockGeo = makeOrganicRockGeometry(0.62, 1, 14.2, 0.72, 0.24);
    const sRockInst = new THREE.InstancedMesh(sRockGeo, rockMat, 44);
    for (let i = 0; i < 44; i++) {
      const a = (i / 44) * Math.PI * 2 + 0.3;
      const r = PLAYABLE_RADIUS - 2.6 - (i % 4) * 5.2;
      const rx = Math.cos(a) * r;
      const rz = Math.sin(a) * r;
      const ry = groundHeightAt(rx, rz);
      const sc = 0.75 + (i % 5) * 0.24;
      dummy.position.set(rx, ry + 0.14, rz);
      dummy.rotation.set((i % 3) * 0.12, i * 1.4, 0);
      dummy.scale.set(sc * 1.15, sc * 0.85, sc);
      dummy.updateMatrix();
      sRockInst.setMatrixAt(i, dummy.matrix);
      sRockInst.setColorAt(i, col.setHSL(0.58, 0.06, 0.76 + (i % 4) * 0.06));
    }
    sRockInst.instanceMatrix.needsUpdate = true;
    if (sRockInst.instanceColor) sRockInst.instanceColor.needsUpdate = true;
    sRockInst.castShadow = true;
    sRockInst.receiveShadow = true;
    worldGroup.add(sRockInst);
    disposables.push(sRockGeo);
  }

  // (e) 30 Instanced Scenic Alpha-Cut Ferns near caves, river & trees
  {
    const fernInst = new THREE.InstancedMesh(sharedFernGeo, frondCardMat, 30);
    fernInst.customDepthMaterial = frondDepthMat;
    for (let i = 0; i < 30; i++) {
      const base =
        i < 12
          ? CAVE_DEFS[i % CAVE_DEFS.length]
          : i < 20
            ? GIANT_TREES[i % GIANT_TREES.length]
            : { x: riverCenterX(-16 + (i - 20) * 4.5), z: -16 + (i - 20) * 4.5 };
      const a = i * 1.9;
      const dist = i < 12 ? 4.6 + (i % 3) * 1.1 : i < 20 ? 2.6 + (i % 3) * 0.8 : 2.9 + (i % 2) * 0.9;
      const fx = base.x + Math.cos(a) * dist;
      const fz = base.z + Math.sin(a) * dist;
      dummy.position.set(fx, groundHeightAt(fx, fz) + 0.08, fz);
      dummy.rotation.set(0, a, 0.25);
      dummy.scale.setScalar(0.85 + (i % 3) * 0.22);
      dummy.updateMatrix();
      fernInst.setMatrixAt(i, dummy.matrix);
    }
    fernInst.instanceMatrix.needsUpdate = true;
    fernInst.castShadow = true;
    worldGroup.add(fernInst);
  }

  // (f) 32 Instanced Distant Foothill/Shoreline Trees framing the panoramic horizon
  {
    const distTrunkGeo = new THREE.CylinderGeometry(0.45, 0.72, 6.2, 6);
    distTrunkGeo.translate(0, 3.1, 0);
    const distCrownGeo = makeCrossedCardGeometry(7.2, 6.8, 2);
    distCrownGeo.translate(0, 5.2, 0);
    const distTrunkInst = new THREE.InstancedMesh(distTrunkGeo, trunkMat, 32);
    const distCrownInst = new THREE.InstancedMesh(distCrownGeo, canopyCardMat, 32);

    const mountainRoots = [
      { x: -84, z: -76 },
      { x: -24, z: -98 },
      { x: 46, z: -92 },
      { x: 90, z: -48 },
      { x: 94, z: 38 },
      { x: 34, z: 96 },
      { x: -46, z: 92 },
      { x: -92, z: 32 },
    ];
    for (let i = 0; i < 32; i++) {
      const m = mountainRoots[i % mountainRoots.length];
      const ang = (Math.floor(i / mountainRoots.length) / 4) * Math.PI * 2 + i * 0.17;
      const rad = 18 + (i % 3) * 4.5;
      const tx = m.x + Math.cos(ang) * rad;
      const tz = m.z + Math.sin(ang) * rad;
      const sc = 0.85 + (i % 4) * 0.24;
      dummy.position.set(tx, -0.8, tz);
      dummy.rotation.set(0, i * 1.1, 0);
      dummy.scale.setScalar(sc);
      dummy.updateMatrix();
      distTrunkInst.setMatrixAt(i, dummy.matrix);
      distCrownInst.setMatrixAt(i, dummy.matrix);
      distCrownInst.setColorAt(i, col.setHSL(0.28 + (i % 4) * 0.015, 0.2, 0.86 + (i % 3) * 0.06));
    }
    distTrunkInst.instanceMatrix.needsUpdate = true;
    distCrownInst.instanceMatrix.needsUpdate = true;
    if (distCrownInst.instanceColor) distCrownInst.instanceColor.needsUpdate = true;
    worldGroup.add(distTrunkInst, distCrownInst);
    disposables.push(distTrunkGeo, distCrownGeo);
  }

  // 10. Jagged Layered Distant Mountains with Height-Based Volumetric Horizon Fog!
  const mountainMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    normalMap: pbr.stone.normalMap,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughness: 0.92,
  });
  applyVolumetricHeightFog(mountainMat, uniforms, 0.055, 58, 185);
  [
    { x: -84, z: -76, r: 26, h: 32, s: 1.3 },
    { x: -24, z: -98, r: 30, h: 38, s: 2.7 },
    { x: 46, z: -92, r: 28, h: 35, s: 4.1 },
    { x: 90, z: -48, r: 25, h: 28, s: 5.5 },
    { x: 94, z: 38, r: 24, h: 26, s: 6.9 },
    { x: 34, z: 96, r: 27, h: 29, s: 8.2 },
    { x: -46, z: 92, r: 25, h: 27, s: 9.6 },
    { x: -92, z: 32, r: 26, h: 30, s: 11.0 },
  ].forEach((m) => {
    const mGeo = makeDistantMountainGeometry(m.r, m.h, m.s);
    const peak = new THREE.Mesh(mGeo, mountainMat);
    peak.position.set(m.x, -1.8, m.z);
    worldGroup.add(peak);
    disposables.push(mGeo);
  });
  disposables.push(mountainMat);

  // 11. Volumetric Golden Sunbeams over bridges, caves & giant canopy trees
  BRIDGE_ZS.forEach((bz, i) => {
    if (i < 2) sunbeamSpots.push({ x: riverCenterX(bz), y: 0.1, z: bz, scale: 0.88 });
  });
  const sunbeams = createSunbeamShafts(uniforms, sunbeamSpots);
  worldGroup.add(sunbeams.group);
  disposables.push(sunbeams);

  // 12. Mid-Sky Volumetric Cloud Puff Clusters
  const puffMat = createVolumetricCloudPuffMaterial(uniforms, pbr.softParticle);
  const puffGeo = new THREE.PlaneGeometry(9.5, 6.2);
  const clouds: THREE.Group[] = [];
  for (let i = 0; i < 8; i++) {
    const cg = new THREE.Group();
    for (let p = 0; p < 3; p++) {
      const sprite = new THREE.Mesh(puffGeo, puffMat);
      sprite.position.set((p - 1) * 3.4, p === 1 ? 0.9 : 0, (p - 1) * 0.6);
      sprite.scale.setScalar(p === 1 ? 1.35 : 0.95);
      cg.add(sprite);
    }
    cg.position.set(-88 + ((i * 19) % 176), 24 + (i % 3) * 4.8, -68 + ((i * 31) % 136));
    worldGroup.add(cg);
    clouds.push(cg);
  }
  disposables.push(puffMat, puffGeo);

  return {
    worldGroup,
    clouds,
    waterMesh,
    waterMat,
    grassMat,
    sunbeamsGroup: sunbeams.group,
    grassTufts,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
      stumpTopTex.dispose();
      sharedFrondGeo.dispose();
      sharedFernGeo.dispose();
      canopyClusterGeo.dispose();
      frondDepthMat.dispose();
      canopyDepthMat.dispose();
      aoMat?.dispose();
    },
  };
}
