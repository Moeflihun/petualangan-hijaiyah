import { DinoSpecies, getStageDecoyLetters, getStageLetter, StageLetterInfo } from './hijaiyahData';

export interface ObstacleDef {
  x: number;
  z: number;
  radius: number;
  height: number;
  kind: 'boulder' | 'palm' | 'fernCluster' | 'stump';
  rotation?: number;
}

export interface SafeZoneDef {
  x: number;
  z: number;
  radius: number;
  label: string;
}

export interface BushDef {
  x: number;
  z: number;
  radius: number;
}

export interface TwigPatchDef {
  x: number;
  z: number;
  radius: number;
}

export interface HillDef {
  id: string;
  name: string;
  x: number;
  z: number;
  innerR: number;
  outerR: number;
  height: number;
}

export interface CaveDef {
  id: string;
  name: string;
  x: number;
  z: number;
  /** Direction angle (radians) from cave center pointing out through the entrance: atan2(dx, dz) */
  entranceAngle: number;
  innerRadius: number;
  wallThickness: number;
  height: number;
  crystalHex: number;
}

export interface PlatformDef {
  id: string;
  x: number;
  z: number;
  radius: number;
  topY: number;
  thickness: number;
  kind: 'wood' | 'leaf' | 'stone' | 'pedestal';
}

export interface GiantTreeDef {
  id: string;
  name: string;
  x: number;
  z: number;
  trunkRadius: number;
  deckHeight: number;
}

export interface HiddenSpotDef {
  x: number;
  z: number;
  /** Extra height above ground/platform center (if using platformTopY it overrides groundHeightAt) */
  platformTopY?: number;
  hint: string;
  zone: 'cave' | 'tree' | 'hill' | 'parkour' | 'meadow';
}

export interface DinoSpawnDef {
  species: DinoSpecies;
  waypoints: Array<{ x: number; z: number }>;
  patrolSpeed: number;
  chaseSpeed: number;
  visionRange: number;
  visionHalfAngle: number;
}

export interface LevelMeta {
  id: number; // 1, 2, 3
  title: string;
  shortTag: string;
  subtitle: string;
  themeColor: string;
  skyTop: string;
  skyBottom: string;
  grassHex: number;
}

export const LEVEL_METAS: LevelMeta[] = [
  {
    id: 1,
    title: 'Level 1',
    shortTag: 'Huruf Dasar',
    subtitle: '29 Huruf Iqra 1 (ا – ي)',
    themeColor: '#10b981',
    skyTop: '#38bdf8',
    skyBottom: '#d8f4ff',
    grassHex: 0x62c952,
  },
  {
    id: 2,
    title: 'Level 2',
    shortTag: 'Harakat',
    subtitle: '29 Rintangan Fathah · Kasrah · Dhammah',
    themeColor: '#0ea5e9',
    skyTop: '#2cb5f5',
    skyBottom: '#dcfce7',
    grassHex: 0x58c254,
  },
  {
    id: 3,
    title: 'Level 3',
    shortTag: 'Makhroj',
    subtitle: '29 Rintangan Tempat Keluar Huruf',
    themeColor: '#f59e0b',
    skyTop: '#38bdf8',
    skyBottom: '#fef3c7',
    grassHex: 0x6ac949,
  },
];

// Expanded island dimensions — huge prehistoric adventure!
export const ISLAND_RADIUS = 48;
export const PLAYABLE_RADIUS = 42.5;

export function riverCenterX(z: number): number {
  return Math.sin(z * 0.085) * 4.8 + Math.cos(z * 0.04) * 1.1;
}

export const RIVER_HALF_WIDTH = 2.2;
// Note: North hill at (0, -29) sits above river end; river fades out smoothly inside north hill!
export const BRIDGE_ZS = [-14.0, 2.5, 20.5];
export const BRIDGE_HALF_LENGTH = 2.25;

export function isOnBridge(x: number, z: number): boolean {
  for (let i = 0; i < BRIDGE_ZS.length; i++) {
    const bz = BRIDGE_ZS[i];
    if (Math.abs(z - bz) <= BRIDGE_HALF_LENGTH) {
      const rx = riverCenterX(z);
      if (Math.abs(x - rx) <= RIVER_HALF_WIDTH + 1.9) return true;
    }
  }
  return false;
}

export function isInRiver(x: number, z: number, pad = 0): boolean {
  // River stops before the North Hill slope so players can climb freely!
  if (z < -19.5 || z > ISLAND_RADIUS - 3.5) return false;
  if (isOnBridge(x, z)) return false;
  const rx = riverCenterX(z);
  return Math.abs(x - rx) < RIVER_HALF_WIDTH + pad;
}

// ---------- 3 Climbable Hills (Bukit-Bukit) ----------

export const HILL_DEFS: HillDef[] = [
  { id: 'north', name: 'Bukit Utara', x: 0, z: -29.5, innerR: 5.5, outerR: 13.5, height: 4.8 },
  { id: 'east', name: 'Bukit Timur', x: 27.5, z: -15.5, innerR: 4.8, outerR: 11.8, height: 4.2 },
  { id: 'west', name: 'Bukit Barat', x: -27.5, z: 14.5, innerR: 4.8, outerR: 11.8, height: 4.0 },
];

export function groundHeightAt(x: number, z: number): number {
  const dist = Math.hypot(x, z);
  const rx = riverCenterX(z);
  const rDist = Math.abs(x - rx);

  // Sum hill elevation (smooth plateau domes!)
  let hillElev = 0;
  for (let i = 0; i < HILL_DEFS.length; i++) {
    const h = HILL_DEFS[i];
    const hd = Math.hypot(x - h.x, z - h.z);
    if (hd < h.outerR) {
      if (hd <= h.innerR) {
        hillElev = Math.max(hillElev, h.height);
      } else {
        const t = 1 - (hd - h.innerR) / (h.outerR - h.innerR);
        const smooth = t * t * (3 - 2 * t);
        hillElev = Math.max(hillElev, h.height * smooth);
      }
    }
  }

  // Dip river bed where river exists (away from North hill)
  if (z >= -19.5 && z <= ISLAND_RADIUS - 3.5 && dist < ISLAND_RADIUS - 2 && rDist < RIVER_HALF_WIDTH + 0.95) {
    const t = Math.min(1, rDist / (RIVER_HALF_WIDTH + 0.95));
    const dip = -0.62 * (1 - t * t);
    if (dist > PLAYABLE_RADIUS) {
      const beachT = Math.min(1, (dist - PLAYABLE_RADIUS) / (ISLAND_RADIUS - PLAYABLE_RADIUS));
      return dip * (1 - beachT) - beachT * 1.4;
    }
    return dip + hillElev * 0.15;
  }

  const gentleWave =
    (Math.sin(x * 0.11) * Math.cos(z * 0.11) * 0.18 + Math.sin((x + z) * 0.07) * 0.08) *
    (dist < PLAYABLE_RADIUS ? 1 : 0.3);

  const base = Math.max(0, gentleWave + 0.05) + hillElev;

  if (dist > PLAYABLE_RADIUS) {
    const t = Math.min(1, (dist - PLAYABLE_RADIUS) / (ISLAND_RADIUS - PLAYABLE_RADIUS));
    const smooth = t * t * (3 - 2 * t);
    return base * (1 - smooth) - smooth * 1.7;
  }

  return base;
}

// ---------- 3 Enterable Caves (Goa-Goa) ----------

export const CAVE_DEFS: CaveDef[] = [
  {
    id: 'east_cave',
    name: 'Goa Kristal Timur',
    x: 29.0,
    z: 13.0,
    entranceAngle: Math.atan2(-1, -0.25), // Opens West toward central meadow
    innerRadius: 4.5,
    wallThickness: 1.5,
    height: 6.2,
    crystalHex: 0x38bdf8,
  },
  {
    id: 'west_cave',
    name: 'Goa Pakis Barat',
    x: -28.0,
    z: -14.0,
    entranceAngle: Math.atan2(1, 0.25), // Opens East toward central meadow
    innerRadius: 4.5,
    wallThickness: 1.5,
    height: 6.0,
    crystalHex: 0x34d399,
  },
  {
    id: 'north_cave',
    name: 'Goa Bintang Utara',
    x: -18.5,
    z: -28.0,
    entranceAngle: Math.atan2(0.35, 1), // Opens South toward valley
    innerRadius: 4.3,
    wallThickness: 1.45,
    height: 5.9,
    crystalHex: 0xa78bfa,
  },
];

export interface CaveWallCircle {
  x: number;
  z: number;
  radius: number;
}

/** Precomputed curved cave wall collision circles leaving a generous open entrance mouth */
export const CAVE_WALL_COLLIDERS: CaveWallCircle[] = (() => {
  const out: CaveWallCircle[] = [];
  const segCount = 12;
  for (const c of CAVE_DEFS) {
    const rCenter = c.innerRadius + c.wallThickness * 0.52;
    for (let i = 0; i < segCount; i++) {
      const a = (i / segCount) * Math.PI * 2;
      let diff = a - c.entranceAngle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      // Leave wide open entrance (~92 degrees arc)
      if (Math.abs(diff) < 0.8) continue;
      out.push({
        x: c.x + Math.sin(a) * rCenter,
        z: c.z + Math.cos(a) * rCenter,
        radius: 1.5,
      });
    }
  }
  return out;
})();

export function isInsideCave(x: number, z: number): CaveDef | null {
  for (let i = 0; i < CAVE_DEFS.length; i++) {
    const c = CAVE_DEFS[i];
    if (Math.hypot(x - c.x, z - c.z) <= c.innerRadius - 0.15) return c;
  }
  return null;
}

// ---------- Giant Climbable Canopy Trees & Jumpable 3D Platforms ----------

export const GIANT_TREES: GiantTreeDef[] = [
  {
    id: 'tree_east',
    name: 'Pohon Raksasa Timur',
    x: 18.0,
    z: 22.0,
    trunkRadius: 1.35,
    deckHeight: 5.0,
  },
  {
    id: 'tree_west',
    name: 'Pohon Raksasa Barat',
    x: -17.5,
    z: 26.0,
    trunkRadius: 1.3,
    deckHeight: 4.8,
  },
];

export const PLATFORM_DEFS: PlatformDef[] = [
  // Giant East Tree spiral jump pads (base ground ~0.1 -> step 1.2 -> 2.4 -> 3.6 -> 4.9 canopy deck!)
  { id: 'te_1', x: 14.8, z: 22.0, radius: 1.65, topY: 1.25, thickness: 0.45, kind: 'wood' },
  { id: 'te_2', x: 16.0, z: 19.0, radius: 1.65, topY: 2.45, thickness: 0.45, kind: 'leaf' },
  { id: 'te_3', x: 19.5, z: 18.8, radius: 1.65, topY: 3.65, thickness: 0.45, kind: 'wood' },
  { id: 'te_4', x: 21.4, z: 22.2, radius: 1.65, topY: 4.55, thickness: 0.45, kind: 'leaf' },
  { id: 'te_top', x: 18.0, z: 22.0, radius: 3.05, topY: 5.15, thickness: 0.55, kind: 'wood' },

  // Giant West Tree spiral jump pads
  { id: 'tw_1', x: -14.3, z: 26.0, radius: 1.65, topY: 1.25, thickness: 0.45, kind: 'wood' },
  { id: 'tw_2', x: -15.6, z: 22.9, radius: 1.65, topY: 2.45, thickness: 0.45, kind: 'leaf' },
  { id: 'tw_3', x: -19.2, z: 22.9, radius: 1.65, topY: 3.6, thickness: 0.45, kind: 'wood' },
  { id: 'tw_4', x: -20.8, z: 26.0, radius: 1.65, topY: 4.45, thickness: 0.45, kind: 'leaf' },
  { id: 'tw_top', x: -17.5, z: 26.0, radius: 2.95, topY: 5.0, thickness: 0.55, kind: 'wood' },

  // Sky Stepping Stone Parkour Tower (South-East meadow -> high pedestal!)
  { id: 'pk_1', x: 14.0, z: -22.5, radius: 1.6, topY: 1.35, thickness: 1.4, kind: 'stone' },
  { id: 'pk_2', x: 16.9, z: -25.0, radius: 1.55, topY: 2.55, thickness: 2.6, kind: 'stone' },
  { id: 'pk_3', x: 14.5, z: -28.0, radius: 1.55, topY: 3.75, thickness: 3.8, kind: 'stone' },
  { id: 'pk_top', x: 10.9, z: -28.0, radius: 2.05, topY: 4.9, thickness: 4.9, kind: 'pedestal' },

  // High Summit Pedestals on top of each hill (must jump to reach the Hijaiyah coin!)
  { id: 'hill_n_step', x: 3.2, z: -29.5, radius: 1.65, topY: 5.9, thickness: 1.15, kind: 'stone' },
  { id: 'hill_n_top', x: 0.0, z: -29.5, radius: 2.1, topY: 7.05, thickness: 2.3, kind: 'pedestal' },

  { id: 'hill_e_top', x: 27.5, z: -15.5, radius: 2.05, topY: 5.45, thickness: 1.3, kind: 'pedestal' },
  { id: 'hill_w_top', x: -27.5, z: 14.5, radius: 2.05, topY: 5.25, thickness: 1.3, kind: 'pedestal' },

  // Extra bouncy stone ledges near the river canyon for exciting escape jumps!
  { id: 'rv_step_1', x: 7.4, z: 11.2, radius: 1.6, topY: 1.25, thickness: 1.3, kind: 'stone' },
  { id: 'rv_step_2', x: -7.8, z: -7.2, radius: 1.6, topY: 1.25, thickness: 1.3, kind: 'stone' },
];

/**
 * Returns the highest valid standing surface (terrain OR jumpable 3D platform) under (x, z)
 * that is at or below feetY + 0.55 so jumping cleanly snaps onto platforms without teleporting up!
 */
export function getSupportSurfaceY(x: number, z: number, feetY: number): number {
  let best = Math.max(0.02, groundHeightAt(x, z));
  for (let i = 0; i < PLATFORM_DEFS.length; i++) {
    const p = PLATFORM_DEFS[i];
    if (Math.hypot(x - p.x, z - p.z) <= p.radius + 0.32) {
      if (p.topY <= feetY + 0.55 && p.topY > best) {
        best = p.topY;
      }
    }
  }
  return best;
}

// ---------- Island Obstacles (boulders, palms, stumps, ferns) ----------

export const ISLAND_OBSTACLES: ObstacleDef[] = [
  // Inner hiding boulders
  { x: -11.5, z: -2.0, radius: 2.0, height: 2.2, kind: 'boulder', rotation: 0.4 },
  { x: -12.8, z: 10.5, radius: 1.85, height: 2.0, kind: 'boulder', rotation: 1.3 },
  { x: -8.5, z: -16.5, radius: 1.9, height: 2.1, kind: 'boulder', rotation: 2.2 },
  { x: 10.5, z: -3.2, radius: 2.05, height: 2.3, kind: 'boulder', rotation: 0.9 },
  { x: 12.2, z: 9.8, radius: 1.85, height: 2.0, kind: 'boulder', rotation: 1.8 },
  { x: 16.5, z: 3.2, radius: 1.75, height: 1.95, kind: 'boulder', rotation: 2.1 },
  { x: -16.8, z: 3.8, radius: 1.7, height: 1.9, kind: 'boulder', rotation: 0.2 },

  // Outer wild boulders
  { x: 24.5, z: 30.0, radius: 2.1, height: 2.3, kind: 'boulder', rotation: 0.7 },
  { x: -24.5, z: 31.5, radius: 2.0, height: 2.2, kind: 'boulder', rotation: 1.9 },
  { x: 35.5, z: -4.0, radius: 2.2, height: 2.5, kind: 'boulder', rotation: 2.5 },
  { x: -35.5, z: 3.5, radius: 2.1, height: 2.4, kind: 'boulder', rotation: 0.5 },
  { x: 12.0, z: 32.5, radius: 1.9, height: 2.1, kind: 'boulder', rotation: 1.1 },
  { x: -8.5, z: 33.0, radius: 1.9, height: 2.1, kind: 'boulder', rotation: 2.8 },
  { x: 33.0, z: 25.5, radius: 2.0, height: 2.2, kind: 'boulder', rotation: 1.4 },

  // Palms around inner & outer meadows
  { x: -20.5, z: -6.5, radius: 0.72, height: 5.5, kind: 'palm', rotation: 0.3 },
  { x: -19.5, z: 11.2, radius: 0.7, height: 5.2, kind: 'palm', rotation: 2.4 },
  { x: -6.5, z: 18.2, radius: 0.72, height: 5.8, kind: 'palm', rotation: 0.8 },
  { x: 7.4, z: 17.6, radius: 0.7, height: 5.3, kind: 'palm', rotation: 1.9 },
  { x: -9.2, z: 3.4, radius: 0.65, height: 5.1, kind: 'palm', rotation: 2.1 },
  { x: 8.8, z: 2.8, radius: 0.65, height: 5.2, kind: 'palm', rotation: 0.6 },
  { x: 22.8, z: -5.2, radius: 0.72, height: 5.9, kind: 'palm', rotation: 1.2 },
  { x: -22.5, z: 2.2, radius: 0.7, height: 5.4, kind: 'palm', rotation: 2.7 },
  { x: 5.8, z: 34.0, radius: 0.72, height: 6.1, kind: 'palm', rotation: 0.9 },
  { x: -5.2, z: 35.5, radius: 0.72, height: 5.8, kind: 'palm', rotation: 2.2 },
  { x: 29.0, z: 29.5, radius: 0.72, height: 5.6, kind: 'palm', rotation: 1.5 },
  { x: -31.5, z: 26.5, radius: 0.72, height: 5.7, kind: 'palm', rotation: 0.4 },
  { x: 37.5, z: -12.0, radius: 0.72, height: 5.9, kind: 'palm', rotation: 2.0 },
  { x: -37.0, z: -11.5, radius: 0.72, height: 5.7, kind: 'palm', rotation: 1.1 },
  { x: 18.8, z: -34.0, radius: 0.72, height: 6.0, kind: 'palm', rotation: 2.6 },
  { x: 33.5, z: -26.5, radius: 0.72, height: 5.5, kind: 'palm', rotation: 0.7 },

  // Stumps
  { x: -14.6, z: -5.4, radius: 0.9, height: 1.1, kind: 'stump', rotation: 0.4 },
  { x: 14.4, z: -5.6, radius: 0.9, height: 1.1, kind: 'stump', rotation: 1.5 },
  { x: 21.0, z: 8.5, radius: 0.9, height: 1.15, kind: 'stump', rotation: 2.2 },

  // Giant Fern clusters along wild rim
  { x: -37.5, z: 16.5, radius: 0.95, height: 1.65, kind: 'fernCluster', rotation: 0.3 },
  { x: 38.2, z: 18.0, radius: 0.95, height: 1.65, kind: 'fernCluster', rotation: 1.2 },
  { x: -12.5, z: 37.5, radius: 0.95, height: 1.55, kind: 'fernCluster', rotation: 2.1 },
  { x: 14.2, z: 37.0, radius: 0.95, height: 1.6, kind: 'fernCluster', rotation: 0.9 },
  { x: 26.5, z: -31.5, radius: 0.95, height: 1.6, kind: 'fernCluster', rotation: 1.8 },
  { x: -31.0, z: -26.5, radius: 0.95, height: 1.6, kind: 'fernCluster', rotation: 2.5 },
];

export const BUSH_SPOTS: BushDef[] = [
  { x: -7.8, z: -3.2, radius: 1.9 },
  { x: -9.8, z: 7.4, radius: 1.85 },
  { x: -13.2, z: -10.6, radius: 1.85 },
  { x: 7.2, z: -5.4, radius: 1.9 },
  { x: 10.6, z: 5.6, radius: 1.9 },
  { x: 14.8, z: -10.4, radius: 1.85 },
  { x: -4.2, z: 11.6, radius: 1.8 },
  { x: 8.6, z: 14.8, radius: 1.85 },
  // Extra bushes in the expanded wilds & hill slopes!
  { x: 21.5, z: 14.5, radius: 1.9 },
  { x: -20.5, z: -14.5, radius: 1.9 },
  { x: -2.5, z: 25.5, radius: 1.9 },
  { x: -12.5, z: -21.5, radius: 1.85 },
  { x: 21.5, z: -12.5, radius: 1.85 },
  { x: -20.5, z: 19.5, radius: 1.85 },
];

export const TWIG_PATCHES: TwigPatchDef[] = [
  { x: -10.8, z: -6.0, radius: 1.9 },
  { x: 11.6, z: 1.8, radius: 1.95 },
  { x: -6.5, z: 13.0, radius: 1.8 },
  { x: 18.8, z: -9.5, radius: 1.9 },
  { x: 18.5, z: 11.5, radius: 1.85 },
  { x: -17.5, z: -11.5, radius: 1.85 },
  { x: 9.5, z: 23.5, radius: 1.85 },
  { x: -12.5, z: 21.5, radius: 1.85 },
];

export const DEFAULT_SAFE_ZONES: SafeZoneDef[] = [
  { x: -14.5, z: 0.5, radius: 3.0, label: 'Titik Aman Barat' },
  { x: 14.2, z: -0.2, radius: 3.0, label: 'Titik Aman Timur' },
  { x: -1.8, z: 18.5, radius: 3.0, label: 'Titik Aman Selatan' },
  { x: 0.0, z: -16.8, radius: 2.9, label: 'Titik Aman Lembah Utara' },
];

// ---------- Exciting Hidden & Hard-to-Reach Target Coin Spots ----------

export const HIDDEN_COIN_SPOTS: HiddenSpotDef[] = [
  // Caves (3)
  {
    x: 29.0,
    z: 13.0,
    hint: 'Tersembunyi di dalam Goa Kristal Timur!',
    zone: 'cave',
  },
  {
    x: -28.0,
    z: -14.0,
    hint: 'Tersembunyi di dalam Goa Pakis Barat!',
    zone: 'cave',
  },
  {
    x: -18.5,
    z: -28.0,
    hint: 'Tersembunyi di dalam Goa Bintang Utara!',
    zone: 'cave',
  },
  // Giant Climbable Canopy Trees (2)
  {
    x: 18.0,
    z: 22.0,
    platformTopY: 5.15,
    hint: 'Di atas Pohon Raksasa Timur! Lompat naik!',
    zone: 'tree',
  },
  {
    x: -17.5,
    z: 26.0,
    platformTopY: 5.0,
    hint: 'Di atas Pohon Raksasa Barat! Lompat naik!',
    zone: 'tree',
  },
  // Sky Stepping Stone Parkour Tower (1)
  {
    x: 10.9,
    z: -28.0,
    platformTopY: 4.9,
    hint: 'Di puncak Menara Batu Lompat! Ayo parkour!',
    zone: 'parkour',
  },
  // Hilltop Summit Pedestals (3)
  {
    x: 0.0,
    z: -29.5,
    platformTopY: 7.05,
    hint: 'Di puncak tertinggi Bukit Utara! Naik & lompat!',
    zone: 'hill',
  },
  {
    x: 27.5,
    z: -15.5,
    platformTopY: 5.45,
    hint: 'Di puncak Bukit Timur! Hati-hati dino!',
    zone: 'hill',
  },
  {
    x: -27.5,
    z: 14.5,
    platformTopY: 5.25,
    hint: 'Di puncak Bukit Barat! Lompat ke batu!',
    zone: 'hill',
  },
  // Wild Outer Meadow & Ridge Hiding Spots (7)
  {
    x: 26.0,
    z: 24.5,
    hint: 'Di balik bukit tenggara yang dijaga dino!',
    zone: 'meadow',
  },
  {
    x: -26.0,
    z: 27.5,
    hint: 'Di rimba barat daya dekat Pohon Raksasa!',
    zone: 'meadow',
  },
  {
    x: 33.0,
    z: -1.5,
    hint: 'Di tepi tebing timur dekat Goa Kristal!',
    zone: 'meadow',
  },
  {
    x: -33.0,
    z: -3.5,
    hint: 'Di tepi tebing barat dekat Goa Pakis!',
    zone: 'meadow',
  },
  {
    x: 22.5,
    z: -27.5,
    hint: 'Di lembah timur laut di balik Bukit Timur!',
    zone: 'meadow',
  },
  {
    x: 9.5,
    z: 30.0,
    hint: 'Di padang selatan yang dijaga kawanan dino!',
    zone: 'meadow',
  },
  {
    x: -11.5,
    z: -14.5,
    hint: 'Di balik batu besar dekat lembah utara!',
    zone: 'meadow',
  },
];

// ---------- Expanded Patrol Loops (Verified obstacle/river/cave clear!) ----------

const PATROL_EAST_CORE: Array<{ x: number; z: number }> = [
  { x: 7.5, z: -7.5 },
  { x: 14.0, z: -10.5 },
  { x: 19.6, z: -4.0 },
  { x: 19.6, z: 6.0 },
  { x: 13.5, z: 6.3 },
  { x: 7.2, z: 6.3 },
  { x: 6.5, z: -1.0 },
];

const PATROL_WEST_CORE: Array<{ x: number; z: number }> = [
  { x: -6.8, z: -9.8 },
  { x: -12.6, z: -8.6 },
  { x: -15.5, z: -10.2 },
  { x: -12.6, z: -8.6 },
  { x: -6.8, z: -9.8 },
  { x: -6.2, z: -2.0 },
  { x: -6.4, z: 6.6 },
  { x: -12.2, z: 6.2 },
  { x: -13.5, z: 2.0 },
  { x: -12.2, z: 6.2 },
  { x: -6.4, z: 6.6 },
];

const PATROL_EAST_WILD: Array<{ x: number; z: number }> = [
  { x: 20.5, z: 14.5 },
  { x: 23.0, z: 18.5 },
  { x: 27.5, z: 23.5 },
  { x: 21.5, z: 28.5 },
  { x: 11.5, z: 28.0 },
  { x: 11.0, z: 21.0 },
  { x: 14.5, z: 15.0 },
];

const PATROL_WEST_WILD: Array<{ x: number; z: number }> = [
  { x: -13.5, z: 19.5 },
  { x: -10.0, z: 26.5 },
  { x: -14.5, z: 32.0 },
  { x: -24.5, z: 26.5 },
  { x: -29.5, z: 22.5 },
  { x: -21.0, z: 19.0 },
];

const PATROL_NORTH_VALLEY: Array<{ x: number; z: number }> = [
  { x: -9.5, z: -20.5 },
  { x: -14.5, z: -22.5 },
  { x: -9.5, z: -20.5 },
  { x: -2.0, z: -21.0 },
  { x: 8.5, z: -20.0 },
  { x: 17.0, z: -19.5 },
  { x: 8.5, z: -20.0 },
  { x: -2.0, z: -21.0 },
];

const PATROL_EAST_CLIFF: Array<{ x: number; z: number }> = [
  { x: 23.5, z: 1.5 },
  { x: 28.0, z: 3.5 },
  { x: 31.5, z: -1.5 },
  { x: 31.0, z: -7.5 },
  { x: 25.0, z: -9.0 },
  { x: 19.5, z: -7.5 },
];

const PATROL_SOUTH_MEADOW: Array<{ x: number; z: number }> = [
  { x: -8.5, z: 25.5 },
  { x: -2.0, z: 26.5 },
  { x: -2.5, z: 31.5 },
  { x: -7.5, z: 29.8 },
];

const PATROL_WEST_CLIFF: Array<{ x: number; z: number }> = [
  { x: -24.5, z: -5.5 },
  { x: -30.5, z: -5.0 },
  { x: -32.5, z: 1.5 },
  { x: -29.0, z: 6.5 },
  { x: -20.2, z: 6.5 },
  { x: -20.0, z: -1.0 },
];

const ALL_PATROL_ROUTES: Array<{ species: DinoSpecies; waypoints: Array<{ x: number; z: number }> }> = [
  { species: 'trex', waypoints: PATROL_EAST_CORE },
  { species: 'triceratops', waypoints: PATROL_WEST_CORE },
  { species: 'raptor', waypoints: PATROL_EAST_WILD },
  { species: 'trex', waypoints: PATROL_NORTH_VALLEY },
  { species: 'raptor', waypoints: PATROL_WEST_WILD },
  { species: 'triceratops', waypoints: PATROL_EAST_CLIFF },
  { species: 'raptor', waypoints: PATROL_SOUTH_MEADOW },
  { species: 'trex', waypoints: PATROL_WEST_CLIFF },
];

export interface DynamicStageData {
  levelMeta: LevelMeta;
  stageIndex: number; // 0..28
  targetLetter: StageLetterInfo;
  targetPos: { x: number; z: number };
  targetPlatformTopY?: number;
  targetHint: string;
  targetZone: HiddenSpotDef['zone'];
  decoys: Array<{ letter: StageLetterInfo; x: number; z: number; platformTopY?: number }>;
  playerSpawn: { x: number; z: number };
  safeZones: SafeZoneDef[];
  dinos: DinoSpawnDef[];
}

export function generateStageData(levelId: number, stageIndex: number): DynamicStageData {
  const clampedLevel = Math.max(1, Math.min(3, levelId));
  const clampedStage = ((stageIndex % 29) + 29) % 29;
  const levelMeta = LEVEL_METAS[clampedLevel - 1];
  const targetLetter = getStageLetter(clampedLevel, clampedStage);
  const decoyLetters = getStageDecoyLetters(clampedLevel, clampedStage);

  // Rotate spawn safe zone across all 4 safe zones
  const spawnZone = DEFAULT_SAFE_ZONES[clampedStage % DEFAULT_SAFE_ZONES.length];

  // Prioritize the HARDEST hidden & elevated spots (caves, giant canopy trees, parkour tower, hilltop pedestals!)
  const hardIndices = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
  const hardPos = (clampedStage * 3 + (clampedLevel - 1) * 5) % hardIndices.length;
  let spotIdx = hardIndices[hardPos];
  let targetSpot = HIDDEN_COIN_SPOTS[spotIdx];
  // Ensure target spot isn't right next to spawn
  if (Math.hypot(targetSpot.x - spawnZone.x, targetSpot.z - spawnZone.z) < 16) {
    spotIdx = hardIndices[(hardPos + 4) % hardIndices.length];
    targetSpot = HIDDEN_COIN_SPOTS[spotIdx];
  }

  // Place 3–5 tempting decoy coins across OTHER spots (including caves, trees, hills!)
  const decoyCount = Math.min(decoyLetters.length, clampedStage < 10 ? 2 : clampedStage < 20 ? 3 : 4);
  const decoys: Array<{ letter: StageLetterInfo; x: number; z: number; platformTopY?: number }> = [];
  const used = new Set<string>([`${targetSpot.x},${targetSpot.z}`]);
  for (let i = 0; i < decoyCount; i++) {
    let pickIdx = (spotIdx + 2 + i * 3) % HIDDEN_COIN_SPOTS.length;
    for (let attempt = 0; attempt < HIDDEN_COIN_SPOTS.length; attempt++) {
      const cand = HIDDEN_COIN_SPOTS[pickIdx];
      const key = `${cand.x},${cand.z}`;
      if (!used.has(key) && Math.hypot(cand.x - spawnZone.x, cand.z - spawnZone.z) >= 8) {
        used.add(key);
        decoys.push({
          letter: decoyLetters[i],
          x: cand.x,
          z: cand.z,
          platformTopY: cand.platformTopY,
        });
        break;
      }
      pickIdx = (pickIdx + 1) % HIDDEN_COIN_SPOTS.length;
    }
  }

  // MUCH MORE CHALLENGING DINO PACKS!
  // Pos 1–4: 2 dinos | Pos 5–11: 3 dinos | Pos 12–19: 4 dinos | Pos 20–29: 5–6 dinos!
  let dinoCount = 2;
  if (clampedStage >= 4) dinoCount = 3;
  if (clampedStage >= 11) dinoCount = 4;
  if (clampedStage >= 19) dinoCount = 5;
  if (clampedLevel >= 2 && clampedStage >= 15) dinoCount = Math.min(6, dinoCount + 1);
  if (clampedLevel === 3 && clampedStage >= 8) dinoCount = Math.min(6, dinoCount + 1);

  const speedBoost = (clampedLevel - 1) * 0.28 + (clampedStage / 28) * 0.72;
  const rangeBoost = (clampedLevel - 1) * 0.55 + (clampedStage / 28) * 1.35;

  const dinos: DinoSpawnDef[] = [];
  for (let i = 0; i < dinoCount; i++) {
    const route = ALL_PATROL_ROUTES[(i + clampedStage + clampedLevel - 1) % ALL_PATROL_ROUTES.length];
    // Vary dino species for lively visual variety
    const speciesList: DinoSpecies[] = ['trex', 'triceratops', 'raptor'];
    const species = i % 3 === 2 ? 'raptor' : speciesList[(i + clampedStage) % speciesList.length];
    const isRaptor = species === 'raptor';
    dinos.push({
      species,
      waypoints: route.waypoints,
      patrolSpeed: (isRaptor ? 2.95 : 2.55) + speedBoost,
      chaseSpeed: (isRaptor ? 4.85 : 4.4) + speedBoost,
      visionRange: (isRaptor ? 8.6 : 8.1) + rangeBoost,
      visionHalfAngle: isRaptor ? 0.5 : 0.53,
    });
  }

  return {
    levelMeta,
    stageIndex: clampedStage,
    targetLetter,
    targetPos: { x: targetSpot.x, z: targetSpot.z },
    targetPlatformTopY: targetSpot.platformTopY,
    targetHint: targetSpot.hint,
    targetZone: targetSpot.zone,
    decoys,
    playerSpawn: { x: spawnZone.x, z: spawnZone.z },
    safeZones: DEFAULT_SAFE_ZONES,
    dinos,
  };
}

// ---------- Automatic Progress Save (localStorage) ----------

export interface SavedProgress {
  stars: number;
  lastLevelId: number;
  lastStageIndex: number;
  completed: Record<number, number[]>; // levelId -> array of completed stageIndices (0..28)
}

const PROGRESS_KEY = 'hijaiyah_dino_progress_v2';

export function isLevelUnlocked(
  levelId: number,
  completed: Record<number, number[]>,
): boolean {
  if (levelId <= 1) return true;
  const prevDone = completed[levelId - 1] ?? [];
  return prevDone.length >= 29;
}

export function isStageUnlocked(
  levelId: number,
  stageIndex: number,
  completed: Record<number, number[]>,
): boolean {
  if (!isLevelUnlocked(levelId, completed)) return false;
  if (stageIndex <= 0) return true;
  const arr = completed[levelId] ?? [];
  return arr.includes(stageIndex - 1);
}

export function loadProgress(): SavedProgress {
  try {
    const raw = window.localStorage.getItem(PROGRESS_KEY);
    if (!raw) {
      return { stars: 0, lastLevelId: 1, lastStageIndex: 0, completed: { 1: [], 2: [], 3: [] } };
    }
    const parsed = JSON.parse(raw) as Partial<SavedProgress>;
    const completed: Record<number, number[]> = {
      1: Array.isArray(parsed.completed?.[1]) ? parsed.completed[1] : [],
      2: Array.isArray(parsed.completed?.[2]) ? parsed.completed[2] : [],
      3: Array.isArray(parsed.completed?.[3]) ? parsed.completed[3] : [],
    };
    let lastLevelId =
      parsed.lastLevelId && [1, 2, 3].includes(parsed.lastLevelId) ? parsed.lastLevelId : 1;
    while (lastLevelId > 1 && !isLevelUnlocked(lastLevelId, completed)) {
      lastLevelId--;
    }
    let lastStageIndex =
      typeof parsed.lastStageIndex === 'number'
        ? Math.max(0, Math.min(28, parsed.lastStageIndex))
        : 0;
    while (lastStageIndex > 0 && !isStageUnlocked(lastLevelId, lastStageIndex, completed)) {
      lastStageIndex--;
    }
    return {
      stars: typeof parsed.stars === 'number' && parsed.stars >= 0 ? parsed.stars : 0,
      lastLevelId,
      lastStageIndex,
      completed,
    };
  } catch {
    return { stars: 0, lastLevelId: 1, lastStageIndex: 0, completed: { 1: [], 2: [], 3: [] } };
  }
}

export function saveProgress(p: SavedProgress): void {
  try {
    window.localStorage.setItem(PROGRESS_KEY, JSON.stringify(p));
  } catch {
    // Ignore storage quota errors safely
  }
}
