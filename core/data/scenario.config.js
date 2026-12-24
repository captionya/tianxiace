/* ============================================================
 * 官渡切片 · core/data/scenario.config.js
 * 开局情景：玩家势力、随机种子、开局粮队、开局情报。
 * ============================================================ */

export const scenario = {
  id: 'guandu-200-08a',
  title: '官渡切片 · 建安五年八月上旬',
  playerFaction: 'cao',
  seed: 20261224,

  /* 开局粮队（占位，可删）。结构同 Convoy；departTurn 1、arriveTurn 2：八月上旬在途，中旬到官渡。 */
  initialConvoys: [
    { id: 'convoy_cao_1', faction: 'cao', from: 'xudu', to: 'guandu', food: 1600, departTurn: 1, arriveTurn: 2, intercepted: false },
  ],

  /*
   * 开局情报（曹军视角）：
   * - yangwu：turn 1 所见（实时）——张郃、高览两部屯阳武。
   * - liyang：turn 0 所见（即七月下旬旧报，年龄 1 → 过期，界面用淡墨虚线并标「七月下旬」）。
   * - 乌巢：开局未知（不显示）；待「许攸来投」事件（T4）写入实时情报。
   * 袁军视角的开局情报留空。
   */
  initialIntel: {
    cao: {
      yangwu: {
        turn: 1, source: 'scout',
        seen: {
          owner: 'yuan', garrison: 1200,
          armies: [
            { army: 'zhang_he', general: 'zhanghe', troops: 12000 },
            { army: 'gao_lan', general: 'gaolan', troops: 8000 },
          ],
        },
      },
      liyang: {
        turn: 0, source: 'scout',
        seen: {
          owner: 'yuan', garrison: 2600,
          armies: [
            { army: 'yuan_benying', general: 'yuanshao', troops: 30000 },
          ],
        },
      },
    },
    yuan: {},
  },
};

export default scenario;
