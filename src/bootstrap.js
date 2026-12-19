function boot() {
  installGlobalCss();
}

window.__SGS_SYN_DIAG__ = (deep = false) => {
  installLayaProbe();
  const sender = deep ? resolvePhraseSender(true) : runtime.phraseSender;
  return {
    version: VERSION,
    inGame: inGame(),
    channel: runtime.sendChannel,
    method: runtime.channelMethod,
    sender: sender ? { object: classOf(sender.obj), method: sender.name, score: sender.score } : null,
    chatManager: runtime.chatManager ? classOf(runtime.chatManager) : null,
    layaObjects: layaProbe.seen.length,
    shotSoundPreset: shotPreset(),
    sound: {
      loaded: sound.loaded,
      loading: sound.loading,
      rows: sound.rows.length,
      error: sound.error,
      catalogKey: sound.catalogKey || findCatalogKey(),
      jinnangAvailable: !!window.__JND,
      sendApiAvailable: jinnangSoundAvailable(),
    },
  };
};

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot, { once: true });
} else {
  boot();
}

(() => {
  let tries = 0;
  const timer = setInterval(() => {
    tries += 1;
    if (installLayaProbe() || tries > 320) clearInterval(timer);
  }, 120);
})();

function watchLongTasks() {
  if (typeof PerformanceObserver !== 'function') return;
  try {
    const observer = new PerformanceObserver(list => {
      for (const entry of list.getEntries()) {
        if (entry.duration >= 200) {
          const attr = entry.attribution && entry.attribution[0];
          const detail = attr ? ` ${attr.containerType || ''}/${attr.containerName || ''}` : '';
          safe(() => console.info(`[SGS-SYN] 长任务 ${Math.round(entry.duration)}ms${detail}`));
        }
      }
    });
    observer.observe({ type: 'longtask' });
  } catch (_) {}
}

function timeTick(name, fn) {
  const start = performance.now();
  try {
    fn();
  } finally {
    const ms = performance.now() - start;
    if (ms > 60) safe(() => console.info(`[SGS-SYN] 轮询 ${name} ${Math.round(ms)}ms`));
  }
}

installGlobalCss();
loadShotAssets();
watchLongTasks();
window.addEventListener('keydown', handleHotkeyKeydown, true);
window.addEventListener('keyup', handleShotKeyup, true);
window.addEventListener('keypress', handleShotKeyup, true);
window.addEventListener('pagehide', () => saveLibrary());
setInterval(() => {
  installGlobalCss();
  if (!document.body) return;
  timeTick('showcaseTick', showcaseTick);
}, 250);
setInterval(panelTick, 500);
setInterval(() => timeTick('dotTick', dotTick), 300);
setInterval(() => timeTick('redDotTick', redDotTick), 400);
setInterval(() => timeTick('runtimeTick', runtimeTick), 900);
setInterval(() => {
  if (settings.blockOtherVoice && inGame()) applyVoicePolicy(false);
}, 5000);
setTimeout(() => ensureFallbackBall(), 6500);
// Load the voice catalog on demand, after the player opens a search view.
