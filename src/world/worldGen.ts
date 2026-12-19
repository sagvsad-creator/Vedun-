export type BiomeId = 'okolitsa' | 'dense_forest' | 'barrow_mire' | 'field_road';

export type NestTemplateId =
  | 'brook_crossing'
  | 'blighted_grove'
  | 'forest_shelter'
  | 'apiary_hollow'
  | 'stake_shrine'
  | 'windfall'
  | 'drowned_hut';

export type FloraSpecies =
  | 'spruce_straight'
  | 'spruce_crooked'
  | 'spruce_dry'
  | 'birch'
  | 'alder'
  | 'willow'
  | 'stump'
  | 'bush'
  | 'reed'
  | 'cross'
  | 'haystack'
  | 'felled_log';

export interface SplitWorldSeeds {
  masterSeed: number;
  terrainSeed: number;
  floraSeed: number;
  nestSeed: number;
  contractSeed: number;
  echoSeed: number;
}

export interface WorldAnchor {
  id: string;
  x: number;
  z: number;
  radius: number;
  biome: BiomeId;
  act: 0 | 1 | 2 | 3;
  nameRu: string;
  nameEn: string;
}

export interface WorldNest {
  id: string;
  template: NestTemplateId;
  x: number;
  z: number;
  yaw: number;
  biome: BiomeId;
  hostType: 'none' | 'npc' | 'fauna' | 'beast';
  hostVariant: string;
  radius: number;
  discovered: boolean;
  harvested: boolean;
}

export interface FloraInstanceSpec {
  species: FloraSpecies;
  x: number;
  z: number;
  yaw: number;
  scale: number;
  tiltX: number;
  tiltZ: number;
  tintDelta: number; // -0.05..+0.05 HSL lightness shift
  hasHive?: boolean;
}

export const WORLD_RADIUS = 220;
export const CHUNK_SIZE = 64;

export function createSplitSeeds(masterSeed = 74129): SplitWorldSeeds {
  const s = masterSeed >>> 0;
  return {
    masterSeed: s,
    terrainSeed: (s ^ 0x9e3779b9) >>> 0,
    floraSeed: (s ^ 0x85ebca6b) >>> 0,
    nestSeed: (s ^ 0xc2b2ae35) >>> 0,
    contractSeed: (s ^ 0x27d4eb2f) >>> 0,
    echoSeed: (s ^ 0x165667b1) >>> 0,
  };
}

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashCoords(seed: number, a: number, b: number): number {
  let h = (seed ^ Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263)) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  return (h ^ (h >>> 16)) >>> 0;
}

export const WORLD_ANCHORS: readonly WorldAnchor[] = [
  { id: 'village_hub', x: 0, z: 4.5, radius: 18, biome: 'okolitsa', act: 1, nameRu: 'Околица Выгонь', nameEn: 'Vygon Outskirts' },
  { id: 'smithy_doroga', x: -13.5, z: 10.5, radius: 7, biome: 'okolitsa', act: 1, nameRu: 'Кузня Дороги', nameEn: "Doroga's Smithy" },
  { id: 'village_well', x: 5.5, z: 10.2, radius: 6, biome: 'okolitsa', act: 1, nameRu: 'Колодец с ребятами', nameEn: 'Village Well' },
  { id: 'miroslav_barn', x: -17.5, z: -3.5, radius: 7, biome: 'okolitsa', act: 1, nameRu: 'Амбар Мирослава', nameEn: "Miroslav's Barn" },
  { id: 'zbruch_shrine', x: 0, z: -7.5, radius: 8, biome: 'okolitsa', act: 2, nameRu: 'Капище Збруча', nameEn: 'Zbruch Shrine' },
  { id: 'dam_sluice', x: -0.6, z: -11.6, radius: 7, biome: 'okolitsa', act: 1, nameRu: 'Плотина у мельницы', nameEn: 'Mill Dam' },
  { id: 'barrow_old', x: -7.2, z: -16.8, radius: 8, biome: 'barrow_mire', act: 1, nameRu: 'Старый курган', nameEn: 'Old Barrow' },
  { id: 'perun_circle', x: 28, z: -6, radius: 9, biome: 'okolitsa', act: 1, nameRu: 'Камни Перуна', nameEn: 'Perun Stone Circle' },
  { id: 'watchpost', x: -29, z: 8, radius: 9, biome: 'okolitsa', act: 1, nameRu: 'Покосившийся острог', nameEn: 'Ruined Watchpost' },
  { id: 'cairn_south', x: 14, z: 24, radius: 8, biome: 'field_road', act: 1, nameRu: 'Перекрёсток Лисы', nameEn: "Fox's Crossroads" },
  { id: 'dolmen_north', x: -18, z: -36, radius: 9, biome: 'dense_forest', act: 2, nameRu: 'Северный дольмен', nameEn: 'Northern Dolmen' },
  { id: 'willow_shrine', x: 32, z: 22, radius: 9, biome: 'okolitsa', act: 1, nameRu: 'Ивовая криница', nameEn: 'Willow Hollow' },
  { id: 'kolobok_pasture', x: 46, z: 48, radius: 12, biome: 'okolitsa', act: 1, nameRu: 'Стога на выгоне', nameEn: 'Pasture Haystacks' },
  { id: 'izba_yaga', x: 74, z: -84, radius: 15, biome: 'dense_forest', act: 2, nameRu: 'Избушка на курьих ножках', nameEn: "Threshold Keeper's Hut" },
  { id: 'sunken_barrow_deep', x: -88, z: -112, radius: 16, biome: 'barrow_mire', act: 3, nameRu: 'Затопленный курган (Дно)', nameEn: 'Flooded Barrow (The Bottom)' },
];

export const ROAD_PATHS: readonly (readonly [number, number][])[] = [
  // South road: Village -> Cairn -> Pasture Haystacks -> Far Field Gate
  [
    [0, 6],
    [7, 15],
    [14, 24],
    [28, 36],
    [46, 48],
    [76, 68],
    [120, 88],
  ],
  // East forest trail: Cairn -> Willow Shrine -> Deep Forest -> Izba Yagi
  [
    [14, 24],
    [32, 22],
    [42, -8],
    [54, -46],
    [74, -84],
    [98, -128],
  ],
  // Northwest mire causeway: Watchpost -> Old Barrow -> Northern Dolmen -> Sunken Barrow Deep
  [
    [-10, 4],
    [-29, 8],
    [-26, -16],
    [-18, -36],
    [-44, -68],
    [-88, -112],
    [-124, -148],
  ],
  // East Perun trail
  [
    [0, 4.5],
    [16, -2],
    [28, -6],
    [52, -16],
  ],
  // South creek spur -> Lower Watermill Weir
  [
    [0, 6],
    [2.5, 32],
    [5.4, 58],
  ],
  // Southwest bog boardwalk trail -> Sunken Bog Bellfry
  [
    [-29, 8],
    [-46, 36],
    [-66, 68],
  ],
  // West forest spur -> Karachun Ash Beacon
  [
    [-18, -36],
    [-40, -44],
    [-62, -52],
  ],
];

interface RoadSegmentSpec {
  ax: number;
  az: number;
  vx: number;
  vz: number;
  invLenSq: number;
}

const ROAD_SEGMENTS: readonly RoadSegmentSpec[] = (() => {
  const segs: RoadSegmentSpec[] = [];
  for (let p = 0; p < ROAD_PATHS.length; p++) {
    const path = ROAD_PATHS[p];
    for (let i = 0; i < path.length - 1; i++) {
      const ax = path[i][0];
      const az = path[i][1];
      const vx = path[i + 1][0] - ax;
      const vz = path[i + 1][1] - az;
      const lenSq = vx * vx + vz * vz;
      segs.push({
        ax,
        az,
        vx,
        vz,
        invLenSq: lenSq > 1e-6 ? 1 / lenSq : 0,
      });
    }
  }
  return segs;
})();

export function getRoadDistanceSqAt(x: number, z: number): number {
  let minDistSq = Infinity;
  for (let i = 0; i < ROAD_SEGMENTS.length; i++) {
    const s = ROAD_SEGMENTS[i];
    const wx = x - s.ax;
    const wz = z - s.az;
    let dSq: number;
    if (s.invLenSq === 0) {
      dSq = wx * wx + wz * wz;
    } else {
      let t = (wx * s.vx + wz * s.vz) * s.invLenSq;
      if (t < 0) t = 0;
      else if (t > 1) t = 1;
      const dx = wx - t * s.vx;
      const dz = wz - t * s.vz;
      dSq = dx * dx + dz * dz;
    }
    if (dSq < minDistSq) minDistSq = dSq;
  }
  return minDistSq;
}

export function getRoadDistanceAt(x: number, z: number): number {
  return Math.sqrt(getRoadDistanceSqAt(x, z));
}

export function getBiomeAt(x: number, z: number, precomputedRoadDist?: number): BiomeId {
  const distFromCenterSq = x * x + z * z;
  if (distFromCenterSq > 169) {
    const roadDistSq =
      precomputedRoadDist !== undefined
        ? precomputedRoadDist * precomputedRoadDist
        : getRoadDistanceSqAt(x, z);
    if (roadDistSq < 17.64) {
      return 'field_road';
    }
  }
  // Northwest quadrant & deep far north-west mire = Barrow Mire (Act III)
  const bdx = x + 88;
  const bdz = z + 112;
  if ((z < -42 && x < -14) || bdx * bdx + bdz * bdz < 3364) {
    return 'barrow_mire';
  }
  // North & Northeast deep pine woods = Dense Forest (Act II)
  const ydx = x - 74;
  const ydz = z + 84;
  if (z < -26 || x > 56 || ydx * ydx + ydz * ydz < 3844) {
    return 'dense_forest';
  }
  // South & center outskirts = Okolitsa (Act I meadow-bog)
  return 'okolitsa';
}

export function getChunkCoord(x: number, z: number): { cx: number; cz: number } {
  return {
    cx: Math.floor(x / CHUNK_SIZE),
    cz: Math.floor(z / CHUNK_SIZE),
  };
}

export function getChunkKey(cx: number, cz: number): string {
  return `${cx},${cz}`;
}

export function spiralChunkCoords(heroX: number, heroZ: number, radiusChunks = 2): Array<{ cx: number; cz: number; key: string; ring: number }> {
  const center = getChunkCoord(heroX, heroZ);
  const list: Array<{ cx: number; cz: number; key: string; ring: number }> = [];
  for (let dz = -radiusChunks; dz <= radiusChunks; dz++) {
    for (let dx = -radiusChunks; dx <= radiusChunks; dx++) {
      const cx = center.cx + dx;
      const cz = center.cz + dz;
      const ring = Math.max(Math.abs(dx), Math.abs(dz));
      list.push({ cx, cz, key: getChunkKey(cx, cz), ring });
    }
  }
  list.sort((a, b) => a.ring - b.ring || a.cx - b.cx || a.cz - b.cz);
  return list;
}

export interface CellEditRecord {
  felledIndices: number[];
  raidedHiveIndices: number[];
}

export class ChunkCellPersistence {
  private readonly edits = new Map<string, CellEditRecord>();

  markFelled(chunkKey: string, index: number): void {
    const rec = this.ensure(chunkKey);
    if (!rec.felledIndices.includes(index)) rec.felledIndices.push(index);
  }

  markHiveRaided(chunkKey: string, index: number): void {
    const rec = this.ensure(chunkKey);
    if (!rec.raidedHiveIndices.includes(index)) rec.raidedHiveIndices.push(index);
  }

  get(chunkKey: string): CellEditRecord | undefined {
    return this.edits.get(chunkKey);
  }

  exportJSON(): Record<string, CellEditRecord> {
    const out: Record<string, CellEditRecord> = {};
    for (const [k, v] of this.edits.entries()) out[k] = v;
    return out;
  }

  importJSON(raw: Record<string, CellEditRecord> | undefined): void {
    this.edits.clear();
    if (!raw) return;
    for (const [k, v] of Object.entries(raw)) {
      this.edits.set(k, {
        felledIndices: Array.isArray(v.felledIndices) ? [...v.felledIndices] : [],
        raidedHiveIndices: Array.isArray(v.raidedHiveIndices) ? [...v.raidedHiveIndices] : [],
      });
    }
  }

  private ensure(chunkKey: string): CellEditRecord {
    let rec = this.edits.get(chunkKey);
    if (!rec) {
      rec = { felledIndices: [], raidedHiveIndices: [] };
      this.edits.set(chunkKey, rec);
    }
    return rec;
  }
}

const ANCHOR_DEFAULT_RAD_SQ = WORLD_ANCHORS.map((a) => (a.radius + 2.5) * (a.radius + 2.5));

function isNearAnyAnchor(x: number, z: number, minPad = 2.5): boolean {
  const useDefault = minPad === 2.5;
  for (let i = 0; i < WORLD_ANCHORS.length; i++) {
    const a = WORLD_ANCHORS[i];
    const dx = x - a.x;
    const dz = z - a.z;
    const limSq = useDefault ? ANCHOR_DEFAULT_RAD_SQ[i] : (a.radius + minPad) * (a.radius + minPad);
    if (dx * dx + dz * dz < limSq) return true;
  }
  return false;
}

export type FolkloreDeckId = 'slavic' | 'norse' | 'finnish' | 'turkic';

export const FOLKLORE_DECKS: readonly { id: FolkloreDeckId; labelRu: string; labelEn: string }[] = [
  { id: 'slavic', labelRu: 'Славянская (Выгонь)', labelEn: 'Slavic (Vygon)' },
  { id: 'norse', labelRu: 'Северная (Скьяльд)', labelEn: 'Norse (Skald)' },
  { id: 'finnish', labelRu: 'Финская (Калевала)', labelEn: 'Finnish (Kalevala)' },
  { id: 'turkic', labelRu: 'Тюркская (Степь)', labelEn: 'Turkic (Steppe)' },
];

export function getDeckTerrainTint(
  biome: BiomeId,
  deck: FolkloreDeckId = 'slavic',
): { r: number; g: number; b: number } {
  if (deck === 'norse') {
    if (biome === 'dense_forest') return { r: 0.84, g: 0.92, b: 1.04 };
    if (biome === 'barrow_mire') return { r: 0.78, g: 0.88, b: 1.08 };
    if (biome === 'field_road') return { r: 0.9, g: 0.94, b: 1.02 };
    return { r: 0.88, g: 0.94, b: 1.02 };
  }
  if (deck === 'finnish') {
    if (biome === 'dense_forest') return { r: 0.98, g: 1.04, b: 0.86 };
    if (biome === 'barrow_mire') return { r: 0.86, g: 0.98, b: 0.9 };
    if (biome === 'field_road') return { r: 1.04, g: 1.01, b: 0.84 };
    return { r: 1.02, g: 1.03, b: 0.88 };
  }
  if (deck === 'turkic') {
    if (biome === 'dense_forest') return { r: 1.06, g: 0.94, b: 0.78 };
    if (biome === 'barrow_mire') return { r: 0.96, g: 0.9, b: 0.76 };
    if (biome === 'field_road') return { r: 1.12, g: 0.98, b: 0.76 };
    return { r: 1.1, g: 0.98, b: 0.8 };
  }
  return { r: 1, g: 1, b: 1 };
}

function pickSpeciesForBiome(
  biome: BiomeId,
  rng: () => number,
  deck: FolkloreDeckId = 'slavic',
): FloraSpecies {
  const r = rng();
  if (deck === 'norse') {
    if (biome === 'dense_forest') {
      if (r < 0.36) return 'spruce_straight';
      if (r < 0.62) return 'spruce_crooked';
      if (r < 0.74) return 'spruce_dry';
      if (r < 0.86) return 'stump';
      return 'felled_log';
    }
    if (biome === 'barrow_mire') {
      if (r < 0.35) return 'spruce_dry';
      if (r < 0.62) return 'reed';
      if (r < 0.84) return 'cross';
      return 'felled_log';
    }
    if (biome === 'field_road') {
      if (r < 0.25) return 'cross';
      if (r < 0.6) return 'bush';
      return 'spruce_crooked';
    }
    if (r < 0.35) return 'spruce_straight';
    if (r < 0.65) return 'bush';
    return 'birch';
  }
  if (deck === 'finnish') {
    if (biome === 'dense_forest') {
      if (r < 0.34) return 'birch';
      if (r < 0.56) return 'spruce_straight';
      if (r < 0.74) return 'alder';
      if (r < 0.88) return 'bush';
      return 'felled_log';
    }
    if (biome === 'barrow_mire') {
      if (r < 0.45) return 'reed';
      if (r < 0.7) return 'birch';
      if (r < 0.85) return 'willow';
      return 'stump';
    }
    if (biome === 'field_road') {
      if (r < 0.36) return 'birch';
      if (r < 0.65) return 'haystack';
      return 'bush';
    }
    if (r < 0.42) return 'birch';
    if (r < 0.7) return 'willow';
    return 'reed';
  }
  if (deck === 'turkic') {
    if (biome === 'dense_forest') {
      if (r < 0.32) return 'spruce_dry';
      if (r < 0.6) return 'bush';
      if (r < 0.82) return 'stump';
      return 'felled_log';
    }
    if (biome === 'barrow_mire') {
      if (r < 0.48) return 'reed';
      if (r < 0.76) return 'spruce_dry';
      return 'cross';
    }
    if (biome === 'field_road') {
      if (r < 0.42) return 'haystack';
      if (r < 0.74) return 'bush';
      return 'cross';
    }
    if (r < 0.4) return 'haystack';
    if (r < 0.78) return 'bush';
    return 'willow';
  }
  if (biome === 'dense_forest') {
    if (r < 0.28) return 'spruce_straight';
    if (r < 0.48) return 'spruce_crooked';
    if (r < 0.58) return 'spruce_dry';
    if (r < 0.72) return 'birch';
    if (r < 0.84) return 'stump';
    if (r < 0.94) return 'bush';
    return 'felled_log';
  }
  if (biome === 'barrow_mire') {
    if (r < 0.26) return 'spruce_dry';
    if (r < 0.44) return 'birch';
    if (r < 0.74) return 'reed';
    if (r < 0.88) return 'stump';
    return 'felled_log';
  }
  if (biome === 'field_road') {
    if (r < 0.16) return 'cross';
    if (r < 0.34) return 'haystack';
    if (r < 0.68) return 'bush';
    if (r < 0.86) return 'birch';
    return 'willow';
  }
  // okolitsa
  if (r < 0.22) return 'willow';
  if (r < 0.42) return 'alder';
  if (r < 0.58) return 'birch';
  if (r < 0.74) return 'reed';
  if (r < 0.89) return 'bush';
  return 'haystack';
}

/**
 * Generates clustered, seed-deterministic flora for one 64x64m chunk.
 * Clusters contain 5..25 instances spaced 15..40m apart; road buffer thins flora by 40%.
 */
export function generateChunkFlora(
  cx: number,
  cz: number,
  floraSeed: number,
  deck: FolkloreDeckId = 'slavic',
): FloraInstanceSpec[] {
  const seed = hashCoords(floraSeed, cx, cz);
  const rng = mulberry32(seed);
  const baseX = cx * CHUNK_SIZE;
  const baseZ = cz * CHUNK_SIZE;
  const centerX = baseX + CHUNK_SIZE * 0.5;
  const centerZ = baseZ + CHUNK_SIZE * 0.5;
  const maxChunkCenterSq = (WORLD_RADIUS + 40) * (WORLD_RADIUS + 40);
  if (centerX * centerX + centerZ * centerZ > maxChunkCenterSq) return [];

  const result: FloraInstanceSpec[] = [];
  const clusterCount = 4 + Math.floor(rng() * 3); // 4..6 clusters per 64x64 chunk (~18..35m apart)
  const maxClusterDistSq = (WORLD_RADIUS - 4) * (WORLD_RADIUS - 4);
  const maxFloraDistSq = (WORLD_RADIUS - 3) * (WORLD_RADIUS - 3);

  for (let c = 0; c < clusterCount; c++) {
    const clusterX = baseX + 8 + rng() * (CHUNK_SIZE - 16);
    const clusterZ = baseZ + 8 + rng() * (CHUNK_SIZE - 16);
    if (clusterX * clusterX + clusterZ * clusterZ > maxClusterDistSq) continue;
    const roadDistSq = getRoadDistanceSqAt(clusterX, clusterZ);
    if (roadDistSq < 11.56) continue; // Keep actual road track (< 3.4m) unobstructed
    const roadDist = Math.sqrt(roadDistSq);
    const biome = getBiomeAt(clusterX, clusterZ, roadDist);

    const rawCount = 5 + Math.floor(rng() * 14); // 5..18 per cluster (within 5..25 spec budget)
    const count = roadDistSq < 121 ? Math.max(3, Math.round(rawCount * 0.6)) : rawCount; // 40% sparser near road
    const primarySpecies = pickSpeciesForBiome(biome, rng, deck);
    const secondarySpecies = pickSpeciesForBiome(biome, rng, deck);
    const clusterRadius = 4.5 + rng() * 6.5;

    for (let i = 0; i < count; i++) {
      const ang = rng() * Math.PI * 2;
      const rad = Math.sqrt(rng()) * clusterRadius;
      const fx = clusterX + Math.cos(ang) * rad;
      const fz = clusterZ + Math.sin(ang) * rad;
      if (fx * fx + fz * fz > maxFloraDistSq) continue;
      if (isNearAnyAnchor(fx, fz, 2.5)) continue;
      if (getRoadDistanceSqAt(fx, fz) < 9.0) continue;

      const species = rng() < 0.72 ? primarySpecies : secondarySpecies;
      const scale = 0.8 + rng() * 0.5; // 0.8 .. 1.3
      const tiltMax = 0.139; // <= 8 degrees
      const tiltX = (rng() * 2 - 1) * tiltMax;
      const tiltZ = (rng() * 2 - 1) * tiltMax;
      const tintDelta = (rng() * 2 - 1) * 0.05; // +/- 5% HSL
      const yaw = rng() * Math.PI * 2;
      const hasHive = (species === 'birch' || species === 'spruce_crooked') && rng() < 0.06;

      result.push({
        species,
        x: Math.round(fx * 100) / 100,
        z: Math.round(fz * 100) / 100,
        yaw: Math.round(yaw * 1000) / 1000,
        scale: Math.round(scale * 1000) / 1000,
        tiltX: Math.round(tiltX * 1000) / 1000,
        tiltZ: Math.round(tiltZ * 1000) / 1000,
        tintDelta: Math.round(tintDelta * 1000) / 1000,
        hasHive,
      });
    }
  }
  return result;
}

interface NestTemplateRule {
  id: NestTemplateId;
  allowedBiomes: readonly BiomeId[];
  minRoadDist: number;
  radius: number;
  hostCandidates: readonly string[];
}

const NEST_TEMPLATES: readonly NestTemplateRule[] = [
  { id: 'brook_crossing', allowedBiomes: ['okolitsa', 'field_road'], minRoadDist: 4.5, radius: 5.5, hostCandidates: ['fisherman', 'vodyanoy', 'deer'] },
  { id: 'blighted_grove', allowedBiomes: ['dense_forest', 'barrow_mire'], minRoadDist: 10, radius: 7.0, hostCandidates: ['upyr', 'forest_wolf', 'raven_flock'] },
  { id: 'forest_shelter', allowedBiomes: ['dense_forest', 'okolitsa'], minRoadDist: 6, radius: 6.5, hostCandidates: ['woodcutter', 'wanderer', 'boar'] },
  { id: 'apiary_hollow', allowedBiomes: ['okolitsa', 'dense_forest'], minRoadDist: 7, radius: 6.0, hostCandidates: ['shepherd', 'boar', 'feather_flock'] },
  { id: 'stake_shrine', allowedBiomes: ['field_road', 'okolitsa', 'dense_forest'], minRoadDist: 3.5, radius: 4.5, hostCandidates: ['beggar', 'wanderer', 'fox_law'] },
  { id: 'windfall', allowedBiomes: ['dense_forest', 'barrow_mire'], minRoadDist: 9, radius: 7.5, hostCandidates: ['forest_wolf', 'raven_flock', 'upyr'] },
  { id: 'drowned_hut', allowedBiomes: ['barrow_mire', 'okolitsa'], minRoadDist: 10, radius: 7.5, hostCandidates: ['mavka', 'vodyanoy', 'beggar'] },
];

/**
 * Places semi-procedural Layer-2 Nests across the world:
 * - >= 50m from all Anchors
 * - >= 80m apart from other Nests
 * - Guaranteed >= 1 in 6 non-empty host (NPC, fauna, or beast)
 */
export function generateWorldNests(
  nestSeed: number,
  anchors: readonly WorldAnchor[] = WORLD_ANCHORS,
  targetCount = 18,
): WorldNest[] {
  const rng = mulberry32(nestSeed);
  const nests: WorldNest[] = [];
  let attempts = 0;

  while (nests.length < targetCount && attempts < 1400) {
    attempts++;
    const angle = rng() * Math.PI * 2;
    const dist = 58 + rng() * (WORLD_RADIUS - 76);
    const x = Math.cos(angle) * dist;
    const z = Math.sin(angle) * dist;

    // Rule 1: >= 50m from every Anchor
    let nearAnchor = false;
    for (let i = 0; i < anchors.length; i++) {
      const dx = x - anchors[i].x;
      const dz = z - anchors[i].z;
      if (dx * dx + dz * dz < 2500) {
        nearAnchor = true;
        break;
      }
    }
    if (nearAnchor) continue;

    // Rule 2: >= 80m between Nests
    let nearNest = false;
    for (let i = 0; i < nests.length; i++) {
      const dx = x - nests[i].x;
      const dz = z - nests[i].z;
      if (dx * dx + dz * dz < 6400) {
        nearNest = true;
        break;
      }
    }
    if (nearNest) continue;

    const roadDist = getRoadDistanceAt(x, z);
    const biome = getBiomeAt(x, z, roadDist);
    const matching = NEST_TEMPLATES.filter(
      (t) => t.allowedBiomes.includes(biome) && roadDist >= t.minRoadDist,
    );
    const pool = matching.length > 0 ? matching : NEST_TEMPLATES;
    const tpl = pool[Math.floor(rng() * pool.length)];

    const idx = nests.length;
    // Guarantee at least 1 in 6 has active host; practically ~50% have host so world feels alive
    const forceHost = idx % 6 === 0;
    const hasHost = forceHost || rng() < 0.52;
    const hostVariant = tpl.hostCandidates[Math.floor(rng() * tpl.hostCandidates.length)];
    const hostType: WorldNest['hostType'] = !hasHost
      ? 'none'
      : hostVariant === 'fisherman' ||
          hostVariant === 'woodcutter' ||
          hostVariant === 'shepherd' ||
          hostVariant === 'beggar' ||
          hostVariant === 'wanderer'
        ? 'npc'
        : hostVariant === 'deer' || hostVariant === 'boar' || hostVariant === 'raven_flock'
          ? 'fauna'
          : 'beast';

    nests.push({
      id: `nest_${idx}_${tpl.id}`,
      template: tpl.id,
      x: Math.round(x * 10) / 10,
      z: Math.round(z * 10) / 10,
      yaw: Math.round(rng() * Math.PI * 2 * 1000) / 1000,
      biome,
      hostType,
      hostVariant: hasHost ? hostVariant : 'empty',
      radius: tpl.radius,
      discovered: false,
      harvested: false,
    });
  }

  return nests;
}
