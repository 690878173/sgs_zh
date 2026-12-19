const LIBRARY_KEY = 'sgs-synthesize:library:v1';
const LIBRARY_PAGES = ['catalog', 'history', 'generals', 'settings'];
const library = {
  phrases: new Map(), recent: [], pinned: [],
  view: { page: 'catalog', query: '', generalId: 0, skinId: 0, historyQuery: '',
    historySort: 'count', generalQuery: '', scroll: {} },
  directory: new Map(), directoryRows: null, directoryPromise: null,
  saveTimer: 0, storageWarning: false,
};

function phraseSnapshot(row) {
  const result = {};
  for (const key of ['key', 'text', 'general', 'skin', 'skill', 'tag', 'sound', 'voiceUrl', 'source']) {
    result[key] = String(row[key] || '').slice(0, key === 'text' ? 5000 : 1000);
  }
  for (const key of ['generalId', 'skinId', 'skillId']) result[key] = Number(row[key]) || 0;
  result.generals = rowGenerals(row);
  return result;
}

function rowGenerals(row) {
  if (Array.isArray(row.generals)) return row.generals
    .filter(g => Number(g.id) > 0 && g.name).map(g => ({ id: Number(g.id), name: String(g.name) }));
  return Number(row.generalId) > 0 && row.general
    ? [{ id: Number(row.generalId), name: String(row.general).split('、')[0] }] : [];
}

function readLibrary() {
  try {
    const data = JSON.parse(localStorage.getItem(LIBRARY_KEY) || '{}');
    for (const entry of (Array.isArray(data.phrases) ? data.phrases : []).slice(0, 1000)) {
      if (!entry || !entry.row || !entry.row.key || !entry.row.text || !Number.isFinite(entry.count) || entry.count <= 0) continue;
      const row = phraseSnapshot(entry.row);
      library.phrases.set(soundTextKey(row.text), { row, count: Math.floor(entry.count), lastSentAt: Number(entry.lastSentAt) || 0 });
    }
    const cleanGenerals = items => {
      const seen = new Set();
      return (Array.isArray(items) ? items : []).filter(g => {
        if (!g || !(Number(g.id) > 0) || !g.name || seen.has(Number(g.id))) return false;
        seen.add(Number(g.id));
        return true;
      }).map(g => ({ id: Number(g.id), name: String(g.name).slice(0, 80), lastViewedAt: Number(g.lastViewedAt) || 0 }));
    };
    library.recent = cleanGenerals(data.recent).slice(0, 20);
    library.pinned = cleanGenerals(data.pinned).slice(0, 100);
    const view = data.view || {};
    if (LIBRARY_PAGES.includes(view.page)) library.view.page = view.page;
    for (const key of ['query', 'historyQuery', 'generalQuery']) library.view[key] = String(view[key] || '').slice(0, 500);
    for (const key of ['generalId', 'skinId']) library.view[key] = Math.max(0, Number(view[key]) || 0);
    library.view.historySort = view.historySort === 'recent' ? 'recent' : 'count';
    for (const page of LIBRARY_PAGES) library.view.scroll[page] = Math.max(0, Number(view.scroll && view.scroll[page]) || 0);
  } catch (_) {}
}

function saveLibrary(immediate = true) {
  clearTimeout(library.saveTimer);
  const write = () => {
    library.saveTimer = 0;
    try {
      localStorage.setItem(LIBRARY_KEY, JSON.stringify({ version: 1,
        phrases: [...library.phrases.values()], recent: library.recent, pinned: library.pinned, view: library.view }));
    } catch (_) {
      if (!library.storageWarning) toast('记录暂时无法保存到浏览器，本次打开期间仍可使用');
      library.storageWarning = true;
    }
  };
  if (immediate) write();
  else library.saveTimer = setTimeout(write, 180);
}

function recordPhraseSent(row) {
  if (!row || !row.key) return;
  const key = soundTextKey(row.text);
  if (!key) return;
  const previous = library.phrases.get(key);
  library.phrases.set(key, { row: phraseSnapshot(row), count: (previous ? previous.count : 0) + 1, lastSentAt: Date.now() });
  if (library.phrases.size > 1000) {
    const oldest = [...library.phrases].sort((a, b) => a[1].lastSentAt - b[1].lastSentAt)[0];
    library.phrases.delete(oldest[0]);
  }
  saveLibrary();
  refreshWorkspaceRecords();
}

function historyEntries(query = '', sort = 'count') {
  const parts = String(query).trim().toLowerCase().split(/\s+/).filter(Boolean);
  return [...library.phrases.values()].filter(entry => {
    const row = entry.row;
    const hay = `${row.text} ${row.general} ${row.skin} ${row.skill}`.toLowerCase();
    return parts.every(part => hay.includes(part));
  }).sort((a, b) => (sort === 'count' ? b.count - a.count : 0) || b.lastSentAt - a.lastSentAt);
}

function rememberGeneral(general) {
  if (!general || !(Number(general.id) > 0)) return;
  const entry = { id: Number(general.id), name: String(general.name), lastViewedAt: Date.now() };
  library.recent = [entry, ...library.recent.filter(g => g.id !== entry.id)].slice(0, 20);
  saveLibrary();
}

function togglePinnedGeneral(general) {
  if (!general || !(Number(general.id) > 0)) return;
  const id = Number(general.id);
  if (library.pinned.some(g => g.id === id)) library.pinned = library.pinned.filter(g => g.id !== id);
  else if (library.pinned.length < 100) library.pinned.push({ id, name: String(general.name) });
  else toast('最多固定 100 个武将，请先取消部分固定');
  saveLibrary();
}

function clearLibraryRecords(kind) {
  const messages = { history: '清空所有台词发送记录和次数？台词目录和武将记录会保留。',
    recent: '清空最近浏览的武将？已固定的武将会保留。' };
  if (!messages[kind] || !window.confirm(messages[kind])) return false;
  if (kind === 'history') library.phrases.clear();
  else library.recent = [];
  saveLibrary();
  refreshWorkspaceRecords();
  return true;
}

function ensureGeneralDirectory() {
  const rows = sound.rows;
  if (library.directoryRows === rows) return Promise.resolve(library.directory);
  if (library.directoryPromise && library.directoryPromise.rows === rows) return library.directoryPromise;
  const promise = (async () => {
    const directory = new Map();
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      for (const general of rowGenerals(row)) {
        let entry = directory.get(general.id);
        if (!entry) {
          entry = { ...general, skinId: row.skinId, skins: new Map() };
          directory.set(general.id, entry);
        }
        if (Number(row.skinId) > 0) entry.skins.set(Number(row.skinId), row.skin || `皮肤 ${row.skinId}`);
      }
      if (i && i % 2000 === 0) await yieldToMain();
    }
    if (sound.rows === rows) {
      library.directory = directory;
      library.directoryRows = rows;
    }
    return directory;
  })();
  promise.rows = rows;
  library.directoryPromise = promise;
  return promise;
}

readLibrary();
