function isModifierKey(key) {
  return /^(Control|Shift|Alt|Meta|AltGraph)$/.test(String(key));
}

function normalizeHotkeyKey(key) {
  let value = String(key || '');
  if (value === ' ') return 'Space';
  if (value.length === 1) return value.toUpperCase();
  if (/^F\d{1,2}$/i.test(value)) return value.toUpperCase();
  return value;
}

function hotkeyComboFromEvent(event) {
  const parts = [];
  if (event.ctrlKey) parts.push('Ctrl');
  if (event.altKey) parts.push('Alt');
  if (event.shiftKey) parts.push('Shift');
  if (event.metaKey) parts.push('Meta');
  const key = normalizeHotkeyKey(event.key);
  if (!key || isModifierKey(key) || key === '+' || key === '=') return '';
  const isFunctionKey = /^F\d{1,2}$/.test(key);
  if (!parts.length && !isFunctionKey) return '';
  return parts.concat([key]).join('+');
}

function comboMatchesEvent(combo, event) {
  if (!combo) return false;
  const parts = String(combo).split('+');
  const key = parts[parts.length - 1];
  return !!event.ctrlKey === parts.includes('Ctrl')
    && !!event.altKey === parts.includes('Alt')
    && !!event.shiftKey === parts.includes('Shift')
    && !!event.metaKey === parts.includes('Meta')
    && normalizeHotkeyKey(event.key) === key;
}

function hotkeyMatchesEvent(event) {
  return comboMatchesEvent(settings.hotkey, event);
}

function isTypingTarget(target) {
  if (!target || !target.closest) return false;
  return !!target.closest('input, textarea, select, [contenteditable="true"], .sgs-syn-input, .sgs-syn-limit-input');
}

function startShotKeyCapture() {
  uiState.captureKeys.clear();
  uiState.capturingShotKey = true;
  syncToggleUi();
  toast('请按下一个按键（可单键），Esc 取消，Backspace 清除');
}

function shotKeyComboFromEvent(event) {
  const parts = [];
  if (event.ctrlKey) parts.push('Ctrl');
  if (event.altKey) parts.push('Alt');
  if (event.shiftKey) parts.push('Shift');
  if (event.metaKey) parts.push('Meta');
  const key = normalizeHotkeyKey(event.key);
  if (!key || isModifierKey(key)) return '';
  if (/^(Escape|Tab|Backspace|Delete|Dead|Unidentified|Process|CapsLock|NumLock|ScrollLock)$/.test(key)) return '';
  return parts.concat([key]).join('+');
}

function blockKeyEvent(event) {
  event.preventDefault();
  event.stopPropagation();
  event.stopImmediatePropagation();
}

function handleShotKeyup(event) {
  const released = normalizeHotkeyKey(event.key);
  if (uiState.captureKeys.has(released)) {
    if (event.type === 'keyup') uiState.captureKeys.delete(released);
    blockKeyEvent(event);
    return;
  }
  if (uiState.capturingHotkey || uiState.capturingShotKey) {
    blockKeyEvent(event);
    return;
  }
  if (!settings.shotKey || isTypingTarget(event.target)) return;
  if (!comboMatchesEvent(settings.shotKey, event)) return;
  blockKeyEvent(event);
}

function startHotkeyCapture() {
  uiState.captureKeys.clear();
  uiState.capturingHotkey = true;
  syncToggleUi();
  toast('请按下快捷键组合，Esc 取消，Backspace 清除');
}

function togglePanelByHotkey() {
  if (settings.panelMode === 'standalone') {
    toggleStandalone();
    return;
  }
  const panel = document.getElementById('jnd-panel');
  if (!panel) return;
  const open = panel.classList.contains('open') || panel.getAttribute('data-entry-state') === 'expanded';
  if (open) {
    const collapse = panel.querySelector('.jnd-panel-collapse');
    if (collapse) collapse.click();
    return;
  }
  const pips = document.getElementById('sgs-syn-pips');
  if (pips) {
    pips.click();
    return;
  }
  const face = panel.querySelector('.jnd-face-front');
  if (face) face.click();
  else panel.click();
}

function handleHotkeyKeydown(event) {
  if (uiState.capturingHotkey || uiState.capturingShotKey) {
    uiState.captureKeys.add(normalizeHotkeyKey(event.key));
  }
  if (uiState.capturingHotkey) {
    blockKeyEvent(event);
    if (event.key === 'Escape') {
      uiState.capturingHotkey = false;
      syncToggleUi();
      toast('已取消设置快捷键');
      return;
    }
    if (event.key === 'Backspace' || event.key === 'Delete') {
      settings.hotkey = '';
      saveSettings();
      uiState.capturingHotkey = false;
      syncToggleUi();
      toast('面板快捷键已清除');
      return;
    }
    if (isModifierKey(event.key)) return;
    const combo = hotkeyComboFromEvent(event);
    if (!combo) {
      toast('请使用 Ctrl/Alt/Shift + 字母，或 F1-F12');
      return;
    }
    settings.hotkey = combo;
    saveSettings();
    uiState.capturingHotkey = false;
    syncToggleUi();
    toast(`面板快捷键已设为 ${combo}`);
    return;
  }
  if (uiState.capturingShotKey) {
    blockKeyEvent(event);
    if (event.key === 'Escape') {
      uiState.capturingShotKey = false;
      syncToggleUi();
      toast('已取消设置截图快捷键');
      return;
    }
    if (event.key === 'Backspace' || event.key === 'Delete') {
      settings.shotKey = '';
      saveSettings();
      uiState.capturingShotKey = false;
      syncToggleUi();
      toast('截图快捷键已清除');
      return;
    }
    if (isModifierKey(event.key)) return;
    const combo = shotKeyComboFromEvent(event);
    if (!combo) {
      toast('这个按键不能用作截图快捷键');
      return;
    }
    settings.shotKey = combo;
    saveSettings();
    uiState.capturingShotKey = false;
    syncToggleUi();
    toast(`截图快捷键已设为 ${combo}`);
    return;
  }
  if (settings.hotkey && !event.repeat && hotkeyMatchesEvent(event)) {
    blockKeyEvent(event);
    togglePanelByHotkey();
    return;
  }
  if (!settings.shotKey || isTypingTarget(event.target)) return;
  if (!comboMatchesEvent(settings.shotKey, event)) return;
  if (event.repeat) {
    blockKeyEvent(event);
    if (Date.now() - shotRepeatAt < 120) return;
    shotRepeatAt = Date.now();
    takeScreenshot();
    return;
  }
  blockKeyEvent(event);
  takeScreenshot();
}

function applySetting(key) {
  if (key === 'showcaseSearch') {
    if (!settings.showcaseSearch) restoreShowcase();
    else showcaseRefresh();
  } else if (key === 'redDotCleaner') {
    redDotSweep();
  } else if (key === 'jinnangDot') {
    dotTick();
  } else if (key === 'blockOtherVoice') {
    applyVoicePolicy(true);
  }
}
