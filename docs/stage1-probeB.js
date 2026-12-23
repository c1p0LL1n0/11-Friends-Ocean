/* Stage 1 probe B (reviewer rejection repro): rerunnable 2-friend HUD-focus probe.
 * Run: node docs/stage1-probeB.js  (exit 1 if HUD does not follow dialogue focus) */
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
    calls: 0,
    save() {}, restore() {}, beginPath() {}, closePath() {}, moveTo() {},
    lineTo() {}, quadraticCurveTo() {}, arc() {}, ellipse() {}, fill() {},
    stroke() {}, fillRect() {}, strokeRect() {}, clearRect() {}, fillText() {},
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

// Inject a scratch second friend (Testa) into the current game.js source,
// then load the injected source: probe B for the generic-HUD focus defect.
const gameSource = fs.readFileSync(require('path').join(__dirname, '..', 'game.js'), 'utf8');
const TESTA = `    {
      id: 'testa',
      name: 'Testa',
      islandId: 'palm-rest',
      dockOffset: { dx: -300, dy: 280 },
      x: 0,
      y: 0,
      portrait: { skin: '#8d5524', hair: '#222222', shirt: '#d6495b' },
      state: 'notMet',
      hearts: 0,
      armed: true,
      quest: {
        type: 'fetch',
        itemName: 'Sun Shells',
        itemSingular: 'Sun Shell',
        totalWord: 'two',
        rewardPearls: 7,
        rewardHearts: 1,
        items: [
          { x: 1500, y: 900, taken: false, phase: 1 },
          { x: 1700, y: 1100, taken: false, phase: 3 }
        ]
      },
      lines: {
        greeting: "Testa greeting for {name}: fetch my {totalWord} {itemName}.",
        accepted: "Testa accepted {got}/{total}.",
        active: "Testa progress {got}/{total}.",
        ready: "Testa ready {got}/{total}.",
        finished: "Testa finished +{rewardPearls}.",
        farewell: "{name} waves from her dock."
      }
    }`;
const anchor = "    }\n  ];\n\n  // Derive each friend";
if (gameSource.split(anchor).length !== 2) throw new Error('probe anchor not found in game.js');
const injected = gameSource.replace(anchor, '    },\n' + TESTA + "\n  ];\n\n  // Derive each friend");
vm.runInThisContext(injected, { filename: 'game.js (probe B injection)' });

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


// --- Probe B: HUD focus must follow the friend whose dialogue opens ---
// Sail to Testa (palm-rest + dockOffset = 1750,640): locked friend opens
// only via explicit Talk/E (Stage 7.5), and HUD must switch to Testa.
for (let attempt = 0; attempt < 8 && getEl('dialogueName').textContent !== 'Testa'; attempt++) {
  sailTo(1650, 780, () => dialogueOpen() || distTo(1650, 780) < 80, 60 * 90, 'reach Testa dock');
  if (!dialogueOpen()) { releaseAll(); key('KeyE', true); key('KeyE', false); stepFrames(3); }
  if (dialogueOpen() && getEl('dialogueName').textContent !== 'Testa') {
    getEl('dialogueButtons').children.find(b => b.textContent === 'Close').click(); // dismiss en-route friend, keep sailing
  }
}
assert.strictEqual(getEl('dialogueName').textContent, 'Testa', 'dialogue is Testa');
assert.strictEqual(getEl('friendLabel').textContent, 'Testa', 'HUD label follows focus on open: ' + getEl('friendLabel').textContent);
assert.strictEqual(getEl('friendHeartsText').textContent, 'Testa hearts: 0 of 3', 'sr hearts follow focus');
assert.strictEqual(getEl('dialoguePortrait').style['--portrait-shirt'], '#d6495b', 'Testa portrait var');
console.log('PASS probeB: on explicit Testa dialogue open HUD label/hearts switch to Testa');
getEl('dialogueButtons').children.find(b => b.textContent === 'Close').click();
assert(!dialogueOpen(), 'Testa dialogue closed');

// Sail back to Mira: HUD must switch back on open.
for (let attempt = 0; attempt < 6 && !(dialogueOpen() && getEl('dialogueName').textContent === 'Mira'); attempt++) {
  sailTo(935, 818, () => dialogueOpen() || distTo(935, 818) < 80, 60 * 90, 'reach Mira dock');
  if (!dialogueOpen()) { releaseAll(); key('KeyE', true); key('KeyE', false); stepFrames(3); }
  if (dialogueOpen() && getEl('dialogueName').textContent !== 'Mira') {
    getEl('dialogueButtons').children.find(b => b.textContent === 'Close').click(); // en-route friend, keep sailing
  }
}
assert.strictEqual(getEl('dialogueName').textContent, 'Mira', 'dialogue is Mira');
assert.strictEqual(getEl('friendLabel').textContent, 'Mira', 'HUD label switches back to Mira on open');
assert.strictEqual(getEl('friendHeartsText').textContent, 'Mira hearts: 0 of 3', 'sr hearts switch back');
console.log('PASS probeB: HUD switches back to Mira on her dialogue open');
releaseAll();
console.log('PROBE B PASSED');
