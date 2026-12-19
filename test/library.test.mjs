import test from 'node:test';
import assert from 'node:assert/strict';
import { createHarness, flush } from '../scripts/test-harness.mjs';
import { createUiHarness, uiRows } from '../scripts/ui-harness.mjs';

test('successful sends aggregate normalized text across skins and restore the latest successful version', async () => {
  const h = await createHarness();
  h.context.window.__JND = { sendOfficialSkinPhrase: async () => ({ ok: true }) };
  assert.equal(await h.api.deliverPhrase(uiRows[0]), true);
  h.timers.advance(100);
  assert.equal(await h.api.deliverPhrase(uiRows[1]), true);
  assert.equal(h.api.library.phrases.size, 1);
  const entry = h.api.historyEntries()[0];
  assert.equal(entry.count, 2);
  assert.equal(entry.row.key, '200_0');
  const restored = await createHarness({ savedLibrary: h.storage.get('sgs-synthesize:library:v1') });
  assert.equal(restored.api.historyEntries()[0].count, 2);
  assert.equal(restored.api.historyEntries()[0].row.key, '200_0');
});

test('failed sends and lobby previews do not increment usage', async () => {
  const h = await createHarness();
  h.context.window.__JND = { sendOfficialSkinPhrase: async () => ({ ok: false }) };
  assert.equal(await h.api.deliverPhrase(uiRows[0]), false);
  h.context.fixtureRow = uiRows[0];
  h.run('inGame = () => false; playPhraseAudio = () => true; sendSoundRow(fixtureRow);');
  await flush();
  assert.equal(h.api.library.phrases.size, 0);
});

test('usage and recent sorts have deterministic tie breaking and support record search', async () => {
  const h = await createHarness();
  h.api.recordPhraseSent(uiRows[0]);
  h.api.recordPhraseSent(uiRows[0]);
  h.timers.advance(100);
  h.api.recordPhraseSent(uiRows[3]);
  assert.deepEqual([...h.api.historyEntries()].map(e => e.count), [2, 1]);
  assert.equal(h.api.historyEntries('', 'recent')[0].row.general, '赵云');
  assert.equal(h.api.historyEntries('刘备 原画').length, 1);
});

test('recent generals are unique, bounded, pinned separately, and clear operations respect confirmation', async () => {
  const h = await createHarness();
  for (let id = 1; id <= 25; id++) h.api.rememberGeneral({ id, name: `武将${id}` });
  h.api.rememberGeneral({ id: 20, name: '武将20' });
  assert.equal(h.api.library.recent.length, 20);
  assert.equal(h.api.library.recent[0].id, 20);
  h.api.togglePinnedGeneral({ id: 20, name: '武将20' });
  h.api.recordPhraseSent(uiRows[0]);
  h.context.window.confirm = () => false;
  assert.equal(h.api.clearLibraryRecords('history'), false);
  assert.equal(h.api.library.phrases.size, 1);
  h.context.window.confirm = () => true;
  h.api.clearLibraryRecords('recent');
  assert.equal(h.api.library.recent.length, 0);
  assert.equal(h.api.library.pinned.length, 1);
  h.api.clearLibraryRecords('history');
  assert.equal(h.api.library.phrases.size, 0);
  assert.equal(h.api.library.pinned.length, 1);
});

test('invalid persisted data and blocked storage cannot break sending', async () => {
  const h = await createHarness({ savedLibrary: JSON.stringify({ phrases: [null, { count: -1, row: uiRows[0] }], recent: [null], view: { page: 'oops' } }) });
  assert.equal(h.api.library.phrases.size, 0);
  assert.equal(h.api.library.view.page, 'catalog');
  h.context.localStorage.setItem = () => { throw new Error('quota'); };
  h.context.window.__JND = { sendOfficialSkinPhrase: async () => ({ ok: true }) };
  assert.equal(await h.api.deliverPhrase(uiRows[0]), true);
  assert.equal(h.api.historyEntries()[0].count, 1);
});

test('directory and exact filters include all associated generals and isolate search caches', async () => {
  const h = await createHarness();
  h.api.sound.rows = [...uiRows, { ...uiRows[0], key: '500_0', text: '共用台词', general: '刘备、赵云', generals: [{ id: 1, name: '刘备' }, { id: 2, name: '赵云' }] }];
  const directory = await h.api.ensureGeneralDirectory();
  assert.equal(directory.size, 3);
  const search = (generalId, skinId = 0) => h.api.searchSoundAsync({ query: '', limit: 20, generalId, skinId, token: h.api.makeSearchToken() });
  const zhaoyun = await search(2);
  assert.equal(zhaoyun.total, 2);
  assert.ok(!zhaoyun.list.some(row => row.general === '神赵云'));
  assert.equal((await search(3)).total, 1);
  const skin = await search(1, 20);
  assert.equal(skin.list[0].key, '200_0');
  assert.equal(skin.total, 1);
});

test('four page navigation keeps settings apart and remembers the query, page and scroll', async t => {
  const h = await createUiHarness(); t.after(h.close);
  assert.equal(h.root.querySelectorAll('[role=tab]').length, 4);
  assert.equal(h.root.querySelector('[data-sgs-section=settings]').hidden, true);
  h.change('#sgs-syn-standalone-input', '汉室', 'input'); await h.settle();
  const scroller = h.root.querySelector('.sgs-syn-workspace-scroll');
  scroller.scrollTop = 120;
  scroller.dispatchEvent(new h.window.Event('scroll'));
  h.click('[data-sgs-page=settings]');
  h.click('[data-sgs-page=catalog]'); await h.settle();
  assert.equal(h.root.querySelector('#sgs-syn-standalone-input').value, '汉室');
  assert.equal(scroller.scrollTop, 120);
  h.click('[data-sgs-page=history]');
  const savedLibrary = h.window.localStorage.getItem('sgs-synthesize:library:v1');
  const restored = await createUiHarness({ savedLibrary }); t.after(restored.close);
  assert.equal(restored.root.dataset.page, 'history');
  assert.equal(restored.root.querySelector('#sgs-syn-standalone-input').value, '汉室');
});

test('choosing a general gives exact results, stores a shortcut, and switching skins uses its send key', async t => {
  const h = await createUiHarness(); t.after(h.close);
  h.click('[data-sgs-page=generals]'); await h.settle();
  h.click('[data-sgs-pin-general="1"]');
  h.click('[data-sgs-open-general="1"]'); await h.settle();
  assert.equal(h.root.dataset.page, 'catalog');
  assert.equal(h.root.querySelector('[data-sgs-general]').value, '1');
  assert.equal(h.root.querySelectorAll('#sgs-syn-standalone-results .sgs-syn-phrase').length, 2);
  assert.ok(h.root.querySelector('[data-sgs-quick-generals] [data-sgs-open-general="1"]'));
  h.change('[data-sgs-skin]', '20'); await h.settle();
  h.click('#sgs-syn-standalone-results .sgs-syn-phrase'); await h.settle();
  assert.deepEqual([...h.window.sent], ['200_0']);
  h.click('[data-sgs-page=history]');
  assert.match(h.root.querySelector('[data-sgs-history-results]').textContent, /已发 1 次/);
  h.click('[data-sgs-clear=history]');
  assert.match(h.root.querySelector('[data-sgs-history-results]').textContent, /还没有发送记录/);
  assert.equal(h.run('library.pinned.length'), 1);
});

test('history can send and preview persisted snapshots even when the catalog is unavailable', async t => {
  const h = await createUiHarness(); t.after(h.close);
  h.run('recordPhraseSent(fixtureRows[0]); sound.rows = []; sound.rowByKey.clear(); sound.loaded = false;');
  h.click('[data-sgs-page=history]');
  h.click('[data-sgs-history-results] .sgs-syn-play');
  h.click('[data-sgs-history-results] .sgs-syn-phrase'); await h.settle();
  assert.deepEqual([...h.window.sent], ['100_0']);
  assert.deepEqual([...h.window.previewed], ['100_0']);
  assert.equal(h.run('historyEntries()[0].count'), 2);
  h.click('[data-sgs-history-remove]');
  assert.equal(h.run('library.phrases.size'), 0);
});

test('general links and clearing controls never trigger a phrase send; pinned entries survive clearing recent', async t => {
  const h = await createUiHarness(); t.after(h.close);
  h.click('#sgs-syn-standalone-results [data-sgs-open-general="2"]'); await h.settle();
  assert.equal(h.window.sent.length, 0);
  h.click('[data-sgs-page=generals]'); await h.settle();
  h.click('[data-sgs-pin-general="2"]');
  h.click('[data-sgs-clear=recent]');
  assert.equal(h.run('library.recent.length'), 0);
  assert.equal(h.run('library.pinned.length'), 1);
});

test('expanded search inherits filters and clearing them cannot send a stale filtered first row on Enter', async t => {
  const h = await createUiHarness(); t.after(h.close);
  h.change('[data-sgs-general]', '2'); await h.settle();
  h.click('#sgs-syn-standalone-open'); await h.settle();
  const modal = h.document.querySelector('#sgs-syn-sound-modal');
  assert.match(modal.querySelector('[data-sgs-modal-filter]').textContent, /赵云/);
  assert.equal(modal.querySelectorAll('.sgs-syn-phrase').length, 1);
  assert.equal(modal.querySelector('.sgs-syn-phrase').dataset.sgsSynKey, '300_0');
  modal.querySelector('[data-sgs-modal-reset]').click();
  modal.querySelector('#sgs-syn-modal-input').dispatchEvent(new h.window.KeyboardEvent('keydown', { key:'Enter', bubbles:true }));
  await h.settle();
  assert.deepEqual([...h.window.sent], ['100_0']);
});

test('switching generals while the same query is pending cannot paint the previous general', async t => {
  const h = await createUiHarness(); t.after(h.close);
  h.change('[data-sgs-general]', '1');
  h.change('[data-sgs-general]', '2');
  await h.settle();
  const results = h.root.querySelector('#sgs-syn-standalone-results');
  assert.equal(results.querySelectorAll('.sgs-syn-phrase').length, 1);
  assert.equal(results.querySelector('.sgs-syn-phrase').dataset.sgsSynKey, '300_0');
});
