'use strict';
/* Stage 4 smoke: headless DOM/canvas stub loading the real game.js.
 * Per-type drives: fetch x3, deliver x3 (cargo capacity sequence), race x2
 * (order guard, timer expiry/restart), explore x2 (pre-accept guard,
 * any-order), escort x1 (NPC trail follow, pause freeze, arrival, cleanup). */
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
for (const [qx, qy] of [[520, 430], [1180, 520], [1010, 1010]]) {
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
    sailToSafe(f.x, f.y, () => dialogueOpen(), 'sail to ' + f.name + ' dock');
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
assert.deepStrictEqual(friendById.mira.items.map(i => [i.x, i.y]), [[520, 430], [1180, 520], [1010, 1010]], 'Mira items frozen');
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
function resetRecords() { mainCtx.arcs = []; mainCtx.texts = []; miniCtx.arcs = []; miniCtx.ellipseCount = 0; }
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
assert.strictEqual(getEl('friendLabel').textContent, 'Mira', 'initial focused HUD Mira');
console.log('PASS runtime: 11 minimap friend markers, initial HUD regression OK');

// ---- FETCH x3 (Mira, Pell, Coralie retained) ----
completeFetch(friendById.mira);
completeFetch(friendById.pell);
completeFetch(friendById.coralie);

// ---- DELIVER capacity sequence: Lumen + Tamsin load (2/2), Rook blocked ----
acceptFriend(friendById.lumen, /Lamp Oil/);
assert.ok(cargoVisible() && cargoEl().textContent.includes('Lamp Oil') && cargoEl().textContent.includes('(1/2'), 'cargo 1/2 after Lumen accept: ' + cargoEl().textContent);
assert.ok(getEl('questText').textContent.includes('deliver Lamp Oil to Lagoon Isle'), 'deliver HUD line Lumen');
closeDialogueUI();
acceptFriend(friendById.tamsin, /Sea Biscuits/);
assert.ok(cargoVisible() && cargoEl().textContent.includes('(2/2'), 'cargo 2/2 after Tamsin accept: ' + cargoEl().textContent);
closeDialogueUI();
openFriendDialogue(friendById.rook);
primaryButton().click(); // try Accept with full hold
stepFrames(2);
assert.strictEqual(getEl('questText').textContent, "Sail to Rook's dock (gold marker) to meet your first friend.", 'Rook blocked: still notMet');
assert.ok(mainCtx.texts.includes('Cargo hold full (2/2)'), 'hold-full floater shown');
closeDialogueUI();
console.log('PASS deliver capacity: 2/2 loaded, third Accept blocked hold-full');
// Wrong-dock check for Lumen: sail to Coralie dock (wrong dest), cargo stays.
sailToPoint(friendById.lumen, friendById.coralie, 'wrong dock visit (Coralie) with Lamp Oil');
assert.ok(!mainCtx.texts.includes('Delivered: Lamp Oil'), 'wrong dock does not deliver');
// Deliver Tamsin first (short leg south to Windsong), finish at giver.
restartRecords();
sailToPoint(friendById.tamsin, friendById.wren, 'deliver Sea Biscuits to Windsong');
assert.ok(mainCtx.texts.includes('Delivered: Sea Biscuits'), 'Tamsin delivered floater');
finishAtGiver(friendById.tamsin);
// Rook accept now works (slot freed by Tamsin delivery; Lumen still aboard).
acceptFriend(friendById.rook, /Jade Teacup/);
assert.ok(cargoVisible() && cargoEl().textContent.includes('Jade Teacup') && cargoEl().textContent.includes('(2/2'), 'cargo 2/2 after Rook accept (Lumen+Rook): ' + cargoEl().textContent);
closeDialogueUI();
// Deliver Lumen to Lagoon (Marisol dock), then finish at giver.
restartRecords();
sailToPoint(friendById.lumen, friendById.marisol, 'deliver Lamp Oil to Lagoon');
assert.ok(mainCtx.texts.includes('Delivered: Lamp Oil'), 'Lumen delivered floater');
finishAtGiver(friendById.lumen);
// Deliver Rook to Northlight (Elio dock), finish at giver.
restartRecords();
sailToPoint(friendById.rook, friendById.elio, 'deliver Jade Teacup to Northlight');
assert.ok(mainCtx.texts.includes('Delivered: Jade Teacup'), 'Rook delivered floater');
finishAtGiver(friendById.rook);

// ---- RACE Wren: order guard, timer ticks, expiry restart, then complete ----
acceptFriend(friendById.wren, /rings/);
assert.ok(timerVisible() && /Race time:/.test(timerEl().textContent), 'timer visible after accept: ' + timerEl().textContent);
assert.ok(getEl('questText').textContent.includes('race rings 0/4'), 'race HUD 0/4');
closeDialogueUI();
const t0 = parseFloat((timerEl().textContent.match(/([\d.]+)s/) || [])[1]);
stepFrames(180);
const t1 = parseFloat((timerEl().textContent.match(/([\d.]+)s/) || [])[1]);
assert.ok(t1 > t0 + 1, 'timer counts while sailing (' + t0 + ' -> ' + t1 + ')');
restartRecords();
sailToPoint(friendById.wren, friendById.wren.rings[1], 'out-of-order ring 2 first', 38);
assert.ok(!mainCtx.texts.includes('Ring 1/4'), 'out-of-order ring does not advance');
// Expiry: idle-wait past limit (timer runs in update while active).
restartRecords();
stepFrames(60 * 95);
assert.ok(mainCtx.texts.includes('Time! Race restarted'), 'expiry restart floater');
assert.ok(timerVisible(), 'timer still showing after restart');
for (let k = 0; k < friendById.wren.rings.length; k++) {
  sailToPoint(friendById.wren, friendById.wren.rings[k], 'wren ring ' + (k + 1), 38);
  assert.ok(mainCtx.texts.includes('Ring ' + (k + 1) + '/4'), 'wren ring floater ' + (k + 1));
}
finishAtGiver(friendById.wren);
// ---- RACE Elio straightforward ----
acceptFriend(friendById.elio, /rings/);
assert.ok(timerVisible(), 'elio timer visible');
closeDialogueUI();
restartRecords();
for (let k = 0; k < friendById.elio.rings.length; k++) {
  sailToPoint(friendById.elio, friendById.elio.rings[k], 'elio ring ' + (k + 1), 38);
  assert.ok(mainCtx.texts.includes('Ring ' + (k + 1) + '/3'), 'elio ring floater ' + (k + 1));
}
finishAtGiver(friendById.elio);

// ---- EXPLORE Marisol: pre-accept guard + any-order visits ----
sailToPoint(friendById.marisol, friendById.marisol.waypoints[0], 'pre-accept waypoint visit');
assert.ok(!mainCtx.texts.includes('Waypoint 1/3'), 'pre-accept visit counts nothing');
acceptFriend(friendById.marisol, /chart/);
assert.ok(getEl('questText').textContent.includes('chart waypoints 0/3'), 'explore HUD 0/3 after accept');
closeDialogueUI();
restartRecords();
let expCount = 0;
for (const wi of [2, 0, 1]) {
  sailToPoint(friendById.marisol, friendById.marisol.waypoints[wi], 'marisol waypoint ' + wi);
  expCount++;
  assert.ok(mainCtx.texts.includes('Waypoint ' + expCount + '/3'), 'explore progress ' + expCount + '/3 any-order');
}
finishAtGiver(friendById.marisol);
// ---- EXPLORE Vera straightforward ----
sailToSafe(950, 1580, () => distTo(950, 1580) < 70, 'south channel waypoint'); // approach Vera from open water
stepFrames(3);
acceptFriend(friendById.vera, /chart|marked spots/);
closeDialogueUI();
restartRecords();
for (let k = 0; k < 3; k++) {
  sailToPoint(friendById.vera, friendById.vera.waypoints[k], 'vera waypoint ' + k);
  assert.ok(mainCtx.texts.includes('Waypoint ' + (k + 1) + '/3'), 'vera progress ' + (k + 1));
}
finishAtGiver(friendById.vera);

// ---- ESCORT Sedge -> Lagoon: spawn, pause freeze, trail, arrival, cleanup ----
acceptFriend(friendById.sedge, /skiff/);
assert.ok(getEl('questText').textContent.includes("escort Sedge's skiff to Lagoon Isle"), 'escort HUD line');
closeDialogueUI();
restartRecords();
stepFrames(2);
const npcArcOf = () => miniCtx.arcs.find(a => a.fill === '#7bf1a8' && a.r === 3);
assert.ok(npcArcOf(), 'NPC minimap marker present after Accept');
assert.ok(miniCtx.arcs.some(a => a.fill === '#7bf1a8' && a.r === 3.5), 'target minimap marker present');
// Pause freeze: NPC minimap position unchanged while paused.
resetRecords(); stepFrames(1);
const npcBefore = { ...npcArcOf() };
key('KeyP', true); key('KeyP', false);
stepFrames(120);
resetRecords(); stepFrames(1);
const npcPaused = npcArcOf();
assert.ok(Math.abs(npcPaused.x - npcBefore.x) < 0.01 && Math.abs(npcPaused.y - npcBefore.y) < 0.01, 'NPC frozen while paused');
key('KeyP', true); key('KeyP', false);
console.log('PASS escort: spawn markers + pause freeze');
// Sail via a mid-leg open-water waypoint, sampling NPC progress, then target.
const target = friendById.marisol;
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
finishAtGiver(friendById.sedge);
resetRecords(); stepFrames(1);
assert.ok(!miniCtx.arcs.some(a => a.fill === '#7bf1a8'), 'NPC + target markers cleaned up after finish');
console.log('PASS escort: NPC cleaned up after done');
releaseAll();
console.log('ALL STAGE4 SMOKE CHECKS PASSED');
