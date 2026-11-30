import { Compiler } from 'inkjs/full';
import type { PlayerMotivationId } from '../core/events';
import type { LanguageCode } from '../core/i18n';
import { getLocalizedSpeaker, translateDialogueKey } from '../core/narrativeI18n';

export interface DialogueChoice {
  index: number;
  text: string;
}

export type DialogueNpcId = 'zoryana' | 'miroslav' | 'shrine' | 'leshy';

export interface ActiveDialogue {
  npcId: DialogueNpcId;
  speaker: string;
  line: string;
  choices: DialogueChoice[];
}

export interface ContractProgress {
  motivation: PlayerMotivationId;
  stage: 'intro' | 'shrine' | 'boss' | 'endless';
  zoryanaHelped: boolean;
  shrineExamined: boolean;
  spiritPact: 'none' | 'allied' | 'banished';
  leshySlain: boolean;
  leshyPacified?: boolean;
  barrowCleared?: boolean;
  endlessWavesCleared: number;
}

// InkJS branching contract script with Player Motivation & Leshy Parley branches
const INK_SOURCE = `
VAR motivation = "break_curse"
VAR stage = "intro"
VAR helped_zoryana = false
VAR shrine_examined = false
VAR spirit_pact = "none"
VAR leshy_slain = false
VAR reward_silver = 0
VAR reward_herbs = 0
VAR trophies = 0
VAR consume_trophy = false
VAR resonance_stacks = 0
VAR silver_coins = 0
VAR truce_sealed = false
VAR parley_hostile = false
VAR cost_silver = 0

=== zoryana ===
{
  - leshy_slain:
    -> zoryana_post
  - helped_zoryana:
    -> zoryana_ally
  - else:
    -> zoryana_first
}

=== zoryana_first ===
{
  - motivation == "find_sister":
    ZORYANA_GREET_SISTER
  - motivation == "pay_debt":
    ZORYANA_GREET_DEBT
  - else:
    ZORYANA_GREET
}
* [CHOICE_ZORYANA_GIFT]
  ~ helped_zoryana = true
  ~ reward_herbs = 2
  ZORYANA_BROTHER_THANKS
  -> END
* [CHOICE_ZORYANA_ASK_PACT]
  {
    - motivation == "find_sister":
      ZORYANA_REVEALS_SISTER
    - else:
      ZORYANA_REVEALS_ELDER
  }
  -> END
* [CHOICE_LEAVE]
  -> END

=== zoryana_ally ===
ZORYANA_ALLY_LINE
* [CHOICE_ZORYANA_BREW]
  ~ reward_herbs = 1
  ZORYANA_GIVES_HERB
  -> END
* [CHOICE_LEAVE]
  -> END

=== zoryana_post ===
{
  - motivation == "find_sister":
    ZORYANA_VICTORY_SISTER
  - spirit_pact == "banished":
    ZORYANA_VICTORY_BANISHED
  - else:
    ZORYANA_VICTORY
}
* [CHOICE_ZORYANA_BREW]
  ~ reward_herbs = 1
  ZORYANA_GIVES_HERB
  -> END
* [CHOICE_LEAVE]
  -> END

=== miroslav ===
{
  - leshy_slain:
    -> miroslav_victory
  - shrine_examined:
    -> miroslav_confront
  - else:
    -> miroslav_contract
}

=== miroslav_contract ===
{
  - motivation == "pay_debt":
    MIROSLAV_HIRE_DEBT
  - else:
    MIROSLAV_HIRE
}
* [CHOICE_MIROSLAV_ACCEPT]
  ~ stage = "shrine"
  MIROSLAV_SENDS_NORTH
  -> END
* [CHOICE_MIROSLAV_HAGGLE]
  ~ reward_silver = 40
  ~ stage = "shrine"
  MIROSLAV_PAYS_ADVANCE
  -> END
* [CHOICE_LEAVE]
  -> END

=== miroslav_confront ===
{
  - spirit_pact == "allied":
    MIROSLAV_GUILTY_ALLIED
  - spirit_pact == "banished":
    MIROSLAV_GUILTY_BANISHED
  - else:
    MIROSLAV_GUILTY
}
* [CHOICE_SPARE_FOR_SILVER]
  ~ reward_silver = 90
  ~ stage = "boss"
  MIROSLAV_BARGAIN
  -> END
* [CHOICE_BURN_PACT]
  ~ stage = "boss"
  MIROSLAV_CURSED
  -> END

=== miroslav_victory ===
{
  - motivation == "pay_debt":
    MIROSLAV_ENDLESS_DEBT
  - spirit_pact == "banished":
    MIROSLAV_ENDLESS_CURSED
  - else:
    MIROSLAV_ENDLESS
}
* {trophies > 0} [CHOICE_TURN_IN_TROPHY]
  ~ consume_trophy = true
  ~ reward_silver = 45
  ~ reward_herbs = 1
  MIROSLAV_TROPHY_PAID
  -> END
* [CHOICE_LEAVE]
  -> END

=== shrine_spirit ===
{
  - motivation == "find_sister":
    SHRINE_SPIRIT_SISTER
  - motivation == "pay_debt":
    SHRINE_SPIRIT_DEBT
  - else:
    SHRINE_SPIRIT_GREET
}
* [CHOICE_SPIRIT_ALLY]
  ~ reward_herbs = 1
  SHRINE_SPIRIT_ALLIED
  -> END
* [CHOICE_SPIRIT_BANISH]
  ~ reward_silver = 55
  SHRINE_SPIRIT_BANISHED
  -> END
* [CHOICE_LEAVE]
  -> END

=== leshy_parley ===
{
  - motivation == "find_sister":
    LESHY_PARLEY_SISTER
  - else:
    LESHY_PARLEY_GREET
}
+ {resonance_stacks > 0 or silver_coins >= 50} [CHOICE_LESHY_TRUCE]
  {
    - resonance_stacks == 0 and silver_coins >= 50:
      ~ cost_silver = 50
  }
  ~ truce_sealed = true
  ~ stage = "endless"
  LESHY_TRUCE_SEALED
  -> END
+ [CHOICE_LESHY_FIGHT]
  ~ parley_hostile = true
  ~ stage = "boss"
  LESHY_ANGERED
  -> END
+ [CHOICE_LEAVE]
  -> END
`;

export class ContractNarrativeEngine {
  private readonly story;
  public progress: ContractProgress = {
    motivation: 'break_curse',
    stage: 'intro',
    zoryanaHelped: false,
    shrineExamined: false,
    spiritPact: 'none',
    leshySlain: false,
    leshyPacified: false,
    barrowCleared: false,
    endlessWavesCleared: 0,
  };

  constructor(motivation: PlayerMotivationId = 'break_curse') {
    this.progress.motivation = motivation;
    this.story = new Compiler(INK_SOURCE).Compile();
  }

  setMotivation(motivation: PlayerMotivationId): void {
    this.progress.motivation = motivation;
  }

  private syncVarsToInk(
    trophies = 0,
    extraVars: { resonanceStacks?: number; silver?: number } = {},
  ): void {
    this.story.variablesState['motivation'] = this.progress.motivation;
    this.story.variablesState['stage'] = this.progress.stage;
    this.story.variablesState['helped_zoryana'] = this.progress.zoryanaHelped;
    this.story.variablesState['shrine_examined'] = this.progress.shrineExamined;
    this.story.variablesState['spirit_pact'] = this.progress.spiritPact;
    this.story.variablesState['leshy_slain'] = this.progress.leshySlain;
    this.story.variablesState['trophies'] = Math.max(0, Math.floor(trophies));
    this.story.variablesState['reward_silver'] = 0;
    this.story.variablesState['reward_herbs'] = 0;
    this.story.variablesState['consume_trophy'] = false;
    this.story.variablesState['resonance_stacks'] = Math.max(0, Math.floor(extraVars.resonanceStacks ?? 0));
    this.story.variablesState['silver_coins'] = Math.max(0, Math.floor(extraVars.silver ?? 0));
    this.story.variablesState['truce_sealed'] = false;
    this.story.variablesState['parley_hostile'] = false;
    this.story.variablesState['cost_silver'] = 0;
  }

  startNpcDialogue(
    npcId: DialogueNpcId,
    lang: LanguageCode,
    trophies = 0,
    extraVars?: { resonanceStacks?: number; silver?: number },
  ): ActiveDialogue {
    this.syncVarsToInk(trophies, extraVars);
    const knot = npcId === 'shrine' ? 'shrine_spirit' : npcId === 'leshy' ? 'leshy_parley' : npcId;
    this.story.ChoosePathString(knot);
    return this.advanceInk(npcId, lang);
  }

  chooseOption(
    npcId: DialogueNpcId,
    choiceIdx: number,
    lang: LanguageCode,
  ): {
    next: ActiveDialogue | null;
    rewardSilver: number;
    rewardHerbs: number;
    consumeTrophy: boolean;
    stageChanged: boolean;
    spiritPactChoice?: 'allied' | 'banished';
    costSilver: number;
    truceSealed: boolean;
    parleyHostile: boolean;
  } {
    this.story.ChooseChoiceIndex(choiceIdx);
    const prevStage = this.progress.stage;
    const next = this.advanceInk(npcId, lang);

    const rewardSilver = Number(this.story.variablesState['reward_silver'] ?? 0);
    const rewardHerbs = Number(this.story.variablesState['reward_herbs'] ?? 0);
    const consumeTrophy = Boolean(this.story.variablesState['consume_trophy']);
    const costSilver = Number(this.story.variablesState['cost_silver'] ?? 0);
    const truceSealed = Boolean(this.story.variablesState['truce_sealed']);
    const parleyHostile = Boolean(this.story.variablesState['parley_hostile']);
    const nextStage = String(this.story.variablesState['stage'] ?? prevStage) as ContractProgress['stage'];
    const helped = Boolean(this.story.variablesState['helped_zoryana']);

    this.progress.zoryanaHelped = helped;
    if (nextStage === 'shrine' || nextStage === 'boss' || nextStage === 'endless') {
      this.progress.stage = nextStage;
    }

    if (truceSealed) {
      this.progress.leshyPacified = true;
      this.progress.leshySlain = true;
    }

    let spiritPactChoice: 'allied' | 'banished' | undefined;
    if (npcId === 'shrine') {
      if (choiceIdx === 0) {
        this.progress.spiritPact = 'allied';
        spiritPactChoice = 'allied';
      } else if (choiceIdx === 1) {
        this.progress.spiritPact = 'banished';
        spiritPactChoice = 'banished';
      }
    }

    const closed = next.line.length === 0 && next.choices.length === 0;
    return {
      next: closed ? null : next,
      rewardSilver,
      rewardHerbs,
      consumeTrophy,
      stageChanged: prevStage !== this.progress.stage,
      spiritPactChoice,
      costSilver,
      truceSealed,
      parleyHostile,
    };
  }

  private advanceInk(npcId: DialogueNpcId, lang: LanguageCode): ActiveDialogue {
    const lines: string[] = [];
    while (this.story.canContinue) {
      const text = this.story.Continue();
      if (text && text.trim().length > 0) {
        lines.push(translateDialogueKey(text, lang));
      }
    }
    const choices: DialogueChoice[] = this.story.currentChoices.map((c) => ({
      index: c.index,
      text: translateDialogueKey(c.text, lang),
    }));
    const speaker = getLocalizedSpeaker(npcId, lang);
    return {
      npcId,
      speaker,
      line: lines.join(' '),
      choices,
    };
  }
}
