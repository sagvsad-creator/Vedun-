import type { LanguageCode } from '../core/i18n';
import type { PlayerMotivationId } from '../core/events';
import { mulberry32, type FolkloreDeckId } from '../world/worldGen';

export type Truth = 'verified' | 'halftruth' | 'false';
export type TaleArcId = 'kolobok' | 'geese' | 'own_story';
export type TaleArcStatus = 'seeded' | 'ripening' | 'resolved' | 'broken';
export type RightnessTierId = 'meat' | 'stranger' | 'known' | 'legend';
export type FactionId = 'vygon' | 'fox_law' | 'yaga';
export type FactionStandings = Record<FactionId, number>;

export interface TaleEntry {
  id: string;
  title: string;
  titleEn?: string;
  kind: 'tale' | 'clue' | 'rumor' | 'flashback';
  arcId?: TaleArcId;
  body: string;
  bodyEn?: string;
  clueCount?: number;
  clueMax?: number;
  truth: Truth;
  truthChecked?: boolean;
  rightnessDelta: number;
  createdDay: number;
}

export interface TaleArc {
  id: TaleArcId;
  title: string;
  titleEn: string;
  status: TaleArcStatus;
  fragments: string[];
  fragmentsEn: string[];
}

export interface Notebook {
  entries: TaleEntry[];
  arcs: Record<TaleArcId, TaleArc>;
  rightness: number; // 0..100, hidden from player as raw digit, starts at 20
  rumorsSeen: string[];
  factions: FactionStandings; // -50..+100 per faction, hidden as raw digits
  flashbacksSeen: string[];
}

export interface RumorSpec {
  id: string;
  deck?: FolkloreDeckId;
  titleRu: string;
  titleEn: string;
  bodyRu: string;
  bodyEn: string;
  truth: Truth;
  arcId?: TaleArcId;
  rightnessDelta: number;
}

export const RUMOR_POOL: readonly RumorSpec[] = [
  {
    id: 'rumor_kolobok_dough',
    deck: 'slavic',
    titleRu: 'Говорят: колобок не из муки',
    titleEn: 'Rumor: Kolobok is not made of flour',
    bodyRu: 'Пекарь в Выгони месил тесто на тёмном рассоле, да в ночь перед Навью кто-то вынес горшок со двора.',
    bodyEn: 'The baker in Vygon kneaded dough with dark brine, and on Nav eve someone carried the pot from the yard.',
    truth: 'halftruth',
    arcId: 'kolobok',
    rightnessDelta: 3,
  },
  {
    id: 'rumor_geese_feathers',
    deck: 'slavic',
    titleRu: 'Говорят: по ночам перины летают',
    titleEn: 'Rumor: featherbeds fly by night',
    bodyRu: 'В камышах за плотиной находят пух с живой кровью — гуси нынче не птицы, а белые перины по холодку.',
    bodyEn: 'In the reeds past the dam they find down stained with warm blood — geese now are white featherbeds gliding through the chill.',
    truth: 'verified',
    arcId: 'geese',
    rightnessDelta: 4,
  },
  {
    id: 'rumor_barrow_bottom',
    deck: 'slavic',
    titleRu: 'Говорят: курган перевёрнут заслонкой',
    titleEn: 'Rumor: the barrow is a flipped hearth',
    bodyRu: 'Затопленный курган в северных топях зовут «Дном»: кто войдёт с мечом — того вынесет золой, а знаки печь понимает.',
    bodyEn: 'The sunken barrow in the north mire is called The Bottom: enter with steel and leave as ash, yet the stove answers Signs.',
    truth: 'verified',
    arcId: 'own_story',
    rightnessDelta: 5,
  },
  {
    id: 'rumor_fox_bribe',
    deck: 'slavic',
    titleRu: 'Говорят: Лиса берёт серебром за чужую сказку',
    titleEn: 'Rumor: Fox-Law takes silver for another’s tale',
    bodyRu: 'Рыжая у перекрёстка не ест хлеб — она торгует концовками. Но в уплату за обман бережёт только живых свидетелей.',
    bodyEn: 'The red fox at the crossroads eats no bread — she trades endings. Yet for false coin she spares only living witnesses.',
    truth: 'false',
    arcId: 'kolobok',
    rightnessDelta: -2,
  },
  {
    id: 'rumor_yaga_hires',
    deck: 'slavic',
    titleRu: 'Говорят: Яга у порога не ест малых, а нанимает',
    titleEn: 'Rumor: Baba Yaga hires children rather than devours them',
    bodyRu: 'У кого изба на курьих ножках в бору — та держит заслон на границе Нави. Ребята там метут порог, пока в деревне стужа.',
    bodyEn: 'She whose hut stands on fowl legs keeps the threshold against Nav. Children sweep her lintel while frost grips the village.',
    truth: 'verified',
    arcId: 'geese',
    rightnessDelta: 4,
  },
  {
    id: 'rumor_doroga_trees',
    deck: 'slavic',
    titleRu: 'Говорят: в бору деревья гнутся к кургану',
    titleEn: 'Rumor: pine trunks bend toward the barrow',
    bodyRu: 'Дорога-кузнец приметил: сухие ели в глуши гнут макушки на северо-запад, словно тянутся к старой печи.',
    bodyEn: 'Doroga the smith noticed dry pines in the deep woods bending northwest, as if drawn toward an ancient oven.',
    truth: 'halftruth',
    arcId: 'own_story',
    rightnessDelta: 2,
  },
];

export const DECK_RUMOR_POOL: readonly RumorSpec[] = [
  // Norse Tradition
  {
    id: 'rumor_norse_draugr_oath',
    deck: 'norse',
    titleRu: 'Северная молва: драугр помнит клятву у межи',
    titleEn: 'Norse rumor: the draugr keeps the boundary oath',
    bodyRu: 'Под мёрзлым курганом лежит не лесной хлеб, а соляной щит фьорда — клятвопреступников он затягивает под иней.',
    bodyEn: 'Beneath the frozen barrow lies not forest bread, but a salt-bound fjord shield — oathbreakers it drags under the rime.',
    truth: 'verified',
    arcId: 'own_story',
    rightnessDelta: 4,
  },
  {
    id: 'rumor_norse_ravens_weir',
    deck: 'norse',
    titleRu: 'Северная молва: два ворона на затворе плотины',
    titleEn: 'Norse rumor: twin ravens upon the weir sluice',
    bodyRu: 'К вечеру на брёвнах запруды сидят чёрные птицы без тени — считают, кто перешёл реку с железом, а кто с руной.',
    bodyEn: 'At dusk shadowless black birds perch on the weir timbers — tallying who crossed with iron and who with a rune.',
    truth: 'halftruth',
    arcId: 'geese',
    rightnessDelta: 3,
  },
  {
    id: 'rumor_norse_yule_trough',
    deck: 'norse',
    titleRu: 'Северная молва: йольский кабан в овсяной квашне',
    titleEn: 'Norse rumor: Yule-boar baked in oat mash',
    bodyRu: 'Хлебный страж в стужу поёт скальдическую счёту — говорят, его можно умилостивить не сталью, а солью с порога.',
    bodyEn: 'The grain-ward chants a skaldic tally in the frost — some say salt from the threshold appeases it better than steel.',
    truth: 'verified',
    arcId: 'kolobok',
    rightnessDelta: 4,
  },
  // Finnish Tradition
  {
    id: 'rumor_finnish_hiisi_elk',
    deck: 'finnish',
    titleRu: 'Финская молва: Хийси просит песню вместо железа',
    titleEn: 'Finnish rumor: Hiisi demands a rune-song instead of iron',
    bodyRu: 'В карельской топи ружейная сталь вязнет в мху; кто знает три старых напева калевальского края, того трясина пропускает.',
    bodyEn: 'In the Karelian bog forged steel sinks in moss; whoever speaks three old Kalevala staves passes the mire unharmed.',
    truth: 'verified',
    arcId: 'own_story',
    rightnessDelta: 5,
  },
  {
    id: 'rumor_finnish_tuonela_swan',
    deck: 'finnish',
    titleRu: 'Финская молва: крылья Туонелы над запрудой',
    titleEn: 'Finnish rumor: Tuonela’s swan wings over the weir',
    bodyRu: 'Ночные перины в бору — отголосок чёрного лебедя Туонелы: они не тронут того, кто хранит живую нить памяти.',
    bodyEn: 'The night featherbeds echo Tuonela’s black swan: they spare whoever keeps a living thread of memory.',
    truth: 'halftruth',
    arcId: 'geese',
    rightnessDelta: 3,
  },
  {
    id: 'rumor_finnish_sampo_mill',
    deck: 'finnish',
    titleRu: 'Финская молва: жёрнов под водой не мелет муку',
    titleEn: 'Finnish rumor: the sunken millstone grinds no flour',
    bodyRu: 'Водяная мельница к югу от Выгони крутит колесо в обратную сторону, отмеряя оброк за забытое имя.',
    bodyEn: 'The watermill south of Vygon turns backward, measuring tribute for a forgotten name.',
    truth: 'verified',
    arcId: 'kolobok',
    rightnessDelta: 4,
  },
  // Turkic Tradition
  {
    id: 'rumor_turkic_albasty_well',
    deck: 'turkic',
    titleRu: 'Степная молва: Албасты у ночного колодца',
    titleEn: 'Turkic rumor: Albasty by the night well',
    bodyRu: 'Возле колодца в сумерках видят рыжую тень с гребнем — если заговорить с ней с порога, она отдаст медный оберег.',
    bodyEn: 'Near the well at dusk a red-haired shadow carries a comb — speak from the threshold and she yields a copper ward.',
    truth: 'halftruth',
    arcId: 'geese',
    rightnessDelta: 3,
  },
  {
    id: 'rumor_turkic_tulpar_track',
    deck: 'turkic',
    titleRu: 'Степная молва: огненный след за курганом',
    titleEn: 'Turkic rumor: ember hoofprints behind the barrow',
    bodyRu: 'На северо-западе над трясиной мелькают искры — дух степного коня стережёт печь от холодного Ерлика.',
    bodyEn: 'Northwest above the mire bright sparks dance — a steppe spirit-steed guards the stove against cold Erlik.',
    truth: 'verified',
    arcId: 'own_story',
    rightnessDelta: 5,
  },
  {
    id: 'rumor_turkic_shurale_riddle',
    deck: 'turkic',
    titleRu: 'Степная молва: Шурале торгуется загадками',
    titleEn: 'Turkic rumor: Shurale bargains in riddles',
    bodyRu: 'Лесной хозяин уважает не золото, а твёрдое слово; за верную отгадку он закрывает долги перекрёстка.',
    bodyEn: 'The forest lord honors a firm word over coin; for a true riddle he squares the debts of the crossroads.',
    truth: 'verified',
    arcId: 'kolobok',
    rightnessDelta: 4,
  },
];

export const ALL_RUMOR_POOL: readonly RumorSpec[] = [...RUMOR_POOL, ...DECK_RUMOR_POOL];

export function createInitialNotebook(): Notebook {
  return {
    entries: [],
    arcs: {
      kolobok: {
        id: 'kolobok',
        title: 'Колобок: тесто и кровь',
        titleEn: 'Kolobok: Dough and Blood',
        status: 'seeded',
        fragments: [],
        fragmentsEn: [],
      },
      geese: {
        id: 'geese',
        title: 'Гуси и перины',
        titleEn: 'Geese and Featherbeds',
        status: 'seeded',
        fragments: [],
        fragmentsEn: [],
      },
      own_story: {
        id: 'own_story',
        title: 'Печь и порог (своя сказка)',
        titleEn: 'The Stove and the Threshold',
        status: 'seeded',
        fragments: [],
        fragmentsEn: [],
      },
    },
    rightness: 20,
    rumorsSeen: [],
    factions: { vygon: 0, fox_law: 0, yaga: 0 },
    flashbacksSeen: [],
  };
}

export function clampRightness(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)));
}

export function applyRightness(nb: Notebook, delta: number): number {
  nb.rightness = clampRightness(nb.rightness + delta);
  return nb.rightness;
}

export function clampFactionStanding(value: number): number {
  return Math.max(-50, Math.min(100, Math.round(value)));
}

export function shiftFaction(nb: Notebook, faction: FactionId, delta: number): number {
  if (!nb.factions) nb.factions = { vygon: 0, fox_law: 0, yaga: 0 };
  nb.factions[faction] = clampFactionStanding((nb.factions[faction] ?? 0) + delta);
  return nb.factions[faction];
}

export function getDominantFaction(nb: Notebook): FactionId | null {
  const f = nb.factions ?? { vygon: 0, fox_law: 0, yaga: 0 };
  const ordered: { id: FactionId; val: number }[] = [
    { id: 'vygon', val: f.vygon ?? 0 },
    { id: 'fox_law', val: f.fox_law ?? 0 },
    { id: 'yaga', val: f.yaga ?? 0 },
  ];
  ordered.sort((a, b) => b.val - a.val);
  if (ordered[0].val < 30) return null;
  if (ordered[0].val === ordered[1].val) return null;
  return ordered[0].id;
}

export function getFactionStatusLabel(nb: Notebook, id: FactionId, lang: LanguageCode): string {
  const val = nb.factions?.[id] ?? 0;
  const ru = lang === 'ru' || lang === 'uk';
  if (id === 'vygon') {
    if (val >= 35) return ru ? 'Столп Круга Выгони' : 'Pillar of Vygon Circle';
    if (val >= 15) return ru ? 'Заступник дворов' : 'Defender of the Hearths';
    if (val <= -15) return ru ? 'В опале у старосты' : 'Shunned by the Elder';
    return ru ? 'Пришлый наёмник' : 'Hired Outsider';
  }
  if (id === 'fox_law') {
    if (val >= 35) return ru ? 'Хранитель Расчёта' : 'Keeper of the Ledger';
    if (val >= 15) return ru ? 'Доверенный Лисы' : 'Crossroads Broker';
    if (val <= -15) return ru ? 'Должник перекрёстка' : 'Crossroads Debtor';
    return ru ? 'Прохожий без сделки' : 'Unbound Wayfarer';
  }
  if (val >= 35) return ru ? 'Избранный Порога' : 'Anointed of the Threshold';
  if (val >= 15) return ru ? 'Званый гость избушки' : 'Threshold Guest';
  if (val <= -15) return ru ? 'Чуждая сталь' : 'Hostile Steel';
  return ru ? 'Наблюдаемый у межи' : 'Watched at the Border';
}

export function getRightnessTier(nb: Notebook): RightnessTierId {
  const r = nb.rightness;
  if (r < 20) return 'meat';
  if (r < 60) return 'stranger';
  if (r < 85) return 'known';
  return 'legend';
}

export function getRightnessTitle(nb: Notebook, lang: LanguageCode): string {
  const tier = getRightnessTier(nb);
  const ru = lang === 'ru';
  switch (tier) {
    case 'meat':
      return ru ? 'Мясо' : 'Stray Flesh';
    case 'stranger':
      return ru ? 'Чужак' : 'Stranger';
    case 'known':
      return ru ? 'Свой по приметам' : 'Known by Signs';
    case 'legend':
      return ru ? 'Сказочный' : 'Storied One';
  }
}

export function getTradePriceMultiplier(nb: Notebook): number {
  const tier = getRightnessTier(nb);
  let mult = 1.0;
  if (tier === 'meat') mult = 1.2; // +20% markup
  else if (tier === 'known') mult = 0.9; // -10% discount
  else if (tier === 'legend') mult = 0.85; // -15% discount
  const f = nb.factions ?? { vygon: 0, fox_law: 0, yaga: 0 };
  if (f.vygon >= 20) mult -= 0.08;
  if (f.fox_law >= 20) mult -= 0.07;
  if (f.vygon <= -20) mult += 0.1;
  return Math.max(0.7, Math.min(1.35, Math.round(mult * 100) / 100));
}

export function getDeckCampaignLore(
  deck: FolkloreDeckId,
  lang: LanguageCode,
): { title: string; subtitle: string; lensNote: string } {
  const ru = lang === 'ru' || lang === 'uk';
  switch (deck) {
    case 'norse':
      return {
        title: ru ? 'Северная сага: Иней и Клятва' : 'Norse Saga: Rime & Oath-Shield',
        subtitle: ru
          ? 'Старые сказки переложены на лад скальдов: Збруч зовётся Соляным Столпом, Леший — хозяином фьорда.'
          : 'Old tales tuned to skaldic verse: Zbruch stands as the Salt Pillar, and Leshy guards the frozen timber-fjord.',
        lensNote: ru ? 'Активны северные слухи, заказы и реплики.' : 'Norse rumors, bounties, and NPC greetings active.',
      };
    case 'finnish':
      return {
        title: ru ? 'Финский калев: Песнь и Туонела' : 'Finnish Kaleva: Rune-Song & Tuonela',
        subtitle: ru
          ? 'Края отмеряются не мечом, а словом: водяной жёрнов Сампо и крылья лебедя Туонелы ведут тропу.'
          : 'The border answers song over iron: sunken Sampo millstones and Tuonela’s swan wings guide the trail.',
        lensNote: ru ? 'Активны карельские слухи, заказы и реплики.' : 'Finnish rumors, bounties, and NPC greetings active.',
      };
    case 'turkic':
      return {
        title: ru ? 'Тюркский дастан: Степь и Порог' : 'Turkic Dastan: Steppe & Threshold',
        subtitle: ru
          ? 'Перекрёсток помнит Шурале и Албасты: здесь судят загадкой, огнём очага и честным словом.'
          : 'Crossroads remember Shurale and Albasty: judged by riddles, hearth fire, and unbroken word.',
        lensNote: ru ? 'Активны степные слухи, заказы и реплики.' : 'Turkic rumors, bounties, and NPC greetings active.',
      };
    case 'slavic':
    default:
      return {
        title: ru ? 'Славянская быль: Лихолесье и Печь' : 'Slavic Tale: Gloamwood & Hearth',
        subtitle: ru
          ? 'Исконная нить Выгони: кровь Ярина в квашне, малые гуси-перины и Перевёрнутая печь Дна.'
          : 'The native weave of Vygon: Yarin’s blood-dough, flying featherbeds, and the Inverted Stove at The Bottom.',
        lensNote: ru ? 'Исконный канон Лихолесья.' : 'Original Gloamwood canon.',
      };
  }
}

export function getHeroPastOriginSummary(
  motivation: PlayerMotivationId,
  memoryPaid: boolean,
  lang: LanguageCode,
): { originTitle: string; originDesc: string; pawnedMemoryTitle: string; pawnedMemoryDesc: string } {
  const ru = lang === 'ru' || lang === 'uk';
  if (motivation === 'find_sister') {
    return {
      originTitle: ru ? 'Обет крови: След пропавшей сестры' : 'Blood Oath: Trace Missing Sister',
      originDesc: ru
        ? 'Три зимы назад сестра пошла за болотными огнями к северному идолу — у тебя на поясе осталась лишь её алая лента.'
        : 'Three winters ago your sister followed marsh lanterns toward the northern idol — only her scarlet flax ribbon remained.',
      pawnedMemoryTitle: memoryPaid
        ? ru ? 'Спаленная память: Лента у калитки' : 'Pawned Memory: Ribbon at the Gate'
        : ru ? 'Память цела: Голос сестры у ручья' : 'Memory Intact: Sister’s Voice by the Brook',
      pawnedMemoryDesc: memoryPaid
        ? ru
          ? 'Зоряна сожгла на угольке воспоминание о том, как сестра завязывала ленту. Ты помнишь факт поиска, но забыл её смех.'
          : 'Zoryana burned the memory of her tying that ribbon in charcoal. You know why you hunt, yet her laughter is gone.'
        : ru
          ? 'Ты всё ещё помнишь теплоту льняной нити и тихий смех у летнего ручья.'
          : 'You still recall the warmth of the flax thread and quiet laughter beside the summer creek.',
    };
  }
  if (motivation === 'pay_debt') {
    return {
      originTitle: ru ? 'Обет крови: Долг побратима' : 'Blood Oath: Guild Blood Debt',
      originDesc: ru
        ? 'Побратим пал за серебряный подряд, подписанный старостой у перекрёстка. На костяной бирке осталась последняя зарубка.'
        : 'Your sworn brother fell for a silver tally sealed by the elder. One last notch remains on the bone ledger.',
      pawnedMemoryTitle: memoryPaid
        ? ru ? 'Спаленная память: Костяная бирка у костра' : 'Pawned Memory: Bone Tally at Camp'
        : ru ? 'Память цела: Имя побратима' : 'Memory Intact: Sworn Brother’s Name',
      pawnedMemoryDesc: memoryPaid
        ? ru
          ? 'За тропу к Яге ты отдал лицо павшего товарища — на ладони осталась лишь тяжёлая бирка без голоса.'
          : 'You traded your fallen comrade’s face for the path to Yaga — only the heavy tally remains without his voice.'
        : ru
          ? 'Его последнее слово у старого моста всё ещё звенит в твоей памяти яснее звона серебра.'
          : 'His last word by the old bridge still rings clearer in your mind than any silver coin.',
    };
  }
  return {
    originTitle: ru ? 'Обет крови: Чёрная метка Нави' : 'Blood Oath: Break the Nav Brand',
    originDesc: ru
      ? 'Ты сам когда-то надколол камень Збруча в стужу — теперь метка Нави жжёт под рёбрами с каждыми сумерками.'
      : 'Your own hand once chipped the Zbruch idol in the frost — now the Nav brand burns beneath your ribs every dusk.',
    pawnedMemoryTitle: memoryPaid
      ? ru ? 'Спаленная память: Ночь первого скола' : 'Pawned Memory: Night of the First Chisel'
      : ru ? 'Память цела: Старый дом до метки' : 'Memory Intact: Home Before the Brand',
    pawnedMemoryDesc: memoryPaid
      ? ru
        ? 'Ты отдал Зоряне воспоминание о тёплой избе до проклятия — холод Нави больше не щиплет сердце, но и дома ты не помнишь.'
        : 'You surrendered the memory of a warm hearth before the curse — Nav frost bites less, yet home is only a word now.'
      : ru
        ? 'За дымом болота всё ещё стоит образ тёплой печи, которую ты поклялся вернуть.'
        : 'Beyond the bog mist, the image of a warm stove before the brand still anchors your steps.',
  };
}

export function notebookAdd(
  nb: Notebook,
  input: Omit<TaleEntry, 'createdDay'> & { createdDay?: number },
  currentDay = 1,
): { added: boolean; entry: TaleEntry } {
  const existing = nb.entries.find((e) => e.id === input.id);
  if (existing) {
    existing.truth = input.truth === 'verified' ? 'verified' : existing.truth;
    if (input.body && !existing.body.includes(input.body)) {
      existing.body = input.body;
    }
    if (input.bodyEn && existing.bodyEn && !existing.bodyEn.includes(input.bodyEn)) {
      existing.bodyEn = input.bodyEn;
    }
    return { added: false, entry: existing };
  }
  const entry: TaleEntry = {
    ...input,
    createdDay: input.createdDay ?? currentDay,
  };
  nb.entries.unshift(entry);
  if (entry.rightnessDelta !== 0) {
    applyRightness(nb, entry.rightnessDelta);
  }
  return { added: true, entry };
}

export function notebookAddClue(
  nb: Notebook,
  id: string,
  title: string,
  clueText: string,
  clueMax = 3,
  arcId?: TaleArcId,
  truth: Truth = 'halftruth',
  currentDay = 1,
  titleEn?: string,
  clueTextEn?: string,
): { entry: TaleEntry; verifiedNow: boolean } {
  let existing = nb.entries.find((e) => e.id === id);
  let verifiedNow = false;
  if (!existing) {
    existing = {
      id,
      title,
      titleEn: titleEn ?? title,
      kind: 'clue',
      arcId,
      body: clueText,
      bodyEn: clueTextEn ?? clueText,
      clueCount: 1,
      clueMax,
      truth: 1 >= clueMax ? 'verified' : truth,
      truthChecked: false,
      rightnessDelta: 2,
      createdDay: currentDay,
    };
    nb.entries.unshift(existing);
    applyRightness(nb, 2);
    if (existing.truth === 'verified') verifiedNow = true;
  } else {
    const nextCount = Math.min(existing.clueMax ?? clueMax, (existing.clueCount ?? 0) + 1);
    existing.clueCount = nextCount;
    if (!existing.body.includes(clueText)) {
      existing.body = `${existing.body} · ${clueText}`;
    }
    if (clueTextEn && existing.bodyEn && !existing.bodyEn.includes(clueTextEn)) {
      existing.bodyEn = `${existing.bodyEn} · ${clueTextEn}`;
    }
    if (nextCount >= (existing.clueMax ?? clueMax) && existing.truth !== 'verified') {
      existing.truth = 'verified';
      applyRightness(nb, 3);
      verifiedNow = true;
    }
  }
  return { entry: existing, verifiedNow };
}

export function markTruthChecked(nb: Notebook, id: string): boolean {
  const e = nb.entries.find((item) => item.id === id);
  if (!e) return false;
  e.truthChecked = true;
  return true;
}

export function arcSet(
  nb: Notebook,
  id: TaleArcId,
  status: TaleArcStatus,
  fragmentRu?: string,
  fragmentEn?: string,
): TaleArc {
  const arc = nb.arcs[id];
  arc.status = status;
  if (fragmentRu && !arc.fragments.includes(fragmentRu)) {
    arc.fragments.push(fragmentRu);
  }
  if (fragmentEn && !arc.fragmentsEn.includes(fragmentEn)) {
    arc.fragmentsEn.push(fragmentEn);
  }
  if (status === 'resolved') {
    applyRightness(nb, 8);
  } else if (status === 'ripening') {
    applyRightness(nb, 3);
  }
  return arc;
}

export function recordFlashback(
  nb: Notebook,
  id: string,
  titleRu: string,
  titleEn: string,
  bodyRu: string,
  bodyEn: string,
  currentDay = 1,
  arcId: TaleArcId = 'own_story',
): boolean {
  if (!nb.flashbacksSeen) nb.flashbacksSeen = [];
  if (nb.flashbacksSeen.includes(id)) return false;
  nb.flashbacksSeen.push(id);
  notebookAdd(
    nb,
    {
      id: `fb_${id}`,
      title: titleRu,
      titleEn,
      kind: 'flashback',
      arcId,
      body: bodyRu,
      bodyEn,
      truth: 'verified',
      truthChecked: true,
      rightnessDelta: 4,
    },
    currentDay,
  );
  return true;
}

export function getRemainingRumorCount(nb: Notebook, deck: FolkloreDeckId = 'slavic'): number {
  if (deck === 'slavic') {
    return RUMOR_POOL.filter((r) => !nb.rumorsSeen.includes(r.id)).length;
  }
  const deckUnseen = DECK_RUMOR_POOL.filter((r) => r.deck === deck && !nb.rumorsSeen.includes(r.id)).length;
  const slavicUnseen = RUMOR_POOL.filter((r) => !nb.rumorsSeen.includes(r.id)).length;
  return deckUnseen + slavicUnseen;
}

/**
 * Picks an unseen rumor deterministically, prioritizing active folklore deck rumors when deck !== 'slavic',
 * appends it to Notebook, and returns it (or null if all rumors for that tradition + base pool are seen).
 */
export function pickRumor(
  nb: Notebook,
  seed: number,
  currentDay = 1,
  deck: FolkloreDeckId = 'slavic',
): RumorSpec | null {
  const deckUnseen =
    deck !== 'slavic'
      ? DECK_RUMOR_POOL.filter((r) => r.deck === deck && !nb.rumorsSeen.includes(r.id))
      : [];
  const unseen = deckUnseen.length > 0 ? deckUnseen : RUMOR_POOL.filter((r) => !nb.rumorsSeen.includes(r.id));
  if (unseen.length === 0) return null;
  const rng = mulberry32((seed ^ (nb.rumorsSeen.length * 7919)) >>> 0);
  const picked = unseen[Math.floor(rng() * unseen.length)];
  nb.rumorsSeen.push(picked.id);
  notebookAdd(
    nb,
    {
      id: picked.id,
      title: picked.titleRu,
      titleEn: picked.titleEn,
      kind: 'rumor',
      arcId: picked.arcId,
      body: picked.bodyRu,
      bodyEn: picked.bodyEn,
      truth: picked.truth,
      truthChecked: false,
      rightnessDelta: picked.rightnessDelta,
    },
    currentDay,
  );
  return picked;
}

export function hydrateNotebook(raw: unknown): Notebook {
  const base = createInitialNotebook();
  if (!raw || typeof raw !== 'object') return base;
  const obj = raw as Record<string, unknown>;
  if (Array.isArray(obj.entries)) {
    base.entries = obj.entries
      .filter((item): item is TaleEntry => Boolean(item && typeof item === 'object' && typeof (item as TaleEntry).id === 'string'))
      .map((item) => ({ ...item }));
  }
  if (obj.arcs && typeof obj.arcs === 'object') {
    const rawArcs = obj.arcs as Record<string, Partial<TaleArc>>;
    for (const id of ['kolobok', 'geese', 'own_story'] as const) {
      if (rawArcs[id]) {
        base.arcs[id] = {
          ...base.arcs[id],
          ...rawArcs[id],
          fragments: Array.isArray(rawArcs[id]?.fragments) ? [...rawArcs[id]!.fragments!] : [],
          fragmentsEn: Array.isArray(rawArcs[id]?.fragmentsEn) ? [...rawArcs[id]!.fragmentsEn!] : [],
        };
      }
    }
  }
  if (typeof obj.rightness === 'number' && Number.isFinite(obj.rightness)) {
    base.rightness = clampRightness(obj.rightness);
  }
  if (Array.isArray(obj.rumorsSeen)) {
    base.rumorsSeen = obj.rumorsSeen.filter((v): v is string => typeof v === 'string');
  }
  if (obj.factions && typeof obj.factions === 'object') {
    const rawFac = obj.factions as Record<string, unknown>;
    for (const id of ['vygon', 'fox_law', 'yaga'] as const) {
      if (typeof rawFac[id] === 'number' && Number.isFinite(rawFac[id] as number)) {
        base.factions[id] = clampFactionStanding(rawFac[id] as number);
      }
    }
  }
  if (Array.isArray(obj.flashbacksSeen)) {
    base.flashbacksSeen = obj.flashbacksSeen.filter((v): v is string => typeof v === 'string');
  }
  return base;
}
