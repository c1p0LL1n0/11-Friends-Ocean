'use strict';
/* Stage 3 smoke: headless DOM/canvas stub loading the real game.js.
 * Parses friends[] data (11 friends, one per island, dock-derived
 * positions, portraits, dialogue keys, quest configs), then sails an
 * autopilot tour completing every fetch quest with exact pearl rewards
 * and per-friend HUD focus/hearts assertions. */
const fs = require('fs');
const vm = require('vm');
const assert = require('assert');

let boatPos = null; // {x,y,angle} updated by main ctx stub
function makeCtx(isMain) {
  const grad = { addColorStop() {} };
  let lastTranslate = null;
  const ctx = {
    calls: 0,
    arcs: [], texts: [], ellipseCount: 0, fillStyle: '',
    save() {}, restore() {}, beginPath() {}, closePath() {}, moveTo() {},
    lineTo() {}, quadraticCurveTo() {},
    arc(x, y, r) { this.arcs.push({ x, y, r, fill: this.fillStyle }); },
    ellipse() { this.ellipseCount++; },
    fill() {},
    stroke() {}, fillRect() {}, strokeRect() {}, clearRect() {},
    fillText(t) { this.texts.push(String(t)); },
    setLineDash() {},
    translate(x, y) { lastTranslate = { x, y }; },
    rotate(a) {
      if (isMain && lastTranslate && Math.abs(lastTranslate.x) > 40) {
        boatPos = { x: lastTranslate.x, y: lastTranslate.y, angle: a };
      }
    },
    scale() {}, setTransform() {},
    createLinearGradient() { return grad; },
    createRadialGradient() { return grad; },
    measureText(t) { return { width: String(t).length * 8 }; }
  };
  return ctx;
}

function makeClassList(el) {
  const set = new Set(el._initialClasses || []);
  return {
    add(c) { set.add(c); }, remove(c) { set.delete(c); },
    toggle(c, force) {
      if (force === undefined) { set.has(c) ? set.delete(c) : set.add(c); }
      else if (force) set.add(c); else set.delete(c);
    },
    contains(c) { return set.has(c); }
  };
}

function makeElement(tag, id) {
  const el = {
    tagName: (tag || 'div').toUpperCase(), id: id || '',
    children: [], textContent: '', className: '', _html: '',
    listeners: {}, attrs: {},
    style: { setProperty(k, v) { this[k] = v; } },
    classList: null,
    addEventListener(type, fn) { (this.listeners[type] = this.listeners[type] || []).push(fn); },
    setAttribute(k, v) { this.attrs[k] = v; },
    appendChild(c) { this.children.push(c); return c; },
    focus() { this._focused = true; },
    click() { (this.listeners.click || []).forEach(f => f({})); },
    querySelector(sel) {
      if (sel.includes('primary')) return this.children.find(c => c.className.includes('primary')) || null;
      return this.children[0] || null;
    }
  };
  Object.defineProperty(el, 'innerHTML', {
    get() { return el._html; },
    set(v) { el._html = v; if (v === '') el.children = []; }
  });
  el.classList = makeClassList(el);
  return el;
}

const byId = {};
function getEl(id) {
  if (!byId[id]) {
    const el = makeElement('div', id);
    if (id === 'dialogue' || id === 'overlay' || id === 'dialogue') el.classList.add('hidden');
    byId[id] = el;
  }
  return byId[id];
}
function makeCanvas(id, isMain) {
  const ctx = makeCtx(isMain);
  return {
    id, width: 1280, height: 800, style: {}, _ctx: ctx,
    getContext() { return ctx; },
    addEventListener() {}
  };
}
const canvases = { game: makeCanvas('game', true), minimap: makeCanvas('minimap', false), compass: makeCanvas('compass', false) };
// dialogue/overlay start hidden in real markup
getEl('dialogue').classList.add('hidden');
getEl('overlay').classList.add('hidden');

const winListeners = {};
let rafCb = null;
global.window = {
  innerWidth: 1280, innerHeight: 800, devicePixelRatio: 1,
  addEventListener(type, fn) { (winListeners[type] = winListeners[type] || []).push(fn); }
};
global.document = {
  getElementById(id) {
    if (canvases[id]) return canvases[id];
    return getEl(id);
  },
  createElement(tag) { return makeElement(tag); },
  querySelectorAll() { return []; }
};
global.requestAnimationFrame = cb => { rafCb = cb; };

const gamePath = process.argv[2] || require('path').join(__dirname, '..', 'game.js');
// Seed a save with Lumen done so Coralie (array index 3, fetch) is unlocked
// under the Stage 5 unlock order without driving her deliver quest here.
const seededSave = JSON.stringify({ version: 1, pearls: 0, winShown: false, visited: [], friends: [{ id: 'lumen', state: 'done', hearts: 1, loaded: false, delivered: true }] });
global.localStorage = { getItem: () => seededSave, setItem: () => {}, removeItem: () => {} };
global.window.localStorage = global.localStorage;
vm.runInThisContext(fs.readFileSync(gamePath, 'utf8'), { filename: 'game.js' });

let ts = 0;
function stepFrames(n) {
  for (let i = 0; i < n; i++) {
    ts += 16.7;
    const cb = rafCb; rafCb = null;
    assert(cb, 'no RAF callback scheduled');
    cb(ts);
  }
}
function key(code, down) {
  const type = down ? 'keydown' : 'keyup';
  (winListeners[type] || []).forEach(f => f({ code, preventDefault() {} }));
}
const held = new Set();
function setHeld(code, down) {
  if (down && !held.has(code)) { held.add(code); key(code, true); }
  if (!down && held.has(code)) { held.delete(code); key(code, false); }
}
function releaseAll() { [...held].forEach(c => setHeld(c, false)); }

function dialogueOpen() { return !getEl('dialogue').classList.contains('hidden'); }
function primaryButton() { return getEl('dialogueButtons').children.find(b => b.className.includes('primary')); }

function angleDiff(a, b) {
  let d = b - a;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  return d;
}
function sailTo(tx, ty, stopWhen, maxFrames, label) {
  for (let i = 0; i < maxFrames; i++) {
    if (stopWhen()) { releaseAll(); return true; }
    if (dialogueOpen()) {
      const closeBtn = getEl('dialogueButtons').children.find(b => b.textContent === 'Close');
      if (closeBtn) closeBtn.click(); // en-route friend dialogue: dismiss like a player
    }
    assert(boatPos, 'boat position unknown');
    const desired = Math.atan2(ty - boatPos.y, tx - boatPos.x);
    const diff = angleDiff(boatPos.angle, desired);
    const dist = Math.hypot(tx - boatPos.x, ty - boatPos.y);
    setHeld('KeyW', dist > 25);
    setHeld('KeyA', diff < -0.07);
    setHeld('KeyD', diff > 0.07);
    stepFrames(1);
  }
  releaseAll();
  throw new Error('sailTo timeout: ' + label + ' boat at ' + JSON.stringify(boatPos));
}
const distTo = (x, y) => Math.hypot(x - boatPos.x, y - boatPos.y);

// --- Parse islands[] from the loaded game.js source ---
const src = fs.readFileSync(gamePath, 'utf8');
const parsed = [];
for (const m of src.matchAll(/\{ id: '([^']+)', name: (?:'([^']+)'|"([^"]+)"), x: (\d+), y: (\d+), rx: (\d+), ry: (\d+), dockDir: \{ x: (-?[\d.]+), y: (-?[\d.]+) \}, landmark: '([^']+)', palms: \[([\s\S]*?)\] \}/g)) {
  parsed.push({ id: m[1], name: m[2] || m[3], x: +m[4], y: +m[5], rx: +m[6], ry: +m[7], dockDir: { x: +m[8], y: +m[9] }, landmark: m[10], palms: m[11] });
}
assert.strictEqual(parsed.length, 11, 'islands count = 11, parsed ' + parsed.length);
assert.strictEqual(new Set(parsed.map(i => i.id)).size, 11, 'island ids unique');
// Existing 3 islands unchanged vs frozen Stage 1 baseline.
const frozen = [
  ['mira-isle', "Mira's Isle", 700, 700, 215, 150, 'cottage'],
  ['palm-rest', 'Palm Rest', 1950, 500, 245, 165, 'rocks'],
  ['rocky-cay', 'Rocky Cay', 2120, 1420, 205, 175, 'lighthouse']
];
frozen.forEach(([id, name, x, y, rx, ry, lm], i) => {
  const isl = parsed[i];
  assert.deepStrictEqual([isl.id, isl.name, isl.x, isl.y, isl.rx, isl.ry, isl.landmark], [id, name, x, y, rx, ry, lm], 'frozen island ' + id);
});
// Bounds, pairwise spacing, quest items clear of every isle.
for (const isl of parsed) {
  assert.ok(isl.rx >= 205 && isl.rx <= 245 && isl.ry >= 150 && isl.ry <= 175, 'size in existing range ' + isl.id + ' ' + isl.rx + 'x' + isl.ry);
  assert.ok(isl.x - isl.rx * 1.25 >= 40 && isl.y - isl.ry * 1.25 >= 40 && isl.x + isl.rx * 1.25 <= 2600 - 40 && isl.y + isl.ry * 1.25 <= 1900 - 40, 'bounds ' + isl.id);
  assert.ok(isl.palms.trim().length > 0, 'palms present ' + isl.id);
}
for (let i = 0; i < parsed.length; i++) for (let j = i + 1; j < parsed.length; j++) {
  const a = parsed[i], b = parsed[j];
  const dx = (b.x - a.x) / (a.rx + b.rx), dy = (b.y - a.y) / (a.ry + b.ry);
  assert.ok(dx * dx + dy * dy >= 1.15, 'spacing ' + a.id + ' vs ' + b.id + ' = ' + (dx * dx + dy * dy).toFixed(2));
}
for (const [qx, qy] of [[375, 535], [1005, 520], [1010, 1010]]) { // Stage 7.5 relocated P1/P2
  for (const isl of parsed) {
    const v = ((qx - isl.x) / isl.rx) ** 2 + ((qy - isl.y) / isl.ry) ** 2;
    assert.ok(v >= 1.2, 'quest item clear of ' + isl.id + ' v=' + v.toFixed(2));
  }
}

// --- Parse friends[] data from the same source ---
const friendRe = /\{\s*id: '([a-z-]+)',\s*name: '([^']+)',\s*islandId: '([a-z-]+)',\s*(?:personality: '(?:[^'\\]|\\')*',\s*)?dockOffset: \{ dx: (-?\d+), dy: (-?\d+) \}/g;
const friendsParsed = [];
for (const m of src.matchAll(friendRe)) {
  friendsParsed.push({ id: m[1], name: m[2], islandId: m[3], dx: +m[4], dy: +m[5] });
}
assert.strictEqual(friendsParsed.length, 11, 'friends count = 11, parsed ' + friendsParsed.length);
const questRe = /type: '([a-z]+)',\s*itemName: '([^']+)',\s*itemSingular: '([^']+)',\s*(?:cargoName: '[^']+',\s*)?(?:npcName: \"[^\"]+\",\s*)?totalWord: '([^']+)',\s*rewardPearls: (\d+),[\s\S]*?items: \[([\s\S]*?)\]/g;
const questsParsed = [];
for (const m of src.matchAll(questRe)) {
  const items = [...m[6].matchAll(/\{ x: (\d+), y: (\d+), taken: false/g)].map(im => ({ x: +im[1], y: +im[2] }));
  questsParsed.push({ type: m[1], itemName: m[2], itemSingular: m[3], totalWord: m[4], rewardPearls: +m[5], items });
}
assert.strictEqual(questsParsed.length, 11, 'quest configs = 11, parsed ' + questsParsed.length);
friendsParsed.forEach((f, i) => {
  const isl = parsed.find(x => x.id === f.islandId);
  assert.ok(isl, 'home island resolves for ' + f.id);
  f.x = isl.x + f.dx; f.y = isl.y + f.dy;
  f.quest = questsParsed[i];
  if (f.quest.type === 'fetch') assert.ok(f.quest.items.length >= 2 && f.quest.items.length <= 3, 'fetch item count 2-3 for ' + f.id);
  for (const isl2 of parsed) {
    const v = ((f.x - isl2.x) / isl2.rx) ** 2 + ((f.y - isl2.y) / isl2.ry) ** 2;
    assert.ok(v >= 1.4, 'dock clear of ' + isl2.id + ' for ' + f.id + ' v=' + v.toFixed(2));
  }
  for (const it of f.quest.items) {
    assert.ok(it.x > 60 && it.y > 60 && it.x < 2540 && it.y < 1840, 'item in world for ' + f.id);
    for (const isl2 of parsed) {
      const v = ((it.x - isl2.x) / isl2.rx) ** 2 + ((it.y - isl2.y) / isl2.ry) ** 2;
      assert.ok(v >= 1.2, 'item clear of ' + isl2.id + ' for ' + f.id + ' v=' + v.toFixed(2));
    }
  }
});
assert.strictEqual(new Set(friendsParsed.map(f => f.islandId)).size, 11, 'one friend per island');
assert.strictEqual(new Set(friendsParsed.map(f => f.name)).size, 11, 'friend names unique');
const portraitsLoose = [...src.matchAll(/portrait: \{ skin: '([^']+)', hair: '([^']+)', shirt: '([^']+)'/g)];
assert.strictEqual(portraitsLoose.length, 11, 'portrait colours for all 11 friends (Mira frozen 3-field included), got ' + portraitsLoose.length);
const portraits = [...src.matchAll(/portrait: \{ skin: '([^']+)', hair: '([^']+)', shirt: '([^']+)', hairStyle: '([^']+)', accessory: '([^']+)'/g)];
assert.strictEqual(portraits.length, 10, 'full portrait params (hairStyle+accessory) on the 10 new friends, got ' + portraits.length);
assert.ok(new Set(portraitsLoose.map(m => m[3])).size >= 7, 'varied shirts');
// Accessory kinds used by new friends: <=4 non-none kinds from the drawFriend enum.
const ACC_ENUM = ['cap', 'scarf', 'glasses', 'earring'];
const accUsed = new Set(portraits.map(m => m[5]));
assert.ok([...accUsed].every(a => ACC_ENUM.includes(a)), 'accessory kinds within enum: ' + [...accUsed].join(','));
assert.strictEqual((src.match(/personality:/g) || []).length, 10, 'personality on the 10 new friends (Mira entry frozen)');
for (const qq of questsParsed) {
  assert.ok(qq.rewardPearls >= 7 && qq.rewardPearls <= 12, 'rewardPearls in 7-12: ' + qq.rewardPearls);
}
assert.ok(new Set(portraitsLoose.map(m => m[1])).size >= 4, 'varied skins');
for (const key of ['greeting', 'accepted', 'active', 'ready', 'finished', 'farewell']) {
  const n = (src.match(new RegExp('^        ' + key + ':', 'gm')) || []).length;
  assert.strictEqual(n, 11, 'dialogue lines.' + key + ' for all 11 friends, got ' + n);
}
console.log('PASS data: 11 friends (one per island, dock-derived, portraits, dialogue keys, quest items clear)');

const mainCtx = canvases.game._ctx;
const miniCtx = canvases.minimap._ctx;
function resetRecords() { mainCtx.arcs = []; mainCtx.texts = []; miniCtx.arcs = []; miniCtx.ellipseCount = 0; }

resetRecords();
stepFrames(1);
const friendDots = miniCtx.arcs.filter(a => a.fill === '#ffb703' && a.r === 4);
assert.strictEqual(friendDots.length, 11, 'minimap friend markers = 11, got ' + friendDots.length);
assert.strictEqual(getEl('friendLabel').textContent, 'Mira', 'initial focused HUD Mira');
console.log('PASS runtime: 11 minimap friend markers, initial HUD regression OK');

function sailToSafe(tx, ty, stopWhen, label) {
  try {
    sailTo(tx, ty, stopWhen, 60 * 90, label);
  } catch (e) {
    // Detour via an offset midpoint (shore-slide can stall on a head-on isle).
    const mx = Math.round((boatPos.x + tx) / 2 + 260), my = Math.round((boatPos.y + ty) / 2 - 220);
    sailTo(mx, my, () => false, 60 * 45, label + ' detour');
    sailTo(tx, ty, stopWhen, 60 * 90, label + ' retry');
  }
}
function openFriendDialogue(f) {
  for (let attempt = 0; attempt < 8; attempt++) {
    if (dialogueOpen() && getEl('dialogueName').textContent === f.name) return;
    // Stage 7.5: only current target / active-ready owners auto-open.
    // Locked and done friends open via explicit Talk/E within 190px.
    sailToSafe(f.x, f.y, () => dialogueOpen() || distTo(f.x, f.y) < 35, 'sail to ' + f.name + ' dock');
    if (!dialogueOpen() && distTo(f.x, f.y) < 190) {
      releaseAll(); key('KeyE', true); key('KeyE', false); stepFrames(3);
    }
    if (dialogueOpen() && getEl('dialogueName').textContent !== f.name) {
      getEl('dialogueButtons').children.find(b => b.textContent === 'Close').click();
    }
  }
  assert.fail('dialogue with ' + f.name + ' never opened');
}
function closeDialogueUI() {
  if (!dialogueOpen()) return;
  const c = getEl('dialogueButtons').children.find(b => b.textContent === 'Close');
  if (c) c.click();
}

// Array-order tour: fetch friends completed in unlock order (Lumen seeded
// done above unlocks Coralie); non-fetch friends startability-checked.
let totalReward = 0;
for (const f of friendsParsed.filter(x => x.quest.type === 'fetch')) {
  const q = f.quest;
  openFriendDialogue(f);
  assert.strictEqual(getEl('friendLabel').textContent, f.name, 'HUD label focuses ' + f.name + ' on open');
  assert.strictEqual(getEl('friendHeartsText').textContent, f.name + ' hearts: 0 of 3', 'sr hearts focus ' + f.name);
  assert.ok(getEl('dialogueText').textContent.includes(q.itemName), 'greeting mentions items for ' + f.name);
  assert.strictEqual(getEl('dialoguePortrait').style['--portrait-skin'] !== undefined, true, 'portrait vars set for ' + f.name);
  primaryButton().click(); // Accept
  assert.strictEqual(getEl('questText').textContent,
    'Quest: collect ' + q.itemName + ' 0/' + q.items.length + ' — follow the violet markers.',
    'active HUD for ' + f.name);
  closeDialogueUI();
  for (let k = 0; k < q.items.length; k++) {
    const it = q.items[k];
    sailToSafe(it.x, it.y, () => distTo(it.x, it.y) < 36, 'collect ' + f.name + ' item ' + (k + 1));
    stepFrames(3);
    assert.ok(mainCtx.texts.includes(q.itemSingular + ' ' + (k + 1) + '/' + q.items.length),
      'floater progress ' + q.itemSingular + ' ' + (k + 1) + '/' + q.items.length);
  }
  openFriendDialogue(f);
  assert.strictEqual(getEl('questText').textContent, 'Quest complete soon: return to ' + f.name + ' at the dock.', 'ready HUD ' + f.name);
  assert.strictEqual(primaryButton().textContent, 'Finish quest (+' + q.rewardPearls + ' pearls)', 'finish label ' + f.name);
  const pearlsBefore = Number(getEl('pearlCount').textContent);
  const finishBtn = primaryButton();
  finishBtn.click(); finishBtn.click(); // double-click guard
  assert.strictEqual(Number(getEl('pearlCount').textContent) - pearlsBefore, q.rewardPearls, 'exact reward for ' + f.name);
  totalReward += q.rewardPearls;
  assert.strictEqual(getEl('friendHeartsText').textContent, f.name + ' hearts: 1 of 3', 'hearts after finish ' + f.name);
  assert.ok(getEl('dialogueText').textContent.length > 20, 'finished line shown for ' + f.name + ': ' + getEl('dialogueText').textContent);
  closeDialogueUI();
  console.log('PASS quest: ' + f.id + ' (' + f.name + ') complete +' + q.rewardPearls + ' pearls, hearts 1/3');
}
for (const f of friendsParsed.filter(x => x.quest.type !== 'fetch')) {
  openFriendDialogue(f);
  assert.strictEqual(getEl('friendLabel').textContent, f.name, 'HUD label focuses ' + f.name + ' on open');
  assert.ok(getEl('dialogueText').textContent.length > 20 && !getEl('dialogueText').textContent.includes('{'), 'non-fetch dialogue renders for ' + f.name);
  closeDialogueUI();
  console.log('PASS startable (non-fetch in Stage 4): ' + f.id + ' (' + f.quest.type + ')');
}
releaseAll();
console.log('ALL STAGE3 SMOKE CHECKS PASSED (fetch quests completed +' + totalReward + '; non-fetch friends startability-checked; full type drives in stage4-smoke)');
