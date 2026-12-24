/* ============================================================
 * 官渡切片 · core/adjudicate.js
 * 补充规则（已确认）：进谏由「发令人」裁决。
 * - 发令人是玩家 → 由玩家选（本文件不参与）
 * - 发令人是 NPC → 读【发令人自己】的 judgement 与 pride，加种子随机
 *   采纳率(%) = clamp( base + judgementWeight × (judgement − judgementCenter)
 *                        + prideWeight × (pride − prideCenter),  minPercent, maxPercent )
 *   即：判断 +1 点 → 采纳率 +0.8 个百分点；骄傲 +1 点 → 采纳率 −0.6 个百分点。
 *   采纳 → 撤销原令，改为主将建议的行动；驳回 → loyalty −5，再在其余可选反应里选。
 * 注意：读的是发令人，不是主将（张郃的 pride 不参与这个公式）。
 * ============================================================ */
import { CoreError } from './errors.js';
import { chance } from './rng.js';

/** 取 NPC 裁决参数；配置缺失直接抛错（不悄悄用默认值）。 */
function npcRule(rules) {
  const npc = rules?.r3?.remonstrateAdjudication?.npc;
  if (!npc) throw new CoreError('ADJUDICATION_CONFIG_MISSING', 'rules.r3.remonstrateAdjudication.npc 缺失');
  return npc;
}

/**
 * 【发令人】的进谏采纳率（百分数，浮点，未取整）。
 * @param {{judgement:number, pride:number}} issuer 发令人（Character 或 {judgement, pride}）
 * @param {object} rules data.rules
 * @returns {number} 例如曹操 48.8、袁绍 10.4
 */
export function npcAdoptPercent(issuer, rules) {
  if (!issuer || typeof issuer.judgement !== 'number' || typeof issuer.pride !== 'number') {
    throw new CoreError('ADJUDICATION_ISSUER_INVALID', '裁决人需要 judgement 与 pride 两项数值');
  }
  const n = npcRule(rules);
  const raw = n.baseAdoptPercent
    + n.judgementWeight * (issuer.judgement - n.judgementCenter)
    + n.prideWeight * (issuer.pride - n.prideCenter);
  const clamped = Math.min(n.maxPercent, Math.max(n.minPercent, raw));
  return Math.round(clamped * 100) / 100;
}

/**
 * NPC 发令人是否采纳进谏（消耗一次 state.rngState；回放读日志不重算）。
 * @returns {{adopted:boolean, percent:number, issuerId:string}}
 */
export function npcAdjudicateRemonstrance(state, issuerId, rules) {
  const issuer = state.characters?.[issuerId];
  if (!issuer) throw new CoreError('ADJUDICATION_ISSUER_INVALID', `裁决人不存在：${issuerId}`);
  const percent = npcAdoptPercent(issuer, rules);
  const adopted = chance(state, percent);
  return { adopted, percent, issuerId };
}
