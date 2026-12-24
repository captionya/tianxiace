/* ============================================================
 * 官渡切片 · core/data/map.config.js
 * 节点与道路（占位数值，供审阅）。
 * Node.pos 只给界面排图用（844×390 视口），规则层不读。
 * ============================================================ */

export const nodes = [
  { id: 'yecheng', name: '邺城',     type: 'city',  owner: 'yuan', defense: 58, food: 3600,  garrison: 3000, pos: { x: 452, y: 84 } },
  { id: 'liyang',  name: '黎阳',     type: 'camp',  owner: 'yuan', defense: 38, food: 4200,  garrison: 2600, pos: { x: 366, y: 134 } },
  { id: 'baima',   name: '白马',     type: 'ford',  owner: 'cao',  defense: 20, food: 400,   garrison: 600,  pos: { x: 504, y: 154 } },
  { id: 'yanjin',  name: '延津',     type: 'ford',  owner: 'cao',  defense: 20, food: 350,   garrison: 500,  pos: { x: 296, y: 164 } },
  { id: 'yangwu',  name: '阳武',     type: 'camp',  owner: 'yuan', defense: 30, food: 900,   garrison: 1200, pos: { x: 342, y: 220 } },
  { id: 'wuchao',  name: '乌巢',     type: 'depot', owner: 'yuan', defense: 14, food: 12000, garrison: 2000, pos: { x: 470, y: 244 } },
  { id: 'guandu',  name: '官渡曹营', type: 'camp',  owner: 'cao',  defense: 42, food: 1800,  garrison: 1500, pos: { x: 222, y: 284 } },
  { id: 'xudu',    name: '许都',     type: 'city',  owner: 'cao',  defense: 62, food: 5200,  garrison: 2500, pos: { x: 190, y: 356 } },
];

/** 道路：days = 路程天数（行军每旬推进 10 天；R1 送达延迟 = ceil(days/10)）；capacity = 每旬可并行通过的粮队/行军单位数 */
export const roads = [
  { id: 'yecheng-liyang', from: 'yecheng', to: 'liyang', days: 2, capacity: 2 },
  { id: 'liyang-baima',   from: 'liyang',  to: 'baima',  days: 2, capacity: 1 }, // 渡黄河（白马津）
  { id: 'liyang-yanjin',  from: 'liyang',  to: 'yanjin', days: 2, capacity: 2 }, // 渡黄河（延津）
  { id: 'yanjin-yangwu',  from: 'yanjin',  to: 'yangwu', days: 1, capacity: 2 },
  { id: 'yangwu-guandu',  from: 'yangwu',  to: 'guandu', days: 2, capacity: 2 },
  { id: 'yangwu-wuchao',  from: 'yangwu',  to: 'wuchao', days: 2, capacity: 2 }, // 袁军粮道
  { id: 'wuchao-guandu',  from: 'wuchao',  to: 'guandu', days: 3, capacity: 1 }, // 曹军奇袭路线（官渡→乌巢）
  { id: 'guandu-xudu',    from: 'guandu',  to: 'xudu',   days: 3, capacity: 2 }, // 曹军粮道
];

export default { nodes, roads };
