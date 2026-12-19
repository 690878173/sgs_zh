import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { readSources, sources, root } from './build.mjs';

export class Timers {
  now = 1_000_000;
  next = 1;
  tasks = new Map();
  setTimeout = (fn, delay = 0) => {
    const id = this.next++;
    this.tasks.set(id, { fn, at: this.now + delay });
    return id;
  };
  clearTimeout = id => this.tasks.delete(id);
  setInterval = (fn, delay) => {
    const id = this.next++;
    this.tasks.set(id, { fn, at: this.now + delay, interval: delay });
    return id;
  };
  advance(ms) {
    const target = this.now + ms;
    for (let count = 0; ; count++) {
      if (count > 2000) throw new Error('Timer loop did not settle');
      const next = [...this.tasks].filter(([, task]) => task.at <= target)
        .sort((a, b) => a[1].at - b[1].at)[0];
      if (!next) break;
      const [id, task] = next;
      this.now = task.at;
      if (task.interval) task.at += task.interval;
      else this.tasks.delete(id);
      task.fn();
    }
    this.now = target;
  }
}

export async function createHarness({ original = false, realTimers = false, savedLibrary } = {}) {
  const timers = new Timers();
  const storage = new Map();
  if (savedLibrary) storage.set('sgs-synthesize:library:v1', savedLibrary);
  const elements = new Map();
  const localStorage = {
    get length() { return storage.size; },
    key: index => [...storage.keys()][index] ?? null,
    getItem: key => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, String(value)),
  };
  const host = { appendChild: el => elements.set(el.id, el) };
  const document = {
    body: null,
    head: host,
    documentElement: host,
    readyState: 'loading',
    getElementById: id => elements.get(id) ?? null,
    querySelectorAll: () => [],
    createElement: () => ({}),
    addEventListener() {},
  };
  const context = vm.createContext({
    window: { addEventListener() {}, innerHeight: 900, innerWidth: 1440 },
    document,
    localStorage,
    location: { href: 'https://web.sanguosha.com/10/' },
    URL, Blob, Response, DecompressionStream, atob, performance,
    console: { info() {}, error() {} },
    Date: realTimers ? Date : class extends Date { static now() { return timers.now; } },
    setTimeout: realTimers ? setTimeout : timers.setTimeout,
    clearTimeout: realTimers ? clearTimeout : timers.clearTimeout,
    setInterval: timers.setInterval,
    clearInterval: timers.clearTimeout,
  });
  let source;
  if (original) {
    const text = await readFile(new URL('新建 文本文档.txt', root), 'utf8');
    source = text.slice(text.indexOf('  const VERSION'), text.indexOf('  function boot()'));
  } else {
    source = await readSources(sources.filter(name => name !== 'bootstrap.js'));
  }
  vm.runInContext(source, context, { timeout: 1000 });
  const run = code => vm.runInContext(code, context, { timeout: 1000 });
  const api = run(`({ sound, runtime, searchRuntime, settings,
    renderSoundResults, ensureSoundIndex, findCatalogKey, findNode, eachNode,
    soundSearchState, scheduleSoundSearch, bindSoundSearchGuard, bindSoundScope,
    pumpSearchQueue, requestSoundSearch, searchSoundAsync, makeSearchToken,
    bindSoundResults, sendViaGame, tryPhraseCall,
    deliverPhrase, probeSendChannel, playPhraseAudio,
    library, recordPhraseSent, historyEntries, rememberGeneral, togglePinnedGeneral,
    clearLibraryRecords, saveLibrary, ensureGeneralDirectory, soundSearchKey })`);
  return { api, context, run, storage, timers, elements, document };
}

export function container() {
  return {
    isConnected: true,
    innerHTML: '',
    parentElement: null,
    querySelectorAll: () => [],
    querySelector: () => null,
  };
}

export const catalogKey = 'jnd:skin-config-catalog:v18:fixture';
export const catalog = {
  generalName: { 1: '刘备' },
  skinGenerals: { 10: [1] },
  defaultSkin: { 1: 10 },
  skinChatPhrase: {
    10: [[[1], 9, null, 987, 'liubei', [
      [0, '惟贤惟德，能服于人。', 'rende1'],
      [1, '以德服人。', 'rende2'],
    ]]],
  },
};

export function putCatalog(h, key = catalogKey) {
  h.storage.set(key, JSON.stringify({ data: JSON.stringify({ catalog }) }));
}

export const flush = () => new Promise(resolve => setImmediate(resolve));
