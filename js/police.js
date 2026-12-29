/* The law. Stealing can set off the alarm: Officer Bolt turns up and runs after you. Reach your rocket (or the boat) and
   you are only wanted for a while. Get caught and you lose every coin, everything in your basket and everything you stole. */
const HEAT = { c: .22, m: .5, f: .65 }, WANTED = 10 * 60e3, HUNT = 45; // chance of an alarm per theft, how long you stay wanted (ms), how long a chase lasts (s)
const BOLT = { fur: '#c9a27a', muzzle: '#f6e8d2', coat: '#2f4a86', ears: 'pup', boots: '#2b2b33', scale: 1.1,
  body(k) { k.box(.05, .34, .04, '#1f3260', 0, .16, .275, { r: .01 }); for (const y of [.2, .3, .4]) k.sph(.018, GOLD, .045, y, .29, { n: 7, m: 'metal' }); k.star(.075, .035, GOLD, -.14, .36, .245); k.cyl(.285, .29, .07, '#1d1d24', 0, .14, 0, { r: .02 }); k.box(.09, .07, .04, GOLD, 0, .14, .285, { r: .015 }); },
  acc(k) { k.cyl(.33, .29, .12, '#2f4a86', 0, .62, -.02, { r: .03 }); k.sph(.34, '#2f4a86', 0, .74, -.02, { sy: .32, n: 20 }); k.cyl(.3, .3, .05, '#1d1d24', 0, .61, -.01, { r: .015 }); k.sph(.2, '#1d1d24', 0, .6, .27, { sy: .16, sz: .8, n: 16 }); k.star(.08, .035, GOLD, 0, .7, .3); } };
const Police = {
  on: null, P: null, siren: 0,
  wanted: () => (own().wanted || 0) > Date.now(),
  key: () => inSpace ? 'space' : visit && !visit.npc ? 'at-' + visit.peer : World.area === 'village' || visit?.npc ? 'village' : 'home',
  clean(s) { s.wanted = clamp(+s.wanted || 0, 0, Date.now() + WANTED); },
  /* every theft may be noticed; each one after the first makes it likelier */
  noticed(a) { if (this.on || !visit) return; visit.heat = (visit.heat || 0) + HEAT[a]; if (Math.random() < visit.heat) this.alarm(); },
  alarm(from) {
    if (this.on || busy) return; const a = World.area, m = me.g.position; own().wanted = Date.now() + WANTED; save(); this.on = { key: this.key(), area: a, t: 0, re: 0, door: a === 'room' ? 3 : 0, st: from ? .8 : 2.2 }; if (!this.P) this.P = makeNpc(BOLT); const P = this.P; P.path = []; P.g.visible = false;
    if (a !== 'room') { let q = from; if (!q) { let bd = 1e9; for (const [x, z] of [[0, 14], [-9, 9], [9, 10], [-11, 4], [12, -3], [-10, -6], [9, -9], [3, 12]]) { const d = Math.hypot(x - m.x, z - m.z); if (d < 8 || !walkable(a, x, z) || !findPath(a, x + .5, z + .5, (i, j) => Math.hypot(i + .5 - m.x, j + .5 - m.z) < 1.5)) continue; const e = Math.abs(d - 11) + Math.max(0, 10 - Math.hypot(x - PAD.x, z - PAD.z)); if (e < bd) { bd = e; q = { x: x + .5, z: z + .5 }; } } } q ||= { x: .5, z: 14.5 }; World[a].add(P.g); put(P, q.x, q.z, 0); P.g.visible = true; P.hop = 1; World.fx.burst(q.x, .4, q.z, ['#5a78d6', '#ff5d6b', '#fff'], 26, { up: 4, sp: 2 }); }
    document.body.classList.add('chased'); this.siren = 0; toast(a === 'village' ? 'Officer Bolt has spotted you! Run for the boat!' : 'The police! Run to your rocket before they catch you!');
  },
  stop() { if (this.on?.warm > 0) World.rocket.flame.visible = false; this.on = null; if (this.P) { this.P.g.visible = false; this.P.g.parent?.remove(this.P.g); } const B = Village.npc?.bolt; if (B) B.g.visible = true; document.body.classList.remove('chased'); },
  /* the rocket's engines need a moment to start, and with an officer coming that moment counts */
  warmUp() { if (this.on.warm > 0) return; this.on.warm = 1.6; World.rocket.flame.visible = true; Sound.play('whoosh'); toast('Starting the engines… stay by the rocket!'); },
  /* the quick buttons don't work with the police behind you */
  blocked() { if (!this.on) return false; Sound.play('no'); toast(World.area === 'village' || visit?.npc ? 'Not with the police behind you! Get to the boat.' : 'Not with the police behind you! Get to your rocket.'); return true; },
  tick(dt) {
    const w = this.wanted(), e = $('#wanted'); e.hidden = !w || inSpace; if (w) { const n = 'Wanted, ' + Math.ceil((own().wanted - Date.now()) / 60e3) + ' min'; if (e.textContent !== n) e.textContent = n; }
    const B = Village.npc?.bolt, m = me.g.position; if (!this.on) { if (w && World.area === 'village' && !inSpace && !busy && !talk.on && B && B.g.visible && Math.hypot(B.g.position.x - m.x, B.g.position.z - m.z) < 5) this.alarm({ x: B.g.position.x, z: B.g.position.z }); return; }
    const c = this.on, P = this.P; if (B) B.g.visible = c.key !== 'village' || visit?.npc === 'bolt'; if (this.key() !== c.key) { this.stop(); return toast('You got away! The police will look for you for ' + Math.ceil((own().wanted - Date.now()) / 60e3) + ' minutes.'); }
    if (busy) { P.speed = 0; animPerson(P, dt); return; } if ((this.siren -= dt) < 0) { this.siren = 1.1; Sound.play('siren'); }
    if (visit?.npc) { P.g.visible = false; c.area = 'room'; return; } // villagers' homes are safe, but Bolt waits outside
    if ((c.t += dt) > HUNT) { this.stop(); return toast('The officer lost your trail. Lie low for a while.'); }
    if (c.area !== World.area) { c.area = World.area; c.door = World.area === 'village' ? 1.2 : 2.6; P.g.visible = false; P.path = []; }
    if (c.door > 0) { if ((c.door -= dt) > 0) return; const a = World.area, v = a === 'village' && VILLAGERS.reduce((b, v) => !b || Math.hypot(v.door.x - m.x, v.door.z - m.z) < Math.hypot(b.door.x - m.x, b.door.z - m.z) ? v : b, null), d = a === 'room' ? { x: 0, z: RZ - .6 } : a === 'yard' ? { x: 0, z: HOUSE.z + HOUSE.d + .7 } : Pets.free(v.door.x + 3, v.door.z + 1); World[a].add(P.g); put(P, d.x, d.z, Math.PI); P.g.visible = true; P.hop = 1; c.st = .5; Sound.play('pick'); }
    if (c.warm > 0) { if (World.area !== 'yard' || Math.hypot(m.x - PAD.x - 1, m.z - PAD.z - 1) > 3.4) { c.warm = 0; World.rocket.flame.visible = false; toast('You left the rocket, so the engines stopped.'); } else if ((c.warm -= dt) <= 0) { c.warm = 0; c.ready = true; return blastOff(); } }
    const q = P.g.position, d = Math.hypot(q.x - m.x, q.z - m.z); if (c.st > 0) { c.st -= dt; P.speed = 0; faceTo(P, m.x, m.z); if (P.act !== 'wave') act(P, 'wave'); animPerson(P, dt); return; } if (P.act) act(P, null);
    if (d < .8 && me.g.visible) return this.nick(); const sp = Math.min(4.75, 3.4 + c.t * .05);
    if (d < 2.3) { P.speed = sp; P.face = Math.atan2(m.x - q.x, m.z - q.z); q.x += (m.x - q.x) / d * sp * dt; q.z += (m.z - q.z) / d * sp * dt; q.y = World.area === 'room' ? 0 : groundY(q.x, q.z); P.path = []; }
    else { if ((c.re -= dt) < 0 || !P.path.length) { c.re = .35; const x = Math.floor(m.x), z = Math.floor(m.z), r = findPath(World.area, q.x, q.z, (i, j) => Math.abs(i - x) + Math.abs(j - z) < 2); if (r) P.path = r.length > 1 ? r.slice(1) : r; } walkPath(P, dt, sp); }
    animPerson(P, dt);
  },
  /* everything goes: coins, basket, pet food, and every stolen thing, carried or already set up at home */
  strip() {
    const o = own(), n = { c: o.coins, b: Object.values(o.basket).reduce((a, b) => a + b, 0), f: Object.values(o.loot || {}).reduce((a, b) => a + b, 0) + o.items.filter(i => i.hot).length };
    if (S === o) for (const i of o.items.filter(i => i.hot)) removeItem(i); else o.items = o.items.filter(i => !i.hot); Heist.back = (o.took || []).map(r => r.i).slice(-20); o.coins = 0; o.basket = {}; o.kibble = 0; o.loot = {}; o.took = []; o.wanted = 0; if (S !== o) { S.coins = 0; S.basket = o.basket; } hud(); save(); Heist.tell(); Heist.writeTook(); return n;
  },
  nick() {
    Heist.work = null; Heist.flee = 0; closeAll(); if (Fishing.on) Fishing.stop(); $('#ask').hidden = true; $('#wardrobe').hidden = true; me.path = []; me.todo = []; me.then = null; me.speed = 0; act(me, 'cheer'); act(this.P, 'wave'); this.P.speed = 0; Sound.play('no'); toast('Caught! You’re nicked.'); const n = this.strip();
    wipe('iris', async () => { await wait(calm ? 100 : 500); this.stop(); act(me, null); if (visit) endVisit(); Village.build(); setArea('village'); Net.enter('village'); inNpc(VILLAGERS.find(v => v.id === 'bolt')); put(me, -2.5, -1.5, .6); World.camera(0, me.g.position, true); }).then(() => {
      const B = Village.npc.bolt; talk.on || speak(['Thought you could outrun the law, did you?', 'I’m taking ' + [n.c + ' coins', n.b ? 'the ' + n.b + (n.b === 1 ? ' thing' : ' things') + ' in your basket' : '', n.f ? n.f + ' stolen ' + (n.f === 1 ? 'piece' : 'pieces') + ' of furniture' : ''].filter(Boolean).join(', ').replace(/, ([^,]*)$/, ' and $1') + '. That’s everything.', 'Your house, your garden and your pets stay yours. Go and earn an honest living. Fishing costs nothing.'], null, 'Bolt, police officer', B); save();
    });
  },
  /* giving yourself up is cheaper: stolen things and half your coins */
  surrender() { const o = own(), c = Math.floor(o.coins / 2), n = Object.values(o.loot || {}).reduce((a, b) => a + b, 0) + o.items.filter(i => i.hot).length; o.items = o.items.filter(i => !i.hot); o.loot = {}; o.coins -= c; o.wanted = 0; S.coins = o.coins; this.stop(); hud(); save(); Sound.play('coin'); return ['Coming in by yourself? That takes nerve. I respect it.', 'The fine is ' + c + ' coins' + (n ? ', and I’ll have the ' + (n === 1 ? 'stolen piece' : n + ' stolen pieces') + ' of furniture' : '') + '. You’re free to go.']; },
};
