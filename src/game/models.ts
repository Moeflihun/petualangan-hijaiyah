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

// ---------- Shared Procedural Textures ----------

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 8, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(18, 48, 28, 0.42)');
  grad.addColorStop(0.65, 'rgba(18, 48, 28, 0.16)');
  grad.addColorStop(1, 'rgba(18, 48, 28, 0)');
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

  for (let i = 0; i < 60; i++) {
    const x = (i * 73) % size;
    const y = (i * 41) % size;
    const r = 16 + (i % 5) * 8;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,200,0.08)' : 'rgba(20,90,30,0.07)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.strokeStyle = 'rgba(255, 255, 190, 0.24)';
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  for (let i = 0; i < 48; i++) {
    const x = ((i * 59 + 17) % (size - 12)) + 6;
    const y = ((i * 97 + 23) % (size - 12)) + 6;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - 3, y - 7);
    ctx.moveTo(x, y);
    ctx.lineTo(x + 3, y - 6);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(9, 9);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates ultra-crisp Hijaiyah coin faces with generous vertical breathing room
 * so Fathah (above), Kasrah (below), and Dhammah (above) NEVER clip!
 */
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

  const bg = ctx.createRadialGradient(size / 2, size * 0.42, 40, size / 2, size / 2, size * 0.52);
  if (isDecoy) {
    bg.addColorStop(0, '#f8fafc');
    bg.addColorStop(0.75, '#fef3c7');
    bg.addColorStop(1, '#e2e8f0');
  } else {
    bg.addColorStop(0, '#fffef4');
    bg.addColorStop(0.75, '#fef3c7');
    bg.addColorStop(1, '#fde68a');
  }
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size * 0.48, 0, Math.PI * 2);
  ctx.fill();

  ctx.lineWidth = 22;
  ctx.strokeStyle = isDecoy ? '#f59e0b' : letter.base.accentHex;
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size * 0.43, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(size / 2 + Math.cos(a) * 218, size / 2 + Math.sin(a) * 218, 6, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = '#1e293b';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const hasHarakat = letter.harakat !== 'none';
  ctx.font = hasHarakat
    ? '700 205px "Noto Naskh Arabic", "Amiri", "Geeza Pro", "Traditional Arabic", "Tahoma", serif'
    : '700 245px "Noto Naskh Arabic", "Amiri", "Geeza Pro", "Traditional Arabic", "Tahoma", serif';
  ctx.fillText(letter.displayGlyph, size / 2, hasHarakat ? size * 0.46 : size * 0.45);

  ctx.fillStyle = isDecoy ? '#475569' : letter.base.accentHex;
  ctx.font = '700 50px "Fredoka", system-ui, sans-serif';
  ctx.fillText(letter.displayName, size / 2, size * 0.8);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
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
  const segments = 20;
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

// ---------- Cute Kid Explorer Character ----------

export function createPlayerRig(shadowTex: THREE.CanvasTexture): PlayerRig {
  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);

  const skinMat = new THREE.MeshStandardMaterial({ color: 0xfad2b4, roughness: 0.65 });
  const tunicMat = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.6 });
  const scarfMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.55 });
  const shortsMat = new THREE.MeshStandardMaterial({ color: 0x7c4d2e, roughness: 0.85 });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.72 });
  const hatMat = new THREE.MeshStandardMaterial({ color: 0xe6c79c, roughness: 0.78 });
  const bandMat = new THREE.MeshStandardMaterial({ color: 0x10b981, roughness: 0.55 });
  const packMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.7 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.25 });
  const cheekMat = new THREE.MeshStandardMaterial({ color: 0xfca5a5, roughness: 0.7 });

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 0.76, 10), tunicMat);
  torso.position.y = 0.88;
  torso.castShadow = true;
  body.add(torso);

  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.08, 8, 12), scarfMat);
  scarf.rotation.x = Math.PI / 2;
  scarf.position.y = 1.24;
  scarf.castShadow = true;
  body.add(scarf);

  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.58, 0.34), packMat);
  pack.position.set(0, 0.94, -0.38);
  pack.castShadow = true;
  body.add(pack);

  const bedroll = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.56, 8), bandMat);
  bedroll.rotation.z = Math.PI / 2;
  bedroll.position.set(0, 1.28, -0.38);
  bedroll.castShadow = true;
  body.add(bedroll);

  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 0.06), scarfMat);
  buckle.position.set(0, 0.96, -0.56);
  body.add(buckle);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 10), skinMat);
  head.position.y = 1.56;
  head.castShadow = true;
  body.add(head);

  const leftEye = new THREE.Mesh(new THREE.SphereGeometry(0.068, 8, 8), eyeMat);
  leftEye.position.set(-0.14, 1.57, 0.37);
  body.add(leftEye);
  const rightEye = leftEye.clone();
  rightEye.position.x = 0.14;
  body.add(rightEye);

  const leftCheek = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 8), cheekMat);
  leftCheek.scale.set(1.1, 0.65, 0.5);
  leftCheek.position.set(-0.24, 1.46, 0.34);
  body.add(leftCheek);
  const rightCheek = leftCheek.clone();
  rightCheek.position.x = 0.24;
  body.add(rightCheek);

  const smile = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.022, 6, 10, Math.PI), eyeMat);
  smile.rotation.x = Math.PI;
  smile.position.set(0, 1.46, 0.38);
  body.add(smile);

  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.6, 0.09, 14), hatMat);
  brim.position.y = 1.84;
  brim.castShadow = true;
  body.add(brim);

  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(0.44, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2),
    hatMat,
  );
  dome.position.y = 1.86;
  dome.castShadow = true;
  body.add(dome);

  const hatBand = new THREE.Mesh(new THREE.CylinderGeometry(0.445, 0.445, 0.11, 14), bandMat);
  hatBand.position.y = 1.91;
  body.add(hatBand);

  const badge = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 8), scarfMat);
  badge.scale.set(1, 1, 0.45);
  badge.position.set(0, 1.96, 0.43);
  body.add(badge);

  const createArm = (side: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.4, 1.12, 0);
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.1, 0.42, 8), tunicMat);
    sleeve.position.y = -0.2;
    sleeve.castShadow = true;
    pivot.add(sleeve);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), skinMat);
    hand.position.y = -0.44;
    pivot.add(hand);
    return pivot;
  };
  const leftArm = createArm(-1);
  const rightArm = createArm(1);
  body.add(leftArm, rightArm);

  const createLeg = (side: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.17, 0.56, 0);
    const pant = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.11, 0.34, 8), shortsMat);
    pant.position.y = -0.17;
    pant.castShadow = true;
    pivot.add(pant);
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.19, 0.32), bootMat);
    boot.position.set(0, -0.42, 0.06);
    boot.castShadow = true;
    pivot.add(boot);
    return pivot;
  };
  const leftLeg = createLeg(-1);
  const rightLeg = createLeg(1);
  body.add(leftLeg, rightLeg);

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.5, 1.5),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.05;
  group.add(shadow);

  return { group, body, leftArm, rightArm, leftLeg, rightLeg, shadow };
}

// ---------- Cute Low-Poly Dinosaurs (T-Rex, Triceratops, Blue Raptor) ----------

export function createDinoRig(
  species: DinoSpecies,
  visionRange: number,
  visionHalfAngle: number,
  shadowTex: THREE.CanvasTexture,
  alertTex: THREE.CanvasTexture,
): DinoRig {
  const group = new THREE.Group();
  const bodyGroup = new THREE.Group();
  group.add(bodyGroup);

  const headGroup = new THREE.Group();
  const tailGroup = new THREE.Group();
  const legs: THREE.Object3D[] = [];
  const arms: THREE.Object3D[] = [];

  const eyeWhiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 });
  const pupilMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.2 });

  if (species === 'trex') {
    const mainMat = new THREE.MeshStandardMaterial({ color: 0x4ade80, roughness: 0.68, flatShading: true });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.72, flatShading: true });
    const bellyMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.75 });
    const toothMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 });

    const torso = new THREE.Mesh(new THREE.DodecahedronGeometry(1.05, 1), mainMat);
    torso.scale.set(0.95, 1.15, 1.12);
    torso.position.set(0, 1.55, 0);
    torso.castShadow = true;
    bodyGroup.add(torso);

    const belly = new THREE.Mesh(new THREE.SphereGeometry(0.76, 10, 8), bellyMat);
    belly.scale.set(0.85, 1.05, 0.75);
    belly.position.set(0, 1.42, 0.56);
    bodyGroup.add(belly);

    for (let i = 0; i < 4; i++) {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.36, 5), darkMat);
      spike.position.set(0, 2.38 - i * 0.28, -0.52 - i * 0.28);
      spike.rotation.x = -0.6;
      bodyGroup.add(spike);
    }

    headGroup.position.set(0, 2.48, 0.78);
    bodyGroup.add(headGroup);

    const skull = new THREE.Mesh(new THREE.BoxGeometry(1.38, 1.08, 1.55), mainMat);
    skull.position.set(0, 0.22, 0.4);
    skull.castShadow = true;
    headGroup.add(skull);

    const snout = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.66, 0.85), mainMat);
    snout.position.set(0, 0.04, 1.32);
    snout.castShadow = true;
    headGroup.add(snout);

    for (let i = -1; i <= 1; i++) {
      const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.2, 5), toothMat);
      tooth.rotation.x = Math.PI;
      tooth.position.set(i * 0.32, -0.32, 1.5);
      headGroup.add(tooth);
    }

    [-0.62, 0.62].forEach((side) => {
      const eyeW = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), eyeWhiteMat);
      eyeW.position.set(side, 0.44, 0.76);
      headGroup.add(eyeW);
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 8), pupilMat);
      pupil.position.set(side * 1.06, 0.44, 0.94);
      headGroup.add(pupil);
      const brow = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.1, 0.22), darkMat);
      brow.position.set(side, 0.72, 0.78);
      brow.rotation.z = side > 0 ? 0.15 : -0.15;
      headGroup.add(brow);
    });

    [-0.86, 0.86].forEach((side) => {
      const armPivot = new THREE.Group();
      armPivot.position.set(side, 1.82, 0.78);
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.11, 0.56, 7), mainMat);
      arm.rotation.x = Math.PI / 2.6;
      arm.position.set(0, -0.14, 0.22);
      armPivot.add(arm);
      bodyGroup.add(armPivot);
      arms.push(armPivot);
    });

    tailGroup.position.set(0, 1.25, -0.95);
    bodyGroup.add(tailGroup);
    const tail1 = new THREE.Mesh(new THREE.ConeGeometry(0.56, 1.8, 7), mainMat);
    tail1.rotation.x = -Math.PI / 2 + 0.18;
    tail1.position.set(0, -0.05, -0.82);
    tail1.castShadow = true;
    tailGroup.add(tail1);

    [-0.58, 0.58].forEach((side) => {
      const legPivot = new THREE.Group();
      legPivot.position.set(side, 0.86, -0.05);
      const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.25, 0.72, 8), darkMat);
      thigh.position.y = -0.35;
      thigh.castShadow = true;
      legPivot.add(thigh);
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.26, 0.82), mainMat);
      foot.position.set(0, -0.74, 0.2);
      foot.castShadow = true;
      legPivot.add(foot);
      bodyGroup.add(legPivot);
      legs.push(legPivot);
    });
  } else if (species === 'triceratops') {
    const mainMat = new THREE.MeshStandardMaterial({ color: 0xfb923c, roughness: 0.65, flatShading: true });
    const frillMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.68, flatShading: true });
    const hornMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.45 });
    const spotMat = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.75 });

    const torso = new THREE.Mesh(new THREE.DodecahedronGeometry(1.08, 1), mainMat);
    torso.scale.set(0.95, 0.88, 1.35);
    torso.position.set(0, 1.25, 0);
    torso.castShadow = true;
    bodyGroup.add(torso);

    const spot1 = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 8), spotMat);
    spot1.position.set(0.45, 1.88, -0.15);
    bodyGroup.add(spot1);
    const spot2 = spot1.clone();
    spot2.position.set(-0.42, 1.82, 0.35);
    bodyGroup.add(spot2);

    headGroup.position.set(0, 1.5, 1.25);
    bodyGroup.add(headGroup);

    const frill = new THREE.Mesh(new THREE.CylinderGeometry(1.12, 0.86, 0.28, 10), frillMat);
    frill.rotation.x = Math.PI / 2 - 0.28;
    frill.position.set(0, 0.35, -0.12);
    frill.castShadow = true;
    headGroup.add(frill);

    const skull = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.86, 1.12), mainMat);
    skull.position.set(0, 0, 0.36);
    skull.castShadow = true;
    headGroup.add(skull);

    [-0.36, 0.36].forEach((side) => {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.72, 7), hornMat);
      horn.rotation.x = Math.PI / 2 - 0.35;
      horn.position.set(side, 0.48, 0.72);
      headGroup.add(horn);
    });
    const noseHorn = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.42, 7), hornMat);
    noseHorn.rotation.x = Math.PI / 2 - 0.55;
    noseHorn.position.set(0, 0.22, 0.96);
    headGroup.add(noseHorn);

    [-0.56, 0.56].forEach((side) => {
      const eyeW = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), eyeWhiteMat);
      eyeW.position.set(side, 0.16, 0.56);
      headGroup.add(eyeW);
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), pupilMat);
      pupil.position.set(side * 1.07, 0.16, 0.7);
      headGroup.add(pupil);
    });

    tailGroup.position.set(0, 1.08, -1.25);
    bodyGroup.add(tailGroup);
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.15, 7), mainMat);
    tail.rotation.x = -Math.PI / 2 + 0.12;
    tail.position.set(0, 0, -0.52);
    tailGroup.add(tail);

    [
      [-0.62, 0.65],
      [0.62, 0.65],
      [-0.62, -0.68],
      [0.62, -0.68],
    ].forEach(([lx, lz]) => {
      const legPivot = new THREE.Group();
      legPivot.position.set(lx, 0.8, lz);
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.8, 8), spotMat);
      leg.position.y = -0.38;
      leg.castShadow = true;
      legPivot.add(leg);
      bodyGroup.add(legPivot);
      legs.push(legPivot);
    });
  } else {
    // Cute Small Blue Velociraptor (agile, feathery crest, friendly big eyes!)
    const mainMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.6, flatShading: true });
    const stripeMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.65, flatShading: true });
    const crestMat = new THREE.MeshStandardMaterial({ color: 0xfde047, roughness: 0.5 });

    const torso = new THREE.Mesh(new THREE.DodecahedronGeometry(0.76, 1), mainMat);
    torso.scale.set(0.84, 0.85, 1.42);
    torso.position.set(0, 1.18, 0);
    torso.castShadow = true;
    bodyGroup.add(torso);

    // Cute yellow neck-to-head feather crest
    headGroup.position.set(0, 1.68, 0.92);
    bodyGroup.add(headGroup);

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.34, 0.68, 7), mainMat);
    neck.rotation.x = 0.35;
    neck.position.set(0, -0.25, -0.18);
    headGroup.add(neck);

    const skull = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.62, 1.24), mainMat);
    skull.position.set(0, 0.14, 0.24);
    skull.castShadow = true;
    headGroup.add(skull);

    // Playful yellow feather mohawk crest
    for (let i = 0; i < 3; i++) {
      const feather = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.45, 5), crestMat);
      feather.rotation.x = -0.65 - i * 0.18;
      feather.position.set(0, 0.54 - i * 0.08, -0.05 - i * 0.24);
      headGroup.add(feather);
    }

    [-0.36, 0.36].forEach((side) => {
      const eyeW = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), eyeWhiteMat);
      eyeW.position.set(side, 0.22, 0.42);
      headGroup.add(eyeW);
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), pupilMat);
      pupil.position.set(side * 1.07, 0.22, 0.56);
      headGroup.add(pupil);
    });

    [-0.56, 0.56].forEach((side) => {
      const armPivot = new THREE.Group();
      armPivot.position.set(side, 1.28, 0.55);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.52), stripeMat);
      arm.position.set(0, -0.08, 0.22);
      armPivot.add(arm);
      bodyGroup.add(armPivot);
      arms.push(armPivot);
    });

    tailGroup.position.set(0, 1.15, -0.88);
    bodyGroup.add(tailGroup);
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.32, 2.05, 6), mainMat);
    tail.rotation.x = -Math.PI / 2 + 0.08;
    tail.position.set(0, 0, -0.95);
    tail.castShadow = true;
    tailGroup.add(tail);

    const tip = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24, 0), crestMat);
    tip.scale.set(1.2, 0.55, 1.6);
    tip.position.set(0, 0.08, -1.85);
    tailGroup.add(tip);

    [-0.4, 0.4].forEach((side) => {
      const legPivot = new THREE.Group();
      legPivot.position.set(side, 0.88, -0.1);
      const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.14, 0.8, 7), stripeMat);
      thigh.position.y = -0.38;
      thigh.castShadow = true;
      legPivot.add(thigh);
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 0.56), mainMat);
      foot.position.set(0, -0.78, 0.14);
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
    opacity: 0.34,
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
    new THREE.PlaneGeometry(species === 'raptor' ? 2.4 : 3.2, species === 'raptor' ? 2.4 : 3.2),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.05;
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

// ---------- Tall Hiding Bush Rig ----------

export function createBushRig(def: BushDef): BushRig {
  const group = new THREE.Group();
  const y = groundHeightAt(def.x, def.z);
  group.position.set(def.x, y, def.z);

  const foliage = new THREE.Group();
  group.add(foliage);

  const leafDark = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.85, flatShading: true });
  const leafBright = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.78, flatShading: true });
  const berryMat = new THREE.MeshStandardMaterial({ color: 0xf43f5e, roughness: 0.45 });

  // Soft translucent leafy dome around perimeter so the player can see themselves tucked inside!
  const puffs = [
    { x: 0, y: 0.85, z: 0, r: 1.05, m: leafBright },
    { x: -0.92, y: 0.68, z: 0.48, r: 0.82, m: leafDark },
    { x: 0.92, y: 0.68, z: 0.42, r: 0.84, m: leafDark },
    { x: 0.05, y: 0.7, z: -0.92, r: 0.86, m: leafBright },
    { x: -0.68, y: 0.6, z: -0.65, r: 0.76, m: leafDark },
    { x: 0.68, y: 0.6, z: -0.62, r: 0.74, m: leafBright },
  ];
  puffs.forEach((p) => {
    const mesh = new THREE.Mesh(new THREE.DodecahedronGeometry(p.r, 0), p.m);
    mesh.position.set(p.x, p.y, p.z);
    mesh.castShadow = true;
    foliage.add(mesh);
  });

  // Tiny cheerful red berries signaling "soft hiding bush"
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.4;
    const berry = new THREE.Mesh(new THREE.SphereGeometry(0.14, 6, 6), berryMat);
    berry.position.set(Math.cos(a) * 1.15, 0.92 + (i % 2) * 0.25, Math.sin(a) * 1.15);
    foliage.add(berry);
  }

  return { group, foliage, x: def.x, z: def.z, radius: def.radius, rustleTimer: 0 };
}

// ---------- Mud & Dry Twig Patch (Noisy Trap when Sprinting!) ----------

export function createTwigPatchRig(def: TwigPatchDef): TwigPatchRig {
  const group = new THREE.Group();
  const y = groundHeightAt(def.x, def.z);
  group.position.set(def.x, y, def.z);

  const mudMat = new THREE.MeshStandardMaterial({
    color: 0x7c4a21,
    roughness: 0.95,
    flatShading: true,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const mud = new THREE.Mesh(new THREE.CylinderGeometry(def.radius * 0.92, def.radius, 0.08, 12), mudMat);
  mud.position.y = 0.04;
  mud.receiveShadow = true;
  group.add(mud);

  // Scattered crossed dry twigs
  const twigMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.9 });
  for (let i = 0; i < 6; i++) {
    const twig = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.04, 1.35, 5), twigMat);
    twig.rotation.z = Math.PI / 2;
    twig.rotation.y = (i / 6) * Math.PI + 0.3;
    const a = (i / 6) * Math.PI * 2;
    twig.position.set(Math.cos(a) * 0.55, 0.1, Math.sin(a) * 0.55);
    group.add(twig);
  }

  // Expanding sound ripple ring (flashes amber when snapped!)
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xfb923c,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.8, 1.15, 24), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.15;
  group.add(ring);

  return { group, ring, ringMat, x: def.x, z: def.z, radius: def.radius, rippleTimer: 0 };
}

// ---------- Makhroj Stone Gate (Level 3 Finale Quiz!) ----------

export function createMakhrojGateRig(
  def: MakhrojGateDef,
  maxAnisotropy: number,
): MakhrojGateRig {
  const group = new THREE.Group();
  const y = groundHeightAt(def.x, def.z);
  group.position.set(def.x, y, def.z);

  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.88, flatShading: true });
  const accentMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(def.accentHex),
    roughness: 0.45,
  });

  // Two chunky stone pillars
  [-2.05, 2.05].forEach((side) => {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.85, 4.1, 0.85), stoneMat);
    pillar.position.set(side, 2.0, 0);
    pillar.castShadow = true;
    pillar.receiveShadow = true;
    group.add(pillar);

    const cap = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.36, 1.08), accentMat);
    cap.position.set(side, 4.15, 0);
    group.add(cap);
  });

  // Top stone lintel
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.82, 1.05), stoneMat);
  lintel.position.set(0, 4.48, 0);
  lintel.castShadow = true;
  group.add(lintel);

  // Crisp sign board with Makhroj name (`BIBIR`, `LIDAH`, `TENGGOROKAN`)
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

  // Glowing shimmering portal curtain inside arch
  const portalMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(def.accentHex),
    transparent: true,
    opacity: 0.38,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const portal = new THREE.Mesh(new THREE.PlaneGeometry(3.3, 3.85), portalMat);
  portal.position.set(0, 1.95, 0);
  group.add(portal);

  return { def, group, portal, portalMat, signBoard, shakeTimer: 0 };
}

// ---------- Glowing Hijaiyah Coin / Block ----------

export function createLetterCoin(
  letter: StageLetterInfo,
  position: { x: number; z: number },
  maxAnisotropy: number,
  isDecoy = false,
  platformTopY?: number,
): LetterCoinRig {
  const group = new THREE.Group();
  const supportY =
    platformTopY !== undefined ? platformTopY : groundHeightAt(position.x, position.z);
  const baseY = supportY + 1.55;
  group.position.set(position.x, baseY, position.z);

  const coin = new THREE.Group();
  group.add(coin);

  const rimMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(isDecoy ? '#f59e0b' : letter.base.accentHex),
    roughness: 0.35,
    metalness: 0.35,
  });
  const faceTex = createLetterFaceTexture(letter, maxAnisotropy, isDecoy);
  const faceMat = new THREE.MeshStandardMaterial({
    map: faceTex,
    roughness: 0.28,
    metalness: 0.08,
    emissive: new THREE.Color('#fff4c4'),
    emissiveIntensity: 0.14,
  });

  const rim = new THREE.Mesh(new THREE.CylinderGeometry(1.14, 1.14, 0.32, 24), rimMat);
  rim.rotation.x = Math.PI / 2;
  rim.castShadow = true;
  coin.add(rim);

  const faceGeo = new THREE.CircleGeometry(1.02, 24);
  const frontFace = new THREE.Mesh(faceGeo, faceMat);
  frontFace.position.z = 0.168;
  coin.add(frontFace);

  const backFace = new THREE.Mesh(faceGeo, faceMat);
  backFace.position.z = -0.168;
  backFace.rotation.y = Math.PI;
  coin.add(backFace);

  const haloMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(isDecoy ? '#f59e0b' : letter.base.accentHex),
    transparent: true,
    opacity: 0.42,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const haloRing = new THREE.Mesh(new THREE.RingGeometry(0.95, 1.38, 24), haloMat);
  haloRing.rotation.x = -Math.PI / 2;
  haloRing.position.y = -1.42;
  group.add(haloRing);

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

  return { group, coin, haloRing, haloMat, beacon, beaconMat, baseY };
}

// ---------- Safe Zone Sanctuary ----------

export function createSafeZoneRig(def: SafeZoneDef, shieldTex: THREE.CanvasTexture): SafeZoneRig {
  const group = new THREE.Group();
  const y = groundHeightAt(def.x, def.z);
  group.position.set(def.x, y, def.z);

  const glowMat = new THREE.MeshBasicMaterial({
    color: 0x34d399,
    transparent: true,
    opacity: 0.36,
    side: THREE.DoubleSide,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const glowDisc = new THREE.Mesh(new THREE.CircleGeometry(def.radius, 28), glowMat);
  glowDisc.rotation.x = -Math.PI / 2;
  glowDisc.position.y = 0.09;
  group.add(glowDisc);

  const starRing = new THREE.Mesh(
    new THREE.RingGeometry(def.radius - 0.26, def.radius + 0.08, 28),
    new THREE.MeshBasicMaterial({
      color: 0x10b981,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  starRing.rotation.x = -Math.PI / 2;
  starRing.position.y = 0.11;
  group.add(starRing);

  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.9, flatShading: true });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.72, flatShading: true });

  [-1.9, 1.9].forEach((side) => {
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 2.35, 7), stoneMat);
    pillar.position.set(side, 1.15, -def.radius + 0.55);
    pillar.castShadow = true;
    group.add(pillar);
  });

  const arch = new THREE.Mesh(new THREE.TorusGeometry(1.9, 0.34, 7, 14, Math.PI), leafMat);
  arch.position.set(0, 2.25, -def.radius + 0.55);
  arch.castShadow = true;
  group.add(arch);

  const shieldSprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: shieldTex, transparent: true }),
  );
  shieldSprite.position.set(0, 4.75, -def.radius + 0.55);
  shieldSprite.scale.set(1.55, 1.55, 1);
  group.add(shieldSprite);

  return { group, starRing, glowDisc, glowMat, shieldSprite };
}

// ---------- Prehistoric Island World Builder ----------

export interface WorldHandles {
  worldGroup: THREE.Group;
  clouds: THREE.Group[];
  waterMesh: THREE.Mesh;
  grassMat: THREE.MeshStandardMaterial;
}

export function buildIslandWorld(grassHex: number): WorldHandles {
  const worldGroup = new THREE.Group();

  const segs = 72;
  const planeSize = ISLAND_RADIUS * 2.22;
  const terrainGeo = new THREE.PlaneGeometry(planeSize, planeSize, segs, segs);
  terrainGeo.rotateX(-Math.PI / 2);

  const posAttr = terrainGeo.attributes.position;
  const colors = new Float32Array(posAttr.count * 3);
  const cGrass = new THREE.Color(grassHex);
  const cLush = new THREE.Color(0x4cb549);
  const cHill = new THREE.Color(0x86d964);
  const cRockSlope = new THREE.Color(0xa3b18a);
  const cSand = new THREE.Color(0xf6df9b);
  const cBank = new THREE.Color(0xe6c87a);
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
    } else if (z >= -19.5 && rDist < RIVER_HALF_WIDTH + 0.95) {
      const t = Math.min(1, Math.max(0, 1 - (rDist - RIVER_HALF_WIDTH * 0.4) / 1.45));
      tmpColor.lerpColors(cGrass, cBank, t);
    } else if (y > 2.2) {
      const t = Math.min(1, (y - 2.2) / 2.6);
      tmpColor.lerpColors(cRockSlope, cHill, t);
    } else if (y > 0.65) {
      const t = Math.min(1, (y - 0.65) / 1.6);
      tmpColor.lerpColors(cGrass, cRockSlope, t * 0.55);
    } else {
      const patch = 0.5 + 0.5 * Math.sin(x * 0.22) * Math.cos(z * 0.22);
      tmpColor.lerpColors(cGrass, cLush, patch * 0.45);
    }
    colors[i * 3] = tmpColor.r;
    colors[i * 3 + 1] = tmpColor.g;
    colors[i * 3 + 2] = tmpColor.b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();

  const grassTex = createGrassTexture('#ffffff');
  grassTex.repeat.set(14, 14);
  const grassMat = new THREE.MeshStandardMaterial({
    map: grassTex,
    vertexColors: true,
    roughness: 0.9,
    metalness: 0.0,
    flatShading: true,
  });
  const terrain = new THREE.Mesh(terrainGeo, grassMat);
  terrain.receiveShadow = true;
  worldGroup.add(terrain);

  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x22d3ee,
    roughness: 0.22,
    metalness: 0.12,
    transparent: true,
    opacity: 0.84,
  });
  const waterMesh = new THREE.Mesh(new THREE.CircleGeometry(240, 56), waterMat);
  waterMesh.rotation.x = -Math.PI / 2;
  waterMesh.position.y = -0.22;
  waterMesh.receiveShadow = true;
  worldGroup.add(waterMesh);

  const woodMat = new THREE.MeshStandardMaterial({ color: 0xb47138, roughness: 0.86 });
  const postMat = new THREE.MeshStandardMaterial({ color: 0x7c4a1d, roughness: 0.9 });
  const ropeMat = new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.8 });

  BRIDGE_ZS.forEach((bz) => {
    const bx = riverCenterX(bz);
    const bridge = new THREE.Group();
    bridge.position.set(bx, 0.22, bz);

    const plankCount = 9;
    const totalW = (RIVER_HALF_WIDTH + 1.8) * 2;
    const step = totalW / plankCount;
    for (let i = 0; i < plankCount; i++) {
      const px = -totalW / 2 + (i + 0.5) * step;
      const archY = Math.sin((i / (plankCount - 1)) * Math.PI) * 0.22;
      const plank = new THREE.Mesh(
        new THREE.BoxGeometry(step * 0.88, 0.18, BRIDGE_HALF_LENGTH * 1.92),
        woodMat,
      );
      plank.position.set(px, archY, 0);
      plank.castShadow = true;
      plank.receiveShadow = true;
      bridge.add(plank);
    }

    [-BRIDGE_HALF_LENGTH * 0.92, BRIDGE_HALF_LENGTH * 0.92].forEach((pz) => {
      [-totalW / 2 + 0.35, 0, totalW / 2 - 0.35].forEach((px) => {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 1.05, 7), postMat);
        post.position.set(px, 0.52, pz);
        post.castShadow = true;
        bridge.add(post);
      });
      const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, totalW - 0.6, 6), ropeMat);
      rail.rotation.z = Math.PI / 2;
      rail.position.set(0, 0.92, pz);
      bridge.add(rail);
    });

    worldGroup.add(bridge);
  });

  const rockMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.9, flatShading: true });
  const mossMat = new THREE.MeshStandardMaterial({ color: 0x4ade80, roughness: 0.82, flatShading: true });
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0xa16207, roughness: 0.88, flatShading: true });
  const frondMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.68, flatShading: true });
  const coconutMat = new THREE.MeshStandardMaterial({ color: 0x713f12, roughness: 0.78 });

  ISLAND_OBSTACLES.forEach((obs) => {
    const gy = groundHeightAt(obs.x, obs.z);
    const group = new THREE.Group();
    group.position.set(obs.x, gy, obs.z);
    if (obs.rotation) group.rotation.y = obs.rotation;

    if (obs.kind === 'boulder') {
      const main = new THREE.Mesh(new THREE.DodecahedronGeometry(obs.radius * 0.95, 0), rockMat);
      main.scale.set(1.06, obs.height / (obs.radius * 1.65), 0.96);
      main.position.y = obs.height * 0.4;
      main.castShadow = true;
      main.receiveShadow = true;
      group.add(main);

      const sub = new THREE.Mesh(new THREE.DodecahedronGeometry(obs.radius * 0.48, 0), rockMat);
      sub.position.set(obs.radius * 0.68, obs.radius * 0.25, obs.radius * 0.32);
      sub.castShadow = true;
      group.add(sub);

      const moss = new THREE.Mesh(new THREE.CylinderGeometry(obs.radius * 0.56, obs.radius * 0.72, 0.22, 7), mossMat);
      moss.position.y = obs.height * 0.82;
      group.add(moss);
    } else if (obs.kind === 'palm') {
      const segsT = 5;
      for (let i = 0; i < segsT; i++) {
        const t = i / segsT;
        const rBot = 0.42 - t * 0.14;
        const rTop = 0.36 - t * 0.12;
        const seg = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, obs.height / segsT + 0.12, 7), trunkMat);
        seg.position.set(Math.sin(t * 1.1) * 0.38, i * (obs.height / segsT) + obs.height / (segsT * 2), 0);
        seg.rotation.z = -t * 0.18;
        seg.castShadow = true;
        group.add(seg);
      }
      const crown = new THREE.Group();
      crown.position.set(Math.sin(1.1) * 0.45, obs.height, 0);
      for (let f = 0; f < 6; f++) {
        const angle = (f / 6) * Math.PI * 2;
        const frond = new THREE.Mesh(new THREE.ConeGeometry(0.62, 2.9, 5), frondMat);
        frond.scale.set(0.6, 1, 0.28);
        frond.rotation.z = -Math.PI / 2 - 0.36;
        frond.rotation.y = angle;
        frond.position.set(Math.cos(angle) * 1.25, -0.15, -Math.sin(angle) * 1.25);
        frond.castShadow = true;
        crown.add(frond);
      }
      for (let c = 0; c < 3; c++) {
        const a = (c / 3) * Math.PI * 2;
        const nut = new THREE.Mesh(new THREE.SphereGeometry(0.2, 7, 6), coconutMat);
        nut.position.set(Math.cos(a) * 0.26, -0.25, Math.sin(a) * 0.26);
        crown.add(nut);
      }
      group.add(crown);
    } else if (obs.kind === 'stump') {
      const stump = new THREE.Mesh(new THREE.CylinderGeometry(obs.radius * 0.85, obs.radius, obs.height, 8), trunkMat);
      stump.position.y = obs.height / 2;
      stump.castShadow = true;
      group.add(stump);
      const top = new THREE.Mesh(
        new THREE.CircleGeometry(obs.radius * 0.78, 8),
        new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.8 }),
      );
      top.rotation.x = -Math.PI / 2;
      top.position.y = obs.height + 0.01;
      group.add(top);
    } else if (obs.kind === 'fernCluster') {
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.85, 4), frondMat);
        leaf.scale.set(0.75, 1, 0.26);
        leaf.position.set(Math.cos(a) * 0.45, 0.7, Math.sin(a) * 0.45);
        leaf.rotation.z = -Math.cos(a) * 0.65;
        leaf.rotation.x = Math.sin(a) * 0.65;
        leaf.castShadow = true;
        group.add(leaf);
      }
    }

    worldGroup.add(group);
  });

  // ---------- 3 Enterable Open-Arch Glowing Caves (Goa-Goa) ----------
  const caveWallMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.92, flatShading: true });
  const caveDarkMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.95, flatShading: true });
  const caveFloorMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.9, flatShading: true });

  CAVE_DEFS.forEach((cave) => {
    const gy = groundHeightAt(cave.x, cave.z);
    const cg = new THREE.Group();
    cg.position.set(cave.x, gy, cave.z);

    // Cozy stony floor disc inside cave
    const floor = new THREE.Mesh(
      new THREE.CylinderGeometry(cave.innerRadius + 0.8, cave.innerRadius + 1.2, 0.16, 14),
      caveFloorMat,
    );
    floor.position.y = 0.06;
    floor.receiveShadow = true;
    cg.add(floor);

    // Curved boulder wall ring leaving a wide open entrance mouth so camera & player enter freely!
    const segCount = 12;
    const rCenter = cave.innerRadius + cave.wallThickness * 0.52;
    for (let i = 0; i < segCount; i++) {
      const a = (i / segCount) * Math.PI * 2;
      let diff = a - cave.entranceAngle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      if (Math.abs(diff) < 0.8) continue;

      const isEdge = Math.abs(diff) < 1.15;
      const segH = isEdge ? cave.height * 0.72 : cave.height * (0.85 + (i % 3) * 0.12);
      const pillar = new THREE.Mesh(
        new THREE.DodecahedronGeometry(isEdge ? 1.85 : 2.15, 0),
        i % 2 === 0 ? caveWallMat : caveDarkMat,
      );
      pillar.scale.set(1.0, segH / 3.2, 1.0);
      pillar.position.set(Math.sin(a) * rCenter, segH * 0.45, Math.cos(a) * rCenter);
      pillar.rotation.y = a;
      pillar.castShadow = true;
      pillar.receiveShadow = true;
      cg.add(pillar);

      // Mossy cap on top of cave walls
      const moss = new THREE.Mesh(new THREE.DodecahedronGeometry(1.15, 0), mossMat);
      moss.scale.set(1.2, 0.45, 1.1);
      moss.position.set(Math.sin(a) * rCenter, segH * 0.88, Math.cos(a) * rCenter);
      cg.add(moss);
    }

    // Tall rock lintel arch right above the entrance (high enough that 3rd-person camera sees cleanly inside!)
    const archX = Math.sin(cave.entranceAngle) * rCenter;
    const archZ = Math.cos(cave.entranceAngle) * rCenter;
    const archGroup = new THREE.Group();
    archGroup.position.set(archX, cave.height - 0.55, archZ);
    archGroup.rotation.y = cave.entranceAngle;
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(5.6, 1.45, 2.2), caveWallMat);
    lintel.castShadow = true;
    archGroup.add(lintel);
    const lintelMoss = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.45, 2.3), mossMat);
    lintelMoss.position.y = 0.82;
    archGroup.add(lintelMoss);
    cg.add(archGroup);

    // Friendly glowing crystal clusters inside & at entrance so caves feel magical, never scary!
    const crystalMat = new THREE.MeshStandardMaterial({
      color: cave.crystalHex,
      emissive: cave.crystalHex,
      emissiveIntensity: 0.65,
      roughness: 0.25,
      metalness: 0.15,
    });
    for (let k = 0; k < 5; k++) {
      const ca = cave.entranceAngle + Math.PI + (k - 2) * 0.65;
      const cr = cave.innerRadius - 0.65;
      const crystal = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.4 + (k % 2) * 0.65, 5), crystalMat);
      crystal.position.set(Math.sin(ca) * cr, 0.72, Math.cos(ca) * cr);
      crystal.rotation.z = (k - 2) * 0.14;
      crystal.rotation.x = Math.cos(ca) * 0.18;
      cg.add(crystal);
    }

    // Two entrance lantern crystals welcoming the explorer
    [-2.5, 2.5].forEach((side) => {
      const perp = cave.entranceAngle + Math.PI / 2;
      const lx = archX + Math.sin(perp) * side;
      const lz = archZ + Math.cos(perp) * side;
      const c = new THREE.Mesh(new THREE.OctahedronGeometry(0.48, 0), crystalMat);
      c.position.set(lx, 1.45, lz);
      cg.add(c);
    });

    worldGroup.add(cg);
  });

  // ---------- 2 Giant Climbable Canopy Trees ----------
  const barkMat = new THREE.MeshStandardMaterial({ color: 0x7c4a1d, roughness: 0.9, flatShading: true });
  const canopyDark = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.78, flatShading: true });
  const canopyLight = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.74, flatShading: true });

  GIANT_TREES.forEach((tree) => {
    const gy = groundHeightAt(tree.x, tree.z);
    const tg = new THREE.Group();
    tg.position.set(tree.x, gy, tree.z);

    // Wide sturdy trunk
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(tree.trunkRadius * 0.85, tree.trunkRadius * 1.25, tree.deckHeight + 0.5, 9),
      barkMat,
    );
    trunk.position.y = (tree.deckHeight + 0.5) / 2;
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    tg.add(trunk);

    // Flared roots around base
    for (let r = 0; r < 5; r++) {
      const a = (r / 5) * Math.PI * 2;
      const root = new THREE.Mesh(new THREE.ConeGeometry(0.55, 2.1, 5), barkMat);
      root.position.set(Math.cos(a) * tree.trunkRadius * 1.15, 0.55, Math.sin(a) * tree.trunkRadius * 1.15);
      root.rotation.z = -Math.cos(a) * 0.75;
      root.rotation.x = Math.sin(a) * 0.75;
      tg.add(root);
    }

    // Lush framing foliage puffs ABOVE/AROUND deck so the player standing on top stays clearly visible!
    const puffRing = [
      { a: 0.3, r: 3.3, y: tree.deckHeight + 0.35, s: 1.5 },
      { a: 1.6, r: 3.5, y: tree.deckHeight + 0.1, s: 1.45 },
      { a: 2.9, r: 3.4, y: tree.deckHeight + 0.4, s: 1.6 },
      { a: 4.1, r: 3.2, y: tree.deckHeight + 0.25, s: 1.4 },
      { a: 5.3, r: 3.4, y: tree.deckHeight + 0.15, s: 1.55 },
    ];
    puffRing.forEach((pf, idx) => {
      const puff = new THREE.Mesh(
        new THREE.DodecahedronGeometry(pf.s, 0),
        idx % 2 === 0 ? canopyLight : canopyDark,
      );
      puff.scale.set(1.15, 0.72, 1.15);
      puff.position.set(Math.cos(pf.a) * pf.r, pf.y, Math.sin(pf.a) * pf.r);
      puff.castShadow = true;
      tg.add(puff);
    });

    worldGroup.add(tg);
  });

  // ---------- Jumpable 3D Platforms (Spiral Tree Pads, Parkour Pillars, Summit Pedestals) ----------
  const platWoodMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.72, flatShading: true });
  const platLeafMat = new THREE.MeshStandardMaterial({ color: 0x4ade80, roughness: 0.65, flatShading: true });
  const platStoneMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.85, flatShading: true });
  const pedestalGoldMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xd97706,
    emissiveIntensity: 0.16,
    roughness: 0.35,
    metalness: 0.25,
  });

  PLATFORM_DEFS.forEach((p) => {
    const pg = new THREE.Group();
    const gy = groundHeightAt(p.x, p.z);
    pg.position.set(p.x, 0, p.z);

    if (p.kind === 'stone' || p.kind === 'pedestal') {
      const pillarH = Math.max(0.6, p.topY - gy + 0.3);
      const pillar = new THREE.Mesh(
        new THREE.CylinderGeometry(p.radius * 0.94, p.radius * 1.06, pillarH, 8),
        platStoneMat,
      );
      pillar.position.y = p.topY - pillarH / 2;
      pillar.castShadow = true;
      pillar.receiveShadow = true;
      pg.add(pillar);

      const cap = new THREE.Mesh(
        new THREE.CylinderGeometry(p.radius, p.radius * 0.96, 0.28, 10),
        p.kind === 'pedestal' ? pedestalGoldMat : mossMat,
      );
      cap.position.y = p.topY - 0.14;
      cap.receiveShadow = true;
      pg.add(cap);
    } else {
      // Treehouse wooden/leaf jump pad anchored into trunk!
      const mat = p.kind === 'wood' ? platWoodMat : platLeafMat;
      const pad = new THREE.Mesh(
        new THREE.CylinderGeometry(p.radius, p.radius * 0.88, p.thickness, 10),
        mat,
      );
      pad.position.y = p.topY - p.thickness / 2;
      pad.castShadow = true;
      pad.receiveShadow = true;
      pg.add(pad);

      // Subtle rim ring so kids instantly recognize jumpable stepping pads!
      const trim = new THREE.Mesh(
        new THREE.TorusGeometry(p.radius * 0.92, 0.08, 6, 16),
        new THREE.MeshStandardMaterial({
          color: p.kind === 'wood' ? 0xfef08a : 0xffffff,
          roughness: 0.45,
        }),
      );
      trim.rotation.x = Math.PI / 2;
      trim.position.y = p.topY - 0.02;
      pg.add(trim);
    }

    worldGroup.add(pg);
  });

  // Cheerful scattered wildflowers across the expanded meadows
  const flowerColors = [0xfef08a, 0xf9a8d4, 0xfdba74, 0xffffff, 0xc4b5fd];
  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * Math.PI * 2 + 0.1;
    const r = PLAYABLE_RADIUS - 1.5 - (i % 6) * 5.2;
    const fx = Math.cos(a) * r;
    const fz = Math.sin(a) * r;
    if (fz >= -19.5 && Math.abs(fx - riverCenterX(fz)) < RIVER_HALF_WIDTH + 1.4) continue;
    const fy = groundHeightAt(fx, fz);
    const petal = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.28, 0),
      new THREE.MeshStandardMaterial({
        color: flowerColors[i % flowerColors.length],
        roughness: 0.65,
      }),
    );
    petal.position.set(fx, fy + 0.2, fz);
    worldGroup.add(petal);
  }

  // Distant scenic islets around the bigger ocean horizon
  const isletMat = new THREE.MeshStandardMaterial({ color: 0x67b878, roughness: 0.9, flatShading: true });
  const peakMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.92, flatShading: true });
  [
    { x: -82, z: -72, s: 1.9 },
    { x: 78, z: -80, s: 2.2 },
    { x: -88, z: 48, s: 1.5 },
    { x: 90, z: 40, s: 1.7 },
    { x: 0, z: -96, s: 2.4 },
    { x: 18, z: 92, s: 1.6 },
  ].forEach((m) => {
    const islet = new THREE.Group();
    islet.position.set(m.x, -1.2, m.z);
    const base = new THREE.Mesh(new THREE.ConeGeometry(13 * m.s, 7 * m.s, 8), isletMat);
    base.position.y = 2.5 * m.s;
    islet.add(base);
    const peak = new THREE.Mesh(new THREE.ConeGeometry(6.2 * m.s, 12 * m.s, 7), peakMat);
    peak.position.y = 7 * m.s;
    islet.add(peak);
    worldGroup.add(islet);
  });

  const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95 });
  const clouds: THREE.Group[] = [];
  for (let i = 0; i < 14; i++) {
    const cg = new THREE.Group();
    const puffs = 3 + (i % 2);
    for (let p = 0; p < puffs; p++) {
      const s = p === 1 ? 2.45 : 1.65;
      const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 1), cloudMat);
      puff.scale.set(1.2, 0.72, 0.95);
      puff.position.set((p - 1) * 2.1, p === 1 ? 0.48 : 0, (p % 2) * 0.5);
      cg.add(puff);
    }
    cg.position.set(-85 + ((i * 17) % 170), 21 + (i % 3) * 4.2, -68 + ((i * 29) % 136));
    worldGroup.add(cg);
    clouds.push(cg);
  }

  return { worldGroup, clouds, waterMesh, grassMat };
}
