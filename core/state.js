/* ============================================================
 * 官渡切片 · core/state.js
 * GameState 结构：只由配置数据构造（C5），不读外部状态（C2）。
 * 存档序列化 / 时间流水线在 T2；本文件只负责「开局长什么样」。
 * ============================================================ */
import { SCHEMA_VERSION } from './constants.js';
import { seedState } from './rng.js';

/** 结构化深拷贝（只用于纯数据：对象/数组/原始值）。 */
export function deepClone(value) {
  if (value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map(deepClone);
  const out = {};
  for (const k of Object.keys(value)) out[k] = deepClone(value[k]);
  return out;
}

/**
 * 由配置数据构造开局 GameState。
 * @param {object} data core/data 导出的 DATA
 * @param {{seed?:number}} [options]
 * @returns {object} GameState
 */
export function createInitialState(data, options = {}) {
  const { rules, factions, nodes, roads, characters, armies, scenario } = data;
  const seed = options.seed !== undefined ? options.seed : scenario.seed;

  const state = {
    version: SCHEMA_VERSION,
    scenario: scenario.id,
    player: scenario.playerFaction,
    turn: rules.time.startTurn,
    rngState: seedState(seed),

    factions: {},      // { [factionId]: Faction }
    nodes: {},         // { [nodeId]: Node }
    roads: [],         // Road[]
    characters: {},    // { [charId]: Character }
    armies: {},        // { [armyId]: Army }
    orders: [],        // Order[]
    convoys: [],       // Convoy[]
    intel: {},         // { [factionId]: { [nodeId]: IntelEntry } }
    eventLog: [],      // Event[]

    counters: { event: 1, order: 1, convoy: 1 }, // 各类 id 自增器（保证回放一致）
    flags: {},         // 情景/一次性标记，如 { xuyouDefected: true }
  };

  for (const f of factions) {
    state.factions[f.id] = {
      id: f.id, name: f.name, lord: f.lord, capital: f.capital, color: f.color,
    };
  }

  for (const n of nodes) {
    state.nodes[n.id] = {
      id: n.id, name: n.name, type: n.type, owner: n.owner,
      defense: n.defense, food: n.food, garrison: n.garrison,
    };
  }

  for (const r of roads) {
    state.roads.push({ id: r.id, from: r.from, to: r.to, days: r.days, capacity: r.capacity });
  }

  for (const c of characters) {
    state.characters[c.id] = {
      id: c.id, name: c.name, title: c.title, faction: c.faction, location: c.location,
      loyalty: c.loyalty,
      shownLoyalty: c.shownLoyalty !== undefined ? c.shownLoyalty : c.loyalty,
      loyaltyHidden: !!c.loyaltyHidden,
      ambition: c.ambition, pride: c.pride, caution: c.caution,
      righteousness: c.righteousness, command: c.command, judgement: c.judgement,
      memories: [],                 // Memory[]
      rivals: (c.rivals || []).slice(), // 政敌（人物 id）
    };
  }

  for (const a of armies) {
    state.armies[a.id] = {
      id: a.id, faction: a.faction, general: a.general, deputy: a.deputy || null,
      troops: a.troops, food: a.food, morale: a.morale,
      position: a.position,         // 所在节点 id（行军中为出发节点，途中信息记在 Order/事件里，T3 定）
      order: null,                  // 当前生效的军令 id；无则 null
      supplyDepots: (a.supplyDepots || []).slice(), // 依赖的屯粮点节点 id
      moraleCollapsed: false,       // 是否已触发过 morale_collapse（首次跌破 30，仅一次）
    };
  }

  for (const cv of scenario.initialConvoys || []) {
    state.convoys.push({
      id: cv.id, faction: cv.faction, from: cv.from, to: cv.to, food: cv.food,
      departTurn: cv.departTurn, arriveTurn: cv.arriveTurn, intercepted: !!cv.intercepted,
    });
  }

  state.intel = deepClone(scenario.initialIntel || {});

  return state;
}

/** 两个节点间是否有直接道路（返回 Road 或 null）。 */
export function roadBetween(state, a, b) {
  for (const r of state.roads) {
    if ((r.from === a && r.to === b) || (r.from === b && r.to === a)) return r;
  }
  return null;
}

/** 相邻节点 id 列表（沿道路一步可达）。 */
export function neighborsOf(state, nodeId) {
  const out = [];
  for (const r of state.roads) {
    if (r.from === nodeId) out.push(r.to);
    else if (r.to === nodeId) out.push(r.from);
  }
  return out;
}

/** 某军团每旬耗粮（R5：每 1,000 兵每旬 100 粮，向上取整）。 */
export function armyUpkeep(troops, rules) {
  return Math.ceil((troops / 1000) * rules.r5.foodPerThousandPerXun);
}

/** 某军团当前随军粮「可支几旬」（界面统一口径：只显示旬数，不混用单位）。 */
export function armyFoodXun(army, rules) {
  const need = armyUpkeep(army.troops, rules);
  if (need <= 0) return Infinity;
  return Math.floor(army.food / need);
}
