#!/usr/bin/env node
/* ============================================================
 * tools/check_t2.mjs —— T2 自检：事件日志 / 时间流水线 / 存档读档 / 进谏裁决公式
 * 用法：node tools/check_t2.mjs（check_core.mjs 末尾也会串跑本文件）
 * ============================================================ */
import { pathToFileURL } from 'node:url';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const core = await import(pathToFileURL(join(ROOT, 'core', 'index.js')).href);
const {
  DATA, createInitialState, validateState, appendEvent, getCauseChain, eventChainLength,
  findEvent, eventsOfTurn, eventsOfType, eventsByIds, runPipeline, endTurn, runTurns,
  turnEvents, serializeState, deserializeState, inspectSave, snapshotState,
  npcAdoptPercent, npcAdjudicateRemonstrance, chance, nextRandom,
  CoreError, EVENT_TYPES, PIPELINE_STAGE_KEYS, SAVE_FORMAT, SAVE_FORMAT_VERSION, SCHEMA_VERSION,
} = core;
const rules = DATA.rules;

const fail = [];
const info = [];
let passed = 0;
function ok(cond, msg) { if (cond) passed += 1; else fail.push(msg); }
function eq(a, b, msg) { if (a === b) passed += 1; else fail.push(`${msg}：期望 ${JSON.stringify(b)}，实际 ${JSON.stringify(a)}`); }
function throwsCode(fn, code, msg) {
  try { fn(); fail.push(`${msg}：应抛 ${code}，但没有抛`); }
  catch (e) { if (e instanceof CoreError && e.code === code) passed += 1; else fail.push(`${msg}：应抛 ${code}，实际 ${e && e.code ? e.code : e}`); }
}
const J = (x) => JSON.stringify(x);

/* ========== A. 事件账本 ========== */
{
  const s = createInitialState(DATA);
  const e1 = appendEvent(s, { type: EVENT_TYPES.TURN_BEGIN, actors: [], data: { turn: 1 } }, rules);
  eq(e1.id, 'ev_1', '首条事件 id'); eq(e1.seq, 1, '首条事件 seq'); eq(e1.turn, 1, '事件 turn 取当前回合');
  eq(e1.causeId, null, '无原因 causeId 为 null'); eq(s.counters.event, 2, 'counters.event 自增');
  ok(e1.data !== undefined && JSON.stringify(e1.data) === '{"turn":1}', 'data 被拷贝保留');
  const payload = { a: 1 }; const e2 = appendEvent(s, { type: EVENT_TYPES.ORDER_ISSUED, actors: ['caocao'], data: payload, causeId: e1.id }, rules);
  payload.a = 999; eq(e2.data.a, 1, 'data 写入后与外部对象脱钩'); eq(e2.seq, 2, 'seq 递增'); eq(e2.causeId, 'ev_1', 'causeId 保留');

  // 原因链：根 ev_1 深度 1，往下接到 8 层；第 9 层应被拒
  let last = e1;
  for (let d = 2; d <= rules.time.eventChainMaxDepth; d++) {
    last = appendEvent(s, { type: EVENT_TYPES.MEMORY_UPDATED, actors: [], data: { d }, causeId: last.id }, rules);
  }
  eq(eventChainLength(s, last.id), rules.time.eventChainMaxDepth, '允许的最大链长');
  const beforeCounter = s.counters.event; const beforeLen = s.eventLog.length;
  throwsCode(() => appendEvent(s, { type: EVENT_TYPES.INTEL_UPDATED, actors: [], data: {}, causeId: last.id }, rules), 'EVENT_CHAIN_TOO_DEEP', '超过深度上限被拒');
  eq(s.counters.event, beforeCounter, '被拒事件不消耗 id'); eq(s.eventLog.length, beforeLen, '被拒事件不入日志');
  throwsCode(() => appendEvent(s, { type: 'nonsense', actors: [], data: {} }, rules), 'EVENT_TYPE_UNKNOWN', '未知事件类型被拒');
  throwsCode(() => appendEvent(s, { type: EVENT_TYPES.MARCH, actors: [], data: {}, causeId: 'ev_999' }, rules), 'EVENT_CAUSE_MISSING', 'causeId 不存在被拒');
  throwsCode(() => appendEvent(s, { type: EVENT_TYPES.MARCH, actors: 'caocao', data: {} }, rules), 'EVENT_ACTORS_INVALID', 'actors 非数组被拒');
  throwsCode(() => appendEvent(s, { type: EVENT_TYPES.MARCH, actors: [], data: [1] }, rules), 'EVENT_DATA_INVALID', 'data 为数组被拒');
  throwsCode(() => appendEvent(s, { type: EVENT_TYPES.MARCH, actors: [], data: {}, causeId: '' }, rules), 'EVENT_CAUSE_MISSING', 'causeId 空串被拒');

  const chain = getCauseChain(s, last.id);
  eq(chain.length, 8, 'getCauseChain 长度'); eq(chain[0].id, last.id, '链首为自身'); eq(chain[7].id, 'ev_1', '链尾为根'); eq(chain[7].causeId, null, '根无父');
  for (let i = 1; i < chain.length; i++) ok(chain[i].seq < chain[i - 1].seq, '原因链 seq 递减（父更早）');
  eq(findEvent(s, 'ev_2')?.id, 'ev_2', 'findEvent 命中'); eq(findEvent(s, 'ev_404'), null, 'findEvent 未命中返回 null');
  eq(eventsOfTurn(s, 1).length, s.eventLog.length, 'eventsOfTurn'); eq(eventsOfType(s, EVENT_TYPES.TURN_BEGIN).length, 1, 'eventsOfType');
  eq(eventsByIds(s, ['ev_1', 'ev_2']).length, 2, 'eventsByIds'); throwsCode(() => eventsByIds(s, ['ev_1', 'ev_x']), 'EVENT_NOT_FOUND', 'eventsByIds 缺失抛错');
  throwsCode(() => getCauseChain(s, 'ev_x'), 'EVENT_NOT_FOUND', 'getCauseChain 缺失抛错');
  const vs = validateState(s, DATA);
  ok(vs.ok, '写入 8 层事件链后 validateState 通过：' + vs.errors.join('；'));
}

/* ========== B. 流水线 ========== */
{
  const s = createInitialState(DATA);
  const calls = [];
  const hookNames = (k) => (ctx) => { calls.push(`${k}@${ctx.turn}`); eq(ctx.label, rules.time.pipeline[PIPELINE_STAGE_KEYS.indexOf(k)], `阶段 ${k} 的中文名与配置对齐`); };
  const rngBefore = s.rngState; const turnBefore = s.turn; const idxBefore = s.eventLog.length;
  const hooks = {
    weather: hookNames('weather'),
    deliver: (ctx) => { calls.push('deliver'); ctx.emit({ type: EVENT_TYPES.INTEL_UPDATED, actors: ['caocao'], data: { node: 'yangwu' } }); },
    intentions: hookNames('intentions'),
    march: hookNames('march'),
    supply: hookNames('supply'),
    battle: hookNames('battle'),
    resolve: hookNames('resolve'),
    memory: hookNames('memory'),
  };
  const rep = runPipeline(s, DATA, hooks);
  eq(calls.join(','), 'weather@1,deliver,intentions@1,march@1,supply@1,battle@1,resolve@1,memory@1', '8 段按顺序各调一次');
  eq(rep.stages.length, 8, '报表 8 段'); eq(rep.stages.map((x) => x.key).join(','), PIPELINE_STAGE_KEYS.join(','), '报表阶段 key 顺序');
  eq(rep.stages.map((x) => x.label).join(','), rules.time.pipeline.join(','), '报表阶段中文名与 rules.time.pipeline 一致');
  ok(rep.stages.every((x) => x.ran === true), '全部 ran=true');
  eq(rep.stages[1].eventsAdded, 1, 'deliver 段新增 1 条事件'); eq(rep.stages[0].eventsAdded, 0, 'weather 段 0 条');
  eq(s.turn, turnBefore, 'runPipeline 不改回合号'); eq(rep.turn, 1, 'report.turn 为当前旬'); eq(rep.events.length, 1, 'report.events 含新事件');
  eq(rep.events[0].type, EVENT_TYPES.INTEL_UPDATED, 'report.events 内容'); eq(rep.events[0].turn, 1, 'runPipeline 内事件记在当前旬');
  eq(s.rngState, rngBefore, '空流水线不消耗随机数'); eq(rep.startedIndex, idxBefore, 'startedIndex');

  // 缺钩子：跳过且不报错
  const rep2 = runPipeline(s, DATA, { march: () => {} });
  ok(rep2.stages.every((x, i) => x.ran === (i === 3)), '只给 march 钩子：只有该段 ran=true');
  throwsCode(() => runPipeline(s, DATA, { march: 'not-a-fn' }), 'PIPELINE_HOOK_INVALID', '非函数钩子被拒');

  // endTurn：跑当前旬 → turn+1 → 记 turn_begin（指向新回合）
  const s2 = createInitialState(DATA);
  const order = [];
  const rep3 = endTurn(s2, DATA, {
    weather: () => order.push('weather'),
    march: (ctx) => { order.push('march'); ctx.emit({ type: EVENT_TYPES.MARCH, actors: ['cao_hong'], data: { to: 'wuchao' } }); },
  });
  eq(order.join(','), 'weather,march', 'endTurn 钩子顺序'); eq(s2.turn, 2, 'endTurn 回合号 +1'); eq(rep3.turn, 1, '报表 turn 为已执行的旬');
  eq(rep3.nextTurn, 2, 'report.nextTurn'); eq(rep3.stages[3].eventsAdded, 1, 'march 段事件数');
  eq(s2.eventLog.map((e) => e.type).join(','), 'march,turn_begin', '日志顺序：先阶段事件后 turn_begin');
  eq(s2.eventLog[0].turn, 1, '阶段事件记在旧回合'); eq(s2.eventLog[1].turn, 2, 'turn_begin 记在新回合'); eq(s2.eventLog[1].data.turn, 2, 'turn_begin.data.turn');
  eq(rep3.events.length, 2, 'endTurn 报表含两段全部事件'); eq(rep3.turnBeginEvent.id, 'ev_2', 'turnBeginEvent');
  const vs2 = validateState(s2, DATA); ok(vs2.ok, 'endTurn 后 validateState：' + vs2.errors.join('；'));

  // 空钩子连跑 300 旬：无崩溃、只产生 turn_begin、随机态不变、校验通过
  const s3 = createInitialState(DATA);
  const rng0 = s3.rngState;
  const reps = runTurns(s3, DATA, 300);
  eq(reps.length, 300, 'runTurns 报表数'); eq(s3.turn, 301, '连跑 300 旬后回合号'); eq(s3.eventLog.length, 300, '每旬一条 turn_begin');
  ok(s3.eventLog.every((e, i) => e.seq === i + 1 && e.type === EVENT_TYPES.TURN_BEGIN && e.data.turn === i + 2 && e.turn === i + 2), 'turn_begin 序列严格递增且回合号连续');
  eq(s3.rngState, rng0, '空流水线 300 旬不推进随机态');
  const vs3 = validateState(s3, DATA); ok(vs3.ok, '300 旬后 validateState：' + vs3.errors.join('；'));
  eq(turnEvents(s3, 301).length, 1, 'turnEvents(当前旬)');

  // A1（T2 级）：同种子同输入 → 事件日志逐字节一致
  const mk = () => createInitialState(DATA);
  const hooksRand = {
    deliver: (ctx) => { ctx.emit({ type: EVENT_TYPES.INTEL_UPDATED, actors: [], data: { n: Math.floor(nextRandom(ctx.state) * 1e9) } }); },
    resolve: (ctx) => { if (chance(ctx.state, 50)) ctx.emit({ type: EVENT_TYPES.SUPPLY_CUT, actors: [], data: { ok: true } }); },
  };
  const a1 = mk(); runTurns(a1, DATA, 40, hooksRand);
  const a2 = mk(); runTurns(a2, DATA, 40, hooksRand);
  ok(J(a1.eventLog) === J(a2.eventLog), 'A1：同种子同输入两次 40 旬事件日志完全一致');
  ok(a1.eventLog.length > 40, '随机钩子确实写入了事件');
  info.push(`A1 抽检：40 旬含随机钩子的日志 ${a1.eventLog.length} 条，两次逐字节一致`);
}

/* ========== C. 存档 / 读档 ========== */
{
  const s = createInitialState(DATA);
  const text = serializeState(s);
  eq(text, serializeState(s), '序列化确定性（连调两次相同）');
  const wrap = JSON.parse(text); eq(wrap.format, SAVE_FORMAT, '包封 format'); eq(wrap.formatVersion, SAVE_FORMAT_VERSION, '包封 formatVersion'); eq(wrap.schema, SCHEMA_VERSION, '包封 schema');
  const back = deserializeState(text, DATA);
  ok(J(back) === J(s), '读档后状态与原状态逐字节一致');
  ok(back !== s && back.nodes !== s.nodes && back.eventLog !== s.eventLog, '读档为新对象（无共享引用）');
  back.turn = 99; eq(s.turn, 1, '改读档对象不影响原状态');

  // 断点续跑 == 一口气跑（rngState 随存档走）
  const hooks = { intentions: (ctx) => { if (chance(ctx.state, 35)) ctx.emit({ type: EVENT_TYPES.ORDER_ISSUED, actors: ['yuanshao'], data: { r: nextRandom(ctx.state) } }); } };
  const straight = createInitialState(DATA); runTurns(straight, DATA, 12, hooks);
  const part = createInitialState(DATA); runTurns(part, DATA, 5, hooks);
  const savedText = serializeState(part);
  const resumed = deserializeState(savedText, DATA); runTurns(resumed, DATA, 7, hooks);
  ok(J(resumed) === J(straight), '断点续跑：第 5 旬存档读档后再跑 7 旬，与一口气跑 12 旬完全一致');
  ok(J(resumed.eventLog) === J(straight.eventLog), '续跑事件日志一致');
  eq(resumed.turn, 13, '续跑后回合号');

  // 快照深拷贝
  const snap = snapshotState(straight); snap.armies.zhang_he.morale = 1; eq(straight.armies.zhang_he.morale, 70, 'snapshotState 与原状态脱钩');

  // 错误路径
  const insp = (t) => inspectSave(t, DATA);
  eq(insp('').error, 'SAVE_EMPTY', '空串');
  eq(insp('{oops').error, 'SAVE_NOT_JSON', '坏 JSON');
  eq(insp(JSON.stringify(straight)).error, 'SAVE_FORMAT_UNKNOWN', '裸 state JSON 被拒');
  eq(insp(JSON.stringify({ ...wrap, formatVersion: 99 })).error, 'SAVE_FORMAT_VERSION_MISMATCH', '封装版本不符被拒');
  eq(insp(JSON.stringify({ ...wrap, schema: 'tianxiace-v3' })).error, 'SAVE_VERSION_MISMATCH', '结构版本不符被拒');
  const tampered = JSON.parse(text); tampered.state.turn = 0;
  eq(insp(JSON.stringify(tampered)).error, 'SAVE_STATE_INVALID', '篡改状态被 validateState 拦住');
  const tampered2 = JSON.parse(text); tampered2.state.armies.zhang_he.supplyDepots = ['yangwu'];
  eq(insp(JSON.stringify(tampered2)).error, 'SAVE_STATE_INVALID', 'supplyDepots 指向非 depot 被拦住');
  eq(inspectSave(text, DATA).ok, true, 'inspectSave 正常存档 ok'); eq(inspectSave(text).ok, true, 'inspectSave 不传 data 也可用');
  // 不传 data 时 deserializeState 只做结构/版本检查，不跑 validateState（文档已说明调用方要传 data）
  eq(deserializeState(JSON.stringify(tampered)).turn, 0, '不传 data 时不跑 validateState（仅结构/版本）');
}

/* ========== D. 进谏裁决公式 ========== */
{
  const s = createInitialState(DATA);
  eq(npcAdoptPercent(s.characters.caocao, rules), 48.8, '曹操采纳率');
  eq(npcAdoptPercent(s.characters.yuanshao, rules), 10.4, '袁绍采纳率');
  eq(npcAdoptPercent({ judgement: 100, pride: 0 }, rules), 90, '采纳率封顶 90');
  eq(npcAdoptPercent({ judgement: 0, pride: 100 }, rules), 5, '采纳率保底 5');
  eq(npcAdoptPercent({ judgement: 50, pride: 50 }, rules), 30, '中庸人物=基础 30');
  throwsCode(() => npcAdoptPercent({ judgement: 50 }, rules), 'ADJUDICATION_ISSUER_INVALID', '缺 pride 被拒');
  throwsCode(() => npcAdjudicateRemonstrance(s, 'nobody', rules), 'ADJUDICATION_ISSUER_INVALID', '裁决人不存在被拒');
  // 公式核对：30 + 0.8×(judgement−50) − 0.6×(pride−50)
  eq(Math.round((30 + 0.8 * (90 - 50) - 0.6 * (72 - 50)) * 100) / 100, 48.8, '曹操：30+0.8×40−0.6×22');
  eq(Math.round((30 + 0.8 * (54 - 50) - 0.6 * (88 - 50)) * 100) / 100, 10.4, '袁绍：30+0.8×4−0.6×38');

  // 种子随机：同状态同种子结果相同
  const x = createInitialState(DATA); const y = createInitialState(DATA);
  const rx = npcAdjudicateRemonstrance(x, 'yuanshao', rules); const ry = npcAdjudicateRemonstrance(y, 'yuanshao', rules);
  eq(rx.adopted, ry.adopted, '同种子同一裁决结果'); eq(rx.percent, 10.4, '裁决返回百分比'); eq(x.rngState, y.rngState, '裁决推进随机态一致');
  // 大样本频率接近公式值（用独立状态，不影响其他测试）
  const sample = (issuerId, n) => {
    const t = createInitialState(DATA); let hit = 0;
    for (let i = 0; i < n; i++) if (npcAdjudicateRemonstrance(t, issuerId, rules).adopted) hit += 1;
    return hit / n * 100;
  };
  const pCao = sample('caocao', 4000); const pYuan = sample('yuanshao', 4000);
  ok(Math.abs(pCao - 48.8) < 4, `曹操裁决大样本频率 ${pCao.toFixed(1)}% 应接近 48.8%`);
  ok(Math.abs(pYuan - 10.4) < 3, `袁绍裁决大样本频率 ${pYuan.toFixed(1)}% 应接近 10.4%`);
  info.push(`进谏采纳率：曹操(judgement 90, pride 72)=48.8%｜袁绍(judgement 54, pride 88)=10.4%｜大样本 4000 次实测 曹操 ${pCao.toFixed(1)}%、袁绍 ${pYuan.toFixed(1)}%`);
}

/* ========== 输出 ========== */
console.log('== check_t2 ==');
for (const l of info) console.log('  ·', l);
if (fail.length) {
  console.log(`失败 ${fail.length} 项（通过 ${passed}）：`);
  for (const e of fail) console.log('  ✗', e);
  process.exit(1);
}
console.log(`通过 ${passed} 项断言：事件账本 / 8 段流水线 / 存档读档 / 进谏裁决公式。`);
