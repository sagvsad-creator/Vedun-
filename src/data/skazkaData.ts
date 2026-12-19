import type { PlayerMotivationId } from '../core/events';
import type { LanguageCode } from '../core/i18n';
import type { FolkloreDeckId } from '../world/worldGen';

export type ExtendedNpcId =
  | 'zoryana'
  | 'miroslav'
  | 'shrine'
  | 'leshy'
  | 'doroga'
  | 'wanderer'
  | 'well_children'
  | 'kolobok'
  | 'fox_law'
  | 'yaga'
  | 'barrow_bottom';

export const EXTENDED_SPEAKERS: Record<
  Exclude<ExtendedNpcId, 'zoryana' | 'miroslav' | 'shrine' | 'leshy'>,
  { ru: string; en: string }
> = {
  doroga: { ru: 'КУЗНЕЦ ДОРОГА', en: 'SMITH DOROGA' },
  wanderer: { ru: 'СТРАННИК У ДОСКИ', en: 'WANDERER BY THE BOARD' },
  well_children: { ru: 'ДЕТИ У КОЛОДЦА', en: 'CHILDREN BY THE WELL' },
  kolobok: { ru: 'КОЛОБОК (СТАРЫЙ ДЕД)', en: 'KOLOBOK (THE OLD WARD)' },
  fox_law: { ru: 'ЛИСА-ЗАКОН', en: 'FOX-LAW' },
  yaga: { ru: 'ХОЗЯЙКА ПОРОГА (ЯГА)', en: 'KEEPER OF THE THRESHOLD (YAGA)' },
  barrow_bottom: { ru: 'ДНО КУРГАНА · ПЕРВЫЙ КОЛОБОК', en: 'BARROW BOTTOM · FIRST KOLOBOK' },
};

const DECK_SPEAKER_OVERRIDES: Partial<
  Record<FolkloreDeckId, Partial<Record<ExtendedNpcId, { ru: string; en: string }>>>
> = {
  norse: {
    shrine: { ru: 'РУНИЧЕСКИЙ КАМЕНЬ ФЬОРДА', en: 'FJORD RUNESTONE SPIRIT' },
    wanderer: { ru: 'СКАЛЬД У ДОСКИ', en: 'SKALD BY THE BOARD' },
    kolobok: { ru: 'ЙОЛЬСКИЙ СТРАЖ (РЖАНОЙ ЩИТ)', en: 'YULE WARD (RYE-SHIELD)' },
    fox_law: { ru: 'РЫЖАЯ КЛЯТВА ПЕРЕКРЁСТКА', en: 'RED OATH-FOX OF THE CROSSROADS' },
    yaga: { ru: 'ВЕЛЬВА МЕЖИ (ЯГА)', en: 'BORDER VOLVA (YAGA)' },
    barrow_bottom: { ru: 'ДНО КУРГАНА · ДРЕВНИЙ ДРАУГР', en: 'BARROW BOTTOM · ANCIENT DRAUGR' },
  },
  finnish: {
    shrine: { ru: 'КАМЕНЬ КАЛЕВАЛЫ', en: 'KALEVALA HEARTH-STONE' },
    wanderer: { ru: 'РУНОПЕВЕЦ У КОСТРА', en: 'RUNE-SINGER BY THE HEARTH' },
    kolobok: { ru: 'ХРАНИТЕЛЬ САМПО (ДЕД)', en: 'SAMPO WARD (OLD LOAF)' },
    fox_law: { ru: 'ЛИСА ТУОНЕЛЫ', en: 'FOX OF TUONELA' },
    yaga: { ru: 'ЛОВХИ ПОХЬОЛЫ (ХОЗЯЙКА ПОРОГА)', en: 'LOUHI OF POHJOLA (THRESHOLD KEEPER)' },
    barrow_bottom: { ru: 'ДНО КУРГАНА · ПОДВОДНЫЙ ЖЁРНОВ', en: 'BARROW BOTTOM · SUNKEN MILLSTONE' },
  },
  turkic: {
    shrine: { ru: 'ДРЕВНИЙ БАЛБАЛ СТЕПИ', en: 'ANCIENT STEPPE BALBAL' },
    wanderer: { ru: 'АКЫН У ДОСКИ', en: 'AKYN BY THE BOARD' },
    kolobok: { ru: 'СВЯЩЕННЫЙ ЛЕПЁШЕЧНЫЙ ДЕД', en: 'SACRED HEARTH-LOAF ELDER' },
    fox_law: { ru: 'СУДЬЯ ПЕРЕКРЁСТКА · ТЮЛЬКЮ', en: 'CROSSROADS JUDGE · TULKU' },
    yaga: { ru: 'ХОЗЯЙКА ПОРОГА · УМАЙ-МЕЖА', en: 'THRESHOLD MISTRESS · UMAY-BORDER' },
    barrow_bottom: { ru: 'ДНО КУРГАНА · ПЕРВЫЙ ОЧАГ ЕРЛИКА', en: 'BARROW BOTTOM · FIRST HEARTH OF ERLIK' },
  },
};

export function getDeckLocalizedSpeaker(
  npcId: ExtendedNpcId,
  deck: FolkloreDeckId,
  lang: LanguageCode,
): string | null {
  const override = DECK_SPEAKER_OVERRIDES[deck]?.[npcId];
  if (!override) return null;
  return lang === 'ru' || lang === 'uk' ? override.ru : override.en;
}

export const SKAZKA_DIALOGUE_TEXTS: Record<string, { ru: string; en: string }> = {
  // === ZORYANA ACT II ===
  ZOR_INTRO_NORMAL: {
    ru: 'Метка Нави под твоим воротом не гаснет. Покуда колобок бродит по выгону, а в бору метут крыльями перины — травы не просохнут.',
    en: 'The Nav mark under your collar still smolders. While the loaf roams the pasture and featherbeds sweep the pines, no herb will dry.',
  },
  ZOR_DUSK_LOW_RIGHT: {
    ru: 'Ты чужой, ведун, и в твоих шагах пахнет старым тестом. Не задерживайся у очага.',
    en: 'You are a stranger, Vedun, and your boots smell of stale dough. Do not linger by my hearth.',
  },
  ZOR_NIGHT_URGENT: {
    ru: 'Слышишь шорох под крышей?! Перины кружат над избами в мёртвый час! Не трать слова — ищи их по пуху.',
    en: 'Hear that rustle over the eaves?! Featherbeds circle the huts in the dead hour! Waste no words — track the bloodied down.',
  },
  ZOR_GREET_ACT2_HOOK: {
    ru: 'Послушай… ты видел перо у плотины? Брата моего малого в глухую ночь унесли не гуси — летела живая перина к избушке Яги.',
    en: 'Listen… did you see the quill by the weir? My little brother was not taken by birds — a living featherbed carried him toward Yaga’s threshold hut.',
  },
  ZOR_ACT2_CHOICE_ASK: {
    ru: 'Расспросить о цене прохода к Яге',
    en: 'Ask what price the threshold demands',
  },
  ZOR_ACT2_PAY_MEMORY: {
    ru: 'Я отдам своё детское воспоминание, чтобы тропа к избушке открылась',
    en: 'Give a childhood memory so the path to the hut opens',
  },
  ZOR_ACT2_MEMORY_PAID: {
    ru: 'Записала на угольке твою самую тёплую память… Ступай на северо-восток в дремучий бор. Яга не зверь — она нанимает.',
    en: 'I wrote down your warmest memory in charcoal… Walk northeast into the deep pine woods. Yaga is no beast — she hires.',
  },
  ZOR_MEMORY_HOLLOW_GREET: {
    ru: 'Уголёк в моей печи всё ещё хранит твою память — глаза у тебя стали холоднее, будто с порога Нави.',
    en: 'Charcoal in my stove still holds your memory — your eyes look colder now, like one standing on Nav’s threshold.',
  },
  ZOR_ACT2_ASK_BROTHER: {
    ru: 'К чему готовиться на пороге Яги?',
    en: 'How should I meet Yaga at her threshold?',
  },
  ZOR_ACT2_BROTHER_INFO: {
    ru: 'Не поднимай клинок на пороге — заговори с ней, когда починишь капище Збруча собственной кровью.',
    en: 'Do not draw steel on her lintel — speak with her once the Zbruch shrine is mended with your own blood.',
  },
  ZOR_ACT2_CHOICE_GIFT: {
    ru: 'Принять пучок трав против Нави (+2 травы)',
    en: 'Accept anti-Nav herbs (+2 herbs)',
  },
  ZOR_POST_NIGHT_DOLL: {
    ru: 'Твоя деревянная кукла у очага сама поворачивается лицом к бору. Ночью дорога к Яге ближе, чем кажется.',
    en: 'Your carved hearth doll turns its face toward the pine woods on its own. At night the road to Yaga runs shorter than it seems.',
  },

  // === WANDERER ===
  WAN_REFUSE_MEAT: {
    ru: 'С дороги, бродяга. С пустой тетрадью и недобрыми приметами я баек не делю.',
    en: 'Step aside, stray. I share no tales with one whose notebook is bare and marks run foul.',
  },
  WAN_NO_MORE: {
    ru: 'Все слухи этой округи уже легли на твои страницы, ведун. Теперь читай следы сам.',
    en: 'Every rumor in these woods is already inked on your pages, Vedun. Read the tracks yourself now.',
  },
  WAN_GREET_KNOWN: {
    ru: 'Вижу по приметам — ты свои строчки не продал. Есть свежий шёпот с большака — послушаешь?',
    en: 'Your marks tell me you have not sold your lines. There is fresh whisper from the highroad — care to listen?',
  },
  WAN_GREET_STRANGER: {
    ru: 'Постой у доски, путник. Сказок в Выгони больше, чем хлеба в печи, да не всякая — правда.',
    en: 'Pause by the board, traveler. There are more tales in Vygon than loaves in the oven, and not all are true.',
  },
  WAN_CHOICE_RUMOR: {
    ru: 'Выслушать новый слух (запись в Тетрадь)',
    en: 'Listen to a fresh rumor (logs to Notebook)',
  },
  WAN_RUMOR_GIVEN: {
    ru: 'Запомни да проверь: слово в тетради либо застынет воском, либо обернётся ложью.',
    en: 'Remember and verify: a word in your notebook either sets like wax or turns into a lie.',
  },
  WAN_CHOICE_BOARD: {
    ru: 'Осмотреть заказы на зверей (Доска)',
    en: 'Inspect beast contracts on the board',
  },
  WAN_BOARD_INFO: {
    ru: 'На доске держатся два живых заказа. Ищи след по пуху, тесту, воску или золе ведьминским чутьём [E].',
    en: 'The board holds up to two active hunts. Track feather, dough, wax, or ash with Vedun Sense [E].',
  },

  // === MIROSLAV ACT I DOUGH ===
  MIR_DOUGH_CONFESS: {
    ru: 'Старый Ярин сам отдал кровь в квашню! Без того оберега волки вырезали бы весь выгон до зимы!',
    en: 'Old Yarin gave his own blood to the kneading trough! Without that ward-loaf the wolves would have slaughtered the pasture before winter!',
  },
  MIR_DOUGH_BARN: {
    ru: 'Тропы теста уходят от амбара к стогам на выгоне… Хочешь судить — найди сам Колобок.',
    en: 'The dough tracks lead from the barn toward the pasture haystacks… If you would judge, find the Kolobok yourself.',
  },
  MIR_CHOICE_DOUGH: {
    ru: 'Прижать старосту за кровавую квашню в амбаре',
    en: 'Press the elder about the blood-dough vat in the barn',
  },
  MIR_GREET_DUSK: {
    ru: 'Солнце падает за Збруч — запирай ставни на засов, ведун, не броди по околице понапрасну.',
    en: 'The sun drops past Zbruch — bar your shutters tight, Vedun, and do not linger in the lanes.',
  },
  MIR_GREET_NIGHT: {
    ru: 'Уходи, ведун! В мёртвый час я двери не открываю — заплачу вдвойне завтра на рассвете.',
    en: 'Leave, Vedun! I open no door in the dead hour — I will pay double at dawn.',
  },
  MIR_CHOICE_DOUGH_SILENCE: {
    ru: 'Потребовать серебро за молчание о кровавой квашне (+35 серебра, -правота)',
    en: 'Demand hush silver for the blood-dough vat (+35 silver, -Rightness)',
  },
  MIR_DOUGH_SILENCE_RES: {
    ru: 'На, подавись звоном! Только не болтай бабам у колодца, чья кровь держала волков от хлева.',
    en: 'Take the coin and choke on it! Just keep your tongue shut by the well about whose blood kept the wolves from the byre.',
  },
  MIR_FACTION_VYGON_PRAISE: {
    ru: 'Круг Выгони помнит, как ты берёг наши дворы: кузнец и лавки держат для тебя скидку.',
    en: 'The Vygon Circle remembers how you shielded our yards: smith and traders keep a loyal discount for you.',
  },

  // === DOROGA THE SMITH ===
  DOR_GREET_DAY: {
    ru: 'Мечи нынче не точатся без соли — жирная сажа от топей садится на клинок. Кузня работает по чести.',
    en: 'Blades refuse an edge without salt — greasy mire soot clings to the steel. My forge keeps fair measure.',
  },
  DOR_GREET_DUSK: {
    ru: 'Наковальня звенит глухо под закат… Приметил я в бору: ели гнут макушки на северо-запад, к старому кургану.',
    en: 'The anvil rings hollow at dusk… I noticed pines in the deep woods bending northwest, toward the old barrow.',
  },
  DOR_FACTION_DISCOUNT: {
    ru: 'Своим людям Круга Выгони или тем, кто договорился с Лисой, я уступаю в цене у горна.',
    en: 'For friends of Vygon Circle or trusted brokers of Fox-Law, my forge lowers the silver price.',
  },
  DOR_CHOICE_FORGE: {
    ru: 'Выковать серебряный клинок (цена зависит от Тетради и фракций)',
    en: 'Temper silver blade (price scales with Notebook & factions)',
  },
  DOR_CHOICE_RUMOR: {
    ru: 'Расспросить про гнутые ели в бору',
    en: 'Ask about the bent pines in the deep forest',
  },
  DOR_RUMOR_REPLY: {
    ru: 'Три зимы назад под корнями у кургана шевелилась старая печь. Не бей камни в лоб — говори с ней знаками.',
    en: 'Three winters back an old stove stirred beneath the barrow roots. Do not strike stone head-on — answer it with Signs.',
  },
  DOR_FORGE_DONE: {
    ru: 'Держи чистое серебро. У порога Яги этим не маши — прибереги для стай упырей и волков.',
    en: 'Take clean silver. Do not swing it across Yaga’s threshold — save it for upyr packs and wolves.',
  },
  DOR_FORGE_POOR: {
    ru: 'Мало серебра и трофейной шкуры, ведун. Отработай заказ на доске — тогда приходи к горну.',
    en: 'Short on silver and monster trophies, Vedun. Clear a board contract first, then come back to the bellows.',
  },

  // === WELL CHILDREN ===
  KID_GREET_DAY: {
    ru: 'Дядька, дядька! По крыше сарая ночью кто-то круглый катался и песни пел, а за ним — три волка тихо-тихо!',
    en: 'Mister! Last night something round rolled over the barn roof singing, and three wolves padded quietly right behind it!',
  },
  KID_GREET_DUSK: {
    ru: 'Петька сапожок потерял у запруды… Когда подуло холодом, с крыши спустилась белая перина без птицы!',
    en: 'Petka lost his boot by the weir… When the chill blew in, a white featherbed floated down with no goose inside!',
  },
  KID_CHOICE_LISTEN: {
    ru: 'Угостить хлебом и запомнить примету (+Запись)',
    en: 'Share bread and note the sighting (+Notebook)',
  },
  KID_THANKS: {
    ru: 'Во-от туда покатился — к дальним стогам! А перина полетела через речку в тёмный бор!',
    en: 'Thaaat way it rolled — toward the far haystacks! And the featherbed flew across the creek into the dark pines!',
  },

  // === KOLOBOK ===
  KOL_GREET: {
    ru: 'Я от старости скребён, я на крови замешён… Постой, ведун, не руби старого деда Ярина за чужую рожь!',
    en: 'Scraped from old age, kneaded in blood… Hold on, Vedun — do not cleave old Yarin for another man’s rye!',
  },
  KOL_CHOICE_SLAY: {
    ru: 'Рассечь обережное тесто — вернуть покой (+трофей, -правота)',
    en: 'Cleave the ward-dough — end the anomaly (+trophy, -Rightness)',
  },
  KOL_CHOICE_FOX: {
    ru: 'Передать Колобка Лисе-закону у перекрёстка',
    en: 'Send Kolobok to Fox-Law at the crossroads',
  },
  KOL_CHOICE_DED: {
    ru: 'Назначить новым стражем выгона — Дедом-Колобком (+Эхо)',
    en: 'Appoint him Vygon’s guardian — Grandfather Kolobok (+Echo)',
  },
  KOL_RES_SLAY: {
    ru: 'Тесто рассыпалось тёплым пеплом. Деревня цела, но без стража волки осмелеют к зиме.',
    en: 'The dough crumbled to warm ash. The huts are safe, though without a ward the wolves will grow bold by winter.',
  },
  KOL_RES_FOX: {
    ru: 'Лиса усмехнулась в рыжий ус и приняла плату. Сказка закрыта по старому закону, да горчит чужая сделка.',
    en: 'Fox-Law smiled behind red whiskers and claimed her fee. The old law closed the tale, though the bargain tastes bitter.',
  },
  KOL_RES_DED: {
    ru: 'Пусть так! Покачусь меж стогов да буду стеречь ребят от злой стаи. Увидимся ещё у самой Печи, ведун!',
    en: 'So be it! I shall roll between the haystacks and turn wolves from the children. We will meet once more by The Stove, Vedun!',
  },

  // === FOX-LAW ===
  FOX_GREET: {
    ru: 'У каждого перекрёстка свой закон, ведун. Приведёшь живую сказку или заплатишь серебром — я перепишу чужую строчку.',
    en: 'Every crossroads keeps its own law, Vedun. Bring a living tale or pay silver, and I will rewrite another’s line.',
  },
  FOX_CHOICE_BRIBE: {
    ru: 'Проверить правду о Лисе (закрыть слух)',
    en: 'Challenge Fox-Law on forged endings (unmasks false rumor)',
  },
  FOX_BRIBE_RES: {
    ru: 'Хвост не обманешь: я не беру серебро даром — лишь меняю свидетеля на тишину.',
    en: 'You cannot fool a fox’s tail: I never take silver for free — only a witness traded for silence.',
  },
  FOX_GREET_DEBT: {
    ru: 'Колобок не дошёл до моего перекрёстка по твоей воле, ведун. Старый закон требует дорожного залога за сломанную строчку.',
    en: 'Kolobok never reached my crossroads by your doing, Vedun. The old law demands a road toll for a broken verse.',
  },
  FOX_CHOICE_PAY_TOLL: {
    ru: 'Внести дорожный залог за Колобка (-25 серебра, +правота)',
    en: 'Pay the crossroads toll for Kolobok (-25 silver, +Rightness)',
  },
  FOX_TOLL_PAID: {
    ru: 'Звонкое серебро сходится в счёте. Можешь идти к порогу Яги без рыжего хвоста за спиной.',
    en: 'True silver squares the ledger. Walk on to Yaga’s threshold without a red tail shadowing your heels.',
  },
  FOX_CHOICE_CHARTER_BOON: {
    ru: 'Принять долю Лисы-Закона (+20 серебра с дорожного счёта)',
    en: 'Claim Fox-Law’s crossroads dividend (+20 silver from the toll ledger)',
  },
  FOX_CHARTER_BOON_RES: {
    ru: 'Держи свой пай из медного сундука, доверенный. Если у Дна Кургана захочешь свести концы в нашу книгу — я буду рядом.',
    en: 'Take your share from the brass chest, trusted broker. Should you close the Barrow’s ledger in our name, I will stand witness.',
  },

  // === SHRINE VISION / HERO PAST ===
  SHRINE_CHOICE_FLASHBACK: {
    ru: 'Вспомнить, кто впервые надколол камень Збруча (Видение прошлого)',
    en: 'Recall whose hand first chipped the Zbruch idol (Memory Vision)',
  },
  SHRINE_FLASHBACK_BREAK_CURSE: {
    ru: 'Мороз жжёт пальцы: ты видишь собственную молодую руку с зубилом у Збруча — клятва была скреплена страхом перед зимой, и кровь легла на камень добровольно.',
    en: 'Frost bites your fingers: you see your own younger hand holding a chisel at Zbruch — the oath was struck out of fear of winter, and your blood sealed the stone willingly.',
  },
  SHRINE_FLASHBACK_FIND_SISTER: {
    ru: 'В глади болота вспыхивает алая льняная лента: три зимы назад сестра не бежала — она шла по следу огоньков, чтобы отвести беду от твоего порога.',
    en: 'A scarlet flax ribbon flares on the bog water: three winters back your sister did not flee — she followed the marsh lights to draw calamity away from your door.',
  },
  SHRINE_FLASHBACK_PAY_DEBT: {
    ru: 'Из трещины камня слышен голос побратима: он сам бросил серебряный пай на алтарь Мирослава, чтобы выкупить тебя из первого налёта Нави.',
    en: 'Your sworn brother’s voice echoes from the cracked stone: he cast his own silver share onto Miroslav’s altar to ransom you from the first Nav raid.',
  },

  // === YAGA (THRESHOLD KEEPER) ===
  YAGA_GREET_UNWORTHY: {
    ru: 'Порог дрожит от чужой стали! Поправь сперва Збруч собственной кровью, потом суйся к моей избушке!',
    en: 'My threshold shudders at hostile steel! Mend Zbruch with your own blood first before knocking on this hut!',
  },
  YAGA_GREET_WORTHY: {
    ru: 'Заходи, коли знаешь цену порогу — ведь Збруч когда-то надколола твоя же рука, прежде чем память выветрилась. Я не ем ребят — я прячу их от стужи Нави и учу мести заслон.',
    en: 'Step in, since you know the threshold’s toll — for it was your own hand that chipped Zbruch before your memory thinned. I do not devour children — I shelter them from Nav frost and teach them to sweep the border.',
  },
  YAGA_CHOICE_RETURN: {
    ru: 'Вернуть брата Зоряны домой, поставив собственный знак',
    en: 'Return Zoryana’s brother home by sealing the threshold with your Sign',
  },
  YAGA_CHOICE_STAY: {
    ru: 'Оставить дитя учиться у порога (Малая Яга — Эхо)',
    en: 'Let the child remain to guard the threshold (Little Yaga Echo)',
  },
  YAGA_RES_RETURN: {
    ru: 'Забирай малого — раз ведун подпёр заслон своим знаком. Передай знахарке: долг уплачен.',
    en: 'Take the boy — since a Vedun himself braced the threshold with his Sign. Tell the herbalist the debt is paid.',
  },
  YAGA_RES_STAY: {
    ru: 'Мудро судишь, сказочник. Печи в деревне потеплеют, а у меня вырастет новая Малая Яга.',
    en: 'Wisely judged, storyteller. Village hearths will burn warmer, and a Little Yaga will grow at my door.',
  },
  YAGA_CHOICE_MEMORY_WITNESS: {
    ru: '[Спаленная память] Выложить на порог пепел уголька Зоряны',
    en: '[Pawned Memory] Lay Zoryana’s charred memory-ash upon the threshold',
  },
  YAGA_MEMORY_ECHO: {
    ru: 'Яга втягивает тёплый дымок и кивает: «Пустая грудь не боится Нави. Ты отдал память о доме — возьми право Порога говорить от имени границы у Дна Кургана».',
    en: 'Yaga draws in the warm smoke and nods: “A hollowed chest fears no Nav chill. Since you paid with home’s memory, claim the Threshold’s right to speak at The Barrow Bottom.”',
  },

  // === BARROW BOTTOM (ACT III) ===
  BAR_GREET: {
    ru: 'Затопленный курган дышит жаром старой печи. Из воды смотрит Первый Колобок — твоё собственное забытое начало. Печать снята Знаками — выбери, как завершится сказка.',
    en: 'The flooded barrow breathes old furnace heat. From the dark water rises the First Kolobok — your own forgotten beginning. Your Signs broke the seal — choose how the tale ends.',
  },
  BAR_GREET_SEALED: {
    ru: 'Сталь здесь бессильна! Сотвори Знаки (Q / 1–4) прямо перед Перевёрнутой печью, чтобы разбить её ледяной заслон.',
    en: 'Steel cuts nothing here! Cast Signs (Q / 1–4) directly before the Inverted Stove to shatter its frost seal.',
  },
  BAR_CHOICE_FINISH: {
    ru: 'ДОПИСАТЬ сказку — принять свою метку и запечатать Дно Знаками',
    en: 'FINISH WRITING the tale — accept your mark and seal The Bottom with Signs',
  },
  BAR_CHOICE_BURN: {
    ru: 'СЖЕЧЬ книгу сказок — разорвать все обеты и уйти на волю',
    en: 'BURN THE TALE — break every old oath and walk free into the endless wilds',
  },
  BAR_CHOICE_REWRITE: {
    ru: 'ПЕРЕПИСАТЬ на живого Колобка-Деда — отдать печи нового стража',
    en: 'REWRITE onto living Grandfather Kolobok — grant the stove a willing guardian',
  },
  BAR_CHOICE_VYGON_CHARTER: {
    ru: '[Круг Выгони] ОБЪЯВИТЬ ЗЕМСКУЮ ГРАМОТУ — закрыть печь ради мира дворов',
    en: '[Vygon Circle] SEAL THE VILLAGE CHARTER — lock the stove for the sake of the hearths',
  },
  BAR_CHOICE_YAGA_WARD: {
    ru: '[Порог Яги] ПРИШИТЬ ЗАСЛОН К ПОРОГУ — обратить печь в вечный щит от стужи Нави',
    en: '[Yaga Threshold] BIND THE THRESHOLD WARD — turn the stove into an eternal border shield',
  },
  BAR_CHOICE_FOX_LEDGER: {
    ru: '[Лиса-Закон] ЗАКРЫТЬ СЧЁТ ПЕРЕКРЁСТКА — перевести древний долг в книгу Лисы',
    en: '[Fox-Law] SQUARE THE GREAT LEDGER — fold the ancient debt into Fox-Law’s book',
  },
  BAR_CHOICE_PAST_VISION: {
    ru: 'Заглянуть в устье печи и узнать своё забытое имя',
    en: 'Peer into the furnace mouth to reclaim your forgotten name',
  },
  BAR_PAST_VISION_RES: {
    ru: 'В углях проступает дата первой зимы: ты был не наёмником — ты сам запечатал печь в год голода, оставив на камне Збруча половину своей сказки.',
    en: 'Dates glow inside the coals: you were no wandering mercenary — you sealed this very stove in the famine winter, leaving half your own tale on the Zbruch idol.',
  },
  BAR_CHOICE_MEMORY_WITNESS: {
    ru: '[Спаленная память] Ответить Первому Колобку пустым сердцем без воспоминаний',
    en: '[Pawned Memory] Answer the First Kolobok with an unburdened, memory-ash heart',
  },
  BAR_MEMORY_WITNESS: {
    ru: 'Первый Колобок замолкает, вглядываясь в твоё пустое прошлое: «Кто отдал тепло детства за чужую дорогу — того печь не может затянуть внутрь. Шагай живым».',
    en: 'The First Kolobok falls silent, peering into your hollow past: “The stove cannot swallow one who burned childhood’s warmth for another’s road. Walk on living.”',
  },
  BAR_END_FINISH: {
    ru: 'Чернила легли ровно. Затопленная печь сомкнулась, а твоя история осталась былью на земле Выгони.',
    en: 'The ink settled true. The flooded hearth closed in peace, and your story became living truth across Vygon.',
  },
  BAR_END_BURN: {
    ru: 'Страницы вспыхнули синим пламенем! Метка пала, порог открыт — и теперь каждая ночь принадлежит твоей охоте.',
    en: 'The pages flared blue! The brand fell, the threshold opened — and now every endless night belongs to your hunt.',
  },
  BAR_END_REWRITE: {
    ru: 'Дед-Колобок скатился к тёплому заслону: печь смеётся живым голосом, а беда обернулась сказкой-оберегом.',
    en: 'Grandfather Kolobok rolled up to the warm grate: the furnace laughs with a living voice, and calamity turned into a protective tale.',
  },
  BAR_END_VYGON_CHARTER: {
    ru: 'Печать Круга Выгони легла поверх пепельных камней! Волки ушли в глушь, у дворов встали тёплые соляные вехи, а твоё имя вписано в общинную летопись.',
    en: 'The Vygon Circle’s seal settled over the ash stones! Wolves retreated deep into the woods, salt stakes rose beside every hut, and your name enters the village chronicle.',
  },
  BAR_END_YAGA_WARD: {
    ru: 'Порог Яги сомкнулся с Дном Кургана: печь дышит мягким золотым теплом, укрывая всю округу от ледяного дуновения Нави.',
    en: 'Yaga’s Threshold joined with The Barrow Bottom: the stove breathes gentle golden warmth, shielding the whole valley from Nav’s frost.',
  },
  BAR_END_FOX_LEDGER: {
    ru: 'Медный ключ Лисы провернулся в заслонке: все старые проклятия списаны по счёту перекрёстка, и дорога вперёд открыта в любую сторону света.',
    en: 'Fox-Law’s brass key turned inside the grate: every ancient curse is squared in the crossroads ledger, leaving every highroad open before you.',
  },

  // === FOLKLORE DECK CAMPAIGN LINES (NORSE / FINNISH / TURKIC) ===
  DECK_SHRINE_NORSE: {
    ru: '[Северная сага] На гранях идола проступает соляной иней фьорда — скальды звали этот камень Вехой Хель.',
    en: '[Norse Saga] Salt-rime of the fjord crusts the idol’s carved ribs — skalds named this monolith the Border-Stone of Hel.',
  },
  DECK_SHRINE_FINNISH: {
    ru: '[Финский калев] Камень гудит низким напевом кантеле — так звучит порог Похьолы перед бурей.',
    en: '[Finnish Kaleva] The stone hums with a low kantele drone — the voice of Pohjola’s gate before a gale.',
  },
  DECK_SHRINE_TURKIC: {
    ru: '[Тюркский дастан] На древнем балбале вспыхивает степная тамга огня и коня.',
    en: '[Turkic Dastan] Upon the weathered balbal flares a steppe tamga of hearth-fire and swift horse.',
  },
  DECK_WANDERER_NORSE: {
    ru: '[Северная сага] Под северным небом и волки крупнее, и клятвы тяжелее, воин.',
    en: '[Norse Saga] Under northern skies the wolves run taller and oaths weigh heavier, skald-blade.',
  },
  DECK_WANDERER_FINNISH: {
    ru: '[Финский калев] Карельская топь не любит спешки — слушай руны, прежде чем рубить.',
    en: '[Finnish Kaleva] The Karelian bog scorns haste — hear the rune-songs before drawing iron.',
  },
  DECK_WANDERER_TURKIC: {
    ru: '[Тюркский дастан] В степном пересказе у каждого перекрёстка свой Шурале и своя цена слова.',
    en: '[Turkic Dastan] By steppe reckoning, every crossroads hides its own Shurale and weighs every promise.',
  },
  DECK_KOLOBOK_NORSE: {
    ru: '[Северная сага] Хлебный круг поёт вису о соли, железе и долгой зиме Фимбулвинтер.',
    en: '[Norse Saga] The round loaf sings a skaldic verse of salt, iron, and the long Fimbulwinter frost.',
  },
  DECK_KOLOBOK_FINNISH: {
    ru: '[Финский калев] Тесто пахнет мельницей Сампо — оно помнит время, когда жёрнов ещё кормил север.',
    en: '[Finnish Kaleva] The dough smells of Sampo’s mill — it recalls when the great stone still fed the north.',
  },
  DECK_KOLOBOK_TURKIC: {
    ru: '[Тюркский дастан] Тёплый лепёшечный дух хранит юрту и двор от ночных степных волков.',
    en: '[Turkic Dastan] The warm hearth-loaf spirit guards yurt and yard alike from night steppe wolves.',
  },
  DECK_YAGA_NORSE: {
    ru: '[Северная сага] Вельва межи глядит одним глазом сквозь иней, сверяя твой жребий с норнами.',
    en: '[Norse Saga] The border volva peers with one eye through the rime, weighing your fate beside the Norns.',
  },
  DECK_YAGA_FINNISH: {
    ru: '[Финский калев] Ловхи Похьолы расправляет серый платок: на её пороге даже лебедь Туонелы притихает.',
    en: '[Finnish Kaleva] Louhi of Pohjola smooths her grey shawl: upon her lintel even Tuonela’s swan falls still.',
  },
  DECK_YAGA_TURKIC: {
    ru: '[Тюркский дастан] У порога пахнет дымом полыни и степным чабрецом — межа между живыми и миром теней.',
    en: '[Turkic Dastan] Smoke of wormwood and wild thyme drifts across the lintel — the border between living and shadow.',
  },
};

export interface FlashbackCopy {
  id: string;
  titleRu: string;
  titleEn: string;
  bodyRu: string;
  bodyEn: string;
}

export function getMotivationFlashback(
  motivation: PlayerMotivationId,
  slot: 'shrine_vision' | 'pawned_memory' | 'yaga_witness' | 'barrow_vision' | 'barrow_memory' | 'relic_vision',
): FlashbackCopy {
  if (slot === 'pawned_memory') {
    if (motivation === 'find_sister') {
      return {
        id: 'pawned_memory',
        titleRu: 'Уголёк Зоряны: Забытый смех сестры',
        titleEn: 'Zoryana’s Charcoal: Sister’s Forgotten Laughter',
        bodyRu: 'Ты отдал память о том дне, когда повязал алую льняную ленту у калитки, чтобы открылась тропа к Яге.',
        bodyEn: 'You surrendered the memory of tying her scarlet flax ribbon at the gate so the trail to Yaga would open.',
      };
    }
    if (motivation === 'pay_debt') {
      return {
        id: 'pawned_memory',
        titleRu: 'Уголёк Зоряны: Лицо побратима',
        titleEn: 'Zoryana’s Charcoal: Sworn Brother’s Face',
        bodyRu: 'За проход сквозь бор ты сжёг память о голосе павшего побратима — осталась лишь тяжёлая костяная бирка.',
        bodyEn: 'For passage through the pine woods you burned your fallen comrade’s voice — only the heavy bone tally remains.',
      };
    }
    return {
      id: 'pawned_memory',
      titleRu: 'Уголёк Зоряны: Дом до метки',
      titleEn: 'Zoryana’s Charcoal: Home Before the Brand',
      bodyRu: 'В пепле осталась память о тёплой печи до первой зимы Нави; стужа больше не ранит сердце.',
      bodyEn: 'Ash holds the warmth of home before the first Nav winter; frost no longer pierces your chest.',
    };
  }

  if (slot === 'shrine_vision') {
    if (motivation === 'find_sister') {
      return {
        id: 'shrine_vision',
        titleRu: 'Видение у Збруча: След алой ленты',
        titleEn: 'Zbruch Vision: Trail of the Scarlet Ribbon',
        bodyRu: 'Сестра ушла за огнями не по прихоти — она увела за собой ночную тень от твоего двора к северному камню.',
        bodyEn: 'Your sister followed the marsh lights to draw the night shadow away from your yard toward the northern stone.',
      };
    }
    if (motivation === 'pay_debt') {
      return {
        id: 'shrine_vision',
        titleRu: 'Видение у Збруча: Подпись на серебре',
        titleEn: 'Zbruch Vision: Signature on the Silver',
        bodyRu: 'Побратим бросил собственный пай на алтарь Мирослава, выкупив твою жизнь у первой стаи.',
        bodyEn: 'Your sworn brother cast his own silver share on Miroslav’s altar to ransom your life from the first pack.',
      };
    }
    return {
      id: 'shrine_vision',
      titleRu: 'Видение у Збруча: Первая зарубка',
      titleEn: 'Zbruch Vision: The First Chisel',
      bodyRu: 'Твоя собственная молодая рука надколола камень в стужу — чёрная метка выросла из той самой добровольной клятвы.',
      bodyEn: 'Your own younger hand chipped the stone in the frost — the black brand grew straight from that willing oath.',
    };
  }

  if (slot === 'yaga_witness') {
    return {
      id: 'yaga_witness',
      titleRu: 'Свидетельство Порога',
      titleEn: 'Witness of the Threshold',
      bodyRu: 'Яга признала твою спаленную память на пороге и дала слово границы для суда у Дна Кургана.',
      bodyEn: 'Yaga accepted your ash-memory upon the lintel and granted the Threshold’s word for the trial at The Bottom.',
    };
  }

  if (slot === 'barrow_memory') {
    return {
      id: 'barrow_memory',
      titleRu: 'Перед Первым Колобком: Пустая грудь',
      titleEn: 'Before the First Kolobok: Unburdened Heart',
      bodyRu: 'Отдав детское тепло ради чужого пути, ты устоял перед притяжением Перевёрнутой печи.',
      bodyEn: 'Having traded childhood warmth for another’s road, you stood untouched by the Inverted Stove’s pull.',
    };
  }

  if (slot === 'relic_vision') {
    return {
      id: 'relic_vision',
      titleRu: 'Обетная реликвия кургана',
      titleEn: 'Barrow Oath Relic',
      bodyRu: 'Под холодной водой кургана сохранился вещественный знак твоей давней клятвы — прошлое замкнуло круг.',
      bodyEn: 'Beneath the drained barrow waters rested the tangible seal of your old oath — the past has come full circle.',
    };
  }

  return {
    id: 'barrow_vision',
    titleRu: 'Голос в углях Дна',
    titleEn: 'Voice in the Barrow Coals',
    bodyRu: 'В жару древней печи открылось забытое имя того, кто запечатал её в первую зиму Нави — твоё собственное.',
    bodyEn: 'Within the furnace embers shone the forgotten name of the one who sealed it in Nav’s first winter — your own.',
  };
}

export function translateExtendedDialogue(
  raw: string,
  lang: LanguageCode,
  deck: FolkloreDeckId = 'slavic',
): string | null {
  const key = raw.trim();
  const deckKey = deck !== 'slavic' ? `${key}__${deck}` : null;
  const entry = (deckKey ? SKAZKA_DIALOGUE_TEXTS[deckKey] : undefined) ?? SKAZKA_DIALOGUE_TEXTS[key];
  if (!entry) return null;
  return lang === 'ru' || lang === 'uk' ? entry.ru : entry.en;
}
