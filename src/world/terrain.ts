import { createRng } from '../core/rng';
import { getBiomeAt, type WorldNest } from './worldGen';

export interface CircleCollider {
  x: number;
  z: number;
  radius: number;
}

export const WATER_LEVEL = -0.18;

export const CLEARING_OBSTACLES: readonly CircleCollider[] = [
  { x: 0, z: -7.5, radius: 1.45 }, // Zbruch wooden idol & stone altar dais
  { x: 3.6, z: -0.6, radius: 1.05 }, // Campfire hearth
  { x: -10.8, z: -2.5, radius: 3.4 }, // Left Slavic log hut (изба 1)
  { x: 11.4, z: -4.2, radius: 3.4 }, // Right Slavic log hut (изба 2)
  { x: -5.2, z: 5.8, radius: 1.05 }, // Gnarled fallen log & stump
  { x: 5.4, z: -13.5, radius: 1.35 }, // Leshy shrine perimeter
  { x: -6.8, z: -15.5, radius: 2.6 }, // Sunken barrow crypt entrance
  { x: 28.0, z: -6.0, radius: 1.75 }, // Eastern Perun Stone Circle altar
  { x: -29.0, z: 8.0, radius: 2.15 }, // Western Ruined Timber Watchpost
  { x: 14.0, z: 24.0, radius: 1.55 }, // Southern Crossroads Cairn
  { x: -18.0, z: -36.0, radius: 1.85 }, // Northern Moonlit Dolmen
  { x: 32.0, z: 22.0, radius: 1.65 }, // Southeastern Willow Hollow Shrine
  // Expanded Living Village & Act II / III Landmarks (appended cleanly after indices 0..11)
  { x: -13.5, z: 10.5, radius: 2.4 }, // Doroga's Smithy & Anvil
  { x: 5.5, z: 10.2, radius: 1.35 }, // Village Well & Bucket Frame
  { x: -17.5, z: -3.5, radius: 3.1 }, // Miroslav's Grain & Blood-Dough Barn
  { x: 74.0, z: -84.0, radius: 4.2 }, // Baba Yaga's Chicken-Legged Izba (Act II)
  { x: -88.0, z: -112.0, radius: 4.5 }, // Deep Flooded Barrow Furnace Rim (Act III)
  // Outer Landmark Colliders (appended cleanly at indices 17..19)
  { x: 5.4, z: 58.0, radius: 3.1 }, // Watermill Weir & Turning Wheel (South Creek)
  { x: -66.0, z: 68.0, radius: 3.1 }, // Sunken Bog Bellfry & Dock (SW Mire)
  { x: -62.0, z: -52.0, radius: 2.8 }, // Karachun Ash Beacon Cairn (NW Pine Ridge)
];

export const MENHIR_PLACEMENTS: readonly [number, number, number][] = [
  [7.8, -15.4, 0.92],
  [9.1, -12.8, 1.1],
  [2.6, -16.8, 0.85],
];

export const BIRCH_POSITIONS: readonly [number, number][] = [
  [-7.5, -10.5],
  [-8.8, -11.4],
  [8.2, -9.8],
  [10.2, -11.8],
  [-12.5, -7.8],
  [13.4, 2.2],
  [-22.0, 12.0],
  [23.0, -14.0],
  [-25.0, -26.0],
  [22.0, 16.0],
  [-22.0, -34.0],
  [35.0, 20.0],
];

export interface MossRockPlacement {
  x: number;
  y: number;
  z: number;
  rx: number;
  ry: number;
  rz: number;
  sx: number;
  sy: number;
  sz: number;
  hue: number;
  light: number;
  colliderRadius: number;
}

function isRockSpotBlocked(x: number, z: number): boolean {
  // Spawn (0, 4.5), campfire awaken (3.2, 1.4), and wooden footbridge corridor (2.3, 3.8)
  if (x * x + (z - 4.5) * (z - 4.5) < 2.5 * 2.5) return true;
  if ((x - 3.2) * (x - 3.2) + (z - 1.4) * (z - 1.4) < 2.0 * 2.0) return true;
  if (Math.abs(x - 2.3) < 2.6 && Math.abs(z - 3.8) < 1.8) return true;
  for (let i = 0; i < CLEARING_OBSTACLES.length; i++) {
    const obs = CLEARING_OBSTACLES[i];
    const minDist = obs.radius + 1.15;
    const dx = x - obs.x;
    const dz = z - obs.z;
    if (dx * dx + dz * dz < minDist * minDist) return true;
  }
  return false;
}

export function generateMossRockPlacements(seed: number): MossRockPlacement[] {
  const rng = createRng(seed ^ 0x526f636b);
  const ROCK_COUNT = 112;
  const out: MossRockPlacement[] = [];

  for (let i = 0; i < ROCK_COUNT; i++) {
    const ang = rng.range(0, Math.PI * 2);
    const dist = i < 24 ? rng.range(4.2, 16.0) : rng.range(16.0, 58.0);
    let rx = Math.cos(ang) * dist;
    let rz = Math.sin(ang) * dist - 4.0;
    // Keep campfire hearth, awaken spot, spawn (0, 4.5), footbridge (2.3, 3.8), and landmark entrances clear
    for (let shift = 0; shift < 4 && isRockSpotBlocked(rx, rz); shift++) {
      rx += 6.5;
      rz += (i + shift) % 2 === 0 ? 4.2 : -4.2;
    }
    const rotX = rng.range(-0.2, 0.2);
    const rotY = rng.range(0, Math.PI * 2);
    const rotZ = rng.range(-0.2, 0.2);
    const rs = rng.range(0.55, 1.55);
    const sx = rs * rng.range(0.85, 1.3);
    const sy = rs * rng.range(0.6, 1.0);
    const sz = rs * rng.range(0.85, 1.3);
    const hue = 0.28 + rng.range(-0.04, 0.04);
    const light = 0.85 + rng.range(-0.15, 0.15);
    const maxXZ = Math.max(sx, sz);
    const visualRadius = 0.42 * maxXZ;
    out.push({
      x: rx,
      y: groundHeightAt(rx, rz) - 0.07,
      z: rz,
      rx: rotX,
      ry: rotY,
      rz: rotZ,
      sx,
      sy,
      sz,
      hue,
      light,
      colliderRadius: visualRadius >= 0.28 ? visualRadius * 0.94 : 0,
    });
  }
  return out;
}

export function buildNestObstacles(nest: WorldNest): CircleCollider[] {
  const cos = Math.cos(nest.yaw);
  const sin = Math.sin(nest.yaw);
  const rot = (lx: number, lz: number, radius: number): CircleCollider => ({
    x: nest.x + lx * cos + lz * sin,
    z: nest.z - lx * sin + lz * cos,
    radius,
  });

  if (nest.template === 'brook_crossing') {
    // Keep bridge planks walkable; block only the bank stone
    return [rot(-1.6, 0.8, 0.55)];
  }
  if (nest.template === 'blighted_grove') {
    return [{ x: nest.x, z: nest.z, radius: 1.25 }];
  }
  if (nest.template === 'forest_shelter') {
    return [{ x: nest.x, z: nest.z, radius: 1.15 }];
  }
  if (nest.template === 'apiary_hollow') {
    return [{ x: nest.x, z: nest.z, radius: 0.62 }];
  }
  if (nest.template === 'stake_shrine') {
    return [{ x: nest.x, z: nest.z, radius: 0.48 }];
  }
  if (nest.template === 'windfall') {
    return [rot(-1.2, 0, 0.52), rot(0, 0, 0.54), rot(1.2, 0, 0.52)];
  }
  return [{ x: nest.x, z: nest.z, radius: 1.75 }];
}

const STATIC_PROP_OBSTACLES: readonly CircleCollider[] = [
  { x: -14.5, z: -18.0, radius: 2.95 }, // Far Slavic hut
  { x: -8.0, z: -18.2, radius: 3.1 }, // Sunken barrow burial mound
  { x: -9.1, z: -15.8, radius: 0.95 }, // Barrow left flanking boulders
  { x: -5.2, z: -17.4, radius: 0.95 }, // Barrow right flanking boulders
  { x: -1.5, z: 11.2, radius: 0.9 }, // Wanderer's quest & rumor board
  { x: 46 - 3.2, z: 48 - 1.8, radius: 1.45 }, // Pasture haystack 1
  { x: 46 + 2.8, z: 48 + 1.4, radius: 1.65 }, // Pasture haystack 2
  { x: 46 - 0.4, z: 48 + 4.1, radius: 1.22 }, // Pasture haystack 3
  { x: 38.0, z: -28.0, radius: 0.92 }, // Dobrynya threshold cairn
  { x: 70.75, z: -80.76, radius: 0.62 }, // Baba Yaga stupa mortar
  { x: 14.95, z: 24.2, radius: 0.35 }, // Crossroads cairn signpost
];

export function buildWorldObstacles(
  seed: number,
  nests: readonly WorldNest[],
  extraColliders: readonly CircleCollider[] = [],
): CircleCollider[] {
  const list: CircleCollider[] = [...CLEARING_OBSTACLES, ...STATIC_PROP_OBSTACLES];

  // Perun Stone Circle 7 standing perimeter monoliths around (28, -6)
  const circleObs = CLEARING_OBSTACLES[7];
  for (let i = 0; i < 7; i++) {
    const ang = (i / 7) * Math.PI * 2 + 0.18;
    list.push({
      x: circleObs.x + Math.cos(ang) * 3.2,
      z: circleObs.z + Math.sin(ang) * 3.2,
      radius: 0.44,
    });
  }

  for (const [mx, mz, mScale] of MENHIR_PLACEMENTS) {
    list.push({ x: mx, z: mz, radius: 0.48 * mScale });
  }
  for (const [bx, bz] of BIRCH_POSITIONS) {
    list.push({ x: bx, z: bz, radius: 0.32 });
  }

  const rocks = generateMossRockPlacements(seed);
  for (let i = 0; i < rocks.length; i++) {
    if (rocks[i].colliderRadius > 0) {
      list.push({ x: rocks[i].x, z: rocks[i].z, radius: rocks[i].colliderRadius });
    }
  }

  for (let i = 0; i < nests.length; i++) {
    list.push(...buildNestObstacles(nests[i]));
  }
  for (let i = 0; i < extraColliders.length; i++) {
    list.push(extraColliders[i]);
  }
  return list;
}


// Meandering bog channel cutting through the right-center marsh toward the sunken barrow
export function channelDepthAt(x: number, z: number): number {
  const curveX = 2.6 + Math.sin(z * 0.14) * 3.2;
  const distToChannel = Math.abs(x - curveX);
  const bankWidth = 2.6 + Math.cos(z * 0.21) * 0.6;
  if (distToChannel > bankWidth) return 0;
  const t = 1 - distToChannel / bankWidth;
  // Keep wooden footbridge / hero starting clearing dry around z = 2..8
  const pathClear = Math.exp(-Math.pow((z - 4.2) / 2.6, 2)) * Math.exp(-Math.pow(x / 3.2, 2));
  return Math.max(0, t * t * 0.42 * (1 - 0.85 * pathClear));
}

export function groundHeightAt(x: number, z: number): number {
  const r2 = x * x + z * z;
  const centerFlat = Math.min(1, Math.max(0, (r2 - 22) / 140));
  const undulation =
    Math.sin(x * 0.13) * Math.cos(z * 0.12) * 0.48 +
    Math.sin(x * 0.31 + z * 0.23) * 0.16 +
    Math.cos(x * 0.55 - z * 0.47) * 0.05;
  const dist = Math.sqrt(r2);
  // Keep inner 0..56m exact for clearing, village, bridge, dam, and barrow tests;
  // smoothly expand multi-biome rolling relief out to 220m perimeter.
  const outerRolling = Math.max(0, (dist - 22) / 28) * Math.sin(x * 0.075 + z * 0.055) * 0.55;
  const clampedOuter = dist <= 56 ? outerRolling : Math.sin(x * 0.045 + z * 0.038) * 1.15;

  let biomeRelief = 0;
  if (dist > 36) {
    const blend = Math.min(1, (dist - 36) / 28);
    const biome = getBiomeAt(x, z);
    if (biome === 'dense_forest') {
      biomeRelief = (1.1 + Math.sin(x * 0.05) * Math.cos(z * 0.05) * 1.1) * blend;
    } else if (biome === 'barrow_mire') {
      biomeRelief = (-0.28 + Math.sin(x * 0.09 - z * 0.08) * 0.22) * blend;
    } else if (biome === 'field_road') {
      biomeRelief = 0.08 * blend;
    } else {
      biomeRelief = Math.sin(x * 0.04 + z * 0.04) * 0.45 * blend;
    }
  }

  // Outer world border rim starts at 212m instead of 58m
  const rimRise = Math.max(0, dist - 212) * 0.22;
  const raw =
    undulation * centerFlat +
    (dist <= 56 ? outerRolling : clampedOuter * 0.55 + biomeRelief) +
    rimRise -
    channelDepthAt(x, z);
  return raw;
}

export function isWaterAt(x: number, z: number, waterLevel = WATER_LEVEL): boolean {
  return groundHeightAt(x, z) < waterLevel;
}

export function isWoodSurfaceAt(x: number, z: number): boolean {
  // Wooden footbridge near (2.3, 3.8)
  if (Math.abs(x - 2.3) <= 2.0 && Math.abs(z - 3.8) <= 1.05) {
    return true;
  }
  // Wooden hut porches at (-10.8, -2.5), (11.4, -4.2), Smithy (-13.5, 10.5), Mill (5.4, 58), Bellfry (-66, 68)
  if (
    (x + 10.8) * (x + 10.8) + (z + 2.5) * (z + 2.5) <= 4.35 * 4.35 ||
    (x - 11.4) * (x - 11.4) + (z + 4.2) * (z + 4.2) <= 4.35 * 4.35 ||
    (x + 13.5) * (x + 13.5) + (z - 10.5) * (z - 10.5) <= 3.2 * 3.2 ||
    (x - 5.4) * (x - 5.4) + (z - 58.0) * (z - 58.0) <= 3.6 * 3.6 ||
    (x + 66.0) * (x + 66.0) + (z - 68.0) * (z - 68.0) <= 3.8 * 3.8
  ) {
    return true;
  }
  return false;
}
