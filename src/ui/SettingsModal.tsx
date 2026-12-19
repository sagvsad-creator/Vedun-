import { useEffect, useRef, useState } from 'react';
import { Monitor, Sliders, Volume2, Keyboard, SkipBack, SkipForward, Play, Pause, Music, ChevronLeft, ChevronRight } from 'lucide-react';
import {
  getTrackDisplaySituation,
  getTrackDisplayTitle,
  MUSIC_TRACKS,
  type MusicCarouselPlayer,
  type MusicCarouselState,
} from '../audio/musicCarousel';
import type { DifficultyId, GraphicsPresetId, PlayerMotivationId } from '../core/events';
import {
  formatDifficultyLabel,
  formatGraphicsLabel,
  getT,
  isRtlLanguage,
  LANGUAGE_OPTIONS,
  type LanguageCode,
} from '../core/i18n';
import type { InputHub } from '../core/input';
import { MOTIVATION_OPTIONS } from '../core/motivationContext';
import {
  cloneDefaultKeybinds,
  formatBindingCode,
  type BindableAction,
  type GameSettings,
  type TouchMode,
} from '../core/settings';
import { paginateItems } from '../utils/modalPagination';

type SettingsTab = 'general' | 'graphics' | 'audio' | 'controls';

const REBINDABLE_ACTIONS: BindableAction[] = [
  'move_forward',
  'move_back',
  'move_left',
  'move_right',
  'jump',
  'dash',
  'attack_light',
  'attack_heavy',
  'cast_sign',
  'sign_1',
  'sign_2',
  'sign_3',
  'sign_4',
  'ability_whirl',
  'ability_lunge',
  'spell_perun',
  'spell_nav',
  'sense',
  'switch_blade',
  'alchemy',
  'notebook',
  'cycle_tod',
  'camera_reset',
  'pause',
];

const CONTROLS_PAGE_SIZE = 5;
const TRACKS_PAGE_SIZE = 4;

export function SettingsModal(props: {
  settings: GameSettings;
  input: InputHub;
  music?: MusicCarouselPlayer | null;
  musicState?: MusicCarouselState;
  motivation?: PlayerMotivationId;
  onMotivationChange?: (next: PlayerMotivationId) => void;
  onUpdate: (next: GameSettings) => void;
  onClose: () => void;
  onPlayClick: () => void;
  onSliderRustle?: () => void;
}) {
  const { settings, input, music, musicState, motivation, onMotivationChange, onUpdate, onClose, onPlayClick, onSliderRustle } = props;
  const [tab, setTab] = useState<SettingsTab>('general');
  const [subPage, setSubPage] = useState(0);
  const [capturing, setCapturing] = useState<{ action: BindableAction; slot: 'primary' | 'secondary' } | null>(null);
  const capturingRef = useRef(capturing);
  capturingRef.current = capturing;
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const suppressClickUntilRef = useRef(0);

  const t = getT(settings.language);
  const rtl = isRtlLanguage(settings.language);

  useEffect(() => {
    input.setModalSuspended(true);
    return () => {
      input.cancelRebindCapture();
      input.setModalSuspended(false);
    };
  }, [input]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        if (capturingRef.current !== null) {
          input.cancelRebindCapture();
          setCapturing(null);
        } else {
          onCloseRef.current();
        }
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => {
      window.removeEventListener('keydown', onKey, true);
    };
  }, [input]);

  const startCapture = (action: BindableAction, slot: 'primary' | 'secondary') => {
    if (performance.now() < suppressClickUntilRef.current) return;
    (document.activeElement as HTMLElement | null)?.blur?.();
    onPlayClick();
    setCapturing({ action, slot });
    input.startRebindCapture((code) => {
      if (code.startsWith('Mouse')) {
        suppressClickUntilRef.current = performance.now() + 220;
      }
      setCapturing(null);
      const curSettings = settingsRef.current;
      const nextKeybinds = { ...curSettings.keybinds };
      for (const k of REBINDABLE_ACTIONS) {
        nextKeybinds[k] = { ...nextKeybinds[k] };
      }
      const prevCode = nextKeybinds[action][slot];
      for (const other of REBINDABLE_ACTIONS) {
        if (other === action) continue;
        if (nextKeybinds[other].primary === code) {
          if (slot === 'primary' && prevCode) {
            nextKeybinds[other].primary = prevCode;
          } else {
            nextKeybinds[other].primary = nextKeybinds[other].secondary ?? '';
            delete nextKeybinds[other].secondary;
          }
        }
        if (nextKeybinds[other].secondary === code) {
          delete nextKeybinds[other].secondary;
        }
      }
      if (slot === 'primary') {
        if (nextKeybinds[action].secondary === code) {
          delete nextKeybinds[action].secondary;
        }
        nextKeybinds[action].primary = code;
      } else {
        if (nextKeybinds[action].primary === code) {
          return;
        }
        nextKeybinds[action].secondary = code;
      }
      onUpdate({ ...curSettings, keybinds: nextKeybinds });
    });
  };

  const clearSecondary = (action: BindableAction) => {
    onPlayClick();
    const nextKeybinds = {
      ...settings.keybinds,
      [action]: { primary: settings.keybinds[action].primary },
    };
    onUpdate({ ...settings, keybinds: nextKeybinds });
  };

  const resetBinds = () => {
    onPlayClick();
    setCapturing(null);
    input.cancelRebindCapture();
    onUpdate({ ...settings, keybinds: cloneDefaultKeybinds() });
  };

  const getActionLabel = (act: BindableAction): string => {
    const key = `act_${act}` as keyof typeof t;
    return (t[key] as string) ?? act;
  };

  const audioTrackPages = Math.ceil(MUSIC_TRACKS.length / TRACKS_PAGE_SIZE);
  const totalPages =
    tab === 'general'
      ? 2
      : tab === 'graphics'
        ? 1
        : tab === 'audio'
          ? 1 + audioTrackPages
          : Math.ceil(REBINDABLE_ACTIONS.length / CONTROLS_PAGE_SIZE);
  const clampedPage = Math.max(0, Math.min(totalPages - 1, subPage));

  const controlsSlice = paginateItems(REBINDABLE_ACTIONS, CONTROLS_PAGE_SIZE, clampedPage);
  const tracksSlice = paginateItems(MUSIC_TRACKS, TRACKS_PAGE_SIZE, Math.max(0, clampedPage - 1));

  return (
    <div
      dir={rtl ? 'rtl' : 'ltr'}
      data-testid="settings-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#090c10]/88 p-1.5 sm:p-3"
    >
      <div className="flex max-h-[96vh] w-full max-w-xl flex-col overflow-hidden border border-[#c2a35a]/40 bg-[#0e1012] text-[#ece8df] shadow-2xl">
        {/* Compact Header */}
        <div className="flex items-center justify-between border-b border-[#ece8df]/15 px-3 py-1.5">
          <h2 className="font-display text-base font-bold tracking-[0.08em] uppercase sm:text-lg">
            {t.settings}
          </h2>
          <button
            type="button"
            onClick={() => {
              onPlayClick();
              onClose();
            }}
            className="min-h-[32px] border border-[#ece8df]/25 px-2.5 py-1 text-[11px] font-semibold tracking-[0.1em] text-[#a4b8b0] uppercase hover:border-[#d97b29] hover:text-[#ece8df]"
          >
            {t.close}
          </button>
        </div>

        {/* Compact Tabs */}
        <div className="grid grid-cols-4 border-b border-[#ece8df]/15 bg-[#121618] text-[11px] font-semibold">
          {(
            [
              ['general', t.tab_general, Sliders],
              ['graphics', t.tab_graphics, Monitor],
              ['audio', t.tab_audio, Volume2],
              ['controls', t.tab_controls, Keyboard],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                onPlayClick();
                setTab(id);
                setSubPage(0);
              }}
              className={`flex min-h-[34px] items-center justify-center gap-1 border-b-2 px-1.5 py-1.5 transition-colors ${
                tab === id
                  ? 'border-[#d97b29] bg-[#1b1712] text-[#f28c28]'
                  : 'border-transparent text-[#8d948a] hover:text-[#ece8df]'
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{label}</span>
            </button>
          ))}
        </div>

        {/* Single-Viewport Content (No Vertical Scroll) */}
        <div className="space-y-2.5 p-2.5 sm:p-3">
          {tab === 'general' && clampedPage === 0 && (
            <>
              <div>
                <label className="mb-1 block text-[10px] font-semibold tracking-[0.12em] text-[#a4b8b0] uppercase">
                  {t.languageLabel} (16)
                </label>
                <div className="grid grid-cols-4 gap-1">
                  {LANGUAGE_OPTIONS.map((opt) => (
                    <button
                      key={opt.code}
                      type="button"
                      onClick={() => {
                        onPlayClick();
                        onUpdate({ ...settings, language: opt.code as LanguageCode });
                      }}
                      className={`truncate border px-1.5 py-1 text-left text-[11px] transition-colors ${
                        settings.language === opt.code
                          ? 'border-[#f28c28] bg-[#2a1d12] font-semibold text-[#f28c28]'
                          : 'border-[#ece8df]/15 bg-[#121618] text-[#ece8df]/85 hover:border-[#d97b29]/50'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-1 block text-[10px] font-semibold tracking-[0.12em] text-[#a4b8b0] uppercase">
                  {t.difficultyLabel}
                </label>
                <div className="grid grid-cols-2 gap-1 sm:grid-cols-4">
                  {(['story', 'normal', 'hard', 'death_march'] as DifficultyId[]).map((diff) => (
                    <button
                      key={diff}
                      type="button"
                      onClick={() => {
                        onPlayClick();
                        onUpdate({ ...settings, difficulty: diff });
                      }}
                      className={`border px-2 py-1.5 text-[11px] font-medium transition-colors ${
                        settings.difficulty === diff
                          ? 'border-[#f28c28] bg-[#2a1d12] text-[#f28c28]'
                          : 'border-[#ece8df]/15 bg-[#121618] text-[#ece8df]/85 hover:border-[#d97b29]/50'
                      }`}
                    >
                      {formatDifficultyLabel(settings.language, diff)}
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          {tab === 'general' && clampedPage === 1 && (
            <>
              <div>
                <label className="mb-1 block text-[10px] font-semibold tracking-[0.12em] text-[#a4b8b0] uppercase">
                  {t.touchModeLabel}
                </label>
                <div className="grid grid-cols-3 gap-1">
                  {(['auto', 'on', 'off'] as TouchMode[]).map((tm) => (
                    <button
                      key={tm}
                      type="button"
                      onClick={() => {
                        onPlayClick();
                        onUpdate({ ...settings, touchMode: tm });
                      }}
                      className={`border px-2 py-1.5 text-[11px] font-medium transition-colors ${
                        settings.touchMode === tm
                          ? 'border-[#f28c28] bg-[#2a1d12] text-[#f28c28]'
                          : 'border-[#ece8df]/15 bg-[#121618] text-[#ece8df]/85 hover:border-[#d97b29]/50'
                      }`}
                    >
                      {tm === 'auto' ? t.touch_auto : tm === 'on' ? t.touch_on : t.touch_off}
                    </button>
                  ))}
                </div>
              </div>

              {motivation && onMotivationChange && (
                <div>
                  <label className="mb-1 block text-[10px] font-semibold tracking-[0.12em] text-[#a4b8b0] uppercase">
                    {t.motivHeading}
                  </label>
                  <div className="grid grid-cols-3 gap-1">
                    {MOTIVATION_OPTIONS.map((m) => (
                      <button
                        key={m}
                        type="button"
                        data-testid={`motivation-${m}`}
                        onClick={() => {
                          onPlayClick();
                          onMotivationChange(m);
                        }}
                        className={`border px-2 py-1.5 text-left text-[11px] font-medium transition-colors ${
                          motivation === m
                            ? 'border-[#f28c28] bg-[#2a1d12] text-[#f28c28]'
                            : 'border-[#ece8df]/15 bg-[#121618] text-[#ece8df]/85 hover:border-[#d97b29]/50'
                        }`}
                      >
                        {t[`motiv_${m}_title`]}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-1.5">
                <div className="border border-[#ece8df]/15 bg-[#121618] px-2.5 py-1.5">
                  <div className="mb-1 flex items-center justify-between text-[10px] font-semibold uppercase">
                    <span className="text-[#a4b8b0]">{t.uiScaleLabel}</span>
                    <span className="font-mono-code tabular-nums text-[#f28c28]">
                      {Math.round(settings.uiScale * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    aria-label={t.uiScaleLabel}
                    min={80}
                    max={135}
                    step={5}
                    value={Math.round(settings.uiScale * 100)}
                    onChange={(e) => {
                      onSliderRustle?.();
                      onUpdate({ ...settings, uiScale: Number(e.target.value) / 100 });
                    }}
                    className="w-full accent-[#d97b29]"
                  />
                </div>

                <label className="flex cursor-pointer items-center justify-between border border-[#ece8df]/15 bg-[#121618] px-2.5 py-1.5">
                  <span className="text-[11px] font-semibold tracking-[0.06em] text-[#ece8df] uppercase">
                    {t.highContrastLabel}
                  </span>
                  <input
                    type="checkbox"
                    aria-label={t.highContrastLabel}
                    checked={settings.highContrast}
                    onChange={(e) => {
                      onPlayClick();
                      onUpdate({ ...settings, highContrast: e.target.checked });
                    }}
                    className="h-4 w-4 accent-[#d97b29]"
                  />
                </label>
              </div>
            </>
          )}

          {tab === 'graphics' && (
            <div>
              <label className="mb-1.5 block text-[10px] font-semibold tracking-[0.12em] text-[#a4b8b0] uppercase">
                {t.graphicsLabel}
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                {(['low', 'medium', 'high', 'ultra'] as GraphicsPresetId[]).map((gfx) => (
                  <button
                    key={gfx}
                    type="button"
                    onClick={() => {
                      onPlayClick();
                      onUpdate({ ...settings, graphics: gfx });
                    }}
                    className={`border px-3 py-2 text-left text-xs transition-colors ${
                      settings.graphics === gfx
                        ? 'border-[#f28c28] bg-[#2a1d12] font-semibold text-[#f28c28]'
                        : 'border-[#ece8df]/15 bg-[#121618] text-[#ece8df] hover:border-[#d97b29]/50'
                    }`}
                  >
                    {formatGraphicsLabel(settings.language, gfx)}
                  </button>
                ))}
              </div>
            </div>
          )}

          {tab === 'audio' && clampedPage === 0 && (
            <div className="space-y-1.5">
              <label className="flex cursor-pointer items-center justify-between border border-[#ece8df]/15 bg-[#121618] px-3 py-1.5">
                <span className="text-xs font-medium">{t.muteAudio}</span>
                <input
                  type="checkbox"
                  checked={settings.audio.muted}
                  onChange={(e) =>
                    onUpdate({
                      ...settings,
                      audio: { ...settings.audio, muted: e.target.checked },
                    })
                  }
                  className="h-4 w-4 accent-[#d97b29]"
                />
              </label>

              {(
                [
                  ['master', t.masterVol],
                  ['music', t.musicVol],
                  ['sfx', t.sfxVol],
                ] as const
              ).map(([field, label]) => (
                <div key={field} className="border border-[#ece8df]/15 bg-[#121618] px-3 py-1.5">
                  <div className="mb-1 flex justify-between text-[11px] font-semibold uppercase">
                    <span className="text-[#a4b8b0]">{label}</span>
                    <span className="font-mono-code tabular-nums text-[#f28c28]">
                      {Math.round(settings.audio[field] * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={Math.round(settings.audio[field] * 100)}
                    onChange={(e) => {
                      onSliderRustle?.();
                      onUpdate({
                        ...settings,
                        audio: { ...settings.audio, [field]: Number(e.target.value) / 100 },
                      });
                    }}
                    className="w-full accent-[#d97b29]"
                  />
                </div>
              ))}
            </div>
          )}

          {tab === 'audio' && clampedPage >= 1 && (
            <div className="border border-[#d97b29]/30 bg-[#121618] p-2">
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <Music className="h-3.5 w-3.5 text-[#f28c28]" />
                  <span className="text-[11px] font-semibold tracking-[0.08em] text-[#ece8df] uppercase">
                    {t.musicPlaylistLabel}
                  </span>
                </div>
                {music && musicState && (
                  <div className="flex items-center gap-1">
                    <span className="font-mono-code mr-1 text-[10px] text-[#a4b8b0]">
                      {musicState.currentIndex + 1}/{MUSIC_TRACKS.length}
                    </span>
                    <button
                      type="button"
                      aria-label="Previous track"
                      onClick={() => {
                        onPlayClick();
                        music.prev();
                      }}
                      className="flex h-6 w-6 items-center justify-center border border-[#ece8df]/20 bg-[#0e1012] text-[#ece8df] hover:border-[#d97b29] hover:text-[#f28c28]"
                    >
                      <SkipBack className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      aria-label={musicState.isPlaying ? 'Pause music' : 'Play music'}
                      onClick={() => {
                        onPlayClick();
                        music.togglePlay();
                      }}
                      className="flex h-6 w-6 items-center justify-center border border-[#d97b29]/60 bg-[#241a10] text-[#f28c28] hover:bg-[#d97b29] hover:text-[#0e1012]"
                    >
                      {musicState.isPlaying ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                    </button>
                    <button
                      type="button"
                      aria-label="Next track"
                      onClick={() => {
                        onPlayClick();
                        music.next();
                      }}
                      className="flex h-6 w-6 items-center justify-center border border-[#ece8df]/20 bg-[#0e1012] text-[#ece8df] hover:border-[#d97b29] hover:text-[#f28c28]"
                    >
                      <SkipForward className="h-3 w-3" />
                    </button>
                  </div>
                )}
              </div>

              {musicState && musicState.availableCount === 0 && (
                <p className="mb-1.5 border border-[#d97b29]/25 bg-[#1b150f] px-2 py-1 text-[10px] text-[#d97b29]">
                  {t.musicMissingHint}
                </p>
              )}

              <div className="divide-y divide-[#ece8df]/10 border border-[#ece8df]/10 bg-[#0e1012]">
                {tracksSlice.items.map((track, localIdx) => {
                  const idx = tracksSlice.pageIndex * TRACKS_PAGE_SIZE + localIdx;
                  const active = (musicState?.currentIndex ?? 0) === idx;
                  const available = musicState ? Boolean(musicState.availableFiles[track.file]) : false;
                  return (
                    <button
                      key={track.id}
                      type="button"
                      onClick={() => {
                        onPlayClick();
                        music?.selectTrack(idx);
                      }}
                      className={`flex w-full items-center justify-between gap-2 px-2.5 py-1.5 text-left transition-colors ${
                        active ? 'bg-[#251a10] text-[#f28c28]' : 'text-[#ece8df]/85 hover:bg-[#161b1e]'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="truncate text-[11px] font-semibold">
                          {idx + 1}. {getTrackDisplayTitle(track, settings.language)}
                        </div>
                        <div className="truncate text-[10px] text-[#8d948a]">
                          {getTrackDisplaySituation(track, settings.language)}
                        </div>
                      </div>
                      <span className="font-mono-code shrink-0 text-[10px] text-[#a4b8b0]">
                        {active ? (musicState?.isPlaying ? 'PLAY' : available ? 'READY' : 'QUEUE') : available ? 'OGG' : '—'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'controls' && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="font-mono-code text-[10px] text-[#8d948a] uppercase">
                  {controlsSlice.pageIndex + 1}/{controlsSlice.totalPages}
                </span>
                <button
                  type="button"
                  onClick={resetBinds}
                  className="border border-[#d97b29]/50 px-2.5 py-1 text-[10px] font-semibold tracking-[0.08em] text-[#d97b29] uppercase hover:bg-[#d97b29] hover:text-[#0e1012]"
                >
                  {t.resetBinds}
                </button>
              </div>
              <div className="divide-y divide-[#ece8df]/10 border border-[#ece8df]/15 bg-[#121618]">
                {controlsSlice.items.map((act) => {
                  const pair = settings.keybinds[act];
                  const capPrimary = capturing?.action === act && capturing.slot === 'primary';
                  const capSecondary = capturing?.action === act && capturing.slot === 'secondary';
                  return (
                    <div key={act} className="flex items-center justify-between gap-2 px-2.5 py-1.5 text-[11px]">
                      <span className="truncate font-medium text-[#ece8df]">{getActionLabel(act)}</span>
                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          data-bind-action={act}
                          data-bind-slot="primary"
                          onClick={() => startCapture(act, 'primary')}
                          className={`font-mono-code min-w-[70px] border px-1.5 py-0.5 text-center text-[11px] font-semibold transition-colors ${
                            capPrimary
                              ? 'border-[#f28c28] bg-[#d97b29] text-[#0e1012]'
                              : 'border-[#d97b29]/45 bg-[#0e1012] text-[#f28c28] hover:border-[#f28c28]'
                          }`}
                        >
                          {capPrimary ? t.pressKeyPrompt : formatBindingCode(pair.primary)}
                        </button>
                        <button
                          type="button"
                          data-bind-action={act}
                          data-bind-slot="secondary"
                          onClick={() => startCapture(act, 'secondary')}
                          className={`font-mono-code min-w-[54px] border px-1.5 py-0.5 text-center text-[11px] transition-colors ${
                            capSecondary
                              ? 'border-[#f28c28] bg-[#d97b29] text-[#0e1012]'
                              : 'border-[#ece8df]/20 bg-[#0e1012] text-[#9ab0bc] hover:border-[#d97b29]/60'
                          }`}
                        >
                          {capSecondary ? t.pressKeyPrompt : pair.secondary ? formatBindingCode(pair.secondary) : '—'}
                        </button>
                        {pair.secondary && (
                          <button
                            type="button"
                            aria-label="Clear secondary bind"
                            onClick={() => clearSecondary(act)}
                            className="border border-[#ece8df]/15 px-1.5 py-0.5 text-[10px] text-[#8d948a] hover:border-[#c9343a] hover:text-[#c9343a]"
                          >
                            ×
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Compact Prev / Next Footer for Multi-Page Tabs */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-[#ece8df]/15 bg-[#121618] px-3 py-1.5 text-[11px]">
            <button
              type="button"
              data-testid="settings-prev-btn"
              disabled={clampedPage <= 0}
              onClick={() => {
                onPlayClick();
                setSubPage((p) => Math.max(0, p - 1));
              }}
              className="flex min-h-[28px] items-center gap-1 border border-[#ece8df]/20 px-2.5 py-1 font-semibold tracking-wider text-[#ece8df] uppercase hover:border-[#d97b29] disabled:opacity-35"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              <span>{t.pagePrev}</span>
            </button>
            <span className="font-mono-code text-[11px] text-[#a4b8b0]">
              {clampedPage + 1} / {totalPages}
            </span>
            <button
              type="button"
              data-testid="settings-next-btn"
              disabled={clampedPage >= totalPages - 1}
              onClick={() => {
                onPlayClick();
                setSubPage((p) => Math.min(totalPages - 1, p + 1));
              }}
              className="flex min-h-[28px] items-center gap-1 border border-[#d97b29]/60 bg-[#231a10] px-2.5 py-1 font-semibold tracking-wider text-[#f28c28] uppercase hover:bg-[#d97b29] hover:text-[#0e1012] disabled:opacity-35"
            >
              <span>{t.pageNext}</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
