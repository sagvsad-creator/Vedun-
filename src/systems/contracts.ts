import { Compiler } from 'inkjs/full';
import type { PlayerMotivationId, TodPhase } from '../core/events';
import type { LanguageCode } from '../core/i18n';
import { getLocalizedSpeaker, translateDialogueKey } from '../core/narrativeI18n';
import {
  EXTENDED_SPEAKERS,
  getDeckLocalizedSpeaker,
  getMotivationFlashback,
  translateExtendedDialogue,
  type ExtendedNpcId,
} from '../data/skazkaData';
import type { FolkloreDeckId } from '../world/worldGen';
import {
  applyRightness,
  arcSet,
  DECK_RUMOR_POOL,
  getDominantFaction,
  getRemainingRumorCount,
  notebookAdd,
  pickRumor,
  recordFlashback,
  RUMOR_POOL,
  shiftFaction,
  type FactionId,
  type Notebook,
  type Truth,
} from './notebook';
import { createEchoEvent, type EchoEvent } from './echoAndDensity';

export interface DialogueChoice {
  index: number;
  text: string;
}

export type DialogueNpcId = ExtendedNpcId;

export interface ActiveDialogue {
  npcId: DialogueNpcId;
  speaker: string;
  line: string;
  choices: DialogueChoice[];
}

export type Act3EndingId =
  | 'none'
  | 'finish'
  | 'burn'
  | 'rewrite'
  | 'vygon_charter'
  | 'yaga_ward'
  | 'fox_ledger';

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
  // «Сказка есть быль» state flags
  act1KolobokOutcome?: 'none' | 'slain' | 'fox' | 'ded';
  act2BrotherOutcome?: 'none' | 'returned' | 'malaja_yaga';
  memoryPaid?: boolean;
  act3Ending?: Act3EndingId;
  doughVatFound?: boolean;
  doughExtorted?: boolean;
  foxBoonTaken?: boolean;
}

const INK_SOURCE = `
EXTERNAL notebook_add(id, title, body, truth)
EXTERNAL rightness(delta)
EXTERNAL pick_rumor()
EXTERNAL mark_checked(id)
EXTERNAL set_arc(arcId, status, fragRu, fragEn)
EXTERNAL add_echo(choice, tag)
EXTERNAL shift_faction(factionId, delta)
EXTERNAL record_flashback(slot)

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
VAR day_phase = "dawn"
VAR rightness_val = 20
VAR memory_paid = false
VAR act1_done = false
VAR act2_hook = false
VAR brother_saved = false
VAR know_collab = false
VAR rumor_left = true
VAR dough_found = false
VAR dough_extorted = false
VAR kolobok_ded_alive = false
VAR kolobok_outcome = "none"
VAR barrow_duel_stage = 0
VAR chosen_ending = "none"
VAR forge_requested = false
VAR deck = "slavic"
VAR day_count = 1
VAR faction_vygon = 0
VAR faction_fox = 0
VAR faction_yaga = 0
VAR dominant_faction = "none"
VAR flashback_shrine_done = false
VAR flashback_barrow_done = false
VAR yaga_witness_done = false
VAR barrow_witness_done = false
VAR fox_boon_taken = false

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
  ~ shift_faction("vygon", 8)
  ~ notebook_add("note_zoryana_herbs", "Травы от Зоряны", "Зоряна предупредила о метке Нави и дала болотных трав для масел.", "verified")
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
{
  - act2_hook and not memory_paid:
    ZOR_GREET_ACT2_HOOK
  - day_phase == "night":
    ZOR_NIGHT_URGENT
  - else:
    ZORYANA_ALLY_LINE
}
{
  - memory_paid:
    ZOR_MEMORY_HOLLOW_GREET
}
* [CHOICE_ZORYANA_BREW]
  ~ reward_herbs = 1
  ZORYANA_GIVES_HERB
  -> END
* {not memory_paid} [ZOR_ACT2_PAY_MEMORY]
  ~ memory_paid = true
  ~ act2_hook = true
  ~ shift_faction("yaga", 15)
  ~ record_flashback("pawned_memory")
  ~ notebook_add("note_yaga_path", "Тропа к избушке Яги", "Зоряна записала твою детскую память в обмен на путь к Хозяйке Порога в бору.", "verified")
  ~ set_arc("geese", "ripening", "Отдана память за тропу к избушке на курьих ножках.", "Traded a memory for the path to Yaga's hut.")
  ~ rightness(5)
  ZOR_ACT2_MEMORY_PAID
  -> END
* [ZOR_ACT2_ASK_BROTHER]
  ~ know_collab = true
  ZOR_ACT2_BROTHER_INFO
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
{
  - day_phase == "night":
    ZOR_POST_NIGHT_DOLL
}
{
  - memory_paid:
    ZOR_MEMORY_HOLLOW_GREET
}
* [CHOICE_ZORYANA_BREW]
  ~ reward_herbs = 1
  ZORYANA_GIVES_HERB
  -> END
* {not memory_paid and helped_zoryana} [ZOR_ACT2_PAY_MEMORY]
  ~ memory_paid = true
  ~ act2_hook = true
  ~ shift_faction("yaga", 15)
  ~ record_flashback("pawned_memory")
  ~ set_arc("geese", "ripening", "Путь к избушке на курьих ножках открыт.", "Path to the fowl-legged hut opened.")
  ~ rightness(5)
  ZOR_ACT2_MEMORY_PAID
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
{
  - day_phase == "night":
    MIR_GREET_NIGHT
  - day_phase == "dusk":
    MIR_GREET_DUSK
}
* [CHOICE_MIROSLAV_ACCEPT]
  ~ stage = "shrine"
  ~ shift_faction("vygon", 10)
  ~ set_arc("kolobok", "ripening", "Мирослав направил за околицу, скрывая историю о квашне.", "Miroslav sent you north, hiding the dough trough secret.")
  MIROSLAV_SENDS_NORTH
  -> END
* [CHOICE_MIROSLAV_HAGGLE]
  ~ reward_silver = 40
  ~ stage = "shrine"
  ~ shift_faction("fox_law", 6)
  MIROSLAV_PAYS_ADVANCE
  -> END
* {dough_found} [MIR_CHOICE_DOUGH]
  ~ notebook_add("note_yarin_blood", "Тесто и кровь Ярина", "Мирослав замесил обережный колобок на крови старика Ярина, и колоб ушёл на выгон.", "verified")
  ~ rightness(6)
  ~ shift_faction("vygon", 8)
  MIR_DOUGH_CONFESS
  -> END
* {dough_found and not dough_extorted} [MIR_CHOICE_DOUGH_SILENCE]
  ~ dough_extorted = true
  ~ reward_silver = 35
  ~ rightness(-11)
  ~ shift_faction("vygon", -12)
  ~ shift_faction("fox_law", 10)
  ~ notebook_add("note_yarin_hush", "Молчание о квашне", "Ты взял серебро у Мирослава, оставив историю с кровавым тестом в тени.", "halftruth")
  MIR_DOUGH_SILENCE_RES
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
  ~ shift_faction("fox_law", 10)
  MIROSLAV_BARGAIN
  -> END
* [CHOICE_BURN_PACT]
  ~ stage = "boss"
  ~ shift_faction("vygon", 10)
  MIROSLAV_CURSED
  -> END
* {dough_found} [MIR_CHOICE_DOUGH]
  ~ notebook_add("note_yarin_blood", "Тесто и кровь Ярина", "Мирослав замесил обережный колобок на крови старика Ярина, и колоб ушёл на выгон.", "verified")
  ~ rightness(6)
  ~ shift_faction("vygon", 8)
  MIR_DOUGH_CONFESS
  -> END
* {dough_found and not dough_extorted} [MIR_CHOICE_DOUGH_SILENCE]
  ~ dough_extorted = true
  ~ reward_silver = 35
  ~ rightness(-11)
  ~ shift_faction("vygon", -12)
  ~ shift_faction("fox_law", 10)
  ~ notebook_add("note_yarin_hush", "Молчание о квашне", "Ты взял серебро у Мирослава, оставив историю с кровавым тестом в тени.", "halftruth")
  MIR_DOUGH_SILENCE_RES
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
{
  - faction_vygon >= 20:
    MIR_FACTION_VYGON_PRAISE
}
+ {trophies > 0} [CHOICE_TURN_IN_TROPHY]
  ~ consume_trophy = true
  ~ reward_silver = 45
  ~ reward_herbs = 1
  ~ shift_faction("vygon", 8)
  MIROSLAV_TROPHY_PAID
  -> END
+ [CHOICE_LEAVE]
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
{
  - deck == "norse":
    DECK_SHRINE_NORSE
  - deck == "finnish":
    DECK_SHRINE_FINNISH
  - deck == "turkic":
    DECK_SHRINE_TURKIC
}
* [CHOICE_SPIRIT_ALLY]
  ~ reward_herbs = 1
  ~ rightness(6)
  ~ shift_faction("vygon", 12)
  ~ shift_faction("yaga", 10)
  ~ flashback_shrine_done = true
  ~ record_flashback("shrine_vision")
  SHRINE_SPIRIT_ALLIED
  -> shrine_flashback_text
* [CHOICE_SPIRIT_BANISH]
  ~ reward_silver = 55
  ~ rightness(-6)
  ~ shift_faction("fox_law", 10)
  ~ shift_faction("yaga", -8)
  ~ flashback_shrine_done = true
  ~ record_flashback("shrine_vision")
  SHRINE_SPIRIT_BANISHED
  -> shrine_flashback_text
* {spirit_pact != "none" and not flashback_shrine_done} [SHRINE_CHOICE_FLASHBACK]
  ~ flashback_shrine_done = true
  ~ record_flashback("shrine_vision")
  -> shrine_flashback_text
* [CHOICE_LEAVE]
  -> END

=== shrine_flashback_text ===
{
  - motivation == "find_sister":
    SHRINE_FLASHBACK_FIND_SISTER
  - motivation == "pay_debt":
    SHRINE_FLASHBACK_PAY_DEBT
  - else:
    SHRINE_FLASHBACK_BREAK_CURSE
}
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
  ~ rightness(8)
  ~ shift_faction("yaga", 14)
  LESHY_TRUCE_SEALED
  -> END
+ [CHOICE_LESHY_FIGHT]
  ~ parley_hostile = true
  ~ stage = "boss"
  ~ shift_faction("vygon", 8)
  LESHY_ANGERED
  -> END
+ [CHOICE_LEAVE]
  -> END

=== wanderer ===
{
  - rightness_val < 20:
    WAN_REFUSE_MEAT
    -> END
  - not rumor_left:
    WAN_NO_MORE
  - rightness_val >= 60:
    WAN_GREET_KNOWN
  - else:
    WAN_GREET_STRANGER
}
{
  - deck == "norse":
    DECK_WANDERER_NORSE
  - deck == "finnish":
    DECK_WANDERER_FINNISH
  - deck == "turkic":
    DECK_WANDERER_TURKIC
}
+ {rumor_left} [WAN_CHOICE_RUMOR]
  ~ pick_rumor()
  WAN_RUMOR_GIVEN
  -> END
+ [WAN_CHOICE_BOARD]
  WAN_BOARD_INFO
  -> END
+ [CHOICE_LEAVE]
  -> END

=== doroga ===
{
  - day_phase == "dusk" or day_phase == "night":
    DOR_GREET_DUSK
  - else:
    DOR_GREET_DAY
}
{
  - faction_vygon >= 20 or faction_fox >= 20:
    DOR_FACTION_DISCOUNT
}
+ [DOR_CHOICE_FORGE]
  ~ forge_requested = true
  -> END
* [DOR_CHOICE_RUMOR]
  ~ notebook_add("note_doroga_pines", "Гнутые ели бора", "Кузнец Дорога заметил, что сухие ели в глуши гнутся в сторону Дна Кургана.", "verified")
  ~ rightness(3)
  ~ shift_faction("vygon", 8)
  DOR_RUMOR_REPLY
  -> END
+ [CHOICE_LEAVE]
  -> END

=== well_children ===
{
  - day_phase == "dusk" or day_phase == "night":
    KID_GREET_DUSK
  - else:
    KID_GREET_DAY
}
* [KID_CHOICE_LISTEN]
  ~ notebook_add("note_well_sighting", "Вести у колодца", "Дети видели катящийся колобок у сарая и белую перину, улетевшую за плотину.", "verified")
  ~ set_arc("kolobok", "ripening", "Дети слышали песню Колобка по дороге к дальним стогам.", "Children heard Kolobok singing toward the pasture haystacks.")
  ~ rightness(4)
  ~ shift_faction("vygon", 10)
  KID_THANKS
  -> END
* [CHOICE_LEAVE]
  -> END

=== kolobok ===
KOL_GREET
{
  - deck == "norse":
    DECK_KOLOBOK_NORSE
  - deck == "finnish":
    DECK_KOLOBOK_FINNISH
  - deck == "turkic":
    DECK_KOLOBOK_TURKIC
}
* [KOL_CHOICE_DED]
  ~ set_arc("kolobok", "resolved", "Колобок остался сторожить выгон старым Дедом.", "Kolobok stayed to guard the pasture as Grandfather Ward.")
  ~ add_echo("kolobok_ded", "kolobok_ded")
  ~ rightness(10)
  ~ shift_faction("vygon", 25)
  ~ shift_faction("fox_law", -10)
  ~ chosen_ending = "ded"
  KOL_RES_DED
  -> END
* [KOL_CHOICE_FOX]
  ~ set_arc("kolobok", "resolved", "Колобок отдан по закону Лисе на перекрёстке.", "Kolobok delivered to Fox-Law at the crossroads.")
  ~ add_echo("kolobok_fox", "fox_debt")
  ~ rightness(-4)
  ~ shift_faction("fox_law", 25)
  ~ shift_faction("vygon", -8)
  ~ chosen_ending = "fox"
  KOL_RES_FOX
  -> END
* [KOL_CHOICE_SLAY]
  ~ set_arc("kolobok", "broken", "Кровавое тесто рассечено мечом — страж исчез.", "Blood-dough cleaved — the ward is gone.")
  ~ rightness(-6)
  ~ shift_faction("vygon", -15)
  ~ shift_faction("yaga", -10)
  ~ chosen_ending = "slain"
  KOL_RES_SLAY
  -> END
* [CHOICE_LEAVE]
  -> END

=== fox_law ===
{
  - kolobok_outcome == "ded" or kolobok_outcome == "slain":
    FOX_GREET_DEBT
  - else:
    FOX_GREET
}
* {kolobok_outcome == "ded" or kolobok_outcome == "slain"} {silver_coins >= 25} [FOX_CHOICE_PAY_TOLL]
  ~ cost_silver = 25
  ~ rightness(4)
  ~ shift_faction("fox_law", 14)
  ~ set_arc("kolobok", "resolved", "Лиса приняла дорожный залог за нарушенный сказ.", "Fox-Law collected the crossroads toll for the altered tale.")
  FOX_TOLL_PAID
  -> END
* [FOX_CHOICE_BRIBE]
  ~ mark_checked("rumor_fox_bribe")
  ~ rightness(4)
  ~ shift_faction("fox_law", -6)
  FOX_BRIBE_RES
  -> END
* {dominant_faction == "fox_law" and not fox_boon_taken} [FOX_CHOICE_CHARTER_BOON]
  ~ fox_boon_taken = true
  ~ reward_silver = 20
  FOX_CHARTER_BOON_RES
  -> END
* [CHOICE_LEAVE]
  -> END

=== yaga ===
{
  - not shrine_examined:
    YAGA_GREET_UNWORTHY
    -> END
  - else:
    YAGA_GREET_WORTHY
}
{
  - deck == "norse":
    DECK_YAGA_NORSE
  - deck == "finnish":
    DECK_YAGA_FINNISH
  - deck == "turkic":
    DECK_YAGA_TURKIC
}
* [YAGA_CHOICE_RETURN]
  ~ set_arc("geese", "resolved", "Брат Зоряны возвращён с порога Яги под защиту Знака.", "Zoryana's brother returned from Yaga's threshold under your Sign.")
  ~ add_echo("yaga_return", "yaga_gift")
  ~ rightness(9)
  ~ shift_faction("vygon", 12)
  ~ shift_faction("yaga", 6)
  ~ chosen_ending = "returned"
  YAGA_RES_RETURN
  -> END
* [YAGA_CHOICE_STAY]
  ~ set_arc("geese", "resolved", "Дитя осталось у порога учиться на Малую Ягу.", "The child remained at the threshold to learn as Little Yaga.")
  ~ add_echo("yaga_stay", "malaja_yaga")
  ~ rightness(5)
  ~ shift_faction("yaga", 22)
  ~ chosen_ending = "malaja_yaga"
  YAGA_RES_STAY
  -> END
* {memory_paid and not yaga_witness_done} [YAGA_CHOICE_MEMORY_WITNESS]
  ~ yaga_witness_done = true
  ~ shift_faction("yaga", 15)
  ~ record_flashback("yaga_witness")
  ~ rightness(6)
  YAGA_MEMORY_ECHO
  -> END
* [CHOICE_LEAVE]
  -> END

=== barrow_bottom ===
{
  - barrow_duel_stage < 3:
    BAR_GREET_SEALED
  - else:
    BAR_GREET
}
+ [BAR_CHOICE_FINISH]
  ~ set_arc("own_story", "resolved", "История дописана Знаками у Дна Кургана.", "Your own tale was finished with Signs at The Barrow Bottom.")
  ~ add_echo("barrow_finish", "barrow_procession")
  ~ rightness(12)
  ~ chosen_ending = "finish"
  BAR_END_FINISH
  -> END
+ [BAR_CHOICE_BURN]
  ~ set_arc("own_story", "resolved", "Книга сожжена синим пламенем — путь открыт в бесконечную охоту.", "Tale burned in blue flame — the road opens to endless hunting.")
  ~ stage = "endless"
  ~ rightness(4)
  ~ chosen_ending = "burn"
  BAR_END_BURN
  -> END
+ {kolobok_ded_alive} [BAR_CHOICE_REWRITE]
  ~ set_arc("own_story", "resolved", "Печь переписана на живого Колобка-Деда.", "The stove was rewritten onto living Grandfather Kolobok.")
  ~ add_echo("barrow_rewrite", "kolobok_ded")
  ~ rightness(15)
  ~ chosen_ending = "rewrite"
  BAR_END_REWRITE
  -> END
+ {dominant_faction == "vygon"} [BAR_CHOICE_VYGON_CHARTER]
  ~ set_arc("own_story", "resolved", "Печать Круга Выгони закрыла печь ради мира дворов.", "Vygon Circle's charter sealed the stove for the peace of the hearths.")
  ~ add_echo("barrow_vygon", "vygon_watch")
  ~ rightness(12)
  ~ chosen_ending = "vygon_charter"
  BAR_END_VYGON_CHARTER
  -> END
+ {dominant_faction == "yaga"} [BAR_CHOICE_YAGA_WARD]
  ~ set_arc("own_story", "resolved", "Печь пришита к Порогу Яги как тёплый заслон от Нави.", "The stove was bound to Yaga's Threshold as a warm Nav barrier.")
  ~ add_echo("barrow_yaga", "yaga_hearth_aura")
  ~ rightness(12)
  ~ chosen_ending = "yaga_ward"
  BAR_END_YAGA_WARD
  -> END
+ {dominant_faction == "fox_law"} [BAR_CHOICE_FOX_LEDGER]
  ~ set_arc("own_story", "resolved", "Древний долг переведён в медную книгу Лисы-Закона.", "The ancient debt was squared inside Fox-Law's brass ledger.")
  ~ add_echo("barrow_fox", "fox_toll_post")
  ~ rightness(8)
  ~ chosen_ending = "fox_ledger"
  BAR_END_FOX_LEDGER
  -> END
* {barrow_duel_stage >= 3 and not flashback_barrow_done} [BAR_CHOICE_PAST_VISION]
  ~ flashback_barrow_done = true
  ~ record_flashback("barrow_vision")
  ~ rightness(5)
  BAR_PAST_VISION_RES
  -> END
* {memory_paid and not barrow_witness_done} [BAR_CHOICE_MEMORY_WITNESS]
  ~ barrow_witness_done = true
  ~ record_flashback("barrow_memory")
  ~ rightness(7)
  BAR_MEMORY_WITNESS
  -> END
+ [CHOICE_LEAVE]
  -> END
`;

export interface DialogueResolutionResult {
  next: ActiveDialogue | null;
  rewardSilver: number;
  rewardHerbs: number;
  consumeTrophy: boolean;
  stageChanged: boolean;
  spiritPactChoice?: 'allied' | 'banished';
  costSilver: number;
  truceSealed: boolean;
  parleyHostile: boolean;
  notebookChanged: boolean;
  forgeRequested: boolean;
  chosenOutcome: string;
  emittedEchoes: EchoEvent[];
}

export class ContractNarrativeEngine {
  private compiledStory: ReturnType<Compiler['Compile']> | null = null;
  private boundNotebook: Notebook | null = null;
  private boundSeed = 74129;
  private boundDay = 1;
  private boundDeck: FolkloreDeckId = 'slavic';
  private notebookMutatedThisStep = false;
  private echoesThisStep: EchoEvent[] = [];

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
    act1KolobokOutcome: 'none',
    act2BrotherOutcome: 'none',
    memoryPaid: false,
    act3Ending: 'none',
    doughVatFound: false,
    foxBoonTaken: false,
  };

  constructor(motivation: PlayerMotivationId = 'break_curse') {
    this.progress.motivation = motivation;
  }

  attachNotebook(
    notebook: Notebook,
    masterSeed = 74129,
    currentDay = 1,
    deck: FolkloreDeckId = 'slavic',
  ): void {
    this.boundNotebook = notebook;
    this.boundSeed = masterSeed;
    this.boundDay = currentDay;
    this.boundDeck = deck;
  }

  private getStory() {
    if (!this.compiledStory) {
      const story = new Compiler(INK_SOURCE).Compile();
      story.BindExternalFunction(
        'notebook_add',
        (id: string, title: string, body: string, truthRaw: string) => {
          if (!this.boundNotebook) return;
          const truth: Truth =
            truthRaw === 'verified' || truthRaw === 'false' ? truthRaw : 'halftruth';
          const res = notebookAdd(
            this.boundNotebook,
            {
              id,
              title,
              kind: 'tale',
              body,
              truth,
              truthChecked: false,
              rightnessDelta: 3,
            },
            this.boundDay,
          );
          if (res.added) this.notebookMutatedThisStep = true;
        },
        false,
      );
      story.BindExternalFunction(
        'rightness',
        (delta: number) => {
          if (!this.boundNotebook) return;
          applyRightness(this.boundNotebook, Number(delta) || 0);
        },
        false,
      );
      story.BindExternalFunction(
        'pick_rumor',
        () => {
          if (!this.boundNotebook) return;
          const picked = pickRumor(this.boundNotebook, this.boundSeed, this.boundDay, this.boundDeck);
          if (picked) this.notebookMutatedThisStep = true;
        },
        false,
      );
      story.BindExternalFunction(
        'mark_checked',
        (id: string) => {
          if (!this.boundNotebook) return;
          const ok = this.boundNotebook.entries.find((e) => e.id === id);
          if (ok) {
            ok.truthChecked = true;
            this.notebookMutatedThisStep = true;
          }
        },
        false,
      );
      story.BindExternalFunction(
        'set_arc',
        (arcId: string, status: string, fragRu: string, fragEn: string) => {
          if (!this.boundNotebook) return;
          if (arcId === 'kolobok' || arcId === 'geese' || arcId === 'own_story') {
            const st =
              status === 'ripening' || status === 'resolved' || status === 'broken'
                ? status
                : 'seeded';
            arcSet(this.boundNotebook, arcId, st, fragRu, fragEn);
            this.notebookMutatedThisStep = true;
          }
        },
        false,
      );
      story.BindExternalFunction(
        'add_echo',
        (choice: string, tag: string) => {
          const validTag: EchoEvent['sceneTag'] =
            tag === 'kolobok_ded' ||
            tag === 'fox_debt' ||
            tag === 'yaga_gift' ||
            tag === 'malaja_yaga' ||
            tag === 'barrow_procession' ||
            tag === 'vygon_watch' ||
            tag === 'fox_toll_post' ||
            tag === 'yaga_hearth_aura' ||
            tag === 'barrow_dawn_lanterns'
              ? tag
              : 'barrow_procession';
          this.echoesThisStep.push(createEchoEvent(choice, validTag, 1.25));
        },
        false,
      );
      story.BindExternalFunction(
        'shift_faction',
        (factionId: string, delta: number) => {
          if (!this.boundNotebook) return;
          if (factionId === 'vygon' || factionId === 'fox_law' || factionId === 'yaga') {
            shiftFaction(this.boundNotebook, factionId as FactionId, Number(delta) || 0);
            this.notebookMutatedThisStep = true;
          }
        },
        false,
      );
      story.BindExternalFunction(
        'record_flashback',
        (slotRaw: string) => {
          if (!this.boundNotebook) return;
          const slot =
            slotRaw === 'pawned_memory' ||
            slotRaw === 'shrine_vision' ||
            slotRaw === 'yaga_witness' ||
            slotRaw === 'barrow_vision' ||
            slotRaw === 'barrow_memory' ||
            slotRaw === 'relic_vision'
              ? slotRaw
              : 'shrine_vision';
          const copy = getMotivationFlashback(this.progress.motivation, slot);
          const added = recordFlashback(
            this.boundNotebook,
            copy.id,
            copy.titleRu,
            copy.titleEn,
            copy.bodyRu,
            copy.bodyEn,
            this.boundDay,
            slot === 'pawned_memory' || slot === 'yaga_witness' ? 'geese' : 'own_story',
          );
          if (added) this.notebookMutatedThisStep = true;
        },
        false,
      );
      this.compiledStory = story;
    }
    return this.compiledStory;
  }

  setMotivation(motivation: PlayerMotivationId): void {
    this.progress.motivation = motivation;
  }

  private syncVarsToInk(
    trophies = 0,
    extraVars: {
      resonanceStacks?: number;
      silver?: number;
      tod?: TodPhase;
      day?: number;
      barrowDuelStage?: number;
      deck?: FolkloreDeckId;
    } = {},
  ): void {
    if (typeof extraVars.day === 'number') {
      this.boundDay = extraVars.day;
    }
    if (extraVars.deck) {
      this.boundDeck = extraVars.deck;
    }
    const story = this.getStory();
    story.variablesState['motivation'] = this.progress.motivation;
    story.variablesState['stage'] = this.progress.stage;
    story.variablesState['helped_zoryana'] = this.progress.zoryanaHelped;
    story.variablesState['shrine_examined'] = this.progress.shrineExamined;
    story.variablesState['spirit_pact'] = this.progress.spiritPact;
    story.variablesState['leshy_slain'] = this.progress.leshySlain;
    story.variablesState['trophies'] = Math.max(0, Math.floor(trophies));
    story.variablesState['reward_silver'] = 0;
    story.variablesState['reward_herbs'] = 0;
    story.variablesState['consume_trophy'] = false;
    story.variablesState['resonance_stacks'] = Math.max(0, Math.floor(extraVars.resonanceStacks ?? 0));
    story.variablesState['silver_coins'] = Math.max(0, Math.floor(extraVars.silver ?? 0));
    story.variablesState['truce_sealed'] = false;
    story.variablesState['parley_hostile'] = false;
    story.variablesState['cost_silver'] = 0;

    story.variablesState['day_phase'] = extraVars.tod ?? 'dawn';
    story.variablesState['rightness_val'] = this.boundNotebook ? this.boundNotebook.rightness : 20;
    story.variablesState['memory_paid'] = Boolean(this.progress.memoryPaid);
    story.variablesState['act1_done'] = Boolean(
      this.progress.act1KolobokOutcome && this.progress.act1KolobokOutcome !== 'none',
    );
    story.variablesState['act2_hook'] = Boolean(this.progress.zoryanaHelped);
    story.variablesState['brother_saved'] = Boolean(
      this.progress.act2BrotherOutcome && this.progress.act2BrotherOutcome !== 'none',
    );
    const maxRumorCap =
      this.boundDeck === 'slavic' ? RUMOR_POOL.length : RUMOR_POOL.length + DECK_RUMOR_POOL.length / 3;
    story.variablesState['rumor_left'] = this.boundNotebook
      ? this.boundNotebook.rumorsSeen.length < maxRumorCap &&
        getRemainingRumorCount(this.boundNotebook, this.boundDeck) > 0
      : true;
    story.variablesState['dough_found'] = Boolean(this.progress.doughVatFound);
    story.variablesState['dough_extorted'] = Boolean(this.progress.doughExtorted);
    story.variablesState['kolobok_ded_alive'] = this.progress.act1KolobokOutcome === 'ded';
    story.variablesState['kolobok_outcome'] = this.progress.act1KolobokOutcome ?? 'none';
    story.variablesState['barrow_duel_stage'] = Math.max(0, Math.floor(extraVars.barrowDuelStage ?? 0));
    story.variablesState['chosen_ending'] = 'none';
    story.variablesState['forge_requested'] = false;

    story.variablesState['deck'] = this.boundDeck;
    story.variablesState['day_count'] = Math.max(1, Math.floor(this.boundDay));
    story.variablesState['faction_vygon'] = this.boundNotebook?.factions?.vygon ?? 0;
    story.variablesState['faction_fox'] = this.boundNotebook?.factions?.fox_law ?? 0;
    story.variablesState['faction_yaga'] = this.boundNotebook?.factions?.yaga ?? 0;
    story.variablesState['dominant_faction'] =
      (this.boundNotebook ? getDominantFaction(this.boundNotebook) : null) ?? 'none';
    const seenFb = this.boundNotebook?.flashbacksSeen ?? [];
    story.variablesState['flashback_shrine_done'] = seenFb.includes('shrine_vision');
    story.variablesState['flashback_barrow_done'] = seenFb.includes('barrow_vision');
    story.variablesState['yaga_witness_done'] = seenFb.includes('yaga_witness');
    story.variablesState['barrow_witness_done'] = seenFb.includes('barrow_memory');
    story.variablesState['fox_boon_taken'] = Boolean(this.progress.foxBoonTaken);
  }

  startNpcDialogue(
    npcId: DialogueNpcId,
    lang: LanguageCode,
    trophies = 0,
    extraVars?: {
      resonanceStacks?: number;
      silver?: number;
      tod?: TodPhase;
      day?: number;
      barrowDuelStage?: number;
      deck?: FolkloreDeckId;
    },
  ): ActiveDialogue {
    this.notebookMutatedThisStep = false;
    this.echoesThisStep = [];
    const story = this.getStory();
    this.syncVarsToInk(trophies, extraVars);
    const knot = npcId === 'shrine' ? 'shrine_spirit' : npcId === 'leshy' ? 'leshy_parley' : npcId;
    story.ChoosePathString(knot);
    return this.advanceInk(npcId, lang);
  }

  chooseOption(
    npcId: DialogueNpcId,
    choiceIdx: number,
    lang: LanguageCode,
  ): DialogueResolutionResult {
    this.notebookMutatedThisStep = false;
    this.echoesThisStep = [];
    const story = this.getStory();
    story.ChooseChoiceIndex(choiceIdx);
    const prevStage = this.progress.stage;
    const next = this.advanceInk(npcId, lang);

    const rewardSilver = Number(story.variablesState['reward_silver'] ?? 0);
    const rewardHerbs = Number(story.variablesState['reward_herbs'] ?? 0);
    const consumeTrophy = Boolean(story.variablesState['consume_trophy']);
    const costSilver = Number(story.variablesState['cost_silver'] ?? 0);
    const truceSealed = Boolean(story.variablesState['truce_sealed']);
    const parleyHostile = Boolean(story.variablesState['parley_hostile']);
    const nextStage = String(story.variablesState['stage'] ?? prevStage) as ContractProgress['stage'];
    const helped = Boolean(story.variablesState['helped_zoryana']);
    const memoryPaid = Boolean(story.variablesState['memory_paid']);
    const doughExtorted = Boolean(story.variablesState['dough_extorted']);
    const foxBoonTaken = Boolean(story.variablesState['fox_boon_taken']);
    const chosenOutcome = String(story.variablesState['chosen_ending'] ?? 'none');
    const forgeRequested = Boolean(story.variablesState['forge_requested']);

    this.progress.zoryanaHelped = helped;
    this.progress.memoryPaid = memoryPaid;
    this.progress.doughExtorted = doughExtorted;
    this.progress.foxBoonTaken = foxBoonTaken;
    if (nextStage === 'shrine' || nextStage === 'boss' || nextStage === 'endless') {
      this.progress.stage = nextStage;
    }

    if (truceSealed) {
      this.progress.leshyPacified = true;
      this.progress.leshySlain = true;
    }

    if (npcId === 'kolobok' && (chosenOutcome === 'slain' || chosenOutcome === 'fox' || chosenOutcome === 'ded')) {
      this.progress.act1KolobokOutcome = chosenOutcome;
    }
    if (npcId === 'yaga' && (chosenOutcome === 'returned' || chosenOutcome === 'malaja_yaga')) {
      this.progress.act2BrotherOutcome = chosenOutcome;
    }
    if (
      npcId === 'barrow_bottom' &&
      (chosenOutcome === 'finish' ||
        chosenOutcome === 'burn' ||
        chosenOutcome === 'rewrite' ||
        chosenOutcome === 'vygon_charter' ||
        chosenOutcome === 'yaga_ward' ||
        chosenOutcome === 'fox_ledger')
    ) {
      this.progress.act3Ending = chosenOutcome;
      this.progress.barrowCleared = true;
    }

    let spiritPactChoice: 'allied' | 'banished' | undefined;
    if (npcId === 'shrine') {
      if (choiceIdx === 0 && this.progress.spiritPact === 'none') {
        this.progress.spiritPact = 'allied';
        spiritPactChoice = 'allied';
      } else if (choiceIdx === 1 && this.progress.spiritPact === 'none') {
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
      notebookChanged: this.notebookMutatedThisStep,
      forgeRequested,
      chosenOutcome,
      emittedEchoes: [...this.echoesThisStep],
    };
  }

  private translateAnyKey(raw: string, lang: LanguageCode): string {
    const ext = translateExtendedDialogue(raw, lang, this.boundDeck);
    if (ext !== null) return ext;
    return translateDialogueKey(raw, lang);
  }

  private resolveSpeaker(npcId: DialogueNpcId, lang: LanguageCode): string {
    const deckSpeaker = getDeckLocalizedSpeaker(npcId, this.boundDeck, lang);
    if (deckSpeaker) return deckSpeaker;
    if (npcId === 'zoryana' || npcId === 'miroslav' || npcId === 'shrine' || npcId === 'leshy') {
      return getLocalizedSpeaker(npcId, lang);
    }
    const entry = EXTENDED_SPEAKERS[npcId];
    return lang === 'ru' || lang === 'uk' ? entry.ru : entry.en;
  }

  private advanceInk(npcId: DialogueNpcId, lang: LanguageCode): ActiveDialogue {
    const story = this.getStory();
    const lines: string[] = [];
    while (story.canContinue) {
      const text = story.Continue();
      if (text && text.trim().length > 0) {
        lines.push(this.translateAnyKey(text, lang));
      }
    }
    const choices: DialogueChoice[] = story.currentChoices.map((c: { index: number; text: string }) => ({
      index: c.index,
      text: this.translateAnyKey(c.text, lang),
    }));
    const speaker = this.resolveSpeaker(npcId, lang);
    return {
      npcId,
      speaker,
      line: lines.join(' '),
      choices,
    };
  }
}
