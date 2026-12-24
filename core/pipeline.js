/* ============================================================
 * 官渡切片 · core/pipeline.js
 * 时间流水线（工单一 三）：每旬依次执行 8 个阶段。
 *   0 天时（本期留空）
 *   1 军令与情报送达（R1）        → T3
 *   2 各方提交意图（R2–R4 下达/生效）→ T4
 *   3 行军                        → T3
 *   4 运粮与消耗（R5）             → T3
 *   5 战斗（R6、R7、烧粮）         → T4
 *   6 事件链结算                   → T3/T4
 *   7 记忆与情报更新（R8）         → T4
 * T2 只搭骨架：按 rules.time.pipeline 的顺序逐段调用外部传入的 hooks，
 * 每段一个钩子，缺省跳过（记入报表 ran=false）。数值规则一律不在这里写。
 * ============================================================ */
import { EVENT_TYPES } from './constants.js';
import { CoreError } from './errors.js';
import { appendEvent } from './events.js';
import { deepClone } from './state.js';

/** 与 rules.time.pipeline 一一对应的阶段 key（下标相同）。 */
export const PIPELINE_STAGE_KEYS = ['weather', 'deliver', 'intentions', 'march', 'supply', 'battle', 'resolve', 'memory'];

/**
 * 跑「当前旬」的 8 段流水线（不改回合号）。每段结束不自动存盘；由 endTurn 统一推进。
 * @param {object} state
 * @param {object} data DATA
 * @param {object} [hooks] { [stageKey]: (ctx) => void }；ctx = { state, data, rules, turn, stage, label, emit, report }
 * @returns {{ turn:number, startedIndex:number, stages:Array, events:Array }}
 */
export function runPipeline(state, data, hooks = {}) {
  const rules = data?.rules;
  if (!rules || !Array.isArray(rules.time?.pipeline)) throw new CoreError('PIPELINE_CONFIG_MISSING', 'rules.time.pipeline 缺失');
  const labels = rules.time.pipeline;
  if (labels.length !== PIPELINE_STAGE_KEYS.length) {
    throw new CoreError('PIPELINE_CONFIG_MISMATCH', `rules.time.pipeline 应有 ${PIPELINE_STAGE_KEYS.length} 段，实际 ${labels.length} 段`);
  }
  const startedIndex = state.eventLog.length;
  const report = { turn: state.turn, startedIndex, stages: [], events: [] };
  const emit = (evInput) => appendEvent(state, evInput, rules);

  for (let i = 0; i < PIPELINE_STAGE_KEYS.length; i++) {
    const key = PIPELINE_STAGE_KEYS[i];
    const label = labels[i];
    const handler = hooks ? hooks[key] : undefined;
    const before = state.eventLog.length;
    if (handler !== undefined && handler !== null) {
      if (typeof handler !== 'function') throw new CoreError('PIPELINE_HOOK_INVALID', `阶段 ${key} 的钩子不是函数（命令行/JSON/函数）`, { stage: key });
      handler({ state, data, rules, turn: state.turn, stage: key, label, emit, report });
    }
    report.stages.push({ key, label, ran: typeof handler === 'function', eventsAdded: state.eventLog.length - before });
  }
  report.events = state.eventLog.slice(startedIndex);
  return report;
}

/**
 * 结束本旬：① 跑当前旬 8 段流水线 → ② 回合号 +1 → ③ 记一条 turn_begin（data.turn = 新回合）。
 * @returns {{ turn:number, nextTurn:number, startedIndex:number, stages:Array, events:Array, turnBeginEvent:object }}
 */
export function endTurn(state, data, hooks = {}) {
  const report = runPipeline(state, data, hooks);
  state.turn += 1;
  const ev = appendEvent(state, { type: EVENT_TYPES.TURN_BEGIN, actors: [], data: { turn: state.turn } }, data.rules);
  report.nextTurn = state.turn;
  report.turnBeginEvent = ev;
  report.events = state.eventLog.slice(report.startedIndex);
  return report;
}

/** 连跑 n 旬（空钩子也能跑：每旬只产生一条 turn_begin）。返回每旬报表数组。 */
export function runTurns(state, data, count, hooks = {}) {
  const reports = [];
  for (let i = 0; i < count; i++) reports.push(endTurn(state, data, hooks));
  return reports;
}

/** 当前旬内已发生的全部事件（拷贝，给界面/演武只读用）。 */
export function turnEvents(state, turn = state.turn) {
  return deepClone(state.eventLog.filter((e) => e.turn === turn));
}
