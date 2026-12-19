import { BookMarked, Crosshair, Droplets, Sword } from 'lucide-react';
import { memo, useEffect, useRef, useState } from 'react';
import type { AbilityId, SignId } from '../core/events';
import type { TranslationMap } from '../core/i18n';
import type { InputHub } from '../core/input';
import type { SceneSnapshot } from '../view/helloScene';
import { resolveInteractLabel } from './DesktopHUD';
import { MobileControls } from './MobileControls';

export interface MobileHUDProps {
  hud: SceneSnapshot;
  t: TranslationMap;
  input: InputHub | null;
  onSwitchBlade: () => void;
  onSelectAndCastSign: (sign: SignId) => void;
  onTriggerAbility: (ability: AbilityId) => void;
  onDrinkSwallow: () => void;
  onToggleNotebook: () => void;
  onPause: () => void;
  onInteract: () => void;
  onResetCamera: () => void;
  onWheelToggle: (opening: boolean) => void;
  onPlayClick: () => void;
}

/**
 * Dedicated Mobile-First HUD hierarchy (< 768px or active touch):
 * - Top edge telemetry rail only (vitality + stamina + silver left, optional target micro-bar center, 44x44 pause right).
 * - Center 40%+ of viewport completely unobstructed (no banners, quest blocks, or cards in center).
 * - Bottom-left reserved solely for thumbstick; bottom-right reserved solely for combat controls.
 * - Critical alerts/prompts never sit behind either thumb zone or inside center 40%.
 */
export const MobileHUD = memo(function MobileHUD({
  hud,
  t,
  input,
  onSwitchBlade,
  onSelectAndCastSign,
  onTriggerAbility,
  onDrinkSwallow,
  onToggleNotebook,
  onPause,
  onInteract,
  onResetCamera,
  onWheelToggle,
  onPlayClick,
}: MobileHUDProps) {
  const hpPct = Math.max(0, Math.min(100, Math.round((hud.hp / Math.max(1, hud.maxHp)) * 100)));
  const staminaPct = Math.max(0, Math.min(100, Math.round((hud.stamina / Math.max(1, hud.maxStamina)) * 100)));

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

  const interactLabel = resolveInteractLabel(hud.nearbyPrompt, t);

  return (
    <div data-testid="mobile-hud" className="pointer-events-none fixed inset-0 z-20 select-none">
      {/* TOP EDGE RAIL — Compact Corner Status + Single Pause Trigger (No desktop structure) */}
      <header className="pointer-events-none fixed inset-x-0 top-0 z-30 flex items-start justify-between gap-1.5 px-2.5 pt-2.5 sm:gap-2 sm:px-3">
        {/* Top-Left Edge: Compact Mobile Vitality + Stamina + Silver */}
        <div
          data-testid="mobile-vitality-strip"
          className={`pointer-events-auto flex min-w-0 shrink flex-col gap-1 rounded-lg border border-[#c2a35a]/35 bg-[#080c0a]/72 px-2 py-1 sm:px-2.5 sm:py-1.5 ${
            damageShake ? 'ui-damage-shake' : ''
          }`}
        >
          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              tabIndex={-1}
              onClick={onSwitchBlade}
              aria-label={t.act_switch_blade}
              className="flex shrink-0 items-center gap-1 text-[#dce6df]"
            >
              <Sword
                className={`h-3.5 w-3.5 ${
                  hud.blade === 'silver' ? 'text-[#8fc7d4]' : 'text-[#c2a35a]'
                }`}
              />
              <span className="font-mono-code text-[10px] font-bold uppercase text-[#c2a35a]">
                {hud.blade === 'silver' ? 'SLV' : 'STL'}·{hud.bladeTier}
              </span>
            </button>

            <div className="relative h-2 w-12 overflow-hidden rounded-sm bg-black/80 sm:w-20">
              <div
                className="absolute inset-y-0 left-0 bg-[#d4964c]/65 transition-[width] duration-300"
                style={{ width: `${trailHpPct}%` }}
              />
              <div
                className="relative h-full bg-gradient-to-r from-[#7e1920] to-[#cf373e] transition-[width] duration-150"
                style={{ width: `${hpPct}%` }}
              />
            </div>

            <span className="font-mono-code text-[11px] font-semibold tabular-nums text-[#dce6df]">
              {Math.round(hud.hp)}
            </span>
          </div>

          <div className="flex items-center justify-between gap-2">
            <div className="h-1.5 w-12 overflow-hidden rounded-full bg-black/70 sm:w-16" title={`${staminaPct}%`}>
              <div
                className="h-full bg-[#c28d38] transition-[width] duration-100"
                style={{ width: `${staminaPct}%` }}
              />
            </div>
            <span className="font-mono-code truncate text-[10px] font-semibold tabular-nums text-[#c2a35a]">
              {t.silver}: {hud.silver}
            </span>
          </div>

          {hud.activeOil !== 'none' && hud.oilCharges > 0 && (
            <div
              data-testid="hud-oil-pill"
              className={`flex items-center gap-1 text-[9px] font-semibold ${
                hud.activeOil === 'necrophage' ? 'text-[#6ee097]' : 'text-[#ffe094]'
              }`}
            >
              <Droplets className="h-2.5 w-2.5 shrink-0" />
              <span className="font-mono-code tabular-nums">
                {hud.activeOil === 'necrophage' ? 'NEC' : 'REL'} ×{hud.oilCharges} · {hud.oilTimer}s
              </span>
            </div>
          )}
        </div>

        {/* Top-Center Micro Enemy/Boss Strip (tucked in top 10%, clears center 40%) */}
        {hud.targetEnemy ? (
          <div
            data-testid="mobile-target-strip"
            className="min-w-0 flex-1 overflow-hidden rounded-md border border-[#5a4b2e]/45 bg-[#080c0a]/75 px-2 py-1"
          >
            <div className="flex items-center justify-between gap-1 text-[10px]">
              <span className="font-serif-hud min-w-0 truncate text-[#dce6df]">
                {t[`enemy_${hud.targetEnemy.kind}`]}
              </span>
              <span className="font-mono-code shrink-0 tabular-nums text-[#c2a35a]">
                {Math.round(hud.targetEnemy.hp)}
              </span>
            </div>
            <div className="mt-1 h-1.5 w-full overflow-hidden rounded-sm bg-[#191112]/85">
              <div
                className="h-full bg-[#c9343a] transition-[width] duration-75"
                style={{
                  width: `${Math.max(0, Math.min(100, Math.round((hud.targetEnemy.hp / Math.max(1, hud.targetEnemy.maxHp)) * 100)))}%`,
                }}
              />
            </div>
          </div>
        ) : hud.hasBarrowBoss && hud.activeBarrowBossHp > 0 ? (
          <div
            data-testid="mobile-target-strip"
            className="min-w-0 flex-1 overflow-hidden rounded-md border border-[#c2a35a]/45 bg-[#080c0a]/78 px-2 py-1"
          >
            <div className="flex items-center justify-between gap-1 text-[10px] text-[#e6c785]">
              <span className="font-serif-hud min-w-0 truncate">{t.barrowBossName}</span>
              <span className="font-mono-code shrink-0 tabular-nums">{Math.round(hud.activeBarrowBossHp)}</span>
            </div>
            <div className="mt-1 h-1.5 w-full overflow-hidden rounded-sm bg-[#191112]/85">
              <div
                className="h-full bg-[#c9343a] transition-[width] duration-100"
                style={{ width: `${Math.round((hud.activeBarrowBossHp / Math.max(1, hud.activeBarrowBossMaxHp)) * 100)}%` }}
              />
            </div>
          </div>
        ) : hud.bossHp > 0 && hud.bossHp < hud.bossMaxHp ? (
          <div
            data-testid="mobile-target-strip"
            className="min-w-0 flex-1 overflow-hidden rounded-md border border-[#c2a35a]/45 bg-[#080c0a]/78 px-2 py-1"
          >
            <div className="flex items-center justify-between gap-1 text-[10px] text-[#e6c785]">
              <span className="font-serif-hud min-w-0 truncate">{t.bossName}</span>
              <span className="font-mono-code shrink-0 tabular-nums">{Math.round(hud.bossHp)}</span>
            </div>
            <div className="mt-1 h-1.5 w-full overflow-hidden rounded-sm bg-[#191112]/85">
              <div
                className="h-full bg-[#c9343a] transition-[width] duration-100"
                style={{ width: `${Math.round((hud.bossHp / hud.bossMaxHp) * 100)}%` }}
              />
            </div>
          </div>
        ) : (
          <div className="flex-1" aria-hidden="true" />
        )}

        {/* Top-Right Edge: Notebook & Pause Targets */}
        <div className="pointer-events-auto flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            tabIndex={-1}
            data-testid="mobile-notebook-btn"
            aria-label={t.notebookTitle}
            onClick={onToggleNotebook}
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full border active:scale-95 ${
              hud.notebookOpen
                ? 'border-[#c9a86a] bg-[#242819] text-[#e2d9b8]'
                : 'border-[#c2a35a]/45 bg-[#080c0a]/75 text-[#c9a86a]'
            }`}
          >
            <BookMarked className="h-4 w-4" />
          </button>
          <button
            type="button"
            tabIndex={-1}
            data-testid="hud-pause-btn"
            aria-label={t.act_pause}
            title={t.act_pause}
            onClick={onPause}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#c2a35a]/45 bg-[#080c0a]/75 text-[#dce6df] active:scale-95"
          >
            <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" fill="currentColor" aria-hidden="true">
              <rect x="6" y="5" width="4" height="14" />
              <rect x="14" y="5" width="4" height="14" />
            </svg>
          </button>
        </div>
      </header>

      {/* UPPER MARGIN PROMPTS (Positioned strictly outside center 40% & outside thumb zones) */}
      {hud.counterReady && (
        <div
          data-testid="riposte-ready-banner"
          className="font-serif-hud text-shadow-world pointer-events-none fixed top-[78px] left-1/2 z-20 -translate-x-1/2 rounded border border-[#c2a35a]/55 bg-[#080c0a]/75 px-3 py-0.5 text-xs font-semibold tracking-[0.18em] text-[#e6c785] uppercase"
        >
          {t.counterReadyLabel}
        </div>
      )}

      {hud.echoWhisper && !hud.activeDialogue && (
        <div
          data-testid="echo-whisper"
          className="pointer-events-none fixed top-[78px] left-1/2 z-20 w-[min(78vw,320px)] -translate-x-1/2 rounded-md border border-[#6ce8b2]/35 bg-[#080c0a]/82 px-3 py-1.5 text-center"
        >
          <div className="font-mono-code text-[9px] font-bold tracking-[0.14em] text-[#6ce8b2] uppercase">
            {hud.echoWhisper.title}
          </div>
          <div className="font-serif-hud text-xs italic text-[#dce6df]">
            «{hud.echoWhisper.line}»
          </div>
        </div>
      )}

      {hud.notebookToast && !hud.notebookOpen && !hud.activeDialogue && (
        <div className="pointer-events-auto fixed top-[74px] left-1/2 z-25 -translate-x-1/2">
          <button
            type="button"
            tabIndex={-1}
            data-testid="notebook-toast-btn"
            onClick={onToggleNotebook}
            className="flex items-center gap-1.5 rounded border border-[#c9a86a]/75 bg-[#1c1f16]/95 px-3 py-1 font-serif text-[11px] font-semibold text-[#e2d9b8] shadow-md"
          >
            <BookMarked className="h-3 w-3 text-[#c9a86a]" />
            <span>{t.notebookToastText}</span>
          </button>
        </div>
      )}

      {/* Upper-Left 44x44 Touch Camera Center Button (below vitality strip, outside center 40%) */}
      <div className="pointer-events-auto fixed top-[74px] left-3 z-25">
        <button
          type="button"
          tabIndex={-1}
          data-testid="camera-reset-btn"
          aria-label={t.act_camera_reset}
          title={t.act_camera_reset}
          onClick={(e) => {
            e.currentTarget.blur();
            onResetCamera();
          }}
          className="flex h-11 w-11 items-center justify-center rounded-full border border-[#8fc7d4]/55 bg-[#080c0a]/78 text-[#8fc7d4] active:scale-95"
        >
          <Crosshair className="h-4.5 w-4.5" />
        </button>
      </div>

      {/* Contextual Interact Trigger docked in upper-right edge below Pause (never behind right action buttons or center 40%) */}
      {hud.nearbyPrompt && !hud.activeDialogue && (
        <div className="pointer-events-auto fixed top-16 right-3 z-25">
          <button
            type="button"
            tabIndex={-1}
            data-testid="mobile-interact-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              onInteract();
            }}
            className="ui-jelly font-serif-hud text-shadow-world min-h-[44px] rounded-lg border border-[#c2a35a]/75 bg-[#0d1410]/88 px-3.5 py-2 text-xs font-semibold tracking-[0.06em] text-[#e6c785] active:scale-95"
          >
            {interactLabel}
          </button>
        </div>
      )}

      {/* Combat Callouts clamped away from bottom thumb corners */}
      {hud.callout && (
        <div
          key={hud.callout.id}
          style={{
            left: `${Math.max(22, Math.min(78, hud.callout.x))}%`,
            top: `${Math.max(16, Math.min(54, hud.callout.y))}%`,
          }}
          className={`font-display text-shadow-world pointer-events-none fixed z-20 -translate-x-1/2 -translate-y-1/2 text-base font-bold tracking-wider ${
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

      {/* DEDICATED BOTTOM-CORNER TOUCH CONTROLS (Left thumbstick + Right combat cluster, center 40% & bottom-center open) */}
      {input ? (
        <MobileControls
          input={input}
          hud={hud}
          t={t}
          hasPrompt={Boolean(hud.nearbyPrompt)}
          onSelectAndCastSign={onSelectAndCastSign}
          onTriggerAbility={onTriggerAbility}
          onSwitchBlade={onSwitchBlade}
          onDrinkSwallow={onDrinkSwallow}
          onWheelToggle={onWheelToggle}
          onPlayClick={onPlayClick}
        />
      ) : null}
    </div>
  );
});
