import { memo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { isRtlLanguage, type LanguageCode, type TranslationMap } from '../core/i18n';
import { getLocalizedBestiaryEntry } from '../core/narrativeI18n';
import type { BestiarySnapshot } from '../systems/bestiary';
import { paginateItems } from '../utils/modalPagination';

export interface LoreNoteView {
  id: string;
  title: string;
  body: string;
  discovered: boolean;
}

interface BestiaryModalProps {
  bestiary: BestiarySnapshot;
  loreNotes?: LoreNoteView[];
  language: LanguageCode;
  t: TranslationMap;
  onClose: () => void;
}

export const BestiaryModal = memo(function BestiaryModal({
  bestiary,
  loreNotes = [],
  language,
  t,
  onClose,
}: BestiaryModalProps) {
  const rtl = isRtlLanguage(language);
  const [activeTab, setActiveTab] = useState<'beasts' | 'lore'>('beasts');
  const [pageIdx, setPageIdx] = useState(0);
  const discoveredLoreCount = loreNotes.filter((n) => n.discovered).length;

  const formatSign = (sign: 'svarog' | 'veles' | 'makosh' | 'mara') => {
    if (sign === 'svarog') return t.sign_svarog;
    if (sign === 'veles') return t.sign_veles;
    if (sign === 'makosh') return t.sign_makosh;
    return t.sign_mara;
  };

  const beastSlice = paginateItems(bestiary.entries, 2, pageIdx);
  const loreSlice = paginateItems(loreNotes, 2, pageIdx);
  const totalPages = activeTab === 'beasts' ? beastSlice.totalPages : loreSlice.totalPages;
  const curPage = activeTab === 'beasts' ? beastSlice.pageIndex : loreSlice.pageIndex;

  return (
    <div
      dir={rtl ? 'rtl' : 'ltr'}
      data-testid="bestiary-modal"
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#08090b]/85 p-2 sm:p-3"
    >
      <div className="relative flex max-h-[96vh] w-full max-w-xl flex-col overflow-hidden border border-[#735634]/80 bg-[#0d0e10] p-3 text-[#e6dcc8] shadow-[0_0_32px_rgba(0,0,0,0.85)] sm:p-3.5">
        <div className="flex items-center justify-between gap-2 border-b border-[#735634]/45 pb-2">
          <div className="min-w-0">
            <h3 className="font-display truncate text-base font-bold tracking-wider text-[#d6b278] uppercase sm:text-lg">
              {t.bestiaryTitle}
            </h3>
            <p className="truncate text-[11px] text-[#9c927d]">
              {activeTab === 'beasts' ? t.bestiarySubtitle : t.loreSubtitle} ·{' '}
              <span className="font-mono-code text-[#d98d35]">
                {activeTab === 'beasts'
                  ? `${bestiary.discoveredCount}/${bestiary.totalCount}`
                  : `${discoveredLoreCount}/${loreNotes.length}`}
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="shrink-0 border border-[#735634]/70 bg-[#141210] px-2.5 py-1 text-[11px] font-semibold text-[#d9caa8] uppercase hover:border-[#d6b278] hover:text-[#f2b44c]"
          >
            {t.close}
          </button>
        </div>

        {/* Codex Tabs */}
        <div className="mt-2 flex gap-1.5 border-b border-[#735634]/35 pb-2">
          <button
            type="button"
            data-testid="codex-tab-beasts"
            onClick={() => {
              setActiveTab('beasts');
              setPageIdx(0);
            }}
            className={`border px-2.5 py-1 text-[11px] font-bold tracking-wider uppercase transition-colors ${
              activeTab === 'beasts'
                ? 'border-[#c89a4c] bg-[#221910] text-[#f2b44c]'
                : 'border-[#735634]/45 bg-[#121110] text-[#9c927d] hover:text-[#d9caa8]'
            }`}
          >
            {t.codexTabBeasts} ({bestiary.discoveredCount}/{bestiary.totalCount})
          </button>
          <button
            type="button"
            data-testid="codex-tab-lore"
            onClick={() => {
              setActiveTab('lore');
              setPageIdx(0);
            }}
            className={`border px-2.5 py-1 text-[11px] font-bold tracking-wider uppercase transition-colors ${
              activeTab === 'lore'
                ? 'border-[#c89a4c] bg-[#221910] text-[#f2b44c]'
                : 'border-[#735634]/45 bg-[#121110] text-[#9c927d] hover:text-[#d9caa8]'
            }`}
          >
            {t.codexTabLore} ({discoveredLoreCount}/{loreNotes.length})
          </button>
        </div>

        {activeTab === 'beasts' ? (
          <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
            {beastSlice.items.map((entry) => {
              const loc = getLocalizedBestiaryEntry(entry, language);
              const name = loc.name;
              const subtitle = loc.title;
              const lore = loc.lore;
              const tactic = loc.tactic;
              const bladeLabel = entry.weakBlade === 'silver' ? t.silverBlade : t.steelBlade;
              const oilLabel =
                entry.weakOil === 'necrophage'
                  ? 'Necrophage'
                  : entry.weakOil === 'relict'
                    ? 'Relict'
                    : '—';

              return (
                <div
                  key={entry.kind}
                  data-testid={`bestiary-card-${entry.kind}`}
                  className={`flex flex-col justify-between border p-2.5 ${
                    entry.encountered
                      ? 'border-[#735634]/75 bg-[#141311]'
                      : 'border-[#735634]/30 bg-[#0b0b0c] opacity-80'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-1.5">
                      <div className="min-w-0">
                        <div className="font-display text-sm font-bold leading-snug tracking-wide text-[#e6dcc8]">
                          {name}
                        </div>
                        <div className="text-[10px] leading-tight text-[#9ab0bc]">{subtitle}</div>
                      </div>
                      <span className="font-mono-code shrink-0 border border-[#735634]/60 bg-[#0e0d0c] px-1.5 py-0.5 text-[10px] text-[#d98d35]">
                        {t.bestiarySlainLabel}: {entry.slainCount}
                      </span>
                    </div>

                    <p className="mt-1.5 text-[11px] leading-snug text-[#b5aa95]">
                      {entry.encountered ? lore : t.bestiaryUndiscovered}
                    </p>
                  </div>

                  <div className="mt-2 border-t border-[#735634]/30 pt-1.5 text-[10px]">
                    {entry.weaknessKnown ? (
                      <div className="space-y-1">
                        <div className="font-mono-code flex flex-wrap gap-1 text-[10px]">
                          <span className="border border-[#9ab0bc]/40 bg-[#0e1012] px-1 py-0.5 text-[#9ab0bc]">
                            {bladeLabel}
                          </span>
                          <span className="border border-[#62d98e]/40 bg-[#0e1012] px-1 py-0.5 text-[#62d98e]">
                            {oilLabel}
                          </span>
                          <span className="border border-[#d98d35]/50 bg-[#0e1012] px-1 py-0.5 text-[#f2b44c]">
                            {formatSign(entry.weakSign)}
                          </span>
                          <span className="border border-[#62d9b2]/40 bg-[#0e1012] px-1 py-0.5 text-[#62d9b2]">
                            {t.staggeredTag}
                          </span>
                        </div>
                        <p className="text-[11px] leading-snug text-[#dfd5bf]">{tactic}</p>
                      </div>
                    ) : (
                      <p className="italic text-[#8d8573]">{t.bestiaryWeaknessUnknown}</p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div data-testid="codex-lore-panel" className="mt-2.5 space-y-2">
            {loreSlice.items.map((note) => (
              <div
                key={note.id}
                data-testid={`lore-card-${note.id}`}
                className={`border p-2.5 ${
                  note.discovered
                    ? 'border-[#8c6b42]/80 bg-[#15120f]'
                    : 'border-[#735634]/30 bg-[#0b0b0c] opacity-75'
                }`}
              >
                <div className="flex items-center justify-between gap-2 border-b border-[#735634]/30 pb-1">
                  <h4 className="font-display text-xs font-bold tracking-wide text-[#d6b278] uppercase sm:text-sm">
                    {note.title}
                  </h4>
                  <span className="font-mono-code text-[10px] uppercase text-[#9c927d]">
                    {note.discovered ? '✓' : '—'}
                  </span>
                </div>
                <p className="mt-1.5 text-[11px] leading-snug text-[#d9caa8] sm:text-xs">
                  {note.discovered ? note.body : t.loreUndiscovered}
                </p>
              </div>
            ))}
          </div>
        )}

        {/* Next / Prev Pagination Bar */}
        {totalPages > 1 && (
          <div className="mt-2.5 flex items-center justify-between border-t border-[#735634]/40 pt-2 text-[11px]">
            <button
              type="button"
              data-testid="bestiary-prev-btn"
              disabled={curPage <= 0}
              onClick={() => setPageIdx((p) => Math.max(0, p - 1))}
              className="flex min-h-[28px] items-center gap-1 border border-[#735634]/60 bg-[#121110] px-2.5 py-1 font-semibold text-[#d9caa8] uppercase hover:border-[#d6b278] disabled:opacity-35"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              <span>{t.pagePrev}</span>
            </button>
            <span className="font-mono-code text-[11px] text-[#9c927d]">
              {curPage + 1} / {totalPages}
            </span>
            <button
              type="button"
              data-testid="bestiary-next-btn"
              disabled={curPage >= totalPages - 1}
              onClick={() => setPageIdx((p) => Math.min(totalPages - 1, p + 1))}
              className="flex min-h-[28px] items-center gap-1 border border-[#c89a4c] bg-[#221910] px-2.5 py-1 font-semibold text-[#f2b44c] uppercase hover:bg-[#c89a4c] hover:text-[#0d0e10] disabled:opacity-35"
            >
              <span>{t.pageNext}</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
});
