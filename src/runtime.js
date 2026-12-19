const BLOCK_CHAT_TYPES = new Set([1, 14, 21, 57]);
const runtime = {
  chatPatched: false,
  chatManager: null,
  skinPatched: false,
  seatProtos: new WeakSet(),
  seatUiState: new WeakMap(),
  managerProtoState: new WeakMap(),
  effectProtos: new WeakSet(),
  manager: null,
  voiceMute: false,
  blockLog: [],
  chatScanAt: 0,
  sendChannel: '',
  channelMethod: '',
  phraseSender: null,
  channelCheckAt: 0,
  lastInGame: false,
};

function noteBlock(method, seat, kind) {
  try {
    runtime.blockLog.push({
      method,
      seat: seat && seat.Index != null ? seat.Index : null,
      kind,
      at: Date.now(),
    });
    if (runtime.blockLog.length > 300) runtime.blockLog.shift();
    window.__SGS_SYN_BLOCK_LOG__ = runtime.blockLog;
  } catch (_) {}
}

function managerSeats(mgr) {
  if (!mgr) return [];
  const seats = mgr.seats;
  if (Array.isArray(seats)) return seats.filter(Boolean);
  if (seats && typeof seats === 'object') {
    return Object.keys(seats).map(key => seats[key]).filter(Boolean);
  }
  return [];
}

function isSelfPlayerSeat(seat) {
  if (!seat) return false;
  if (seat.IsSelf === true) return true;
  const index = Number(seat.Index != null ? seat.Index : seat.index);
  return Number.isFinite(index) && index >= 0 && isSelfSeat(index);
}

function replaceBoundListener(dispatcher, original, replacement, caller) {
  if (!dispatcher || typeof original !== 'function' || typeof replacement !== 'function') return false;
  const events = safe(() => dispatcher._events, null);
  if (!events || typeof events !== 'object') return false;
  let changed = false;
  for (const type of Object.keys(events)) {
    const value = events[type];
    const list = Array.isArray(value)
      ? value
      : (value && typeof value === 'object' && (typeof value.method === 'function' || typeof value.listener === 'function') ? [value] : null);
    if (!list) continue;
    for (const entry of list) {
      if (!entry) continue;
      const bound = typeof entry.method === 'function' ? entry.method : entry.listener;
      if (bound !== original) continue;
      if (caller && entry.caller !== caller) continue;
      if (typeof entry.method === 'function') entry.method = replacement;
      else entry.listener = replacement;
      changed = true;
    }
  }
  return changed;
}

const layaProbe = {
  installed: false,
  seen: [],
  known: new WeakSet(),
};

function rememberLayaObject(obj) {
  if (!obj || typeof obj !== 'object' || layaProbe.known.has(obj)) return;
  layaProbe.known.add(obj);
  if (layaProbe.seen.length < 1600) layaProbe.seen.push(obj);
}

function installLayaProbe() {
  const Laya = window.Laya;
  const proto = safe(() => Laya && Laya.EventDispatcher && Laya.EventDispatcher.prototype, null);
  if (!proto) return false;
  if (layaProbe.installed) return true;
  for (const name of ['on', 'once']) {
    const original = proto[name];
    if (typeof original !== 'function' || original.__sgsSynProbe) continue;
    const wrapped = function () {
      rememberLayaObject(this);
      return original.apply(this, arguments);
    };
    wrapped.__sgsSynProbe = true;
    safe(() => { proto[name] = wrapped; }, null);
  }
  rememberLayaObject(safe(() => Laya.stage, null));
  layaProbe.installed = true;
  return true;
}

function methodNamesOf(obj) {
  const names = [];
  try { names.push.apply(names, Object.keys(obj)); } catch (_) {}
  let proto = safe(() => Object.getPrototypeOf(obj), null);
  for (let depth = 0; proto && depth < 3; depth++) {
    try { names.push.apply(names, Object.getOwnPropertyNames(proto)); } catch (_) {}
    proto = safe(() => Object.getPrototypeOf(proto), null);
  }
  return names;
}

function phraseMethodScore(name) {
  if (typeof name !== 'string' || !name || name.charAt(0) === '_') return 0;
  let score = 0;
  if (/skin\w*phrase/i.test(name)) score += 8;
  if (/send\w*phrase/i.test(name)) score += 6;
  if (/phrase/i.test(name)) score += 3;
  if (/send|chat|click|trigger/i.test(name)) score += 2;
  if (/^(on|set|get|has|is|update|refresh|init|clear|remove|add|show|hide|close|open|reset|check|log|debug|parse|create|build)/i.test(name)) score -= 4;
  return score > 0 ? score : 0;
}

function findPhraseSenderOn(obj) {
  if (!obj || typeof obj !== 'object') return null;
  let best = null;
  for (const name of methodNamesOf(obj)) {
    const score = phraseMethodScore(name);
    if (score < 5) continue;
    const fn = safe(() => obj[name], null);
    if (typeof fn !== 'function') continue;
    if (!best || score > best.score) best = { obj, name, fn, score };
    if (score >= 14) break;
  }
  return best;
}

function isChatManagerLike(obj) {
  if (!obj || typeof obj !== 'object') return false;
  const cn = safe(() => obj.constructor && obj.constructor.name, '');
  if (/^ChatManager$/i.test(cn)) return true;
  return typeof safe(() => obj.parseChatMessage, null) === 'function';
}

function chatManagerFromEvents(events) {
  if (!events || typeof events !== 'object') return null;
  for (const type of Object.keys(events)) {
    const value = events[type];
    const list = Array.isArray(value) ? value : [value];
    for (const entry of list) {
      if (!entry) continue;
      const caller = entry.caller;
      if (!caller || typeof caller !== 'object') continue;
      const cn = safe(() => caller.constructor && caller.constructor.name, '');
      if (/chat/i.test(cn) || isChatManagerLike(caller) || findPhraseSenderOn(caller)) return caller;
    }
  }
  return null;
}

function scanForChatManager() {
  for (let i = layaProbe.seen.length - 1; i >= 0; i--) {
    const candidate = layaProbe.seen[i];
    if (isChatManagerLike(candidate)) return candidate;
    const manager = chatManagerFromEvents(safe(() => candidate._events, null));
    if (manager) return manager;
  }
  const roots = [];
  for (const key of ['__SGS', 'Sgs', 'SGSMODULE', 'Game', 'game', 'Main', 'main', 'App', 'app', 'WBProto', 'WBMgr', 'ChatManager', 'chatManager']) {
    const value = safe(() => window[key], null);
    if (value && typeof value === 'object') roots.push(value);
  }
  const J = window.__JND;
  if (J) roots.push(J);
  for (const root of roots) {
    const manager = chatManagerFromEvents(safe(() => root._events, null));
    if (manager) return manager;
  }
  const seen = new WeakSet();
  let found = null;
  let budget = 4000;
  const visit = (obj, depth) => {
    if (found || budget <= 0 || !obj || typeof obj !== 'object' || depth > 6 || seen.has(obj)) return;
    seen.add(obj);
    budget--;
    if (isChatManagerLike(obj)) {
      found = obj;
      return;
    }
    const manager = chatManagerFromEvents(safe(() => obj._events, null));
    if (manager) {
      found = manager;
      return;
    }
    let keys = [];
    try { keys = Object.keys(obj); } catch (_) { return; }
    for (const key of keys) {
      if (key === '_parent' || key === 'parent' || key === 'owner' || key === 'world') continue;
      let value;
      try { value = obj[key]; } catch (_) { continue; }
      if (value && typeof value === 'object') visit(value, depth + 1);
      if (found || budget <= 0) return;
    }
  };
  for (const root of roots) {
    visit(root, 0);
    if (found) return found;
  }
  const Laya = window.Laya;
  if (Laya) {
    visit(safe(() => Laya.stage, null), 0);
    if (found) return found;
    for (const key of ['Scene', 'Scene2D', 'Loader', 'SoundManager', 'Timer', 'EventDispatcher']) {
      const value = safe(() => Laya[key], null);
      if (value && typeof value === 'object') {
        visit(value, 1);
        if (found) return found;
      }
    }
  }
  return found;
}

function findChatManager(allowScan, force) {
  if (runtime.chatManager && !force) return runtime.chatManager;
  if (!allowScan) return null;
  const now = Date.now();
  if (!force && runtime.chatScanAt && now - runtime.chatScanAt < 2500) return null;
  runtime.chatScanAt = now;
  installLayaProbe();
  const manager = scanForChatManager();
  if (manager) runtime.chatManager = manager;
  return manager || runtime.chatManager;
}

function jinnangSoundAvailable() {
  const J = window.__JND;
  return !!(J && typeof J.sendOfficialSkinPhrase === 'function');
}

function resolvePhraseSender(force) {
  const cached = runtime.phraseSender;
  if (!force && cached && cached.obj && typeof safe(() => cached.obj[cached.name], null) === 'function') return cached;
  runtime.phraseSender = null;
  installLayaProbe();
  const probe = obj => {
    const sender = findPhraseSenderOn(obj);
    if (!sender) return null;
    runtime.phraseSender = sender;
    runtime.channelMethod = `${classOf(sender.obj) || '游戏对象'}.${sender.name}`;
    return sender;
  };
  for (let i = layaProbe.seen.length - 1; i >= 0; i--) {
    const sender = probe(layaProbe.seen[i]);
    if (sender) return sender;
  }
  const manager = findChatManager(true, force);
  if (manager) {
    const sender = probe(manager);
    if (sender) return sender;
  }
  const J = window.__JND;
  if (J) {
    for (const key of Object.keys(safe(() => J, {}) || {})) {
      const sender = probe(safe(() => J[key], null));
      if (sender) return sender;
    }
  }
  let found = null;
  eachNode(safe(() => window.Laya && window.Laya.stage, null), node => {
    found = probe(node);
    if (found) return false;
  });
  return found;
}

const CHANNEL_LABEL = {
  jinnang: '锦囊袋语音发送',
  game: '游戏原生语音发送',
  none: '未就绪',
};

function probeSendChannel(force) {
  if (jinnangSoundAvailable()) {
    runtime.sendChannel = 'jinnang';
    runtime.channelMethod = '';
    runtime.channelCheckAt = Date.now();
    return runtime.sendChannel;
  }
  const sender = resolvePhraseSender(!!force);
  if (sender) {
    runtime.sendChannel = 'game';
    runtime.channelCheckAt = Date.now();
    return runtime.sendChannel;
  }
  if (!sender) runtime.channelMethod = '';
  runtime.sendChannel = 'none';
  runtime.channelCheckAt = Date.now();
  return runtime.sendChannel;
}

function channelText() {
  const kind = runtime.sendChannel;
  if (!kind) return '发送通道：等待进入牌局';
  if (kind === 'none') return '发送通道：未就绪（进入牌局后自动检测）';
  const label = CHANNEL_LABEL[kind] || kind;
  const detail = kind === 'game' && runtime.channelMethod ? ` · ${runtime.channelMethod}` : '';
  return `发送通道：${label}（已就绪${detail}）`;
}

function syncChannelStatus() {
  const els = document.querySelectorAll('[data-sgs-syn-channel]');
  if (!els.length) return;
  const text = channelText();
  const ready = runtime.sendChannel === 'jinnang' || runtime.sendChannel === 'game';
  for (const el of els) {
    if (el.textContent !== text) el.textContent = text;
    el.classList.toggle('is-ready', ready);
  }
}

function enterGameProbe() {
  if (!inGame()) {
    runtime.lastInGame = false;
    return;
  }
  const first = !runtime.lastInGame;
  runtime.lastInGame = true;
  if (runtime.sendChannel === 'jinnang' || runtime.sendChannel === 'game') {
    if (first) syncChannelStatus();
    return;
  }
  if (!first && Date.now() - (runtime.channelCheckAt || 0) < 15000) return;
  probeSendChannel(false);
  syncChannelStatus();
}

function isOtherChat(e) {
  if (!e) return false;
  if (e.isAllServerBroadcast) return false;
  const self = selfUserId();
  if (!self) return false;
  let uid = e.userID;
  if (uid == null) uid = safe(() => e.UserBrief && e.UserBrief.userID, null);
  if (uid == null) return false;
  const text = String(uid);
  if (text === '0' || text === '-1') return false;
  return text !== self;
}

function hookChatManager() {
  if (runtime.chatPatched) return;
  const allowScan = inGame() && (settings.blockOpponentChat || settings.blockOtherVoice);
  const cm = findChatManager(allowScan);
  if (!cm) return;
  const proto = safe(() => cm.constructor && cm.constructor.prototype, null);
  const original = safe(() => proto && proto.parseChatMessage, null);
  if (typeof original !== 'function' || original.__sgsSynWrapped) return;
  const wrapped = function (e, t) {
    try {
      if (!inGame()) return original.call(this, e, t);
      if (settings.blockOpponentChat && isOtherChat(e) && BLOCK_CHAT_TYPES.has(Number(e && e.msgType))) {
        noteBlock('parseChatMessage', null, 'chat');
        return undefined;
      }
      if (settings.blockOtherVoice && isOtherChat(e) && Number(e && e.msgType) === 52) {
        runtime.voiceMute = true;
        try {
          return original.call(this, e, t);
        } finally {
          runtime.voiceMute = false;
        }
      }
    } catch (_) {}
    return original.call(this, e, t);
  };
  wrapped.__sgsSynWrapped = true;
  proto.parseChatMessage = wrapped;
  runtime.chatPatched = true;
}

function hookSoundManager() {
  const Laya = window.Laya;
  const SM = Laya && Laya.SoundManager;
  if (!SM || typeof SM.playSound !== 'function' || SM.playSound.__sgsSynWrapped) return;
  const original = SM.playSound;
  const wrapped = function (url) {
    const value = String(url || '');
    if (runtime.voiceMute && /\/voice\//i.test(value) && !/\/voice\/effect\//i.test(value)) return;
    return original.apply(this, arguments);
  };
  wrapped.__sgsSynWrapped = true;
  SM.playSound = wrapped;
}

function patchSeatVoicePrototype(proto) {
  if (!proto || runtime.seatProtos.has(proto)) return;
  for (const name of ['PlaySkillSound', 'PlaySpellSoundByRes', 'PlayDeadSound', 'PlayFanJingSound']) {
    const original = safe(() => proto[name], null);
    if (typeof original !== 'function') continue;
    const wrapped = function () {
      if (settings.blockOtherVoice && !isSelfPlayerSeat(this)) {
        noteBlock(name, this, 'voice');
        return undefined;
      }
      return original.apply(this, arguments);
    };
    try {
      proto[name] = wrapped;
    } catch (_) {}
  }
  for (const name of ['PlayDebut', 'PlayEnterEffect', 'PlayTitleEffect', 'PlaySkinSuitEffect']) {
    const original = safe(() => proto[name], null);
    if (typeof original !== 'function') continue;
    const wrapped = function () {
      if (settings.blockOtherSkinEffects && !isSelfPlayerSeat(this)) {
        noteBlock(name, this, 'skin');
        return undefined;
      }
      return original.apply(this, arguments);
    };
    try {
      proto[name] = wrapped;
    } catch (_) {}
  }
  runtime.seatProtos.add(proto);
}

function patchSeatUiPrototype(proto) {
  if (!proto) return;
  let state = runtime.seatUiState.get(proto);
  if (!state) {
    state = { origDynamic: null, dynamicWrapper: null, origUseSkill: null, useSkillWrapper: null, extra: [] };
    runtime.seatUiState.set(proto, state);
  }

  if (!state.origDynamic) {
    const original = safe(() => proto.onPlayDynamicSkinEffect, null);
    if (typeof original === 'function') {
      const wrapped = function () {
        if (settings.blockOtherSkinEffects && !isSelfPlayerSeat(this.seat)) {
          noteBlock('onPlayDynamicSkinEffect', this.seat, 'skin');
          return undefined;
        }
        return original.apply(this, arguments);
      };
      try {
        proto.onPlayDynamicSkinEffect = wrapped;
        state.origDynamic = original;
        state.dynamicWrapper = wrapped;
      } catch (_) {}
    }
  }

  if (!state.origUseSkill) {
    const original = safe(() => proto.onUseSkill, null);
    if (typeof original === 'function') {
      const wrapped = function () {
        const result = original.apply(this, arguments);
        try {
          if (settings.blockOtherSkinEffects && !isSelfPlayerSeat(this.seat)) {
            const effect = this.specialSkinSkillEffect;
            if (effect) {
              noteBlock('onUseSkill', this.seat, 'skin');
              const effectProto = effect.constructor && effect.constructor.prototype;
              const playEffect = effectProto && effectProto.PlayEffect;
              if (typeof playEffect === 'function' && !runtime.effectProtos.has(effectProto)) {
                const wrappedPlay = function (seat) {
                  if (settings.blockOtherSkinEffects && !isSelfPlayerSeat(seat)) return;
                  return playEffect.apply(this, arguments);
                };
                try {
                  effectProto.PlayEffect = wrappedPlay;
                  runtime.effectProtos.add(effectProto);
                } catch (_) {}
              }
              safe(() => effect.clearLastEffect());
              safe(() => effect.destroy());
            }
            this.specialSkinSkillEffect = null;
          }
        } catch (_) {}
        return result;
      };
      try {
        proto.onUseSkill = wrapped;
        state.origUseSkill = original;
        state.useSkillWrapper = wrapped;
      } catch (_) {}
    }
  }

  for (const name of ['onPlayEnterEffect', 'PlayDebutEffect', 'PlayDebutEffect2', 'seat_Debut', 'playSpecialGeneralEffect', 'playJiaXuEffect']) {
    if (state.extra.some(pair => pair.name === name)) continue;
    const original = safe(() => proto[name], null);
    if (typeof original !== 'function') continue;
    const wrapped = function () {
      const self = isSelfPlayerSeat(this.seat);
      if (!self && settings.blockOtherSkinEffects) {
        noteBlock(name, this.seat, 'skin');
        return undefined;
      }
      if (!self && settings.blockOtherVoice) {
        runtime.voiceMute = true;
        try {
          return original.apply(this, arguments);
        } finally {
          runtime.voiceMute = false;
        }
      }
      return original.apply(this, arguments);
    };
    try {
      proto[name] = wrapped;
      state.extra.push({ name, original, wrapper: wrapped });
    } catch (_) {}
  }
}

function hookSkinEffect() {
  const mgr = findGameManager();
  if (!mgr) return;
  const managerProto = safe(() => mgr.constructor && mgr.constructor.prototype, null);
  let managerState = runtime.managerProtoState.get(managerProto);
  if (!managerState) {
    managerState = { original: null, wrapper: null };
    runtime.managerProtoState.set(managerProto, managerState);
  }
  if (!managerState.original) {
    const original = safe(() => managerProto && managerProto.onNotifyPlayDynamicSkinEffect, null);
    if (typeof original === 'function') {
      const wrapped = function (e) {
        try {
          if (settings.blockOtherSkinEffects) {
            const seatID = e && e.Protocol && e.Protocol.ProtoData && e.Protocol.ProtoData.seatID;
            if (seatID != null && !isSelfSeat(seatID)) return undefined;
          }
        } catch (_) {}
        return original.apply(this, arguments);
      };
      try {
        managerProto.onNotifyPlayDynamicSkinEffect = wrapped;
        managerState.original = original;
        managerState.wrapper = wrapped;
        runtime.skinPatched = true;
      } catch (_) {}
    }
  }
  if (managerState.original && managerState.wrapper) {
    const proxy = safe(() => mgr.proxy, null);
    let replaced = replaceBoundListener(proxy, managerState.original, managerState.wrapper, mgr) || replaceBoundListener(proxy, managerState.original, managerState.wrapper);
    if (!replaced) {
      for (const key of Object.keys(mgr)) {
        const candidate = safe(() => mgr[key], null);
        if (candidate && candidate._events && replaceBoundListener(candidate, managerState.original, managerState.wrapper, mgr)) {
          replaced = true;
          break;
        }
      }
    }
  }

  for (const seat of managerSeats(mgr)) {
    const seatProto = safe(() => seat.constructor && seat.constructor.prototype, null);
    patchSeatVoicePrototype(seatProto);
    const ui = safe(() => seat.SeatUI, null);
    const uiProto = safe(() => ui && ui.constructor && ui.constructor.prototype, null);
    patchSeatUiPrototype(uiProto);
    if (settings.blockOtherSkinEffects && ui && !isSelfPlayerSeat(seat)) {
      if (ui.skinEmojiEffect) {
        safe(() => ui.skinEmojiEffect.destroy());
        ui.skinEmojiEffect = null;
      }
      const specialEffect = ui.specialSkinSkillEffect;
      if (specialEffect && (specialEffect.IsPlaying || specialEffect.isPlaying)) {
        safe(() => specialEffect.clearLastEffect());
        safe(() => specialEffect.destroy());
        ui.specialSkinSkillEffect = null;
      }
    }
    const uiState = uiProto && runtime.seatUiState.get(uiProto);
    if (uiState) {
      if (uiState.origDynamic && uiState.dynamicWrapper) {
        replaceBoundListener(seat, uiState.origDynamic, uiState.dynamicWrapper, ui);
        replaceBoundListener(ui, uiState.origDynamic, uiState.dynamicWrapper, ui);
      }
      if (uiState.origUseSkill && uiState.useSkillWrapper) {
        replaceBoundListener(seat, uiState.origUseSkill, uiState.useSkillWrapper, ui);
        replaceBoundListener(ui, uiState.origUseSkill, uiState.useSkillWrapper, ui);
      }
      for (const pair of uiState.extra || []) {
        if (!pair.original || !pair.wrapper) continue;
        replaceBoundListener(seat, pair.original, pair.wrapper, ui);
        replaceBoundListener(ui, pair.original, pair.wrapper, ui);
      }
    }
  }
}

function applyVoicePolicy(force) {
  const J = window.__JND;
  if (!J || typeof J.setSkinPhraseHearOthersEnabled !== 'function') return;
  const policy = safe(() => J.SkinPhrasePolicy && J.SkinPhrasePolicy.get && J.SkinPhrasePolicy.get(), null);
  if (!settings.blockOtherVoice) {
    if (policy && policy.hearOthersEnabled === false) safe(() => J.setSkinPhraseHearOthersEnabled(true));
    return;
  }
  if (force || (policy && policy.hearOthersEnabled !== false)) {
    safe(() => J.setSkinPhraseHearOthersEnabled(false));
  }
}

function runtimeTick() {
  installLayaProbe();
  hookChatManager();
  hookSoundManager();
  hookSkinEffect();
  if (inGame()) applyVoicePolicy(false);
  enterGameProbe();
}
