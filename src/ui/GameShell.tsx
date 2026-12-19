import {
  Globe,
  Maximize2,
  Minimize2,
  Music,
  Pause,
  Play,
  Settings,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { type CSSProperties, type MutableRefObject, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  getTrackDisplaySituation,
  getTrackDisplayTitle,
  MUSIC_TRACKS,
  MusicCarouselPlayer,
  type MusicCarouselState,
} from '../audio/musicCarousel';
import { SoundEngine } from '../audio/soundEngine';
import {
  type GameStateMode,
  type TodPhase,
  TypedEventBus,
} from '../core/events';
import { useMotivation } from '../core/motivationContext';
import {
  formatTodLabel,
  getT,
  isRtlLanguage,
  LANGUAGE_OPTIONS,
} from '../core/i18n';
import { InputHub } from '../core/input';
import { parseSeedFromSearch } from '../core/rng';
import { loadSave } from '../core/save';
import { type GameSettings, loadSettings, saveSettings } from '../core/settings';
import { attachDebugBridge } from '../debug/bridge';
import { useDeviceType } from '../hooks/useDeviceType';
import { useInputMode } from '../hooks/useInputMode';
import { shouldRenderMobileHud, useMediaQuery } from '../hooks/useMediaQuery';
import { createBestiaryState, getBestiarySnapshot } from '../systems/bestiary';
import { evaluateWorldChronicle } from '../systems/echoAndDensity';
import { createInitialNotebook, getRightnessTitle, getTradePriceMultiplier } from '../systems/notebook';
import { evaluateQuestGraph } from '../systems/questGraph';
import {
  type CameraPreset,
  type HelloSceneController,
  mountHelloScene,
  type SceneSnapshot,
} from '../view/helloScene';
import type { LoadProgressEvent } from '../view/textureCache';
import { BestiaryModal } from './BestiaryModal';
import { DialogueOverlay } from './DialogueOverlay';
import { HUD } from './HUD';
import { NotebookModal } from './NotebookModal';
import { SettingsModal } from './SettingsModal';

function parseQuery(): { autostart: boolean; seed: number; tod: TodPhase; preset: CameraPreset } {
  const params = new URLSearchParams(window.location.search);
  const autostart = params.get('autostart') === '1' || params.get('capture') === '1';
  const todParam = params.get('tod');
  const tod: TodPhase = todParam === 'dusk' || todParam === 'night' ? todParam : 'dawn';
  const presetParam = params.get('preset');
  const preset: CameraPreset =
    presetParam === 'dawn_hub' || presetParam === 'dusk_combat' || presetParam === 'night_barrow'
      ? presetParam
      : 'follow';
  const seed = parseSeedFromSearch(window.location.search, 74129);
  return { autostart, seed, tod, preset };
}

interface GameShellProps {
  engineRef?: MutableRefObject<HelloSceneController | null>;
  isMobile?: boolean;
}

export function GameShell({ engineRef, isMobile: propIsMobile }: GameShellProps = {}) {
  const detectedMobile = useDeviceType();
  const deviceMobile = propIsMobile ?? detectedMobile;
  const { motivation, setMotivation } = useMotivation();

  const mountRef = useRef<HTMLDivElement | null>(null);
  const titleParallaxRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<HelloSceneController | null>(null);
  const inputRef = useRef<InputHub | null>(null);
  const soundRef = useRef<SoundEngine | null>(null);
  const musicRef = useRef<MusicCarouselPlayer | null>(null);

  const [settings, setSettings] = useState<GameSettings>(() => loadSettings());
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [langMenuOpen, setLangMenuOpen] = useState(false);
  const [alchemyOpen, setAlchemyOpen] = useState(false);
  const [bestiaryOpen, setBestiaryOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [swordLaunching, setSwordLaunching] = useState(false);
  const [suspendedBattle, setSuspendedBattle] = useState(false);
  const suspendedBattleRef = useRef(false);
  suspendedBattleRef.current = suspendedBattle;
  const [confirmRestartOpen, setConfirmRestartOpen] = useState(false);
  const launchTimerRef = useRef<number | null>(null);
  const [loadProgress, setLoadProgress] = useState<{
    pct: number;
    stage: LoadProgressEvent['stage'];
    done: boolean;
  }>({ pct: 4, stage: 'textures', done: false });
  const [musicState, setMusicState] = useState<MusicCarouselState>({
    currentIndex: 0,
    isPlaying: false,
    availableFiles: {},
    availableCount: 0,
  });

  const activeInputMode = useInputMode(settings.touchMode);
  const isMobileViewport = useMediaQuery('(max-width: 768px)');
  const effectiveMobile = shouldRenderMobileHud({
    touchMode: settings.touchMode,
    isMobileViewport,
    activeInputMode,
  });

  const [hud, setHud] = useState<SceneSnapshot>(() => {
    const q = parseQuery();
    const save = loadSave();
    const initNotebook = createInitialNotebook();
    return {
      mode: q.autostart ? 'playing' : 'title',
      outcome: 'none',
      tod: q.tod,
      todLabel: formatTodLabel(settings.language, q.tod),
      preset: q.preset,
      stance: 'idle',
      hp: 120,
      maxHp: 120,
      stamina: 100,
      maxStamina: 100,
      blade: 'silver',
      bladeTier: 1,
      selectedSign: 'svarog',
      signCooldowns: { svarog: 0, veles: 0, makosh: 0, mara: 0 },
      signMaxCooldowns: { svarog: 2.4, veles: 2.8, makosh: 6.0, mara: 4.5 },
      lightCooldown: 0,
      lightMaxCooldown: 0.36,
      heavyCooldown: 0,
      heavyMaxCooldown: 1.6,
      abilityCooldowns: { whirlwind: 0, lunge: 0, perun: 0, nav_ritual: 0 },
      abilityMaxCooldowns: { whirlwind: 6.5, lunge: 5.5, perun: 8.0, nav_ritual: 11.0 },
      shieldHp: 0,
      navMark: 15,
      silver: 60,
      trophies: 0,
      herbs: 2,
      swallowCharges: 3,
      activeOil: 'none',
      oilCharges: 0,
      oilTimer: 0,
      slainCount: 0,
      senseActive: false,
      shrineBuffActive: false,
      counterReady: false,
      bossHp: 340,
      bossMaxHp: 340,
      bossPhase2: false,
      hasBarrowBoss: false,
      activeBarrowBossHp: 0,
      activeBarrowBossMaxHp: 0,
      leshyPacified: false,
      damDrained: false,
      barrowRunesLit: 0,
      barrowRunesTotal: 3,
      barrowRunesSolved: false,
      echoAssemblyDone: false,
      resonanceStacks: 0,
      cursedChestUnlocked: false,
      cursedChestOpened: false,
      barrowRelicAvailable: false,
      barrowRelicClaimed: false,
      barrowCleared: false,
      activeTotemsRemaining: 3,
      braziersLit: 0,
      braziersTotal: 3,
      targetEnemy: null,
      callout: null,
      echoWhisper: null,
      nearbyPrompt: null,
      worldPrompt: null,
      activeDialogue: null,
      activeCutscene: null,
      contractStage: 'intro',
      motivation: save.motivation,
      quest: evaluateQuestGraph(
        {
          motivation: save.motivation,
          contract: {
            stage: 'intro',
            zoryanaHelped: false,
            shrineExamined: false,
            leshySlain: false,
            spiritPact: 'none',
            motivation: save.motivation,
            endlessWavesCleared: 0,
          },
          braziersLit: 0,
          braziersTotal: 3,
          totemsPurged: 0,
          totemsTotal: 3,
          loreFound: save.discoveredLoreIds.length,
        },
        settings.language,
      ),
      loreNotes: [],
      minimapBlips: [],
      heroX: 0,
      heroZ: 4.5,
      cameraYaw: Math.PI,
      movedDistance: 0,
      isSoftwareGl: false,
      bestiary: getBestiarySnapshot(createBestiaryState()),
      notebook: initNotebook,
      notebookOpen: false,
      notebookToast: false,
      rightnessTier: 'stranger',
      rightnessLabel: getRightnessTitle(initNotebook, settings.language),
      tradeMultiplier: getTradePriceMultiplier(initNotebook),
      contractsBoard: [],
      maturedEchoes: [],
      dayCounter: save.dayCounter ?? 1,
      folkloreDeck: save.folkloreDeck ?? 'slavic',
      barrowDuelStage: save.barrowDuelStage ?? 0,
      memoryPaid: Boolean(save.memoryPaid),
      chronicle: evaluateWorldChronicle({
        dayCounter: save.dayCounter ?? 1,
        tod: q.tod,
        echoQueue: [],
        notebook: initNotebook,
        act1KolobokOutcome: save.act1KolobokOutcome,
        act2BrotherOutcome: save.act2BrotherOutcome,
        act3Ending: save.act3Ending,
        damDrained: save.damDrained,
        barrowCleared: save.barrowCleared,
        folkloreDeck: save.folkloreDeck ?? 'slavic',
      }),
    };
  });

  useEffect(() => {
    document.body.classList.toggle('high-contrast', settings.highContrast);
  }, [settings.highContrast]);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
    };
  }, []);

  useEffect(() => {
    const modalBusy =
      hud.mode !== 'playing' ||
      settingsOpen ||
      alchemyOpen ||
      bestiaryOpen ||
      confirmRestartOpen ||
      Boolean(hud.activeDialogue);
    inputRef.current?.setModalSuspended(settingsOpen || alchemyOpen || bestiaryOpen || confirmRestartOpen);
    controllerRef.current?.setControlsActive(!modalBusy);
  }, [hud.mode, settingsOpen, alchemyOpen, bestiaryOpen, confirmRestartOpen, hud.activeDialogue]);

  useEffect(() => {
    const engineInputMode =
      effectiveMobile && activeInputMode !== 'gamepad'
        ? 'touch'
        : activeInputMode === 'desktop'
          ? 'keyboard'
          : activeInputMode;
    controllerRef.current?.syncExternalState({
      isMobile: effectiveMobile,
      inputMode: engineInputMode,
      motivation,
    });
  }, [effectiveMobile, activeInputMode, motivation]);

  useEffect(() => {
    const onModalHotkeys = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        if (bestiaryOpen) {
          e.preventDefault();
          setBestiaryOpen(false);
          return;
        }
        if (alchemyOpen) {
          e.preventDefault();
          setAlchemyOpen(false);
          return;
        }
      }
      if (e.code === 'KeyK' && !e.repeat) {
        const snap = controllerRef.current?.getState();
        if (
          snap?.mode === 'playing' &&
          !snap.activeDialogue &&
          !snap.activeCutscene &&
          !settingsOpen &&
          !alchemyOpen
        ) {
          e.preventDefault();
          soundRef.current?.playParchmentOpen();
          setBestiaryOpen((v) => !v);
        }
      }
    };
    window.addEventListener('keydown', onModalHotkeys);
    return () => window.removeEventListener('keydown', onModalHotkeys);
  }, [bestiaryOpen, alchemyOpen, settingsOpen]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const query = parseQuery();
    const initialMode: GameStateMode = query.autostart ? 'playing' : 'title';
    document.body.dataset.state = initialMode;

    const initialSettings = loadSettings();
    const events = new TypedEventBus();
    const input = new InputHub();
    input.setKeybinds(initialSettings.keybinds);
    input.attach(window);
    inputRef.current = input;

    const sound = new SoundEngine();
    sound.updateSettings(initialSettings.audio);
    soundRef.current = sound;

    const music = new MusicCarouselPlayer();
    music.updateSettings(initialSettings.audio);
    musicRef.current = music;
    const unsubMusic = music.subscribe((ms) => setMusicState(ms));
    void music.initManifest();

    const unlockAudioOnce = (ev: Event) => {
      sound.unlock();
      const targetEl = ev.target instanceof Element ? ev.target : null;
      if (targetEl?.closest('[data-testid="music-carousel"]')) {
        return;
      }
      music.unlockAndAutoStart();
    };
    window.addEventListener('pointerdown', unlockAudioOnce, { once: true });
    window.addEventListener('keydown', unlockAudioOnce, { once: true });

    let lastMode: GameStateMode | null = null;
    const controller = mountHelloScene({
      container,
      seed: query.seed,
      initialMode,
      initialTod: query.tod,
      initialPreset: query.preset,
      initialSettings,
      input,
      events,
      sound,
      onHudUpdate: (snap) => {
        setHud(snap);
        if (snap.mode !== lastMode) {
          lastMode = snap.mode;
          music.setPaused(snap.mode === 'paused');
        }
      },
      onLoadProgress: (ev) => {
        setLoadProgress((prev) => {
          const done = ev.stage === 'ready' || ev.pct >= 100;
          if (prev.pct === ev.pct && prev.stage === ev.stage && prev.done === done) {
            return prev;
          }
          return { pct: ev.pct, stage: ev.stage, done };
        });
      },
    });
    controllerRef.current = controller;
    if (engineRef) {
      engineRef.current = controller;
    }
    const startMobile = shouldRenderMobileHud({
      touchMode: initialSettings.touchMode,
      isMobileViewport: window.matchMedia?.('(max-width: 768px)')?.matches ?? false,
      activeInputMode: deviceMobile ? 'touch' : 'desktop',
    });
    controller.syncExternalState({
      isMobile: startMobile,
      inputMode: startMobile ? 'touch' : 'keyboard',
    });

    const detachBridge = attachDebugBridge(controller, events, query.seed);

    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.code === 'Enter' || e.code === 'Space') && controller.getState().mode === 'title') {
        if (document.activeElement?.tagName === 'SELECT') return;
        e.preventDefault();
        if (suspendedBattleRef.current) {
          handleContinueBattle();
        } else {
          launchGameWithSwords();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);

    const onTitleMouseMove = (e: MouseEvent) => {
      const el = titleParallaxRef.current;
      if (!el || controller.getState().mode !== 'title') return;
      const nx = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 14;
      const ny = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 10;
      el.style.transform = `translate3d(${(-nx).toFixed(1)}px, ${(-ny).toFixed(1)}px, 0)`;
    };
    window.addEventListener('mousemove', onTitleMouseMove, { passive: true });

    return () => {
      if (launchTimerRef.current !== null) {
        window.clearTimeout(launchTimerRef.current);
      }
      window.removeEventListener('mousemove', onTitleMouseMove);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('pointerdown', unlockAudioOnce);
      window.removeEventListener('keydown', unlockAudioOnce);
      detachBridge();
      unsubMusic();
      music.dispose();
      controller.dispose();
      sound.dispose();
      input.detach(window);
      controllerRef.current = null;
      if (engineRef) {
        engineRef.current = null;
      }
      musicRef.current = null;
    };
  }, []);

  const updateSettings = useCallback((next: GameSettings) => {
    setSettings(next);
    saveSettings(next);
    musicRef.current?.updateSettings(next.audio);
    controllerRef.current?.applySettings(next);
  }, []);

  const toggleFullscreen = useCallback(async (e?: React.MouseEvent<HTMLButtonElement>) => {
    e?.currentTarget.blur();
    soundRef.current?.unlock();
    soundRef.current?.playUiClick();
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen?.();
      } else {
        await document.exitFullscreen?.();
      }
    } catch {
      // Safe no-op when embedded in restricted sandboxes
    }
  }, []);

  const toggleMute = useCallback(
    (e: React.MouseEvent<HTMLButtonElement>) => {
      e.currentTarget.blur();
      soundRef.current?.unlock();
      updateSettings({
        ...settings,
        audio: { ...settings.audio, muted: !settings.audio.muted },
      });
    },
    [settings, updateSettings],
  );

  const launchGameWithSwords = (e?: React.MouseEvent<HTMLButtonElement>) => {
    e?.currentTarget.blur();
    if (swordLaunching) return;
    if (suspendedBattleRef.current) {
      soundRef.current?.playUiClick();
      setConfirmRestartOpen(true);
      return;
    }
    soundRef.current?.unlock();
    soundRef.current?.playUiStartBreath();
    soundRef.current?.playSwing('silver', true);
    musicRef.current?.unlockAndAutoStart();
    setLangMenuOpen(false);
    setSettingsOpen(false);
    setAlchemyOpen(false);
    setBestiaryOpen(false);
    setConfirmRestartOpen(false);
    setSwordLaunching(true);
    const delay = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 80 : 360;
    launchTimerRef.current = window.setTimeout(() => {
      launchTimerRef.current = null;
      setSwordLaunching(false);
      controllerRef.current?.setMode('playing');
    }, delay);
  };

  const confirmRestartAndLaunch = () => {
    setConfirmRestartOpen(false);
    setSuspendedBattle(false);
    suspendedBattleRef.current = false;
    controllerRef.current?.resetHero();
    soundRef.current?.unlock();
    soundRef.current?.playUiStartBreath();
    soundRef.current?.playSwing('silver', true);
    musicRef.current?.unlockAndAutoStart();
    setSwordLaunching(true);
    const delay = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 80 : 360;
    launchTimerRef.current = window.setTimeout(() => {
      launchTimerRef.current = null;
      setSwordLaunching(false);
      controllerRef.current?.setMode('playing');
    }, delay);
  };

  const handleContinueBattle = (e?: React.MouseEvent<HTMLButtonElement>) => {
    e?.currentTarget.blur();
    soundRef.current?.unlock();
    soundRef.current?.playUiClick();
    musicRef.current?.unlockAndAutoStart();
    setLangMenuOpen(false);
    setSettingsOpen(false);
    setAlchemyOpen(false);
    setBestiaryOpen(false);
    setConfirmRestartOpen(false);
    setSuspendedBattle(false);
    controllerRef.current?.setMode('playing');
  };

  const handleStart = (e?: React.MouseEvent<HTMLButtonElement>) => {
    e?.currentTarget.blur();
    soundRef.current?.unlock();
    soundRef.current?.playUiStartBreath();
    setLangMenuOpen(false);
    setSettingsOpen(false);
    setAlchemyOpen(false);
    setBestiaryOpen(false);
    setSuspendedBattle(false);
    controllerRef.current?.setMode('playing');
  };

  const handleBackToTitle = (e?: React.MouseEvent<HTMLButtonElement>) => {
    e?.currentTarget.blur();
    soundRef.current?.playUiClick();
    setSettingsOpen(false);
    setAlchemyOpen(false);
    setBestiaryOpen(false);
    setConfirmRestartOpen(false);
    if (hud.mode === 'paused') {
      // 1-click return to Main Menu preserving active battle state (hero HP, position, enemies, quests)
      setSuspendedBattle(true);
      controllerRef.current?.setMode('title');
      return;
    }
    setSuspendedBattle(false);
    controllerRef.current?.resetHero();
    controllerRef.current?.setMode('title');
  };

  const t = useMemo(() => getT(settings.language), [settings.language]);
  const rtl = isRtlLanguage(settings.language);
  const todText = useMemo(() => formatTodLabel(settings.language, hud.tod), [settings.language, hud.tod]);
  const currentTrack = MUSIC_TRACKS[musicState.currentIndex] ?? MUSIC_TRACKS[0];
  const lowVitalityWarning = hud.mode === 'playing' && (hud.hp / Math.max(1, hud.maxHp) <= 0.34 || hud.navMark >= 75);

  const onSwitchBlade = useCallback(() => controllerRef.current?.switchBlade(), []);
  const onSelectSign = useCallback((sign: Parameters<HelloSceneController['selectSign']>[0]) => {
    controllerRef.current?.selectSign(sign);
  }, []);
  const onSelectAndCastSign = useCallback((sign: Parameters<HelloSceneController['selectSign']>[0]) => {
    controllerRef.current?.selectSign(sign);
    inputRef.current?.triggerVirtualAction('cast_sign', true);
    window.setTimeout(() => inputRef.current?.triggerVirtualAction('cast_sign', false), 55);
  }, []);
  const onTriggerAbility = useCallback((ab: Parameters<HelloSceneController['triggerAbility']>[0]) => {
    controllerRef.current?.triggerAbility(ab);
  }, []);
  const onLightAttack = useCallback(() => {
    inputRef.current?.triggerVirtualAction('attack_light', true);
    window.setTimeout(() => inputRef.current?.triggerVirtualAction('attack_light', false), 55);
  }, []);
  const onHeavyAttack = useCallback(() => {
    inputRef.current?.triggerVirtualAction('attack_heavy', true);
    window.setTimeout(() => inputRef.current?.triggerVirtualAction('attack_heavy', false), 55);
  }, []);
  const onDrinkSwallow = useCallback(() => {
    controllerRef.current?.drinkSwallow();
  }, []);
  const onToggleAlchemy = useCallback(() => {
    soundRef.current?.playParchmentOpen();
    setAlchemyOpen((v) => !v);
  }, []);
  const onToggleBestiary = useCallback(() => {
    soundRef.current?.playParchmentOpen();
    setBestiaryOpen((v) => !v);
  }, []);
  const onToggleNotebook = useCallback(() => {
    soundRef.current?.playParchmentOpen();
    controllerRef.current?.toggleNotebook();
  }, []);
  const onCycleTod = useCallback(() => {
    controllerRef.current?.cycleTod();
  }, []);
  const onPause = useCallback(() => {
    soundRef.current?.playUiClick();
    controllerRef.current?.setMode('paused');
  }, []);
  const onInteract = useCallback(() => {
    controllerRef.current?.triggerInteract();
  }, []);
  const onResetCamera = useCallback(() => {
    soundRef.current?.playUiClick();
    controllerRef.current?.resetCamera();
  }, []);
  const onMusicPrev = useCallback(() => {
    soundRef.current?.unlock();
    soundRef.current?.playUiClick();
    musicRef.current?.prev();
  }, []);
  const onMusicToggle = useCallback(() => {
    soundRef.current?.unlock();
    soundRef.current?.playUiClick();
    musicRef.current?.togglePlay();
  }, []);
  const onMusicNext = useCallback(() => {
    soundRef.current?.unlock();
    soundRef.current?.playUiClick();
    musicRef.current?.next();
  }, []);
  const onWheelToggle = useCallback((opening: boolean) => {
    soundRef.current?.unlock();
    soundRef.current?.playWheelOpen(opening);
  }, []);
  const onPlayClick = useCallback(() => {
    soundRef.current?.unlock();
    soundRef.current?.playUiClick();
  }, []);
  const onChangeFolkloreDeck = useCallback((deck: Parameters<HelloSceneController['setFolkloreDeck']>[0]) => {
    controllerRef.current?.setFolkloreDeck(deck);
  }, []);
  const onCloseNotebook = useCallback(() => {
    controllerRef.current?.toggleNotebook(false);
  }, []);
  const onCheckNotebookEntry = useCallback((id: string) => {
    soundRef.current?.playUiClick();
    controllerRef.current?.markNotebookEntryChecked(id);
  }, []);
  const onAcceptNotebookContract = useCallback((id: string) => {
    soundRef.current?.playParchmentOpen();
    controllerRef.current?.acceptProceduralContract(id);
  }, []);
  const onChooseDialogueOption = useCallback((idx: number) => {
    controllerRef.current?.chooseDialogueOption(idx);
  }, []);
  const onCloseDialogue = useCallback(() => {
    controllerRef.current?.closeDialogue();
  }, []);
  const onCloseBestiary = useCallback(() => setBestiaryOpen(false), []);

  const MusicCarouselBar = useMemo(
    () => (
      <div
        data-testid="music-carousel"
        className="pointer-events-auto ui-parchment-surface ui-bark-cut flex items-center justify-between gap-2 px-3.5 py-2 text-xs"
      >
        <div className="flex min-w-0 items-center gap-2">
          <Music className="h-3.5 w-3.5 shrink-0 text-[#c8a962]" />
          <div className="min-w-0">
            <div className="text-shadow-world truncate font-semibold text-[#dce6df]">
              {getTrackDisplayTitle(currentTrack, settings.language)}
            </div>
            <div className="truncate text-[10px] text-[#8ea092]">
              {t.musicCarouselLabel} · {getTrackDisplaySituation(currentTrack, settings.language)} ({musicState.currentIndex + 1}/{MUSIC_TRACKS.length})
            </div>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            tabIndex={-1}
            aria-label="Previous track"
            onClick={onMusicPrev}
            className="ui-jelly flex h-7 w-7 items-center justify-center rounded-full border border-[#c8a962]/30 bg-[#111815] text-[#dce6df] hover:border-[#e6c785] hover:text-[#e6c785]"
          >
            <SkipBack className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            tabIndex={-1}
            aria-label={musicState.isPlaying ? 'Pause music' : 'Play music'}
            onClick={onMusicToggle}
            className="ui-jelly flex h-7 w-7 items-center justify-center rounded-full border border-[#c8a962]/70 bg-[#231b10] text-[#f2b44c] hover:bg-[#c8a962] hover:text-[#0d1210]"
          >
            {musicState.isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            tabIndex={-1}
            aria-label="Next track"
            onClick={onMusicNext}
            className="ui-jelly flex h-7 w-7 items-center justify-center rounded-full border border-[#c8a962]/30 bg-[#111815] text-[#dce6df] hover:border-[#e6c785] hover:text-[#e6c785]"
          >
            <SkipForward className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    ),
    [currentTrack, settings.language, t.musicCarouselLabel, musicState.currentIndex, musicState.isPlaying, onMusicPrev, onMusicToggle, onMusicNext],
  );

  const UtilityTopRight = useMemo(
    () => (
      <div className="pointer-events-auto flex items-center gap-1">
        <button
          type="button"
          tabIndex={-1}
          aria-label={t.muteAudio}
          title={t.muteAudio}
          onClick={toggleMute}
          className="flex h-7 w-7 items-center justify-center rounded-full bg-black/30 text-[#dce6df] opacity-55 transition-opacity hover:bg-black/60 hover:text-[#d8b76a] hover:opacity-100"
        >
          {settings.audio.muted ? <VolumeX className="h-3.5 w-3.5 text-[#e05552]" /> : <Volume2 className="h-3.5 w-3.5" />}
        </button>
        <button
          type="button"
          tabIndex={-1}
          aria-label={isFullscreen ? t.exitFullscreen : t.fullscreen}
          title={isFullscreen ? t.exitFullscreen : t.fullscreen}
          onClick={toggleFullscreen}
          className="hidden h-7 w-7 items-center justify-center rounded-full bg-black/30 text-[#dce6df] opacity-55 transition-opacity hover:bg-black/60 hover:text-[#d8b76a] hover:opacity-100 sm:flex"
        >
          {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
        </button>
        <button
          type="button"
          tabIndex={-1}
          aria-label={t.settings}
          title={t.settings}
          onClick={(e) => {
            e.currentTarget.blur();
            soundRef.current?.unlock();
            soundRef.current?.playParchmentOpen();
            setSettingsOpen(true);
          }}
          className="flex h-7 w-7 items-center justify-center rounded-full bg-black/30 text-[#dce6df] opacity-55 transition-opacity hover:bg-black/60 hover:text-[#d8b76a] hover:opacity-100"
        >
          <Settings className="h-3.5 w-3.5" />
        </button>
      </div>
    ),
    [t.muteAudio, t.exitFullscreen, t.fullscreen, t.settings, settings.audio.muted, isFullscreen, toggleMute, toggleFullscreen],
  );

  return (
    <div
      dir={rtl ? 'rtl' : 'ltr'}
      style={{ '--ui-scale': String(settings.uiScale) } as CSSProperties}
      className="relative h-screen w-screen overflow-hidden bg-[#0d1210] select-none"
    >
      {/* Isolated WebGL viewport */}
      <div ref={mountRef} className="absolute inset-0 z-0 h-full w-full" />

      {/* Real Engine Loading Progress Bar (Texture cache, KTX2, World, Shader Compile) */}
      {!loadProgress.done && (
        <div
          data-testid="loading-progress"
          role="progressbar"
          aria-valuenow={loadProgress.pct}
          aria-valuemin={0}
          aria-valuemax={100}
          className="pointer-events-none fixed bottom-4 left-1/2 z-25 w-[min(94vw,34rem)] -translate-x-1/2 border border-[#c8a962]/45 bg-[#0a0f0d]/92 px-3.5 py-2 shadow-lg"
        >
          <div className="flex items-center justify-between gap-3 text-[10px] tracking-[0.06em] text-[#dce6df] uppercase">
            <span className="min-w-0 truncate text-[#e6c785]">
              {t.loadingWorldLabel} · {t[`loadStage_${loadProgress.stage}`]}
            </span>
            <span className="font-mono-code shrink-0 tabular-nums text-[#8fc7d4]">{loadProgress.pct}%</span>
          </div>
          <div className="mt-1 h-1.5 w-full overflow-hidden bg-[#15201b]">
            <div
              className="h-full bg-gradient-to-r from-[#8f6c2e] via-[#c8a962] to-[#72d6e8] transition-[width] duration-150 ease-out"
              style={{ width: `${Math.max(5, Math.min(100, loadProgress.pct))}%` }}
            />
          </div>
        </div>
      )}

      {/* Low Vitality / High Nav Mark Border Vignette (Zero backdrop-blur) */}
      {lowVitalityWarning && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-10 shadow-[inset_0_0_96px_rgba(168,26,34,0.58)] transition-opacity duration-300"
        />
      )}

      {/* TITLE SCREEN — Minimalist Atmospheric Lockup + Icon-Only Actions with Hover Tooltips */}
      {hud.mode === 'title' && (
        <>
          <div aria-hidden="true" className="ui-vignette-menu pointer-events-none fixed inset-0 z-10" />
          <div className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-between p-6 sm:p-10 md:p-14">
            <div
              ref={titleParallaxRef}
              className="pointer-events-auto max-w-xl pt-2 transition-transform duration-300 ease-out sm:pt-6"
            >
              <svg viewBox="0 0 120 44" className="ui-breathe mb-3 h-8 w-20 text-[#c2a35a] sm:h-10 sm:w-24" aria-hidden="true" fill="none">
                <path
                  d="M20 36L46 10M46 10L51 15M46 10L41 5M100 36L74 10M74 10L69 15M74 10L79 5"
                  stroke="#8fc7d4"
                  strokeWidth="2"
                  strokeLinecap="square"
                />
                <polygon points="60,5 71,22 60,39 49,22" fill="#101814" stroke="#9e8247" strokeWidth="1.6" />
                <polygon points="60,12 65,22 60,32 55,22" fill="#c28d38" opacity="0.9" />
              </svg>

              <h1 className="font-display text-4xl font-bold tracking-[0.07em] text-[#dce6df] drop-shadow-[0_4px_18px_rgba(0,0,0,0.95)] sm:text-6xl">
                {t.titleMain}
                <span className="mt-1 block text-xl font-semibold tracking-[0.24em] text-[#b79a5b] sm:text-3xl">
                  {t.titleSub}
                </span>
              </h1>

              {/* Icon-Only & Suspended-Battle Continue Menu Actions */}
              <div className="mt-7 flex flex-wrap items-center gap-3 sm:mt-9 sm:gap-4" data-testid="title-icon-actions">
                {suspendedBattle && (
                  <button
                    type="button"
                    data-testid="title-continue-btn"
                    onClick={handleContinueBattle}
                    className="ui-jelly ui-bark-cut flex h-12 items-center gap-2 border border-[#e6c785] bg-gradient-to-r from-[#c8a962] to-[#dfba70] px-5 text-xs font-bold tracking-[0.12em] text-[#0d1210] uppercase shadow-[0_0_22px_rgba(230,199,133,0.4)] hover:from-[#e6c785] hover:to-[#f0d08a] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#e6c785]"
                  >
                    <Play className="h-4 w-4 fill-current" />
                    <span>{t.resume}</span>
                  </button>
                )}

                {/* 1. Crossed Twin Swords Start Button — ignites & tumbles off-screen on activation */}
                <button
                  type="button"
                  data-start="true"
                  disabled={swordLaunching}
                  aria-label={suspendedBattle ? t.confirmRestartYes : t.enterWilds}
                  onClick={launchGameWithSwords}
                  className={`group ui-jelly relative flex h-13 w-13 items-center justify-center rounded-full border transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#e6c785] sm:h-14 sm:w-14 ${
                    swordLaunching
                      ? 'border-[#ff7a28] bg-[#2a1008]/90 shadow-[0_0_28px_rgba(255,110,28,0.95)]'
                      : 'ui-oak-btn hover:shadow-[0_0_20px_rgba(242,140,40,0.45)]'
                  }`}
                >
                  {swordLaunching && (
                    <span
                      aria-hidden="true"
                      className="sword-fire-aura pointer-events-none absolute -inset-2 rounded-full bg-gradient-to-tr from-[#ff3b1f]/65 via-[#ff9d2e]/55 to-[#ffe07a]/45"
                    />
                  )}
                  <svg
                    viewBox="0 0 48 48"
                    className="relative z-10 h-8 w-8 overflow-visible"
                    fill="none"
                    aria-hidden="true"
                  >
                    {/* Left-Diagonal Steel Blade */}
                    <g className={swordLaunching ? 'sword-fly-left origin-center' : 'origin-center transition-transform duration-200 group-hover:scale-105'}>
                      {swordLaunching && (
                        <path
                          d="M11 33C9 22 18 11 34 8C30 16 26 24 18 35Z"
                          fill="#ff6a1a"
                          opacity="0.72"
                        />
                      )}
                      <path
                        d="M10 38L16 32M13 29L19 35M16 32L36 10L39 9L38 12L18 34"
                        stroke={swordLaunching ? '#ffd87a' : '#dce6df'}
                        strokeWidth="2.4"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                      <circle cx="9.5" cy="38.5" r="2" fill={swordLaunching ? '#ff8e3c' : '#c2a35a'} />
                    </g>

                    {/* Right-Diagonal Silver Blade */}
                    <g className={swordLaunching ? 'sword-fly-right origin-center' : 'origin-center transition-transform duration-200 group-hover:scale-105'}>
                      {swordLaunching && (
                        <path
                          d="M37 33C39 22 30 11 14 8C18 16 22 24 30 35Z"
                          fill="#ff9224"
                          opacity="0.72"
                        />
                      )}
                      <path
                        d="M38 38L32 32M35 29L29 35M32 32L12 10L9 9L10 12L30 34"
                        stroke={swordLaunching ? '#fff1b8' : '#8fc7d4'}
                        strokeWidth="2.4"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                      <circle cx="38.5" cy="38.5" r="2" fill={swordLaunching ? '#ff8e3c' : '#c2a35a'} />
                    </g>
                  </svg>
                  {!swordLaunching && (
                    <span className="font-serif-hud pointer-events-none absolute -bottom-8 left-1/2 -translate-x-1/2 whitespace-nowrap rounded bg-black/85 px-2.5 py-0.5 text-xs tracking-wide text-[#e6c785] opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100">
                      {suspendedBattle ? t.confirmRestartYes : t.enterWilds}
                    </span>
                  )}
                </button>

                {/* 2. Language Picker (Icon-only trigger + popover) */}
                <div className="relative">
                  <button
                    type="button"
                    data-testid="title-lang-btn"
                    aria-label={t.languageLabel}
                    aria-expanded={langMenuOpen}
                    onClick={() => {
                      soundRef.current?.unlock();
                      soundRef.current?.playUiClick();
                      setLangMenuOpen((v) => !v);
                    }}
                    className={`group ui-jelly relative flex h-11 w-11 items-center justify-center rounded-full border transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#c2a35a] sm:h-12 sm:w-12 ${
                      langMenuOpen
                        ? 'border-[#c2a35a]/75 bg-black/75 text-[#e6c785]'
                        : 'border-[#5a4b2e]/50 bg-black/45 text-[#c6d0c9] hover:border-[#9e8247]/80 hover:bg-black/70 hover:text-[#e6c785]'
                    }`}
                  >
                    <Globe className="h-4.5 w-4.5" />
                    {!langMenuOpen && (
                      <span className="font-serif-hud pointer-events-none absolute -bottom-8 left-1/2 -translate-x-1/2 whitespace-nowrap rounded bg-black/85 px-2.5 py-0.5 text-xs tracking-wide text-[#e6c785] opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100">
                        {t.languageLabel}
                      </span>
                    )}
                  </button>

                  {langMenuOpen && (
                    <div
                      data-testid="title-lang-menu"
                      className="ui-parchment-surface ui-bark-cut absolute top-14 left-0 z-40 grid max-h-64 w-56 grid-cols-1 gap-0.5 overflow-y-auto p-1.5 shadow-2xl"
                    >
                      {LANGUAGE_OPTIONS.map((opt) => {
                        const active = settings.language === opt.code;
                        return (
                          <button
                            key={opt.code}
                            type="button"
                            onClick={() => {
                              soundRef.current?.unlock();
                              soundRef.current?.playUiClick();
                              updateSettings({ ...settings, language: opt.code });
                              setLangMenuOpen(false);
                            }}
                            className={`font-serif-hud rounded px-2.5 py-1.5 text-left text-xs transition-colors ${
                              active
                                ? 'bg-[#5a4b2e]/45 font-semibold text-[#e6c785]'
                                : 'text-[#c6d0c9] hover:bg-black/50 hover:text-[#dce6df]'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* 3. Sound Toggle */}
                <button
                  type="button"
                  data-testid="title-sound-btn"
                  aria-label={t.muteAudio}
                  onClick={(e) => {
                    setLangMenuOpen(false);
                    toggleMute(e);
                  }}
                  className="group ui-jelly relative flex h-11 w-11 items-center justify-center rounded-full border border-[#5a4b2e]/50 bg-black/45 text-[#c6d0c9] transition-colors hover:border-[#9e8247]/80 hover:bg-black/70 hover:text-[#e6c785] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#c2a35a] sm:h-12 sm:w-12"
                >
                  {settings.audio.muted ? (
                    <VolumeX className="h-4.5 w-4.5 text-[#d9534f]" />
                  ) : (
                    <Volume2 className="h-4.5 w-4.5" />
                  )}
                  <span className="font-serif-hud pointer-events-none absolute -bottom-8 left-1/2 -translate-x-1/2 whitespace-nowrap rounded bg-black/85 px-2.5 py-0.5 text-xs tracking-wide text-[#e6c785] opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100">
                    {t.muteAudio}
                  </span>
                </button>

                {/* 4. Settings */}
                <button
                  type="button"
                  data-testid="title-settings-btn"
                  aria-label={t.settings}
                  onClick={() => {
                    setLangMenuOpen(false);
                    soundRef.current?.unlock();
                    soundRef.current?.playParchmentOpen();
                    setSettingsOpen(true);
                  }}
                  className="group ui-jelly relative flex h-11 w-11 items-center justify-center rounded-full border border-[#5a4b2e]/50 bg-black/45 text-[#c6d0c9] transition-colors hover:border-[#9e8247]/80 hover:bg-black/70 hover:text-[#e6c785] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#c2a35a] sm:h-12 sm:w-12"
                >
                  <Settings className="h-4.5 w-4.5" />
                  <span className="font-serif-hud pointer-events-none absolute -bottom-8 left-1/2 -translate-x-1/2 whitespace-nowrap rounded bg-black/85 px-2.5 py-0.5 text-xs tracking-wide text-[#e6c785] opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100">
                    {t.settings}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </>
      )}

      {/* CUTSCENE LETTERBOX OVERLAY */}
      {hud.mode === 'playing' && hud.activeCutscene && (
        <div className="pointer-events-none fixed inset-0 z-30 flex flex-col justify-between">
          <div className="flex h-14 items-center justify-end bg-[#070a09]/92 px-5">
            <div className="pointer-events-auto flex items-center gap-2">
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  controllerRef.current?.skipCutscene();
                }}
                className="ui-jelly ui-bark-cut border border-[#c8a962]/70 bg-[#141b17] px-3 py-1 text-xs font-semibold tracking-[0.1em] text-[#e6c785] uppercase hover:bg-[#c8a962] hover:text-[#0d1210]"
              >
                {t.skipCutscene}
              </button>
              {UtilityTopRight}
            </div>
          </div>
          <div className="flex min-h-20 items-center justify-center bg-[#070a09]/92 px-6 py-4 text-center">
            <p className="font-display text-shadow-world max-w-2xl text-lg font-semibold tracking-wide text-[#dce6df] md:text-xl">
              {t[hud.activeCutscene.captionKey]}
            </p>
          </div>
        </div>
      )}

      {/* ADAPTIVE WORLD-INTEGRATED PLAYING HUD */}
      {hud.mode === 'playing' && !hud.activeCutscene && (
        <HUD
          isMobile={effectiveMobile}
          inputMode={activeInputMode}
          hud={hud}
          settings={settings}
          t={t}
          todText={todText}
          input={inputRef.current}
          musicState={musicState}
          currentTrack={currentTrack}
          utilityTopRight={UtilityTopRight}
          onSwitchBlade={onSwitchBlade}
          onSelectSign={onSelectSign}
          onSelectAndCastSign={onSelectAndCastSign}
          onTriggerAbility={onTriggerAbility}
          onLightAttack={onLightAttack}
          onHeavyAttack={onHeavyAttack}
          onDrinkSwallow={onDrinkSwallow}
          onToggleAlchemy={onToggleAlchemy}
          onToggleBestiary={onToggleBestiary}
          onToggleNotebook={onToggleNotebook}
          onCycleTod={onCycleTod}
          onPause={onPause}
          onInteract={onInteract}
          onResetCamera={onResetCamera}
          onMusicPrev={onMusicPrev}
          onMusicToggle={onMusicToggle}
          onMusicNext={onMusicNext}
          onWheelToggle={onWheelToggle}
          onPlayClick={onPlayClick}
        />
      )}

      {/* ALCHEMY & FORGE MODAL */}
      {alchemyOpen && hud.mode === 'playing' && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#070b09]/78 p-2 sm:p-3">
          <div className="ui-world-surface ui-bark-cut max-h-[96vh] w-full max-w-md overflow-hidden p-3 text-[#dce6df]">
            <div className="flex items-center justify-between border-b border-[#c8a962]/25 pb-1.5">
              <h3 className="font-display text-base font-bold tracking-wider text-[#e6c785] uppercase sm:text-lg">{t.alchemyTitle}</h3>
              <button
                type="button"
                onClick={() => setAlchemyOpen(false)}
                className="ui-jelly border border-[#c8a962]/30 px-2.5 py-1 text-[11px] text-[#9fb0a3] uppercase hover:text-[#dce6df]"
              >
                {t.close}
              </button>
            </div>
            <div className="mt-2 space-y-2 text-xs">
              <div className="flex justify-between border border-[#c8a962]/15 bg-[#0e1512] px-2.5 py-1 text-[11px] text-[#8fc7d4]">
                <span>{t.silver}: {hud.silver}</span>
                <span>{t.trophies}: {hud.trophies}</span>
                <span>{t.herbsLabel}: {hud.herbs}</span>
              </div>
              <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                <button
                  type="button"
                  disabled={hud.swallowCharges <= 0 || hud.hp >= hud.maxHp}
                  onClick={() => controllerRef.current?.drinkSwallow()}
                  className="ui-jelly ui-leaf-cut border border-[#52a872]/65 bg-[#102117] px-3 py-2 text-left text-[11px] font-semibold text-[#6ee097] disabled:opacity-40"
                >
                  {t.healSwallow} ({hud.swallowCharges})
                </button>
                <button
                  type="button"
                  data-testid="apply-oil-necrophage"
                  disabled={hud.herbs <= 0}
                  onClick={() => controllerRef.current?.applyOil('necrophage')}
                  className={`ui-jelly ui-leaf-cut border px-3 py-2 text-left text-[11px] font-semibold disabled:opacity-40 ${
                    hud.activeOil === 'necrophage' && hud.oilCharges > 0
                      ? 'border-[#52d984] bg-[#102619] text-[#6ee097]'
                      : 'border-[#c8a962]/55 bg-[#1a160f] text-[#e6c785]'
                  }`}
                >
                  {t.brewOil} — Necrophage ({hud.herbs})
                  {hud.activeOil === 'necrophage' && hud.oilCharges > 0 && ` · ×${hud.oilCharges} (${hud.oilTimer}s)`}
                </button>
                <button
                  type="button"
                  data-testid="apply-oil-relict"
                  disabled={hud.herbs <= 0}
                  onClick={() => controllerRef.current?.applyOil('relict')}
                  className={`ui-jelly ui-leaf-cut border px-3 py-2 text-left text-[11px] font-semibold disabled:opacity-40 ${
                    hud.activeOil === 'relict' && hud.oilCharges > 0
                      ? 'border-[#f7c24e] bg-[#261e0f] text-[#ffe19c]'
                      : 'border-[#c8a962]/55 bg-[#1a160f] text-[#e6c785]'
                  }`}
                >
                  {t.brewOil} — Relict ({hud.herbs})
                  {hud.activeOil === 'relict' && hud.oilCharges > 0 && ` · ×${hud.oilCharges} (${hud.oilTimer}s)`}
                </button>
                <button
                  type="button"
                  disabled={hud.trophies < 1 || hud.silver < 80 || hud.bladeTier >= 4}
                  onClick={() => controllerRef.current?.forgeSilverBlade()}
                  className="ui-jelly ui-leaf-cut border border-[#8fc7d4]/55 bg-[#0f191e] px-3 py-2 text-left text-[11px] font-semibold text-[#8fc7d4] disabled:opacity-40"
                >
                  {t.forgeSilver} (T{hud.bladeTier}/4)
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* BESTIARY & LORE CODEX MODAL */}
      {bestiaryOpen && hud.mode === 'playing' && (
        <BestiaryModal
          bestiary={hud.bestiary}
          loreNotes={hud.loreNotes}
          language={settings.language}
          t={t}
          onClose={onCloseBestiary}
        />
      )}

      {/* TALE NOTEBOOK MODAL (T — opens without pausing world) */}
      {hud.mode === 'playing' && !hud.activeCutscene && (
        <NotebookModal
          open={hud.notebookOpen}
          notebook={hud.notebook}
          contractsBoard={hud.contractsBoard}
          rightnessLabel={hud.rightnessLabel}
          tradeMultiplier={hud.tradeMultiplier}
          dayCounter={hud.dayCounter}
          lang={settings.language}
          t={t}
          folkloreDeck={hud.folkloreDeck}
          chronicle={hud.chronicle}
          motivation={hud.motivation}
          memoryPaid={hud.memoryPaid}
          onChangeFolkloreDeck={onChangeFolkloreDeck}
          onClose={onCloseNotebook}
          onCheckEntry={onCheckNotebookEntry}
          onAcceptContract={onAcceptNotebookContract}
        />
      )}

      {/* DIALOGUE OVERLAY */}
      {hud.mode === 'playing' && hud.activeDialogue && (
        <DialogueOverlay
          dialogue={hud.activeDialogue}
          t={t}
          inputMode={effectiveMobile && activeInputMode !== 'gamepad' ? 'touch' : activeInputMode}
          onChoose={onChooseDialogueOption}
          onClose={onCloseDialogue}
        />
      )}

      {/* PAUSE MODAL */}
      {hud.mode === 'paused' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#070b09]/78 p-2 sm:p-3">
          <div className="ui-world-surface ui-bark-cut max-h-[96vh] w-full max-w-sm overflow-hidden p-3 sm:p-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h2 className="font-display text-xl font-bold tracking-[0.08em] text-[#dce6df] sm:text-2xl">
                  {t.paused}
                </h2>
                <p className="truncate text-[10px] tracking-[0.08em] text-[#8ea092] uppercase">
                  {todText} · {t.slain}: {hud.slainCount}
                </p>
              </div>
              {UtilityTopRight}
            </div>
            <div className="mt-2">{MusicCarouselBar}</div>
            <div className="mt-2 grid grid-cols-3 gap-1" role="group" aria-label={t.touchModeLabel}>
              {(['auto', 'on', 'off'] as const).map((tm) => (
                <button
                  key={tm}
                  type="button"
                  data-testid={`pause-touch-${tm}`}
                  onClick={() => {
                    soundRef.current?.playUiClick();
                    updateSettings({ ...settings, touchMode: tm });
                  }}
                  className={`min-h-[32px] border px-1.5 py-1 text-[10px] font-semibold tracking-wider uppercase transition-colors ${
                    settings.touchMode === tm
                      ? 'border-[#e6c785] bg-[#2a1d12] text-[#e6c785]'
                      : 'border-[#c8a962]/25 bg-[#0e1512] text-[#9fb0a3] hover:border-[#c8a962]/60 hover:text-[#dce6df]'
                  }`}
                >
                  {tm === 'auto' ? t.touch_auto : tm === 'on' ? t.touch_on : t.touch_off}
                </button>
              ))}
            </div>
            <div className="mt-2.5 grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={handleStart}
                className="ui-jelly ui-bark-cut border border-[#e6c785] bg-gradient-to-r from-[#c8a962] to-[#dfba70] px-3 py-2 text-xs font-bold tracking-[0.1em] text-[#0d1210] uppercase hover:from-[#e6c785] hover:to-[#f0d08a]"
              >
                {t.resume}
              </button>
              <button
                type="button"
                onClick={() => {
                  soundRef.current?.playParchmentOpen();
                  setSettingsOpen(true);
                }}
                className="ui-jelly ui-world-surface ui-leaf-cut px-3 py-2 text-xs font-medium tracking-[0.08em] text-[#dce6df] uppercase hover:border-[#e6c785]"
              >
                {t.settings}
              </button>
              <button
                type="button"
                onClick={() => {
                  soundRef.current?.playUiClick();
                  setSuspendedBattle(false);
                  controllerRef.current?.resetHero();
                  controllerRef.current?.setMode('playing');
                }}
                className="ui-jelly ui-world-surface ui-leaf-cut px-3 py-2 text-xs font-medium tracking-[0.08em] text-[#dce6df] uppercase hover:border-[#e6c785]"
              >
                {t.campfire}
              </button>
              <button
                type="button"
                data-testid="pause-main-menu-btn"
                onClick={handleBackToTitle}
                className="ui-jelly border border-[#c8a962]/25 bg-transparent px-3 py-2 text-xs font-medium tracking-[0.08em] text-[#8ea092] uppercase hover:text-[#dce6df]"
              >
                {t.mainMenu}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DESTRUCTIVE NEW HUNT CONFIRMATION (ONLY IF SUSPENDED BATTLE EXISTS) */}
      {confirmRestartOpen && hud.mode === 'title' && (
        <div
          data-testid="confirm-restart-modal"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#070b09]/80 p-3"
        >
          <div className="ui-world-surface ui-bark-cut w-full max-w-sm p-4 text-center">
            <h3 className="font-display text-lg font-bold tracking-[0.06em] text-[#e6c785]">
              {t.confirmRestartTitle}
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-[#b8c4bc]">{t.confirmRestartBody}</p>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  soundRef.current?.playUiClick();
                  setConfirmRestartOpen(false);
                }}
                className="ui-jelly border border-[#c8a962]/30 px-3 py-2 text-xs font-medium tracking-[0.08em] text-[#dce6df] uppercase hover:border-[#e6c785]"
              >
                {t.confirmRestartCancel}
              </button>
              <button
                type="button"
                data-testid="confirm-restart-yes"
                onClick={confirmRestartAndLaunch}
                className="ui-jelly ui-bark-cut border border-[#e6c785] bg-gradient-to-r from-[#c8a962] to-[#dfba70] px-3 py-2 text-xs font-bold tracking-[0.08em] text-[#0d1210] uppercase hover:from-[#e6c785] hover:to-[#f0d08a]"
              >
                {t.confirmRestartYes}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* VICTORY / DEFEAT MODAL */}
      {hud.mode === 'gameover' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#070b09]/82 p-2 sm:p-3">
          <div className="ui-world-surface ui-bark-cut max-h-[96vh] w-full max-w-md overflow-hidden p-3.5 text-center sm:p-4">
            <div className="mb-1.5 flex justify-end">{UtilityTopRight}</div>
            <h2 className="font-display text-xl font-bold tracking-[0.06em] text-[#e6c785] sm:text-2xl">
              {hud.outcome === 'victory' ? t.victoryTitle : t.defeatTitle}
            </h2>
            <div className="ui-leaf-cut mt-2.5 grid grid-cols-3 gap-2 border border-[#c8a962]/25 bg-[#0e1512] p-2 text-xs">
              <div>
                <div className="text-[10px] text-[#8ea092] uppercase">{t.slain}</div>
                <div className="font-mono-code mt-0.5 text-base font-bold tabular-nums text-[#dce6df]">{hud.slainCount}</div>
              </div>
              <div>
                <div className="text-[10px] text-[#8ea092] uppercase">{t.silver}</div>
                <div className="font-mono-code mt-0.5 text-base font-bold tabular-nums text-[#e6c785]">{hud.silver}</div>
              </div>
              <div>
                <div className="text-[10px] text-[#8ea092] uppercase">{t.trophies}</div>
                <div className="font-mono-code mt-0.5 text-base font-bold tabular-nums text-[#d99b3c]">{hud.trophies}</div>
              </div>
            </div>
            <div className="mt-3 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {hud.outcome === 'victory' ? (
                <button
                  type="button"
                  data-start="true"
                  onClick={() => controllerRef.current?.enterEndlessHunt()}
                  className="ui-jelly ui-bark-cut border border-[#e6c785] bg-gradient-to-r from-[#c8a962] to-[#dfba70] px-4 py-2 text-xs font-bold tracking-[0.1em] text-[#0d1210] uppercase"
                >
                  {t.endlessHunt}
                </button>
              ) : (
                <button
                  type="button"
                  data-start="true"
                  onClick={() => controllerRef.current?.awakenAtCampfire()}
                  className="ui-jelly ui-bark-cut border border-[#e6c785] bg-gradient-to-r from-[#c8a962] to-[#dfba70] px-4 py-2 text-xs font-bold tracking-[0.1em] text-[#0d1210] uppercase"
                >
                  {t.campfire}
                </button>
              )}
              <button
                type="button"
                onClick={handleBackToTitle}
                className="ui-jelly border border-[#c8a962]/25 bg-transparent px-4 py-2 text-xs font-medium tracking-[0.1em] text-[#a5b5a8] uppercase hover:text-[#dce6df]"
              >
                {t.mainMenu}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SETTINGS DRAWER */}
      {settingsOpen && inputRef.current && (
        <SettingsModal
          settings={settings}
          input={inputRef.current}
          music={musicRef.current}
          musicState={musicState}
          motivation={motivation}
          onMotivationChange={setMotivation}
          onUpdate={updateSettings}
          onClose={() => setSettingsOpen(false)}
          onPlayClick={() => {
            soundRef.current?.unlock();
            soundRef.current?.playUiRustle();
          }}
          onSliderRustle={() => {
            soundRef.current?.unlock();
            soundRef.current?.playSliderRustle();
          }}
        />
      )}
    </div>
  );
}
