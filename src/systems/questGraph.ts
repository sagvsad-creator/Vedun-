import type { LanguageCode } from '../core/i18n';
import type { PlayerMotivationId } from '../core/events';
import { getLocalizedQuestNode } from '../core/narrativeI18n';
import type { ContractProgress } from './contracts';

export type QuestNodeId =
  | 'awakening_oath'
  | 'village_rumors'
  | 'zbruch_braziers'
  | 'shrine_reckoning'
  | 'shatter_totems'
  | 'leshy_stand'
  | 'flooded_barrow';

export interface QuestNodeSnapshot {
  id: QuestNodeId;
  completed: boolean;
  active: boolean;
  title: string;
  description: string;
}

export interface QuestGraphSnapshot {
  activeNodeId: QuestNodeId;
  activeTitle: string;
  activeDescription: string;
  completedCount: number;
  totalCount: number;
  nodes: QuestNodeSnapshot[];
}

export interface QuestGraphInputs {
  motivation: PlayerMotivationId;
  contract: ContractProgress;
  braziersLit: number;
  braziersTotal: number;
  totemsPurged: number;
  totemsTotal: number;
  loreFound: number;
}

export function evaluateQuestGraph(inputs: QuestGraphInputs, lang: LanguageCode): QuestGraphSnapshot {
  const { motivation, contract, braziersLit, braziersTotal, totemsPurged, totemsTotal } = inputs;

  const doneMap: Record<QuestNodeId, boolean> = {
    awakening_oath: contract.stage !== 'intro' || contract.zoryanaHelped || contract.shrineExamined || braziersLit > 0,
    village_rumors: contract.shrineExamined || contract.stage === 'boss' || contract.stage === 'endless',
    zbruch_braziers: braziersLit >= braziersTotal,
    shrine_reckoning: contract.shrineExamined && contract.spiritPact !== 'none',
    shatter_totems: totemsPurged >= totemsTotal,
    leshy_stand: contract.leshySlain || Boolean(contract.leshyPacified),
    flooded_barrow: Boolean(contract.barrowCleared),
  };

  let activeNodeId: QuestNodeId = 'awakening_oath';
  if (doneMap.leshy_stand || contract.stage === 'endless') {
    activeNodeId = 'flooded_barrow';
  } else if (doneMap.shatter_totems && doneMap.shrine_reckoning) {
    activeNodeId = 'leshy_stand';
  } else if (doneMap.shrine_reckoning) {
    activeNodeId = 'shatter_totems';
  } else if (doneMap.village_rumors) {
    activeNodeId = !doneMap.zbruch_braziers && braziersLit > 0 ? 'zbruch_braziers' : 'shrine_reckoning';
  } else if (doneMap.awakening_oath) {
    activeNodeId = !doneMap.zbruch_braziers && braziersLit > 0 ? 'zbruch_braziers' : 'village_rumors';
  }

  const order: QuestNodeId[] = [
    'awakening_oath',
    'village_rumors',
    'zbruch_braziers',
    'shrine_reckoning',
    'shatter_totems',
    'leshy_stand',
    'flooded_barrow',
  ];

  const nodes: QuestNodeSnapshot[] = order.map((id) => {
    const loc = getLocalizedQuestNode(id, motivation, lang);
    return {
      id,
      completed: doneMap[id],
      active: id === activeNodeId,
      title: loc.title,
      description: loc.description,
    };
  });

  const activeNode = nodes.find((n) => n.id === activeNodeId) ?? nodes[0];
  const completedCount = nodes.filter((n) => n.completed).length;

  return {
    activeNodeId,
    activeTitle: activeNode.title,
    activeDescription: activeNode.description,
    completedCount,
    totalCount: nodes.length,
    nodes,
  };
}
