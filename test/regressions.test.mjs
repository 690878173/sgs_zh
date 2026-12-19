import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';
import { bundle, root } from '../scripts/build.mjs';
import { createHarness, container, catalogKey, catalog, putCatalog, flush } from '../scripts/test-harness.mjs';

test('missing catalog leaves the event loop responsive (subprocess timeout protects against regressions)', () => {
  const result = spawnSync(process.execPath, ['scripts/check-responsiveness.mjs'], {
    cwd: fileURLToPath(root), encoding: 'utf8', timeout: 2500,
  });
  assert.ifError(result.error);
  assert.equal(result.status, 0, result.stderr);
  const response = JSON.parse(result.stdout);
  assert.equal(response.responsive, true);
  assert.match(response.message, /未找到锦囊袋台词目录/);
});

test('failed catalog load stops, respects cooldown, and can recover on a later search', async () => {
  const h = await createHarness();
  h.run('globalThis.attempts = 0; buildRuntimeIndex = () => { attempts++; return []; };');
  const results = container();
  h.api.renderSoundResults(results, '', 10);
  await flush();
  assert.equal(h.context.attempts, 1);
  assert.match(results.innerHTML, /未找到锦囊袋/);
  for (let i = 0; i < 20; i++) h.api.renderSoundResults(results, '', 10);
  await flush();
  assert.equal(h.context.attempts, 1);
  putCatalog(h);
  h.timers.advance(15001);
  h.api.renderSoundResults(results, '', 10);
  await flush();
  h.timers.advance(0);
  await flush();
  assert.equal(h.api.sound.loaded, true);
  assert.equal(h.api.sound.rows.length, 2);
  assert.match(results.innerHTML, /惟贤惟德/);
});

test('corrupt catalog shows a stable error, including when fallback inspection throws', async () => {
  const h = await createHarness();
  h.storage.set(catalogKey, '{broken');
  h.run('buildRuntimeIndex = () => { throw new Error("game changed"); };');
  const results = container();
  h.api.renderSoundResults(results, '', 10);
  await flush();
  assert.equal(h.api.sound.loading, false);
  assert.equal(h.api.sound.loaded, false);
  assert.match(results.innerHTML, /稍后.*重试/);
});

test('catalog errors are escaped before displaying them', async () => {
  const h = await createHarness();
  h.api.sound.error = '<script>alert(1)</script>';
  h.api.sound.errorAt = h.timers.now;
  const results = container();
  h.api.renderSoundResults(results, '', 10);
  await flush();
  assert.match(results.innerHTML, /&lt;script&gt;/);
  assert.doesNotMatch(results.innerHTML, /<script>/);
});

test('gzip catalog and a newer cache prefix load through the existing schema', async () => {
  const h = await createHarness();
  putCatalog(h);
  const key = 'jnd:skin-config-catalog:v19:fixture';
  h.storage.set(key, JSON.stringify({
    encoding: 'gzip-base64-v1', data: gzipSync(JSON.stringify({ catalog })).toString('base64'),
  }));
  h.storage.set('jnd:skin-config-catalog:v99:latest', 'pointer');
  assert.equal(h.api.findCatalogKey(), key);
  await h.api.ensureSoundIndex();
  assert.equal(h.api.sound.rows.length, 2);
  assert.equal(h.api.sound.catalogKey, key);
});

test('storage access denial produces an error state instead of escaping the renderer', async () => {
  const h = await createHarness();
  Object.defineProperty(h.context.localStorage, 'length', { get() { throw new Error('blocked'); } });
  const results = container();
  assert.doesNotThrow(() => h.api.renderSoundResults(results, '', 10));
  await flush();
  assert.match(results.innerHTML, /未找到锦囊袋/);
});

test('a query changed during loading renders only the latest query and result limit', async () => {
  const h = await createHarness();
  putCatalog(h);
  h.run('readSoundRowsCache = () => new Promise(resolve => { globalThis.finishCache = resolve; });');
  const results = container();
  h.api.renderSoundResults(results, '曹操', 10);
  h.api.renderSoundResults(results, '刘备', 1);
  h.context.finishCache(null);
  await flush();
  h.timers.advance(0);
  await flush();
  assert.equal(results.__sgsSynRendered, '刘备');
  assert.equal(results.__sgsSynRenderedLimit, 1);
  assert.equal((results.innerHTML.match(/class="sgs-syn-phrase"/g) || []).length, 1);
});

test('typing uses one debounce timer and searches only after the user pauses', async () => {
  const h = await createHarness();
  h.run('globalThis.queries = []; runSoundSearch = input => queries.push(input.value);');
  const input = { value: '', isConnected: true };
  for (const value of ['刘', '刘备', '刘备 仁德']) {
    input.value = value;
    h.api.scheduleSoundSearch(input, container(), 'panel');
  }
  assert.equal(h.timers.tasks.size, 1);
  h.timers.advance(239);
  assert.equal(h.context.queries.length, 0);
  h.timers.advance(1);
  assert.deepEqual([...h.context.queries], ['刘备 仁德']);
});

test('Chinese composition cancels a pending search and resumes after confirmation', async () => {
  const h = await createHarness();
  h.run('globalThis.queries = []; runSoundSearch = input => queries.push(input.value);');
  const events = new Map();
  const input = { value: 'liu', isConnected: true, addEventListener: (name, fn) => events.set(name, fn) };
  h.api.bindSoundSearchGuard(input, container(), 'panel');
  h.api.scheduleSoundSearch(input, container(), 'panel');
  events.get('compositionstart')();
  h.timers.advance(500);
  assert.equal(h.context.queries.length, 0);
  input.value = '刘备';
  events.get('compositionend')();
  h.timers.advance(240);
  assert.deepEqual([...h.context.queries], ['刘备']);
});

test('Enter while selecting an IME candidate never sends a phrase', async () => {
  const h = await createHarness();
  const events = new Map();
  const input = { value: '刘备', isConnected: true, addEventListener(name, fn) {
    if (!events.has(name)) events.set(name, []);
    events.get(name).push(fn);
  } };
  let sent = 0;
  const results = Object.assign(container(), {
    __sgsSynBound: true, __sgsSynRendered: '刘备', __sgsSynRenderedLimit: 10,
    querySelector: () => ({ click: () => sent++ }),
  });
  const scope = {
    querySelector: selector => selector.endsWith('-input') ? input : selector.endsWith('-results') ? results : null,
    querySelectorAll: () => [],
  };
  h.api.bindSoundScope(scope, 'panel', true);
  for (const isComposing of [true, false]) {
    const event = { key: 'Enter', isComposing, preventDefault() {}, stopPropagation() {} };
    for (const fn of events.get('keydown')) fn(event);
    assert.equal(sent, isComposing ? 0 : 1);
  }
});

test('search queue waits on a timer rather than repeatedly posting messages', async () => {
  const h = await createHarness();
  h.run('globalThis.starts = 0; drainSearchQueue = () => { starts++; searchRuntime.queue.clear(); };');
  h.api.searchRuntime.lastStart = h.timers.now;
  h.api.searchRuntime.queue.set({}, {});
  h.api.pumpSearchQueue();
  h.api.pumpSearchQueue();
  assert.equal(h.timers.tasks.size, 1);
  h.timers.advance(419);
  assert.equal(h.context.starts, 0);
  h.timers.advance(1);
  assert.equal(h.context.starts, 1);
});

test('a cancelled active search cannot overwrite a newer query', async () => {
  const h = await createHarness();
  h.api.sound.loaded = true;
  h.run('globalThis.pending = []; searchSoundAsync = job => new Promise(resolve => pending.push({ job, resolve }));');
  const results = container();
  h.api.requestSoundSearch(results, 'old', 10);
  h.timers.advance(0);
  h.api.requestSoundSearch(results, 'new', 10);
  h.context.pending[0].resolve({ list: [], total: 0 });
  await flush();
  assert.equal(results.__sgsSynRendered, undefined);
  h.timers.advance(420);
  h.context.pending[1].resolve({ list: [], total: 0 });
  await flush();
  assert.equal(results.__sgsSynRendered, 'new');
});

test('scene traversal handles cycles and stops immediately after finding a match', async () => {
  const h = await createHarness();
  const cycle = { numChildren: 1, getChildAt: () => cycle };
  let visits = 0;
  h.api.eachNode(cycle, () => { visits++; });
  assert.equal(visits, 1);
  const target = { constructor: { name: 'TableGameScene' }, get numChildren() { throw new Error('must stop'); } };
  assert.equal(h.api.findNode(target, 'TableGameScene'), target);
});

test('native async rejection is not reported as success', async () => {
  const h = await createHarness();
  h.run(`globalThis.successes = 0; globalThis.calls = 0;
    showSendSuccess = () => successes++;
    const fakeSender = { sendSkinPhrase: async () => { calls++; return { ok: false }; } };
    resolvePhraseSender = () => ({ obj: fakeSender, name: 'sendSkinPhrase' });`);
  assert.equal(await h.api.sendViaGame({ key: '987_0', text: '台词' }, false), false);
  assert.equal(h.context.successes, 0);
  assert.equal(h.context.calls, 1);
});

test('explicit native rejection does not retry different argument shapes', async () => {
  const h = await createHarness();
  let calls = 0;
  const sender = { obj: { sendSkinPhrase() { calls++; return false; } }, name: 'sendSkinPhrase' };
  assert.equal(h.api.tryPhraseCall(sender, { key: '987_0', text: '台词' }).ok, false);
  assert.equal(calls, 1);
});

test('the provided Jinnang send API is used before native object probing', async () => {
  const h = await createHarness();
  h.run(`globalThis.successes = 0;
    showSendSuccess = () => successes++;
    resolvePhraseSender = () => { throw new Error('should not probe'); };
    window.__JND = { sendOfficialSkinPhrase: async key => ({ ok: key === '987_0' }) };`);
  assert.equal(h.api.probeSendChannel(false), 'jinnang');
  assert.equal(await h.api.deliverPhrase({ key: '987_0', text: '台词' }), true);
  assert.equal(h.context.successes, 1);
  assert.equal(await h.api.deliverPhrase({ key: '987_9', text: '台词' }), false);
  assert.equal(h.context.successes, 1);
});

test('local preview resolves the expected sound URL and stops the previous preview', async () => {
  const h = await createHarness();
  const played = [];
  const stopped = [];
  h.context.window.Laya = { SoundManager: {
    playSound: (...args) => played.push(args), stopSound: url => stopped.push(url),
  } };
  assert.equal(h.api.playPhraseAudio({ tag: 'liubei', sound: 'rende1', text: '台词' }, true), true);
  assert.equal(h.api.playPhraseAudio({ tag: '', sound: 'rende2.mp3', text: '台词' }, true), true);
  assert.equal(played[0][0], 'https://web.sanguosha.com/10/res/assets/runtime/voice/skin/liubei/rende1.mp3');
  assert.equal(played[1][0], 'https://web.sanguosha.com/10/res/assets/runtime/voice/spell/rende2.mp3');
  assert.deepEqual(stopped, [played[0][0]]);
});

test('opening the fallback panel starts rendering the catalog immediately', async () => {
  const h = await createHarness();
  const results = container();
  let opened = false;
  h.elements.set('sgs-syn-float-modal', {
    classList: { add: () => { opened = true; } },
    querySelector: selector => selector === '.sgs-syn-workspace' ? null : results,
  });
  h.run('openFloatPanel()');
  await flush();
  assert.equal(opened, true);
  assert.match(results.innerHTML, /未找到锦囊袋/);
});

test('the built script boots, remains idle without a requested catalog, and runs once', async () => {
  const h = await createHarness();
  const output = await bundle();
  const context = vm.createContext({
    window: h.context.window, document: h.document, localStorage: h.context.localStorage,
    performance, console: { info() {} },
    Date: class extends Date { static now() { return h.timers.now; } },
    setTimeout: h.timers.setTimeout, clearTimeout: h.timers.clearTimeout,
    setInterval: h.timers.setInterval, clearInterval: h.timers.clearTimeout,
  });
  new vm.Script(output).runInContext(context, { timeout: 1000 });
  await flush();
  h.timers.advance(7000);
  const diagnostics = context.window.__SGS_SYN_DIAG__();
  assert.equal(diagnostics.version, '1.4.0');
  assert.equal(diagnostics.sound.loading, false);
  assert.equal(diagnostics.sound.error, '');
  const taskCount = h.timers.tasks.size;
  new vm.Script(output).runInContext(context, { timeout: 1000 });
  assert.equal(h.timers.tasks.size, taskCount);
  assert.ok(output.startsWith('// ==UserScript=='));
  assert.match(output, /@updateURL\s+https:\/\/raw\.githubusercontent\.com\/690878173\/sgs_zh\/main\/dist\/sgs-synthesize-plugin\.meta\.js/);
  assert.match(output, /@downloadURL\s+https:\/\/raw\.githubusercontent\.com\/690878173\/sgs_zh\/main\/dist\/sgs-synthesize-plugin\.user\.js/);
});

test('published update metadata matches the install script and package version', async () => {
  const result = spawnSync(process.execPath, ['scripts/build.mjs'], {
    cwd: fileURLToPath(root), encoding: 'utf8', timeout: 5000,
  });
  assert.ifError(result.error);
  assert.equal(result.status, 0, result.stderr);
  const [metadata, script, pkg] = await Promise.all([
    readFile(new URL('dist/sgs-synthesize-plugin.meta.js', root), 'utf8'),
    readFile(new URL('dist/sgs-synthesize-plugin.user.js', root), 'utf8'),
    readFile(new URL('package.json', root), 'utf8').then(JSON.parse),
  ]);
  assert.equal(metadata, `${script.slice(0, script.indexOf('// ==/UserScript==') + '// ==/UserScript=='.length)}\n`);
  assert.equal(metadata.match(/@version\s+(\S+)/)[1], pkg.version);
});
