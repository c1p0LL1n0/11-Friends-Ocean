'use strict';
/* Stage 5 smoke: headless DOM/canvas stub loading the real game.js.
 * Day-tint phases, gust compass swings, unlock-order tour (array order,
 * all quest types via stage4 flows), win banner, and localStorage save
 * round-trip + corrupt-reset child phases (STAGE5_PHASE=load|corrupt). */
const fs = require('fs');
const vm = require('vm');
const assert = require('assert');

let boatPos = null; // {x,y,angle} updated by main ctx stub
function makeCtx(isMain) {
  const grad = { addColorStop() {} };
  let lastTranslate = null;
  const ctx = {
    calls: 0,
    arcs: [], texts: [], rects: [], rotates: [], ellipseCount: 0, fillStyle: '',
    save() {}, restore() {}, beginPath() {}, closePath() {}, moveTo() {},
    lineTo() {}, quadraticCurveTo() {},
    arc(x, y, r) { this.arcs.push({ x, y, r, fill: this.fillStyle }); },
    ellipse() { this.ellipseCount++; },
    fill() {},
    stroke() {}, fillRect(x, y, w, h) { this.rects.push({ x, y, w, h, fill: this.fillStyle }); }, strokeRect() {}, clearRect() {},
    fillText(t) { this.texts.push(String(t)); },
    setLineDash() {},
    translate(x, y) { lastTranslate = { x, y }; },
    rotate(a) {
      this.rotates.push(a);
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

const STAGE5_PHASE = process.env.STAGE5_PHASE || 'main';
const CAPACITY_SEED = JSON.stringify({ version: 1, pearls: 0, winShown: false, visited: [], friends: [
  { id: 'mira', state: 'done', hearts: 1 },
  { id: 'pell', state: 'done', hearts: 1 },
  { id: 'lumen', state: 'active', hearts: 0, loaded: true, delivered: false },
  { id: 'coralie', state: 'done', hearts: 1 },
  { id: 'tamsin', state: 'active', hearts: 0, loaded: true, delivered: false }
] });
const seededRaw = STAGE5_PHASE === 'load' ? require('fs').readFileSync(process.env.STAGE5_SAVE, 'utf8')
  : STAGE5_PHASE === 'corrupt' ? '{corrupt json!!'
  : STAGE5_PHASE === 'capacity' ? CAPACITY_SEED : null;
const storeMem = new Map(seededRaw !== null ? [['eleven-friends-ocean.save.v1', seededRaw]] : []);
global.localStorage = {
  getItem: k => (storeMem.has(k) ? storeMem.get(k) : null),
  setItem: (k, v) => { storeMem.set(k, String(v)); },
  removeItem: k => { storeMem.delete(k); }
};
global.window.localStorage = global.localStorage;
getEl('winBanner').classList.add('hidden');
getEl('cargoRow').classList.add('hidden');
getEl('timerRow').classList.add('hidden');
const gamePath = process.argv[2] || require('path').join(__dirname, '..', 'game.js');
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


function sailToSafe(tx, ty, stopWhen, label) {
  try {
    sailTo(tx, ty, stopWhen, 60 * 90, label);
  } catch (e) {
    // Settle first: kill momentum (a wedged spin against a shore otherwise persists).
    releaseAll();
    stepFrames(90);
    // Detour to the nearest verified open-water hub (grid points with
    // normalized clearance >= 3.2 from every isle), then settle there.
    let hub = null, hd = Infinity;
    for (let hx = 300; hx <= 2300; hx += 400) for (let hy = 300; hy <= 1700; hy += 350) {
      let ok = true;
      for (const isl of parsed) {
        const v = ((hx - isl.x) / isl.rx) ** 2 + ((hy - isl.y) / isl.ry) ** 2;
        if (v < 3.2) { ok = false; break; }
      }
      if (!ok) continue;
      const d = Math.hypot(hx - boatPos.x, hy - boatPos.y);
      if (d < hd) { hd = d; hub = { x: hx, y: hy }; }
    }
    assert.ok(hub, 'open-water hub exists');
    sailTo(hub.x, hub.y, () => distTo(hub.x, hub.y) < 60, 60 * 45, label + ' detour');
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

// --- Parse friends[] blocks from the same source ---
const blocks = src.split("\n    {\n      id: '").slice(1);
assert.strictEqual(blocks.length, 11, 'friend blocks = 11, got ' + blocks.length);
const friendsParsed = blocks.map((b, idx) => {
  const grab = (re, what) => { const m = b.match(re); assert.ok(m, 'friend block ' + idx + ' missing ' + what); return m; };
  const coordsIn = section => {
    const start = b.indexOf(section);
    assert.ok(start >= 0, 'section ' + section + ' in block ' + idx);
    const end = b.indexOf(']', start);
    return [...b.slice(start, end).matchAll(/\{ x: (\d+), y: (\d+)/g)].map(m => ({ x: +m[1], y: +m[2] }));
  };
  const f = {
    id: grab(/^([a-z-]+)'/, 'id')[1],
    name: grab(/name: '([^']+)'/, 'name')[1],
    islandId: grab(/islandId: '([a-z-]+)'/, 'islandId')[1],
    dx: +grab(/dockOffset: \{ dx: (-?\d+), dy: (-?\d+) \}/, 'dockOffset')[1],
    dy: +grab(/dockOffset: \{ dx: (-?\d+), dy: (-?\d+) \}/, 'dockOffset')[2],
    type: grab(/type: '([a-z]+)'/, 'type')[1],
    itemName: grab(/itemName: '([^']+)'/, 'itemName')[1],
    itemSingular: grab(/itemSingular: '([^']+)'/, 'itemSingular')[1],
    rewardPearls: +grab(/rewardPearls: (\d+)/, 'rewardPearls')[1],
    destIslandId: (b.match(/destIslandId: '([a-z-]+)'/) || [])[1] || null,
    cargoName: (b.match(/cargoName: '([^']+)'/) || [])[1] || null,
    rings: b.includes('rings: [') ? coordsIn('rings: [') : [],
    waypoints: b.includes('waypoints: [') ? coordsIn('waypoints: [') : [],
    items: coordsIn('items: [')
  };
  const isl = parsed.find(x => x.id === f.islandId);
  assert.ok(isl, 'home island resolves for ' + f.id);
  f.x = isl.x + f.dx; f.y = isl.y + f.dy;
  return f;
});
const friendById = {}; friendsParsed.forEach(f => friendById[f.id] = f);
const dist = {};
friendsParsed.forEach(f => { dist[f.type] = (dist[f.type] || 0) + 1; });
assert.deepStrictEqual(dist, { fetch: 3, deliver: 3, race: 2, explore: 2, escort: 1 }, 'type distribution ' + JSON.stringify(dist));
assert.strictEqual(friendById.mira.type, 'fetch');
assert.deepStrictEqual(friendById.mira.items.map(i => [i.x, i.y]), [[375, 535], [1005, 520], [1010, 1010]], 'Mira items (Stage 7.5 relocated P1/P2, P3 frozen)');
assert.strictEqual(friendById.mira.rewardPearls, 10, 'Mira reward frozen');
assert.strictEqual(new Set(friendsParsed.map(f => f.islandId)).size, 11, 'one friend per island');
for (const f of friendsParsed) {
  assert.ok(f.rewardPearls >= 7 && f.rewardPearls <= 12, 'reward 7-12 for ' + f.id + ': ' + f.rewardPearls);
  const pts = [...f.items, ...f.rings, ...f.waypoints];
  if (f.destIslandId) {
    const destFriend = friendsParsed.find(x => x.islandId === f.destIslandId);
    pts.push({ x: destFriend.x, y: destFriend.y });
  }
  for (const pt of pts) {
    assert.ok(pt.x > 50 && pt.y > 50 && pt.x < 2550 && pt.y < 1850, 'point in world for ' + f.id);
    for (const isl of parsed) {
      const v = ((pt.x - isl.x) / isl.rx) ** 2 + ((pt.y - isl.y) / isl.ry) ** 2;
      assert.ok(v >= 1.25, 'point clear of ' + isl.id + ' for ' + f.id + ' v=' + v.toFixed(2) + ' at ' + pt.x + ',' + pt.y);
    }
  }
}
console.log('PASS data: distribution fetch3/deliver3/race2/explore2/escort1, Mira frozen, rewards 7-12, geometry clear');

const mainCtx = canvases.game._ctx;
const miniCtx = canvases.minimap._ctx;
function resetRecords() { mainCtx.arcs = []; mainCtx.texts = []; mainCtx.rects = []; mainCtx.rotates = []; miniCtx.arcs = []; miniCtx.ellipseCount = 0; }
const compassCtx = canvases.compass._ctx;
const cargoEl = () => getEl('cargoRow');
const timerEl = () => getEl('timerRow');
const cargoVisible = () => !cargoEl().classList.contains('hidden');
const timerVisible = () => !timerEl().classList.contains('hidden');
function restartRecords() { mainCtx.texts = []; }

function acceptFriend(f, tokenRe) {
  openFriendDialogue(f);
  assert.strictEqual(getEl('friendLabel').textContent, f.name, 'HUD focus ' + f.name + ' on open');
  assert.strictEqual(getEl('friendHeartsText').textContent, f.name + ' hearts: 0 of 3', 'sr hearts ' + f.name);
  assert.ok(tokenRe.test(getEl('dialogueText').textContent), 'greeting token for ' + f.name + ': ' + getEl('dialogueText').textContent.slice(0, 60));
  primaryButton().click();
  restartRecords();
}
function finishAtGiver(f) {
  openFriendDialogue(f);
  assert.strictEqual(getEl('questText').textContent, 'Quest complete soon: return to ' + f.name + ' at the dock.', 'ready HUD ' + f.name);
  assert.strictEqual(primaryButton().textContent, 'Finish quest (+' + f.rewardPearls + ' pearls)', 'finish label ' + f.name);
  const before = Number(getEl('pearlCount').textContent);
  const btn = primaryButton();
  btn.click(); btn.click();
  assert.strictEqual(Number(getEl('pearlCount').textContent) - before, f.rewardPearls, 'exact reward ' + f.name);
  assert.strictEqual(getEl('friendHeartsText').textContent, f.name + ' hearts: 1 of 3', 'hearts after finish ' + f.name);
  closeDialogueUI();
  console.log('PASS finish: ' + f.id + ' +' + f.rewardPearls + ' pearls hearts 1/3');
}
function completeFetch(f) {
  acceptFriend(f, new RegExp(f.itemName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  assert.strictEqual(getEl('questText').textContent,
    'Quest: collect ' + f.itemName + ' 0/' + f.items.length + ' — follow the violet markers.', 'active fetch HUD ' + f.id);
  closeDialogueUI();
  for (let k = 0; k < f.items.length; k++) {
    const it = f.items[k];
    sailToSafe(it.x, it.y, () => distTo(it.x, it.y) < 36, 'collect ' + f.id + ' item ' + (k + 1));
    stepFrames(3);
    assert.ok(mainCtx.texts.includes(f.itemSingular + ' ' + (k + 1) + '/' + f.items.length), 'floater ' + f.id + ' ' + (k + 1));
  }
  finishAtGiver(f);
}
function sailToPoint(f, pt, label, stopDist = 70) {
  sailToSafe(pt.x, pt.y, () => distTo(pt.x, pt.y) < stopDist, label);
  stepFrames(3);
}

resetRecords();
stepFrames(1);
const friendDots = miniCtx.arcs.filter(a => a.fill === '#ffb703' && a.r === 4);
assert.strictEqual(friendDots.length, 11, 'minimap friend markers = 11, got ' + friendDots.length);
if (STAGE5_PHASE !== 'capacity') assert.strictEqual(getEl('friendLabel').textContent, 'Mira', 'initial focused HUD Mira');
console.log('PASS runtime: 11 minimap friend markers, initial HUD regression OK');

if (STAGE5_PHASE === 'load') {
  const saved = JSON.parse(fs.readFileSync(process.env.STAGE5_SAVE, 'utf8'));
  assert.strictEqual(getEl('friendHeartsText').textContent, 'Mira hearts: 1 of 3', 'loaded hearts persisted');
  assert.strictEqual(Number(getEl('pearlCount').textContent), saved.pearls, 'loaded pearls match save');
  assert.ok(saved.pearls >= 114, 'saved pearls >=114: ' + saved.pearls);
  assert.strictEqual(getEl('winBanner').classList.contains('hidden'), true, 'win banner not reshown after load (winShown persisted)');
  resetRecords(); stepFrames(1);
  const charted = miniCtx.arcs.filter(a => a.fill === '#ffd166' && a.r === 3).length;
  assert.ok(charted >= 3, 'visited charted markers persisted: ' + charted);
  console.log('LOAD PHASE PASS pearls=' + saved.pearls + ' charted=' + charted);
  process.exit(0);
}
if (STAGE5_PHASE === 'capacity') {
  // Crafted save: Lumen + Tamsin both loaded (2/2). Opening Lumen (active)
  // shows the full hold; delivering Lumen frees exactly one slot (Tamsin
  // still aboard at 1/2); finishing Lumen awards exactly once.
  sailToSafe(1500, 700, () => distTo(1500, 700) < 70, 'capacity north detour'); // avoid Wren dock dest radius en route
  stepFrames(3);
  openFriendDialogue(friendById.lumen);
  assert.ok(cargoVisible() && cargoEl().textContent.includes('(2/2'), 'capacity save: cargo 2/2 on Lumen open: ' + cargoEl().textContent);
  closeDialogueUI();
  sailToPoint(friendById.lumen, friendById.marisol, 'capacity: deliver Lamp Oil');
  assert.ok(mainCtx.texts.includes('Delivered: Lamp Oil'), 'capacity: Lumen delivered');
  sailToSafe(900, 900, () => distTo(900, 900) < 70, 'capacity west detour'); // avoid Wren dest radius en route to Tamsin
  stepFrames(3);
  openFriendDialogue(friendById.tamsin);
  assert.ok(cargoVisible() && cargoEl().textContent.includes('(1/2'), 'capacity: slot freed, Tamsin aboard 1/2: ' + cargoEl().textContent);
  closeDialogueUI();
  finishAtGiver(friendById.lumen);
  console.log('CAPACITY PHASE PASS cargo persistence + slot free across reload');
  process.exit(0);
}
if (STAGE5_PHASE === 'corrupt') {
  assert.strictEqual(getEl('friendHeartsText').textContent, 'Mira hearts: 0 of 3', 'corrupt save resets hearts');
  assert.strictEqual(getEl('pearlCount').textContent, '0', 'corrupt save resets pearls');
  stepFrames(120);
  console.log('CORRUPT PHASE PASS defaults restored, no crash');
  process.exit(0);
}

// ---- Array-order tour (unlock order = friends[] order) ----
function completeDeliver(f) {
  acceptFriend(f, new RegExp(f.cargoName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  assert.ok(cargoVisible() && cargoEl().textContent.includes(f.cargoName), 'cargo loaded HUD for ' + f.id + ': ' + cargoEl().textContent);
  assert.ok(getEl('questText').textContent.includes('deliver ' + f.cargoName + ' to '), 'deliver HUD line ' + f.id);
  closeDialogueUI();
  const destFriend = friendsParsed.find(x => x.islandId === f.destIslandId);
  restartRecords();
  sailToPoint(f, friendById.mira, 'wrong dock visit (Mira) with ' + f.cargoName);
  assert.ok(!mainCtx.texts.includes('Delivered: ' + f.cargoName), 'wrong dock does not deliver ' + f.id);
  sailToPoint(f, destFriend, 'deliver ' + f.cargoName + ' for ' + f.id);
  assert.ok(mainCtx.texts.includes('Delivered: ' + f.cargoName), 'delivered floater ' + f.id);
  finishAtGiver(f);
}
function completeRace(f, withExpiry) {
  acceptFriend(f, /rings/);
  assert.ok(timerVisible() && /Race time:/.test(timerEl().textContent), 'timer visible after accept: ' + timerEl().textContent);
  assert.ok(getEl('questText').textContent.includes('race rings 0/' + f.rings.length), 'race HUD 0/' + f.rings.length);
  closeDialogueUI();
  if (withExpiry) {
    const t0 = parseFloat((timerEl().textContent.match(/([\d.]+)s/) || [])[1]);
    stepFrames(180);
    const t1 = parseFloat((timerEl().textContent.match(/([\d.]+)s/) || [])[1]);
    assert.ok(t1 > t0 + 1, 'timer counts while sailing (' + t0 + ' -> ' + t1 + ')');
    restartRecords();
    sailToPoint(f, f.rings[1], 'out-of-order ring 2 first', 38);
    assert.ok(!mainCtx.texts.includes('Ring 1/' + f.rings.length), 'out-of-order ring does not advance');
    restartRecords();
    stepFrames(60 * 95);
    assert.ok(mainCtx.texts.includes('Time! Race restarted'), 'expiry restart floater');
    assert.ok(timerVisible(), 'timer still showing after restart');
  }
  restartRecords();
  for (let k = 0; k < f.rings.length; k++) {
    sailToPoint(f, f.rings[k], f.id + ' ring ' + (k + 1), 38);
    assert.ok(mainCtx.texts.includes('Ring ' + (k + 1) + '/' + f.rings.length), f.id + ' ring floater ' + (k + 1));
  }
  finishAtGiver(f);
}
function completeExplore(f, preAccept) {
  if (preAccept) {
    restartRecords();
    sailToPoint(f, f.waypoints[0], 'pre-accept waypoint visit ' + f.id);
    assert.ok(!mainCtx.texts.includes('Waypoint 1/3'), 'pre-accept visit counts nothing');
  }
  acceptFriend(f, /chart|marked spots/);
  assert.ok(getEl('questText').textContent.includes('chart waypoints 0/3'), 'explore HUD 0/3 ' + f.id);
  closeDialogueUI();
  restartRecords();
  const order = f.id === 'marisol' ? [2, 0, 1] : [0, 1, 2];
  let n = 0;
  for (const wi of order) {
    sailToPoint(f, f.waypoints[wi], f.id + ' waypoint ' + wi);
    n++;
    assert.ok(mainCtx.texts.includes('Waypoint ' + n + '/3'), f.id + ' progress ' + n + '/3');
  }
  finishAtGiver(f);
}
function completeEscort(f) {
  acceptFriend(f, /skiff/);
  assert.ok(getEl('questText').textContent.includes("escort Sedge's skiff to Lagoon Isle"), 'escort HUD line');
  closeDialogueUI();
  restartRecords();
  stepFrames(2);
  const npcArcOf = () => miniCtx.arcs.find(a => a.fill === '#7bf1a8' && a.r === 3);
  assert.ok(npcArcOf(), 'NPC minimap marker present after Accept');
  assert.ok(miniCtx.arcs.some(a => a.fill === '#7bf1a8' && a.r === 3.5), 'target minimap marker present');
  resetRecords(); stepFrames(1);
  const npcBefore = { ...npcArcOf() };
  key('KeyP', true); key('KeyP', false);
  stepFrames(120);
  resetRecords(); stepFrames(1);
  const npcPaused = npcArcOf();
  assert.ok(Math.abs(npcPaused.x - npcBefore.x) < 0.01 && Math.abs(npcPaused.y - npcBefore.y) < 0.01, 'NPC frozen while paused');
  key('KeyP', true); key('KeyP', false);
  console.log('PASS escort: spawn markers + pause freeze');
  const target = friendsParsed.find(x => x.islandId === f.destIslandId);
  restartRecords();
  resetRecords(); stepFrames(1);
  const npcSpawn = { ...npcArcOf() };
  sailToSafe(1850, 1250, () => distTo(1850, 1250) < 70, 'escort mid-leg waypoint');
  stepFrames(30);
  resetRecords(); stepFrames(1);
  const npcMid = npcArcOf();
  assert.ok(npcMid && Math.hypot(npcMid.x - npcSpawn.x, npcMid.y - npcSpawn.y) > 20, 'NPC progressed by mid-leg');
  sailToSafe(target.x, target.y, () => distTo(target.x, target.y) < 65, 'escort leg to Lagoon');
  stepFrames(30);
  let arrived = mainCtx.texts.includes('Escort arrived!');
  for (let w = 0; w < 60 * 40 && !arrived; w += 30) {
    stepFrames(30);
    if (mainCtx.texts.includes('Escort arrived!')) arrived = true;
  }
  assert.ok(arrived, 'escort arrival floater (both player and NPC at target)');
  resetRecords(); stepFrames(1);
  const npcEnd = npcArcOf();
  assert.ok(npcEnd && Math.hypot(npcEnd.x - npcMid.x, npcEnd.y - npcMid.y) > 20, 'NPC progressed to target');
  console.log('PASS escort: trail follow progress + both-at-target arrival');
  finishAtGiver(f);
  resetRecords(); stepFrames(1);
  assert.ok(!miniCtx.arcs.some(a => a.fill === '#7bf1a8'), 'NPC + target markers cleaned up after finish');
  console.log('PASS escort: NPC cleaned up after done');
}

// ---- Day tint phases (120s period) + gust compass swing ----
function currentTint() {
  mainCtx.rects = [];
  stepFrames(1);
  const rs = mainCtx.rects.filter(r => typeof r.fill === 'string' && r.fill.startsWith('rgba(') && r.w === 1280 && r.h === 800);
  assert.ok(rs.length >= 1, 'tint rect found');
  return rs[rs.length - 1].fill;
}
const tintAlpha = c => parseFloat(c.match(/([\d.]+)\)$/)[1]);
const dawnTint = currentTint();
stepFrames(45 * 60);
const dayTint = currentTint();
stepFrames(40 * 60);
const duskTint = currentTint();
assert.ok(tintAlpha(dawnTint) > 0.1, 'dawn alpha ' + dawnTint);
assert.ok(tintAlpha(dayTint) < 0.06, 'day alpha ' + dayTint);
assert.ok(tintAlpha(duskTint) > 0.15, 'dusk alpha ' + duskTint);
console.log('PASS day tint distinct dawn/day/dusk: ' + dawnTint + ' | ' + dayTint + ' | ' + duskTint);
function windRotate() { compassCtx.rotates = []; stepFrames(1); return compassCtx.rotates[compassCtx.rotates.length - 1]; }
stepFrames(60 * 15);
const calmW = windRotate();
stepFrames(180);
const gustW = windRotate();
let wd = Math.abs(gustW - calmW) % (Math.PI * 2); if (wd > Math.PI) wd = Math.PI * 2 - wd;
assert.ok(wd > 0.4, 'gust swings compass wind arrow calm=' + calmW.toFixed(2) + ' gust=' + gustW.toFixed(2));
console.log('PASS gusts swing compass wind arrow');
// ---- Locked: Pell refuses before Mira is done ----
openFriendDialogue(friendById.pell);
assert.strictEqual(getEl('dialogueName').textContent, 'Pell');
assert.strictEqual(primaryButton(), undefined, 'locked dialogue has no Accept primary');
assert.ok(getEl('dialogueText').textContent.includes('mending nets'), 'locked greeting templated: ' + getEl('dialogueText').textContent.slice(0, 50));
assert.strictEqual(getEl('friendLabel').textContent, 'Pell', 'HUD focus Pell on locked open');
closeDialogueUI();
console.log('PASS unlock: Pell locked before Mira done (templated locked greeting, no Accept)');

for (const f of friendsParsed) {
  if (f.type === 'fetch') completeFetch(f);
  else if (f.type === 'deliver') completeDeliver(f);
  else if (f.type === 'race') completeRace(f, f.id === 'wren');
  else if (f.type === 'explore') completeExplore(f, f.id === 'marisol');
  else if (f.type === 'escort') completeEscort(f);
}
releaseAll();
// ---- Win banner (all done) + save round-trip child phases ----
assert.strictEqual(getEl('winBanner').classList.contains('hidden'), false, 'win banner shown when all friends done');
getEl('winCloseBtn').click();
assert.strictEqual(getEl('winBanner').classList.contains('hidden'), true, 'win banner dismissible, free sail continues');
console.log('PASS win banner shown once + dismissible');
const saveRaw = storeMem.get('eleven-friends-ocean.save.v1');
assert.ok(saveRaw, 'save written during tour');
fs.writeFileSync('/tmp/opencode/stage5-save.json', saveRaw);
const { execFileSync } = require('child_process');
const outLoad = execFileSync(process.execPath, [__filename], { env: { ...process.env, STAGE5_PHASE: 'load', STAGE5_SAVE: '/tmp/opencode/stage5-save.json' }, encoding: 'utf8' });
assert.ok(outLoad.includes('LOAD PHASE PASS'), 'load phase output: ' + outLoad.slice(-200));
const outCorrupt = execFileSync(process.execPath, [__filename], { env: { ...process.env, STAGE5_PHASE: 'corrupt' }, encoding: 'utf8' });
assert.ok(outCorrupt.includes('CORRUPT PHASE PASS'), 'corrupt phase output: ' + outCorrupt.slice(-200));
const outCap = execFileSync(process.execPath, [__filename], { env: { ...process.env, STAGE5_PHASE: 'capacity' }, encoding: 'utf8' });
assert.ok(outCap.includes('CAPACITY PHASE PASS'), 'capacity phase output: ' + outCap.slice(-200));
console.log('PASS save round-trip load + corrupt reset + crafted capacity (child phases)');
console.log('ALL STAGE5 SMOKE CHECKS PASSED');
