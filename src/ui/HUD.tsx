import type { ReactNode } from 'react';
import type { MusicCarouselState, MusicTrackMeta } from '../audio/musicCarousel';
import type { AbilityId, SignId } from '../core/events';
import type { TranslationMap } from '../core/i18n';
import type { InputHub } from '../core/input';
import type { GameSettings } from '../core/settings';
import type { ActiveInputMode } from '../hooks/useInputMode';
import { shouldRenderMobileHud, useMediaQuery } from '../hooks/useMediaQuery';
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
  miniPlayerExpanded: boolean;
  utilityTopRight: ReactNode;
  onToggleMiniPlayer: () => void;
  onSwitchBlade: () => void;
  onSelectSign: (sign: SignId) => void;
  onSelectAndCastSign: (sign: SignId) => void;
  onTriggerAbility: (ability: AbilityId) => void;
  onLightAttack: () => void;
  onHeavyAttack: () => void;
  onDrinkSwallow: () => void;
  onToggleAlchemy: () => void;
  onToggleBestiary: () => void;
  onCycleTod: () => void;
  onPause: () => void;
  onInteract: () => void;
  onMusicPrev: () => void;
  onMusicToggle: () => void;
  onMusicNext: () => void;
  onWheelToggle: (opening: boolean) => void;
  onPlayClick: () => void;
}

export function HUD({
  isMobile: propIsMobile,
  inputMode = propIsMobile ? 'touch' : 'desktop',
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
  onCycleTod,
  onPause,
  onInteract,
  onMusicPrev,
  onMusicToggle,
  onMusicNext,
  onWheelToggle,
  onPlayClick,
}: HUDProps) {
  const isMobileViewport = useMediaQuery('(max-width: 768px)');
  const isMobile = shouldRenderMobileHud({
    touchMode: settings.touchMode,
    isMobileViewport,
    activeInputMode: inputMode,
  });

  return isMobile ? (
    <MobileHUD
      hud={hud}
      t={t}
      input={input}
      onSwitchBlade={onSwitchBlade}
      onSelectAndCastSign={onSelectAndCastSign}
      onTriggerAbility={onTriggerAbility}
      onDrinkSwallow={onDrinkSwallow}
      onPause={onPause}
      onInteract={onInteract}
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
      onCycleTod={onCycleTod}
      onPause={onPause}
      onInteract={onInteract}
      onMusicPrev={onMusicPrev}
      onMusicToggle={onMusicToggle}
      onMusicNext={onMusicNext}
    />
  );
}
