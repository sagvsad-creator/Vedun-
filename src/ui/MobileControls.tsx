import { ChevronLeft, ChevronRight, Eye, Flame, Sword } from 'lucide-react';
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import type { AbilityId, SignId } from '../core/events';
import type { TranslationMap } from '../core/i18n';
import type { InputHub } from '../core/input';
import type { SceneSnapshot } from '../view/helloScene';

interface MobileControlsProps {
  input: InputHub;
  hud: SceneSnapshot;
  t: TranslationMap;
  hasPrompt: boolean;
  onSelectAndCastSign: (sign: SignId) => void;
  onTriggerAbility: (ability: AbilityId) => void;
  onSwitchBlade: () => void;
  onDrinkSwallow: () => void;
  onWheelToggle: (opening: boolean) => void;
  onPlayClick: () => void;
}

const SIGN_RADIALS: { id: SignId; label: string; angleDeg: number; color: string; path: string }[] = [
  {
    id: 'svarog',
    label: 'Svarog',
    angleDeg: 22,
    color: 'border-[#f28c28] text-[#ffb35c]',
    path: 'M12 4L18 17H6Z M12 9L14.5 14.5H9.5Z',
  },
  {
    id: 'veles',
    label: 'Veles',
    angleDeg: 45,
    color: 'border-[#8fc7d4] text-[#9ce2ff]',
    path: 'M5 13C8 7 16 7 19 13 M8 16H16',
  },
  {
    id: 'makosh',
    label: 'Makosh',
    angleDeg: 68,
    color: 'border-[#c8a962] text-[#f2d06b]',
    path: 'M12 4L19 12L12 20L5 12Z M12 8V16',
  },
  {
    id: 'mara',
    label: 'Mara',
    angleDeg: 91,
    color: 'border-[#b97cf0] text-[#cfa3ff]',
    path: 'M15 5A7 7 0 1 0 15 19 M11 9L14 15',
  },
];

export const MobileControls = memo(function MobileControls({
  input,
  hud,
  t,
  hasPrompt,
  onSelectAndCastSign,
  onTriggerAbility,
  onSwitchBlade,
  onDrinkSwallow,
  onWheelToggle,
  onPlayClick,
}: MobileControlsProps) {
  const stickBaseRef = useRef<HTMLDivElement | null>(null);
  const [knobOffset, setKnobOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [stickActive, setStickActive] = useState(false);
  const activePointerId = useRef<number | null>(null);
  const cameraPointers = useRef<Map<number, { x: number; y: number }>>(new Map());
  const prevPinch = useRef<{ dist: number; midX: number; midY: number } | null>(null);

  const [wheelOpen, setWheelOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const updateStick = (clientX: number, clientY: number) => {
    const el = stickBaseRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.36;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const d = Math.hypot(dx, dy);
    if (d > maxR) {
      dx = (dx / d) * maxR;
      dy = (dy / d) * maxR;
    }
    setKnobOffset({ x: dx, y: dy });
    input.setVirtualStick(dx / maxR, dy / maxR);
  };

  const resetStick = () => {
    activePointerId.current = null;
    setStickActive(false);
    setKnobOffset({ x: 0, y: 0 });
    input.setVirtualStick(0, 0);
  };

  useEffect(() => {
    const ptrs = cameraPointers.current;
    return () => {
      ptrs.clear();
      prevPinch.current = null;
      input.setVirtualStick(0, 0);
      input.triggerVirtualAction('sense', false);
      input.triggerVirtualAction('jump', false);
      input.triggerVirtualAction('dash', false);
      input.triggerVirtualAction('attack_light', false);
      input.triggerVirtualAction('attack_heavy', false);
    };
  }, [input]);

  const toggleWheel = () => {
    const next = !wheelOpen;
    setWheelOpen(next);
    if (next) setDrawerOpen(false);
    onWheelToggle(next);
  };

  const activeSignMeta = SIGN_RADIALS.find((s) => s.id === hud.selectedSign) ?? SIGN_RADIALS[0];

  const outerAbilityMeta = useMemo(
    () =>
      [
        {
          id: 'cleave' as const,
          testId: 'mobile-cleave',
          label: t.ab_heavy,
          angleDeg: 18,
          tone: 'border-[#c8a962] text-[#e6c785]',
          path: 'M4 18C7 10 13 6 20 5C18 12 14 17 7 20M12 12L17 7',
        },
        {
          id: 'whirlwind' as const,
          testId: 'ability-whirlwind',
          label: t.ab_whirlwind,
          angleDeg: 37,
          tone: 'border-[#8fc7d4] text-[#9ce2ff]',
          path: 'M12 4A8 8 0 1 1 5.5 16.5 M12 8A4 4 0 1 1 8.5 14',
        },
        {
          id: 'lunge' as const,
          testId: 'ability-lunge',
          label: t.ab_lunge,
          angleDeg: 56,
          tone: 'border-[#d99b3c] text-[#f2b44c]',
          path: 'M4 12H19M14 7L19 12L14 17',
        },
        {
          id: 'perun' as const,
          testId: 'ability-perun',
          label: t.ab_perun,
          angleDeg: 75,
          tone: 'border-[#75d2e3] text-[#9ce2ff]',
          path: 'M13 3L6 13H12L11 21L18 11H12L13 3Z',
        },
        {
          id: 'nav_ritual' as const,
          testId: 'ability-nav_ritual',
          label: t.ab_nav_ritual,
          angleDeg: 94,
          tone: 'border-[#c9343a] text-[#ef7277]',
          path: 'M12 4C8 4 5 7 5 11C5 16 12 20 12 20C12 20 19 16 19 11C19 7 16 4 12 4Z M9 11L12 15L15 11',
        },
      ] as const,
    [t.ab_heavy, t.ab_whirlwind, t.ab_lunge, t.ab_perun, t.ab_nav_ritual],
  );

  const lightCdPct = Math.min(100, (hud.lightCooldown / Math.max(0.1, hud.lightMaxCooldown)) * 100);

  return (
    <>
      {/* Full-View Touch Camera Orbit / Pinch-Zoom / 2-Finger Pan Layer */}
      <div
        aria-hidden="true"
        style={{ touchAction: 'none' }}
        className="pointer-events-auto fixed inset-x-0 top-14 bottom-24 z-10"
        onPointerDown={(e) => {
          if (wheelOpen) setWheelOpen(false);
          if (drawerOpen) setDrawerOpen(false);
          const ptrs = cameraPointers.current;
          ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
          if (ptrs.size >= 2) {
            const iter = ptrs.values();
            const p1 = iter.next().value;
            const p2 = iter.next().value;
            if (p1 && p2) {
              prevPinch.current = {
                dist: Math.hypot(p2.x - p1.x, p2.y - p1.y),
                midX: (p1.x + p2.x) * 0.5,
                midY: (p1.y + p2.y) * 0.5,
              };
            }
          } else {
            prevPinch.current = null;
          }
        }}
        onPointerMove={(e) => {
          const ptrs = cameraPointers.current;
          const prev = ptrs.get(e.pointerId);
          if (!prev) return;
          const dx = e.clientX - prev.x;
          const dy = e.clientY - prev.y;
          prev.x = e.clientX;
          prev.y = e.clientY;
          if (ptrs.size === 1) {
            prevPinch.current = null;
            input.addOrbitDelta(dx * 1.35, dy * 1.35);
          } else if (ptrs.size >= 2) {
            const iter = ptrs.values();
            const p1 = iter.next().value;
            const p2 = iter.next().value;
            if (p1 && p2) {
              const dist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
              const midX = (p1.x + p2.x) * 0.5;
              const midY = (p1.y + p2.y) * 0.5;
              if (prevPinch.current) {
                const deltaDist = dist - prevPinch.current.dist;
                if (Math.abs(deltaDist) > 0.2) {
                  input.addWheelDelta(-deltaDist * 3.2);
                }
                const midDx = midX - prevPinch.current.midX;
                const midDy = midY - prevPinch.current.midY;
                if (midDx !== 0 || midDy !== 0) {
                  input.addPanDelta(midDx, midDy);
                }
              }
              prevPinch.current = { dist, midX, midY };
            }
          }
        }}
        onPointerUp={(e) => {
          const ptrs = cameraPointers.current;
          ptrs.delete(e.pointerId);
          if (ptrs.size < 2) prevPinch.current = null;
        }}
        onPointerCancel={(e) => {
          const ptrs = cameraPointers.current;
          ptrs.delete(e.pointerId);
          if (ptrs.size < 2) prevPinch.current = null;
        }}
        onLostPointerCapture={(e) => {
          const ptrs = cameraPointers.current;
          ptrs.delete(e.pointerId);
          if (ptrs.size < 2) prevPinch.current = null;
        }}
      />

      {/* Ergonomic Bottom-Edge Thumb Controls (Zero Center Clutter) */}
      <div
        data-testid="mobile-controls"
        className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex items-end justify-between px-3 pb-3 select-none sm:px-5 sm:pb-4"
      >
        {/* Left: Woven Hemp & Bronze Virtual Thumbstick — subtle when released, crisp when active */}
        <div
          ref={stickBaseRef}
          data-testid="mobile-thumbstick"
          onPointerDown={(e) => {
            e.preventDefault();
            e.currentTarget.setPointerCapture(e.pointerId);
            activePointerId.current = e.pointerId;
            setStickActive(true);
            updateStick(e.clientX, e.clientY);
          }}
          onPointerMove={(e) => {
            if (activePointerId.current === e.pointerId) {
              updateStick(e.clientX, e.clientY);
            }
          }}
          onPointerUp={(e) => {
            if (activePointerId.current === e.pointerId) resetStick();
          }}
          onPointerCancel={resetStick}
          onLostPointerCapture={resetStick}
          style={{ touchAction: 'none' }}
          className={`pointer-events-auto relative flex h-28 w-28 items-center justify-center rounded-full border transition-opacity duration-200 sm:h-32 sm:w-32 ${
            stickActive
              ? 'border-[#c2a35a]/75 bg-[#0a0f0c]/70 opacity-100 shadow-[inset_0_0_16px_rgba(0,0,0,0.65)]'
              : 'border-[#c2a35a]/25 bg-black/20 opacity-20'
          }`}
        >
          {/* Subtle Carved Compass Ring */}
          <div className="pointer-events-none absolute inset-2 rounded-full border border-dashed border-[#5a4b2e]/30" />
          <div
            style={{ transform: `translate(${knobOffset.x}px, ${knobOffset.y}px)` }}
            className="flex h-11 w-11 items-center justify-center rounded-full border border-[#8e7442]/80 bg-gradient-to-br from-[#8f7443]/80 to-[#4f3d1e]/90 shadow-[0_2px_10px_rgba(0,0,0,0.6)]"
          >
            <div className="h-3 w-3 rounded-full border border-[#dce6df]/50 bg-[#dce6df]/30" />
          </div>
        </div>

        {/* Right: Single Primary Strike + Radial Rune Wheel + Dodge/Jump + Collapsible Drawer */}
        <div className="pointer-events-auto relative flex items-end gap-2" style={{ touchAction: 'none' }}>
          {/* Collapsible Secondary Utility Pull-Out Drawer (Sense, Blade Swap, Swallow) */}
          <div className="flex items-center gap-1.5">
            <div
              data-testid="mobile-utility-drawer"
              className={`flex items-center gap-1.5 overflow-hidden transition-all duration-200 ${
                drawerOpen ? 'max-w-[180px] scale-100 opacity-100' : 'pointer-events-none max-w-0 scale-75 opacity-0'
              }`}
            >
              <button
                type="button"
                tabIndex={-1}
                onClick={() => {
                  onPlayClick();
                  onDrinkSwallow();
                }}
                title={t.healSwallow}
                className="ui-jelly flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-full border border-[#52a872]/75 bg-[#0f1b14]/88 text-[#7be09f]"
              >
                <Flame className="h-3.5 w-3.5" />
                <span className="font-mono-code text-[8px] font-bold leading-none">{hud.swallowCharges}</span>
              </button>
              <button
                type="button"
                tabIndex={-1}
                onClick={() => {
                  onPlayClick();
                  onSwitchBlade();
                }}
                title={t.act_switch_blade}
                className="ui-jelly flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-full border border-[#8fc7d4]/65 bg-[#10181d]/88 text-[#8fc7d4]"
              >
                <Sword className="h-3.5 w-3.5" />
                <span className="text-[7px] font-bold uppercase leading-none">
                  {hud.blade === 'silver' ? 'SLV' : 'STL'}
                </span>
              </button>
              <button
                type="button"
                tabIndex={-1}
                onPointerDown={() => input.triggerVirtualAction('sense', true)}
                onPointerUp={() => input.triggerVirtualAction('sense', false)}
                onPointerCancel={() => input.triggerVirtualAction('sense', false)}
                onPointerLeave={() => input.triggerVirtualAction('sense', false)}
                title={t.btnSense}
                className={`ui-jelly flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-full border ${
                  hasPrompt
                    ? 'border-[#e6c785] bg-[#c8a962] text-[#0d1210]'
                    : 'border-[#c8a962]/65 bg-[#121814]/88 text-[#c8a962]'
                }`}
              >
                <Eye className="h-3.5 w-3.5" />
                <span className="text-[7px] font-bold uppercase leading-none">{t.btnSense}</span>
              </button>
            </div>

            {/* Pull-Out Drawer Toggle + Quick Sense Highlight when near interactable */}
            <button
              type="button"
              tabIndex={-1}
              data-testid="mobile-drawer-toggle"
              aria-expanded={drawerOpen}
              aria-label="Utility drawer"
              onClick={() => {
                onPlayClick();
                setDrawerOpen((v) => !v);
                if (wheelOpen) setWheelOpen(false);
              }}
              className={`ui-jelly ui-world-surface flex h-11 min-w-[44px] items-center justify-center rounded-l-xl border px-2 ${
                hasPrompt && !drawerOpen
                  ? 'border-[#e6c785] text-[#e6c785] shadow-[0_0_10px_rgba(200,169,98,0.4)]'
                  : 'border-[#c8a962]/45 text-[#dce6df]'
              }`}
            >
              {drawerOpen ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
            </button>
          </div>

          {/* Compact Thumb Satellite Pair: Dodge + Jump (>= 44px touch targets) */}
          <div className="flex flex-col gap-1.5">
            <button
              type="button"
              tabIndex={-1}
              onPointerDown={() => input.triggerVirtualAction('jump', true)}
              onPointerUp={() => input.triggerVirtualAction('jump', false)}
              onPointerCancel={() => input.triggerVirtualAction('jump', false)}
              onPointerLeave={() => input.triggerVirtualAction('jump', false)}
              className="ui-jelly ui-world-surface text-shadow-world flex h-11 min-w-[48px] items-center justify-center rounded-full border border-[#8fc7d4]/55 px-2 text-[9px] font-bold tracking-wider text-[#b8e2ec]"
            >
              {t.btnJump}
            </button>
            <button
              type="button"
              tabIndex={-1}
              onPointerDown={() => input.triggerVirtualAction('dash', true)}
              onPointerUp={() => input.triggerVirtualAction('dash', false)}
              onPointerCancel={() => input.triggerVirtualAction('dash', false)}
              onPointerLeave={() => input.triggerVirtualAction('dash', false)}
              className="ui-jelly ui-world-surface text-shadow-world flex h-11 min-w-[48px] items-center justify-center rounded-full border border-[#dce6df]/45 px-2 text-[9px] font-bold tracking-wider text-[#dce6df]"
            >
              {t.btnDodge}
            </button>
          </div>

          {/* Primary Column: Radial Rune Wheel Anchor (Top) + Forged Strike Medallion (Bottom) */}
          <div className="relative flex flex-col items-center gap-2">
            {/* Radial Wheel Overlay Anchored Above Strike (fans purely UP and LEFT into open screen!) */}
            <div className="relative flex items-center justify-center">
              <div
                data-testid="mobile-radial-wheel"
                className={`pointer-events-none absolute top-1/2 left-1/2 h-0 w-0 transition-opacity duration-200 ${
                  wheelOpen ? 'opacity-100' : 'opacity-0'
                }`}
              >
                {/* Inner Arc: 4 Signs (select + cast immediately on tap) */}
                {SIGN_RADIALS.map((sign) => {
                  const rad = (sign.angleDeg * Math.PI) / 180;
                  const radius = 66;
                  const tx = Math.round(-Math.cos(rad) * radius);
                  const ty = Math.round(-Math.sin(rad) * radius);
                  const cd = hud.signCooldowns[sign.id];
                  const active = hud.selectedSign === sign.id;
                  return (
                    <button
                      key={sign.id}
                      type="button"
                      tabIndex={-1}
                      data-testid={`radial-sign-${sign.id}`}
                      onClick={() => {
                        onSelectAndCastSign(sign.id);
                        setWheelOpen(false);
                      }}
                      style={{
                        transform: wheelOpen
                          ? `translate(calc(-50% + ${tx}px), calc(-50% + ${ty}px)) scale(1)`
                          : 'translate(-50%, -50%) scale(0.25)',
                      }}
                      className={`absolute top-0 left-0 flex h-11 w-11 flex-col items-center justify-center rounded-full border bg-[#101714]/92 shadow-[0_4px_14px_rgba(0,0,0,0.7)] transition-transform duration-200 ease-out active:scale-90 ${
                        wheelOpen ? 'pointer-events-auto' : 'pointer-events-none'
                      } ${
                        active ? `${sign.color} ring-2 ring-[#e6c785]/60` : sign.color
                      }`}
                    >
                      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
                        <path d={sign.path} />
                      </svg>
                      <span className="font-mono-code text-[7px] font-bold leading-none">
                        {cd > 0 ? `${cd.toFixed(1)}` : sign.label.slice(0, 4)}
                      </span>
                    </button>
                  );
                })}

                {/* Outer Arc: Heavy Cleave + 4 Combat Abilities/Spells */}
                {outerAbilityMeta.map((ab) => {
                  const abCd = ab.id === 'cleave' ? hud.heavyCooldown : hud.abilityCooldowns[ab.id];
                  const rad = (ab.angleDeg * Math.PI) / 180;
                  const radius = 122;
                  const tx = Math.round(-Math.cos(rad) * radius);
                  const ty = Math.round(-Math.sin(rad) * radius);
                  return (
                    <button
                      key={ab.id}
                      type="button"
                      tabIndex={-1}
                      data-testid={ab.testId}
                      onClick={() => {
                        if (ab.id === 'cleave') {
                          input.triggerVirtualAction('attack_heavy', true);
                          window.setTimeout(() => input.triggerVirtualAction('attack_heavy', false), 60);
                        } else {
                          onTriggerAbility(ab.id);
                        }
                        setWheelOpen(false);
                      }}
                      style={{
                        transform: wheelOpen
                          ? `translate(calc(-50% + ${tx}px), calc(-50% + ${ty}px)) scale(1)`
                          : 'translate(-50%, -50%) scale(0.25)',
                      }}
                      className={`absolute top-0 left-0 flex h-11 w-11 flex-col items-center justify-center rounded-full border bg-[#0f1613]/92 shadow-[0_4px_16px_rgba(0,0,0,0.75)] transition-transform duration-250 ease-out active:scale-90 ${
                        wheelOpen ? 'pointer-events-auto' : 'pointer-events-none'
                      } ${abCd > 0 ? 'border-[#5a4a38]/50 text-[#7f8b84]' : ab.tone}`}
                    >
                      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                        <path d={ab.path} />
                      </svg>
                      <span className="font-mono-code max-w-[38px] truncate text-[7px] font-bold leading-none">
                        {abCd > 0 ? `${abCd.toFixed(1)}` : ab.label}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Radial Rune Wheel Trigger Button */}
              <button
                type="button"
                tabIndex={-1}
                data-testid="radial-wheel-trigger"
                aria-expanded={wheelOpen}
                aria-label="Open sign and ability wheel"
                onClick={toggleWheel}
                className={`ui-jelly relative z-20 flex h-11 w-11 flex-col items-center justify-center rounded-full border shadow-[0_4px_14px_rgba(0,0,0,0.65)] transition-transform duration-200 ${
                  wheelOpen
                    ? 'rotate-45 border-[#c2a35a]/80 bg-[#2a1f10] text-[#ffe19c]'
                    : 'border-[#5a4b2e]/70 bg-[#0d120f]/80 text-[#c2a35a]'
                }`}
              >
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
                  <path d={activeSignMeta.path} />
                </svg>
                <span className="text-[7px] font-bold tracking-wider uppercase leading-none">
                  {wheelOpen ? '×' : t.btnSign}
                </span>
              </button>
            </div>

            {/* Single Large Forged Crimson Strike Medallion */}
            <button
              type="button"
              tabIndex={-1}
              data-testid="mobile-strike-btn"
              onPointerDown={() => input.triggerVirtualAction('attack_light', true)}
              onPointerUp={() => input.triggerVirtualAction('attack_light', false)}
              onPointerCancel={() => input.triggerVirtualAction('attack_light', false)}
              onPointerLeave={() => input.triggerVirtualAction('attack_light', false)}
              className="ui-jelly text-shadow-world relative flex h-15 w-15 flex-col items-center justify-center overflow-hidden rounded-full border border-[#8e7442]/80 bg-gradient-to-br from-[#8c1e24]/92 via-[#671419]/92 to-[#380b0e]/95 text-[#dce6df] shadow-[0_4px_18px_rgba(0,0,0,0.65)]"
            >
              {hud.lightCooldown > 0 && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute right-0 bottom-0 left-0 bg-[#080a09]/70"
                  style={{ height: `${lightCdPct}%` }}
                />
              )}
              <svg viewBox="0 0 24 24" className="relative z-10 h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="M5 19L19 5M14 5H19V10M8 14L10 16" />
              </svg>
              <span className="relative z-10 text-[9px] font-bold tracking-wider uppercase leading-none">
                {t.btnAttack}
              </span>
            </button>
          </div>
        </div>
      </div>
    </>
  );
});
