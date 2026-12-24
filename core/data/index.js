/* 官渡切片 · 配置数据总入口。规则层只从这里读静态数据（C5）。 */
import { rules } from './rules.config.js';
import { factions } from './factions.config.js';
import { nodes, roads } from './map.config.js';
import { characters } from './characters.config.js';
import { armies } from './armies.config.js';
import { scenario } from './scenario.config.js';

export const DATA = { rules, factions, nodes, roads, characters, armies, scenario };
export default DATA;
