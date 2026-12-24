/* ============================================================
 * 官渡切片 · core/rng.js
 * 带种子的线性同余生成器（与旧版同族）：状态只存在 state.rngState（C3）。
 * 不读系统时间、不用无序随机（C2）。同一 State 同一种子 → 同一序列。
 * ============================================================ */

/** 把任意整数种子规范成 32 位无符号数；0 会被替换为 1，保证序列不退化。 */
export function seedState(seed) {
  const s = (Number(seed) >>> 0);
  return s === 0 ? 1 : s;
}

/** 取下一个 [0, 1) 浮点数，并推进 state.rngState。 */
export function nextRandom(state) {
  state.rngState = (Math.imul(1664525, state.rngState | 0) + 1013904223) | 0;
  return (state.rngState >>> 0) / 4294967296;
}

/** [min, max] 闭区间整数。 */
export function nextInt(state, min, max) {
  if (max < min) return min;
  return min + Math.floor(nextRandom(state) * (max - min + 1));
}

/** 百分概率：percent ∈ [0, 100]，percent ≥ 100 必中，≤ 0 必不中。 */
export function chance(state, percent) {
  if (percent >= 100) return true;
  if (percent <= 0) return false;
  return nextRandom(state) * 100 < percent;
}

/**
 * 按权重抽一个 key。
 * @param {{key:string, weight:number}[]} items 权重 ≤ 0 的项不参与抽取（全为 0 时退化为按顺序取第一个）
 */
export function pickWeighted(state, items) {
  let total = 0;
  for (const it of items) if (it.weight > 0) total += it.weight;
  if (total <= 0) return items.length ? items[0].key : null;
  let r = nextRandom(state) * total;
  for (const it of items) {
    if (it.weight <= 0) continue;
    r -= it.weight;
    if (r < 0) return it.key;
  }
  for (let i = items.length - 1; i >= 0; i--) if (items[i].weight > 0) return items[i].key;
  return null;
}
