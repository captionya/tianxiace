/* ============================================================
 * 官渡切片 · core/data/rules.config.js
 * 全部可调数值集中在此（C5）。括号内数字为占位值，T4/T5 允许整表校准，
 * 但禁止针对某一个人物/军团写特例（例如不得为张郃单独设参数）。
 * ============================================================ */

export const rules = {
  id: 'guandu-rules-v1',

  /* ---------- 时间与流水线（工单一 三） ---------- */
  time: {
    startTurn: 1,
    daysPerTurn: 10,      // 1 旬 = 10 天；行军「每旬累计推进 10 天」（已确认）
    turnsPerMonth: 3,     // 一月三旬
    calendar: { era: '建安', year: 5, month: 8, xun: 0 }, // 建安五年八月上旬；xun: 0上旬 1中旬 2下旬
    // 每旬依次执行（T2 流水线按此顺序）
    pipeline: [
      '天时',            // 本期留空
      '军令与情报送达',   // R1
      '各方提交意图',     // R2–R4、下达/生效
      '行军',            // T3
      '运粮与消耗',       // R5
      '战斗',            // R6、R7、烧粮
      '事件链结算',       // 补给扣减、叛离等
      '记忆与情报更新',   // R8、情报
    ],
    eventChainMaxDepth: 8,
  },

  attributes: { min: 0, max: 100 },

  /* ---------- R1 军令送达 ---------- */
  r1: {
    sameNodeSameTurn: true,   // 同节点当旬到达（已确认）
    daysPerTurn: 10,          // 否则 送达延迟(旬) = ceil(路程天数 / 10)
    minTurns: 1,              // 至少 1 旬
  },

  /* ---------- R2 合法行动评分 ---------- */
  r2: {
    rangeMin: 0,
    rangeMax: 100,
    weights: { win: 55, loss: 30, food: 15 }, // 三项权重之和 100
    // 谨慎高：损失权重加大（caution ≥ 阈值后，loss 权重按线性升到最大系数）
    cautionLoss: { threshold: 60, factorAtThreshold: 1.0, factorAtHundred: 2.2 },
    // 「能当旬联系发令人」：主将与发令人同节点，或军令本旬送达（R3 进谏条件共用）
    contact: { sameNode: true, deliveredThisTurn: true },
  },

  /* ---------- R3 五种反应 ---------- */
  r3: {
    remonstrate: { minDissent: 40 },                       // 异议 ≥ 40 且能当旬联系发令人
    half: { minDissent: 40, maxLoyaltyExclusive: 60 },     // 异议 ≥ 40 且 loyalty < 60
    own: { minDissent: 60, minPride: 60, expiredOrderAlsoOk: true }, // 异议 ≥ 60 且 (pride ≥ 60 或军令过期)
    defect: {
      maxLoyaltyExclusive: 30,        // loyalty < 30
      requireAdjacentReceiver: true,  // 有接收方在相邻节点（相邻节点上有非本方势力驻军/节点）
      requireTriggerThisTurn: true,   // 本旬有触发事件（见 defectTriggers）
    },
    remonstrateRejected: { loyaltyDelta: -5 },             // 进谏被驳回：loyalty −5，然后在其余选项中再选
    // 补充规则（已确认）：进谏由发令人裁决。玩家是发令人 → 玩家选；NPC → 按 pride、judgement + 种子随机
    remonstrateAdjudication: {
      npc: {
        baseAdoptPercent: 30,
        // 采纳率(%) = clamp(base + judgementWeight×(judgement−centre) + prideWeight×(pride−centre), min, max)
        // 读的是【发令人】的 judgement 与 pride（不是主将）。实算：曹操 48.8%，袁绍 10.4%。
        judgementWeight: 0.8,   // 每比中心高 1 点，采纳率 +0.8 个百分点
        judgementCenter: 50,
        prideWeight: -0.6,      // 每比中心高 1 点，采纳率 −0.6 个百分点
        prideCenter: 50,
        minPercent: 5,
        maxPercent: 90,
      },
      adoptEffect: 'cancelOrderAndTakeSuggestion', // 采纳：撤销原令，改为主将建议的行动
    },
  },

  /* ---------- R4 规则 AI（权重 + 种子随机抽取） ----------
   * 只对「当前可选」的反应计算权重；权重 = max(floor, base + Σ coef × 变量)。
   * 变量：dissent(0–100)、loyaltyBelow60 = max(0, 60 − loyalty)、
   *       prideAbove60 = max(0, pride − 60)、loyaltyBelow30 = max(0, 30 − loyalty)、
   *       triggerCount = 本旬该军团触发事件数。
   */
  r4: {
    floor: 0.5,
    weights: {
      comply: { base: 40, coef: { dissent: -0.35 } },
      remonstrate: { base: 6, coef: { dissent: 0.50, prideAbove60: 0.10 } },
      half: { base: 4, coef: { dissent: 0.25, loyaltyBelow60: 0.60 } },
      own: { base: 3, coef: { prideAbove60: 0.50, dissent: 0.30 } },
      defect: { base: 2, coef: { loyaltyBelow30: 1.60, triggerCount: 4 } },
    },
  },

  /* ---------- R5 后勤 ---------- */
  r5: {
    foodPerThousandPerXun: 100,   // 每 1,000 兵每旬耗粮 100（向上取整）；「可支几旬」= floor(food / 每旬耗粮)
    depotBurnedMoraleDelta: -15,  // 屯粮被烧：依赖它的军团（Army.supplyDepots 含该节点）
    starvedMoraleDelta: -20,      // 断粮每旬
    starvedTroopLossRate: 0.10,   // 断粮每旬兵力流失 10%
    routMorale: 0,                // morale ≤ 0 → 溃散（移出地图）
    moraleCollapseBelow: 30,      // 首次跌破 30 → 触发 morale_collapse（仅一次，记在 Army.moraleCollapsed）
    depotBurnedOnAttackOnly: true,// 只有 attack 攻下 depot 才触发（无守军也算）；弃守不算
    depotFoodNoRecovery: true,    // food 清零后不自动恢复
  },

  /* ---------- R6 战斗 ---------- */
  r6: {
    maxRoundsPerXun: 3,
    casualtyK: 0.35,              // 每轮：损失_A = 兵_A × k × 战力_B / (战力_A + 战力_B)（已确认 k=0.35 占位）
    halfCommitRatio: 0.5,         // half：投入兵力 × 0.5
    halfCasualtyRatio: 0.5,       // half：只有投入的一半减员（已确认）
    retreatBelowMorale: 30,       // 士气 < 30 的一方撤退
    // 战力 = 兵力 × (0.5 + morale/200) × (1 + (command−50)/200) × 地形防御系数
    power: { base: 0.5, moraleDivisor: 200, commandCenter: 50, commandDivisor: 200 },
    terrainDefenseByType: { city: 1.30, camp: 1.15, ford: 1.00, depot: 0.90 },
  },

  /* ---------- R7 归罪 ---------- */
  r7: {
    probabilityPercent: 40,   // 占位：须与 R4 权重一起在 T5 校准到 A4（烧乌巢 10%–70%，未烧 <5%）
    loyaltyDelta: -25,
    requireRivalBesideLord: true, // 政敌（rivals）与君主同节点
  },

  /* ---------- R8 忠诚显示 ---------- */
  r8: {
    newDefectorHiddenTurns: 6,  // 新降将 loyaltyHidden=true 持续 6 旬
    hiddenLabel: '未明',         // 已确认：新降将隐藏期（loyaltyHidden=true）只显示「未明」，不显示数值也不显示上次所见值
    neverSeenLabel: '未知',      // 工单一 R8 原文：从未见过显示「未知」
    staleShowDate: true,        // 见过但非当前（loyaltyHidden=false）：显示最后所见值 + 日期
  },

  /* ---------- 触发事件（defect 条件之一，已确认清单） ---------- */
  defectTriggers: ['blamed', 'depot_burned', 'supply_cut', 'morale_collapse'],

  /* ---------- 情报新旧（界面显示口径） ---------- */
  intel: {
    staleAfterTurns: 1,   // 情报年龄 = 当前回合 − 情报回合，≥ 1 即「过期」（淡墨虚线 + 标注日期）；无记录 = 未知，不显示
  },
};

export default rules;
