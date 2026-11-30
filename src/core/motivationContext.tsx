import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import type { PlayerMotivationId } from './events';
import { loadSave, writeSave } from './save';

export const MOTIVATION_OPTIONS: PlayerMotivationId[] = [
  'break_curse',
  'find_sister',
  'pay_debt',
];

interface MotivationContextValue {
  motivation: PlayerMotivationId;
  setMotivation: (next: PlayerMotivationId) => void;
}

const MotivationContext = createContext<MotivationContextValue | null>(null);

export function MotivationProvider({ children }: { children: ReactNode }) {
  const [motivation, setMotivationState] = useState<PlayerMotivationId>(() => loadSave().motivation);

  const setMotivation = useCallback((next: PlayerMotivationId) => {
    setMotivationState(next);
    const prev = loadSave();
    writeSave({ ...prev, motivation: next });
  }, []);

  return (
    <MotivationContext.Provider value={{ motivation, setMotivation }}>
      {children}
    </MotivationContext.Provider>
  );
}

export function useMotivation(): MotivationContextValue {
  const ctx = useContext(MotivationContext);
  if (!ctx) {
    throw new Error('useMotivation must be used inside a MotivationProvider');
  }
  return ctx;
}
