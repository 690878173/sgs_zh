import { JSDOM } from 'jsdom';
import vm from 'node:vm';
import { readSources, sources } from './build.mjs';
import { Timers, flush } from './test-harness.mjs';

export const uiRows = [
  { key: '100_0', text: '惟贤惟德，能服于人。', general: '刘备', generalId: 1, generals: [{ id: 1, name: '刘备' }], skinId: 10, skin: '原画', sound: 'rende', tag: 'liubei' },
  { key: '200_0', text: '惟贤惟德，能服于人。', general: '刘备', generalId: 1, generals: [{ id: 1, name: '刘备' }], skinId: 20, skin: '龙跃', sound: 'rende2', tag: 'liubei' },
  { key: '100_1', text: '汉室未衰。', general: '刘备', generalId: 1, generals: [{ id: 1, name: '刘备' }], skinId: 10, skin: '原画', sound: 'han', tag: 'liubei' },
  { key: '300_0', text: '龙胆，乃吾之魂也！', general: '赵云', generalId: 2, generals: [{ id: 2, name: '赵云' }], skinId: 30, skin: '原画', sound: 'longdan', tag: 'zhaoyun' },
  { key: '400_0', text: '神威无敌！', general: '神赵云', generalId: 3, generals: [{ id: 3, name: '神赵云' }], skinId: 40, skin: '原画', sound: 'shen', tag: 'shen' },
];

export async function createUiHarness({ savedLibrary, rows = uiRows } = {}) {
  const dom = new JSDOM('<!doctype html><html><head></head><body></body></html>', {
    url: 'https://web.sanguosha.com/10/', runScripts: 'outside-only', pretendToBeVisual: true,
  });
  const { window } = dom;
  const timers = new Timers();
  window.setTimeout = timers.setTimeout;
  window.clearTimeout = timers.clearTimeout;
  window.Date.now = () => timers.now;
  window.confirm = () => true;
  if (savedLibrary) window.localStorage.setItem('sgs-synthesize:library:v1', savedLibrary);
  const context = dom.getInternalVMContext();
  vm.runInContext(await readSources(sources.filter(name => name !== 'bootstrap.js')), context);
  const run = code => vm.runInContext(code, context, { timeout: 1500 });
  window.fixtureRows = structuredClone(rows);
  run(`sound.rows = fixtureRows; sound.rowByKey = new Map(fixtureRows.map(row => [row.key,row]));
    sound.loaded = true; installGlobalCss();
    window.sent = []; window.previewed = [];
    window.__JND = { sendOfficialSkinPhrase: async key => { sent.push(key); return { ok:true }; } };
    inGame = () => true;
    playPhraseAudio = row => { if (row) previewed.push(row.key); return !!row; };
    ensureStandalonePanel(); toggleStandalone(true);`);
  await flush();
  timers.advance(0);
  await flush();
  const root = window.document.querySelector('.sgs-syn-workspace');
  const settle = async () => { await flush(); timers.advance(500); await flush(); };
  const click = selector => { root.querySelector(selector).click(); };
  const change = (selector, value, event = 'change') => {
    const input = root.querySelector(selector);
    input.value = value;
    input.dispatchEvent(new window.Event(event, { bubbles: true }));
  };
  return { dom, window, document: window.document, timers, root, run, settle, click, change,
    close: () => dom.window.close() };
}
