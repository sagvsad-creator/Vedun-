import * as THREE from 'three';
import type { EffectComposer } from 'postprocessing';
import type { SoundEngine } from '../audio/soundEngine';
import type {
  AbilityId,
  BladeKind,
  GameStateMode,
  GraphicsPresetId,
  PlayerMotivationId,
  SignId,
  TodPhase,
  TypedEventBus,
} from '../core/events';
import type { InputHub } from '../core/input';
import { createRng } from '../core/rng';
import { loadSave, writeSave } from '../core/save';
import type { GameSettings } from '../core/settings';
import signsTuning from '../data/signsTuning.json';
import timeOfDayData from '../data/timeOfDay.json';
import helloTuning from '../data/helloTuning.json';
import {
  createAbilitiesState,
  reduceCooldownsOnRiposte,
  resolveAbilityImpact,
  stepAbilities,
  tryCastAbility,
  type AbilitiesState,
} from '../systems/abilities';
import {
  createBestiaryState,
  getBestiarySnapshot,
  recordBestiaryEncounter,
  recordBestiaryKill,
  recordBestiaryWeakness,
  type BestiarySnapshot,
} from '../systems/bestiary';
import {
  applyDamageToHero,
  createCombatState,
  getActiveAttackSpec,
  stepCombatTimers,
  tryApplyOil,
  tryDrinkSwallow,
  tryForgeSilverBlade,
  tryStartAttack,
  type CombatState,
  type OilKind,
} from '../systems/combat';
import { ContractNarrativeEngine, type ActiveDialogue, type ContractProgress } from '../systems/contracts';
import { sampleCutscene, startCutscene, type ActiveCutscene, type CutsceneId } from '../systems/cutscenes';
import {
  createEnemyStepEvents,
  createInitialEnemies,
  detectPerfectEvade,
  pickNextTargetEnemy,
  resolveHeroMeleeHits,
  resolveSignImpactOnEnemies,
  revealWeaknessesInRadius,
  spawnEndlessWave,
  spawnNightStalker,
  spawnPhase2Minions,
  stepEnemies,
  triggerParryShockwave,
  type EnemyEntity,
  type EnemyKind,
} from '../systems/enemies';
import {
  createHeroLocomotionState,
  resolvePositionOutsideObstacles,
  stepHeroLocomotion,
  type HeroLocomotionState,
  type HeroMoveInput,
} from '../systems/movement';
import { computeTerrainSlopeDip } from '../systems/kinematics';
import {
  getLocalizedCampfireChronicle,
  getLocalizedLoreNote,
  getLocalizedTrackEcho,
  getLocalizedWispWhisper,
  type WispTopicId,
} from '../core/narrativeI18n';
import { evaluateQuestGraph, type QuestGraphSnapshot } from '../systems/questGraph';
import {
  advanceBarrowSignDuel,
  BARROW_RELIC_SPOT,
  checkEchoAssembly,
  countActiveTotems,
  countLitBarrowRunes,
  countLitBraziers,
  createSenseState,
  CURSED_CHEST_SPOT,
  DAM_SPOT,
  DOBRYNYA_MARKER_SPOT,
  findNearestInteractable,
  NPC_SPOTS,
  stepSenseState,
  triggerVedunSensePulse,
  tryActivateBarrowRune,
  tryActivateOuterRite,
  tryClaimBarrowRelic,
  tryDrainDam,
  tryInspectDobrynyaMarker,
  tryInspectDoughClue,
  tryInspectVasilisaDoll,
  tryLightNearbyBraziers,
  tryOpenCursedChest,
  tryPurgeNearbyTotems,
  VASILISA_DOLL_SPOT,
  type NearbyInteractable,
  type SenseState,
} from '../systems/senseAndAlchemy';
import {
  spawnBarrowEchoGuardian,
  spawnBarrowGuardian,
  spawnContractLairBeasts,
} from '../systems/enemies';
import { createSignsState, getSignPowerMultiplier, stepSigns, tryCastSign, type SignsState } from '../systems/signs';
import {
  buildNestObstacles,
  buildWorldObstacles,
  CLEARING_OBSTACLES,
  groundHeightAt,
  isWaterAt,
  isWoodSurfaceAt,
  WATER_LEVEL,
  type CircleCollider,
} from '../world/terrain';
import {
  createSplitSeeds,
  FOLKLORE_DECKS,
  generateWorldNests,
  WORLD_ANCHORS,
  type FolkloreDeckId,
  type WorldNest,
} from '../world/worldGen';
import { getMotivationFlashback } from '../data/skazkaData';
import {
  hydrateNotebook,
  markTruthChecked,
  notebookAdd,
  notebookAddClue,
  arcSet,
  getRightnessTier,
  getRightnessTitle,
  getTradePriceMultiplier,
  recordFlashback,
  type Notebook,
  type RightnessTierId,
} from '../systems/notebook';
import {
  acceptContract,
  completeContract,
  generateContractsBoard,
  type ProceduralContract,
} from '../systems/contractGen';
import {
  evaluateWorldChronicle,
  generateChainFollowupEchoes,
  RuntimeDensityValidator,
  tickEchoEvents,
  type EchoEvent,
  type WorldChronicleState,
} from '../systems/echoAndDensity';
import { createNestsAndVillage } from './nestsAndVillage';
import { createLivingWorldAsync, type LivingWorldRig, type NarrativeSpot } from './livingWorld';
import { createAtmosphere } from './atmosphere';
import { createGhoulVisual, createLeshyVisual } from './creaturesMesh';
import { createClearingWorld } from './foliageAndWater';
import { createHeroVisual, type HeroStance, type HeroVisualRig } from './heroMesh';
import {
  createAltarBrazierVisual,
  createBanditVisual,
  createBarrowRuneVisual,
  createBirchbarkLoreVisual,
  createCursedChestVisual,
  createDamWeirVisual,
  createDrownerVisual,
  createMotivationRelicVisual,
  createSlavicNpcVisual,
  createSpiritEchoVisual,
  type SimpleVisualActor,
} from './npcAndProps';
import { buildCursedTotem, type TotemRig } from './slavicArchitecture';
import { afterDraw } from './softwareGl';
import { acquireThreeRenderer, releaseThreeRenderer } from './rendererPool';
import { CameraController } from './cameraController';
import {
  acquireCachedTextureSuiteAsync,
  initKtx2PbrPipeline,
  type Ktx2PipelineHandle,
  type LoadProgressEvent,
} from './textureCache';
import type { AAATextureSuite } from './textures';
import { VfxPool } from './vfxPool';

export type CameraPreset = 'follow' | 'dawn_hub' | 'dusk_combat' | 'night_barrow';

interface TodPreset {
  id: TodPhase;
  label: string;
  skyColor: string;
  skyZenith: string;
  skyHorizon: string;
  cloudTint: string;
  sunGlow: string;
  fogColor: string;
  fogDensity: number;
  keyColor: string;
  keyIntensity: number;
  keyPosition: [number, number, number];
  hemiSkyColor: string;
  hemiGroundColor: string;
  hemiIntensity: number;
  rimColor: string;
  rimIntensity: number;
  fireIntensity: number;
  fireColor: string;
  rayColor: string;
  rayOpacity: number;
  moonVisible: boolean;
  exposure: number;
}

const TOD_ORDER: TodPhase[] = ['dawn', 'dusk', 'night'];
const TOD_MAP = timeOfDayData as Record<TodPhase, TodPreset>;

const STATIC_SIGN_MAX_COOLDOWNS = {
  svarog: signsTuning.svarog.cooldown,
  veles: signsTuning.veles.cooldown,
  makosh: signsTuning.makosh.cooldown,
  mara: signsTuning.mara.cooldown,
};
const STATIC_ABILITY_MAX_COOLDOWNS = {
  whirlwind: signsTuning.abilities.whirlwind.cooldown,
  lunge: signsTuning.abilities.lunge.cooldown,
  perun: signsTuning.abilities.perun.cooldown,
  nav_ritual: signsTuning.abilities.nav_ritual.cooldown,
};
const distSqXZ = (ax: number, az: number, bx: number, bz: number): number => {
  const dx = ax - bx;
  const dz = az - bz;
  return dx * dx + dz * dz;
};

const _camDesired = new THREE.Vector3();
const _lookTarget = new THREE.Vector3();
const _camForwardScratch = new THREE.Vector3();
const _tmpTargetWorldPos = new THREE.Vector3();
const _tmpColorA = new THREE.Color();
const _tmpColorB = new THREE.Color();

export interface TargetHudInfo {
  id: string;
  kind: EnemyKind;
  genus: 'human' | 'monster' | 'relict';
  hp: number;
  maxHp: number;
  staggered: boolean;
  blocking: boolean;
  bossPhase2: boolean;
  locked: boolean;
}

export interface CombatCallout {
  id: number;
  text: string;
  tone: 'crit' | 'hit' | 'blocked' | 'riposte' | 'heal';
  x: number;
  y: number;
}

export interface WorldPromptInfo {
  xPct: number;
  yPct: number;
  visible: boolean;
}

export interface MinimapBlip {
  dx: number;
  dz: number;
  kind: 'enemy' | 'boss' | 'npc' | 'brazier' | 'totem' | 'campfire' | 'dam' | 'rune' | 'chest' | 'relic' | 'rite';
}

export interface SceneSnapshot {
  mode: GameStateMode;
  outcome: 'none' | 'victory' | 'defeat';
  tod: TodPhase;
  todLabel: string;
  preset: CameraPreset;
  stance: HeroStance;
  hp: number;
  maxHp: number;
  stamina: number;
  maxStamina: number;
  blade: BladeKind;
  bladeTier: number;
  selectedSign: SignId;
  signCooldowns: { svarog: number; veles: number; makosh: number; mara: number };
  signMaxCooldowns: { svarog: number; veles: number; makosh: number; mara: number };
  lightCooldown: number;
  lightMaxCooldown: number;
  heavyCooldown: number;
  heavyMaxCooldown: number;
  abilityCooldowns: { whirlwind: number; lunge: number; perun: number; nav_ritual: number };
  abilityMaxCooldowns: { whirlwind: number; lunge: number; perun: number; nav_ritual: number };
  shieldHp: number;
  navMark: number;
  silver: number;
  trophies: number;
  herbs: number;
  swallowCharges: number;
  activeOil: OilKind;
  oilCharges: number;
  oilTimer: number;
  slainCount: number;
  senseActive: boolean;
  shrineBuffActive: boolean;
  counterReady: boolean;
  bossHp: number;
  bossMaxHp: number;
  bossPhase2: boolean;
  hasBarrowBoss: boolean;
  activeBarrowBossHp: number;
  activeBarrowBossMaxHp: number;
  leshyPacified: boolean;
  damDrained: boolean;
  barrowRunesLit: number;
  barrowRunesTotal: number;
  barrowRunesSolved: boolean;
  echoAssemblyDone: boolean;
  resonanceStacks: number;
  cursedChestUnlocked: boolean;
  cursedChestOpened: boolean;
  barrowRelicAvailable: boolean;
  barrowRelicClaimed: boolean;
  barrowCleared: boolean;
  activeTotemsRemaining: number;
  braziersLit: number;
  braziersTotal: number;
  targetEnemy: TargetHudInfo | null;
  callout: CombatCallout | null;
  echoWhisper: { title: string; line: string } | null;
  nearbyPrompt:
    | 'npc_zoryana'
    | 'npc_miroslav'
    | 'npc_doroga'
    | 'npc_wanderer'
    | 'npc_well_children'
    | 'npc_kolobok'
    | 'npc_fox_law'
    | 'npc_yaga'
    | 'npc_barrow_bottom'
    | 'leshy_parley'
    | 'dam'
    | 'barrow_rune'
    | 'cursed_chest'
    | 'cursed_chest_sealed'
    | 'barrow_relic'
    | 'herb'
    | 'shrine'
    | 'campfire'
    | 'brazier'
    | 'lore'
    | 'inspect_doll'
    | 'dobrynya_marker'
    | 'dough_clue'
    | 'outer_rite_mill_sluice'
    | 'outer_rite_sunken_bell'
    | 'outer_rite_karachun_beacon'
    | null;
  worldPrompt: WorldPromptInfo | null;
  activeDialogue: ActiveDialogue | null;
  activeCutscene: { id: CutsceneId; captionKey: 'cutscene1' | 'cutscene2' | 'cutscene3' | 'cutscene4' } | null;
  contractStage: ContractProgress['stage'];
  motivation: PlayerMotivationId;
  quest: QuestGraphSnapshot;
  loreNotes: { id: string; title: string; body: string; discovered: boolean }[];
  bestiary: BestiarySnapshot;
  notebook: Notebook;
  notebookOpen: boolean;
  notebookToast: boolean;
  rightnessTier: RightnessTierId;
  rightnessLabel: string;
  tradeMultiplier: number;
  contractsBoard: ProceduralContract[];
  folkloreDeck: FolkloreDeckId;
  barrowDuelStage: number;
  maturedEchoes: EchoEvent[];
  dayCounter: number;
  chronicle: WorldChronicleState;
  memoryPaid: boolean;
  minimapBlips: MinimapBlip[];
  heroX: number;
  heroZ: number;
  cameraYaw: number;
  movedDistance: number;
  isSoftwareGl: boolean;
}

export interface ExternalSceneState {
  isMobile?: boolean;
  inputMode?: 'touch' | 'keyboard' | 'gamepad';
  motivation?: PlayerMotivationId;
}

export interface HelloSceneController {
  getState(): SceneSnapshot;
  syncExternalState(state: ExternalSceneState): void;
  setMode(mode: GameStateMode): void;
  setTod(tod: TodPhase): void;
  cycleTod(): TodPhase;
  setLookDevPreset(preset: CameraPreset): void;
  setMotivation(motivation: PlayerMotivationId): void;
  setFolkloreDeck(deck: FolkloreDeckId): void;
  setControlsActive(active: boolean): void;
  setInputState(keys: Partial<Record<import('../core/input').InputAction, boolean>>): void;
  setTarget(target: THREE.Object3D | string | null): void;
  attachToMount(mountEl: HTMLElement, quality?: GraphicsPresetId, onProgress?: (ev: LoadProgressEvent) => void): void;
  detachForPool(): void;
  toggleNotebook(open?: boolean): void;
  markNotebookEntryChecked(id: string): void;
  acceptProceduralContract(id: string): boolean;
  resetHero(): void;
  applySettings(settings: GameSettings): void;
  selectSign(sign: SignId): void;
  triggerAbility(ability: AbilityId): boolean;
  switchBlade(): void;
  drinkSwallow(): boolean;
  applyOil(oil: OilKind): boolean;
  forgeSilverBlade(): boolean;
  chooseDialogueOption(idx: number): void;
  closeDialogue(): void;
  skipCutscene(): void;
  resetCamera(): void;
  triggerInteract(): void;
  awakenAtCampfire(): void;
  enterEndlessHunt(): void;
  dispose(): void;
}

export type SceneEngine = HelloSceneController;

export function mountHelloScene(opts: {
  container: HTMLElement;
  seed: number;
  initialMode: GameStateMode;
  initialTod: TodPhase;
  initialPreset?: CameraPreset;
  initialSettings: GameSettings;
  input: InputHub;
  events: TypedEventBus;
  sound: SoundEngine;
  onHudUpdate: (snap: SceneSnapshot) => void;
  onLoadProgress?: (ev: LoadProgressEvent) => void;
}): HelloSceneController {
  const { seed, input, events, sound, onHudUpdate, onLoadProgress } = opts;
  let activeContainer = opts.container;
  let disposed = false;
  const rng = createRng(seed);
  let activeSettings: GameSettings = opts.initialSettings;

  const width = Math.max(1, activeContainer.clientWidth || window.innerWidth);
  const height = Math.max(1, activeContainer.clientHeight || window.innerHeight);
  const poolHandle = acquireThreeRenderer({
    container: activeContainer,
    width,
    height,
    quality: activeSettings.graphics,
    onLoadProgress,
  });
  const { renderer, isSoftwareGl } = poolHandle;
  input.setCanvasTarget(renderer.domElement);

  const scene = new THREE.Scene();

  const camera = new THREE.PerspectiveCamera(50, width / height, 0.25, 240);

  let currentTod: TodPhase = opts.initialTod;
  let currentMode: GameStateMode = opts.initialMode;
  let outcome: SceneSnapshot['outcome'] = 'none';
  let currentPreset: CameraPreset = opts.initialPreset ?? 'follow';
  let currentStance: HeroStance = 'idle';

  const startPreset = TOD_MAP[currentTod];
  const bgColor = new THREE.Color(startPreset.skyColor);
  const fog = new THREE.FogExp2(startPreset.fogColor, startPreset.fogDensity);
  scene.background = bgColor;
  scene.fog = fog;
  renderer.toneMappingExposure = startPreset.exposure;

  const hemiLight = new THREE.HemisphereLight(
    startPreset.hemiSkyColor,
    startPreset.hemiGroundColor,
    startPreset.hemiIntensity,
  );
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(startPreset.keyColor, startPreset.keyIntensity);
  keyLight.position.set(...startPreset.keyPosition);
  keyLight.castShadow = !isSoftwareGl;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.near = 2;
  keyLight.shadow.camera.far = 65;
  keyLight.shadow.camera.left = -16;
  keyLight.shadow.camera.right = 16;
  keyLight.shadow.camera.top = 16;
  keyLight.shadow.camera.bottom = -16;
  keyLight.shadow.bias = -0.0004;
  keyLight.shadow.normalBias = 0.02;
  scene.add(keyLight);
  scene.add(keyLight.target);

  const rimLight = new THREE.DirectionalLight(startPreset.rimColor, startPreset.rimIntensity * 1.18);
  rimLight.position.set(-16, 12, 18);
  scene.add(rimLight);

  const clearingSpot = new THREE.SpotLight(0xd8e8ec, 2.2, 42, Math.PI / 4, 0.6, 1.3);
  clearingSpot.position.set(1.5, 15.5, 2.5);
  clearingSpot.target.position.set(0, 1.2, -9.5);
  clearingSpot.visible = !isSoftwareGl;
  scene.add(clearingSpot);
  scene.add(clearingSpot.target);

  // Dynamic zero-shadow sign/combat bounce light for wet mud & armor highlights
  const magicLight = new THREE.PointLight(0xf28c28, 0, 11, 1.6);
  magicLight.position.set(0, 1.8, 4.5);
  scene.add(magicLight);
  let magicLightTimer = 0;

  // Dynamic zero-shadow hero back-rim accent light to sculpt silhouette, hair & blade bevels
  const heroRimAccent = new THREE.PointLight(startPreset.rimColor, 0.95, 6.5, 1.4);
  heroRimAccent.position.set(0, 2.2, 2.5);
  heroRimAccent.visible = !isSoftwareGl;
  scene.add(heroRimAccent);

  let texCacheHandle: { suite: AAATextureSuite; release: () => void; cacheHit: boolean } | null = null;
  let textures: AAATextureSuite | null = null;
  let ktx2Pipeline: Ktx2PipelineHandle | null = null;
  let atmosphere: ReturnType<typeof createAtmosphere> | null = null;
  let clearing: ReturnType<typeof createClearingWorld> | null = null;
  let nestsAndVillage: ReturnType<typeof createNestsAndVillage> | null = null;
  let livingWorld: LivingWorldRig | null = null;
  let heroRig: HeroVisualRig | null = null;
  let zoryanaVisual: SimpleVisualActor | null = null;
  let miroslavVisual: SimpleVisualActor | null = null;
  let worldConstructed = false;

  const splitSeeds = createSplitSeeds(seed);
  const worldNests: WorldNest[] = generateWorldNests(splitSeeds.nestSeed, WORLD_ANCHORS, 18);
  const worldObstacles: CircleCollider[] = buildWorldObstacles(seed, worldNests);

  const vfx = new VfxPool();
  scene.add(vfx.group);

  // Gameplay state modules
  const heroState: HeroLocomotionState = createHeroLocomotionState(helloTuning.maxStamina, groundHeightAt, 0, 4.5);
  let prevHeroX = heroState.x;
  let prevHeroY = heroState.y;
  let prevHeroZ = heroState.z;
  let prevHeroYaw = heroState.yaw;
  const syncPrevHero = () => {
    prevHeroX = heroState.x;
    prevHeroY = heroState.y;
    prevHeroZ = heroState.z;
    prevHeroYaw = heroState.yaw;
  };
  const combat: CombatState = createCombatState();
  const signs: SignsState = createSignsState();
  const abilities: AbilitiesState = createAbilitiesState();
  let abilityLungeTimer = 0;
  const savedProgress = loadSave();
  let activeFolkloreDeck: FolkloreDeckId = savedProgress.folkloreDeck ?? 'slavic';
  let playerMotivation: PlayerMotivationId = savedProgress.motivation;
  const sense: SenseState = createSenseState(savedProgress.discoveredLoreIds, {
    doughCluesFound: savedProgress.doughCluesFound,
    dollInspected: savedProgress.dollInspected,
    dobrynyaWarned: savedProgress.dobrynyaWarned,
    barrowDuelStage: savedProgress.barrowDuelStage,
    completedRites: savedProgress.completedRites,
  });
  const bestiary = createBestiaryState();
  const notebook: Notebook = hydrateNotebook(savedProgress.notebook);
  let notebookOpen = false;
  let notebookToastTimer = 0;
  let dayCounter = savedProgress.dayCounter ?? 1;
  let contractsBoard: ProceduralContract[] =
    savedProgress.activeContracts && savedProgress.activeContracts.length > 0
      ? savedProgress.activeContracts
      : generateContractsBoard(splitSeeds.contractSeed, worldNests, Math.floor(dayCounter), 4, activeFolkloreDeck);
  const spawnedContractIds = new Set<string>();
  const echoQueue: EchoEvent[] = [...(savedProgress.echoQueue ?? [])];
  const cachedMaturedTags: EchoEvent['sceneTag'][] = [];
  const cachedMaturedEchoes: EchoEvent[] = [];
  const maturedNowScratch: EchoEvent[] = [];
  let hasPendingEchoes = false;
  const refreshMaturedTags = () => {
    cachedMaturedTags.length = 0;
    cachedMaturedEchoes.length = 0;
    let pending = false;
    for (let i = 0; i < echoQueue.length; i++) {
      const ev = echoQueue[i];
      if (ev.matured) {
        cachedMaturedTags.push(ev.sceneTag);
        cachedMaturedEchoes.push(ev);
      } else {
        pending = true;
      }
    }
    hasPendingEchoes = pending;
  };
  refreshMaturedTags();
  let cachedChronicle: WorldChronicleState | null = null;
  let chronicleDirty = true;
  const getWorldChronicle = (): WorldChronicleState => {
    if (chronicleDirty || cachedChronicle === null) {
      chronicleDirty = false;
      cachedChronicle = evaluateWorldChronicle({
        dayCounter,
        tod: currentTod,
        echoQueue,
        notebook,
        act1KolobokOutcome: narrative.progress.act1KolobokOutcome,
        act2BrotherOutcome: narrative.progress.act2BrotherOutcome,
        act3Ending: narrative.progress.act3Ending,
        damDrained: sense.damDrained,
        barrowCleared: narrative.progress.barrowCleared,
        folkloreDeck: activeFolkloreDeck,
      });
    }
    return cachedChronicle;
  };
  let nightAmbushDay = -1;
  let bestiaryDirty = true;
  let cachedBestiarySnapshot: BestiarySnapshot | null = null;
  let notebookDirty = true;
  let cachedNotebookSnapshot: Notebook | null = null;
  let cachedRightnessTier: RightnessTierId = 'stranger';
  let cachedRightnessLabel = '';
  let cachedTradeMultiplier = 1;
  let cachedNotebookLang = '';
  let contractsDirty = true;
  let cachedContractsBoard: ProceduralContract[] = [];
  let loreDirty = true;
  let loreFoundCount = 0;
  let cachedLoreNotes: SceneSnapshot['loreNotes'] = [];
  let cachedLoreLang = '';
  let cachedQuest: QuestGraphSnapshot | null = null;
  let qPrevMot = '';
  let qPrevStage = '';
  let qPrevZor = false;
  let qPrevShrine = false;
  let qPrevPact = '';
  let qPrevLeshy = false;
  let qPrevPacified = false;
  let qPrevBarrow = false;
  let qPrevBrazLit = -1;
  let qPrevBrazTot = -1;
  let qPrevTotRem = -1;
  let qPrevTotTot = -1;
  let qPrevLore = -1;
  let qPrevLang = '';
  const EMPTY_MINIMAP_BLIPS: MinimapBlip[] = [];
  const MINIMAP_NPC_SPOTS = [NPC_SPOTS.zoryana, NPC_SPOTS.miroslav] as const;
  const densityValidator = new RuntimeDensityValidator();
  const anchorDistancesScratch: number[] = new Array(WORLD_ANCHORS.length).fill(0);
  let walkSeconds = 0;
  let lastLivingSightingWalkSec = 0;
  const narrative = new ContractNarrativeEngine(playerMotivation);
  narrative.attachNotebook(notebook, seed, Math.floor(dayCounter), activeFolkloreDeck);
  if (savedProgress.act1KolobokOutcome) narrative.progress.act1KolobokOutcome = savedProgress.act1KolobokOutcome;
  if (savedProgress.act2BrotherOutcome) narrative.progress.act2BrotherOutcome = savedProgress.act2BrotherOutcome;
  if (savedProgress.act3Ending) narrative.progress.act3Ending = savedProgress.act3Ending;
  narrative.progress.memoryPaid = savedProgress.memoryPaid;
  narrative.progress.foxBoonTaken = savedProgress.foxBoonTaken;
  narrative.progress.doughVatFound =
    narrative.progress.doughVatFound || (savedProgress.doughCluesFound?.includes('dough_barn') ?? false);
  let activeDialogue: ActiveDialogue | null = null;
  let activeCutscene: ActiveCutscene | null = null;
  let cs02Played = false;
  let pendingShrinePact = false;
  let endlessWave = 0;
  let lockedEnemyId: string | null = null;
  let calloutSeq = 0;
  let latestCallout: CombatCallout | null = null;
  let calloutTimer = 0;
  let latestEchoWhisper: { title: string; line: string } | null = null;
  let echoWhisperTimer = 0;
  const wispSpokenTopics = new Set<WispTopicId>();
  let wispWhisperCooldown = 0;
  const advanceEchoesAndChronicle = (deltaDays: number, tod: TodPhase) => {
    if (!hasPendingEchoes) return false;
    const maturedNow = tickEchoEvents(echoQueue, deltaDays, tod, maturedNowScratch);
    if (maturedNow.length === 0) return false;
    const followups = generateChainFollowupEchoes(maturedNow, echoQueue);
    for (let i = 0; i < followups.length; i++) {
      const f = followups[i];
      if (!echoQueue.some((q) => q.id === f.id)) {
        echoQueue.push(f);
      }
    }
    refreshMaturedTags();
    chronicleDirty = true;
    const isRuLike = activeSettings.language === 'ru' || activeSettings.language === 'uk';
    for (const ev of maturedNow) {
      if (ev.sceneTag === 'yaga_gift') {
        combat.herbs += 1;
        combat.shieldHp = Math.max(combat.shieldHp, 20);
      } else if (ev.sceneTag === 'fox_debt') {
        combat.silver = Math.max(0, combat.silver - 15);
      } else if (ev.sceneTag === 'kolobok_ded') {
        combat.navMark = Math.max(0, combat.navMark - 10);
      } else if (ev.sceneTag === 'vygon_watch') {
        combat.shieldHp = Math.max(combat.shieldHp, 24);
        combat.shieldTimer = Math.max(combat.shieldTimer, 18);
      } else if (ev.sceneTag === 'fox_toll_post') {
        combat.silver += 15;
      } else if (ev.sceneTag === 'yaga_hearth_aura') {
        combat.navMark = Math.max(0, combat.navMark - 12);
      }
      latestEchoWhisper = {
        title: isRuLike ? ev.titleRu : ev.titleEn,
        line: isRuLike ? ev.summaryRu : ev.summaryEn,
      };
      echoWhisperTimer = 5.5;
    }
    hudDirty = true;
    return true;
  };

  // WoW-style spherical CameraController + zoom-only OrbitControls around hero
  const cameraCtrl = new CameraController({
    initialYaw: Math.PI,
    initialPitch: 0.34,
    initialDistance: helloTuning.cameraDistance,
  });
  cameraCtrl.attachOrbitControls(camera, renderer.domElement);
  input.setWheelHandledByControls(true);

  let enemies: EnemyEntity[] = createInitialEnemies(activeSettings.difficulty, groundHeightAt);
  const enemyById = new Map<string, EnemyEntity>();
  let leshyBossRef: EnemyEntity | null = null;
  let barrowBossRef: EnemyEntity | null = null;
  const rebuildEnemyLookup = () => {
    enemyById.clear();
    leshyBossRef = null;
    barrowBossRef = null;
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      enemyById.set(e.id, e);
      if (e.isBoss && !e.isBarrowBoss) leshyBossRef = e;
      if (e.isBarrowBoss && e.hp > 0) barrowBossRef = e;
    }
  };
  rebuildEnemyLookup();
  const initialLeshy = leshyBossRef as EnemyEntity | null;
  if (initialLeshy) {
    initialLeshy.nonHostile = !sense.leshyHostile && !narrative.progress.leshyPacified;
  }
  const enemyVisuals = new Map<string, SimpleVisualActor | { root: THREE.Group; update: (t: number) => void; dispose: () => void }>();

  const ensureEnemyVisualForIndex = (i: number): boolean => {
    if (!textures || disposed) return false;
    const e = enemies[i];
    if (!e || enemyVisuals.has(e.id)) return false;
    const rig =
      e.kind === 'leshy'
        ? createLeshyVisual(textures.contactShadow, textures)
        : e.kind === 'drowner'
          ? createDrownerVisual(textures.contactShadow, i * 1.4, isSoftwareGl)
          : e.kind === 'bandit'
            ? createBanditVisual(textures.contactShadow, textures, isSoftwareGl)
            : createGhoulVisual(textures.contactShadow, i * 1.7, textures);
    if (e.isBarrowBoss) {
      rig.root.scale.setScalar(1.32);
    }
    rig.root.position.set(e.x, e.y, e.z);
    rig.root.rotation.y = e.yaw;
    scene.add(rig.root);
    enemyVisuals.set(e.id, rig);
    return true;
  };

  const syncEnemyVisualPool = () => {
    rebuildEnemyLookup();
    if (!textures || disposed) return;
    for (const [id, rig] of enemyVisuals.entries()) {
      if (!enemyById.has(id)) {
        scene.remove(rig.root);
        rig.dispose();
        enemyVisuals.delete(id);
      }
    }
    for (let i = 0; i < enemies.length; i++) {
      ensureEnemyVisualForIndex(i);
    }
  };

  // Grounded multi-part dark botanical marsh herb clusters (InstancedMesh: 2 draw calls)
  const herbGeo = new THREE.ConeGeometry(0.085, 0.36, 5);
  herbGeo.translate(0, 0.16, 0);
  const herbBudGeo = new THREE.DodecahedronGeometry(0.065, 0);
  const herbMat = new THREE.MeshStandardMaterial({
    color: 0x355c3c,
    emissive: 0x5c8042,
    emissiveIntensity: 0.25,
    roughness: 0.85,
  });
  const herbBudMat = new THREE.MeshStandardMaterial({
    color: 0xc29838,
    emissive: 0xd9a83c,
    emissiveIntensity: 0.55,
    roughness: 0.5,
  });
  const herbLeavesInst = new THREE.InstancedMesh(herbGeo, herbMat, sense.herbs.length * 4);
  const herbBudsInst = new THREE.InstancedMesh(herbBudGeo, herbBudMat, sense.herbs.length);
  herbLeavesInst.frustumCulled = false;
  herbBudsInst.frustumCulled = false;
  const _herbDummy = new THREE.Object3D();
  let lastHerbMask = -1;
  const herbGroundY = sense.herbs.map((h) => groundHeightAt(h.x, h.z));
  scene.add(herbLeavesInst, herbBudsInst);

  const trackGeo = new THREE.OctahedronGeometry(0.14, 0);
  const trackMat = new THREE.MeshStandardMaterial({
    color: 0x38e89e,
    emissive: 0x38e89e,
    emissiveIntensity: 1.15,
    roughness: 0.35,
    transparent: true,
    opacity: 0.62,
  });
  const trackInst = new THREE.InstancedMesh(trackGeo, trackMat, Math.max(1, sense.tracks.length));
  trackInst.visible = false;
  const _trackDummy = new THREE.Object3D();
  sense.tracks.forEach((tr, idx) => {
    _trackDummy.position.set(tr.x, groundHeightAt(tr.x, tr.z) + 0.08, tr.z);
    _trackDummy.rotation.set(0, tr.yaw, 0);
    _trackDummy.scale.set(1.2, 0.35, 1.8);
    _trackDummy.updateMatrix();
    trackInst.setMatrixAt(idx, _trackDummy.matrix);
  });
  trackInst.instanceMatrix.needsUpdate = true;
  scene.add(trackInst);
  const spiritEchoRigs: ReturnType<typeof createSpiritEchoVisual>[] = [];
  const totemGeos: THREE.BufferGeometry[] = [];
  const totemMats: THREE.Material[] = [];
  const totemRigs: TotemRig[] = [];
  const brazierRigs: ReturnType<typeof createAltarBrazierVisual>[] = [];
  const loreRigs: ReturnType<typeof createBirchbarkLoreVisual>[] = [];
  let damVisual: ReturnType<typeof createDamWeirVisual> | null = null;
  const barrowRuneVisuals: ReturnType<typeof createBarrowRuneVisual>[] = [];
  let cursedChestVisual: ReturnType<typeof createCursedChestVisual> | null = null;
  let motivationRelicVisual: ReturnType<typeof createMotivationRelicVisual> | null = null;
  let companionWisp: ReturnType<typeof createSpiritEchoVisual> | null = null;

  // Post-processing composer (dynamic per graphics tier + Adaptive DRS)
  let composer: EffectComposer | null = null;
  let activeGraphics: GraphicsPresetId = activeSettings.graphics;
  let targetBaseDpr = 1;
  let currentDrsDpr = 1;
  let drsFrames = 0;
  let drsDtSum = 0;

  const rebuildComposer = (gfx: GraphicsPresetId) => {
    activeGraphics = gfx;
    drsFrames = 0;
    drsDtSum = 0;

    if (isSoftwareGl || gfx === 'low') {
      composer = null;
      poolHandle.releaseComposer();
      targetBaseDpr = isSoftwareGl ? 1 : 0.85;
      currentDrsDpr = targetBaseDpr;
      renderer.setPixelRatio(currentDrsDpr);
      renderer.shadowMap.enabled = false;
      keyLight.castShadow = false;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      return;
    }

    targetBaseDpr = gfx === 'ultra' ? Math.min(window.devicePixelRatio, 1.25) : gfx === 'high' ? Math.min(window.devicePixelRatio, 1.0) : 0.9;
    currentDrsDpr = targetBaseDpr;
    renderer.setPixelRatio(currentDrsDpr);
    renderer.shadowMap.enabled = true;
    keyLight.castShadow = true;
    const shadowRes = gfx === 'ultra' ? 1536 : 1024;
    if (keyLight.shadow.mapSize.x !== shadowRes) {
      keyLight.shadow.mapSize.set(shadowRes, shadowRes);
      keyLight.shadow.map?.dispose();
      keyLight.shadow.map = null;
    }

    renderer.toneMapping = THREE.NoToneMapping;
    composer = poolHandle.acquireComposer(
      gfx,
      scene,
      camera,
      activeContainer.clientWidth || window.innerWidth,
      activeContainer.clientHeight || window.innerHeight,
    );
    if (!composer) {
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
    }
  };
  let compileTimerId = 0;

  const camPos = new THREE.Vector3(0, 3.3, 9.8);
  const camLook = new THREE.Vector3(0, 1.6, -4);
  camera.position.copy(camPos);
  camera.lookAt(camLook);

  const applyTodImmediate = (tod: TodPhase) => {
    const p = TOD_MAP[tod];
    _tmpColorA.set(p.skyColor);
    bgColor.copy(_tmpColorA);
    fog.color.set(p.fogColor);
    fog.density = p.fogDensity;
    keyLight.color.set(p.keyColor);
    keyLight.intensity = p.keyIntensity;
    keyLight.position.set(...p.keyPosition);
    hemiLight.color.set(p.hemiSkyColor);
    hemiLight.groundColor.set(p.hemiGroundColor);
    hemiLight.intensity = p.hemiIntensity;
    rimLight.color.set(p.rimColor);
    rimLight.intensity = p.rimIntensity;
    clearingSpot.color.set(tod === 'dusk' ? 0xf2b47c : tod === 'night' ? 0x9ec0d8 : 0xd4e2dc);
    clearingSpot.intensity = tod === 'night' ? 2.6 : 1.9;
    if (clearing) {
      clearing.fireLight.color.set(p.fireColor);
    }
    renderer.toneMappingExposure = p.exposure;
  };
  applyTodImmediate(currentTod);

  const applyCameraPreset = (preset: CameraPreset, snapCamera = false) => {
    currentPreset = preset;
    if (preset === 'dawn_hub') {
      currentTod = 'dawn';
      currentStance = 'idle';
      heroState.x = 0.0;
      heroState.z = 3.2;
      heroState.y = groundHeightAt(0.0, 3.2);
      heroState.yaw = Math.PI;
    } else if (preset === 'dusk_combat') {
      currentTod = 'dusk';
      currentStance = 'svarog';
      heroState.x = 2.0;
      heroState.z = -11.3;
      heroState.y = groundHeightAt(2.0, -11.3);
      heroState.yaw = Math.atan2(5.4 - 2.0, -13.5 - -11.3);
    } else if (preset === 'night_barrow') {
      currentTod = 'night';
      currentStance = 'silver_ready';
      heroState.x = -1.6;
      heroState.z = -11.4;
      heroState.y = groundHeightAt(-1.6, -11.4);
      heroState.yaw = Math.atan2(-3.4 - -1.6, -13.8 - -11.4);
    } else {
      currentStance = 'idle';
    }
    syncPrevHero();
    heroRig?.setStance(currentStance);
    heroRig?.setBlade(combat.blade, combat.bladeTier, combat.attackPhase !== 'idle' || currentPreset !== 'follow', combat.activeOil);
    applyTodImmediate(currentTod);
    if (snapCamera) {
      if (preset === 'dawn_hub') {
        camPos.set(0.4, groundHeightAt(0.4, 7.6) + 2.45, 7.6);
        camLook.set(0.2, 1.85, -5.8);
      } else if (preset === 'dusk_combat') {
        camPos.set(2.55, groundHeightAt(2.55, -8.8) + 1.85, -8.8);
        camLook.set(4.15, 1.75, -12.6);
      } else if (preset === 'night_barrow') {
        camPos.set(0.55, groundHeightAt(0.55, -9.35) + 1.65, -9.35);
        camLook.set(-3.4, 1.45, -13.8);
      } else {
        camPos.set(0, groundHeightAt(0, 4.5 + helloTuning.cameraDistance) + helloTuning.cameraHeight, 4.5 + helloTuning.cameraDistance);
        camLook.set(0, groundHeightAt(0, 4.5) + helloTuning.cameraTargetY, 3.7);
      }
      camera.position.copy(camPos);
      camera.lookAt(camLook);
    }
  };

  if (opts.initialPreset && opts.initialPreset !== 'follow') {
    applyCameraPreset(opts.initialPreset, true);
  }

  const ro = new ResizeObserver((entries) => {
    if (disposed || !worldConstructed) return;
    for (const entry of entries) {
      const w = Math.max(1, Math.floor(entry.contentRect.width));
      const h = Math.max(1, Math.floor(entry.contentRect.height));
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      composer?.setSize(w, h);
      if (composer) {
        composer.render(0.016);
      } else {
        renderer.render(scene, camera);
      }
    }
  });
  ro.observe(activeContainer);

  let nearby: NearbyInteractable = null;
  let nearbyExtendedNpc: NarrativeSpot | null = null;
  let footstepAcc = 0;

  const pushCallout = (text: string, tone: CombatCallout['tone'], worldX: number, worldY: number, worldZ: number) => {
    _lookTarget.set(worldX, worldY, worldZ).project(camera);
    const sx = Math.max(12, Math.min(88, (_lookTarget.x * 0.5 + 0.5) * 100));
    const sy = Math.max(16, Math.min(78, (-_lookTarget.y * 0.5 + 0.5) * 100));
    latestCallout = { id: ++calloutSeq, text, tone, x: sx, y: sy };
    calloutTimer = 0.95;
    hudDirty = true;
  };

  const buildSnapshot = (): SceneSnapshot => {
    const boss = leshyBossRef;
    const barrowBoss = barrowBossRef && barrowBossRef.hp > 0 ? barrowBossRef : null;
    const lockedCand = lockedEnemyId ? enemyById.get(lockedEnemyId) : undefined;
    const focused =
      (lockedCand && lockedCand.hp > 0 ? lockedCand : null) ??
      pickNextTargetEnemy(enemies, heroState.x, heroState.z, null, false);
    const nearbyDough = !nearbyExtendedNpc && !nearby
      ? sense.doughClues.find(
          (dc) => !dc.found && distSqXZ(heroState.x, heroState.z, dc.x, dc.z) < 10.24,
        )
      : undefined;
    const nearDoll =
      !nearbyExtendedNpc &&
      !nearby &&
      !nearbyDough &&
      !sense.dollInspected &&
      distSqXZ(heroState.x, heroState.z, VASILISA_DOLL_SPOT.x, VASILISA_DOLL_SPOT.z) < 6.76;
    const nearDobrynya =
      !nearbyExtendedNpc &&
      !nearby &&
      !nearbyDough &&
      !nearDoll &&
      !sense.dobrynyaWarned &&
      distSqXZ(heroState.x, heroState.z, DOBRYNYA_MARKER_SPOT.x, DOBRYNYA_MARKER_SPOT.z) < 11.56;

    const nearbyPrompt: SceneSnapshot['nearbyPrompt'] =
      nearbyExtendedNpc
        ? (`npc_${nearbyExtendedNpc.id}` as SceneSnapshot['nearbyPrompt'])
        : nearby?.kind === 'npc'
        ? nearby.npcId === 'zoryana'
          ? 'npc_zoryana'
          : 'npc_miroslav'
        : nearby?.kind === 'leshy_parley'
          ? 'leshy_parley'
          : nearby?.kind === 'dam'
            ? 'dam'
            : nearby?.kind === 'barrow_rune'
              ? 'barrow_rune'
              : nearby?.kind === 'cursed_chest'
                ? nearby.unlocked
                  ? 'cursed_chest'
                  : 'cursed_chest_sealed'
                : nearby?.kind === 'barrow_relic'
                  ? 'barrow_relic'
                  : nearby?.kind === 'brazier'
                    ? 'brazier'
                    : nearby?.kind === 'lore'
                      ? 'lore'
                      : nearby?.kind === 'herb'
                        ? 'herb'
                        : nearby?.kind === 'shrine'
                          ? 'shrine'
                          : nearby?.kind === 'campfire'
                            ? 'campfire'
                            : nearby?.kind === 'outer_rite'
                              ? (`outer_rite_${nearby.rite.id}` as SceneSnapshot['nearbyPrompt'])
                              : nearbyDough
                                ? 'dough_clue'
                                : nearDoll
                                  ? 'inspect_doll'
                                  : nearDobrynya
                                    ? 'dobrynya_marker'
                                    : null;

    let worldPrompt: WorldPromptInfo | null = null;
    if (nearbyExtendedNpc || nearby || nearbyDough || nearDoll || nearDobrynya) {
      let wx = heroState.x;
      let wz = heroState.z;
      if (nearbyExtendedNpc) {
        wx = nearbyExtendedNpc.x;
        wz = nearbyExtendedNpc.z;
      } else if (nearby?.kind === 'npc') {
        wx = NPC_SPOTS[nearby.npcId].x;
        wz = NPC_SPOTS[nearby.npcId].z;
      } else if (nearby?.kind === 'leshy_parley') {
        wx = leshyBossRef?.x ?? 5.4;
        wz = leshyBossRef?.z ?? -13.5;
      } else if (nearby?.kind === 'dam') {
        wx = DAM_SPOT.x;
        wz = DAM_SPOT.z;
      } else if (nearby?.kind === 'barrow_rune') {
        wx = nearby.rune.x;
        wz = nearby.rune.z;
      } else if (nearby?.kind === 'cursed_chest') {
        wx = CURSED_CHEST_SPOT.x;
        wz = CURSED_CHEST_SPOT.z;
      } else if (nearby?.kind === 'barrow_relic') {
        wx = BARROW_RELIC_SPOT.x;
        wz = BARROW_RELIC_SPOT.z;
      } else if (nearby?.kind === 'brazier') {
        wx = nearby.brazier.x;
        wz = nearby.brazier.z;
      } else if (nearby?.kind === 'lore') {
        wx = nearby.lore.x;
        wz = nearby.lore.z;
      } else if (nearby?.kind === 'herb') {
        wx = nearby.herb.x;
        wz = nearby.herb.z;
      } else if (nearby?.kind === 'shrine') {
        wx = NPC_SPOTS.zbruchShrine.x;
        wz = NPC_SPOTS.zbruchShrine.z;
      } else if (nearby?.kind === 'campfire') {
        wx = NPC_SPOTS.campfire.x;
        wz = NPC_SPOTS.campfire.z;
      } else if (nearby?.kind === 'outer_rite') {
        wx = nearby.rite.x;
        wz = nearby.rite.z;
      } else if (nearbyDough) {
        wx = nearbyDough.x;
        wz = nearbyDough.z;
      } else if (nearDoll) {
        wx = VASILISA_DOLL_SPOT.x;
        wz = VASILISA_DOLL_SPOT.z;
      } else if (nearDobrynya) {
        wx = DOBRYNYA_MARKER_SPOT.x;
        wz = DOBRYNYA_MARKER_SPOT.z;
      }
      _lookTarget.set(wx, groundHeightAt(wx, wz) + 1.95, wz).project(camera);
      const inFront = _lookTarget.z < 1 && _lookTarget.z > -1;
      const xPct = Math.round(Math.max(14, Math.min(86, (_lookTarget.x * 0.5 + 0.5) * 100)) * 10) / 10;
      const yPct = Math.round(Math.max(16, Math.min(72, (-_lookTarget.y * 0.5 + 0.5) * 100)) * 10) / 10;
      worldPrompt = { xPct, yPct, visible: inFront };
    }

    const minimapBlips: MinimapBlip[] = currentMode === 'title' ? EMPTY_MINIMAP_BLIPS : [];
    if (currentMode !== 'title') {
      const MINIMAP_SCAN_RADIUS = 48;
      const MINIMAP_SCAN_RADIUS_SQ = MINIMAP_SCAN_RADIUS * MINIMAP_SCAN_RADIUS;
      for (let i = 0; i < enemies.length; i++) {
        const e = enemies[i];
        if (e.hp <= 0) continue;
        const dx = Math.round((e.x - heroState.x) * 10) / 10;
        const dz = Math.round((e.z - heroState.z) * 10) / 10;
        if (dx * dx + dz * dz <= MINIMAP_SCAN_RADIUS_SQ) {
          minimapBlips.push({ dx, dz, kind: e.isBoss ? 'boss' : 'enemy' });
        }
      }
      for (let i = 0; i < MINIMAP_NPC_SPOTS.length; i++) {
        const sp = MINIMAP_NPC_SPOTS[i];
        const dx = Math.round((sp.x - heroState.x) * 10) / 10;
        const dz = Math.round((sp.z - heroState.z) * 10) / 10;
        if (dx * dx + dz * dz <= MINIMAP_SCAN_RADIUS_SQ) minimapBlips.push({ dx, dz, kind: 'npc' });
      }
      for (const br of sense.altarBraziers) {
        if (br.lit) continue;
        const dx = Math.round((br.x - heroState.x) * 10) / 10;
        const dz = Math.round((br.z - heroState.z) * 10) / 10;
        if (dx * dx + dz * dz <= MINIMAP_SCAN_RADIUS_SQ) minimapBlips.push({ dx, dz, kind: 'brazier' });
      }
      for (const tm of sense.cursedTotems) {
        if (tm.purged) continue;
        const dx = Math.round((tm.x - heroState.x) * 10) / 10;
        const dz = Math.round((tm.z - heroState.z) * 10) / 10;
        if (dx * dx + dz * dz <= MINIMAP_SCAN_RADIUS_SQ) minimapBlips.push({ dx, dz, kind: 'totem' });
      }
      if (!sense.damDrained) {
        const dx = Math.round((DAM_SPOT.x - heroState.x) * 10) / 10;
        const dz = Math.round((DAM_SPOT.z - heroState.z) * 10) / 10;
        if (dx * dx + dz * dz <= MINIMAP_SCAN_RADIUS_SQ) minimapBlips.push({ dx, dz, kind: 'dam' });
      }
      for (const r of sense.barrowRunes) {
        if (r.lit) continue;
        const dx = Math.round((r.x - heroState.x) * 10) / 10;
        const dz = Math.round((r.z - heroState.z) * 10) / 10;
        if (dx * dx + dz * dz <= MINIMAP_SCAN_RADIUS_SQ) minimapBlips.push({ dx, dz, kind: 'rune' });
      }
      for (let i = 0; i < sense.outerRites.length; i++) {
        const rt = sense.outerRites[i];
        if (rt.completed) continue;
        const dx = Math.round((rt.x - heroState.x) * 10) / 10;
        const dz = Math.round((rt.z - heroState.z) * 10) / 10;
        if (dx * dx + dz * dz <= MINIMAP_SCAN_RADIUS_SQ) minimapBlips.push({ dx, dz, kind: 'rite' });
      }
      if (!sense.cursedChestOpened) {
        const dx = Math.round((CURSED_CHEST_SPOT.x - heroState.x) * 10) / 10;
        const dz = Math.round((CURSED_CHEST_SPOT.z - heroState.z) * 10) / 10;
        if (dx * dx + dz * dz <= MINIMAP_SCAN_RADIUS_SQ) minimapBlips.push({ dx, dz, kind: 'chest' });
      }
      if (sense.damDrained && sense.barrowRunesSolved && !sense.barrowRelicClaimed) {
        const dx = Math.round((BARROW_RELIC_SPOT.x - heroState.x) * 10) / 10;
        const dz = Math.round((BARROW_RELIC_SPOT.z - heroState.z) * 10) / 10;
        if (dx * dx + dz * dz <= MINIMAP_SCAN_RADIUS_SQ) minimapBlips.push({ dx, dz, kind: 'relic' });
      }
      {
        const dx = Math.round((NPC_SPOTS.campfire.x - heroState.x) * 10) / 10;
        const dz = Math.round((NPC_SPOTS.campfire.z - heroState.z) * 10) / 10;
        if (dx * dx + dz * dz <= MINIMAP_SCAN_RADIUS_SQ) minimapBlips.push({ dx, dz, kind: 'campfire' });
      }
    }

    if (loreDirty || cachedLoreLang !== activeSettings.language) {
      loreDirty = false;
      cachedLoreLang = activeSettings.language;
      let found = 0;
      const nextNotes: SceneSnapshot['loreNotes'] = new Array(sense.loreNotes.length);
      for (let i = 0; i < sense.loreNotes.length; i++) {
        const n = sense.loreNotes[i];
        if (n.discovered) found++;
        const loc = getLocalizedLoreNote(n.id, n.titleEn, n.titleRu, n.bodyEn, n.bodyRu, activeSettings.language);
        nextNotes[i] = {
          id: n.id,
          title: loc.title,
          body: loc.body,
          discovered: n.discovered,
        };
      }
      loreFoundCount = found;
      cachedLoreNotes = nextNotes;
    }

    const braziersLit = countLitBraziers(sense);
    const braziersTotal = sense.altarBraziers.length;
    const totemsTotal = sense.cursedTotems.length;
    const totemsRemaining = countActiveTotems(sense);
    const leshyPacifiedFlag = Boolean(narrative.progress.leshyPacified);
    const barrowClearedFlag = Boolean(narrative.progress.barrowCleared);
    if (
      cachedQuest === null ||
      qPrevMot !== playerMotivation ||
      qPrevStage !== narrative.progress.stage ||
      qPrevZor !== narrative.progress.zoryanaHelped ||
      qPrevShrine !== narrative.progress.shrineExamined ||
      qPrevPact !== narrative.progress.spiritPact ||
      qPrevLeshy !== narrative.progress.leshySlain ||
      qPrevPacified !== leshyPacifiedFlag ||
      qPrevBarrow !== barrowClearedFlag ||
      qPrevBrazLit !== braziersLit ||
      qPrevBrazTot !== braziersTotal ||
      qPrevTotRem !== totemsRemaining ||
      qPrevTotTot !== totemsTotal ||
      qPrevLore !== loreFoundCount ||
      qPrevLang !== activeSettings.language
    ) {
      qPrevMot = playerMotivation;
      qPrevStage = narrative.progress.stage;
      qPrevZor = narrative.progress.zoryanaHelped;
      qPrevShrine = narrative.progress.shrineExamined;
      qPrevPact = narrative.progress.spiritPact;
      qPrevLeshy = narrative.progress.leshySlain;
      qPrevPacified = leshyPacifiedFlag;
      qPrevBarrow = barrowClearedFlag;
      qPrevBrazLit = braziersLit;
      qPrevBrazTot = braziersTotal;
      qPrevTotRem = totemsRemaining;
      qPrevTotTot = totemsTotal;
      qPrevLore = loreFoundCount;
      qPrevLang = activeSettings.language;
      cachedQuest = evaluateQuestGraph(
        {
          motivation: playerMotivation,
          contract: narrative.progress,
          braziersLit,
          braziersTotal,
          totemsPurged: totemsTotal - totemsRemaining,
          totemsTotal,
          loreFound: loreFoundCount,
        },
        activeSettings.language,
      );
    }
    const quest = cachedQuest;

    if (bestiaryDirty || cachedBestiarySnapshot === null) {
      bestiaryDirty = false;
      cachedBestiarySnapshot = getBestiarySnapshot(bestiary);
    }

    if (notebookDirty || cachedNotebookSnapshot === null) {
      notebookDirty = false;
      cachedNotebookLang = activeSettings.language;
      cachedNotebookSnapshot = {
        ...notebook,
        entries: [...notebook.entries],
        rumorsSeen: [...notebook.rumorsSeen],
        factions: { ...notebook.factions },
        flashbacksSeen: [...(notebook.flashbacksSeen ?? [])],
        arcs: {
          kolobok: { ...notebook.arcs.kolobok, fragments: [...notebook.arcs.kolobok.fragments], fragmentsEn: [...notebook.arcs.kolobok.fragmentsEn] },
          geese: { ...notebook.arcs.geese, fragments: [...notebook.arcs.geese.fragments], fragmentsEn: [...notebook.arcs.geese.fragmentsEn] },
          own_story: { ...notebook.arcs.own_story, fragments: [...notebook.arcs.own_story.fragments], fragmentsEn: [...notebook.arcs.own_story.fragmentsEn] },
        },
      };
      cachedRightnessTier = getRightnessTier(notebook);
      cachedRightnessLabel = getRightnessTitle(notebook, activeSettings.language);
      cachedTradeMultiplier = getTradePriceMultiplier(notebook);
    } else if (cachedNotebookLang !== activeSettings.language) {
      cachedNotebookLang = activeSettings.language;
      cachedRightnessLabel = getRightnessTitle(notebook, activeSettings.language);
    }

    if (contractsDirty) {
      contractsDirty = false;
      cachedContractsBoard = [...contractsBoard];
    }

    return {
      mode: currentMode,
      outcome,
      tod: currentTod,
      todLabel: TOD_MAP[currentTod].label,
      preset: currentPreset,
      stance: currentStance,
      hp: Math.round(combat.hp),
      maxHp: Math.round(combat.maxHp),
      stamina: Math.round(heroState.stamina),
      maxStamina: helloTuning.maxStamina,
      blade: combat.blade,
      bladeTier: combat.bladeTier,
      selectedSign: signs.selected,
      signCooldowns: {
        svarog: Math.round(signs.cooldowns.svarog * 10) / 10,
        veles: Math.round(signs.cooldowns.veles * 10) / 10,
        makosh: Math.round(signs.cooldowns.makosh * 10) / 10,
        mara: Math.round(signs.cooldowns.mara * 10) / 10,
      },
      signMaxCooldowns: STATIC_SIGN_MAX_COOLDOWNS,
      lightCooldown: Math.round(combat.lightCooldown * 100) / 100,
      lightMaxCooldown: combat.lightMaxCooldown,
      heavyCooldown: Math.round(combat.heavyCooldown * 10) / 10,
      heavyMaxCooldown: combat.heavyMaxCooldown,
      abilityCooldowns: {
        whirlwind: Math.round(abilities.cooldowns.whirlwind * 10) / 10,
        lunge: Math.round(abilities.cooldowns.lunge * 10) / 10,
        perun: Math.round(abilities.cooldowns.perun * 10) / 10,
        nav_ritual: Math.round(abilities.cooldowns.nav_ritual * 10) / 10,
      },
      abilityMaxCooldowns: STATIC_ABILITY_MAX_COOLDOWNS,
      shieldHp: Math.round(combat.shieldHp),
      navMark: Math.round(combat.navMark),
      silver: combat.silver,
      trophies: combat.trophies,
      herbs: combat.herbs,
      swallowCharges: combat.swallowCharges,
      activeOil: combat.activeOil,
      oilCharges: combat.oilCharges,
      oilTimer: Math.ceil(combat.oilTimer),
      slainCount: combat.slainCount,
      senseActive: sense.auraTimer > 0,
      shrineBuffActive: sense.shrineBuffTimer > 0,
      counterReady: combat.counterBuffTimer > 0,
      bossHp: boss && !boss.pacified ? Math.max(0, Math.round(boss.hp)) : 0,
      bossMaxHp: boss ? boss.maxHp : 0,
      bossPhase2: boss?.bossPhase2 ?? false,
      hasBarrowBoss: Boolean(barrowBoss),
      activeBarrowBossHp: barrowBoss ? Math.max(0, Math.round(barrowBoss.hp)) : 0,
      activeBarrowBossMaxHp: barrowBoss ? barrowBoss.maxHp : 0,
      leshyPacified: Boolean(narrative.progress.leshyPacified),
      damDrained: sense.damDrained,
      barrowRunesLit: countLitBarrowRunes(sense),
      barrowRunesTotal: sense.barrowRunes.length,
      barrowRunesSolved: sense.barrowRunesSolved,
      echoAssemblyDone: sense.echoAssemblyDone,
      resonanceStacks: sense.resonanceStacks,
      cursedChestUnlocked: sense.echoAssemblyDone,
      cursedChestOpened: sense.cursedChestOpened,
      barrowRelicAvailable: sense.damDrained && sense.barrowRunesSolved && !sense.barrowRelicClaimed,
      barrowRelicClaimed: sense.barrowRelicClaimed,
      barrowCleared: Boolean(narrative.progress.barrowCleared),
      activeTotemsRemaining: totemsRemaining,
      braziersLit,
      braziersTotal,
      targetEnemy: focused
        ? {
            id: focused.id,
            kind: focused.kind,
            genus: focused.genus,
            hp: Math.max(0, Math.round(focused.hp)),
            maxHp: focused.maxHp,
            staggered: focused.phase === 'staggered' || focused.vulnerableTimer > 0,
            blocking: focused.kind === 'bandit' && focused.hasBlockedFront,
            bossPhase2: focused.bossPhase2,
            locked: focused.id === lockedEnemyId,
          }
        : null,
      callout: calloutTimer > 0 ? latestCallout : null,
      echoWhisper: echoWhisperTimer > 0 ? latestEchoWhisper : null,
      nearbyPrompt,
      worldPrompt,
      activeDialogue,
      activeCutscene: activeCutscene
        ? { id: activeCutscene.id, captionKey: activeCutscene.frames[0].captionKey }
        : null,
      contractStage: narrative.progress.stage,
      motivation: playerMotivation,
      quest,
      loreNotes: cachedLoreNotes,
      bestiary: cachedBestiarySnapshot,
      notebook: cachedNotebookSnapshot,
      notebookOpen,
      notebookToast: notebookToastTimer > 0,
      rightnessTier: cachedRightnessTier,
      rightnessLabel: cachedRightnessLabel,
      tradeMultiplier: cachedTradeMultiplier,
      contractsBoard: cachedContractsBoard,
      folkloreDeck: activeFolkloreDeck,
      barrowDuelStage: sense.barrowDuelStage,
      maturedEchoes: cachedMaturedEchoes,
      dayCounter: Math.round(dayCounter * 100) / 100,
      chronicle: getWorldChronicle(),
      memoryPaid: Boolean(narrative.progress.memoryPaid),
      minimapBlips,
      heroX: Math.round(heroState.x * 100) / 100,
      heroZ: Math.round(heroState.z * 100) / 100,
      cameraYaw: Math.round(cameraCtrl.orbitYaw * 1000) / 1000,
      movedDistance: Math.round(heroState.totalDistance * 100) / 100,
      isSoftwareGl: isSoftwareGl,
    };
  };

  const emitHud = () => onHudUpdate(buildSnapshot());
  emitHud();

  const handleBrazierLightChecks = (radius: number) => {
    const res = tryLightNearbyBraziers(sense, combat, heroState.x, heroState.z, radius);
    if (res.litNow.length === 0) return false;
    sound.playSign('svarog');
    for (const br of res.litNow) {
      const idx = sense.altarBraziers.findIndex((b) => b.id === br.id);
      if (idx >= 0) brazierRigs[idx]?.setLit(true);
      const by = groundHeightAt(br.x, br.z);
      vfx.spawnBurst(br.x, by + 0.9, br.z, 18, 0xf28c28, 4.4, 1.1);
      pushCallout(
        res.allLit ? 'ZBRUCH LIT +40!' : 'BRAZIER +15',
        res.allLit ? 'riposte' : 'crit',
        br.x,
        by + 2.0,
        br.z,
      );
      events.emit('brazier_lit', { id: br.id, x: br.x, z: br.z, allLit: res.allLit });
    }
    hudDirty = true;
    return true;
  };

  const handleTotemPurgeChecks = (radius: number) => {
    const purgeRes = tryPurgeNearbyTotems(sense, combat, heroState.x, heroState.z, radius);
    if (purgeRes.purged.length === 0) return;
    sound.playTotemPurge();
    for (const p of purgeRes.purged) {
      const idx = sense.cursedTotems.findIndex((t) => t.id === p.id);
      if (idx >= 0) totemRigs[idx]?.setPurged(true);
      const py = groundHeightAt(p.x, p.z);
      vfx.spawnBurst(p.x, py + 1.4, p.z, 22, 0xf28c28, 5.2, 1.2);
      pushCallout('TOTEM PURGED +25', 'riposte', p.x, py + 2.3, p.z);
    }
    if (purgeRes.allShattered) {
      const boss = leshyBossRef && leshyBossRef.hp > 0 ? leshyBossRef : null;
      if (boss) {
        boss.phase = 'staggered';
        boss.phaseTimer = 1.6;
        boss.vulnerableTimer = Math.max(boss.vulnerableTimer, 4.0);
        pushCallout('LESHY WARD SHATTERED!', 'crit', boss.x, boss.y + 2.6, boss.z);
        vfx.spawnBurst(boss.x, boss.y + 1.5, boss.z, 28, 0xf2d06b, 6.0, 1.3);
      }
    }
    hudDirty = true;
  };

  const maybeSpawnBarrowBoss = () => {
    if (
      sense.damDrained &&
      sense.barrowRunesSolved &&
      (narrative.progress.leshySlain || narrative.progress.leshyPacified) &&
      !narrative.progress.barrowCleared &&
      !barrowBossRef
    ) {
      const guardian = spawnBarrowGuardian(activeSettings.difficulty, groundHeightAt);
      enemies.push(guardian);
      syncEnemyVisualPool();
      sound.playTelegraph();
      vfx.spawnBurst(guardian.x, guardian.y + 1.5, guardian.z, 30, 0xc9343a, 6.4, 1.35);
      pushCallout('BARROW SOVEREIGN!', 'riposte', guardian.x, guardian.y + 2.4, guardian.z);
      hudDirty = true;
    }
  };

  const finishCutscene = (id: CutsceneId) => {
    events.emit('cutscene_ended', { id });
    if (id === 'CS02' && pendingShrinePact) {
      pendingShrinePact = false;
      activeDialogue = narrative.startNpcDialogue('shrine', activeSettings.language, combat.trophies, {
        resonanceStacks: sense.resonanceStacks,
        silver: combat.silver,
        tod: currentTod,
        day: Math.floor(dayCounter),
        barrowDuelStage: sense.barrowDuelStage,
        deck: activeFolkloreDeck,
      });
      notebookDirty = true;
      chronicleDirty = true;
      input.clear();
      input.setGameplayMouseEnabled(false);
    } else if (id === 'CS03') {
      if (narrative.progress.barrowCleared) {
        currentMode = 'gameover';
        outcome = 'victory';
        document.body.dataset.state = 'gameover';
        input.clear();
        events.emit('state_changed', { mode: 'gameover' });
      } else {
        input.setGameplayMouseEnabled(currentMode === 'playing' && !activeDialogue);
        maybeSpawnBarrowBoss();
      }
    } else if (id === 'CS04') {
      input.setGameplayMouseEnabled(currentMode === 'playing' && !activeDialogue);
      maybeSpawnBarrowBoss();
    }
  };

  const applyParryShockwave = (radius = 4.6, baseDamage = 18) => {
    const sw = triggerParryShockwave(enemies, heroState.x, heroState.z, radius, baseDamage);
    vfx.triggerVeles(heroState.x, heroState.y, heroState.z);
    if (sw.hits.length > 0) {
      cameraCtrl.addFovPunch(3.2);
      pushCallout('SHOCKWAVE!', 'riposte', heroState.x, heroState.y + 2.25, heroState.z);
      for (const sh of sw.hits) {
        const hitEnemy = enemyById.get(sh.id);
        if (hitEnemy && recordBestiaryEncounter(bestiary, hitEnemy.kind)) bestiaryDirty = true;
        vfx.spawnBurst(sh.x, groundHeightAt(sh.x, sh.z) + 1.0, sh.z, 12, sh.guardBroken ? 0xf2d06b : 0x7ce6ff, 4.8, 1.0);
      }
      handleEnemyKills(sw.kills);
      hudDirty = true;
    }
  };

  const handleEnemyKills = (kills: { id: string; kind: EnemyKind; x: number; z: number; silver: number; isBoss: boolean }[]) => {
    for (const k of kills) {
      combat.slainCount++;
      combat.silver += k.silver;
      recordBestiaryKill(bestiary, k.kind);
      bestiaryDirty = true;
      vfx.spawnBurst(k.x, groundHeightAt(k.x, k.z) + 0.8, k.z, k.isBoss ? 34 : 18, k.isBoss ? 0xf28c28 : 0xc9343a, 5.5, 1.3);
      events.emit('enemy_died', k);
      const killedEntity = enemyById.get(k.id);
      if (killedEntity?.contractId) {
        const ct = contractsBoard.find((c) => c.id === killedEntity.contractId);
        const anyLeft = enemies.some((e) => e.contractId === killedEntity.contractId && e.hp > 0);
        if (ct && ct.status !== 'completed' && !anyLeft) {
          const done = completeContract(ct);
          contractsDirty = true;
          combat.silver += done.silver;
          if (done.resource === 'herbs') combat.herbs += 2;
          else if (done.resource === 'tallow') combat.swallowCharges = Math.min(4, combat.swallowCharges + 1);
          else combat.silver += 25;
          notebookAdd(
            notebook,
            {
              id: `contract_done_${ct.id}`,
              title: ct.titleRu,
              titleEn: ct.titleEn,
              kind: 'tale',
              body: done.fragmentRu,
              bodyEn: done.fragmentEn,
              truth: 'verified',
              rightnessDelta: 5,
            },
            Math.floor(dayCounter),
          );
          notebookDirty = true;
          notebookToastTimer = 4.5;
          pushCallout(`+${done.silver} SILVER`, 'riposte', heroState.x, heroState.y + 2.2, heroState.z);
          hudDirty = true;
        }
      }
      if (k.isBoss) {
        if (killedEntity?.isBarrowBoss && killedEntity.id !== 'barrow_echo_guard') {
          combat.trophies++;
          combat.hitstopTimer = 0.09;
          combat.trauma = 0.95;
          narrative.progress.barrowCleared = true;
          narrative.progress.stage = 'endless';
          const prev = loadSave();
          writeSave({
            ...prev,
            motivation: playerMotivation,
            discoveredLoreIds: sense.loreNotes.filter((n) => n.discovered).map((n) => n.id),
            damDrained: sense.damDrained,
            barrowCleared: true,
            resonanceStacks: sense.resonanceStacks,
            leshyPacified: Boolean(narrative.progress.leshyPacified),
          });
          events.emit('barrow_cleared', { x: k.x, z: k.z });
          events.emit('contract_updated', { stage: 4, completed: true });
          currentMode = 'gameover';
          outcome = 'victory';
          document.body.dataset.state = 'gameover';
          input.clear();
          events.emit('state_changed', { mode: 'gameover' });
        } else {
          combat.trophies++;
          combat.hitstopTimer = 0.09;
          combat.trauma = 0.9;
          narrative.progress.leshySlain = true;
          narrative.progress.stage = 'endless';
          activeCutscene = startCutscene('CS03');
          events.emit('cutscene_started', { id: 'CS03' });
          events.emit('contract_updated', { stage: 3, completed: false });
          maybeSpawnBarrowBoss();
        }
      }
    }
  };

  const faceActiveTargetOrCamera = (maxRange: number) => {
    const maxRangeSq = maxRange * maxRange;
    const tgtObj = cameraCtrl.getTargetObject();
    if (tgtObj && distSqXZ(tgtObj.position.x, tgtObj.position.z, heroState.x, heroState.z) <= maxRangeSq) {
      heroState.yaw = Math.atan2(tgtObj.position.x - heroState.x, tgtObj.position.z - heroState.z);
      return;
    }
    if (input.isCameraSteering()) {
      heroState.yaw = cameraCtrl.orbitYaw;
      return;
    }
    const lockedCand = lockedEnemyId ? enemyById.get(lockedEnemyId) : undefined;
    const tgt =
      (lockedCand && lockedCand.hp > 0 ? lockedCand : null) ??
      pickNextTargetEnemy(enemies, heroState.x, heroState.z, null, false);
    if (tgt && distSqXZ(tgt.x, tgt.z, heroState.x, heroState.z) <= maxRangeSq) {
      heroState.yaw = Math.atan2(tgt.x - heroState.x, tgt.z - heroState.z);
    }
  };

  const executeAbility = (ability: AbilityId): boolean => {
    if (currentMode !== 'playing' || activeDialogue || activeCutscene) return false;
    faceActiveTargetOrCamera(ability === 'perun' ? 11.0 : 5.5);

    const castRes = tryCastAbility(abilities, combat, heroState.stamina, ability);
    if (!castRes.cast) return false;

    heroState.stamina -= castRes.staminaCost;
    heroRig?.setBlade(combat.blade, combat.bladeTier, true, combat.activeOil);
    sound.playAbility(ability);
    events.emit('ability_cast', { ability, x: heroState.x, z: heroState.z });

    if (ability === 'lunge') {
      abilityLungeTimer = 0.22;
      cameraCtrl.addFovPunch(4.2);
    }

    const impactAnchorX =
      ability === 'lunge' ? heroState.x + Math.sin(heroState.yaw) * 1.15 : heroState.x;
    const impactAnchorZ =
      ability === 'lunge' ? heroState.z + Math.cos(heroState.yaw) * 1.15 : heroState.z;

    const impact = resolveAbilityImpact({
      ability,
      enemies,
      combat,
      heroX: impactAnchorX,
      heroY: heroState.y,
      heroZ: impactAnchorZ,
      heroYaw: heroState.yaw,
      shrineBuffTimer: sense.shrineBuffTimer,
      leshyWardActive: countActiveTotems(sense) > 0,
    });

    if (ability === 'perun' || ability === 'whirlwind') {
      handleTotemPurgeChecks(ability === 'perun' ? 6.5 : 3.8);
    }

    vfx.triggerAbilityVfx(ability, heroState.x, heroState.y, heroState.z, heroState.yaw, impact.chainPoints);
    magicLight.color.setHex(
      ability === 'perun'
        ? 0x7ce6ff
        : ability === 'nav_ritual'
          ? 0xe8424a
          : ability === 'whirlwind'
            ? 0x9ce2ff
            : 0xf2b44c,
    );
    magicLight.position.set(heroState.x, heroState.y + 1.5, heroState.z);
    magicLightTimer = 0.55;

    for (const h of impact.hits) {
      const hitEnemy = enemyById.get(h.id);
      if (hitEnemy && recordBestiaryEncounter(bestiary, hitEnemy.kind)) bestiaryDirty = true;
      vfx.spawnBurst(
        h.x,
        groundHeightAt(h.x, h.z) + 0.95,
        h.z,
        12,
        ability === 'perun' ? 0x8be4ff : ability === 'nav_ritual' ? 0xe8424a : 0xf2b44c,
        4.6,
        1.0,
      );
      pushCallout(`${h.damage}!`, h.crit ? 'crit' : 'hit', h.x, groundHeightAt(h.x, h.z) + 1.95, h.z);
      events.emit('combat_hit', { x: h.x, z: h.z, damage: h.damage, blade: combat.blade, crit: h.crit, genus: h.genus });
    }
    if (impact.hits.length > 0) {
      combat.hitstopTimer = Math.max(combat.hitstopTimer, ability === 'perun' || ability === 'nav_ritual' ? 0.068 : 0.052);
      combat.trauma = Math.min(1, combat.trauma + (ability === 'perun' || ability === 'nav_ritual' ? 0.34 : 0.22));
      cameraCtrl.addShakeTrauma(ability === 'perun' || ability === 'nav_ritual' ? 0.36 : 0.24);
      cameraCtrl.addDirectionalImpulse(Math.sin(heroState.yaw), Math.cos(heroState.yaw), ability === 'lunge' ? 0.22 : 0.15);
    }
    if (impact.healedAmount > 0) {
      pushCallout(`+${impact.healedAmount} HP`, 'heal', heroState.x, heroState.y + 2.0, heroState.z);
    }

    handleEnemyKills(impact.kills);
    hudDirty = true;
    return true;
  };

  const performInteract = (): boolean => {
    const extNpc = livingWorld?.findNearbyNarrativeNpc(heroState.x, heroState.z, narrative.progress) ?? null;
    if (extNpc) {
      if (extNpc.id === 'barrow_bottom' && sense.barrowDuelStage < 3) {
        if (!enemies.some((e) => e.id === 'barrow_echo_guard')) {
          const guard = spawnBarrowEchoGuardian(activeSettings.difficulty, groundHeightAt);
          enemies.push(guard);
          syncEnemyVisualPool();
        }
        pushCallout(`CAST SIGNS (${sense.barrowDuelStage}/3)`, 'blocked', -85.5, groundHeightAt(-85.5, -108.8) + 2.2, -108.8);
        latestEchoWhisper = {
          title: activeSettings.language === 'ru' || activeSettings.language === 'uk' ? 'ЗАСЛОН ПЕЧИ' : 'INVERTED STOVE SEAL',
          line:
            activeSettings.language === 'ru' || activeSettings.language === 'uk'
              ? `Сталь бессильна против Первого Колобка! Сотвори ещё ${3 - sense.barrowDuelStage} Знак(а) [Q / 1–4] перед печью.`
              : `Steel cannot cut the First Kolobok! Cast ${3 - sense.barrowDuelStage} more Sign(s) [Q / 1–4] before the stove.`,
        };
        echoWhisperTimer = 5.5;
        sound.playHurt(true);
        emitHud();
        return true;
      }
      activeDialogue = narrative.startNpcDialogue(extNpc.id, activeSettings.language, combat.trophies, {
        resonanceStacks: sense.resonanceStacks,
        silver: combat.silver,
        tod: currentTod,
        day: Math.floor(dayCounter),
        barrowDuelStage: sense.barrowDuelStage,
        deck: activeFolkloreDeck,
      });
      notebookDirty = true;
      chronicleDirty = true;
      input.clear();
      input.setGameplayMouseEnabled(false);
      sound.playUiClick();
      events.emit('npc_talked', { npcId: extNpc.id });
      emitHud();
      return true;
    }
    const doughNearby = sense.doughClues.find(
      (dc) => !dc.found && distSqXZ(heroState.x, heroState.z, dc.x, dc.z) < 10.24,
    );
    if (doughNearby) {
      const dr = tryInspectDoughClue(sense, doughNearby.id);
      if (dr.newlyFound) {
        if (doughNearby.id === 'dough_barn') narrative.progress.doughVatFound = true;
        arcSet(notebook, 'kolobok', 'ripening', `${doughNearby.labelRu} (${dr.count}/${dr.total}).`, `${doughNearby.labelEn} (${dr.count}/${dr.total}).`);
        notebookAddClue(
          notebook,
          `clue_${doughNearby.id}`,
          doughNearby.labelRu,
          'Свежее ржаное тесто, замешанное на солёной крови.',
          3,
          'kolobok',
          'verified',
          Math.floor(dayCounter),
          doughNearby.labelEn,
          'Fresh rye dough kneaded with salted blood.',
        );
        notebookDirty = true;
        sound.playSense();
        vfx.spawnBurst(doughNearby.x, groundHeightAt(doughNearby.x, doughNearby.z) + 0.7, doughNearby.z, 14, 0xf2b44c, 3.6, 1.0);
        pushCallout(`DOUGH CLUE ${dr.count}/${dr.total}`, 'riposte', doughNearby.x, groundHeightAt(doughNearby.x, doughNearby.z) + 1.8, doughNearby.z);
        notebookToastTimer = 4.2;
        const prev = loadSave();
        writeSave({ ...prev, notebook, doughCluesFound: sense.doughClues.filter((d) => d.found).map((d) => d.id) });
        emitHud();
        return true;
      }
    }
    if (!sense.dollInspected && distSqXZ(heroState.x, heroState.z, VASILISA_DOLL_SPOT.x, VASILISA_DOLL_SPOT.z) < 6.76) {
      if (tryInspectVasilisaDoll(sense)) {
        arcSet(notebook, 'geese', 'ripening', 'Кукла Василисы у Зоряны поворачивает голову на северо-восток — к бору Яги.', 'Zoryana’s Vasilisa doll turns its head northeast toward Yaga’s forest.');
        notebookAddClue(notebook, 'clue_vasilisa_doll', 'Кукла Василисы', 'Деревянная кукла смотрит прямо в чащу, куда перины унесли брата.', 4, 'geese', 'verified', Math.floor(dayCounter), 'Vasilisa Doll', 'The carved doll stares straight toward the pine woods where the featherbeds flew.');
        notebookDirty = true;
        sound.playSense();
        pushCallout('DOLL POINTS NORTHEAST', 'riposte', VASILISA_DOLL_SPOT.x, groundHeightAt(VASILISA_DOLL_SPOT.x, VASILISA_DOLL_SPOT.z) + 1.5, VASILISA_DOLL_SPOT.z);
        notebookToastTimer = 4.5;
        const prev = loadSave();
        writeSave({ ...prev, notebook, dollInspected: true });
        emitHud();
        return true;
      }
    }
    if (!sense.dobrynyaWarned && distSqXZ(heroState.x, heroState.z, DOBRYNYA_MARKER_SPOT.x, DOBRYNYA_MARKER_SPOT.z) < 11.56) {
      if (tryInspectDobrynyaMarker(sense)) {
        notebookAddClue(notebook, 'clue_dobrynya_marker', 'Веха Добрыни на меже', 'Копьё с красной сургучной лентой: «Сталью порог Яги не отворяют».', 4, 'geese', 'verified', Math.floor(dayCounter), 'Dobrynya’s Border Cairn', 'A spear marked in red wax: “Steel never opens Yaga’s threshold.”');
        notebookDirty = true;
        sound.playSense();
        pushCallout('DOBRYNYA THRESHOLD OMEN', 'riposte', DOBRYNYA_MARKER_SPOT.x, groundHeightAt(DOBRYNYA_MARKER_SPOT.x, DOBRYNYA_MARKER_SPOT.z) + 1.9, DOBRYNYA_MARKER_SPOT.z);
        notebookToastTimer = 4.5;
        const prev = loadSave();
        writeSave({ ...prev, notebook, dobrynyaWarned: true });
        emitHud();
        return true;
      }
    }
    const leshySpot = leshyBossRef;
    nearby = findNearestInteractable(sense, heroState.x, heroState.z, leshySpot);
    if (!nearby) return false;
    if (nearby.kind === 'npc') {
      activeDialogue = narrative.startNpcDialogue(nearby.npcId, activeSettings.language, combat.trophies, {
        resonanceStacks: sense.resonanceStacks,
        silver: combat.silver,
        tod: currentTod,
        day: Math.floor(dayCounter),
        barrowDuelStage: sense.barrowDuelStage,
        deck: activeFolkloreDeck,
      });
      notebookDirty = true;
      input.clear();
      input.setGameplayMouseEnabled(false);
      sound.playUiClick();
      events.emit('npc_talked', { npcId: nearby.npcId });
      emitHud();
      return true;
    }
    if (nearby.kind === 'leshy_parley') {
      activeDialogue = narrative.startNpcDialogue('leshy', activeSettings.language, combat.trophies, {
        resonanceStacks: sense.resonanceStacks,
        silver: combat.silver,
        tod: currentTod,
        day: Math.floor(dayCounter),
        deck: activeFolkloreDeck,
      });
      notebookDirty = true;
      input.clear();
      input.setGameplayMouseEnabled(false);
      sound.playUiClick();
      events.emit('npc_talked', { npcId: 'leshy' });
      emitHud();
      return true;
    }
    if (nearby.kind === 'dam') {
      if (tryDrainDam(sense, combat)) {
        clearing?.setDrained(true);
        damVisual?.setDrained(true);
        chronicleDirty = true;
        motivationRelicVisual?.setState(sense.damDrained && sense.barrowRunesSolved && !sense.barrowRelicClaimed, sense.barrowRelicClaimed);
        sound.playTotemPurge();
        const dy = groundHeightAt(DAM_SPOT.x, DAM_SPOT.z);
        vfx.spawnBurst(DAM_SPOT.x, dy + 0.9, DAM_SPOT.z, 24, 0x62d9e8, 5.2, 1.25);
        pushCallout('DAM DRAINED +20', 'riposte', DAM_SPOT.x, dy + 2.0, DAM_SPOT.z);
        events.emit('dam_drained', { x: DAM_SPOT.x, z: DAM_SPOT.z });
        activeCutscene = startCutscene('CS04');
        events.emit('cutscene_started', { id: 'CS04' });
        maybeSpawnBarrowBoss();
      }
      emitHud();
      return true;
    }
    if (nearby.kind === 'barrow_rune') {
      const runeRes = tryActivateBarrowRune(sense, nearby.rune.id);
      for (let i = 0; i < sense.barrowRunes.length; i++) {
        barrowRuneVisuals[i]?.setLit(sense.barrowRunes[i].lit);
      }
      const ry = groundHeightAt(nearby.rune.x, nearby.rune.z);
      if (runeRes.ok) {
        sound.playSign('makosh');
        vfx.spawnBurst(nearby.rune.x, ry + 1.2, nearby.rune.z, 18, 0xf2d06b, 4.4, 1.1);
        pushCallout(
          runeRes.solved ? 'BARROW UNSEALED!' : `RUNE ${runeRes.order}/3`,
          runeRes.solved ? 'riposte' : 'crit',
          nearby.rune.x,
          ry + 2.2,
          nearby.rune.z,
        );
        events.emit('barrow_rune_lit', { id: nearby.rune.id, order: runeRes.order, solved: runeRes.solved, reset: runeRes.reset });
        if (runeRes.solved) {
          motivationRelicVisual?.setState(sense.damDrained && sense.barrowRunesSolved && !sense.barrowRelicClaimed, sense.barrowRelicClaimed);
          maybeSpawnBarrowBoss();
        }
      } else if (runeRes.reset) {
        sound.playHurt(true);
        vfx.spawnBurst(nearby.rune.x, ry + 1.0, nearby.rune.z, 12, 0xc9343a, 3.6, 0.9);
        pushCallout('1 → 2 → 3 RESET', 'blocked', nearby.rune.x, ry + 2.1, nearby.rune.z);
      }
      emitHud();
      return true;
    }
    if (nearby.kind === 'cursed_chest') {
      const chestRes = tryOpenCursedChest(sense, combat);
      const cy = groundHeightAt(CURSED_CHEST_SPOT.x, CURSED_CHEST_SPOT.z);
      if (chestRes.opened) {
        cursedChestVisual?.setState(true, true);
        sound.playSense();
        vfx.spawnBurst(CURSED_CHEST_SPOT.x, cy + 0.9, CURSED_CHEST_SPOT.z, 22, 0xf2d06b, 4.8, 1.2);
        pushCallout('+75 SILVER +2 HERBS', 'riposte', CURSED_CHEST_SPOT.x, cy + 1.9, CURSED_CHEST_SPOT.z);
      } else if (chestRes.locked) {
        sound.playHurt(true);
        pushCallout(`${sense.tracksInspected}/${sense.tracks.length} ECHOES`, 'blocked', CURSED_CHEST_SPOT.x, cy + 1.8, CURSED_CHEST_SPOT.z);
      }
      emitHud();
      return true;
    }
    if (nearby.kind === 'barrow_relic') {
      const relRes = tryClaimBarrowRelic(sense, combat, playerMotivation);
      if (relRes.claimed) {
        combat.trophies += relRes.trophyBonus;
        motivationRelicVisual?.setState(false, true);
        const relicFb = getMotivationFlashback(playerMotivation, 'relic_vision');
        if (
          recordFlashback(
            notebook,
            relicFb.id,
            relicFb.titleRu,
            relicFb.titleEn,
            relicFb.bodyRu,
            relicFb.bodyEn,
            Math.floor(dayCounter),
          )
        ) {
          notebookDirty = true;
          notebookToastTimer = 4.5;
        }
        sound.playSign('makosh');
        const rely = groundHeightAt(BARROW_RELIC_SPOT.x, BARROW_RELIC_SPOT.z);
        vfx.spawnBurst(BARROW_RELIC_SPOT.x, rely + 1.2, BARROW_RELIC_SPOT.z, 24, 0xf2d06b, 5.0, 1.2);
        pushCallout(
          playerMotivation === 'pay_debt'
            ? '+120 SILVER +1 TROPHY'
            : playerMotivation === 'find_sister'
              ? '+35 SHIELD -25 NAV'
              : 'NAV PURGED +20 MAX HP',
          'heal',
          BARROW_RELIC_SPOT.x,
          rely + 2.1,
          BARROW_RELIC_SPOT.z,
        );
        events.emit('motivation_relic_claimed', { motivation: playerMotivation, x: BARROW_RELIC_SPOT.x, z: BARROW_RELIC_SPOT.z });
      }
      emitHud();
      return true;
    }
    if (nearby.kind === 'brazier') {
      handleBrazierLightChecks(2.8);
      emitHud();
      return true;
    }
    if (nearby.kind === 'lore') {
      const ln = nearby.lore;
      const wasDiscovered = ln.discovered;
      ln.discovered = true;
      if (!wasDiscovered) loreDirty = true;
      const idx = sense.loreNotes.findIndex((n) => n.id === ln.id);
      if (idx >= 0) loreRigs[idx]?.setDiscovered(true);
      const locLore = getLocalizedLoreNote(ln.id, ln.titleEn, ln.titleRu, ln.bodyEn, ln.bodyRu, activeSettings.language);
      latestEchoWhisper = {
        title: locLore.title,
        line: locLore.body,
      };
      echoWhisperTimer = 6.2;
      sound.playSense();
      vfx.spawnBurst(ln.x, groundHeightAt(ln.x, ln.z) + 1.1, ln.z, 14, 0xf2b44c, 3.4, 1.0);
      if (!wasDiscovered) {
        combat.silver += 10;
        const prev = loadSave();
        writeSave({
          ...prev,
          motivation: playerMotivation,
          discoveredLoreIds: sense.loreNotes.filter((n) => n.discovered).map((n) => n.id),
        });
        events.emit('lore_discovered', { id: ln.id, x: ln.x, z: ln.z });
      }
      emitHud();
      return true;
    }
    if (nearby.kind === 'herb') {
      nearby.herb.gathered = true;
      combat.herbs++;
      vfx.spawnBurst(nearby.herb.x, groundHeightAt(nearby.herb.x, nearby.herb.z) + 0.3, nearby.herb.z, 12, 0x62d98e, 3.0, 0.9);
      sound.playSense();
      events.emit('herb_gathered', { kind: nearby.herb.kind, x: nearby.herb.x, z: nearby.herb.z });
      emitHud();
      return true;
    }
    if (nearby.kind === 'shrine') {
      sense.shrineCommuned = true;
      sense.shrineBuffTimer = 25;
      narrative.progress.shrineExamined = true;
      if (narrative.progress.stage === 'intro' || narrative.progress.stage === 'shrine') {
        narrative.progress.stage = 'boss';
      }
      vfx.spawnBurst(0, groundHeightAt(0, -7.5) + 1.8, -7.5, 22, 0xf2b44c, 4.5, 1.2);
      sound.playSign('makosh');
      if (!cs02Played) {
        cs02Played = true;
        pendingShrinePact = narrative.progress.spiritPact === 'none';
        activeCutscene = startCutscene('CS02');
        events.emit('cutscene_started', { id: 'CS02' });
      } else if (narrative.progress.spiritPact === 'none' || !notebook.flashbacksSeen.includes('shrine_vision')) {
        activeDialogue = narrative.startNpcDialogue('shrine', activeSettings.language, combat.trophies, {
          resonanceStacks: sense.resonanceStacks,
          silver: combat.silver,
          tod: currentTod,
          day: Math.floor(dayCounter),
          barrowDuelStage: sense.barrowDuelStage,
          deck: activeFolkloreDeck,
        });
        notebookDirty = true;
        chronicleDirty = true;
        input.clear();
        input.setGameplayMouseEnabled(false);
      }
      emitHud();
      return true;
    }
    if (nearby.kind === 'campfire') {
      combat.hp = combat.maxHp;
      combat.swallowCharges = Math.max(combat.swallowCharges, 3);
      heroState.stamina = helloTuning.maxStamina;
      sense.shrineBuffTimer = Math.max(sense.shrineBuffTimer, 30);
      sound.playSign('svarog');
      const cfY = groundHeightAt(NPC_SPOTS.campfire.x, NPC_SPOTS.campfire.z);
      vfx.spawnBurst(NPC_SPOTS.campfire.x, cfY + 0.6, NPC_SPOTS.campfire.z, 16, 0xf28c28, 3.2, 1.0);
      pushCallout('HEARTH FOCUS', 'heal', NPC_SPOTS.campfire.x, cfY + 1.8, NPC_SPOTS.campfire.z);
      latestEchoWhisper = getLocalizedCampfireChronicle(currentTod, activeSettings.language);
      echoWhisperTimer = 6.0;
      emitHud();
      return true;
    }
    if (nearby.kind === 'outer_rite') {
      const riteRes = tryActivateOuterRite(sense, combat, nearby.rite.id);
      if (riteRes.activated) {
        nestsAndVillage?.setOuterRitesState(sense.outerRites.filter((r) => r.completed).map((r) => r.id));
        const rty = groundHeightAt(nearby.rite.x, nearby.rite.z);
        const burstHex =
          nearby.rite.id === 'mill_sluice' ? 0x62d9e8 : nearby.rite.id === 'sunken_bell' ? 0xf2d06b : 0xf28c28;
        vfx.spawnBurst(nearby.rite.x, rty + 1.3, nearby.rite.z, 24, burstHex, 5.2, 1.25);
        sound.playTotemPurge();
        if (riteRes.allCompleted) {
          heroState.stamina = helloTuning.maxStamina;
        }
        const doneCount = riteRes.completedCount;
        pushCallout(
          riteRes.allCompleted
            ? `ALL RITES SEALED (+${riteRes.silverReward}S)`
            : `RITE ${doneCount}/3 (+${riteRes.silverReward}S)`,
          'riposte',
          nearby.rite.x,
          rty + 2.2,
          nearby.rite.z,
        );
        const isRuLike = activeSettings.language === 'ru' || activeSettings.language === 'uk';
        latestEchoWhisper = {
          title: isRuLike ? nearby.rite.titleRu : nearby.rite.titleEn,
          line: riteRes.allCompleted
            ? isRuLike
              ? 'Все три заставы Лихолесья очищены — сила древних духов укрепила клинок и кровь ведуна.'
              : 'All three Gloamwood frontier rites are sealed — ancient spirit wards bolster blade and vitality.'
            : isRuLike
              ? `Обряд завершён (+${riteRes.silverReward} серебра). Осталось застав: ${sense.outerRites.length - doneCount}.`
              : `Frontier rite sealed (+${riteRes.silverReward} silver). Remaining rites: ${sense.outerRites.length - doneCount}.`,
        };
        echoWhisperTimer = 5.6;
        const prev = loadSave();
        writeSave({
          ...prev,
          completedRites: sense.outerRites.filter((r) => r.completed).map((r) => r.id),
        });
      }
      emitHud();
      return true;
    }
    return false;
  };

  let rafId = 0;
  let cancelScheduledFrame: (() => void) | null = null;
  let lastNow = performance.now();
  let acc = 0;
  let elapsed = 0;
  let visualElapsed = 0;
  let hudTimer = 0;
  let hudDirty = false;
  let cs01Played = opts.initialMode === 'playing';
  const FIXED_STEP = 1 / 60;
  const useAfterDraw = isSoftwareGl || new URLSearchParams(window.location.search).get('pace') === '1';

  const scheduleNext = () => {
    if (disposed) return;
    if (useAfterDraw) {
      cancelScheduledFrame = afterDraw(renderer, tick);
    } else {
      rafId = window.requestAnimationFrame(tick);
      cancelScheduledFrame = () => window.cancelAnimationFrame(rafId);
    }
  };

  const telegraphSlotPool: { x: number; y: number; z: number; radius: number; progress: number }[] = Array.from(
    { length: 16 },
    () => ({ x: 0, y: 0, z: 0, radius: 1, progress: 0 }),
  );
  const staggerSlotPool: { x: number; y: number; z: number; radius: number }[] = Array.from(
    { length: 8 },
    () => ({ x: 0, y: 0, z: 0, radius: 1 }),
  );
  const trapSlotPool: { x: number; y: number; z: number; radius: number }[] = Array.from(
    { length: 8 },
    () => ({ x: 0, y: 0, z: 0, radius: 1 }),
  );
  const telegraphsScratch: { x: number; y: number; z: number; radius: number; progress: number }[] = [];
  const staggersScratch: { x: number; y: number; z: number; radius: number }[] = [];
  const trapsScratch: { x: number; y: number; z: number; radius: number }[] = [];
  let targetBaseFov = 50;
  let ambientThrottleFrame = 0;

  // Reusable zero-GC parameter structs for tick()
  const _lockedTargetPos = { x: 0, z: 0 };
  const _locoInput: HeroMoveInput = {
    forward: 0,
    right: 0,
    turnInput: 0,
    lockedTargetPos: null,
    cameraYaw: 0,
    steerWithCamera: false,
    faceCameraOnRightMouse: false,
    moveTowardDir: null,
    dashPressed: false,
    jumpPressed: false,
    jumpHeld: false,
    lungeSpeed: 0,
    lungeDirX: 0,
    lungeDirZ: 1,
  };
  const _heroUpdateOpts: Parameters<HeroVisualRig['update']>[0] = {
    x: 0,
    y: 0,
    z: 0,
    yaw: 0,
    gaitPhase: 0,
    isMoving: false,
    isDashing: false,
    moveSpeed: 0,
    walkSpeed: helloTuning.walkSpeed,
    isGrounded: true,
    vy: 0,
    waterDepth: 0,
    slopeDip: 0,
    squashY: 1,
    attackPhase: 'idle',
    attackProgress: 0.5,
    comboIndex: 0,
    attackHeavy: false,
    castingSign: null,
    activeAbility: null,
    abilityProgress: 0,
    hurtFlash: false,
    senseActive: false,
    lookYaw: 0,
    nearCampfire: false,
    isTalking: false,
    activeOil: 'none',
    tod: 'dawn',
    dt: 0.016,
  };
  const _npcUpdateOpts: Parameters<SimpleVisualActor['update']>[1] = {
    lookAtHeroYaw: undefined,
    isTalking: false,
    lodFar: false,
  };
  const _enemyExtraOpts: Parameters<SimpleVisualActor['update']>[1] = {
    hitFlash: false,
    windup: false,
    burning: false,
    stridePhase: 0,
    moveSpeed: 0,
    isTurningInPlace: false,
    lodFar: false,
  };
  const _enemyStepEvents = createEnemyStepEvents();
  const _zeroStick = { x: 0, y: 0 };
  const _vfxTargetPos = { x: 0, y: 0, z: 0, scale: 1, locked: false };
  const _vfxUpdateOpts: Parameters<VfxPool['update']>[0] = {
    dt: 0.016,
    elapsed: 0,
    heroX: 0,
    heroY: 0,
    heroZ: 0,
    heroYaw: 0,
    blade: 'steel',
    attackActive: false,
    attackHeavy: false,
    attackProgress: 0.5,
    comboIndex: 0,
    shieldActive: false,
    counterReady: false,
    targetPos: null,
    telegraphs: telegraphsScratch,
    staggers: staggersScratch,
    traps: trapsScratch,
  };
  const _atmoUpdateOpts: Parameters<ReturnType<typeof createAtmosphere>['update']>[1] = {
    skyZenith: TOD_MAP.dawn.skyZenith,
    skyHorizon: TOD_MAP.dawn.skyHorizon,
    cloudTint: TOD_MAP.dawn.cloudTint,
    sunGlow: TOD_MAP.dawn.sunGlow,
    keyDirection: TOD_MAP.dawn.keyPosition,
    rayColor: TOD_MAP.dawn.rayColor,
    rayOpacity: TOD_MAP.dawn.rayOpacity,
    moonVisible: TOD_MAP.dawn.moonVisible,
  };
  const _camApplyOpts: Parameters<CameraController['applyToCamera']>[0] = {
    camera,
    camPos,
    camLook,
    desiredPos: _camDesired,
    desiredLook: _lookTarget,
    isPresetActive: false,
    isSteeringOrFreeLook: false,
    trauma: 0,
    elapsed: 0,
    playing: false,
    dt: 0.016,
    baseFov: 50,
  };

  const tick = () => {
    if (disposed) return;
    const now = performance.now();
    const rawDt = Math.min((now - lastNow) / 1000, isSoftwareGl ? 0.25 : 0.1);
    lastNow = now;
    elapsed += rawDt;
    const visualTimeScale = currentMode === 'playing' && combat.hitstopTimer > 0 ? 0.06 : 1.0;
    const visualDt = rawDt * visualTimeScale;
    visualElapsed += visualDt;

    // Adaptive Dynamic Resolution Scaling (DRS) keeps frame pacing crisp under heavy GPU shaders
    if (!isSoftwareGl && activeGraphics !== 'low' && currentMode === 'playing') {
      drsFrames++;
      drsDtSum += rawDt;
      if (drsFrames >= 24) {
        const avgDt = drsDtSum / drsFrames;
        let nextDpr = currentDrsDpr;
        if (avgDt > 0.021 && currentDrsDpr > 0.7) {
          nextDpr = Math.max(0.7, Number((currentDrsDpr - 0.1).toFixed(2)));
        } else if (avgDt < 0.015 && currentDrsDpr < targetBaseDpr) {
          nextDpr = Math.min(targetBaseDpr, Number((currentDrsDpr + 0.05).toFixed(2)));
        }
        if (nextDpr !== currentDrsDpr) {
          currentDrsDpr = nextDpr;
          renderer.setPixelRatio(currentDrsDpr);
          composer?.setSize(activeContainer.clientWidth || window.innerWidth, activeContainer.clientHeight || window.innerHeight);
        }
        drsFrames = 0;
        drsDtSum = 0;
      }
    }

    input.pollGamepad(rawDt);
    sound.setPaused(currentMode !== 'playing');
    sound.tick(rawDt);

    if (input.consume('pause')) {
      if (activeCutscene) {
        const id = activeCutscene.id;
        activeCutscene = null;
        finishCutscene(id);
        emitHud();
      } else if (activeDialogue) {
        activeDialogue = null;
        input.setGameplayMouseEnabled(currentMode === 'playing');
        emitHud();
      } else if (currentMode === 'playing') {
        currentMode = 'paused';
        document.body.dataset.state = 'paused';
        input.clear();
        events.emit('state_changed', { mode: 'paused' });
        emitHud();
      } else if (currentMode === 'paused') {
        currentMode = 'playing';
        document.body.dataset.state = 'playing';
        events.emit('state_changed', { mode: 'playing' });
        emitHud();
      }
    }

    if (currentMode === 'playing' && activeCutscene) {
      if (input.consume('jump') || input.consume('dash') || input.consume('attack_light')) {
        const id = activeCutscene.id;
        activeCutscene = null;
        finishCutscene(id);
        emitHud();
      }
    }

    // WoW-style Camera Orbit, Wheel Zoom & Tab Target Lock
    if (calloutTimer > 0) {
      calloutTimer = Math.max(0, calloutTimer - rawDt);
      if (calloutTimer === 0) hudDirty = true;
    }
    if (echoWhisperTimer > 0) {
      echoWhisperTimer = Math.max(0, echoWhisperTimer - rawDt);
      if (echoWhisperTimer === 0) hudDirty = true;
    }
    if (wispWhisperCooldown > 0) {
      wispWhisperCooldown = Math.max(0, wispWhisperCooldown - rawDt);
    }
    if (magicLightTimer > 0) {
      magicLightTimer = Math.max(0, magicLightTimer - rawDt);
      magicLight.intensity = magicLightTimer * 9.0;
    } else {
      magicLight.intensity = 0;
    }

    if (notebookToastTimer > 0) {
      notebookToastTimer = Math.max(0, notebookToastTimer - rawDt);
      if (notebookToastTimer === 0) hudDirty = true;
    }

    const orb = input.consumeOrbitDelta();
    const pan = input.consumePanDelta();
    const wh = input.consumeWheelDelta();
    if (currentMode === 'playing' && input.consume('notebook')) {
      // Opens Tale Notebook WITHOUT pausing world simulation (Section 9)
      notebookOpen = !notebookOpen;
      sound.playUiClick();
      emitHud();
    }

    const wheelZoomedByControls = cameraCtrl.consumeControlsZoomChanged();
    if (currentMode === 'playing' && !activeDialogue && !activeCutscene && cameraCtrl.isControlsActive()) {
      if (
        currentPreset !== 'follow' &&
        (orb.dx !== 0 || orb.dy !== 0 || pan.dx !== 0 || pan.dy !== 0 || wh !== 0 || wheelZoomedByControls)
      ) {
        currentPreset = 'follow';
        hudDirty = true;
      }
      cameraCtrl.applyOrbitDelta(orb.dx, orb.dy);
      cameraCtrl.applyWheelDelta(wh);
      cameraCtrl.applyPanDelta(pan.dx, pan.dy);
      if (input.consume('camera_reset')) {
        currentPreset = 'follow';
        cameraCtrl.resetBehindHero(heroState.yaw);
        sound.playUiClick();
        hudDirty = true;
      }
      if (heroState.isMoving && !input.isCameraPanning()) {
        cameraCtrl.decayPan(rawDt, 5.5);
      }
      cameraCtrl.stepDamping(rawDt);
      if (input.consumeTargetLock()) {
        const nextTgt = pickNextTargetEnemy(enemies, heroState.x, heroState.z, lockedEnemyId, true);
        lockedEnemyId = nextTgt ? nextTgt.id : null;
        const tgtRig = lockedEnemyId ? enemyVisuals.get(lockedEnemyId)?.root ?? null : null;
        cameraCtrl.setTarget(tgtRig, lockedEnemyId);
        sound.playUiClick();
        hudDirty = true;
      }

      if (input.consume('sign_1')) {
        signs.selected = 'svarog';
        hudDirty = true;
      } else if (input.consume('sign_2')) {
        signs.selected = 'veles';
        hudDirty = true;
      } else if (input.consume('sign_3')) {
        signs.selected = 'makosh';
        hudDirty = true;
      } else if (input.consume('sign_4')) {
        signs.selected = 'mara';
        hudDirty = true;
      }

      if (input.consume('cycle_tod')) {
        const idx = TOD_ORDER.indexOf(currentTod);
        currentTod = TOD_ORDER[(idx + 1) % TOD_ORDER.length];
        dayCounter += 0.35;
        chronicleDirty = true;
        advanceEchoesAndChronicle(0.35, currentTod);
        applyTodImmediate(currentTod);
        events.emit('tod_changed', { tod: currentTod });
        emitHud();
      }

      if (input.consume('switch_blade')) {
        combat.blade = combat.blade === 'silver' ? 'steel' : 'silver';
        sound.playSwing(combat.blade, false);
        heroRig?.setBlade(combat.blade, combat.bladeTier, true, combat.activeOil);
        hudDirty = true;
      }

      if (input.consume('alchemy')) {
        if (tryDrinkSwallow(combat)) {
          sound.playSign('makosh');
          vfx.spawnBurst(heroState.x, heroState.y + 1.0, heroState.z, 12, 0x62d98e, 3.0, 0.9);
          pushCallout('+45', 'heal', heroState.x, heroState.y + 1.8, heroState.z);
          hudDirty = true;
        }
      }

      acc += rawDt;
      let simSubsteps = 0;
      while (acc >= FIXED_STEP && simSubsteps < 16) {
        simSubsteps++;
        // Hitstop pauses gameplay simulation briefly for crunchy impact weight
        if (combat.hitstopTimer > 0) {
          combat.hitstopTimer = Math.max(0, combat.hitstopTimer - FIXED_STEP);
          combat.trauma = Math.max(0, combat.trauma - FIXED_STEP * 1.1);
          acc -= FIXED_STEP;
          continue;
        }

        stepCombatTimers(combat, FIXED_STEP);
        stepSigns(signs, FIXED_STEP);
        stepAbilities(abilities, FIXED_STEP);
        stepSenseState(sense, FIXED_STEP);
        if (abilityLungeTimer > 0) {
          abilityLungeTimer = Math.max(0, abilityLungeTimer - FIXED_STEP);
        }

        if (input.consume('sense')) {
          if (!performInteract()) {
            const pulse = triggerVedunSensePulse(sense, heroState.x, heroState.z);
            const exposed = revealWeaknessesInRadius(enemies, heroState.x, heroState.z, 7.5);
            for (let ei = 0; ei < enemies.length; ei++) {
              const en = enemies[ei];
              if (en.hp > 0 && distSqXZ(en.x, en.z, heroState.x, heroState.z) <= 72.25) {
                if (recordBestiaryWeakness(bestiary, en.kind)) bestiaryDirty = true;
              }
            }
            vfx.triggerSense(heroState.x, heroState.y, heroState.z);
            sound.playSense();
            if (pulse.revealedTracks.length > 0) {
              const nearestEcho = pulse.revealedTracks[pulse.revealedTracks.length - 1];
              const locEcho = getLocalizedTrackEcho(
                nearestEcho.id,
                nearestEcho.echoTitleEn,
                nearestEcho.echoTitleRu,
                nearestEcho.echoEn,
                nearestEcho.echoRu,
                activeSettings.language,
              );
              latestEchoWhisper = {
                title: locEcho.title,
                line: locEcho.line,
              };
              echoWhisperTimer = 4.6;
            }
            if (checkEchoAssembly(sense, combat)) {
              cursedChestVisual?.setState(true, sense.cursedChestOpened);
              if (companionWisp) companionWisp.root.visible = true;
              vfx.spawnBurst(heroState.x, heroState.y + 1.3, heroState.z, 24, 0x38e89e, 5.2, 1.2);
              pushCallout('RESONANCE +1 · CHEST UNSEALED!', 'heal', heroState.x, heroState.y + 2.3, heroState.z);
            }
            if (exposed > 0) {
              pushCallout('WEAKNESS EXPOSED', 'riposte', heroState.x, heroState.y + 2.0, heroState.z);
              vfx.spawnBurst(heroState.x, heroState.y + 1.1, heroState.z, 14, 0xf2d06b, 4.5, 0.9);
            }
            events.emit('sense_pulsed', { x: heroState.x, z: heroState.z, discoveries: pulse.discoveries + exposed });
          }
          hudDirty = true;
        }

        if (input.consume('cast_sign')) {
          faceActiveTargetOrCamera(9.0);
          const castRes = tryCastSign(signs, combat, heroState.stamina, heroState.x, heroState.z);
          if (castRes.cast) {
            heroState.stamina -= castRes.staminaCost;
            sound.playSign(castRes.sign);
            vfx.triggerSignBurst(castRes.sign, heroState.x, heroState.y, heroState.z, heroState.yaw);
            magicLight.color.setHex(
              castRes.sign === 'svarog' ? 0xf28c28 : castRes.sign === 'veles' ? 0x72e2f8 : castRes.sign === 'makosh' ? 0xf2d06b : 0xb852e8,
            );
            magicLight.position.set(heroState.x, heroState.y + 1.6, heroState.z);
            magicLightTimer = 0.55;
            events.emit('sign_cast', { sign: castRes.sign, x: heroState.x, z: heroState.z });
            const mult = getSignPowerMultiplier(combat.navMark, sense.shrineBuffTimer, sense.resonanceStacks);
            const signImpacts = resolveSignImpactOnEnemies(
              enemies,
              castRes.sign,
              heroState.x,
              heroState.z,
              heroState.yaw,
              mult,
              countActiveTotems(sense) > 0,
            );
            if (castRes.sign === 'svarog' || castRes.sign === 'veles') {
              handleTotemPurgeChecks(castRes.sign === 'svarog' ? 4.2 : 3.8);
            }
            if (castRes.sign === 'svarog') {
              handleBrazierLightChecks(3.8);
            }
            for (const h of signImpacts.hits) {
              const hitEnemy = enemyById.get(h.id);
              if (hitEnemy && recordBestiaryEncounter(bestiary, hitEnemy.kind)) bestiaryDirty = true;
              vfx.spawnBurst(h.x, groundHeightAt(h.x, h.z) + 0.9, h.z, 12, castRes.sign === 'svarog' ? 0xf28c28 : 0x72e2f8, 4.4, 1.0);
              pushCallout(`${h.damage}`, h.crit ? 'crit' : 'hit', h.x, groundHeightAt(h.x, h.z) + 1.9, h.z);
              events.emit('combat_hit', { x: h.x, z: h.z, damage: h.damage, blade: combat.blade, crit: h.crit, genus: h.genus });
            }
            if (signImpacts.hits.length > 0) {
              combat.hitstopTimer = Math.max(combat.hitstopTimer, 0.055);
              combat.trauma = Math.min(1, combat.trauma + 0.24);
              cameraCtrl.addShakeTrauma(0.26);
              cameraCtrl.addDirectionalImpulse(Math.sin(heroState.yaw), Math.cos(heroState.yaw), 0.14);
            }
            // Active Zbruch Shrine combat resonance & micro-ward if casting near the idol
            if (distSqXZ(heroState.x, heroState.z, 0, -7.5) < 31.36) {
              sense.shrineBuffTimer = Math.max(sense.shrineBuffTimer, 18);
              combat.shieldHp = Math.max(combat.shieldHp, 15);
              combat.shieldTimer = Math.max(combat.shieldTimer, 8);
              heroState.stamina = Math.min(helloTuning.maxStamina, heroState.stamina + 20);
              vfx.spawnBurst(0, groundHeightAt(0, -7.5) + 1.4, -7.5, 16, 0xf2b44c, 4.8, 1.1);
            }
            // Act III: Barrow Bottom Inverted Stove Sign-Duel (3 Signs shatter stove immunity)
            if (distSqXZ(heroState.x, heroState.z, -85.5, -108.8) < 196 && sense.barrowDuelStage < 3) {
              const duelRes = advanceBarrowSignDuel(sense);
              const gy = groundHeightAt(-85.5, -108.8);
              vfx.spawnBurst(-85.5, gy + 1.6, -108.8, 22, duelRes.completedNow ? 0xf2d06b : 0x7ce6ff, 5.4, 1.2);
              pushCallout(
                duelRes.completedNow ? 'STOVE SEAL BROKEN!' : `SIGN SEAL ${duelRes.stage}/3`,
                duelRes.completedNow ? 'riposte' : 'crit',
                -85.5,
                gy + 2.3,
                -108.8,
              );
              if (duelRes.completedNow) {
                const echoGuard = enemyById.get('barrow_echo_guard');
                if (echoGuard) {
                  echoGuard.immuneToMelee = false;
                  echoGuard.vulnerableTimer = 4.5;
                }
                arcSet(notebook, 'own_story', 'ripening', 'Печать Перевёрнутой печи разбита Знаками — Первый Колобок ждёт выбора.', 'The Inverted Stove seal was shattered by Signs — The First Kolobok awaits your choice.');
                notebookDirty = true;
              }
              const prev = loadSave();
              writeSave({ ...prev, barrowDuelStage: sense.barrowDuelStage, notebook });
            }
            // Blood Mark of Nav escalation: Night Stalker ambush at >= 75% Nav Mark
            if (currentTod === 'night' && combat.navMark >= 75) {
              if (spawnNightStalker(enemies, heroState.x, heroState.z, activeSettings.difficulty, groundHeightAt)) {
                syncEnemyVisualPool();
                pushCallout('NAV STALKER!', 'riposte', heroState.x, heroState.y + 2.2, heroState.z);
              }
            }
            handleEnemyKills(signImpacts.kills);
            hudDirty = true;
          }
        }

        if (input.consume('ability_whirl')) {
          executeAbility('whirlwind');
        } else if (input.consume('ability_lunge')) {
          executeAbility('lunge');
        } else if (input.consume('spell_perun')) {
          executeAbility('perun');
        } else if (input.consume('spell_nav')) {
          executeAbility('nav_ritual');
        }

        const wantHeavy = input.consume('attack_heavy');
        const wantLight = input.consume('attack_light');
        if (wantHeavy || wantLight) {
          // Align swing cleanly to camera facing when steering with RMB or toward active target without jerking camera
          faceActiveTargetOrCamera(4.8);
          const resAtk = tryStartAttack(combat, wantHeavy, heroState.stamina);
          if (resAtk.started) {
            heroState.stamina -= resAtk.staminaSpent;
            heroRig?.setBlade(combat.blade, combat.bladeTier, true, combat.activeOil);
            sound.playSwing(combat.blade, wantHeavy);
            events.emit('combat_swing', { blade: combat.blade, combo: combat.comboIndex, heavy: wantHeavy });
            hudDirty = true;
          }
        }

        // Virtual thumbstick + Keyboard WASD movement (Mouse_2 strict WoW LMB/RMB + Cursor run + Target Lock)
        const controlsActive = cameraCtrl.isControlsActive();
        const stick = controlsActive ? input.getVirtualStick() : _zeroStick;
        const dualForward = controlsActive && input.isDualMouseForward();
        const steerWithCamera = controlsActive && (input.isCameraSteering() || dualForward);
        const lockedCand = lockedEnemyId ? enemyById.get(lockedEnemyId) : undefined;
        const lockedEnemyObj = lockedCand && lockedCand.hp > 0 ? lockedCand : null;
        if (lockedEnemyId && !lockedEnemyObj) {
          lockedEnemyId = null;
          cameraCtrl.setTarget(null, null);
          hudDirty = true;
        }
        let lockedTargetPos: { x: number; z: number } | null = null;
        if (lockedEnemyObj) {
          _lockedTargetPos.x = lockedEnemyObj.x;
          _lockedTargetPos.z = lockedEnemyObj.z;
          lockedTargetPos = _lockedTargetPos;
        } else {
          const customTargetObj = cameraCtrl.getTargetObject();
          if (customTargetObj) {
            customTargetObj.getWorldPosition(_tmpTargetWorldPos);
            _lockedTargetPos.x = _tmpTargetWorldPos.x;
            _lockedTargetPos.z = _tmpTargetWorldPos.z;
            lockedTargetPos = _lockedTargetPos;
          }
        }

        const kForward = !controlsActive
          ? 0
          : dualForward
            ? 1
            : (input.isHeld('move_forward') ? 1 : 0) - (input.isHeld('move_back') ? 1 : 0);
        const kRawLR = !controlsActive
          ? 0
          : (input.isHeld('move_right') ? 1 : 0) - (input.isHeld('move_left') ? 1 : 0);
        // Strict Mouse_2 rule: A/D WITHOUT RMB and WITHOUT locked target turns hero on Y axis;
        // A/D WITH RMB or active locked target strafes sideways cleanly along rightVector!
        const adShouldTurn = !steerWithCamera && !lockedTargetPos && Math.abs(stick.x) < 0.05;
        const turnInput = adShouldTurn ? -kRawLR : 0;
        const right = adShouldTurn
          ? Math.max(-1, Math.min(1, stick.x))
          : Math.max(-1, Math.min(1, kRawLR + stick.x));
        const forward = Math.max(-1, Math.min(1, kForward - stick.y));
        const dashPressed = controlsActive && input.consume('dash');
        const jumpPressed = controlsActive && input.consume('jump');
        const jumpHeld = controlsActive && input.isHeld('jump');

        if ((forward !== 0 || right !== 0 || turnInput !== 0 || dashPressed || jumpPressed || dualForward) && currentPreset !== 'follow') {
          currentPreset = 'follow';
          currentStance = 'idle';
          heroRig?.setStance('idle');
        }

        prevHeroX = heroState.x;
        prevHeroY = heroState.y;
        prevHeroZ = heroState.z;
        prevHeroYaw = heroState.yaw;

        // LMB+RMB dual hold runs strictly forward along camera XZ vector (y = 0) while mouse steers
        const camFwdXZ = cameraCtrl.getForwardXZ(_camForwardScratch);
        const effectiveCamYaw = Math.atan2(camFwdXZ.x, camFwdXZ.z);
        // Standalone LMB attack tap when standing still must NOT slide the hero forward
        const hasMoveIntent = forward !== 0 || right !== 0;
        const effectiveLungeSpeed =
          abilityLungeTimer > 0 ? 14.0 : hasMoveIntent ? combat.lungeSpeed : 0;

        _locoInput.forward = forward;
        _locoInput.right = right;
        _locoInput.turnInput = turnInput;
        _locoInput.lockedTargetPos = lockedTargetPos;
        _locoInput.cameraYaw = effectiveCamYaw;
        _locoInput.steerWithCamera = steerWithCamera;
        _locoInput.faceCameraOnRightMouse = controlsActive && input.isRightMouseDown() && !lockedTargetPos;
        _locoInput.moveTowardDir = null;
        _locoInput.dashPressed = dashPressed;
        _locoInput.jumpPressed = jumpPressed;
        _locoInput.jumpHeld = jumpHeld;
        _locoInput.lungeSpeed = effectiveLungeSpeed;
        _locoInput.lungeDirX = Math.sin(heroState.yaw);
        _locoInput.lungeDirZ = Math.cos(heroState.yaw);
        const res = stepHeroLocomotion(
          heroState,
          _locoInput,
          FIXED_STEP,
          helloTuning,
          groundHeightAt,
          worldObstacles,
        );

        if (res.jumped) {
          sound.playJump();
          vfx.spawnBurst(heroState.x, heroState.groundY, heroState.z, 6, 0x9aa69e, 2.4, 0.7);
          events.emit('hero_jumped', { x: heroState.x, z: heroState.z });
          if (detectPerfectEvade(enemies, heroState.x, heroState.z)) {
            combat.counterBuffTimer = 2.0;
            combat.invulnTimer = Math.max(combat.invulnTimer, 0.35);
            heroState.stamina = Math.min(helloTuning.maxStamina, heroState.stamina + 20);
            reduceCooldownsOnRiposte(abilities, signs, combat, 1.2);
            vfx.triggerRiposteFlash(heroState.x, heroState.y, heroState.z);
            applyParryShockwave(4.6, 18);
            hudDirty = true;
          }
        }
        if (res.landed) {
          sound.playLand(res.impactSpeed);
          if (res.impactSpeed > 4.5) {
            combat.trauma = Math.min(1, combat.trauma + Math.min(0.14, res.impactSpeed * 0.012));
          }
          const landedInWater = isWaterAt(heroState.x, heroState.z, sense.damDrained ? -0.56 : WATER_LEVEL);
          if (landedInWater) {
            vfx.spawnWaterRipple(heroState.x, heroState.groundY, heroState.z, 1.35);
          }
          vfx.spawnBurst(heroState.x, heroState.groundY, heroState.z, 10, landedInWater ? 0x8bb0bd : 0x5c5344, 3.2, 0.85);
          events.emit('hero_landed', { x: heroState.x, z: heroState.z, impactSpeed: res.impactSpeed });
        }
        if (res.dashed) {
          combat.invulnTimer = Math.max(combat.invulnTimer, 0.3);
          sound.playDash();
          vfx.spawnBurst(heroState.x, heroState.y + 0.4, heroState.z, 9, 0xa8c8d8, 3.6, 0.8);
          events.emit('hero_dashed', { x: heroState.x, z: heroState.z });
          if (detectPerfectEvade(enemies, heroState.x, heroState.z)) {
            combat.counterBuffTimer = 2.0;
            combat.invulnTimer = Math.max(combat.invulnTimer, 0.4);
            heroState.stamina = Math.min(helloTuning.maxStamina, heroState.stamina + 22);
            reduceCooldownsOnRiposte(abilities, signs, combat, 1.2);
            sound.playSense();
            vfx.triggerRiposteFlash(heroState.x, heroState.y, heroState.z);
            applyParryShockwave(4.6, 18);
            hudDirty = true;
          }
        }
        if (res.moved > 0.001) {
          footstepAcc += res.moved;
          if (heroState.isGrounded && footstepAcc >= 1.55) {
            footstepAcc = 0;
            const inWater = isWaterAt(heroState.x, heroState.z, sense.damDrained ? -0.56 : WATER_LEVEL);
            const surface = inWater ? 'water' : isWoodSurfaceAt(heroState.x, heroState.z) ? 'wood' : 'earth';
            sound.playFootstep(surface);
            if (inWater) {
              vfx.spawnWaterRipple(heroState.x, heroState.groundY, heroState.z, 0.88);
              vfx.spawnBurst(heroState.x, heroState.groundY + 0.08, heroState.z, 4, 0x9ac4cc, 2.2, 0.55);
            } else if (heroState.isDashing || heroState.vx * heroState.vx + heroState.vz * heroState.vz > 25) {
              vfx.spawnBurst(heroState.x, heroState.groundY + 0.05, heroState.z, 3, surface === 'wood' ? 0x6c5942 : 0x524c3f, 1.6, 0.45);
            }
          }
          events.emit('hero_moved', { distance: heroState.totalDistance });
        }

        // Melee active hit window
        if (combat.attackPhase === 'active') {
          const spec = getActiveAttackSpec(combat);
          const hadCounter = combat.counterBuffTimer > 0;
          const melee = resolveHeroMeleeHits(
            enemies,
            heroState.x,
            heroState.z,
            heroState.yaw,
            combat,
            spec.reach,
            spec.damage,
            combat.attackHeavy,
            countActiveTotems(sense) > 0,
          );
          if (combat.attackHeavy) {
            handleTotemPurgeChecks(3.4);
          }
          for (const h of melee.hits) {
            const hitEnemy = enemyById.get(h.id);
            if (hitEnemy && recordBestiaryEncounter(bestiary, hitEnemy.kind)) bestiaryDirty = true;
            if (h.blocked) {
              sound.playHurt(true);
              vfx.spawnBurst(h.x, groundHeightAt(h.x, h.z) + 1.0, h.z, 10, h.immuneMelee ? 0x72e2f8 : 0xffe49e, 4.5, 0.8);
              pushCallout(
                h.immuneMelee ? 'IMMUNE · USE SIGNS' : 'BLOCKED [F]',
                'blocked',
                h.x,
                groundHeightAt(h.x, h.z) + 1.9,
                h.z,
              );
            } else {
              sound.playHit(combat.blade, h.crit || Boolean(h.guardBroken));
              if (hadCounter || h.crit) {
                heroState.stamina = Math.min(helloTuning.maxStamina, heroState.stamina + (hadCounter ? 8 : 4));
              }
              if (hadCounter) {
                combat.hp = Math.min(combat.maxHp, combat.hp + 4);
                vfx.spawnBurst(h.x, groundHeightAt(h.x, h.z) + 1.15, h.z, 8, 0xfff0b8, 6.2, 0.9);
                cameraCtrl.addFovPunch(2.6);
              } else if (combat.attackHeavy || h.finisher || h.guardBroken) {
                cameraCtrl.addFovPunch(2.1);
              }
              if (h.guardBroken) {
                vfx.spawnBurst(h.x, groundHeightAt(h.x, h.z) + 1.2, h.z, 18, 0xf2d06b, 6.0, 1.15);
              }
              combat.hitstopTimer = Math.max(combat.hitstopTimer, hadCounter ? 0.088 : h.guardBroken ? 0.082 : h.finisher ? 0.075 : Math.max(0.052, spec.hitstop));
              const hitTrauma = spec.trauma + (hadCounter ? 0.24 : h.guardBroken || h.finisher ? 0.16 : 0.05);
              combat.trauma = Math.min(1, combat.trauma + hitTrauma);
              cameraCtrl.addShakeTrauma(hitTrauma);
              cameraCtrl.addDirectionalImpulse(
                h.x - heroState.x,
                h.z - heroState.z,
                hadCounter ? 0.24 : h.guardBroken || h.finisher || combat.attackHeavy ? 0.19 : 0.11,
              );
              vfx.spawnBurst(
                h.x,
                groundHeightAt(h.x, h.z) + 1.0,
                h.z,
                h.crit || h.finisher || h.guardBroken ? 18 : 11,
                hadCounter || h.guardBroken ? 0xf2d06b : h.finisher ? 0xf28c28 : combat.blade === 'silver' ? 0x9ce2ff : 0xc9343a,
                5.2,
                1.0,
              );
              magicLight.color.setHex(hadCounter || h.guardBroken ? 0xf2d06b : combat.blade === 'silver' ? 0x82d6ff : 0xf28c28);
              magicLight.position.set(h.x, groundHeightAt(h.x, h.z) + 1.3, h.z);
              magicLightTimer = 0.24;
              pushCallout(
                h.guardBroken
                  ? `GUARD BROKEN! ${h.damage}`
                  : hadCounter
                    ? `RIPOSTE ${h.damage}!`
                    : h.finisher
                      ? `FINISHER ${h.damage}!`
                      : h.crit
                        ? `CRIT ${h.damage}!`
                        : `${h.damage}`,
                h.guardBroken || hadCounter ? 'riposte' : h.crit || h.finisher ? 'crit' : 'hit',
                h.x,
                groundHeightAt(h.x, h.z) + 1.9,
                h.z,
              );
              events.emit('combat_hit', { x: h.x, z: h.z, damage: h.damage, blade: combat.blade, crit: h.crit, genus: h.genus });
            }
            hudDirty = true;
          }
          handleEnemyKills(melee.kills);
        }

        // Step enemy AI & resolve enemy attacks on hero
        const enemyEvents = stepEnemies(
          enemies,
          heroState.x,
          heroState.y,
          heroState.z,
          activeSettings.difficulty,
          FIXED_STEP,
          groundHeightAt,
          combat,
          signs,
          sense.shrineBuffTimer,
          helloTuning.arenaRadius,
          narrative.progress.stage === 'endless',
          _enemyStepEvents,
        );
        if (enemyEvents.bossPhase2Triggered) {
          const bp = enemyEvents.bossPhase2Triggered;
          spawnPhase2Minions(enemies, bp.x, bp.z, activeSettings.difficulty, groundHeightAt);
          syncEnemyVisualPool();
          combat.trauma = Math.min(1, combat.trauma + 0.55);
          sound.playTelegraph();
          vfx.spawnBurst(bp.x, groundHeightAt(bp.x, bp.z) + 1.2, bp.z, 26, 0x9834c8, 6.2, 1.3);
          hudDirty = true;
        }
        for (const tg of enemyEvents.telegraphed) {
          sound.playTelegraph();
          events.emit('enemy_telegraph', tg);
        }
        for (const hit of enemyEvents.hitsOnHero) {
          const dmgRes = applyDamageToHero(combat, hit.damage);
          if (dmgRes.shieldAbsorbed || dmgRes.appliedDamage > 0) {
            sound.playHurt(dmgRes.shieldAbsorbed);
            vfx.spawnBurst(heroState.x, heroState.y + 1.0, heroState.z, dmgRes.shieldAbsorbed ? 14 : 16, dmgRes.shieldAbsorbed ? 0xf2b44c : 0xc9343a, 4.8, 1.1);
            if (dmgRes.shieldAbsorbed) {
              applyParryShockwave(4.6, 16);
              cameraCtrl.addShakeTrauma(0.22);
            } else if (dmgRes.appliedDamage > 0) {
              cameraCtrl.addShakeTrauma(0.28);
              cameraCtrl.addDirectionalImpulse(heroState.x - hit.x, heroState.z - hit.z, 0.18);
            }
            events.emit('hero_hurt', { amount: dmgRes.appliedDamage, blocked: dmgRes.shieldAbsorbed });
            hudDirty = true;
            if (dmgRes.dead) {
              currentMode = 'gameover';
              outcome = 'defeat';
              document.body.dataset.state = 'gameover';
              input.clear();
              events.emit('state_changed', { mode: 'gameover' });
              emitHud();
              break;
            }
          }
        }
        handleEnemyKills(enemyEvents.killed);

        const prevNearbyKind = nearby?.kind ?? '';
        const prevExtNpcId = nearbyExtendedNpc?.id ?? '';
        nearby = findNearestInteractable(sense, heroState.x, heroState.z, leshyBossRef);
        nearbyExtendedNpc = livingWorld?.findNearbyNarrativeNpc(heroState.x, heroState.z, narrative.progress) ?? null;
        if ((nearby?.kind ?? '') !== prevNearbyKind || (nearbyExtendedNpc?.id ?? '') !== prevExtNpcId) {
          hudDirty = true;
        }

        // Check active procedural contract traces / route spots / real lair beast encounters
        for (let di = 0; di < sense.doughClues.length; di++) {
          const dc = sense.doughClues[di];
          if (!dc.found && distSqXZ(heroState.x, heroState.z, dc.x, dc.z) < 4.84) {
            const dr = tryInspectDoughClue(sense, dc.id);
            if (dr.newlyFound) {
              if (dc.id === 'dough_barn') narrative.progress.doughVatFound = true;
              arcSet(notebook, 'kolobok', 'ripening', `${dc.labelRu} (${dr.count}/${dr.total}).`, `${dc.labelEn} (${dr.count}/${dr.total}).`);
              notebookAddClue(
                notebook,
                `clue_${dc.id}`,
                dc.labelRu,
                'В тесте видна тёмная капля — оберег замешан на живой крови.',
                4,
                'kolobok',
                'verified',
                Math.floor(dayCounter),
                dc.labelEn,
                'A dark drop glistens in the rye dough — a living blood-ward.',
              );
              notebookDirty = true;
              notebookToastTimer = 4.5;
              pushCallout(`DOUGH CLUE ${dr.count}/${dr.total}`, 'riposte', dc.x, groundHeightAt(dc.x, dc.z) + 1.8, dc.z);
              hudDirty = true;
            }
          }
        }
        for (let ci = 0; ci < contractsBoard.length; ci++) {
          const ct = contractsBoard[ci];
          if (ct.status !== 'active' && ct.status !== 'mutated') continue;
          if (!ct.traceFound && distSqXZ(heroState.x, heroState.z, ct.traceX, ct.traceZ) < 12.25) {
            ct.traceFound = true;
            contractsDirty = true;
            notebookAddClue(
              notebook,
              `clue_${ct.id}`,
              ct.titleRu,
              ct.fragmentRu,
              3,
              undefined,
              'halftruth',
              Math.floor(dayCounter),
              ct.titleEn,
              ct.fragmentEn,
            );
            notebookDirty = true;
            notebookToastTimer = 4.5;
            pushCallout('CONTRACT TRAIL FOUND', 'riposte', ct.traceX, groundHeightAt(ct.traceX, ct.traceZ) + 1.8, ct.traceZ);
            hudDirty = true;
          }
          for (const rp of ct.routePoints) {
            if (!rp.visited && distSqXZ(heroState.x, heroState.z, rp.x, rp.z) < 20.25) {
              rp.visited = true;
              contractsDirty = true;
              pushCallout('ROUTE MARKER', 'crit', rp.x, groundHeightAt(rp.x, rp.z) + 1.6, rp.z);
              hudDirty = true;
            }
          }
          if (
            ct.traceFound &&
            !spawnedContractIds.has(ct.id) &&
            distSqXZ(heroState.x, heroState.z, ct.lairX, ct.lairZ) < 272.25
          ) {
            spawnedContractIds.add(ct.id);
            const spawned = spawnContractLairBeasts(ct, activeSettings.difficulty, groundHeightAt);
            enemies.push(...spawned);
            syncEnemyVisualPool();
            sound.playTelegraph();
            pushCallout(
              activeSettings.language === 'ru' || activeSettings.language === 'uk' ? ct.beastNameRu.toUpperCase() : ct.beastNameEn.toUpperCase(),
              'crit',
              ct.lairX,
              groundHeightAt(ct.lairX, ct.lairZ) + 2.2,
              ct.lairZ,
            );
            hudDirty = true;
          }
        }

        // Advance day clock & Echo queue + multi-day chronicle escalation + 30s Runtime [density] Validator
        const prevDayInt = Math.floor(dayCounter);
        dayCounter += FIXED_STEP / 180; // ~3 min per day phase progression
        if (Math.floor(dayCounter) !== prevDayInt) {
          chronicleDirty = true;
        }
        advanceEchoesAndChronicle(FIXED_STEP / 180, currentTod);
        const curChronicle = getWorldChronicle();
        if (curChronicle.yagaHearthWard && distSqXZ(heroState.x, heroState.z, 0, 0) < 225) {
          combat.hp = Math.min(combat.maxHp, combat.hp + FIXED_STEP * 1.4);
          combat.navMark = Math.max(0, combat.navMark - FIXED_STEP * 1.0);
        }
        if (
          currentTod === 'night' &&
          curChronicle.nightSwarmTier >= 2 &&
          heroState.isMoving &&
          distSqXZ(heroState.x, heroState.z, 0, 0) > 360 &&
          Math.floor(dayCounter) !== nightAmbushDay
        ) {
          nightAmbushDay = Math.floor(dayCounter);
          if (spawnNightStalker(enemies, heroState.x, heroState.z, activeSettings.difficulty, groundHeightAt)) {
            syncEnemyVisualPool();
            pushCallout('NIGHT SWARM!', 'riposte', heroState.x, heroState.y + 2.2, heroState.z);
          }
        }
        if (heroState.isMoving) {
          walkSeconds += FIXED_STEP;
          if (livingWorld?.hasVisibleLivingActor(heroState.x, heroState.z)) {
            lastLivingSightingWalkSec = walkSeconds;
          }
          if (densityValidator.shouldCheck(walkSeconds)) {
            for (let ai = 0; ai < WORLD_ANCHORS.length; ai++) {
              anchorDistancesScratch[ai] = Math.hypot(
                heroState.x - WORLD_ANCHORS[ai].x,
                heroState.z - WORLD_ANCHORS[ai].z,
              );
            }
            const dCheck = densityValidator.evaluate({
              walkSeconds,
              heroX: heroState.x,
              heroZ: heroState.z,
              lastLivingSightingWalkSec,
              nests: worldNests,
              nearbyAnchorDistances: anchorDistancesScratch,
              dominantFloraRatio: clearing?.getLocalDominantFloraRatio(heroState.x, heroState.z) ?? 0,
            });
            if (dCheck.checked) {
            for (const w of dCheck.warnings) console.info(w);
            if (dCheck.needLivingSpawn) {
              livingWorld?.spawnEmergencyFlock(heroState.x, heroState.z);
              lastLivingSightingWalkSec = walkSeconds;
            }
            if (dCheck.needFloraDiversity) {
              clearing?.injectDiversityCluster(heroState.x, heroState.z);
            }
            if (dCheck.needPoiSpawn) {
              const ang = Math.atan2(heroState.z, heroState.x) + 0.55;
              const dynX = Math.round(Math.max(-200, Math.min(200, heroState.x + Math.cos(ang) * 28)) * 10) / 10;
              const dynZ = Math.round(Math.max(-200, Math.min(200, heroState.z + Math.sin(ang) * 28)) * 10) / 10;
              const dynNest: WorldNest = {
                id: `dyn_nest_${worldNests.length}`,
                template: 'stake_shrine',
                x: dynX,
                z: dynZ,
                yaw: ang,
                biome: 'dense_forest',
                hostType: 'npc',
                hostVariant: 'wanderer',
                radius: 5.5,
                discovered: false,
                harvested: false,
              };
              worldNests.push(dynNest);
              worldObstacles.push(...buildNestObstacles(dynNest));
              nestsAndVillage?.insertDynamicNest(dynNest);
              pushCallout('NEW NEST ON HORIZON', 'riposte', dynX, groundHeightAt(dynX, dynZ) + 2.0, dynZ);
            }
            }
          }
        }
        acc -= FIXED_STEP;
      }
      if (simSubsteps >= 16) acc = 0;
    }

    if (combat.hitstopTimer <= 0) {
      input.tick(rawDt);
    }

    // Update environmental Foley audio context (campfire crackle vs forest wind)
    const nearCampfire =
      distSqXZ(heroState.x, heroState.z, NPC_SPOTS.campfire.x, NPC_SPOTS.campfire.z) < 17.64;
    sound.setAmbientContext(currentTod, currentMode === 'playing' && nearCampfire);

    // Compute subtle Look-At Head IK yaw toward nearest NPC / Shrine / Focused Enemy
    const lockedFocusCand = lockedEnemyId ? enemyById.get(lockedEnemyId) : undefined;
    const focusedEnemy =
      (lockedFocusCand && lockedFocusCand.hp > 0 ? lockedFocusCand : null) ??
      pickNextTargetEnemy(enemies, heroState.x, heroState.z, null, false);
    if (lockedEnemyId && (!focusedEnemy || focusedEnemy.id !== lockedEnemyId)) {
      lockedEnemyId = null;
      cameraCtrl.setTarget(null, null);
    }

    let lookTargetX: number | null = null;
    let lookTargetZ: number | null = null;
    const distZorSq = distSqXZ(NPC_SPOTS.zoryana.x, NPC_SPOTS.zoryana.z, heroState.x, heroState.z);
    const distMirSq = distSqXZ(NPC_SPOTS.miroslav.x, NPC_SPOTS.miroslav.z, heroState.x, heroState.z);
    if (distZorSq < 30.25 && distZorSq <= distMirSq) {
      lookTargetX = NPC_SPOTS.zoryana.x;
      lookTargetZ = NPC_SPOTS.zoryana.z;
    } else if (distMirSq < 30.25) {
      lookTargetX = NPC_SPOTS.miroslav.x;
      lookTargetZ = NPC_SPOTS.miroslav.z;
    } else if (focusedEnemy && distSqXZ(focusedEnemy.x, focusedEnemy.z, heroState.x, heroState.z) < 90.25) {
      lookTargetX = focusedEnemy.x;
      lookTargetZ = focusedEnemy.z;
    } else if (nearCampfire) {
      lookTargetX = NPC_SPOTS.campfire.x;
      lookTargetZ = NPC_SPOTS.campfire.z;
    }
    let heroLookYaw = 0;
    if (lookTargetX !== null && lookTargetZ !== null) {
      const worldYaw = Math.atan2(lookTargetX - heroState.x, lookTargetZ - heroState.z);
      let dYaw = (worldYaw - heroState.yaw) % (Math.PI * 2);
      if (dYaw > Math.PI) dYaw -= Math.PI * 2;
      if (dYaw < -Math.PI) dYaw += Math.PI * 2;
      heroLookYaw = dYaw;
    }

    // Sub-frame interpolation prevents 0-step/2-step fixed-timestep movement stutter on 60/120/144Hz displays
    const interpAlpha = useAfterDraw || currentMode !== 'playing' ? 1 : Math.min(1, Math.max(0, acc / FIXED_STEP));
    const renderHeroX = prevHeroX + (heroState.x - prevHeroX) * interpAlpha;
    const renderHeroY = prevHeroY + (heroState.y - prevHeroY) * interpAlpha;
    const renderHeroZ = prevHeroZ + (heroState.z - prevHeroZ) * interpAlpha;
    let yawDiff = (heroState.yaw - prevHeroYaw) % (Math.PI * 2);
    if (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
    if (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
    const renderHeroYaw = prevHeroYaw + yawDiff * interpAlpha;

    const activeAtkSpec = getActiveAttackSpec(combat);
    const activeProg =
      combat.attackPhase === 'active'
        ? 1 - Math.max(0, Math.min(1, combat.attackTimer / Math.max(0.01, activeAtkSpec.active)))
        : 0.5;

    const heroWaterLevel = sense.damDrained ? -0.56 : WATER_LEVEL;
    const heroWaterDepth = Math.max(0, heroWaterLevel - heroState.groundY);
    const heroSlopeDip = heroState.isGrounded
      ? computeTerrainSlopeDip(groundHeightAt, renderHeroX, renderHeroZ, renderHeroYaw, 0.42)
      : 0;

    // Update visuals (respecting combat HitStop time dilation via visualDt / visualElapsed)
    _heroUpdateOpts.x = renderHeroX;
    _heroUpdateOpts.y = renderHeroY;
    _heroUpdateOpts.z = renderHeroZ;
    _heroUpdateOpts.yaw = renderHeroYaw;
    _heroUpdateOpts.gaitPhase = heroState.gaitPhase;
    _heroUpdateOpts.isMoving = heroState.isMoving && currentMode === 'playing';
    _heroUpdateOpts.isDashing = heroState.isDashing && currentMode === 'playing';
    _heroUpdateOpts.moveSpeed = Math.hypot(heroState.vx, heroState.vz);
    _heroUpdateOpts.walkSpeed = helloTuning.walkSpeed;
    _heroUpdateOpts.isGrounded = heroState.isGrounded;
    _heroUpdateOpts.vy = heroState.vy;
    _heroUpdateOpts.waterDepth = heroWaterDepth;
    _heroUpdateOpts.slopeDip = heroSlopeDip;
    _heroUpdateOpts.squashY = heroState.squashY;
    _heroUpdateOpts.attackPhase = combat.attackPhase;
    _heroUpdateOpts.attackProgress = activeProg;
    _heroUpdateOpts.comboIndex = combat.comboIndex;
    _heroUpdateOpts.attackHeavy = combat.attackHeavy;
    _heroUpdateOpts.castingSign = signs.activeCastSign;
    _heroUpdateOpts.activeAbility = abilities.activeAbility;
    _heroUpdateOpts.abilityProgress =
      abilities.activeAbility && abilities.activeDuration > 0
        ? 1 - Math.max(0, Math.min(1, abilities.activeTimer / abilities.activeDuration))
        : 0;
    _heroUpdateOpts.hurtFlash = combat.invulnTimer > 0.28;
    _heroUpdateOpts.senseActive = sense.auraTimer > 0;
    _heroUpdateOpts.lookYaw = heroLookYaw;
    _heroUpdateOpts.nearCampfire = nearCampfire;
    _heroUpdateOpts.isTalking = activeDialogue?.npcId === 'shrine';
    _heroUpdateOpts.activeOil = combat.activeOil;
    _heroUpdateOpts.tod = currentTod;
    _heroUpdateOpts.dt = visualDt;
    heroRig?.update(_heroUpdateOpts);

    ambientThrottleFrame++;
    const calcNpcLookYaw = (nx: number, nz: number, baseYaw: number): number | undefined => {
      if (distSqXZ(heroState.x, heroState.z, nx, nz) > 33.64) return undefined;
      let d = (Math.atan2(heroState.x - nx, heroState.z - nz) - baseYaw) % (Math.PI * 2);
      if (d > Math.PI) d -= Math.PI * 2;
      if (d < -Math.PI) d += Math.PI * 2;
      return d;
    };
    if (distZorSq <= 676 || (ambientThrottleFrame & 3) === 0) {
      _npcUpdateOpts.lookAtHeroYaw = calcNpcLookYaw(NPC_SPOTS.zoryana.x, NPC_SPOTS.zoryana.z, NPC_SPOTS.zoryana.yaw);
      _npcUpdateOpts.isTalking = activeDialogue?.npcId === 'zoryana';
      _npcUpdateOpts.lodFar = distZorSq > 324;
      zoryanaVisual?.update(elapsed, _npcUpdateOpts);
    }
    if (distMirSq <= 676 || (ambientThrottleFrame & 3) === 1) {
      _npcUpdateOpts.lookAtHeroYaw = calcNpcLookYaw(NPC_SPOTS.miroslav.x, NPC_SPOTS.miroslav.z, NPC_SPOTS.miroslav.yaw);
      _npcUpdateOpts.isTalking = activeDialogue?.npcId === 'miroslav';
      _npcUpdateOpts.lodFar = distMirSq > 324;
      miroslavVisual?.update(elapsed, _npcUpdateOpts);
    }

    telegraphsScratch.length = 0;
    staggersScratch.length = 0;
    let teleSlotIdx = 0;
    let stagSlotIdx = 0;
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      const rig = enemyVisuals.get(e.id);
      if (!rig) continue;
      const enemyDistSq = distSqXZ(e.x, e.z, heroState.x, heroState.z);
      const enemySlopeDip =
        e.hp > 0 && enemyDistSq <= 784 ? computeTerrainSlopeDip(groundHeightAt, e.x, e.z, e.yaw, 0.36) * 0.75 : 0;
      rig.root.position.set(e.x, e.y - enemySlopeDip, e.z);
      rig.root.rotation.y = e.yaw;
      rig.root.visible = e.koFade > 0.03;
      rig.root.scale.setScalar(e.hp <= 0 ? Math.max(0.05, e.koFade) : 1);
      rig.root.rotation.x = e.hp <= 0 ? (1 - e.koFade) * 1.15 : 0;
      if (currentMode === 'playing' && e.hp > 0 && enemyDistSq <= 72.25) {
        if (recordBestiaryEncounter(bestiary, e.kind)) {
          bestiaryDirty = true;
          hudDirty = true;
        }
      }
      // Distance LOD: simplify articulated legs/secondary animation beyond 20m, skip updates past 28m
      if ('update' in rig && (enemyDistSq <= 784 || e.hp <= 0 || e.hitFlashTimer > 0)) {
        _enemyExtraOpts.hitFlash = e.hitFlashTimer > 0;
        _enemyExtraOpts.windup = e.phase === 'windup';
        _enemyExtraOpts.burning = e.burnTimer > 0;
        _enemyExtraOpts.stridePhase = e.stridePhase;
        _enemyExtraOpts.moveSpeed = e.moveSpeed;
        _enemyExtraOpts.isTurningInPlace = e.isTurningInPlace;
        _enemyExtraOpts.lodFar = enemyDistSq > 400;
        (rig as SimpleVisualActor).update(visualElapsed, _enemyExtraOpts);
      }
      if (e.hp > 0 && e.phase === 'windup' && teleSlotIdx < telegraphSlotPool.length) {
        const slot = telegraphSlotPool[teleSlotIdx++];
        slot.x = e.telegraphX;
        slot.y = groundHeightAt(e.telegraphX, e.telegraphZ);
        slot.z = e.telegraphZ;
        slot.radius = e.telegraphRadius;
        slot.progress = e.telegraphProgress;
        telegraphsScratch.push(slot);
      }
      if (e.hp > 0 && e.phase === 'staggered' && stagSlotIdx < staggerSlotPool.length) {
        const slot = staggerSlotPool[stagSlotIdx++];
        slot.x = e.x;
        slot.y = groundHeightAt(e.x, e.z);
        slot.z = e.z;
        slot.radius = e.isBoss ? 1.75 : 1.05;
        staggersScratch.push(slot);
      }
    }

    trapsScratch.length = 0;
    const trapLimit = Math.min(signs.traps.length, trapSlotPool.length);
    for (let i = 0; i < trapLimit; i++) {
      const tr = signs.traps[i];
      const slot = trapSlotPool[i];
      slot.x = tr.x;
      slot.y = groundHeightAt(tr.x, tr.z);
      slot.z = tr.z;
      slot.radius = tr.radius;
      trapsScratch.push(slot);
    }

    _vfxUpdateOpts.dt = visualDt;
    _vfxUpdateOpts.elapsed = visualElapsed;
    _vfxUpdateOpts.heroX = heroState.x;
    _vfxUpdateOpts.heroY = heroState.y;
    _vfxUpdateOpts.heroZ = heroState.z;
    _vfxUpdateOpts.heroYaw = heroState.yaw;
    _vfxUpdateOpts.blade = combat.blade;
    _vfxUpdateOpts.attackActive = combat.attackPhase === 'active';
    _vfxUpdateOpts.attackHeavy = combat.attackHeavy;
    _vfxUpdateOpts.attackProgress = activeProg;
    _vfxUpdateOpts.comboIndex = combat.comboIndex;
    _vfxUpdateOpts.shieldActive = combat.shieldHp > 0;
    _vfxUpdateOpts.counterReady = combat.counterBuffTimer > 0;
    if (focusedEnemy) {
      _vfxTargetPos.x = focusedEnemy.x;
      _vfxTargetPos.y = focusedEnemy.y;
      _vfxTargetPos.z = focusedEnemy.z;
      _vfxTargetPos.scale = focusedEnemy.isBoss ? 1.85 : 1.0;
      _vfxTargetPos.locked = focusedEnemy.id === lockedEnemyId;
      _vfxUpdateOpts.targetPos = _vfxTargetPos;
    } else {
      _vfxUpdateOpts.targetPos = null;
    }
    vfx.update(_vfxUpdateOpts);

    // Update InstancedMesh herbs (throttled ~10Hz or immediately on state change with zero string allocs)
    const senseOn = sense.auraTimer > 0;
    let herbMask = senseOn ? 1 : 0;
    for (let i = 0; i < sense.herbs.length; i++) {
      if (sense.herbs[i].gathered) herbMask = (herbMask + (i + 1) * 131) | 0;
    }
    const herbStateChanged = herbMask !== lastHerbMask;
    if (herbStateChanged || (ambientThrottleFrame % 6) === 0) {
      lastHerbMask = herbMask;
      const herbScale = senseOn ? 1.38 : 1.0;
      for (let i = 0; i < sense.herbs.length; i++) {
        const h = sense.herbs[i];
        const gy = herbGroundY[i] ?? 0;
        const baseRot = elapsed * 0.45 + i;
        if (h.gathered) {
          if (herbStateChanged) {
            _herbDummy.position.set(0, -50, 0);
            _herbDummy.scale.setScalar(0.001);
            _herbDummy.updateMatrix();
            herbBudsInst.setMatrixAt(i, _herbDummy.matrix);
            for (let b = 0; b < 4; b++) {
              herbLeavesInst.setMatrixAt(i * 4 + b, _herbDummy.matrix);
            }
          }
          continue;
        }
        _herbDummy.position.set(h.x, gy + 0.22 * herbScale, h.z);
        _herbDummy.rotation.set(0, baseRot, 0);
        _herbDummy.scale.setScalar(herbScale);
        _herbDummy.updateMatrix();
        herbBudsInst.setMatrixAt(i, _herbDummy.matrix);
        for (let b = 0; b < 4; b++) {
          const a = baseRot + (b / 4) * Math.PI * 2;
          _herbDummy.position.set(h.x + Math.cos(a) * 0.08 * herbScale, gy, h.z + Math.sin(a) * 0.08 * herbScale);
          _herbDummy.rotation.set(Math.sin(a) * 0.42, baseRot, Math.cos(a) * 0.42);
          _herbDummy.scale.setScalar(herbScale);
          _herbDummy.updateMatrix();
          herbLeavesInst.setMatrixAt(i * 4 + b, _herbDummy.matrix);
        }
      }
      herbBudsInst.instanceMatrix.needsUpdate = true;
      herbLeavesInst.instanceMatrix.needsUpdate = true;
    }
    trackInst.visible = senseOn;
    if (senseOn) {
      trackMat.opacity = 0.56 + Math.sin(elapsed * 4.2) * 0.14;
      trackMat.emissiveIntensity = 1.15;
    }
    for (let i = 0; i < spiritEchoRigs.length; i++) {
      const tr = sense.tracks[i];
      if (!tr) continue;
      const echo = spiritEchoRigs[i];
      echo.setDiscovered(Boolean(tr.inspected));
      const dSq = distSqXZ(tr.x, tr.z, heroState.x, heroState.z);
      if (dSq <= 256 || senseOn || (dSq <= 784 && ((ambientThrottleFrame + i) & 1) === 0)) {
        echo.update(elapsed, senseOn);
      }
    }
    for (let i = 0; i < totemRigs.length; i++) {
      const tm = sense.cursedTotems[i];
      const dSq = tm ? distSqXZ(tm.x, tm.z, heroState.x, heroState.z) : 0;
      if (dSq <= 324 || (dSq <= 900 && ((ambientThrottleFrame + i) & 1) === 0)) {
        totemRigs[i].update(elapsed);
      }
    }
    for (let i = 0; i < brazierRigs.length; i++) {
      const br = brazierRigs[i];
      const dSq = distSqXZ(br.root.position.x, br.root.position.z, heroState.x, heroState.z);
      if (dSq <= 324 || (dSq <= 900 && ((ambientThrottleFrame + i) & 1) === 0)) {
        br.update(elapsed, dSq <= 324 && activeGraphics !== 'low');
      } else {
        br.update(elapsed, false);
      }
    }
    for (let i = 0; i < loreRigs.length; i++) {
      const lr = loreRigs[i];
      const dSq = distSqXZ(lr.root.position.x, lr.root.position.z, heroState.x, heroState.z);
      if (dSq <= 324 || senseOn || (dSq <= 784 && ((ambientThrottleFrame + i) & 1) === 0)) {
        lr.update(elapsed, senseOn);
      }
    }
    if (senseOn || distSqXZ(heroState.x, heroState.z, DAM_SPOT.x, DAM_SPOT.z) < 1024) {
      damVisual?.update(elapsed, senseOn);
    }
    if (senseOn || distSqXZ(heroState.x, heroState.z, -6, -15) < 1024) {
      for (let i = 0; i < barrowRuneVisuals.length; i++) {
        barrowRuneVisuals[i].update(elapsed, senseOn);
      }
      cursedChestVisual?.update(elapsed, senseOn);
      motivationRelicVisual?.update(elapsed, senseOn);
    }
    if (sense.echoAssemblyDone && companionWisp) {
      companionWisp.root.visible = true;
      const orbAngle = elapsed * 1.35;
      companionWisp.root.position.set(
        renderHeroX + Math.cos(orbAngle) * 1.15,
        renderHeroY + 0.95 + Math.sin(elapsed * 2.1) * 0.12,
        renderHeroZ + Math.sin(orbAngle) * 1.15,
      );
      companionWisp.update(elapsed, true);

      if (currentMode === 'playing' && !activeDialogue && wispWhisperCooldown <= 0 && echoWhisperTimer <= 0.1) {
        let wispTopic: WispTopicId | null = null;
        if (!sense.damDrained && distSqXZ(heroState.x, heroState.z, DAM_SPOT.x, DAM_SPOT.z) < 30.25) {
          wispTopic = 'dam';
        } else if (!sense.barrowRunesSolved && distSqXZ(heroState.x, heroState.z, -7.2, -14.5) < 36) {
          wispTopic = 'barrow';
        } else if (!sense.cursedChestOpened && distSqXZ(heroState.x, heroState.z, CURSED_CHEST_SPOT.x, CURSED_CHEST_SPOT.z) < 20.25) {
          wispTopic = 'chest';
        } else if (distSqXZ(heroState.x, heroState.z, CLEARING_OBSTACLES[7].x, CLEARING_OBSTACLES[7].z) < 42.25) {
          wispTopic = 'perun_circle';
        } else if (distSqXZ(heroState.x, heroState.z, CLEARING_OBSTACLES[8].x, CLEARING_OBSTACLES[8].z) < 42.25) {
          wispTopic = 'watchpost';
        }
        if (wispTopic && !wispSpokenTopics.has(wispTopic)) {
          wispSpokenTopics.add(wispTopic);
          latestEchoWhisper = getLocalizedWispWhisper(wispTopic, activeSettings.language);
          echoWhisperTimer = 5.4;
          wispWhisperCooldown = 7.0;
          hudDirty = true;
        }
      }
    }

    const p = TOD_MAP[currentTod];
    // Keep directional shadow frustum texel-snapped around hero to eliminate shadow-edge shimmer
    if (keyLight.castShadow) {
      const texelWorld = 32 / Math.max(512, keyLight.shadow.mapSize.x);
      const snapX = Math.round(renderHeroX / texelWorld) * texelWorld;
      const snapZ = Math.round(renderHeroZ / texelWorld) * texelWorld;
      keyLight.target.position.set(snapX, 0, snapZ);
      keyLight.position.set(
        snapX + p.keyPosition[0] * 0.72,
        p.keyPosition[1] * 0.85,
        snapZ + p.keyPosition[2] * 0.72,
      );
    }
    if (clearingSpot.visible) {
      clearingSpot.position.set(renderHeroX + 0.4, renderHeroY + 11.5, renderHeroZ + 0.35);
      clearingSpot.target.position.set(renderHeroX, renderHeroY + 0.9, renderHeroZ);
    }

    // Sculpt hero silhouette & armor bevels with dynamic back-rim accent opposite camera vector
    if (heroRimAccent.visible) {
      const rimDirX = renderHeroX - camera.position.x;
      const rimDirZ = renderHeroZ - camera.position.z;
      const rimLenSq = rimDirX * rimDirX + rimDirZ * rimDirZ;
      const rimLen = rimLenSq > 1e-6 ? Math.sqrt(rimLenSq) : 1;
      heroRimAccent.position.set(
        renderHeroX + (rimDirX / rimLen) * 2.15,
        renderHeroY + 2.05,
        renderHeroZ + (rimDirZ / rimLen) * 2.15,
      );
      const fireDistSq = renderHeroX * renderHeroX + renderHeroZ * renderHeroZ;
      const warmMix = fireDistSq < 100 ? Math.max(0, 1 - Math.sqrt(fireDistSq) * 0.1) : 0;
      _tmpColorA.set(p.rimColor).lerp(_tmpColorB.setHex(0xf29f4b), warmMix * 0.62);
      heroRimAccent.color.copy(_tmpColorA);
      heroRimAccent.intensity = (currentTod === 'night' ? 1.35 : currentTod === 'dusk' ? 1.15 : 0.88) + warmMix * 0.35;
    }
    const curVisualChronicle = getWorldChronicle();
    clearing?.update(elapsed, p.fireIntensity, currentTod, renderHeroX, renderHeroZ);
    nestsAndVillage?.update(elapsed, renderHeroX, renderHeroZ, curVisualChronicle);
    livingWorld?.update(
      elapsed,
      rawDt,
      renderHeroX,
      renderHeroZ,
      activeDialogue?.npcId ?? null,
      narrative.progress,
      currentTod,
      cachedMaturedTags,
      curVisualChronicle,
    );
    _atmoUpdateOpts.skyZenith = p.skyZenith;
    _atmoUpdateOpts.skyHorizon = p.skyHorizon;
    _atmoUpdateOpts.cloudTint = p.cloudTint;
    _atmoUpdateOpts.sunGlow = p.sunGlow;
    _atmoUpdateOpts.keyDirection = p.keyPosition;
    _atmoUpdateOpts.rayColor = p.rayColor;
    _atmoUpdateOpts.rayOpacity = p.rayOpacity;
    _atmoUpdateOpts.moonVisible = p.moonVisible;
    atmosphere?.update(elapsed, _atmoUpdateOpts);

    // Camera rigging (Cutscene / Title Flyover / Look-Dev Presets / WoW Spherical Follow + Trauma Shake)
    if (activeCutscene && currentMode === 'playing') {
      const csSample = sampleCutscene(activeCutscene, rawDt);
      _camDesired.set(...csSample.camPos);
      _lookTarget.set(...csSample.lookAt);
      if (csSample.done) {
        const finishedId = activeCutscene.id;
        activeCutscene = null;
        finishCutscene(finishedId);
        hudDirty = true;
      }
    } else if (currentMode === 'title') {
      const tourAngle = elapsed * 0.14;
      _camDesired.set(Math.sin(tourAngle) * 7.6, 3.1, 7.0 + Math.cos(tourAngle) * 2.1);
      _lookTarget.set(0.3, 1.75, -5.2);
    } else if (currentPreset === 'dawn_hub') {
      _camDesired.set(0.4, groundHeightAt(0.4, 7.6) + 2.45, 7.6);
      _lookTarget.set(0.2, 1.85, -5.8);
    } else if (currentPreset === 'dusk_combat') {
      _camDesired.set(2.55, groundHeightAt(2.55, -8.8) + 1.85, -8.8);
      _lookTarget.set(4.15, 1.75, -12.6);
    } else if (currentPreset === 'night_barrow') {
      _camDesired.set(0.55, groundHeightAt(0.55, -9.35) + 1.65, -9.35);
      _lookTarget.set(-3.4, 1.45, -13.8);
    } else {
      // Spherical WoW orbit camera behind CameraController with ground collision safety
      cameraCtrl.computeFollowDesired(
        renderHeroX,
        renderHeroY,
        renderHeroZ,
        helloTuning.cameraTargetY,
        groundHeightAt,
        _camDesired,
        _lookTarget,
      );
    }

    cameraCtrl.stepShake(rawDt, combat.trauma);
    _camApplyOpts.isPresetActive = currentPreset !== 'follow';
    _camApplyOpts.isSteeringOrFreeLook = input.isCameraSteering() || input.isCameraFreeLook();
    _camApplyOpts.trauma = combat.trauma;
    _camApplyOpts.elapsed = elapsed;
    _camApplyOpts.playing = currentMode === 'playing';
    _camApplyOpts.dt = rawDt;
    _camApplyOpts.baseFov = targetBaseFov;
    cameraCtrl.applyToCamera(_camApplyOpts);
    clearing?.updateLods(camera);

    if (composer) {
      composer.render(rawDt);
    } else {
      renderer.render(scene, camera);
    }

    const hasActiveCooldown =
      combat.lightCooldown > 0 ||
      combat.heavyCooldown > 0 ||
      combat.oilTimer > 0 ||
      signs.cooldowns.svarog > 0 ||
      signs.cooldowns.veles > 0 ||
      signs.cooldowns.makosh > 0 ||
      signs.cooldowns.mara > 0 ||
      abilities.cooldowns.whirlwind > 0 ||
      abilities.cooldowns.lunge > 0 ||
      abilities.cooldowns.perun > 0 ||
      abilities.cooldowns.nav_ritual > 0;
    const hudAnimating =
      hasActiveCooldown ||
      heroState.isMoving ||
      heroState.stamina < helloTuning.maxStamina ||
      combat.invulnTimer > 0 ||
      combat.shieldTimer > 0 ||
      combat.counterBuffTimer > 0 ||
      signs.activeCastSign !== null ||
      abilities.activeAbility !== null ||
      sense.auraTimer > 0 ||
      sense.shrineBuffTimer > 0 ||
      calloutTimer > 0 ||
      echoWhisperTimer > 0 ||
      notebookToastTimer > 0 ||
      activeCutscene !== null ||
      input.isCameraSteering() ||
      input.isCameraFreeLook();
    hudTimer += rawDt;
    if (
      hudDirty ||
      (currentMode !== 'title' &&
        hudTimer >= (hasActiveCooldown ? 0.1 : hudAnimating ? 0.2 : 1.0))
    ) {
      hudTimer = 0;
      hudDirty = false;
      emitHud();
    }

    scheduleNext();
  };

  const yieldFrame = (): Promise<void> =>
    new Promise((resolve) => {
      if (disposed) {
        resolve();
        return;
      }
      if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
        window.requestAnimationFrame(() => resolve());
      } else {
        window.setTimeout(resolve, 0);
      }
    });

  const initializeWorld = async () => {
    await yieldFrame();
    if (disposed) return;

    onLoadProgress?.({ pct: 8, stage: 'textures' });
    const acquiredTexHandle = await acquireCachedTextureSuiteAsync(
      renderer.capabilities.getMaxAnisotropy(),
      seed,
      yieldFrame,
      onLoadProgress,
      () => disposed,
    );
    if (!acquiredTexHandle || disposed) {
      acquiredTexHandle?.release();
      return;
    }
    texCacheHandle = acquiredTexHandle;
    const builtTextures = acquiredTexHandle.suite;
    textures = builtTextures;

    onLoadProgress?.({ pct: 44, stage: 'ktx2' });
    await yieldFrame();
    if (disposed) return;

    const envTex = poolHandle.ensureEnvTexture();
    if (envTex) {
      scene.environment = envTex;
      scene.environmentIntensity = 0.28;
    }

    ktx2Pipeline = initKtx2PbrPipeline(renderer, onLoadProgress, (overrides) => {
      if (disposed) return;
      clearing?.applyKtx2Overrides(overrides);
      nestsAndVillage?.applyKtx2Overrides(overrides);
    });
    onLoadProgress?.({ pct: 48, stage: 'world' });
    await yieldFrame();
    if (disposed) return;

    atmosphere = createAtmosphere(builtTextures.mistSprite, seed, builtTextures.rayAlpha);
    scene.add(atmosphere.group);
    onLoadProgress?.({ pct: 52, stage: 'world' });
    await yieldFrame();
    if (disposed) return;

    clearing = createClearingWorld(builtTextures, seed, isSoftwareGl);
    worldObstacles.push(...clearing.colliders);
    if (activeFolkloreDeck !== 'slavic') {
      clearing.setFolkloreDeck(activeFolkloreDeck);
    }
    clearing.setDrained(sense.damDrained);
    clearing.fireLight.color.set(TOD_MAP[currentTod].fireColor);
    scene.add(clearing.group);
    onLoadProgress?.({ pct: 64, stage: 'world' });
    await yieldFrame();
    if (disposed) return;

    nestsAndVillage = createNestsAndVillage(builtTextures, worldNests, isSoftwareGl);
    nestsAndVillage.setOuterRitesState(sense.outerRites.filter((r) => r.completed).map((r) => r.id));
    scene.add(nestsAndVillage.group);
    onLoadProgress?.({ pct: 74, stage: 'world' });
    await yieldFrame();
    if (disposed) return;

    const builtLiving = await createLivingWorldAsync(
      builtTextures,
      worldNests,
      isSoftwareGl,
      yieldFrame,
      () => disposed,
      (fraction) => {
        if (!disposed) {
          onLoadProgress?.({ pct: Math.min(80, Math.round(74 + fraction * 6)), stage: 'world' });
        }
      },
    );
    if (!builtLiving || disposed) {
      builtLiving?.dispose();
      return;
    }
    livingWorld = builtLiving;
    scene.add(livingWorld.group);
    onLoadProgress?.({ pct: 81, stage: 'world' });
    await yieldFrame();
    if (disposed) return;

    heroRig = createHeroVisual(builtTextures.contactShadow, builtTextures, isSoftwareGl);
    heroRig.setStance(currentStance);
    heroRig.setBlade(
      combat.blade,
      combat.bladeTier,
      combat.attackPhase !== 'idle' || currentPreset !== 'follow',
      combat.activeOil,
    );
    scene.add(heroRig.root);
    onLoadProgress?.({ pct: 83, stage: 'world' });
    await yieldFrame();
    if (disposed) return;

    zoryanaVisual = createSlavicNpcVisual(builtTextures.contactShadow, 'zoryana', builtTextures, isSoftwareGl);
    zoryanaVisual.root.position.set(NPC_SPOTS.zoryana.x, groundHeightAt(NPC_SPOTS.zoryana.x, NPC_SPOTS.zoryana.z), NPC_SPOTS.zoryana.z);
    zoryanaVisual.root.rotation.y = NPC_SPOTS.zoryana.yaw;
    scene.add(zoryanaVisual.root);
    onLoadProgress?.({ pct: 84, stage: 'world' });
    await yieldFrame();
    if (disposed) return;

    miroslavVisual = createSlavicNpcVisual(builtTextures.contactShadow, 'miroslav', builtTextures, isSoftwareGl);
    miroslavVisual.root.position.set(NPC_SPOTS.miroslav.x, groundHeightAt(NPC_SPOTS.miroslav.x, NPC_SPOTS.miroslav.z), NPC_SPOTS.miroslav.z);
    miroslavVisual.root.rotation.y = NPC_SPOTS.miroslav.yaw;
    scene.add(miroslavVisual.root);
    onLoadProgress?.({ pct: 86, stage: 'world' });
    await yieldFrame();
    if (disposed) return;

    rebuildEnemyLookup();
    const totalInitEnemies = Math.max(1, enemies.length);
    for (let i = 0; i < enemies.length; i += 2) {
      if (disposed) return;
      ensureEnemyVisualForIndex(i);
      if (i + 1 < enemies.length) {
        ensureEnemyVisualForIndex(i + 1);
      }
      onLoadProgress?.({
        pct: Math.min(91, Math.round(86 + ((i + 2) / totalInitEnemies) * 5)),
        stage: 'world',
      });
      await yieldFrame();
    }
    if (disposed) return;

    for (let idx = 0; idx < sense.tracks.length; idx++) {
      const tr = sense.tracks[idx];
      const echo = createSpiritEchoVisual(idx * 2.15);
      echo.root.position.set(tr.x, groundHeightAt(tr.x, tr.z) + 0.06, tr.z);
      echo.root.rotation.y = tr.yaw;
      echo.setDiscovered(Boolean(tr.inspected));
      scene.add(echo.root);
      spiritEchoRigs.push(echo);
    }

    for (let idx = 0; idx < sense.cursedTotems.length; idx++) {
      const tm = sense.cursedTotems[idx];
      const rig = buildCursedTotem({
        textures: builtTextures,
        trackGeo: (g) => {
          totemGeos.push(g);
          return g;
        },
        trackMat: (m) => {
          totemMats.push(m);
          return m;
        },
        seedOffset: idx * 1.9,
        isSoftwareGl,
      });
      rig.group.position.set(tm.x, groundHeightAt(tm.x, tm.z) - 0.04, tm.z);
      rig.setPurged(tm.purged);
      scene.add(rig.group);
      totemRigs.push(rig);
    }

    for (let idx = 0; idx < sense.altarBraziers.length; idx++) {
      const br = sense.altarBraziers[idx];
      const rig = createAltarBrazierVisual(builtTextures, idx * 1.7, isSoftwareGl);
      rig.root.position.set(br.x, groundHeightAt(br.x, br.z) - 0.02, br.z);
      rig.setLit(br.lit);
      scene.add(rig.root);
      brazierRigs.push(rig);
    }

    for (let idx = 0; idx < sense.loreNotes.length; idx++) {
      const ln = sense.loreNotes[idx];
      const rig = createBirchbarkLoreVisual(builtTextures, idx * 2.1, isSoftwareGl, ln.kind ?? 'scroll');
      rig.root.position.set(ln.x, groundHeightAt(ln.x, ln.z) - 0.02, ln.z);
      rig.root.rotation.y = ln.yaw;
      rig.setDiscovered(ln.discovered);
      scene.add(rig.root);
      loreRigs.push(rig);
    }
    onLoadProgress?.({ pct: 93, stage: 'world' });
    await yieldFrame();
    if (disposed) return;

    damVisual = createDamWeirVisual(builtTextures, isSoftwareGl);
    damVisual.root.position.set(DAM_SPOT.x, groundHeightAt(DAM_SPOT.x, DAM_SPOT.z) - 0.1, DAM_SPOT.z);
    damVisual.root.rotation.y = 0.25;
    damVisual.setDrained(sense.damDrained);
    scene.add(damVisual.root);

    for (let idx = 0; idx < sense.barrowRunes.length; idx++) {
      const r = sense.barrowRunes[idx];
      const rig = createBarrowRuneVisual(builtTextures, r.order, isSoftwareGl);
      rig.root.position.set(r.x, groundHeightAt(r.x, r.z) - 0.02, r.z);
      rig.root.rotation.y = Math.atan2(-r.x, -7.5 - r.z);
      rig.setLit(r.lit);
      scene.add(rig.root);
      barrowRuneVisuals.push(rig);
    }

    cursedChestVisual = createCursedChestVisual(builtTextures, isSoftwareGl);
    cursedChestVisual.root.position.set(
      CURSED_CHEST_SPOT.x,
      groundHeightAt(CURSED_CHEST_SPOT.x, CURSED_CHEST_SPOT.z) - 0.02,
      CURSED_CHEST_SPOT.z,
    );
    cursedChestVisual.root.rotation.y = 0.45;
    cursedChestVisual.setState(sense.echoAssemblyDone, sense.cursedChestOpened);
    scene.add(cursedChestVisual.root);

    motivationRelicVisual = createMotivationRelicVisual(builtTextures, playerMotivation, isSoftwareGl);
    motivationRelicVisual.root.position.set(
      BARROW_RELIC_SPOT.x,
      groundHeightAt(BARROW_RELIC_SPOT.x, BARROW_RELIC_SPOT.z) - 0.02,
      BARROW_RELIC_SPOT.z,
    );
    motivationRelicVisual.setState(sense.damDrained && sense.barrowRunesSolved && !sense.barrowRelicClaimed, sense.barrowRelicClaimed);
    scene.add(motivationRelicVisual.root);

    companionWisp = createSpiritEchoVisual(7.3);
    companionWisp.setDiscovered(true);
    companionWisp.root.scale.setScalar(0.55);
    companionWisp.root.visible = sense.echoAssemblyDone;
    scene.add(companionWisp.root);

    worldConstructed = true;
    onLoadProgress?.({ pct: 95, stage: 'shaders' });
    await yieldFrame();
    if (disposed) return;

    rebuildComposer(activeSettings.graphics);

    const startLoop = () => {
      if (disposed) return;
      lastNow = performance.now();
      acc = 0;
      tick();
    };

    if (!isSoftwareGl && !poolHandle.shadersCompiled) {
      let compileDone = false;
      const finishCompile = () => {
        if (compileDone || disposed) return;
        compileDone = true;
        window.clearTimeout(compileTimerId);
        poolHandle.markShadersCompiled();
        onLoadProgress?.({ pct: 100, stage: 'ready' });
        startLoop();
      };
      compileTimerId = window.setTimeout(finishCompile, 750);
      onLoadProgress?.({ pct: 97, stage: 'shaders' });
      const maybeAsync = (renderer as unknown as {
        compileAsync?: (s: THREE.Scene, c: THREE.Camera) => Promise<void>;
      }).compileAsync;
      window.requestAnimationFrame(() => {
        if (disposed || compileDone) return;
        if (typeof maybeAsync === 'function') {
          maybeAsync.call(renderer, scene, camera).then(finishCompile, finishCompile);
        } else {
          renderer.compile(scene, camera);
          finishCompile();
        }
      });
    } else {
      poolHandle.markShadersCompiled();
      onLoadProgress?.({ pct: 100, stage: 'ready' });
      startLoop();
    }
  };

  void initializeWorld();

  return {
    getState: buildSnapshot,
    syncExternalState(state: ExternalSceneState) {
      if (state.inputMode) {
        input.setInputMode(state.inputMode);
      } else if (typeof state.isMobile === 'boolean') {
        input.setInputMode(state.isMobile ? 'touch' : 'keyboard');
      }
      if (typeof state.isMobile === 'boolean') {
        targetBaseFov = state.isMobile ? 54 : 50;
        if (camera.fov !== targetBaseFov && cameraCtrl.getFovKick() < 0.02) {
          camera.fov = targetBaseFov;
          camera.updateProjectionMatrix();
        }
      }
      if (state.motivation && state.motivation !== playerMotivation) {
        playerMotivation = state.motivation;
        narrative.setMotivation(state.motivation);
        const prev = loadSave();
        writeSave({ ...prev, motivation: state.motivation });
        emitHud();
      }
    },
    setMode(mode: GameStateMode) {
      const prev = currentMode;
      currentMode = mode;
      document.body.dataset.state = mode;
      input.setGameplayMouseEnabled(mode === 'playing' && !activeDialogue && cameraCtrl.isControlsActive());
      if (mode !== 'playing') {
        input.clear();
      } else if (!cs01Played && prev === 'title' && heroState.totalDistance < 0.1 && opts.initialMode !== 'playing' && currentPreset === 'follow') {
        cs01Played = true;
        activeCutscene = startCutscene('CS01');
        events.emit('cutscene_started', { id: 'CS01' });
      }
      events.emit('state_changed', { mode });
      emitHud();
    },
    setTod(tod: TodPhase) {
      currentTod = tod;
      applyTodImmediate(tod);
      events.emit('tod_changed', { tod });
      emitHud();
    },
    cycleTod(): TodPhase {
      const idx = TOD_ORDER.indexOf(currentTod);
      const next = TOD_ORDER[(idx + 1) % TOD_ORDER.length];
      dayCounter += 0.35;
      chronicleDirty = true;
      advanceEchoesAndChronicle(0.35, next);
      this.setTod(next);
      return next;
    },
    setLookDevPreset(preset: CameraPreset) {
      applyCameraPreset(preset, true);
      events.emit('tod_changed', { tod: currentTod });
      emitHud();
    },
    setMotivation(motivation: PlayerMotivationId) {
      playerMotivation = motivation;
      narrative.setMotivation(motivation);
      motivationRelicVisual?.setMotivation(motivation);
      const prev = loadSave();
      writeSave({ ...prev, motivation });
      emitHud();
    },
    setFolkloreDeck(deck: FolkloreDeckId) {
      if (activeFolkloreDeck === deck) return;
      activeFolkloreDeck = deck;
      chronicleDirty = true;
      narrative.attachNotebook(notebook, seed, Math.floor(dayCounter), deck);
      clearing?.setFolkloreDeck(deck);
      const keptActive = contractsBoard.filter((c) => c.status === 'active' || c.status === 'mutated' || c.status === 'completed');
      const freshAvailable = generateContractsBoard(splitSeeds.contractSeed, worldNests, Math.floor(dayCounter) + 1, 4, deck)
        .slice(0, Math.max(2, 4 - keptActive.length));
      contractsBoard = [...keptActive, ...freshAvailable];
      contractsDirty = true;
      const deckMeta = FOLKLORE_DECKS.find((d) => d.id === deck);
      pushCallout(
        activeSettings.language === 'ru' || activeSettings.language === 'uk'
          ? (deckMeta?.labelRu ?? deck).toUpperCase()
          : (deckMeta?.labelEn ?? deck).toUpperCase(),
        'riposte',
        heroState.x,
        heroState.y + 2.2,
        heroState.z,
      );
      const prev = loadSave();
      writeSave({ ...prev, folkloreDeck: deck, activeContracts: contractsBoard });
      sound.playUiClick();
      emitHud();
    },
    setControlsActive(active: boolean) {
      cameraCtrl.setControlsActive(active);
      input.setGameplayMouseEnabled(active && currentMode === 'playing' && !activeDialogue);
      if (!active) {
        input.clear();
      }
    },
    setInputState(keys: Partial<Record<import('../core/input').InputAction, boolean>>) {
      input.setInputState(keys);
    },
    attachToMount(mountEl: HTMLElement, quality?: GraphicsPresetId, onProgress?: (ev: LoadProgressEvent) => void) {
      ro.unobserve(activeContainer);
      activeContainer = mountEl;
      const nextW = Math.max(1, mountEl.clientWidth || window.innerWidth);
      const nextH = Math.max(1, mountEl.clientHeight || window.innerHeight);
      poolHandle.attachToMount(mountEl, nextW, nextH, quality ?? activeSettings.graphics, onProgress);
      ro.observe(mountEl);
      camera.aspect = nextW / nextH;
      camera.updateProjectionMatrix();
      input.setCanvasTarget(renderer.domElement);
      if (worldConstructed && quality && quality !== activeGraphics) {
        rebuildComposer(quality);
      }
    },
    detachForPool() {
      poolHandle.detachForPool();
    },
    toggleNotebook(open?: boolean) {
      notebookOpen = typeof open === 'boolean' ? open : !notebookOpen;
      sound.playUiClick();
      emitHud();
    },
    markNotebookEntryChecked(id: string) {
      if (markTruthChecked(notebook, id)) {
        notebookDirty = true;
        emitHud();
      }
    },
    acceptProceduralContract(id: string) {
      const ok = acceptContract(contractsBoard, id);
      if (ok) {
        contractsDirty = true;
        sound.playUiClick();
        emitHud();
      }
      return ok;
    },
    setTarget(target: THREE.Object3D | string | null) {
      if (target === null) {
        lockedEnemyId = null;
        cameraCtrl.setTarget(null, null);
      } else if (typeof target === 'string') {
        const cand = enemyById.get(target);
        lockedEnemyId = cand && cand.hp > 0 ? cand.id : null;
        const rig = lockedEnemyId ? enemyVisuals.get(lockedEnemyId)?.root ?? null : null;
        cameraCtrl.setTarget(rig, lockedEnemyId);
      } else {
        let matchedId: string | null = null;
        for (const [eid, rig] of enemyVisuals.entries()) {
          if (rig.root === target) {
            const cand = enemyById.get(eid);
            if (cand && cand.hp > 0) matchedId = eid;
            break;
          }
        }
        lockedEnemyId = matchedId;
        cameraCtrl.setTarget(target, matchedId);
      }
      hudDirty = true;
    },
    resetHero() {
      cs01Played = false;
      outcome = 'none';
      activeDialogue = null;
      activeCutscene = null;
      lockedEnemyId = null;
      cameraCtrl.reset(Math.PI, 0.34, helloTuning.cameraDistance);
      cameraCtrl.setTarget(null, null);
      currentPreset = 'follow';
      currentStance = 'idle';
      endlessWave = 0;
      spawnedContractIds.clear();
      latestCallout = null;
      calloutTimer = 0;
      latestEchoWhisper = null;
      echoWhisperTimer = 0;
      notebookOpen = false;
      notebookToastTimer = 0;
      magicLightTimer = 0;
      magicLight.intensity = 0;
      acc = 0;
      walkSeconds = 0;
      lastLivingSightingWalkSec = 0;
      footstepAcc = 0;
      input.clear();
      Object.assign(combat, createCombatState());
      Object.assign(signs, createSignsState());
      Object.assign(abilities, createAbilitiesState());
      abilityLungeTimer = 0;
      heroRig?.setStance('idle');
      heroRig?.setBlade(combat.blade, combat.bladeTier, false, combat.activeOil);
      const reset = createHeroLocomotionState(helloTuning.maxStamina, groundHeightAt, 0, 4.5);
      Object.assign(heroState, reset);
      resolvePositionOutsideObstacles(heroState, worldObstacles, 0.55, helloTuning.arenaRadius);
      heroState.groundY = groundHeightAt(heroState.x, heroState.z);
      heroState.y = heroState.groundY;
      syncPrevHero();
      for (let i = 0; i < sense.cursedTotems.length; i++) {
        sense.cursedTotems[i].purged = false;
        totemRigs[i]?.setPurged(false);
      }
      for (let i = 0; i < sense.altarBraziers.length; i++) {
        sense.altarBraziers[i].lit = false;
        brazierRigs[i]?.setLit(false);
      }
      sense.auraTimer = 0;
      sense.shrineBuffTimer = 0;
      sense.damDrained = false;
      sense.barrowRunesSolved = false;
      sense.cursedChestOpened = false;
      sense.barrowRelicClaimed = false;
      sense.echoAssemblyDone = false;
      sense.resonanceStacks = 0;
      sense.leshyHostile = false;
      sense.dollInspected = false;
      sense.dobrynyaWarned = false;
      sense.shrineFissureCleared = false;
      sense.barrowDuelStage = 0;
      for (let i = 0; i < sense.doughClues.length; i++) {
        sense.doughClues[i].found = false;
      }
      sense.tracksInspected = 0;
      trackInst.visible = false;
      for (let i = 0; i < sense.tracks.length; i++) {
        sense.tracks[i].inspected = false;
        spiritEchoRigs[i]?.setDiscovered(false);
      }
      for (let i = 0; i < sense.barrowRunes.length; i++) {
        sense.barrowRunes[i].lit = false;
        barrowRuneVisuals[i]?.setLit(false);
      }
      for (let i = 0; i < sense.outerRites.length; i++) {
        sense.outerRites[i].completed = false;
      }
      nestsAndVillage?.setOuterRitesState([]);
      clearing?.setDrained(false);
      damVisual?.setDrained(false);
      cursedChestVisual?.setState(false, false);
      motivationRelicVisual?.setState(false, false);
      if (companionWisp) companionWisp.root.visible = false;
      wispSpokenTopics.clear();
      wispWhisperCooldown = 0;
      narrative.progress.zoryanaHelped = false;
      narrative.progress.shrineExamined = false;
      narrative.progress.spiritPact = 'none';
      narrative.progress.leshySlain = false;
      narrative.progress.leshyPacified = false;
      narrative.progress.barrowCleared = false;
      narrative.progress.stage = 'intro';
      narrative.progress.act1KolobokOutcome = 'none';
      narrative.progress.act2BrotherOutcome = 'none';
      narrative.progress.memoryPaid = false;
      narrative.progress.act3Ending = 'none';
      narrative.progress.doughVatFound = false;
      narrative.progress.doughExtorted = false;
      narrative.progress.foxBoonTaken = false;
      dayCounter = 1;
      nightAmbushDay = -1;
      Object.assign(bestiary, createBestiaryState());
      bestiaryDirty = true;
      loreDirty = true;
      contractsDirty = true;
      notebookDirty = true;
      chronicleDirty = true;
      refreshMaturedTags();
      enemies = createInitialEnemies(activeSettings.difficulty, groundHeightAt);
      syncEnemyVisualPool();
      if (leshyBossRef) leshyBossRef.nonHostile = true;
      emitHud();
    },
    applySettings(settings: GameSettings) {
      activeSettings = settings;
      input.setKeybinds(settings.keybinds);
      sound.updateSettings(settings.audio);
      if (worldConstructed && settings.graphics !== activeGraphics) {
        rebuildComposer(settings.graphics);
      }
      emitHud();
    },
    selectSign(sign: SignId) {
      signs.selected = sign;
      sound.playUiClick();
      emitHud();
    },
    triggerAbility(ability: AbilityId) {
      return executeAbility(ability);
    },
    switchBlade() {
      combat.blade = combat.blade === 'silver' ? 'steel' : 'silver';
      heroRig?.setBlade(combat.blade, combat.bladeTier, true, combat.activeOil);
      sound.playSwing(combat.blade, false);
      emitHud();
    },
    drinkSwallow() {
      const ok = tryDrinkSwallow(combat);
      if (ok) {
        sound.playSign('makosh');
        vfx.spawnBurst(heroState.x, heroState.y + 1.0, heroState.z, 12, 0x62d98e, 3.0, 0.9);
        emitHud();
      }
      return ok;
    },
    applyOil(oil: OilKind) {
      const ok = tryApplyOil(combat, oil);
      if (ok) {
        sound.playSense();
        heroRig?.setBlade(combat.blade, combat.bladeTier, true, combat.activeOil);
        vfx.spawnBurst(
          heroState.x,
          heroState.y + 1.15,
          heroState.z,
          14,
          oil === 'necrophage' ? 0x44e67a : 0xf7c24e,
          3.4,
          0.95,
        );
        emitHud();
      }
      return ok;
    },
    forgeSilverBlade() {
      const ok = tryForgeSilverBlade(combat);
      if (ok) {
        sound.playHit('silver', true);
        heroRig?.setBlade(combat.blade, combat.bladeTier, true, combat.activeOil);
        vfx.spawnBurst(heroState.x, heroState.y + 1.2, heroState.z, 20, 0xf2b44c, 4.5, 1.1);
        emitHud();
      }
      return ok;
    },
    chooseDialogueOption(idx: number) {
      if (!activeDialogue) return;
      const res = narrative.chooseOption(activeDialogue.npcId, idx, activeSettings.language);
      notebookDirty = true;
      if (res.consumeTrophy) {
        if (combat.trophies > 0) {
          combat.trophies = Math.max(0, combat.trophies - 1);
          combat.silver += res.rewardSilver;
          combat.herbs += res.rewardHerbs;
          vfx.spawnBurst(
            NPC_SPOTS.miroslav.x,
            groundHeightAt(NPC_SPOTS.miroslav.x, NPC_SPOTS.miroslav.z) + 1.4,
            NPC_SPOTS.miroslav.z,
            16,
            0xf2d06b,
            4.2,
            1.0,
          );
        }
      } else {
        combat.silver += res.rewardSilver;
        combat.herbs += res.rewardHerbs;
      }
      if (res.costSilver > 0) {
        combat.silver = Math.max(0, combat.silver - res.costSilver);
      }
      if (narrative.progress.zoryanaHelped && combat.silver >= 20 && res.rewardHerbs === 2) {
        combat.silver = Math.max(0, combat.silver - 20);
      }
      if (res.spiritPactChoice === 'allied') {
        sense.shrineBuffTimer = Math.max(sense.shrineBuffTimer, 45);
        combat.navMark = Math.max(0, combat.navMark - 25);
        combat.shieldHp = Math.max(combat.shieldHp, 25);
        combat.shieldTimer = Math.max(combat.shieldTimer, 15);
        vfx.spawnBurst(0, groundHeightAt(0, -7.5) + 1.6, -7.5, 20, 0x38e89e, 5.0, 1.2);
      } else if (res.spiritPactChoice === 'banished') {
        combat.navMark = Math.min(100, combat.navMark + 22);
        vfx.spawnBurst(0, groundHeightAt(0, -7.5) + 1.6, -7.5, 20, 0xc9343a, 5.0, 1.2);
      }
      if (res.truceSealed) {
        const leshy = leshyBossRef;
        if (leshy) {
          leshy.pacified = true;
          leshy.nonHostile = false;
          leshy.hp = 0;
          vfx.spawnBurst(leshy.x, groundHeightAt(leshy.x, leshy.z) + 1.5, leshy.z, 26, 0x38e89e, 5.4, 1.25);
        }
        combat.trophies++;
        sense.resonanceStacks += 1;
        narrative.progress.leshySlain = true;
        narrative.progress.leshyPacified = true;
        narrative.progress.stage = 'endless';
        activeDialogue = null;
        activeCutscene = startCutscene('CS03');
        events.emit('cutscene_started', { id: 'CS03' });
        events.emit('contract_updated', { stage: 3, completed: false });
        maybeSpawnBarrowBoss();
      } else if (res.parleyHostile) {
        if (leshyBossRef) {
          leshyBossRef.nonHostile = false;
        }
        sense.leshyHostile = true;
        activeDialogue = res.next;
      } else {
        activeDialogue = res.next;
      }

      if (res.forgeRequested) {
        const tradeMult = getTradePriceMultiplier(notebook);
        const forgeCost = Math.round(80 * tradeMult);
        if (combat.silver >= forgeCost && combat.trophies >= 1) {
          combat.silver -= forgeCost;
          combat.trophies -= 1;
          combat.bladeTier++;
          heroRig?.setBlade(combat.blade, combat.bladeTier, true, combat.activeOil);
          sound.playHit('silver', true);
          pushCallout(`SILVER TIER ${combat.bladeTier}`, 'riposte', heroState.x, heroState.y + 2.0, heroState.z);
        } else {
          pushCallout(`NEED ${forgeCost}S + 1 TROPHY`, 'blocked', heroState.x, heroState.y + 1.9, heroState.z);
        }
      }

      if (res.notebookChanged) {
        notebookToastTimer = 4.8;
        chronicleDirty = true;
      }
      if (res.emittedEchoes.length > 0) {
        for (const ev of res.emittedEchoes) {
          if (!echoQueue.some((q) => q.id === ev.id)) {
            echoQueue.push(ev);
          }
        }
        refreshMaturedTags();
        chronicleDirty = true;
      }
      if (narrative.progress.act3Ending && narrative.progress.act3Ending !== 'none' && !res.next) {
        chronicleDirty = true;
        if (
          narrative.progress.act3Ending === 'finish' ||
          narrative.progress.act3Ending === 'rewrite' ||
          narrative.progress.act3Ending === 'vygon_charter' ||
          narrative.progress.act3Ending === 'yaga_ward' ||
          narrative.progress.act3Ending === 'fox_ledger'
        ) {
          currentMode = 'gameover';
          outcome = 'victory';
          document.body.dataset.state = 'gameover';
          input.clear();
          events.emit('state_changed', { mode: 'gameover' });
        }
      }
      const prev = loadSave();
      writeSave({
        ...prev,
        notebook,
        echoQueue,
        activeContracts: contractsBoard,
        dayCounter,
        act1KolobokOutcome: narrative.progress.act1KolobokOutcome,
        act2BrotherOutcome: narrative.progress.act2BrotherOutcome,
        act3Ending: narrative.progress.act3Ending,
        memoryPaid: narrative.progress.memoryPaid,
        foxBoonTaken: narrative.progress.foxBoonTaken,
      });

      input.setGameplayMouseEnabled(!activeDialogue && currentMode === 'playing');
      sound.playUiClick();
      emitHud();
    },
    closeDialogue() {
      activeDialogue = null;
      input.setGameplayMouseEnabled(currentMode === 'playing');
      emitHud();
    },
    skipCutscene() {
      if (!activeCutscene) return;
      const id = activeCutscene.id;
      activeCutscene = null;
      finishCutscene(id);
      emitHud();
    },
    resetCamera() {
      currentPreset = 'follow';
      cameraCtrl.resetBehindHero(heroState.yaw);
      hudDirty = true;
    },
    triggerInteract() {
      if (!performInteract()) {
        const pulse = triggerVedunSensePulse(sense, heroState.x, heroState.z);
        vfx.triggerSense(heroState.x, heroState.y, heroState.z);
        sound.playSense();
        if (pulse.revealedTracks.length > 0) {
          const nearestEcho = pulse.revealedTracks[pulse.revealedTracks.length - 1];
          const locEcho = getLocalizedTrackEcho(
            nearestEcho.id,
            nearestEcho.echoTitleEn,
            nearestEcho.echoTitleRu,
            nearestEcho.echoEn,
            nearestEcho.echoRu,
            activeSettings.language,
          );
          latestEchoWhisper = {
            title: locEcho.title,
            line: locEcho.line,
          };
          echoWhisperTimer = 4.6;
        }
        if (checkEchoAssembly(sense, combat)) {
          cursedChestVisual?.setState(true, sense.cursedChestOpened);
          if (companionWisp) companionWisp.root.visible = true;
          vfx.spawnBurst(heroState.x, heroState.y + 1.3, heroState.z, 24, 0x38e89e, 5.2, 1.2);
          pushCallout('RESONANCE +1 · CHEST UNSEALED!', 'heal', heroState.x, heroState.y + 2.3, heroState.z);
        }
        events.emit('sense_pulsed', { x: heroState.x, z: heroState.z, discoveries: pulse.discoveries });
        emitHud();
      }
    },
    awakenAtCampfire() {
      // Failure consequence from CONCEPT.md: awaken at campfire with time-of-day shift & Nav trophy toll
      outcome = 'none';
      const idx = TOD_ORDER.indexOf(currentTod);
      currentTod = TOD_ORDER[(idx + 1) % TOD_ORDER.length];
      dayCounter += 0.35;
      chronicleDirty = true;
      advanceEchoesAndChronicle(0.35, currentTod);
      applyTodImmediate(currentTod);
      combat.trophies = Math.max(0, combat.trophies - 1);
      combat.hp = combat.maxHp;
      combat.swallowCharges = 3;
      combat.attackPhase = 'idle';
      combat.attackTimer = 0;
      combat.comboWindowTimer = 0;
      combat.swingHitIds.clear();
      combat.hitstopTimer = 0;
      combat.trauma = 0;
      combat.lungeSpeed = 0;
      combat.invulnTimer = 0.6;
      combat.shieldHp = 0;
      combat.shieldTimer = 0;
      combat.counterBuffTimer = 0;
      signs.activeCastSign = null;
      signs.activeCastTimer = 0;
      Object.assign(abilities, createAbilitiesState());
      abilityLungeTimer = 0;
      lockedEnemyId = null;
      cameraCtrl.setTarget(null, null);
      currentStance = 'idle';
      latestCallout = null;
      calloutTimer = 0;
      acc = 0;
      input.clear();
      heroRig?.setStance('idle');
      heroRig?.setBlade(combat.blade, combat.bladeTier, false, combat.activeOil);
      const reset = createHeroLocomotionState(helloTuning.maxStamina, groundHeightAt, 3.2, 1.4);
      Object.assign(heroState, reset);
      resolvePositionOutsideObstacles(heroState, worldObstacles, 0.55, helloTuning.arenaRadius);
      heroState.groundY = groundHeightAt(heroState.x, heroState.z);
      heroState.y = heroState.groundY;
      syncPrevHero();
      currentMode = 'playing';
      document.body.dataset.state = 'playing';
      input.setGameplayMouseEnabled(true);
      events.emit('state_changed', { mode: 'playing' });
      emitHud();
    },
    enterEndlessHunt() {
      outcome = 'none';
      endlessWave++;
      narrative.progress.stage = 'endless';
      currentTod = endlessWave % 2 === 1 ? 'night' : 'dusk';
      applyTodImmediate(currentTod);
      combat.hp = combat.maxHp;
      combat.swallowCharges = 3;
      combat.attackPhase = 'idle';
      combat.attackTimer = 0;
      combat.comboWindowTimer = 0;
      combat.swingHitIds.clear();
      combat.hitstopTimer = 0;
      combat.trauma = 0;
      combat.lungeSpeed = 0;
      signs.activeCastSign = null;
      signs.activeCastTimer = 0;
      Object.assign(abilities, createAbilitiesState());
      abilityLungeTimer = 0;
      lockedEnemyId = null;
      cameraCtrl.setTarget(null, null);
      currentStance = 'idle';
      latestCallout = null;
      calloutTimer = 0;
      acc = 0;
      input.clear();
      heroRig?.setStance('idle');
      heroRig?.setBlade(combat.blade, combat.bladeTier, false, combat.activeOil);
      enemies = spawnEndlessWave(activeSettings.difficulty, endlessWave, rng, groundHeightAt);
      syncEnemyVisualPool();
      currentMode = 'playing';
      document.body.dataset.state = 'playing';
      input.setGameplayMouseEnabled(true);
      events.emit('state_changed', { mode: 'playing' });
      emitHud();
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      cancelScheduledFrame?.();
      cancelScheduledFrame = null;
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(compileTimerId);
      ro.disconnect();
      cameraCtrl.disposeOrbitControls();
      input.setWheelHandledByControls(false);
      zoryanaVisual?.dispose();
      miroslavVisual?.dispose();
      for (const rig of enemyVisuals.values()) rig.dispose();
      enemyVisuals.clear();
      vfx.dispose();
      herbLeavesInst.dispose();
      herbBudsInst.dispose();
      trackInst.dispose();
      herbGeo.dispose();
      herbBudGeo.dispose();
      herbMat.dispose();
      herbBudMat.dispose();
      trackGeo.dispose();
      trackMat.dispose();
      for (const echo of spiritEchoRigs) echo.dispose();
      for (const br of brazierRigs) br.dispose();
      for (const lr of loreRigs) lr.dispose();
      damVisual?.dispose();
      for (const r of barrowRuneVisuals) r.dispose();
      cursedChestVisual?.dispose();
      motivationRelicVisual?.dispose();
      companionWisp?.dispose();
      for (const g of totemGeos) g.dispose();
      for (const m of totemMats) m.dispose();
      composer = null;
      totemRigs.length = 0;
      totemGeos.length = 0;
      totemMats.length = 0;
      spiritEchoRigs.length = 0;
      brazierRigs.length = 0;
      loreRigs.length = 0;
      barrowRuneVisuals.length = 0;
      worldObstacles.length = 0;
      cachedMaturedTags.length = 0;
      telegraphsScratch.length = 0;
      staggersScratch.length = 0;
      trapsScratch.length = 0;
      enemies.length = 0;
      enemyById.clear();
      leshyBossRef = null;
      barrowBossRef = null;
      keyLight.shadow.map?.dispose();
      keyLight.shadow.map = null;
      heroRig?.dispose();
      livingWorld?.dispose();
      nestsAndVillage?.dispose();
      clearing?.dispose();
      atmosphere?.dispose();
      ktx2Pipeline?.dispose();
      texCacheHandle?.release();
      scene.background = null;
      scene.fog = null;
      scene.environment = null;
      scene.clear();
      renderer.renderLists.dispose();
      releaseThreeRenderer(poolHandle);
    },
  };
}
