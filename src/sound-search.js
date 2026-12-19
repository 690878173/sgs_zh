const SEARCH_CHUNK = 4000;
const SEARCH_INTERVAL = 420;
const SEARCH_TIMEOUT = 4000;

const searchRuntime = {
  queue: new Map(),
  active: null,
  timer: 0,
  lastStart: 0,
};

function makeSearchToken() {
  return {
    cancelled: false,
    cancel() {
      this.cancelled = true;
    },
  };
}

function soundTextKey(text) {
  // Ignore formatting whitespace, but keep punctuation, case and wording intact.
  return String(text || '').trim().replace(/\s+/g, ' ');
}

function soundSearchKey(query, generalId = 0, skinId = 0) {
  const raw = String(query || '').trim().toLowerCase();
  return generalId || skinId ? JSON.stringify([raw, Number(generalId) || 0, Number(skinId) || 0]) : raw;
}

function soundResultsAreCurrent(container, query, limit) {
  return container.__sgsSynRendered === query && container.__sgsSynRenderedLimit === limit &&
    (container.__sgsSynRenderedFilter ?? soundSearchKey(query)) === soundSearchKey(query, container.__sgsSynGeneralId, container.__sgsSynSkinId);
}

function restoreResultScroll(container) {
  const workspace = container.closest && container.closest('.sgs-syn-workspace');
  const section = container.closest && container.closest('[data-sgs-section]');
  if (workspace && section && section.dataset.sgsSection === workspace.dataset.page && workspace.__sgsRestoreScroll != null) {
    workspace.querySelector('.sgs-syn-workspace-scroll').scrollTop = workspace.__sgsRestoreScroll;
    workspace.__sgsRestoreScroll = null;
  }
}

async function searchSoundAsync(job) {
  const query = job.query;
  const limit = job.limit;
  const token = job.token;
  const raw = String(query || '').trim().toLowerCase();
  const parts = raw.match(/[\u4e00-\u9fff]+|[a-z0-9]+/g) || [];
  const cacheKey = soundSearchKey(raw, job.generalId, job.skinId);
  const cached = sound.searchCache.get(cacheKey);
  if (cached) {
    return { list: cached.rows.slice(0, limit), total: cached.total };
  }
  const matches = new Map();
  const rows = sound.rows;
  const startedAt = Date.now();
  for (let index = 0; index < rows.length; index += SEARCH_CHUNK) {
    if (token.cancelled || Date.now() - startedAt > SEARCH_TIMEOUT) return null;
    const end = Math.min(rows.length, index + SEARCH_CHUNK);
    for (let i = index; i < end; i++) {
      const row = rows[i];
      if (!row.general) continue;
      if (job.generalId && !rowGenerals(row).some(g => g.id === job.generalId)) continue;
      if (job.skinId && Number(row.skinId) !== job.skinId) continue;
      let score = 0;
      if (parts.length) {
        if (!row.hay) prepareSoundRow(row);
        if (!parts.every(part => row.hay.indexOf(part) !== -1)) continue;
        const general = row.generalLower;
        const skin = row.skinLower;
        const skill = row.skillLower;
        const text = row.textLower;
        const tag = row.tagLower;
        for (const part of parts) {
          if (general === part) score += 1400;
          else if (general.indexOf(part) !== -1) score += 1000;
          if (skin.indexOf(part) !== -1) score += 280;
          if (skill.indexOf(part) !== -1) score += 240;
          if (text.indexOf(part) !== -1) score += 60;
          if (tag.indexOf(part) !== -1) score += 20;
        }
        if (general && general.indexOf(raw) !== -1) score += 700;
        if (skin && skin.indexOf(raw) !== -1) score += 160;
      }
      const textKey = soundTextKey(row.text);
      if (!textKey) continue;
      // Keep every source row in the catalog: another skin/general query may
      // need its key and audio. Only merge the matching display results.
      const previous = matches.get(textKey);
      if (!previous || score > previous.score) matches.set(textKey, { row, score });
    }
    job.remaining = rows.length - end;
    if (end < rows.length) await yieldToMain();
  }
  if (token.cancelled) return null;
  const scored = Array.from(matches.values());
  const elapsed = Date.now() - startedAt;
  if (elapsed > 120) safe(() => console.info(`[SGS-SYN] 搜索耗时 ${elapsed}ms query=${raw} matches=${scored.length}`));
  if (parts.length) scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    const ga = a.row.general || '';
    const gb = b.row.general || '';
    if (ga !== gb) return ga < gb ? -1 : 1;
    const ta = a.row.text || '';
    const tb = b.row.text || '';
    if (ta !== tb) return ta < tb ? -1 : 1;
    return 0;
  });
  const top = scored.slice(0, Math.min(200, scored.length)).map(item => item.row);
  sound.searchCache.set(cacheKey, { rows: top, total: scored.length });
  if (sound.searchCache.size > 12) {
    const oldest = sound.searchCache.keys().next().value;
    sound.searchCache.delete(oldest);
  }
  return { list: top.slice(0, limit), total: scored.length };
}

function paintSoundResults(container, query, limit, result) {
  container.__sgsSynRendered = query;
  container.__sgsSynRenderedLimit = limit;
  container.__sgsSynTotal = result.total;
  container.__sgsSynRenderedFilter = soundSearchKey(query, container.__sgsSynGeneralId, container.__sgsSynSkinId);
  container.__sgsSynRows = new Map(result.list.map(row => [row.key, row]));
  const totalEl = container.parentElement && container.parentElement.querySelector('[data-sgs-syn-limit-total]');
  if (totalEl) totalEl.textContent = String(result.total);
  if (!result.list.length) {
    container.innerHTML = '<div class="sgs-syn-empty">没有匹配的台词，换个武将名或台词关键词试试。</div>';
    container.__sgsSynAutoSend = false;
    restoreResultScroll(container);
    return;
  }
  const paintStart = performance.now();
  const html = result.list.map(row => {
    const general = row.general ? `<b>${rowGenerals(row).length ? rowGenerals(row).map(g => `<button type="button" class="sgs-syn-general-link" data-sgs-open-general="${g.id}">${escapeHtml(g.name)}</button>`).join('、') : escapeHtml(row.general)}</b>` : '';
    const skin = row.skin ? `<i>${escapeHtml(row.skin)}</i>` : '';
    const skill = row.skill ? `<em>[${escapeHtml(row.skill)}]</em>` : '';
    const entry = library.phrases.get(soundTextKey(row.text));
    const usage = `<span class="sgs-syn-usage" data-sgs-use-count="${escapeHtml(soundTextKey(row.text))}">${entry ? `已发 ${entry.count} 次` : ''}</span>`;
    const heads = generalHeadUrls(row.generalId, row.skinId);
    const avatar = heads.length
      ? `<img class="sgs-syn-phrase-avatar" src="${escapeHtml(heads[0])}" alt="" loading="lazy" data-sgs-syn-head="${row.generalId || 0}" data-sgs-syn-head-index="0" data-sgs-syn-head-urls="${escapeHtml(JSON.stringify(heads))}">`
      : '';
    return `<div class="sgs-syn-phrase" data-sgs-syn-key="${escapeHtml(row.key)}" role="button" tabindex="0" title="点击发送这句台词，右侧 ▶ 试听">` +
      `<span class="sgs-syn-phrase-main"><span class="sgs-syn-phrase-text">${escapeHtml(row.text)}</span>` +
      `<span class="sgs-syn-phrase-meta">${general}${skin}${skill}${usage}</span></span>` +
      avatar +
      '<button type="button" class="sgs-syn-play" data-sgs-syn-play="1" title="试听这句台词的语音" aria-label="试听">▶</button>' +
      (container.__sgsSynHistory ? `<button type="button" class="sgs-syn-history-remove" data-sgs-history-remove="${escapeHtml(row.key)}" aria-label="删除此条发送记录">删除</button>` : '') +
      '</div>';
  }).join('');
  container.innerHTML = html;
  for (const img of container.querySelectorAll('img.sgs-syn-phrase-avatar')) {
    const onError = () => {
      let urls = [];
      try { urls = JSON.parse(img.getAttribute('data-sgs-syn-head-urls') || '[]'); } catch (_) {}
      const next = Number(img.getAttribute('data-sgs-syn-head-index') || 0) + 1;
      if (Array.isArray(urls) && next < urls.length) {
        img.setAttribute('data-sgs-syn-head-index', String(next));
        img.src = urls[next];
        return;
      }
      img.removeEventListener('error', onError);
      img.remove();
    };
    img.addEventListener('error', onError);
  }
  restoreResultScroll(container);
  const paintMs = Math.round(performance.now() - paintStart);
  if (paintMs > 80) safe(() => console.info(`[SGS-SYN] 渲染 ${paintMs}ms rows=${result.list.length}`));
  if (container.__sgsSynAutoSend) {
    container.__sgsSynAutoSend = false;
    const first = container.querySelector('.sgs-syn-phrase');
    if (first) first.click();
  }
}

function pumpSearchQueue() {
  if (searchRuntime.active || searchRuntime.timer || !searchRuntime.queue.size) return;
  const delay = Math.max(0, SEARCH_INTERVAL - (Date.now() - searchRuntime.lastStart));
  searchRuntime.timer = setTimeout(() => {
    searchRuntime.timer = 0;
    drainSearchQueue();
  }, delay);
}

function drainSearchQueue() {
  if (searchRuntime.active || !searchRuntime.queue.size) return;
  const next = searchRuntime.queue.entries().next();
  if (next.done) return;
  const [container, job] = next.value;
  searchRuntime.queue.delete(container);
  searchRuntime.lastStart = Date.now();
  searchRuntime.active = job;
  const timeout = setTimeout(() => job.token.cancel(), SEARCH_TIMEOUT + 200);
  searchSoundAsync(job).then(result => {
    clearTimeout(timeout);
    searchRuntime.active = null;
    if (result && !job.token.cancelled && container.isConnected && container.__sgsSynQuery === job.query &&
        (container.__sgsSynGeneralId || 0) === (job.generalId || 0) && (container.__sgsSynSkinId || 0) === (job.skinId || 0)) {
      paintSoundResults(container, job.query, job.limit, result);
    }
    pumpSearchQueue();
  }).catch(() => {
    clearTimeout(timeout);
    searchRuntime.active = null;
    pumpSearchQueue();
  });
}

function cancelSoundSearch(container) {
  if (!container) return;
  const queued = searchRuntime.queue.get(container);
  if (queued) {
    queued.token.cancel();
    searchRuntime.queue.delete(container);
  }
  if (searchRuntime.active && searchRuntime.active.container === container) {
    searchRuntime.active.token.cancel();
  }
}

function requestSoundSearch(container, query, limit, options) {
  if (!container) return;
  const generalId = Number(container.__sgsSynGeneralId) || 0;
  const skinId = Number(container.__sgsSynSkinId) || 0;
  const cached = sound.searchCache.get(soundSearchKey(query, generalId, skinId));
  cancelSoundSearch(container);
  container.__sgsSynQuery = query;
  container.__sgsSynLimit = limit;
  container.__sgsSynAutoSend = !!(options && options.autoSend);
  if (cached) {
    paintSoundResults(container, query, limit, { list: cached.rows.slice(0, limit), total: cached.total });
    return;
  }
  const job = {
    container,
    query,
    limit,
    generalId,
    skinId,
    token: makeSearchToken(),
    remaining: sound.rows.length,
  };
  searchRuntime.queue.set(container, job);
  if (searchRuntime.active && searchRuntime.active.container !== container && searchRuntime.active.remaining > SEARCH_CHUNK * 2) {
    const active = searchRuntime.active;
    active.token.cancel();
    if (!searchRuntime.queue.has(active.container)) {
      searchRuntime.queue.set(active.container, {
        container: active.container,
        query: active.query,
        limit: active.limit,
          generalId: active.generalId,
          skinId: active.skinId,
        token: makeSearchToken(),
        remaining: sound.rows.length,
      });
    }
  }
  pumpSearchQueue();
}

function renderSoundResults(container, query, limit, options) {
  if (!container) return;
  container.__sgsSynQuery = query;
  container.__sgsSynLimit = limit;
  container.__sgsSynAutoSend = !!(options && options.autoSend);
  if (!sound.loaded) {
    const pending = ensureSoundIndex();
    const showUnavailable = () => {
      container.__sgsSynAutoSend = false;
      const message = sound.error || '暂时没有可用的台词，请先进入牌局。';
      container.innerHTML = `<div class="sgs-syn-empty">${escapeHtml(message)}；可稍后点击搜索重试。</div>`;
      restoreResultScroll(container);
    };
    if (sound.loading) {
      container.innerHTML = '<div class="sgs-syn-empty">正在读取锦囊袋台词目录…</div>';
    } else if (!sound.loaded) {
      showUnavailable();
    }
    if (container.__sgsSynLoadPromise !== pending) {
      container.__sgsSynLoadPromise = pending;
      pending.then(() => {
        if (container.__sgsSynLoadPromise !== pending) return;
        container.__sgsSynLoadPromise = null;
        if (!container.isConnected) return;
        // A failed load resolves too. Never recursively load again here: during
        // the retry cooldown that would create an endless Promise microtask loop.
        if (!sound.loaded || !sound.rows.length) {
          showUnavailable();
          return;
        }
        requestSoundSearch(container, container.__sgsSynQuery, container.__sgsSynLimit, {
          autoSend: container.__sgsSynAutoSend,
        });
      }).catch(error => {
        if (container.__sgsSynLoadPromise !== pending) return;
        container.__sgsSynLoadPromise = null;
        if (!container.isConnected) return;
        container.__sgsSynAutoSend = false;
        container.innerHTML = `<div class="sgs-syn-empty">${escapeHtml(error && error.message || '台词库读取失败')}；请稍后重试。</div>`;
      });
    }
    return;
  }
  if (!sound.rows.length) {
    container.innerHTML = `<div class="sgs-syn-empty">${escapeHtml(sound.error || '暂时没有可用的台词，请先进入牌局。')}</div>`;
    return;
  }
  requestSoundSearch(container, query, limit, options);
}

function bindSoundResults(container, isPanel) {
  if (!container || container.__sgsSynBound) return;
  container.__sgsSynBound = true;
  container.__sgsSynLimitKind = container.closest && container.closest('.sgs-syn-modal') ? 'modal' : 'panel';
  const rowOf = node => {
    const item = node && node.closest ? node.closest('.sgs-syn-phrase') : null;
    const key = item && item.getAttribute('data-sgs-syn-key');
    return key ? (container.__sgsSynRows && container.__sgsSynRows.get(key)) || sound.rowByKey.get(key) : null;
  };
  container.addEventListener('click', event => {
    const target = event.target;
    if (!target || !target.closest) return;
    if (target.closest('[data-sgs-open-general]')) {
      const root = container.closest && container.closest('.sgs-syn-workspace');
      if (!root) {
        const id = Number(target.closest('[data-sgs-open-general]').dataset.sgsOpenGeneral);
        container.__sgsSynGeneralId = id;
        container.__sgsSynSkinId = 0;
        const modal = container.closest('.sgs-syn-modal');
        if (!modal) return;
        const input = modal.querySelector('.sgs-syn-input');
        input.value = '';
        updateModalFilter(modal, container);
        renderSoundResults(container, '', getResultLimit(container.__sgsSynLimitKind));
      }
      event.preventDefault();
      return;
    }
    const remove = target.closest('[data-sgs-history-remove]');
    if (remove) {
      event.preventDefault(); event.stopPropagation();
      const row = rowOf(remove);
      if (row && window.confirm('删除这句台词的发送记录和次数？')) {
        library.phrases.delete(soundTextKey(row.text)); saveLibrary(); refreshWorkspaceRecords();
      }
      return;
    }
    const playButton = target.closest('.sgs-syn-play');
    if (playButton) {
      event.preventDefault();
      event.stopPropagation();
      playPhraseAudio(rowOf(playButton), false, playButton);
      return;
    }
    const button = target.closest('.sgs-syn-phrase');
    if (!button) return;
    event.preventDefault();
    sendSoundRow(rowOf(button), isPanel);
  });
  container.addEventListener('keydown', event => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    const target = event.target;
    if (!target || !target.classList || !target.classList.contains('sgs-syn-phrase')) return;
    event.preventDefault();
    sendSoundRow(rowOf(target), isPanel);
  });
}
