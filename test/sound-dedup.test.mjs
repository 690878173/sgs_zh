import test from 'node:test';
import assert from 'node:assert/strict';
import { createHarness, container, catalogKey, flush } from '../scripts/test-harness.mjs';

function row(key, text, extra = {}) {
  return { key, text, general: '刘备', generalId: 1, skinId: 10,
    skin: '原画', skill: '', tag: 'liubei', sound: 'rende1', ...extra };
}

function setRows(h, rows) {
  h.api.sound.rows = rows;
  h.api.sound.rowByKey = new Map(rows.map(item => [item.key, item]));
  h.api.sound.loaded = true;
  h.api.sound.searchCache.clear();
}

async function search(h, query = '', limit = 10) {
  return h.api.searchSoundAsync({ query, limit, token: h.api.makeSearchToken() });
}

test('empty searches merge the same text across skins and generals before applying the limit', async () => {
  const h = await createHarness();
  const rows = [
    row('100_0', '以德服人。'),
    row('200_0', '以德服人。', { skin: '龙跃', skinId: 20 }),
    row('300_0', '以德服人。', { general: '刘禅', generalId: 2 }),
    row('100_1', '惟贤惟德，能服于人。'),
    row('100_2', '汉室未衰。'),
  ];
  setRows(h, rows);
  const result = await search(h, '', 2);
  assert.equal(result.total, 3);
  assert.deepEqual([...result.list].map(item => item.key), ['100_0', '100_1']);
  assert.equal(h.api.sound.rows.length, 5);
  assert.equal(h.api.sound.rowByKey.size, 5);
});

test('searching a specific skin or general still returns that original version', async () => {
  const h = await createHarness();
  const rows = [
    row('100_0', '以德服人。'),
    row('200_0', '以德服人。', { skin: '龙跃', skinId: 20, sound: 'longyue' }),
    row('300_0', '以德服人。', { general: '刘禅', generalId: 2 }),
  ];
  setRows(h, rows);
  await search(h);
  assert.equal((await search(h, '龙跃')).list[0], rows[1]);
  assert.equal((await search(h, '刘禅')).list[0], rows[2]);
  assert.equal((await search(h, '以德服人')).total, 1);
});

test('duplicate matches retain the highest ranked version rather than the first catalog row', async () => {
  const h = await createHarness();
  const rows = [
    row('100_0', '以德服人。', { general: '刘备、刘禅' }),
    row('200_0', '以德服人。'),
  ];
  setRows(h, rows);
  const result = await search(h, '刘备');
  assert.equal(result.total, 1);
  assert.equal(result.list[0], rows[1]);
});

test('text deduplication trims and collapses whitespace while retaining punctuation and case differences', async () => {
  const h = await createHarness();
  setRows(h, [
    row('100_0', '  A  line  '),
    row('100_1', 'A\t\nline'),
    row('100_2', 'A line!'),
    row('100_3', 'a line'),
    row('100_4', '   '),
  ]);
  const result = await search(h);
  assert.equal(result.total, 3);
  assert.deepEqual([...result.list].map(item => item.key), ['100_0', '100_2', '100_3']);
});

test('both cached and fresh queries fill the requested count with unique text, up to 200 results', async () => {
  const h = await createHarness();
  setRows(h, [
    ...Array.from({ length: 250 }, (_, i) => row(`duplicate_${i}`, '以德服人。')),
    ...Array.from({ length: 205 }, (_, i) => row(`unique_${i}`, `台词${i}。`)),
  ]);
  for (const query of ['', '刘备']) {
    const first = await search(h, query, 3);
    assert.equal(first.total, 206);
    assert.equal(first.list.length, 3);
    assert.equal(new Set(first.list.map(item => item.text)).size, 3);
    const cached = await search(h, query, 200);
    assert.equal(cached.total, 206);
    assert.equal(cached.list.length, 200);
    assert.equal(new Set(cached.list.map(item => item.text)).size, 200);
  }
});

test('old cached catalog rows receive the display deduplication without losing their send keys', async () => {
  const h = await createHarness();
  h.storage.set(catalogKey, '{}');
  h.context.cachedRows = [row('100_0', '以德服人。'), row('200_0', '以德服人。', { skinId: 20 })];
  h.run('readSoundRowsCache = async () => ({ rows: cachedRows, defaultSkin: { 1: 10 } });');
  await h.api.ensureSoundIndex();
  assert.equal((await search(h)).total, 1);
  assert.equal(h.api.sound.rowByKey.size, 2);
});

test('rendered totals, displayed row limits and clicks use the deduplicated result and its original key', async () => {
  const h = await createHarness();
  const rows = [
    row('100_0', '以德服人。'),
    row('200_0', '以德服人。', { skin: '龙跃', skinId: 20, sound: 'longyue' }),
    row('100_1', '汉室未衰。'),
  ];
  setRows(h, rows);
  const events = new Map();
  const total = { textContent: '' };
  const results = Object.assign(container(), {
    parentElement: { querySelector: () => total },
    addEventListener: (name, fn) => events.set(name, fn),
  });
  h.api.bindSoundResults(results, true);
  h.api.requestSoundSearch(results, '', 2);
  h.timers.advance(0);
  await flush();
  assert.equal(total.textContent, '2');
  assert.equal((results.innerHTML.match(/class="sgs-syn-phrase"/g) || []).length, 2);

  h.api.requestSoundSearch(results, '龙跃', 2);
  h.timers.advance(420);
  await flush();
  assert.equal(total.textContent, '1');
  assert.match(results.innerHTML, /data-sgs-syn-key="200_0"/);
  h.run(`globalThis.sentKeys = []; globalThis.previewKeys = [];
    inGame = () => true;
    window.__JND = { sendOfficialSkinPhrase: async key => { sentKeys.push(key); return { ok: true }; } };
    playPhraseAudio = item => previewKeys.push(item.key);`);
  const phrase = { getAttribute: () => '200_0', closest: () => phrase };
  const playButton = { closest: () => phrase };
  const click = playing => events.get('click')({
    target: { closest: selector => selector === '.sgs-syn-play' ? (playing ? playButton : null) : selector === '.sgs-syn-phrase' ? phrase : null },
    preventDefault() {}, stopPropagation() {},
  });
  click(false);
  await flush();
  click(true);
  assert.deepEqual([...h.context.sentKeys], ['200_0']);
  assert.deepEqual([...h.context.previewKeys], ['200_0']);
});

test('large empty searches still yield and can be cancelled before caching partial results', async () => {
  const h = await createHarness();
  setRows(h, Array.from({ length: 8001 }, (_, i) => row(`key_${i}`, `台词${i % 4}`)));
  const token = h.api.makeSearchToken();
  const pending = h.api.searchSoundAsync({ query: '', limit: 10, token });
  assert.equal(h.timers.tasks.size, 1);
  token.cancel();
  h.timers.advance(0);
  assert.equal(await pending, null);
  assert.equal(h.api.sound.searchCache.has(''), false);
});
