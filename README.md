# 天下策 v3 · 三国历史沙盘文字策略 Demo

一款以「把经营优势兑现成领土」为核心的三国历史沙盘文字策略游戏（网页单文件形态）。
v3 是在 v2.1 基础上的重做版：默认视角改为**说书人（主持 / 旁白）**，可以随时切换与本方乃至天下任何人物对话；每座城池都能明确指定**主政方针**；对话可接入**浏览器本地小模型**，下载一次后断网可聊。

视觉定调：**绢本墨线 · 朱砂印** —— 做旧宣纸、宋体标题、朱砂主色，靛青 / 赭石 / 青绿作点缀。

---

## 快速开始

- 直接玩：打开 `index.html`（单文件自包含，无需安装）。本地服务：`python3 -m http.server 8080`。
- 改源码后重新构建：`cd src && python3 build.py`（把 `engine.js → narrate.js → localllm.js → ui.js` 拼进 `template.html`，输出根目录 `index.html`）。
- 测试（需 Playwright + Chromium）：`tests/smoke.py`（UI 全流程冒烟）、`tests/local_model.py`（本地小模型真实下载 + 对话）。

---

## v3 核心玩法

### 1) 对话：先听旁白，再点人说话
- 默认对话对象是**旁白（说书人）**：开卷讲清「卷首 / 天下大势 / 眼前处境」，每季推演后播报天下事与下一步建议。
- 点输入框上方的说话人条打开**人物选择**，切换到本方任意人物（主公、军师、在野贤才……）单独对话；每个对象有独立线程与历史。
- 所有对话对象都听得懂军令：`推演一季`、`把新野改为屯田`、`出征宛城`、`从新野调兵两千到襄阳`、`招贤诸葛亮`、`拜诸葛亮为军师`、`委任关羽守新野` 等。
- 解析不出军令的话就是闲聊：按「离线叙事 / 本地模型 / 外部接口」三种后端回答。

### 2) 每城四方针（每季结算时生效）

| 方针 | 效果 |
| --- | --- |
| 征税 | 金 +55%，粮 −15% |
| 屯田 | 粮 +55%，金 −15% |
| 征兵 | 每季自动募兵（按人口），耗金 0.05/人，粮 −15% |
| 军粮 | 粮 +25%，本城军饷（粮）减半，金 −25% |

「城池」页点任意己方城池 → 弹出城池面板，四个方针一格点选，实时显示该城每季净收支预测。AI 势力每季也会自行调整方针。

### 3) 三后端对话
- **离线叙事（默认）**：零占用、不联网、即开即答；按真实战局数据生成旁白与群臣回答。
- **本地小模型**：浏览器内运行 Qwen2.5-Instruct（GGUF，llama.cpp WASM / wllama）。`Qwen2.5 · 0.5B` 约 0.4 GB（手机推荐），`Qwen2.5 · 1.5B` 约 1.1 GB。设置 → 对话后端 → 本地小模型 → 下载并启用；首次联网从 `hf-mirror.com`（失败回退 `huggingface.co`）下载，缓存在浏览器 OPFS，**断网也能聊**；失败自动回退离线叙事。
- **外部接口（可选）**：任意 OpenAI 兼容 `/chat/completions` 接口。

### 4) 其他
- 19 城、31 条路线、8 势力、55 名武将；天下大势、钱粮简报、委任太守、建设、调兵、出征（带胜算预估）。
- 进度自动保存在本机 `localStorage`（键 `tianxiace.v3.save`），旧 v2 存档不迁移。
- 手机竖屏优先，桌面端两侧有竖排题签衬景。

---

## 目录结构

```
├── index.html            # 构建产物：单文件可玩网页
├── README.md / CHANGELOG.md / VERSION
├── src/
│   ├── template.html     # 页面骨架与标记
│   ├── styles.css        # 绢本墨线 · 朱砂印 全套样式
│   ├── engine.js         # 规则引擎：地图数据、方针投影、结算、AI、指令解析
│   ├── narrate.js        # 旁白 / 群臣离线叙事 + LLM 提示词
│   ├── localllm.js       # 对话后端：offline / local(wllama) / api
│   ├── ui.js             # 渲染、弹窗抽屉、事件
│   └── build.py          # 合并构建脚本
└── tests/
    ├── smoke.py          # UI 全流程冒烟（390×844 手机 + 1440×900 桌面）
    └── local_model.py    # 本地小模型真实下载 + 提问
```

---

## 技术说明与限制

- 纯原生 HTML/CSS/JS，无框架、无打包器；`src/build.py` 只做拼接。
- 本地模型：`@wllama/wllama@4.1.0`（jsDelivr ESM + wasm），GGUF 来自 `Qwen/Qwen2.5-*-Instruct-GGUF`。
- 字体：Noto Serif SC / Noto Sans SC（`miaoda.feishu.cn` 自托管镜像）。
- 已知限制：本地 0.5B 回答质量有限、低配设备首次生成较慢（数秒到数十秒）；可换 1.5B 或填外部接口。本地模型需 https 或 localhost 才能使用 OPFS 缓存。

## 路线图
- 经营深度：商路 / 粮道、建筑等级、兵种。
- 更直观的「调兵 / 出征」弹窗与大地图交互。
- 本地模型体验：缩短提示词、支持中途打断生成。
- 安卓打包（Capacitor WebView 壳）。

---

## GitHub 仓库与推送源码

仓库：`https://github.com/captionya/tianxiace`。完整源码随交付的 `tianxiace-v3-source.zip` 提供，第一次在 Mac 上推上去只需：

```bash
unzip ~/Downloads/tianxiace-v3-source.zip -d ~/tianxiace
cd ~/tianxiace
git init && git remote add origin https://github.com/captionya/tianxiace.git
git add -A && git commit -m "feat: v3.0.0 源码与构建产物"
git pull --rebase origin main
git push -u origin main
```

之后每次改完源码，在 `src/` 里执行 `python3 build.py` 重新生成 `index.html`，再 `git add -A && git commit && git push` 即可。
