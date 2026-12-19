import type { FolkloreDeckId, WorldNest } from '../world/worldGen';
import { mulberry32 } from '../world/worldGen';

export type SlavicBeastKind =
  | 'upyr'
  | 'forest_wolf'
  | 'vodyanoy'
  | 'mavka'
  | 'feather_flock'
  | 'fox_law';

export type TraceMaterial = 'feather' | 'dough' | 'wax' | 'ash';

export interface RoutePoint {
  x: number;
  z: number;
  visited: boolean;
  hintRu: string;
  hintEn: string;
}

export interface ProceduralContract {
  id: string;
  deck?: FolkloreDeckId;
  beastKind: SlavicBeastKind;
  titleRu: string;
  titleEn: string;
  beastNameRu: string;
  beastNameEn: string;
  traceMaterial: TraceMaterial;
  traceX: number;
  traceZ: number;
  traceFound: boolean;
  routePoints: RoutePoint[];
  lairNestId: string;
  lairX: number;
  lairZ: number;
  tier: number; // starts 1; failure mutates +1
  silverReward: number;
  resourceReward: 'herbs' | 'tallow' | 'silver_scrap';
  fragmentRu: string;
  fragmentEn: string;
  status: 'available' | 'active' | 'mutated' | 'completed';
  ageDays: number;
}

interface BeastDeckEntry {
  kind: SlavicBeastKind;
  nameRu: string;
  nameEn: string;
  titleRu: string;
  titleEn: string;
  material: TraceMaterial;
  fragmentRu: string;
  fragmentEn: string;
  baseSilver: number;
}

export const BEAST_DECK: readonly BeastDeckEntry[] = [
  {
    kind: 'upyr',
    nameRu: 'Упырь-кровосос',
    nameEn: 'Blood-Gorged Upyr',
    titleRu: 'Заказ: Упырь у старого плетня',
    titleEn: 'Contract: Upyr by the Old Fence',
    material: 'ash',
    fragmentRu: 'Зола от упыриного костра пахнет старой солью — кто-то кормил его тестом.',
    fragmentEn: 'Ash from the upyr pyre smells of old salt — someone had fed it dough.',
    baseSilver: 55,
  },
  {
    kind: 'forest_wolf',
    nameRu: 'Лесной вожак стаи',
    nameEn: 'Timber Pack Alpha',
    titleRu: 'Заказ: Волк, что не трогает ягнят',
    titleEn: 'Contract: The Wolf That Spares Lambs',
    material: 'dough',
    fragmentRu: 'В волчьем следе замешан ржаной мякиш — стая берегла чей-то колоб.',
    fragmentEn: 'Rye crumbs cling inside the wolf tracks — the pack guarded someone’s loaf.',
    baseSilver: 60,
  },
  {
    kind: 'vodyanoy',
    nameRu: 'Запрудный водяник',
    nameEn: 'Mill-Sluice Vodyanoy',
    titleRu: 'Заказ: Водяник с омута',
    titleEn: 'Contract: Vodyanoy of the Backwater',
    material: 'wax',
    fragmentRu: 'Речной воск с плотины хранит отпечаток детского башмачка.',
    fragmentEn: 'River wax from the sluice bears the imprint of a child’s shoe.',
    baseSilver: 65,
  },
  {
    kind: 'mavka',
    nameRu: 'Болотная мавка',
    nameEn: 'Mire-Veil Mavka',
    titleRu: 'Заказ: Мавка у сухой ольхи',
    titleEn: 'Contract: Mavka by the Dead Alder',
    material: 'feather',
    fragmentRu: 'С плеч мавки слетел мокрый пух — гуси летели ниже обычного.',
    fragmentEn: 'Damp down slipped from the mavka’s shoulders — the geese flew lower than usual.',
    baseSilver: 58,
  },
  {
    kind: 'feather_flock',
    nameRu: 'Стая гусей-перин',
    nameEn: 'Flock of Featherbed Geese',
    titleRu: 'Заказ: Белая перина в камышах',
    titleEn: 'Contract: White Featherbed in the Reeds',
    material: 'feather',
    fragmentRu: 'Перья связаны красной ниткой — так шьют мешки у порога Яги.',
    fragmentEn: 'Quills bound with red thread — the stitching used at Yaga’s threshold.',
    baseSilver: 72,
  },
  {
    kind: 'fox_law',
    nameRu: 'Лисья стража на дороге',
    nameEn: 'Roadside Fox-Bailiff',
    titleRu: 'Заказ: Лисий оброк',
    titleEn: 'Contract: The Fox’s Toll',
    material: 'wax',
    fragmentRu: 'Лиса ставит печать воском на чужих долгах, да не прощает подмены.',
    fragmentEn: 'The Fox stamps wax on others’ debts, yet never pardons a forged end.',
    baseSilver: 68,
  },
];

const DECK_VARIANTS: Record<Exclude<FolkloreDeckId, 'slavic'>, Record<SlavicBeastKind, Partial<BeastDeckEntry>>> = {
  norse: {
    upyr: { nameRu: 'Драугр кургана', nameEn: 'Barrow Draugr', titleRu: 'Заказ: Драугр у холодного камня', titleEn: 'Contract: Draugr by the Frost Cairn', fragmentRu: 'На щитах драугра смерзлись руны чужой клятвы.', fragmentEn: 'Frost-bound runes of a broken oath cling to the draugr’s shield.' },
    forest_wolf: { nameRu: 'Фенриров волк', nameEn: 'Skald-Mire Warg', titleRu: 'Заказ: Седой варг с перевала', titleEn: 'Contract: Hoarfrost Warg of the Ridge', fragmentRu: 'Серый мех пахнет дымом длинного дома.', fragmentEn: 'Grey pelts reek of longhouse hearth smoke.' },
    vodyanoy: { nameRu: 'Нёккен омута', nameEn: 'Mill-Race Nøkken', titleRu: 'Заказ: Нёккен у ледяной запруды', titleEn: 'Contract: Nøkken beneath the Weir', fragmentRu: 'Струны из конского волоса звучат под водой.', fragmentEn: 'Horsehair fiddle strings hum below the black eddy.' },
    mavka: { nameRu: 'Хульдра бора', nameEn: 'Pinewood Huldra', titleRu: 'Заказ: Хульдра среди елей', titleEn: 'Contract: Huldra of the Bent Pines', fragmentRu: 'Полый ствол скрывает след, уводящий на север.', fragmentEn: 'Hollow bark hides tracks curving steadily north.' },
    feather_flock: { nameRu: 'Вороны Хугина', nameEn: 'Hugin’s Frost Flock', titleRu: 'Заказ: Белые перья на скале', titleEn: 'Contract: Pale Quills on the Crag', fragmentRu: 'Клювы несут золу сожжённого пергамента.', fragmentEn: 'Beaks carry cinders from scorched parchment.' },
    fox_law: { nameRu: 'Красная норна торга', nameEn: 'Crossroad Norn-Fox', titleRu: 'Заказ: Руна расплаты', titleEn: 'Contract: Rune of the Toll', fragmentRu: 'Закон перекрёстка требует равного залога.', fragmentEn: 'The crossroads rune demands equal collateral.' },
  },
  finnish: {
    upyr: { nameRu: 'Хийси-кровопийца', nameEn: 'Hiisi Blood-Stalker', titleRu: 'Заказ: Хийси у мшистой гати', titleEn: 'Contract: Hiisi of the Moss Causeway', fragmentRu: 'Пепел у валунов хранит песнь железа.', fragmentEn: 'Ash around the boulder remembers the Song of Iron.' },
    forest_wolf: { nameRu: 'Волк Туонелы', nameEn: 'Tuonela Hound', titleRu: 'Заказ: Чёрный зверь Калевалы', titleEn: 'Contract: Dark Hound of Kaleva', fragmentRu: 'В клыках запуталась жёлтая нить бересты.', fragmentEn: 'Pale birchbark thread tangled between dark fangs.' },
    vodyanoy: { nameRu: 'Ахти из чёрной реки', nameEn: 'Dark-River Ahti', titleRu: 'Заказ: Хозяин чёрного потока', titleEn: 'Contract: Warden of the Black Stream', fragmentRu: 'Воск пчелиный плывёт вниз по реке Туонеле.', fragmentEn: 'Beeswax drifts downstream from Tuonela’s shoal.' },
    mavka: { nameRu: 'Метсяннейтю ольшаника', nameEn: 'Metsänneito of the Alder', titleRu: 'Заказ: Лесная дева мхов', titleEn: 'Contract: Forest Maiden of the Peat', fragmentRu: 'В косе вплетены лебяжьи перья у северных озёр.', fragmentEn: 'Swan quills braided in her hair near the northern tarn.' },
    feather_flock: { nameRu: 'Лебеди Похьёлы', nameEn: 'Swans of Pohjola', titleRu: 'Заказ: Крылья холодной Похьёлы', titleEn: 'Contract: Pale Wings of Pohjola', fragmentRu: 'Под пухом слышен звон мельницы Сампо.', fragmentEn: 'Beneath the down echoes the hum of the Sampo.' },
    fox_law: { nameRu: 'Огненная лиса (Ревонтулет)', nameEn: 'Revontulet Fox-Judge', titleRu: 'Заказ: Хвост северного сияния', titleEn: 'Contract: Tail of the Northern Sparks', fragmentRu: 'Искра хвоста скрепляет обет молчанием.', fragmentEn: 'Her tail’s spark seals every vow in quiet.' },
  },
  turkic: {
    upyr: { nameRu: 'Албасты степного оврага', nameEn: 'Steppe Albasty', titleRu: 'Заказ: Албасты у ковыля', titleEn: 'Contract: Albasty in the Feathergrass', fragmentRu: 'Сухая зола пахнет полынью и солёным тестом.', fragmentEn: 'Dry ash smells of wormwood and salted dough.' },
    forest_wolf: { nameRu: 'Бёри — серый вожак', nameEn: 'Böri Pack Sovereign', titleRu: 'Заказ: Степной вожак на тропе', titleEn: 'Contract: Steppe Wolf on the Trail', fragmentRu: 'Серый вожак обходит старые камни-балбалы.', fragmentEn: 'The grey alpha circles the ancient stone balbals.' },
    vodyanoy: { nameRu: 'Су-Ийеси брода', nameEn: 'Ford Su-Iyäse', titleRu: 'Заказ: Дух мутного брода', titleEn: 'Contract: Spirit of the Muddy Ford', fragmentRu: 'Воск свечей оседает на речной гальке.', fragmentEn: 'Tallow wax clings to the river cobbles.' },
    mavka: { nameRu: 'Пери камышовых зарослей', nameEn: 'Reed-Veil Peri', titleRu: 'Заказ: Пери у старой вербы', titleEn: 'Contract: Peri by the Bent Willow', fragmentRu: 'Пёстрое перо симургова крыла дрожит на ветру.', fragmentEn: 'A bright Simurgh-plume trembles in the wind.' },
    feather_flock: { nameRu: 'Стая белых птиц Симурга', nameEn: 'Flock of Pale Simurghs', titleRu: 'Заказ: Крылатый полог сумерков', titleEn: 'Contract: Winged Shroud of Dusk', fragmentRu: 'Пух на ковыле уводит к дымной юрте-порогу.', fragmentEn: 'Down on the steppe grass leads to the threshold hearth.' },
    fox_law: { nameRu: 'Тюльки — судья каравана', nameEn: 'Tülki Caravan Judge', titleRu: 'Заказ: Печать рыжего судьи', titleEn: 'Contract: Seal of the Red Judge', fragmentRu: 'Монета на весах легче живого слова.', fragmentEn: 'Coin on the scales weighs less than a living word.' },
  },
};

export const MAX_ACTIVE_CONTRACTS = 2;

export function generateContractsBoard(
  contractSeed: number,
  nests: readonly WorldNest[],
  day = 1,
  count = 4,
  deck: FolkloreDeckId = 'slavic',
): ProceduralContract[] {
  const rng = mulberry32((contractSeed ^ (day * 2654435761)) >>> 0);
  const contracts: ProceduralContract[] = [];
  const candidates = nests.length > 0 ? nests : [];
  const deckOverrides = deck !== 'slavic' ? DECK_VARIANTS[deck] : null;
  const shuffledDeck = BEAST_DECK.map((entry) =>
    deckOverrides && deckOverrides[entry.kind] ? { ...entry, ...deckOverrides[entry.kind] } : { ...entry },
  );
  for (let s = shuffledDeck.length - 1; s > 0; s--) {
    const j = Math.floor(rng() * (s + 1));
    const tmp = shuffledDeck[s];
    shuffledDeck[s] = shuffledDeck[j];
    shuffledDeck[j] = tmp;
  }

  for (let i = 0; i < count; i++) {
    const beast = shuffledDeck[i % shuffledDeck.length];
    const nest = candidates.length > 0 ? candidates[(i * 3 + Math.floor(rng() * candidates.length)) % candidates.length] : null;
    const lairX = nest ? nest.x : Math.cos(i * 1.6) * 85;
    const lairZ = nest ? nest.z : Math.sin(i * 1.6) * 85;
    const lairDist = Math.hypot(lairX, lairZ) || 90;
    const dirX = lairX / lairDist;
    const dirZ = lairZ / lairDist;

    // Trace starts 30..65m from village hub along the way (150-400m scaled cleanly to world radius)
    const traceDist = Math.min(lairDist * 0.42, 32 + rng() * 28);
    const traceX = Number((dirX * traceDist + (rng() - 0.5) * 10).toFixed(1));
    const traceZ = Number((dirZ * traceDist + (rng() - 0.5) * 10).toFixed(1));

    const mid1Frac = 0.58 + rng() * 0.1;
    const mid2Frac = 0.78 + rng() * 0.1;
    const routePoints: RoutePoint[] = [
      {
        x: Number((lairX * mid1Frac + (rng() - 0.5) * 12).toFixed(1)),
        z: Number((lairZ * mid1Frac + (rng() - 0.5) * 12).toFixed(1)),
        visited: false,
        hintRu: 'Смятый след ведёт глубже в чащу',
        hintEn: 'Crushed trail leads deeper into the thicket',
      },
      {
        x: Number((lairX * mid2Frac + (rng() - 0.5) * 10).toFixed(1)),
        z: Number((lairZ * mid2Frac + (rng() - 0.5) * 10).toFixed(1)),
        visited: false,
        hintRu: 'Свежая метка перед самым логовом',
        hintEn: 'Fresh mark right outside the lair',
      },
    ];

    const resPool: ProceduralContract['resourceReward'][] = ['herbs', 'tallow', 'silver_scrap'];

    contracts.push({
      id: `contract_d${day}_${i}_${beast.kind}`,
      deck,
      beastKind: beast.kind,
      titleRu: beast.titleRu,
      titleEn: beast.titleEn,
      beastNameRu: beast.nameRu,
      beastNameEn: beast.nameEn,
      traceMaterial: beast.material,
      traceX,
      traceZ,
      traceFound: false,
      routePoints,
      lairNestId: nest ? nest.id : `lair_fallback_${i}`,
      lairX: Number(lairX.toFixed(1)),
      lairZ: Number(lairZ.toFixed(1)),
      tier: 1,
      silverReward: beast.baseSilver,
      resourceReward: resPool[i % resPool.length],
      fragmentRu: beast.fragmentRu,
      fragmentEn: beast.fragmentEn,
      status: 'available',
      ageDays: 0,
    });
  }
  return contracts;
}

export function canAcceptContract(contracts: readonly ProceduralContract[]): boolean {
  const activeCount = contracts.filter((c) => c.status === 'active' || c.status === 'mutated').length;
  return activeCount < MAX_ACTIVE_CONTRACTS;
}

export function acceptContract(contracts: ProceduralContract[], contractId: string): boolean {
  if (!canAcceptContract(contracts)) return false;
  const c = contracts.find((item) => item.id === contractId);
  if (!c || c.status !== 'available') return false;
  c.status = 'active';
  return true;
}

/**
 * If player fails/abandons or a day passes unresolved, contract mutates:
 * +1 beast tier, higher reward, and aged route (1 point shorter).
 */
export function failAndMutateContract(contract: ProceduralContract): ProceduralContract {
  contract.tier += 1;
  contract.silverReward = Math.round(contract.silverReward * 1.35);
  contract.status = 'mutated';
  contract.ageDays += 1;
  if (contract.routePoints.length > 1) {
    contract.routePoints.shift();
  }
  return contract;
}

export function completeContract(contract: ProceduralContract): {
  silver: number;
  resource: ProceduralContract['resourceReward'];
  fragmentRu: string;
  fragmentEn: string;
} {
  contract.status = 'completed';
  return {
    silver: contract.silverReward,
    resource: contract.resourceReward,
    fragmentRu: contract.fragmentRu,
    fragmentEn: contract.fragmentEn,
  };
}
