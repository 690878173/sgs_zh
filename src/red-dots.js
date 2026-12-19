const RED = /red[_\-.]?point|redpoint|red[_\-.]?dot|reddot|topredpoint|newfunc_redpoint|generalskincollectredpoint/i;
const NEW = /(?:newstylebasenew|newmodebtnnew|newmodesecondbtnnewtag|newmodeshuanneijianflg|nsskinnewflag|nsskinbagnewtag|generalskin[a-z]*new|generalwindownewflag|generalwindownewicon|newtag|newflag|newicon|newmark)\.(?:png|jpg|jpeg|webp)(?:\?|$)/i;
const EMPTY_URLS = [
  'https://web.sanguosha.com/10/pc/baseUI/EmptyImg.png',
  'baseUI/EmptyImg.png',
];
const SKIN_GENERAL_CONTEXT = /NewStyleUserInfoDisplay|NSSkin|NSGeneral|GeneralSkin|SkinCollect|GeneralWindow|NewStyleGeneral/i;

const redDot = {
  trans: null,
  installed: false,
  sweepScheduled: false,
  origTextures: new WeakMap(),
  origCmds: new WeakMap(),
};

function textureUrl(tex) {
  if (!tex) return '';
  return safe(() => String(tex.url || tex._url || (tex.source && (tex.source.src || tex.source.url)) || ''), '');
}

function badgeKind(value) {
  if (!value) return null;
  const url = typeof value === 'string' ? value : textureUrl(value);
  if (!url) return null;
  if (NEW.test(url)) return 'new';
  if (RED.test(url)) return 'red';
  return null;
}

function transparentTexture() {
  if (redDot.trans) return redDot.trans;
  const Laya = window.Laya;
  for (const url of EMPTY_URLS) {
    const tex = safe(() => Laya.loader && Laya.loader.getRes(url), null);
    if (tex) {
      redDot.trans = tex;
      return tex;
    }
  }
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 1;
    canvas.height = 1;
    redDot.trans = new Laya.Texture(canvas);
    return redDot.trans;
  } catch (_) {}
  return null;
}

function inSkinGeneralContext(node) {
  let cur = node;
  for (let i = 0; i < 14 && cur; i++) {
    if (SKIN_GENERAL_CONTEXT.test(classOf(cur))) return true;
    cur = safe(() => cur._parent, null) || safe(() => cur.parent, null);
  }
  return false;
}

function blankNode(node, kind) {
  const trans = redDot.trans;
  if (!trans) return false;
  if (kind === 'new' && inSkinGeneralContext(node)) return false;
  const tex = safe(() => node.texture, null);
  if (!tex || !badgeKind(tex)) return false;
  if (!redDot.origTextures.has(node)) redDot.origTextures.set(node, tex);
  safe(() => { node.texture = trans; });
  return true;
}

function restoreNode(node) {
  const tex = redDot.origTextures.get(node);
  if (!tex) return false;
  safe(() => { node.texture = tex; });
  redDot.origTextures.delete(node);
  return true;
}

function blankCmd(cmd, node) {
  const trans = redDot.trans;
  if (!trans || !cmd) return false;
  let changed = false;
  const kind = badgeKind(cmd.texture);
  if (kind && !(kind === 'new' && inSkinGeneralContext(node))) {
    if (!redDot.origCmds.has(cmd)) redDot.origCmds.set(cmd, cmd.texture);
    cmd.texture = trans;
    changed = true;
  }
  if (Array.isArray(cmd.textures)) {
    for (let i = 0; i < cmd.textures.length; i++) {
      const k = badgeKind(cmd.textures[i]);
      if (k && !(k === 'new' && inSkinGeneralContext(node))) {
        if (!cmd.__sgsSynTexOrig) cmd.__sgsSynTexOrig = cmd.textures.slice();
        cmd.textures[i] = trans;
        changed = true;
      }
    }
  }
  return changed;
}

function restoreCmd(cmd) {
  if (!cmd) return false;
  let changed = false;
  if (redDot.origCmds.has(cmd)) {
    cmd.texture = redDot.origCmds.get(cmd);
    redDot.origCmds.delete(cmd);
    changed = true;
  }
  if (cmd.__sgsSynTexOrig) {
    cmd.textures = cmd.__sgsSynTexOrig;
    delete cmd.__sgsSynTexOrig;
    changed = true;
  }
  return changed;
}

function redDotSweep() {
  const Laya = window.Laya;
  if (!Laya || !Laya.stage) return;
  if (!redDot.trans) redDot.trans = transparentTexture();
  if (!redDot.trans) return;
  eachNode(Laya.stage, node => {
    const tex = safe(() => node.texture, null);
    if (tex && badgeKind(tex)) {
      if (settings.redDotCleaner) blankNode(node, badgeKind(tex));
      else restoreNode(node);
    } else if (!settings.redDotCleaner && redDot.origTextures.has(node)) {
      restoreNode(node);
    }
    const cmds = safe(() => node.graphics && node.graphics._cmds, null);
    if (Array.isArray(cmds)) {
      for (const cmd of cmds) {
        if (settings.redDotCleaner) blankCmd(cmd, node);
        else restoreCmd(cmd);
      }
    }
  });
}

function scheduleRedDotSweep() {
  if (redDot.sweepScheduled) return;
  redDot.sweepScheduled = true;
  setTimeout(() => {
    redDot.sweepScheduled = false;
    if (settings.redDotCleaner) redDotSweep();
  }, 60);
}

function hookRedDot() {
  const Laya = window.Laya;
  if (!Laya || redDot.installed) return;
  const S = Laya.Sprite && Laya.Sprite.prototype;
  if (!S) return;
  for (const name of ['addChild', 'addChildAt', 'addChildren']) {
    const original = safe(() => S[name], null);
    if (typeof original !== 'function' || original.__sgsSynWrapped) continue;
    const wrapped = function () {
      const result = original.apply(this, arguments);
      scheduleRedDotSweep();
      return result;
    };
    wrapped.__sgsSynWrapped = true;
    S[name] = wrapped;
  }
  redDot.installed = true;
}

function redDotTick() {
  const Laya = window.Laya;
  if (!Laya || !Laya.stage) return;
  hookRedDot();
  if (!settings.redDotCleaner) return;
  if (!redDot.trans) redDot.trans = transparentTexture();
  if (redDot.trans) redDotSweep();
}
