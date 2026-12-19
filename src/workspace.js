function workspaceHtml(prefix) {
  const titles = ['台词库', '常用台词', '武将', '设置'];
  return `<div class="sgs-syn-workspace" data-sgs-workspace="${prefix}">
    <nav class="sgs-syn-pages" role="tablist" aria-label="综合功能页面">
      ${LIBRARY_PAGES.map((page, i) => `<button type="button" role="tab" id="${prefix}-tab-${page}" aria-controls="${prefix}-page-${page}" data-sgs-page="${page}">${titles[i]}</button>`).join('')}
    </nav>
    <div class="sgs-syn-workspace-scroll">
      <section role="tabpanel" id="${prefix}-page-catalog" aria-labelledby="${prefix}-tab-catalog" data-sgs-section="catalog" hidden>
        <div class="sgs-syn-quick-generals" data-sgs-quick-generals></div>
        <div class="sgs-syn-filters">
          <label>武将<select data-sgs-general aria-label="筛选武将"><option value="0">全部武将</option></select></label>
          <label>皮肤<select data-sgs-skin aria-label="筛选皮肤"><option value="0">全部皮肤</option></select></label>
          <button type="button" class="sgs-syn-text-btn" data-sgs-reset-filters>重置</button>
        </div>
        ${soundBlockHtml(prefix)}
      </section>
      <section role="tabpanel" id="${prefix}-page-history" aria-labelledby="${prefix}-tab-history" data-sgs-section="history" hidden>
        <div class="sgs-syn-toolbar"><h4>常用台词</h4><button type="button" class="sgs-syn-text-btn" data-sgs-clear="history">清空记录</button></div>
        <div class="sgs-syn-search-row">
          <input class="sgs-syn-input" data-sgs-history-query aria-label="搜索发送记录" placeholder="搜索发送过的台词 / 武将">
          <select class="sgs-syn-select" data-sgs-history-sort aria-label="发送记录排序"><option value="count">次数最多</option><option value="recent">最近发送</option></select>
        </div>
        <p class="sgs-syn-hint">成功发送后自动记录；相同文字合并计数。点台词再次发送，▶ 试听。</p>
        ${limitRowHtml('panel')}
        <div class="sgs-syn-results" data-sgs-history-results></div>
      </section>
      <section role="tabpanel" id="${prefix}-page-generals" aria-labelledby="${prefix}-tab-generals" data-sgs-section="generals" hidden>
        <input class="sgs-syn-input sgs-syn-general-query" data-sgs-general-query aria-label="搜索武将" placeholder="搜索武将，点击头像查看台词">
        <div data-sgs-general-list></div>
      </section>
      <section role="tabpanel" id="${prefix}-page-settings" aria-labelledby="${prefix}-tab-settings" data-sgs-section="settings" hidden>
        ${controlsHtml()}
        <div class="sgs-syn-sec"><span>记录管理</span></div>
        <p class="sgs-syn-hint">记录保存在当前游戏网址的浏览器中，刷新后保留。清空记录不影响锦囊袋台词目录。</p>
        <div class="sgs-syn-toolbar"><span>台词发送记录</span><button type="button" class="sgs-syn-text-btn" data-sgs-clear="history">清空台词记录</button></div>
        <div class="sgs-syn-toolbar"><span>最近浏览武将</span><button type="button" class="sgs-syn-text-btn" data-sgs-clear="recent">清空最近浏览</button></div>
      </section>
    </div>
    <div class="sgs-syn-workspace-status sgs-syn-hint" data-sgs-workspace-status></div>
  </div>`;
}

function workspaceResults(root) {
  return root.querySelector(`#sgs-syn-${root.dataset.sgsWorkspace}-results`);
}

function workspaceQuery(root) {
  return root.querySelector(`#sgs-syn-${root.dataset.sgsWorkspace}-input`);
}

function rememberWorkspaceScroll(root) {
  if (!root || !root.dataset.page || !root.__sgsOpened || root.__sgsRestoreScroll != null) return;
  library.view.scroll[root.dataset.page] = root.querySelector('.sgs-syn-workspace-scroll').scrollTop;
  saveLibrary(false);
}

function syncWorkspaceFilters(root) {
  const results = workspaceResults(root);
  results.__sgsSynGeneralId = Number(root.querySelector('[data-sgs-general]').value) || 0;
  results.__sgsSynSkinId = Number(root.querySelector('[data-sgs-skin]').value) || 0;
}

function showWorkspacePage(root, page, remember = true) {
  if (!LIBRARY_PAGES.includes(page)) return;
  root.__sgsOpened = true;
  const savedScroll = library.view.scroll[page] || 0;
  root.dataset.page = page;
  if (remember) { library.view.page = page; saveLibrary(); }
  for (const button of root.querySelectorAll('[data-sgs-page]')) {
    const selected = button.dataset.sgsPage === page;
    button.setAttribute('aria-selected', String(selected));
    button.tabIndex = selected ? 0 : -1;
  }
  for (const section of root.querySelectorAll('[data-sgs-section]')) section.hidden = section.dataset.sgsSection !== page;
  const scroller = root.querySelector('.sgs-syn-workspace-scroll');
  root.__sgsRestoreScroll = savedScroll;
  scroller.scrollTop = savedScroll;
  if (page === 'history') renderHistoryPage(root);
  if (page === 'settings') root.__sgsRestoreScroll = null;
  if (page === 'catalog' || page === 'generals') {
    if (page === 'catalog') renderSoundResults(workspaceResults(root), workspaceQuery(root).value, getResultLimit('panel'));
    const list = root.querySelector('[data-sgs-general-list]');
    if (page === 'generals' && !sound.loaded) list.innerHTML = '<div class="sgs-syn-empty">正在读取武将目录…</div>';
    ensureSoundIndex().then(() => ensureGeneralDirectory()).then(() => {
      if (!root.isConnected) return;
      updateWorkspaceDirectory(root);
      if (root.dataset.page === 'generals') renderGeneralPage(root);
    }).catch(() => {
      if (root.isConnected && root.dataset.page === 'generals') list.innerHTML = '<div class="sgs-syn-empty">目录暂时不可用，请稍后切换页面重试。</div>';
    });
  }
  refreshWorkspaceQuickGenerals(root);
}

function generalById(id) {
  id = Number(id);
  return library.directory.get(id) || library.pinned.find(g => g.id === id) || library.recent.find(g => g.id === id);
}

function selectWorkspaceGeneral(root, id) {
  id = Number(id) || 0;
  const general = generalById(id);
  if (id && !general) return;
  if (general) rememberGeneral(general);
  library.view.generalId = id;
  library.view.skinId = 0;
  library.view.query = '';
  library.view.scroll.catalog = 0;
  workspaceQuery(root).value = '';
  updateWorkspaceDirectory(root);
  showWorkspacePage(root, 'catalog');
  root.querySelector('.sgs-syn-workspace-scroll').scrollTop = 0;
  refreshWorkspaceRecords();
}

function updateWorkspaceDirectory(root) {
  const generalSelect = root.querySelector('[data-sgs-general]');
  if (root.__sgsDirectory !== library.directory || !generalSelect.querySelector(`option[value="${library.view.generalId}"]`)) {
    root.__sgsDirectory = library.directory;
    const entries = [...library.directory.values()].sort((a, b) => a.name.localeCompare(b.name, 'zh-CN'));
    const saved = generalById(library.view.generalId);
    if (saved && !library.directory.has(saved.id)) entries.push(saved);
    generalSelect.innerHTML = '<option value="0">全部武将</option>' + entries.map(g => `<option value="${g.id}">${escapeHtml(g.name)}</option>`).join('');
  }
  generalSelect.value = String(library.view.generalId);
  // Preserve a saved filter even before the full directory has arrived.
  if (!generalSelect.value && library.view.generalId) {
    generalSelect.insertAdjacentHTML('beforeend', `<option value="${library.view.generalId}">武将 ${library.view.generalId}</option>`);
    generalSelect.value = String(library.view.generalId);
  }
  const general = library.directory.get(library.view.generalId);
  const skins = root.querySelector('[data-sgs-skin]');
  skins.innerHTML = '<option value="0">全部皮肤</option>' + (general ? [...general.skins].map(([id, name]) => `<option value="${id}">${escapeHtml(name)}</option>`).join('') : '');
  skins.disabled = !general;
  skins.value = String(library.view.skinId);
  if (!skins.value) skins.value = '0';
  syncWorkspaceFilters(root);
}

function refreshWorkspaceQuickGenerals(root) {
  const items = [...library.pinned, ...library.recent].filter((g, i, all) => all.findIndex(other => other.id === g.id) === i).slice(0, 8);
  root.querySelector('[data-sgs-quick-generals]').innerHTML = `<span>快捷武将</span>${items.map(g => `<button type="button" class="sgs-syn-chip" data-sgs-open-general="${g.id}" aria-pressed="${library.view.generalId === g.id}">${escapeHtml(g.name)}</button>`).join('') || '<span class="sgs-syn-muted">在武将页选择后显示在这里</span>'}`;
}

function renderHistoryPage(root) {
  const container = root.querySelector('[data-sgs-history-results]');
  const entries = historyEntries(root.querySelector('[data-sgs-history-query]').value, root.querySelector('[data-sgs-history-sort]').value);
  container.__sgsSynHistory = true;
  const rows = entries.slice(0, getResultLimit('panel')).map(entry => {
    const current = sound.rowByKey.get(entry.row.key);
    return current && soundTextKey(current.text) === soundTextKey(entry.row.text) ? current : entry.row;
  });
  paintSoundResults(container, '', getResultLimit('panel'), { list: rows, total: entries.length });
  if (!entries.length) container.innerHTML = `<div class="sgs-syn-empty">${library.phrases.size ? '没有匹配的发送记录。' : '还没有发送记录。成功发送的台词会自动保存在这里。'}</div>`;
}

function generalCard(g) {
  const pinned = library.pinned.some(item => item.id === g.id);
  const urls = generalHeadUrls(g.id, g.skinId || 0);
  return `<div class="sgs-syn-general-card">
    <button type="button" class="sgs-syn-general-open" data-sgs-open-general="${g.id}" title="查看${escapeHtml(g.name)}的台词">
      <span class="sgs-syn-general-avatar">${urls.length ? `<img src="${escapeHtml(urls[0])}" alt="" loading="lazy">` : ''}<span>${escapeHtml(g.name.slice(0, 1))}</span></span>
      <span>${escapeHtml(g.name)}</span>
    </button>
    <button type="button" class="sgs-syn-pin" data-sgs-pin-general="${g.id}" aria-label="${pinned ? '取消固定' : '固定'}${escapeHtml(g.name)}" aria-pressed="${pinned}">${pinned ? '已固定' : '固定'}</button>
  </div>`;
}

function renderGeneralPage(root) {
  const target = root.querySelector('[data-sgs-general-list]');
  const query = root.querySelector('[data-sgs-general-query]').value.trim().toLowerCase();
  const matches = g => !query || g.name.toLowerCase().includes(query);
  const section = (title, items, action = '') => `<div class="sgs-syn-toolbar"><h4>${title}</h4>${action}</div><div class="sgs-syn-general-grid">${items.map(generalCard).join('') || '<p class="sgs-syn-muted">暂无武将</p>'}</div>`;
  const all = [...library.directory.values()].filter(matches).sort((a, b) => a.name.localeCompare(b.name, 'zh-CN'));
  root.__sgsGeneralLimit = root.__sgsGeneralLimit || 80;
  target.innerHTML = section('已固定', library.pinned.filter(matches)) +
    section('最近浏览', library.recent.filter(matches), '<button type="button" class="sgs-syn-text-btn" data-sgs-clear="recent">清空最近</button>') +
    section(`全部武将 · ${all.length}`, all.slice(0, root.__sgsGeneralLimit)) +
    (all.length > root.__sgsGeneralLimit ? '<button type="button" class="sgs-syn-btn sgs-syn-more" data-sgs-more-generals>显示更多武将</button>' : '') +
    (!sound.loaded ? `<p class="sgs-syn-hint">${escapeHtml(sound.error || '目录未载入，请稍后切换页面重试。')}</p>` : '');
  for (const img of target.querySelectorAll('img')) img.addEventListener('error', () => img.remove(), { once: true });
  if (root.__sgsRestoreScroll != null) {
    root.querySelector('.sgs-syn-workspace-scroll').scrollTop = root.__sgsRestoreScroll;
    root.__sgsRestoreScroll = null;
  }
}

function refreshWorkspaceRecords() {
  for (const root of document.querySelectorAll('.sgs-syn-workspace')) {
    refreshWorkspaceQuickGenerals(root);
    if (root.dataset.page === 'history') renderHistoryPage(root);
    if (root.dataset.page === 'generals') renderGeneralPage(root);
  }
  // Update counts without rebuilding the catalog rows under the pointer.
  for (const el of document.querySelectorAll('[data-sgs-use-count]')) {
    const entry = library.phrases.get(el.dataset.sgsUseCount);
    el.textContent = entry ? `已发 ${entry.count} 次` : '';
  }
}

function bindWorkspace(scope, prefix) {
  const root = scope.querySelector('.sgs-syn-workspace');
  if (!root || root.__sgsWorkspaceBound) return;
  root.__sgsWorkspaceBound = true;
  const query = workspaceQuery(root);
  query.value = library.view.query;
  root.querySelector('[data-sgs-history-query]').value = library.view.historyQuery;
  root.querySelector('[data-sgs-history-sort]').value = library.view.historySort;
  root.querySelector('[data-sgs-general-query]').value = library.view.generalQuery;
  bindControlsScope(root);
  bindSoundScope(root, prefix, true);
  const history = root.querySelector('[data-sgs-history-results]');
  history.__sgsSynHistory = true;
  bindSoundResults(history, true);
  for (const section of root.querySelectorAll('[data-sgs-section]')) bindLimitInput(section);
  const status = root.querySelector('[data-sgs-workspace-status]');
  sound.statusEls = sound.statusEls.filter(el => el && el.isConnected);
  sound.statusEls.push(status);
  root.addEventListener('input', event => {
    if (event.target === query) { library.view.query = query.value; saveLibrary(false); }
    if (event.target.matches('[data-sgs-history-query]')) {
      library.view.historyQuery = event.target.value; saveLibrary(false); renderHistoryPage(root);
    }
    if (event.target.matches('[data-sgs-general-query]')) {
      library.view.generalQuery = event.target.value; root.__sgsGeneralLimit = 80; saveLibrary(false); renderGeneralPage(root);
    }
  });
  // The search input intentionally stops bubbling game events.
  query.addEventListener('input', () => { library.view.query = query.value; saveLibrary(false); });
  root.addEventListener('change', event => {
    if (event.target.matches('[data-sgs-general]')) selectWorkspaceGeneral(root, event.target.value);
    if (event.target.matches('[data-sgs-skin]')) {
      library.view.skinId = Number(event.target.value) || 0;
      syncWorkspaceFilters(root); saveLibrary();
      renderSoundResults(workspaceResults(root), query.value, getResultLimit('panel'));
    }
    if (event.target.matches('[data-sgs-history-sort]')) {
      library.view.historySort = event.target.value; saveLibrary(); renderHistoryPage(root);
    }
  });
  root.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button) return;
    if (button.hasAttribute('data-sgs-page')) showWorkspacePage(root, button.dataset.sgsPage);
    if (button.hasAttribute('data-sgs-open-general')) selectWorkspaceGeneral(root, button.dataset.sgsOpenGeneral);
    if (button.hasAttribute('data-sgs-reset-filters')) selectWorkspaceGeneral(root, 0);
    if (button.hasAttribute('data-sgs-pin-general')) {
      togglePinnedGeneral(generalById(button.dataset.sgsPinGeneral)); refreshWorkspaceRecords();
    }
    if (button.hasAttribute('data-sgs-clear')) clearLibraryRecords(button.dataset.sgsClear);
    if (button.hasAttribute('data-sgs-more-generals')) { root.__sgsGeneralLimit += 80; renderGeneralPage(root); }
  });
  root.addEventListener('keydown', event => {
    if (event.target.matches('input, select, textarea')) event.stopPropagation();
    const tab = event.target.closest('[data-sgs-page]');
    if (tab && ['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(event.key)) {
      event.preventDefault();
      const index = LIBRARY_PAGES.indexOf(tab.dataset.sgsPage);
      const page = event.key === 'Home' ? 'catalog' : event.key === 'End' ? 'settings' : LIBRARY_PAGES[(index + (event.key === 'ArrowRight' ? 1 : 3)) % 4];
      showWorkspacePage(root, page); root.querySelector(`[data-sgs-page="${page}"]`).focus();
    }
  });
  const scroller = root.querySelector('.sgs-syn-workspace-scroll');
  scroller.addEventListener('scroll', () => rememberWorkspaceScroll(root), { passive: true });
  updateWorkspaceDirectory(root);
  // Mounting a hidden panel must not trigger catalog loading.
  for (const section of root.querySelectorAll('[data-sgs-section]')) section.hidden = section.dataset.sgsSection !== library.view.page;
  root.dataset.page = library.view.page;
  for (const tab of root.querySelectorAll('[data-sgs-page]')) {
    tab.setAttribute('aria-selected', String(tab.dataset.sgsPage === library.view.page));
    tab.tabIndex = tab.dataset.sgsPage === library.view.page ? 0 : -1;
  }
  scroller.scrollTop = library.view.scroll[library.view.page] || 0;
  refreshWorkspaceQuickGenerals(root);
  updateSoundStatus();
}

function openWorkspace(scope) {
  const root = scope && scope.querySelector('.sgs-syn-workspace');
  if (root) showWorkspacePage(root, root.dataset.page || library.view.page, false);
  return !!root;
}
