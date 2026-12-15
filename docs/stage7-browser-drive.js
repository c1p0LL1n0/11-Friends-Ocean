'use strict';
/* Stage 7 browser playtest driver (CDP). Sails the real Chrome build
 * dock-to-dock in unlock order using minimap-pixel boat tracking and DOM
 * dialogue/HUD state, then perf (desktop+mobile), 60s soak and touch
 * phases. Usage:
 *   node docs/stage7-browser-drive.js [--port 9233] [--base http://127.0.0.1:8743] [--game ../game.js]
 * Requires a Chrome instance with --remote-debugging-port=<port> and a
 * static server for the repo root. Prints PASS lines + a JSON summary. */
const fs = require('fs');
const path = require('path');

const args = {};
for (let i = 2; i < process.argv.length; i += 2) args[process.argv[i]] = process.argv[i + 1];
const PORT = +(args['--port'] || 9233);
const BASE = args['--base'] || 'http://127.0.0.1:8743';
const GAME = args['--game'] || path.join(__dirname, '..', 'game.js');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const wrapPi = a => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };

// --- Parse game data (friends/islands) from game.js source ---
const src = fs.readFileSync(GAME, 'utf8');
const islands = [];
for (const m of src.matchAll(/\{ id: '([^']+)', name: (?:'([^']+)'|"([^"]+)"), x: (\d+), y: (\d+), rx: (\d+), ry: (\d+), dockDir: \{ x: (-?[\d.]+), y: (-?[\d.]+) \}, landmark: '([^']+)'/g)) {
  islands.push({ id: m[1], x: +m[4], y: +m[5], rx: +m[6], ry: +m[7] });
}
const blocks = src.split("\n    {\n      id: '").slice(1);
const friends = blocks.map(b => {
  const grab = re => (b.match(re) || [])[1];
  const coordsIn = section => {
    const st = b.indexOf(section);
    if (st < 0) return [];
    const en = b.indexOf(']', st);
    return [...b.slice(st, en).matchAll(/\{ x: (\d+), y: (\d+)/g)].map(m => ({ x: +m[1], y: +m[2] }));
  };
  const isl = islands.find(i => i.id === grab(/islandId: '([a-z-]+)'/));
  const dm = b.match(/dockOffset: \{ dx: (-?\d+), dy: (-?\d+) \}/);
  return {
    id: grab(/^([a-z-]+)'/), name: grab(/name: '([^']+)'/), islandId: grab(/islandId: '([a-z-]+)'/),
    x: isl.x + +dm[1], y: isl.y + +dm[2],
    type: grab(/type: '([a-z]+)'/), rewardPearls: +grab(/rewardPearls: (\d+)/),
    cargoName: (b.match(/cargoName: '([^']+)'/) || [])[1] || null,
    destIslandId: (b.match(/destIslandId: '([a-z-]+)'/) || [])[1] || null,
    rings: coordsIn('rings: ['), waypoints: coordsIn('waypoints: ['), items: coordsIn('items: [')
  };
});
const byId = {}; friends.forEach(f => { byId[f.id] = f; });
const destFriendOf = f => friends.find(x => x.islandId === f.destIslandId);
console.log('PARSED friends=' + friends.length + ' islands=' + islands.length + ' order=' + friends.map(f => f.id + ':' + f.type).join(','));

// --- CDP connection ---
let ws, msgId = 0; const pending = new Map(); const consoleErrors = [];
function send(method, params = {}) {
  return new Promise(res => {
    const id = ++msgId; pending.set(id, res);
    ws.send(JSON.stringify({ id, method, params }));
  });
}
async function ev(expr) {
  const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true });
  if (r.result.exceptionDetails) throw new Error('eval: ' + JSON.stringify(r.result.exceptionDetails).slice(0, 200));
  return r.result.result.value;
}
const KC = { KeyW: 87, KeyA: 65, KeyD: 68, KeyS: 83, KeyE: 69, KeyP: 80, KeyM: 77 };
async function key(code, down) {
  await send('Input.dispatchKeyEvent', {
    type: down ? 'keyDown' : 'keyUp', code,
    key: code.startsWith('Key') ? code.slice(3).toLowerCase() : code,
    windowsVirtualKeyCode: KC[code]
  });
}
const hold = async (code, ms) => { await key(code, true); await sleep(ms); await key(code, false); };
const state = () => ev(`({
  open: !document.getElementById('dialogue').classList.contains('hidden'),
  name: document.getElementById('dialogueName').textContent,
  text: document.getElementById('dialogueText').textContent,
  label: document.getElementById('friendLabel').textContent,
  hearts: document.getElementById('friendHeartsText').textContent,
  pearls: Number(document.getElementById('pearlCount').textContent),
  quest: document.getElementById('questText').textContent,
  cargoHidden: document.getElementById('cargoRow').classList.contains('hidden'),
  cargo: document.getElementById('cargoRow').textContent,
  timerHidden: document.getElementById('timerRow').classList.contains('hidden'),
  timer: document.getElementById('timerRow').textContent,
  winHidden: document.getElementById('winBanner').classList.contains('hidden')
})`);
const boatPos = () => ev(`(() => {
  // Boat = white minimap triangle. Position = centroid; heading = principal
  // axis of the triangle pixels, sign by the apex (farthest projection).
  const c = document.getElementById('minimap');
  const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
  const pts = [];
  for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) {
    const i = (y * c.width + x) * 4;
    if (d[i] > 245 && d[i + 1] > 245 && d[i + 2] > 245) pts.push([x, y]);
  }
  if (!pts.length) return null;
  let cx = 0, cy = 0;
  for (const [x, y] of pts) { cx += x; cy += y; }
  cx /= pts.length; cy /= pts.length;
  let sxx = 0, syy = 0, sxy = 0;
  for (const [x, y] of pts) { const dx = x - cx, dy = y - cy; sxx += dx * dx; syy += dy * dy; sxy += dx * dy; }
  const theta = 0.5 * Math.atan2(2 * sxy, sxx - syy);
  const ux = Math.cos(theta), uy = Math.sin(theta);
  let mx = -1e9, mn = 1e9;
  for (const [x, y] of pts) { const pr = (x - cx) * ux + (y - cy) * uy; if (pr > mx) mx = pr; if (pr < mn) mn = pr; }
  const heading = theta + (mx >= -mn ? 0 : Math.PI);
  const bx = cx + Math.cos(heading) * 0.67, by = cy + Math.sin(heading) * 0.67;
  return { x: bx / c.width * 2600, y: by / c.height * 1900, heading, n: pts.length };
})()`);
const npcPos = () => ev(`(() => {
  const c = document.getElementById('minimap');
  const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
  let sx = 0, sy = 0, n = 0;
  for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) {
    const i = (y * c.width + x) * 4;
    if (d[i + 1] > 200 && d[i] > 80 && d[i] < 180 && d[i + 2] > 110 && d[i + 2] < 220) { sx += x; sy += y; n++; }
  }
  return n ? { x: sx / n / c.width * 2600, y: sy / n / c.height * 1900, n } : null;
})()`);
const clickPrimary = () => ev(`(() => { const b = document.querySelector('#dialogueButtons button.primary'); if (b) { b.click(); return b.textContent; } return null; })()`);
const clickClose = () => ev(`(() => { const b = [...document.querySelectorAll('#dialogueButtons button')].find(x => x.textContent === 'Close'); if (b) { b.click(); return true; } return false; })()`);

let heading = null, prevPos = null;
// Tangent waypoint on an expanded circle around the nearest isle when the
// direct bearing would cross its shore (mirrors sailing around an isle).
function tangentAim(pos, tx, ty) {
  let best = null, bd = Infinity;
  for (const isl of islands) {
    const v = ((pos.x - isl.x) / isl.rx) ** 2 + ((pos.y - isl.y) / isl.ry) ** 2;
    if (v < bd) { bd = v; best = isl; }
  }
  if (!best || bd > 3.2) return { x: tx, y: ty };
  const R = (best.rx + best.ry) / 2 * 1.5;
  const dx = pos.x - best.x, dy = pos.y - best.y;
  const d = Math.hypot(dx, dy) || 1;
  const base = Math.atan2(dy, dx);
  if (d < R) return { x: best.x + Math.cos(base) * R, y: best.y + Math.sin(base) * R };
  const theta = Math.acos(Math.min(1, R / d));
  const cands = [base + theta, base - theta].map(a => ({ x: best.x + Math.cos(a) * R, y: best.y + Math.sin(a) * R }));
  cands.sort((p, q) => Math.hypot(p.x - tx, p.y - ty) - Math.hypot(q.x - tx, q.y - ty));
  return cands[0];
}

// Hub graph over verified open-water grid points; segments sampled for
// ellipse clearance vs all islands. Routes long legs around isles instead
// of relying on shore-sliding.
function segClear(ax, ay, bx, by) {
  const d = Math.hypot(bx - ax, by - ay);
  const steps = Math.max(2, Math.ceil(d / 35));
  for (let i = 0; i <= steps; i++) {
    const x = ax + (bx - ax) * i / steps, y = ay + (by - ay) * i / steps;
    for (const isl of islands) {
      const v = ((x - isl.x) / isl.rx) ** 2 + ((y - isl.y) / isl.ry) ** 2;
      if (v < 1.2) return false;
    }
  }
  return true;
}
const HUBS = [];
for (let hx = 200; hx <= 2400; hx += 200) for (let hy = 200; hy <= 1700; hy += 200) {
  let ok = true;
  for (const isl of islands) {
    const v = ((hx - isl.x) / isl.rx) ** 2 + ((hy - isl.y) / isl.ry) ** 2;
    if (v < 2.2) { ok = false; break; }
  }
  if (ok) HUBS.push({ x: hx, y: hy });
}
function findRoute(from, to) {
  const nodes = [...HUBS, { x: to.x, y: to.y }];
  const goalIdx = nodes.length - 1;
  const key = i => i;
  const open = new Map([[goalIdx, 0]]);
  const came = new Map(); const gs = new Map([[goalIdx, 0]]);
  // A* from goal backwards is messy; do forward A* from virtual start.
  const dist = new Map(); const prev = new Map(); const visited = new Set();
  const h = i => Math.hypot(nodes[i].x - to.x, nodes[i].y - to.y);
  const frontier = [];
  // seed with hubs reachable from `from`
  for (let i = 0; i < HUBS.length; i++) {
    if (Math.hypot(HUBS[i].x - from.x, HUBS[i].y - from.y) <= 520 && segClear(from.x, from.y, HUBS[i].x, HUBS[i].y)) {
      dist.set(i, Math.hypot(HUBS[i].x - from.x, HUBS[i].y - from.y));
      prev.set(i, -1);
      frontier.push(i);
    }
  }
  if (segClear(from.x, from.y, to.x, to.y)) return [{ x: to.x, y: to.y }];
  let found = -1;
  while (frontier.length) {
    frontier.sort((a, b) => (dist.get(a) + h(a)) - (dist.get(b) + h(b)));
    const cur = frontier.shift();
    if (visited.has(cur)) continue;
    visited.add(cur);
    if (Math.hypot(nodes[cur].x - to.x, nodes[cur].y - to.y) <= 520 && segClear(nodes[cur].x, nodes[cur].y, to.x, to.y)) { found = cur; break; }
    for (let i = 0; i < HUBS.length; i++) {
      if (visited.has(i) || i === cur) continue;
      if (Math.hypot(HUBS[i].x - nodes[cur].x, HUBS[i].y - nodes[cur].y) > 460) continue;
      if (!segClear(nodes[cur].x, nodes[cur].y, HUBS[i].x, HUBS[i].y)) continue;
      const nd = dist.get(cur) + Math.hypot(HUBS[i].x - nodes[cur].x, HUBS[i].y - nodes[cur].y);
      if (nd < (dist.get(i) ?? Infinity)) { dist.set(i, nd); prev.set(i, cur); frontier.push(i); }
    }
  }
  if (found < 0) return null;
  const route = [];
  let cur = found;
  while (cur !== -1) { route.push({ x: nodes[cur].x, y: nodes[cur].y }); cur = prev.get(cur) ?? -1; }
  route.reverse();
  route.push({ x: to.x, y: to.y });
  return route;
}

async function sailDirect(tx, ty, opts = {}) {
  const stopDist = opts.stopDist || 80;
  const wanted = opts.wantedName || null;
  const timeoutMs = opts.timeoutMs || 90000;
  const t0 = Date.now();
  let turnHeld = null;
  const setTurn = async dir => {
    const code = dir < 0 ? 'KeyA' : dir > 0 ? 'KeyD' : null;
    if (turnHeld === code) return;
    if (turnHeld) await key(turnHeld, false);
    turnHeld = code;
    if (code) await key(code, true);
  };
  await key('KeyW', true);
  let bestDist = Infinity, bestAt = Date.now();
  try {
    while (Date.now() - t0 < timeoutMs) {
      const st = await state();
      if (st.open) {
        if (wanted && st.name === wanted) return { arrived: false, dialogue: st };
        await clickClose();
        await sleep(200);
        continue;
      }
      const pos = await boatPos();
      if (!pos) { await sleep(250); continue; }
      if (typeof pos.heading === 'number') heading = pos.heading;
      else if (prevPos && Math.hypot(pos.x - prevPos.x, pos.y - prevPos.y) > 3) {
        heading = Math.atan2(pos.y - prevPos.y, pos.x - prevPos.x);
      }
      prevPos = pos;
      const dist = Math.hypot(tx - pos.x, ty - pos.y);
      if (dist < stopDist) return { arrived: true, dialogue: null, pos };
      if (dist < bestDist - 25) { bestDist = dist; bestAt = Date.now(); }
      if (Date.now() - bestAt > 8000) {
        // Stall recovery: reverse off the shore, then resume.
        await setTurn(0);
        await key('KeyW', false);
        await hold('KeyS', 600);
        await key('KeyW', true);
        bestAt = Date.now(); bestDist = dist;
        heading = null; prevPos = pos;
        continue;
      }
      if (heading !== null) {
        const aim = opts.noTangent ? { x: tx, y: ty } : tangentAim(pos, tx, ty);
        const err = wrapPi(Math.atan2(aim.y - pos.y, aim.x - pos.x) - heading);
        await setTurn(err < -0.08 ? -1 : err > 0.08 ? 1 : 0);
      }
      await sleep(120);
    }
    throw new Error('sailTo timeout -> ' + tx + ',' + ty + ' pos=' + JSON.stringify(prevPos));
  } finally {
    await setTurn(0);
    await key('KeyW', false);
  }
}
async function sailTo(tx, ty, opts = {}) {
  if (opts.direct) return sailDirect(tx, ty, opts);
  let lastErr = null;
  for (let attempt = 0; attempt < 3; attempt++) {
    const pos = await boatPos();
    if (!pos) return sailDirect(tx, ty, opts);
    const route = findRoute(pos, { x: tx, y: ty });
    if (!route || route.length <= 1) {
      try { return await sailDirect(tx, ty, opts); } catch (e) { lastErr = e; continue; }
    }
    let last = { arrived: false, dialogue: null };
    let failed = false;
    for (let i = 0; i < route.length; i++) {
      const wp = route[i];
      const isLast = i === route.length - 1;
      try {
        last = await sailDirect(wp.x, wp.y, { ...opts, noTangent: true, stopDist: isLast ? (opts.stopDist || 80) : 60, timeoutMs: Math.max(45000, (opts.timeoutMs || 90000) / route.length) });
      } catch (e) { lastErr = e; failed = true; break; }
      if (last.dialogue) return last;
    }
    if (!failed) return last;
    console.log('sailTo retry ' + attempt + ' -> ' + tx + ',' + ty + ' (' + (lastErr && lastErr.message) + ')');
  }
  throw lastErr || new Error('sailTo failed -> ' + tx + ',' + ty);
}

async function openAtDock(f) {
  const rival = friends.filter(x => x.id !== f.id).sort((a, b) => Math.hypot(a.x - f.x, a.y - f.y) - Math.hypot(b.x - f.x, b.y - f.y))[0];
  let useOffset = false;
  for (let attempt = 0; attempt < 8; attempt++) {
    let tx = f.x, ty = f.y;
    if (useOffset && rival) {
      const dx = f.x - rival.x, dy = f.y - rival.y, d = Math.hypot(dx, dy) || 1;
      tx = Math.round(f.x + dx / d * 130); ty = Math.round(f.y + dy / d * 130);
    }
    const r = await sailTo(tx, ty, { stopDist: 70, wantedName: f.name, timeoutMs: 90000 });
    if (r.dialogue && r.dialogue.name === f.name) return r.dialogue;
    if (r.dialogue) await clickClose();
    await key('KeyE', true); await sleep(130); await key('KeyE', false); await sleep(350);
    const st = await state();
    if (st.open && st.name === f.name) return st;
    if (st.open) { await clickClose(); useOffset = true; }
  }
  throw new Error('dialogue with ' + f.name + ' never opened');
}
async function finishAtGiver(f, log) {
  const st = await openAtDock(f);
  if (!st.quest.includes('return to ' + f.name)) throw new Error(f.id + ' not ready at giver: quest=' + st.quest + ' dlg=' + st.text.slice(0, 60));
  const before = (await state()).pearls;
  const label = await clickPrimary();
  await sleep(350);
  const after = (await state()).pearls;
  const got = after - before;
  if (got !== f.rewardPearls) throw new Error(f.id + ' reward delta ' + got + ' != ' + f.rewardPearls);
  const st2 = await state();
  if (st2.hearts !== f.name + ' hearts: 1 of 3') throw new Error(f.id + ' hearts after finish: ' + st2.hearts);
  await clickClose();
  log.push({ friend: f.id, type: f.type, reward: got, hearts: st2.hearts });
  console.log('PASS finish ' + f.id + ' +' + got + ' label="' + label + '"');
}
async function acceptAt(f) {
  const st = await openAtDock(f);
  if (st.label !== f.name) throw new Error(f.id + ' HUD label mismatch: ' + st.label);
  const label = await clickPrimary();
  if (!label) throw new Error(f.id + ' no Accept primary (locked?) dlg=' + st.text.slice(0, 60));
  await sleep(300);
  await clickClose();
  return st;
}

async function main() {
  const targets = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
  const page = targets.find(t => t.type === 'page');
  if (!page) throw new Error('no page target on port ' + PORT);
  ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  ws.onmessage = evm => {
    const m = JSON.parse(evm.data);
    if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
    if (m.method === 'Runtime.exceptionThrown') consoleErrors.push('exception');
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') consoleErrors.push('console.error');
    if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') consoleErrors.push('log-error');
  };
  await send('Page.enable'); await send('Runtime.enable'); await send('Log.enable');
  const load = async () => { await send('Page.navigate', { url: BASE + '/index.html' }); await sleep(2200); heading = null; prevPos = null; };
  const freshLoad = async () => {
    // Navigate away first (about:blank has no save-on-unload listener), clear
    // origin storage, then boot fresh. With DRIVE_FROM, seed predecessors
    // done: write the seed, lock Storage.prototype.setItem so the game's
    // beforeunload save cannot overwrite it during the reload, then reload.
    await send('Page.navigate', { url: 'about:blank' });
    await sleep(400);
    await send('Storage.clearDataForOrigin', { originPattern: 'http://127.0.0.1:8743', storageTypes: 'local_storage' });
    await load();
    if (process.env.DRIVE_FROM) {
      const fromIdx = friends.findIndex(x => x.id === process.env.DRIVE_FROM);
      const seed = { version: 1, pearls: friends.slice(0, fromIdx).reduce((a, x) => a + x.rewardPearls, 0), winShown: false, visited: [], friends: friends.slice(0, fromIdx).map(x => ({ id: x.id, state: 'done', hearts: 1 })) };
      const seedJson = JSON.stringify(JSON.stringify(seed));
      await ev(`(() => { localStorage.setItem('eleven-friends-ocean.save.v1', ${seedJson}); const orig = Storage.prototype.setItem; Storage.prototype.setItem = function(k, v) { if (window.__seedLocked) return; return orig.call(this, k, v); }; window.__seedLocked = true; location.reload(); })()`);
      console.log('SEEDED predecessors of ' + process.env.DRIVE_FROM + ' as done, pearls=' + seed.pearls);
      await sleep(2400);
      heading = null; prevPos = null;
    }
  };

  // ===== Playthrough: all 11 in unlock (array) order, dock-to-dock =====
  await freshLoad();
  await sleep(600);
  const log = [];
  let finalPearls = 0;
  if (!process.env.DRIVE_SKIP_PLAY) {
  const t0all = Date.now();
  const startIdx = process.env.DRIVE_FROM ? friends.findIndex(x => x.id === process.env.DRIVE_FROM) : 0;
  for (const f of friends.slice(startIdx)) {
    const t0 = Date.now();
    if (f.type === 'fetch') {
      await acceptAt(f);
      for (const it of f.items) await sailTo(it.x, it.y, { stopDist: 30, timeoutMs: 120000 });
    } else if (f.type === 'deliver') {
      await acceptAt(f);
      const stc = await state();
      const dest = destFriendOf(f);
      await sailTo(dest.x, dest.y, { stopDist: 80, timeoutMs: 90000 });
      await sleep(400);
    } else if (f.type === 'race') {
      await acceptAt(f);
      let done = false;
      for (let attempt = 0; attempt < 3 && !done; attempt++) {
        for (const ring of f.rings) await sailTo(ring.x, ring.y, { stopDist: 38, timeoutMs: 90000, direct: true });
        const st = await openAtDock(f);
        if (st.quest.includes('return to ' + f.name)) { done = true; break; }
        console.log('race ' + f.id + ' not ready after rings (timer restart?) attempt ' + attempt + ' quest=' + st.quest);
        await clickClose();
        // restart: accept again if back to notMet (should stay active; reopening shows progress)
        const st2 = await openAtDock(f);
        await clickClose();
      }
      if (!done) throw new Error(f.id + ' race never ready');
      // finish inline (dialogue already at giver from probe above may be closed; reopen)
      const st3 = await openAtDock(f);
      const before = (await state()).pearls;
      await clickPrimary(); await sleep(350);
      const got = (await state()).pearls - before;
      if (got !== f.rewardPearls) throw new Error(f.id + ' race reward delta ' + got);
      const h = (await state()).hearts;
      await clickClose();
      log.push({ friend: f.id, type: f.type, reward: got, hearts: h, legSec: Math.round((Date.now() - t0) / 1000) });
      console.log('PASS finish ' + f.id + ' +' + got + ' (race)');
      continue;
    } else if (f.type === 'explore') {
      await acceptAt(f);
      for (const wp of f.waypoints) await sailTo(wp.x, wp.y, { stopDist: 55, timeoutMs: 60000 });
    } else if (f.type === 'escort') {
      await acceptAt(f);
      const dest = destFriendOf(f);
      await sailTo(dest.x, dest.y, { stopDist: 60, timeoutMs: 150000 });
      // wait for NPC to trail in (green minimap dot within 70px world of dest)
      let npcArrived = false;
      for (let w = 0; w < 120 && !npcArrived; w++) {
        await sleep(1000);
        const stp = await state();
        if (stp.open) await clickClose(); // dialogue freezes update/NPC by design: dismiss to resume
        // Arrival is game state (ready), persisted in the save on arrival.
        const savedState = await ev(`(() => { try { const s = JSON.parse(localStorage.getItem('eleven-friends-ocean.save.v1')); const f = (s.friends || []).find(x => x.id === 'sedge'); return f ? f.state : null; } catch (e) { return null; } })()`);
        if (savedState === 'ready') npcArrived = true;
        if (w % 10 === 0) console.log('escort poll ' + w + 's savedState=' + savedState);
      }
      if (!npcArrived) throw new Error('escort NPC never reached target');
      console.log('PASS escort NPC trailed to target (player+NPC both there)');
    }
    await finishAtGiver(f, log);
    log[log.length - 1].legSec = Math.round((Date.now() - t0) / 1000);
  }
  const winSt = await state();
  if (winSt.winHidden) throw new Error('win banner not shown after 11/11');
  finalPearls = winSt.pearls;
  await ev(`document.getElementById('winCloseBtn').click()`);
  await sleep(300);
  const winClosed = await ev(`document.getElementById('winBanner').classList.contains('hidden')`);
  if (!winClosed) throw new Error('win banner not dismissible');
  console.log('PASS win banner shown + dismissed; final pearls=' + finalPearls + ' totalSec=' + Math.round((Date.now() - t0all) / 1000));
  } else {
    console.log('SKIP playthrough (perf-only run)');
  }

  let perfDesktop = null, soak = null, perfMobile = null, touchResult = null;
  if (!process.env.DRIVE_SKIP_PERF) {
  // ===== Perf desktop: rAF sampler while autopilot sails =====
  const perfSample = async (label, ms) => {
    await ev(`window.__ft = []; if (!window.__rafInstalled) { window.__rafInstalled = true; window.__raf = ts => { window.__ft.push(ts); requestAnimationFrame(window.__raf); }; requestAnimationFrame(window.__raf); }`);
    const t0 = Date.now();
    const target = { x: label === 'mobile' ? 1500 : 2000, y: 400 };
    let lastErr = null;
    await key('KeyW', true);
    let ppos = null, traveled = 0;
    while (Date.now() - t0 < ms) {
      const pos = await boatPos();
      if (pos) {
        if (ppos) traveled += Math.hypot(pos.x - ppos.x, pos.y - ppos.y);
        ppos = pos;
      }
      const st = await state().catch(() => null);
      if (st && st.open) await clickClose();
      await sleep(500);
      // gentle steering pulses toward target
      if (pos && heading !== null) {
        const err = wrapPi(Math.atan2(target.y - pos.y, target.x - pos.x) - heading);
        if (err < -0.15) await hold('KeyA', 160);
        else if (err > 0.15) await hold('KeyD', 160);
      }
    }
    await key('KeyW', false);
    const ft = await ev(`window.__ft`);
    const intervals = [];
    for (let i = 1; i < ft.length; i++) intervals.push(ft[i] - ft[i - 1]);
    intervals.sort((a, b) => a - b);
    const pct = q => intervals[Math.min(intervals.length - 1, Math.floor(q * intervals.length))];
    const over33 = intervals.filter(v => v > 33.3).length / intervals.length * 100;
    console.log(`PERF ${label}: n=${intervals.length} p50=${pct(0.5).toFixed(2)}ms p95=${pct(0.95).toFixed(2)}ms p99=${pct(0.99).toFixed(2)}ms max=${intervals[intervals.length - 1].toFixed(2)}ms >33.3ms=${over33.toFixed(1)}% traveled=${Math.round(traveled)}px`);
    return { label, n: intervals.length, p50: pct(0.5), p95: pct(0.95), p99: pct(0.99), max: intervals[intervals.length - 1], over33, traveled };
  };
  await freshLoad();
  perfDesktop = await perfSample('desktop', 12000);
  // 60s soak (sailing, sampler continues from a fresh window)
  soak = await perfSample('soak', 60000);
  // Mobile emulation + touch
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await load();
  await sleep(800);
  perfMobile = await perfSample('mobile', 10000);
  touchResult = await (async () => {
    await load();
    await sleep(600);
    const rects = await ev(`(() => {
      const r = id => { const b = document.getElementById(id) || document.querySelector('[data-hold="' + id + '"]'); if (!b) return null; const q = b.getBoundingClientRect(); return { x: q.x + q.width / 2, y: q.y + q.height / 2 }; };
      return { fwd: r('forward'), left: r('left'), talk: r('talkBtn') };
    })()`);
    const before = await boatPos();
    await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: rects.fwd.x, y: rects.fwd.y, id: 1 }] });
    // hold forward until near Mira's dock (touch-only sailing), then release
    let nearDock = false;
    for (let i = 0; i < 25 && !nearDock; i++) {
      await sleep(400);
      const pos = await boatPos();
      const st0 = await state();
      if (st0.open) break;
      if (pos && Math.hypot(pos.x - 935, pos.y - 818) < 150) nearDock = true;
    }
    await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await sleep(400);
    const mid = await state();
    if (!mid.open) { await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: rects.talk.x, y: rects.talk.y, id: 1 }] }); await sleep(150); await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await sleep(400); }
    const after = await boatPos();
    const moved = before && after ? Math.hypot(after.x - before.x, after.y - before.y) : 0;
    const shot = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync('/tmp/opencode/stage7-mobile.png', Buffer.from(shot.result.data, 'base64'));
    const fin = await state();
    return { moved: Math.round(moved), dialogueOpen: fin.open, dialogueName: fin.name };
  })();
  console.log('TOUCH moved=' + touchResult.moved + 'px dialogueOpenDuringSail=' + touchResult.dialogueOpen + ' name=' + touchResult.dialogueName);
  await send('Emulation.clearDeviceMetricsOverride');
  } // DRIVE_SKIP_PERF

  console.log('CONSOLE ERRORS:', consoleErrors.length);
  console.log('PLAYTHROUGH LOG:', JSON.stringify(log));
  console.log('SUMMARY', JSON.stringify({ finalPearls, perfDesktop, soak, perfMobile, touchResult, consoleErrors: consoleErrors.length }));
  ws.close();
  if (consoleErrors.length) process.exit(1);
}
main().catch(e => { console.error('DRIVE FAIL', e.message); process.exit(1); });
