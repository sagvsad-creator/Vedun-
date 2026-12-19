import { BookMarked, BookOpen, CloudSun, Crosshair, Droplets, Flame, Moon, Sun, Sword } from 'lucide-react';
import { memo, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { MusicCarouselState, MusicTrackMeta } from '../audio/musicCarousel';
import type { AbilityId, SignId } from '../core/events';
import type { TranslationMap } from '../core/i18n';
import { formatBindingCode, type GameSettings } from '../core/settings';
import { useAutoHide } from '../hooks/useAutoHide';
import type { ActiveInputMode } from '../hooks/useInputMode';
import type { SceneSnapshot } from '../view/helloScene';
import { DesktopControls } from './DesktopControls';

const STAMINA_ARC_PATHS: readonly string[] = Array.from({ length: 8 }, (_, idx) => {
  const angleStart = (-135 + idx * 34) * (Math.PI / 180);
  const angleEnd = (-135 + idx * 34 + 26) * (Math.PI / 180);
  const r = 10;
  const x1 = 14 + r * Math.cos(angleStart);
  const y1 = 14 + r * Math.sin(angleStart);
  const x2 = 14 + r * Math.cos(angleEnd);
  const y2 = 14 + r * Math.sin(angleEnd);
  return `M ${x1.toFixed(1)} ${y1.toFixed(1)} A ${r} ${r} 0 0 1 ${x2.toFixed(1)} ${y2.toFixed(1)}`;
});

const INTERACT_PROMPT_KEYS: Record<string, keyof TranslationMap> = {
  herb: 'gatherPrompt',
  shrine: 'shrinePrompt',
  campfire: 'campfirePrompt',
  brazier: 'brazierPrompt',
  lore: 'lorePrompt',
  leshy_parley: 'leshyParleyPrompt',
  dam: 'damPrompt',
  barrow_rune: 'barrowRunePrompt',
  cursed_chest: 'cursedChestPrompt',
  cursed_chest_sealed: 'cursedChestSealedPrompt',
  barrow_relic: 'barrowRelicPrompt',
  dough_clue: 'promptDoughClue',
  inspect_doll: 'promptInspectDoll',
  dobrynya_marker: 'promptDobrynyaMarker',
  npc_doroga: 'promptNpcDoroga',
  npc_wanderer: 'promptNpcWanderer',
  npc_well_children: 'promptNpcChildren',
  npc_kolobok: 'promptNpcKolobok',
  npc_fox_law: 'promptNpcFoxLaw',
  npc_yaga: 'promptNpcYaga',
  npc_barrow_bottom: 'promptNpcBarrowBottom',
  outer_rite_mill_sluice: 'promptOuterRiteMill',
  outer_rite_sunken_bell: 'promptOuterRiteBell',
  outer_rite_karachun_beacon: 'promptOuterRiteBeacon',
};

export function resolveInteractLabel(prompt: SceneSnapshot['nearbyPrompt'], t: TranslationMap): string {
  const key = prompt ? INTERACT_PROMPT_KEYS[prompt] : undefined;
  return key ? t[key] : t.talkPrompt;
}

export interface DesktopHUDProps {
  inputMode?: ActiveInputMode;
  hud: SceneSnapshot;
  settings: GameSettings;
  t: TranslationMap;
  todText: string;
  musicState: MusicCarouselState;
  currentTrack: MusicTrackMeta;
  utilityTopRight: ReactNode;
  onSwitchBlade: () => void;
  onSelectSign: (sign: SignId) => void;
  onTriggerAbility: (ability: AbilityId) => void;
  onLightAttack: () => void;
  onHeavyAttack: () => void;
  onToggleAlchemy: () => void;
  onToggleBestiary: () => void;
  onToggleNotebook: () => void;
  onCycleTod: () => void;
  onPause: () => void;
  onInteract: () => void;
  onResetCamera: () => void;
  onMusicPrev: () => void;
  onMusicToggle: () => void;
  onMusicNext: () => void;
}

export const DesktopHUD = memo(function DesktopHUD({
  inputMode = 'desktop',
  hud,
  settings,
  t,
  todText,
  musicState,
  currentTrack,
  utilityTopRight,
  onSwitchBlade,
  onSelectSign,
  onTriggerAbility,
  onLightAttack,
  onHeavyAttack,
  onToggleAlchemy,
  onToggleBestiary,
  onToggleNotebook,
  onCycleTod,
  onPause,
  onInteract,
  onResetCamera,
  onMusicPrev,
  onMusicToggle,
  onMusicNext,
}: DesktopHUDProps) {
  const hpPct = Math.max(0, Math.min(100, Math.round((hud.hp / Math.max(1, hud.maxHp)) * 100)));
  const staminaPct = Math.max(0, Math.min(100, Math.round((hud.stamina / Math.max(1, hud.maxStamina)) * 100)));
  const activeStaminaSegments = Math.round((staminaPct / 100) * 8);

  const prevHpRef = useRef(hud.hp);
  const [trailHpPct, setTrailHpPct] = useState(hpPct);
  const [damageShake, setDamageShake] = useState(false);
  useEffect(() => {
    if (hud.hp < prevHpRef.current) {
      setDamageShake(true);
      const shakeTimer = window.setTimeout(() => setDamageShake(false), 380);
      const trailTimer = window.setTimeout(() => setTrailHpPct(hpPct), 260);
      prevHpRef.current = hud.hp;
      return () => {
        window.clearTimeout(shakeTimer);
        window.clearTimeout(trailTimer);
      };
    }
    setTrailHpPct(hpPct);
    prevHpRef.current = hud.hp;
  }, [hud.hp, hpPct]);

  const fullQuestDesc = hud.quest.activeDescription;
  const [typedDesc, setTypedDesc] = useState(fullQuestDesc);
  useEffect(() => {
    setTypedDesc('');
    let idx = 0;
    const step = Math.max(1, Math.ceil(fullQuestDesc.length / 42));
    const timer = window.setInterval(() => {
      idx = Math.min(fullQuestDesc.length, idx + step);
      setTypedDesc(fullQuestDesc.slice(0, idx));
      if (idx >= fullQuestDesc.length) {
        window.clearInterval(timer);
      }
    }, 18);
    return () => window.clearInterval(timer);
  }, [fullQuestDesc]);

  const { visible: signPulseActive, trigger: triggerSignPulse } = useAutoHide(1800);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Digit1' || e.code === 'Digit2' || e.code === 'Digit3' || e.code === 'Digit4') {
        triggerSignPulse();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [triggerSignPulse]);

  const interactLabel = resolveInteractLabel(hud.nearbyPrompt, t);

  const showFloatingWorldPrompt =
    Boolean(hud.nearbyPrompt) && !hud.activeDialogue && Boolean(hud.worldPrompt?.visible);

  const TodIcon = hud.tod === 'dawn' ? Sun : hud.tod === 'dusk' ? CloudSun : Moon;

  const signEntries = useMemo(
    (): readonly [SignId, string, string, string][] => [
      ['svarog', inputMode === 'gamepad' ? 'D↑' : formatBindingCode(settings.keybinds.sign_1.primary), 'M12 4L18 17H6Z M12 9L14.5 14.5H9.5Z', t.sign_svarog],
      ['veles', inputMode === 'gamepad' ? 'D←' : formatBindingCode(settings.keybinds.sign_2.primary), 'M5 13C8 7 16 7 19 13 M8 16H16', t.sign_veles],
      ['makosh', inputMode === 'gamepad' ? 'D↓' : formatBindingCode(settings.keybinds.sign_3.primary), 'M12 4L19 12L12 20L5 12Z M12 8V16', t.sign_makosh],
      ['mara', inputMode === 'gamepad' ? 'D→' : formatBindingCode(settings.keybinds.sign_4.primary), 'M15 5A7 7 0 1 0 15 19 M11 9L14 15', t.sign_mara],
    ],
    [inputMode, settings.keybinds.sign_1.primary, settings.keybinds.sign_2.primary, settings.keybinds.sign_3.primary, settings.keybinds.sign_4.primary, t.sign_svarog, t.sign_veles, t.sign_makosh, t.sign_mara],
  );

  return (
    <div
      data-testid="desktop-hud"
      className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-4 md:p-5"
    >
      {/* DESKTOP TOP HEADER — Vitality + Signs Left | Target/Quest Center | Utility + Pause Right */}
      <div className="flex items-start justify-between gap-4">
        <div
          style={{ transform: 'scale(var(--ui-scale, 1))' }}
          className="pointer-events-auto flex origin-top-left flex-col gap-1.5"
        >
          <div
            className={`ui-rune-stone flex items-center gap-2 bg-black/60 px-3 py-1.5 ${
              damageShake ? 'ui-damage-shake' : ''
            }`}
          >
            <button
              type="button"
              tabIndex={-1}
              onClick={onSwitchBlade}
              title={t.act_switch_blade}
              aria-label={t.act_switch_blade}
              className="group flex shrink-0 items-center gap-1 pr-1 text-[#b5c2b8] opacity-80 transition-opacity hover:opacity-100"
            >
              <Sword
                className={`h-3.5 w-3.5 ${
                  hud.blade === 'silver' ? 'text-[#8fc7d4]' : 'text-[#c2a35a]'
                }`}
              />
              <span className="font-mono-code text-[9px] font-semibold tracking-wider text-[#9aa89e] uppercase">
                {hud.blade === 'silver' ? t.silverBlade.slice(0, 3) : t.steelBlade.slice(0, 3)}·{hud.bladeTier}
              </span>
            </button>

            <div className="ui-hp-torn relative h-2.5 w-36 overflow-hidden bg-black/75 md:w-44">
              <div
                className="absolute inset-y-0 left-0 bg-[#d4964c]/65 transition-[width] duration-300"
                style={{ width: `${trailHpPct}%` }}
              />
              <div
                className="relative h-full bg-gradient-to-r from-[#6c151b] via-[#a32229] to-[#c9343b] transition-[width] duration-150"
                style={{ width: `${hpPct}%` }}
              >
                <span aria-hidden="true" className="ui-hp-cracks pointer-events-none absolute inset-0" />
              </div>
            </div>

            <span className="font-mono-code text-[10px] tabular-nums text-[#8e9b92]/75">
              {Math.round(hud.hp)}
              {hud.shieldHp > 0 && <span className="ml-0.5 text-[#c2a35a]/85">+{Math.round(hud.shieldHp)}</span>}
            </span>

            <div className="flex items-center gap-1" title={`${staminaPct}%`} data-testid="stamina-radial-arc">
              <svg viewBox="0 0 28 28" className="h-5 w-5 shrink-0" aria-hidden="true">
                {STAMINA_ARC_PATHS.map((d, idx) => (
                  <path
                    key={idx}
                    d={d}
                    fill="none"
                    stroke={idx < activeStaminaSegments ? '#c28d38' : '#232620'}
                    strokeWidth="2.6"
                    strokeLinecap="round"
                  />
                ))}
                <circle cx="14" cy="14" r="2.6" fill="#131611" />
              </svg>
            </div>
          </div>

          <div className="flex items-center gap-1.5 pl-1">
            {signEntries.map(([signId, keyNum, path, label]) => {
              const cd = hud.signCooldowns[signId];
              const active = hud.selectedSign === signId;
              return (
                <button
                  key={signId}
                  type="button"
                  tabIndex={-1}
                  aria-label={label}
                  title={`${label} [${keyNum}]`}
                  onClick={() => {
                    triggerSignPulse();
                    onSelectSign(signId);
                  }}
                  className={`relative flex h-7 w-7 items-center justify-center rounded-full transition-all duration-150 ${
                    active
                      ? 'bg-black/55 text-[#e6c785] opacity-100 drop-shadow-[0_0_8px_rgba(230,199,133,0.8)]'
                      : 'bg-black/30 text-[#8b988e] opacity-60 hover:bg-black/55 hover:text-[#dce6df] hover:opacity-100'
                  }`}
                >
                  <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="1.7">
                    <path d={path} />
                  </svg>
                  {cd > 0 && (
                    <span className="font-mono-code absolute -bottom-1 text-[8px] font-bold text-[#dce6df]">
                      {cd.toFixed(1)}
                    </span>
                  )}
                </button>
              );
            })}

            <button
              type="button"
              tabIndex={-1}
              data-testid="alchemy-toggle"
              onClick={onToggleAlchemy}
              title={t.alchemyTitle}
              aria-label={t.alchemyTitle}
              className="flex h-6 items-center gap-1 rounded-full bg-black/35 px-2 text-[10px] text-[#66b884]/85 transition-opacity hover:bg-black/60 hover:text-[#7ee0a2]"
            >
              <Flame className="h-3 w-3" />
              <span className="font-mono-code tabular-nums">{hud.swallowCharges}</span>
            </button>

            {hud.activeOil !== 'none' && hud.oilCharges > 0 && (
              <button
                type="button"
                tabIndex={-1}
                data-testid="hud-oil-pill"
                onClick={onToggleAlchemy}
                title={`${t.oilLabel}: ${hud.activeOil === 'necrophage' ? 'Necrophage' : 'Relict'} (×${hud.oilCharges} · ${hud.oilTimer}s)`}
                className={`flex h-6 items-center gap-1 rounded-full border px-2 text-[10px] font-semibold transition-opacity hover:opacity-100 ${
                  hud.activeOil === 'necrophage'
                    ? 'border-[#44e67a]/55 bg-[#0c1d13]/80 text-[#6ee097]'
                    : 'border-[#f7c24e]/55 bg-[#1e170b]/80 text-[#ffe094]'
                }`}
              >
                <Droplets className="h-3 w-3 shrink-0" />
                <span className="font-mono-code tabular-nums">
                  {hud.activeOil === 'necrophage' ? 'NEC' : 'REL'} ×{hud.oilCharges} · {hud.oilTimer}s
                </span>
              </button>
            )}

            <button
              type="button"
              tabIndex={-1}
              data-testid="bestiary-toggle"
              onClick={onToggleBestiary}
              title={`${t.bestiaryButton} [K]`}
              aria-label={t.bestiaryButton}
              className="flex h-6 items-center gap-1 rounded-full bg-black/35 px-2 text-[10px] text-[#b79a5b]/85 transition-opacity hover:bg-black/60 hover:text-[#e6c785]"
            >
              <BookOpen className="h-3 w-3" />
              <span className="font-mono-code tabular-nums">
                {hud.bestiary.discoveredCount}/{hud.bestiary.totalCount}
              </span>
            </button>

            <button
              type="button"
              tabIndex={-1}
              data-testid="notebook-toggle"
              onClick={onToggleNotebook}
              title={t.act_notebook}
              aria-label={t.notebookTitle}
              className={`flex h-6 items-center gap-1 rounded-full px-2 text-[10px] transition-opacity ${
                hud.notebookOpen
                  ? 'bg-[#2a2d1e] text-[#e2d9b8] opacity-100 ring-1 ring-[#c9a86a]/70'
                  : 'bg-black/35 text-[#c9a86a]/90 hover:bg-black/60 hover:text-[#e2d9b8]'
              }`}
            >
              <BookMarked className="h-3 w-3" />
              <span className="font-mono-code tabular-nums">{hud.notebook.entries.length}</span>
            </button>
          </div>
        </div>

        <div
          style={{ transform: 'scale(var(--ui-scale, 1))' }}
          className="hidden max-w-md origin-top flex-col items-center gap-1 text-center lg:flex"
        >
          {hud.targetEnemy ? (
            <div className="ui-rune-stone w-68 border border-[#5a4b2e]/35 bg-[#080c0a]/58 px-3.5 py-1.5 text-left">
              <div className="flex items-center justify-between gap-2 text-[10px] tracking-wider uppercase">
                <span className="font-serif-hud text-shadow-world truncate text-xs text-[#dce6df]">
                  {t[`enemy_${hud.targetEnemy.kind}`]}
                </span>
                <div className="flex shrink-0 items-center gap-1.5 text-[9px]">
                  {hud.targetEnemy.staggered && <span className="text-[#f2d06b]">{t.staggeredTag}</span>}
                  {hud.targetEnemy.blocking && !hud.targetEnemy.staggered && (
                    <span className="text-[#8fc7d4]">{t.blockingTag}</span>
                  )}
                  <span className={hud.targetEnemy.genus === 'human' ? 'text-[#8fc7d4]/80' : 'text-[#c2a35a]/85'}>
                    {hud.targetEnemy.genus === 'human' ? t.weakSteel : t.weakSilver}
                  </span>
                  <span className="font-mono-code tabular-nums text-[#8e9b92]">
                    {Math.round(hud.targetEnemy.hp)}/{Math.round(hud.targetEnemy.maxHp)}
                  </span>
                </div>
              </div>
              <div className="ui-hp-torn mt-1 h-1.5 w-full overflow-hidden bg-[#191112]/80">
                <div
                  className="h-full bg-gradient-to-r from-[#6c161b] to-[#b82d33] transition-[width] duration-75"
                  style={{
                    width: `${Math.max(0, Math.min(100, Math.round((hud.targetEnemy.hp / Math.max(1, hud.targetEnemy.maxHp)) * 100)))}%`,
                  }}
                />
              </div>
            </div>
          ) : hud.hasBarrowBoss && hud.activeBarrowBossHp > 0 ? (
            <div className="ui-rune-stone w-72 border border-[#5a4b2e]/40 bg-[#080c0a]/62 px-3.5 py-1.5">
              <div className="flex justify-between text-[10px] tracking-widest text-[#e6c785] uppercase">
                <span className="font-serif-hud text-xs">{t.barrowBossName}</span>
                <span className="font-mono-code tabular-nums">
                  {Math.round(hud.activeBarrowBossHp)}/{Math.round(hud.activeBarrowBossMaxHp)}
                </span>
              </div>
              <div className="ui-hp-torn mt-1 h-2 w-full overflow-hidden bg-[#191112]/80">
                <div
                  className="h-full bg-gradient-to-r from-[#5a1627] via-[#9e2339] to-[#d94854] transition-[width] duration-100"
                  style={{ width: `${Math.round((hud.activeBarrowBossHp / Math.max(1, hud.activeBarrowBossMaxHp)) * 100)}%` }}
                />
              </div>
            </div>
          ) : hud.bossHp > 0 && hud.bossHp < hud.bossMaxHp ? (
            <div className="ui-rune-stone w-72 border border-[#5a4b2e]/40 bg-[#080c0a]/62 px-3.5 py-1.5">
              <div className="flex justify-between text-[10px] tracking-widest text-[#d8b76a] uppercase">
                <span className="font-serif-hud text-xs">{t.bossName}</span>
                <div className="flex items-center gap-2">
                  {hud.activeTotemsRemaining > 0 && (
                    <span className="text-[9px] text-[#e67e22]">
                      {t.totemsWardLabel} {hud.activeTotemsRemaining}/3
                    </span>
                  )}
                  <span className="font-mono-code tabular-nums">{Math.round(hud.bossHp)}</span>
                </div>
              </div>
              <div className="ui-hp-torn mt-1 h-2 w-full overflow-hidden bg-[#191112]/80">
                <div
                  className="h-full bg-gradient-to-r from-[#6c161b] to-[#c9343a] transition-[width] duration-100"
                  style={{ width: `${Math.round((hud.bossHp / hud.bossMaxHp) * 100)}%` }}
                />
              </div>
            </div>
          ) : (
            <div
              data-testid="quest-objective-panel"
              className="ui-rune-stone max-w-md bg-[#080c0a]/50 px-4 py-1.5 text-center"
            >
              <div className="flex flex-wrap items-center justify-center gap-2 text-[10px] tracking-[0.14em] text-[#c2a35a]/90 uppercase">
                <span className="font-serif-hud text-xs">{hud.quest.activeTitle}</span>
                <span className="font-mono-code text-[#7e8d82]">
                  {hud.quest.completedCount}/{hud.quest.totalCount}
                </span>
                {hud.braziersLit < hud.braziersTotal &&
                  (hud.quest.activeNodeId === 'zbruch_braziers' ||
                    hud.quest.activeNodeId === 'village_rumors' ||
                    hud.quest.activeNodeId === 'shrine_reckoning') && (
                    <span className="text-[9px] text-[#d99b3c]">
                      · {t.braziersWardLabel} {hud.braziersLit}/{hud.braziersTotal}
                    </span>
                  )}
                {hud.activeTotemsRemaining > 0 &&
                  (hud.contractStage === 'boss' || hud.quest.activeNodeId === 'shatter_totems') && (
                    <span className="text-[9px] text-[#e67e22]">
                      · {t.totemsWardLabel} {hud.activeTotemsRemaining}/3
                    </span>
                  )}
                {(hud.quest.activeNodeId === 'flooded_barrow' || hud.damDrained) && !hud.barrowCleared && (
                  <span className={`text-[9px] ${hud.damDrained ? 'text-[#62d9e8]' : 'text-[#8ea092]'}`}>
                    · {t.damDrainedLabel} {hud.damDrained ? '✓' : '0/1'}
                  </span>
                )}
                {(hud.quest.activeNodeId === 'flooded_barrow' || hud.barrowRunesLit > 0) && !hud.barrowCleared && (
                  <span className={`text-[9px] ${hud.barrowRunesSolved ? 'text-[#4cd495]' : 'text-[#c2a35a]'}`}>
                    · {t.barrowRunesLabel} {hud.barrowRunesLit}/{hud.barrowRunesTotal}
                  </span>
                )}
                {hud.resonanceStacks > 0 && (
                  <span className="text-[9px] text-[#6ce8b2]">
                    · {t.resonanceLabel} +{hud.resonanceStacks}
                  </span>
                )}
              </div>
              <div className="font-serif-hud text-shadow-world mt-0.5 line-clamp-2 text-xs leading-snug text-[#c6d0c9]/90">
                {typedDesc}
              </div>
            </div>
          )}
        </div>

        <div
          style={{ transform: 'scale(var(--ui-scale, 1))' }}
          className="pointer-events-auto relative flex shrink-0 origin-top-right items-center gap-1"
        >
          <button
            type="button"
            tabIndex={-1}
            data-testid="camera-reset-btn"
            aria-label={`${t.act_camera_reset} [${formatBindingCode(settings.keybinds.camera_reset.primary)}]`}
            title={`${t.act_camera_reset} [${formatBindingCode(settings.keybinds.camera_reset.primary)}]`}
            onClick={(e) => {
              e.currentTarget.blur();
              onResetCamera();
            }}
            className="flex h-7 w-7 items-center justify-center rounded-full bg-black/30 text-[#8fc7d4] opacity-65 transition-opacity hover:bg-black/60 hover:opacity-100"
          >
            <Crosshair className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            tabIndex={-1}
            aria-label={`${todText} [${formatBindingCode(settings.keybinds.cycle_tod.primary)}]`}
            title={`${todText} [${formatBindingCode(settings.keybinds.cycle_tod.primary)}]`}
            onClick={(e) => {
              e.currentTarget.blur();
              onCycleTod();
            }}
            className="flex h-7 w-7 items-center justify-center rounded-full bg-black/30 text-[#c2a35a] opacity-55 transition-opacity hover:bg-black/60 hover:opacity-100"
          >
            <TodIcon className="h-3.5 w-3.5" />
          </button>
          {utilityTopRight}
          <button
            type="button"
            tabIndex={-1}
            data-testid="hud-pause-btn"
            aria-label={t.act_pause}
            title={t.act_pause}
            onClick={onPause}
            className="flex h-7 w-7 items-center justify-center rounded-full bg-black/40 text-[#dce6df] opacity-55 transition-opacity hover:bg-black/65 hover:opacity-100"
          >
            <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="currentColor" aria-hidden="true">
              <rect x="6" y="5" width="4" height="14" />
              <rect x="14" y="5" width="4" height="14" />
            </svg>
          </button>
        </div>
      </div>

      {showFloatingWorldPrompt && hud.worldPrompt && (
        <div
          data-testid="world-space-prompt"
          style={{ left: `${hud.worldPrompt.xPct}%`, top: `${hud.worldPrompt.yPct}%` }}
          className="pointer-events-auto fixed z-20 -translate-x-1/2 -translate-y-full transition-[left,top] duration-100"
        >
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onInteract();
            }}
            className="ui-jelly ui-rune-stone font-serif-hud text-shadow-world border border-[#5a4b2e]/70 bg-[#080c0a]/80 px-3.5 py-1 text-xs font-semibold tracking-[0.08em] text-[#d8b76a] hover:bg-[#1a1810] hover:text-[#f2d06b]"
          >
            {interactLabel}
          </button>
        </div>
      )}

      {hud.counterReady && (
        <div
          data-testid="riposte-ready-banner"
          className="font-serif-hud text-shadow-world pointer-events-none fixed top-[18%] left-1/2 z-20 -translate-x-1/2 text-lg font-semibold tracking-[0.2em] text-[#e6c785] uppercase"
        >
          {t.counterReadyLabel}
        </div>
      )}

      {hud.callout && (
        <div
          key={hud.callout.id}
          style={{ left: `${hud.callout.x}%`, top: `${hud.callout.y}%` }}
          className={`font-display text-shadow-world pointer-events-none fixed z-20 -translate-x-1/2 -translate-y-1/2 text-lg font-bold tracking-wider md:text-xl ${
            hud.callout.tone === 'riposte'
              ? 'text-[#f2d06b]'
              : hud.callout.tone === 'crit'
                ? 'text-[#f28c28]'
                : hud.callout.tone === 'blocked'
                  ? 'text-[#8fc7d4]'
                  : hud.callout.tone === 'heal'
                    ? 'text-[#6ee097]'
                    : 'text-[#dce6df]'
          }`}
        >
          {hud.callout.text}
        </div>
      )}

      <div
        style={{ transform: 'scale(var(--ui-scale, 1))' }}
        className="mt-auto flex origin-bottom flex-col gap-2"
      >
        {hud.echoWhisper && !hud.activeDialogue && (
          <div
            data-testid="echo-whisper"
            className="ui-rune-stone max-w-md self-center bg-[#080c0a]/72 px-4 py-2 text-center"
          >
            <div className="font-mono-code text-[9px] font-bold tracking-[0.16em] text-[#6ce8b2]/85 uppercase">
              {hud.echoWhisper.title}
            </div>
            <div className="font-serif-hud text-shadow-world mt-0.5 text-sm italic text-[#dce6df]">
              «{hud.echoWhisper.line}»
            </div>
          </div>
        )}

        {hud.notebookToast && !hud.notebookOpen && !hud.activeDialogue && (
          <div className="pointer-events-auto self-center">
            <button
              type="button"
              tabIndex={-1}
              data-testid="notebook-toast-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleNotebook();
              }}
              className="ui-jelly flex items-center gap-1.5 rounded border border-[#c9a86a]/75 bg-[#1c1f16]/95 px-3.5 py-1.5 font-serif text-xs font-semibold text-[#e2d9b8] shadow-lg transition-colors hover:bg-[#242819]"
            >
              <BookMarked className="h-3.5 w-3.5 text-[#c9a86a]" />
              <span>{t.notebookToastText}</span>
            </button>
          </div>
        )}

        {hud.nearbyPrompt && !hud.activeDialogue && !showFloatingWorldPrompt && (
          <div className="pointer-events-auto self-center">
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onInteract();
              }}
              className="ui-jelly ui-rune-stone font-serif-hud text-shadow-world min-h-[44px] border border-[#5a4b2e]/65 bg-[#080c0a]/82 px-4 py-1.5 text-xs font-semibold tracking-[0.08em] text-[#d8b76a] hover:text-[#f2d06b]"
            >
              {interactLabel}
            </button>
          </div>
        )}

        <DesktopControls
          hud={hud}
          settings={settings}
          t={t}
          inputMode={inputMode}
          musicState={musicState}
          currentTrack={currentTrack}
          signPulseActive={signPulseActive}
          onTriggerAbility={onTriggerAbility}
          onLightAttack={onLightAttack}
          onHeavyAttack={onHeavyAttack}
          onMusicPrev={onMusicPrev}
          onMusicToggle={onMusicToggle}
          onMusicNext={onMusicNext}
        />
      </div>
    </div>
  );
});
