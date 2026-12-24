# 更新日志

> 版本号规则（自 1.1.3 起）：三段式递增 v1.1.3 → v1.1.4 → …，不再跳大版本。初版 Demo 记作 v1.1.2 之前的底稿。

## v1.1.4 — 2026-12-24

重构启动：按三份工单新建「天下策 · 三国沙盘」官渡切片工程（`guandu/`），旧 v1.1.3 网页保持不动。

### 规则内核 `core/`（纯 ESM、无界面、可独立校验）
- **T1**：`constants` `rng` `calendar` `state` `validate` + `data/` 六份配置（`rules` `factions` `map` `characters` `armies` `scenario`）+ `tools/check_core.mjs`（C2 静态扫描、配置/状态校验、同种子确定性、日历与口径抽查）。
- **T2**：`errors`（`CoreError`）、`events`（事件账本 `ev_<n>`、`seq` 严格递增、原因链最多 8 层、`getCauseChain`）、`pipeline`（8 段流水线钩子骨架、`endTurn` 记 `turn_begin`、`runTurns`）、`save`（包封 `guandu-save` v1，拒绝裸 state 与旧存档，`inspectSave` 只读探测）、`adjudicate`（NPC 发令人进谏采纳率与种子裁决）。
- `tools/check_t2.mjs`：116 项断言（事件账本 / 8 段流水线 / 存档读档 / 断点续跑一致性 / 进谏裁决公式与大样本频率），由 `check_core.mjs` 末尾自动串跑。

### 规则口径（已确认）
- `attack` 攻下 `depot`（无守军也算）即触发 `depot_burned`：存粮清零不自动恢复，依赖它的军团（`supplyDepots` 含该节点）士气 −15。
- 触发 `defect` 的事件仅四种：`blamed`、`depot_burned`、`supply_cut`、`morale_collapse`（首次跌破 30）；删去「进谏被驳」。
- 进谏由**发令人**裁决：玩家是发令人由玩家选；NPC 读发令人的 `judgement` 与 `pride` + 种子随机：采纳率(%) = clamp(30 + 0.8×(judgement−50) − 0.6×(pride−50), 5, 90)；曹操 48.8%（为玩家时不掷骰）、袁绍 10.4%。
- 军粮界面统一显示「可支几旬」。

### 文档与样张
- `docs/T0-现有代码评估.md`、`docs/T1-数据结构与配置.md`、`docs/T2-时间流水线-事件日志-存档.md`、`docs/签名密钥与发版.md`。
- `mockups/U0-竖屏军帐对话.html`、`mockups/U0-横屏舆图.html`（内联 SVG、无外链、假数据样张；PNG 截图随交付链接提供，不入仓库）。

### 安卓壳与 CI（工单三 #2 / #15）
- `app/`：Capacitor 9 空壳（appId `com.captionya.tianxiace`，`www/index.html` 六卡片真机验证页，无外链）。
- `.github/workflows/android-shell.yml`：推送 main 跑 `check_core`（含 T2）+ `check_app`，再构建 APK 发 `shell-latest` 预发布；打 `v*` 标签发正式 Release。未配 Secrets 用 debug 签名，配置后 `assembleRelease` + `zipalign` + `apksigner`（Release 构建关闭 R8 压缩）。
- 空壳 APK 已由 CI 产出并核验（debug 签名），待真机验证回报。

### 说明
- `README.md` 重写为 `guandu/` 工程说明（原 v1.1.3 说明见 git 历史）。
- `VERSION` 1.1.3 → 1.1.4；`package.json` 1.1.4。

## v1.1.3 — 2026-12-24

按反馈修正：版本号、内置模型、身份逻辑、审美对齐 vocabulary。

### 版本号
- 游戏版本号由 `3.0.0` 改为 `1.1.3`，下一版为 `1.1.4`。

### 内置本地模型
- Qwen2.5-0.5B-Instruct（q4_k_m，官方原版文件，SHA-256 校验一致）随应用上传到平台托管，**默认内置**：进入游戏后自动在后台下载并缓存，无需手动找模型；界面显示来源「内置」。
- 移除 hf-mirror 第三方镜像；备用来源只保留官方：阿里魔搭 ModelScope（Qwen 官方社区）→ Hugging Face 官方仓库。
- 默认对话后端改为「本地小模型」；模型未就绪时先由离线叙事即时作答，就绪后自动切到本地模型；加载失败不影响正常游玩。
- 下载单连接兼容托管源的基础 Range；存储配额不足时自动降级为内存模式运行。缩短本地模型上下文与输出长度，首字更快。

### 身份逻辑
- 扮演某势力后，**主公本人不再出现在对话人物列表**，也不能被选为对话对象（例如扮曹操不能与曹操对话）。
- 「委任太守」列表同样排除主公本人，城池驻场列表主公一行显示为「主公」。

### 审美 / UI（参考 vocabulary 项目）
- 整体收敛为「牛皮纸 · 苔绿」：纸底 `#decfaf`、苔绿主色 `#44583b`、墨褐文字 `#25201b`、浅一档的表面 `#dfd1b7 / #e6dac3`，主色只落在可点的重点。
- 字体改为系统字体栈（不再外链字体）：无衬线正文 + 衬线只用于品牌名、城名、人名与关键数字；字重只用 400/500。
- 卡片平铺、细线、轻阴影；输入框 24px 胶囊 + 36px 圆形发送键；抽屉遮罩 `rgba(34,27,19,.28)`；动效 ≤240ms。

## v3.0.0 底稿 — 2026-12-24（已并入 v1.1.3）

- 旁白 / 说书人视角、人物选择；每城四方针（征税 / 屯田 / 征兵 / 军粮）；本地小模型（wllama）；手绘风 SVG 天下地图；底部三 Tab + 全屏抽屉 + 竖排题签。
