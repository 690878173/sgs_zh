function showSendSuccess(row) {
  recordPhraseSent(row);
  toast(`已发送：${row.text.slice(0, 24)}`);
}

function showSendFailure(row, error) {
  const detail = error && error.message ? `（${error.message}）` : '';
  toast(`台词发送失败${detail}，尝试本地试听；面板里可查看通道状态`);
  playPhraseAudio(row, true, null);
}

const player = { url: '' };

function phraseAudioUrl(row) {
  if (!row) return '';
  if (row.voiceUrl) return row.voiceUrl;
  return resolveVoiceUrl(row.tag, row.sound);
}

function flashPlayButton(button) {
  if (!button || !button.classList) return;
  for (const el of document.querySelectorAll('.sgs-syn-play.is-playing')) el.classList.remove('is-playing');
  button.classList.add('is-playing');
  clearTimeout(button.__sgsPlayTimer);
  button.__sgsPlayTimer = setTimeout(() => button.classList.remove('is-playing'), 1500);
}

function playPhraseAudio(row, quiet, button) {
  const url = phraseAudioUrl(row);
  if (!url) {
    if (!quiet) toast('这条台词没有可试听的音频');
    return false;
  }
  const Laya = window.Laya;
  if (!Laya || !Laya.SoundManager || typeof Laya.SoundManager.playSound !== 'function') {
    if (!quiet) toast('当前环境无法播放音频');
    return false;
  }
  try {
    if (player.url && player.url !== url && typeof Laya.SoundManager.stopSound === 'function') {
      safe(() => Laya.SoundManager.stopSound(player.url));
    }
    player.url = url;
    Laya.SoundManager.playSound(url, 1, null);
    flashPlayButton(button);
    if (!quiet) toast(`试听：${row.text.slice(0, 24)}`);
    return true;
  } catch (error) {
    if (!quiet) toast(`试听失败：${error && error.message || error}`);
    return false;
  }
}
