import { Pause, Play, SkipBack, SkipForward } from 'lucide-react';
import { memo, useMemo } from 'react';
import { getTrackDisplayTitle, type MusicCarouselState, type MusicTrackMeta } from '../audio/musicCarousel';
import type { AbilityId } from '../core/events';
import type { TranslationMap } from '../core/i18n';
import { formatBindingCode, type GameSettings } from '../core/settings';
import type { ActiveInputMode } from '../hooks/useInputMode';
import type { SceneSnapshot } from '../view/helloScene';

const BLIP_COLOR_CLASS: Record<string, string> = {
  boss: 'h-2.5 w-2.5 bg-[#e67e22] ring-1 ring-[#f3d18d]/80',
  enemy: 'h-1.5 w-1.5 bg-[#d44c49]',
  totem: 'h-1.5 w-1.5 bg-[#b83238]',
  brazier: 'h-1.5 w-1.5 bg-[#7ab6c4]',
  campfire: 'h-2 w-2 bg-[#d99b3c]',
  dam: 'h-2 w-2 bg-[#62d9e8]',
  rune: 'h-1.5 w-1.5 bg-[#4cd495]',
  chest: 'h-2 w-2 bg-[#f4cf6e]',
  relic: 'h-2 w-2 bg-[#8fc7d4] ring-1 ring-[#f4cf6e]/75',
  rite: 'h-2 w-2 bg-[#7ce6ff] ring-1 ring-[#f2d06b]/80',
};

interface DesktopControlsProps {
  hud: SceneSnapshot;
  settings: GameSettings;
  t: TranslationMap;
  inputMode?: ActiveInputMode;
  musicState: MusicCarouselState;
  currentTrack: MusicTrackMeta;
  signPulseActive: boolean;
  onTriggerAbility: (ability: AbilityId) => void;
  onLightAttack: () => void;
  onHeavyAttack: () => void;
  onMusicPrev: () => void;
  onMusicToggle: () => void;
  onMusicNext: () => void;
}

export const DesktopControls = memo(function DesktopControls({
  hud,
  settings,
  t,
  inputMode = 'desktop',
  musicState,
  currentTrack,
  signPulseActive,
  onTriggerAbility,
  onLightAttack,
  onHeavyAttack,
  onMusicPrev,
  onMusicToggle,
  onMusicNext,
}: DesktopControlsProps) {
  const isGamepad = inputMode === 'gamepad';
  const showKeyLabels = settings.touchMode !== 'on';
  const lightBadge = isGamepad ? 'X' : formatBindingCode(settings.keybinds.attack_light.primary);
  const heavyBadge = isGamepad ? 'Y' : formatBindingCode(settings.keybinds.attack_heavy.primary);

  const abilities = useMemo(
    (): readonly [AbilityId, string, string, string, string, string][] => [
      [
        'whirlwind',
        isGamepad ? 'LT' : formatBindingCode(settings.keybinds.ability_whirl.primary),
        t.ab_whirlwind,
        t.act_ability_whirl,
        'text-[#8fc7d4] hover:drop-shadow-[0_0_8px_rgba(143,199,212,0.8)]',
        'M12 4C16.5 4 20 7.5 20 12C20 16 17 19 13 19.5M12 8C9.2 8 7.5 10 7.5 12.5C7.5 15 9.5 16.5 12 16.5M5 9L3.5 13L7.5 12',
      ],
      [
        'lunge',
        isGamepad ? 'RB' : formatBindingCode(settings.keybinds.ability_lunge.primary),
        t.ab_lunge,
        t.act_ability_lunge,
        'text-[#d8b76a] hover:drop-shadow-[0_0_8px_rgba(216,183,106,0.85)]',
        'M4 16L17 5M17 5L12 5M17 5L17 10M6 19C9 15 12 13 18 12',
      ],
      [
        'perun',
        isGamepad ? 'LB' : formatBindingCode(settings.keybinds.spell_perun.primary),
        t.ab_perun,
        t.act_spell_perun,
        'text-[#8ad4eb] hover:drop-shadow-[0_0_8px_rgba(138,212,235,0.85)]',
        'M13.5 3L6.5 12.5H12L10.5 21L18 11H12.5L13.5 3Z',
      ],
      [
        'nav_ritual',
        isGamepad ? 'RT' : formatBindingCode(settings.keybinds.spell_nav.primary),
        t.ab_nav_ritual,
        t.act_spell_nav,
        'text-[#d96267] hover:drop-shadow-[0_0_8px_rgba(217,98,103,0.85)]',
        'M12 4C8.5 7 6 10.2 6 13.5C6 17 8.7 19.8 12 20C15.3 19.8 18 17 18 13.5C18 10.2 15.5 7 12 4ZM9.5 13L12 16.5L14.5 13',
      ],
    ],
    [
      isGamepad,
      settings.keybinds.ability_whirl.primary,
      settings.keybinds.ability_lunge.primary,
      settings.keybinds.spell_perun.primary,
      settings.keybinds.spell_nav.primary,
      t.ab_whirlwind,
      t.act_ability_whirl,
      t.ab_lunge,
      t.act_ability_lunge,
      t.ab_perun,
      t.act_spell_perun,
      t.ab_nav_ritual,
      t.act_spell_nav,
    ],
  );

  // Rotate blips into camera-relative compass space so Top = Camera Forward
  const cosYaw = Math.cos(hud.cameraYaw);
  const sinYaw = Math.sin(hud.cameraYaw);
  const mapRange = 26;

  return (
    <div className="pointer-events-none flex w-full flex-col gap-1.5">
      {/* Row above quiet bottom line: Muted Bronze Compass + Borderless Grimoire Rune Skill Bar */}
      <div className="flex items-end justify-between">
        <div
          data-testid="forest-minimap"
          title={t.minimapLabel}
          className="relative hidden h-20 w-20 items-center justify-center overflow-hidden rounded-full border border-[#5a4b2e]/50 bg-[#080c0a]/58 lg:flex"
        >
          <div className="pointer-events-none absolute inset-1.5 rounded-full border border-dashed border-[#5a4b2e]/30" />
          <div className="pointer-events-none absolute top-0.5 font-mono-code text-[7px] font-semibold text-[#9a8352]/80">
            N
          </div>
          {hud.minimapBlips.map((b, idx) => {
            const rx = b.dx * cosYaw - b.dz * sinYaw;
            const rz = b.dx * sinYaw + b.dz * cosYaw;
            const clampScale = Math.min(1, 24 / Math.max(1, Math.hypot(rx, rz)));
            const px = 40 + ((rx * clampScale) / mapRange) * 31;
            const py = 40 - ((rz * clampScale) / mapRange) * 31;
            const colorClass = BLIP_COLOR_CLASS[b.kind] ?? 'h-1.5 w-1.5 bg-[#5ec484]';
            return (
              <span
                key={`${b.kind}-${idx}`}
                style={{ left: `${px}px`, top: `${py}px` }}
                className={`pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-full ${colorClass}`}
              />
            );
          })}
          <svg viewBox="0 0 16 16" className="relative z-10 h-3 w-3 text-[#c6d1c9]" fill="currentColor" aria-hidden="true">
            <polygon points="8,2 13,13 8,10.5 3,13" />
          </svg>
        </div>

        {/* Minimalist Borderless Rune Skill Dock — text labels appear ONLY on hover/focus */}
        <div
          data-testid="ability-action-bar"
          className={`pointer-events-auto ui-rune-stone flex items-center justify-center gap-2 border border-[#5a4b2e]/30 bg-black/45 px-3 py-1.5 transition-shadow duration-300 ${
            signPulseActive ? 'shadow-[0_0_18px_rgba(194,163,90,0.28)]' : ''
          }`}
        >
          {/* Light Strike */}
          <button
            type="button"
            tabIndex={-1}
            aria-label={t.ab_light}
            onClick={(e) => {
              e.currentTarget.blur();
              onLightAttack();
            }}
            className={`group relative flex h-10 w-10 cursor-pointer items-center justify-center rounded-full transition-all duration-150 ${
              hud.lightCooldown > 0
                ? 'bg-black/45 text-[#67726b] opacity-55'
                : 'bg-black/30 text-[#d8e2dc] opacity-85 hover:bg-black/60 hover:opacity-100 hover:drop-shadow-[0_0_8px_rgba(220,230,223,0.75)]'
            }`}
          >
            {hud.lightCooldown > 0 && (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 rounded-full bg-black/65"
                style={{ clipPath: `inset(${100 - Math.min(100, (hud.lightCooldown / Math.max(0.1, hud.lightMaxCooldown)) * 100)}% 0 0 0)` }}
              />
            )}
            <svg viewBox="0 0 24 24" className="relative z-10 h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
              <path d="M5 19L18.5 5.5M14.5 5L19 5V9.5M7.5 14.5L9.5 16.5" />
            </svg>
            {showKeyLabels && (
              <span className="font-mono-code pointer-events-none absolute -top-1 -right-1 z-20 rounded bg-black/75 px-1 text-[9px] text-[#8d9991]">
                {lightBadge}
              </span>
            )}
            {hud.lightCooldown > 0 && (
              <span className="font-mono-code pointer-events-none absolute z-20 text-[9px] font-bold text-[#dce6df]">
                {hud.lightCooldown.toFixed(1)}
              </span>
            )}
            <span className="font-serif-hud pointer-events-none absolute -top-7 left-1/2 z-30 -translate-x-1/2 whitespace-nowrap rounded bg-black/85 px-2 py-0.5 text-[11px] text-[#c2a35a] opacity-0 transition-opacity group-hover:opacity-100">
              {t.ab_light}
            </span>
          </button>

          {/* Heavy Cleave */}
          <button
            type="button"
            tabIndex={-1}
            aria-label={t.ab_heavy}
            onClick={(e) => {
              e.currentTarget.blur();
              onHeavyAttack();
            }}
            className={`group relative flex h-10 w-10 cursor-pointer items-center justify-center rounded-full transition-all duration-150 ${
              hud.heavyCooldown > 0
                ? 'bg-black/45 text-[#67726b] opacity-55'
                : 'bg-black/30 text-[#d8b76a] opacity-85 hover:bg-black/60 hover:opacity-100 hover:drop-shadow-[0_0_8px_rgba(216,183,106,0.85)]'
            }`}
          >
            {hud.heavyCooldown > 0 && (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 rounded-full bg-black/65"
                style={{ clipPath: `inset(${100 - Math.min(100, (hud.heavyCooldown / Math.max(0.1, hud.heavyMaxCooldown)) * 100)}% 0 0 0)` }}
              />
            )}
            <svg viewBox="0 0 24 24" className="relative z-10 h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
              <path d="M4 17.5C7.5 10.5 13 6.5 19.5 5C17.5 12 13.5 16.5 7 19.5M11.5 12.5L16 8" />
            </svg>
            {showKeyLabels && (
              <span className="font-mono-code pointer-events-none absolute -top-1 -right-1 z-20 rounded bg-black/75 px-1 text-[9px] text-[#8d9991]">
                {heavyBadge}
              </span>
            )}
            {hud.heavyCooldown > 0 && (
              <span className="font-mono-code pointer-events-none absolute z-20 text-[9px] font-bold text-[#e6c785]">
                {hud.heavyCooldown.toFixed(1)}
              </span>
            )}
            <span className="font-serif-hud pointer-events-none absolute -top-7 left-1/2 z-30 -translate-x-1/2 whitespace-nowrap rounded bg-black/85 px-2 py-0.5 text-[11px] text-[#c2a35a] opacity-0 transition-opacity group-hover:opacity-100">
              {t.ab_heavy}
            </span>
          </button>

          {/* 4 Grimoire Abilities / Spells */}
          {abilities.map(([abId, keyLabel, shortName, fullTitle, toneClass, svgPath]) => {
            const cd = hud.abilityCooldowns[abId];
            const maxCd = Math.max(0.1, hud.abilityMaxCooldowns[abId]);
            const cdPct = Math.max(0, Math.min(100, (cd / maxCd) * 100));
            return (
              <button
                key={abId}
                type="button"
                tabIndex={-1}
                data-testid={`ability-${abId}`}
                aria-label={fullTitle}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onTriggerAbility(abId);
                }}
                className={`group relative flex h-10 w-10 cursor-pointer items-center justify-center rounded-full transition-all duration-150 ${
                  cd > 0
                    ? 'bg-black/45 text-[#67726b] opacity-55'
                    : `bg-black/30 opacity-80 hover:bg-black/60 hover:opacity-100 ${toneClass}`
                }`}
              >
                {cd > 0 && (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 rounded-full bg-black/65"
                    style={{ clipPath: `inset(${100 - cdPct}% 0 0 0)` }}
                  />
                )}
                <svg viewBox="0 0 24 24" className="relative z-10 h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
                  <path d={svgPath} />
                </svg>
                {showKeyLabels && (
                  <span className="font-mono-code pointer-events-none absolute -top-1 -right-1 z-20 rounded bg-black/75 px-1 text-[9px] text-[#8d9991]">
                    {keyLabel}
                  </span>
                )}
                {cd > 0 && (
                  <span className="font-mono-code pointer-events-none absolute z-20 text-[9px] font-bold text-[#dce6df]">
                    {cd.toFixed(1)}
                  </span>
                )}
                <span className="font-serif-hud pointer-events-none absolute -top-7 left-1/2 z-30 -translate-x-1/2 whitespace-nowrap rounded bg-black/85 px-2 py-0.5 text-[11px] text-[#c2a35a] opacity-0 transition-opacity group-hover:opacity-100">
                  {shortName}
                </span>
              </button>
            );
          })}
        </div>

        <div className="hidden w-20 lg:block" aria-hidden="true" />
      </div>

      {/* Quiet unboxed footer line: Slain | Silver | Trophies | Nav + whisper-light music controls */}
      <div className="flex items-center justify-between gap-4 px-1 text-[11px]">
        <div className="font-mono-code text-shadow-world flex items-center gap-2 whitespace-nowrap rounded bg-black/35 px-2.5 py-0.5 text-[#b6c2b9]">
          <span>
            {t.slain}: <strong className="font-normal text-[#dce6df] tabular-nums">{hud.slainCount}</strong>
          </span>
          <span className="opacity-45">|</span>
          <span>
            {t.silver}: <strong className="font-normal text-[#d4b66e] tabular-nums">{hud.silver}</strong>
          </span>
          <span className="opacity-45">|</span>
          <span>
            {t.trophies}: <strong className="font-normal text-[#d4954c] tabular-nums">{hud.trophies}</strong>
          </span>
          <span className="opacity-45">|</span>
          <span>
            {t.navMark}: <strong className="font-normal text-[#d96966] tabular-nums">{hud.navMark}%</strong>
          </span>
        </div>

        {/* Quiet Borderless Music Mini-Controls */}
        <div
          data-testid="music-mini-player"
          className="pointer-events-auto hidden shrink-0 items-center gap-1 whitespace-nowrap rounded bg-black/35 px-2 py-0.5 text-[#a9b6ac] sm:flex"
        >
          <button
            type="button"
            tabIndex={-1}
            aria-label="Previous track"
            onClick={onMusicPrev}
            className="flex h-5 w-5 items-center justify-center rounded opacity-65 transition-opacity hover:text-[#d8b76a] hover:opacity-100"
          >
            <SkipBack className="h-3 w-3" />
          </button>
          <button
            type="button"
            tabIndex={-1}
            aria-label={musicState.isPlaying ? 'Pause music' : 'Play music'}
            onClick={onMusicToggle}
            className="flex h-5 w-5 items-center justify-center rounded text-[#b79a5b] opacity-80 transition-opacity hover:text-[#f0d08a] hover:opacity-100"
          >
            {musicState.isPlaying ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
          </button>
          <button
            type="button"
            tabIndex={-1}
            aria-label="Next track"
            onClick={onMusicNext}
            className="flex h-5 w-5 items-center justify-center rounded opacity-65 transition-opacity hover:text-[#d8b76a] hover:opacity-100"
          >
            <SkipForward className="h-3 w-3" />
          </button>
          <span className="font-serif-hud text-shadow-world max-w-[140px] truncate pl-1 text-[11px] opacity-80">
            {getTrackDisplayTitle(currentTrack, settings.language)}
          </span>
        </div>
      </div>
    </div>
  );
});
