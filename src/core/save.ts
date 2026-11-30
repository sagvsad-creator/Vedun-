import type { PlayerMotivationId, TodPhase } from './events';

export const SAVE_SCHEMA_VERSION = 1;
const STORAGE_KEY = 'vedun_likholesye_save_v1';

export interface SaveDataV1 {
  schemaVersion: number;
  seed: number;
  tod: TodPhase;
  trophies: number;
  distanceTraveled: number;
  motivation: PlayerMotivationId;
  discoveredLoreIds: string[];
  damDrained?: boolean;
  barrowCleared?: boolean;
  resonanceStacks?: number;
  leshyPacified?: boolean;
}

export function createDefaultSave(seed = 74129): SaveDataV1 {
  return {
    schemaVersion: SAVE_SCHEMA_VERSION,
    seed,
    tod: 'dawn',
    trophies: 0,
    distanceTraveled: 0,
    motivation: 'break_curse',
    discoveredLoreIds: [],
    damDrained: false,
    barrowCleared: false,
    resonanceStacks: 0,
    leshyPacified: false,
  };
}

export function migrateSave(raw: unknown): SaveDataV1 {
  if (!raw || typeof raw !== 'object') {
    return createDefaultSave();
  }
  const obj = raw as Record<string, unknown>;
  const seed = typeof obj.seed === 'number' && Number.isFinite(obj.seed) ? obj.seed >>> 0 : 74129;
  const tod = obj.tod === 'dusk' || obj.tod === 'night' ? obj.tod : 'dawn';
  const trophies = typeof obj.trophies === 'number' && obj.trophies >= 0 ? Math.floor(obj.trophies) : 0;
  const distanceTraveled =
    typeof obj.distanceTraveled === 'number' && obj.distanceTraveled >= 0 ? obj.distanceTraveled : 0;
  const motivation: PlayerMotivationId =
    obj.motivation === 'find_sister' || obj.motivation === 'pay_debt' ? obj.motivation : 'break_curse';
  const discoveredLoreIds = Array.isArray(obj.discoveredLoreIds)
    ? obj.discoveredLoreIds.filter((v): v is string => typeof v === 'string')
    : [];
  const damDrained = Boolean(obj.damDrained);
  const barrowCleared = Boolean(obj.barrowCleared);
  const resonanceStacks =
    typeof obj.resonanceStacks === 'number' && Number.isFinite(obj.resonanceStacks) && obj.resonanceStacks >= 0
      ? Math.floor(obj.resonanceStacks)
      : 0;
  const leshyPacified = Boolean(obj.leshyPacified);

  return {
    schemaVersion: SAVE_SCHEMA_VERSION,
    seed,
    tod,
    trophies,
    distanceTraveled,
    motivation,
    discoveredLoreIds,
    damDrained,
    barrowCleared,
    resonanceStacks,
    leshyPacified,
  };
}

export function loadSave(): SaveDataV1 {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultSave();
    return migrateSave(JSON.parse(raw));
  } catch {
    return createDefaultSave();
  }
}

export function writeSave(save: SaveDataV1): boolean {
  try {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ ...save, schemaVersion: SAVE_SCHEMA_VERSION }),
    );
    return true;
  } catch {
    return false;
  }
}
