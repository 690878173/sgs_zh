function ensureSoundModal() {
  if (document.getElementById(MODAL_ID) || !document.body) return;
  const modal = document.createElement('div');
  modal.id = MODAL_ID;
  modal.className = 'sgs-syn-modal';
  modal.innerHTML = `
    <div class="sgs-syn-modal-backdrop" data-sgs-syn-close="1"></div>
    <div class="sgs-syn-modal-card" role="dialog" aria-modal="true" aria-label="台词搜索">
      <div class="sgs-syn-modal-head">
        <span class="sgs-syn-modal-title">台词搜索</span>
        <span class="sgs-syn-modal-sub">/sound</span>
        <span class="sgs-syn-count" id="sgs-syn-modal-status" style="margin-left:8px"></span>
        <button type="button" class="sgs-syn-modal-close" data-sgs-syn-close="1" aria-label="关闭">×</button>
      </div>
      <div class="sgs-syn-modal-body">
        <div class="sgs-syn-toolbar"><span data-sgs-modal-filter></span><button type="button" class="sgs-syn-text-btn" data-sgs-modal-reset>全部武将 / 皮肤</button></div>
        <div class="sgs-syn-search-row">
          <input class="sgs-syn-input" id="sgs-syn-modal-input" type="text" spellcheck="false" autocomplete="off" placeholder="搜索台词或武将名，例如：仁德 刘备 / 画入我眸">
          <button type="button" class="sgs-syn-btn" id="sgs-syn-modal-search">搜索</button>
        </div>
        <div class="sgs-syn-hint">点击任意一句即可发送，右侧 ▶ 可以先试听；输入框内按 Enter 会发送第一条结果。相同文字只显示一条，可输入皮肤名查找对应版本。</div>
        ${limitRowHtml('modal')}
        <div class="sgs-syn-results sgs-syn-modal-results" id="sgs-syn-modal-results"></div>
      </div>
      <div class="sgs-syn-modal-foot">数据来自锦囊袋皮肤台词目录 · 语音播放与发送由插件内置完成</div>
    </div>
  `;
  document.body.appendChild(modal);
  const input = modal.querySelector('#sgs-syn-modal-input');
  const results = modal.querySelector('#sgs-syn-modal-results');
  const status = modal.querySelector('#sgs-syn-modal-status');
  modal.querySelector('[data-sgs-modal-reset]').addEventListener('click', () => {
    results.__sgsSynGeneralId = 0; results.__sgsSynSkinId = 0;
    updateModalFilter(modal, results);
    renderSoundResults(results, input.value, getResultLimit('modal'));
  });
  sound.statusEls.push(status);
  bindSoundResults(results, false);
  bindLimitInput(modal);
  const stop = event => event.stopPropagation();
  for (const type of ['keydown', 'keypress', 'keyup', 'mousedown', 'pointerdown', 'input', 'compositionstart', 'compositionend']) {
    input.addEventListener(type, stop);
  }
  bindSoundSearchGuard(input, results, 'modal');
  input.addEventListener('input', () => {
    sound.query = input.value;
    if (results.__sgsSynQuery !== input.value) cancelSoundSearch(results);
    scheduleSoundSearch(input, results, 'modal');
  });
  input.addEventListener('keydown', event => {
    if (event.key !== 'Enter') return;
    if (event.isComposing || event.keyCode === 229 || soundSearchState(input).composing) return;
    event.preventDefault();
    if (!soundResultsAreCurrent(results, input.value, getResultLimit('modal'))) {
      runSoundSearch(input, results, 'modal', { autoSend: true });
      return;
    }
    const first = results.querySelector('.sgs-syn-phrase');
    if (first) first.click();
  });
  modal.querySelector('#sgs-syn-modal-search').addEventListener('click', () => renderSoundResults(results, input.value, getResultLimit('modal')));
  modal.addEventListener('click', event => {
    const target = event.target;
    if (target && target.getAttribute && target.getAttribute('data-sgs-syn-close')) closeSoundModal();
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && modal.classList.contains('is-open')) closeSoundModal();
  }, true);
  updateSoundStatus();
}

function updateModalFilter(modal, results) {
  const general = generalById(results.__sgsSynGeneralId);
  const skin = general && general.skins && general.skins.get(results.__sgsSynSkinId);
  modal.querySelector('[data-sgs-modal-filter]').textContent = results.__sgsSynGeneralId
    ? `${general ? general.name : '已选武将'} · ${skin || '全部皮肤'}` : '全部武将';
}

function openSoundModal(query, source) {
  ensureSoundModal();
  const modal = document.getElementById(MODAL_ID);
  if (!modal) return;
  const input = modal.querySelector('#sgs-syn-modal-input');
  const results = modal.querySelector('#sgs-syn-modal-results');
  results.__sgsSynGeneralId = source && source.__sgsSynGeneralId || 0;
  results.__sgsSynSkinId = source && source.__sgsSynSkinId || 0;
  updateModalFilter(modal, results);
  modal.classList.add('is-open');
  if (input) {
    input.value = query || '';
    sound.query = input.value;
    setTimeout(() => input.focus(), 30);
  }
  renderSoundResults(results, sound.query, getResultLimit('modal'));
}

function closeSoundModal() {
  const modal = document.getElementById(MODAL_ID);
  if (modal) modal.classList.remove('is-open');
}
