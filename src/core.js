const VERSION = '1.3.3';
const AUTHOR = 'Tihaon7050030';
const STORE_KEY = 'sgs-synthesize:settings:v2';
const CSS_ID = 'sgs-syn-css';
const TAB_ID = 'sgs-syn-tab';
const PANE_ID = 'sgs-syn-pane';
const BALL_ID = 'sgs-syn-ball';
const WHITE_DOT_ID = 'sgs-syn-white-dot';
const STANDALONE_ID = 'sgs-syn-standalone';
const MODAL_ID = 'sgs-syn-sound-modal';
const FLOAT_ID = 'sgs-syn-float-modal';
const TOAST_ID = 'sgs-syn-toast';

const DEFAULTS = {
  showcaseSearch: false,
  redDotCleaner: false,
  jinnangDot: false,
  blockOpponentChat: false,
  blockOtherSkinEffects: false,
  blockOtherVoice: false,
  panelMode: 'integrated',
  hotkey: '',
  panelLimit: 10,
  modalLimit: 50,
  dotPos: null,
  panelPos: null,
  shotKey: '',
  shotSoundPreset: 'save',
};

const SEARCH_DEBOUNCE = 240;

const uiState = {
  capturingHotkey: false,
  capturingShotKey: false,
  captureKeys: new Set(),
  standaloneOpen: false,
  soundDrawerOpen: false,
};

const safe = (fn, fallback) => {
  try {
    const v = fn();
    return v == null ? fallback : v;
  } catch (_) {
    return fallback;
  }
};

const yieldToMain = (() => {
  if (typeof MessageChannel !== 'function') {
    return () => new Promise(resolve => setTimeout(resolve, 0));
  }
  const channel = new MessageChannel();
  const waiters = [];
  channel.port1.onmessage = () => {
    const resolve = waiters.shift();
    if (resolve) resolve();
  };
  return () => new Promise(resolve => {
    waiters.push(resolve);
    channel.port2.postMessage(0);
  });
})();

const settings = Object.assign({}, DEFAULTS, (() => {
  try {
    return JSON.parse(localStorage.getItem(STORE_KEY) || '{}') || {};
  } catch (_) {
    return {};
  }
})());

function saveSettings() {
  safe(() => localStorage.setItem(STORE_KEY, JSON.stringify(settings)));
}

const HAD_SHOT_PRESET = (() => {
  try {
    const raw = JSON.parse(localStorage.getItem(STORE_KEY) || '{}') || {};
    return 'shotSoundPreset' in raw;
  } catch (_) {
    return false;
  }
})();

function escapeHtml(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function classOf(node) {
  return safe(() => (node.constructor && (node.constructor.__class__ || node.constructor.name)) || '', '');
}

function stage() {
  const Laya = window.Laya;
  return Laya && Laya.stage && Laya.stage.numChildren != null ? Laya.stage : null;
}

function eachNode(root, fn) {
  if (!root) return;
  const seen = new WeakSet();
  const stack = [root];
  // Laya normally exposes a tree. Protect against stale/cyclic game objects too.
  let budget = 20000;
  while (stack.length && budget-- > 0) {
    const node = stack.pop();
    if (!node || typeof node !== 'object' || seen.has(node)) continue;
    seen.add(node);
    if (fn(node) === false) return;
    const count = Math.min(20000, Math.max(0, Number(safe(() => node.numChildren, 0)) || 0));
    for (let i = count - 1; i >= 0; i--) {
      const child = safe(() => node.getChildAt(i), null);
      if (child) stack.push(child);
    }
  }
}

function findNode(root, name) {
  let found = null;
  eachNode(root, node => {
    if (classOf(node) === name) {
      found = node;
      return false;
    }
  });
  return found;
}

function inGame() {
  const J = window.__JND;
  if (J && typeof J.inGame === 'function') return !!safe(() => J.inGame());
  return !!findNode(stage(), 'TableGameScene');
}

function findGameManager() {
  const J = window.__JND;
  if (J && typeof J.findGameManager === 'function') {
    const m = safe(() => J.findGameManager());
    if (m) return m;
  }
  const scene = findNode(stage(), 'TableGameScene');
  return scene ? safe(() => scene.manager || scene.gameManager, null) : null;
}

function isSelfSeat(seatID) {
  const J = window.__JND;
  if (J && typeof J.isSelfSeat === 'function') return !!safe(() => J.isSelfSeat(seatID));
  const mgr = findGameManager();
  return !!mgr && Number(seatID) === Number(safe(() => mgr.selfSeatIndex, -1));
}

function selfUserId() {
  try {
    const raw = localStorage.getItem('jnd:account-status:v1');
    if (raw) {
      const obj = JSON.parse(raw);
      if (obj && obj.selfUserId != null) return String(obj.selfUserId);
    }
  } catch (_) {}
  const mgr = findGameManager();
  const seat = mgr && safe(() => (typeof mgr.SelfSeat === 'function' ? mgr.SelfSeat() : mgr.seats && mgr.seats[mgr.selfSeatIndex]), null);
  const info = seat && safe(() => seat.playerInfo, null);
  const id = safe(() => seat.userID, null) != null ? safe(() => seat.userID, '')
    : safe(() => info && (info.userID || info.UserID || info.clientId || info.ClientId), '');
  return id == null ? '' : String(id);
}

function toast(message) {
  if (!document.body) return;
  let el = document.getElementById(TOAST_ID);
  if (!el) {
    el = document.createElement('div');
    el.id = TOAST_ID;
    document.body.appendChild(el);
  }
  el.textContent = String(message || '');
  el.classList.add('is-show');
  clearTimeout(el.__timer);
  el.__timer = setTimeout(() => el.classList.remove('is-show'), 2400);
}
