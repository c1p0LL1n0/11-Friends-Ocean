'use strict';
/* Stage 7.5 hotfix smoke: quest-flow hijack regression (CDP-free node).
 * Harness derived from docs/stage4-smoke.js (fake DOM/canvas, vm-loaded
 * game.js); the boat is teleported via the live window.__ocean handle.
 * Part A (data): every fetch item / race ring / explore waypoint is
 * >=170px from every NON-OWNER friend dock, keeps the Stage 4 island
 * clearance >=1.25, and deliver/escort dest docks are >=170px from the
 * giver (nearest non-recipient dock is reported; Marisol-Vera docks are
 * 78px apart by layout, so dest proximity is gate-protected, Part B).
 * Part B (dialog logic): sailing to a locked friend's dock never
 * auto-opens a dialogue and never switches the HUD quest; explicit
 * Talk/E still opens the locked line; closing any dialogue restores
 * HUD focus to the current target / active owner; current-target and
 * active/ready friends still auto-open; Mira P1/P2 legs collect with
 * no hijack dialogue. */
const fs = require('fs');
const vm = require('vm');
const assert = require('assert');

function makeCtx() {
  const grad = { addColorStop() {} };
  const ctx = {
    calls: 0, texts: [], fillStyle: '',
    save() {}, restore() {}, beginPath() {}, closePath() {}, moveTo() {},
    lineTo() {}, quadraticCurveTo() {}, arc() {}, ellipse() {}, fill() {},
    stroke() {}, fillRect() {}, strokeRect() {}, clearRect() {},
    fillText(t) { this.texts.push(String(t)); },
    setLineDash() {}, translate() {}, rotate() {}, scale() {}, setTransform() {},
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
    setAttribute(k, v) { this.attrs[k] = v; }, getAttribute(k) { return this.attrs[k]; },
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
    if (id === 'dialogue' || id === 'overlay') el.classList.add('hidden');
    byId[id] = el;
  }
  return byId[id];
}
function makeCanvas(id) {
  const ctx = makeCtx();
  return { id, width: 1280, height: 800, style: {}, _ctx: ctx, getContext() { return ctx; }, addEventListener() {} };
}
const canvases = { game: makeCanvas('game'), minimap: makeCanvas('minimap'), compass: makeCanvas('compass') };
getEl('dialogue').classList.add('hidden');
getEl('overlay').classList.add('hidden');
const winListeners = {};
let rafCb = null;
global.window = {
  innerWidth: 1280, innerHeight: 800, devicePixelRatio: 1,
  addEventListener(type, fn) { (winListeners[type] = winListeners[type] || []).push(fn); }
};
global.document = {
  getElementById(id) { if (canvases[id]) return canvases[id]; return getEl(id); },
  createElement(tag) { return makeElement(tag); },
  querySelectorAll() { return []; }
};
global.requestAnimationFrame = cb => { rafCb = cb; };

const gamePath = process.argv[2] || require('path').join(__dirname, '..', 'game.js');
const src = fs.readFileSync(gamePath, 'utf8');
vm.runInThisContext(src, { filename: 'game.js' });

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
  (winListeners[down ? 'keydown' : 'keyup'] || []).forEach(f => f({ code, preventDefault() {} }));
}
function dialogueOpen() { return !getEl('dialogue').classList.contains('hidden'); }
function primaryButton() { return getEl('dialogueButtons').children.find(b => b.className.includes('primary')); }
function closeButton() { return getEl('dialogueButtons').children.find(b => b.textContent === 'Close'); }
function questText() { return getEl('questText').textContent; }
function friendLabel() { return getEl('friendLabel').textContent; }
const boat = global.window.__ocean.boat;
assert.ok(boat, 'window.__ocean.boat exposed');
function teleport(x, y) { boat.x = x; boat.y = y; boat.vx = 0; boat.vy = 0; }
function settle(n) { stepFrames(n == null ? 20 : n); }

/* ---------------- Part A: data distances ---------------- */
const parsedIslands = [];
for (const m of src.matchAll(/\{ id: '([^']+)', name: (?:'([^']+)'|"([^"]+)"), x: (\d+), y: (\d+), rx: (\d+), ry: (\d+), dockDir: \{ x: (-?[\d.]+), y: (-?[\d.]+) \}, landmark: '([^']+)', palms: \[([\s\S]*?)\] \}/g)) {
  parsedIslands.push({ id: m[1], x: +m[4], y: +m[5], rx: +m[6], ry: +m[7] });
}
assert.strictEqual(parsedIslands.length, 11, 'islands = 11');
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
    islandId: grab(/islandId: '([a-z-]+)'/, 'islandId')[1],
    dx: +grab(/dockOffset: \{ dx: (-?\d+), dy: (-?\d+) \}/, 'dockOffset')[1],
    dy: +grab(/dockOffset: \{ dx: (-?\d+), dy: (-?\d+) \}/, 'dockOffset')[2],
    type: grab(/type: '([a-z]+)'/, 'type')[1],
    destIslandId: (b.match(/destIslandId: '([a-z-]+)'/) || [])[1] || null,
    items: coordsIn('items: ['),
    rings: b.includes('rings: [') ? coordsIn('rings: [') : [],
    waypoints: b.includes('waypoints: [') ? coordsIn('waypoints: [') : []
  };
  const isl = parsedIslands.find(x => x.id === f.islandId);
  assert.ok(isl, 'home island resolves for ' + f.id);
  f.x = isl.x + f.dx; f.y = isl.y + f.dy;
  return f;
});
const friendById = {}; friendsParsed.forEach(f => friendById[f.id] = f);
const dist2 = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);

assert.deepStrictEqual(friendById.mira.items.map(i => [i.x, i.y]),
  [[375, 535], [1005, 520], [1010, 1010]], 'Mira items relocated P1/P2 (Stage 7.5)');

let minNonOwner = Infinity, minNonOwnerDesc = '';
let pointCount = 0;
for (const f of friendsParsed) {
  const pts = [
    ...f.items.map(p => ['item', p]),
    ...f.rings.map(p => ['ring', p]),
    ...f.waypoints.map(p => ['waypoint', p])
  ];
  for (const [kind, pt] of pts) {
    pointCount++;
    assert.ok(pt.x > 50 && pt.y > 50 && pt.x < 2550 && pt.y < 1850, 'point in world ' + f.id + ' ' + kind);
    for (const isl of parsedIslands) {
      const v = ((pt.x - isl.x) / isl.rx) ** 2 + ((pt.y - isl.y) / isl.ry) ** 2;
      assert.ok(v >= 1.25, 'point clear of ' + isl.id + ' for ' + f.id + ' ' + kind + ' v=' + v.toFixed(2) + ' at ' + pt.x + ',' + pt.y);
    }
    for (const g of friendsParsed) {
      if (g.id === f.id) continue;
      const d = dist2(pt.x, pt.y, g.x, g.y);
      if (d < minNonOwner) { minNonOwner = d; minNonOwnerDesc = f.id + ' ' + kind + ' (' + pt.x + ',' + pt.y + ') vs ' + g.id; }
      assert.ok(d >= 170, 'min-item-to-nonowner >=170: ' + f.id + ' ' + kind + ' (' + pt.x + ',' + pt.y + ') vs ' + g.id + ' = ' + d.toFixed(1));
    }
  }
  if (f.destIslandId) {
    const recip = friendsParsed.find(x => x.islandId === f.destIslandId);
    assert.ok(recip, 'dest recipient resolves for ' + f.id);
    const dg = dist2(recip.x, recip.y, f.x, f.y);
    assert.ok(dg >= 170, 'dest dock >=170 from giver ' + f.id + ' -> ' + recip.id + ' = ' + dg.toFixed(1));
    let near = null;
    for (const g of friendsParsed) {
      if (g.id === recip.id) continue;
      const d = dist2(recip.x, recip.y, g.x, g.y);
      if (!near || d < near.d) near = { id: g.id, d };
    }
    console.log('INFO dest ' + f.id + ' -> ' + recip.id + ' dock: giverDist=' + dg.toFixed(1) +
      ' nearest-nonrecipient=' + near.id + '@' + near.d.toFixed(1) + ' (gate-protected, see Part B)');
  }
}
assert.strictEqual(pointCount, 21, 'quest points items7+rings7+waypoints6+mira3 = 21, got ' + pointCount);
console.log('PASS A distances: 21 points all >=170px from non-owner docks (min ' + minNonOwner.toFixed(1) + 'px: ' + minNonOwnerDesc + '), isle clearance >=1.25');

/* ---------------- Part B: dialog logic drive ---------------- */
const MIRA = 'Sail to Mira\'s dock (gold marker) to meet your first friend.';
const PELL = 'Sail to Pell\'s dock (gold marker) to meet your first friend.';

// B1: locked Elio dock proximity -> no auto-open, HUD stays Mira.
teleport(friendById.elio.x, friendById.elio.y);
settle(30);
assert.ok(!dialogueOpen(), 'B1 locked Elio must not auto-open on proximity');
assert.strictEqual(friendLabel(), 'Mira', 'B1 HUD friend stays Mira');
assert.strictEqual(questText(), MIRA, 'B1 HUD quest stays Mira, got: ' + questText());
console.log('PASS B1: locked Elio proximity no auto-open, HUD=Mira');

// B2: explicit Talk/E at locked Elio opens locked line; Close restores HUD.
key('KeyE', true); key('KeyE', false);
assert.ok(dialogueOpen(), 'B2 explicit Talk/E opens locked Elio dialogue');
assert.strictEqual(getEl('dialogueName').textContent, 'Elio', 'B2 dialogue is Elio');
assert.ok(getEl('dialogueText').textContent.includes('watching the sky'), 'B2 locked line: ' + getEl('dialogueText').textContent.slice(0, 60));
closeButton().click();
assert.ok(!dialogueOpen(), 'B2 dialogue closed');
assert.strictEqual(friendLabel(), 'Mira', 'B2 close restores HUD friend Mira');
assert.strictEqual(questText(), MIRA, 'B2 close restores HUD quest Mira, got: ' + questText());
console.log('PASS B2: explicit Talk opens locked line, Close restores HUD to Mira');

// B3: current-target Mira auto-opens; accept; HUD active-owner line.
teleport(friendById.mira.x, friendById.mira.y);
settle(10);
assert.ok(dialogueOpen(), 'B3 current target Mira auto-opens');
assert.strictEqual(getEl('dialogueName').textContent, 'Mira', 'B3 dialogue Mira');
assert.ok(primaryButton() && /Accept quest/.test(primaryButton().textContent), 'B3 Accept button');
primaryButton().click();
assert.ok(getEl('dialogueText').textContent.includes('Follow the violet markers'), 'B3 accepted line');
closeButton().click();
assert.strictEqual(questText(), 'Quest: collect Moon Pearls 0/3 — follow the violet markers.', 'B3 active HUD 0/3, got: ' + questText());
console.log('PASS B3: Mira auto-open + accept, HUD collect 0/3');

// B4: while Mira active, locked docks (Elio #11, Tamsin #5, Marisol/Vera pair) never hijack.
for (const id of ['elio', 'tamsin', 'marisol']) {
  teleport(friendById[id].x, friendById[id].y);
  settle(30);
  assert.ok(!dialogueOpen(), 'B4 locked ' + id + ' must not auto-open while Mira active');
  assert.strictEqual(friendLabel(), 'Mira', 'B4 HUD friend stays Mira at ' + id);
  assert.strictEqual(questText(), 'Quest: collect Moon Pearls 0/3 — follow the violet markers.', 'B4 HUD quest stays Mira at ' + id + ', got: ' + questText());
}
console.log('PASS B4: Mira active, locked Elio/Tamsin/Marisol docks no hijack (Marisol dock is 78px from Vera)');

// B5/B6/B7: relocated Mira legs collect with no dialogue and HUD follows Mira.
teleport(375, 535); settle(5);
assert.ok(!dialogueOpen(), 'B5 P1 no hijack dialogue');
assert.ok(questText().includes('1/3'), 'B5 P1 collected, HUD 1/3 got: ' + questText());
teleport(friendById.elio.x, friendById.elio.y); settle(20);
assert.ok(!dialogueOpen(), 'B5 Elio dock after P1 still no hijack');
assert.ok(questText().includes('1/3'), 'B5 HUD still Mira 1/3 at Elio, got: ' + questText());

teleport(1005, 520); settle(5);
assert.ok(!dialogueOpen(), 'B6 P2 no hijack dialogue');
assert.ok(questText().includes('2/3'), 'B6 P2 collected, HUD 2/3 got: ' + questText());
teleport(friendById.tamsin.x, friendById.tamsin.y); settle(20);
assert.ok(!dialogueOpen(), 'B6 Tamsin dock after P2 still no hijack');
assert.ok(questText().includes('2/3'), 'B6 HUD still Mira 2/3 at Tamsin, got: ' + questText());

teleport(1010, 1010); settle(5);
assert.ok(!dialogueOpen(), 'B7 P3 no dialogue');
assert.strictEqual(questText(), 'Quest complete soon: return to Mira at the dock.', 'B7 ready HUD, got: ' + questText());
console.log('PASS B5-B7: Mira P1/P2/P3 legs collect 1/3->2/3->ready, no hijack dialogue at Elio/Tamsin docks');

// B8: ready Mira auto-opens, finish pays exactly +10, Close restores HUD to next current target (Pell).
teleport(friendById.mira.x, friendById.mira.y);
settle(10);
assert.ok(dialogueOpen() && getEl('dialogueName').textContent === 'Mira', 'B8 ready Mira auto-opens');
assert.ok(primaryButton() && /Finish quest \(\+10 pearls\)/.test(primaryButton().textContent), 'B8 finish button');
const pearlsBefore = Number(getEl('pearlCount').textContent);
primaryButton().click();
assert.strictEqual(Number(getEl('pearlCount').textContent) - pearlsBefore, 10, 'B8 exactly +10 pearls (plus any scatter pearls teleported onto en route are excluded by exact-point teleports)');
assert.ok(getEl('dialogueText').textContent.includes('pearls for your hold'), 'B8 finished line');
closeButton().click();
assert.strictEqual(friendLabel(), 'Pell', 'B8 close restores HUD to current target Pell');
assert.strictEqual(questText(), PELL, 'B8 close restores HUD quest Pell, got: ' + questText());
console.log('PASS B8: ready auto-open + finish +10, Close restores HUD to Pell (not done Mira)');

// B9: done Mira does not auto-open; explicit Talk still opens farewell; Close restores Pell.
teleport(friendById.mira.x, friendById.mira.y);
settle(20);
assert.ok(!dialogueOpen(), 'B9 done Mira must not auto-open');
key('KeyE', true); key('KeyE', false);
assert.ok(dialogueOpen() && getEl('dialogueName').textContent === 'Mira', 'B9 explicit Talk opens done Mira farewell');
assert.ok(getEl('dialogueText').textContent.includes('waves from her dock'), 'B9 farewell line');
closeButton().click();
assert.strictEqual(friendLabel(), 'Pell', 'B9 close restores HUD to Pell');
assert.strictEqual(questText(), PELL, 'B9 HUD Pell after done-Mira talk close, got: ' + questText());
console.log('PASS B9: done friend Talk-only (no auto-open), Close restores HUD');

// B10/B11: new current target Pell auto-opens; after accept, active Pell re-auto-opens on return.
teleport(friendById.pell.x, friendById.pell.y);
settle(10);
assert.ok(dialogueOpen() && getEl('dialogueName').textContent === 'Pell', 'B10 current target Pell auto-opens');
assert.ok(getEl('dialogueText').textContent.includes('Pell here'), 'B10 Pell greeting');
primaryButton().click();
closeButton().click();
assert.ok(questText().includes('collect Sun Shells 0/2'), 'B10 Pell active HUD, got: ' + questText());
teleport(1702, 950); settle(5);
assert.ok(!dialogueOpen(), 'B11 open water no dialogue');
teleport(friendById.pell.x, friendById.pell.y); settle(10);
assert.ok(dialogueOpen() && getEl('dialogueName').textContent === 'Pell', 'B11 active Pell re-auto-opens on return');
assert.ok(getEl('dialogueText').textContent.includes('Any shells yet?'), 'B11 Pell active line');
closeButton().click();
assert.ok(questText().includes('collect Sun Shells 0/2'), 'B11 HUD Pell active after close, got: ' + questText());
console.log('PASS B10/B11: Pell current-target auto-open, active-owner re-auto-open after leaving radius');

console.log('ALL STAGE7.5 SMOKE CHECKS PASSED');
