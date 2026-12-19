import { memo, type ReactNode } from 'react';
import type { MusicCarouselState, MusicTrackMeta } from '../audio/musicCarousel';
import type { AbilityId, SignId } from '../core/events';
import type { TranslationMap } from '../core/i18n';
import type { InputHub } from '../core/input';
import type { GameSettings } from '../core/settings';
import type { ActiveInputMode } from '../hooks/useInputMode';
import type { SceneSnapshot } from '../view/helloScene';
import { DesktopHUD } from './DesktopHUD';
import { MobileHUD } from './MobileHUD';

interface HUDProps {
  isMobile: boolean;
  inputMode?: ActiveInputMode;
  hud: SceneSnapshot;
  settings: GameSettings;
  t: TranslationMap;
  todText: string;
  input: InputHub | null;
  musicState: MusicCarouselState;
  currentTrack: MusicTrackMeta;
  utilityTopRight: ReactNode;
  onSwitchBlade: () => void;
  onSelectSign: (sign: SignId) => void;
  onSelectAndCastSign: (sign: SignId) => void;
  onTriggerAbility: (ability: AbilityId) => void;
  onLightAttack: () => void;
  onHeavyAttack: () => void;
  onDrinkSwallow: () => void;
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
  onWheelToggle: (opening: boolean) => void;
  onPlayClick: () => void;
}

export const HUD = memo(function HUD({
  isMobile,
  inputMode = isMobile ? 'touch' : 'desktop',
  hud,
  settings,
  t,
  todText,
  input,
  musicState,
  currentTrack,
  utilityTopRight,
  onSwitchBlade,
  onSelectSign,
  onSelectAndCastSign,
  onTriggerAbility,
  onLightAttack,
  onHeavyAttack,
  onDrinkSwallow,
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
  onWheelToggle,
  onPlayClick,
}: HUDProps) {
  return isMobile ? (
    <MobileHUD
      hud={hud}
      t={t}
      input={input}
      onSwitchBlade={onSwitchBlade}
      onSelectAndCastSign={onSelectAndCastSign}
      onTriggerAbility={onTriggerAbility}
      onDrinkSwallow={onDrinkSwallow}
      onToggleNotebook={onToggleNotebook}
      onPause={onPause}
      onInteract={onInteract}
      onResetCamera={onResetCamera}
      onWheelToggle={onWheelToggle}
      onPlayClick={onPlayClick}
    />
  ) : (
    <DesktopHUD
      inputMode={inputMode}
      hud={hud}
      settings={settings}
      t={t}
      todText={todText}
      musicState={musicState}
      currentTrack={currentTrack}
      utilityTopRight={utilityTopRight}
      onSwitchBlade={onSwitchBlade}
      onSelectSign={onSelectSign}
      onTriggerAbility={onTriggerAbility}
      onLightAttack={onLightAttack}
      onHeavyAttack={onHeavyAttack}
      onToggleAlchemy={onToggleAlchemy}
      onToggleBestiary={onToggleBestiary}
      onToggleNotebook={onToggleNotebook}
      onCycleTod={onCycleTod}
      onPause={onPause}
      onInteract={onInteract}
      onResetCamera={onResetCamera}
      onMusicPrev={onMusicPrev}
      onMusicToggle={onMusicToggle}
      onMusicNext={onMusicNext}
    />
  );
});
