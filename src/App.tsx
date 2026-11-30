import { MotivationProvider } from './core/motivationContext';
import { GameShell } from './ui/GameShell';

export default function App() {
  return (
    <MotivationProvider>
      <GameShell />
    </MotivationProvider>
  );
}
