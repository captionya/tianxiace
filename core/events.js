/* ============================================================
 * 官渡切片 · core/events.js
 * 事件日志：唯一账本（C4）。一切状态变化先经 appendEvent 记一笔。
 * - id：ev_<n>，由 state.counters.event 自增（不用时间戳/随机数）
 * - seq：日志内严格递增（校验器强制）
 * - causeId：指向引发本事件的更早事件；链长（含本事件）≤ rules.time.eventChainMaxDepth
 * ============================================================ */
import { EVENT_TYPES } from './constants.js';
import { CoreError } from './errors.js';
import { deepClone } from './state.js';

const EVENT_TYPE_SET = new Set(Object.values(EVENT_TYPES));
const MEMORY_EVENT_MAX = 8; // 只用于错误提示里的链长上限默认值（真正上限读 rules）

/** 按 id 找事件（日志短，线性查找足够；找不到返回 null）。 */
export function findEvent(state, eventId) {
  if (eventId === null || eventId === undefined) return null;
  const log = state.eventLog;
  for (let i = log.length - 1; i >= 0; i--) if (log[i].id === eventId) return log[i];
  return null;
}

/** 某事件到根的原因链长度（含自身）。causeId 为 null → 0。 */
export function causeDepthOf(state, causeId) {
  let depth = 0;
  let id = causeId;
  const seen = new Set();
  while (id !== null && id !== undefined) {
    if (seen.has(id)) throw new CoreError('EVENT_CAUSE_CYCLE', `事件原因链成环：${[...seen, id].join(' → ')}`);
    seen.add(id);
    const ev = findEvent(state, id);
    if (!ev) throw new CoreError('EVENT_CAUSE_MISSING', `causeId 指向不存在的事件：${id}`);
    depth += 1;
    id = ev.causeId;
  }
  return depth;
}

/**
 * 追加一条事件（会改 state：eventLog、counters.event）。
 * @param {object} state
 * @param {{type:string, actors?:string[], data?:object, causeId?:string|null}} input
 * @param {object} rules data.rules（读 time.eventChainMaxDepth）
 * @returns {object} 新事件 { id, seq, turn, type, actors, data, causeId }
 */
export function appendEvent(state, input, rules) {
  if (!input || typeof input !== 'object') throw new CoreError('EVENT_INPUT_INVALID', 'appendEvent 需要事件对象');
  const { type, actors = [], data = {}, causeId = null } = input;
  if (!EVENT_TYPE_SET.has(type)) throw new CoreError('EVENT_TYPE_UNKNOWN', `未登记的事件类型：${type}（先改 core/constants.js EVENT_TYPES）`, { type });
  if (!Array.isArray(actors) || actors.some((a) => typeof a !== 'string')) throw new CoreError('EVENT_ACTORS_INVALID', 'actors 必须是字符串数组');
  if (data === null || typeof data !== 'object' || Array.isArray(data)) throw new CoreError('EVENT_DATA_INVALID', 'data 必须是对象');
  const maxDepth = rules?.time?.eventChainMaxDepth ?? MEMORY_EVENT_MAX;
  let depth = 1;
  if (causeId !== null) {
    if (findEvent(state, causeId) === null) throw new CoreError('EVENT_CAUSE_MISSING', `causeId 指向不存在的事件：${causeId}`, { causeId });
    depth = causeDepthOf(state, causeId) + 1;
    if (depth > maxDepth) throw new CoreError('EVENT_CHAIN_TOO_DEEP', `事件原因链深度 ${depth} 超过上限 ${maxDepth}`, { depth, maxDepth });
  }
  const id = `ev_${state.counters.event}`;
  state.counters.event += 1;
  const last = state.eventLog[state.eventLog.length - 1];
  const seq = last ? last.seq + 1 : 1;
  const ev = {
    id, seq, turn: state.turn, type,
    actors: actors.slice(),
    data: deepClone(data),
    causeId,
  };
  state.eventLog.push(ev);
  return ev;
}

/**
 * 沿 causeId 从某事件一路回溯到根：返回 [本事件, 父事件, …, 根事件]。
 * A5「每条叛离都能沿 causeId 查出完整原因」用它。
 */
export function getCauseChain(state, eventId) {
  const chain = [];
  const seen = new Set();
  let id = eventId;
  while (id !== null && id !== undefined) {
    if (seen.has(id)) throw new CoreError('EVENT_CAUSE_CYCLE', `事件原因链成环：${id}`);
    seen.add(id);
    const ev = findEvent(state, id);
    if (!ev) throw new CoreError('EVENT_NOT_FOUND', `事件不存在：${id}`, { id });
    chain.push(ev);
    id = ev.causeId;
  }
  return chain;
}

/** 某事件的原因链长度（含自身）；事件不存在抛错。 */
export function eventChainLength(state, eventId) {
  return getCauseChain(state, eventId).length;
}

/** 取某旬（或指定旬列表）全部事件，按日志顺序返回（不拷贝）。 */
export function eventsOfTurn(state, turn) {
  return state.eventLog.filter((e) => e.turn === turn);
}

/** 取某类型全部事件（不拷贝）。 */
export function eventsOfType(state, type) {
  return state.eventLog.filter((e) => e.type === type);
}

/** 按 id 列表取事件，用于报表回放；缺失项直接抛错（防止静默丢事件）。 */
export function eventsByIds(state, ids) {
  return ids.map((id) => {
    const ev = findEvent(state, id);
    if (!ev) throw new CoreError('EVENT_NOT_FOUND', `事件不存在：${id}`, { id });
    return ev;
  });
}
