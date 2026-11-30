import { useEffect, useRef, useState } from 'react';
import type { TouchMode } from '../core/settings';
import { detectIsMobileDevice } from './useDeviceType';

export type ActiveInputMode = 'touch' | 'desktop' | 'gamepad';
export type InputSwitchEvent = 'touch' | 'mouse_or_key' | 'gamepad';

export function resolveInputMode(
  current: ActiveInputMode,
  event: InputSwitchEvent,
  touchOverride: TouchMode,
): ActiveInputMode {
  if (touchOverride === 'on') return 'touch';
  if (event === 'touch') {
    return touchOverride === 'off' ? (current === 'gamepad' ? 'gamepad' : 'desktop') : 'touch';
  }
  if (event === 'gamepad') return 'gamepad';
  if (event === 'mouse_or_key') return 'desktop';
  return current;
}

export interface MouseSwitchGuardInput {
  nowMs: number;
  lastTouchMs: number;
  firesTouchEvents?: boolean;
  pureCoarseTouch: boolean;
  movementX: number;
  movementY: number;
  buttons: number;
}

export function shouldSwitchToDesktopOnMouseMove(params: MouseSwitchGuardInput): boolean {
  if (params.firesTouchEvents) return false;
  if (params.pureCoarseTouch) return false;
  if (params.nowMs - params.lastTouchMs < 1500) return false;
  if (Math.hypot(params.movementX, params.movementY) < 2 && params.buttons === 0) return false;
  return true;
}

function isPureCoarseTouchDevice(): boolean {
  if (typeof window === 'undefined') return false;
  const coarse =
    window.matchMedia('(pointer: coarse)').matches ||
    window.matchMedia('(hover: none)').matches;
  const anyFine = window.matchMedia('(any-pointer: fine)').matches;
  return coarse && !anyFine;
}

export function queryCoarseOrTouch(): boolean {
  if (typeof window === 'undefined') return false;
  const coarse =
    window.matchMedia('(pointer: coarse)').matches ||
    window.matchMedia('(hover: none)').matches;
  if (coarse) return true;
  const hasTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  return detectIsMobileDevice(window.innerWidth, hasTouch);
}

function hasActiveGamepad(): boolean {
  if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') return false;
  try {
    const pads = navigator.getGamepads();
    for (let i = 0; i < pads.length; i++) {
      if (pads[i]?.connected) return true;
    }
  } catch {
    // Ignore restricted navigator.getGamepads environments
  }
  return false;
}

function detectGamepadActivity(): boolean {
  if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') return false;
  try {
    const pads = navigator.getGamepads();
    for (let i = 0; i < pads.length; i++) {
      const pad = pads[i];
      if (!pad || !pad.connected) continue;
      for (let b = 0; b < pad.buttons.length; b++) {
        if (pad.buttons[b]?.pressed) return true;
      }
      for (let a = 0; a < pad.axes.length; a++) {
        if (Math.abs(pad.axes[a] ?? 0) > 0.28) return true;
      }
    }
  } catch {
    // Ignore restricted environments
  }
  return false;
}

export function useInputMode(touchModeSetting: TouchMode = 'auto'): ActiveInputMode {
  const [mode, setMode] = useState<ActiveInputMode>(() => {
    if (touchModeSetting === 'on') return 'touch';
    if (touchModeSetting === 'off') return hasActiveGamepad() ? 'gamepad' : 'desktop';
    if (queryCoarseOrTouch()) return 'touch';
    return hasActiveGamepad() ? 'gamepad' : 'desktop';
  });

  const lastTouchMsRef = useRef<number>(0);

  useEffect(() => {
    if (touchModeSetting === 'on') {
      setMode('touch');
      return;
    }
    if (touchModeSetting === 'off') {
      setMode((prev) => (prev === 'touch' ? (hasActiveGamepad() ? 'gamepad' : 'desktop') : prev));
    } else {
      setMode((prev) => {
        if (prev === 'touch' && !queryCoarseOrTouch()) {
          return hasActiveGamepad() ? 'gamepad' : 'desktop';
        }
        if (prev === 'desktop' && queryCoarseOrTouch()) {
          return 'touch';
        }
        return prev;
      });
    }
  }, [touchModeSetting]);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const markTouch = () => {
      lastTouchMsRef.current = performance.now();
      setMode((prev) => resolveInputMode(prev, 'touch', touchModeSetting));
    };

    const onPointerTouch = (e: PointerEvent) => {
      if (e.pointerType === 'touch' || e.pointerType === 'pen') {
        markTouch();
      }
    };

    const onKeyDown = () => {
      setMode((prev) => resolveInputMode(prev, 'mouse_or_key', touchModeSetting));
    };

    const onMouseMove = (e: MouseEvent) => {
      const caps = (e as MouseEvent & { sourceCapabilities?: { firesTouchEvents?: boolean } }).sourceCapabilities;
      if (
        !shouldSwitchToDesktopOnMouseMove({
          nowMs: performance.now(),
          lastTouchMs: lastTouchMsRef.current,
          firesTouchEvents: Boolean(caps?.firesTouchEvents),
          pureCoarseTouch: isPureCoarseTouchDevice(),
          movementX: e.movementX,
          movementY: e.movementY,
          buttons: e.buttons,
        })
      ) {
        return;
      }
      setMode((prev) => resolveInputMode(prev, 'mouse_or_key', touchModeSetting));
    };

    const onGamepadConnected = () => {
      setMode((prev) => resolveInputMode(prev, 'gamepad', touchModeSetting));
    };

    const onGamepadDisconnected = () => {
      if (hasActiveGamepad()) return;
      if (touchModeSetting === 'on') {
        setMode('touch');
      } else {
        setMode(touchModeSetting === 'auto' && queryCoarseOrTouch() ? 'touch' : 'desktop');
      }
    };

    const syncViewportOrPointer = () => {
      if (touchModeSetting !== 'auto') return;
      if (queryCoarseOrTouch()) {
        setMode((prev) => (prev === 'gamepad' ? 'gamepad' : 'touch'));
      }
    };

    const coarseMql = window.matchMedia('(pointer: coarse)');
    const hoverNoneMql = window.matchMedia('(hover: none)');

    window.addEventListener('touchstart', markTouch, { passive: true, capture: true });
    window.addEventListener('touchmove', markTouch, { passive: true, capture: true });
    window.addEventListener('touchend', markTouch, { passive: true, capture: true });
    window.addEventListener('touchcancel', markTouch, { passive: true, capture: true });
    window.addEventListener('pointerdown', onPointerTouch, { passive: true, capture: true });
    window.addEventListener('pointermove', onPointerTouch, { passive: true, capture: true });
    window.addEventListener('pointerup', onPointerTouch, { passive: true, capture: true });
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('mousemove', onMouseMove, { passive: true });
    window.addEventListener('gamepadconnected', onGamepadConnected);
    window.addEventListener('gamepaddisconnected', onGamepadDisconnected);
    window.addEventListener('resize', syncViewportOrPointer);
    coarseMql.addEventListener?.('change', syncViewportOrPointer);
    hoverNoneMql.addEventListener?.('change', syncViewportOrPointer);

    const pollTimer = window.setInterval(() => {
      if (detectGamepadActivity()) {
        setMode((prev) => resolveInputMode(prev, 'gamepad', touchModeSetting));
      }
    }, 120);

    return () => {
      window.removeEventListener('touchstart', markTouch, { capture: true });
      window.removeEventListener('touchmove', markTouch, { capture: true });
      window.removeEventListener('touchend', markTouch, { capture: true });
      window.removeEventListener('touchcancel', markTouch, { capture: true });
      window.removeEventListener('pointerdown', onPointerTouch, { capture: true });
      window.removeEventListener('pointermove', onPointerTouch, { capture: true });
      window.removeEventListener('pointerup', onPointerTouch, { capture: true });
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('gamepadconnected', onGamepadConnected);
      window.removeEventListener('gamepaddisconnected', onGamepadDisconnected);
      window.removeEventListener('resize', syncViewportOrPointer);
      coarseMql.removeEventListener?.('change', syncViewportOrPointer);
      hoverNoneMql.removeEventListener?.('change', syncViewportOrPointer);
      window.clearInterval(pollTimer);
    };
  }, [touchModeSetting]);

  return mode;
}
