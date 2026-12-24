/* ============================================================
 * 官渡切片 · core/constants.js
 * 只放「名字与枚举」，不放数值（数值一律在 core/data/rules.config.js，C5）。
 * core/ 内禁止 DOM、网络、系统时间、无序随机（C2）。
 * ============================================================ */

export const SCHEMA_VERSION = 'guandu-1';

/** 人物六维属性 + 忠诚，取值 0–100（整数）。 */
export const CHARACTER_ATTRIBUTES = [
  'loyalty',        // 忠诚
  'ambition',       // 野心
  'pride',          // 骄傲
  'caution',        // 谨慎
  'righteousness',  // 义理
  'command',        // 统率
  'judgement',      // 判断
];

/** 节点类型：城 / 营 / 渡口 / 屯粮点 */
export const NODE_TYPES = ['city', 'camp', 'ford', 'depot'];

/** 军令类型：进攻 / 固守 / 转进 / 赴援 / 撤退 */
export const ORDER_TYPES = ['attack', 'defend', 'move', 'rescue', 'retreat'];

/** R3 五种反应（trueAction / shownAction 的取值） */
export const REACTION_TYPES = ['comply', 'remonstrate', 'half', 'own', 'defect'];

/**
 * 事件类型枚举（Event.type）。
 * T2/T4 写入事件时只能用这里的名字；要新增事件类型，先改这里并在文档登记。
 */
export const EVENT_TYPES = {
  TURN_BEGIN: 'turn_begin',
  ORDER_ISSUED: 'order_issued',            // 下达军令
  ORDER_DELIVERED: 'order_delivered',      // 军令送达（R1）
  ORDER_EXPIRED: 'order_expired',          // 军令过期（R3 own 可用条件之一）
  REACTION_CHOSEN: 'reaction_chosen',      // R4 抽取出反应（含 trueAction / shownAction）
  REMONSTRATE_ADOPTED: 'remonstrate_adopted',   // 进谏被采纳（撤销原令，改为建议行动）
  REMONSTRATE_REJECTED: 'remonstrate_rejected', // 进谏被驳回（loyalty −5）
  MARCH: 'march',                          // 行军
  SUPPLY_CONSUMED: 'supply_consumed',      // 每旬耗粮
  SUPPLY_CUT: 'supply_cut',                // 补给线被断 / 粮队被截（R5）
  STARVED: 'starved',                      // 断粮（R5）
  BATTLE_ROUND: 'battle_round',            // 战斗一轮（R6）
  BATTLE_END: 'battle_end',                // 战斗结束（分出胜负 / 撤退 / 溃散）
  DEPOT_CAPTURED: 'depot_captured',        // attack 攻下 depot（随后触发 depot_burned）
  DEPOT_BURNED: 'depot_burned',            // 屯粮被烧：存粮清零、依赖它的军团 morale −15（R5）
  BLAMED: 'blamed',                        // 归罪（R7）：loyalty −25
  MORALE_COLLAPSE: 'morale_collapse',      // 首次跌破 30（R5 触发事件）
  DEFECT: 'defect',                        // 叛离 / 倒戈（R3）
  ROUT: 'rout',                            // 溃散（morale ≤ 0）
  MEMORY_UPDATED: 'memory_updated',        // 记忆更新
  INTEL_UPDATED: 'intel_updated',          // 情报更新
};

/** 触发 defect 的事件类型（已确认清单，不得私自扩充） */
export const DEFECT_TRIGGERS = ['blamed', 'depot_burned', 'supply_cut', 'morale_collapse'];

/** 情报来源枚举（IntelEntry.source） */
export const INTEL_SOURCES = ['initial', 'scout', 'defector', 'battle', 'memory'];

/** 关系类型（Memory.event 的占位枚举，T4 可按需只用其中几种） */
export const MEMORY_EVENTS = ['blamed', 'rescued', 'rewarded', 'defected', 'battle_lost'];

/** 势力 id（切片固定两家） */
export const FACTIONS = { CAO: 'cao', YUAN: 'yuan' };

/** 玩家（曹操）视角固定 */
export const PLAYER_FACTION = FACTIONS.CAO;
