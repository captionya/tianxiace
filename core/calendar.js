/* ============================================================
 * 官渡切片 · core/calendar.js
 * 只做「回合 → 年月旬」的纯算术换算，不读系统时间（C2）。
 * 约定：1 回合 = 1 旬 = 10 天；1 月 = 3 旬；开局（turn=1）为 rules.time.calendar 指定的年月旬。
 * turn = 0 表示「开局前的上一旬」（用于开局旧报、过期情报的日期）。
 * ============================================================ */

const CN_DIGITS = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
const MONTH_NAMES = ['正月', '二月', '三月', '四月', '五月', '六月', '七月', '八月', '九月', '十月', '十一月', '十二月'];
export const XUN_NAMES = ['上旬', '中旬', '下旬'];

/** 整数 → 中文数字（1–99 够用；更大直接返回阿拉伯数字）。 */
export function cnNumber(n) {
  if (n < 10) return CN_DIGITS[n];
  if (n === 10) return '十';
  if (n < 20) return '十' + (n % 10 ? CN_DIGITS[n % 10] : '');
  if (n < 100) return CN_DIGITS[Math.floor(n / 10)] + '十' + (n % 10 ? CN_DIGITS[n % 10] : '');
  return String(n);
}

/**
 * @param {number} turn 回合数（1 起；0 = 开局前上一旬）
 * @param {{era:string, year:number, month:number, xun:number}} calendar rules.time.calendar
 * @returns {{era:string, year:number, month:number, xun:number, label:string, short:string}}
 */
export function turnToDate(turn, calendar) {
  const t = Math.trunc(turn);
  const idx = calendar.xun + (t - 1);
  const monthShift = Math.floor(idx / 3);
  const xun = ((idx % 3) + 3) % 3;
  const m0 = (calendar.month - 1) + monthShift;
  const yearShift = Math.floor(m0 / 12);
  const month = ((m0 % 12) + 12) % 12 + 1;
  const year = calendar.year + yearShift;
  const eraYear = calendar.era + cnNumber(year) + '年';
  const short = MONTH_NAMES[month - 1] + XUN_NAMES[xun];
  return { era: calendar.era, year, month, xun, label: eraYear + short, short };
}

/** 例如：turn=1 → 「建安五年八月上旬」 */
export function turnLabel(turn, calendar) {
  return turnToDate(turn, calendar).label;
}

/** 例如：turn=1 → 「八月上旬」（界面上的时间戳、送达时间用短式） */
export function turnShortLabel(turn, calendar) {
  return turnToDate(turn, calendar).short;
}
