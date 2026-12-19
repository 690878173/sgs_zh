import { chromium } from 'playwright-core';
import { createServer } from 'node:http';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { bundle, root } from './build.mjs';
import { uiRows } from './ui-harness.mjs';

const server = createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(`<!doctype html><html lang="zh-CN"><head><title>综合插件界面验证</title><style>
    body{margin:0;background:#111510;color:#b8bbae;font:14px 'Microsoft YaHei',sans-serif}
    .game-background{padding:32px;color:#636d60} .jnd-pane{height:100%} .jnd-pane:not(.active){display:none}
    .jnd-sidebar{width:62px;flex-shrink:0;border-right:1px solid #d6ad4e33;display:flex;flex-direction:column;gap:8px;padding:12px 4px;box-sizing:border-box}
    .jnd-tab{background:transparent;border:0;color:#c9b17f;padding:8px 0}.jnd-tab svg{width:18px;height:18px;fill:none;stroke:currentColor}.jnd-tab.active{background:#d6ad4e33}
    .jnd-content{flex:1;min-width:0;height:100%}.jnd-pane-main{padding:12px;box-sizing:border-box}.jnd-pane-head{display:flex;align-items:center;gap:4px}.jnd-pane-head h3{margin:0;color:#e4c78f;font:18px 'KaiTi',serif}.jnd-h-ic{display:none}
    #jnd-panel{position:fixed;left:24px;top:24px;width:500px;height:650px;display:flex;background:#201b14;border:1px solid #d6ad4e77;border-radius:10px;overflow:hidden}
    .jnd-opt{display:flex;align-items:center;gap:10px;margin:12px 0}.jnd-opt-tx{flex:1}.jnd-opt-name,.jnd-opt-desc{display:block}.jnd-opt-desc{font-size:11px;color:#9f8965}
  </style></head><body><div class="game-background">三国杀 · 综合插件界面验证</div></body></html>`);
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const url = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch({
  executablePath: process.env.EDGE_PATH || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true,
});
const context = await browser.newContext({ viewport: { width: 1100, height: 850 } });
const page = await context.newPage();
const errors = [];
page.on('pageerror', error => errors.push(error.message));
page.on('dialog', dialog => dialog.accept());
await page.route('**/*', route => route.request().url().startsWith(url) ? route.continue() : route.fulfill({ status: 404, body: '' }));
// Expose a fixture bridge inside the generated closure only in this browser
// test. The installed artifact keeps its private scope and production hooks.
const source = (await bundle()).replace(/\n\}\)\(\);\n$/, `
Object.assign(window, { settings, sound, library, installGlobalCss, ensureStandalonePanel,
  toggleStandalone, removeWhiteDotAndPanel, ensurePanelNodes, activateSynTab });
Object.defineProperty(window, 'inGame', { configurable:true, get:()=>inGame, set:value=>{inGame=value;} });
Object.defineProperty(window, 'playPhraseAudio', { configurable:true, get:()=>playPhraseAudio, set:value=>{playPhraseAudio=value;} });
})();\n`);
await mkdir(new URL('artifacts/ui/', root), { recursive: true });
const capture = name => page.screenshot({ path: fileURLToPath(new URL(`artifacts/ui/${name}.png`, root)) });

try {
  await page.goto(url);
  await page.addScriptTag({ content: source });
  await page.evaluate(rows => {
    settings.panelMode = 'standalone';
    sound.rows = rows;
    sound.rowByKey = new Map(rows.map(row => [row.key, row]));
    sound.loaded = true;
    window.sent = []; window.previewed = [];
    window.__JND = { sendOfficialSkinPhrase: async key => { sent.push(key); return { ok: true }; } };
    inGame = () => true;
    playPhraseAudio = row => { previewed.push(row.key); return true; };
    installGlobalCss(); ensureStandalonePanel(); toggleStandalone(true);
  }, uiRows);
  await page.waitForSelector('#sgs-syn-standalone-results .sgs-syn-phrase');
  await capture('catalog');
  const standalone = page.locator('#sgs-syn-standalone');
  await standalone.locator('[data-sgs-page=generals]').click();
  await standalone.locator('[data-sgs-pin-general="1"]').first().click();
  await standalone.locator('[data-sgs-section=generals] [data-sgs-open-general="1"]').first().click();
  await standalone.locator('[data-sgs-skin]').selectOption('20');
  await page.waitForFunction(() => document.querySelector('#sgs-syn-standalone-results .sgs-syn-phrase')?.dataset.sgsSynKey === '200_0');
  await standalone.locator('#sgs-syn-standalone-results .sgs-syn-phrase').click();
  await standalone.locator('[data-sgs-page=history]').click();
  await page.waitForFunction(() => document.querySelector('[data-sgs-history-results]')?.textContent.includes('已发 1 次'));
  await capture('history');
  await standalone.locator('[data-sgs-history-results] .sgs-syn-play').click();
  assert.deepEqual(await page.evaluate(() => previewed), ['200_0']);
  assert.deepEqual(await page.evaluate(() => sent), ['200_0']);
  await standalone.locator('[data-sgs-page=generals]').click();
  await capture('generals');
  await standalone.locator('[data-sgs-page=settings]').click();
  await capture('settings');
  await page.setViewportSize({ width: 320, height: 640 });
  await page.evaluate(() => {
    settings.panelMode = 'integrated';
    const panel = document.getElementById('sgs-syn-standalone');
    panel.style.left = '10px'; panel.style.top = '10px'; panel.style.bottom = 'auto';
  });
  await standalone.locator('[data-sgs-page=history]').click();
  await capture('narrow');
  const overflow = await standalone.locator('.sgs-syn-workspace-scroll').evaluate(el => el.scrollWidth > el.clientWidth + 1);
  assert.equal(overflow, false, 'Narrow panel overflows horizontally');
  await standalone.locator('[data-sgs-section=history] [data-sgs-clear=history]').click();
  assert.equal(await page.evaluate(() => library.phrases.size), 0);
  await page.setViewportSize({ width: 1100, height: 850 });
  await page.evaluate(() => {
    removeWhiteDotAndPanel();
    document.body.insertAdjacentHTML('beforeend', `<div id="jnd-panel"><aside class="jnd-sidebar"><button class="jnd-tab" data-pane="plugins">插件</button><button class="jnd-tab jnd-tab-bottom" data-pane="channel" style="margin-top:auto">频道</button></aside><div class="jnd-content"></div></div>`);
    ensurePanelNodes(document.getElementById('jnd-panel')); activateSynTab(document.getElementById('jnd-panel'));
  });
  await page.locator('#sgs-syn-pane [data-sgs-page=catalog]').click();
  await page.waitForSelector('#sgs-syn-panel-results .sgs-syn-phrase');
  await capture('integrated');
  await page.locator('#sgs-syn-pane [data-sgs-page=generals]').click();
  await page.locator('#sgs-syn-pane [data-sgs-section=generals] [data-sgs-open-general="2"]').first().click();
  await page.waitForFunction(() => document.querySelector('#sgs-syn-panel-results')?.textContent.includes('龙胆'));
  const texts = await page.locator('#sgs-syn-panel-results .sgs-syn-phrase-text').allTextContents();
  assert.deepEqual(texts, ['龙胆，乃吾之魂也！']);
  assert.deepEqual(errors, []);
  console.log(JSON.stringify({ edge: browser.version(), scenarios: ['standalone', 'integrated', '320px', 'history send/preview', 'clear', 'general & skin filters'], screenshots: 'artifacts/ui/', pageErrors: errors }));
} finally {
  await browser.close();
  server.close();
}
