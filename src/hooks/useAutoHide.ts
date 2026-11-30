import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Auto-hiding UI highlight state (e.g. sign bar emphasis after selecting a sign 1-4).
 * Uses clean timeout management to avoid flickering or leaked timers.
 */
export function useAutoHide(delayMs = 1800): {
  visible: boolean;
  trigger: () => void;
  hide: () => void;
} {
  const [visible, setVisible] = useState(false);
  const timerRef = useRef<number | null>(null);

  const hide = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setVisible(false);
  }, []);

  const trigger = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }
    setVisible(true);
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      setVisible(false);
    }, delayMs);
  }, [delayMs]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  return { visible, trigger, hide };
}
