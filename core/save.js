/* ============================================================
 * 官渡切片 · core/save.js
 * 存档序列化 / 反序列化（纯文本，不碰 localStorage/文件系统——那是界面层的事）。
 * 包封格式：{ format: 'guandu-save', formatVersion: 1, schema: 'guandu-1', state: GameState }
 * - 拒绝裸 state JSON（必须带包封），拒绝结构版本不符（不迁移旧存档 tianxiace.v3.save）
 * - 读档后必过 validateState；同种子同存档 → 续跑结果与原局一致（rngState 在 state 里）
 * ============================================================ */
import { SCHEMA_VERSION } from './constants.js';
import { CoreError } from './errors.js';
import { validateState } from './validate.js';
import { deepClone } from './state.js';

export const SAVE_FORMAT = 'guandu-save';
export const SAVE_FORMAT_VERSION = 1;

/** 状态 → 存档字符串（确定性：同一 state 两次序列化逐字节相同）。 */
export function serializeState(state) {
  if (!state || typeof state !== 'object') throw new CoreError('SAVE_INPUT_INVALID', 'serializeState 需要 GameState');
  return JSON.stringify({
    format: SAVE_FORMAT,
    formatVersion: SAVE_FORMAT_VERSION,
    schema: state.version ?? SCHEMA_VERSION,
    state,
  });
}

/**
 * 存档字符串 → GameState（新对象，与原 state 无共享引用）。
 * @param {string} text
 * @param {object} [data] 传入 DATA 时强制跑 validateState
 */
export function deserializeState(text, data) {
  if (typeof text !== 'string' || text.length === 0) throw new CoreError('SAVE_EMPTY', '存档为空');
  let wrap;
  try { wrap = JSON.parse(text); } catch (e) { throw new CoreError('SAVE_NOT_JSON', `存档不是合法 JSON：${e.message}`); }
  if (!wrap || typeof wrap !== 'object' || wrap.format !== SAVE_FORMAT) {
    throw new CoreError('SAVE_FORMAT_UNKNOWN', `不是官渡存档（缺少 format="${SAVE_FORMAT}" 包封）`);
  }
  if (wrap.formatVersion !== SAVE_FORMAT_VERSION) {
    throw new CoreError('SAVE_FORMAT_VERSION_MISMATCH', `存档封装版本 ${wrap.formatVersion} 与当前 ${SAVE_FORMAT_VERSION} 不一致`);
  }
  if (wrap.schema !== SCHEMA_VERSION) {
    throw new CoreError('SAVE_VERSION_MISMATCH', `存档结构版本 ${wrap.schema} 与当前 ${SCHEMA_VERSION} 不一致；旧版存档不迁移`, { schema: wrap.schema, current: SCHEMA_VERSION });
  }
  if (!wrap.state || typeof wrap.state !== 'object') throw new CoreError('SAVE_STATE_MISSING', '存档缺少 state');
  if (data) {
    const v = validateState(wrap.state, data);
    if (!v.ok) throw new CoreError('SAVE_STATE_INVALID', `存档校验失败：${v.errors.slice(0, 3).join('；')}`, { errors: v.errors });
  }
  return wrap.state;
}

/** 只读探测：这段文本是否是一份可用存档（不抛错）。界面层选「继续游戏 / 存档损坏」时用。传 data 时一并跑 validateState。 */
export function inspectSave(text, data) {
  try { deserializeState(text, data); return { ok: true, error: null }; }
  catch (e) { return { ok: false, error: e instanceof CoreError ? e.code : 'SAVE_UNKNOWN_ERROR', message: e.message }; }
}

/** 状态快照（深拷贝），用于「本旬开始前」回退或测试对比。 */
export function snapshotState(state) {
  return deepClone(state);
}
