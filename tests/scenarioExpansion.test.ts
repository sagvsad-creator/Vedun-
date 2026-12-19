import { describe, expect, it } from 'vitest';
import { createDefaultSave, migrateSave } from '../src/core/save';
import { getT } from '../src/core/i18n';
import { getDeckLocalizedSpeaker, SKAZKA_DIALOGUE_TEXTS } from '../src/data/skazkaData';
import { ContractNarrativeEngine } from '../src/systems/contracts';
import {
  createEchoEvent,
  evaluateWorldChronicle,
  generateChainFollowupEchoes,
  tickEchoEvents,
} from '../src/systems/echoAndDensity';
import {
  createInitialNotebook,
  getDeckCampaignLore,
  getDominantFaction,
  getFactionStatusLabel,
  getHeroPastOriginSummary,
  getRemainingRumorCount,
  getTradePriceMultiplier,
  hydrateNotebook,
  pickRumor,
  shiftFaction,
} from '../src/systems/notebook';
import { createInitialEnemies, pickNextTargetEnemy } from '../src/systems/enemies';
import { createSenseState, findNearestInteractable, NPC_SPOTS } from '../src/systems/senseAndAlchemy';

describe('Scenario Expansion — 4 Folklore Campaigns, Factions, Multi-Day Chronicle, and Hero Past', () => {
  it('supports all 4 folklore decks with unique rumors, localized speakers, deck dialogue, and campaign lore', () => {
    const decks = ['slavic', 'norse', 'finnish', 'turkic'] as const;
    for (const deck of decks) {
      const nb = createInitialNotebook();
      const loreRu = getDeckCampaignLore(deck, 'ru');
      const loreEn = getDeckCampaignLore(deck, 'en');
      expect(loreRu.title.length).toBeGreaterThan(3);
      expect(loreEn.subtitle.length).toBeGreaterThan(10);

      if (deck === 'slavic') {
        expect(getRemainingRumorCount(nb, deck)).toBe(6);
      } else {
        expect(getRemainingRumorCount(nb, deck)).toBe(9);
        const firstRumor = pickRumor(nb, 74129, 1, deck);
        expect(firstRumor).not.toBeNull();
        expect(firstRumor?.deck).toBe(deck);
      }
    }

    const engine = new ContractNarrativeEngine('break_curse');
    const nbNorse = createInitialNotebook();
    engine.attachNotebook(nbNorse, 74129, 1, 'norse');
    const dlg = engine.startNpcDialogue('wanderer', 'en', 0, { deck: 'norse', day: 1 });
    expect(dlg.speaker).toBe(getDeckLocalizedSpeaker('wanderer', 'norse', 'en'));
    expect(dlg.speaker.toLowerCase()).toContain('skald');
    expect(dlg.line).toContain('Norse Saga');

    const dlgFoxTurkic = engine.startNpcDialogue('fox_law', 'ru', 0, { deck: 'turkic', day: 1 });
    expect(dlgFoxTurkic.speaker).toContain('ТЮЛЬКЮ');

    const dlgWanTurkic = engine.startNpcDialogue('wanderer', 'ru', 0, { deck: 'turkic', day: 1 });
    expect(dlgWanTurkic.line).toContain('Тюркский дастан');
  });

  it('tracks faction standings, trade price multipliers, Fox boon, and 3 faction verdicts at barrow_bottom', () => {
    const nb = createInitialNotebook();
    expect(getDominantFaction(nb)).toBeNull();

    // Below 30 -> not yet dominant
    shiftFaction(nb, 'vygon', 24);
    expect(getDominantFaction(nb)).toBeNull();
    expect(getFactionStatusLabel(nb, 'vygon', 'en')).toBe('Defender of the Hearths');

    // Cross >= 30 threshold -> dominant faction unlocked
    shiftFaction(nb, 'vygon', 12);
    expect(getDominantFaction(nb)).toBe('vygon');
    expect(getFactionStatusLabel(nb, 'vygon', 'en')).toBe('Pillar of Vygon Circle');

    // Strong trade favor (Rightness >= 60 + Vygon >= 20)
    nb.rightness = 65;
    expect(getTradePriceMultiplier(nb)).toBeLessThan(0.85);
    expect(getTradePriceMultiplier(nb)).toBeGreaterThanOrEqual(0.7);

    // Dominant Fox-Law enables Crossroads Dividend boon at Fox-Law dialogue
    const nbFox = createInitialNotebook();
    shiftFaction(nbFox, 'fox_law', 32);
    const engineFox = new ContractNarrativeEngine('pay_debt');
    engineFox.attachNotebook(nbFox, 12345, 2, 'slavic');
    const foxDlg = engineFox.startNpcDialogue('fox_law', 'en', 0, { day: 2 });
    const boonChoice = foxDlg.choices.find((c) => c.text.includes('crossroads dividend'));
    expect(boonChoice).toBeDefined();
    const boonRes = engineFox.chooseOption('fox_law', boonChoice!.index, 'en');
    expect(boonRes.rewardSilver).toBe(20);
    expect(engineFox.progress.foxBoonTaken).toBe(true);

    // Three conditional faction verdicts at barrow_bottom
    const verdicts: Array<{ faction: 'vygon' | 'yaga' | 'fox_law'; keyword: string; expectedEnding: string }> = [
      { faction: 'vygon', keyword: 'Vygon', expectedEnding: 'vygon_charter' },
      { faction: 'yaga', keyword: 'Yaga', expectedEnding: 'yaga_ward' },
      { faction: 'fox_law', keyword: 'Fox-Law', expectedEnding: 'fox_ledger' },
    ];

    for (const v of verdicts) {
      const nbV = createInitialNotebook();
      shiftFaction(nbV, v.faction, 34);
      const eng = new ContractNarrativeEngine('break_curse');
      eng.attachNotebook(nbV, 74129, 3, 'slavic');
      const barDlg = eng.startNpcDialogue('barrow_bottom', 'en', 0, { day: 3, barrowDuelStage: 3 });
      const choice = barDlg.choices.find((c) => c.text.includes(v.keyword));
      expect(choice).toBeDefined();
      const res = eng.chooseOption('barrow_bottom', choice!.index, 'en');
      expect(res.chosenOutcome).toBe(v.expectedEnding);
      expect(eng.progress.act3Ending).toBe(v.expectedEnding);
      expect(eng.progress.barrowCleared).toBe(true);
    }
  });

  it('matures echoes across multi-day progression, chains follow-up echoes, and escalates Living Road chronicle', () => {
    const queue = [
      createEchoEvent('act1_ded', 'kolobok_ded', 1.0),
      createEchoEvent('act2_stay', 'malaja_yaga', 1.2),
    ];
    const matured = tickEchoEvents(queue, 1.3, 'dawn');
    expect(matured.length).toBe(2);

    const followups = generateChainFollowupEchoes(matured, queue);
    expect(followups.map((f) => f.sceneTag)).toEqual(['vygon_watch', 'yaga_hearth_aura']);
    queue.push(...followups);

    // Night accelerates follow-up maturation 2x (0.8 * 2 = 1.6 >= 1.5)
    const followupsMatured = tickEchoEvents(queue, 0.8, 'night');
    expect(followupsMatured.map((f) => f.sceneTag)).toEqual(['vygon_watch', 'yaga_hearth_aura']);

    const nb = createInitialNotebook();
    shiftFaction(nb, 'vygon', 25);
    shiftFaction(nb, 'fox_law', 22);
    const chron = evaluateWorldChronicle({
      dayCounter: 5,
      tod: 'night',
      echoQueue: queue,
      notebook: nb,
      act1KolobokOutcome: 'ded',
      damDrained: true,
      folkloreDeck: 'finnish',
    });

    expect(chron.dayNumber).toBe(5);
    expect(chron.villageDefenseLevel).toBe(3);
    expect(chron.bridgeTollActive).toBe(true);
    expect(chron.yagaHearthWard).toBe(true);
    expect(chron.nightSwarmTier).toBe(3);
    expect(chron.folkloreDeck).toBe('finnish');
    expect(chron.milestones.length).toBeGreaterThanOrEqual(4);
  });

  it('unlocks motivation-specific flashbacks at shrine/barrow and memoryPaid witness lines at Yaga/Barrow', () => {
    const expectedLineByMot = {
      break_curse: SKAZKA_DIALOGUE_TEXTS.SHRINE_FLASHBACK_BREAK_CURSE.en,
      find_sister: SKAZKA_DIALOGUE_TEXTS.SHRINE_FLASHBACK_FIND_SISTER.en,
      pay_debt: SKAZKA_DIALOGUE_TEXTS.SHRINE_FLASHBACK_PAY_DEBT.en,
    } as const;

    for (const mot of ['break_curse', 'find_sister', 'pay_debt'] as const) {
      const nb = createInitialNotebook();
      const eng = new ContractNarrativeEngine(mot);
      eng.attachNotebook(nb, 74129, 2, 'slavic');

      const shrineDlg = eng.startNpcDialogue('shrine', 'en', 0, { day: 2 });
      expect(shrineDlg.choices.length).toBeGreaterThanOrEqual(2);
      const visRes = eng.chooseOption('shrine', 0, 'en');
      expect(visRes.notebookChanged).toBe(true);
      expect(nb.flashbacksSeen).toContain('shrine_vision');
      expect(visRes.next?.line ?? '').toContain(expectedLineByMot[mot].slice(0, 20));
    }

    // Zoryana pawned memory -> unlocks witness choices at Yaga and Barrow Bottom
    const nbMem = createInitialNotebook();
    const engMem = new ContractNarrativeEngine('find_sister');
    engMem.attachNotebook(nbMem, 74129, 2, 'slavic');
    engMem.progress.zoryanaHelped = true;
    engMem.progress.shrineExamined = true;
    const zorDlg = engMem.startNpcDialogue('zoryana', 'en', 0, { day: 2 });
    const pawnChoice = zorDlg.choices.find((c) => c.text.toLowerCase().includes('memory'));
    expect(pawnChoice).toBeDefined();
    engMem.chooseOption('zoryana', pawnChoice!.index, 'en');
    expect(engMem.progress.memoryPaid).toBe(true);
    expect(nbMem.flashbacksSeen).toContain('pawned_memory');

    const yagaDlg = engMem.startNpcDialogue('yaga', 'en', 0, { day: 2 });
    const yagaWitness = yagaDlg.choices.find((c) => c.text.includes('Pawned Memory'));
    expect(yagaWitness).toBeDefined();
    engMem.chooseOption('yaga', yagaWitness!.index, 'en');
    expect(nbMem.flashbacksSeen).toContain('yaga_witness');

    const barDlg = engMem.startNpcDialogue('barrow_bottom', 'en', 0, { day: 3, barrowDuelStage: 3 });
    const barWitness = barDlg.choices.find((c) => c.text.includes('Pawned Memory'));
    expect(barWitness).toBeDefined();
    engMem.chooseOption('barrow_bottom', barWitness!.index, 'en');
    expect(nbMem.flashbacksSeen).toContain('barrow_memory');

    const originSummary = getHeroPastOriginSummary('find_sister', true, 'en');
    expect(originSummary.pawnedMemoryTitle).toContain('Pawned Memory');
  });

  it('preserves backward-compatible save migration, notebook hydration, and Chronicle i18n keys', () => {
    const hydrated = hydrateNotebook({
      rightness: 42,
      entries: [],
      rumorsSeen: ['rumor_kolobok_dough'],
    });
    expect(hydrated.factions).toEqual({ vygon: 0, fox_law: 0, yaga: 0 });
    expect(hydrated.flashbacksSeen).toEqual([]);

    const migrated = migrateSave({
      ...createDefaultSave(),
      act3Ending: 'vygon_charter',
    });
    expect(migrated.act3Ending).toBe('vygon_charter');
    expect(migrated.foxBoonTaken).toBe(false);

    const tEn = getT('en');
    const tRu = getT('ru');
    expect(tEn.notebookTabChronicle).toBe('Chronicle & Forces');
    expect(tRu.notebookTabChronicle).toBe('Хроника и Силы');
  });

  it('reuses caller outMatured buffer in tickEchoEvents and handles unmatured/barrow-guarded chronicle paths', () => {
    const queue = [
      createEchoEvent('pending_kol', 'kolobok_ded', 2.0),
      createEchoEvent('ready_fox', 'fox_debt', 1.0),
    ];
    const scratch: typeof queue = [createEchoEvent('stale', 'yaga_gift', 1.0)];

    // Scratch array is cleared in place and returned with identical reference
    const res1 = tickEchoEvents(queue, 1.0, 'dawn', scratch);
    expect(res1).toBe(scratch);
    expect(res1.map((e) => e.sceneTag)).toEqual(['fox_debt']);

    // Slain kolobok without maturation triggers unwarded pasture omen & escalated swarm, mitigated when barrowCleared !== burn
    const nb = createInitialNotebook();
    const chronOmen = evaluateWorldChronicle({
      dayCounter: 2,
      tod: 'night',
      echoQueue: queue,
      notebook: nb,
      act1KolobokOutcome: 'slain',
      barrowCleared: false,
    });
    expect(chronOmen.villageDefenseLevel).toBe(0);
    expect(chronOmen.nightSwarmTier).toBe(3);
    expect(chronOmen.milestones.some((m) => m.id === 'ms_unwarded_pasture')).toBe(true);
    expect(chronOmen.bridgeTollActive).toBe(true);

    const chronRedeemed = evaluateWorldChronicle({
      dayCounter: 2,
      tod: 'night',
      echoQueue: queue,
      notebook: nb,
      act1KolobokOutcome: 'slain',
      barrowCleared: true,
      act3Ending: 'vygon_charter',
    });
    expect(chronRedeemed.villageDefenseLevel).toBe(1);
    expect(chronRedeemed.nightSwarmTier).toBe(2);
  });

  it('selects nearest interactables deterministically and cycles living locked enemy targets by distance', () => {
    const sense = createSenseState();
    const nearZor = findNearestInteractable(sense, NPC_SPOTS.zoryana.x + 0.5, NPC_SPOTS.zoryana.z + 0.5);
    expect(nearZor?.kind).toBe('npc');
    if (nearZor?.kind === 'npc') expect(nearZor.npcId).toBe('zoryana');

    const nearShrine = findNearestInteractable(sense, NPC_SPOTS.zbruchShrine.x, NPC_SPOTS.zbruchShrine.z + 1.0);
    expect(nearShrine?.kind).toBe('shrine');

    // Non-hostile alive Leshy triggers parley within range
    const parley = findNearestInteractable(sense, 5.4, -12.0, { x: 5.4, z: -13.5, nonHostile: true, hp: 100 });
    expect(parley?.kind).toBe('leshy_parley');

    // Empty spot returns null
    expect(findNearestInteractable(sense, 195, 195)).toBeNull();

    // pickNextTargetEnemy prioritizes closest alive enemy and cycles through nearby threats
    const enemies = createInitialEnemies('normal', () => 0);
    const first = pickNextTargetEnemy(enemies, -2.2, -11.5, null, false);
    expect(first?.id).toBe('upyr_1');

    const second = pickNextTargetEnemy(enemies, -2.2, -11.5, first!.id, true);
    expect(second).not.toBeNull();
    expect(second!.id).not.toBe(first!.id);

    // Dead enemy is skipped during lock selection
    enemies.find((e) => e.id === 'upyr_1')!.hp = 0;
    const afterDeath = pickNextTargetEnemy(enemies, -2.2, -11.5, null, false);
    expect(afterDeath?.id).not.toBe('upyr_1');
  });
});
