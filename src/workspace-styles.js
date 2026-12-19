function workspaceCss() {
  return `
    #${PANE_ID} .jnd-pane-main { display:flex; flex-direction:column; overflow:hidden; padding-bottom:0; min-height:0; box-sizing:border-box; }
    #${PANE_ID} .jnd-pane-head { flex-shrink:0; }
    #${STANDALONE_ID} { width:min(430px, calc(100vw - 36px)); height:min(74vh, 690px); }
    .sgs-syn-standalone-body { display:flex; flex-direction:column; overflow:hidden; padding:0 12px 8px; }
    #${FLOAT_ID} .sgs-syn-modal-card { height:min(78vh, 720px); }
    #${FLOAT_ID} .sgs-syn-modal-body { flex:1; overflow:hidden; padding-top:0; }
    .sgs-syn-workspace { display:flex; flex-direction:column; flex:1; min-height:0; min-width:0; color:#eadbb9; font:13px/1.5 'Microsoft YaHei',sans-serif; }
    .sgs-syn-workspace [hidden] { display:none !important; }
    .sgs-syn-pages { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:2px; flex-shrink:0; padding:8px 0; border-bottom:1px solid #d6ad4e33; }
    .sgs-syn-pages button { min-width:0; padding:9px 2px; border:0; border-radius:5px; background:transparent; color:#ac956f; cursor:pointer; font:inherit; white-space:nowrap; }
    .sgs-syn-pages button[aria-selected=true] { color:#ffe2a1; background:#c49a4326; box-shadow:inset 0 -2px #d6ad4e; }
    .sgs-syn-workspace button:focus-visible, .sgs-syn-workspace select:focus-visible { outline:2px solid #d6ad4e; outline-offset:2px; }
    .sgs-syn-workspace-scroll { min-height:0; flex:1; overflow:auto; overscroll-behavior:contain; scrollbar-width:thin; scrollbar-color:#8f7347 #19150f; padding:10px 3px 14px; }
    .sgs-syn-workspace-status { flex-shrink:0; margin:0; padding:7px 2px 3px; border-top:1px solid #d6ad4e22; font-size:11px; overflow-wrap:anywhere; }
    .sgs-syn-workspace .sgs-syn-sec:first-child { margin-top:4px; }
    .sgs-syn-filters { display:flex; flex-wrap:wrap; align-items:flex-end; gap:8px; margin:10px 0; }
    .sgs-syn-filters label { flex:1; min-width:90px; color:#b89f75; font-size:11px; }
    .sgs-syn-filters select, .sgs-syn-select { display:block; box-sizing:border-box; max-width:100%; width:100%; height:32px; margin-top:3px; padding:0 6px; border:1px solid #d6ad4e50; border-radius:5px; background:#201a12; color:#eadbb9; font:12px 'Microsoft YaHei',sans-serif; }
    .sgs-syn-filters select:disabled { opacity:.55; }
    .sgs-syn-search-row .sgs-syn-select { width:100px; flex-shrink:0; height:34px; margin:0; }
    .sgs-syn-quick-generals { display:flex; flex-wrap:wrap; align-items:center; gap:5px; color:#aa936d; font-size:11px; }
    .sgs-syn-chip { padding:4px 8px; color:#d9c49d; background:#d6ad4e0d; border:1px solid #d6ad4e30; border-radius:5px; cursor:pointer; font:12px 'Microsoft YaHei',sans-serif; }
    .sgs-syn-chip:hover, .sgs-syn-chip[aria-pressed=true] { border-color:#d6ad4e; color:#ffe2a1; }
    .sgs-syn-toolbar { display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:8px; margin:12px 0 8px; }
    .sgs-syn-toolbar h4 { margin:0; font-size:14px; color:#e4c78f; font-weight:500; }
    .sgs-syn-text-btn { flex-shrink:0; padding:5px 7px; color:#bca274; border:1px solid #d6ad4e30; background:transparent; border-radius:4px; cursor:pointer; font:12px 'Microsoft YaHei',sans-serif; }
    .sgs-syn-text-btn:hover { border-color:#d6ad4e99; color:#ffe2a1; }
    .sgs-syn-general-query { width:100%; }
    .sgs-syn-general-grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(72px,1fr)); gap:8px; }
    .sgs-syn-general-card { min-width:0; display:flex; flex-direction:column; border:1px solid #d6ad4e25; border-radius:6px; overflow:hidden; background:#ffffff04; }
    .sgs-syn-general-open { display:flex; flex-direction:column; gap:5px; align-items:center; min-width:0; padding:9px 3px 5px; color:#e4d0a5; font:12px 'Microsoft YaHei',sans-serif; background:transparent; border:0; cursor:pointer; overflow-wrap:anywhere; }
    .sgs-syn-general-avatar { position:relative; display:grid; place-items:center; width:48px; height:48px; border:1px solid #d6ad4e66; border-radius:5px; background:#3a2e1d; color:#d6b574; font:22px 'KaiTi',serif; overflow:hidden; }
    .sgs-syn-general-avatar img { position:absolute; inset:0; width:100%; height:100%; object-fit:cover; z-index:1; }
    .sgs-syn-pin { margin:0; padding:5px 0; border:0; border-top:1px solid #d6ad4e18; color:#9d8968; background:transparent; font:10px 'Microsoft YaHei',sans-serif; cursor:pointer; }
    .sgs-syn-pin[aria-pressed=true] { color:#eac87e; background:#d6ad4e0f; }
    .sgs-syn-more { width:100%; margin-top:12px; }
    .sgs-syn-muted { color:#9e8967; font-size:11px; }
    .sgs-syn-usage { margin-left:auto; color:#bda16b; white-space:nowrap; }
    .sgs-syn-general-link { border:0; padding:0; background:transparent; color:#d9bb7e; cursor:pointer; font:inherit; text-decoration:underline; text-underline-offset:3px; }
    .sgs-syn-history-remove { border:0; padding:5px; background:transparent; color:#b19a77; cursor:pointer; font:11px 'Microsoft YaHei',sans-serif; }
    .sgs-syn-phrase { overflow-wrap:anywhere; }
    #${FLOAT_ID} .jnd-opt { display:flex; gap:10px; align-items:center; }
    #${FLOAT_ID} .jnd-opt-tx { flex:1; }
    #${FLOAT_ID} .jnd-opt-name, #${FLOAT_ID} .jnd-opt-desc { display:block; }
    #${FLOAT_ID} .jnd-opt-desc { color:#9f8965; font-size:11px; }
    @media(max-width:400px) { .sgs-syn-pages button { font-size:12px; } .sgs-syn-phrase { padding:7px; gap:6px; } .sgs-syn-phrase-avatar { width:34px; height:34px; } }
  `;
}
