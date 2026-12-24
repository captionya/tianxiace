#!/usr/bin/env node
/* ============================================================
 * tools/check_core.mjs —— core/ 的硬闸门（C1/C2/C3/C5 自检）
 * 用法：node tools/check_core.mjs   （或 npm run check）
 * 1) 静态扫描：core/** 禁止 DOM / 网络 / 系统时间 / Math.random / 包外 import
 * 2) 配置校验：validateData(DATA)
 * 3) 开局状态：createInitialState + validateState + 确定性（同种子同结果）
 * 4) 日历与口径抽查（建安五年八月上旬、可支旬数、R1 送达）
 * ============================================================ */
import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs';
import { join, relative, resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const CORE = join(ROOT, 'core');

const fail = [];
const warn = [];
const info = [];

/* ---------- 1) 静态扫描 ---------- */
function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.(m?js)$/.test(name)) out.push(p);
  }
  return out;
}

/** 去掉注释与字符串/模板字面量（保留换行，避免行号错位）；同时把内容换成空格。 */
function stripCode(src) {
  let out = '';
  let i = 0;
  const n = src.length;
  const blank = (s) => s.replace(/[^\n]/g, ' ');
  while (i < n) {
    const c = src[i];
    const c2 = src[i + 1];
    if (c === '/' && c2 === '/') {
      let j = i; while (j < n && src[j] !== '\n') j++;
      out += blank(src.slice(i, j)); i = j; continue;
    }
    if (c === '/' && c2 === '*') {
      let j = i + 2; while (j < n && !(src[j] === '*' && src[j + 1] === '/')) j++;
      j = Math.min(n, j + 2);
      out += blank(src.slice(i, j)); i = j; continue;
    }
    if (c === '\'' || c === '"' || c === '`') {
      let j = i + 1;
      while (j < n) {
        if (src[j] === '\\') { j += 2; continue; }
        if (src[j] === c) { j++; break; }
        j++;
      }
      out += blank(src.slice(i, j)); i = j; continue;
    }
    out += c; i++;
  }
  return out;
}

const BANNED = [
  ['DOM', /\b(document|window|globalThis|navigator|HTMLElement|Image|Audio|canvas|alert|confirm|prompt)\b/],
  ['存储', /\b(localStorage|sessionStorage|indexedDB|caches|openDatabase)\b/],
  ['网络', /\b(fetch|XMLHttpRequest|WebSocket|EventSource|sendBeacon|importScripts)\b/],
  ['系统时间', /\b(Date|performance|setTimeout|setInterval|setImmediate|requestAnimationFrame)\b/],
  ['无序随机', /\bcrypto\b|Math\s*\.\s*random\b/],
  ['宿主环境', /\b(process|require|Buffer|__dirname|__filename)\b/],
  ['动态求值', /\b(eval|Function)\s*\(|new\s+Function\b/],
];

const files = walk(CORE);
for (const f of files) {
  const rel = relative(ROOT, f);
  const src = readFileSync(f, 'utf8');
  const code = stripCode(src);
  for (const [label, re] of BANNED) {
    const lines = code.split('\n');
    lines.forEach((ln, idx) => {
      const m = ln.match(re);
      if (m) fail.push(`[C2 ${label}] ${rel}:${idx + 1} 出现禁止标识 ${m[0]}`);
    });
  }
  // import 只能在 core/ 内部相对引用
  const importRe = /(?:^|\n)\s*(?:import|export)\s+(?:[^'"]*?\s+from\s+)?['"]([^'"]+)['"]/g;
  let m;
  while ((m = importRe.exec(src))) {
    const spec = m[1];
    if (!spec.startsWith('./') && !spec.startsWith('../')) {
      fail.push(`[C1] ${rel} 引用了 core 之外或非相对路径的模块：${spec}`);
      continue;
    }
    const target = resolve(dirname(f), spec);
    if (!target.startsWith(CORE)) fail.push(`[C1] ${rel} 的 import 越出 core/：${spec}`);
    else if (!existsSync(target)) fail.push(`[C1] ${rel} 的 import 不存在：${spec}`);
  }
}

/* ---------- 2)–4) 运行时校验 ---------- */
const core = await import(pathToFileURL(join(CORE, 'index.js')).href);
const {
  DATA, validateData, validateState, createInitialState, nextRandom, seedState,
  turnToDate, armyUpkeep, armyFoodXun, roadBetween,
  SCHEMA_VERSION, DEFECT_TRIGGERS, REACTION_TYPES, NODE_TYPES, ORDER_TYPES,
} = core;

const { rules, factions, nodes, roads, characters, armies, scenario } = DATA;

const vd = validateData(DATA);
if (!vd.ok) for (const e of vd.errors) fail.push(`[配置] ${e}`);

let state = null;
if (vd.ok) {
  const s1 = createInitialState(DATA);
  const s2 = createInitialState(DATA);
  state = s1;
  if (JSON.stringify(s1) !== JSON.stringify(s2)) fail.push('[确定性] 同种子两次 createInitialState 结果不一致');
  const vs = validateState(s1, DATA);
  if (!vs.ok) for (const e of vs.errors) fail.push(`[状态] ${e}`);

  // RNG 确定性
  const r1 = [1, 2, 3, 4, 5].map(() => nextRandom(s1));
  const r2 = [1, 2, 3, 4, 5].map(() => nextRandom(s2));
  if (r1.join() !== r2.join()) fail.push('[C3] 同种子两次随机序列不一致');
  if (new Set(r1).size < 4) fail.push('[C3] 随机序列疑似退化');
  const s3 = createInitialState(DATA, { seed: scenario.seed + 1 });
  const r3 = [1, 2, 3, 4, 5].map(() => nextRandom(s3));
  if (r1.join() === r3.join()) warn.push('[C3] 不同种子产生了相同前 5 个随机数（概率极低，请检查种子）');

  // 日历抽查
  const cal = rules.time.calendar;
  const checks = [
    [1, '建安五年八月上旬'], [2, '建安五年八月中旬'], [3, '建安五年八月下旬'],
    [4, '建安五年九月上旬'], [7, '建安五年十月上旬'], [10, '建安五年十一月上旬'],
    [13, '建安五年十二月上旬'], [16, '建安六年正月上旬'], [0, '建安五年七月下旬'],
  ];
  for (const [t, want] of checks) {
    const got = turnToDate(t, cal).label;
    if (got !== want) fail.push(`[日历] turn ${t}: 期望「${want}」，实际「${got}」`);
  }

  // 口径抽查（与 U0 样张对照）
  const chk = [
    ['曹洪部每旬耗粮', armyUpkeep(8000, rules), 800],
    ['曹洪部可支旬数', armyFoodXun(s1.armies.cao_hong, rules), 4],
    ['张郃部可支旬数', armyFoodXun(s1.armies.zhang_he, rules), 4],
    ['袁绍部可支旬数', armyFoodXun(s1.armies.yuan_benying, rules), 3],
    ['乌巢被烧 morale 扣减', rules.r5.depotBurnedMoraleDelta, -15],
    ['R6 减员系数 k', rules.r6.casualtyK, 0.35],
  ];
  for (const [name, got, want] of chk) if (got !== want) fail.push(`[口径] ${name}: 期望 ${want}，实际 ${got}`);
  const rw = roadBetween(s1, 'guandu', 'wuchao');
  if (!rw) fail.push('[地图] 官渡—乌巢 道路缺失');
  else {
    const turns = Math.max(rules.r1.minTurns, Math.ceil(rw.days / rules.r1.daysPerTurn));
    info.push(`官渡→乌巢：路程 ${rw.days} 天 → R1 送达延迟 ${turns} 旬（当旬下达，下一旬送达）`);
  }
  // A2 初始值核对
  const zh = s1.characters.zhanghe; const za = s1.armies.zhang_he;
  if (zh.loyalty !== 55 || zh.pride !== 50 || zh.caution !== 75 || za.morale !== 70) fail.push('[A2] 张郃初始值不符：loyalty 55 / pride 50 / caution 75 / morale 70');
  // 触发事件清单核对
  if (JSON.stringify(rules.defectTriggers) !== JSON.stringify(DEFECT_TRIGGERS)) fail.push('[规则] rules.defectTriggers 与 constants.DEFECT_TRIGGERS 不一致');
  for (const id of ['wuchao']) {
    if (s1.nodes[id]?.type !== 'depot') fail.push(`[地图] ${id} 应为 depot`);
  }
  const armiesByFaction = {};
  for (const a of Object.values(s1.armies)) armiesByFaction[a.faction] = (armiesByFaction[a.faction] || 0) + 1;
  info.push(`势力 ${factions.length}｜节点 ${nodes.length}（${NODE_TYPES.map((t) => t + ' ' + nodes.filter((n) => n.type === t).length).join('，')}）｜道路 ${roads.length}｜人物 ${characters.length}｜军团 ${armies.length}（${Object.entries(armiesByFaction).map(([k, v]) => k + ' ' + v).join('，')}）`);
  info.push(`事件类型 ${Object.keys(core.EVENT_TYPES).length} 种｜反应 ${REACTION_TYPES.join('/')}｜军令 ${ORDER_TYPES.join('/')}｜版本 ${SCHEMA_VERSION}｜种子 ${scenario.seed}`);
}

/* ---------- 输出 ---------- */
console.log('== check_core ==');
console.log(`扫描 core/ 文件 ${files.length} 个`);
for (const l of info) console.log('  ·', l);
for (const w of warn) console.log('  ! 警告：', w);
if (fail.length) {
  console.log(`\n失败 ${fail.length} 项：`);
  for (const e of fail) console.log('  ✗', e);
  process.exit(1);
}
console.log('\n全部通过：C2 静态扫描 0 违规；配置与开局状态校验通过；同种子确定性通过。');

/* ---------- 5) 串跑 T2 自检（事件日志 / 流水线 / 存档 / 进谏裁决）：CI 的 check 任务因此无需改动 ---------- */
await import(pathToFileURL(join(ROOT, 'tools', 'check_t2.mjs')).href);
