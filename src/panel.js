const panelUi = {
  mounted: false,
  tab: null,
  pane: null,
  boundSidebar: null,
  startAt: Date.now(),
};

function toggleHtml(key, name, desc, checked) {
  return `<div class="jnd-block"><label class="jnd-opt jnd-opt-switch"><span class="jnd-opt-tx"><span class="jnd-opt-name">${name}</span><span class="jnd-opt-desc">${desc}</span></span><span class="jnd-cm-hit"><input type="checkbox" class="jnd-cm-input" data-sgs-syn="${key}"${checked ? ' checked' : ''} aria-label="${name}"><span class="jnd-cm-ctl" aria-hidden="true"><span class="jnd-cm-on jnd-cm-key">ON</span><span class="jnd-cm-off-label jnd-cm-key">OFF</span></span></span></label></div>`;
}

function controlsHtml() {
  const integrated = settings.panelMode !== 'standalone';
  return `
    <div class="sgs-syn-sec"><span>面板设置</span></div>
    <div class="sgs-syn-mode-label">面板形态</div>
    <div class="sgs-syn-seg">
      <button type="button" data-sgs-syn-mode="integrated" class="${integrated ? 'is-active' : ''}">并入锦囊袋</button>
      <button type="button" data-sgs-syn-mode="standalone" class="${integrated ? '' : 'is-active'}">独立面板</button>
    </div>
    <div class="sgs-syn-hotkey-row">
      <span>展开 / 关闭快捷键</span>
      <button type="button" class="sgs-syn-hotkey-btn" data-sgs-syn-hotkey="1">${escapeHtml(settings.hotkey || '未设置')}</button>
      <button type="button" class="sgs-syn-hotkey-clear" data-sgs-syn-hotkey-clear="1">清除</button>
    </div>
    <div class="sgs-syn-sec"><span>界面增强</span></div>
    ${toggleHtml('showcaseSearch', '设置展示搜索', '在「设置展示」窗口标题栏加搜索框，按武将名、皮肤名或拼音过滤。', settings.showcaseSearch)}
    ${toggleHtml('redDotCleaner', '立即去红点与新标', '更快隐藏红点与「新」角标；皮肤、武将界面的「新」会保留。', settings.redDotCleaner)}
    ${toggleHtml('jinnangDot', '锦囊袋圆点入口', '收起时只显示 26px 圆点，点击仍可正常展开锦囊袋。', settings.jinnangDot)}
    <div class="sgs-syn-sec"><span>牌局屏蔽</span></div>
    ${toggleHtml('blockOpponentChat', '屏蔽对手发言', '牌局中隐藏其他玩家发送的普通聊天、快捷短语与表情。', settings.blockOpponentChat)}
    ${toggleHtml('blockOtherSkinEffects', '屏蔽其他人皮肤特效', '其他座位触发皮肤技能特效时，本机不再播放。', settings.blockOtherSkinEffects)}
    ${toggleHtml('blockOtherVoice', '屏蔽其他人武将台词', '不再听到其他玩家的技能语音、死亡语音与武将台词快捷短语。', settings.blockOtherVoice)}
    <div class="sgs-syn-sec"><span>快捷键截图</span></div>
    <div class="sgs-syn-hotkey-row">
      <span>截图快捷键</span>
      <button type="button" class="sgs-syn-hotkey-btn" data-sgs-syn-shotkey="1">${escapeHtml(settings.shotKey || '未设置')}</button>
      <button type="button" class="sgs-syn-hotkey-clear" data-sgs-syn-shotkey-clear="1">清除</button>
    </div>
    <div class="sgs-syn-hint">支持单个按键（如 F8、P），按下时拦截该键的其他操作；输入框内不受影响。</div>
    <div class="sgs-syn-hotkey-row sgs-syn-sound-row">
      <span>截图音效</span>
      <button type="button" class="sgs-syn-preset-toggle" data-sgs-syn-shot-sound-drawer="1" aria-expanded="false" aria-controls="sgs-syn-sound-drawer">
        <span data-sgs-syn-shot-sound-label>保存音</span><i class="sgs-syn-caret" aria-hidden="true"></i>
      </button>
    </div>
    <div class="sgs-syn-drawer" id="sgs-syn-sound-drawer" data-sgs-syn-shot-sound-drawer-panel hidden>
      <div class="sgs-syn-preset" role="group" aria-label="截图音效预设">
        <button type="button" class="sgs-syn-preset-btn" data-sgs-syn-shot-sound-preset="none">无</button>
        <button type="button" class="sgs-syn-preset-btn" data-sgs-syn-shot-sound-preset="save">保存音</button>
        <button type="button" class="sgs-syn-preset-btn" data-sgs-syn-shot-sound-preset="alert">提示音</button>
        <button type="button" class="sgs-syn-preset-btn" data-sgs-syn-shot-sound-preset="shot">截图音</button>
        <button type="button" class="sgs-syn-preset-btn" data-sgs-syn-shot-sound-preset="shutter">快门音</button>
        <button type="button" class="sgs-syn-preset-btn" data-sgs-syn-shot-sound-preset="custom">自定义…</button>
      </div>
      <button type="button" class="sgs-syn-hotkey-clear" data-sgs-syn-shot-sound-clear="1">恢复默认</button>
    </div>
    <div class="sgs-syn-hotkey-row">
      <span>保存位置</span>
      <button type="button" class="sgs-syn-hotkey-btn" data-sgs-syn-shot-dir="1">选择文件夹</button>
      <button type="button" class="sgs-syn-hotkey-clear" data-sgs-syn-shot-dir-reset="1">默认</button>
    </div>
    <div class="sgs-syn-shot-info" data-sgs-syn-shot-dir-name></div>
  `;
}

function getResultLimit(kind) {
  const key = kind === 'modal' ? 'modalLimit' : 'panelLimit';
  const fallback = kind === 'modal' ? 50 : 10;
  const value = Number(settings[key]);
  if (!Number.isFinite(value) || value <= 0) return fallback;
  return Math.min(200, Math.max(1, Math.round(value)));
}

function limitRowHtml(kind) {
  return `<div class="sgs-syn-limit-row"><span>共 <b data-sgs-syn-limit-total>0</b> 句（已去重），显示前</span><input class="sgs-syn-limit-input" type="number" min="1" max="200" step="1" value="${getResultLimit(kind)}" data-sgs-syn-limit="1" data-sgs-syn-limit-kind="${kind}" aria-label="显示条数"><span>句</span></div>`;
}

function soundBlockHtml(prefix) {
  return `
    <div class="sgs-syn-sec"><span>/sound 台词搜索</span></div>
    <div class="sgs-syn-search-row">
      <input class="sgs-syn-input" id="sgs-syn-${prefix}-input" type="text" spellcheck="false" autocomplete="off" placeholder="搜索台词 / 武将名，例如：仁德 刘备">
      <button type="button" class="sgs-syn-btn" id="sgs-syn-${prefix}-open">打开</button>
    </div>
    <div class="sgs-syn-hint">点台词行发送，点右侧 ▶ 试听；在大厅里点行就是试听。相同文字只显示一条，可输入皮肤名查找对应版本。</div>
    <div class="sgs-syn-channel" data-sgs-syn-channel>发送通道：等待进入牌局</div>
    ${limitRowHtml('panel')}
    <div class="sgs-syn-results" id="sgs-syn-${prefix}-results"></div>
  `;
}

function bindControlsScope(scope) {
  if (!scope || scope.__sgsSynControlsBound) return;
  scope.__sgsSynControlsBound = true;
  scope.addEventListener('change', event => {
    const input = event.target;
    const key = input && input.getAttribute && input.getAttribute('data-sgs-syn');
    if (!key || !(key in DEFAULTS)) return;
    settings[key] = !!input.checked;
    saveSettings();
    applySetting(key);
    syncToggleUi();
  });
  scope.addEventListener('click', event => {
    const target = event.target && event.target.closest ? event.target : null;
    if (!target) return;
    const modeButton = target.closest('[data-sgs-syn-mode]');
    if (modeButton) {
      event.preventDefault();
      const mode = modeButton.getAttribute('data-sgs-syn-mode');
      if (mode === 'integrated' || mode === 'standalone') {
        settings.panelMode = mode;
        saveSettings();
        applyPanelMode();
        syncToggleUi();
      }
      return;
    }
    const hotkeyButton = target.closest('[data-sgs-syn-hotkey]');
    if (hotkeyButton) {
      event.preventDefault();
      startHotkeyCapture();
      return;
    }
    const hotkeyClear = target.closest('[data-sgs-syn-hotkey-clear]');
    if (hotkeyClear) {
      event.preventDefault();
      settings.hotkey = '';
      saveSettings();
      syncToggleUi();
      toast('面板快捷键已清除');
      return;
    }
    const shotKeyButton = target.closest('[data-sgs-syn-shotkey]');
    if (shotKeyButton) {
      event.preventDefault();
      startShotKeyCapture();
      return;
    }
    const shotKeyClear = target.closest('[data-sgs-syn-shotkey-clear]');
    if (shotKeyClear) {
      event.preventDefault();
      settings.shotKey = '';
      saveSettings();
      syncToggleUi();
      toast('截图快捷键已清除');
      return;
    }
    const shotSoundDrawer = target.closest('[data-sgs-syn-shot-sound-drawer]');
    if (shotSoundDrawer) {
      event.preventDefault();
      uiState.soundDrawerOpen = !uiState.soundDrawerOpen;
      syncShotUi();
      return;
    }
    const shotSoundPreset = target.closest('[data-sgs-syn-shot-sound-preset]');
    if (shotSoundPreset) {
      event.preventDefault();
      setShotSoundPreset(shotSoundPreset.getAttribute('data-sgs-syn-shot-sound-preset'));
      return;
    }
    const shotSoundPick = target.closest('[data-sgs-syn-shot-sound-pick]');
    if (shotSoundPick) {
      event.preventDefault();
      pickShotSound();
      return;
    }
    const shotSoundClear = target.closest('[data-sgs-syn-shot-sound-clear]');
    if (shotSoundClear) {
      event.preventDefault();
      clearShotSound();
      return;
    }
    const shotDirPick = target.closest('[data-sgs-syn-shot-dir]');
    if (shotDirPick) {
      event.preventDefault();
      pickShotDir();
      return;
    }
    const shotDirReset = target.closest('[data-sgs-syn-shot-dir-reset]');
    if (shotDirReset) {
      event.preventDefault();
      resetShotDir();
      return;
    }
  });
  syncShotUi();
}

function syncLimitInputs() {
  for (const input of document.querySelectorAll('[data-sgs-syn-limit]')) {
    const kind = input.getAttribute('data-sgs-syn-limit-kind') === 'modal' ? 'modal' : 'panel';
    const value = String(getResultLimit(kind));
    if (input.value !== value) input.value = value;
  }
}

function bindLimitInput(scope) {
  const input = scope && scope.querySelector('[data-sgs-syn-limit]');
  if (!input || input.__sgsSynLimitBound) return;
  input.__sgsSynLimitBound = true;
  const kind = input.getAttribute('data-sgs-syn-limit-kind') === 'modal' ? 'modal' : 'panel';
  const key = kind === 'modal' ? 'modalLimit' : 'panelLimit';
  const fallback = kind === 'modal' ? 50 : 10;
  const stop = event => event.stopPropagation();
  for (const type of ['keydown', 'keypress', 'keyup', 'mousedown', 'pointerdown', 'input', 'change']) {
    input.addEventListener(type, stop);
  }
  let timer = 0;
  const apply = (syncAll) => {
    let value = Number(input.value);
    if (!Number.isFinite(value)) value = fallback;
    value = Math.min(200, Math.max(1, Math.round(value)));
    settings[key] = value;
    saveSettings();
    if (syncAll) syncLimitInputs();
    refreshSoundContainers();
  };
  input.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(() => apply(false), 260);
  });
  input.addEventListener('change', () => {
    clearTimeout(timer);
    apply(true);
  });
  input.addEventListener('blur', () => {
    clearTimeout(timer);
    apply(true);
  });
}

const soundSearchJobs = new WeakMap();

function soundSearchState(input) {
  let state = soundSearchJobs.get(input);
  if (!state) {
    state = { seq: 0, lastAt: 0, composing: false, timer: 0 };
    soundSearchJobs.set(input, state);
  }
  return state;
}

function runSoundSearch(input, results, kind, options) {
  const state = soundSearchState(input);
  state.lastAt = Date.now();
  const limit = getResultLimit(kind);
  if (!(options && options.autoSend) && results.__sgsSynRendered === input.value && results.__sgsSynRenderedLimit === limit) return;
  renderSoundResults(results, input.value, limit, options);
}

function scheduleSoundSearch(input, results, kind, immediate) {
  const state = soundSearchState(input);
  clearTimeout(state.timer);
  if (state.composing) return;
  const seq = state.seq + 1;
  state.seq = seq;
  state.timer = setTimeout(() => {
    state.timer = 0;
    if (state.seq !== seq || state.composing || !input.isConnected) return;
    runSoundSearch(input, results, kind);
  }, immediate ? 0 : SEARCH_DEBOUNCE);
}

function bindSoundSearchGuard(input, results, kind) {
  const state = soundSearchState(input);
  input.addEventListener('compositionstart', () => {
    state.composing = true;
    state.seq += 1;
    clearTimeout(state.timer);
    state.timer = 0;
    cancelSoundSearch(results);
  });
  input.addEventListener('compositionend', () => {
    state.composing = false;
    scheduleSoundSearch(input, results, kind);
  });
}

function bindSoundScope(scope, prefix, isPanel) {
  const input = scope.querySelector(`#sgs-syn-${prefix}-input`);
  const results = scope.querySelector(`#sgs-syn-${prefix}-results`);
  const open = scope.querySelector(`#sgs-syn-${prefix}-open`);
  if (!input || !results) return;
  if (!results.__sgsSynBound) bindSoundResults(results, isPanel);
  bindLimitInput(scope);
  if (input.__sgsSynSoundBound) return;
  input.__sgsSynSoundBound = true;
  const stop = event => event.stopPropagation();
  for (const type of ['keydown', 'keypress', 'keyup', 'mousedown', 'pointerdown', 'input', 'compositionstart', 'compositionend']) {
    input.addEventListener(type, stop);
  }
  bindSoundSearchGuard(input, results, 'panel');
  input.addEventListener('input', () => {
    if (results.__sgsSynQuery !== input.value) cancelSoundSearch(results);
    scheduleSoundSearch(input, results, 'panel');
  });
  input.addEventListener('keydown', event => {
    if (event.key !== 'Enter') return;
    if (event.isComposing || event.keyCode === 229 || soundSearchState(input).composing) return;
    event.preventDefault();
    if (results.__sgsSynRendered !== input.value || results.__sgsSynRenderedLimit !== getResultLimit('panel')) {
      runSoundSearch(input, results, 'panel', { autoSend: true });
      return;
    }
    const first = results.querySelector('.sgs-syn-phrase');
    if (first) first.click();
  });
  if (open) {
    open.addEventListener('click', () => openSoundModal(input.value || ''));
  }
}

function positionIntegratedTab(panel) {
  if (!panel) return;
  const sidebar = panel.querySelector('.jnd-sidebar');
  const tab = document.getElementById(TAB_ID);
  if (!sidebar || !tab) return;
  const channelTab = sidebar.querySelector('.jnd-tab-bottom') || sidebar.querySelector('.jnd-tab[data-pane="channel"]');
  const pluginsTab = sidebar.querySelector('.jnd-tab[data-pane="plugins"]');
  if (!channelTab || !pluginsTab) return;
  sidebar.style.position = 'relative';
  const tabHeight = tab.offsetHeight || 32;
  const pluginsBottom = pluginsTab.offsetTop + pluginsTab.offsetHeight;
  const channelTop = channelTab.offsetTop;
  const centerTop = (pluginsBottom + channelTop) / 2 - tabHeight / 2;
  const top = Math.max(pluginsBottom + 6, Math.min(channelTop - tabHeight - 6, centerTop));
  const left = pluginsTab.offsetLeft;
  const width = pluginsTab.offsetWidth || tab.offsetWidth;
  const style = tab.style;
  if (style.position !== 'absolute') {
    style.position = 'absolute';
    style.zIndex = '4';
  }
  const topPx = `${Math.round(top)}px`;
  const leftPx = `${Math.round(left)}px`;
  const widthPx = `${Math.round(width)}px`;
  if (style.top !== topPx) style.top = topPx;
  if (style.left !== leftPx) style.left = leftPx;
  if (style.width !== widthPx) style.width = widthPx;
}

function activateSynTab(panel) {
  const tab = document.getElementById(TAB_ID);
  const pane = document.getElementById(PANE_ID);
  if (!tab || !pane) return;
  positionIntegratedTab(panel);
  for (const item of panel.querySelectorAll('.jnd-tab')) item.classList.toggle('active', item === tab);
  for (const item of panel.querySelectorAll('.jnd-pane')) item.classList.toggle('active', item === pane);
  panel.classList.add('sgs-syn-credits-empty');
  const glider = panel.querySelector('.jnd-tab-glider');
  if (glider) {
    const top = tab.offsetTop + (tab.offsetHeight - glider.offsetHeight) / 2;
    glider.style.transform = `translate3d(0px, ${Math.max(0, Math.round(top))}px, 0px)`;
  }
  const main = pane.querySelector('.jnd-pane-main');
  if (main) main.scrollTop = 0;
  const results = pane.querySelector('#sgs-syn-panel-results');
  if (results) renderSoundResults(results, '', getResultLimit('panel'));
}

function ensurePanelNodes(panel) {
  if (!panel) return;
  const sidebar = panel.querySelector('.jnd-sidebar');
  const content = panel.querySelector('.jnd-content');
  if (!sidebar || !content) return;

  let tab = document.getElementById(TAB_ID);
  if (!tab || tab.parentElement !== sidebar) {
    if (tab) tab.remove();
    tab = document.createElement('button');
    tab.id = TAB_ID;
    tab.className = 'jnd-tab';
    tab.type = 'button';
    tab.dataset.pane = 'sgs-synthesize';
    tab.innerHTML = '<span class="jnd-tab-icon"><svg viewBox="0 0 24 24"><ellipse cx="12" cy="12" rx="9.5" ry="5.5"></ellipse></svg></span><span>综合</span>';
    sidebar.appendChild(tab);
  }

  let pane = document.getElementById(PANE_ID);
  if (!pane || pane.parentElement !== content) {
    if (pane) pane.remove();
    pane = document.createElement('section');
    pane.id = PANE_ID;
    pane.className = 'jnd-pane';
    pane.dataset.pane = 'sgs-synthesize';
    pane.innerHTML = `
      <div class="jnd-pane-main jnd-settings-main">
        <div class="jnd-pane-head">
          <h3><span class="jnd-h-ic"><svg viewBox="1.1 1.1 21.8 21.8"><path d="M12 3.5c.9 4.6 2.9 6.6 7.5 7.5-4.6.9-6.6 2.9-7.5 7.5-.9-4.6-2.9-6.6-7.5-7.5 4.6-.9 6.6-2.9 7.5-7.5z"></path><path d="M18.5 16.5v4M16.5 18.5h4"></path></svg></span><span>综合插件</span></h3>
          <span class="sgs-syn-by">by ${AUTHOR} · v${VERSION}</span>
        </div>
        ${soundBlockHtml('panel')}
        ${controlsHtml()}
        <div class="sgs-syn-hint" id="sgs-syn-panel-status" style="margin-top:10px"></div>
      </div>
    `;
    content.appendChild(pane);
  }

  panelUi.tab = tab;
  panelUi.pane = pane;
  bindControlsScope(pane);
  bindSoundScope(pane, 'panel', true);
  sound.statusEls = sound.statusEls.filter(el => el && el.isConnected);
  const panelStatus = pane.querySelector('#sgs-syn-panel-status');
  if (panelStatus && !sound.statusEls.includes(panelStatus)) sound.statusEls.push(panelStatus);
  updateSoundStatus();
  syncChannelStatus();
  positionIntegratedTab(panel);
  panel.classList.toggle('sgs-syn-credits-empty', pane.classList.contains('active'));

  if (panelUi.boundSidebar !== sidebar) {
    panelUi.boundSidebar = sidebar;
    sidebar.addEventListener('click', event => {
      const target = event.target && event.target.closest && event.target.closest('.jnd-tab');
      if (!target) return;
      if (target.dataset.pane === 'sgs-synthesize') {
        event.preventDefault();
        event.stopPropagation();
        event.stopImmediatePropagation();
        activateSynTab(panel);
        return;
      }
      setTimeout(() => {
        const ourTab = document.getElementById(TAB_ID);
        if (ourTab) ourTab.classList.remove('active');
        panel.classList.remove('sgs-syn-credits-empty');
      }, 0);
    }, true);
  }
}

function removePanelNodes() {
  const tab = document.getElementById(TAB_ID);
  if (tab) tab.remove();
  const pane = document.getElementById(PANE_ID);
  if (pane) pane.remove();
  panelUi.tab = null;
  panelUi.pane = null;
}

function applyPanelMode() {
  if (settings.panelMode === 'standalone') {
    removePanelNodes();
    removeFallbackBall();
    ensureWhiteDot();
    ensureStandalonePanel();
    toggleStandalone(true);
  } else {
    toggleStandalone(false);
    removeWhiteDotAndPanel();
    panelTick();
  }
}

function panelTick() {
  if (settings.panelMode === 'standalone') {
    ensureWhiteDot();
    removePanelNodes();
    removeFallbackBall();
    return;
  }
  removeWhiteDotAndPanel();
  const panel = document.getElementById('jnd-panel');
  if (!panel) {
    ensureFallbackBall();
    return;
  }
  removeFallbackBall();
  ensurePanelNodes(panel);
}

function removeFallbackBall() {
  const ball = document.getElementById(BALL_ID);
  if (ball) ball.remove();
  const modal = document.getElementById(FLOAT_ID);
  if (modal) modal.remove();
}

function clampNumber(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function applyStoredPosition(element, position, defaultLeft, defaultTop) {
  if (!element) return;
  const left = position && Number.isFinite(Number(position.left)) ? Number(position.left) : defaultLeft;
  const top = position && Number.isFinite(Number(position.top)) ? Number(position.top) : defaultTop;
  if (position) {
    element.style.left = `${clampNumber(left, 0, Math.max(0, window.innerWidth - element.offsetWidth))}px`;
    element.style.top = `${clampNumber(top, 0, Math.max(0, window.innerHeight - element.offsetHeight))}px`;
    element.style.bottom = 'auto';
    element.style.right = 'auto';
  }
}

function makeWindowDraggable(element, handle, positionKey, onClick, detectClick) {
  if (!element || !handle || handle.__sgsSynDragBound) return;
  handle.__sgsSynDragBound = true;
  let dragging = false;
  let moved = false;
  let startX = 0;
  let startY = 0;
  let startLeft = 0;
  let startTop = 0;
  let pointerId = 0;
  const onMove = event => {
    if (!dragging || event.pointerId !== pointerId) return;
    const dx = event.clientX - startX;
    const dy = event.clientY - startY;
    if (Math.abs(dx) + Math.abs(dy) > 4) {
      moved = true;
      element.classList.add('is-dragging');
    }
    const maxLeft = Math.max(0, window.innerWidth - element.offsetWidth);
    const maxTop = Math.max(0, window.innerHeight - element.offsetHeight);
    element.style.left = `${clampNumber(startLeft + dx, 0, maxLeft)}px`;
    element.style.top = `${clampNumber(startTop + dy, 0, maxTop)}px`;
    element.style.bottom = 'auto';
    element.style.right = 'auto';
    event.preventDefault();
  };
  const onUp = event => {
    if (!dragging || event.pointerId !== pointerId) return;
    dragging = false;
    element.classList.remove('is-dragging');
    safe(() => handle.releasePointerCapture(pointerId));
    handle.removeEventListener('pointermove', onMove);
    handle.removeEventListener('pointerup', onUp);
    handle.removeEventListener('pointercancel', onUp);
    if (moved && positionKey) {
      settings[positionKey] = {
        left: Math.round(element.getBoundingClientRect().left),
        top: Math.round(element.getBoundingClientRect().top),
      };
      saveSettings();
    }
    if (detectClick && !moved && typeof onClick === 'function') onClick();
  };
  handle.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    if (event.target && event.target.closest && event.target.closest('button[data-sgs-syn-standalone-close]')) return;
    dragging = true;
    moved = false;
    pointerId = event.pointerId;
    const rect = element.getBoundingClientRect();
    startX = event.clientX;
    startY = event.clientY;
    startLeft = rect.left;
    startTop = rect.top;
    element.style.left = `${rect.left}px`;
    element.style.top = `${rect.top}px`;
    element.style.bottom = 'auto';
    element.style.right = 'auto';
    safe(() => handle.setPointerCapture(pointerId));
    handle.addEventListener('pointermove', onMove);
    handle.addEventListener('pointerup', onUp);
    handle.addEventListener('pointercancel', onUp);
    event.preventDefault();
  });
}

function ensureWhiteDot() {
  if (!document.body) return;
  let dot = document.getElementById(WHITE_DOT_ID);
  if (!dot) {
    dot = document.createElement('button');
    dot.id = WHITE_DOT_ID;
    dot.type = 'button';
    dot.title = '展开 / 关闭综合面板（可拖动）';
    dot.setAttribute('aria-label', '展开 / 关闭综合面板');
    dot.addEventListener('click', event => {
      if (event.detail === 0) toggleStandalone();
    });
    document.body.appendChild(dot);
  }
  applyStoredPosition(dot, settings.dotPos, 18, window.innerHeight - 148);
  makeWindowDraggable(dot, dot, 'dotPos', () => toggleStandalone(), true);
  dot.style.display = 'block';
  dot.classList.toggle('is-open', uiState.standaloneOpen);
}

function removeWhiteDotAndPanel() {
  const dot = document.getElementById(WHITE_DOT_ID);
  if (dot) dot.remove();
  const panel = document.getElementById(STANDALONE_ID);
  if (panel) panel.remove();
  uiState.standaloneOpen = false;
}

function ensureStandalonePanel() {
  if (document.getElementById(STANDALONE_ID) || !document.body) return;
  const panel = document.createElement('div');
  panel.id = STANDALONE_ID;
  panel.innerHTML = `
    <div class="sgs-syn-standalone-head">
      <span class="sgs-syn-standalone-title">综合插件</span>
      <span class="sgs-syn-standalone-sub">by ${AUTHOR} · v${VERSION}</span>
      <button type="button" class="sgs-syn-standalone-close" data-sgs-syn-standalone-close="1" aria-label="关闭">×</button>
    </div>
    <div class="sgs-syn-standalone-body">
      ${soundBlockHtml('standalone')}
      ${controlsHtml()}
      <div class="sgs-syn-hint" id="sgs-syn-standalone-status" style="margin-top:10px"></div>
    </div>
  `;
  document.body.appendChild(panel);
  makeWindowDraggable(panel, panel.querySelector('.sgs-syn-standalone-head'), 'panelPos', null, false);
  bindControlsScope(panel);
  bindSoundScope(panel, 'standalone', false);
  const status = panel.querySelector('#sgs-syn-standalone-status');
  if (status) {
    sound.statusEls = sound.statusEls.filter(el => el && el.isConnected);
    if (!sound.statusEls.includes(status)) sound.statusEls.push(status);
    updateSoundStatus();
  }
  syncChannelStatus();
  panel.addEventListener('click', event => {
    const target = event.target && event.target.closest ? event.target : null;
    if (target && target.closest('[data-sgs-syn-standalone-close]')) toggleStandalone(false);
  });
}

function toggleStandalone(force) {
  ensureStandalonePanel();
  const panel = document.getElementById(STANDALONE_ID);
  if (!panel) return;
  const open = force == null ? !panel.classList.contains('is-open') : !!force;
  panel.classList.toggle('is-open', open);
  uiState.standaloneOpen = open;
  const dot = document.getElementById(WHITE_DOT_ID);
  if (dot) dot.classList.toggle('is-open', open);
  if (open) {
    applyStoredPosition(panel, settings.panelPos, 42, window.innerHeight - 148);
    const results = panel.querySelector('#sgs-syn-standalone-results');
    if (results) renderSoundResults(results, results.__sgsSynQuery || '', getResultLimit('panel'));
  }
}

function ensureFallbackBall() {
  if (!document.body || document.getElementById('jnd-panel')) return;
  if (Date.now() - panelUi.startAt < 6000) return;
  if (document.getElementById(BALL_ID)) return;
  const ball = document.createElement('button');
  ball.id = BALL_ID;
  ball.type = 'button';
  ball.title = `综合插件 by ${AUTHOR}`;
  ball.textContent = '综';
  ball.addEventListener('click', openFloatPanel);
  document.body.appendChild(ball);
  requestAnimationFrame(() => { ball.style.display = 'flex'; });
}

function ensureFloatModal() {
  if (document.getElementById(FLOAT_ID) || !document.body) return;
  const modal = document.createElement('div');
  modal.id = FLOAT_ID;
  modal.className = 'sgs-syn-modal';
  modal.innerHTML = `
    <div class="sgs-syn-modal-backdrop" data-sgs-syn-float-close="1"></div>
    <div class="sgs-syn-modal-card" role="dialog" aria-modal="true" aria-label="综合插件设置">
      <div class="sgs-syn-modal-head">
        <span class="sgs-syn-modal-title">综合插件</span>
        <span class="sgs-syn-modal-sub">by ${AUTHOR}</span>
        <button type="button" class="sgs-syn-modal-close" data-sgs-syn-float-close="1" aria-label="关闭">×</button>
      </div>
      <div class="sgs-syn-modal-body" style="overflow:auto">
        ${soundBlockHtml('float')}
        ${controlsHtml()}
        <div class="sgs-syn-hint" id="sgs-syn-float-status" style="margin-top:10px"></div>
      </div>
      <div class="sgs-syn-modal-foot">锦囊袋面板出现后会自动切换为侧栏「综合」页。</div>
    </div>
  `;
  document.body.appendChild(modal);
  bindControlsScope(modal);
  bindSoundScope(modal, 'float', false);
  const status = modal.querySelector('#sgs-syn-float-status');
  if (status) {
    sound.statusEls.push(status);
    updateSoundStatus();
  }
  syncChannelStatus();
  modal.addEventListener('click', event => {
    const target = event.target;
    if (target && target.getAttribute && target.getAttribute('data-sgs-syn-float-close')) modal.classList.remove('is-open');
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && modal.classList.contains('is-open')) modal.classList.remove('is-open');
  }, true);
}

function openFloatPanel() {
  ensureFloatModal();
  const modal = document.getElementById(FLOAT_ID);
  if (!modal) return;
  modal.classList.add('is-open');
  const results = modal.querySelector('#sgs-syn-float-results');
  if (results) renderSoundResults(results, results.__sgsSynQuery || '', getResultLimit('panel'));
}

function syncToggleUi() {
  for (const input of document.querySelectorAll('[data-sgs-syn]')) {
    const key = input.getAttribute('data-sgs-syn');
    if (key in DEFAULTS && input.checked !== !!settings[key]) input.checked = !!settings[key];
  }
  for (const button of document.querySelectorAll('[data-sgs-syn-mode]')) {
    button.classList.toggle('is-active', button.getAttribute('data-sgs-syn-mode') === settings.panelMode);
  }
  for (const button of document.querySelectorAll('[data-sgs-syn-hotkey]')) {
    button.textContent = uiState.capturingHotkey ? '按下快捷键…' : (settings.hotkey || '未设置');
    button.classList.toggle('is-capturing', uiState.capturingHotkey);
  }
  syncShotUi();
}
