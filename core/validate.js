/* ============================================================
 * 官渡切片 · core/validate.js
 * 配置数据与状态的完整性校验（纯函数，无副作用）。
 * 任何 T2–T5 改动数据后都应先跑 validateData / validateState。
 * ============================================================ */
import {
  SCHEMA_VERSION, CHARACTER_ATTRIBUTES, NODE_TYPES, ORDER_TYPES, REACTION_TYPES,
  EVENT_TYPES, INTEL_SOURCES, FACTIONS,
} from './constants.js';

const isInt = (v) => typeof v === 'number' && Number.isInteger(v);
const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const inRange = (v, a, b) => isInt(v) && v >= a && v <= b;

function checkAttrRange(errors, where, obj) {
  for (const k of CHARACTER_ATTRIBUTES) {
    if (!inRange(obj[k], 0, 100)) errors.push(`${where}.${k} 应为 0–100 整数，实际 ${obj[k]}`);
  }
}

/* ------------------------------------------------------------
 * 配置数据校验
 * ---------------------------------------------------------- */
export function validateData(data) {
  const errors = [];
  const E = (m) => errors.push(m);
  if (!data || typeof data !== 'object') return { ok: false, errors: ['data 为空'] };
  const { rules, factions, nodes, roads, characters, armies, scenario } = data;

  /* ---- rules ---- */
  if (!rules || typeof rules !== 'object') E('缺少 rules');
  else {
    const t = rules.time || {};
    if (!isInt(t.startTurn) || t.startTurn < 1) E('rules.time.startTurn 应为 ≥1 的整数');
    if (!isInt(t.daysPerTurn) || t.daysPerTurn <= 0) E('rules.time.daysPerTurn 应为正数');
    if (!isInt(t.turnsPerMonth) || t.turnsPerMonth <= 0) E('rules.time.turnsPerMonth 应为正数');
    if (!isInt(t.eventChainMaxDepth) || t.eventChainMaxDepth < 1) E('rules.time.eventChainMaxDepth 应为 ≥1 整数');
    const c = t.calendar || {};
    if (typeof c.era !== 'string' || !isInt(c.year) || !inRange(c.month, 1, 12) || !inRange(c.xun, 0, 2)) {
      E('rules.time.calendar 应为 { era, year, month:1–12, xun:0–2 }');
    }
    if (!Array.isArray(t.pipeline) || t.pipeline.length === 0) E('rules.time.pipeline 缺失');

    const need = [
      'r1.sameNodeSameTurn', 'r1.daysPerTurn', 'r1.minTurns',
      'r2.weights.win', 'r2.weights.loss', 'r2.weights.food', 'r2.cautionLoss.threshold',
      'r2.cautionLoss.factorAtThreshold', 'r2.cautionLoss.factorAtHundred',
      'r3.remonstrate.minDissent', 'r3.half.minDissent', 'r3.half.maxLoyaltyExclusive',
      'r3.own.minDissent', 'r3.own.minPride', 'r3.remonstrateRejected.loyaltyDelta',
      'r3.defect.maxLoyaltyExclusive', 'r3.remonstrateAdjudication.npc.baseAdoptPercent',
      'r4.floor', 'r4.weights',
      'r5.foodPerThousandPerXun', 'r5.depotBurnedMoraleDelta', 'r5.starvedMoraleDelta',
      'r5.starvedTroopLossRate', 'r5.moraleCollapseBelow',
      'r6.maxRoundsPerXun', 'r6.casualtyK', 'r6.halfCommitRatio', 'r6.halfCasualtyRatio',
      'r6.retreatBelowMorale', 'r6.terrainDefenseByType',
      'r7.probabilityPercent', 'r7.loyaltyDelta',
      'r8.newDefectorHiddenTurns', 'r8.hiddenLabel',
      'defectTriggers', 'intel.staleAfterTurns',
    ];
    for (const path of need) {
      let cur = rules; let ok = true;
      for (const seg of path.split('.')) {
        if (cur && typeof cur === 'object' && seg in cur) cur = cur[seg]; else { ok = false; break; }
      }
      if (!ok) E(`rules 缺少 ${path}`);
      else if (!/(weights|terrainDefenseByType|defectTriggers)$/.test(path) && typeof cur !== 'number' && typeof cur !== 'boolean' && typeof cur !== 'string') {
        E(`rules.${path} 类型异常`);
      }
    }
    if (isNum(rules.r2?.weights?.win) && isNum(rules.r2.weights.loss) && isNum(rules.r2.weights.food)) {
      const s = rules.r2.weights.win + rules.r2.weights.loss + rules.r2.weights.food;
      if (Math.abs(s - 100) > 1e-9) E(`rules.r2.weights 三项之和应为 100，实际 ${s}`);
    }
    if (isNum(rules.r6?.casualtyK) && (rules.r6.casualtyK <= 0 || rules.r6.casualtyK > 1)) E('rules.r6.casualtyK 应在 (0, 1]');
    if (isNum(rules.r7?.probabilityPercent) && (rules.r7.probabilityPercent < 0 || rules.r7.probabilityPercent > 100)) E('rules.r7.probabilityPercent 应在 0–100');
    for (const rt of REACTION_TYPES) {
      if (!rules.r4?.weights?.[rt]) E(`rules.r4.weights 缺少反应 ${rt}`);
      else if (!isNum(rules.r4.weights[rt].base) || typeof rules.r4.weights[rt].coef !== 'object') E(`rules.r4.weights.${rt} 应为 { base, coef }`);
    }
    const evValues = Object.values(EVENT_TYPES);
    if (!Array.isArray(rules.defectTriggers) || rules.defectTriggers.length === 0) E('rules.defectTriggers 应为非空数组');
    else for (const tname of rules.defectTriggers) {
      if (!evValues.includes(tname)) E(`rules.defectTriggers 含未知事件类型 ${tname}`);
    }
    for (const k of NODE_TYPES) if (!(isNum(rules.r6?.terrainDefenseByType?.[k]))) E(`rules.r6.terrainDefenseByType 缺少 ${k}`);
  }

  /* ---- factions ---- */
  const factionIds = new Set();
  if (!Array.isArray(factions) || factions.length === 0) E('factions 为空');
  else for (const f of factions) {
    if (!f.id) E('faction 缺少 id');
    if (factionIds.has(f.id)) E(`faction id 重复：${f.id}`);
    factionIds.add(f.id);
  }

  /* ---- nodes ---- */
  const nodeById = new Map();
  if (!Array.isArray(nodes) || nodes.length === 0) E('nodes 为空');
  else for (const n of nodes) {
    const w = `node ${n.id}`;
    if (!n.id) E('node 缺少 id');
    if (nodeById.has(n.id)) E(`node id 重复：${n.id}`);
    nodeById.set(n.id, n);
    if (!n.name) E(`${w} 缺少 name`);
    if (!NODE_TYPES.includes(n.type)) E(`${w} type 非法：${n.type}`);
    if (!factionIds.has(n.owner)) E(`${w} owner 非法：${n.owner}`);
    if (!inRange(n.defense, 0, 100)) E(`${w} defense 应为 0–100 整数`);
    if (!isInt(n.food) || n.food < 0) E(`${w} food 应为 ≥0 整数`);
    if (!isInt(n.garrison) || n.garrison < 0) E(`${w} garrison 应为 ≥0 整数`);
    if (!n.pos || !isNum(n.pos.x) || !isNum(n.pos.y)) E(`${w} pos 缺失`);
  }

  /* ---- roads（含连通性） ---- */
  const roadKeys = new Set();
  if (!Array.isArray(roads) || roads.length === 0) E('roads 为空');
  else {
    for (const r of roads) {
      const w = `road ${r.id || r.from + '-' + r.to}`;
      if (!r.id) E('road 缺少 id');
      if (!nodeById.has(r.from) || !nodeById.has(r.to)) E(`${w} 端点不存在`);
      if (r.from === r.to) E(`${w} 两端相同`);
      const key = [r.from, r.to].sort().join('|');
      if (roadKeys.has(key)) E(`${w} 与已有道路重复`);
      roadKeys.add(key);
      if (!isInt(r.days) || r.days < 1) E(`${w} days 应为 ≥1 整数`);
      if (!isInt(r.capacity) || r.capacity < 1) E(`${w} capacity 应为 ≥1 整数`);
    }
    // 连通性（从第一个节点做 BFS）
    const ids = [...nodeById.keys()];
    if (ids.length) {
      const adj = new Map(ids.map((id) => [id, []]));
      for (const r of roads) { adj.get(r.from)?.push(r.to); adj.get(r.to)?.push(r.from); }
      const seen = new Set([ids[0]]); const q = [ids[0]];
      while (q.length) { const u = q.shift(); for (const v of adj.get(u) || []) if (!seen.has(v)) { seen.add(v); q.push(v); } }
      if (seen.size !== ids.length) E(`道路图不连通：可达 ${seen.size}/${ids.length} 个节点`);
    }
  }

  /* ---- factions 引用人物与节点（需在 characters / nodes 之后） ---- */
  if (Array.isArray(factions)) for (const f of factions) {
    if (!nodeById.has(f.capital)) E(`faction ${f.id} capital 不存在：${f.capital}`);
    else if (nodeById.get(f.capital).owner !== f.id) E(`faction ${f.id} 首都 ${f.capital} 的 owner 不是本方`);
  }

  /* ---- characters ---- */
  const charById = new Map();
  if (!Array.isArray(characters) || characters.length === 0) E('characters 为空');
  else {
    for (const c of characters) {
      const w = `character ${c.id}`;
      if (!c.id) E('character 缺少 id');
      if (charById.has(c.id)) E(`character id 重复：${c.id}`);
      charById.set(c.id, c);
      if (!c.name) E(`${w} 缺少 name`);
      if (!factionIds.has(c.faction)) E(`${w} faction 非法：${c.faction}`);
      if (!nodeById.has(c.location)) E(`${w} location 不存在：${c.location}`);
      checkAttrRange(E, w, c);
      if (c.shownLoyalty !== undefined && !inRange(c.shownLoyalty, 0, 100)) E(`${w} shownLoyalty 应为 0–100 整数`);
      if (c.loyaltyHidden !== undefined && typeof c.loyaltyHidden !== 'boolean') E(`${w} loyaltyHidden 应为布尔`);
      if (!Array.isArray(c.rivals)) E(`${w} rivals 应为数组`);
    }
    for (const c of characters) {
      for (const rv of c.rivals || []) {
        if (rv === c.id) E(`character ${c.id} 的 rivals 含自己`);
        else if (!charById.has(rv)) E(`character ${c.id} 的政敌不存在：${rv}`);
      }
    }
    for (const f of factions || []) {
      if (!charById.has(f.lord)) E(`faction ${f.id} 的 lord 不存在：${f.lord}`);
      else if (charById.get(f.lord).faction !== f.id) E(`faction ${f.id} 的 lord ${f.lord} 不属于本方`);
    }
  }

  /* ---- armies ---- */
  const armyIds = new Set();
  if (!Array.isArray(armies) || armies.length === 0) E('armies 为空');
  else for (const a of armies) {
    const w = `army ${a.id}`;
    if (!a.id) E('army 缺少 id');
    if (armyIds.has(a.id)) E(`army id 重复：${a.id}`);
    armyIds.add(a.id);
    if (!factionIds.has(a.faction)) E(`${w} faction 非法：${a.faction}`);
    if (!charById.has(a.general)) E(`${w} general 不存在：${a.general}`);
    else if (charById.get(a.general).faction !== a.faction) E(`${w} general ${a.general} 不属于 ${a.faction}`);
    if (a.deputy !== null && a.deputy !== undefined) {
      if (!charById.has(a.deputy)) E(`${w} deputy 不存在：${a.deputy}`);
      else if (charById.get(a.deputy).faction !== a.faction) E(`${w} deputy 不属于本方`);
      if (a.deputy === a.general) E(`${w} deputy 与 general 相同`);
    }
    if (!isInt(a.troops) || a.troops <= 0) E(`${w} troops 应为正整数`);
    if (!isInt(a.food) || a.food < 0) E(`${w} food 应为 ≥0 整数`);
    if (!inRange(a.morale, 0, 100)) E(`${w} morale 应为 0–100 整数`);
    if (!nodeById.has(a.position)) E(`${w} position 不存在：${a.position}`);
    if (!Array.isArray(a.supplyDepots)) E(`${w} supplyDepots 应为数组`);
    else {
      const seenD = new Set();
      for (const d of a.supplyDepots) {
        if (seenD.has(d)) E(`${w} supplyDepots 重复：${d}`);
        seenD.add(d);
        if (!nodeById.has(d)) E(`${w} supplyDepots 节点不存在：${d}`);
        else if (nodeById.get(d).type !== 'depot') E(`${w} supplyDepots 只能指向 depot 节点，${d} 是 ${nodeById.get(d).type}`);
      }
    }
  }

  /* ---- scenario ---- */
  if (!scenario || typeof scenario !== 'object') E('缺少 scenario');
  else {
    if (!factionIds.has(scenario.playerFaction)) E(`scenario.playerFaction 非法：${scenario.playerFaction}`);
    if (!isInt(scenario.seed)) E('scenario.seed 应为整数');
    const cIds = new Set();
    for (const cv of scenario.initialConvoys || []) {
      const w = `scenario.initialConvoys ${cv.id}`;
      if (!cv.id || cIds.has(cv.id)) E(`${w} id 缺失或重复`);
      cIds.add(cv.id);
      if (!factionIds.has(cv.faction)) E(`${w} faction 非法`);
      if (!nodeById.has(cv.from) || !nodeById.has(cv.to)) E(`${w} from/to 不存在`);
      else if (!roadKeys.has([cv.from, cv.to].sort().join('|'))) E(`${w} from/to 之间没有道路`);
      if (!isInt(cv.food) || cv.food <= 0) E(`${w} food 应为正整数`);
      if (!isInt(cv.departTurn) || cv.departTurn < 1) E(`${w} departTurn 非法`);
      if (!isInt(cv.arriveTurn) || cv.arriveTurn < cv.departTurn) E(`${w} arriveTurn 非法`);
      if (typeof cv.intercepted !== 'boolean') E(`${w} intercepted 应为布尔`);
    }
    const intel = scenario.initialIntel || {};
    for (const fid of Object.keys(intel)) {
      if (!factionIds.has(fid)) E(`scenario.initialIntel 势力非法：${fid}`);
      for (const nid of Object.keys(intel[fid] || {})) {
        const w = `scenario.initialIntel.${fid}.${nid}`;
        const e = intel[fid][nid];
        if (!nodeById.has(nid)) E(`${w} 节点不存在`);
        if (!isInt(e.turn) || e.turn < 0) E(`${w}.turn 应为 ≥0 整数`);
        if (!INTEL_SOURCES.includes(e.source)) E(`${w}.source 非法：${e.source}`);
        if (!e.seen || typeof e.seen !== 'object') E(`${w}.seen 缺失`);
        else if (!factionIds.has(e.seen.owner)) E(`${w}.seen.owner 非法`);
        for (const a of e.seen?.armies || []) {
          if (!armyIds.has(a.army)) E(`${w}.seen.armies 含未知军团 ${a.army}`);
          if (!charById.has(a.general)) E(`${w}.seen.armies 含未知主将 ${a.general}`);
          if (!isInt(a.troops) || a.troops < 0) E(`${w}.seen.armies.troops 非法`);
        }
      }
    }
  }

  return { ok: errors.length === 0, errors };
}

/* ------------------------------------------------------------
 * 状态校验
 * ---------------------------------------------------------- */
export function validateState(state, data) {
  const errors = [];
  const E = (m) => errors.push(m);
  if (!state || typeof state !== 'object') return { ok: false, errors: ['state 为空'] };
  if (state.version !== SCHEMA_VERSION) E(`state.version 应为 ${SCHEMA_VERSION}，实际 ${state.version}`);
  if (!isInt(state.turn) || state.turn < 1) E('state.turn 应为 ≥1 整数');
  if (!isInt(state.rngState)) E('state.rngState 应为 32 位整数');
  if (!data.factions.some((f) => f.id === state.player)) E(`state.player 非法：${state.player}`);

  const fidSet = new Set(Object.keys(state.factions || {}));
  const nidSet = new Set(Object.keys(state.nodes || {}));
  const cidSet = new Set(Object.keys(state.characters || {}));
  const aidSet = new Set(Object.keys(state.armies || {}));

  for (const id of ['factions', 'nodes', 'characters', 'armies']) {
    if (!state[id] || typeof state[id] !== 'object') E(`state.${id} 应为对象`);
  }
  for (const id of ['roads', 'orders', 'convoys', 'eventLog']) {
    if (!Array.isArray(state[id])) E(`state.${id} 应为数组`);
  }
  if (!state.intel || typeof state.intel !== 'object') E('state.intel 应为对象');
  if (!state.counters || !isInt(state.counters.event) || !isInt(state.counters.order) || !isInt(state.counters.convoy)) E('state.counters 缺失');
  if (!state.flags || typeof state.flags !== 'object') E('state.flags 应为对象');

  // 与配置数量一致（开局状态；之后 T2+ 允许节点易主、人物换势力，但数量不变）
  if (nidSet.size !== data.nodes.length) E(`nodes 数量 ${nidSet.size} ≠ 配置 ${data.nodes.length}`);
  if (cidSet.size !== data.characters.length) E(`characters 数量 ${cidSet.size} ≠ 配置 ${data.characters.length}`);
  if (aidSet.size !== data.armies.length) E(`armies 数量 ${aidSet.size} ≠ 配置 ${data.armies.length}`);
  if (state.roads.length !== data.roads.length) E(`roads 数量 ${state.roads.length} ≠ 配置 ${data.roads.length}`);

  for (const n of Object.values(state.nodes || {})) {
    const w = `state.nodes.${n.id}`;
    if (!NODE_TYPES.includes(n.type)) E(`${w}.type 非法`);
    if (!fidSet.has(n.owner)) E(`${w}.owner 非法`);
    if (!inRange(n.defense, 0, 100)) E(`${w}.defense 越界`);
    if (!isInt(n.food) || n.food < 0) E(`${w}.food 非法`);
    if (!isInt(n.garrison) || n.garrison < 0) E(`${w}.garrison 非法`);
  }
  for (const r of state.roads || []) {
    if (!nidSet.has(r.from) || !nidSet.has(r.to)) E(`state.roads.${r.id} 端点不存在`);
    if (!isInt(r.days) || r.days < 1 || !isInt(r.capacity) || r.capacity < 1) E(`state.roads.${r.id} days/capacity 非法`);
  }
  for (const c of Object.values(state.characters || {})) {
    const w = `state.characters.${c.id}`;
    if (!fidSet.has(c.faction)) E(`${w}.faction 非法`);
    if (!nidSet.has(c.location)) E(`${w}.location 不存在`);
    checkAttrRange(E, w, c);
    if (!inRange(c.shownLoyalty, 0, 100)) E(`${w}.shownLoyalty 越界`);
    if (typeof c.loyaltyHidden !== 'boolean') E(`${w}.loyaltyHidden 应为布尔`);
    if (!Array.isArray(c.memories)) E(`${w}.memories 应为数组`);
    for (const m of c.memories || []) {
      if (!isInt(m.turn) || !isInt(m.value) || !isInt(m.decay) || !cidSet.has(m.target) || !m.event) E(`${w}.memories 条目字段不全`);
    }
    if (!Array.isArray(c.rivals)) E(`${w}.rivals 应为数组`);
    for (const rv of c.rivals || []) if (!cidSet.has(rv)) E(`${w}.rivals 含未知人物 ${rv}`);
  }
  for (const a of Object.values(state.armies || {})) {
    const w = `state.armies.${a.id}`;
    if (!fidSet.has(a.faction)) E(`${w}.faction 非法`);
    if (!cidSet.has(a.general)) E(`${w}.general 不存在`);
    if (a.deputy !== null && !cidSet.has(a.deputy)) E(`${w}.deputy 不存在`);
    if (!isInt(a.troops) || a.troops < 0) E(`${w}.troops 非法`);
    if (!isInt(a.food) || a.food < 0) E(`${w}.food 非法`);
    if (!inRange(a.morale, 0, 100)) E(`${w}.morale 越界`);
    if (!nidSet.has(a.position) && a.position !== null) E(`${w}.position 不存在`);
    if (a.order !== null && typeof a.order !== 'string') E(`${w}.order 应为军令 id 或 null`);
    if (!Array.isArray(a.supplyDepots)) E(`${w}.supplyDepots 应为数组`);
    for (const d of a.supplyDepots || []) {
      if (!nidSet.has(d) || state.nodes[d].type !== 'depot') E(`${w}.supplyDepots 非法：${d}`);
    }
    if (typeof a.moraleCollapsed !== 'boolean') E(`${w}.moraleCollapsed 应为布尔`);
  }
  // 军令与军团互指
  const orderIds = new Set();
  for (const o of state.orders || []) {
    const w = `state.orders.${o.id}`;
    if (!o.id || orderIds.has(o.id)) E(`${w} id 缺失或重复`);
    orderIds.add(o.id);
    if (!cidSet.has(o.issuer)) E(`${w}.issuer 不存在`);
    if (!aidSet.has(o.army)) E(`${w}.army 不存在`);
    if (!ORDER_TYPES.includes(o.type)) E(`${w}.type 非法`);
    if (o.target !== null && !nidSet.has(o.target)) E(`${w}.target 不存在`);
    if (!isInt(o.issuedTurn) || !isInt(o.arriveTurn) || !isInt(o.expireTurn)) E(`${w} 回合字段应为整数`);
    if (!REACTION_TYPES.includes(o.trueAction) && o.trueAction !== null) E(`${w}.trueAction 非法`);
    if (!REACTION_TYPES.includes(o.shownAction) && o.shownAction !== null) E(`${w}.shownAction 非法`);
  }
  for (const a of Object.values(state.armies || {})) {
    if (a.order !== null && !orderIds.has(a.order)) E(`state.armies.${a.id}.order 指向不存在的军令 ${a.order}`);
  }
  for (const cv of state.convoys || []) {
    const w = `state.convoys.${cv.id}`;
    if (!fidSet.has(cv.faction)) E(`${w}.faction 非法`);
    if (!nidSet.has(cv.from) || !nidSet.has(cv.to)) E(`${w} 端点不存在`);
    if (!isInt(cv.food) || cv.food < 0) E(`${w}.food 非法`);
    if (!isInt(cv.departTurn) || !isInt(cv.arriveTurn)) E(`${w} 回合非法`);
  }
  // 事件日志
  const evById = new Map();
  let lastSeq = -1;
  for (const ev of state.eventLog || []) {
    const w = `event ${ev.id}`;
    if (!ev.id || evById.has(ev.id)) E(`${w} id 缺失或重复`);
    if (!isInt(ev.turn) || ev.turn < 0) E(`${w}.turn 非法`);
    if (!isInt(ev.seq) || ev.seq <= lastSeq) E(`${w}.seq 应严格递增`);
    lastSeq = ev.seq;
    if (!Object.values(EVENT_TYPES).includes(ev.type)) E(`${w}.type 未登记：${ev.type}`);
    if (!Array.isArray(ev.actors)) E(`${w}.actors 应为数组`);
    if (!ev.data || typeof ev.data !== 'object') E(`${w}.data 应为对象`);
    if (ev.causeId !== null && !evById.has(ev.causeId)) E(`${w}.causeId 指向不存在或更晚的事件：${ev.causeId}`);
    evById.set(ev.id, ev);
  }
  return { ok: errors.length === 0, errors };
}
