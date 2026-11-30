import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  BlendFunction,
  BloomEffect,
  ChromaticAberrationEffect,
  EffectComposer,
  EffectPass,
  NoiseEffect,
  RenderPass,
  SMAAEffect,
  SMAAPreset,
  ToneMappingEffect,
  ToneMappingMode,
  VignetteEffect,
} from 'postprocessing';
import type { SoundEngine } from '../audio/soundEngine';
import type {
  AbilityId,
  BladeKind,
  DifficultyId,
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
  ABILITY_ORDER,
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
  type EnemyEntity,
  type EnemyKind,
} from '../systems/enemies';
import {
  createHeroLocomotionState,
  stepHeroLocomotion,
  type HeroLocomotionState,
} from '../systems/movement';
import { getLocalizedLoreNote, getLocalizedTrackEcho } from '../core/narrativeI18n';
import { evaluateQuestGraph, type QuestGraphSnapshot } from '../systems/questGraph';
import {
  BARROW_RELIC_SPOT,
  checkEchoAssembly,
  countActiveTotems,
  countLitBarrowRunes,
  countLitBraziers,
  createSenseState,
  CURSED_CHEST_SPOT,
  DAM_SPOT,
  findNearestInteractable,
  NPC_SPOTS,
  stepSenseState,
  triggerVedunSensePulse,
  tryActivateBarrowRune,
  tryClaimBarrowRelic,
  tryDrainDam,
  tryLightNearbyBraziers,
  tryOpenCursedChest,
  tryPurgeNearbyTotems,
  type NearbyInteractable,
  type SenseState,
} from '../systems/senseAndAlchemy';
import { spawnBarrowGuardian } from '../systems/enemies';
import { createSignsState, getSignPowerMultiplier, stepSigns, tryCastSign, type SignsState } from '../systems/signs';
import { CLEARING_OBSTACLES, groundHeightAt, isWaterAt, isWoodSurfaceAt, WATER_LEVEL } from '../world/terrain';
import { createAtmosphere } from './atmosphere';
import { createGhoulVisual, createLeshyVisual } from './creaturesMesh';
import { createClearingWorld } from './foliageAndWater';
import { createHeroVisual, type HeroStance } from './heroMesh';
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
import { afterDraw, detectSoftwareGl } from './softwareGl';
import { createAAATextureSuite } from './textures';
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

const _camDesired = new THREE.Vector3();
const _lookTarget = new THREE.Vector3();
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
  kind: 'enemy' | 'boss' | 'npc' | 'brazier' | 'totem' | 'campfire' | 'dam' | 'rune' | 'chest' | 'relic';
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
    | null;
  worldPrompt: WorldPromptInfo | null;
  activeDialogue: ActiveDialogue | null;
  activeCutscene: { id: CutsceneId; captionKey: 'cutscene1' | 'cutscene2' | 'cutscene3' | 'cutscene4' } | null;
  contractStage: ContractProgress['stage'];
  motivation: PlayerMotivationId;
  quest: QuestGraphSnapshot;
  loreNotes: { id: string; title: string; body: string; discovered: boolean }[];
  bestiary: BestiarySnapshot;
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
  triggerInteract(): void;
  awakenAtCampfire(): void;
  enterEndlessHunt(): void;
  dispose(): void;
}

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
}): HelloSceneController {
  const { container, seed, input, events, sound, onHudUpdate } = opts;
  const isSoftwareGl = detectSoftwareGl();
  const rng = createRng(seed);
  let activeSettings: GameSettings = opts.initialSettings;

  const renderer = new THREE.WebGLRenderer({
    antialias: !isSoftwareGl,
    powerPreference: 'high-performance',
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = isSoftwareGl ? THREE.ACESFilmicToneMapping : THREE.NoToneMapping;
  renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = !isSoftwareGl;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const width = Math.max(1, container.clientWidth || window.innerWidth);
  const height = Math.max(1, container.clientHeight || window.innerHeight);
  renderer.setSize(width, height);
  renderer.domElement.style.display = 'block';
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  renderer.domElement.setAttribute('data-testid', 'game-canvas');
  container.appendChild(renderer.domElement);
  input.setCanvasTarget(renderer.domElement);

  const scene = new THREE.Scene();
  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  const roomEnv = new RoomEnvironment();
  const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
  scene.environment = envTarget.texture;
  scene.environmentIntensity = 0.28;
  roomEnv.dispose();
  pmremGenerator.dispose();

  const camera = new THREE.PerspectiveCamera(50, width / height, 0.25, 160);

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
  scene.add(heroRimAccent);

  const textures = createAAATextureSuite(renderer.capabilities.getMaxAnisotropy(), seed);
  const atmosphere = createAtmosphere(textures.mistSprite, seed, textures.rayAlpha);
  scene.add(atmosphere.group);

  const clearing = createClearingWorld(textures, seed, isSoftwareGl);
  scene.add(clearing.group);

  const heroRig = createHeroVisual(textures.contactShadow, textures, isSoftwareGl);
  scene.add(heroRig.root);

  // NPCs in Village Hub
  const zoryanaVisual = createSlavicNpcVisual(textures.contactShadow, 'zoryana', textures, isSoftwareGl);
  zoryanaVisual.root.position.set(NPC_SPOTS.zoryana.x, groundHeightAt(NPC_SPOTS.zoryana.x, NPC_SPOTS.zoryana.z), NPC_SPOTS.zoryana.z);
  zoryanaVisual.root.rotation.y = NPC_SPOTS.zoryana.yaw;
  scene.add(zoryanaVisual.root);

  const miroslavVisual = createSlavicNpcVisual(textures.contactShadow, 'miroslav', textures, isSoftwareGl);
  miroslavVisual.root.position.set(NPC_SPOTS.miroslav.x, groundHeightAt(NPC_SPOTS.miroslav.x, NPC_SPOTS.miroslav.z), NPC_SPOTS.miroslav.z);
  miroslavVisual.root.rotation.y = NPC_SPOTS.miroslav.yaw;
  scene.add(miroslavVisual.root);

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
  let playerMotivation: PlayerMotivationId = savedProgress.motivation;
  const sense: SenseState = createSenseState(savedProgress.discoveredLoreIds);
  const bestiary = createBestiaryState();
  const narrative = new ContractNarrativeEngine(playerMotivation);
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

  // WoW-style spherical camera rig around hero
  let camOrbitYaw = Math.PI;
  let camOrbitPitch = 0.34;
  let camOrbitDist = helloTuning.cameraDistance;

  let enemies: EnemyEntity[] = createInitialEnemies(activeSettings.difficulty, groundHeightAt);
  const initLeshy = enemies.find((e) => e.id === 'leshy_boss');
  if (initLeshy) {
    initLeshy.nonHostile = !sense.leshyHostile && !narrative.progress.leshyPacified;
  }
  const enemyVisuals = new Map<string, SimpleVisualActor | { root: THREE.Group; update: (t: number) => void; dispose: () => void }>();

  const syncEnemyVisualPool = () => {
    // Dispose obsolete
    const activeIds = new Set(enemies.map((e) => e.id));
    for (const [id, rig] of enemyVisuals.entries()) {
      if (!activeIds.has(id)) {
        scene.remove(rig.root);
        rig.dispose();
        enemyVisuals.delete(id);
      }
    }
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (!enemyVisuals.has(e.id)) {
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
      }
    }
  };
  syncEnemyVisualPool();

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
  const spiritEchoRigs = sense.tracks.map((tr, idx) => {
    const echo = createSpiritEchoVisual(idx * 2.15);
    echo.root.position.set(tr.x, groundHeightAt(tr.x, tr.z) + 0.06, tr.z);
    echo.root.rotation.y = tr.yaw;
    scene.add(echo.root);
    return echo;
  });

  // 3 Cursed Nav Totems warding the Ancient Leshy in the northern barrow
  const totemGeos: THREE.BufferGeometry[] = [];
  const totemMats: THREE.Material[] = [];
  const totemRigs: TotemRig[] = sense.cursedTotems.map((tm, idx) => {
    const rig = buildCursedTotem({
      textures,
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
    scene.add(rig.group);
    return rig;
  });

  // 3 Zbruch Altar Braziers & 5 Birchbark Lore Posts / Carved Waystones
  const brazierRigs = sense.altarBraziers.map((br, idx) => {
    const rig = createAltarBrazierVisual(textures, idx * 1.7, isSoftwareGl);
    rig.root.position.set(br.x, groundHeightAt(br.x, br.z) - 0.02, br.z);
    rig.setLit(br.lit);
    scene.add(rig.root);
    return rig;
  });

  const loreRigs = sense.loreNotes.map((ln, idx) => {
    const rig = createBirchbarkLoreVisual(textures, idx * 2.1, isSoftwareGl, ln.kind ?? 'scroll');
    rig.root.position.set(ln.x, groundHeightAt(ln.x, ln.z) - 0.02, ln.z);
    rig.root.rotation.y = ln.yaw;
    rig.setDiscovered(ln.discovered);
    scene.add(rig.root);
    return rig;
  });

  // Act 2: Timber Weir Dam, 3 Sequential Barrow Runes, Cursed Barrow Chest, Motivation Relic & Allied Wisp
  const damVisual = createDamWeirVisual(textures, isSoftwareGl);
  damVisual.root.position.set(DAM_SPOT.x, groundHeightAt(DAM_SPOT.x, DAM_SPOT.z) - 0.1, DAM_SPOT.z);
  damVisual.root.rotation.y = 0.25;
  damVisual.setDrained(sense.damDrained);
  scene.add(damVisual.root);

  const barrowRuneVisuals = sense.barrowRunes.map((r) => {
    const rig = createBarrowRuneVisual(textures, r.order, isSoftwareGl);
    rig.root.position.set(r.x, groundHeightAt(r.x, r.z) - 0.02, r.z);
    rig.root.rotation.y = Math.atan2(-r.x, -7.5 - r.z);
    rig.setLit(r.lit);
    scene.add(rig.root);
    return rig;
  });

  const cursedChestVisual = createCursedChestVisual(textures, isSoftwareGl);
  cursedChestVisual.root.position.set(
    CURSED_CHEST_SPOT.x,
    groundHeightAt(CURSED_CHEST_SPOT.x, CURSED_CHEST_SPOT.z) - 0.02,
    CURSED_CHEST_SPOT.z,
  );
  cursedChestVisual.root.rotation.y = 0.45;
  cursedChestVisual.setState(sense.echoAssemblyDone, sense.cursedChestOpened);
  scene.add(cursedChestVisual.root);

  const motivationRelicVisual = createMotivationRelicVisual(textures, playerMotivation, isSoftwareGl);
  motivationRelicVisual.root.position.set(
    BARROW_RELIC_SPOT.x,
    groundHeightAt(BARROW_RELIC_SPOT.x, BARROW_RELIC_SPOT.z) - 0.02,
    BARROW_RELIC_SPOT.z,
  );
  motivationRelicVisual.setState(sense.damDrained && sense.barrowRunesSolved && !sense.barrowRelicClaimed, sense.barrowRelicClaimed);
  scene.add(motivationRelicVisual.root);

  const companionWisp = createSpiritEchoVisual(7.3);
  companionWisp.setDiscovered(true);
  companionWisp.root.scale.setScalar(0.55);
  companionWisp.root.visible = sense.echoAssemblyDone;
  scene.add(companionWisp.root);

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
    composer?.dispose();
    composer = null;

    if (isSoftwareGl || gfx === 'low') {
      targetBaseDpr = isSoftwareGl ? 1 : 0.85;
      currentDrsDpr = targetBaseDpr;
      renderer.setPixelRatio(currentDrsDpr);
      renderer.shadowMap.enabled = false;
      keyLight.castShadow = false;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      return;
    }

    targetBaseDpr = gfx === 'ultra' ? Math.min(window.devicePixelRatio, 1.75) : gfx === 'high' ? Math.min(window.devicePixelRatio, 1.25) : 1;
    currentDrsDpr = targetBaseDpr;
    renderer.setPixelRatio(currentDrsDpr);
    renderer.shadowMap.enabled = true;
    keyLight.castShadow = true;
    const shadowRes = gfx === 'ultra' ? 2048 : 1024;
    if (keyLight.shadow.mapSize.x !== shadowRes) {
      keyLight.shadow.mapSize.set(shadowRes, shadowRes);
      keyLight.shadow.map?.dispose();
      keyLight.shadow.map = null;
    }

    try {
      renderer.toneMapping = THREE.NoToneMapping;
      composer = new EffectComposer(renderer, { frameBufferType: THREE.HalfFloatType });
      composer.addPass(new RenderPass(scene, camera));
      const bloom = new BloomEffect({
        mipmapBlur: true,
        luminanceThreshold: 0.86,
        intensity: gfx === 'ultra' ? 0.78 : 0.6,
      });
      const toneMapping = new ToneMappingEffect({ mode: ToneMappingMode.ACES_FILMIC });
      const vignette = new VignetteEffect({ darkness: 0.52, offset: 0.24 });
      const filmNoise = new NoiseEffect({ blendFunction: BlendFunction.OVERLAY, premultiply: false });
      filmNoise.blendMode.opacity.value = gfx === 'ultra' ? 0.08 : 0.065;

      if (gfx === 'ultra' || gfx === 'high') {
        const ca = new ChromaticAberrationEffect({
          offset: new THREE.Vector2(0.00042, 0.00042),
          radialModulation: true,
          modulationOffset: 0.25,
        });
        const smaa = new SMAAEffect({ preset: gfx === 'ultra' ? SMAAPreset.HIGH : SMAAPreset.MEDIUM });
        composer.addPass(new EffectPass(camera, bloom, toneMapping, vignette, filmNoise, ca));
        composer.addPass(new EffectPass(camera, smaa));
      } else {
        composer.addPass(new EffectPass(camera, bloom, toneMapping, vignette, filmNoise));
      }
      composer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    } catch (err) {
      console.warn('[Vedun] PostFX fallback:', err);
      composer?.dispose();
      composer = null;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
    }
  };
  rebuildComposer(activeSettings.graphics);
  if (!isSoftwareGl) {
    renderer.compile(scene, camera);
  }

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
    clearing.fireLight.color.set(p.fireColor);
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
    heroRig.setStance(currentStance);
    heroRig.setBlade(combat.blade, combat.bladeTier, combat.attackPhase !== 'idle' || currentPreset !== 'follow', combat.activeOil);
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
  } else {
    heroRig.setStance('idle');
    heroRig.setBlade(combat.blade, combat.bladeTier, false, combat.activeOil);
  }

  const ro = new ResizeObserver((entries) => {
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
  ro.observe(container);

  let nearby: NearbyInteractable = null;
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
    const boss = enemies.find((e) => e.isBoss && !e.isBarrowBoss);
    const barrowBoss = enemies.find((e) => e.isBarrowBoss && e.hp > 0);
    const focused =
      (lockedEnemyId ? enemies.find((e) => e.id === lockedEnemyId && e.hp > 0) : null) ??
      pickNextTargetEnemy(enemies, heroState.x, heroState.z, null, false);
    const nearbyPrompt: SceneSnapshot['nearbyPrompt'] =
      nearby?.kind === 'npc'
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
                            : null;

    let worldPrompt: WorldPromptInfo | null = null;
    if (nearby) {
      let wx = heroState.x;
      let wz = heroState.z;
      if (nearby.kind === 'npc') {
        wx = NPC_SPOTS[nearby.npcId].x;
        wz = NPC_SPOTS[nearby.npcId].z;
      } else if (nearby.kind === 'leshy_parley') {
        const lSpot = enemies.find((e) => e.id === 'leshy_boss');
        wx = lSpot?.x ?? 5.4;
        wz = lSpot?.z ?? -13.5;
      } else if (nearby.kind === 'dam') {
        wx = DAM_SPOT.x;
        wz = DAM_SPOT.z;
      } else if (nearby.kind === 'barrow_rune') {
        wx = nearby.rune.x;
        wz = nearby.rune.z;
      } else if (nearby.kind === 'cursed_chest') {
        wx = CURSED_CHEST_SPOT.x;
        wz = CURSED_CHEST_SPOT.z;
      } else if (nearby.kind === 'barrow_relic') {
        wx = BARROW_RELIC_SPOT.x;
        wz = BARROW_RELIC_SPOT.z;
      } else if (nearby.kind === 'brazier') {
        wx = nearby.brazier.x;
        wz = nearby.brazier.z;
      } else if (nearby.kind === 'lore') {
        wx = nearby.lore.x;
        wz = nearby.lore.z;
      } else if (nearby.kind === 'herb') {
        wx = nearby.herb.x;
        wz = nearby.herb.z;
      } else if (nearby.kind === 'shrine') {
        wx = NPC_SPOTS.zbruchShrine.x;
        wz = NPC_SPOTS.zbruchShrine.z;
      } else if (nearby.kind === 'campfire') {
        wx = NPC_SPOTS.campfire.x;
        wz = NPC_SPOTS.campfire.z;
      }
      _lookTarget.set(wx, groundHeightAt(wx, wz) + 1.95, wz).project(camera);
      const inFront = _lookTarget.z < 1 && _lookTarget.z > -1;
      const xPct = Math.round(Math.max(14, Math.min(86, (_lookTarget.x * 0.5 + 0.5) * 100)) * 10) / 10;
      const yPct = Math.round(Math.max(16, Math.min(72, (-_lookTarget.y * 0.5 + 0.5) * 100)) * 10) / 10;
      worldPrompt = { xPct, yPct, visible: inFront };
    }

    const minimapBlips: MinimapBlip[] = [];
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (e.hp <= 0) continue;
      const dx = Number((e.x - heroState.x).toFixed(1));
      const dz = Number((e.z - heroState.z).toFixed(1));
      if (Math.hypot(dx, dz) <= 28) {
        minimapBlips.push({ dx, dz, kind: e.isBoss ? 'boss' : 'enemy' });
      }
    }
    for (const key of ['zoryana', 'miroslav'] as const) {
      const sp = NPC_SPOTS[key];
      const dx = Number((sp.x - heroState.x).toFixed(1));
      const dz = Number((sp.z - heroState.z).toFixed(1));
      if (Math.hypot(dx, dz) <= 28) minimapBlips.push({ dx, dz, kind: 'npc' });
    }
    for (const br of sense.altarBraziers) {
      if (br.lit) continue;
      const dx = Number((br.x - heroState.x).toFixed(1));
      const dz = Number((br.z - heroState.z).toFixed(1));
      if (Math.hypot(dx, dz) <= 28) minimapBlips.push({ dx, dz, kind: 'brazier' });
    }
    for (const tm of sense.cursedTotems) {
      if (tm.purged) continue;
      const dx = Number((tm.x - heroState.x).toFixed(1));
      const dz = Number((tm.z - heroState.z).toFixed(1));
      if (Math.hypot(dx, dz) <= 28) minimapBlips.push({ dx, dz, kind: 'totem' });
    }
    if (!sense.damDrained) {
      const dx = Number((DAM_SPOT.x - heroState.x).toFixed(1));
      const dz = Number((DAM_SPOT.z - heroState.z).toFixed(1));
      if (Math.hypot(dx, dz) <= 28) minimapBlips.push({ dx, dz, kind: 'dam' });
    }
    for (const r of sense.barrowRunes) {
      if (r.lit) continue;
      const dx = Number((r.x - heroState.x).toFixed(1));
      const dz = Number((r.z - heroState.z).toFixed(1));
      if (Math.hypot(dx, dz) <= 28) minimapBlips.push({ dx, dz, kind: 'rune' });
    }
    if (!sense.cursedChestOpened) {
      const dx = Number((CURSED_CHEST_SPOT.x - heroState.x).toFixed(1));
      const dz = Number((CURSED_CHEST_SPOT.z - heroState.z).toFixed(1));
      if (Math.hypot(dx, dz) <= 28) minimapBlips.push({ dx, dz, kind: 'chest' });
    }
    if (sense.damDrained && sense.barrowRunesSolved && !sense.barrowRelicClaimed) {
      const dx = Number((BARROW_RELIC_SPOT.x - heroState.x).toFixed(1));
      const dz = Number((BARROW_RELIC_SPOT.z - heroState.z).toFixed(1));
      if (Math.hypot(dx, dz) <= 28) minimapBlips.push({ dx, dz, kind: 'relic' });
    }
    {
      const dx = Number((NPC_SPOTS.campfire.x - heroState.x).toFixed(1));
      const dz = Number((NPC_SPOTS.campfire.z - heroState.z).toFixed(1));
      if (Math.hypot(dx, dz) <= 28) minimapBlips.push({ dx, dz, kind: 'campfire' });
    }

    const braziersLit = countLitBraziers(sense);
    const braziersTotal = sense.altarBraziers.length;
    const totemsTotal = sense.cursedTotems.length;
    const totemsRemaining = countActiveTotems(sense);
    const quest = evaluateQuestGraph(
      {
        motivation: playerMotivation,
        contract: narrative.progress,
        braziersLit,
        braziersTotal,
        totemsPurged: totemsTotal - totemsRemaining,
        totemsTotal,
        loreFound: sense.loreNotes.filter((n) => n.discovered).length,
      },
      activeSettings.language,
    );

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
        svarog: Number(signs.cooldowns.svarog.toFixed(1)),
        veles: Number(signs.cooldowns.veles.toFixed(1)),
        makosh: Number(signs.cooldowns.makosh.toFixed(1)),
        mara: Number(signs.cooldowns.mara.toFixed(1)),
      },
      signMaxCooldowns: {
        svarog: signsTuning.svarog.cooldown,
        veles: signsTuning.veles.cooldown,
        makosh: signsTuning.makosh.cooldown,
        mara: signsTuning.mara.cooldown,
      },
      lightCooldown: Number(combat.lightCooldown.toFixed(2)),
      lightMaxCooldown: combat.lightMaxCooldown,
      heavyCooldown: Number(combat.heavyCooldown.toFixed(1)),
      heavyMaxCooldown: combat.heavyMaxCooldown,
      abilityCooldowns: {
        whirlwind: Number(abilities.cooldowns.whirlwind.toFixed(1)),
        lunge: Number(abilities.cooldowns.lunge.toFixed(1)),
        perun: Number(abilities.cooldowns.perun.toFixed(1)),
        nav_ritual: Number(abilities.cooldowns.nav_ritual.toFixed(1)),
      },
      abilityMaxCooldowns: {
        whirlwind: signsTuning.abilities.whirlwind.cooldown,
        lunge: signsTuning.abilities.lunge.cooldown,
        perun: signsTuning.abilities.perun.cooldown,
        nav_ritual: signsTuning.abilities.nav_ritual.cooldown,
      },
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
      loreNotes: sense.loreNotes.map((n) => {
        const loc = getLocalizedLoreNote(n.id, n.titleEn, n.titleRu, n.bodyEn, n.bodyRu, activeSettings.language);
        return {
          id: n.id,
          title: loc.title,
          body: loc.body,
          discovered: n.discovered,
        };
      }),
      bestiary: getBestiarySnapshot(bestiary),
      minimapBlips,
      heroX: Number(heroState.x.toFixed(2)),
      heroZ: Number(heroState.z.toFixed(2)),
      cameraYaw: Number(camOrbitYaw.toFixed(3)),
      movedDistance: Number(heroState.totalDistance.toFixed(2)),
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
      const boss = enemies.find((e) => e.isBoss && e.hp > 0);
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
      !enemies.some((e) => e.isBarrowBoss)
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
      activeDialogue = narrative.startNpcDialogue('shrine', activeSettings.language);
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

  const handleEnemyKills = (kills: { id: string; kind: EnemyKind; x: number; z: number; silver: number; isBoss: boolean }[]) => {
    for (const k of kills) {
      combat.slainCount++;
      combat.silver += k.silver;
      recordBestiaryKill(bestiary, k.kind);
      vfx.spawnBurst(k.x, groundHeightAt(k.x, k.z) + 0.8, k.z, k.isBoss ? 34 : 18, k.isBoss ? 0xf28c28 : 0xc9343a, 5.5, 1.3);
      events.emit('enemy_died', k);
      if (k.isBoss) {
        const killedEntity = enemies.find((e) => e.id === k.id);
        if (killedEntity?.isBarrowBoss) {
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

  const executeAbility = (ability: AbilityId): boolean => {
    if (currentMode !== 'playing' || activeDialogue || activeCutscene) return false;
    if (input.isCameraSteering()) {
      heroState.yaw = camOrbitYaw;
    } else if (lockedEnemyId) {
      const tgt = enemies.find((e) => e.id === lockedEnemyId && e.hp > 0);
      const maxRange = ability === 'perun' ? 11.0 : 5.5;
      if (tgt && Math.hypot(tgt.x - heroState.x, tgt.z - heroState.z) <= maxRange) {
        heroState.yaw = Math.atan2(tgt.x - heroState.x, tgt.z - heroState.z);
      }
    }

    const castRes = tryCastAbility(abilities, combat, heroState.stamina, ability);
    if (!castRes.cast) return false;

    heroState.stamina -= castRes.staminaCost;
    heroRig.setBlade(combat.blade, combat.bladeTier, true, combat.activeOil);
    sound.playAbility(ability);
    events.emit('ability_cast', { ability, x: heroState.x, z: heroState.z });

    if (ability === 'lunge') {
      abilityLungeTimer = 0.22;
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
      const hitEnemy = enemies.find((e) => e.id === h.id);
      if (hitEnemy) recordBestiaryEncounter(bestiary, hitEnemy.kind);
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
    if (impact.healedAmount > 0) {
      pushCallout(`+${impact.healedAmount} HP`, 'heal', heroState.x, heroState.y + 2.0, heroState.z);
    }

    handleEnemyKills(impact.kills);
    hudDirty = true;
    return true;
  };

  const performInteract = (): boolean => {
    const leshySpot = enemies.find((e) => e.id === 'leshy_boss');
    nearby = findNearestInteractable(sense, heroState.x, heroState.z, leshySpot);
    if (!nearby) return false;
    if (nearby.kind === 'npc') {
      activeDialogue = narrative.startNpcDialogue(nearby.npcId, activeSettings.language, combat.trophies, {
        resonanceStacks: sense.resonanceStacks,
        silver: combat.silver,
      });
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
      });
      input.setGameplayMouseEnabled(false);
      sound.playUiClick();
      events.emit('npc_talked', { npcId: 'leshy' });
      emitHud();
      return true;
    }
    if (nearby.kind === 'dam') {
      if (tryDrainDam(sense, combat)) {
        clearing.setDrained(true);
        damVisual.setDrained(true);
        motivationRelicVisual.setState(sense.damDrained && sense.barrowRunesSolved && !sense.barrowRelicClaimed, sense.barrowRelicClaimed);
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
          motivationRelicVisual.setState(sense.damDrained && sense.barrowRunesSolved && !sense.barrowRelicClaimed, sense.barrowRelicClaimed);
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
        cursedChestVisual.setState(true, true);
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
        motivationRelicVisual.setState(false, true);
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
      } else if (narrative.progress.spiritPact === 'none') {
        activeDialogue = narrative.startNpcDialogue('shrine', activeSettings.language);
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
      emitHud();
      return true;
    }
    return false;
  };

  let disposed = false;
  let rafId = 0;
  let timeoutId = 0;
  let lastNow = performance.now();
  let acc = 0;
  let elapsed = 0;
  let hudTimer = 0;
  let hudDirty = false;
  const FIXED_STEP = 1 / 60;
  const useAfterDraw = isSoftwareGl || new URLSearchParams(window.location.search).get('pace') === '1';

  const scheduleNext = () => {
    if (disposed) return;
    if (useAfterDraw) {
      afterDraw(renderer, tick, (id) => {
        timeoutId = id;
      });
    } else {
      rafId = window.requestAnimationFrame(tick);
    }
  };

  const telegraphsScratch: { x: number; y: number; z: number; radius: number; progress: number }[] = [];
  const staggersScratch: { x: number; y: number; z: number; radius: number }[] = [];
  const trapsScratch: { x: number; y: number; z: number; radius: number }[] = [];
  let ambientThrottleFrame = 0;

  let camFollowDamp = 13.0;
  const tick = () => {
    if (disposed) return;
    const now = performance.now();
    const rawDt = Math.min((now - lastNow) / 1000, 0.05);
    lastNow = now;
    elapsed += rawDt;

    // Adaptive Dynamic Resolution Scaling (DRS) keeps frame pacing crisp under heavy GPU shaders
    if (!isSoftwareGl && activeGraphics !== 'low' && currentMode === 'playing') {
      drsFrames++;
      drsDtSum += rawDt;
      if (drsFrames >= 24) {
        const avgDt = drsDtSum / drsFrames;
        let nextDpr = currentDrsDpr;
        if (avgDt > 0.026 && currentDrsDpr > 0.85) {
          nextDpr = Math.max(0.85, Number((currentDrsDpr - 0.1).toFixed(2)));
        } else if (avgDt < 0.0155 && currentDrsDpr < targetBaseDpr) {
          nextDpr = Math.min(targetBaseDpr, Number((currentDrsDpr + 0.05).toFixed(2)));
        }
        if (nextDpr !== currentDrsDpr) {
          currentDrsDpr = nextDpr;
          renderer.setPixelRatio(currentDrsDpr);
          composer?.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
        }
        drsFrames = 0;
        drsDtSum = 0;
      }
    }

    input.pollGamepad(rawDt);
    if (combat.hitstopTimer <= 0) {
      input.tick(rawDt);
    }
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
    }
    if (echoWhisperTimer > 0) {
      echoWhisperTimer = Math.max(0, echoWhisperTimer - rawDt);
    }
    if (magicLightTimer > 0) {
      magicLightTimer = Math.max(0, magicLightTimer - rawDt);
      magicLight.intensity = magicLightTimer * 9.0;
    } else {
      magicLight.intensity = 0;
    }

    if (currentMode === 'playing' && !activeDialogue && !activeCutscene) {
      const orb = input.consumeOrbitDelta();
      if (orb.dx !== 0 || orb.dy !== 0) {
        camOrbitYaw -= orb.dx * 0.0055;
        camOrbitPitch = Math.max(0.14, Math.min(1.06, camOrbitPitch + orb.dy * 0.0042));
      }
      const wh = input.consumeWheelDelta();
      if (wh !== 0) {
        camOrbitDist = Math.max(3.8, Math.min(12.5, camOrbitDist + wh * 0.004));
      }
      if (input.consumeTargetLock()) {
        const nextTgt = pickNextTargetEnemy(enemies, heroState.x, heroState.z, lockedEnemyId, true);
        lockedEnemyId = nextTgt ? nextTgt.id : null;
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
        applyTodImmediate(currentTod);
        events.emit('tod_changed', { tod: currentTod });
        emitHud();
      }

      if (input.consume('switch_blade')) {
        combat.blade = combat.blade === 'silver' ? 'steel' : 'silver';
        sound.playSwing(combat.blade, false);
        heroRig.setBlade(combat.blade, combat.bladeTier, true, combat.activeOil);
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
      while (acc >= FIXED_STEP) {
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
              if (en.hp > 0 && Math.hypot(en.x - heroState.x, en.z - heroState.z) <= 8.5) {
                recordBestiaryWeakness(bestiary, en.kind);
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
              cursedChestVisual.setState(true, sense.cursedChestOpened);
              companionWisp.root.visible = true;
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
              const hitEnemy = enemies.find((e) => e.id === h.id);
              if (hitEnemy) recordBestiaryEncounter(bestiary, hitEnemy.kind);
              vfx.spawnBurst(h.x, groundHeightAt(h.x, h.z) + 0.9, h.z, 12, castRes.sign === 'svarog' ? 0xf28c28 : 0x72e2f8, 4.4, 1.0);
              pushCallout(`${h.damage}`, h.crit ? 'crit' : 'hit', h.x, groundHeightAt(h.x, h.z) + 1.9, h.z);
              events.emit('combat_hit', { x: h.x, z: h.z, damage: h.damage, blade: combat.blade, crit: h.crit, genus: h.genus });
            }
            // Active Zbruch Shrine combat resonance & micro-ward if casting near the idol
            if (Math.hypot(heroState.x, heroState.z + 7.5) < 5.6) {
              sense.shrineBuffTimer = Math.max(sense.shrineBuffTimer, 18);
              combat.shieldHp = Math.max(combat.shieldHp, 15);
              combat.shieldTimer = Math.max(combat.shieldTimer, 8);
              heroState.stamina = Math.min(helloTuning.maxStamina, heroState.stamina + 20);
              vfx.spawnBurst(0, groundHeightAt(0, -7.5) + 1.4, -7.5, 16, 0xf2b44c, 4.8, 1.1);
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
          // Align swing cleanly to camera facing when steering with RMB or toward locked enemy
          if (input.isCameraSteering()) {
            heroState.yaw = camOrbitYaw;
          } else if (lockedEnemyId) {
            const tgt = enemies.find((e) => e.id === lockedEnemyId && e.hp > 0);
            if (tgt && Math.hypot(tgt.x - heroState.x, tgt.z - heroState.z) < 4.5) {
              heroState.yaw = Math.atan2(tgt.x - heroState.x, tgt.z - heroState.z);
            }
          }
          const resAtk = tryStartAttack(combat, wantHeavy, heroState.stamina);
          if (resAtk.started) {
            heroState.stamina -= resAtk.staminaSpent;
            heroRig.setBlade(combat.blade, combat.bladeTier, true, combat.activeOil);
            sound.playSwing(combat.blade, wantHeavy);
            events.emit('combat_swing', { blade: combat.blade, combo: combat.comboIndex, heavy: wantHeavy });
            hudDirty = true;
          }
        }

        // Virtual thumbstick + Keyboard WASD movement (camera-relative + WoW dual-mouse LMB+RMB steering)
        const stick = input.getVirtualStick();
        const dualForward = input.isDualMouseForward();
        const kForward = dualForward ? 1 : (input.isHeld('move_forward') ? 1 : 0) - (input.isHeld('move_back') ? 1 : 0);
        const kRight = (input.isHeld('move_right') ? 1 : 0) - (input.isHeld('move_left') ? 1 : 0);
        const forward = Math.max(-1, Math.min(1, kForward - stick.y));
        const right = Math.max(-1, Math.min(1, kRight + stick.x));
        const dashPressed = input.consume('dash');
        const jumpPressed = input.consume('jump');
        const jumpHeld = input.isHeld('jump');
        const steerWithCamera = input.isCameraSteering() || dualForward;

        if ((forward !== 0 || right !== 0 || dashPressed || jumpPressed || steerWithCamera) && currentPreset !== 'follow') {
          currentPreset = 'follow';
          currentStance = 'idle';
          heroRig.setStance('idle');
        }

        prevHeroX = heroState.x;
        prevHeroY = heroState.y;
        prevHeroZ = heroState.z;
        prevHeroYaw = heroState.yaw;

        const res = stepHeroLocomotion(
          heroState,
          {
            forward,
            right,
            cameraYaw: camOrbitYaw,
            steerWithCamera,
            dashPressed,
            jumpPressed,
            jumpHeld,
            lungeSpeed: abilityLungeTimer > 0 ? 14.0 : combat.lungeSpeed,
            lungeDirX: Math.sin(heroState.yaw),
            lungeDirZ: Math.cos(heroState.yaw),
          },
          FIXED_STEP,
          helloTuning,
          groundHeightAt,
          CLEARING_OBSTACLES,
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
            const hitEnemy = enemies.find((e) => e.id === h.id);
            if (hitEnemy) recordBestiaryEncounter(bestiary, hitEnemy.kind);
            if (h.blocked) {
              sound.playHurt(true);
              vfx.spawnBurst(h.x, groundHeightAt(h.x, h.z) + 1.0, h.z, 10, 0xffe49e, 4.5, 0.8);
              pushCallout('BLOCKED [F]', 'blocked', h.x, groundHeightAt(h.x, h.z) + 1.9, h.z);
            } else {
              sound.playHit(combat.blade, h.crit);
              if (hadCounter || h.crit) {
                heroState.stamina = Math.min(helloTuning.maxStamina, heroState.stamina + (hadCounter ? 8 : 4));
              }
              if (hadCounter) {
                combat.hp = Math.min(combat.maxHp, combat.hp + 4);
                vfx.spawnBurst(h.x, groundHeightAt(h.x, h.z) + 1.15, h.z, 8, 0xfff0b8, 6.2, 0.9);
              }
              combat.hitstopTimer = Math.max(combat.hitstopTimer, hadCounter ? 0.085 : h.finisher ? 0.075 : spec.hitstop);
              combat.trauma = Math.min(1, combat.trauma + spec.trauma + (hadCounter ? 0.2 : h.finisher ? 0.14 : 0));
              vfx.spawnBurst(
                h.x,
                groundHeightAt(h.x, h.z) + 1.0,
                h.z,
                h.crit || h.finisher ? 18 : 11,
                hadCounter ? 0xf2d06b : h.finisher ? 0xf28c28 : combat.blade === 'silver' ? 0x9ce2ff : 0xc9343a,
                5.2,
                1.0,
              );
              magicLight.color.setHex(hadCounter ? 0xf2d06b : combat.blade === 'silver' ? 0x82d6ff : 0xf28c28);
              magicLight.position.set(h.x, groundHeightAt(h.x, h.z) + 1.3, h.z);
              magicLightTimer = 0.24;
              pushCallout(
                hadCounter
                  ? `RIPOSTE ${h.damage}!`
                  : h.finisher
                    ? `FINISHER ${h.damage}!`
                    : h.crit
                      ? `CRIT ${h.damage}!`
                      : `${h.damage}`,
                hadCounter ? 'riposte' : h.crit || h.finisher ? 'crit' : 'hit',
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

        const leshySpot = enemies.find((e) => e.id === 'leshy_boss');
        nearby = findNearestInteractable(sense, heroState.x, heroState.z, leshySpot);
        acc -= FIXED_STEP;
      }
    }

    // Update environmental Foley audio context (campfire crackle vs forest wind)
    const nearCampfire =
      Math.hypot(heroState.x - NPC_SPOTS.campfire.x, heroState.z - NPC_SPOTS.campfire.z) < 4.2;
    sound.setAmbientContext({
      tod: currentTod,
      nearCampfire: currentMode === 'playing' && nearCampfire,
    });

    // Compute subtle Look-At Head IK yaw toward nearest NPC / Shrine / Focused Enemy
    const focusedEnemy =
      (lockedEnemyId ? enemies.find((e) => e.id === lockedEnemyId && e.hp > 0) : null) ??
      pickNextTargetEnemy(enemies, heroState.x, heroState.z, null, false);
    if (lockedEnemyId && (!focusedEnemy || focusedEnemy.id !== lockedEnemyId)) {
      lockedEnemyId = null;
    }

    let lookTargetX: number | null = null;
    let lookTargetZ: number | null = null;
    const distZor = Math.hypot(NPC_SPOTS.zoryana.x - heroState.x, NPC_SPOTS.zoryana.z - heroState.z);
    const distMir = Math.hypot(NPC_SPOTS.miroslav.x - heroState.x, NPC_SPOTS.miroslav.z - heroState.z);
    if (distZor < 5.5 && distZor <= distMir) {
      lookTargetX = NPC_SPOTS.zoryana.x;
      lookTargetZ = NPC_SPOTS.zoryana.z;
    } else if (distMir < 5.5) {
      lookTargetX = NPC_SPOTS.miroslav.x;
      lookTargetZ = NPC_SPOTS.miroslav.z;
    } else if (focusedEnemy && Math.hypot(focusedEnemy.x - heroState.x, focusedEnemy.z - heroState.z) < 9.5) {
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

    // Update visuals
    heroRig.update({
      x: renderHeroX,
      y: renderHeroY,
      z: renderHeroZ,
      yaw: renderHeroYaw,
      gaitPhase: heroState.gaitPhase,
      isMoving: heroState.isMoving && currentMode === 'playing',
      isDashing: heroState.isDashing && currentMode === 'playing',
      moveSpeed: Math.hypot(heroState.vx, heroState.vz),
      walkSpeed: helloTuning.walkSpeed,
      isGrounded: heroState.isGrounded,
      squashY: heroState.squashY,
      attackPhase: combat.attackPhase,
      attackProgress: activeProg,
      comboIndex: combat.comboIndex,
      attackHeavy: combat.attackHeavy,
      castingSign: signs.activeCastSign,
      activeAbility: abilities.activeAbility,
      abilityProgress:
        abilities.activeAbility && abilities.activeDuration > 0
          ? 1 - Math.max(0, Math.min(1, abilities.activeTimer / abilities.activeDuration))
          : 0,
      hurtFlash: combat.invulnTimer > 0.28,
      lookYaw: heroLookYaw,
      nearCampfire,
      isTalking: activeDialogue?.npcId === 'shrine',
      activeOil: combat.activeOil,
      tod: currentTod,
      dt: rawDt,
    });

    ambientThrottleFrame++;
    const calcNpcLookYaw = (nx: number, nz: number, baseYaw: number): number | undefined => {
      if (Math.hypot(heroState.x - nx, heroState.z - nz) > 5.8) return undefined;
      let d = (Math.atan2(heroState.x - nx, heroState.z - nz) - baseYaw) % (Math.PI * 2);
      if (d > Math.PI) d -= Math.PI * 2;
      if (d < -Math.PI) d += Math.PI * 2;
      return d;
    };
    const zoryanaDist = Math.hypot(heroState.x - NPC_SPOTS.zoryana.x, heroState.z - NPC_SPOTS.zoryana.z);
    if (zoryanaDist <= 26 || (ambientThrottleFrame & 3) === 0) {
      zoryanaVisual.update(elapsed, {
        lookAtHeroYaw: calcNpcLookYaw(NPC_SPOTS.zoryana.x, NPC_SPOTS.zoryana.z, NPC_SPOTS.zoryana.yaw),
        isTalking: activeDialogue?.npcId === 'zoryana',
      });
    }
    const miroslavDist = Math.hypot(heroState.x - NPC_SPOTS.miroslav.x, heroState.z - NPC_SPOTS.miroslav.z);
    if (miroslavDist <= 26 || (ambientThrottleFrame & 3) === 1) {
      miroslavVisual.update(elapsed, {
        lookAtHeroYaw: calcNpcLookYaw(NPC_SPOTS.miroslav.x, NPC_SPOTS.miroslav.z, NPC_SPOTS.miroslav.yaw),
        isTalking: activeDialogue?.npcId === 'miroslav',
      });
    }

    telegraphsScratch.length = 0;
    staggersScratch.length = 0;
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      const rig = enemyVisuals.get(e.id);
      if (!rig) continue;
      rig.root.position.set(e.x, e.y, e.z);
      rig.root.rotation.y = e.yaw;
      rig.root.visible = e.koFade > 0.03;
      rig.root.scale.setScalar(e.hp <= 0 ? Math.max(0.05, e.koFade) : 1);
      rig.root.rotation.x = e.hp <= 0 ? (1 - e.koFade) * 1.15 : 0;
      const enemyDist = Math.hypot(e.x - heroState.x, e.z - heroState.z);
      if (currentMode === 'playing' && e.hp > 0 && enemyDist <= 8.5) {
        if (recordBestiaryEncounter(bestiary, e.kind)) hudDirty = true;
      }
      // Distance LOD: simplify articulated legs/secondary animation beyond 20m, skip updates past 28m
      if ('update' in rig && (enemyDist <= 28 || e.hp <= 0 || e.hitFlashTimer > 0)) {
        (rig as SimpleVisualActor).update(elapsed, {
          hitFlash: e.hitFlashTimer > 0,
          windup: e.phase === 'windup',
          burning: e.burnTimer > 0,
          stridePhase: e.stridePhase,
          moveSpeed: e.moveSpeed,
          isTurningInPlace: e.isTurningInPlace,
          lodFar: enemyDist > 20,
        });
      }
      if (e.hp > 0 && e.phase === 'windup') {
        telegraphsScratch.push({
          x: e.telegraphX,
          y: groundHeightAt(e.telegraphX, e.telegraphZ),
          z: e.telegraphZ,
          radius: e.telegraphRadius,
          progress: e.telegraphProgress,
        });
      }
      if (e.hp > 0 && e.phase === 'staggered') {
        staggersScratch.push({
          x: e.x,
          y: groundHeightAt(e.x, e.z),
          z: e.z,
          radius: e.isBoss ? 1.75 : 1.05,
        });
      }
    }

    trapsScratch.length = 0;
    for (let i = 0; i < signs.traps.length; i++) {
      const tr = signs.traps[i];
      trapsScratch.push({ x: tr.x, y: groundHeightAt(tr.x, tr.z), z: tr.z, radius: tr.radius });
    }

    vfx.update({
      dt: rawDt,
      elapsed,
      heroX: heroState.x,
      heroY: heroState.y,
      heroZ: heroState.z,
      heroYaw: heroState.yaw,
      blade: combat.blade,
      attackActive: combat.attackPhase === 'active',
      attackHeavy: combat.attackHeavy,
      attackProgress: activeProg,
      comboIndex: combat.comboIndex,
      shieldActive: combat.shieldHp > 0,
      counterReady: combat.counterBuffTimer > 0,
      targetPos: focusedEnemy
        ? {
            x: focusedEnemy.x,
            y: focusedEnemy.y,
            z: focusedEnemy.z,
            scale: focusedEnemy.isBoss ? 1.85 : 1.0,
            locked: focusedEnemy.id === lockedEnemyId,
          }
        : null,
      telegraphs: telegraphsScratch,
      staggers: staggersScratch,
      traps: trapsScratch,
    });

    // Update InstancedMesh herbs, sense track relics & cursed Nav totems
    const herbScale = sense.auraTimer > 0 ? 1.38 : 1.0;
    for (let i = 0; i < sense.herbs.length; i++) {
      const h = sense.herbs[i];
      const gy = herbGroundY[i] ?? 0;
      const baseRot = elapsed * 0.45 + i;
      if (h.gathered) {
        _herbDummy.position.set(0, -50, 0);
        _herbDummy.scale.setScalar(0.001);
        _herbDummy.updateMatrix();
        herbBudsInst.setMatrixAt(i, _herbDummy.matrix);
        for (let b = 0; b < 4; b++) {
          herbLeavesInst.setMatrixAt(i * 4 + b, _herbDummy.matrix);
        }
      } else {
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
    }
    herbBudsInst.instanceMatrix.needsUpdate = true;
    herbLeavesInst.instanceMatrix.needsUpdate = true;
    const senseOn = sense.auraTimer > 0;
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
      const d = Math.hypot(tr.x - heroState.x, tr.z - heroState.z);
      if (d <= 16 || senseOn || (d <= 28 && ((ambientThrottleFrame + i) & 1) === 0)) {
        echo.update(elapsed, senseOn);
      }
    }
    for (let i = 0; i < totemRigs.length; i++) {
      const tm = sense.cursedTotems[i];
      const d = tm ? Math.hypot(tm.x - heroState.x, tm.z - heroState.z) : 0;
      if (d <= 18 || (d <= 30 && ((ambientThrottleFrame + i) & 1) === 0)) {
        totemRigs[i].update(elapsed);
      }
    }
    for (let i = 0; i < brazierRigs.length; i++) {
      const br = brazierRigs[i];
      const d = Math.hypot(br.root.position.x - heroState.x, br.root.position.z - heroState.z);
      if (d <= 18 || (d <= 30 && ((ambientThrottleFrame + i) & 1) === 0)) {
        br.update(elapsed, d <= 18 && activeGraphics !== 'low');
      } else {
        br.update(elapsed, false);
      }
    }
    for (let i = 0; i < loreRigs.length; i++) {
      const lr = loreRigs[i];
      const d = Math.hypot(lr.root.position.x - heroState.x, lr.root.position.z - heroState.z);
      if (d <= 18 || senseOn || (d <= 28 && ((ambientThrottleFrame + i) & 1) === 0)) {
        lr.update(elapsed, senseOn);
      }
    }
    damVisual.update(elapsed, senseOn);
    for (let i = 0; i < barrowRuneVisuals.length; i++) {
      barrowRuneVisuals[i].update(elapsed, senseOn);
    }
    cursedChestVisual.update(elapsed, senseOn);
    motivationRelicVisual.update(elapsed, senseOn);
    if (sense.echoAssemblyDone) {
      companionWisp.root.visible = true;
      const orbAngle = elapsed * 1.35;
      companionWisp.root.position.set(
        renderHeroX + Math.cos(orbAngle) * 1.15,
        renderHeroY + 0.95 + Math.sin(elapsed * 2.1) * 0.12,
        renderHeroZ + Math.sin(orbAngle) * 1.15,
      );
      companionWisp.update(elapsed, true);
    }

    const p = TOD_MAP[currentTod];
    // Keep directional shadow frustum tightly centered on hero for sharper shadows at lower mapSize
    if (keyLight.castShadow) {
      keyLight.target.position.set(renderHeroX, 0, renderHeroZ);
      keyLight.position.set(
        renderHeroX + p.keyPosition[0] * 0.72,
        p.keyPosition[1] * 0.85,
        renderHeroZ + p.keyPosition[2] * 0.72,
      );
    }
    clearingSpot.position.set(renderHeroX + 0.4, renderHeroY + 11.5, renderHeroZ + 0.35);
    clearingSpot.target.position.set(renderHeroX, renderHeroY + 0.9, renderHeroZ);

    // Sculpt hero silhouette & armor bevels with dynamic back-rim accent opposite camera vector
    const rimDirX = renderHeroX - camera.position.x;
    const rimDirZ = renderHeroZ - camera.position.z;
    const rimLen = Math.hypot(rimDirX, rimDirZ) || 1;
    heroRimAccent.position.set(
      renderHeroX + (rimDirX / rimLen) * 2.15,
      renderHeroY + 2.05,
      renderHeroZ + (rimDirZ / rimLen) * 2.15,
    );
    const fireDist = Math.hypot(renderHeroX, renderHeroZ);
    const warmMix = Math.max(0, 1 - fireDist / 10);
    _tmpColorA.set(p.rimColor).lerp(_tmpColorB.setHex(0xf29f4b), warmMix * 0.62);
    heroRimAccent.color.copy(_tmpColorA);
    heroRimAccent.intensity = (currentTod === 'night' ? 1.35 : currentTod === 'dusk' ? 1.15 : 0.88) + warmMix * 0.35;
    clearing.update(elapsed, p.fireIntensity, currentTod, renderHeroX, renderHeroZ);
    atmosphere.update(elapsed, {
      skyZenith: p.skyZenith,
      skyHorizon: p.skyHorizon,
      cloudTint: p.cloudTint,
      sunGlow: p.sunGlow,
      keyDirection: p.keyPosition,
      rayColor: p.rayColor,
      rayOpacity: p.rayOpacity,
      moonVisible: p.moonVisible,
    });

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
      // Spherical WoW orbit camera behind camOrbitYaw with ground collision safety & interpolated hero anchor
      const horizDist = Math.cos(camOrbitPitch) * camOrbitDist;
      const vertOffset = Math.sin(camOrbitPitch) * camOrbitDist + 1.35;
      const desiredX = renderHeroX - Math.sin(camOrbitYaw) * horizDist;
      const desiredZ = renderHeroZ - Math.cos(camOrbitYaw) * horizDist;
      const groundAtCam = groundHeightAt(desiredX, desiredZ);
      const desiredY = Math.max(groundAtCam + 0.95, renderHeroY + vertOffset);
      _camDesired.set(desiredX, desiredY, desiredZ);
      _lookTarget.set(
        renderHeroX + Math.sin(camOrbitYaw) * 0.85,
        renderHeroY + helloTuning.cameraTargetY,
        renderHeroZ + Math.cos(camOrbitYaw) * 0.85,
      );
    }

    const targetDamp = input.isCameraSteering() || input.isCameraFreeLook() ? 19.0 : 13.0;
    camFollowDamp += (targetDamp - camFollowDamp) * (1 - Math.exp(-10 * rawDt));
    const damp = currentPreset === 'follow'
      ? 1 - Math.exp(-camFollowDamp * rawDt)
      : 0.25;
    camPos.lerp(_camDesired, damp);
    camLook.lerp(_lookTarget, damp);
    camera.position.copy(camPos);
    if (combat.trauma > 0.01 && currentMode === 'playing') {
      const shake = combat.trauma * combat.trauma * 0.22;
      camera.position.x += Math.sin(elapsed * 47) * shake;
      camera.position.y += Math.cos(elapsed * 53) * shake;
    }
    camera.lookAt(camLook);
    clearing.updateLods(camera);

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
      ABILITY_ORDER.some((id) => abilities.cooldowns[id] > 0);
    hudTimer += rawDt;
    if (hudDirty || hudTimer >= (hasActiveCooldown ? 0.1 : 0.2)) {
      hudTimer = 0;
      hudDirty = false;
      emitHud();
    }

    scheduleNext();
  };

  tick();

  return {
    getState: buildSnapshot,
    syncExternalState(state: ExternalSceneState) {
      if (state.inputMode) {
        input.setInputMode(state.inputMode);
      } else if (typeof state.isMobile === 'boolean') {
        input.setInputMode(state.isMobile ? 'touch' : 'keyboard');
      }
      if (typeof state.isMobile === 'boolean') {
        const nextFov = state.isMobile ? 54 : 50;
        if (camera.fov !== nextFov) {
          camera.fov = nextFov;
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
      input.setGameplayMouseEnabled(mode === 'playing' && !activeDialogue);
      if (mode !== 'playing') {
        input.clear();
      } else if (prev === 'title' && heroState.totalDistance < 0.1 && opts.initialMode !== 'playing' && currentPreset === 'follow') {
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
      motivationRelicVisual.setMotivation(motivation);
      const prev = loadSave();
      writeSave({ ...prev, motivation });
      emitHud();
    },
    resetHero() {
      outcome = 'none';
      activeDialogue = null;
      activeCutscene = null;
      lockedEnemyId = null;
      camOrbitYaw = Math.PI;
      camOrbitPitch = 0.34;
      camOrbitDist = helloTuning.cameraDistance;
      currentPreset = 'follow';
      currentStance = 'idle';
      combat.hp = combat.maxHp;
      combat.swallowCharges = 3;
      combat.shieldHp = 0;
      combat.shieldTimer = 0;
      combat.counterBuffTimer = 0;
      combat.lightCooldown = 0;
      combat.heavyCooldown = 0;
      signs.cooldowns = { svarog: 0, veles: 0, makosh: 0, mara: 0 };
      Object.assign(abilities, createAbilitiesState());
      abilityLungeTimer = 0;
      combat.activeOil = 'none';
      combat.oilCharges = 0;
      combat.oilTimer = 0;
      heroRig.setStance('idle');
      heroRig.setBlade(combat.blade, combat.bladeTier, false, combat.activeOil);
      const reset = createHeroLocomotionState(helloTuning.maxStamina, groundHeightAt, 0, 4.5);
      Object.assign(heroState, reset);
      syncPrevHero();
      for (let i = 0; i < sense.cursedTotems.length; i++) {
        sense.cursedTotems[i].purged = false;
        totemRigs[i]?.setPurged(false);
      }
      for (let i = 0; i < sense.altarBraziers.length; i++) {
        sense.altarBraziers[i].lit = false;
        brazierRigs[i]?.setLit(false);
      }
      sense.damDrained = false;
      sense.barrowRunesSolved = false;
      sense.cursedChestOpened = false;
      sense.barrowRelicClaimed = false;
      sense.echoAssemblyDone = false;
      sense.resonanceStacks = 0;
      sense.leshyHostile = false;
      sense.tracksInspected = 0;
      for (let i = 0; i < sense.tracks.length; i++) {
        sense.tracks[i].inspected = false;
      }
      for (let i = 0; i < sense.barrowRunes.length; i++) {
        sense.barrowRunes[i].lit = false;
        barrowRuneVisuals[i]?.setLit(false);
      }
      clearing.setDrained(false);
      damVisual.setDrained(false);
      cursedChestVisual.setState(false, false);
      motivationRelicVisual.setState(false, false);
      companionWisp.root.visible = false;
      narrative.progress.zoryanaHelped = false;
      narrative.progress.shrineExamined = false;
      narrative.progress.spiritPact = 'none';
      narrative.progress.leshySlain = false;
      narrative.progress.leshyPacified = false;
      narrative.progress.barrowCleared = false;
      narrative.progress.stage = 'intro';
      Object.assign(bestiary, createBestiaryState());
      enemies = createInitialEnemies(activeSettings.difficulty, groundHeightAt);
      const resetLeshy = enemies.find((e) => e.id === 'leshy_boss');
      if (resetLeshy) resetLeshy.nonHostile = true;
      syncEnemyVisualPool();
      emitHud();
    },
    applySettings(settings: GameSettings) {
      activeSettings = settings;
      input.setKeybinds(settings.keybinds);
      sound.updateSettings(settings.audio);
      if (settings.graphics !== activeGraphics) {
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
      heroRig.setBlade(combat.blade, combat.bladeTier, true, combat.activeOil);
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
        heroRig.setBlade(combat.blade, combat.bladeTier, true, combat.activeOil);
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
        heroRig.setBlade(combat.blade, combat.bladeTier, true, combat.activeOil);
        vfx.spawnBurst(heroState.x, heroState.y + 1.2, heroState.z, 20, 0xf2b44c, 4.5, 1.1);
        emitHud();
      }
      return ok;
    },
    chooseDialogueOption(idx: number) {
      if (!activeDialogue) return;
      const res = narrative.chooseOption(activeDialogue.npcId, idx, activeSettings.language);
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
        const leshy = enemies.find((e) => e.id === 'leshy_boss');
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
        const leshy = enemies.find((e) => e.id === 'leshy_boss');
        if (leshy) {
          leshy.nonHostile = false;
        }
        sense.leshyHostile = true;
        activeDialogue = res.next;
      } else {
        activeDialogue = res.next;
      }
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
          cursedChestVisual.setState(true, sense.cursedChestOpened);
          companionWisp.root.visible = true;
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
      applyTodImmediate(currentTod);
      combat.trophies = Math.max(0, combat.trophies - 1);
      combat.hp = combat.maxHp;
      combat.swallowCharges = 3;
      const reset = createHeroLocomotionState(helloTuning.maxStamina, groundHeightAt, 3.2, 1.4);
      Object.assign(heroState, reset);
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
      enemies = spawnEndlessWave(activeSettings.difficulty, endlessWave, rng, groundHeightAt);
      syncEnemyVisualPool();
      currentMode = 'playing';
      document.body.dataset.state = 'playing';
      input.setGameplayMouseEnabled(true);
      events.emit('state_changed', { mode: 'playing' });
      emitHud();
    },
    dispose() {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(timeoutId);
      ro.disconnect();
      composer?.dispose();
      zoryanaVisual.dispose();
      miroslavVisual.dispose();
      for (const rig of enemyVisuals.values()) rig.dispose();
      vfx.dispose();
      herbGeo.dispose();
      herbBudGeo.dispose();
      herbMat.dispose();
      herbBudMat.dispose();
      trackGeo.dispose();
      trackMat.dispose();
      for (const echo of spiritEchoRigs) echo.dispose();
      for (const br of brazierRigs) br.dispose();
      for (const lr of loreRigs) lr.dispose();
      damVisual.dispose();
      for (const r of barrowRuneVisuals) r.dispose();
      cursedChestVisual.dispose();
      motivationRelicVisual.dispose();
      companionWisp.dispose();
      for (const g of totemGeos) g.dispose();
      for (const m of totemMats) m.dispose();
      heroRig.dispose();
      clearing.dispose();
      atmosphere.dispose();
      textures.dispose();
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    },
  };
}
