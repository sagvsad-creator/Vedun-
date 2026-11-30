import { useEffect, useState } from 'react';
import type { TouchMode } from '../core/settings';
import type { ActiveInputMode } from './useInputMode';

export function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState<boolean>(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return false;
    }
    return window.matchMedia(query).matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const mql = window.matchMedia(query);
    setMatches(mql.matches);
    const onChange = (event: MediaQueryListEvent) => {
      setMatches(event.matches);
    };
    if (typeof mql.addEventListener === 'function') {
      mql.addEventListener('change', onChange);
      return () => mql.removeEventListener('change', onChange);
    }
    mql.addListener(onChange);
    return () => mql.removeListener(onChange);
  }, [query]);

  return matches;
}

export function shouldRenderMobileHud(params: {
  touchMode: TouchMode;
  isMobileViewport: boolean;
  activeInputMode: ActiveInputMode;
}): boolean {
  if (params.touchMode === 'on') return true;
  if (params.touchMode === 'off') return false;
  if (params.isMobileViewport) return true;
  return params.activeInputMode === 'touch';
}
