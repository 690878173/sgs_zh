const PIPS_ID = 'sgs-syn-pips';

function ensureDotStyle() {
  if (document.getElementById(CSS_ID)) return;
}

function ensurePips(panel) {
  let pips = document.getElementById(PIPS_ID);
  if (pips && pips.parentElement === panel) return;
  if (pips) pips.remove();
  pips = document.createElement('div');
  pips.id = PIPS_ID;
  pips.setAttribute('aria-hidden', 'true');
  pips.innerHTML = '<i></i><i></i><i></i>';
  panel.appendChild(pips);
}

function dotTick() {
  const panel = document.getElementById('jnd-panel');
  if (!panel) return;
  ensureDotStyle();
  if (settings.jinnangDot) {
    if (!panel.classList.contains('jnd-mini-dot')) panel.classList.add('jnd-mini-dot');
    ensurePips(panel);
  } else {
    panel.classList.remove('jnd-mini-dot');
    const pips = document.getElementById(PIPS_ID);
    if (pips) pips.remove();
  }
}
