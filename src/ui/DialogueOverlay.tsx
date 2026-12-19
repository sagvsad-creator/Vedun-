import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import type { TranslationMap } from '../core/i18n';
import type { ActiveInputMode } from '../hooks/useInputMode';
import type { ActiveDialogue } from '../systems/contracts';
import { paginateDialogueText } from '../utils/dialoguePagination';

export const DialogueOverlay = memo(function DialogueOverlay(props: {
  dialogue: ActiveDialogue;
  t: TranslationMap;
  inputMode?: ActiveInputMode;
  onChoose: (idx: number) => void;
  onClose: () => void;
}) {
  const { dialogue, t, inputMode = 'desktop', onChoose, onClose } = props;
  const pages = useMemo(() => paginateDialogueText(dialogue.line, 128), [dialogue.line]);
  const [pageIdx, setPageIdx] = useState(0);

  useEffect(() => {
    setPageIdx(0);
  }, [dialogue.npcId, dialogue.line]);

  const hasMorePages = pageIdx < pages.length - 1;
  const currentText = pages[Math.min(pageIdx, pages.length - 1)] ?? dialogue.line;

  const nextHint =
    inputMode === 'touch'
      ? t.dlgHintTouch
      : inputMode === 'gamepad'
        ? t.dlgHintGamepad
        : t.dlgHintDesktop;

  const advancePageOrClose = useCallback(() => {
    if (hasMorePages) {
      setPageIdx((p) => Math.min(pages.length - 1, p + 1));
    } else if (dialogue.choices.length === 0) {
      onClose();
    }
  }, [hasMorePages, pages.length, dialogue.choices.length, onClose]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !e.repeat) {
        if (hasMorePages || dialogue.choices.length === 0) {
          e.preventDefault();
          advancePageOrClose();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [hasMorePages, dialogue.choices.length, advancePageOrClose]);

  useEffect(() => {
    if (inputMode !== 'gamepad') return;
    let wasPressed = false;
    const id = window.setInterval(() => {
      try {
        const pads = navigator.getGamepads?.();
        const pad = pads && Array.from(pads).find((p) => p?.connected);
        const pressed = Boolean(pad?.buttons[0]?.pressed);
        if (pressed && !wasPressed) {
          if (hasMorePages || dialogue.choices.length === 0) {
            advancePageOrClose();
          }
        }
        wasPressed = pressed;
      } catch {
        // Ignore restricted navigator.getGamepads
      }
    }, 80);
    return () => window.clearInterval(id);
  }, [inputMode, hasMorePages, dialogue.choices.length, advancePageOrClose]);

  return (
    <div
      data-testid="dialogue-overlay"
      className={`pointer-events-auto ui-bark-cut fixed inset-x-0 z-30 mx-auto max-h-[92vh] w-[94%] max-w-xl overflow-hidden border border-[#c2a35a]/50 bg-[#090d0b]/92 p-2.5 shadow-[0_12px_32px_rgba(0,0,0,0.88)] sm:p-3.5 ${
        inputMode === 'touch' ? 'bottom-20 sm:bottom-5' : 'bottom-4'
      }`}
    >
      <div className="flex items-center justify-between border-b border-[#c2a35a]/25 pb-1.5">
        <div className="flex items-center gap-2">
          <span className="font-display text-sm font-bold tracking-[0.1em] text-[#d6b278] uppercase sm:text-base">
            {dialogue.speaker}
          </span>
          {pages.length > 1 && (
            <span className="font-mono-code text-[11px] text-[#8e9b92]">
              {pageIdx + 1}/{pages.length}
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          className="flex min-h-[28px] items-center justify-end px-2 text-[11px] tracking-[0.08em] text-[#9c927d] uppercase hover:text-[#e6dcc8]"
        >
          {t.close} {inputMode === 'gamepad' ? '[B]' : inputMode === 'desktop' ? '[Esc]' : ''}
        </button>
      </div>

      <p
        onClick={() => {
          if (inputMode === 'touch' && hasMorePages) {
            advancePageOrClose();
          }
        }}
        className={`font-serif-hud mt-2 text-sm leading-snug text-[#e6dcc8] sm:text-base ${
          inputMode === 'touch' && hasMorePages ? 'cursor-pointer' : ''
        }`}
      >
        {currentText}
      </p>

      <div className="mt-2.5 flex flex-col gap-1.5">
        {hasMorePages ? (
          <button
            type="button"
            data-testid="dialogue-next-btn"
            onClick={advancePageOrClose}
            className="ui-jelly flex min-h-[34px] items-center justify-center gap-2 self-end border border-[#c2a35a] bg-[#231b10] px-3.5 py-1.5 text-xs font-semibold tracking-[0.1em] text-[#e6c785] uppercase hover:bg-[#c2a35a] hover:text-[#0d1210]"
          >
            <span>{t.dlgNext}</span>
            <span className="font-mono-code text-[10px] opacity-80">{nextHint}</span>
          </button>
        ) : dialogue.choices.length > 0 ? (
          dialogue.choices.map((c, i) => (
            <button
              key={c.index}
              type="button"
              onClick={() => onChoose(c.index)}
              className="flex min-h-[34px] items-center gap-2 border border-[#c2a35a]/40 bg-[#121614] px-3 py-1.5 text-left text-xs font-medium text-[#e6dcc8] transition-colors hover:border-[#c2a35a] hover:bg-[#221b11] sm:text-sm"
            >
              <span className="font-mono-code text-[#d6b278]">{i + 1}.</span>
              <span>{c.text}</span>
            </button>
          ))
        ) : (
          <button
            type="button"
            data-testid="dialogue-next-btn"
            onClick={onClose}
            className="ui-jelly flex min-h-[34px] items-center justify-center gap-2 self-end border border-[#c2a35a] bg-[#c2a35a] px-3.5 py-1.5 text-xs font-bold tracking-[0.1em] text-[#0d0e0f] uppercase hover:bg-[#d6b278]"
          >
            <span>{t.close}</span>
            <span className="font-mono-code text-[10px] opacity-80">{nextHint}</span>
          </button>
        )}
      </div>
    </div>
  );
});
