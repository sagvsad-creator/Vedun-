import type { PlayerMotivationId, TodPhase } from './events';
import { hydrateNotebook, type Notebook } from '../systems/notebook';
import type { EchoEvent } from '../systems/echoAndDensity';
import type { ProceduralContract } from '../systems/contractGen';
import type { CellEditRecord } from '../world/worldGen';

import type { Act3EndingId } from '../systems/contracts';
import type { FolkloreDeckId } from '../world/worldGen';

export const SAVE_SCHEMA_VERSION = 2;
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
  dayCounter?: number;
  notebook?: Notebook;
  echoQueue?: EchoEvent[];
  activeContracts?: ProceduralContract[];
  chunkEdits?: Record<string, CellEditRecord>;
  act1KolobokOutcome?: 'none' | 'slain' | 'fox' | 'ded';
  act2BrotherOutcome?: 'none' | 'returned' | 'malaja_yaga';
  act3Ending?: Act3EndingId;
  memoryPaid?: boolean;
  foxBoonTaken?: boolean;
  folkloreDeck?: FolkloreDeckId;
  barrowDuelStage?: number;
  doughCluesFound?: string[];
  dollInspected?: boolean;
  dobrynyaWarned?: boolean;
  completedRites?: string[];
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
    dayCounter: 1,
    notebook: hydrateNotebook(null),
    echoQueue: [],
    activeContracts: [],
    chunkEdits: {},
    act1KolobokOutcome: 'none',
    act2BrotherOutcome: 'none',
    act3Ending: 'none',
    memoryPaid: false,
    foxBoonTaken: false,
    folkloreDeck: 'slavic',
    barrowDuelStage: 0,
    doughCluesFound: [],
    dollInspected: false,
    dobrynyaWarned: false,
    completedRites: [],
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
  const dayCounter =
    typeof obj.dayCounter === 'number' && Number.isFinite(obj.dayCounter) && obj.dayCounter >= 1
      ? obj.dayCounter
      : 1;
  const notebook = hydrateNotebook(obj.notebook);
  const echoQueue = Array.isArray(obj.echoQueue) ? (obj.echoQueue as EchoEvent[]) : [];
  const activeContracts = Array.isArray(obj.activeContracts) ? (obj.activeContracts as ProceduralContract[]) : [];
  const chunkEdits =
    obj.chunkEdits && typeof obj.chunkEdits === 'object'
      ? (obj.chunkEdits as Record<string, CellEditRecord>)
      : {};
  const act1KolobokOutcome =
    obj.act1KolobokOutcome === 'slain' || obj.act1KolobokOutcome === 'fox' || obj.act1KolobokOutcome === 'ded'
      ? obj.act1KolobokOutcome
      : 'none';
  const act2BrotherOutcome =
    obj.act2BrotherOutcome === 'returned' || obj.act2BrotherOutcome === 'malaja_yaga'
      ? obj.act2BrotherOutcome
      : 'none';
  const act3Ending: Act3EndingId =
    obj.act3Ending === 'finish' ||
    obj.act3Ending === 'burn' ||
    obj.act3Ending === 'rewrite' ||
    obj.act3Ending === 'vygon_charter' ||
    obj.act3Ending === 'yaga_ward' ||
    obj.act3Ending === 'fox_ledger'
      ? obj.act3Ending
      : 'none';
  const folkloreDeck: FolkloreDeckId =
    obj.folkloreDeck === 'norse' || obj.folkloreDeck === 'finnish' || obj.folkloreDeck === 'turkic'
      ? obj.folkloreDeck
      : 'slavic';
  const barrowDuelStage =
    typeof obj.barrowDuelStage === 'number' && Number.isFinite(obj.barrowDuelStage) && obj.barrowDuelStage >= 0
      ? Math.min(3, Math.floor(obj.barrowDuelStage))
      : 0;
  const doughCluesFound = Array.isArray(obj.doughCluesFound)
    ? obj.doughCluesFound.filter((v): v is string => typeof v === 'string')
    : [];
  const completedRites = Array.isArray(obj.completedRites)
    ? obj.completedRites.filter((v): v is string => typeof v === 'string')
    : [];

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
    dayCounter,
    notebook,
    echoQueue,
    activeContracts,
    chunkEdits,
    act1KolobokOutcome,
    act2BrotherOutcome,
    act3Ending,
    memoryPaid: Boolean(obj.memoryPaid),
    foxBoonTaken: Boolean(obj.foxBoonTaken),
    folkloreDeck,
    barrowDuelStage,
    doughCluesFound,
    dollInspected: Boolean(obj.dollInspected),
    dobrynyaWarned: Boolean(obj.dobrynyaWarned),
    completedRites,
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
