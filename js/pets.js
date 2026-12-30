/* Pets: adopted from Poppy's shop in the village, then looked after with food, walks and play.
   Needs fall in real time, also while the page is closed. A neglected pet gets sad, but never falls ill and never leaves. */
const PETS = {
  pup: { n: 'Puppy', price: 250, coats: ['#c98a4e', '#f3e6cf', '#5a4438', '#e3b06a'], names: ['Biscuit', 'Waffles', 'Scout'], likes: 'Loves any fish', fav: k => !!FISH[k] && k !== 'boot', snd: 300 },
  kitten: { n: 'Kitten', price: 250, coats: ['#e8a05c', '#8f959e', '#fbf3e6', '#3f3b42'], names: ['Mochi', 'Pepper', 'Clover'], likes: 'Loves any fish', fav: k => !!FISH[k] && k !== 'boot', snd: 620 },
  bunny: { n: 'Bunny', price: 200, coats: ['#f6eadb', '#b99474', '#8d8f98', '#f3c7b4'], names: ['Thistle', 'Button', 'Hazel'], likes: 'Loves carrots and radishes', fav: k => k === 'carrot' || k === 'radish', snd: 760 },
  duck: { n: 'Duckling', price: 150, coats: ['#ffd95a', '#f7efe0', '#a98a5c'], names: ['Pip Junior', 'Puddle', 'Custard'], likes: 'Loves strawberries and minnows', fav: k => k === 'berry' || k === 'minnow', snd: 540 },
  piglet: { n: 'Piglet', price: 220, coats: ['#f5b5ae', '#e8d3c4', '#6e5a58'], names: ['Truffle', 'Peaches', 'Hamlet'], likes: 'Loves pumpkins and carrots', fav: k => k === 'pumpkin' || k === 'carrot', snd: 240 },
  fox: { n: 'Fox cub', price: 420, coats: ['#e0702c', '#e9ecf0', '#6d6a72'], names: ['Ember', 'Maple', 'Juno'], likes: 'Loves fish and strawberries', fav: k => FISH[k] && k !== 'boot' || k === 'berry', snd: 460 },
};
const MAXPETS = 3, KIBBLE = 6, HOURS = { food: 20, walk: 26, fun: 16 }, WALKM = 140; // hours from full to empty, and metres of walking for a full walk bar

function makePet(kind, c) {
  const g = new THREE.Group(), body = new THREE.Group(), b = lt(c, .55), d = dk(c, .8), P = { g, body, pet: true, kind, t: Math.random() * 9, walk: 0, speed: 0, face: 0, act: null, actT: 0, hop: 0, path: [], tools: {}, mood: 1 }; g.add(body);
  const part = (f, x, y, z, to = body) => { const k = new Kit('!skin'); f(k); const m = k.mesh(); m.position.set(x, y, z); to.add(m); return m; }, duck = kind === 'duck', eyes = (k, x, y, z, r = .032) => { for (const s of [-1, 1]) { k.sph(r, DARK, s * x, y, z, { sy: 1.3, n: 11, m: 'smooth' }); k.sph(r * .36, WHITE, s * x + .009, y + r * .55, z + r * .8, { n: 6, m: 'smooth' }); } };
  if (PETS[kind].make) PETS[kind].make(P, part, c, b, d); else if (duck) {
    P.trunk = part(k => { k.sph(.17, c, 0, 0, 0, { sz: 1.25, sy: .92, n: 20 }); k.cone(.075, .15, c, 0, .02, -.2, { rx: -1.1, n: 9 }); for (const s of [-1, 1]) k.sph(.1, d, s * .145, .01, -.02, { sx: .35, sz: 1.25, sy: .75, n: 12 }); }, 0, .23, 0);
    P.head = part(k => { k.sph(.135, c, 0, .07, .02, { n: 20 }); k.cone(.045, .1, '#f08a2c', 0, .01, .17, { rx: 1.57, sx: 1.5, n: 10, m: 'smooth' }); k.sph(.03, c, 0, .21, 0, { sy: 1.5, rz: .4, n: 8 }); eyes(k, .06, .095, .125, .024); }, 0, .38, .12);
    P.legs = [-1, 1].map(s => part(k => { k.cyl(.014, .014, .1, '#f08a2c', 0, -.1, 0, { n: 6, r: .004 }); k.box(.09, .02, .11, '#f08a2c', 0, -.12, .03, { r: .008 }); }, s * .07, .12, 0)); P.tail = new THREE.Group(); body.add(P.tail);
  } else {
    const pig = kind === 'piglet', bun = kind === 'bunny', fox = kind === 'fox', cat = kind === 'kitten', H = bun ? .2 : .24;
    P.trunk = part(k => { k.sph(.17, c, 0, 0, -.01, { sz: pig ? 1.35 : 1.5, sx: pig ? 1.12 : 1, sy: pig ? 1.05 : .95, n: 22 }); k.sph(.125, b, 0, -.03, .13, { sy: 1.05, sz: .9, n: 16 }); if (fox) k.sph(.1, WHITE, 0, .0, .185, { sy: 1.2, n: 14 }); k.tor(.105, .02, '#2fb5a3', 0, .1, .19, { rx: 1.15, n: 18, m: 'cloth' }); k.sph(.026, GOLD, 0, .035, .275, { n: 9, m: 'metal' }); }, 0, H + .06, 0);
    P.head = part(k => {
      k.sph(.18, c, 0, .08, .02, { sx: 1.06, sy: .95, n: 24 }); const sn = fox ? '#fdf6ea' : pig ? dk(c, .92) : b;
      if (pig) { k.cyl(.066, .072, .07, sn, 0, .015, .2, { rx: 1.57, n: 16, r: .02 }); for (const s of [-1, 1]) k.sph(.014, dk(c, .5), s * .024, .05, .243, { n: 7 }); } else { k.sph(fox ? .085 : .078, sn, 0, .03, .155, { sz: fox ? 1.5 : kind === 'pup' ? 1.25 : .8, sy: .78, sx: 1.12, n: 16 }); k.sph(.026, bun ? '#f08f9a' : '#33272a', 0, .065, fox ? .275 : kind === 'pup' ? .25 : .215, { sx: 1.25, n: 9, m: 'smooth' }); }
      eyes(k, .083, .11, .165); for (const s of [-1, 1]) {
        if (kind === 'pup') k.sph(.085, d, s * .175, .1, .0, { sx: .42, sy: 1.35, rz: s * .28, n: 12 });
        if (cat || fox) { k.cone(.075, fox ? .17 : .14, fox ? '#3b302f' : c, s * .11, .19, 0, { rz: -s * .22, sz: .55, n: 12 }); k.cone(.048, fox ? .12 : .1, fox ? '#fdf6ea' : '#f4b3ac', s * .11, .195, .025, { rz: -s * .22, sz: .4, n: 10 }); }
        if (bun) { k.sph(.055, c, s * .07, .34, -.02, { sy: 2.9, sz: .55, rz: -s * .14, n: 14 }); k.sph(.033, '#f4b9b3', s * .071, .34, .008, { sy: 2.8, sz: .4, rz: -s * .14, n: 10 }); }
        if (pig) k.sph(.07, d, s * .13, .215, .03, { sy: 1.1, sz: .4, rx: .7, rz: -s * .4, n: 11 });
        if (cat) for (const y of [0, .025]) k.box(.12, .005, .005, WHITE, s * .14, .03 + y, .17, { rz: s * (y - .01) * 7, r: .002 }); if (fox) k.sph(.07, '#fdf6ea', s * .1, .035, .1, { sy: .8, n: 11 });
      }
    }, 0, H + .24, .2);
    P.legs = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([s, f]) => part(k => { k.cyl(.042, .04, H - .04, fox ? '#4a3a36' : c, 0, -(H - .04), 0, { n: 10, r: .015 }); k.sph(.05, pig ? dk(c, .6) : fox ? '#4a3a36' : b, 0, -H + .04, .014, { sy: .7, sz: 1.2, n: 10 }); }, s * .09, H, f * .13));
    P.tail = part(k => { if (bun) k.sph(.06, WHITE, 0, 0, -.02, { n: 12 }); else if (pig) k.tor(.035, .012, c, 0, .02, -.02, { ry: 1.57, arc: 5, n: 14 }); else if (fox) { k.sph(.085, c, 0, .06, -.16, { sz: 2.1, rx: .4, n: 14 }); k.sph(.06, WHITE, 0, .13, -.31, { sz: 1.3, rx: .4, n: 11 }); } else if (cat) { k.limb([0, 0, 0], [0, .12, -.13], .028, .026, c, { m: 'skin' }); k.limb([0, .11, -.125], [0, .3, -.13], .026, .022, d, { m: 'skin' }); k.sph(.024, d, 0, .3, -.13, { n: 8 }); } else { k.limb([0, 0, 0], [0, .15, -.1], .036, .022, c, { m: 'skin' }); k.sph(.024, b, 0, .155, -.103, { n: 8 }); } }, 0, H + .1, -.23);
  }
  g.scale.setScalar(kind === 'duck' ? 1.05 : 1.12); return P;
}
function animPet(P, dt) {
  P.t += dt; P.actT += dt; P.walk += dt * P.speed * 4.2; const m = clamp(P.speed / 2, 0, 1), s = Math.sin(P.walk), t = P.t, q = P.actT, B = P.body, sad = P.mood < .3, hopper = P.kind === 'bunny'; let d = P.face - P.g.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); P.g.rotation.y += d * Math.min(1, dt * 11);
  P.legs.forEach((l, i) => l.rotation.x = (hopper ? (i < 2 ? 1 : -1) * s : (i % 3 ? -1 : 1) * s) * .8 * m); P.hop = Math.max(0, P.hop - dt * 2.2);
  B.position.y = (hopper ? Math.max(0, s) * .16 : Math.abs(s) * .025) * m + Math.abs(Math.sin(P.hop * Math.PI * 2)) * .22; B.rotation.set(hopper ? -s * .16 * m : 0, 0, P.kind === 'duck' ? s * .13 * m : 0);
  P.head.rotation.set(sad ? .38 : Math.sin(t * 1.1) * .04, Math.sin(t * .7) * .22 * (1 - m), sad ? 0 : Math.sin(t * .43) * .08); P.tail.rotation.set(sad ? .8 : 0, Math.sin(t * (sad ? 1 : m ? 13 : 7)) * (sad ? .06 : .5), 0);
  P.wings?.forEach((w, i) => w.rotation.z = (i ? 1 : -1) * (m ? Math.sin(t * 16) * .45 + .2 : Math.sin(t * 1.7) * .08 + .1));
  if (P.act === 'sit') { B.rotation.x = P.kind === 'duck' ? 0 : -.36; B.position.y -= P.kind === 'duck' ? .1 : .055; B.position.z = -.03; if (P.kind !== 'duck') { P.legs[2].rotation.x = P.legs[3].rotation.x = -1.1; P.legs[0].rotation.x = P.legs[1].rotation.x = .36; } P.head.rotation.x += P.kind === 'duck' ? 0 : .3; } else B.position.z = 0;
  if (P.act === 'sleep') { B.position.y -= P.kind === 'duck' ? .1 : .17; P.legs.forEach((l, i) => l.rotation.x = i < 2 ? -1.45 : 1.45); P.head.rotation.set(.42, .5, .1); P.tail.rotation.y = 0; B.scale.set(1, 1 + Math.sin(t * 1.6) * .025, 1); } else B.scale.set(1, 1, 1);
  if (P.act === 'eat') { P.head.rotation.x = .85 + Math.sin(q * 15) * .13; B.rotation.x = .1; } if (P.act === 'love') { P.head.rotation.z = Math.sin(q * 9) * .2; P.head.rotation.x = -.2; }
}

const Pets = {
  P: new Map(), sel: 0, now: 0, trail: [], bub: new Map(),
  list: () => own().pets || [], out: () => Pets.list().find(p => p.out),
  clean(l) { return Array.isArray(l) ? l.filter(p => p && PETS[p.k] && /^#[0-9a-f]{6}$/i.test(p.c)).slice(0, MAXPETS).map((p, i) => ({ id: +p.id || i + 1, k: p.k, c: p.c, n: cleanName(p.n) || PETS[p.k].n, food: clamp(+p.food || 0, 0, 100), walk: clamp(+p.walk || 0, 0, 100), fun: clamp(+p.fun || 0, 0, 100), love: clamp(+p.love || 0, 0, 100), out: !!p.out, done: !!p.done, t: +p.t || Date.now(), gift: +p.gift || 0 })) : []; },
  worst: p => ['food', 'walk', 'fun'].reduce((a, k) => p[k] < p[a] ? k : a, 'food'), mood: p => Math.min(p.food, p.walk, p.fun) / 100,
  feel(p) { const w = this.worst(p), v = p[w]; if (v < 30) return { food: 'is hungry', walk: 'wants a walk', fun: 'is bored' }[w]; return p.food > 75 && p.walk > 75 && p.fun > 75 ? 'couldn’t be happier' : 'is content'; },
  love(p, n) { const a = Math.floor(p.love / 10); p.love = Math.min(100, p.love + n); if (Math.floor(p.love / 10) > a) toast(p.n + ' trusts you more! Friendship ' + Math.floor(p.love / 10) + ' of 10.'); },
  hearts(P, n = 5) { const q = P.g.position; World.fx.burst(q.x, q.y + .75, q.z, ['#ff7d8f', '#ff9ec4', '#ffd1dc'], n, { up: 1.5, sp: .5, g: 1.1, size: .07, life: 1.1 }); },
  say(P) { const f = PETS[P.kind].snd; if (Sound.ac && Sound.on) { const o = Sound.note(f, Sound.ac.currentTime, .13, 'triangle', .14); o?.frequency.linearRampToValueAtTime(f * (P.kind === 'kitten' ? .7 : 1.35), Sound.ac.currentTime + .11); } },

  adopt(k, c) {
    const L = own().pets ||= [], d = PETS[k]; if (L.length >= MAXPETS) return toast('Three pets is a full house!'); if (own().coins < d.price) return toast('You need ' + (d.price - own().coins) + ' more coins.');
    for (const q of L) q.out = false; const used = L.map(q => q.n), p = { id: Math.max(0, ...L.map(q => q.id)) + 1, k, c, n: d.names.find(n => !used.includes(n)) || d.n, food: 70, walk: 45, fun: 70, love: 0, out: true, t: Date.now(), gift: today() }; L.push(p); own().kibble = (own().kibble || 0) + 3; earn(-d.price); $('#petShop').hidden = true; this.sel = p.id; this.sync(true); this.panel(p.id);
    const P = this.P.get(p.id); if (P) { P.hop = 1; this.hearts(P, 12); this.say(P); } Sound.play('done'); toast('Welcome to the family! Give your ' + d.n.toLowerCase() + ' a name.');
  },
  /* the models that should exist right now, and where each one is */
  sync(snap) {
    const L = this.list(), ids = new Set(L.map(p => p.id)); for (const [id, P] of this.P) { const p = L.find(p => p.id === id); if (!p || p.k !== P.kind || p.c !== P.c) { P.g.parent?.remove(P.g); P.g.traverse(o => o.geometry?.dispose()); this.P.delete(id); this.bub.get(id)?.remove(); this.bub.delete(id); if (this.play?.id === id) this.endPlay(); } }
    const own_ = !visit; for (const p of L) {
      let P = this.P.get(p.id); if (!P) { P = makePet(p.k, p.c); P.c = p.c; P.id = p.id; P.wait = 1 + Math.random() * 4; this.P.set(p.id, P); snap = true; const i = L.indexOf(p); put(P, 2.5 + i * 1.3, .4, 0); }
      const where = p.out ? World.area : own_ && World.area === 'yard' ? 'yard' : null; P.g.visible = !!where; if (!where) { P.where = null; continue; }
      if (P.where !== where || p.out && this.lastVisit !== (visit?.name || '')) { World[where].add(P.g); P.where = where; P.path = []; act(P, null); if (p.out) { this.beside(P); } else if (!walkable('yard', Math.floor(P.g.position.x), Math.floor(P.g.position.z))) { const h = this.free(1.5, .5); put(P, h.x, h.z, 0); } }
    }
    this.lastVisit = visit?.name || ''; $('#petBtn').hidden = !L.length || !!visit && !visit.npc || inSpace;
  },
  free(x, z) { for (let r = 0; r < 6; r++) for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) if (Math.max(Math.abs(i), Math.abs(j)) === r && walkable(World.area, Math.floor(x) + i, Math.floor(z) + j)) return { x: Math.floor(x) + i + .5, z: Math.floor(z) + j + .5 }; return { x, z }; },
  beside(P) { const m = me.g.position, a = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1]].find(([i, j]) => walkable(World.area, Math.floor(m.x) + i, Math.floor(m.z) + j)) || [0, 0]; put(P, m.x + a[0] * .9, m.z + a[1] * .9, me.face); this.trail = []; this.last = null; },

  tick(dt) {
    const L = this.list(); if ((this.now += dt) > 1) { this.now = 0; this.needs(); } this.sync(); if (this.shopP) this.shopPets(dt); else if (visit?.npc === 'poppy') this.shopPets(dt);
    const m = me.g.position, night = isNight();
    if (this.last) { const d = Math.hypot(m.x - this.last.x, m.z - this.last.z), o = this.out(); if (d > .28) { if (d < 2 && o) { this.trail.push({ x: this.last.x, z: this.last.z }); if (this.trail.length > 60) this.trail.shift(); if (World.area !== 'room' && !Boat.on) this.stride(o, d); } this.last = { x: m.x, z: m.z }; } } else this.last = { x: m.x, z: m.z };
    for (const p of L) {
      const P = this.P.get(p.id); if (P && p.out && (Ride.on || Bowl.on || Deeds.lock)) { P.speed = 0; animPet(P, dt); this.trail = []; this.last = null; this.bubble(p, null); continue; } if (!P?.g.visible) { this.bubble(p, null); continue; } P.mood = this.mood(p); const q = P.g.position, dm = Math.hypot(q.x - m.x, q.z - m.z);
      if (Boat.on && p.out) { const h = Boat.h, y = Boat.g.position; q.set(y.x + Math.sin(h) * .75, y.y + .25, y.z + Math.cos(h) * .75); P.face = h; P.speed = 0; if (P.act !== 'sit') act(P, 'sit'); animPet(P, dt); this.bubble(p, P); continue; }
      if (P.busy > 0) { P.busy -= dt; P.speed = 0; if (P.busy <= 0) { act(P, null); P.after?.(); P.after = null; } }
      else if (this.play?.id === p.id) this.fetch(P, p, dt);
      else if (p.out) {
        P.speed = 0; if (dm > 7) this.beside(P); else if (dm > 1.15 && me.g.visible) { while (this.trail.length > 1 && Math.hypot(this.trail[0].x - q.x, this.trail[0].z - q.z) < .3) this.trail.shift(); const T = this.trail[0] || m, dx = T.x - q.x, dz = T.z - q.z, d = Math.hypot(dx, dz) || 1, v = clamp(dm * 2.6, 2.2, 5.4); P.speed = v; P.face = Math.atan2(dx, dz); const st = Math.min(d, v * dt); q.x += dx / d * st; q.z += dz / d * st; q.y = World.area === 'room' ? 0 : groundY(q.x, q.z); P.idle = 0; if (P.act) act(P, null); }
        else { P.idle = (P.idle || 0) + dt; if (P.idle > 1.6 && !P.act) act(P, 'sit'); if (P.idle > .3) faceTo(P, m.x, m.z); }
      } else if (night && dm > 2) { P.path = []; P.speed = 0; if (P.act !== 'sleep') act(P, 'sleep'); }
      else if (dm < 2 && !me.speed) { P.path = []; P.speed = 0; faceTo(P, m.x, m.z); if (P.act !== 'sit') act(P, 'sit'); }
      else { if (P.act && P.path.length) act(P, null); if (walkPath(P, dt, P.mood < .3 ? .8 : 1.5) && (P.wait -= dt) < 0) { P.wait = 3 + Math.random() * 7; if (Math.random() < .3) act(P, 'sit'); else { act(P, null); const a = Math.round(clamp(q.x + (Math.random() - .5) * 8, -9, 9)), b = Math.round(clamp(q.z + (Math.random() - .5) * 7, -2, 9)); if (walkable('yard', a, b)) P.path = (findPath('yard', q.x, q.z, (x, z) => x === a && z === b) || []).slice(0, 14); } } }
      animPet(P, dt); this.bubble(p, P);
    }
    this.leash();
  },
  needs() {
    const L = this.list(), n = Date.now(); let low = false; for (const p of L) { const h = clamp((n - p.t) / 36e5, 0, 500); p.t = n; for (const k in HOURS) { p[k] = Math.max(0, p[k] - h / HOURS[k] * 100); if (p[k] < 30) low = true; } if (p.love >= 30 && p.gift !== today() && this.mood(p) > .5 && World.area === 'yard' && !visit && !busy && !talk.on && this.P.get(p.id)?.g.visible) { p.gift = today(); const c = 15 + Math.floor(p.love / 10) * 4, P = this.P.get(p.id); P.hop = 1; const q = P.g.position; World.fx.burst(q.x, .2, q.z, ['#8a5a36', '#ffc93c'], 14, { up: 3 }); earn(c); toast(p.n + ' dug up ' + c + ' coins for you!'); } }
    $('#petBtn').classList.toggle('low', low); if (!$('#petPanel').hidden) this.bars();
  },
  stride(p, d) { p.walk = Math.min(100, p.walk + d / WALKM * 100); p.fun = Math.min(100, p.fun + d / WALKM * 18); if (p.walk < 75) p.done = false; if (!p.done && p.walk >= 100) { p.done = true; this.love(p, 6); const P = this.P.get(p.id); this.hearts(P, 12); this.say(P); toast('What a walk! ' + p.n + ' is happily worn out.'); save(); } },
  /* the lead between your hand and the pet's collar */
  leash() {
    const p = this.out(), P = p && this.P.get(p.id), on = P && P.g.visible && me.g.visible && !Boat.on && !Ride.on && !Deeds.lock && World.area !== 'room' && this.play?.id !== p.id && !Fishing.on; if (!on) { if (this.line) this.line.visible = false; return; }
    if (!this.line) { this.line = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(48), 3)), new THREE.LineBasicMaterial({ color: '#c0392b' })); this.line.frustumCulled = false; } if (this.line.parent !== World[World.area]) World[World.area].add(this.line); this.line.visible = true;
    const a = me.arms[1].localToWorld(new THREE.Vector3(.05, -.27, 0)), b = P.g.localToWorld(new THREE.Vector3(0, P.kind === 'duck' ? .36 : .42, .16)), d = a.distanceTo(b), L = this.line.geometry.attributes.position; for (let i = 0; i < 16; i++) { const t = i / 15, x = mix(a.x, b.x, t), z = mix(a.z, b.z, t); L.setXYZ(i, x, mix(a.y, b.y, t) - Math.sin(t * Math.PI) * Math.max(0, .42 - d * .16) - World.bendDrop(x, z), z); } L.needsUpdate = true;
  },
  bubble(p, P) {
    let e = this.bub.get(p.id); const w = this.worst(p), show = P && p[w] < 30 && !talk.on && !P.busy && !(this.play?.id === p.id) && $('#petPanel').hidden; if (!show) { if (e) e.hidden = true; return; }
    if (!e) { e = document.createElement('div'); e.className = 'petbub'; document.body.append(e); this.bub.set(p.id, e); } if (e.dataset.w !== w) { e.dataset.w = w; e.innerHTML = `<svg><use href="#i-${{ food: 'bowl', walk: 'paw', fun: 'ball' }[w]}"/></svg>`; }
    const q = P.g.position, v = World.project(q.x, q.y + 1.05, q.z); e.hidden = v.x < 0 || v.x > innerWidth || v.y < 40; e.style.transform = `translate(${v.x}px,${v.y}px) translate(-50%,-100%)`;
  },

  /* ---------- caring ---------- */
  ready(p) { const P = this.P.get(p.id); if (!P) return null; if (P.busy > 0 || this.play || busy) return null; if (!P.g.visible) { toast(p.n + ' is waiting at home in the garden.'); return null; } if (Math.hypot(P.g.position.x - me.g.position.x, P.g.position.z - me.g.position.z) > 1.9) { P.path = []; this.beside(P); P.hop = 1; } P.path = []; faceTo(P, me.g.position.x, me.g.position.z); faceTo(me, P.g.position.x, P.g.position.z); return P; },
  feed(p, k) {
    const o = own(), fav = k !== 'kibble' && PETS[p.k].fav(k); if (p.food > 92) return toast(p.n + ' is full to the ears.'); if (k === 'kibble' ? !(o.kibble > 0) : !(o.basket[k] > 0)) return; const P = this.ready(p); if (!P) return;
    if (k === 'kibble') o.kibble--; else if (--o.basket[k] <= 0) delete o.basket[k]; const y = P.g.position, a = P.face, bx = y.x + Math.sin(a) * .5, bz = y.z + Math.cos(a) * .5; const b = new Kit(); b.cyl(.15, .12, .08, '#e8604f', 0, 0, 0, { m: 'smooth' }); b.cyl(.125, .125, .02, '#7a4b2c', 0, .065, 0, { m: 'soil', r: .005 }); const m = b.mesh(); m.position.set(bx, y.y, bz); World[World.area].add(m);
    P.speed = 0; act(P, 'eat'); P.busy = 2.2; for (let i = 0; i < 4; i++) setTimeout(() => Sound.play('brush'), 200 + i * 450); this.menu = null; this.panel(p.id);
    P.after = () => { m.parent?.remove(m); m.geometry.dispose(); const hungry = p.food < 70; p.food = Math.min(100, p.food + (fav ? 75 : k === 'kibble' ? 50 : 40)); this.love(p, hungry ? (fav ? 7 : 4) : 1); this.hearts(P, fav ? 12 : 5); this.say(P); if (fav) { P.hop = 1; toast(p.n + '’s favourite!'); } this.bars(); save(); }; hud(); save();
  },
  stroke(p) { const P = this.ready(p); if (!P) return; act(P, 'love'); P.busy = 1.3; act(me, 'talk'); setTimeout(() => me.act === 'talk' && !talk.on && act(me, null), 1200); this.hearts(P, 7); this.say(P); const dull = p.fun < 90; p.fun = Math.min(100, p.fun + 8); if (dull) this.love(p, 1); this.bars(); save(); },
  takeOut(p) { const go = !p.out; if (go) { const P = this.P.get(p.id); if (visit || World.area !== 'yard' && !P?.g.visible) return toast(p.n + ' is waiting at home in the garden.'); } for (const q of this.list()) q.out = false; p.out = go; this.sync(); this.trail = []; const P = this.P.get(p.id); if (go && P) { P.path = []; act(P, null); this.beside(P); P.hop = 1; this.say(P); toast(p.walk >= 100 ? p.n + ' is coming along!' : 'Lead on! Walk around the island or the village together.'); } else toast(p.n + ' heads back to the garden.'); Sound.play('pop'); this.panel(p.id); save(); },
  throwBall(p) {
    if (Fishing.on) Fishing.stop(); const P = this.ready(p); if (!P) return; const m = me.g.position; let best = null; for (let i = 0; i < 40 && !best; i++) { const a = Math.random() * 6.283, d = World.area === 'room' ? 2 + Math.random() * 1.5 : 3 + Math.random() * 2.2, x = Math.floor(m.x + Math.sin(a) * d), z = Math.floor(m.z + Math.cos(a) * d); if (walkable(World.area, x, z) && (World.area === 'room' || shore(x + .5, z + .5) < .6)) { const q = findPath(World.area, P.g.position.x, P.g.position.z, (i, j) => i === x && j === z); if (q && q.length < 14) best = { x: x + .5, z: z + .5, q }; } } if (!best) return toast('There’s no room to throw here.');
    if (!this.ball) { const k = new Kit(); k.sph(.09, '#ff7d6b', 0, 0, 0, { m: 'cloth', n: 16 }); k.tor(.088, .012, WHITE, 0, 0, 0, { m: 'cloth' }); this.ball = k.mesh(); } World[World.area].add(this.ball); this.ball.visible = true; this.play = { id: p.id, st: 0, t: 0, ...best, x0: m.x, y0: m.y + .9, z0: m.z, area: World.area }; faceTo(me, best.x, best.z); act(me, 'wave'); setTimeout(() => me.act === 'wave' && act(me, null), 600); Sound.play('cast'); $('#petPanel').hidden = true;
  },
  endPlay() { this.play = null; if (this.ball) this.ball.visible = false; },
  fetch(P, p, dt) {
    const f = this.play, b = this.ball.position; if (World.area !== f.area || busy) return this.endPlay(); f.t += dt; const g = World.area === 'room' ? 0 : groundY(f.x, f.z); if (P.act) act(P, null);
    if (f.st < 2) { const t = clamp(f.t / .75, 0, 1); b.set(mix(f.x0, f.x, t), mix(f.y0, g + .09, t) + Math.sin(t * Math.PI) * 1.3 + (t >= 1 ? Math.abs(Math.sin((f.t - .75) * 8)) * .25 * Math.max(0, 1 - (f.t - .75) * 1.6) : 0), mix(f.z0, f.z, t)); }
    if (f.st === 0) { faceTo(P, b.x, b.z); if (f.t > .35) { f.st = 1; P.path = f.q; } } else if (f.st === 1) { if (walkPath(P, dt, 4.4) && f.t > .8) { f.st = 2; Sound.play('pick'); const m = me.g.position; P.path = (findPath(World.area, P.g.position.x, P.g.position.z, (x, z) => Math.hypot(x + .5 - m.x, z + .5 - m.z) < 1.3) || []); } }
    else { const h = P.head.localToWorld(new THREE.Vector3(0, -.02, .28)); b.copy(h); if (walkPath(P, dt, 3.6)) { this.endPlay(); faceTo(P, me.g.position.x, me.g.position.z); P.hop = 1; const bored = p.fun < 80; p.fun = Math.min(100, p.fun + 34); if (bored) this.love(p, 4); this.hearts(P, 8); this.say(P); act(P, 'love'); P.busy = .9; this.trail = []; this.panel(p.id); save(); } }
  },

  /* ---------- panels ---------- */
  panel(id) {
    const L = this.list(), p = L.find(q => q.id === id) || L.find(q => q.out) || L[0]; if (!p) return; if (this.sel !== p.id) this.menu = null; this.sel = p.id; const o = own(), hr = Math.floor(p.love / 10), foods = [['kibble', 'Pet food', o.kibble || 0], ...Object.entries(o.basket).filter(([k, n]) => n > 0 && k !== 'boot' && k !== 'wool').sort((a, b) => !!PETS[p.k].fav(b[0]) - !!PETS[p.k].fav(a[0])).map(([k, n]) => [k, good(k).n, n])];
    $('#ppTabs').innerHTML = L.length > 1 ? L.map(q => `<button class="chip${q === p ? ' on' : ''}" data-pet="tab" data-v="${q.id}"></button>`).join('') : ''; $('#ppTabs').querySelectorAll('button').forEach((b, i) => b.textContent = L[i].n); if (document.activeElement !== $('#ppName')) $('#ppName').value = p.n;
    $('#ppHeart').textContent = 'Friendship ' + hr + ' of 10'; $('#ppBars').innerHTML = [['food', 'Tummy'], ['walk', 'Walks'], ['fun', 'Fun']].map(([k, n]) => `<div class="bar"><span>${n}</span><i><u data-bar="${k}"></u></i></div>`).join('');
    $('#ppBtns').innerHTML = this.menu === 'food' ? foods.map(([k, n, c]) => `<button class="btn" data-pet="eat" data-v="${k}"${c ? '' : ' disabled'}>${n} × ${c}${k !== 'kibble' && PETS[p.k].fav(k) ? ' ♥' : ''}</button>`).join('') + `<button class="btn" data-pet="back">Back</button>` : `<button class="btn main" data-pet="food">Feed</button><button class="btn main" data-pet="walk">${p.out ? 'End the walk' : 'Go for a walk'}</button><button class="btn" data-pet="ball">Throw a ball</button><button class="btn" data-pet="pat">Stroke</button>`;
    $('#ppTip').textContent = this.menu === 'food' ? PETS[p.k].likes + '. Poppy sells pet food.' : ''; if (sel) select(null); $('#skyPanel').hidden = true; $('#petPanel').hidden = false; this.bars();
  },
  bars() { const p = this.list().find(q => q.id === this.sel); if (!p || $('#petPanel').hidden) return; $('#ppBars').querySelectorAll('[data-bar]').forEach(u => { const v = p[u.dataset.bar]; u.style.width = Math.max(3, v) + '%'; u.className = v < 30 ? 'low' : ''; }); $('#ppFeel').textContent = p.n + ' ' + this.feel(p) + '.'; $('#ppHeart').textContent = 'Friendship ' + Math.floor(p.love / 10) + ' of 10'; },
  shop(pick_) {
    this.pick = { ...(this.pick || {}), ...pick_ }; const o = own(), n = this.list().length; $('#petShop h2').textContent = 'Poppy’s pet shop'; $('#psCoins').textContent = o.coins.toLocaleString() + ' coins';
    $('#psList').innerHTML = `<li><canvas width="150" height="150" data-th="!bowl"></canvas><div><b>Pet food</b><span>You have ${o.kibble || 0}</span></div><button class="btn main" data-shop="kibble"${o.coins < KIBBLE * 5 ? ' disabled' : ''}>5 for ${KIBBLE * 5}</button></li>` + Object.entries(PETS).filter(([, d]) => !d.land).map(([k, d]) => { const c = this.pick[k] || d.coats[0]; return `<li><canvas width="150" height="150" data-th="!${k}${c}"></canvas><div><b>${d.n}</b><span>${d.likes}</span><div class="sws">${d.coats.map((q, i) => `<button class="sw${q === c ? ' on' : ''}" style="background:${q}" data-shop="coat" data-k="${k}" data-v="${q}" aria-label="Coat ${i + 1}"></button>`).join('')}</div></div><button class="btn main" data-shop="adopt" data-k="${k}"${o.coins < d.price || n >= MAXPETS ? ' disabled' : ''}>${d.price}</button></li>`; }).join('');
    $('#psNote').textContent = n >= MAXPETS ? 'Your home is full: three pets is the most you can keep.' : 'You can keep up to three pets. Each comes with 3 meals.'; $('#petShop').hidden = false; $('#psList').querySelectorAll('canvas').forEach(c => Thumbs.draw(c));
  },
  /* animals waiting in Poppy's shop */
  shopPets(dt) {
    if (visit?.npc !== 'poppy') { for (const P of this.shopP || []) { P.g.parent?.remove(P.g); P.g.traverse(o => o.geometry?.dispose()); } this.shopP = null; return; }
    if (!this.shopP) this.shopP = [['kitten', '#8f959e', -3.4, -.6, .5], ['bunny', '#f6eadb', 2.9, .6, -.6], ['duck', '#ffd95a', 1.9, -1.4, 0], ['pup', '#e3b06a', -2.4, 1.3, .9]].map(([k, c, x, z, f]) => { const P = makePet(k, c); World.room.add(P.g); put(P, x, z, f); P.wait = 1 + Math.random() * 4; act(P, 'sit'); return P; });
    for (const P of this.shopP) { if (walkPath(P, dt, 1.1) && (P.wait -= dt) < 0) { P.wait = 2 + Math.random() * 6; if (Math.random() < .45) act(P, 'sit'); else { act(P, null); const q = P.g.position, a = Math.floor(q.x + (Math.random() - .5) * 3), b = Math.floor(q.z + (Math.random() - .5) * 3); if (walkable('room', a, b) && b < 3) P.path = (findPath('room', q.x, q.z, (x, z) => x === a && z === b) || []).slice(0, 5); } } animPet(P, dt); }
  },
  near() { const m = me.g.position; let r = null, b = 1.5; for (const p of this.list()) { const P = this.P.get(p.id); if (!P?.g.visible || P.busy > 0 || this.play) continue; const d = Math.hypot(P.g.position.x - m.x, P.g.position.z - m.z); if (d < b) { b = d; r = p; } } return r; },
  hit(x, y, z) { if (y > .95) return null; for (const p of this.list()) { const P = this.P.get(p.id); if (P?.g.visible && Math.hypot(P.g.position.x - x, P.g.position.z - z) < .34) return { pet: p }; } return null; },
  init() {
    $('#petBtn').onclick = () => { if (busy || talk.on) return; Sound.play('tap'); if (!$('#petPanel').hidden) $('#petPanel').hidden = true; else { this.menu = null; this.panel(this.out()?.id || this.sel); } }; $('#ppClose').onclick = () => { $('#petPanel').hidden = true; }; $('#psClose').onclick = () => { $('#petShop').hidden = true; };
    $('#ppName').oninput = e => { const p = this.list().find(q => q.id === this.sel), n = cleanName(e.target.value); if (p && n) { p.n = n; this.bars(); save(); } }; $('#ppName').onblur = () => this.panel(this.sel); $('#ppName').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); e.target.blur(); cv.focus(); } };
    $('#petPanel').addEventListener('click', e => { const b = e.target.closest('[data-pet]'); if (!b) return; const p = this.list().find(q => q.id === this.sel), a = b.dataset.pet, v = b.dataset.v; if (a === 'tab') { this.menu = null; this.panel(+v); } if (!p) return; if (a === 'food') { this.menu = 'food'; this.panel(p.id); } if (a === 'back') { this.menu = null; this.panel(p.id); } if (a === 'eat') this.feed(p, v); if (a === 'walk') this.takeOut(p); if (a === 'ball') this.throwBall(p); if (a === 'pat') this.stroke(p); });
    $('#petShop').addEventListener('click', e => { const b = e.target.closest('[data-shop]'); if (!b || b.disabled) return; const { shop: a, k, v } = b.dataset, y = $('#psList').scrollTop; if (a === 'kibble') { own().kibble = (own().kibble || 0) + 5; earn(-KIBBLE * 5); this.shop(); } if (a === 'coat') { Sound.play('tap'); this.shop({ [k]: v }); } if (a === 'adopt') return this.adopt(k, this.pick[k] || PETS[k].coats[0]); $('#psList').scrollTop = y; });
  },
};
function petThumb(k) { if (k.startsWith('wegg:')) { const q = new Kit(); eggKit(q, 0, 0, 0, 1.6, WCOATS[k.slice(5)][0]); return q.mesh(); } if (k.startsWith('deed:')) { const q = new Kit(); DEEDS[k.slice(5)].icon(q); return q.mesh(); } if (k.startsWith('who:')) { const v = folk(k.slice(4)); return makeNpc(v.look).g; } if (k === 'bowl') { const q = new Kit(); q.cyl(.3, .24, .17, '#e8604f', 0, 0, 0, { m: 'smooth' }); q.sph(.24, '#a8703f', 0, .16, 0, { sy: .4, m: 'soil' }); return q.mesh(); } if (k.startsWith('dish:')) { const q = new Kit(), d = k.slice(5); if (d.startsWith('ice-')) coneKit(q, ICES[d.slice(4)][1], 1.6); else MEALS[d].f(q); return q.mesh(); } if (k.startsWith('hat:')) { const q = new Kit(); q.sph(.42, '#ffd9b8', 0, .3, 0, { sy: .92, n: 24 }); q.sph(.45, '#7a4a35', 0, .39, -.07, { sy: .92, n: 22, rx: -.35 }); faceKit(q, { eye: [.15, .27, .375], blush: '#ff9f8f' }); hatKit(q, k.slice(4), '#5bb8f0'); return q.mesh(); } if (k.startsWith('brew:')) { const q = new Kit(); bottle(q, BREWS[k.slice(5)].c); return q.mesh(); } const i = k.indexOf('#'), P = (BEASTS[k.slice(0, i)] ? makeBeast : makePet)(k.slice(0, i), k.slice(i)); P.g.rotation.y = .35; return P.g; }
