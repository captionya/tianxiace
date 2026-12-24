#!/usr/bin/env node
/* ============================================================
 * tools/check_app.mjs —— app/ 壳工程的静态检查
 * 校验：capacitor.config 固定；www/ 单页无外链图片/脚本/字体；页面必备验证项齐全
 * 用法：node tools/check_app.mjs
 * ============================================================ */
import { readFileSync, existsSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const APP = join(ROOT, 'app');
const fail = [];
const info = [];

const cfgPath = join(APP, 'capacitor.config.json');
if (!existsSync(cfgPath)) fail.push('缺少 app/capacitor.config.json');
else {
  const cfg = JSON.parse(readFileSync(cfgPath, 'utf8'));
  if (cfg.appId !== 'com.captionya.tianxiace') fail.push(`appId 必须固定为 com.captionya.tianxiace，实际 ${cfg.appId}`);
  if (cfg.webDir !== 'www') fail.push(`webDir 应为 www，实际 ${cfg.webDir}`);
  if (!cfg.appName) fail.push('appName 缺失');
  if (cfg.server && cfg.server.url) fail.push('禁止用 server.url 指向远端页面（离线可用是硬要求）');
  info.push(`appId=${cfg.appId} appName=${cfg.appName} webDir=${cfg.webDir}`);
}

const htmlPath = join(APP, 'www', 'index.html');
if (!existsSync(htmlPath)) fail.push('缺少 app/www/index.html');
else {
  const html = readFileSync(htmlPath, 'utf8');
  // 去注释后找外链：src/href/url() 指向 http(s):// 或 //
  const stripped = html.replace(/<!--[\s\S]*?-->/g, '').replace(/\/\*[\s\S]*?\*\//g, '');
  const ext = stripped.match(/(?:src|href)\s*=\s*["']\s*(?:https?:)?\/\/[^"']+|url\(\s*["']?\s*(?:https?:)?\/\/[^)]+/g) || [];
  if (ext.length) fail.push(`www/index.html 含外部资源引用：${ext.slice(0, 3).join(' ; ')}`);
  if (/@import\s+url\(\s*["']?https?:/.test(stripped)) fail.push('CSS @import 引用了外部样式');
  if (/<script[^>]+\bsrc\s*=/.test(stripped)) fail.push('页面不应引入外部 script 文件');
  if (/<link[^>]+rel=["']?stylesheet/.test(stripped)) fail.push('页面不应引入外部样式表');
  if (!/viewport-fit=cover/.test(html)) fail.push('缺少 viewport-fit=cover（安全区 env() 不生效）');
  if (!/env\(safe-area-inset-top\)/.test(html)) fail.push('未使用 env(safe-area-inset-top) 做安全区适配');
  for (const marker of ['backButton', 'localStorage', 'getPlatform']) {
    if (!html.includes(marker)) fail.push(`验证页缺少必备项：${marker}`);
  }
  info.push(`index.html ${(Buffer.byteLength(html, 'utf8') / 1024).toFixed(1)} KB，外链 0，安全区/返回键/存档/平台检测齐全`);
}

// 版本一致：根 package.json 与 app/package.json
try {
  const rootPkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
  const appPkg = JSON.parse(readFileSync(join(APP, 'package.json'), 'utf8'));
  if (rootPkg.version !== appPkg.version) fail.push(`版本不一致：根 ${rootPkg.version} ≠ app ${appPkg.version}`);
  else info.push(`版本 ${rootPkg.version}`);
  // 依赖锁定：Capacitor 各包必须是精确版本（无 ^ ~），避免 CI 悄悄升级
  for (const [name, ver] of Object.entries({ ...appPkg.dependencies, ...appPkg.devDependencies })) {
    if (!/^\d+\.\d+\.\d+$/.test(ver)) fail.push(`app/package.json 的 ${name} 必须锁定精确版本，实际 ${ver}`);
  }
} catch (e) { fail.push(`读 package.json 失败：${e.message}`); }

console.log('== check_app ==');
for (const l of info) console.log('  ·', l);
if (fail.length) {
  console.log(`失败 ${fail.length} 项：`);
  for (const e of fail) console.log('  ✗', e);
  process.exit(1);
}
console.log('通过：空壳工程配置固定、验证页无外链。');
