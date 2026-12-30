import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { SoundEngine } from './audio';
import { buildStageQuiz, QuizQuestion, StageLetterInfo } from './hijaiyahData';
import {
  BRIDGE_ZS,
  BUSH_SPOTS,
  CAVE_DEFS,
  CAVE_WALL_COLLIDERS,
  DynamicStageData,
  generateStageData,
  getSupportSurfaceY,
  GIANT_TREES,
  groundHeightAt,
  HIDDEN_COIN_SPOTS,
  isInRiver,
  isInsideCave,
  ISLAND_OBSTACLES,
  isLevelUnlocked,
  isStageUnlocked,
  LEVEL_METAS,
  loadProgress,
  PLATFORM_DEFS,
  PLAYABLE_RADIUS,
  riverCenterX,
  SavedProgress,
  saveProgress,
  TWIG_PATCHES,
} from './levels';
import {
  buildIslandWorld,
  BushRig,
  createAlertTexture,
  createBushRig,
  createContactShadowTexture,
  createDinoRig,
  createLetterCoin,
  createPlayerRig,
  createSafeZoneRig,
  createShieldBadgeTexture,
  createTwigPatchRig,
  DinoRig,
  LetterCoinRig,
  PlayerRig,
  SafeZoneRig,
  TwigPatchRig,
  WorldHandles,
} from './models';
import { createPbrLibrary, PbrLibrary } from './pbrTextures';
import {
  createAmbientGpuParticles,
  createSkyDomeMesh,
  createVolumetricCloudDome,
  createWorldShaderUniforms,
  GpuParticlesHandle,
  WorldShaderUniforms,
} from './shaders';

export type GameMode = 'title' | 'playing' | 'quiz' | 'stageClear' | 'levelClear';
export type GraphicsQuality = 'low' | 'medium' | 'high';

const GFX_STORAGE_KEY = 'hijaiyah_dino_gfx_v1';

function loadGraphicsQuality(): GraphicsQuality {
  try {
    const raw = window.localStorage.getItem(GFX_STORAGE_KEY);
    if (raw === 'low' || raw === 'medium' || raw === 'high') return raw;
  } catch {
    // Ignore storage errors
  }
  return 'medium';
}

function saveGraphicsQuality(q: GraphicsQuality): void {
  try {
    window.localStorage.setItem(GFX_STORAGE_KEY, q);
  } catch {
    // Ignore storage errors
  }
}

export interface HudSnapshot {
  mode: GameMode;
  levelId: number; // 1..3
  levelShortTag: string;
  stageIndex: number; // 0..28
  targetLetter: StageLetterInfo;
  dinoCount: number;
  relocateSeconds: number;
  inCaveName: string | null;
  quizQuestions: QuizQuestion[];
  stars: number;
  completedByLevel: Record<number, number[]>;
  isChased: boolean;
  inSafeZone: boolean;
  inBush: boolean;
  isSneaking: boolean;
  isTickled: boolean;
  boostEnergy: number;
  muted: boolean;
  toast: { id: number; text: string; tone: 'good' | 'hint' | 'safe' | 'warn' } | null;
  wrongHintPulse: number;
  motionBlur: number;
  graphicsQuality: GraphicsQuality;
}

interface DinoEntity {
  rig: DinoRig;
  x: number;
  z: number;
  yaw: number;
  waypoints: Array<{ x: number; z: number }>;
  wpIndex: number;
  patrolSpeed: number;
  chaseSpeed: number;
  visionRange: number;
  visionHalfAngle: number;
  state: 'patrol' | 'windup' | 'chase' | 'confused' | 'tickle' | 'curious';
  stateTimer: number;
  lookTargetX: number;
  lookTargetZ: number;
  walkPhase: number;
  hopY: number;
}

interface CoinEntity {
  rig: LetterCoinRig;
  letter: StageLetterInfo;
  x: number;
  z: number;
  isDecoy: boolean;
  collected: boolean;
  shakeTimer: number;
}

interface Particle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  rotSpeed: number;
  life: number;
  maxLife: number;
  active: boolean;
}

const _camTarget = new THREE.Vector3();
const _lookAt = new THREE.Vector3();
const _curLookAt = new THREE.Vector3();
const _fwd = new THREE.Vector3();

function detectSoftwareWebGL(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

function normalizeAngle(a: number): number {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function isLineBlockedByObstacle(ax: number, az: number, bx: number, bz: number): boolean {
  const dx = bx - ax;
  const dz = bz - az;
  const segLenSq = dx * dx + dz * dz;
  if (segLenSq < 0.001) return false;

  for (let i = 0; i < ISLAND_OBSTACLES.length; i++) {
    const obs = ISLAND_OBSTACLES[i];
    if (obs.kind === 'fernCluster') continue;
    const t = Math.max(0, Math.min(1, ((obs.x - ax) * dx + (obs.z - az) * dz) / segLenSq));
    const closestX = ax + t * dx;
    const closestZ = az + t * dz;
    const distSq = (obs.x - closestX) ** 2 + (obs.z - closestZ) ** 2;
    const blockR = obs.kind === 'boulder' ? obs.radius * 0.85 : obs.radius * 0.65;
    if (distSq < blockR * blockR) return true;
  }

  for (let i = 0; i < CAVE_WALL_COLLIDERS.length; i++) {
    const w = CAVE_WALL_COLLIDERS[i];
    const t = Math.max(0, Math.min(1, ((w.x - ax) * dx + (w.z - az) * dz) / segLenSq));
    const closestX = ax + t * dx;
    const closestZ = az + t * dz;
    const distSq = (w.x - closestX) ** 2 + (w.z - closestZ) ** 2;
    if (distSq < w.radius * w.radius) return true;
  }

  return false;
}

export class GameEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private sound = new SoundEngine();
  private onHudUpdate: (snapshot: HudSnapshot) => void;

  private shadowTex: THREE.CanvasTexture;
  private shieldTex: THREE.CanvasTexture;
  private alertExclaimTex: THREE.CanvasTexture;
  private alertQuestionTex: THREE.CanvasTexture;
  private alertHappyTex: THREE.CanvasTexture;

  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private composerRT: THREE.WebGLRenderTarget | null = null;
  private reflectionRT: THREE.WebGLRenderTarget | null = null;
  private reflectionCam: THREE.PerspectiveCamera | null = null;
  private reflectionMatrix = new THREE.Matrix4();
  private biasMatrix = new THREE.Matrix4().set(
    0.5, 0.0, 0.0, 0.5,
    0.0, 0.5, 0.0, 0.5,
    0.0, 0.0, 0.5, 0.5,
    0.0, 0.0, 0.0, 1.0,
  );

  private sunLight: THREE.DirectionalLight;
  private graphicsQuality: GraphicsQuality;
  private world: WorldHandles | null = null;
  private pbr: PbrLibrary;
  private shaderUniforms: WorldShaderUniforms;
  private skyDome: THREE.Mesh;
  private cloudDome: THREE.Mesh;
  private gpuParticles: GpuParticlesHandle;
  private stageGroup = new THREE.Group();
  private playerRig: PlayerRig;
  private guideArrow: THREE.Group;
  private guideMat: THREE.MeshStandardMaterial;

  private dinos: DinoEntity[] = [];
  private coins: CoinEntity[] = [];
  private safeZoneRigs: SafeZoneRig[] = [];
  private bushRigs: BushRig[] = [];
  private twigRigs: TwigPatchRig[] = [];
  private particles: Particle[] = [];
  private dustSprites: Array<{
    sprite: THREE.Sprite;
    vx: number;
    vy: number;
    vz: number;
    life: number;
    maxLife: number;
    active: boolean;
  }> = [];

  // Progress & dynamic stage state
  private progress: SavedProgress;
  private currentStageData: DynamicStageData;
  private quizQuestions: QuizQuestion[] = [];
  private mode: GameMode = 'title';
  private elapsed = 0;
  private lastTime = 0;
  private frameId = 0;
  private destroyed = false;

  // Player kinematics
  private px = -14.5;
  private pz = 0.5;
  private py = 0;
  private pvy = 0;
  private pyaw = 0;
  private walkPhase = 0;
  private stepSoundCooldown = 0;
  private boostEnergy = 1.0;
  private inSafeZone = false;
  private inBush = false;
  private inCaveName: string | null = null;
  private isSneaking = false;
  private isChased = false;
  private coyoteTimer = 0;
  private tickleTimer = 0;
  private wrongCooldown = 0;
  private wrongHintPulse = 0;
  private relocateTimer = 20.0;
  private twigCooldown = 0;
  private shakeTimer = 0;

  // Camera & velocity motion blur state
  private camYaw = 0;
  private prevCamYaw = 0;
  private titleOrbitAngle = 0.4;
  private cameraInitialized = false;
  private motionIntensity = 0;
  private titleZoomBoost = 0;
  private isSprintingNow = false;
  private wasOnGround = true;

  // Input state
  private keys = new Set<string>();
  private joyX = 0;
  private joyY = 0;
  private touchBoost = false;
  private touchSneak = false;
  private camTurnInput = 0;
  private jumpBuffered = 0;
  private pointerDragActive = false;
  private lastDragX = 0;

  // Toast
  private toastId = 0;
  private toast: HudSnapshot['toast'] = null;
  private toastTimer = 0;
  private lastHudEmit = 0;

  constructor(container: HTMLElement, onHudUpdate: (snapshot: HudSnapshot) => void) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.isSoftwareGl = detectSoftwareWebGL();
    this.graphicsQuality = loadGraphicsQuality();
    this.progress = loadProgress();
    this.currentStageData = generateStageData(this.progress.lastLevelId, this.progress.lastStageIndex);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.9;
    this.renderer.setPixelRatio(this.getTargetDpr());
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && this.graphicsQuality !== 'low';
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(
      container.clientWidth || window.innerWidth,
      container.clientHeight || window.innerHeight,
    );
    container.appendChild(this.renderer.domElement);

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.shaderUniforms = createWorldShaderUniforms();
    this.pbr = createPbrLibrary(maxAniso);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#7ed6fc');
    this.scene.fog = new THREE.Fog('#cfefff', 68, 220);

    // Rayleigh & Mie Atmospheric Scattering Sky Dome + Volumetric Cloud Layer
    this.skyDome = createSkyDomeMesh(this.shaderUniforms);
    this.scene.add(this.skyDome);
    this.cloudDome = createVolumetricCloudDome(this.shaderUniforms);
    this.scene.add(this.cloudDome);

    // GPU Ambient Particle Systems (golden pollen, river/bridge splashes, cave mist!)
    const caveParticleSpecs = CAVE_DEFS.map((c) => ({
      x: c.x,
      y: groundHeightAt(c.x, c.z),
      z: c.z,
      entranceAngle: c.entranceAngle,
      crystalHex: c.crystalHex,
    }));
    const bridgeParticleSpecs = BRIDGE_ZS.map((bz) => ({ x: riverCenterX(bz), z: bz }));
    this.gpuParticles = createAmbientGpuParticles(
      this.shaderUniforms,
      this.pbr.softParticle,
      caveParticleSpecs,
      bridgeParticleSpecs,
    );
    this.scene.add(this.gpuParticles.group);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.32;
    pmrem.dispose();

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(56, w / Math.max(1, h), 0.3, 300);

    // Cool sunlit sky / warm mossy earth fill (balanced to avoid daytime glare)
    const hemi = new THREE.HemisphereLight(0xbde6fa, 0x4d7a36, 0.62);
    this.scene.add(hemi);

    // Warm golden directional sunlight aligned with sky shader uSunDir
    const sun = new THREE.DirectionalLight(0xffe9b8, 1.22);
    sun.position.copy(this.shaderUniforms.uSunDir.value).multiplyScalar(68);
    sun.castShadow = !this.isSoftwareGl && this.graphicsQuality !== 'low';
    sun.shadow.mapSize.set(1024, 1024);
    const d = 46;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    sun.shadow.camera.near = 6;
    sun.shadow.camera.far = 155;
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.04;
    sun.shadow.radius = this.graphicsQuality === 'high' ? 2.6 : 2.0;
    this.scene.add(sun);
    this.sunLight = sun;

    // Compact planar reflection target & half-res selective HDR bloom composer (skipped on software GL)
    if (!this.isSoftwareGl) {
      const rw = Math.min(512, Math.max(128, Math.floor(w * 0.35)));
      const rh = Math.min(288, Math.max(128, Math.floor(h * 0.35)));
      this.reflectionRT = new THREE.WebGLRenderTarget(rw, rh, {
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
        depthBuffer: true,
        stencilBuffer: false,
      });
      this.reflectionCam = new THREE.PerspectiveCamera(this.camera.fov, this.camera.aspect, this.camera.near, this.camera.far);

      const dpr = this.renderer.getPixelRatio();
      const cw = Math.max(1, Math.floor(w * dpr));
      const ch = Math.max(1, Math.floor(h * dpr));
      this.composerRT = new THREE.WebGLRenderTarget(cw, ch, {
        type: THREE.HalfFloatType,
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
        samples: 0,
      });
      this.composer = new EffectComposer(this.renderer, this.composerRT);
      this.composer.setPixelRatio(dpr);
      this.composer.setSize(w, h);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.bloomPass = new UnrealBloomPass(
        new THREE.Vector2(Math.max(1, Math.floor(w * 0.5)), Math.max(1, Math.floor(h * 0.5))),
        this.graphicsQuality === 'high' ? 0.14 : 0.08,
        0.32,
        1.35,
      );
      this.composer.addPass(this.bloomPass);
      this.composer.addPass(new OutputPass());
    }

    const rim = new THREE.DirectionalLight(0x9dd8f5, 0.3);
    rim.position.set(-28, 18, -32);
    this.scene.add(rim);

    this.shadowTex = createContactShadowTexture();
    this.shieldTex = createShieldBadgeTexture();
    this.alertExclaimTex = createAlertTexture('!');
    this.alertQuestionTex = createAlertTexture('?');
    this.alertHappyTex = createAlertTexture('happy');

    this.scene.add(this.stageGroup);

    BUSH_SPOTS.forEach((b) => {
      const rig = createBushRig(b, this.pbr, this.shaderUniforms);
      this.scene.add(rig.group);
      this.bushRigs.push(rig);
    });
    TWIG_PATCHES.forEach((t) => {
      const rig = createTwigPatchRig(t, this.pbr);
      this.scene.add(rig.group);
      this.twigRigs.push(rig);
    });

    this.playerRig = createPlayerRig(this.shadowTex, this.pbr);
    this.scene.add(this.playerRig.group);

    // Pooled soft radial dust puff sprites for footsteps, jumps & landings
    for (let i = 0; i < 16; i++) {
      const smat = new THREE.SpriteMaterial({
        map: this.pbr.softParticle,
        color: 0xf4ead2,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const sprite = new THREE.Sprite(smat);
      sprite.visible = false;
      this.scene.add(sprite);
      this.dustSprites.push({
        sprite,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 0.5,
        active: false,
      });
    }

    this.guideArrow = new THREE.Group();
    this.guideMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.45,
      roughness: 0.3,
    });
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.72, 6), this.guideMat);
    cone.rotation.x = Math.PI / 2;
    cone.position.z = 1.65;
    this.guideArrow.add(cone);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.42), this.guideMat);
    tail.position.z = 1.25;
    this.guideArrow.add(tail);
    this.guideArrow.position.y = 0.24;
    this.scene.add(this.guideArrow);

    const pGeo = new THREE.OctahedronGeometry(0.22, 0);
    const pColors = [0xfacc15, 0x34d399, 0x38bdf8, 0xf472b6, 0xfb923c, 0xa78bfa];
    for (let i = 0; i < 36; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: pColors[i % pColors.length] });
      const mesh = new THREE.Mesh(pGeo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.particles.push({
        mesh,
        vx: 0,
        vy: 0,
        vz: 0,
        rotSpeed: 0,
        life: 0,
        maxLife: 1,
        active: false,
      });
    }

    this.loadStage(this.progress.lastLevelId, this.progress.lastStageIndex, 'title');

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.applyGraphicsQuality();
    this.bindEvents();
    this.lastTime = performance.now();
    this.emitHud(true);
    this.scheduleNextFrame();
  }

  private getTargetDpr(): number {
    if (this.isSoftwareGl) return 1;
    const raw = window.devicePixelRatio || 1;
    if (this.graphicsQuality === 'low') return 1;
    if (this.graphicsQuality === 'medium') return Math.min(raw, 1.25);
    return Math.min(raw, 1.5);
  }

  public setGraphicsQuality(quality: GraphicsQuality): void {
    if (this.graphicsQuality === quality) return;
    this.graphicsQuality = quality;
    saveGraphicsQuality(quality);
    this.applyGraphicsQuality();
    this.emitHud(true);
  }

  private applyGraphicsQuality(): void {
    const q = this.graphicsQuality;
    const isLow = q === 'low';
    const isHigh = q === 'high';

    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    const dpr = this.getTargetDpr();

    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h);
    const enableShadows = !this.isSoftwareGl && !isLow;
    this.renderer.shadowMap.enabled = enableShadows;
    this.sunLight.castShadow = enableShadows;
    this.sunLight.shadow.radius = isHigh ? 2.6 : 2.0;
    this.renderer.shadowMap.needsUpdate = enableShadows;

    if (this.composer) {
      this.composer.setPixelRatio(dpr);
      this.composer.setSize(w, h);
    }
    if (this.bloomPass) {
      this.bloomPass.strength = isHigh ? 0.14 : 0.08;
      this.bloomPass.resolution.set(
        Math.max(1, Math.floor(w * 0.5)),
        Math.max(1, Math.floor(h * 0.5)),
      );
    }
    if (this.reflectionRT) {
      this.reflectionRT.setSize(
        Math.min(512, Math.max(128, Math.floor(w * 0.35))),
        Math.min(288, Math.max(128, Math.floor(h * 0.35))),
      );
    }

    this.cloudDome.visible = !isLow;
    this.gpuParticles.group.visible = !isLow;
    if (this.world) {
      this.world.sunbeamsGroup.visible = !isLow;
      if (this.world.grassTufts) {
        this.world.grassTufts.visible = !isLow;
      }
      if (!isHigh) {
        this.world.waterMat.uniforms.uHasReflection.value = 0;
      }
    }
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown, { passive: false });
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    this.renderer.domElement.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);
  }

  private handleResize = (): void => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    const dpr = this.getTargetDpr();
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h);
    if (this.composer) {
      this.composer.setPixelRatio(dpr);
      this.composer.setSize(w, h);
    }
    if (this.bloomPass) {
      this.bloomPass.resolution.set(
        Math.max(1, Math.floor(w * 0.5)),
        Math.max(1, Math.floor(h * 0.5)),
      );
    }
    if (this.reflectionRT) {
      this.reflectionRT.setSize(
        Math.min(512, Math.max(128, Math.floor(w * 0.35))),
        Math.min(288, Math.max(128, Math.floor(h * 0.35))),
      );
    }
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) {
      e.preventDefault();
    }
    if (this.mode === 'title' && (k === 'enter' || k === ' ')) {
      this.startCurrentStage();
      return;
    }
    if (k === ' ' && this.mode === 'playing') {
      this.jumpBuffered = 0.16;
    }
    this.keys.add(k);
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.key.toLowerCase());
  };

  private handleBlur = (): void => {
    this.keys.clear();
    this.joyX = 0;
    this.joyY = 0;
    this.touchBoost = false;
    this.touchSneak = false;
    this.camTurnInput = 0;
  };

  private handlePointerDown = (e: PointerEvent): void => {
    if (this.mode !== 'playing') return;
    if (e.pointerType === 'mouse' || e.clientX > window.innerWidth * 0.45) {
      this.pointerDragActive = true;
      this.lastDragX = e.clientX;
    }
  };

  private handlePointerMove = (e: PointerEvent): void => {
    if (!this.pointerDragActive) return;
    const dx = e.clientX - this.lastDragX;
    this.lastDragX = e.clientX;
    this.camYaw -= dx * 0.0055;
  };

  private handlePointerUp = (): void => {
    this.pointerDragActive = false;
  };

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
  };

  // ---------- Public API for React UI ----------

  public setJoystick(x: number, y: number): void {
    this.joyX = x;
    this.joyY = y;
  }

  public setTouchBoost(active: boolean): void {
    this.touchBoost = active;
  }

  public setTouchSneak(active: boolean): void {
    this.touchSneak = active;
  }

  public triggerJump(): void {
    if (this.mode === 'playing') {
      this.sound.unlock();
      this.jumpBuffered = 0.16;
    }
  }

  public setCameraTurn(dir: -1 | 0 | 1): void {
    this.camTurnInput = dir;
  }

  public toggleMute(): boolean {
    const next = !this.sound.isMuted();
    this.sound.setMuted(next);
    this.emitHud(true);
    return next;
  }

  public speakText(arabicText: string, fallbackName: string): void {
    this.sound.unlock();
    this.sound.speakLetter(fallbackName, arabicText);
  }

  public speakCurrentTarget(): void {
    const t = this.currentStageData.targetLetter;
    this.sound.unlock();
    this.sound.speakLetter(t.displayName, t.arabicSpeak);
  }

  public selectLevelOnTitle(levelId: number): void {
    if (!isLevelUnlocked(levelId, this.progress.completed)) {
      this.showToast(`Selesaikan Level ${levelId - 1} (29/29) dulu ya!`, 'warn', 2.2);
      return;
    }
    const completed = this.progress.completed[levelId] ?? [];
    const firstIncomplete = Array.from({ length: 29 }, (_, i) => i).find(
      (i) => !completed.includes(i),
    );
    const targetStage = firstIncomplete ?? 0;
    this.progress.lastLevelId = levelId;
    this.progress.lastStageIndex = targetStage;
    saveProgress(this.progress);
    this.loadStage(levelId, targetStage, 'title');
  }

  public startCurrentStage(): void {
    this.sound.unlock();
    this.sound.startMusic();
    let lid = this.currentStageData.levelMeta.id;
    let si = this.currentStageData.stageIndex;
    if (!isStageUnlocked(lid, si, this.progress.completed)) {
      lid = 1;
      si = 0;
    }
    this.loadStage(lid, si, 'playing');
    const t = this.currentStageData.targetLetter;
    this.showToast(
      `Cari ${t.displayGlyph} (${t.displayName})! Pindah tiap 20 detik!`,
      'hint',
      3.0,
    );
    this.sound.speakLetter(t.displayName, t.arabicSpeak);
  }

  public openStage(levelId: number, stageIndex: number): void {
    if (!isStageUnlocked(levelId, stageIndex, this.progress.completed)) {
      this.showToast('Rintangan masih terkunci! Selesaikan sebelumnya dulu!', 'warn', 2.2);
      return;
    }
    this.sound.unlock();
    this.sound.startMusic();
    this.progress.lastLevelId = levelId;
    this.progress.lastStageIndex = stageIndex;
    saveProgress(this.progress);
    this.loadStage(levelId, stageIndex, 'playing');
    const t = this.currentStageData.targetLetter;
    this.showToast(
      `Cari ${t.displayGlyph} (${t.displayName})! Pindah tiap 20 detik!`,
      'hint',
      2.8,
    );
    this.sound.speakLetter(t.displayName, t.arabicSpeak);
  }

  public restartStage(): void {
    this.openStage(this.currentStageData.levelMeta.id, this.currentStageData.stageIndex);
  }

  public nextStage(): void {
    const lid = this.currentStageData.levelMeta.id;
    const si = this.currentStageData.stageIndex;
    if (si + 1 < 29) {
      this.openStage(lid, si + 1);
    } else if (lid < 3) {
      this.openStage(lid + 1, 0);
    } else {
      this.openStage(1, 0);
    }
  }

  public backToTitle(): void {
    this.loadStage(this.currentStageData.levelMeta.id, this.currentStageData.stageIndex, 'title');
  }

  public notifyQuizWrong(): void {
    this.sound.playWrongLetter();
    this.alertNearestDinoTo(this.px, this.pz);
  }

  public completeStageQuiz(): void {
    const lid = this.currentStageData.levelMeta.id;
    const si = this.currentStageData.stageIndex;
    const arr = this.progress.completed[lid] ?? [];
    if (!arr.includes(si)) {
      arr.push(si);
      arr.sort((a, b) => a - b);
      this.progress.completed[lid] = arr;
    }
    this.progress.stars += 2;
    this.progress.lastLevelId = lid;
    this.progress.lastStageIndex = si + 1 < 29 ? si + 1 : si;
    saveProgress(this.progress);

    this.sound.playLevelClear();
    this.spawnBurst(this.px, this.py + 2.2, this.pz, 40);
    this.mode = si + 1 >= 29 ? 'levelClear' : 'stageClear';
    this.emitHud(true);
  }

  private showToast(text: string, tone: NonNullable<HudSnapshot['toast']>['tone'], duration = 2.0): void {
    this.toastId++;
    this.toast = { id: this.toastId, text, tone };
    this.toastTimer = duration;
    this.emitHud(true);
  }

  private alertNearestDinoTo(tx: number, tz: number): void {
    let best: DinoEntity | null = null;
    let bestDist = Infinity;
    for (let i = 0; i < this.dinos.length; i++) {
      const d = this.dinos[i];
      if (d.state !== 'patrol' && d.state !== 'curious') continue;
      const dist = Math.hypot(d.x - tx, d.z - tz);
      if (dist < bestDist) {
        bestDist = dist;
        best = d;
      }
    }
    if (best && bestDist < 30) {
      best.state = 'curious';
      best.stateTimer = 2.4;
      best.lookTargetX = tx;
      best.lookTargetZ = tz;
      best.rig.alertMat.map = this.alertQuestionTex;
      best.rig.alertMat.opacity = 1;
      best.rig.alertSprite.visible = true;
      this.sound.playDinoCurious();
    }
  }

  private loadStage(levelId: number, stageIndex: number, nextMode: GameMode): void {
    const data = generateStageData(levelId, stageIndex);
    this.currentStageData = data;
    this.quizQuestions = buildStageQuiz(levelId, stageIndex);
    const wasTitle = this.mode === 'title';
    this.mode = nextMode;
    if (wasTitle && nextMode === 'playing') {
      this.titleZoomBoost = 0.85;
    }
    this.isChased = false;
    this.tickleTimer = 0;
    this.boostEnergy = 1.0;
    this.relocateTimer = 20.0;
    this.sound.setChaseMode(false);
    this.toast = null;
    this.toastTimer = 0;

    // Sync atmospheric scattering zenith/horizon & aerial perspective fog to each level mood
    const horizonHex = data.levelMeta.skyBottom;
    const zenithHex = data.levelMeta.skyTop;
    this.shaderUniforms.uSkyZenith.value.set(zenithHex).multiplyScalar(0.72);
    this.shaderUniforms.uSkyHorizon.value.set(horizonHex).multiplyScalar(0.78);
    this.shaderUniforms.uFogColor.value.set(horizonHex).multiplyScalar(0.78);
    this.scene.background = new THREE.Color(horizonHex).multiplyScalar(0.78);
    this.scene.fog = new THREE.Fog(new THREE.Color(horizonHex).multiplyScalar(0.8), 72, 225);

    if (!this.world) {
      this.world = buildIslandWorld(
        data.levelMeta.grassHex,
        this.pbr,
        this.shaderUniforms,
        this.shadowTex,
      );
      this.scene.add(this.world.worldGroup);
      this.applyGraphicsQuality();
    }

    while (this.stageGroup.children.length > 0) {
      this.stageGroup.remove(this.stageGroup.children[0]);
    }
    this.dinos = [];
    this.coins = [];
    this.safeZoneRigs = [];

    data.safeZones.forEach((sz) => {
      const rig = createSafeZoneRig(sz, this.shieldTex, this.pbr);
      this.stageGroup.add(rig.group);
      this.safeZoneRigs.push(rig);
    });

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();

    // Single hidden target Hijaiyah coin for this stage (cave / giant tree / parkour / hilltop!)
    const targetRig = createLetterCoin(
      data.targetLetter,
      data.targetPos,
      maxAniso,
      false,
      data.targetPlatformTopY,
      this.pbr,
      this.shaderUniforms,
    );
    this.stageGroup.add(targetRig.group);
    this.coins.push({
      rig: targetRig,
      letter: data.targetLetter,
      x: data.targetPos.x,
      z: data.targetPos.z,
      isDecoy: false,
      collected: false,
      shakeTimer: 0,
    });

    // Decoy coins (similar shapes / different harakat!)
    data.decoys.forEach((dec) => {
      const rig = createLetterCoin(
        dec.letter,
        { x: dec.x, z: dec.z },
        maxAniso,
        true,
        dec.platformTopY,
        this.pbr,
        this.shaderUniforms,
      );
      this.stageGroup.add(rig.group);
      this.coins.push({
        rig,
        letter: dec.letter,
        x: dec.x,
        z: dec.z,
        isDecoy: true,
        collected: false,
        shakeTimer: 0,
      });
    });

    // Dinosaurs scaled by stage (2–6 escalating dinos!)
    data.dinos.forEach((dDef) => {
      const rig = createDinoRig(
        dDef.species,
        dDef.visionRange,
        dDef.visionHalfAngle,
        this.shadowTex,
        this.alertExclaimTex,
        this.pbr,
        this.shaderUniforms,
      );
      const start = dDef.waypoints[0];
      rig.group.position.set(start.x, groundHeightAt(start.x, start.z), start.z);
      this.stageGroup.add(rig.group);

      this.dinos.push({
        rig,
        x: start.x,
        z: start.z,
        yaw: 0,
        waypoints: dDef.waypoints,
        wpIndex: 1 % dDef.waypoints.length,
        patrolSpeed: dDef.patrolSpeed,
        chaseSpeed: dDef.chaseSpeed,
        visionRange: dDef.visionRange,
        visionHalfAngle: dDef.visionHalfAngle,
        state: 'patrol',
        stateTimer: 0,
        lookTargetX: start.x,
        lookTargetZ: start.z,
        walkPhase: Math.random() * Math.PI * 2,
        hopY: 0,
      });
    });

    this.px = data.playerSpawn.x;
    this.pz = data.playerSpawn.z;
    this.py = groundHeightAt(this.px, this.pz);
    this.pvy = 0;
    this.pyaw = Math.atan2(-this.px, -this.pz);
    this.camYaw = this.pyaw + Math.PI;
    this.playerRig.group.position.set(this.px, this.py, this.pz);
    this.playerRig.group.rotation.y = this.pyaw;
    this.cameraInitialized = false;

    this.emitHud(true);
  }

  private spawnBurst(x: number, y: number, z: number, count: number, colorHex?: number): void {
    let spawned = 0;
    for (let i = 0; i < this.particles.length && spawned < count; i++) {
      const p = this.particles[i];
      if (p.active) continue;
      p.active = true;
      p.maxLife = 0.65 + Math.random() * 0.55;
      p.life = p.maxLife;
      p.mesh.position.set(x, y, z);
      const angle = Math.random() * Math.PI * 2;
      const spd = 2.6 + Math.random() * 4.2;
      p.vx = Math.cos(angle) * spd;
      p.vy = 4.2 + Math.random() * 4.0;
      p.vz = Math.sin(angle) * spd;
      p.rotSpeed = (Math.random() - 0.5) * 12;
      if (colorHex !== undefined) {
        (p.mesh.material as THREE.MeshBasicMaterial).color.setHex(colorHex);
      }
      p.mesh.scale.setScalar(1);
      p.mesh.visible = true;
      spawned++;
    }
  }

  private spawnDustPuff(x: number, y: number, z: number, count = 2, spread = 1.4): void {
    let spawned = 0;
    for (let i = 0; i < this.dustSprites.length && spawned < count; i++) {
      const d = this.dustSprites[i];
      if (d.active) continue;
      d.active = true;
      d.maxLife = 0.36 + Math.random() * 0.24;
      d.life = d.maxLife;
      d.sprite.position.set(x + (Math.random() - 0.5) * 0.4, y, z + (Math.random() - 0.5) * 0.4);
      const ang = Math.random() * Math.PI * 2;
      const spd = (0.4 + Math.random() * 0.9) * spread;
      d.vx = Math.cos(ang) * spd;
      d.vy = 0.8 + Math.random() * 0.9;
      d.vz = Math.sin(ang) * spd;
      d.sprite.scale.setScalar(0.55);
      (d.sprite.material as THREE.SpriteMaterial).opacity = 0.52;
      d.sprite.visible = true;
      spawned++;
    }
  }

  private emitHud(force = false): void {
    const now = performance.now();
    if (!force && now - this.lastHudEmit < 90) return;
    this.lastHudEmit = now;

    this.onHudUpdate({
      mode: this.mode,
      levelId: this.currentStageData.levelMeta.id,
      levelShortTag: this.currentStageData.levelMeta.shortTag,
      stageIndex: this.currentStageData.stageIndex,
      targetLetter: this.currentStageData.targetLetter,
      dinoCount: this.dinos.length,
      relocateSeconds: Math.max(1, Math.ceil(this.relocateTimer)),
      inCaveName: this.inCaveName,
      quizQuestions: this.quizQuestions,
      stars: this.progress.stars,
      completedByLevel: {
        1: [...(this.progress.completed[1] ?? [])],
        2: [...(this.progress.completed[2] ?? [])],
        3: [...(this.progress.completed[3] ?? [])],
      },
      isChased: this.isChased,
      inSafeZone: this.inSafeZone,
      inBush: this.inBush,
      isSneaking: this.isSneaking,
      isTickled: this.tickleTimer > 0,
      boostEnergy: this.boostEnergy,
      muted: this.sound.isMuted(),
      toast: this.toast,
      wrongHintPulse: this.wrongHintPulse,
      motionBlur:
        this.graphicsQuality === 'low'
          ? 0
          : this.graphicsQuality === 'medium'
            ? this.motionIntensity * 0.6
            : this.motionIntensity,
      graphicsQuality: this.graphicsQuality,
    });
  }

  private findNearestSafeZone(): { x: number; z: number; dist: number } {
    const zones = this.currentStageData.safeZones;
    let best = zones[0];
    let bestD = Infinity;
    for (let i = 0; i < zones.length; i++) {
      const z = zones[i];
      const d = Math.hypot(this.px - z.x, this.pz - z.z);
      if (d < bestD) {
        bestD = d;
        best = z;
      }
    }
    return { x: best.x, z: best.z, dist: bestD };
  }

  private resolveActorObstacles(
    x: number,
    z: number,
    actorRadius: number,
    feetY = 0,
  ): { x: number; z: number } {
    let nx = x;
    let nz = z;

    for (let i = 0; i < ISLAND_OBSTACLES.length; i++) {
      const obs = ISLAND_OBSTACLES[i];
      const dx = nx - obs.x;
      const dz = nz - obs.z;
      const dist = Math.hypot(dx, dz);
      const minD = obs.radius + actorRadius;
      if (dist < minD) {
        if (dist > 0.001) {
          nx = obs.x + (dx / dist) * minD;
          nz = obs.z + (dz / dist) * minD;
        } else {
          nx += minD;
        }
      }
    }

    // Curved cave stone walls (leaves entrance open!)
    for (let i = 0; i < CAVE_WALL_COLLIDERS.length; i++) {
      const w = CAVE_WALL_COLLIDERS[i];
      const dx = nx - w.x;
      const dz = nz - w.z;
      const dist = Math.hypot(dx, dz);
      const minD = w.radius + actorRadius;
      if (dist < minD) {
        if (dist > 0.001) {
          nx = w.x + (dx / dist) * minD;
          nz = w.z + (dz / dist) * minD;
        } else {
          nx += minD;
        }
      }
    }

    // Giant tree trunks (passable once standing on top of the canopy deck!)
    for (let i = 0; i < GIANT_TREES.length; i++) {
      const t = GIANT_TREES[i];
      if (feetY >= t.deckHeight - 0.35) continue;
      const dx = nx - t.x;
      const dz = nz - t.z;
      const dist = Math.hypot(dx, dz);
      const minD = t.trunkRadius + actorRadius * 0.9;
      if (dist < minD) {
        if (dist > 0.001) {
          nx = t.x + (dx / dist) * minD;
          nz = t.z + (dz / dist) * minD;
        } else {
          nx += minD;
        }
      }
    }

    // Solid stone/pedestal columns block side entry only when feet are below the top ledge
    for (let i = 0; i < PLATFORM_DEFS.length; i++) {
      const p = PLATFORM_DEFS[i];
      if (p.kind !== 'stone' && p.kind !== 'pedestal') continue;
      if (feetY >= p.topY - 0.55) continue;
      const dx = nx - p.x;
      const dz = nz - p.z;
      const dist = Math.hypot(dx, dz);
      const minD = p.radius * 0.92 + actorRadius * 0.72;
      if (dist < minD) {
        if (dist > 0.001) {
          nx = p.x + (dx / dist) * minD;
          nz = p.z + (dz / dist) * minD;
        } else {
          nx += minD;
        }
      }
    }

    const islandDist = Math.hypot(nx, nz);
    const maxR = PLAYABLE_RADIUS - 0.85;
    if (islandDist > maxR) {
      nx = (nx / islandDist) * maxR;
      nz = (nz / islandDist) * maxR;
    }

    return { x: nx, z: nz };
  }

  private updatePlayer(dt: number): void {
    let nowSafe = false;
    for (let i = 0; i < this.currentStageData.safeZones.length; i++) {
      const sz = this.currentStageData.safeZones[i];
      if (Math.hypot(this.px - sz.x, this.pz - sz.z) <= sz.radius) {
        nowSafe = true;
        break;
      }
    }
    if (nowSafe && !this.inSafeZone && this.isChased) {
      this.sound.playSafeZone();
      this.showToast('Aman di Titik Aman! 🌿', 'safe', 2.0);
      this.spawnBurst(this.px, this.py + 1.2, this.pz, 14, 0x34d399);
    }
    this.inSafeZone = nowSafe;

    let nowBush = false;
    for (let i = 0; i < this.bushRigs.length; i++) {
      const b = this.bushRigs[i];
      if (Math.hypot(this.px - b.x, this.pz - b.z) <= b.radius * 0.92) {
        nowBush = true;
        if (!this.inBush) {
          b.rustleTimer = 0.45;
          this.sound.playBushRustle();
        }
        break;
      }
    }
    this.inBush = nowBush;

    const cave = isInsideCave(this.px, this.pz);
    const nextCaveName = cave ? cave.name : null;
    if (nextCaveName !== this.inCaveName) {
      this.inCaveName = nextCaveName;
      if (nextCaveName) {
        this.showToast(`Masuk ${nextCaveName}!`, 'safe', 1.8);
      }
      this.emitHud(true);
    }

    if (this.keys.has('q')) this.camYaw += 1.9 * dt;
    if (this.keys.has('e')) this.camYaw -= 1.9 * dt;
    if (this.camTurnInput !== 0) this.camYaw -= this.camTurnInput * 1.9 * dt;

    if (this.tickleTimer > 0) {
      this.tickleTimer -= dt;
      this.playerRig.body.rotation.z = Math.sin(this.elapsed * 26) * 0.22;
      this.playerRig.leftArm.rotation.x = -2.2 + Math.sin(this.elapsed * 22) * 0.4;
      this.playerRig.rightArm.rotation.x = -2.2 - Math.sin(this.elapsed * 22) * 0.4;
      if (this.tickleTimer <= 0) {
        const nearest = this.findNearestSafeZone();
        this.px = nearest.x;
        this.pz = nearest.z;
        this.py = groundHeightAt(this.px, this.pz);
        this.pvy = 0;
        this.playerRig.body.rotation.z = 0;
        this.boostEnergy = 1.0;
        this.spawnBurst(this.px, this.py + 1.2, this.pz, 16, 0x34d399);
        this.showToast('Hihi! Ayo coba lagi di rintangan ini!', 'safe', 2.2);
      }
      this.playerRig.group.position.set(this.px, this.py, this.pz);
      return;
    }

    let inputX = this.joyX;
    let inputY = this.joyY;
    if (this.keys.has('w') || this.keys.has('arrowup')) inputY -= 1;
    if (this.keys.has('s') || this.keys.has('arrowdown')) inputY += 1;
    if (this.keys.has('a') || this.keys.has('arrowleft')) inputX -= 1;
    if (this.keys.has('d') || this.keys.has('arrowright')) inputX += 1;
    const mag = Math.hypot(inputX, inputY);
    if (mag > 1) {
      inputX /= mag;
      inputY /= mag;
    }

    this.isSneaking = this.touchSneak || this.keys.has('c') || this.keys.has('control');
    const wantsBoost =
      !this.isSneaking &&
      (this.touchBoost || this.keys.has('shift')) &&
      mag > 0.12 &&
      this.boostEnergy > 0.04;
    if (wantsBoost) {
      this.boostEnergy = Math.max(0, this.boostEnergy - dt * 0.34);
    } else {
      this.boostEnergy = Math.min(1, this.boostEnergy + dt * 0.28);
    }

    this.isSprintingNow = wantsBoost;
    const moveSpeed = wantsBoost ? 7.85 : this.isSneaking ? 2.65 : 4.85;
    this.playerRig.body.scale.y = THREE.MathUtils.damp(this.playerRig.body.scale.y, this.isSneaking ? 0.68 : 1.0, 12, dt);
    this.playerRig.body.scale.x = THREE.MathUtils.damp(this.playerRig.body.scale.x, this.isSneaking ? 1.12 : 1.0, 12, dt);
    this.playerRig.body.scale.z = THREE.MathUtils.damp(this.playerRig.body.scale.z, this.isSneaking ? 1.12 : 1.0, 12, dt);

    _fwd.set(Math.sin(this.camYaw), 0, Math.cos(this.camYaw));
    const forwardX = -_fwd.x;
    const forwardZ = -_fwd.z;
    const rightX = -forwardZ;
    const rightZ = forwardX;
    const moveX = rightX * inputX + forwardX * -inputY;
    const moveZ = rightZ * inputX + forwardZ * -inputY;
    const moveMag = Math.hypot(moveX, moveZ);

    if (moveMag > 0.05) {
      const targetX = this.px + moveX * moveSpeed * dt;
      const targetZ = this.pz + moveZ * moveSpeed * dt;
      let nextX = targetX;
      let nextZ = targetZ;
      if (isInRiver(nextX, nextZ, 0.25)) {
        if (!isInRiver(targetX, this.pz, 0.25)) nextZ = this.pz;
        else if (!isInRiver(this.px, targetZ, 0.25)) nextX = this.px;
        else {
          nextX = this.px;
          nextZ = this.pz;
        }
      }
      const resolved = this.resolveActorObstacles(nextX, nextZ, 0.56, this.py);
      this.px = resolved.x;
      this.pz = resolved.z;

      const desiredYaw = Math.atan2(moveX, moveZ);
      this.pyaw += normalizeAngle(desiredYaw - this.pyaw) * Math.min(1, dt * 12);

      const stepFreq = wantsBoost ? 16 : this.isSneaking ? 6.5 : 10.5;
      this.walkPhase += dt * stepFreq * Math.max(0.5, moveMag);
      const swing = Math.sin(this.walkPhase) * (wantsBoost ? 0.92 : this.isSneaking ? 0.35 : 0.62);
      this.playerRig.leftLeg.rotation.x = swing;
      this.playerRig.rightLeg.rotation.x = -swing;
      this.playerRig.leftArm.rotation.x = -swing * 0.85;
      this.playerRig.rightArm.rotation.x = swing * 0.85;
      this.playerRig.body.rotation.x = wantsBoost ? 0.18 : this.isSneaking ? 0.26 : 0.05;
      this.playerRig.body.position.y = Math.abs(Math.sin(this.walkPhase)) * (wantsBoost ? 0.14 : 0.06);

      const curFloor = getSupportSurfaceY(this.px, this.pz, this.py);
      this.stepSoundCooldown -= dt;
      if (this.stepSoundCooldown <= 0 && this.py <= curFloor + 0.14) {
        this.sound.playFootstep(wantsBoost, this.isSneaking);
        this.stepSoundCooldown = wantsBoost ? 0.19 : this.isSneaking ? 0.42 : 0.29;
        if (wantsBoost) this.spawnDustPuff(this.px, this.py + 0.16, this.pz, 2, 1.3);
      }
    } else {
      this.playerRig.leftLeg.rotation.x = THREE.MathUtils.damp(this.playerRig.leftLeg.rotation.x, 0, 10, dt);
      this.playerRig.rightLeg.rotation.x = THREE.MathUtils.damp(this.playerRig.rightLeg.rotation.x, 0, 10, dt);
      this.playerRig.leftArm.rotation.x = THREE.MathUtils.damp(this.playerRig.leftArm.rotation.x, 0, 10, dt);
      this.playerRig.rightArm.rotation.x = THREE.MathUtils.damp(this.playerRig.rightArm.rotation.x, 0, 10, dt);
      this.playerRig.body.rotation.x = THREE.MathUtils.damp(this.playerRig.body.rotation.x, this.isSneaking ? 0.24 : 0, 10, dt);
      this.playerRig.body.position.y = Math.sin(this.elapsed * 3.5) * 0.03;
    }

    if (this.twigCooldown > 0) this.twigCooldown -= dt;
    if (wantsBoost && this.twigCooldown <= 0 && this.py < groundHeightAt(this.px, this.pz) + 0.6) {
      for (let i = 0; i < this.twigRigs.length; i++) {
        const tw = this.twigRigs[i];
        if (Math.hypot(this.px - tw.x, this.pz - tw.z) < tw.radius) {
          tw.rippleTimer = 0.8;
          this.twigCooldown = 2.0;
          this.sound.playTwigSnap();
          this.spawnBurst(this.px, this.py + 0.2, this.pz, 8, 0x92400e);
          this.alertNearestDinoTo(this.px, this.pz);
          this.showToast('Krak! Ranting bunyi — dino menoleh!', 'warn', 1.8);
          break;
        }
      }
    }

    const supportY = getSupportSurfaceY(this.px, this.pz, this.py);
    const onGround = this.py <= supportY + 0.1;
    if (onGround) {
      this.coyoteTimer = 0.14;
    } else if (this.coyoteTimer > 0) {
      this.coyoteTimer -= dt;
    }

    if (this.jumpBuffered > 0 && !this.isSneaking) {
      this.jumpBuffered -= dt;
      if (this.coyoteTimer > 0) {
        // High joyful jump (apex ~1.91m) easily clears 1.25m spiral tree pads & parkour stone steps!
        this.pvy = 8.4;
        this.jumpBuffered = 0;
        this.coyoteTimer = 0;
        this.sound.playJump();
        this.spawnDustPuff(this.px, this.py + 0.15, this.pz, 4, 1.8);
      }
    }
    this.pvy -= 18.5 * dt;
    this.py += this.pvy * dt;
    if (this.py < supportY) {
      if (!this.wasOnGround && this.pvy < -3.5) {
        this.spawnDustPuff(this.px, supportY + 0.14, this.pz, 4, 2.0);
      }
      this.py = supportY;
      this.pvy = 0;
    }
    this.wasOnGround = this.py <= supportY + 0.12;

    this.playerRig.group.position.set(this.px, this.py, this.pz);
    this.playerRig.group.rotation.y = this.pyaw;
    this.playerRig.shadow.position.y = supportY - this.py + 0.06;
    this.playerRig.shadow.scale.setScalar(Math.max(0.5, 1 - (this.py - supportY) * 0.12));
  }

  private relocateTargetCoin(targetCoin: CoinEntity): void {
    const curX = targetCoin.x;
    const curZ = targetCoin.z;
    const occupied = new Set<string>();
    this.coins.forEach((c) => {
      if (!c.collected) occupied.add(`${c.x},${c.z}`);
    });

    // Prefer the HARDEST unreachable spots (caves, giant trees, parkour tower, hilltop pedestals!)
    const hardZones = new Set(['cave', 'tree', 'parkour', 'hill']);
    const candidates = HIDDEN_COIN_SPOTS.filter((s) => {
      const key = `${s.x},${s.z}`;
      if (occupied.has(key)) return false;
      if (Math.hypot(s.x - curX, s.z - curZ) < 6) return false;
      return true;
    });
    const farHard = candidates.filter(
      (s) => hardZones.has(s.zone) && Math.hypot(s.x - this.px, s.z - this.pz) >= 14,
    );
    const hardAny = candidates.filter((s) => hardZones.has(s.zone));
    const pool = farHard.length > 0 ? farHard : hardAny.length > 0 ? hardAny : candidates;
    if (pool.length === 0) return;

    const next = pool[Math.floor(Math.random() * pool.length)];
    // Poof sparkles at old spot
    this.spawnBurst(curX, targetCoin.rig.baseY, curZ, 12, 0xa78bfa);

    targetCoin.x = next.x;
    targetCoin.z = next.z;
    const supportY =
      next.platformTopY !== undefined ? next.platformTopY : groundHeightAt(next.x, next.z);
    targetCoin.rig.baseY = supportY + 1.55;
    targetCoin.rig.group.position.set(next.x, targetCoin.rig.baseY, next.z);

    // Subtle sparkle puff at new spot
    this.spawnBurst(next.x, targetCoin.rig.baseY, next.z, 10, 0xfde047);
    this.sound.playGateAppear();
    this.relocateTimer = 20.0;
    this.showToast('Wush! Huruf berpindah tempat!', 'warn', 2.0);
    this.emitHud(true);
  }

  private updateCoins(dt: number): void {
    if (this.wrongCooldown > 0) this.wrongCooldown -= dt;
    if (this.wrongHintPulse > 0) this.wrongHintPulse -= dt;

    // 10-second teleport countdown while actively hunting the target letter!
    if (this.mode === 'playing' && this.tickleTimer <= 0) {
      const targetCoin = this.coins.find((c) => !c.isDecoy && !c.collected);
      if (targetCoin) {
        this.relocateTimer -= dt;
        if (this.relocateTimer <= 0) {
          this.relocateTargetCoin(targetCoin);
        }
      }
    }

    for (let i = 0; i < this.coins.length; i++) {
      const c = this.coins[i];
      if (c.collected) continue;

      const distXZ = Math.hypot(this.px - c.x, this.pz - c.z);
      const bobSpeed = 2.2;
      const bobAmp = 0.2;
      c.rig.group.position.y = c.rig.baseY + Math.sin(this.elapsed * bobSpeed + i * 1.4) * bobAmp;
      c.rig.coin.rotation.y += dt * 1.25;

      // Blend subtly with decoys so player must truly search & read the Arabic letter!
      c.rig.coin.scale.setScalar(THREE.MathUtils.damp(c.rig.coin.scale.x, 1.0, 8, dt));
      c.rig.beacon.visible = false;
      c.rig.haloMat.opacity = 0.24;
      c.rig.haloRing.rotation.z += dt * 0.55;

      if (c.shakeTimer > 0) {
        c.shakeTimer -= dt;
        c.rig.coin.rotation.z = Math.sin(this.elapsed * 32) * 0.28;
      } else {
        c.rig.coin.rotation.z = THREE.MathUtils.damp(c.rig.coin.rotation.z, 0, 10, dt);
      }

      if (this.mode !== 'playing' || this.tickleTimer > 0) continue;

      // Real 3D pickup check so players MUST actually jump/climb up onto trees, pedestals, & parkour pillars!
      const dy = Math.abs(this.py + 1.0 - c.rig.baseY);
      if (distXZ < 1.95 && dy < 2.25) {
        if (!c.isDecoy) {
          c.collected = true;
          c.rig.group.visible = false;
          this.isChased = false;
          this.sound.setChaseMode(false);
          this.sound.playCollectCorrect();
          this.sound.speakLetter(c.letter.displayName, c.letter.arabicSpeak);
          this.spawnBurst(c.x, c.rig.baseY + 0.3, c.z, 24);
          this.mode = 'quiz';
          this.emitHud(true);
        } else if (this.wrongCooldown <= 0) {
          this.wrongCooldown = 1.5;
          this.wrongHintPulse = 2.2;
          c.shakeTimer = 0.55;
          this.sound.playWrongLetter();
          this.alertNearestDinoTo(this.px, this.pz);
          const t = this.currentStageData.targetLetter;
          this.showToast(
            `Ups, itu ${c.letter.displayGlyph}! Cari ${t.displayGlyph} (${t.displayName}) ya!`,
            'warn',
            2.4,
          );
          this.sound.speakLetter(t.displayName, t.arabicSpeak);
        }
      }
    }
  }

  private updateEnvironmentProps(dt: number): void {
    for (let i = 0; i < this.bushRigs.length; i++) {
      const b = this.bushRigs[i];
      if (b.rustleTimer > 0) {
        b.rustleTimer -= dt;
        b.foliage.rotation.z = Math.sin(this.elapsed * 28) * 0.08;
      } else {
        b.foliage.rotation.z = THREE.MathUtils.damp(b.foliage.rotation.z, 0, 10, dt);
      }
    }
    for (let i = 0; i < this.twigRigs.length; i++) {
      const tw = this.twigRigs[i];
      if (tw.rippleTimer > 0) {
        tw.rippleTimer -= dt;
        const p = 1 - tw.rippleTimer / 0.8;
        tw.ring.scale.setScalar(1 + p * 4.5);
        tw.ringMat.opacity = (1 - p) * 0.75;
      } else {
        tw.ringMat.opacity = 0;
      }
    }
  }

  private canDinoSeePlayer(dino: DinoEntity): boolean {
    if (this.mode !== 'playing' || this.inSafeZone || this.tickleTimer > 0) return false;
    // Standing high up on a giant canopy tree or summit pedestal keeps explorer safely above dino sight!
    const groundHere = groundHeightAt(this.px, this.pz);
    if (this.py - groundHere > 3.2) return false;

    const dx = this.px - dino.x;
    const dz = this.pz - dino.z;
    const dist = Math.hypot(dx, dz);

    if (this.inBush && (this.isSneaking || dist > 2.1)) return false;

    const effRange = this.isSneaking ? dino.visionRange * 0.76 : dino.visionRange;
    if (dist > effRange) return false;

    const angleToPlayer = Math.atan2(dx, dz);
    const diff = Math.abs(normalizeAngle(angleToPlayer - dino.yaw));
    if (diff > dino.visionHalfAngle) return false;

    if (isLineBlockedByObstacle(dino.x, dino.z, this.px, this.pz)) return false;
    return true;
  }

  private updateDinos(dt: number): void {
    // Pause dino chase safely while answering the quiz card
    if (this.mode === 'quiz') return;

    let anyChasing = false;
    for (let i = 0; i < this.dinos.length; i++) {
      const d = this.dinos[i];
      const sees = this.canDinoSeePlayer(d);

      if (d.state === 'patrol') {
        if (sees) {
          d.state = 'windup';
          d.stateTimer = 0.38;
          d.rig.alertMat.map = this.alertExclaimTex;
          d.rig.alertSprite.visible = true;
          d.rig.alertMat.opacity = 1;
          this.sound.playDinoSpot();
          this.shakeTimer = 0.22;
          this.showToast('Wah dilihat dino! Lari ke Titik Aman / semak!', 'warn', 2.2);
        } else {
          const wp = d.waypoints[d.wpIndex];
          const dx = wp.x - d.x;
          const dz = wp.z - d.z;
          const dist = Math.hypot(dx, dz);
          if (dist < 0.7) {
            d.wpIndex = (d.wpIndex + 1) % d.waypoints.length;
          } else {
            const desiredYaw = Math.atan2(dx, dz);
            d.yaw += normalizeAngle(desiredYaw - d.yaw) * Math.min(1, dt * 4.5);
            const res = this.resolveActorObstacles(
              d.x + (dx / dist) * d.patrolSpeed * dt,
              d.z + (dz / dist) * d.patrolSpeed * dt,
              1.05,
            );
            d.x = res.x;
            d.z = res.z;
          }
          d.walkPhase += dt * (d.rig.species === 'raptor' ? 7.8 : 5.2);
          d.rig.visionMat.color.setHex(0xfde047);
          d.rig.visionMat.opacity = 0.32;
          d.rig.alertSprite.visible = false;
        }
      } else if (d.state === 'curious') {
        if (sees) {
          d.state = 'windup';
          d.stateTimer = 0.34;
          d.rig.alertMat.map = this.alertExclaimTex;
          this.sound.playDinoSpot();
        } else {
          d.stateTimer -= dt;
          const desiredYaw = Math.atan2(d.lookTargetX - d.x, d.lookTargetZ - d.z);
          d.yaw += normalizeAngle(desiredYaw - d.yaw) * Math.min(1, dt * 4.5);
          d.rig.headGroup.rotation.z = Math.sin(this.elapsed * 6) * 0.18;
          d.rig.visionMat.color.setHex(0xfb923c);
          d.rig.visionMat.opacity = 0.36;
          if (d.stateTimer <= 0) {
            d.state = 'patrol';
            d.rig.headGroup.rotation.z = 0;
            d.rig.alertSprite.visible = false;
          }
        }
      } else if (d.state === 'windup') {
        anyChasing = true;
        d.stateTimer -= dt;
        const desiredYaw = Math.atan2(this.px - d.x, this.pz - d.z);
        d.yaw += normalizeAngle(desiredYaw - d.yaw) * Math.min(1, dt * 10);
        d.hopY = Math.sin((1 - Math.max(0, d.stateTimer) / 0.38) * Math.PI) * 0.7;
        d.rig.visionMat.color.setHex(0xef4444);
        d.rig.visionMat.opacity = 0.56;
        if (d.stateTimer <= 0) {
          d.state = 'chase';
          d.hopY = 0;
        }
      } else if (d.state === 'chase') {
        anyChasing = true;
        if (this.inSafeZone || (this.inBush && this.isSneaking) || this.mode !== 'playing') {
          d.state = 'confused';
          d.stateTimer = 2.1;
          d.rig.alertMat.map = this.alertQuestionTex;
          d.rig.alertSprite.visible = true;
        } else {
          const dx = this.px - d.x;
          const dz = this.pz - d.z;
          const dist = Math.hypot(dx, dz);
          if (dist < 1.55) {
            d.state = 'tickle';
            d.stateTimer = 1.55;
            this.tickleTimer = 1.55;
            d.rig.alertMat.map = this.alertHappyTex;
            d.rig.alertSprite.visible = true;
            this.sound.playTickleLaugh();
            this.spawnBurst(this.px, this.py + 1.5, this.pz, 18, 0xfacc15);
            this.showToast('Hihi! Digelitik dino lucu!', 'warn', 1.8);
          } else {
            const desiredYaw = Math.atan2(dx, dz);
            d.yaw += normalizeAngle(desiredYaw - d.yaw) * Math.min(1, dt * 7.5);
            let nx = d.x + (dx / dist) * d.chaseSpeed * dt;
            let nz = d.z + (dz / dist) * d.chaseSpeed * dt;
            if (isInRiver(nx, nz, 0.2)) {
              if (!isInRiver(nx, d.z, 0.2)) nz = d.z;
              else if (!isInRiver(d.x, nz, 0.2)) nx = d.x;
              else {
                nx = d.x;
                nz = d.z;
              }
            }
            const res = this.resolveActorObstacles(nx, nz, 1.05);
            d.x = res.x;
            d.z = res.z;
            d.walkPhase += dt * (d.rig.species === 'raptor' ? 12.5 : 9.8);
            if (!sees && dist > d.visionRange * 1.48) {
              d.state = 'confused';
              d.stateTimer = 1.8;
              d.rig.alertMat.map = this.alertQuestionTex;
            }
          }
        }
        d.rig.visionMat.color.setHex(0xef4444);
        d.rig.visionMat.opacity = 0.28 + 0.34 * Math.abs(Math.sin(this.elapsed * 11));
      } else if (d.state === 'confused') {
        d.stateTimer -= dt;
        d.rig.headGroup.rotation.z = Math.sin(this.elapsed * 7) * 0.22;
        d.rig.visionMat.color.setHex(0x38bdf8);
        d.rig.visionMat.opacity = 0.24;
        if (d.stateTimer <= 0) {
          d.state = 'patrol';
          d.rig.headGroup.rotation.z = 0;
          d.rig.alertSprite.visible = false;
        }
      } else if (d.state === 'tickle') {
        d.stateTimer -= dt;
        d.hopY = Math.abs(Math.sin(this.elapsed * 12)) * 0.32;
        d.rig.visionMat.color.setHex(0xfbbf24);
        d.rig.visionMat.opacity = 0.25;
        if (d.stateTimer <= 0) {
          d.state = 'patrol';
          d.hopY = 0;
          const wp = d.waypoints[d.wpIndex];
          d.x = wp.x;
          d.z = wp.z;
          d.rig.alertSprite.visible = false;
        }
      }

      const gy = Math.max(0, groundHeightAt(d.x, d.z));
      d.rig.group.position.set(d.x, gy + d.hopY, d.z);
      d.rig.group.rotation.y = d.yaw;
      d.rig.shadow.position.y = 0.06 - d.hopY;

      const legSwing = Math.sin(d.walkPhase) * 0.45;
      d.rig.legs.forEach((leg, li) => {
        leg.rotation.x = li % 2 === 0 ? legSwing : -legSwing;
      });
      d.rig.arms.forEach((arm, ai) => {
        arm.rotation.x = Math.sin(d.walkPhase * 1.4 + ai) * 0.25;
      });
      d.rig.tailGroup.rotation.y = Math.sin(d.walkPhase * 0.8) * 0.28;
      d.rig.bodyGroup.position.y = Math.abs(Math.sin(d.walkPhase)) * 0.1;
    }

    if (anyChasing !== this.isChased) {
      this.isChased = anyChasing;
      this.sound.setChaseMode(anyChasing);
      this.emitHud(true);
    }
  }

  private updateSafeZones(dt: number): void {
    for (let i = 0; i < this.safeZoneRigs.length; i++) {
      const sz = this.safeZoneRigs[i];
      sz.starRing.rotation.z += dt * (this.isChased ? 1.8 : 0.45);
      sz.glowMat.opacity = this.isChased
        ? 0.42 + Math.sin(this.elapsed * 6.5) * 0.18
        : 0.28 + Math.sin(this.elapsed * 2.2 + i) * 0.06;
      sz.shieldSprite.position.y = 4.65 + Math.sin(this.elapsed * 2.8 + i) * 0.18;
    }
  }

  private updateGuideArrow(): void {
    // Only show the GREEN escape arrow to Safe Zone when actively chased by a dinosaur!
    // NO arrow points toward the hidden target Hijaiyah letter.
    if (this.mode !== 'playing' || !this.isChased || this.inSafeZone) {
      this.guideArrow.visible = false;
      return;
    }

    const safe = this.findNearestSafeZone();
    this.guideMat.color.setHex(0x10b981);
    this.guideMat.emissive.setHex(0x059669);
    this.guideArrow.visible = true;
    this.guideArrow.position.set(this.px, this.py + 0.25 + Math.sin(this.elapsed * 6) * 0.06, this.pz);
    this.guideArrow.rotation.y = Math.atan2(safe.x - this.px, safe.z - this.pz);
  }

  private updateParticles(dt: number): void {
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }
      p.vy -= 12.5 * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.rotation.x += p.rotSpeed * dt;
      p.mesh.rotation.y += p.rotSpeed * dt;
      p.mesh.scale.setScalar(Math.max(0.05, p.life / p.maxLife));
    }

    for (let i = 0; i < this.dustSprites.length; i++) {
      const d = this.dustSprites[i];
      if (!d.active) continue;
      d.life -= dt;
      if (d.life <= 0) {
        d.active = false;
        d.sprite.visible = false;
        continue;
      }
      const prog = 1 - d.life / d.maxLife;
      d.sprite.position.x += d.vx * dt;
      d.sprite.position.y += d.vy * dt;
      d.sprite.position.z += d.vz * dt;
      d.vy *= 0.94;
      d.sprite.scale.setScalar(0.55 + prog * 1.15);
      (d.sprite.material as THREE.SpriteMaterial).opacity = (1 - prog) * 0.48;
    }
  }

  private updateWorldAndCamera(dt: number): void {
    // Drive shader time for water displacement waves, sky cirrus, volumetric clouds, wind & GPU particles
    this.shaderUniforms.uTime.value = this.elapsed;

    if (this.world) {
      for (let i = 0; i < this.world.clouds.length; i++) {
        const c = this.world.clouds[i];
        c.position.x += (0.55 + (i % 3) * 0.22) * dt;
        if (c.position.x > 94) c.position.x = -94;
        // Softly face camera so mid-sky volumetric cloud puffs stay lush from every orbit angle
        c.quaternion.copy(this.camera.quaternion);
      }
    }

    // Decay title→play transition surge and calculate subtle velocity-based edge motion blur + FOV kick
    if (this.titleZoomBoost > 0) {
      this.titleZoomBoost = Math.max(0, this.titleZoomBoost - dt * 1.35);
    }
    const camTurnRate = Math.abs(normalizeAngle(this.camYaw - this.prevCamYaw)) / Math.max(0.001, dt);
    this.prevCamYaw = this.camYaw;

    const airMotion = this.mode === 'playing' ? Math.min(0.45, Math.abs(this.pvy) * 0.05) : 0;
    const sprintMotion = this.mode === 'playing' && this.isSprintingNow ? 0.58 : 0;
    const turnMotion = this.mode === 'playing' ? Math.min(0.48, Math.max(0, camTurnRate - 0.6) * 0.28) : 0;
    const targetBlur = Math.min(1, sprintMotion + airMotion + turnMotion + this.titleZoomBoost * 0.65);
    this.motionIntensity = THREE.MathUtils.damp(this.motionIntensity, targetBlur, 7.5, dt);

    const targetFov = 56 + this.motionIntensity * 7.2;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 7, dt);
      this.camera.updateProjectionMatrix();
    }

    if (this.mode === 'title') {
      this.titleOrbitAngle += dt * 0.14;
      const dist = 46;
      _camTarget.set(Math.sin(this.titleOrbitAngle) * dist, 22.5, Math.cos(this.titleOrbitAngle) * dist);
      _lookAt.set(0, 2.2, -2);
      if (!this.cameraInitialized) {
        this.camera.position.copy(_camTarget);
        _curLookAt.copy(_lookAt);
        this.cameraInitialized = true;
      } else {
        this.camera.position.lerp(_camTarget, 1 - Math.exp(-3 * dt));
        _curLookAt.lerp(_lookAt, 1 - Math.exp(-3 * dt));
      }
      this.camera.lookAt(_curLookAt);
      return;
    }

    const camDist = 10.6;
    const camHeight = 6.2;
    const camX = this.px + Math.sin(this.camYaw) * camDist;
    const camZ = this.pz + Math.cos(this.camYaw) * camDist;
    const camGroundFloor = groundHeightAt(camX, camZ) + 2.4;
    _camTarget.set(
      camX,
      Math.max(camGroundFloor, this.py + camHeight),
      camZ,
    );
    _lookAt.set(this.px, this.py + 1.5, this.pz);

    if (!this.cameraInitialized) {
      this.camera.position.copy(_camTarget);
      _curLookAt.copy(_lookAt);
      this.cameraInitialized = true;
    } else {
      const k = 1 - Math.exp(-6.5 * dt);
      this.camera.position.lerp(_camTarget, k);
      _curLookAt.lerp(_lookAt, k);
    }

    if (this.shakeTimer > 0) {
      this.shakeTimer -= dt;
      this.camera.position.x += (Math.random() - 0.5) * 0.28;
      this.camera.position.y += (Math.random() - 0.5) * 0.22;
    }

    this.camera.lookAt(_curLookAt);
  }

  private tick = (): void => {
    if (this.destroyed) return;
    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;
    this.elapsed += dt;

    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) {
        this.toast = null;
        this.emitHud(true);
      }
    }

    if (this.mode === 'playing') {
      this.updatePlayer(dt);
    } else {
      this.playerRig.body.position.y = Math.sin(this.elapsed * 3) * 0.04;
    }

    this.updateCoins(dt);
    this.updateEnvironmentProps(dt);
    this.updateDinos(dt);
    this.updateSafeZones(dt);
    this.updateGuideArrow();
    this.updateParticles(dt);
    this.updateWorldAndCamera(dt);

    this.emitHud(false);
    this.renderFrame();
    this.scheduleNextFrame();
  };

  private renderFrame(): void {
    const waterY = -0.2;
    const useReflection = this.graphicsQuality === 'high';
    if (
      useReflection &&
      !this.isSoftwareGl &&
      this.world &&
      this.reflectionRT &&
      this.reflectionCam &&
      this.camera.position.y > waterY + 0.05
    ) {
      const reflCam = this.reflectionCam;
      reflCam.fov = this.camera.fov;
      reflCam.aspect = this.camera.aspect;
      reflCam.near = this.camera.near;
      reflCam.far = this.camera.far;
      reflCam.position.set(
        this.camera.position.x,
        2 * waterY - this.camera.position.y,
        this.camera.position.z,
      );
      reflCam.up.set(0, 1, 0);
      reflCam.lookAt(
        _curLookAt.x,
        2 * waterY - _curLookAt.y,
        _curLookAt.z,
      );
      reflCam.updateProjectionMatrix();
      reflCam.updateMatrixWorld();

      this.reflectionMatrix
        .copy(this.biasMatrix)
        .multiply(reflCam.projectionMatrix)
        .multiply(reflCam.matrixWorldInverse);

      const prevWaterVis = this.world.waterMesh.visible;
      this.world.waterMesh.visible = false;
      this.renderer.setRenderTarget(this.reflectionRT);
      this.renderer.clear();
      this.renderer.render(this.scene, reflCam);
      this.renderer.setRenderTarget(null);
      this.world.waterMesh.visible = prevWaterVis;

      this.world.waterMat.uniforms.uReflectionTex.value = this.reflectionRT.texture;
      this.world.waterMat.uniforms.uReflectionMatrix.value.copy(this.reflectionMatrix);
      this.world.waterMat.uniforms.uHasReflection.value = 1;
    } else if (this.world) {
      this.world.waterMat.uniforms.uHasReflection.value = 0;
    }

    if (this.composer && !this.isSoftwareGl && this.graphicsQuality !== 'low') {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.destroyed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private scheduleNextFrame(): void {
    if (this.destroyed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  }

  public dispose(): void {
    this.destroyed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    this.renderer.domElement.removeEventListener('pointerdown', this.handlePointerDown);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
    this.world?.dispose?.();
    this.gpuParticles.dispose();
    this.skyDome.geometry.dispose();
    (this.skyDome.material as THREE.Material).dispose();
    this.cloudDome.geometry.dispose();
    (this.cloudDome.material as THREE.Material).dispose();
    this.pbr.dispose();
    this.reflectionRT?.dispose();
    this.composer?.dispose();
    this.composerRT?.dispose();
    this.sound.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}

export { LEVEL_METAS };
