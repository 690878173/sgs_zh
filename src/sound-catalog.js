const sound = {
  rows: [],
  rowByKey: new Map(),
  loaded: false,
  loading: false,
  promise: null,
  catalogKey: '',
  catalog: null,
  generalHeadSkin: new Map(),
  searchCache: new Map(),
  error: '',
  errorAt: 0,
  loadMs: 0,
  query: '',
  statusEls: [],
};

const skillNameCache = new Map();
const headUrlCache = new Map();
const generalDescriptorCache = new Map();

function generalDescriptorOf(id) {
  const gid = Number(id);
  if (!gid) return null;
  if (generalDescriptorCache.has(gid)) return generalDescriptorCache.get(gid);
  const J = window.__JND;
  const descriptor = J && typeof J.getGeneralHeadDescriptor === 'function' ? safe(() => J.getGeneralHeadDescriptor(gid), null) : null;
  generalDescriptorCache.set(gid, descriptor);
  return descriptor;
}

function resolveSkillName(skillId) {
  const id = Number(skillId);
  if (!id) return '';
  if (skillNameCache.has(id)) return skillNameCache.get(id);
  let name = '';
  const J = window.__JND;
  if (J && typeof J.resolveSpellName === 'function') name = safe(() => J.resolveSpellName(id), '') || '';
  skillNameCache.set(id, name);
  return name;
}

function currentSelfGeneralId() {
  const mgr = findGameManager();
  const seat = mgr && safe(() => (typeof mgr.SelfSeat === 'function' ? mgr.SelfSeat() : mgr.seats && mgr.seats[mgr.selfSeatIndex]), null);
  if (!seat) return 0;
  const direct = safe(() => seat.GeneralId ?? seat.GeneralID ?? seat.generalId, null);
  if (direct != null && Number(direct)) return Number(direct);
  const general = safe(() => seat.General || seat.general, null);
  const id = safe(() => general && (general.ID ?? general.Id ?? general.id ?? general.GeneralID ?? general.GeneralId), null);
  return Number(id) || 0;
}

function currentSelfSkinId() {
  const mgr = findGameManager();
  const seat = mgr && safe(() => (typeof mgr.SelfSeat === 'function' ? mgr.SelfSeat() : mgr.seats && mgr.seats[mgr.selfSeatIndex]), null);
  if (!seat) return 0;
  return Number(seat.SkinID || seat.SkinItemID || seat.Skin2ID || 0) || 0;
}

function descriptorUrl(descriptor) {
  if (!descriptor) return '';
  if (typeof descriptor === 'string') return descriptor;
  const candidates = [
    descriptor.url,
    descriptor.headUrl,
    descriptor.headURL,
    descriptor.src,
    descriptor.path,
    descriptor.textureUrl,
    descriptor.texture && (descriptor.texture.url || descriptor.texture._url),
    descriptor.head && (descriptor.head.url || descriptor.head.src),
    descriptor.descriptor && (descriptor.descriptor.url || descriptor.descriptor.src),
  ];
  for (const value of candidates) {
    if (typeof value === 'string' && value) return value;
  }
  return '';
}

function generalHeadUrls(generalId, skinId, withDescriptor) {
  const id = Number(generalId);
  const sid = Number(skinId);
  if (!id && !sid) return [];
  const cacheKey = `${id}|${sid}|${withDescriptor === false ? 'base' : 'full'}`;
  if (headUrlCache.has(cacheKey)) return headUrlCache.get(cacheKey);
  const urls = [];
  const add = value => {
    if (value == null || value === '') return;
    let url = '';
    try {
      if (typeof value === 'string' && /^(https?:|res\/)/i.test(value)) {
        url = new URL(value, location.href).href;
      } else {
        const resource = String(value);
        if (!/^\d+$/.test(resource)) return;
        url = new URL(`res/assets/runtime/general/head/${resource}.png`, location.href).href;
      }
    } catch (_) {
      return;
    }
    if (url && !urls.includes(url)) urls.push(url);
  };

  const cat = sound.catalog;
  if (sid) {
    add(sid);
    const item = cat && cat.skinItem && cat.skinItem[sid];
    const relation = cat && cat.skinRelation;
    if (relation) {
      add(relation[sid]);
      if (item) add(relation[item]);
    }
    const reverse = cat && cat.reverseSkinRelation;
    if (reverse) {
      add(reverse[sid]);
      if (item) add(reverse[item]);
    }
  }

  const J = window.__JND;
  if (withDescriptor !== false && id) {
    const descriptor = generalDescriptorOf(id);
    add(descriptorUrl(descriptor));
  }
  if (id && cat && cat.defaultSkin && cat.defaultSkin[id]) add(cat.defaultSkin[id]);
  if (id && sound.generalHeadSkin.has(id)) add(sound.generalHeadSkin.get(id));

  headUrlCache.set(cacheKey, urls);
  return urls;
}

function resolveVoiceUrl(tag, soundKey) {
  const key = String(soundKey || '').trim();
  if (!key) return '';
  if (/^(https?:|res\/)/i.test(key)) {
    try { return new URL(key, location.href).href; } catch (_) { return key; }
  }
  const name = key.replace(/\.(mp3|wav|ogg)$/i, '');
  const tagValue = String(tag || '').trim();
  const dir = tagValue
    ? `res/assets/runtime/voice/skin/${tagValue}/`
    : 'res/assets/runtime/voice/spell/';
  try {
    return new URL(`${dir}${name}.mp3`, location.href).href;
  } catch (_) {
    return '';
  }
}

function findCatalogKey() {
  return safe(() => {
    let found = '';
    let version = -1;
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const key = localStorage.key(i);
      const match = key && key.match(/^jnd:skin-config-catalog:v(\d+):/);
      if (!match || key.includes(':latest') || Number(match[1]) <= version) continue;
      found = key;
      version = Number(match[1]);
    }
    return found;
  }, '');
}

async function gunzipBase64(text) {
  const binary = atob(text);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  return await new Response(stream).text();
}

function prepareSoundRow(row) {
  if (!row) return row;
  row.generalLower = String(row.general || '').toLowerCase();
  row.skinLower = String(row.skin || '').toLowerCase();
  row.skillLower = String(row.skill || '').toLowerCase();
  row.textLower = String(row.text || '').toLowerCase();
  row.tagLower = String(row.tag || '').toLowerCase();
  row.hay = `${row.textLower} ${row.generalLower} ${row.skinLower} ${row.skillLower} ${row.tagLower}`;
  return row;
}

function scheduleSoundPrepare() {
  const rows = sound.rows;
  let index = 0;
  const step = () => {
    if (sound.rows !== rows) return;
    const end = Math.min(rows.length, index + 2000);
    for (; index < end; index++) {
      const row = rows[index];
      if (row && !row.hay) prepareSoundRow(row);
    }
    if (index < rows.length) yieldToMain().then(step);
  };
  yieldToMain().then(step);
}

async function buildSoundIndex(cat) {
  const rows = [];
  const seen = new Set();
  const generalName = cat.generalName || {};
  const skinItem = cat.skinItem || {};
  const skinSearchKey = cat.skinSearchKey || {};
  const itemName = cat.itemName || {};
  const skinGenerals = cat.skinGenerals || {};
  const defaultSkin = cat.defaultSkin || {};
  const chatMap = cat.skinChatPhrase || {};
  const generalHeadSkin = new Map();

  sound.catalog = cat;
  sound.generalHeadSkin = generalHeadSkin;
  headUrlCache.clear();
  for (const skinId of Object.keys(skinGenerals)) {
    const gids = skinGenerals[skinId];
    if (!Array.isArray(gids)) continue;
    for (const gid of gids) {
      const generalId = Number(gid);
      if (generalId && !generalHeadSkin.has(generalId)) generalHeadSkin.set(generalId, Number(skinId));
    }
  }
  for (const gid of Object.keys(defaultSkin)) {
    const generalId = Number(gid);
    const skinId = Number(defaultSkin[gid]);
    if (generalId && skinId) generalHeadSkin.set(generalId, skinId);
  }

  const nameOf = id => generalName[id] || '';
  const skinOf = skinId => {
    const item = skinItem[skinId];
    const searchKey = skinSearchKey[item];
    if (searchKey) {
      const parts = String(searchKey).split('*');
      if (parts[0]) return parts[0];
    }
    return itemName[item] || '';
  };

  let skinCount = 0;
  let built = 0;
  for (const skinId of Object.keys(chatMap)) {
    const entries = chatMap[skinId];
    if (!Array.isArray(entries)) continue;
    for (const entry of entries) {
      if (!Array.isArray(entry)) continue;
      const gids = Array.isArray(entry[0]) ? entry[0] : [];
      const resolvedGids = gids.length ? gids : (Array.isArray(skinGenerals[skinId]) ? skinGenerals[skinId] : []);
      const generalId = Number(resolvedGids[0]) || 0;
      const skillId = Number(entry[1]) || 0;
      const tag = String(entry[4] || '');
      const confId = Number(entry[3]) || 0;
      const texts = entry[5];
      if (!confId || !Array.isArray(texts)) continue;
      let general = resolvedGids.map(nameOf).filter(Boolean).join('、');
      if (!general) continue;
      const skin = skinOf(skinId);
      const skill = resolveSkillName(skillId);
      for (const item of texts) {
        if (!Array.isArray(item)) continue;
        const index = Number(item[0]);
        const phrase = String(item[1] || '').trim();
        const soundUrl = String(item[2] || '');
        if (!phrase) continue;
        const key = `${confId}_${index}`;
        if (seen.has(key)) continue;
        seen.add(key);
        rows.push({
          key,
          text: phrase,
          general,
          generals: resolvedGids.map(id => ({ id: Number(id), name: nameOf(id) })).filter(g => g.id && g.name),
          generalId,
          skinId: Number(skinId),
          skin,
          skillId,
          skill,
          tag,
          sound: soundUrl,
          source: 'catalog',
        });
        built++;
        if (built >= 3000) {
          built = 0;
          await yieldToMain();
        }
      }
    }
    skinCount++;
    if (skinCount % 20 === 0) await yieldToMain();
  }

  sound.rows = rows;
  sound.rowByKey = new Map(rows.map(row => [row.key, row]));
  sound.searchCache.clear();
  sound.loaded = true;
  sound.loading = false;
  sound.error = '';
  sound.errorAt = 0;
  sound.catalogKey = findCatalogKey();
  updateSoundStatus();
  return rows;
}

function buildRuntimeIndex() {
  const rows = [];
  const seen = new Set();
  const J = window.__JND;
  const mgr = findGameManager();
  const selfSeat = mgr && safe(() => (typeof mgr.SelfSeat === 'function' ? mgr.SelfSeat() : mgr.seats && mgr.seats[mgr.selfSeatIndex]), null);
  const general = selfSeat && safe(() => {
    const g = selfSeat.General || selfSeat.general;
    return g && (g.GeneralName || g.generalName || g.Name || g.name || g.ShortName) || '';
  }, '');
  const selfGeneralId = currentSelfGeneralId();
  const selfSkinId = currentSelfSkinId();

  const add = (key, text, extra) => {
    if (!key || !text) return;
    const k = String(key);
    if (seen.has(k)) return;
    seen.add(k);
    const row = Object.assign({ key: k, text: String(text), general: String(extra && extra.general || general || ''), skin: String(extra && extra.skin || ''), skill: String(extra && extra.skill || ''), skillId: Number(extra && extra.skillId) || 0, tag: '', sound: '', source: 'runtime' }, extra || {});
    row.generalId = Number(row.generalId) || selfGeneralId || 0;
    row.skinId = Number(row.skinId) || selfSkinId || 0;
    if (!row.general) return;
    rows.push(prepareSoundRow(row));
  };

  const diag = J && typeof J.inspectInGameSkinPhrases === 'function' ? safe(() => J.inspectInGameSkinPhrases(), null) : null;
  if (diag) {
    const harvest = item => {
      if (!item || typeof item !== 'object') return;
      const key = item.skinChatPhraseKey || item.phraseKey || item.key || (item.phraseRow && (item.phraseRow.skinChatPhraseKey || item.phraseRow.key));
      const text = item.dialog || item.msg || item.message || item.text || item.Msg || (item.phraseRow && (item.phraseRow.dialog || item.phraseRow.msg || item.phraseRow.text));
      if (key && text) add(key, text, { general: item.generalName || item.general, generalId: item.generalId || item.generalID || (Array.isArray(item.generalIds) ? item.generalIds[0] : 0), skinId: item.skinId || item.skinItemId, skin: item.skinName, skill: item.skillName, skillId: item.skillId });
    };
    (diag.eligibleRows || []).forEach(harvest);
    (diag.slotCandidates || []).forEach(candidate => {
      if (!candidate || typeof candidate !== 'object') return;
      (candidate.rows || candidate.phrases || candidate.items || []).forEach(harvest);
      harvest(candidate);
    });
    (diag.view && diag.view.officialNodes || []).forEach(item => harvest(item));
  }

  const qcv = findNode(stage(), 'QuickChatTextView');
  if (qcv && Array.isArray(qcv.itemUIs)) {
    for (const item of qcv.itemUIs) {
      const data = item && item.data;
      if (!data || Number(data.ChatType) !== 52) continue;
      add(data.SkinChatPhraseKey, data.Msg, { general, generalId: selfGeneralId, skinId: selfSkinId, skillId: data.SkillID, skill: resolveSkillName(data.SkillID), sound: data.Sound });
    }
  }

  return rows;
}

const SOUND_ROWS_CACHE_KEY = 'soundRows:v3';

async function readSoundRowsCache(catalogKey) {
  try {
    if (typeof shotGet !== 'function') return null;
    const record = await shotGet(SOUND_ROWS_CACHE_KEY);
    if (!record || record.catalogKey !== catalogKey || !Array.isArray(record.rows) || !record.rows.length) return null;
    return record;
  } catch (_) {
    return null;
  }
}

function writeSoundRowsCache(catalogKey) {
  try {
    if (typeof shotSet !== 'function' || !sound.rows.length) return;
    const defaultSkin = (sound.catalog && sound.catalog.defaultSkin) || null;
    shotSet(SOUND_ROWS_CACHE_KEY, { catalogKey, rows: sound.rows, defaultSkin }).catch(() => {});
  } catch (_) {}
}

function ensureSoundIndex() {
  if (sound.loaded) return Promise.resolve(sound.rows);
  if (sound.loading) return sound.promise || Promise.resolve(sound.rows);
  if (sound.error && sound.errorAt && Date.now() - sound.errorAt < 15000 && !sound.rows.length) {
    return Promise.resolve(sound.rows);
  }
  const key = findCatalogKey();
  if (key && sound.catalogKey === key && sound.rows.length) {
    sound.loaded = true;
    return Promise.resolve(sound.rows);
  }
  sound.loading = true;
  sound.error = '';
  updateSoundStatus();
  sound.promise = (async () => {
    try {
      if (!key) throw new Error('未找到锦囊袋台词目录，请先启用锦囊袋并加载台词数据，或进入牌局后重试');
      const startedAt = performance.now();
      const cachedRows = await readSoundRowsCache(key);
      if (cachedRows) {
        const rows = cachedRows.rows;
        const defaultSkin = cachedRows.defaultSkin || {};
        const headMap = new Map();
        for (const gid of Object.keys(defaultSkin)) {
          const generalId = Number(gid);
          const skinId = Number(defaultSkin[gid]);
          if (generalId && skinId) headMap.set(generalId, skinId);
        }
        for (const row of rows) {
          if (row.generalId && row.skinId && !headMap.has(row.generalId)) headMap.set(row.generalId, row.skinId);
        }
        sound.rows = rows;
        sound.rowByKey = new Map(rows.map(row => [row.key, row]));
        sound.catalog = { defaultSkin, skinItem: {}, skinRelation: {}, reverseSkinRelation: {} };
        sound.generalHeadSkin = headMap;
        headUrlCache.clear();
        sound.searchCache.clear();
        sound.loaded = true;
        sound.loading = false;
        sound.error = '';
        sound.errorAt = 0;
        sound.catalogKey = key;
        sound.loadMs = Math.round(performance.now() - startedAt);
        updateSoundStatus();
        safe(() => console.info(`[SGS-SYN] 台词缓存命中 ${sound.loadMs}ms rows=${rows.length}`));
        return sound.rows;
      }
      const record = JSON.parse(localStorage.getItem(key) || '{}');
      const recordAt = performance.now();
      let json;
      if (record.encoding === 'gzip-base64-v1' && record.data) {
        json = await gunzipBase64(record.data);
      } else if (typeof record.data === 'string') {
        json = record.data;
      } else {
        throw new Error('台词目录格式未知');
      }
      const gunzipAt = performance.now();
      const parsed = JSON.parse(json);
      const parseAt = performance.now();
      const cat = parsed.catalog || parsed;
      if (!cat || !cat.skinChatPhrase) throw new Error('台词目录缺少字段');
      await buildSoundIndex(cat);
      writeSoundRowsCache(key);
      const buildAt = performance.now();
      sound.loadMs = Math.round(buildAt - startedAt);
      safe(() => console.info(`[SGS-SYN] 台词索引 record=${Math.round(recordAt - startedAt)}ms gunzip=${Math.round(gunzipAt - recordAt)}ms parse=${Math.round(parseAt - gunzipAt)}ms build=${Math.round(buildAt - parseAt)}ms rows=${sound.rows.length}`));
    } catch (error) {
      sound.error = error && error.message ? error.message : String(error);
      sound.errorAt = Date.now();
      const fallback = safe(() => buildRuntimeIndex(), []);
      if (fallback.length) {
        sound.rows = fallback;
        sound.rowByKey = new Map(fallback.map(row => [row.key, row]));
        sound.loaded = true;
        sound.error = '';
        sound.errorAt = 0;
      }
    } finally {
      sound.loading = false;
      sound.promise = null;
      updateSoundStatus();
      if (sound.loaded) scheduleSoundPrepare();
      refreshSoundContainers();
    }
    return sound.rows;
  })();
  return sound.promise;
}

function refreshSoundContainers() {
  if (!sound.loaded) return;
  for (const el of document.querySelectorAll('.sgs-syn-results')) {
    if (el.__sgsSynHistory) {
      const root = el.closest('.sgs-syn-workspace');
      if (root) renderHistoryPage(root);
      continue;
    }
    if (el.__sgsSynQuery == null) continue;
    const kind = el.__sgsSynLimitKind || 'panel';
    renderSoundResults(el, el.__sgsSynQuery, getResultLimit(kind), { autoSend: el.__sgsSynAutoSend });
  }
}

function updateSoundStatus() {
  const text = sound.loading
    ? '台词库读取中…'
    : sound.loaded
      ? `台词库：${sound.rows.length} 条原始记录${sound.loadMs ? ` · 索引 ${sound.loadMs}ms` : ''}`
      : sound.error
        ? `台词库不可用：${sound.error}`
        : '台词库未载入';
  for (const el of sound.statusEls) {
    if (el) el.textContent = text;
  }
}
