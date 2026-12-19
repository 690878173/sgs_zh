function installGlobalCss() {
  if (document.getElementById(CSS_ID)) return true;
  const host = document.head || document.documentElement;
  if (!host) return false;
  const css = document.createElement('style');
  css.id = CSS_ID;
  css.textContent = `
    #jnd-panel.jnd-mini-dot:not(.open) { pointer-events: none !important; }
    #jnd-panel.jnd-mini-dot:not(.open)::before { opacity: 0 !important; }
    #jnd-panel.jnd-mini-dot:not(.open) .jnd-face-front { opacity: 0 !important; }
    #jnd-panel.jnd-mini-dot:not(.open)::after { opacity: 0 !important; }
    #jnd-panel.jnd-mini-dot:not(.open) .jnd-panel-collapse { pointer-events: none !important; }
    #${PIPS_ID} {
      position: absolute; left: 18px; top: 18px; z-index: 9;
      width: 26px; height: 26px; box-sizing: border-box;
      display: none; align-items: center; justify-content: center; gap: 3px;
      border-radius: 50%; pointer-events: none;
      background: radial-gradient(circle at 34% 28%, rgba(60, 49, 36, .98), rgba(18, 15, 11, .94) 74%);
      border: 1px solid rgba(214, 173, 78, .68);
      box-shadow: 0 0 0 1px rgba(0, 0, 0, .34), 0 2px 8px rgba(0, 0, 0, .5), 0 0 10px rgba(214, 173, 78, .16);
      transition: border-color .16s ease, box-shadow .16s ease;
    }
    #jnd-panel.jnd-mini-dot:not(.open) #${PIPS_ID} { display: flex; pointer-events: auto; }
    #${PIPS_ID}:hover {
      border-color: rgba(238, 205, 128, .95);
      box-shadow: 0 0 0 1px rgba(0, 0, 0, .34), 0 2px 8px rgba(0, 0, 0, .5), 0 0 14px rgba(230, 190, 100, .3);
    }
    #jnd-panel.jnd-mini-dot.jnd-dock-right:not(.open) #${PIPS_ID} {
      left: auto; right: calc(var(--jnd-entry-w, 200px) - 44px);
    }
    #${PIPS_ID} i {
      width: 3px; height: 3px; border-radius: 50%;
      background: #e6c37c; box-shadow: 0 0 4px rgba(230, 195, 124, .55);
    }
    #jnd-panel.jnd-mini-dot.jnd-dot-update:not(.open) #${PIPS_ID}::after {
      content: ""; position: absolute; right: -1px; top: -1px;
      width: 5px; height: 5px; border-radius: 50%;
      background: #e6c37c; box-shadow: 0 0 5px rgba(230, 195, 124, .8);
    }
    #sgs-syn-tab .jnd-tab-icon svg { width: 18px; height: 18px; }
    #${PANE_ID} { height: 100%; }
    #${PANE_ID} .jnd-pane-main { height: 100%; overflow: auto; padding-bottom: 18px; }
    #${PANE_ID} .sgs-syn-by {
      margin-left: auto; align-self: center; color: #9c7b4a;
      font: 12px "Segoe UI", "Microsoft YaHei", sans-serif; letter-spacing: .3px;
    }
    .sgs-syn-sec {
      display: flex; align-items: center; gap: 8px;
      margin: 15px 2px 7px; color: #d8b979;
      font: 15px "FZBW", "STKaiti", "KaiTi", serif; letter-spacing: 1px;
    }
    .sgs-syn-sec::after {
      content: ""; flex: 1 1 auto; height: 1px;
      background: linear-gradient(90deg, rgba(214, 173, 78, .38), rgba(214, 173, 78, 0));
    }
    .sgs-syn-search-row { display: flex; align-items: center; gap: 8px; }
    .sgs-syn-input {
      flex: 1 1 auto; min-width: 0; height: 34px; box-sizing: border-box;
      padding: 0 10px; border-radius: 6px;
      border: 1px solid rgba(214, 173, 78, .34);
      background: rgba(20, 16, 11, .62);
      color: #f0dfba; outline: none;
      font: 14px "Microsoft YaHei", "Segoe UI", sans-serif;
    }
    .sgs-syn-input::placeholder { color: #8c7858; }
    .sgs-syn-input:focus { border-color: rgba(238, 205, 128, .78); box-shadow: 0 0 0 2px rgba(214, 173, 78, .12); }
    .sgs-syn-btn {
      flex: 0 0 auto; height: 34px; padding: 0 14px; border-radius: 6px; cursor: pointer;
      border: 1px solid rgba(214, 173, 78, .5);
      background: linear-gradient(180deg, rgba(72, 56, 33, .95), rgba(40, 31, 20, .95));
      color: #f1d79b; font: 14px "FZBW", "Microsoft YaHei", serif;
    }
    .sgs-syn-btn:hover { border-color: rgba(238, 205, 128, .95); color: #fff0cd; }
    .sgs-syn-hint { margin: 7px 2px 8px; color: #8f7b5b; font: 12px "Microsoft YaHei", sans-serif; line-height: 1.55; }
    .sgs-syn-hint b { color: #d8b979; font-weight: 600; }
    #jnd-panel.sgs-syn-credits-empty .credits { display: none !important; }
    .sgs-syn-limit-row {
      display: flex; align-items: center; flex-wrap: wrap; gap: 6px;
      margin: 2px 2px 7px; color: #9c8762; font: 12px "Microsoft YaHei", sans-serif;
    }
    .sgs-syn-limit-row b { color: #d9bb7e; font-weight: 600; }
    .sgs-syn-limit-input {
      width: 56px; height: 26px; box-sizing: border-box; padding: 0 6px;
      border-radius: 4px; border: 1px solid rgba(214, 173, 78, .34);
      background: rgba(20, 16, 11, .62); color: #f0dfba; text-align: center;
      font: 12px "Consolas", "Microsoft YaHei", monospace; outline: none;
    }
    .sgs-syn-limit-input:focus { border-color: rgba(238, 205, 128, .8); }
    .sgs-syn-results { display: flex; flex-direction: column; gap: 5px; }
    .sgs-syn-phrase {
      display: flex; align-items: center; gap: 10px;
      width: 100%; box-sizing: border-box; text-align: left; cursor: pointer;
      padding: 8px 10px; border-radius: 6px;
      border: 1px solid rgba(214, 173, 78, .16);
      background: rgba(255, 255, 255, .035);
      color: #eadbb9; font-family: "Microsoft YaHei", "Segoe UI", sans-serif;
    }
    .sgs-syn-phrase:hover {
      border-color: rgba(238, 205, 128, .62);
      background: rgba(214, 173, 78, .1);
    }
    .sgs-syn-phrase-main { flex: 1 1 auto; min-width: 0; }
    .sgs-syn-phrase:focus-visible { outline: 1px solid rgba(238, 205, 128, .85); outline-offset: 1px; }
    .sgs-syn-play {
      flex: 0 0 auto; width: 26px; height: 26px; padding: 0; cursor: pointer;
      display: flex; align-items: center; justify-content: center;
      border-radius: 50%; border: 1px solid rgba(214, 173, 78, .42);
      background: rgba(20, 16, 11, .55); color: #e8cf9a;
      font: 11px/1 "Microsoft YaHei", sans-serif;
    }
    .sgs-syn-play:hover { border-color: rgba(238, 205, 128, .85); background: rgba(214, 173, 78, .22); color: #fff3d4; }
    .sgs-syn-play.is-playing { border-color: rgba(120, 214, 160, .8); color: #a8f0c4; }
    .sgs-syn-channel { display: flex; align-items: center; gap: 6px; margin: 4px 2px 0; color: #9c8762; font: 11px "Microsoft YaHei", sans-serif; }
    .sgs-syn-channel b { color: #d9bb7e; font-weight: 600; }
    .sgs-syn-channel.is-ready b { color: #8fae9a; }
    .sgs-syn-phrase-text { display: block; font-size: 14px; line-height: 1.45; }
    .sgs-syn-phrase-meta { display: flex; flex-wrap: wrap; gap: 7px; margin-top: 4px; font-size: 11px; color: #9c8762; }
    .sgs-syn-phrase-avatar {
      flex: 0 0 auto; width: 46px; height: 46px; box-sizing: border-box;
      border-radius: 5px; border: 1px solid rgba(214, 173, 78, .58);
      background: rgba(0, 0, 0, .28); object-fit: cover;
      box-shadow: 0 2px 7px rgba(0, 0, 0, .32);
    }
    .sgs-syn-phrase-avatar:not([src]) { visibility: hidden; }
    .sgs-syn-phrase-meta b { color: #d9bb7e; font-weight: 600; }
    .sgs-syn-phrase-meta i { font-style: normal; color: #a9946d; }
    .sgs-syn-phrase-meta em { font-style: normal; color: #8fae9a; }
    .sgs-syn-empty { padding: 16px 6px; color: #8c7858; font-size: 12px; text-align: center; }
    .sgs-syn-count { color: #9c8762; font-size: 11px; padding: 2px 2px 6px; }

    .sgs-syn-mode-label { margin: 2px 2px 6px; color: #cbb184; font: 12px "Microsoft YaHei", sans-serif; }
    .sgs-syn-seg {
      display: flex; width: 100%; box-sizing: border-box; padding: 3px;
      border-radius: 7px; border: 1px solid rgba(214, 173, 78, .22);
      background: rgba(0, 0, 0, .24);
    }
    .sgs-syn-seg button {
      flex: 1 1 50%; height: 28px; border: 0; border-radius: 5px; cursor: pointer;
      background: transparent; color: #9f8965;
      font: 13px "Microsoft YaHei", sans-serif;
    }
    .sgs-syn-seg button.is-active {
      background: linear-gradient(180deg, rgba(112, 83, 42, .92), rgba(68, 50, 28, .92));
      color: #f3ddab; box-shadow: 0 1px 4px rgba(0, 0, 0, .35) inset;
    }
    .sgs-syn-hotkey-row {
      display: flex; align-items: center; gap: 8px; margin-top: 9px;
      color: #cbb184; font: 12px "Microsoft YaHei", sans-serif;
    }
    .sgs-syn-hotkey-row > span { flex: 1 1 auto; }
    .sgs-syn-hotkey-btn {
      min-width: 92px; height: 28px; padding: 0 10px; border-radius: 5px; cursor: pointer;
      border: 1px solid rgba(214, 173, 78, .38);
      background: rgba(22, 18, 12, .72); color: #edd39b;
      font: 12px "Consolas", "Microsoft YaHei", monospace;
    }
    .sgs-syn-hotkey-btn:hover { border-color: rgba(238, 205, 128, .9); }
    .sgs-syn-hotkey-btn.is-capturing { color: #ffe7ae; border-color: rgba(238, 205, 128, .95); }
    .sgs-syn-hotkey-clear {
      height: 28px; padding: 0 8px; border-radius: 5px; cursor: pointer;
      border: 1px solid rgba(214, 173, 78, .18);
      background: transparent; color: #8f7b5b; font: 12px "Microsoft YaHei", sans-serif;
    }
    .sgs-syn-hotkey-clear:hover { color: #d8b979; border-color: rgba(214, 173, 78, .55); }
    .sgs-syn-sound-row { flex-wrap: wrap; }
    .sgs-syn-preset { display: inline-flex; gap: 4px; }
    .sgs-syn-preset-btn {
      min-width: 46px; height: 26px; padding: 0 9px; border-radius: 13px; cursor: pointer;
      border: 1px solid rgba(214, 173, 78, .30);
      background: rgba(22, 18, 12, .72); color: #a5906b;
      font: 12px "Microsoft YaHei", sans-serif;
      transition: color .12s, border-color .12s, background .12s;
    }
    .sgs-syn-preset-btn:hover { color: #e8cd94; border-color: rgba(238, 205, 128, .75); }
    .sgs-syn-preset-btn.is-active {
      color: #2a1f0c; border-color: #e8cd94;
      background: linear-gradient(180deg, #f0d79b, #d5b06a);
    }
    .sgs-syn-preset-toggle {
      display: inline-flex; align-items: center; gap: 6px;
      height: 26px; padding: 0 10px; border-radius: 13px; cursor: pointer;
      border: 1px solid rgba(214, 173, 78, .30);
      background: rgba(22, 18, 12, .72); color: #c9ab74;
      font: 12px "Microsoft YaHei", sans-serif;
      transition: color .12s, border-color .12s, background .12s;
    }
    .sgs-syn-preset-toggle:hover { color: #e8cd94; border-color: rgba(238, 205, 128, .75); }
    .sgs-syn-preset-toggle.is-open { color: #2a1f0c; border-color: #e8cd94; background: linear-gradient(180deg, #f0d79b, #d5b06a); }
    .sgs-syn-caret {
      width: 0; height: 0; display: inline-block;
      border-left: 4px solid transparent; border-right: 4px solid transparent;
      border-top: 5px solid currentColor;
      transition: transform .15s ease;
    }
    .sgs-syn-preset-toggle.is-open .sgs-syn-caret { transform: rotate(180deg); }
    .sgs-syn-drawer {
      margin-top: 6px; padding: 8px 10px; border-radius: 8px;
      border: 1px solid rgba(214, 173, 78, .22);
      background: rgba(22, 18, 12, .55);
      display: flex; flex-direction: column; gap: 8px; align-items: flex-start;
    }
    .sgs-syn-drawer[hidden] { display: none; }
    .sgs-syn-drawer .sgs-syn-preset { flex-wrap: wrap; }
    .sgs-syn-shot-info {
      margin-top: 6px; color: #8f7b5b; line-height: 1.6; word-break: break-all;
      font: 11px "Microsoft YaHei", sans-serif;
    }
    .sgs-syn-shot-info b { color: #c9ab74; font-weight: 600; }

    #${WHITE_DOT_ID} {
      position: fixed; left: 18px; bottom: 122px; z-index: 2147483400;
      width: 26px; height: 26px; box-sizing: border-box; padding: 0;
      border-radius: 50%; cursor: grab; display: none; touch-action: none;
      border: 1px solid rgba(255, 255, 255, .85);
      background: radial-gradient(circle at 35% 28%, #ffffff, #d8d2c6 72%, #b8b0a0);
      box-shadow: 0 0 0 2px rgba(0, 0, 0, .22), 0 2px 8px rgba(0, 0, 0, .38);
      transition: box-shadow .14s ease;
    }
    #${WHITE_DOT_ID}:active { cursor: grabbing; }
    #${WHITE_DOT_ID}:hover {
      box-shadow: 0 0 0 2px rgba(0, 0, 0, .22), 0 0 12px rgba(255, 255, 255, .55);
    }
    #${WHITE_DOT_ID}.is-open { background: radial-gradient(circle at 35% 28%, #fff5d6, #e8c578 72%, #b78d42); }

    #${STANDALONE_ID} {
      position: fixed; left: 42px; bottom: 122px; z-index: 2147483500;
      width: min(380px, calc(100vw - 56px)); max-height: min(74vh, 690px);
      display: none; flex-direction: column; box-sizing: border-box;
      border-radius: 10px; border: 1px solid rgba(214, 173, 78, .55);
      background: linear-gradient(180deg, rgba(38, 31, 22, .985), rgba(18, 15, 11, .985));
      box-shadow: 0 18px 52px rgba(0, 0, 0, .6);
      color: #eadbb9; overflow: hidden;
    }
    #${STANDALONE_ID}.is-open { display: flex; }
    .sgs-syn-standalone-head {
      display: flex; align-items: center; gap: 8px; padding: 11px 12px 9px;
      border-bottom: 1px solid rgba(214, 173, 78, .16);
      cursor: grab; touch-action: none;
    }
    #${STANDALONE_ID}.is-dragging .sgs-syn-standalone-head { cursor: grabbing; }
    .sgs-syn-standalone-title { font: 18px "FZBW", "STKaiti", "KaiTi", serif; color: #f0d79a; letter-spacing: 1px; }
    .sgs-syn-standalone-sub { font: 10px "Segoe UI", "Microsoft YaHei", sans-serif; color: #9c7b4a; }
    .sgs-syn-standalone-close {
      margin-left: auto; width: 26px; height: 26px; border-radius: 5px; cursor: pointer;
      border: 1px solid rgba(214, 173, 78, .26); background: transparent; color: #c7ae7c; font-size: 18px; line-height: 1;
    }
    .sgs-syn-standalone-close:hover { border-color: rgba(238, 205, 128, .8); color: #ffe9bb; }
    .sgs-syn-standalone-body { flex: 1 1 auto; padding: 8px 12px 12px; overflow: auto; min-height: 0; }
    #${STANDALONE_ID} .jnd-block { margin: 6px 0; }
    #${STANDALONE_ID} .jnd-opt {
      display: flex; align-items: center; gap: 10px; padding: 5px 0;
    }
    #${STANDALONE_ID} .jnd-opt-tx {
      flex: 1 1 auto; min-width: 0; display: flex; flex-direction: column; gap: 3px;
    }
    #${STANDALONE_ID} .jnd-opt-name {
      display: block; color: #e7d2a7; font: 14px "FZBW", "Microsoft YaHei", serif;
    }
    #${STANDALONE_ID} .jnd-opt-desc {
      display: block; color: #9f8965; font: 11px/1.5 "Microsoft YaHei", sans-serif;
    }
    #${STANDALONE_ID} .jnd-cm-hit {
      flex: 0 0 auto; position: relative; width: 62px; height: 26px;
    }
    #${STANDALONE_ID} .jnd-cm-input {
      position: absolute; inset: 0; width: 100%; height: 100%; margin: 0;
      opacity: 0; cursor: pointer; z-index: 2;
    }
    #${STANDALONE_ID} .jnd-cm-ctl {
      position: absolute; inset: 0; box-sizing: border-box; display: flex;
      align-items: center; justify-content: space-between; padding: 0 6px;
      border-radius: 5px; border: 1px solid rgba(214, 173, 78, .3);
      background: rgba(0, 0, 0, .28); color: #8f7b5b;
      font: 10px "Consolas", monospace;
    }
    #${STANDALONE_ID} .jnd-cm-input:checked + .jnd-cm-ctl {
      border-color: rgba(238, 205, 128, .78);
      background: linear-gradient(180deg, rgba(108, 82, 44, .92), rgba(64, 47, 27, .92));
      color: #ffe6ae;
    }
    #${STANDALONE_ID} .jnd-cm-key { opacity: .45; }
    #${STANDALONE_ID} .jnd-cm-input:checked + .jnd-cm-ctl .jnd-cm-on { opacity: 1; }
    #${STANDALONE_ID} .jnd-cm-input:not(:checked) + .jnd-cm-ctl .jnd-cm-off-label { opacity: 1; }

    .sgs-syn-modal { position: fixed; inset: 0; z-index: 2147483600; display: none; align-items: center; justify-content: center; }
    .sgs-syn-modal.is-open { display: flex; }
    .sgs-syn-modal-backdrop { position: absolute; inset: 0; background: rgba(6, 5, 4, .62); backdrop-filter: blur(2px); }
    .sgs-syn-modal-card {
      position: relative; width: min(660px, calc(100vw - 36px)); max-height: min(78vh, 720px);
      display: flex; flex-direction: column; box-sizing: border-box;
      border-radius: 10px; border: 1px solid rgba(214, 173, 78, .55);
      background: linear-gradient(180deg, rgba(38, 31, 22, .98), rgba(18, 15, 11, .98));
      box-shadow: 0 22px 60px rgba(0, 0, 0, .62), 0 0 0 1px rgba(0, 0, 0, .35) inset;
      color: #eadbb9; overflow: hidden;
    }
    .sgs-syn-modal-head {
      display: flex; align-items: center; gap: 10px; padding: 14px 16px 10px;
      border-bottom: 1px solid rgba(214, 173, 78, .16);
    }
    .sgs-syn-modal-title { font: 20px "FZBW", "STKaiti", "KaiTi", serif; color: #f0d79a; letter-spacing: 1px; }
    .sgs-syn-modal-sub { font: 12px "Consolas", monospace; color: #a98d5d; }
    .sgs-syn-modal-close {
      margin-left: auto; width: 30px; height: 30px; border-radius: 5px; cursor: pointer;
      border: 1px solid rgba(214, 173, 78, .26); background: transparent; color: #c7ae7c; font-size: 20px; line-height: 1;
    }
    .sgs-syn-modal-close:hover { border-color: rgba(238, 205, 128, .8); color: #ffe9bb; }
    .sgs-syn-modal-body { padding: 12px 16px 14px; display: flex; flex-direction: column; min-height: 0; }
    .sgs-syn-modal-results { margin-top: 9px; overflow: auto; min-height: 60px; padding-right: 2px; }
    .sgs-syn-modal-foot { padding: 8px 16px 12px; border-top: 1px solid rgba(214, 173, 78, .14); color: #8f7b5b; font-size: 11px; }
    .sgs-syn-modal-body .sgs-syn-input { height: 38px; font-size: 15px; }
    .sgs-syn-modal-body .sgs-syn-btn { height: 38px; }

    #${BALL_ID} {
      position: fixed; right: 18px; bottom: 118px; z-index: 2147483400;
      width: 48px; height: 48px; border-radius: 50%; cursor: pointer;
      display: none; align-items: center; justify-content: center;
      border: 1px solid rgba(214, 173, 78, .72);
      background: radial-gradient(circle at 35% 28%, rgba(65, 53, 38, .98), rgba(18, 15, 11, .96) 74%);
      box-shadow: 0 4px 16px rgba(0, 0, 0, .55), 0 0 14px rgba(214, 173, 78, .18);
      color: #ecd08b; font: 20px "FZBW", "STKaiti", serif;
    }
    #${BALL_ID}:hover { border-color: rgba(238, 205, 128, .98); color: #fff0cd; box-shadow: 0 4px 18px rgba(0, 0, 0, .6), 0 0 20px rgba(230, 190, 100, .3); }
    #${TOAST_ID} {
      position: fixed; left: 50%; bottom: 92px; transform: translate(-50%, 8px);
      z-index: 2147483700; max-width: min(70vw, 520px); box-sizing: border-box;
      padding: 9px 16px; border-radius: 7px;
      border: 1px solid rgba(214, 173, 78, .55);
      background: rgba(22, 18, 12, .96); color: #f0dfba;
      font: 13px "Microsoft YaHei", sans-serif; text-align: center;
      opacity: 0; pointer-events: none; transition: opacity .16s ease, transform .16s ease;
    }
    #${TOAST_ID}.is-show { opacity: 1; transform: translate(-50%, 0); }
    ${workspaceCss()}
  `;
  host.appendChild(css);
  return true;
}
