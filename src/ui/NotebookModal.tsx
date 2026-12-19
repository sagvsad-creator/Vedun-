import { memo, useEffect, useState } from 'react';
import { BookMarked, ChevronDown, ChevronRight, Compass, Flame, ScrollText, Shield, X } from 'lucide-react';
import type { PlayerMotivationId } from '../core/events';
import type { LanguageCode, TranslationMap } from '../core/i18n';
import type { ProceduralContract } from '../systems/contractGen';
import type { WorldChronicleState } from '../systems/echoAndDensity';
import {
  getDeckCampaignLore,
  getFactionStatusLabel,
  getHeroPastOriginSummary,
  type FactionId,
  type Notebook,
  type TaleArcId,
  type TaleArcStatus,
  type Truth,
} from '../systems/notebook';
import { FOLKLORE_DECKS, type FolkloreDeckId } from '../world/worldGen';

type NotebookTab = 'arcs' | 'entries' | 'rumors' | 'chronicle';

const TAB_ORDER: readonly NotebookTab[] = ['arcs', 'entries', 'rumors', 'chronicle'];

const FACTION_IDS: readonly FactionId[] = ['vygon', 'fox_law', 'yaga'];

const ARC_COLOR: Record<TaleArcStatus, string> = {
  seeded: '#7d8a75',
  ripening: '#d8a542',
  resolved: '#9ab07a',
  broken: '#b04a3a',
};

function getArcStateLabel(status: TaleArcStatus, isRu: boolean): string {
  if (isRu) {
    switch (status) {
      case 'seeded':
        return 'зарождается';
      case 'ripening':
        return 'дозревает';
      case 'resolved':
        return 'развязана';
      case 'broken':
        return 'нарушена';
    }
  }
  switch (status) {
    case 'seeded':
      return 'seeded';
    case 'ripening':
      return 'ripening';
    case 'resolved':
      return 'resolved';
    case 'broken':
      return 'broken';
  }
}

function getTruthStyle(truth: Truth, checked: boolean | undefined, isRu: boolean): {
  color: string;
  label: string;
  strike: boolean;
} {
  if (truth === 'verified') {
    return { color: '#d8b45a', label: isRu ? 'проверено' : 'verified', strike: false };
  }
  if (truth === 'halftruth') {
    return { color: '#9a9a92', label: isRu ? 'полуправда' : 'half-truth', strike: false };
  }
  if (checked) {
    return { color: '#b04a3a', label: isRu ? 'ложь' : 'falsehood', strike: true };
  }
  return { color: '#9a9a92', label: isRu ? 'полуправда' : 'unverified', strike: false };
}

export interface NotebookModalProps {
  open: boolean;
  notebook: Notebook;
  contractsBoard: ProceduralContract[];
  rightnessLabel: string;
  tradeMultiplier: number;
  dayCounter: number;
  lang: LanguageCode;
  t: TranslationMap;
  folkloreDeck?: FolkloreDeckId;
  chronicle?: WorldChronicleState;
  motivation?: PlayerMotivationId;
  memoryPaid?: boolean;
  onChangeFolkloreDeck?: (deck: FolkloreDeckId) => void;
  onClose: () => void;
  onCheckEntry: (id: string) => void;
  onAcceptContract: (id: string) => void;
}

function NotebookModalInner({
  open,
  notebook,
  contractsBoard,
  rightnessLabel,
  tradeMultiplier,
  dayCounter,
  lang,
  t,
  folkloreDeck = 'slavic',
  chronicle,
  motivation = 'break_curse',
  memoryPaid = false,
  onChangeFolkloreDeck,
  onClose,
  onCheckEntry,
  onAcceptContract,
}: NotebookModalProps) {
  const [tab, setTab] = useState<NotebookTab>('arcs');
  const [openArc, setOpenArc] = useState<TaleArcId | null>('kolobok');
  const isRu = lang === 'ru' || lang === 'uk';

  useEffect(() => {
    if (!open) return;

    const stepTab = (dir: -1 | 1) => {
      setTab((prev) => {
        const idx = TAB_ORDER.indexOf(prev);
        return TAB_ORDER[(idx + dir + TAB_ORDER.length) % TAB_ORDER.length];
      });
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'ArrowRight') {
        e.preventDefault();
        stepTab(1);
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        stepTab(-1);
      } else if (e.code === 'Tab' && !e.shiftKey) {
        e.preventDefault();
        stepTab(1);
      } else if (e.code === 'Tab' && e.shiftKey) {
        e.preventDefault();
        stepTab(-1);
      } else if (e.code === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };

    window.addEventListener('keydown', onKeyDown, true);

    let prevLb = false;
    let prevRb = false;
    const padTimer = window.setInterval(() => {
      const pads = typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads() : [];
      const pad = pads?.[0];
      if (!pad) return;
      const lb = Boolean(pad.buttons?.[4]?.pressed);
      const rb = Boolean(pad.buttons?.[5]?.pressed);
      if (lb && !prevLb) stepTab(-1);
      if (rb && !prevRb) stepTab(1);
      prevLb = lb;
      prevRb = rb;
    }, 90);

    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      window.clearInterval(padTimer);
    };
  }, [open, onClose]);

  if (!open) return null;

  const arcsList = (['kolobok', 'geese', 'own_story'] as const).map((id) => notebook.arcs[id]);
  const cluesAndTales = notebook.entries.filter((e) => e.kind !== 'rumor');
  const rumors = notebook.entries.filter((e) => e.kind === 'rumor');
  const activeContractsCount = contractsBoard.filter((c) => c.status === 'active' || c.status === 'mutated').length;

  const tradeHint =
    tradeMultiplier < 1
      ? isRu
        ? `торг -${Math.round((1 - tradeMultiplier) * 100)}%`
        : `trade -${Math.round((1 - tradeMultiplier) * 100)}%`
      : tradeMultiplier > 1
        ? isRu
          ? `наценка +${Math.round((tradeMultiplier - 1) * 100)}%`
          : `markup +${Math.round((tradeMultiplier - 1) * 100)}%`
        : isRu
          ? 'обычная цена'
          : 'standard rate';

  return (
    <div
      data-testid="notebook-modal"
      role="dialog"
      aria-label={t.notebookTitle}
      className="pointer-events-none fixed inset-0 z-35 flex items-center justify-center p-2 sm:p-4"
    >
      <div className="pointer-events-auto flex max-h-[82vh] w-full max-w-2xl flex-col overflow-hidden rounded-lg border border-[#3a3d2e] bg-gradient-to-b from-[#1c1f16] to-[#171a11] font-serif text-[#e2d9b8] shadow-2xl">
        {/* Header — Rightness tier label only, zero raw digits */}
        <header className="flex items-center justify-between gap-3 border-b border-[#33362a] bg-gradient-to-b from-[#22251b] to-[#1b1e14] px-4 py-2.5">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <BookMarked className="h-4 w-4 shrink-0 text-[#c9a86a]" />
              <h2 className="truncate text-base font-bold tracking-wide text-[#e2d9b8] sm:text-lg">
                {t.notebookTitle}
              </h2>
              <span className="text-[11px] text-[#7d7a63]">
                · {isRu ? `день ${Math.floor(dayCounter)}` : `day ${Math.floor(dayCounter)}`}
              </span>
            </div>
            <p className="truncate text-[11px] text-[#7d7a63]">{t.notebookSubtitle}</p>
          </div>

          <div className="flex shrink-0 items-center gap-3">
            <div className="text-right">
              <div className="text-[10px] tracking-widest text-[#6b6852] uppercase">
                {t.rightnessHeading}
              </div>
              <div data-testid="notebook-rightness-label" className="text-xs font-semibold text-[#c9a86a]">
                {rightnessLabel} · <span className="text-[#8a8770]">{tradeHint}</span>
              </div>
            </div>
            <button
              type="button"
              data-testid="notebook-close-btn"
              aria-label={t.close}
              onClick={onClose}
              className="flex h-7 w-7 items-center justify-center rounded border border-[#3a3d2e] bg-[#1a1d13] text-[#9a9a92] transition-colors hover:border-[#c9a86a] hover:text-[#e2d9b8]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </header>

        {/* Tabs */}
        <nav
          role="tablist"
          aria-label={t.notebookTitle}
          className="flex flex-wrap gap-1 border-b border-[#33362a] bg-[#1a1d13] px-2 pt-2 sm:px-3"
        >
          {(
            [
              ['arcs', t.notebookTabTales, arcsList.length],
              ['entries', t.notebookTabClues, cluesAndTales.length],
              ['rumors', t.notebookTabRumors, rumors.length],
              ['chronicle', t.notebookTabChronicle, chronicle?.milestones.length ?? 0],
            ] as const
          ).map(([id, label, count]) => {
            const active = tab === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={`notebook-tab-${id}`}
                onClick={() => setTab(id)}
                className={`flex items-center gap-1 rounded-t border-b-2 px-2 py-1.5 text-[11px] font-semibold sm:gap-1.5 sm:px-3 sm:text-sm ${
                  active
                    ? 'border-[#c9a86a] bg-[#242819] text-[#e2d9b8]'
                    : 'border-transparent text-[#8a8770] hover:text-[#c9a86a]'
                }`}
              >
                <span>{label}</span>
                <span className="font-mono-code text-[10px] text-[#7d7a63]">({count})</span>
              </button>
            );
          })}
        </nav>

        {/* Scrollable Body */}
        <div className="min-h-0 flex-1 overflow-y-auto p-3.5 sm:p-4">
          {tab === 'arcs' && (
            <div className="space-y-3">
              <ul className="space-y-2">
                {arcsList.map((arc, idx) => {
                  const expanded = openArc === arc.id;
                  const actNum = idx + 1;
                  const clueMax = arc.id === 'own_story' ? 3 : 4;
                  const fragments = isRu ? arc.fragments : arc.fragmentsEn.length > 0 ? arc.fragmentsEn : arc.fragments;
                  const clueCount = Math.min(clueMax, fragments.length);
                  const missing = Math.max(0, clueMax - clueCount);
                  return (
                    <li
                      key={arc.id}
                      data-testid={`notebook-arc-${arc.id}`}
                      className="rounded border transition-colors"
                      style={{
                        borderColor: expanded ? ARC_COLOR[arc.status] : '#33362a',
                        backgroundColor: expanded ? '#1f2318' : '#1a1d13',
                      }}
                    >
                      <button
                        type="button"
                        aria-expanded={expanded}
                        onClick={() => setOpenArc(expanded ? null : arc.id)}
                        className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left"
                      >
                        <div className="flex min-w-0 items-center gap-1.5">
                          {expanded ? (
                            <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[#c9a86a]" />
                          ) : (
                            <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[#7d7a63]" />
                          )}
                          <span className="truncate text-sm font-bold text-[#e2d9b8]">
                            {isRu ? arc.title : arc.titleEn}
                          </span>
                          <span className="shrink-0 text-[11px] text-[#6b6852]">
                            {isRu ? `Акт ${actNum}` : `Act ${actNum}`}
                          </span>
                        </div>

                        <div className="flex shrink-0 items-center gap-2.5">
                          <span className="text-[11px]" style={{ color: ARC_COLOR[arc.status] }}>
                            {getArcStateLabel(arc.status, isRu)}
                          </span>
                          <div className="flex gap-1" aria-hidden="true">
                            {Array.from({ length: clueMax }).map((_, dotIdx) => (
                              <span
                                key={dotIdx}
                                className="inline-block h-2 w-2 rounded-full border border-[#3a3d2e]"
                                style={{ backgroundColor: dotIdx < clueCount ? '#c9a86a' : '#2c2f22' }}
                              />
                            ))}
                          </div>
                        </div>
                      </button>

                      {expanded && (
                        <div className="space-y-1.5 border-t border-[#33362a]/70 px-3.5 py-2.5">
                          {fragments.map((frag, fragIdx) => (
                            <p key={fragIdx} className="text-xs leading-relaxed text-[#b8b096] italic sm:text-sm">
                              «{frag}»
                            </p>
                          ))}
                          {Array.from({ length: missing }).map((_, missIdx) => (
                            <p key={`m-${missIdx}`} className="text-xs text-[#6f6c56]">
                              ………{missIdx === missing - 1 ? '' : '…'}
                            </p>
                          ))}
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>

              {/* Procedural Hunting Contracts Board & M5 Folklore Deck Switcher */}
              {(contractsBoard.length > 0 || onChangeFolkloreDeck) && (
                <div className="border-t border-[#33362a] pt-2.5">
                  {onChangeFolkloreDeck && (
                    <div
                      data-testid="folklore-deck-switcher"
                      className="mb-2.5 flex flex-wrap items-center justify-between gap-2 border border-[#33362a] bg-[#161910] px-2.5 py-1.5"
                    >
                      <span className="text-[10px] font-semibold tracking-wider text-[#9e9a82] uppercase">
                        {t.folkloreDeckLabel}
                      </span>
                      <div className="flex flex-wrap gap-1">
                        {FOLKLORE_DECKS.map((d) => {
                          const active = folkloreDeck === d.id;
                          return (
                            <button
                              key={d.id}
                              type="button"
                              data-testid={`deck-btn-${d.id}`}
                              aria-pressed={active}
                              onClick={() => onChangeFolkloreDeck(d.id)}
                              className={`border px-2 py-0.5 text-[10px] font-semibold tracking-wide transition-colors ${
                                active
                                  ? 'border-[#c9a86a] bg-[#2a2d1d] text-[#e8dbb6]'
                                  : 'border-[#33362a] bg-[#1a1d13] text-[#8a8770] hover:border-[#7d7654] hover:text-[#d5ccb0]'
                              }`}
                            >
                              {isRu ? d.labelRu : d.labelEn}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                  <div className="mb-1.5 flex items-center justify-between text-[11px] text-[#8a8770]">
                    <span className="flex items-center gap-1.5 font-semibold tracking-wider text-[#c9a86a] uppercase">
                      <ScrollText className="h-3.5 w-3.5" />
                      {t.contractsBoardTitle}
                    </span>
                    <span className="font-mono-code">
                      {activeContractsCount}/2 {isRu ? 'в работе' : 'active'}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                    {contractsBoard.map((c) => {
                      const isActive = c.status === 'active' || c.status === 'mutated';
                      const isDone = c.status === 'completed';
                      return (
                        <div
                          key={c.id}
                          data-testid={`contract-card-${c.id}`}
                          className="flex flex-col justify-between gap-1.5 rounded border border-[#33362a] bg-[#1a1d13] px-2.5 py-2"
                        >
                          <div>
                            <div className="flex items-start justify-between gap-2">
                              <span className="text-xs font-bold text-[#e2d9b8]">
                                {isRu ? c.titleRu : c.titleEn}
                              </span>
                              <span className="font-mono-code shrink-0 text-[10px] text-[#d8b45a]">
                                +{c.silverReward}
                              </span>
                            </div>
                            <p className="mt-0.5 text-[11px] text-[#8a8770]">
                              {isRu ? c.beastNameRu : c.beastNameEn} ·{' '}
                              {c.tier > 1 ? (isRu ? `матёрый ×${c.tier}` : `mutated ×${c.tier}`) : c.traceMaterial}
                            </p>
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[10px] text-[#7d7a63]">
                              {isDone
                                ? isRu
                                  ? 'закрыт'
                                  : 'completed'
                                : c.traceFound
                                  ? isRu
                                    ? `след взят · логово (${Math.round(c.lairX)}, ${Math.round(c.lairZ)})`
                                    : `trail found · lair (${Math.round(c.lairX)}, ${Math.round(c.lairZ)})`
                                  : isRu
                                    ? `след у (${Math.round(c.traceX)}, ${Math.round(c.traceZ)})`
                                    : `trace near (${Math.round(c.traceX)}, ${Math.round(c.traceZ)})`}
                            </span>
                            {c.status === 'available' ? (
                              <button
                                type="button"
                                disabled={activeContractsCount >= 2}
                                onClick={() => onAcceptContract(c.id)}
                                className="rounded border border-[#c9a86a]/60 bg-[#242819] px-2 py-0.5 text-[10px] font-semibold text-[#e2d9b8] transition-colors hover:bg-[#c9a86a] hover:text-[#171a11] disabled:opacity-40"
                              >
                                {isRu ? 'Взять' : 'Accept'}
                              </button>
                            ) : (
                              <span
                                className="text-[10px] font-semibold"
                                style={{ color: isDone ? '#9ab07a' : isActive ? '#d8a542' : '#9a9a92' }}
                              >
                                {isDone ? '✓' : isRu ? 'активен' : 'active'}
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {tab === 'entries' &&
            (cluesAndTales.length === 0 ? (
              <p className="py-8 text-center text-sm italic text-[#7d7a63]">{t.notebookEmpty}</p>
            ) : (
              <ul className="space-y-2">
                {cluesAndTales.map((entry) => {
                  const st = getTruthStyle(entry.truth, entry.truthChecked, isRu);
                  const arc = entry.arcId ? notebook.arcs[entry.arcId] : null;
                  return (
                    <li
                      key={entry.id}
                      data-testid={`notebook-entry-${entry.id}`}
                      className="rounded border border-[#33362a] bg-[#1a1d13] px-3 py-2"
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <span
                          className="text-sm font-bold"
                          style={{
                            color: st.strike ? '#8a5a50' : '#e2d9b8',
                            textDecoration: st.strike ? 'line-through' : 'none',
                          }}
                        >
                          {isRu ? entry.title : entry.titleEn ?? entry.title}
                        </span>
                        <span className="shrink-0 text-[11px]" style={{ color: st.color }}>
                          {st.label}
                        </span>
                      </div>
                      <p
                        className="mt-1 text-xs leading-relaxed text-[#a8a288] sm:text-sm"
                        style={{ textDecoration: st.strike ? 'line-through' : 'none' }}
                      >
                        {isRu ? entry.body : entry.bodyEn ?? entry.body}
                      </p>
                      <div className="mt-1 flex items-center justify-between text-[11px] text-[#5d5a48]">
                        <span>
                          {isRu ? `день ${entry.createdDay}` : `day ${entry.createdDay}`}
                          {entry.kind === 'flashback' ? ` · ${isRu ? 'воспоминание' : 'memory'}` : ''}
                          {arc ? ` · ${isRu ? arc.title : arc.titleEn}` : ''}
                          {typeof entry.clueCount === 'number' && typeof entry.clueMax === 'number'
                            ? ` · ${entry.clueCount}/${entry.clueMax}`
                            : ''}
                        </span>
                        {!entry.truthChecked && entry.truth !== 'verified' && (
                          <button
                            type="button"
                            onClick={() => onCheckEntry(entry.id)}
                            className="text-[10px] text-[#c9a86a] underline-offset-2 hover:underline"
                          >
                            {isRu ? 'Сличить с приметой' : 'Cross-check mark'}
                          </button>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            ))}

          {tab === 'rumors' &&
            (rumors.length === 0 ? (
              <p className="py-8 text-center text-sm italic text-[#7d7a63]">{t.notebookEmpty}</p>
            ) : (
              <ul className="space-y-2">
                {rumors.map((r) => {
                  const isFalseRevealed = Boolean(r.truthChecked) && r.truth === 'false';
                  return (
                    <li
                      key={r.id}
                      data-testid={`notebook-rumor-${r.id}`}
                      className="rounded border border-[#33362a] bg-[#1a1d13] px-3 py-2"
                    >
                      <p
                        className="text-xs leading-relaxed italic sm:text-sm"
                        style={{
                          color: isFalseRevealed ? '#8a5a50' : '#b8b096',
                          textDecoration: isFalseRevealed ? 'line-through' : 'none',
                        }}
                      >
                        «{isRu ? r.body : r.bodyEn ?? r.body}»
                      </p>
                      <div className="mt-1 flex items-center justify-between text-[11px] text-[#5d5a48]">
                        <span>
                          {isFalseRevealed
                            ? isRu
                              ? 'опровергнуто: прожито'
                              : 'disproved: lived through'
                            : r.truth === 'verified'
                              ? isRu
                                ? 'подтверждено'
                                : 'verified'
                              : isRu
                                ? `не проверено · день ${r.createdDay}`
                                : `unverified · day ${r.createdDay}`}
                        </span>
                        {!r.truthChecked && r.truth !== 'verified' && (
                          <button
                            type="button"
                            onClick={() => onCheckEntry(r.id)}
                            className="text-[10px] text-[#c9a86a] underline-offset-2 hover:underline"
                          >
                            {isRu ? 'Проверить' : 'Verify'}
                          </button>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            ))}

          {tab === 'chronicle' && (() => {
            const deckLore = getDeckCampaignLore(folkloreDeck, lang);
            const pastSummary = getHeroPastOriginSummary(motivation, Boolean(memoryPaid), lang);
            const flashbacks = notebook.entries.filter((e) => e.kind === 'flashback');
            const defenseLvl = chronicle?.villageDefenseLevel ?? 0;
            const swarmTier = chronicle?.nightSwarmTier ?? 1;
            const swarmRoman = swarmTier === 3 ? 'III' : swarmTier === 2 ? 'II' : 'I';
            const guardStatus = isRu
              ? defenseLvl >= 3
                ? 'укреплена'
                : defenseLvl === 2
                  ? 'вехи стоят'
                  : defenseLvl === 1
                    ? 'дозор у выгона'
                    : 'без заслона'
              : defenseLvl >= 3
                ? 'fortified'
                : defenseLvl === 2
                  ? 'stakes raised'
                  : defenseLvl === 1
                    ? 'pasture watch'
                    : 'unfortified';

            return (
              <div data-testid="notebook-chronicle-panel" className="space-y-3">
                {/* 1. Active Folklore Tradition */}
                <section
                  data-testid="chronicle-deck-card"
                  className="rounded border border-[#3a3d2e] bg-[#1a1d13] px-3 py-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-[#c9a86a] uppercase">
                      <Compass className="h-3.5 w-3.5" />
                      {t.chronicleDeckHeading}
                    </span>
                    <span className="border border-[#c9a86a]/45 bg-[#242819] px-2 py-0.5 text-[10px] font-semibold text-[#e2d9b8]">
                      {deckLore.title}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#b8b096] sm:text-sm">
                    {deckLore.subtitle}
                  </p>
                  <p className="mt-1 text-[11px] text-[#8a8770] italic">{deckLore.lensNote}</p>
                </section>

                {/* 2. Powers of Gloamwood (Qualitative Standings Only) */}
                <section
                  data-testid="chronicle-factions-card"
                  className="rounded border border-[#3a3d2e] bg-[#1a1d13] px-3 py-2.5"
                >
                  <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-[#c9a86a] uppercase">
                    <Shield className="h-3.5 w-3.5" />
                    {t.chronicleFactionsHeading}
                  </div>
                  <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-3">
                    {FACTION_IDS.map((fId) => {
                      const isDom = chronicle?.dominantFaction === fId;
                      const labelKey =
                        fId === 'vygon' ? t.faction_vygon : fId === 'fox_law' ? t.faction_fox_law : t.faction_yaga;
                      const statusText = getFactionStatusLabel(notebook, fId, lang);
                      return (
                        <div
                          key={fId}
                          data-testid={`chronicle-faction-${fId}`}
                          className={`rounded border px-2.5 py-2 ${
                            isDom ? 'border-[#c9a86a] bg-[#242819]' : 'border-[#33362a] bg-[#151810]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-xs font-bold text-[#e2d9b8]">{labelKey}</span>
                            {isDom && (
                              <span className="text-[10px] font-semibold text-[#d8b45a]">★</span>
                            )}
                          </div>
                          <div className="mt-1 text-[11px] text-[#a8a288]">{statusText}</div>
                        </div>
                      );
                    })}
                  </div>
                </section>

                {/* 3. Living Road World Escalation */}
                <section
                  data-testid="chronicle-world-card"
                  className="rounded border border-[#3a3d2e] bg-[#1a1d13] px-3 py-2.5"
                >
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-[#c9a86a] uppercase">
                      <Flame className="h-3.5 w-3.5" />
                      {t.chronicleWorldHeading}
                    </span>
                    <span className="text-[11px] text-[#8a8770]">
                      {isRu ? `День ${chronicle?.dayNumber ?? Math.max(1, Math.floor(dayCounter))}` : `Day ${chronicle?.dayNumber ?? Math.max(1, Math.floor(dayCounter))}`}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5 text-[11px]">
                    <span className="border border-[#33362a] bg-[#151810] px-2 py-0.5 text-[#c7bfa2]">
                      {t.chronicleGuardLabel}: <strong className="text-[#e2d9b8]">{guardStatus}</strong>
                    </span>
                    <span className="border border-[#33362a] bg-[#151810] px-2 py-0.5 text-[#c7bfa2]">
                      {t.chronicleSwarmLabel}: <strong className="text-[#d8a542]">{swarmRoman}</strong>
                    </span>
                    {chronicle?.bridgeTollActive && (
                      <span className="border border-[#c9a86a]/45 bg-[#242116] px-2 py-0.5 text-[#d8b45a]">
                        {t.chronicleTollActive}
                      </span>
                    )}
                    {chronicle?.yagaHearthWard && (
                      <span className="border border-[#7fa06a]/50 bg-[#192217] px-2 py-0.5 text-[#9ab07a]">
                        {t.chronicleHearthWardActive}
                      </span>
                    )}
                  </div>
                  {chronicle && chronicle.milestones.length > 0 && (
                    <ul className="mt-2 space-y-1.5 border-t border-[#33362a]/70 pt-2">
                      {chronicle.milestones.map((m) => (
                        <li key={m.id} className="text-xs leading-relaxed text-[#a8a288]">
                          <span className="font-semibold text-[#e2d9b8]">{isRu ? m.titleRu : m.titleEn}</span>
                          {' — '}
                          {isRu ? m.summaryRu : m.summaryEn}
                        </li>
                      ))}
                    </ul>
                  )}
                </section>

                {/* 4. Hero's Past & Memories */}
                <section
                  data-testid="chronicle-origin-card"
                  className="rounded border border-[#3a3d2e] bg-[#1a1d13] px-3 py-2.5"
                >
                  <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold tracking-wider text-[#c9a86a] uppercase">
                      {t.chronicleOriginHeading}
                    </span>
                    <span className="text-[10px] text-[#9e9a82]">{pastSummary.pawnedMemoryTitle}</span>
                  </div>
                  <div className="text-xs font-bold text-[#e2d9b8]">{pastSummary.originTitle}</div>
                  <p className="mt-1 text-xs leading-relaxed text-[#b8b096]">{pastSummary.originDesc}</p>
                  <p className="mt-1 text-[11px] leading-relaxed text-[#8a8770] italic">{pastSummary.pawnedMemoryDesc}</p>
                  {flashbacks.length > 0 && (
                    <ul className="mt-2 space-y-1.5 border-t border-[#33362a]/70 pt-2">
                      {flashbacks.map((fb) => (
                        <li key={fb.id} className="rounded border border-[#33362a] bg-[#151810] px-2.5 py-1.5">
                          <div className="text-[11px] font-bold text-[#d8b45a]">
                            {isRu ? fb.title : fb.titleEn ?? fb.title}
                          </div>
                          <p className="mt-0.5 text-[11px] leading-relaxed text-[#a8a288]">
                            {isRu ? fb.body : fb.bodyEn ?? fb.body}
                          </p>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              </div>
            );
          })()}
        </div>

        {/* Footer */}
        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-[#33362a] bg-[#151810] px-4 py-2 text-[11px] text-[#6b6852]">
          <span>{t.notebookFooterHint}</span>
          <span className="font-mono-code text-[10px]">←/→ · Tab · T · Esc</span>
        </footer>
      </div>
    </div>
  );
}

export const NotebookModal = memo(
  NotebookModalInner,
  (prev, next) => !prev.open && !next.open,
);
