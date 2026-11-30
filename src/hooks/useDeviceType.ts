import { useEffect, useState } from 'react';

/**
 * Pure device classification helper used by useDeviceType and unit tests.
 * Detects mobile/tablet touch viewports (< 1024px wide on a touch-capable device),
 * ensuring both portrait and landscape smartphones trigger the decluttered mobile HUD.
 */
export function detectIsMobileDevice(width: number, hasTouch: boolean): boolean {
  return width < 1024 && hasTouch;
}

function queryHasTouch(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    'ontouchstart' in window ||
    navigator.maxTouchPoints > 0 ||
    window.matchMedia('(pointer: coarse)').matches
  );
}

export function useDeviceType(): boolean {
  const [isMobile, setIsMobile] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return detectIsMobileDevice(window.innerWidth, queryHasTouch());
  });

  useEffect(() => {
    const update = () => {
      setIsMobile(detectIsMobileDevice(window.innerWidth, queryHasTouch()));
    };
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);

  return isMobile;
}
