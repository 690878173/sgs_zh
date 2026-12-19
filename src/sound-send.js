function tryPhraseCall(sender, row) {
  const fn = safe(() => sender.obj[sender.name], null);
  if (typeof fn !== 'function') return { stale: true };
  const parts = String(row.key || '').split('_');
  const confId = Number(parts[0]) || 0;
  const dialogIndex = Number(parts[1]) || 0;
  const payload = {
    key: row.key,
    skinChatPhraseKey: row.key,
    confId,
    dialogIndex,
    skinId: row.skinId,
    generalId: row.generalId,
    dialog: row.text,
  };
  const attempts = [[row.key], [row.key, row.text], [payload]];
  let threw = 0;
  for (const args of attempts) {
    try {
      const result = fn.apply(sender.obj, args);
      if (result && typeof result.then === 'function') return { ok: true, pending: result };
      if (result === false || (result && result.ok === false)) return { ok: false };
      return { ok: true };
    } catch (_) {
      threw += 1;
    }
  }
  return { threw };
}

async function sendViaGame(row, force) {
  const sender = resolvePhraseSender(!!force);
  if (!sender) return false;
  const outcome = tryPhraseCall(sender, row);
  if (outcome.stale) {
    runtime.phraseSender = null;
    return false;
  }
  if (!outcome.ok) {
    if (outcome.threw >= 3) {
      runtime.phraseSender = null;
      runtime.channelMethod = '';
      runtime.sendChannel = 'none';
    }
    return false;
  }
  if (outcome.pending) {
    try {
      const result = await outcome.pending;
      if (result === false || (result && result.ok === false)) return false;
    } catch (_) {
      return false;
    }
  }
  runtime.sendChannel = 'game';
  showSendSuccess(row);
  return true;
}

function deliverViaJinnang(row) {
  const J = window.__JND;
  if (!J || !jinnangSoundAvailable()) return Promise.resolve(null);
  try {
    const result = J.sendOfficialSkinPhrase(row.key);
    if (result && typeof result.then === 'function') {
      return result.then(res => !!(res && res.ok)).catch(() => false);
    }
    return Promise.resolve(!!(result && result.ok));
  } catch (_) {
    return Promise.resolve(false);
  }
}

async function deliverPhrase(row) {
  const jinnang = await deliverViaJinnang(row);
  if (jinnang !== null) {
    if (jinnang) {
      runtime.sendChannel = 'jinnang';
      showSendSuccess(row);
    }
    return jinnang;
  }
  return sendViaGame(row, false);
}

function sendSoundRow(row, fromPanel) {
  if (!row) return;
  if (!inGame()) {
    playPhraseAudio(row, false, null);
    return;
  }
  deliverPhrase(row).then(ok => {
    syncChannelStatus();
    if (!ok) showSendFailure(row, null);
  }).catch(() => {
    syncChannelStatus();
    showSendFailure(row, null);
  });
}
