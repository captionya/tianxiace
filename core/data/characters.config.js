/* ============================================================
 * 官渡切片 · core/data/characters.config.js
 * 10 位人物（占位数值，0–100 整数，供审阅）。
 * 张郃：loyalty 55 / pride 50 / caution 75（A2 指定初始值，不得改）。
 * location 表示开局所在节点；随军团行动的武将 location 与军团 position 一致。
 * ============================================================ */

export const characters = [
  {
    id: 'caocao', name: '曹操', title: '主公', faction: 'cao', location: 'guandu',
    loyalty: 100, ambition: 88, pride: 72, caution: 78, righteousness: 58, command: 93, judgement: 90,
    rivals: [],
  },
  {
    id: 'xunyu', name: '荀彧', title: '尚书令', faction: 'cao', location: 'xudu',
    loyalty: 95, ambition: 18, pride: 42, caution: 70, righteousness: 93, command: 46, judgement: 94,
    rivals: [],
  },
  {
    id: 'xunyou', name: '荀攸', title: '军师', faction: 'cao', location: 'guandu',
    loyalty: 92, ambition: 22, pride: 40, caution: 74, righteousness: 86, command: 60, judgement: 93,
    rivals: [],
  },
  {
    id: 'caohong', name: '曹洪', title: '护军营督', faction: 'cao', location: 'guandu',
    loyalty: 90, ambition: 30, pride: 56, caution: 48, righteousness: 72, command: 75, judgement: 54,
    rivals: [],
  },
  {
    id: 'yuanshao', name: '袁绍', title: '主公', faction: 'yuan', location: 'liyang',
    loyalty: 100, ambition: 96, pride: 88, caution: 38, righteousness: 32, command: 72, judgement: 54,
    rivals: [],
  },
  {
    id: 'zhanghe', name: '张郃', title: '宁国中郎将', faction: 'yuan', location: 'yangwu',
    loyalty: 55, ambition: 45, pride: 50, caution: 75, righteousness: 55, command: 82, judgement: 70,
    rivals: ['guotu'],
  },
  {
    id: 'gaolan', name: '高览', title: '偏将军', faction: 'yuan', location: 'yangwu',
    loyalty: 58, ambition: 40, pride: 52, caution: 62, righteousness: 50, command: 78, judgement: 58,
    rivals: ['guotu'],
  },
  {
    id: 'chunyuqiong', name: '淳于琼', title: '屯粮都尉', faction: 'yuan', location: 'wuchao',
    loyalty: 70, ambition: 36, pride: 60, caution: 24, righteousness: 40, command: 58, judgement: 30,
    rivals: [],
  },
  {
    id: 'guotu', name: '郭图', title: '谋士', faction: 'yuan', location: 'liyang',
    loyalty: 64, ambition: 62, pride: 66, caution: 44, righteousness: 20, command: 40, judgement: 48,
    rivals: ['zhanghe', 'gaolan'],
  },
  {
    id: 'xuyou', name: '许傇', title: '谋士', faction: 'yuan', location: 'liyang',
    loyalty: 35, ambition: 56, pride: 70, caution: 38, righteousness: 24, command: 36, judgement: 76,
    rivals: ['guotu'],
  },
];

export default characters;
