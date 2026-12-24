# 天下策 · 三国沙盘（官渡切片）

以曹操视角游玩的官渡切片 Demo。规则内核为纯 JS（ESM，`core/`），无界面、可独立校验；界面、演武与安卓壳在后续阶段接入。版本 **v1.1.4**。

## 目录

```
guandu/
├─ core/                 规则内核（纯 ESM，禁 DOM/网络/系统时间/Math.random）
│  ├─ constants.js       枚举与名字（事件/军令/反应/节点类型…）
│  ├─ rng.js             种子 RNG（LCG，状态随存档走）
│  ├─ calendar.js        旬 ↔ 建安年月旬 换算
│  ├─ state.js           createInitialState / 可支旬数 / 道路查询
│  ├─ validate.js        validateData / validateState
│  ├─ errors.js          CoreError（带稳定 code）
│  ├─ events.js          appendEvent / getCauseChain / 原因链深度
│  ├─ pipeline.js        runPipeline / endTurn / runTurns（8 段钩子骨架）
│  ├─ save.js            serializeState / deserializeState / inspectSave
│  ├─ adjudicate.js      npcAdoptPercent / npcAdjudicateRemonstrance（进谏裁决公式）
│  ├─ index.js           唯一出口
│  └─ data/              六份配置：rules / factions / map / characters / armies / scenario
├─ tools/
│  ├─ check_core.mjs     硬闸门：C2 静态扫描 + 配置/状态校验 + 确定性 + 口径抽查（末尾串跑 check_t2）
│  ├─ check_t2.mjs       T2 自检：事件账本 / 8 段流水线 / 存档读档 / 进谏裁决公式
│  ├─ check_app.mjs      app/ 壳静态检查（无外链 / 配置固定 / 版本一致）
│  └─ shoot_mockups.py   U0 样张截图脚本（@2x，Playwright）
├─ docs/
│  ├─ T0-现有代码评估.md
│  ├─ T1-数据结构与配置.md   字段字典、开局数值表、占位数值台账
│  ├─ T2-时间流水线-事件日志-存档.md
│  └─ 签名密钥与发版.md     工单三 #2/#3：固定签名生成、Secrets、手机操作
├─ mockups/              U0 两张静态样张（竖屏军帐对话 / 横屏舆图，假数据）
└─ package.json          npm run check
```

## 校验

需要 Node ≥ 18（本机 v22）：

```
node tools/check_core.mjs
```

零依赖、零安装。通过时退出码 0。任何对 `core/data/*.config.js` 或 `core/*.js` 的修改都要先过这一关。

## 约束（来自工单一 C1–C5）

- `core/` 不引用任何外部包，只相对 import `core/` 内部文件；界面与测试只通过 `core/index.js` 取能力。
- `core/` 不使用 `Date`、`Math.random`、`document/window`、`fetch`、`localStorage` 等（由 `check_core.mjs` 剥注释/字符串后逐行扫描）。
- 全部规则数值集中在 `core/data/rules.config.js`；禁止针对具体人物/军团写特例（张郃倒戈率靠 R4/R7 参数校准达成，配置里没有「张郃专用」分支）。
- 事件溯源：一切状态变化先写 `state.eventLog`，`causeId` 只能指向更早的事件（原因链）。存档结构版本见 `SCHEMA_VERSION = 'guandu-1'`；旧版 `tianxiace.v3.save` 不迁移。

## 阶段与当前进度

| 步 | 内容 | 状态 |
|---|---|---|
| T0 | 评估旧版 v1.1.3 可保留/可废弃部分、迁移风险 | 已交付（`docs/T0-现有代码评估.md`） |
| U0 | 两张静态样张（假数据、SVG 手绘、无外链） | 已交付（`mockups/`） |
| T1 | 数据结构与配置文件 + 字段说明 | 已完成（`core/` + `docs/T1-数据结构与配置.md`） |
| T2 | 时间流水线、事件日志、存档读档 | **本版完成**（`core/events.js` `pipeline.js` `save.js` `adjudicate.js` + `docs/T2-时间流水线-事件日志-存档.md`） |
| 工单三 #15 | Capacitor 空壳 APK 真机验证 | 已出包（Release `shell-latest`，debug 签名），待真机回报 |
| U1–U4 / T3–T6 | 布局与切换 / 行军后勤 / 战斗反应归罪 / 校准 / 界面 | U1 暂缓待审样张；T3 起按序推进 |

## 关键已确认口径

- 1 旬 = 10 天，1 月 3 旬；`days` 另用于行军（每旬推进 10 天）；开局为建安五年八月上旬，第 1 旬。
- 军令：同节点当旬送达当旬生效；否则送达延迟 = `ceil(路程天数 / 10)` 旬，至少 1 旬。
- `attack` 攻下 `depot`（无守军也算）即触发 `depot_burned`：该节点存粮清零且不自动恢复，`supplyDepots` 含该节点的军团士气 −15。
- 触发 `defect` 的事件仅四种：`blamed`、`depot_burned`、`supply_cut`、`morale_collapse`（首次跌破 30）。
- 进谏由发令人裁决：玩家是发令人由玩家选；NPC 按 `pride`、`judgement` + 种子随机决定。采纳则撤销原令、改为主将建议的行动；驳回扣忠诚 5。
- 新降将忠诚 6 旬只显示「未明」；从未见过显示「未知」；过期情报淡墨虚线并标日期；未知不显示。
- 界面军粮统一显示「可支几旬」。
