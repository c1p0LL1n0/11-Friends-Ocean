'use strict';
/* Stage 2 smoke: headless DOM/canvas stub loading the real game.js.
 * Asserts 11 islands (existing 3 unchanged, spacing/bounds), 18 regular
 * pearls scattered clear of all 11 isles, minimap island count, and
 * visited/charted marking on approach. Boat pos/heading recovered from
 * main ctx translate+rotate calls in drawBoat (as in stage1-smoke.js). */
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
for (const [qx, qy] of [[375, 535], [1005, 520], [1010, 1010]]) { // Stage 7.5 relocated P1/P2
  for (const isl of parsed) {
    const v = ((qx - isl.x) / isl.rx) ** 2 + ((qy - isl.y) / isl.ry) ** 2;
    assert.ok(v >= 1.2, 'quest item clear of ' + isl.id + ' v=' + v.toFixed(2));
  }
}
console.log('PASS data: 11 islands, frozen 3 unchanged, bounds/spacing/quest-clearance OK');

const mainCtx = canvases.game._ctx;
const miniCtx = canvases.minimap._ctx;
function resetRecords() { mainCtx.arcs = []; mainCtx.texts = []; miniCtx.arcs = []; miniCtx.ellipseCount = 0; }

// --- Runtime: minimap island count, scatter count/clearance, initial HUD ---
resetRecords();
stepFrames(1);
assert.strictEqual(miniCtx.ellipseCount, 22, 'minimap ellipses = 11 islands x2, got ' + miniCtx.ellipseCount);
const regular = mainCtx.arcs.filter(a => a.r === 8);
assert.strictEqual(regular.length, 18, 'regular pearls scattered = 18, got ' + regular.length);
for (const p of regular) {
  for (const isl of parsed) {
    const dx = (p.x - isl.x) / (isl.rx * 1.25), dy = (p.y - isl.y) / (isl.ry * 1.25);
    assert.ok(dx * dx + dy * dy >= 1, 'pearl clear of ' + isl.id + ' at ' + Math.round(p.x) + ',' + Math.round(p.y));
  }
}
assert.strictEqual(miniCtx.arcs.filter(a => a.fill === '#ffd166').length, 0, 'no charted marker before any visit');
assert.strictEqual(getEl('friendLabel').textContent, 'Mira', 'initial focused HUD Mira');
assert.strictEqual((getEl('friendHearts').innerHTML.match(/fill="#d6336c"/g) || []).length, 0, 'initial hearts filled=0 (svg)');
console.log('PASS runtime: minimap 11 isles, 18 pearls clear of all 11, no charted marker yet, HUD regression OK');

// --- Chart Coral Atoll by sailing near its shore ---
sailTo(420, 1250, () => mainCtx.texts.includes('Charted: Coral Atoll'), 60 * 60, 'chart Coral Atoll');
releaseAll();
console.log('PASS charted: Coral Atoll floater shown on near-shore approach');
resetRecords();
stepFrames(1);
const gold = miniCtx.arcs.filter(a => a.fill === '#ffd166');
assert.strictEqual(gold.length, 1, 'exactly one charted marker after one visit, got ' + gold.length);
const sx = canvases.minimap.width / 2600, sy = canvases.minimap.height / 1900;
assert.ok(Math.abs(gold[0].x - 420 * sx) < 2 && Math.abs(gold[0].y - 1250 * sy) < 2, 'charted marker at Coral Atoll minimap pos');
console.log('PASS minimap: gold charted marker appears at Coral Atoll only');

// --- Regression: Mira dialogue/accept still works with 11 islands around ---
sailTo(935, 818, () => dialogueOpen(), 60 * 90, 'reach Mira dock');
assert.strictEqual(getEl('dialogueName').textContent, 'Mira');
assert.strictEqual(getEl('friendLabel').textContent, 'Mira', 'HUD focus Mira on open');
primaryButton().click();
assert.strictEqual(getEl('questText').textContent, 'Quest: collect Moon Pearls 0/3 — follow the violet markers.', 'active quest HUD');
getEl('dialogueButtons').children.find(b => b.textContent === 'Close').click();
releaseAll();
console.log('PASS regression: Mira auto-open + Accept + active HUD with 11 islands');
console.log('ALL STAGE2 SMOKE CHECKS PASSED');
