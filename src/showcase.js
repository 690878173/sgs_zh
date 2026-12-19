const showcase = {
  root: null,
  input: null,
  clear: null,
  win: null,
  lastView: null,
  lastVisible: false,
  term: '',
  viewHooked: new WeakSet(),
  winHooked: new WeakSet(),
  positioned: '',
};

function showcaseCssReady() {
  return !!document.getElementById(CSS_ID);
}

function findShowcaseWin(root) {
  if (!root) return null;
  let found = null;
  eachNode(root, node => {
    if (classOf(node) === 'NewStyleUserInfoDisplaySettingWindow' && safe(() => node.visible, false)) {
      found = node;
      return false;
    }
  });
  return found;
}

function showcaseCurrentView(win) {
  return safe(() => win.viewStack.selectedChild, null) || null;
}

function showcaseTextOf(item, isSkin) {
  if (!item) return '';
  if (isSkin) {
    const skin = item.skinVO || {};
    const base = skin.skinBaseVO || {};
    const general = skin.generalInfo || {};
    return [base.ItemName, base.Searchkey, base.Desc, base.PvName, general.generalName, general.searchkey, general.ShortName, general.PvName]
      .filter(Boolean).join(' ').toLowerCase();
  }
  return [item.generalName, item.searchkey, item.ShortName, item.PvName, item.rolePoint]
    .filter(Boolean).join(' ').toLowerCase();
}

function showcaseFilterView(view) {
  if (!settings.showcaseSearch) return;
  const panel = safe(() => view && view.panel, null);
  if (!panel) return;
  const term = showcase.term.trim().toLowerCase();
  if (!term) return;
  const data = safe(() => panel.DataProvider, null);
  if (!Array.isArray(data)) return;
  const isSkin = /SkinView/i.test(classOf(view)) || safe(() => Boolean(data[0] && data[0].skinVO), false);
  const tokens = term.match(/[\u4e00-\u9fff]+|[a-z0-9]+/g) || [];
  if (!tokens.length) return;
  panel.DataProvider = data.filter(item => {
    const hay = showcaseTextOf(item, isSkin);
    return hay && tokens.every(token => hay.indexOf(token) !== -1);
  });
}

function showcaseHookView(view) {
  if (!view || showcase.viewHooked.has(view) || typeof view.UpdatePanel !== 'function') return;
  showcase.viewHooked.add(view);
  const original = view.UpdatePanel;
  view.UpdatePanel = function () {
    const result = original.apply(this, arguments);
    safe(() => showcaseFilterView(this));
    return result;
  };
}

function showcaseHookWin(win) {
  if (!win || showcase.winHooked.has(win)) return;
  showcase.winHooked.add(win);
  const original = win.onTabClick;
  if (typeof original === 'function') {
    win.onTabClick = function (index) {
      const result = original.apply(this, arguments);
      showcaseRefresh(120);
      return result;
    };
  }
}

function showcaseRefresh(delay) {
  if (!settings.showcaseSearch) return;
  const task = () => {
    const win = showcase.win || findShowcaseWin(stage());
    if (!win) return;
    const view = showcaseCurrentView(win);
    if (!view) return;
    showcaseHookView(view);
    safe(() => view.UpdatePanel());
  };
  if (delay) setTimeout(task, delay);
  else task();
}

function ensureShowcaseUi() {
  if (showcase.root || !document.body || !showcaseCssReady()) return;
  const root = document.createElement('div');
  root.id = 'sgs-syn-showcase-search';
  root.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="10" r="6"></circle><path d="M15 15l5 5"></path></svg><input type="text" spellcheck="false" autocomplete="off" placeholder="搜索武将 / 皮肤 / 拼音"><button type="button" aria-label="清空搜索">×</button>';
  document.body.appendChild(root);
  showcase.root = root;
  showcase.input = root.querySelector('input');
  showcase.clear = root.querySelector('button');
  const style = document.createElement('style');
  style.textContent = `
    #sgs-syn-showcase-search {
      position: fixed; z-index: 2147483000; display: none; align-items: center;
      box-sizing: border-box; padding: 0 4px 0 6px; gap: 4px;
      background: linear-gradient(180deg, #f6ead0 0%, #e9d5ac 100%);
      border: 1px solid #8a683c; border-radius: 4px;
      box-shadow: inset 0 1px 3px rgba(120, 82, 32, .32), 0 1px 2px rgba(0, 0, 0, .35);
      font-family: "FZBW", "STKaiti", "KaiTi", "Microsoft YaHei", serif;
    }
    #sgs-syn-showcase-search svg {
      width: 14px; height: 14px; flex: 0 0 auto; fill: none;
      stroke: #7c5a2e; stroke-width: 2; stroke-linecap: round;
    }
    #sgs-syn-showcase-search input {
      flex: 1 1 auto; min-width: 0; height: 100%; margin: 0; padding: 0;
      border: 0; outline: 0; background: transparent;
      color: #4f3427; font: inherit; letter-spacing: .5px;
    }
    #sgs-syn-showcase-search input::placeholder { color: #8b7357; }
    #sgs-syn-showcase-search button {
      flex: 0 0 auto; display: none; width: 18px; height: 18px; margin: 0; padding: 0;
      border: 0; background: transparent; color: #7a5a32; cursor: pointer;
      font: inherit; font-size: 16px; line-height: 18px;
    }
    #sgs-syn-showcase-search button:hover { color: #3f2a16; }
  `;
  (document.head || document.documentElement).appendChild(style);
  const input = showcase.input;
  const stop = event => event.stopPropagation();
  for (const type of ['keydown', 'keypress', 'keyup', 'mousedown', 'pointerdown']) input.addEventListener(type, stop);
  root.addEventListener('mousedown', stop);
  root.addEventListener('pointerdown', stop);
  const apply = () => {
    showcase.term = input.value || '';
    showcase.clear.style.display = showcase.term ? 'block' : 'none';
    showcaseRefresh();
  };
  input.addEventListener('input', apply);
  input.addEventListener('compositionend', apply);
  showcase.clear.addEventListener('click', () => {
    input.value = '';
    apply();
    input.focus();
  });
}

function positionShowcase(win) {
  const canvas = document.getElementById('layaCanvas') || document.querySelector('canvas');
  const Laya = window.Laya;
  if (!canvas || !Laya || !Laya.stage || !showcase.root) return;
  const rect = canvas.getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  const scaleX = rect.width / Laya.stage.width;
  const scaleY = rect.height / Laya.stage.height;
  const point = win.localToGlobal(new Laya.Point(700, 10));
  const left = rect.left + point.x * scaleX;
  const top = rect.top + point.y * scaleY;
  const width = 280 * scaleX;
  const height = 30 * scaleY;
  const key = [left, top, width, height].map(v => Math.round(v * 100) / 100).join('|');
  if (key === showcase.positioned) return;
  showcase.positioned = key;
  const style = showcase.root.style;
  style.left = `${left}px`;
  style.top = `${top}px`;
  style.width = `${width}px`;
  style.height = `${height}px`;
  style.fontSize = `${Math.max(12, Math.round(16 * scaleX * 10) / 10)}px`;
}

function showcaseTick() {
  if (!settings.showcaseSearch) {
    if (showcase.root) showcase.root.style.display = 'none';
    if (showcase.lastVisible) {
      showcase.lastVisible = false;
      showcase.term = '';
      showcase.lastView = null;
      if (showcase.input) showcase.input.value = '';
      if (showcase.clear) showcase.clear.style.display = 'none';
    }
    return;
  }
  const rootStage = stage();
  if (!rootStage) return;
  const win = findShowcaseWin(rootStage);
  showcase.win = win;
  if (!win) {
    if (showcase.root) showcase.root.style.display = 'none';
    if (showcase.lastVisible) {
      showcase.lastVisible = false;
      showcase.term = '';
      showcase.lastView = null;
      if (showcase.input) showcase.input.value = '';
      if (showcase.clear) showcase.clear.style.display = 'none';
    }
    return;
  }
  ensureShowcaseUi();
  if (!showcase.root) return;
  showcase.root.style.display = 'flex';
  positionShowcase(win);
  showcaseHookWin(win);
  const view = showcaseCurrentView(win);
  if (view) {
    showcaseHookView(view);
    if (!showcase.lastVisible || view !== showcase.lastView) {
      showcase.lastView = view;
      showcaseRefresh(60);
    }
  }
  if (!showcase.lastVisible) {
    showcase.lastVisible = true;
    showcaseRefresh(80);
  }
}

function restoreShowcase() {
  const win = findShowcaseWin(stage());
  const view = win && showcaseCurrentView(win);
  if (view) safe(() => view.UpdatePanel());
}
