import type { SignId } from '../core/events';
import type { EnemyGenus, OilKind } from './combat';
import type { EnemyKind } from './enemies';

export interface BestiaryEntry {
  kind: EnemyKind;
  genus: EnemyGenus;
  nameEn: string;
  nameRu: string;
  titleEn: string;
  titleRu: string;
  loreEn: string;
  loreRu: string;
  weakBlade: 'steel' | 'silver';
  weakOil: OilKind;
  weakSign: SignId;
  tacticEn: string;
  tacticRu: string;
}

export interface BestiaryProgress {
  encountered: boolean;
  weaknessKnown: boolean;
  slainCount: number;
}

export type BestiaryState = Record<EnemyKind, BestiaryProgress>;

export interface BestiarySnapshotEntry extends BestiaryEntry, BestiaryProgress {}

export interface BestiarySnapshot {
  entries: BestiarySnapshotEntry[];
  discoveredCount: number;
  totalCount: number;
}

export const BESTIARY_CATALOG: readonly BestiaryEntry[] = [
  {
    kind: 'drowner',
    genus: 'monster',
    nameEn: 'Mire Drowner',
    nameRu: 'Утопленник',
    titleEn: 'Toad-eyed scavenger of black reeds',
    titleRu: 'Трупная тварь чёрных камышей',
    loreEn:
      'Born from drowned wayfarers dragged beneath peat roots. They circle prey in widening arcs and strike from the flanks when the pack closes in.',
    loreRu:
      'Порождение утонувших путников, затянутых корнями в трясину. Утопленники заходят с фланга, стараясь окружить жертву в высокой осоке.',
    weakBlade: 'silver',
    weakOil: 'necrophage',
    weakSign: 'mara',
    tacticEn: 'Silver blade + Necrophage Oil. Snare their flanking dash inside Mara frost sigils.',
    tacticRu: 'Серебряный клинок и масло против трупоедов. Ловите их фланговые выпады в ловушки Мары.',
  },
  {
    kind: 'upyr',
    genus: 'monster',
    nameEn: 'Blood Upyr',
    nameRu: 'Кровавый упырь',
    titleEn: 'Gorged corpse-hunter of barrow ditches',
    titleRu: 'Кровожадный хищник древних курганов',
    loreEn:
      'Gaunt, sinewy carrion-eaters drawn to spilled blood and the Nav Brand. Under dead of night their packs stalk even experienced veduns.',
    loreRu:
      'Жилистые падальщики, чующие пролитую кровь и Метку Нави. В глухую ночь самые матёрые упыри выходят на охоту за ведунами.',
    weakBlade: 'silver',
    weakOil: 'necrophage',
    weakSign: 'mara',
    tacticEn: 'Evade their crimson lunge for a 1.6x Riposte, or chill them inside Mara traps.',
    tacticRu: 'Уклоняйтесь от красного выпада для контрудара 1.6× или замедляйте их знаком Мары.',
  },
  {
    kind: 'bandit',
    genus: 'human',
    nameEn: 'Mire Marauder',
    nameRu: 'Лиходей топи',
    titleEn: 'Oathbreaker cutthroat in boiled hide',
    titleRu: 'Разбойник, не ведающий стыда',
    loreEn:
      'Deserters and grave-robbers who linger near the sunken barrow. They raise iron-bossed oak shields against reckless light slashes.',
    loreRu:
      'Дезертиры и расхитители могил у старого кургана. Они кроются за дубовым щитом от лёгких взмахов, выжидая ошибку.',
    weakBlade: 'steel',
    weakOil: 'none',
    weakSign: 'veles',
    tacticEn: 'Steel blade. Shatter their front shield guard with Veles shockwave or a Heavy Cleave [F].',
    tacticRu: 'Стальной меч. Сбивайте их щитовой блок волной Велеса или сильным ударом [F].',
  },
  {
    kind: 'leshy',
    genus: 'relict',
    nameEn: 'Ancient Leshy',
    nameRu: 'Древний Леший',
    titleEn: 'Lord of Roots & Stag-Skull Warden',
    titleRu: 'Владыка корней и рогатый страж бора',
    loreEn:
      'Ancient forest spirit bound to Likholesye by Elder Miroslav’s dark pact. Three cursed Nav totems weave a bark ward around its heartwood.',
    loreRu:
      'Древний дух чащи, прикованный к Лихолесью тёмным обетом старосты Мирослава. Три проклятых тотема Нави плетут вокруг него броню.',
    weakBlade: 'silver',
    weakOil: 'relict',
    weakSign: 'svarog',
    tacticEn: 'Purge the 3 cursed totems with Svarog fire first, then sear dry bark with Silver + Relict Oil.',
    tacticRu: 'Сначала сожгите Сварогом 3 проклятых тотема, затем бейте серебром с маслом против реликтов.',
  },
];

const KIND_ORDER: EnemyKind[] = ['drowner', 'upyr', 'bandit', 'leshy'];

export function createBestiaryState(): BestiaryState {
  return {
    drowner: { encountered: false, weaknessKnown: false, slainCount: 0 },
    upyr: { encountered: false, weaknessKnown: false, slainCount: 0 },
    bandit: { encountered: false, weaknessKnown: false, slainCount: 0 },
    leshy: { encountered: false, weaknessKnown: false, slainCount: 0 },
  };
}

export function recordBestiaryEncounter(state: BestiaryState, kind: EnemyKind): boolean {
  const slot = state[kind];
  if (slot.encountered) return false;
  slot.encountered = true;
  return true;
}

export function recordBestiaryWeakness(state: BestiaryState, kind: EnemyKind): boolean {
  const slot = state[kind];
  slot.encountered = true;
  if (slot.weaknessKnown) return false;
  slot.weaknessKnown = true;
  return true;
}

export function recordBestiaryKill(state: BestiaryState, kind: EnemyKind): number {
  const slot = state[kind];
  slot.encountered = true;
  slot.weaknessKnown = true;
  slot.slainCount += 1;
  return slot.slainCount;
}

export function getBestiarySnapshot(state: BestiaryState): BestiarySnapshot {
  let discoveredCount = 0;
  const entries: BestiarySnapshotEntry[] = BESTIARY_CATALOG.map((entry) => {
    const prog = state[entry.kind];
    if (prog.encountered) discoveredCount++;
    return {
      ...entry,
      encountered: prog.encountered,
      weaknessKnown: prog.weaknessKnown,
      slainCount: prog.slainCount,
    };
  });
  return {
    entries,
    discoveredCount,
    totalCount: KIND_ORDER.length,
  };
}
