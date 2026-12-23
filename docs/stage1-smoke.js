'use strict';
/* Headless DOM/canvas stub that loads the real game.js and plays Mira's
 * quest end-to-end with synthetic keyboard steering. Boat position/heading
 * are recovered from the main ctx translate+rotate calls in drawBoat. */
const fs = require('fs');
const vm = require('vm');
const assert = require('assert');

let boatPos = null; // {x,y,angle} updated by main ctx stub
function makeCtx(isMain) {
  const grad = { addColorStop() {} };
  let lastTranslate = null;
  const ctx = {
    calls: 0, texts: [],
    save() {}, restore() {}, beginPath() {}, closePath() {}, moveTo() {},
    lineTo() {}, quadraticCurveTo() {}, arc() {}, ellipse() {}, fill() {},
    stroke() {}, fillRect() {}, strokeRect() {}, clearRect() {}, fillText(t) { this.texts.push(String(t)); },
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

// --- Initial state ---
stepFrames(10);
assert.strictEqual(getEl('friendLabel').textContent, 'Mira', 'focused friend label');
assert.strictEqual((getEl('friendHearts').innerHTML.match(/fill="#d6336c"/g) || []).length, 0, 'initial hearts filled=0 (svg)');
assert.strictEqual(getEl('friendHeartsText').textContent, 'Mira hearts: 0 of 3', 'sr hearts text');
assert.strictEqual(
  getEl('questText').textContent,
  "Sail to Mira's dock (gold marker) to meet your first friend.",
  'initial quest line'
);
console.log('PASS initial HUD (focused Mira, 0/3 hearts, quest line)');

// --- Sail over a quest pearl BEFORE accepting: must not count (C2) ---
sailTo(375, 535, () => distTo(375, 535) < 36, 60 * 60, 'sail over pearl pre-accept'); // Stage 7.5: relocated P1 (was 520,430, 21px from Elio dock)
stepFrames(3);

// --- Sail to Mira: auto-open within 118px, greeting + Accept ---
sailTo(935, 818, () => dialogueOpen(), 60 * 60, 'reach Mira dock');
assert.strictEqual(getEl('dialogueName').textContent, 'Mira');
assert.ok(getEl('dialogueText').textContent.startsWith("Ahoy, Captain! I'm Mira"), 'greeting: ' + getEl('dialogueText').textContent);
assert.ok(primaryButton(), 'Accept primary button present');
assert.strictEqual(getEl('dialoguePortrait').style['--portrait-skin'], '#f2c79b', 'portrait skin var');
assert.strictEqual(getEl('dialoguePortrait').style['--portrait-shirt'], '#14919b', 'portrait shirt var');
console.log('PASS auto-open dialogue at dock, greeting, primary Accept, portrait vars');

primaryButton().click();
assert.strictEqual(getEl('dialogueText').textContent,
  "Wonderful! Follow the violet markers — they're bobbing near this isle. Collect all three Moon Pearls and loop back to my dock.",
  'accepted line');
assert.strictEqual(getEl('questText').textContent, 'Quest: collect Moon Pearls 0/3 — follow the violet markers.', 'active quest line 0/3');
getEl('dialogueButtons').children.find(b => b.textContent === 'Close').click();
assert(!dialogueOpen(), 'dialogue closed after accept');
console.log('PASS accept quest -> active, accepted line + HUD 0/3');

// --- Collect the 3 Moon Pearls ---
const items = [[375, 535], [1005, 520], [1010, 1010]]; // Stage 7.5: P1/P2 relocated >=170px from non-owner docks
items.forEach(([x, y], idx) => {
  sailTo(x, y, () => distTo(x, y) < 36, 60 * 60, 'collect item ' + idx);
  stepFrames(3);
  const expect = 'Moon Pearl ' + (idx + 1) + '/3';
  assert.ok(canvases.game._ctx.texts.includes(expect), 'floater progress ' + expect);
  console.log('PASS collected ' + expect + ' at ' + x + ',' + y + ' (focused HUD: ' + getEl('friendLabel').textContent + ')');
});
// Ready HUD line asserted below after re-focusing Mira at her dock
// (an en-route Elio/Tamsin dialogue legitimately holds HUD focus).

// --- Return, finish quest: +10 pearls, hearts 0->1 ---
const pearlsBefore = Number(getEl('pearlCount').textContent);
sailTo(935, 818, () => dialogueOpen(), 60 * 60, 'return to Mira ready');
assert.ok(getEl('dialogueText').textContent.startsWith('All three Moon Pearls!'), 'ready praise: ' + getEl('dialogueText').textContent);
assert.strictEqual(getEl('questText').textContent, 'Quest complete soon: return to Mira at the dock.', 'ready quest line after re-focus');
assert.strictEqual(primaryButton().textContent, 'Finish quest (+10 pearls)', 'finish button label');
const finishBtn = primaryButton();
finishBtn.click();
finishBtn.click(); // double-click must not double-award (state guard)
console.log('PASS double-click Finish guard exercised');
const pearlsAfter = Number(getEl('pearlCount').textContent);
assert.strictEqual(pearlsAfter - pearlsBefore, 10, 'reward pearls delta');
assert.strictEqual((getEl('friendHearts').innerHTML.match(/fill="#d6336c"/g) || []).length, 1, 'hearts after finish filled=1 (svg)');
assert.strictEqual(getEl('friendHeartsText').textContent, 'Mira hearts: 1 of 3', 'sr hearts after finish');
assert.strictEqual(getEl('questText').textContent, 'Mira trusts you (+1 heart). Free sail: collect pearls, chart the isles!', 'done quest line');
assert.ok(getEl('dialogueText').textContent.startsWith('There — pearls for your hold'), 'finished line');
console.log('PASS finish quest: +10 pearls, hearts 0->1 (♥♡♡), done HUD + line');

// --- Close, sail away >170, return: done friend farewell via explicit Talk/E ---
// Stage 7.5: done friends no longer auto-open on proximity (only current
// target / active-ready owners auto-open); Talk/E still opens their farewell.
getEl('dialogueButtons').children.find(b => b.textContent === 'Close').click();
sailTo(300, 1400, () => distTo(935, 818) > 200, 60 * 60, 'sail away to re-arm');
for (let attempt = 0; attempt < 6 && !(dialogueOpen() && getEl('dialogueName').textContent === 'Mira'); attempt++) {
  sailTo(935, 818, () => dialogueOpen() || distTo(935, 818) < 80, 60 * 60, 'return for farewell');
  if (!dialogueOpen()) { releaseAll(); key('KeyE', true); key('KeyE', false); stepFrames(3); }
  if (dialogueOpen() && getEl('dialogueName').textContent !== 'Mira') {
    getEl('dialogueButtons').children.find(b => b.textContent === 'Close').click(); // en-route friend, keep sailing
  }
}
assert.ok(dialogueOpen() && getEl('dialogueName').textContent === 'Mira', 'done Mira farewell opens via Talk/E');
assert.ok(getEl('dialogueText').textContent.startsWith('Mira waves from her dock.'), 'farewell line: ' + getEl('dialogueText').textContent);
console.log('PASS done friend farewell via explicit Talk/E after leaving 170px');

// --- E/talk in range still opens when dialogue closed and in 190px ---
getEl('dialogueButtons').children.find(b => b.textContent === 'Close').click();
releaseAll(); key('KeyE', true); key('KeyE', false);
assert.ok(dialogueOpen(), 'E talk reopens within 190px');
console.log('PASS E-talk within 190px');

releaseAll();
console.log('ALL STAGE1 SMOKE CHECKS PASSED');
