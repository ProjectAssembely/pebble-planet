/* Your own sailing boat. It waits off the end of the jetty at home, in the village and on the king's planet.
   Steer with the keys, or hold or tap where you want to go. Things drift about out there, and some fish only live in deep water. */
Object.assign(FISH, {
  tuna: { n: 'Bluefin tuna', p: 'bluefin tuna', sell: 48, w: 3, at: 'deep', cm: [90, 260], c: ['#2f4f7f', '#dfe7ee'], fin: '#ffd23c' },
  sunfish: { n: 'Ocean sunfish', p: 'ocean sunfish', sell: 85, w: 1.2, at: 'deep', when: 'day', cm: [120, 300], c: ['#8d99a6', '#cfd6dc'], tall: 1 },
  lantern: { n: 'Lanternfish', p: 'lanternfish', sell: 60, w: 2.4, at: 'deep', when: 'night', cm: [9, 30], c: ['#2b2f55', '#5a6bb0'], glow: '#8ff0ff' },
});
const ISLETS = [[-2.1, 31, 1.5], [-1.15, 35, 2], [-.2, 29, 1.2]].map(([a, d, s]) => ({ x: Math.cos(a) * d, z: Math.sin(a) * d, r: 1.7 * s + .9 })), MOOR = { x: -2.3, z: 20.7, h: .35 }, SEA = ['yard', 'village', 'king'];
const NOTES = ['“To whoever finds this: hello! That’s all. I just wanted to say hello.”', '“Help! I am stuck on a very small island. It has a nice view. Actually, never mind.”', '“Dear sea, please send back my other boot.”', '“Recipe for soup: water, salt, patience. The sea has done the first two.”', '“If you can read this, the cork worked.”', '“X marks the spot. I forgot to draw the map.”', '“I counted the waves today. All of them. Ask me anything.”', '“Message 1 of 2.”', '“Message 2 of 2. Did you get the first one?”', '“The big fish only come up where the water is dark. Don’t tell Finn I told you.”'];
const Boat = {
  on: false, x: MOOR.x, z: MOOR.z, h: MOOR.h, v: 0, to: null, ptr: null, g: null, col: '', area: '', loot: [], wake: 0, snd: 0, roll: 0,
  build() {
    const c = own().look?.trim || LOOK.trim; if (this.g && this.col === c) return; const old = this.g, k = new Kit(), wood = '#a86b3c'; this.col = c;
    k.add(new THREE.SphereGeometry(1, 34, 14, 0, 6.2832, 1.5708, 1.5708), WHITE, 0, .34, 0, { sx: .86, sy: .72, sz: 1.72, m: 'wood' }); k.tor(1, .075, c, 0, .35, 0, { rx: 1.5708, sx: .87, sy: 1.73, n: 40 }); k.tor(1, .04, c, 0, .16, 0, { rx: 1.5708, sx: .84, sy: 1.68, n: 40 }); k.cyl(1, 1, .05, wood, 0, .2, 0, { sx: .8, sz: 1.62, n: 32, r: .01, m: 'wood' });
    k.box(1.3, .09, .3, lt(wood, .2), 0, .34, -1.05, { m: 'wood' }); k.box(.9, .09, .26, lt(wood, .2), 0, .34, 1.15, { m: 'wood' }); k.cone(.08, .5, wood, 0, .3, 1.72, { rx: 1.25, n: 8 });
    k.cyl(.05, .065, 3.3, DWOOD, 0, .2, .5, { n: 10 }); k.cyl(.035, .035, 1.8, DWOOD, 0, .87, -.33, { rx: 1.5708, n: 8 }); // mast and boom, clear of your head
    const sail = new THREE.BufferGeometry(), P = [], I = [], N = 9; for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) { const t = i / N, u = j / N, w = 1.62 * (1 - t), z = .44 - w * u; P.push(Math.sin(u * 3.1416) * Math.sin(t * 2.8 + .3) * .2 * (1 - t * .5), 1.84 + t * 1.6, z); } for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const a = i * (N + 1) + j, b = a + N + 1; I.push(a, b, a + 1, a + 1, b, b + 1, a, a + 1, b, a + 1, b + 1, b); } sail.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); sail.setIndex(I); const two = sail.toNonIndexed(); two.computeVertexNormals(); k.add(two, '#fff6e4', 0, 0, 0, { m: 'cloth', glow: .14 });
    k.star(.2, .03, c, .17, 2.3, -.02, { ry: 1.5708, m: 'cloth' }); k.star(.2, .03, c, -.0, 2.3, -.02, { ry: 1.5708, m: 'cloth' }); k.box(.03, .18, .42, c, 0, 3.38, .27, { r: .01, sway: .7 }); k.sph(.07, GOLD, 0, 3.54, .5);
    k.cyl(.02, .02, .5, '#4a4f5a', 0, .3, 1.35, { n: 6, m: 'metal' }); k.sph(.1, '#ffe9a8', 0, .86, 1.35, { glow: 1, n: 12 }); k.tor(.2, .055, '#ff7d6b', .72, .42, -.45, { ry: 1.5708, rx: .2, n: 18 });
    this.g = k.mesh(); this.g.rotation.order = 'YXZ'; const l = glowDisc(5); l.position.y = .9; this.g.add(l); if (old) { old.parent?.add(this.g); old.parent?.remove(old); old.geometry.dispose(); }
  },
  /* called whenever you change place: the boat is back at the jetty there */
  place(a) { this.leave(); this.area = SEA.includes(a) ? a : ''; if (!this.area) return; this.build(); World[a].add(this.g); Object.assign(this, MOOR); this.v = 0; for (const q of this.loot) q.m.parent?.remove(q.m); this.loot = []; this.pose(); },
  leave() { if (!this.on) return; this.on = false; this.v = 0; this.to = this.ptr = null; document.body.classList.remove('boating'); if (Fishing.on) Fishing.stop(); World.tilt = .38; World.zoomTo = null; World.zoom = 1; },
  here() { return !!this.area && this.area === World.area && !visit; },
  /* open water the boat can float on */
  free(x, z) { if (shore(x, z) < 4 || Math.abs(x) < 1.75 && z > 0 && z < 20.4 || Math.hypot(x, z) > 47) return false; return World.area !== 'yard' || ISLETS.every(q => Math.hypot(q.x - x, q.z - z) > q.r); },
  board() { return this.here() && !this.on && !Police.on && Math.hypot(me.g.position.x - this.x, me.g.position.z - this.z) < 4.4 ? { t: 'Sail your boat', go: () => this.start() } : null; },
  walkTo() { const n = []; for (let i = -5; i <= 5; i++) for (let j = -5; j <= 5; j++) { const x = Math.floor(this.x) + i, z = Math.floor(this.z) + j, d = Math.hypot(x + .5 - this.x, z + .5 - this.z); if (d < 4.2 && walkable(World.area, x, z)) n.push(x + ',' + z); } goTo((a, b) => n.includes(a + ',' + b), () => this.start()); },
  start() {
    if (this.on || busy || talk.on || !this.here() || Police.on) return; if (place) cancelPlace(); select(null); if (Fishing.on) Fishing.stop(); mode = null; tool = null; drawer(); me.path = []; me.then = null; me.todo = []; doing = null; clearMarks(); act(me, null); pan.set(0, 0, 0); this.build(); this.on = true; this.v = 0; this.to = null; me.face = this.h; me.hop = 1; document.body.classList.add('boating'); World.zoomTo = 1.25; Sound.play('water'); this.pose();
    toast(matchMedia('(hover: none)').matches ? 'Hold or tap the sea to steer. Sail over floating things to pick them up.' : 'Steer with WASD, or hold the mouse on the sea. Sail over floating things to pick them up.');
  },
  /* the nearest dry tile, if the boat is close enough to hop out */
  beach() { let b = 4.6, r = null; for (let i = -5; i <= 5; i++) for (let j = -5; j <= 5; j++) { const x = Math.floor(this.x) + i, z = Math.floor(this.z) + j, d = Math.hypot(x + .5 - this.x, z + .5 - this.z); if (d < b && walkable(World.area, x, z)) { b = d; r = { x: x + .5, z: z + .5 }; } } return r; },
  ashore() { const s = this.beach(); if (!s || busy || talk.on) return; this.leave(); put(me, s.x, s.z, Math.atan2(s.x - this.x, s.z - this.z)); me.hop = 1; Sound.play('step'); const p = Pets.out(), P = p && Pets.P.get(p.id); if (P) { act(P, null); Pets.beside(P); } },
  near() {
    if (this.v < 3 && this.beach()) return { t: 'Step ashore', go: () => this.ashore() }; const far = Math.hypot(this.x, this.z) > 43;
    if (far && World.area !== 'king') { const to = World.area === 'yard' ? 'village' : 'yard'; return { t: to === 'yard' ? 'Sail home' : 'Sail on to the village', go: () => sail(to, true) }; } return null;
  },
  /* where on the water a finger or the mouse is pointing */
  sea(px, py) { const o = World.cam.position, d = new THREE.Vector3(px / innerWidth * 2 - 1, 1 - py / innerHeight * 2, .5).unproject(World.cam).sub(o).normalize(); for (let t = 4; t < 110; t += .3) { const x = o.x + d.x * t, z = o.z + d.z * t; if (o.y + d.y * t + World.bendDrop(x, z) <= -.5) return { x, z }; } return d.y < .2 ? { x: o.x + d.x * 80, z: o.z + d.z * 80 } : null; },
  point(e) { this.ptr = { x: e.clientX, y: e.clientY }; }, release() { if (this.ptr) { this.to = this.sea(this.ptr.x, this.ptr.y) || this.to; this.ptr = null; } },
  steer(dt) {
    me.speed = 0; let x = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0), z = (keys.s || keys.arrowdown ? 1 : 0) - (keys.w || keys.arrowup ? 1 : 0), want = 0; const still = busy || talk.on || Library.up() || me.holdT > 0;
    if (this.ptr) this.to = this.sea(this.ptr.x, this.ptr.y) || this.to; if (x || z) { this.to = null; want = 6.6; } else if (this.to) { x = this.to.x - this.x; z = this.to.z - this.z; const d = Math.hypot(x, z); if (d < .7) { this.to = null; x = z = 0; } else want = Math.min(6.6, 1.2 + d * 1.1); } if (still) { want = 0; x = z = 0; }
    let turn = 0; if (x || z) { let d = Math.atan2(x, z) - this.h; d = Math.atan2(Math.sin(d), Math.cos(d)); turn = clamp(d * 3, -2.3, 2.3); this.h += turn * dt; want *= clamp(Math.cos(d) * 1.1 + .25, .22, 1); }
    this.v += (want - this.v) * (1 - Math.exp(-dt * (want > this.v ? 1.5 : 1.1))); this.roll += (-turn * .07 * this.v / 6 - this.roll) * Math.min(1, dt * 4);
    const nx = this.x + Math.sin(this.h) * this.v * dt, nz = this.z + Math.cos(this.h) * this.v * dt; if (this.free(nx, nz)) { this.x = nx; this.z = nz; } else { // slide along the shore, and never get wedged
      const s = this.v * dt * .6; let ok = false; for (const a of [.5, -.5, 1, -1, 1.5, -1.5]) { const X = this.x + Math.sin(this.h + a) * s, Z = this.z + Math.cos(this.h + a) * s; if (this.free(X, Z)) { this.x = X; this.z = Z; ok = true; break; } } if (!ok) this.v *= Math.exp(-dt * 8); else this.v *= Math.exp(-dt * 1.2); if (this.to && Math.hypot(this.to.x - this.x, this.to.z - this.z) < 5 && !this.ptr) this.to = null; }
  },
  pose() { const T = U.uT.value, w = .7 + U.uWind.value.z * .5, g = this.g; if (!g) return; g.position.set(this.x, -.72 + Math.sin(T * 1.5) * .05 * w, this.z); g.rotation.set(Math.sin(T * 1.2) * .035 * w - this.v * .008, this.h, Math.sin(T * 1.05 + 1) * .05 * w + this.roll); if (this.on) { const p = me.g.position; p.set(this.x - Math.sin(this.h) * .62, g.position.y + .25, this.z - Math.cos(this.h) * .62); if (!Fishing.on && !(me.holdT > 0)) me.face = this.h; } },
  tick(dt) {
    if (!this.g) return; this.g.visible = this.here(); if (!this.here()) return; this.pose(); this.drift(dt); for (const q of this.trail) if ((q.t += dt) < 2.4) { const u = q.t / 2.4; q.m.visible = true; q.m.scale.setScalar(.36 + u * .8); q.m.material.opacity = (isNight() ? .05 : .13) * (1 - u) * (1 - u); } else q.m.visible = false; if (!this.on) return; const b = World.fx, s = Math.sin(this.h), c = Math.cos(this.h);
    if (this.v > 1.2) { this.wake += dt * this.v * 3.4; while (this.wake > 1) { this.wake--; const q = Math.random() < .5 ? -1 : 1; if (Math.random() < .5) b.burst(this.x + s * 1.35 + c * q * .4, -.62, this.z + c * 1.35 - s * q * .4, ['#ffffff', '#e4f4f8'], 1, { g: 3, up: .9, sp: .3, size: .05, life: .5, floor: -.7 }); this.foam(this.x - s * 1.35 + c * q * .3, this.z - c * 1.35 - s * q * .3); } if ((this.snd -= dt) < 0) { this.snd = 2.6; Sound.play('water'); } }
    // sailing round the back, the view tips up so the house or the castle never hides you
    const back = clamp((-6 - this.z) / 9, 0, 1) * clamp((24 - Math.abs(this.x)) / 8, 0, 1); World.tilt += (mix(.38, 1, back) - World.tilt) * Math.min(1, dt * 1.6); if (back > .3 && World.zoom < 1.45 && !World.zoomTo) World.zoomTo = 1.5;
  },
  /* foam behind the boat: flat discs that spread and fade */
  trail: [], ti: -1,
  foam(x, z) { let q = this.trail[this.ti = (this.ti + 1) % 44]; if (!q) { q = this.trail[this.ti] = { m: new THREE.Mesh(new THREE.CircleGeometry(1, 18).rotateX(-Math.PI / 2), ghostMat('#ffffff')) }; q.m.frustumCulled = false; q.m.renderOrder = 3; } World[World.area].add(q.m); q.m.position.set(x, -.7 + this.ti * .0004, z); q.t = 0; },
  /* ---------- things adrift ---------- */
  spawn(first) {
    const r = Math.random(), t = r < .5 ? 'barrel' : r < .77 ? 'crate' : r < .96 ? 'bottle' : 'chest', k = new Kit(); let x, z; for (let i = 0; i < 40; i++) { const a = Math.random() * 6.283, d = 22 + Math.random() * 20; x = Math.cos(a) * d; z = Math.sin(a) * d; if (this.free(x, z) && this.free(x + 1.5, z) && this.free(x - 1.5, z) && shore(x, z) > 6 && Math.hypot(x - this.x, z - this.z) > (first ? 5 : 13) && this.loot.every(q => Math.hypot(q.x - x, q.z - z) > 6)) break; }
    if (t === 'barrel') { k.cyl(.3, .3, .8, '#a86b3c', 0, -.4, 0, { m: 'wood', r: .08, n: 18, rx: 1.45 }); for (const e of [-.24, .24]) k.tor(.31, .03, '#6b7480', 0, .02 - e * .1, e, { m: 'metal', n: 20 }); }
    if (t === 'crate') { k.box(.7, .6, .7, '#c98f5a', 0, -.25, 0, { m: 'wood', r: .03, rz: .15 }); for (const e of [-.3, .3]) k.box(.76, .1, .76, '#8a5a36', 0, .02 + e * .8, 0, { m: 'wood', r: .02, rz: .15 }); }
    if (t === 'bottle') { k.cyl(.13, .14, .4, '#8fdcc4', 0, -.05, 0, { m: 'smooth', rz: 1.1, n: 14 }); k.cyl(.05, .07, .18, '#8fdcc4', -.27, .19, 0, { m: 'smooth', rz: 1.1, n: 10 }); k.cyl(.055, .055, .08, WOOD, -.36, .29, 0, { rz: 1.1, n: 8 }); k.cyl(.07, .07, .28, CREAM, .02, .02, .06, { rz: 1.1, n: 10, glow: .3 }); }
    if (t === 'chest') { k.box(.9, .45, .6, '#8a5a36', 0, -.2, 0, { m: 'wood' }); k.cyl(.3, .3, .9, '#a86b3c', 0, -.2, 0, { rz: 1.5708, n: 20, m: 'wood' }); for (const e of [-.32, .32]) k.box(.09, .78, .64, GOLD, e, -.22, 0, { r: .03 }); k.box(.18, .2, .08, GOLD, 0, .14, .31, { r: .03 }); }
    const m = k.mesh(); m.rotation.y = Math.random() * 6.283; World[World.area].add(m); this.loot.push({ m, t, x, z, p: Math.random() * 6, s: 0 });
  },
  drift(dt) {
    if (this.on && this.loot.length < 6 && (this.next = (this.next ?? 0) - dt) < 0) { const first = !this.loot.length && !this.seeded; if (first) { this.seeded = 1; for (let i = 0; i < 5; i++) this.spawn(true); } else this.spawn(!this.loot.length); this.next = 40 + Math.random() * 20; }
    const T = U.uT.value; for (const q of [...this.loot]) { q.s = Math.min(1, q.s + dt * 2); q.m.scale.setScalar(q.s); q.m.position.set(q.x, -.66 + Math.sin(T * 1.6 + q.p) * .06, q.z); q.m.rotation.x = Math.sin(T * 1.1 + q.p) * .14; q.m.rotation.z = Math.cos(T * .9 + q.p) * .12; if (this.on && !busy && Math.hypot(q.x - this.x, q.z - this.z) < 1.75) this.take(q); }
  },
  take(q) {
    this.loot = this.loot.filter(e => e !== q); q.m.parent?.remove(q.m); q.m.geometry.dispose(); World.fx.burst(q.x, -.3, q.z, ['#dff3fa', '#ffd95a', '#fff'], 22, { up: 3, floor: -.7 }); const o = own();
    if (q.t === 'crate') { const k = pick(['radish', 'radish', 'carrot', 'carrot', 'berry']); o.basket[k] = (o.basket[k] || 0) + 1; hud(); basketPop(); save(); Sound.play('done'); return toast('A crate! There’s a ' + CROPS[k].n.toLowerCase() + ' in it, still fresh.'); }
    const n = q.t === 'chest' ? 60 : q.t === 'bottle' ? 3 : 5 + (Math.random() * 8 | 0); earn(n); if (q.t === 'chest') Sound.play('done'); toast(q.t === 'chest' ? 'Treasure! ' + n + ' coins, and it smells of seaweed.' : q.t === 'bottle' ? 'A message in a bottle: ' + pick(NOTES) : 'A barrel, with ' + n + ' coins rattling inside.');
  },
  /* the boat another player is sailing */
  other() { const k = new Kit(); k.add(new THREE.SphereGeometry(1, 24, 10, 0, 6.2832, 1.5708, 1.5708), WHITE, 0, .09, 0, { sx: .86, sy: .72, sz: 1.72, m: 'wood' }); k.tor(1, .075, '#5bb8f0', 0, .1, 0, { rx: 1.5708, sx: .87, sy: 1.73, n: 30 }); k.cyl(1, 1, .05, '#a86b3c', 0, -.05, 0, { sx: .8, sz: 1.62, n: 24, r: .01, m: 'wood' }); k.cyl(.05, .065, 3.3, DWOOD, 0, -.05, .5, { n: 8 }); k.prism(1.6, 1.5, .04, '#fff6e4', 0, 1.6, -.32, { ry: 1.5708, m: 'cloth' }); const m = k.mesh(); m.position.z = .62; return m; },
};
