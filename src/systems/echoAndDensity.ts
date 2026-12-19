import type { TodPhase } from '../core/events';
import type { FolkloreDeckId, WorldNest } from '../world/worldGen';
import type { FactionId, Notebook } from './notebook';
import { getDominantFaction, getTradePriceMultiplier } from './notebook';

export interface EchoEvent {
  id: string;
  sourceChoice: string;
  titleRu: string;
  titleEn: string;
  summaryRu: string;
  summaryEn: string;
  delayDays: number;
  progressDays: number;
  matured: boolean;
  sceneTag:
    | 'kolobok_ded'
    | 'fox_debt'
    | 'yaga_gift'
    | 'malaja_yaga'
    | 'barrow_procession'
    | 'vygon_watch'
    | 'fox_toll_post'
    | 'yaga_hearth_aura'
    | 'barrow_dawn_lanterns';
}

export function createEchoEvent(
  sourceChoice: string,
  sceneTag: EchoEvent['sceneTag'],
  delayDays = 1.25,
): EchoEvent {
  switch (sceneTag) {
    case 'kolobok_ded':
      return {
        id: `echo_${sourceChoice}`,
        sourceChoice,
        titleRu: 'Колобок сторожит выгон',
        titleEn: 'Kolobok Guards the Pasture',
        summaryRu: 'Дед-Колобок катается по околице и отводит волчьи стаи от дворов без капли крови.',
        summaryEn: 'Grandfather Kolobok patrols the outskirts, turning wolf packs away without shedding blood.',
        delayDays,
        progressDays: 0,
        matured: false,
        sceneTag,
      };
    case 'fox_debt':
      return {
        id: `echo_${sourceChoice}`,
        sourceChoice,
        titleRu: 'Лиса пришла за расчётом',
        titleEn: 'The Fox Came for Her Toll',
        summaryRu: 'На плетне оставлена лисья метка и горсть сырой ржи — сделка исполнена, но околица притихла.',
        summaryEn: 'A fox mark and wet rye lie on the fence — the bargain is sealed, yet the outskirts fell hushed.',
        delayDays,
        progressDays: 0,
        matured: false,
        sceneTag,
      };
    case 'yaga_gift':
      return {
        id: `echo_${sourceChoice}`,
        sourceChoice,
        titleRu: 'Порог отблагодарил деревню',
        titleEn: 'The Threshold Repaid the Village',
        summaryRu: 'Брат Зоряны вернулся к утру с пучком сухих трав и белой ниткой от Яги.',
        summaryEn: "Zoryana's brother returned before dawn with dried herbs and a white thread from Yaga.",
        delayDays,
        progressDays: 0,
        matured: false,
        sceneTag,
      };
    case 'malaja_yaga':
      return {
        id: `echo_${sourceChoice}`,
        sourceChoice,
        titleRu: 'Малая Яга у порога бора',
        titleEn: 'Little Yaga at the Forest Threshold',
        summaryRu: 'Дитя осталось в избушке учиться заговорам; в деревне теплее печи, но Зоряна смотрит в бор.',
        summaryEn: 'The child stayed in the hut to learn threshold charms; village stoves burn warmer, while Zoryana watches the pines.',
        delayDays,
        progressDays: 0,
        matured: false,
        sceneTag,
      };
    case 'vygon_watch':
      return {
        id: `echo_${sourceChoice}`,
        sourceChoice,
        titleRu: 'Круг Выгони укрепил плетни',
        titleEn: 'Vygon Circle Fortified the Fences',
        summaryRu: 'По следам Деда-Колобка мужики выставили соляные вехи вокруг кузни и колодца.',
        summaryEn: 'Following Grandfather Kolobok’s patrol, villagers raised salt boundary stakes around the forge and well.',
        delayDays,
        progressDays: 0,
        matured: false,
        sceneTag,
      };
    case 'fox_toll_post':
      return {
        id: `echo_${sourceChoice}`,
        sourceChoice,
        titleRu: 'Медный шест Лисы на большаке',
        titleEn: 'Fox-Law’s Brass Ledger Post',
        summaryRu: 'Перекрёсток опечатан рыжей лентой: путники платят проездной залог, но разбойники обходят тропу стороной.',
        summaryEn: 'The crossroads stands sealed in red ribbon: travelers pay the ledger toll, yet marauders steer clear of the lane.',
        delayDays,
        progressDays: 0,
        matured: false,
        sceneTag,
      };
    case 'yaga_hearth_aura':
      return {
        id: `echo_${sourceChoice}`,
        sourceChoice,
        titleRu: 'Тёплый заслон Малой Яги',
        titleEn: 'Little Yaga’s Warm Hearth Ward',
        summaryRu: 'У костра и в избах Выгони держится ровный жар, унимающий жжение метки Нави.',
        summaryEn: 'Campfire and village hearths hold a steady warmth that soothes the burn of the Nav mark.',
        delayDays,
        progressDays: 0,
        matured: false,
        sceneTag,
      };
    case 'barrow_dawn_lanterns':
      return {
        id: `echo_${sourceChoice}`,
        sourceChoice,
        titleRu: 'Заря над Дном Кургана',
        titleEn: 'Dawn Lanterns Above the Barrow Bottom',
        summaryRu: 'Над болотом встали тихие белые огни — древние духи берегут дорогу домой.',
        summaryEn: 'Quiet white lanterns rose above the bog — ancient spirits guard the road home.',
        delayDays,
        progressDays: 0,
        matured: false,
        sceneTag,
      };
    case 'barrow_procession':
    default:
      return {
        id: `echo_${sourceChoice}`,
        sourceChoice,
        titleRu: 'Огни по старому кургану',
        titleEn: 'Lanterns Along the Old Barrow',
        summaryRu: 'Из-под земли слышен тихий перестук заслонки — забытые сказки помнят того, кто дописал строчку.',
        summaryEn: 'A quiet stove-lid clink rises from the earth — forgotten tales remember who finished the line.',
        delayDays,
        progressDays: 0,
        matured: false,
        sceneTag,
      };
  }
}

/**
 * Advances active echo events; Night of Nav accelerates maturation 2x.
 */
export function tickEchoEvents(
  events: EchoEvent[],
  deltaDays: number,
  tod: TodPhase,
  outMatured?: EchoEvent[],
): EchoEvent[] {
  const speed = tod === 'night' ? 2.0 : 1.0;
  const newlyMatured = outMatured ?? [];
  newlyMatured.length = 0;
  for (let i = 0; i < events.length; i++) {
    const ev = events[i];
    if (ev.matured) continue;
    ev.progressDays += deltaDays * speed;
    if (ev.progressDays >= ev.delayDays) {
      ev.matured = true;
      newlyMatured.push(ev);
    }
  }
  return newlyMatured;
}

/**
 * Generates multi-day follow-up Living Road echoes when earlier story echoes mature.
 */
export function generateChainFollowupEchoes(
  maturedNow: readonly EchoEvent[],
  existingQueue: readonly EchoEvent[],
): EchoEvent[] {
  const followups: EchoEvent[] = [];
  const hasId = (id: string) =>
    existingQueue.some((q) => q.id === id) || followups.some((f) => f.id === id);

  for (let i = 0; i < maturedNow.length; i++) {
    const ev = maturedNow[i];
    if (ev.sceneTag === 'kolobok_ded' && !hasId('echo_chain_vygon_watch')) {
      followups.push(createEchoEvent('chain_vygon_watch', 'vygon_watch', 1.5));
    } else if (ev.sceneTag === 'fox_debt' && !hasId('echo_chain_fox_toll_post')) {
      followups.push(createEchoEvent('chain_fox_toll_post', 'fox_toll_post', 1.4));
    } else if (ev.sceneTag === 'malaja_yaga' && !hasId('echo_chain_yaga_hearth_aura')) {
      followups.push(createEchoEvent('chain_yaga_hearth_aura', 'yaga_hearth_aura', 1.5));
    } else if (ev.sceneTag === 'barrow_procession' && !hasId('echo_chain_barrow_dawn')) {
      followups.push(createEchoEvent('chain_barrow_dawn', 'barrow_dawn_lanterns', 1.6));
    }
  }
  return followups;
}

export interface ChronicleMilestone {
  id: string;
  titleRu: string;
  titleEn: string;
  summaryRu: string;
  summaryEn: string;
  tone: 'ward' | 'omen' | 'faction';
}

export interface WorldChronicleState {
  dayNumber: number;
  villageDefenseLevel: 0 | 1 | 2 | 3;
  bridgeTollActive: boolean;
  yagaHearthWard: boolean;
  nightSwarmTier: 1 | 2 | 3;
  dominantFaction: FactionId | null;
  tradeMultiplier: number;
  folkloreDeck: FolkloreDeckId;
  milestones: ChronicleMilestone[];
}

export function evaluateWorldChronicle(inputs: {
  dayCounter: number;
  tod: TodPhase;
  echoQueue: readonly EchoEvent[];
  notebook: Notebook;
  act1KolobokOutcome?: string;
  act2BrotherOutcome?: string;
  act3Ending?: string;
  damDrained?: boolean;
  barrowCleared?: boolean;
  folkloreDeck?: FolkloreDeckId;
}): WorldChronicleState {
  const dayNumber = Math.max(1, Math.floor(inputs.dayCounter));
  let hasKolobokDed = false;
  let hasVygonWatch = false;
  let hasFoxDebt = false;
  let hasFoxTollPost = false;
  let hasYagaGift = false;
  let hasMalajaYaga = false;
  let hasYagaHearthAura = false;
  for (let i = 0; i < inputs.echoQueue.length; i++) {
    const ev = inputs.echoQueue[i];
    if (!ev.matured) continue;
    switch (ev.sceneTag) {
      case 'kolobok_ded':
        hasKolobokDed = true;
        break;
      case 'vygon_watch':
        hasVygonWatch = true;
        break;
      case 'fox_debt':
        hasFoxDebt = true;
        break;
      case 'fox_toll_post':
        hasFoxTollPost = true;
        break;
      case 'yaga_gift':
        hasYagaGift = true;
        break;
      case 'malaja_yaga':
        hasMalajaYaga = true;
        break;
      case 'yaga_hearth_aura':
        hasYagaHearthAura = true;
        break;
      default:
        break;
    }
  }
  const vygonVal = inputs.notebook.factions?.vygon ?? 0;
  const foxVal = inputs.notebook.factions?.fox_law ?? 0;
  const yagaVal = inputs.notebook.factions?.yaga ?? 0;

  let defense = 0;
  if (inputs.act1KolobokOutcome === 'ded' || hasKolobokDed) defense += 1;
  if (hasVygonWatch || vygonVal >= 20) defense += 1;
  if (inputs.damDrained || inputs.barrowCleared) defense += 1;
  const villageDefenseLevel = Math.min(3, Math.max(0, defense)) as 0 | 1 | 2 | 3;

  const bridgeTollActive = foxVal >= 20 || hasFoxDebt || hasFoxTollPost;

  const yagaHearthWard =
    yagaVal >= 20 ||
    inputs.act2BrotherOutcome === 'malaja_yaga' ||
    hasYagaGift ||
    hasMalajaYaga ||
    hasYagaHearthAura;

  let swarm = 1;
  if (dayNumber >= 2) swarm += 1;
  if (dayNumber >= 4 || inputs.act1KolobokOutcome === 'slain') swarm += 1;
  if (inputs.barrowCleared && inputs.act3Ending !== 'burn') swarm = Math.max(1, swarm - 1);
  const nightSwarmTier = Math.min(3, Math.max(1, swarm)) as 1 | 2 | 3;

  const dominantFaction = getDominantFaction(inputs.notebook);
  const tradeMultiplier = getTradePriceMultiplier(inputs.notebook);
  const milestones: ChronicleMilestone[] = [];

  if (villageDefenseLevel >= 2) {
    milestones.push({
      id: 'ms_vygon_guard',
      titleRu: 'Околица под стражей Выгони',
      titleEn: 'Vygon Outskirts Under Guard',
      summaryRu: 'Дед-Колобок и соляные вехи сдерживают ночных тварей у самых изб.',
      summaryEn: 'Grandfather Kolobok and salt stakes keep night beasts back from the huts.',
      tone: 'ward',
    });
  } else if (inputs.act1KolobokOutcome === 'slain') {
    milestones.push({
      id: 'ms_unwarded_pasture',
      titleRu: 'Опустевший выгон без стража',
      titleEn: 'Unwarded Pasture',
      summaryRu: 'Без обережного Колобка стаи Нави и ночные перины смелее жмутся к деревне.',
      summaryEn: 'Without the ward-loaf, Nav packs and featherbeds press bolder toward the village.',
      tone: 'omen',
    });
  }

  if (bridgeTollActive) {
    milestones.push({
      id: 'ms_fox_toll',
      titleRu: 'Закон Лисы на перекрёстке',
      titleEn: 'Fox-Law Crossroads Charter',
      summaryRu: 'Рыжая взимает дорожный учёт, но торговые лавки и кузня держат твёрдую скидку для своих.',
      summaryEn: 'Fox-Law keeps the crossroads ledger, while loyal smiths honor steadier barter.',
      tone: 'faction',
    });
  }

  if (yagaHearthWard) {
    milestones.push({
      id: 'ms_yaga_hearth',
      titleRu: 'Тёплый заслон Порога',
      titleEn: 'Warm Ward of the Threshold',
      summaryRu: 'У костра Выгони быстрее затягиваются раны, а метка Нави не разъедает кровь.',
      summaryEn: 'Wounds mend faster by the village hearth, and the Nav mark subsides near campfires.',
      tone: 'ward',
    });
  }

  if (dayNumber >= 2) {
    milestones.push({
      id: `ms_day_${nightSwarmTier}`,
      titleRu:
        nightSwarmTier >= 3
          ? `День ${dayNumber}: Рой Белых Перин`
          : `День ${dayNumber}: Сгущение Лихолесья`,
      titleEn:
        nightSwarmTier >= 3
          ? `Day ${dayNumber}: White Featherbed Swarm`
          : `Day ${dayNumber}: Gloamwood Deepens`,
      summaryRu:
        nightSwarmTier >= 3
          ? 'В сумерках и ночью перины кружат шире, а упыри Нави чуют ведуна с дальних троп.'
          : 'Дороги живут от зари до зари — старые слухи и эхо облекаются в плоть.',
      summaryEn:
        nightSwarmTier >= 3
          ? 'Featherbeds sweep wider across dusk and night, and Nav stalkers scent you along outer trails.'
          : 'The highroads shift day by day — old rumors and echoes are taking flesh.',
      tone: 'omen',
    });
  }

  return {
    dayNumber,
    villageDefenseLevel,
    bridgeTollActive,
    yagaHearthWard,
    nightSwarmTier,
    dominantFaction,
    tradeMultiplier,
    folkloreDeck: inputs.folkloreDeck ?? 'slavic',
    milestones,
  };
}

export interface DensityCheckContext {
  walkSeconds: number;
  heroX: number;
  heroZ: number;
  lastLivingSightingWalkSec: number;
  nests: readonly WorldNest[];
  nearbyAnchorDistances: readonly number[];
  dominantFloraRatio: number; // 0..1 ratio of identical species around player
}

export interface DensityCheckResult {
  checked: boolean;
  needLivingSpawn: boolean;
  needPoiSpawn: boolean;
  needFloraDiversity: boolean;
  warnings: string[];
}

export class RuntimeDensityValidator {
  private lastCheckWalkSec = 0;

  reset(): void {
    this.lastCheckWalkSec = 0;
  }

  shouldCheck(walkSeconds: number): boolean {
    return walkSeconds - this.lastCheckWalkSec >= 30;
  }

  evaluate(ctx: DensityCheckContext, force = false): DensityCheckResult {
    if (!force && ctx.walkSeconds - this.lastCheckWalkSec < 30) {
      return {
        checked: false,
        needLivingSpawn: false,
        needPoiSpawn: false,
        needFloraDiversity: false,
        warnings: [],
      };
    }
    this.lastCheckWalkSec = ctx.walkSeconds;
    const warnings: string[] = [];

    const sinceLiving = ctx.walkSeconds - ctx.lastLivingSightingWalkSec;
    const needLivingSpawn = sinceLiving > 30;
    if (needLivingSpawn) {
      warnings.push(`[density] >30s walk (${sinceLiving.toFixed(1)}s) without living sighting — spawning startled birds/hare.`);
    }

    let minPoiDist = Infinity;
    for (let i = 0; i < ctx.nests.length; i++) {
      const d = Math.hypot(ctx.heroX - ctx.nests[i].x, ctx.heroZ - ctx.nests[i].z);
      if (d < minPoiDist) minPoiDist = d;
    }
    for (let i = 0; i < ctx.nearbyAnchorDistances.length; i++) {
      if (ctx.nearbyAnchorDistances[i] < minPoiDist) minPoiDist = ctx.nearbyAnchorDistances[i];
    }
    const needPoiSpawn = minPoiDist > 200;
    if (needPoiSpawn) {
      warnings.push(`[density] No POI within 200m (nearest ${minPoiDist.toFixed(1)}m) — inserting nearby Nest.`);
    }

    const needFloraDiversity = ctx.dominantFloraRatio > 0.7;
    if (needFloraDiversity) {
      warnings.push(`[density] Flora uniformity ${(ctx.dominantFloraRatio * 100).toFixed(0)}% > 70% — injecting alternate species cluster.`);
    }

    return {
      checked: true,
      needLivingSpawn,
      needPoiSpawn,
      needFloraDiversity,
      warnings,
    };
  }
}
