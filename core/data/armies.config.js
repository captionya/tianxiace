/* ============================================================
 * 官渡切片 · core/data/armies.config.js
 * 开局六个军团（占位数值，供审阅）。
 * - food：随军粮（与节点存粮同一单位）。每 1,000 兵每旬耗 100 粮 → 8,000 兵 4 旬粮 = 3,200。
 * - supplyDepots：所依赖的屯粮点（已确认：用配置，不用规则推导）。切片内唯一屯粮点是乌巢（袁军）。
 *   乌巢被烧（depot_burned）→ 名单含 wuchao 的军团 morale −15。
 * - 士气：张郃 70（A2 指定）；其余为占位。
 * ============================================================ */

export const armies = [
  { id: 'cao_benying',   faction: 'cao',  general: 'caocao',     deputy: null, troops: 5000,  food: 2500, morale: 82, position: 'guandu', supplyDepots: [] },
  { id: 'cao_hong',      faction: 'cao',  general: 'caohong',    deputy: null, troops: 8000,  food: 3200, morale: 76, position: 'guandu', supplyDepots: [] },
  { id: 'yuan_benying',  faction: 'yuan', general: 'yuanshao',   deputy: null, troops: 30000, food: 9000, morale: 80, position: 'liyang', supplyDepots: ['wuchao'] },
  { id: 'zhang_he',      faction: 'yuan', general: 'zhanghe',    deputy: null, troops: 12000, food: 4800, morale: 70, position: 'yangwu', supplyDepots: ['wuchao'] },
  { id: 'gao_lan',       faction: 'yuan', general: 'gaolan',     deputy: null, troops: 8000,  food: 3200, morale: 74, position: 'yangwu', supplyDepots: ['wuchao'] },
  { id: 'chunyu_qiong',  faction: 'yuan', general: 'chunyuqiong', deputy: null, troops: 10000, food: 4000, morale: 66, position: 'wuchao', supplyDepots: ['wuchao'] },
];

export default armies;
