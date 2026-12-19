const SHOT_SOUND_LABEL = { none: '无（静音）', save: '保存音（内置）', alert: '提示音（内置）', shot: '截图音（内置）', shutter: '快门音（内置）', custom: '自定义音频' };
const shot = {
  db: null,
  soundBlob: null,
  soundUrl: '',
  soundName: '',
  dirHandle: null,
  dirName: '',
  pickerOpen: false,
  loaded: false,
};

function shotDb() {
  if (shot.db) return Promise.resolve(shot.db);
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('sgs-synthesize-media', 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains('files')) request.result.createObjectStore('files');
    };
    request.onsuccess = () => {
      shot.db = request.result;
      resolve(shot.db);
    };
    request.onerror = () => reject(request.error);
  });
}

function shotStore(mode, action) {
  return shotDb().then(db => new Promise((resolve, reject) => {
    const tx = db.transaction('files', mode);
    const request = action(tx.objectStore('files'));
    tx.oncomplete = () => resolve(request ? request.result : undefined);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  }));
}

const shotGet = key => shotStore('readonly', store => store.get(key));
const shotSet = (key, value) => shotStore('readwrite', store => store.put(value, key));
const shotDel = key => shotStore('readwrite', store => store.delete(key));

function loadShotAssets() {
  if (shot.loaded) return;
  shot.loaded = true;
  shotGet('sound').then(record => {
    const blob = record && record.blob;
    if (blob instanceof Blob) {
      shot.soundBlob = blob;
      shot.soundName = String(record.name || '已选择的音效');
      if (!HAD_SHOT_PRESET) {
        settings.shotSoundPreset = 'custom';
        saveSettings();
      }
    }
    syncShotUi();
  }).catch(() => {});
  shotGet('dir').then(handle => {
    if (handle && typeof handle.getFileHandle === 'function') {
      shot.dirHandle = handle;
      shot.dirName = String(handle.name || '');
    }
    syncShotUi();
  }).catch(() => {});
}

function syncShotUi() {
  loadShotAssets();
  for (const button of document.querySelectorAll('[data-sgs-syn-shotkey]')) {
    button.textContent = uiState.capturingShotKey ? '按下按键…' : (settings.shotKey || '未设置');
    button.classList.toggle('is-capturing', uiState.capturingShotKey);
  }
  const preset = shotPreset();
  for (const el of document.querySelectorAll('[data-sgs-syn-shot-sound-label]')) {
    el.textContent = preset === 'custom' ? (shot.soundName || '自定义音频') : (SHOT_SOUND_LABEL[preset] || preset);
  }
  for (const toggle of document.querySelectorAll('[data-sgs-syn-shot-sound-drawer]')) {
    toggle.setAttribute('aria-expanded', uiState.soundDrawerOpen ? 'true' : 'false');
    toggle.classList.toggle('is-open', uiState.soundDrawerOpen);
  }
  for (const panel of document.querySelectorAll('[data-sgs-syn-shot-sound-drawer-panel]')) {
    panel.hidden = !uiState.soundDrawerOpen;
  }
  for (const button of document.querySelectorAll('[data-sgs-syn-shot-sound-preset]')) {
    const active = button.getAttribute('data-sgs-syn-shot-sound-preset') === preset;
    button.classList.toggle('is-active', active);
    button.setAttribute('aria-pressed', active ? 'true' : 'false');
  }
  for (const el of document.querySelectorAll('[data-sgs-syn-shot-dir-name]')) {
    el.innerHTML = shot.dirName
      ? `保存到：<b>${escapeHtml(shot.dirName)}</b>`
      : '默认：电脑截图文件夹（首次截图选择一次「图片\\屏幕截图」，之后不再弹窗）';
  }
}

function shotPreset() {
  const preset = settings.shotSoundPreset;
  if (preset === 'none' || preset === 'custom' || SHOT_SOUND_PRESETS[preset]) return preset;
  return 'save';
}

function shotSoundUrl() {
  const preset = shotPreset();
  if (preset === 'none') return '';
  if (preset === 'custom') {
    if (!shot.soundBlob) return '';
    if (!shot.soundUrl) shot.soundUrl = URL.createObjectURL(shot.soundBlob);
    return shot.soundUrl;
  }
  return SHOT_SOUND_PRESETS[preset].data;
}

const SHOT_AUDIO_POOL = [];
const SHOT_AUDIO_MAX = 12;
function playShotSound(forcePreset) {
  let url = '';
  if (forcePreset && forcePreset !== 'custom') {
    const entry = SHOT_SOUND_PRESETS[forcePreset];
    url = entry ? entry.data : '';
  } else {
    url = shotSoundUrl();
  }
  if (!url) return;
  try {
    const audio = new Audio(url);
    audio.volume = 0.9;
    SHOT_AUDIO_POOL.push(audio);
    const drop = () => {
      const index = SHOT_AUDIO_POOL.indexOf(audio);
      if (index !== -1) SHOT_AUDIO_POOL.splice(index, 1);
    };
    audio.addEventListener('ended', drop);
    audio.addEventListener('error', drop);
    while (SHOT_AUDIO_POOL.length > SHOT_AUDIO_MAX) {
      const old = SHOT_AUDIO_POOL.shift();
      if (old && old !== audio) {
        try { old.pause(); } catch (_) {}
      }
    }
    const played = audio.play();
    if (played && typeof played.catch === 'function') played.catch(drop);
  } catch (_) {}
}

function setShotSoundPreset(preset) {
  if (preset !== 'none' && preset !== 'save' && preset !== 'alert' && preset !== 'shot' && preset !== 'shutter' && preset !== 'custom') return;
  settings.shotSoundPreset = preset;
  saveSettings();
  if (preset === 'custom') {
    if (shot.soundBlob) {
      syncShotUi();
      playShotSound();
      toast(`截图音效：${shot.soundName || '自定义音频'}`);
    } else {
      syncShotUi();
      pickShotSound();
    }
    return;
  }
  syncShotUi();
  playShotSound();
  toast(`截图音效：${SHOT_SOUND_LABEL[preset]}`);
}

function applyShotSound(file) {
  if (!file) return;
  shot.soundBlob = file;
  shot.soundName = file.name || '已选择的音效';
  settings.shotSoundPreset = 'custom';
  saveSettings();
  if (shot.soundUrl) URL.revokeObjectURL(shot.soundUrl);
  shot.soundUrl = '';
  shotSet('sound', { blob: file, name: shot.soundName }).catch(() => toast('音效保存失败，重启后可能需要重新选择'));
  syncShotUi();
  playShotSound();
  toast(`截图音效已设置为自定义：${shot.soundName}`);
}

function pickShotSoundByInput() {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = 'audio/*,.mp3,.wav,.ogg,.m4a';
  input.style.display = 'none';
  document.body.appendChild(input);
  input.addEventListener('change', () => {
    const file = input.files && input.files[0];
    input.remove();
    applyShotSound(file);
  }, { once: true });
  input.click();
}

function pickShotSound() {
  if (typeof window.showOpenFilePicker !== 'function') {
    pickShotSoundByInput();
    return;
  }
  try {
    window.showOpenFilePicker({
      id: 'sgs-syn-shot-sound',
      startIn: 'music',
      multiple: false,
      types: [{ description: '音频文件', accept: { 'audio/*': ['.mp3', '.wav', '.ogg', '.m4a', '.aac', '.flac'] } }],
    }).then(handles => handles[0].getFile()).then(applyShotSound).catch(error => {
      if (error && error.name === 'AbortError') return;
      pickShotSoundByInput();
    });
  } catch (_) {
    pickShotSoundByInput();
  }
}

function clearShotSound() {
  shot.soundBlob = null;
  shot.soundName = '';
  settings.shotSoundPreset = 'save';
  saveSettings();
  if (shot.soundUrl) URL.revokeObjectURL(shot.soundUrl);
  shot.soundUrl = '';
  shotDel('sound').catch(() => {});
  syncShotUi();
  toast('已恢复默认：保存音');
}

function pickShotDir() {
  if (typeof window.showDirectoryPicker !== 'function') {
    toast('当前环境不支持固定保存目录，截图会保存到浏览器下载目录');
    return;
  }
  if (shot.pickerOpen) {
    downloadShotBlob(blob, name);
    toast(`截图已保存：${name}`);
    return;
  }
  shot.pickerOpen = true;
  try {
    window.showDirectoryPicker({ id: 'sgs-syn-shots', mode: 'readwrite', startIn: 'pictures' }).then(handle => {
      shot.dirHandle = handle;
      shot.dirName = String(handle.name || '已选择文件夹');
      shotSet('dir', handle).catch(() => toast('保存目录记忆失败，重启后可能需要重新选择'));
      syncShotUi();
      toast(`截图保存到：${shot.dirName}`);
    }).catch(error => {
      if (error && error.name === 'AbortError') return;
      toast(`选择文件夹失败：${error && error.message || error}`);
    });
  } catch (error) {
    toast(`当前环境不支持选择文件夹：${error && error.message || error}`);
  }
}

function resetShotDir() {
  shot.dirHandle = null;
  shot.dirName = '';
  shotDel('dir').catch(() => {});
  syncShotUi();
  toast('已恢复默认保存位置，下次截图会重新选择文件夹');
}

let shotNameSeq = 0;
let shotNameLast = '';
let shotRepeatAt = 0;
function shotFileName() {
  const now = new Date();
  const pad = (value, width) => String(value).padStart(width || 2, '0');
  const base = `sgs_${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}_${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}_${pad(now.getMilliseconds(), 3)}`;
  let name = base;
  if (name === shotNameLast) {
    shotNameSeq += 1;
    name = `${base}_${shotNameSeq}`;
  } else {
    shotNameLast = base;
    shotNameSeq = 0;
  }
  return `${name}.png`;
}

function stageScreenshotBlob() {
  const Laya = window.Laya;
  const st = Laya && Laya.stage;
  if (!st || typeof st.drawToCanvas !== 'function') return null;
  const canvas = st.canvas || {};
  const width = Math.round(Number(st.width) || Number(canvas.width) || 0);
  const height = Math.round(Number(st.height) || Number(canvas.height) || 0);
  if (width <= 0 || height <= 0) return null;
  const texture = st.drawToCanvas(width, height, 0, 0);
  if (!texture || typeof texture.toBase64 !== 'function') return null;
  let data = String(texture.toBase64('image/png', 1) || '');
  if (!data) return null;
  if (data.indexOf('base64,') === -1) data = `data:image/png;base64,${data}`;
  const comma = data.indexOf(',');
  if (comma === -1) return null;
  const binary = atob(data.slice(comma + 1));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new Blob([bytes], { type: 'image/png' });
}

function downloadShotBlob(blob, name) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

function dirWritable(handle) {
  if (!handle || typeof handle.queryPermission !== 'function') return Promise.resolve(false);
  return handle.queryPermission({ mode: 'readwrite' }).then(permission => {
    if (permission === 'granted') return true;
    if (typeof handle.requestPermission !== 'function') return false;
    return handle.requestPermission({ mode: 'readwrite' }).then(next => next === 'granted').catch(() => false);
  }).catch(() => false);
}

function saveShotBlob(blob, name) {
  const handle = shot.dirHandle;
  if (!handle) {
    downloadShotBlob(blob, name);
    toast(`截图已保存：${name}`);
    return Promise.resolve();
  }
  return dirWritable(handle).then(ok => {
    if (!ok) {
      downloadShotBlob(blob, name);
      toast('保存目录未授权，已改为下载，请在面板重新选择文件夹');
      return;
    }
    return handle.getFileHandle(name, { create: true })
      .then(fileHandle => fileHandle.createWritable())
      .then(writable => writable.write(blob).then(() => writable.close()))
      .then(() => toast(`截图已保存：${name}`))
      .catch(error => {
        downloadShotBlob(blob, name);
        toast(`写入目录失败，已改为下载：${error && error.message || error}`);
      });
  });
}

function takeScreenshot() {
  const blob = safe(stageScreenshotBlob, null);
  if (!blob) {
    toast('截图失败：请先进入牌局');
    return;
  }
  playShotSound();
  const name = shotFileName();
  if (shot.dirHandle || typeof window.showDirectoryPicker !== 'function') {
    saveShotBlob(blob, name).catch(error => {
      toast(`截图失败：${error && error.message || error}`);
    });
    return;
  }
  if (shot.pickerOpen) {
    downloadShotBlob(blob, name);
    toast(`截图已保存：${name}`);
    return;
  }
  shot.pickerOpen = true;
  try {
    window.showDirectoryPicker({ id: 'sgs-syn-shots', mode: 'readwrite', startIn: 'pictures' }).then(handle => {
      shot.dirHandle = handle;
      shot.dirName = String(handle.name || '已选择文件夹');
      shotSet('dir', handle).catch(() => {});
      syncShotUi();
      return saveShotBlob(blob, name);
    }).catch(error => {
      if (error && error.name === 'AbortError') toast('截图已取消：未选择保存文件夹');
      else toast(`保存截图失败：${error && error.message || error}`);
    }).then(() => { shot.pickerOpen = false; });
  } catch (error) {
    shot.pickerOpen = false;
    toast(`保存截图失败：${error && error.message || error}`);
  }
}
