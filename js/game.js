/* The game itself: saving, walking, placing, Pip's jobs, painting, farming and the interface. */
const $ = q => document.querySelector(q), KEY = 'siri-sola-v1', calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const FRESH = () => ({
  v: 1, t: 0, coins: 600, met: false, tod: 'flow', nid: 100, basket: {},
  house: { wall: '#fff3d9', roofC: '#ff7d6b', door: '#2fb5a3', trim: '#fffaf0', roof: 'gable', siding: 'planks', paper: '#bfe6dc', paperP: 'stripes', floor: '#e0a870', floorP: 'planks' },
  items: [
    ...[['apple', -7, -7, '#ff9a7a'], ['oak', 6, -9, LEAF], ['oak', -10, -5, LEAF], ['pine', 9, -7, '#3fa67c'], ['pine', 11, -4, '#3fa67c'], ['startree', -6, 8, '#ff9ec4'], ['oak', 12, 3, LEAF], ['apple', -11, 5, '#ff9a7a'], ['pine', -3, -11, '#3fa67c'], ['bush', 4, -7, '#ff5d6b'], ['tulips', -4, -3, '#ff7d6b'], ['tulips', 3, -3, '#ffd95a'], ['daisy', -5, -2, '#fffaf0'], ['mailbox', 2, -1, '#ff7d6b'], ['post', -3, 1, '#2f6f73']].map(([k, x, z, c], i) => ({ id: i + 1, k, a: 'yard', x, z, r: 0, c, ok: 1 })),
    ...[[-1, -3], [0, -3], [-1, -2], [0, -2], [-1, -1], [0, -1], [-1, 0], [0, 0]].map(([x, z], i) => ({ id: 30 + i, k: 'path', a: 'yard', x, z, r: 0, c: '#d9d2c0', ok: 1 })),
    ...[['bed', -5, -4, 0, '#5bb8f0'], ['win', -2, 0, 0, WOOD], ['rugR', -1, -2, 0, '#ff9ec4'], ['table', 3, -4, 0, WOOD], ['tea', 3, -4, 0, '#8fdccf']].map(([k, x, z, r, c], i) => ({ id: 50 + i, k, a: 'room', x, z, r, c, ok: 1 })),
  ],
  plots: [{ x: 3, z: 1, c: 'radish', g: 41, w: 0 }, { x: 4, z: 1, c: 'carrot', g: 30, w: 0 }, { x: 5, z: 1, c: null, g: 0, w: 0 }, { x: 3, z: 2, c: 'berry', g: 50, w: 30 }, { x: 4, z: 2, c: null, g: 0, w: 0 }, { x: 5, z: 2, c: null, g: 0, w: 0 }],
});
/* while you visit someone, S is a read-only copy of their planet and yours waits in `mine` */
let mine = null, visit = null; const own = () => mine || S;
let S = FRESH(), started = false, busy = false, inSpace = true, plotT = Date.now();
const V = {}, PV = {}, renderer = new THREE.WebGLRenderer({ canvas: $('#view'), antialias: true, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; Gfx.init();

/* ---------- saving: this browser at once, and the player's own cloud slot when the page has one ---------- */
const Store = {
  doc: null, dirty: false, last: 0,
  valid: s => s && s.v === 1 && Array.isArray(s.items) && Array.isArray(s.plots) && s.house && isFinite(s.coins),
  clean(s) { const f = FRESH(), hex = c => /^#[0-9a-f]{3,8}$/i.test(c); s.house = { ...f.house, ...s.house }; s.items = s.items.filter(i => ITEMS[i.k] && hex(i.c)); s.plots = s.plots.filter(p => !p.c || CROPS[p.c]); s.pets = Pets.clean(s.pets); Library.clean(s); Heist.clean(s); Police.clean(s); King.clean(s); Quest.clean(s); Farm.clean(s); Court.clean(s); Worlds.clean(s); Trade.clean(s); Deeds.clean(s); Ember.clean(s); s.kibble = Math.max(0, +s.kibble || 0); s.basket = Object.fromEntries(Object.entries(s.basket || {}).filter(([k, n]) => good(k) && n > 0)); if (!s.sky) { s.sky = {}; if (s.tod === 'auto') s.tod = 'flow'; } return { ...f, ...s }; },
  local() { try { const s = JSON.parse(localStorage.getItem(KEY)); return this.valid(s) ? this.clean(s) : null; } catch { return null; } },
  /* an item being carried to a new spot is still yours if the page closes */
  data: () => place?.moving ? { ...S, items: [...S.items, { ...place.moving, ok: 1 }] } : S,
  save() { if (visit) { mine.away = 1; try { localStorage.setItem(KEY, JSON.stringify(mine)); } catch { } return; } growPlots(Date.now()); S.away = 0; S.t = plotT = Date.now(); this.dirty = true; try { localStorage.setItem(KEY, JSON.stringify(this.data())); } catch { } },
  /* `born` marks a planet started over: a later one always replaces an earlier one, so other tabs and devices cannot bring the old planet back */
  adopt(s) { s = this.clean(s); if (visit) mine = s; else { closeAll(); loadState(s); dressMe(); } try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { } this.dirty = false; },
  async connect() {
    try {
      const c = window.claude; if (!c?.use) return; const [db, user] = await Promise.all([c.use('db'), c.use('user')]); if (!db || !user) return; const id = await user.id(); if (!id) return; const go = () => Heist.online(db, id);
      const doc = db.doc('data/users/' + id + '/siri-sola'), snap = await doc.get(); if (snap.metadata?.fromCache) return;
      if (snap.exists) { const s = JSON.parse(JSON.stringify(snap.data())); if (this.valid(s) && (s.born || 0) > (own().born || 0)) this.adopt(s); else if (this.valid(s) && (s.born || 0) === (own().born || 0) && s.t > (own().t || 0) + 2000) { if (!started) loadState(this.clean(s)); else return ask('A newer save of your planet was found from another device.', 'Load it', () => { if (visit) mine = this.clean(s); else loadState(this.clean(s)); this.doc = doc; go(); }, 'Keep this one', () => { this.doc = doc; this.dirty = true; go(); }); } }
      this.doc = doc; if (!visit && S.t && (S.away || !(snap.exists && (snap.data().born || 0) === (S.born || 0) && snap.data().t >= S.t))) this.dirty = true; go();
    } catch { } finally { this.settled = true; }
  },
  async push(now) { if (visit || this.fails > 3 || !this.doc || !this.dirty || this.busy || now - this.last < 6000) return; this.last = now; this.dirty = false; this.busy = true; try { const snap = await this.doc.get(), c = snap.exists && snap.data(); if (c && (c.born || 0) > (own().born || 0)) { this.adopt(JSON.parse(JSON.stringify(c))); this.busy = false; return; } if (visit) { this.dirty = true; this.busy = false; return; } await this.doc.set(JSON.parse(JSON.stringify(this.data()))); } catch { this.dirty = true; this.fails = (this.fails || 0) + 1; } this.busy = false; },
};
const save = () => Store.save();
const shopping = () => !$('#petShop').hidden || !$('#trade').hidden;
function closeAll() { Library.close(); Trade.close(); $('#petPanel').hidden = $('#petShop').hidden = $('#fishlog').hidden = true; if (place) cancelPlace(); if (talk.on) closeTalk(); select(null); $('#market').hidden = true; mode = null; tool = null; }
addEventListener('storage', e => { if (e.key !== KEY || !e.newValue) return; try { const s = JSON.parse(e.newValue); if (Store.valid(s) && (s.born || 0) > (own().born || 0)) Store.adopt(s); } catch { } });
/* wipes the player's own planet in this browser and in their account. Name and sky choices stay */
function startOver() {
  if (!inSpace || Space.dive || busy) return; const old = own(), s = { ...FRESH(), born: Date.now(), name: old.name, sky: { ...old.sky }, tod: old.tod };
  loadState(s); dressMe(); save(); Store.last = -1e9; Store.fails = 0; Store.push(performance.now()); nearbyList(); toast('Your new planet is ready. Fly down to begin!'); Sound.play('done');
}

/* ---------- the grid ---------- */
const Occ = { yard: new Map(), room: new Map(), village: new Map(), king: new Map(), quest: new Map() }, ck = (x, z) => x + ',' + z, inRect = (r, x, z) => x >= r.x && x < r.x + r.w && z >= r.z && z < r.z + r.d;
const dims = (k, r) => { const d = ITEMS[k]; return r % 2 ? [d.d, d.w] : [d.w, d.d]; };
const cellsOf = i => { const [w, d] = dims(i.k, i.r), o = []; if (ITEMS[i.k].layer === 'wall') { for (let a = 0; a < w; a++) o.push(['w' + (i.x + a), 0]); return o; } for (let a = 0; a < w; a++) for (let b = 0; b < d; b++) o.push([i.x + a, i.z + b]); return o; };
const layerOf = k => ITEMS[k].layer || 'floor';
function reindex() { for (const a of ['yard', 'room']) Occ[a].clear(); for (const i of S.items) for (const [x, z] of cellsOf(i)) { const k = ck(x, z), c = Occ[i.a].get(k) || {}; c[layerOf(i.k)] = i; Occ[i.a].set(k, c); } for (const p of S.plots) { const k = ck(p.x, p.z), c = Occ.yard.get(k) || {}; c.plot = p; Occ.yard.set(k, c); } for (const i of S.items) if (layerOf(i.k) === 'small' && V[i.id]) V[i.id].g.position.y = smallY(i); growWhere(); }
const _v = new THREE.Vector3(), _far = new THREE.Vector3(0, -99, 99);
/* grass keeps clear of paths, beds, buildings and furniture */
function growWhere() { Grass.paint('yard', (x, z) => { const i = Math.floor(x), j = Math.floor(z), c = at('yard', i, j), r = (q, m) => x > q.x - m && x < q.x + q.w + m && z > q.z - m && z < q.z + q.d + m; if (c.plot || c.rug || r(HOUSE, -.2) || Math.hypot(x - HUT.x - 1.5, z - HUT.z - 1) < 1.35 || Math.hypot(x - PAD.x - 1, z - PAD.z - 1) < 1.25 || r(STALL, -.1) || Trade.spotY && r(Trade.rect('yard'), 0) || Math.abs(x) < .95 && z > 14.2) return 0; const f = c.floor; return f && !ITEMS[f.k].soft && !ITEMS[f.k].tree ? .25 : Math.abs(x) < .7 && z < HOUSE.z + HOUSE.d + .5 ? 0 : 1; }); }
const at = (a, x, z) => Occ[a].get(ck(x, z)) || {};
const smallY = i => { const f = at(i.a, i.x, i.z).floor; return f && ITEMS[f.k].top || 0; };
const fixed = (a, x, z) => a === 'room' ? false : a === 'village' || a === 'king' ? (a === 'king' ? SOLID_K : SOLID_V).some(q => inRect(q, x, z)) || a === 'king' && Trade.hits(a, x, z) : inRect(HOUSE, x, z) || inRect(HUT, x, z) || inRect(PAD, x, z) || inRect(STALL, x, z) || Trade.hits('yard', x, z);
const cellOk = (a, x, z) => a === 'room' ? x >= -RX && x < RX && z >= -RZ && z < RZ && !(z === RZ - 1 && (x === -1 || x === 0)) : !fixed(a, x, z) && [[0, 0], [1, 0], [0, 1], [1, 1]].every(([p, q]) => shore(x + p, z + q) < -.25);
const solid = (a, x, z) => { const f = at(a, x, z).floor; return f && f.ok && !ITEMS[f.k].soft; };
const walkable = (a, x, z) => a === 'quest' ? Quest.can(x, z) : PLANETS[a] ? Worlds.can(a, x, z) : a === 'room' ? x >= -RX && x < RX && z >= -RZ && z < RZ && !solid(a, x, z) : (shore(x + .5, z + .5) < 1.9 || onJetty(x + .5, z + .5)) && !fixed(a, x, z) && !solid(a, x, z);
function canPlace(k, a, x, z, r) {
  const L = layerOf(k), d = ITEMS[k]; if (a === 'yard' ? d.at === 'in' : d.at === 'out') return false;
  if (L === 'wall') { for (let i = 0; i < d.w; i++) if (x + i < -RX || x + i >= RX || at('room', 'w' + (x + i), 0).wall) return false; return true; }
  return cellsOf({ k, x, z, r }).every(([i, j]) => { if (!cellOk(a, i, j) && !(a === 'yard' && L === 'rug' && !fixed(a, i, j) && shore(i + .5, j + .5) < -.2)) return false; const c = at(a, i, j); if (a === 'yard' && z === HOUSE.z + HOUSE.d && L === 'floor' && (i === -1 || i === 0)) return false; if (L === 'rug') return !c.rug && !c.plot; if (L === 'small') return !c.small && !c.plot && (!c.floor || c.floor.ok && ITEMS[c.floor.k].top); return !c.floor && !c.plot && (!c.small || d.top); });
}
/* breadth-first path over tiles; goal is a test on a tile */
function findPath(a, sx, sz, goal) {
  const s = [Math.floor(sx), Math.floor(sz)], q = [s], from = new Map([[ck(...s), null]]);
  for (let h = 0; h < q.length && h < 3000; h++) { const c = q[h]; if (goal(c[0], c[1])) { const p = []; for (let n = c; n; n = from.get(ck(...n))) p.unshift({ x: n[0] + .5, z: n[1] + .5 }); return p; }
    for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const x = c[0] + i, z = c[1] + j, k = ck(x, z); if (from.has(k) || !walkable(a, x, z) || i && j && (!walkable(a, c[0] + i, c[1]) || !walkable(a, c[0], c[1] + j))) continue; from.set(k, c); q.push([x, z]); } }
  return null;
}
const beside = cells => { const set = new Set(cells.map(c => ck(...c))); return (x, z) => !set.has(ck(x, z)) && (set.has(ck(x + 1, z)) || set.has(ck(x - 1, z)) || set.has(ck(x, z + 1)) || set.has(ck(x, z - 1))); };
const midOf = i => { const [w, d] = dims(i.k, i.r); return ITEMS[i.k].layer === 'wall' ? { x: i.x + w / 2, z: -RZ + .02 } : { x: i.x + w / 2, z: i.z + d / 2 }; };

/* ---------- item display ---------- */
const BLUE = ghostMat('#5bc3ff'), GOOD = ghostMat('#7dff9a'), BAD = ghostMat('#ff6a5a');
function show(i) {
  hide(i.id); const g = new THREE.Group(), m = midOf(i), v = V[i.id] = { g, i, pop: 1 }, L = layerOf(i.k); g.position.set(m.x, L === 'wall' ? 2 : L === 'small' ? smallY(i) : 0, m.z); g.rotation.y = L === 'wall' ? 0 : -i.r * Math.PI / 2;
  if (i.ok) { v.m = itemMesh(i.k, i.c); g.add(v.m); if (ITEMS[i.k].light) { const d = glowDisc(5 * ITEMS[i.k].light); if (L === 'wall') { d.rotation.x = Math.PI / 2; d.position.set(0, .2, .02); } g.add(d); } }
  else { // building site: hologram, pegs and rope
    v.ghost = itemMesh(i.k, i.c, false, BLUE); g.add(v.ghost); if (L !== 'wall') { const k = new Kit(), d = ITEMS[i.k], w = d.w / 2 - .05, e = d.d / 2 - .05; for (const x of [-w, w]) for (const z of [-e, e]) k.box(.09, .3, .09, WOOD, x, 0, z, { r: .02 }); for (const z of [-e, e]) k.box(w * 2, .035, .035, '#ff7d6b', 0, .2, z, { r: .01 }); for (const x of [-w, w]) k.box(.035, .035, e * 2, '#ff7d6b', x, .2, 0, { r: .01 }); v.site = k.mesh(); g.add(v.site); } }
  World[i.a].add(g);
}
function hide(id) { const v = V[id]; if (!v) return; v.g.parent?.remove(v.g); if (v.fresh) v.m?.geometry.dispose(); delete V[id]; }
const SOIL = new THREE.Color('#a8734a'), WET = new THREE.Color('#6b432a'); let soilGeo;
function showPlot(p) {
  const id = ck(p.x, p.z), o = PV[id]; if (o) World.yard.remove(o.g);
  soilGeo ||= (() => { const k = new Kit(); k.box(.98, .12, .98, '#dddddd', 0, -.04, 0, { r: .05 }); for (const x of [-.3, 0, .3]) k.box(.2, .09, .86, WHITE, x, .06, 0, { r: .045 }); return k.geo(); })();
  const g = new THREE.Group(), s = new THREE.Mesh(soilGeo, paintMat('#a8734a')); s.receiveShadow = true; s.frustumCulled = false; g.add(s); g.position.set(p.x + .5, 0, p.z + .5); World.yard.add(g);
  const v = PV[id] = { g, s, p, st: -1 }, k = new Kit(); k.sph(.11, '#4fb9f5', 0, 0, 0, { glow: .5 }); k.cone(.09, .16, '#4fb9f5', 0, .05, 0, { glow: .5 }); v.drop = k.mesh(MAT, false); const q = new Kit(); q.star(.13, .05, GOLD, 0, 0, 0, { glow: 1 }); v.star = q.mesh(MAT, false); g.add(v.drop, v.star); return v;
}
const stageOf = p => p.g >= CROPS[p.c].sec ? 3 : p.g > CROPS[p.c].sec * .6 ? 2 : p.g > CROPS[p.c].sec * .22 ? 1 : 0;
function growPlots(now) {
  const dt = clamp((now - plotT) / 1000, 0, 86400 * 30), fast = Court.has('grow') ? Math.min(2, 1 + 2 / Math.max(dt, 2)) : 1; plotT = now;
  for (const p of S.plots) {
    const v = PV[ck(p.x, p.z)]; if (!v) continue; const wetBy = S.items.some(i => i.k === 'sprinkler' && i.ok && Math.max(Math.abs(i.x - p.x), Math.abs(i.z - p.z)) <= 2);
    if (p.c) { const u = wetBy ? dt : Math.min(dt, p.w); p.g = Math.min(CROPS[p.c].sec, p.g + u * fast); } p.w = Math.max(0, p.w - dt); const wet = wetBy || p.w > 0, st = p.c ? stageOf(p) : -1;
    if (st !== v.st) { if (v.crop) { v.g.remove(v.crop); v.crop = null; } if (st >= 0) { v.crop = new THREE.Mesh(geoCache['crop' + p.c + st] ||= cropGeo(p.c, st), MAT); v.crop.castShadow = true; v.crop.frustumCulled = false; v.crop.position.y = .1; v.g.add(v.crop); v.pop = 0; } v.st = st; }
    v.s.material.color.lerp(wet ? WET : SOIL, .12); v.dry = p.c && st < 3 && !wet; v.drop.visible = !!v.dry; v.star.visible = st === 3; const y = 1 + Math.sin(U.uT.value * 3 + p.x) * .06; v.drop.position.y = y; v.star.position.y = y + .3; v.star.rotation.y = U.uT.value * 2;
    if (v.crop) { v.pop = Math.min(1, (v.pop || 0) + .06); const e = v.pop, b = 1 + Math.sin(e * Math.PI) * .3; v.crop.scale.set(mix(.4, 1, e) * b, mix(.3, 1, e) / Math.sqrt(b), mix(.4, 1, e) * b); }
  }
}

/* ---------- you and Pip ---------- */
const me = makePlayer(), pip = makePip(); me.path = []; pip.path = []; pip.area = 'yard'; me.todo = []; me.vis = true;
function put(P, x, z, face) { P.g.position.set(x, groundY(x, z), z); if (face !== undefined) { P.face = face; P.g.rotation.y = face; } }
const home = () => ({ x: HUT.x + 1.5, z: HUT.z + HUT.d + .7 });
function walkPath(P, dt, sp) {
  P.speed = 0; if (!P.path.length) return true; const t = P.path[0], p = P.g.position, dx = t.x - p.x, dz = t.z - p.z, d = Math.hypot(dx, dz), st = sp * dt; P.face = Math.atan2(dx, dz); P.speed = sp;
  if (d <= st + .04) { p.x = t.x; p.z = t.z; P.path.shift(); } else { p.x += dx / d * st; p.z += dz / d * st; } p.y = World.area !== 'room' ? groundY(p.x, p.z) : 0; return false;
}
const faceTo = (P, x, z) => { P.face = Math.atan2(x - P.g.position.x, z - P.g.position.z); };
const act = (P, a, tool) => { if (P.act !== a) P.actT = 0; P.act = a; setTool(P, tool); };

let jobs = [], job = null, jt = 0, barkT = 0;
const nParts = v => v.m.geometry.userData.ends.length;
function finishBuild(i, quiet) { i.ok = 1; show(i); reindex(); if (!quiet) { const m = midOf(i); World.fx.burst(m.x, ITEMS[i.k].layer === 'wall' ? 2 : .5, m.z, ['#ffd95a', '#ff7d6b', '#8fdccf', '#ffffff'], 20, { up: 4, sp: 2 }); V[i.id].pop = 0; Sound.play('done'); } unstick(); save(); }
/* if something was just built on a person, hop them to the nearest free tile */
function unstick() { for (const P of [me, pip]) { const p = P.g.position, x = Math.floor(p.x), z = Math.floor(p.z), a = World.area; if (P === pip && pip.area !== a || walkable(a, x, z)) continue; let b = null, bd = 1e9; for (let i = -5; i <= 5; i++) for (let j = -5; j <= 5; j++) if (walkable(a, x + i, z + j) && i * i + j * j < bd) { bd = i * i + j * j; b = [x + i + .5, z + j + .5]; } if (b) { p.x = b[0]; p.z = b[1]; P.path = []; P.hop = 1; } } }
function paintDone(j) { j.done = true; }
function pipUpdate(dt, now) {
  const inn = World.area === 'room', here = pip.area === World.area, p = pip.g.position; pip.g.visible = here; jt += dt;
  if (!here) { if (jobs.some(j => j.a === World.area)) { pip.area = World.area; World[World.area].add(pip.g); pip.path = []; if (inn) { put(pip, .1, RZ - .4, Math.PI); say(pick(['Knock knock! Pip here.', 'Coming in, tools and all!'])); } else put(pip, 0, HOUSE.z + HOUSE.d + .5, 0); } else return; }
  if (!job) {
    job = jobs.find(j => j.a === World.area) || null; jt = 0;
    if (job) {
      job.st = 'go'; act(pip, null, 'box'); let goal;
      if (job.type === 'build') { job.i = S.items.find(i => i.id === job.id); if (!job.i || job.i.ok) { jobs = jobs.filter(j => j !== job); job = null; return; } const cs = ITEMS[job.i.k].layer === 'wall' ? cellsOf(job.i).map(([w]) => [+w.slice(1), -RZ - 1]) : cellsOf(job.i); goal = beside(cs); job.m = midOf(job.i); }
      else if (inn) { goal = (x, z) => z === -RZ + 1 || z === -RZ; job.m = { x: 0, z: -RZ }; } else { goal = (x, z) => z === HOUSE.z + HOUSE.d && x === (Math.random() < .5 ? 1 : -2); job.m = { x: 0, z: HOUSE.z + HOUSE.d }; }
      pip.path = findPath(World.area, p.x, p.z, goal) || findPath(World.area, p.x, p.z, (x, z) => Math.hypot(x + .5 - job.m.x, z + .5 - job.m.z) < 2.6) || [];
      if (!pip.path.length && !goal(Math.floor(p.x), Math.floor(p.z)) && Math.hypot(p.x - job.m.x, p.z - job.m.z) > 3) { World.fx.burst(p.x, .5, p.z, ['#fff'], 12, { g: -1, grow: 1, size: .22 }); }
      if (barkT < now) { say(pick(job.type === 'build' ? ['On it!', 'One ' + ITEMS[job.i.k].n.toLowerCase() + ', coming up!', 'Ooh, good spot!', 'Leave it to me!'] : ['Fresh coat, coming up!', 'I love this colour!', 'Brush time!'])); barkT = now + 5000; }
    } else { // nothing to do
      if (inn) { if (walkPath(pip, dt, 2.6) && !pip.act) { if (Math.hypot(p.x, p.z - RZ + .5) < .9) { pip.area = 'yard'; World.yard.add(pip.g); const h = home(); put(pip, h.x, h.z, .4); } else { pip.path = findPath('room', p.x, p.z, (x, z) => z === RZ - 1 && (x === 0 || x === -1)) || []; if (!pip.path.length) { pip.area = 'yard'; World.yard.add(pip.g); const h = home(); put(pip, h.x, h.z, .4); } } } }
      else if (walkPath(pip, dt, 2)) { pip.wait = (pip.wait ?? 2) - dt; if (pip.act !== 'talk' && pip.act !== 'wave') act(pip, null); if (pip.wait < 0) { pip.wait = 3 + Math.random() * 5; const h = home(), a = Math.floor(h.x + (Math.random() - .3) * 6), b = Math.floor(h.z + Math.random() * 4); if (Math.random() < .6 && walkable('yard', a, b)) pip.path = findPath('yard', p.x, p.z, (x, z) => x === a && z === b) || []; else pip.face = Math.random() * 1.2 - .3; } }
      if (pip.act === 'cheer' && pip.actT > .9) act(pip, null); return;
    }
  }
  if (job.st === 'go') { if (walkPath(pip, dt, 4.6)) { job.st = 'work'; jt = 0; job.hits = 0; faceTo(pip, job.m.x, job.m.z); const b = job.type === 'build'; act(pip, b ? 'hammer' : 'brush', b ? 'hammer' : 'brush'); if (b) { const v = V[job.id]; v.m = itemMesh(job.i.k, job.i.c, true); v.fresh = true; v.m.geometry.setDrawRange(0, 0); v.m.children.forEach(c => c.visible = false); v.g.add(v.m); job.n = clamp(Math.ceil(nParts(v) / 5), 4, 9); if (job.quick) job.n = 3; if (ITEMS[job.i.k].layer === 'rug') job.n = 2; } else beginPaint(job); } return; }
  if (job.st === 'work') {
    if (job.type === 'build') {
      const h = Math.floor(jt * 2.6); if (h > job.hits) { job.hits = h; const v = V[job.id], e = v.m.geometry.userData.ends, n = Math.min(e.length, Math.ceil(e.length * h / job.n)); v.m.geometry.setDrawRange(0, e[n - 1]); v.squash = 1; Sound.play('hit'); const wy = ITEMS[job.i.k].layer === 'wall' ? 1.8 : .35; World.fx.burst(job.m.x, wy, job.m.z, ['#fff3d9', '#e9d5b4', '#ffd95a'], 7, { up: 2.4, sp: 1.9, size: .09 }); World.fx.burst(job.m.x, .2, job.m.z, ['#ffffff'], 3, { g: -.6, up: .5, sp: 1.2, grow: 1, size: .16 });
        if (h >= job.n) { finishBuild(job.i); endJob(); } }
    } else { const t = clamp(jt / 2.4, 0, 1); stepPaint(job, t); if (Math.floor(jt * 4) > job.hits) { job.hits++; Sound.play('brush'); World.fx.burst(p.x + Math.sin(pip.face) * .6, 1.1, p.z + Math.cos(pip.face) * .6, [job.c || '#fff', lt(job.c || '#ffffff', .4)], 6, { up: 1.6, sp: 1 }); } if (t >= 1) { Sound.play('done'); World.fx.burst(p.x, 1.6, p.z, ['#ffd95a', job.c || '#fff', '#fff'], 18, { up: 4, sp: 2.4 }); endJob(); save(); } }
  }
}
function endJob() { jobs = jobs.filter(j => j !== job); job = null; act(pip, 'cheer'); jobChip(); if (!jobs.length && barkT < performance.now() + 2500) { say(pick(['All done!', 'Ta-da!', 'Looking lovely!', 'Not bad, if I say so myself!'])); barkT = performance.now() + 5000; } }
/* anything still queued in the place you just left gets finished for you */
function flushJobs(area) { for (const j of jobs.filter(j => j.a === area)) { if (j.type === 'build') { const i = S.items.find(q => q.id === j.id); if (i && !i.ok) finishBuild(i, true); } else { beginPaint(j); stepPaint(j, 1); } } jobs = jobs.filter(j => j.a !== area); job = null; act(pip, null); pip.path = []; jobChip(); }
let shown = {};
function beginPaint(j) { j.from = shown[j.part]; shown[j.part] = j.v; if (j.style) { if (j.a === 'yard') World.setHouse(shown); else World.setPattern(shown); j.pop = 1; } }
function stepPaint(j, t) { if (j.style) { if (j.a === 'yard') World.house.scale.set(1, 1 + Math.sin(Math.min(1, t * 3) * Math.PI) * .06, 1); return; } const m = { wall: World.hm.wall, roofC: World.hm.roof, door: World.hm.door, trim: World.hm.trim }[j.part]?.material || (j.part === 'paper' ? World.paperM : World.floorM); m.color.set(j.from).lerp(_c.set(j.v), ease(t)); }
function paintJob(part, v, style) { if (S.house[part] === v) return; const a = ['paper', 'paperP', 'floor', 'floorP'].includes(part) ? 'room' : 'yard'; S.house[part] = v; jobs = jobs.filter(j => j === job || j.part !== part); jobs.push({ type: 'paint', a, part, v, style, c: style ? '#ffd95a' : v }); Sound.play('pick'); jobChip(); save(); drawer(); }

/* ---------- placing ---------- */
let mode = null, place = null, sel = null, tool = null, tab = {}, ghost = null, hover = null;
const paid = k => S.loot?.[k] ? S.loot : S.bag?.[k] ? S.bag : null; // stolen, or bought on another planet: free to put down
function startPlace(k, c, moving, r = 0) {
  if (!moving && !paid(k) && S.coins < ITEMS[k].p) { toast('You need ' + (ITEMS[k].p - S.coins) + ' more coins. Sell some crops at the market stall.'); Sound.play('no'); return; }
  select(null); place = { k, c: c || ITEMS[k].c, r, x: null, z: 0, moving, free: !moving && !!paid(k) }; ghostMesh(); Sound.play('pick'); const p = World.area === 'room' ? { x: 0, z: 0 } : { x: World.focus.x, z: World.focus.z + 1 }; aim(p, true); placeBar();
}
function ghostMesh() { if (ghost) ghost.parent?.remove(ghost); ghost = new THREE.Group(); ghost.add(itemMesh(place.k, place.c)); ghost.tint = itemMesh(place.k, place.c, false, GOOD); ghost.tint.scale.setScalar(1.015); ghost.add(ghost.tint); World[World.area].add(ghost); if (place.x !== null) aim(null); }
function aim(p, first) {
  const L = layerOf(place.k), [w, d] = dims(place.k, place.r); if (p) { place.x = Math.round(p.x - w / 2); place.z = L === 'wall' ? 0 : Math.round(p.z - d / 2); if (World.area === 'room') { place.x = clamp(place.x, -RX, RX - w); if (L !== 'wall') place.z = clamp(place.z, -RZ, RZ - d); } }
  if (first && !canPlace(place.k, World.area, place.x, place.z, place.r)) { let b = null, bd = 1e9; for (let i = -9; i < 10; i++) for (let j = -9; j < 10; j++) if (i * i + j * j < bd && canPlace(place.k, World.area, place.x + i, L === 'wall' ? 0 : place.z + j, place.r)) { bd = i * i + j * j; b = [place.x + i, L === 'wall' ? 0 : place.z + j]; } if (b) [place.x, place.z] = b; }
  place.ok = canPlace(place.k, World.area, place.x, place.z, place.r); const i = { ...place, a: World.area }, m = midOf(i); ghost.want = new THREE.Vector3(m.x, L === 'wall' ? 2 : L === 'small' ? smallY(i) : 0, m.z); if (first) ghost.position.copy(ghost.want); ghost.rotation.y = L === 'wall' ? 0 : -place.r * Math.PI / 2; const q = place.ok ? GOOD : BAD; ghost.tint.traverse(o => { if (o.material) o.material = q; }); $('#putBtn').disabled = !place.ok;
}
function rotate() { if (!place || layerOf(place.k) === 'wall') return; const m = midOf(place); place.r = (place.r + 1) % 4; aim(m); Sound.play('tap'); }
function confirmPlace() {
  if (!place) return; if (!place.ok) { Sound.play('no'); toast(World.area === 'room' ? 'Something is in the way there.' : 'Pip needs clear grass for that.'); return; }
  const mv = place.moving, i = { id: S.nid++, k: place.k, a: World.area, x: place.x, z: place.z, r: place.r, c: place.c, ok: 0 }; if (mv ? mv.hot : S.loot?.[place.k]) i.hot = 1; if (!mv) { const b = paid(place.k); if (b) { if (--b[place.k] <= 0) delete b[place.k]; } else spend(ITEMS[place.k].p); } S.items.push(i); reindex(); show(i); jobs.push({ type: 'build', a: i.a, id: i.id, quick: !!mv }); Sound.play('place'); jobChip(); save();
  if (mv || (place.free || ITEMS[place.k].shop || S.coins < ITEMS[place.k].p) && !paid(place.k)) endPlace(); else aim(null);
}
function endPlace() { if (place?.moving) { const i = { ...place.moving, id: S.nid++, ok: 1 }; if (!S.items.some(q => q.from === place.moving.id) && place.back) { S.items.push(i); reindex(); show(i); save(); } } place = null; ghost?.parent?.remove(ghost); ghost = null; placeBar(); drawer(); }
function cancelPlace() { if (place?.moving) place.back = true; endPlace(); }
function removeItem(i) { hide(i.id); S.items = S.items.filter(q => q !== i); jobs = jobs.filter(j => j.id !== i.id || j === job); if (job?.id === i.id) { jobs = jobs.filter(j => j !== job); job = null; act(pip, null); } reindex(); jobChip(); }
function select(i) { sel = i; const e = $('#itemMenu'); e.hidden = !i; if (!i) return; Sound.play('tap'); const d = ITEMS[i.k]; $('#imName').textContent = d.n; $('#imSell').lastChild.textContent = 'Sell for ' + d.p; $('#imSw').innerHTML = swatches(i.c, 'recolor'); if (V[i.id]) V[i.id].squash = 1; }

/* ---------- farming ---------- */
function farmAt(x, z) {
  const c = at('yard', x, z), p = c.plot, t = tool; let what = null;
  if (p) { const v = PV[ck(x, z)]; if (p.c && stageOf(p) === 3) what = 'harvest'; else if (t === 'dig') what = 'dig'; else if (p.c && v?.dry) what = 'water'; else if (!p.c && CROPS[t]) what = 'plant'; else if (p.c && t === 'can') what = 'water'; else { toast(p.c ? CROPS[p.c].n + ': ripe in about ' + ago(CROPS[p.c].sec - p.g) + ' if it stays watered.' : 'Pick some seeds from the farm menu to plant here.'); if (!p.c && !mode) setMode('farm'); return; } }
  else { if (!(t === 'hoe' || CROPS[t])) return false; if (!cellOk('yard', x, z) || c.floor || c.rug || z === HOUSE.z + HOUSE.d && (x === -1 || x === 0)) { toast('The soil needs open grass.'); Sound.play('no'); return; } what = 'till'; }
  if (what === 'plant' && S.coins < CROPS[t].cost) { toast('Not enough coins for ' + CROPS[t].n.toLowerCase() + ' seeds.'); Sound.play('no'); return; }
  me.todo.push({ what, x, z, t }); if (what === 'till' && CROPS[t]) me.todo.push({ what: 'plant', x, z, t }); mark(x, z);
}
const ago = s => s < 90 ? Math.max(1, Math.ceil(s)) + ' seconds' : Math.ceil(s / 60) + ' minutes';
const DUR = { till: 1.05, plant: .55, water: .95, harvest: .85, dig: .8 };
function doFarm(a) {
  const c = at('yard', a.x, a.z), p = c.plot, X = a.x + .5, Z = a.z + .5, fx = World.fx;
  if (a.what === 'till' && !p && !c.floor && !c.rug) { const n = { x: a.x, z: a.z, c: null, g: 0, w: 0 }; S.plots.push(n); reindex(); showPlot(n); fx.burst(X, .1, Z, ['#a8734a', '#8a5a38', '#7cc652'], 14, { up: 3 }); Sound.play('dig'); }
  if (a.what === 'plant' && p && !p.c && S.coins >= CROPS[a.t].cost) { spend(CROPS[a.t].cost); p.c = a.t; p.g = 0; fx.burst(X, .4, Z, [LEAF, '#fff3d9'], 7); Sound.play('pop'); }
  if (a.what === 'water' && p) { p.w = p.c ? CROPS[p.c].sec * .55 + 2 : 30; Sound.play('pop'); }
  if (a.what === 'harvest' && p?.c) { const k = p.c; S.basket[k] = (S.basket[k] || 0) + 1; p.c = null; p.g = 0; fx.burst(X, .6, Z, [CROPS[k].c, '#ffd95a', '#fff'], 16, { up: 3.6 }); Sound.play('done'); holdUp(k); hud(); basketPop(); }
  if (a.what === 'dig' && p) { S.plots = S.plots.filter(q => q !== p); World.yard.remove(PV[ck(a.x, a.z)].g); delete PV[ck(a.x, a.z)]; reindex(); fx.burst(X, .1, Z, ['#a8734a', '#7cc652'], 10); Sound.play('dig'); }
  save();
}
function holdUp(k, t = 1.1) { me.hold.clear(); const q = new Kit(); produce(q, k, .1, 1.7); me.hold.add(q.mesh()); me.holdT = t; act(me, 'lift'); }
let marks = []; function mark(x, z) { const k = new Kit(); k.tor(.42, .03, WHITE, 0, .1, 0, { rx: 1.5708, glow: .6 }); const m = k.mesh(MAT, false); m.position.set(x + .5, 0, z + .5); World.yard.add(m); marks.push({ m, x, z }); }

const keys = {}; let doing = null;
function meUpdate(dt) {
  const p = me.g.position, inn = World.area === 'room', a = World.area; if (Fishing.on) { me.speed = 0; if (Fishing.on.st !== 'reel' && ['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].some(k => keys[k])) Fishing.stop(); else return; } if (me.holdT > 0) { me.holdT -= dt; if (me.holdT <= 0) { me.hold.clear(); act(me, null); } me.speed = 0; return; }
  if (Boat.on) return Boat.steer(dt); if (Ember.fly) return Ember.soar(dt); if (Ride.on) return Ride.steer(dt); if (Bowl.on || Deeds.lock) { me.speed = 0; return; }
  if (Quest.shove || World.area === 'quest' && Quest.L.dig > 0) { me.speed = 0; return; }
  if (busy || talk.on || Library.up() || !$('#wardrobe').hidden || shopping()) { me.speed = 0; return; }
  let x = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0), z = (keys.s || keys.arrowdown ? 1 : 0) - (keys.w || keys.arrowup ? 1 : 0);
  if (x || z) {
    me.path = []; me.then = null; me.todo = []; doing = null; clearMarks(); act(me, null); pan.set(0, 0, 0); const L = Math.hypot(x, z), sp = 4.3 * Court.pace, v = sp * dt; me.speed = sp; me.face = Math.atan2(x, z); const free = (X, Z) => { const r = .2; for (const i of [-r, r]) for (const j of [-r, r]) if (!walkable(a, Math.floor(X + i), Math.floor(Z + j))) return false; return true; }, stuck = !free(p.x, p.z), nx = p.x + x / L * v, nz = p.z + z / L * v;
    if (inn && nz > RZ - .22 && Math.abs(p.x) < 1.1) { leaveHouse(); return; } if (a === 'yard' && z < 0 && Math.abs(p.x) < .7 && p.z < HOUSE.z + HOUSE.d + .32 && p.z > HOUSE.z + HOUSE.d - .5) { enterHouse(); return; }
    if (stuck || free(nx, p.z)) p.x = nx; if (stuck || free(p.x, nz)) p.z = nz; p.y = inn ? 0 : groundY(p.x, p.z); if (stuck && !walkable(a, Math.floor(p.x), Math.floor(p.z))) unstick();
    me.stp = (me.stp || 0) + dt; if (me.stp > .3) { me.stp = 0; Sound.play('step'); if (!inn) World.fx.burst(p.x, p.y + .05, p.z, ['#fffaf0'], 2, { g: -.4, up: .3, sp: .4, grow: 1, size: .07 }); } return;
  }
  if (doing) { me.speed = 0; doing.el += dt; if (doing.what === 'water' && Math.random() < dt * 40) World.fx.burst(mix(p.x, doing.x + .5, .75), .75, mix(p.z, doing.z + .5, .75), ['#7fd4ff', '#bfeaff'], 1, { up: .3, sp: .35, g: 6, size: .06 }); if (doing.el > DUR[doing.what]) { act(me, null); doFarm(doing); clearMarks(doing); doing = null; } return; }
  if (!walkPath(me, dt, 4.6 * Court.pace)) { me.stp = (me.stp || 0) + dt; if (me.stp > .3) { me.stp = 0; Sound.play('step'); } return; }
  if (me.then) { const f = me.then; me.then = null; f(); return; }
  if (me.todo.length) { const t = me.todo[0]; if (Math.hypot(p.x - t.x - .5, p.z - t.z - .5) < 1.55 && (Math.floor(p.x) !== t.x || Math.floor(p.z) !== t.z)) { me.todo.shift(); doing = { ...t, el: 0 }; faceTo(me, t.x + .5, t.z + .5); act(me, { till: 'hoe', dig: 'hoe', water: 'water', plant: 'water', harvest: 'water' }[t.what], { till: 'hoe', dig: 'hoe', water: 'can' }[t.what]); if (t.what === 'water') Sound.play('water'); } else { const q = findPath('yard', p.x, p.z, beside([[t.x, t.z]])); if (q && q.length) me.path = q; else { me.todo.shift(); clearMarks(t); } } }
}
function clearMarks(t) { marks = marks.filter(m => { if (t && (m.x !== t.x || m.z !== t.z || me.todo.some(q => q.x === t.x && q.z === t.z))) return true; World.yard.remove(m.m); m.m.geometry.dispose(); return false; }); }
function goTo(goal, then) { const p = me.g.position, q = findPath(World.area, p.x, p.z, goal); me.todo = []; doing = null; clearMarks(); act(me, null); if (!q) { if (then) toast('You can’t reach that from here.'); return; } me.path = q.length > 1 ? q.slice(1) : q; me.then = then; }

/* ---------- moving between places ---------- */
const wait = ms => new Promise(r => setTimeout(r, ms));
async function wipe(kind, mid) { busy = true; const w = $('#wipe'); w.className = kind + ' in'; await wait(calm ? 150 : 620); await mid(); w.className = kind + ' out'; await wait(calm ? 150 : 620); w.className = ''; busy = false; }
const AREAS = ['yard', 'room', 'village', 'king', 'quest', ...Object.keys(PLANETS)]; let landOf = '';
function setArea(a) { if (a !== 'room' && a !== landOf) { Worlds.leave(); landOf = a; } Ride.stop(); Bowl.end(); Deeds.end(); flushJobs(World.area); if (place) cancelPlace(); select(null); World.area = a; if (PLANETS[a] || a !== 'quest' && AREAS.some(k => (k === 'quest' || PLANETS[k]) && World[k].visible)) Sky.first = true; for (const k of AREAS) World[k].visible = a === k; if (a === 'yard' || a === 'king' || PLANETS[a]) World[a].add(World.rocket); Boat.place(a); chrome(); World[a].add(me.g); pan.set(0, 0, 0); tool = null; mode = null; me.path = []; me.todo = []; me.then = null; clearMarks(); act(me, null); World.zoom = 1; if (a === 'yard' && pip.area === 'room') { pip.area = 'yard'; World.yard.add(pip.g); const h = home(); put(pip, h.x, h.z, .4); } drawer(); hud(); }
/* which buttons make sense where you are */
function chrome() { const c = document.body.classList, away = !!abroad(); c.toggle('away', away); $('#villageBtn').hidden = !!visit && !visit.npc; $('#vbT').textContent = away ? 'Home' : 'Village'; $('#villageBtn').setAttribute('aria-label', away ? 'Go home' : 'Go to the village'); }
function enterHouse() { if (busy) return; Sound.play('pick'); wipe('iris', () => { setArea('room'); put(me, 0, RZ - 1.2, Math.PI); World.camera(0, me.g.position, true); }); }
function leaveHouse() { if (busy) return; Sound.play('pick'); if (visit?.npc) return leaveNpc(); wipe('iris', () => { setArea('yard'); put(me, 0, HOUSE.z + HOUSE.d + .7, 0); World.camera(0, me.g.position, true); }); }
let cine = null;
/* swap to someone else's planet, and back to your own */
function beginVisit(f) { save(); mine = S; visit = f; loadState(Heist.state(f)); document.body.classList.add('visiting'); chrome(); $('#visitName').textContent = f.name; }
function endVisit() { if (!visit) return; visit = null; King.hall(false); const s = mine; mine = null; loadState(s); document.body.classList.remove('visiting'); chrome(); }
function refreshVisit(f) { visit = f; const s = Heist.state(f); s.tod = S.tod; $('#visitName').textContent = f.name; if (Planet.encode(s) === Planet.encode(S)) return; loadState(s); $('#visitName').textContent = f.name; unstick(); }
/* the Space button: works from anywhere, inside or out */
async function leavePlanet() { if (busy || talk.on || inSpace) return; Ride.stop(); Bowl.end(); if ( Police.on && Math.hypot(me.g.position.x - PAD.x - 1, me.g.position.z - PAD.z - 1) > 3.2 && Police.blocked()) return; if (place) cancelPlace(); select(null); $('#market').hidden = true; mode = null; tool = null; drawer(); const base = PLANETS[abroad()] ? abroad() : ['king', 'quest'].includes(abroad()) ? 'king' : 'yard'; if (World.area !== base || Math.hypot(me.g.position.x - PAD.x - 1, me.g.position.z - PAD.z - 1) > 5) await wipe('iris', () => { Boat.place(World.area); if (visit?.npc) endVisit(); if (World.area !== base) setArea(base); me.path = []; me.todo = []; me.then = null; doing = null; clearMarks(); act(me, null); put(me, PAD.x + 1, PAD.z + 2.5, Math.PI); pan.set(0, 0, 0); World.camera(0, me.g.position, true); }); blastOff(); }
async function land(skip) {
  const goal = Space.visitCode; started = true; await wipe('cloud', async () => { inSpace = false; document.body.className = 'play'; if (goal?.king) { King.build(); setArea('king'); } else if (goal?.world) { Worlds.build(goal.world); setArea(goal.world); Worlds.leave(); } else if (World.area !== 'yard') setArea('yard'); if (goal && !goal.king && !goal.world) beginVisit(Net.friends.get(goal.peer) || goal); const x = PAD.x + 1, z = PAD.z + 1; me.g.visible = false; put(me, x, z + 1.4, 0); World.zoom = 1.5; pan.set(0, 0, 0); World.camera(0, me.g.position, true); cine = { t: 0, up: 0 }; World.rocket.flame.visible = true; });
  Net.enter(spot());
  busy = true; await wait(calm || skip ? 100 : 2100); cine = null; World.rocket.position.y = .72; World.rocket.flame.visible = false; World.fx.burst(PAD.x + 1, .2, PAD.z + 1, ['#ffffff', '#fff3d9'], 26, { g: -.5, sp: 3.4, up: .7, grow: 1, size: .3 }); Sound.play('place'); me.g.visible = true; me.hop = 1; Sound.play('pop'); World.zoomTo = goal?.king ? 1.3 : goal?.world ? 1.15 : 1; await wait(500); busy = false; drawer(); hud(); if (goal?.world) return Worlds.hi(goal.world); if (goal?.king) return toast(own().knight ? 'Welcome back to the castle, brave knight!' : 'Welcome to the king’s planet! Follow the red carpet to the castle gate.');
  if (visit) { toast('Welcome to ' + visit.name + '’s planet!' + (visit.own ? '' : visit.off ? ' Nobody is home, so help yourself.' : ' Help yourself, but don’t get caught.')); return; }
  if (!S.met) { const p = me.g.position; put(pip, p.x - 2.5, p.z + .6, 1.5); faceTo(me, pip.g.position.x, pip.g.position.z); act(pip, 'wave'); await wait(700); speak(INTRO, () => { S.met = true; save(); toast('Click the ground to walk, or use WASD.'); }); } else { act(pip, 'wave'); setTimeout(() => pip.act === 'wave' && act(pip, null), 1600); }
}
function liftOff() { goTo((x, z) => beside([[PAD.x, PAD.z], [PAD.x + 1, PAD.z], [PAD.x, PAD.z + 1], [PAD.x + 1, PAD.z + 1]])(x, z), blastOff); }
async function blastOff() { if (inSpace) return; if (Police.on && !Police.on.ready) return Police.warmUp(); busy = true; flushJobs('yard'); me.g.visible = false; World.rocket.flame.visible = true; cine = { t: 0, up: 1 }; Sound.play('whoosh'); await wait(1500); wipe('cloud', () => { cine = null; inSpace = true; document.body.className = 'space'; World.rocket.position.y = .72; if (visit) { endVisit(); save(); } Net.enter(null); Space.dive = 0; Space.goal = Space.visitCode = null; Space.dist = 14; Space.want = 22; me.g.visible = true; nearbyList(); }); }

/* ---------- talking ---------- */
const pick = a => a[Math.random() * a.length | 0];
const INTRO = ['Oh! A visitor! Welcome to Pebble Planet, the smallest planet with the biggest sky.', 'I’m Pip. I build things. That little house over there? It’s yours now!', 'Choose furniture from the Furnish button, put it anywhere you like, and I’ll come running with my hammer.', 'I paint too: walls, roof, wallpaper, the lot. And your garden is already sprouting. Water the thirsty plants, then sell what you grow at the market stall.', 'And when you fancy company, sail from the jetty to Pebble Village. Say hi to Bram for me. He owes me a bun.'];
const LINES = [['Every good house starts with a good rug. That’s just science.'], ['Did you know the days here are the same length as yours? I checked. With a very long tape measure.'], ['Put a sprinkler next to your crops and you’ll never have to water them again.'], ['Tables aren’t just for eating! Try standing a moon lamp or a cake on one.'], ['If you don’t like where something is, click it and choose Move. I don’t mind. I love hammering.'], ['The roof can be a mushroom, you know. Have a look in the Paint menu.'], ['Starfruit takes ages to grow, but the stall pays a fortune for it.'], ['I once built a bench so comfy that nobody finished the path next to it.']];
const talk = { on: false };
const closeTalk = () => { talk.opts = null; talk.n = talk.text?.length; talk.i = 1e6; nextLine(); };
function speak(lines, done, who = 'Pip', P = pip, opts = null) { Object.assign(talk, { on: true, lines, i: -1, done, P, opts, text: '' }); showOpts(false); $('#talk').hidden = false; document.body.classList.add('talking'); $('#who').textContent = who; me.path = []; act(P, 'talk'); nextLine(); }
/* choices appear once the last line has been read out */
function showOpts(on) { const e = $('#opts'); if (e.hidden === !on) return; e.hidden = !on; e.replaceChildren(...(on ? talk.opts : []).map(o => { const b = document.createElement('button'); b.className = 'btn'; b.textContent = o.t; b.onclick = () => { Sound.play('tap'); o.go(); }; return b; })); if (on) e.firstChild.focus({ focusVisible: false }); }
function nextLine() { if (talk.n < talk.text?.length) { talk.n = talk.text.length; $('#words').textContent = talk.text; return; } if (talk.opts && talk.i === talk.lines.length - 1) return; talk.i++; if (talk.i >= talk.lines.length) { talk.on = false; talk.text = ''; $('#talk').hidden = true; document.body.classList.remove('talking'); showOpts(false); act(talk.P, null); talk.done?.(); return; } talk.text = talk.lines[talk.i]; talk.n = 0; talk.t = 0; $('#words').textContent = ''; }
function talkUpdate(dt) { if (!talk.on || talk.n >= talk.text.length) { if (talk.on) { if (talk.P.act === 'talk') talk.P.act = null; if (talk.opts && talk.i === talk.lines.length - 1) showOpts(true); } return; } if (talk.P.act === null) act(talk.P, 'talk'); talk.t += dt; const n = Math.min(talk.text.length, Math.floor(talk.t * 42)); if (n > talk.n) { if (n % 2 || n - talk.n > 1) Sound.babble(talk.text[n - 1], talk.P.v?.pitch || 1.25); talk.n = n; $('#words').textContent = talk.text.slice(0, n); } }
let bark = null; function say(t) { bark = { t: 2.6 }; $('#bark').textContent = t; $('#bark').hidden = false; [...t.slice(0, 9)].forEach((c, i) => setTimeout(() => Sound.babble(c, 1.25), i * 65)); }
let toastT; function toast(t) { const e = $('#toast'); e.textContent = t; e.className = 'on'; clearTimeout(toastT); toastT = setTimeout(() => e.className = '', 3400); }
function ask(t, a, fa, b, fb) { $('#askT').textContent = t; $('#askA').textContent = a; $('#askB').textContent = b; $('#ask').hidden = false; $('#askA').onclick = () => { $('#ask').hidden = true; fa(); }; $('#askB').onclick = () => { $('#ask').hidden = true; fb?.(); }; }

/* ---------- interface ---------- */
function spend(n) { S.coins -= n; hud(); }
function hud() { $('#coins').textContent = S.coins.toLocaleString(); $('#bask').textContent = Object.values(S.basket).reduce((a, b) => a + b, 0); }
function basketPop() { const b = $('#basketBtn'); b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump'); }
function jobChip() { const n = jobs.length; $('#jobs').hidden = !n; $('#jobs').textContent = n === 1 ? 'Pip has 1 job' : 'Pip has ' + n + ' jobs'; }
const swatches = (cur, act, id = '') => SWATCH.map(c => `<button class="sw${c === cur ? ' on' : ''}" style="--c:${c}" data-act="${act}" data-v="${c}" data-id="${id}" aria-label="Colour ${c}"></button>`).join('');
const chips = (list, cur, act, id = '') => list.map(([v, n]) => `<button class="chip${v === cur ? ' on' : ''}" data-act="${act}" data-v="${v}" data-id="${id}">${n}</button>`).join('');
function setMode(m) { if (visit || abroad() || Boat.on) return; mode = mode === m ? null : m; tool = mode === 'farm' ? (tool || 'radish') : null; if (place) cancelPlace(); select(null); Sound.play('tap'); drawer(); }
function drawer() {
  const e = $('#drawer'), a = World.area; document.querySelectorAll('#dock [data-mode]').forEach(b => b.classList.toggle('on', b.dataset.mode === mode)); $('#dock [data-mode=farm]').hidden = a === 'room'; e.hidden = !mode || !!place; if (e.hidden) return;
  const old = e.querySelector('.cards'), keep = e.dataset.k === mode + a + tab[mode + a] ? old?.scrollLeft : 0; let h = '';
  if (mode === 'furnish') { const L = Object.entries(ITEMS).filter(([k, d]) => (!d.royal || own().knight) && (!d.quest || own().quest?.n?.[d.quest]) && (!d.known || own().known?.[d.known]) && !d.shop || S.loot?.[k] || S.bag?.[k]).filter(([, d]) => a === 'room' ? d.at !== 'out' : d.at !== 'in'), cats = [...new Set(L.map(([, d]) => d.cat))]; if (a === 'yard') cats.sort((x, y) => (['Garden', 'Plants'].includes(y)) - (['Garden', 'Plants'].includes(x))); if (L.some(([k]) => S.loot?.[k])) cats.unshift('Stolen'); if (S.bag && Object.keys(S.bag).some(k => ITEMS[k].at !== (a === 'room' ? 'out' : 'in'))) { const i = cats.indexOf('Shopping'); if (i > 0) cats.unshift(cats.splice(i, 1)[0]); } let t = tab[mode + a]; if (!cats.includes(t)) t = tab[mode + a] = cats[0]; h = `<div class="tabs">${chips(cats.map(c => [c, c]), t, 'tab')}</div><div class="cards">${L.filter(([k, d]) => t === 'Stolen' ? S.loot?.[k] : d.cat === t).map(([k, d]) => `<button class="card" data-act="item" data-v="${k}"${d.p > S.coins && !paid(k) ? ' data-poor' : ''}><canvas width="150" height="150" data-th="${k}"></canvas><b>${d.n}</b><span class="price">${S.loot?.[k] ? 'Free × ' + S.loot[k] : S.bag?.[k] ? 'Yours × ' + S.bag[k] : `<svg><use href="#i-coin"/></svg>${d.p}`}</span></button>`).join('')}</div>`; }
  if (mode === 'paint') { const H = S.house, P = a === 'yard' ? [['wall', 'Walls'], ['roofC', 'Roof'], ['door', 'Door'], ['trim', 'Trim']] : [['paper', 'Wallpaper'], ['floor', 'Floor']]; let t = tab[mode + a] ||= P[0][0]; h = `<div class="tabs">${chips(P, t, 'tab')}</div><div class="paint"><div class="sws">${swatches(H[t], 'paint', t)}</div>`; const st = { wall: ['siding', 'Finish', [['smooth', 'Plaster'], ['planks', 'Planks'], ['logs', 'Logs']]], roofC: ['roof', 'Shape', [['gable', 'Cottage'], ['dome', 'Mushroom'], ['cone', 'Wizard hat']]], paper: ['paperP', 'Pattern', [['plain', 'Plain'], ['stripes', 'Stripes'], ['dots', 'Dots'], ['stars', 'Stars'], ['gingham', 'Gingham']]], floor: ['floorP', 'Pattern', [['planks', 'Planks'], ['tiles', 'Tiles'], ['plain', 'Carpet'], ['gingham', 'Gingham'], ['dots', 'Dots']]] }[t]; if (st) h += `<div class="styles"><span>${st[1]}</span>${chips(st[2], H[st[0]], 'style', st[0])}</div>`; h += '</div>'; }
  if (mode === 'farm') h = `<div class="cards farm">${[['hoe', 'Hoe', 'Turn grass into soil'], ['can', 'Watering can', 'For thirsty plants'], ['dig', 'Shovel', 'Put the grass back']].map(([k, n, d]) => `<button class="card tool${tool === k ? ' on' : ''}" data-act="tool" data-v="${k}"><svg class="big"><use href="#i-${k}"/></svg><b>${n}</b><span class="sub">${d}</span></button>`).join('')}${Object.entries(CROPS).map(([k, c]) => `<button class="card${tool === k ? ' on' : ''}" data-act="tool" data-v="${k}"${c.cost > S.coins ? ' data-poor' : ''}><canvas width="150" height="150" data-th="@${k}"></canvas><b>${c.n} seeds</b><span class="price"><svg><use href="#i-coin"/></svg>${c.cost}</span><span class="sub">Sells for ${c.sell}, ${ago(c.sec)}</span></button>`).join('')}</div>`;
  e.innerHTML = h; e.dataset.k = mode + a + tab[mode + a]; if (keep) e.querySelector('.cards').scrollLeft = keep; e.querySelectorAll('[data-th]').forEach(c => Thumbs.draw(c));
}
function placeBar() { const e = $('#placeBar'); e.hidden = !place; document.body.classList.toggle('placing', !!place); if (!place) return; $('#pbName').textContent = ITEMS[place.k].n; $('#pbNote').textContent = ITEMS[place.k].note || (place.moving ? 'Choose its new spot' : 'Click a spot and Pip will build it'); $('#pbSw').innerHTML = swatches(place.c, 'ghost'); $('#rotBtn').hidden = layerOf(place.k) === 'wall'; $('#drawer').hidden = true; }
function market() { const L = Object.entries(S.basket).filter(([, n]) => n); $('#mkList').innerHTML = L.length ? L.map(([k, n]) => `<li><canvas width="150" height="150" data-th="@${k}"></canvas><b>${good(k).n}</b><span>${n} × ${good(k).sell}</span><strong>${n * good(k).sell}</strong></li>`).join('') : '<li class="none">Your basket is empty. Ripe crops have a gold star above them: click one to pick it. For fish, stand by the sea or a pond and cast.</li>'; const t = L.reduce((a, [k, n]) => a + n * good(k).sell, 0); $('#mkSell').hidden = !t; $('#mkSell').textContent = 'Sell everything for ' + t; $('#market').hidden = false; $('#mkList').querySelectorAll('canvas').forEach(c => Thumbs.draw(c)); Sound.play('pick'); }
function sellAll() { let t = 0; for (const [k, n] of Object.entries(S.basket)) t += n * good(k).sell; S.basket = own().basket = {}; earn(t); $('#market').hidden = true; toast('Sold for ' + t + ' coins.'); }

/* item pictures for the menus are rendered from the real models */
const _summer = new THREE.Vector4(0, 1, 0, 0);
const Thumbs = {
  q: [], done: {},
  draw(c) { const k = c.dataset.th; if (this.done[k]) c.getContext('2d').drawImage(this.done[k], 0, 0); else this.q.push(c); },
  step() {
    const c = this.q.shift(); if (!c) return; const k = c.dataset.th; if (!this.done[k]) {
      if (!this.r) { this.r = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true }); this.r.setSize(150, 150, false); this.r.toneMapping = THREE.ACESFilmicToneMapping; this.r.toneMappingExposure = 1.05; this.s = new THREE.Scene(); const pm = new THREE.PMREMGenerator(this.r), sky = new THREE.Scene(); sky.background = new THREE.Color('#dfe6f0'); this.s.environment = pm.fromScene(sky, 0, .1, 10).texture; this.s.add(new THREE.HemisphereLight('#ffffff', '#c9b79a', 1.1)); const l = new THREE.DirectionalLight('#fff3da', 3.6); l.position.set(-3, 6, 5); this.s.add(l); this.c = new THREE.PerspectiveCamera(24, 1, .1, 60); }
      let m; if (k[0] === '!') m = petThumb(k.slice(1)); else if (k[0] === '@') { const q = new Kit(); produce(q, k.slice(1), 0, 1); m = q.mesh(); } else m = itemMesh(k, ITEMS[k].c); m.castShadow = false; this.s.add(m); const wall = ITEMS[k]?.layer === 'wall', b = new THREE.Box3().setFromObject(m), o = b.getCenter(new THREE.Vector3()), r = b.getSize(new THREE.Vector3()).length() / 2 * (k[0] === '!' ? .74 : wall ? .86 : .92); this.c.position.copy(o).add(new THREE.Vector3(wall ? .3 : .55, wall ? .15 : ITEMS[k]?.layer === 'rug' ? 1.3 : .6, 1).normalize().multiplyScalar(r / Math.sin(.2094))); this.c.lookAt(o);
      const sb = U.uBend.value, sn = U.uNight.value; const sv = [U.uSnow.value, U.uWet.value, U.uSea.value]; U.uBend.value = 0; U.uNight.value = 0; U.uSnow.value = U.uWet.value = 0; U.uSea.value = _summer; this.r.render(this.s, this.c); U.uBend.value = sb; U.uNight.value = sn; [U.uSnow.value, U.uWet.value, U.uSea.value] = sv; this.s.remove(m); const d = document.createElement('canvas'); d.width = d.height = 150; d.getContext('2d').drawImage(this.r.domElement, 0, 0); this.done[k] = d;
    } if (c.isConnected) c.getContext('2d').drawImage(this.done[k], 0, 0);
  },
};

document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; Sound.start(); const { act: a, v, id, mode: m } = b.dataset;
  if (m) return setMode(m); if (a === 'tab') { tab[mode + World.area] = v; Sound.play('tap'); drawer(); } if (a === 'item') startPlace(v); if (a === 'tool') { tool = v; Sound.play('tap'); drawer(); }
  if (a === 'paint') paintJob(id, v); if (a === 'style') paintJob(id, v, true); if (a === 'ghost') { place.c = v; ghostMesh(); placeBar(); Sound.play('tap'); }
  if (a === 'recolor' && sel) { const i = sel; if (i.c !== v) { i.c = v; const old = V[i.id]; if (i.ok) { i.ok = 0; show(i); jobs.push({ type: 'build', a: i.a, id: i.id, quick: true }); jobChip(); } else if (old && job?.id !== i.id) show(i); save(); } select(null); }
});
$('#spaceBtn').onclick = leavePlanet; $('#villageBtn').onclick = () => sail(abroad() ? 'yard' : 'village', true);
$('#wdBody').onclick = e => { const b = e.target.closest('[data-look]'); if (!b) return; own().look = { ...LOOK, ...own().look, [b.dataset.look]: b.dataset.v }; dressMe(); me.hop = 1; Sound.play('pop'); wardrobe(); save(); };
$('#wdClose').onclick = () => { $('#wardrobe').hidden = true; document.body.classList.remove('dressing'); }; $('#waveBtn').onclick = () => { if (busy || doing || me.path.length) return; act(me, 'wave'); setTimeout(() => me.act === 'wave' && act(me, null), 1800); };
$('#nameIn').oninput = e => { own().name = cleanName(e.target.value); save(); };
$('#flyBtn').onclick = () => { if (Store.valid(S)) Space.startDive(); };
$('#rotBtn').onclick = rotate; $('#putBtn').onclick = confirmPlace; $('#endBtn').onclick = cancelPlace;
$('#imMove').onclick = () => { const i = sel; select(null); removeItem(i); mode = null; startPlace(i.k, i.c, i, i.r); drawer(); };
$('#imSell').onclick = () => { const i = sel; select(null); removeItem(i); S.coins += ITEMS[i.k].p; Sound.play('coin'); hud(); save(); const m = midOf(i); World.fx.burst(m.x, .5, m.z, ['#fff', '#ffd95a'], 14, { g: 1 }); drawer(); };
$('#imClose').onclick = () => select(null); $('#basketBtn').onclick = market; $('#mkSell').onclick = sellAll; $('#mkClose').onclick = () => $('#market').hidden = true; $('#mkLog').onclick = fishLog; $('#flClose').onclick = () => $('#fishlog').hidden = true;
$('#sndBtn').onclick = e => { Sound.toggle(!Sound.on); e.currentTarget.setAttribute('aria-pressed', Sound.on); e.currentTarget.setAttribute('aria-label', Sound.on ? 'Sound on' : 'Sound off'); };
/* the sky panel: time, season, weather and drawing detail */
const SKYOPT = [['Time', 'tod', [['flow', 'Drifting day'], ['auto', 'Your clock'], ['dawn', 'Sunrise'], ['day', 'Midday'], ['dusk', 'Sunset'], ['night', 'Night']]], ['Season', 'season', [['', 'By date'], ['spring', 'Spring'], ['summer', 'Summer'], ['autumn', 'Autumn'], ['winter', 'Winter']]], ['Weather', 'weather', [['', 'Changing'], ['clear', 'Clear'], ['cloudy', 'Cloudy'], ['rain', 'Rain or snow'], ['storm', 'Storm']]], ['Detail', 'gfx', [['', 'Automatic'], ['1', 'Light'], ['2', 'Balanced'], ['3', 'Full']]]];
function skyPanel() { $('#skyBody').innerHTML = SKYOPT.map(([t, k, o]) => `<h3>${t}</h3><div class="picks">${o.map(([v, n]) => `<button class="chip${String((k === 'tod' ? S.tod : own().sky?.[k]) || '') === v ? ' on' : ''}" data-sky="${k}" data-v="${v}">${n}</button>`).join('')}</div>`).join(''); }
$('#todBtn').onclick = () => { const p = $('#skyPanel'); p.hidden = !p.hidden; Sound.play('tap'); if (!p.hidden) skyPanel(); };
Pets.init(); Farm.init(); Court.init(); Trade.init(); Deeds.place('yard'); Library.init(); Move.init();
/* iPhones only let sound begin once a finger lifts */
for (const t of ['pointerup', 'touchend', 'click']) addEventListener(t, () => Sound.start(), { capture: true, passive: true });
$('#overBtn').onclick = () => { if (Space.dive || busy || !$('#ask').hidden) return; ask('Start over with a brand new planet? Your house, furniture, farm, animals, basket, fish log, books you wrote, outfit, pets and coins will be erased. This can’t be undone.', 'Keep my planet', () => { }, 'Erase and start over', startOver); $('#askA').focus(); };
$('#skyClose').onclick = () => $('#skyPanel').hidden = true;
$('#skyBody').onclick = e => { const b = e.target.closest('[data-sky]'); if (!b) return; const { sky: k, v } = b.dataset; if (k === 'tod') own().tod = S.tod = v; else { (own().sky ||= {})[k] = k === 'gfx' ? +v || 0 : v; if (k === 'gfx') setLevel(v ? v - 1 : autoLevel()); } Sound.play('pop'); skyPanel(); save(); };
$('#talk').onclick = () => { Sound.start(); nextLine(); }; $('#act').onclick = () => near?.go();

/* what you are standing next to */
let near = null, nearK = '', moved = false; // the rocket is only offered once you have walked, so skipping Pip's welcome can't launch it
function nearby() {
  if (me.speed) moved = true; if (busy) moved = false;
  if (Fishing.on) { const st = Fishing.on.st; near = st === 'bite' ? { t: 'Pull!', go: () => Fishing.pull() } : st === 'wait' ? { t: 'Reel in', go: () => Fishing.pull() } : null; }
  else if (busy || talk.on || place || me.holdT > 0 || !$('#wardrobe').hidden || Library.up() || shopping() || !$('#petPanel').hidden) near = null; else if (Boat.on) near = Boat.near(); else if (Ride.on) near = null; else { const p = me.g.position, D = (x, z) => Math.hypot(p.x - x, p.z - z); near = null;
    const N = abroad() && Village.near();
    if (World.area === 'room') { if (D(0, RZ - .5) < 1.3) near = { t: 'Go outside', go: leaveHouse }; if (N && !near) near = { t: 'Talk to ' + N.v.n, go: () => talkTo(N) }; }
    else if (World.area === 'village') { const v = VILLAGERS.find(v => D(v.door.x, v.door.z - .2) < .95); near = N ? { t: 'Talk to ' + N.v.n, go: () => talkTo(N) } : v ? { t: 'Visit the ' + v.place.toLowerCase(), go: () => enterNpc(v) } : D(DOCK.x, DOCK.z + 1.4) < 1.6 ? { t: 'Sail home', go: () => sail('yard') } : null; }
    else if (World.area === 'quest') near = Quest.near(); else if (PLANETS[World.area]) near = Worlds.near();
    else if (World.area === 'king') near = N ? { t: 'Talk to ' + N.v.n, go: () => talkTo(N) } : D(0, -3.5) < 1.25 ? { t: 'Enter the castle', go: () => enterNpc(COURT[0]) } : Court.near() || (moved && D(PAD.x + 1, PAD.z + 1) < 2.1 ? { t: 'Fly to space', go: liftOff } : null);
    else if (!visit && D(DOCK.x, DOCK.z + 1.4) < 1.6) near = { t: 'Sail to the village', go: () => sail('village') };
    else if (D(0, HOUSE.z + HOUSE.d + .4) < 1.2) near = { t: 'Go inside', go: enterHouse }; else if (!visit && D(STALL.x + 1, STALL.z + 1.5) < 1.5) near = { t: 'Sell crops and fish', go: market }; else if (moved && D(PAD.x + 1, PAD.z + 1) < 2.1) near = { t: 'Fly to space', go: liftOff };
    near = (Deeds.on ? null : Trade.near() || Deeds.near()) || near;
    if (!near && pip.area === World.area && !job && D(pip.g.position.x, pip.g.position.z) < 1.7) near = { t: 'Talk to Pip', go: chat };
    if (!near && !visit && World.area === 'yard') { let b = 1.5, q; for (const o of S.plots) { const d = D(o.x + .5, o.z + .5), v = PV[ck(o.x, o.z)]; if (o.c && d < b && (v?.dry || stageOf(o) === 3)) { b = d; q = o; } } if (q && !me.todo.length && !doing) near = { t: (stageOf(q) === 3 ? 'Pick ' : 'Water ') + CROPS[q.c].n.toLowerCase(), go: () => farmAt(q.x, q.z) }; } }
  if (!near && !busy && !talk.on && !place && !Library.up() && Library.shelf()) near = { t: 'Read a book', go: () => Library.open() };
  if (!near && !busy && !talk.on && !place && !Fishing.on && !(me.holdT > 0) && $('#petPanel').hidden && $('#market').hidden) near = Boat.board();
  if (!near && !busy && !talk.on && !place && !(me.holdT > 0) && !me.todo.length && !doing && !Fishing.on && !Boat.on && $('#petPanel').hidden && !shopping() && $('#wardrobe').hidden) near = Farm.near();
  if (!near && !Library.up() && !(Boat.on && Boat.v > 2.2) && !Fishing.on && !busy && !talk.on && !place && !(me.holdT > 0) && !me.todo.length && !doing && $('#petPanel').hidden && !shopping()) { const q = Fishing.spot() ? null : Pets.near(); near = q ? { t: q.n + ' ' + (Pets.mood(q) < .3 ? Pets.feel(q) : 'the ' + PETS[q.k].n.toLowerCase()), go: () => Pets.panel(q.id) } : Fishing.spot() ? { t: 'Fish here', go: () => { Boat.v = 0; Boat.to = Boat.ptr = null; Fishing.start(); } } : null; }
  if (Deeds.on && (Deeds.lock || !busy && !talk.on && !shopping() && !(me.holdT > 0) && $('#ask').hidden)) near = busy || talk.on ? null : Deeds.near() || (near && !Deeds.lock && !near.t.startsWith('Fly to space') ? near : null);
  if (!Ride.on && !Bowl.on && !near && !busy && !talk.on && !place && !shopping() && !(me.holdT > 0) && $('#ask').hidden) near = Ember.near();
  if (Ride.on || Bowl.on) near = Ride.on ? Ember.near() : !busy && !talk.on ? Bowl.near() : null; else if (!busy && !talk.on && !place && !(me.holdT > 0) && !Library.up() && $('#ask').hidden) near = Heist.suspect() || (!near || near.t.startsWith('Talk to Pip') ? Heist.near() : null) || near; if (Heist.work) near = null;
  const k = near?.t || ''; if (k !== nearK) { nearK = k; $('#act').classList.toggle('now', k === 'Pull!'); $('#act').hidden = !k; $('#actT').textContent = k; }
}
function chat() { const p = pip.g.position; pip.path = []; faceTo(pip, me.g.position.x, me.g.position.z); faceTo(me, p.x, p.z); if (visit) return speak([pick(['Visiting ' + visit.name + '? Lovely. Wipe your boots, please.', 'I built every bit of this place. Well, ' + visit.name + ' did the pointing.', 'Between you and me, the house is even nicer inside.'])]); speak(jobs.length ? ['Can’t chat, I’ve got a job on! Back in a tick.'] : pick(LINES)); }

/* ---------- pointer and keys ---------- */
const pan = new THREE.Vector3(), ptr = new Map(); let down = null, pinch = 0;
const cv = $('#view');
function solids(x, y, z) {
  const pt = Pets.hit(x, y, z) || Farm.hit(x, y, z); if (pt) return pt;
  if (Boat.here() && y > -.7 && y < 1.4 && Math.hypot(x - Boat.x, z - Boat.z) < 1.2) return { mine: 1 };
  const tr = Trade.hit(x, y, z) || Deeds.hit(x, y, z); if (tr) return tr;
  if (abroad()) { for (const id in Village.npc) { const P = Village.npc[id], p = P.g.position; if (Village.here(id) && Math.hypot(x - p.x, z - p.z) < .45 && y < 1.5 && y > 0) return { npc: P }; } if (World.area === 'quest') return Quest.hit(x, y, z); if (PLANETS[World.area]) return Worlds.hit(x, y, z); if (World.area === 'king') return y > 0 && inRect(CASTLE, x, z) ? { house: COURT[0] } : Court.hit(x, y, z) || (Math.hypot(x - PAD.x - 1, z - PAD.z - 1) < .6 && y > 0 && y < 2.8 ? 'rocket' : null); if (World.area === 'village') { const h = y > 0 && SOLID_V.find(q => q.v && y < q.h && inRect(q, x, z)); return h ? { house: h.v } : Math.abs(x - 1) < 1.6 && z > 14.6 && z < 19 && y > -.3 && y < .6 ? { boat: 1 } : null; } }
  if (World.area === 'yard' && !visit && x > 1 && x < 2.6 && z > 15.6 && z < 18.8 && y > -.5 && y < 1.5) return { boat: 1 };
  const a = World.area, i = Math.floor(x), j = Math.floor(z);
  if (a === 'yard') { if (y > 0 && inRect(HOUSE, x, z) && y < 3.6) return 'house'; if (inRect(HUT, x, z) && y > 0 && y < 1.8) return 'hut'; if (inRect(STALL, x, z) && y > 0 && y < 1.7) return 'stall'; if (Math.hypot(x - PAD.x - 1, z - PAD.z - 1) < .6 && y > 0 && y < 2.8) return 'rocket'; }
  if (pip.area === a && Math.hypot(x - pip.g.position.x, z - pip.g.position.z) < .42 && y < 1.3 && y > 0) return 'pip';
  const c = at(a, i, j); if (c.small && y < smallY(c.small) + .5 && y > smallY(c.small)) return c.small; if (c.floor && y > 0) { const d = ITEMS[c.floor.k], h = d.h || 1; if (y < h) { if (!d.tree || y > 1.1 || Math.hypot(x - i - .5, z - j - .5) < .3) return c.floor; } }
  return null;
}
function tapWorld(px, py) {
  if (busy || talk.on || Library.up() || shopping() || !$('#wardrobe').hidden) return; if (Fishing.on) return Fishing.pull(); if (Boat.on || Ride.on) return; if (Bowl.on) return Bowl.roll(); if (Deeds.on && Deeds.tap(px, py)) return; const h = World.pick(px, py, place || tool ? null : solids); if (sel) { select(null); if (!h?.hit) return; } if (!h) return; const x = Math.floor(h.x), z = Math.floor(h.z);
  if (tool && World.area === 'yard') { farmAt(x, z); return; }
  if (h.wall) { if (visit) return; const i = at('room', 'w' + x, 0).wall; if (i && Math.abs(h.y - 2) < .9) select(i); return; }
  if (!h.hit && !tool && !visit && World.area !== 'room' && shore(h.x, h.z) > 2.2 && !onJetty(h.x, h.z)) return goTo((a, b) => { const X = a + .5, Z = b + .5; return shore(X, Z) > .9 && !onJetty(X, Z) && Math.hypot(X - h.x, Z - h.z) < 1.2 + shore(h.x, h.z); }, () => Fishing.start(h.x, h.z));
  if (h.hit?.pet) { const P = Pets.P.get(h.hit.pet.id), q = P.g.position, id = h.hit.pet.id, open = () => Pets.panel(id); P.path = []; P.wait = 4; return Math.hypot(q.x - me.g.position.x, q.z - me.g.position.z) < 1.8 ? open() : goTo((a, b) => Math.hypot(a + .5 - q.x, b + .5 - q.z) < 1.5, open); }
  if (h.hit?.herd) { const a = h.hit.herd, P = Farm.P.get(a.id), q = P.g.position; P.path = []; P.wait = 4; return goTo((i, j) => Math.hypot(i + .5 - q.x, j + .5 - q.z) < 1.6, () => Farm.meet(a)); }
  if (h.hit?.trade) return Trade.walk(); if (h.hit?.board) return Deeds.walk();
  if (h.hit?.npc) { const P = h.hit.npc, q = P.g.position; return goTo((a, b) => Math.hypot(a + .5 - q.x, b + .5 - q.z) < 1.7, () => talkTo(P)); }
  if (h.hit?.quest) { const q = h.hit.quest; return goTo((a, b) => Math.hypot(a + .5 - q.x, b + .5 - q.z) < 1.8, q.go); }
  if (h.hit?.mine) return Boat.walkTo();
  if (h.hit?.house) { const v = h.hit.house; return goTo((a, b) => Math.hypot(a + .5 - v.door.x, b + .5 - v.door.z) < .8, () => enterNpc(v)); }
  if (h.hit?.boat) return goTo((a, b) => b === 15 && (a === 0 || a === -1), () => sail(World.area === 'yard' ? 'village' : 'yard'));
  if (h.hit === 'house') return goTo((a, b) => b === HOUSE.z + HOUSE.d && (a === 0 || a === -1), enterHouse);
  if (h.hit === 'stall' && !visit) return goTo((a, b) => b === STALL.z + 1 && a >= STALL.x && a <= STALL.x + 1, market); if (h.hit === 'rocket') return liftOff(); if (h.hit === 'pip') return job ? chat() : goTo((a, b) => Math.hypot(a + .5 - pip.g.position.x, b + .5 - pip.g.position.z) < 1.6, chat); if (h.hit === 'hut') return say('Home sweet hut!');
  if (visit?.npc && (h.hit || h.wall)) return; if (visit && (h.hit || at(World.area, x, z).plot)) { return Heist.tap(h.hit, x, z); }
  if (h.hit) return select(h.hit); const c = at(World.area, x, z);
  if (c.plot) return farmAt(x, z);
  if (c.rug && (mode === 'furnish' || World.area === 'room' && mode)) return select(c.rug);
  if (World.area === 'room' && z >= RZ - 1 && Math.abs(h.x) < 1) return goTo((a, b) => b === RZ - 1 && (a === 0 || a === -1), leaveHouse);
  pan.set(0, 0, 0); if (walkable(World.area, x, z)) { goTo((a, b) => a === x && b === z); if (me.path.length) me.path[me.path.length - 1] = { x: clamp(h.x, x + .25, x + .75), z: clamp(h.z, z + .25, z + .75) }; World.fx.burst(h.x, groundY(h.x, h.z) + .05, h.z, ['#ffffff'], 6, { up: .8, sp: 1, g: 2, size: .06, life: .4 }); }
}
cv.addEventListener('pointerdown', e => { Sound.start(); cv.focus(); ptr.set(e.pointerId, e); try { cv.setPointerCapture(e.pointerId); } catch { } down = { x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, drag: false }; if (Boat.on && !Fishing.on && ptr.size === 1 && !talk.on) Boat.point(e); if (Ride.on && ptr.size === 1 && !talk.on) Ride.point(e); if (place && e.pointerType !== 'mouse') { const h = World.pick(e.clientX, e.clientY); if (h) aim(h); } });
cv.addEventListener('pointermove', e => {
  if (ptr.has(e.pointerId)) ptr.set(e.pointerId, e); if (ptr.size === 2) { const [a, b] = [...ptr.values()], d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); if (pinch) { if (inSpace) Space.want -= (d - pinch) * .05; else World.zoom = clamp(World.zoom * pinch / d, .6, 1.6); } pinch = d; if (down) down.drag = true; return; }
  if (place && !(down && e.pointerType === 'mouse' && down.drag)) { const h = World.pick(e.clientX, e.clientY); if (h) aim(h); }
  if (down) { const dx = e.clientX - down.lx, dy = e.clientY - down.ly; if (!down.drag && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 8) down.drag = true; if (down.drag) { if (inSpace) { if (!Space.dive) { Space.held = true; Space.yaw -= dx * .006; Space.pitch = clamp(Space.pitch + dy * .005, -.5, 1.1); Space.vy = clamp(-dx * .1, -1.5, 1.5); } } else if (Ride.on) { if (Ride.ptr) Ride.point(e); } else if (Boat.on) { if (Boat.ptr) Boat.point(e); } else if (!Deeds.lock && !(place && e.pointerType !== 'mouse')) { const k = .022 * World.zoom; pan.x = clamp(pan.x - dx * k, -14, 14); pan.z = clamp(pan.z - dy * k * 1.3, -14, 14); } } down.lx = e.clientX; down.ly = e.clientY; }
  else if (!place && !inSpace && e.pointerType === 'mouse') { const n = performance.now(); if (n - (hover || 0) > 90) { hover = n; const h = World.pick(e.clientX, e.clientY, tool ? null : solids); cv.style.cursor = h && (h.hit || h.wall && Math.abs(h.y - 2) < .9 && at('room', 'w' + Math.floor(h.x), 0).wall || at(World.area, Math.floor(h.x), Math.floor(h.z)).plot) ? 'pointer' : tool ? 'crosshair' : 'default'; } }
});
const up = e => { ptr.delete(e.pointerId); pinch = 0; Space.held = false; Boat.release(); Ride.release(); const d = down; if (ptr.size) return; down = null; if (!d || d.drag || e.type === 'pointercancel') return; if (inSpace) { const v = new THREE.Vector2(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2), r = new THREE.Raycaster(); r.setFromCamera(v, Space.cam); for (const [k, o] of Space.friends) if (o.g.visible && r.ray.distanceToPoint(o.g.position) < 2.3 * o.g.scale.x) return flyTo(k); if (r.ray.distanceToPoint(new THREE.Vector3()) < 7) Space.startDive(); return; } if (place) { if (e.pointerType === 'mouse') { const h = World.pick(e.clientX, e.clientY); if (h) aim(h); confirmPlace(); } return; } tapWorld(e.clientX, e.clientY); };
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
cv.addEventListener('wheel', e => { e.preventDefault(); if (inSpace) Space.want += clamp(e.deltaY, -120, 120) * .035; else { World.zoomTo = null; World.zoom = clamp(World.zoom * Math.exp(clamp(e.deltaY, -120, 120) * .001), .6, 1.6); } }, { passive: false });
addEventListener('keydown', e => {
  if (e.target.matches?.('input, textarea')) return e.key === 'Escape' && Library.up() ? Library.keep() : undefined; if (Library.up() && $('#ask').hidden) { if (e.key === 'Escape') Library.cur ? Library.open() : Library.close(); if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); Library.turn(e.key === 'ArrowRight' ? 1 : -1); } return; } if (e.metaKey || e.ctrlKey || e.altKey) return; const k = e.key.toLowerCase(), btn = e.target.closest?.('button'); if (k.startsWith('arrow') || k === ' ' && !btn) e.preventDefault(); if (talk.on && !e.repeat && !(btn && btn.closest('#opts')) && [' ', 'enter', 'e'].includes(k)) { e.preventDefault(); return nextLine(); } keys[k] = true; if (e.repeat || inSpace) { if (k === 'escape' && !$('#ask').hidden) return $('#askB').textContent.startsWith('Erase') && ($('#ask').hidden = true); if (inSpace && !btn && $('#ask').hidden && (k === 'enter' || k === ' ')) Space.startDive(); return; }
  if (k === 'r') rotate(); if (k === 'escape') { if (Trade.T) Trade.close(); else if (!$('#petShop').hidden) $('#petShop').hidden = true; else if (!$('#petPanel').hidden) $('#petPanel').hidden = true; else if (!$('#fishlog').hidden) $('#fishlog').hidden = true; else if (Fishing.on) Fishing.stop(); else if (!$('#skyPanel').hidden) $('#skyPanel').hidden = true; else if (!$('#wardrobe').hidden) $('#wdClose').click(); else if (talk.on && talk.opts) closeTalk(); else if (place) cancelPlace(); else if (sel) select(null); else if (!$('#market').hidden) $('#market').hidden = true; else if (mode) setMode(mode); } if (!btn && (k === 'e' || k === ' ' || k === 'enter')) { if (place) confirmPlace(); else near?.go(); }
  if (k === '1') setMode('furnish'); if (k === '2') setMode('paint'); if (k === '3' && World.area === 'yard') setMode('farm');
});
addEventListener('keyup', e => keys[e.key.toLowerCase()] = false); addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
addEventListener('pagehide', () => started && save()); document.addEventListener('visibilitychange', () => { if (document.hidden && started) { save(); Store.last = 0; Store.push(performance.now()); } });

/* ---------- start and loop ---------- */
function loadState(s) { if (!visit && started === false && s.look) setTimeout(dressMe); me.path = []; me.todo = []; me.then = null; doing = null; clearMarks(); act(me, null); act(pip, null); pip.path = []; for (const id in V) hide(id); for (const k in PV) { World.yard.remove(PV[k].g); delete PV[k]; } S = s; jobs = []; job = null; plotT = s.t || Date.now(); shown = { ...S.house }; reindex(); Trade.settle(); World.setHouse(shown); World.paperM.color.set(shown.paper); World.floorM.color.set(shown.floor); World.setPattern(shown); for (const i of S.items) { show(i); if (!i.ok) jobs.push({ type: 'build', a: i.a, id: i.id }); } for (const p of S.plots) showPlot(p); jobChip(); hud(); }
function size() { const w = innerWidth, h = innerHeight; if (!w || !h) return; renderer.setPixelRatio(Math.min(devicePixelRatio || 1, Gfx.q.px)); renderer.setSize(w, h, false); for (const c of [Space.cam, World.cam]) { c.aspect = w / h; c.updateProjectionMatrix(); } World.cam.fov = w < h ? 40 : 34; World.cam.updateProjectionMatrix(); Gfx.resize(renderer.domElement.width, renderer.domElement.height); }
/* detail steps down by itself when frames come slowly, unless the player picked a level */
function setLevel(n) { Gfx.level = n; const sh = World.sun.shadow; sh.mapSize.set(Gfx.q.shadow, Gfx.q.shadow); sh.map?.dispose(); sh.map = null; Grass.set(); size(); }
let last = 0, slow = 0, saveT = 0;
function hourNow() { if (S.tod === 'day') return 12; if (S.tod === 'dawn') return 6.7; if (S.tod === 'dusk') return 17.3; if (S.tod === 'night') return 23; if (S.tod === 'flow') { const f = Date.now() / 960000 % 1; return f < .74 ? 5.6 + f / .74 * 13.6 : (19.2 + (f - .74) / .26 * 10.4) % 24; } /* a whole day every 16 minutes */ const d = new Date(); return d.getHours() + d.getMinutes() / 60; }
function tick(dt, now) {
  U.uT.value += dt; Net.tick(dt); Party.tick(dt); Trade.tick(dt); Heist.tick(dt); Police.tick(dt); talkUpdate(dt); Thumbs.step();
  if (inSpace) { Sky.tick(dt); Store.push(now); if (!$('#ask').hidden) for (const k in keys) keys[k] = false; const x = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0), y = (keys.q ? 1 : 0) - (keys.z ? 1 : 0), th = (keys.w || keys.arrowup ? 1 : 0) - (keys.s || keys.arrowdown ? 1 : 0); if (!busy && Space.update(dt, { x, y, thrust: th })) land(); document.body.classList.toggle('diving', Space.dive > 0); return; }
  growPlots(Date.now()); meUpdate(dt); pipUpdate(dt, now); animPerson(me, dt); animPerson(pip, dt); Village.tick(dt); Boat.tick(dt); Quest.tick(dt); Fishing.tick(dt); Pets.tick(dt); Farm.tick(dt); Court.tick(dt); Worlds.tick(dt); Deeds.tick(dt); Ember.tick(dt);
  for (const k in Village.boats) { const b = Village.boats[k]; if (sailing?.b !== b) { b.position.y = -.62 + Math.sin(U.uT.value * 1.4) * .04; b.rotation.z = Math.sin(U.uT.value * 1.1) * .035; } }
  if (sailing) { sailing.b.position.z += dt * 2.6; me.g.position.set(sailing.b.position.x, sailing.b.position.y + .24, sailing.b.position.z - .1); }
  for (const id in V) { const v = V[id]; if (v.pop < 1) { v.pop = Math.min(1, v.pop + dt * 2.6); const e = v.pop, b = Math.sin(e * 3.14 * 2.5) * (1 - e) * .22; v.g.scale.set(1 + b, 1 - b, 1 + b); } if (v.squash > 0) { v.squash = Math.max(0, v.squash - dt * 5); const b = Math.sin(v.squash * 3.14) * .07; v.g.scale.set(1 + b, 1 - b, 1 + b); } const s = v.m?.getObjectByName?.('spin'); if (s) s.rotation.z += dt * .9; if (!v.i.ok && v.site) v.ghost.visible = true; }
  if (ghost?.want) { ghost.position.lerp(ghost.want, 1 - Math.exp(-dt * 22)); ghost.children[0].position.y = ghost.children[1].position.y = .06 + Math.sin(U.uT.value * 4) * .04; }
  if (cine) { cine.t += dt; const t = clamp(cine.t / 2, 0, 1); World.rocket.position.y = cine.up ? .72 + cine.t * cine.t * 9 : .72 + Math.pow(1 - t, 2) * 15; World.rocket.flame.scale.y = 1 + Math.sin(U.uT.value * 40) * .2; if (Math.random() < dt * 30) World.fx.burst(PAD.x + 1, .15, PAD.z + 1, ['#ffffff', '#fff0d8'], 2, { g: -.4, sp: 2.4, up: .4, grow: 1, size: .22 }); }
  World.fx.update(dt); if (World.zoomTo) { World.zoom += (World.zoomTo - World.zoom) * Math.min(1, dt * 1.8); if (Math.abs(World.zoom - World.zoomTo) < .01) World.zoomTo = null; }
  const T = me.g.position.clone(); T.y = terra() ? me.g.position.y : 0; if (World.area === 'room') T.set(clamp(T.x, 1 - RX, RX - 1), 0, clamp(T.z, 1 - RZ, RZ - 1)); if (Fishing.on) T.lerp(_v.set(Fishing.on.x, 0, Fishing.on.z), .5); T.add(pan); if (!$('#drawer').hidden) T.z += World.area === 'yard' ? 3 : 1.4; World.camera(dt, T); Sky.tick(dt); U.uMe.value.copy(me.g.visible ? me.g.position : _far); Grass.tick(); World.light(PLANETS[World.area]?.hour ?? hourNow()); Worlds.light(); Sound.night = U.uNight.value > .6; nearby();
  if (bark) { bark.t -= dt; const p = pip.g.position, q = World.project(p.x, p.y + 1.55, p.z), e = $('#bark'); e.hidden = bark.t <= 0 || pip.area !== World.area || talk.on; e.style.transform = `translate(${clamp(q.x, 90, innerWidth - 90)}px,${Math.max(q.y, 90)}px) translate(-50%,-100%)`; if (bark.t <= 0) bark = null; }
  if (sel) { const m = midOf(sel), wall = layerOf(sel.k) === 'wall', q = World.project(m.x, wall ? 2.6 : Math.min(2.2, (ITEMS[sel.k].h || 1) + .15), m.z), e = $('#itemMenu'), w = e.offsetWidth / 2 + 10, h = e.offsetHeight; e.style.transform = `translate(${clamp(q.x, w, innerWidth - w)}px,${clamp(q.y, h + 70, innerHeight - 120)}px) translate(-50%,-100%)`; }
  saveT += dt; if (saveT > 20) { saveT = 0; save(); } Store.push(now);
}
function draw() { if (inSpace) Gfx.exposure = 1.2; Gfx.draw(inSpace ? Space.scene : World.scene, inSpace ? Space.cam : World.cam, inSpace ? { ao: 0, glow: .3 } : { glow: mix(.14, .30, U.uNight.value) }); }
function loop(now) { requestAnimationFrame(loop); const raw = (now - last) / 1000; last = now; const dt = Math.min(raw, .05); slow = slow * .97 + (raw > .034 && raw < .3 ? .03 : 0); if (slow > .8 && Gfx.level > 0 && !own().sky?.gfx) { setLevel(Gfx.level - 1); slow = 0; } tick(dt, now); draw(); }
const autoLevel = () => matchMedia('(pointer: coarse)').matches ? 1 : 2;
function boot(d) {
  const sv = Store.local(); if (sv) S = sv; Gfx.level = S.sky?.gfx ? S.sky.gfx - 1 : autoLevel();
  World.init(S.house); World.yard.add(me.g, pip.g); const h = home(); put(pip, h.x, h.z, .4); put(me, 0, 2, 0); loadState(S); if (S.look) dressMe(); Space.init(); King.sky(); Worlds.sky(); Boat.place('yard'); chrome(); size(); addEventListener('resize', size); document.body.className = 'space'; $('#load').hidden = true; Store.connect(); $('#nameIn').value = S.name || ''; nearbyList(); Net.connect();
  if (d?.play) { started = true; inSpace = false; document.body.className = 'play'; if (d.area === 'room') { setArea('room'); put(me, 0, 1, 0); } World.camera(0, me.g.position, true); drawer(); hud(); }
  if (!window.__manual) requestAnimationFrame(loop);
}
const hot = window.claude?.hot; hot?.snapshot?.(() => { if (started) save(); return { play: started && !inSpace && (!visit || !!visit.npc), area: World.area === 'room' && !visit ? 'room' : 'yard' }; });
Surf.ready.then(() => { if (hot?.ready) hot.ready(boot); else boot(hot?.data || {}); });
