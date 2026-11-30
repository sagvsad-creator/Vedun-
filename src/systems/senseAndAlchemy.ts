import type { CombatState } from './combat';
import type { PlayerMotivationId } from '../core/events';

export interface HerbNode {
  id: string;
  kind: 'crows_eye' | 'hellebore';
  x: number;
  z: number;
  gathered: boolean;
  respawnTimer: number;
}

export interface TrackClue {
  id: string;
  x: number;
  z: number;
  yaw: number;
  inspected: boolean;
  echoTitleEn: string;
  echoTitleRu: string;
  echoEn: string;
  echoRu: string;
}

export interface CursedTotemNode {
  id: string;
  x: number;
  z: number;
  purged: boolean;
}

export interface AltarBrazierNode {
  id: string;
  x: number;
  z: number;
  lit: boolean;
}

export interface BarrowRuneNode {
  id: 'rune_1' | 'rune_2' | 'rune_3';
  order: 1 | 2 | 3;
  x: number;
  z: number;
  lit: boolean;
}

export interface LoreNoteNode {
  id: string;
  kind?: 'scroll' | 'waystone';
  x: number;
  z: number;
  yaw: number;
  discovered: boolean;
  titleEn: string;
  titleRu: string;
  bodyEn: string;
  bodyRu: string;
}

export interface SenseState {
  pulseTimer: number;
  auraTimer: number;
  shrineCommuned: boolean;
  shrineBuffTimer: number;
  tracksInspected: number;
  herbs: HerbNode[];
  tracks: TrackClue[];
  cursedTotems: CursedTotemNode[];
  altarBraziers: AltarBrazierNode[];
  loreNotes: LoreNoteNode[];
  damDrained: boolean;
  damSpot: { id: 'dam'; x: number; z: number };
  barrowRunes: BarrowRuneNode[];
  barrowRunesSolved: boolean;
  cursedChestOpened: boolean;
  barrowRelicClaimed: boolean;
  echoAssemblyDone: boolean;
  resonanceStacks: number;
  leshyHostile: boolean;
}

export const DAM_SPOT = { id: 'dam', x: -0.6, z: -11.6 } as const;
export const CURSED_CHEST_SPOT = { id: 'cursed_chest', x: -4.4, z: -17.8 } as const;
export const BARROW_RELIC_SPOT = { id: 'barrow_relic', x: -9.5, z: -16.9 } as const;

export const NPC_SPOTS = {
  zoryana: { id: 'zoryana', x: -6.8, z: 0.4, yaw: 1.1 },
  miroslav: { id: 'miroslav', x: 5.8, z: -1.4, yaw: -1.2 },
  zbruchShrine: { id: 'shrine', x: 0, z: -7.5 },
  campfire: { id: 'campfire', x: 3.6, z: -0.6 },
} as const;

export function createSenseState(preDiscoveredLoreIds: readonly string[] = []): SenseState {
  const discoveredSet = new Set(preDiscoveredLoreIds);
  return {
    pulseTimer: 0,
    auraTimer: 0,
    shrineCommuned: false,
    shrineBuffTimer: 0,
    tracksInspected: 0,
    herbs: [
      { id: 'herb_1', kind: 'crows_eye', x: -5.4, z: 2.2, gathered: false, respawnTimer: 0 },
      { id: 'herb_2', kind: 'hellebore', x: 4.9, z: 3.1, gathered: false, respawnTimer: 0 },
      { id: 'herb_3', kind: 'crows_eye', x: -3.2, z: -4.8, gathered: false, respawnTimer: 0 },
      { id: 'herb_4', kind: 'hellebore', x: 6.4, z: -8.5, gathered: false, respawnTimer: 0 },
    ],
    tracks: [
      {
        id: 'trk_1',
        x: 0.6,
        z: 0.5,
        yaw: -0.1,
        inspected: false,
        echoTitleEn: 'ECHO AT THE FORD',
        echoTitleRu: 'ЭХО У БРОДА',
        echoEn: '“Hush, child... Elder Miroslav swore the winter pact would spare our hearth.”',
        echoRu: '«Тише, сынок... староста клялся, что зимний обет спасёт нашу хату...»',
      },
      {
        id: 'trk_2',
        x: 0.2,
        z: -3.4,
        yaw: 0.12,
        inspected: false,
        echoTitleEn: 'ECHO OF THE BLOOD OATH',
        echoTitleRu: 'ЭХО КРОВАВОЙ КЛЯТВЫ',
        echoEn: '“Blood on Zbruch stone. The Leshy bound this pact in three cursed totems.”',
        echoRu: '«Кровь на камне Збруча. Леший скрепил клятву тремя проклятыми тотемами.»',
      },
      {
        id: 'trk_3',
        x: 2.1,
        z: -9.8,
        yaw: 0.35,
        inspected: false,
        echoTitleEn: 'ECHO AT THE BARROW',
        echoTitleRu: 'ЭХО У КУРГАНА',
        echoEn: '“Shatter the three totems with Svarog flame or steel, lest ancient bark turn every blade!”',
        echoRu: '«Сокруши три тотема пламенем Сварога или силой, иначе древняя кора не пустит клинок!»',
      },
    ],
    cursedTotems: [
      { id: 'totem_1', x: 2.4, z: -12.6, purged: false },
      { id: 'totem_2', x: 8.4, z: -12.4, purged: false },
      { id: 'totem_3', x: 4.8, z: -17.2, purged: false },
    ],
    altarBraziers: [
      { id: 'brazier_west', x: -2.9, z: -6.2, lit: false },
      { id: 'brazier_east', x: 2.9, z: -6.2, lit: false },
      { id: 'brazier_north', x: 0.0, z: -10.3, lit: false },
    ],
    loreNotes: [
      {
        id: 'lore_ford',
        x: -3.8,
        z: 5.1,
        yaw: 0.55,
        discovered: discoveredSet.has('lore_ford'),
        titleEn: 'Birchbark Scroll: Elder’s Ledger',
        titleRu: 'Берестяная грамота: Счёт старосты',
        bodyEn: '“Three measures of bog-silver for three mild winters. Whoever asks after the drowned guildsman shall receive the wolf’s blade.”',
        bodyRu: '«Три меры болотного серебра за три мягкие зимы. Кто спросит об утонувшем побратиме — того встретит волчья сталь.»',
      },
      {
        id: 'lore_zbruch',
        x: 3.4,
        z: -8.6,
        yaw: -0.75,
        discovered: discoveredSet.has('lore_zbruch'),
        titleEn: 'Runestone: Oath of Zbruch',
        titleRu: 'Рунный камень: Обет Збруча',
        bodyEn: '“Where four faces watch the creek, Svarog’s spark awakens the three bronze braziers and weakens Nav’s hold upon living flesh.”',
        bodyRu: '«Где четыре лика глядят на ручей, искра Сварога пробуждает три бронзовые чаши и ослабляет хватку Нави.»',
      },
      {
        id: 'lore_barrow',
        kind: 'scroll',
        x: -4.2,
        z: -13.2,
        yaw: 0.3,
        discovered: discoveredSet.has('lore_barrow'),
        titleEn: 'Carved Post: Flooded Barrow Lament',
        titleRu: 'Резной столб: Плач у кургана',
        bodyEn: '“I tied my silver ribbon to the alder root and carried the torch north. Should my brother follow, break the three bone totems first.”',
        bodyRu: '«Я повязала серебряную ленту на корень ольхи и понесла факел на север. Коли брат пойдёт следом — сперва разбей три костяных тотема.»',
      },
      {
        id: 'lore_waystone_mire',
        kind: 'waystone',
        x: -1.9,
        z: 6.7,
        yaw: 0.38,
        discovered: discoveredSet.has('lore_waystone_mire'),
        titleEn: 'Waystone Omen: Creek Mist & Drowners',
        titleRu: 'Путевой камень: Туман и утопцы',
        bodyEn: '“When dusk settles over the reeds, Drowners circle wide and Upyrs hunt in shadow. Coat Silver with Necrophage oil and bait gold telegraphs into Ripostes.”',
        bodyRu: '«Когда сумерки ложатся на камыш, утопцы заходят с флангов, а упыри бьют из тени. Смажь серебро маслом от нечисти и встречай золотые замахи контрударом.»',
      },
      {
        id: 'lore_waystone_barrow',
        kind: 'waystone',
        x: 7.4,
        z: -8.8,
        yaw: -0.62,
        discovered: discoveredSet.has('lore_waystone_barrow'),
        titleEn: 'Waystone Omen: Leshy Bark & Midnight',
        titleRu: 'Путевой камень: Кора Лешего и полночь',
        bodyEn: '“By midnight fog the Ancient Leshy’s bark hardens against cold iron. Scorch his sap with Svarog fire, shatter the bone totems, and cleave with Silver.”',
        bodyRu: '«В полуночном мороке кора Древнего Лешего не боится железа. Жги его живицу пламенем Сварога, круши тотемы и бей серебряным клинком.»',
      },
    ],
    damDrained: false,
    damSpot: { ...DAM_SPOT },
    barrowRunes: [
      { id: 'rune_1', order: 1, x: -3.5, z: -15.4, lit: false },
      { id: 'rune_2', order: 2, x: -7.8, z: -12.2, lit: false },
      { id: 'rune_3', order: 3, x: -10.5, z: -14.0, lit: false },
    ],
    barrowRunesSolved: false,
    cursedChestOpened: false,
    barrowRelicClaimed: false,
    echoAssemblyDone: false,
    resonanceStacks: 0,
    leshyHostile: false,
  };
}

export function stepSenseState(state: SenseState, dt: number): void {
  state.pulseTimer = Math.max(0, state.pulseTimer - dt);
  state.auraTimer = Math.max(0, state.auraTimer - dt);
  state.shrineBuffTimer = Math.max(0, state.shrineBuffTimer - dt);

  for (let i = 0; i < state.herbs.length; i++) {
    const h = state.herbs[i];
    if (h.gathered) {
      h.respawnTimer += dt;
      if (h.respawnTimer >= 35) {
        h.gathered = false;
        h.respawnTimer = 0;
      }
    }
  }
}

export type NearbyInteractable =
  | { kind: 'npc'; npcId: 'zoryana' | 'miroslav'; dist: number }
  | { kind: 'leshy_parley'; dist: number }
  | { kind: 'dam'; dist: number }
  | { kind: 'barrow_rune'; rune: BarrowRuneNode; dist: number }
  | { kind: 'cursed_chest'; unlocked: boolean; dist: number }
  | { kind: 'barrow_relic'; dist: number }
  | { kind: 'herb'; herb: HerbNode; dist: number }
  | { kind: 'lore'; lore: LoreNoteNode; dist: number }
  | { kind: 'brazier'; brazier: AltarBrazierNode; dist: number }
  | { kind: 'shrine'; dist: number }
  | { kind: 'campfire'; dist: number }
  | null;

export function findNearestInteractable(
  state: SenseState,
  heroX: number,
  heroZ: number,
  leshySpot?: { x: number; z: number; nonHostile?: boolean; hp: number } | null,
): NearbyInteractable {
  const dz = Math.hypot(heroX - NPC_SPOTS.zoryana.x, heroZ - NPC_SPOTS.zoryana.z);
  if (dz < 2.6) return { kind: 'npc', npcId: 'zoryana', dist: dz };

  const dm = Math.hypot(heroX - NPC_SPOTS.miroslav.x, heroZ - NPC_SPOTS.miroslav.z);
  if (dm < 2.6) return { kind: 'npc', npcId: 'miroslav', dist: dm };

  if (leshySpot && leshySpot.nonHostile && leshySpot.hp > 0) {
    const dlp = Math.hypot(heroX - leshySpot.x, heroZ - leshySpot.z);
    if (dlp < 3.4) return { kind: 'leshy_parley', dist: dlp };
  }

  let nearestBrazier: { brazier: AltarBrazierNode; dist: number } | null = null;
  for (let i = 0; i < state.altarBraziers.length; i++) {
    const br = state.altarBraziers[i];
    if (br.lit) continue;
    const db = Math.hypot(heroX - br.x, heroZ - br.z);
    if (db < 2.2 && (!nearestBrazier || db < nearestBrazier.dist)) {
      nearestBrazier = { brazier: br, dist: db };
    }
  }

  const ddam = !state.damDrained ? Math.hypot(heroX - state.damSpot.x, heroZ - state.damSpot.z) : Infinity;
  if (nearestBrazier && (ddam >= 2.8 || nearestBrazier.dist <= ddam)) {
    return { kind: 'brazier', brazier: nearestBrazier.brazier, dist: nearestBrazier.dist };
  }

  const ds = Math.hypot(heroX - NPC_SPOTS.zbruchShrine.x, heroZ - NPC_SPOTS.zbruchShrine.z);
  if (ds < 3.1) return { kind: 'shrine', dist: ds };

  if (!state.damDrained && ddam < 2.8) {
    return { kind: 'dam', dist: ddam };
  }

  if (!state.barrowRunesSolved) {
    for (let i = 0; i < state.barrowRunes.length; i++) {
      const r = state.barrowRunes[i];
      if (r.lit) continue;
      const dr = Math.hypot(heroX - r.x, heroZ - r.z);
      if (dr < 2.3) return { kind: 'barrow_rune', rune: r, dist: dr };
    }
  }

  if (!state.cursedChestOpened) {
    const dch = Math.hypot(heroX - CURSED_CHEST_SPOT.x, heroZ - CURSED_CHEST_SPOT.z);
    if (dch < 2.4) return { kind: 'cursed_chest', unlocked: state.echoAssemblyDone, dist: dch };
  }

  if (state.damDrained && state.barrowRunesSolved && !state.barrowRelicClaimed) {
    const drel = Math.hypot(heroX - BARROW_RELIC_SPOT.x, heroZ - BARROW_RELIC_SPOT.z);
    if (drel < 2.6) return { kind: 'barrow_relic', dist: drel };
  }

  for (let i = 0; i < state.loreNotes.length; i++) {
    const ln = state.loreNotes[i];
    const dl = Math.hypot(heroX - ln.x, heroZ - ln.z);
    if (dl < 2.3) return { kind: 'lore', lore: ln, dist: dl };
  }

  for (let i = 0; i < state.herbs.length; i++) {
    const h = state.herbs[i];
    if (h.gathered) continue;
    const dh = Math.hypot(heroX - h.x, heroZ - h.z);
    if (dh < 2.1) return { kind: 'herb', herb: h, dist: dh };
  }

  const dc = Math.hypot(heroX - NPC_SPOTS.campfire.x, heroZ - NPC_SPOTS.campfire.z);
  if (dc < 2.4) return { kind: 'campfire', dist: dc };

  return null;
}

export function triggerVedunSensePulse(
  state: SenseState,
  heroX: number,
  heroZ: number,
): { discoveries: number; revealedTracks: TrackClue[] } {
  state.pulseTimer = 0.75;
  state.auraTimer = 5.5;
  let discoveries = 0;
  const revealedTracks: TrackClue[] = [];
  for (let i = 0; i < state.tracks.length; i++) {
    const t = state.tracks[i];
    if (Math.hypot(heroX - t.x, heroZ - t.z) < 12) {
      revealedTracks.push(t);
      if (!t.inspected) {
        t.inspected = true;
        state.tracksInspected++;
        discoveries++;
      }
    }
  }
  return { discoveries, revealedTracks };
}

export function countActiveTotems(state: SenseState): number {
  let count = 0;
  for (let i = 0; i < state.cursedTotems.length; i++) {
    if (!state.cursedTotems[i].purged) count++;
  }
  return count;
}

export function countLitBraziers(state: SenseState): number {
  let count = 0;
  for (let i = 0; i < state.altarBraziers.length; i++) {
    if (state.altarBraziers[i].lit) count++;
  }
  return count;
}

export function tryLightNearbyBraziers(
  state: SenseState,
  combat: CombatState,
  heroX: number,
  heroZ: number,
  radius = 3.2,
): { litNow: AltarBrazierNode[]; allLit: boolean } {
  const litNow: AltarBrazierNode[] = [];
  const hadUnlit = countLitBraziers(state) < state.altarBraziers.length;
  for (let i = 0; i < state.altarBraziers.length; i++) {
    const br = state.altarBraziers[i];
    if (br.lit) continue;
    if (Math.hypot(heroX - br.x, heroZ - br.z) <= radius) {
      br.lit = true;
      combat.silver += 15;
      state.shrineBuffTimer = Math.max(state.shrineBuffTimer, 18);
      litNow.push(br);
    }
  }
  const allLit = hadUnlit && litNow.length > 0 && countLitBraziers(state) === state.altarBraziers.length;
  if (allLit) {
    combat.silver += 25;
    combat.shieldHp = Math.max(combat.shieldHp, 30);
    combat.shieldTimer = Math.max(combat.shieldTimer, 20);
    combat.navMark = Math.max(0, combat.navMark - 15);
    state.shrineBuffTimer = Math.max(state.shrineBuffTimer, 45);
  }
  return { litNow, allLit };
}

export function tryPurgeNearbyTotems(
  state: SenseState,
  combat: CombatState,
  heroX: number,
  heroZ: number,
  radius = 3.5,
): { purged: { id: string; x: number; z: number }[]; allShattered: boolean } {
  const purged: { id: string; x: number; z: number }[] = [];
  const hadActive = countActiveTotems(state) > 0;
  for (let i = 0; i < state.cursedTotems.length; i++) {
    const totem = state.cursedTotems[i];
    if (totem.purged) continue;
    if (Math.hypot(heroX - totem.x, heroZ - totem.z) <= radius) {
      totem.purged = true;
      combat.silver += 25;
      combat.navMark = Math.max(10, combat.navMark - 12);
      purged.push({ id: totem.id, x: totem.x, z: totem.z });
    }
  }
  return {
    purged,
    allShattered: hadActive && purged.length > 0 && countActiveTotems(state) === 0,
  };
}

export function tryDrainDam(state: SenseState, combat: CombatState): boolean {
  if (state.damDrained) return false;
  state.damDrained = true;
  combat.silver += 20;
  return true;
}

export function countLitBarrowRunes(state: SenseState): number {
  let count = 0;
  for (let i = 0; i < state.barrowRunes.length; i++) {
    if (state.barrowRunes[i].lit) count++;
  }
  return count;
}

export function tryActivateBarrowRune(
  state: SenseState,
  runeId: string,
): { ok: boolean; reset: boolean; solved: boolean; order: number } {
  const node = state.barrowRunes.find((r) => r.id === runeId);
  if (!node || state.barrowRunesSolved || node.lit) {
    return { ok: false, reset: false, solved: state.barrowRunesSolved, order: node?.order ?? 0 };
  }
  const expectedOrder = countLitBarrowRunes(state) + 1;
  if (node.order === expectedOrder) {
    node.lit = true;
    const solved = state.barrowRunes.every((r) => r.lit);
    if (solved) {
      state.barrowRunesSolved = true;
    }
    return { ok: true, reset: false, solved, order: node.order };
  }
  for (let i = 0; i < state.barrowRunes.length; i++) {
    state.barrowRunes[i].lit = false;
  }
  return { ok: false, reset: true, solved: false, order: node.order };
}

export function checkEchoAssembly(state: SenseState, combat: CombatState): boolean {
  if (state.echoAssemblyDone || state.tracksInspected < state.tracks.length) {
    return false;
  }
  state.echoAssemblyDone = true;
  state.resonanceStacks += 1;
  combat.navMark = Math.max(0, combat.navMark - 20);
  return true;
}

export function tryOpenCursedChest(
  state: SenseState,
  combat: CombatState,
): { opened: boolean; locked: boolean } {
  if (state.cursedChestOpened) {
    return { opened: false, locked: false };
  }
  if (!state.echoAssemblyDone) {
    return { opened: false, locked: true };
  }
  state.cursedChestOpened = true;
  combat.silver += 75;
  combat.herbs += 2;
  combat.shieldHp = Math.max(combat.shieldHp, 25);
  combat.shieldTimer = Math.max(combat.shieldTimer, 25);
  return { opened: true, locked: false };
}

export function tryClaimBarrowRelic(
  state: SenseState,
  combat: CombatState,
  motivation: PlayerMotivationId,
): { claimed: boolean; trophyBonus: number } {
  if (state.barrowRelicClaimed || !state.damDrained || !state.barrowRunesSolved) {
    return { claimed: false, trophyBonus: 0 };
  }
  state.barrowRelicClaimed = true;
  if (motivation === 'find_sister') {
    combat.shieldHp = Math.max(combat.shieldHp, 35);
    combat.shieldTimer = Math.max(combat.shieldTimer, 35);
    combat.navMark = Math.max(0, combat.navMark - 25);
    return { claimed: true, trophyBonus: 0 };
  }
  if (motivation === 'pay_debt') {
    combat.silver += 120;
    return { claimed: true, trophyBonus: 1 };
  }
  // break_curse
  combat.navMark = 0;
  combat.maxHp += 20;
  combat.hp = Math.min(combat.maxHp, combat.hp + 45);
  return { claimed: true, trophyBonus: 0 };
}
