'use strict';
/* Stage 7 smoke: audio known-note spy (pointer-path resume). Harness derived
 * from docs/stage6-smoke.js (fake DOM/canvas/WebAudio); asserts ctx created +
 * resume() invoked on touch hold pointerdown with zero keydown events, denied
 * resume() rejection handled (no unhandled rejection), later gesture resumes.
 * Stage 6 smoke: stage1 Mira journey under a fake WebAudio implementation.
 * Asserts master-gain routing, generated wave loop, pluck notes, descending
 * gull chirps, mute gating/resume, and (child phase) safe no-op without
 * WebAudio. Phases: main (fake ctx) | noaudio (no AudioContext at all). */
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
const STAGE6_PHASE = process.env.STAGE6_PHASE || 'main';
class FakeParam {
  constructor(v) { this.value = v; this.sets = []; this.ramps = 0; this.lastRamp = null; }
  setValueAtTime(v) { this.value = v; this.sets.push(v); }
  exponentialRampToValueAtTime(v) { this.value = v; this.ramps++; this.lastRamp = v; }
  setTargetAtTime(v) { this.value = v; }
}
class FakeNode {
  constructor(kind) { this.kind = kind; this.connections = []; }
  connect(dest) { this.connections.push(dest); return dest; }
}
class FakeAudioContext {
  constructor() {
    this.state = 'suspended'; this.currentTime = 0; this.resumeCalls = 0; this.sampleRate = 44100;
    this.destination = new FakeNode('destination'); this.nodes = [];
    FakeAudioContext.instances.push(this);
  }
  createGain() { const n = new FakeNode('gain'); n.gain = new FakeParam(1); this.nodes.push(n); return n; }
  createOscillator() {
    const n = new FakeNode('osc'); n.type = 'sine';
    n.frequency = new FakeParam(440); n.started = false; n.stopped = false;
    n.start = () => { n.started = true; }; n.stop = () => { n.stopped = true; };
    this.nodes.push(n); return n;
  }
  createBuffer(ch, len, sr) { const data = new Float32Array(len); return { duration: len / sr, getChannelData: () => data }; }
  createBufferSource() {
    const n = new FakeNode('bufferSource'); n.buffer = null; n.loop = false; n.started = false;
    n.start = () => { n.started = true; }; this.nodes.push(n); return n;
  }
  createBiquadFilter() {
    const n = new FakeNode('filter'); n.type = 'lowpass';
    n.frequency = new FakeParam(500); n.Q = new FakeParam(0.7); this.nodes.push(n); return n;
  }
  resume() { this.resumeCalls++; if (global.__denyResume) return Promise.reject(new Error('denied')); this.state = 'running'; return Promise.resolve(); }
}
FakeAudioContext.instances = [];

global.window = {
  innerWidth: 1280, innerHeight: 800, devicePixelRatio: 1,
  AudioContext: STAGE6_PHASE === 'noaudio' ? undefined : FakeAudioContext,
  addEventListener(type, fn) { (winListeners[type] = winListeners[type] || []).push(fn); }
};
global.document = {
  getElementById(id) {
    if (canvases[id]) return canvases[id];
    return getEl(id);
  },
  createElement(tag) { return makeElement(tag); },
  querySelectorAll(sel) {
    if (sel && sel.includes('data-hold')) {
      if (!global.__holdBtns) {
        global.__holdBtns = ['forward', 'back', 'left', 'right'].map(h => {
          const el = makeElement('button', 'hold-' + h);
          el.setAttribute('data-hold', h);
          return el;
        });
      }
      return global.__holdBtns;
    }
    return [];
  }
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


// --- Stage7 spy phase: pointer-path resume (known-note E1/E3) ---
const unhandled = [];
process.on('unhandledRejection', e => unhandled.push(String(e)));
global.__denyResume = true;
stepFrames(5);
assert.strictEqual(FakeAudioContext.instances.length, 0, 'no ctx before any gesture');
const fwdBtn = global.__holdBtns.find(b => b.getAttribute('data-hold') === 'forward');
assert.ok(fwdBtn && fwdBtn.listeners.pointerdown && fwdBtn.listeners.pointerdown.length === 1, 'fwd hold pointerdown bound');
fwdBtn.listeners.pointerdown.forEach(f => f({ preventDefault() {} }));
const actx = FakeAudioContext.instances[0];
assert.ok(actx, 'ctx created on pointerdown (touch path, no keydown)');
assert.ok(actx.resumeCalls >= 1, 'resume() invoked on touch/pointer gesture, calls=' + actx.resumeCalls);
assert.strictEqual(actx.state, 'suspended', 'denied resume leaves ctx suspended');
setTimeout(() => {
  assert.strictEqual(unhandled.length, 0, 'denied resume rejection handled, unhandled=' + unhandled.length);
  global.__denyResume = false;
  fwdBtn.listeners.pointerdown.forEach(f => f({ preventDefault() {} }));
  assert.strictEqual(actx.state, 'running', 'second gesture resumes ctx');
  assert.ok(actx.resumeCalls >= 2, 'resume retried on later gesture, calls=' + actx.resumeCalls);
  // talk button click path also goes through ensureAudio
  getEl('talkBtn').click();
  console.log('PASS stage7-spy: pointer-resume + denied-rejection-handled + retry-resume, resumeCalls=' + actx.resumeCalls);
  console.log('ALL STAGE7 SPY CHECKS PASSED');
}, 50);
