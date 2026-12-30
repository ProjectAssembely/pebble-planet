/* Trading stations: one on every planet. Swap fish, crops, farm goods and farm animals with the trader, or with another player on the same planet.
   No coins change hands. Each trader has a small counter that changes every day and three things they are after, which count for half as much again. */
const WANT = 1.5;
const TRADERS = {
  yard: { n: 'Hazel', role: 'travelling trader', c: ['#2fb5a3', '#fffaf0'], fish: ['mackerel', 'seabass', 'cod', 'flounder', 'crab'], crop: ['radish', 'carrot', 'berry'], goods: ['egg'], beast: ['hen', 'sheep'], look: { fur: '#a9744a', muzzle: '#f0d3ae', ears: 'pup', coat: '#2fb5a3' },
    say: ['Fish for flowers, hens for herrings. What have you got?', 'I came for a day and never left. Good soil here.', 'Coins are heavy. A nice carrot, now, that you can eat on the way home.'] },
  king: { n: 'Sterling', role: 'royal trader', c: ['#a8324a', '#f2c14e'], fish: ['goldfish', 'koi', 'carp', 'tuna'], crop: ['pumpkin', 'sunflower', 'berry'], goods: ['milk', 'cheese'], beast: ['cow', 'sheep', 'goat'], look: { fur: '#d9d3cc', muzzle: '#ffffff', ears: 'kitten', coat: '#a8324a' },
    say: ['By appointment to His Majesty, who once swapped me a crown for a trout.', 'Everything here has been looked at by a king. From quite far away.', 'Fair swaps only. The castle is right there and they have a dungeon. It’s mostly mops.'] },
  dragon: { n: 'Cobalt', role: 'dragon trader', c: ['#c9433a', '#ffb52e'], fish: ['snapper', 'puffer', 'lantern'], crop: ['starfruit', 'pumpkin'], goods: ['cheese'], beast: ['goat', 'hen'], look: () => dragonLook('#4a5fae', '#dfe6ff'),
    say: ['Nothing grows on lava. Bring me something green and I’ll be your friend.', 'Yes, the fish is raw. You’d be surprised how rare that is here.', 'My brother hoards gold. I hoard bargains.'] },
  fairy: { n: 'Tansy', role: 'fairy trader', c: ['#b57be0', '#ffd9f2'], fish: ['frog', 'squid', 'starfin'], crop: ['sunflower', 'starfruit', 'berry'], goods: ['wool', 'milk'], beast: ['sheep', 'hen'], look: { fur: '#ffd9b8', muzzle: '#ffe9d4', ears: 'bunny', coat: '#b57be0' },
    say: ['I never cheat. It makes my wings itch.', 'The frogs came by themselves. They wanted to travel.', 'Everything on the counter was picked by moonlight. Even the squid.'] },
  troll: { n: 'Bodge', role: 'troll trader', c: ['#6f8f3c', '#c9a35c'], fish: ['catfish', 'pike', 'minnow', 'carp'], crop: ['radish', 'pumpkin', 'carrot'], goods: ['egg', 'wool'], beast: ['goat', 'cow'], look: () => trollLook('#7d9a86', '#8a5a3c', { hair: '#3f4a5e' }),
    say: ['You give Bodge thing. Bodge give you thing. Is not hard.', 'I counted it twice. Got two different numbers. We’ll use the nice one.', 'Goat is very good goat. Only ate half of the counter.'] },
};
const worth = k => k[0] === '!' ? BEASTS[k.slice(1).split('#')[0]].price : good(k).sell;
const TRSPOT = { king: { x: -5, z: 4 }, dragon: { x: 2, z: 4 }, fairy: { x: 3, z: 8 }, troll: { x: 2, z: 4 } };
const Trade = {
  P: {}, G: {}, T: null, calls: [], seen: new Set(), spotY: null, day: 0,
  rect(a) { const q = a === 'yard' ? this.spotY : TRSPOT[a]; return q ? { x: q.x, z: q.z, w: 3, d: 2 } : null; },
  hits(a, x, z) { const q = this.rect(a); return !!q && x >= q.x && x < q.x + 3 && z >= q.z && z < q.z + 2; },
  clean(s) { const t = s.trade; if (!t) return; if (typeof t !== 'object' || t.d !== today() || !t.u || typeof t.u !== 'object') return void delete s.trade; const u = {}; for (const k of Object.keys(t.u).slice(0, 80)) if (/^(yard|king|dragon|fairy|troll):[!#a-z0-9]{2,24}$/.test(k) && t.u[k] > 0) u[k] = Math.min(9, Math.floor(+t.u[k])); s.trade = { d: t.d, u }; },
  /* ---------- the stand ---------- */
  /* at home it goes on the first patch that nothing has been built on */
  settle() {
    const free = (x, z) => { for (let i = -1; i < 4; i++) for (let j = 0; j < 3; j++) { const X = x + i, Z = z + j, c = at('yard', X, Z), out = i < 0 || i > 2 || j > 1; if ([HOUSE, HUT, PAD, STALL].some(q => inRect(q, X, Z)) || shore(X, Z) > -.25 || shore(X + 1, Z + 1) > -.25 || c.floor || !out && (c.plot || c.rug || c.small)) return false; } return !(x < 2 && x + 3 > -2 && z > -4); };
    const L = [[8, -2], [7, 8], [-9, 7], [-8, 1], [3, 9], [-6, 4], [3, 5], [7, 1], [-10, 9]]; for (let z = 11; z > -13; z--) for (let x = -11; x < 11; x++) L.push([x, z]); const q = L.find(([x, z]) => free(x, z)); this.spotY = q ? { x: q[0], z: q[1] } : null; this.place('yard');
  },
  place(a) { const q = this.rect(a), g = this.G[a] || q && this.build(a); if (!g) return; g.visible = !!q; if (q) { g.position.set(q.x, a === 'yard' || a === 'king' ? 0 : PLANETS[a].h(q.x + 1.5, q.z + 1.5), q.z); const f = me.g.position; if (World.area === a && this.hits(a, Math.floor(f.x), Math.floor(f.z))) put(me, q.x + 1.5, q.z + 2.6, 0); } },
  build(a) {
    const v = TRADERS[a], g = this.G[a] = new THREE.Group(), k = new Kit(), [c, d] = v.c, wood = a === 'troll' ? '#6b5038' : a === 'dragon' ? '#5a4038' : a === 'fairy' ? '#8a6a9a' : WOOD; World[a].add(g);
    const put1 = (id, x, y, z, s = 1, ry = 0) => { const q = new Kit(); produce(q, id, 0, s); for (const p of q.p) { p.g.rotateY(ry); p.g.translate(x, y, z); k.p.push(p); } };
    // the counter with its cloth
    k.box(2.3, .62, .56, wood, 1.35, 0, 1.38, { r: .03, m: 'wood' }); k.box(2.46, .08, .72, lt(wood, .25), 1.35, .62, 1.38, { r: .03, m: 'wood' }); for (let i = 0; i < 8; i++) { const x = .3 + i * .3; k.box(.295, .34, .03, i % 2 ? d : c, x, .36, 1.745, { r: .01, m: 'cloth' }); k.cyl(.147, .147, .03, i % 2 ? d : c, x, .36, 1.73, { rx: 1.5708, n: 16, r: .008, m: 'cloth' }); }
    // two posts, a string of flags and the sign with its two arrows
    for (const x of [.1, 2.7]) { k.box(.11, 2.35, .11, dk(wood), x, 0, .3, { r: .03, m: 'wood' }); k.sph(.09, GOLD, x, 2.4, .3, { n: 10 }); } k.box(2.5, .07, .07, dk(wood), 1.4, 2.2, .3, { r: .02, m: 'wood' });
    for (let i = 0; i < 6; i++) k.cone(.13, .26, i % 2 ? d : c, .42 + i * .39, 1.93, .3, { rx: 3.1416, sz: .16, n: 4, ry: .785, m: 'cloth' });
    k.box(1.34, .62, .08, lt(wood, .35), 1.4, 2.32, .32, { r: .05, m: 'wood' }); for (const s of [-1, 1]) { const y = 2.63 + s * .13; k.box(.62, .075, .03, s > 0 ? '#1c9c8c' : '#ff7d6b', 1.4 - s * .06, y - .037, .375, { r: .01, m: 'smooth' }); k.cone(.12, .2, s > 0 ? '#1c9c8c' : '#ff7d6b', 1.4 + s * .33, y - .1, .375, { rz: -s * 1.5708, sz: .22, n: 3, m: 'smooth' }); }
    // scales, a barrel of fish, a crate of vegetables
    k.cyl(.13, .17, .06, GOLD, 1.35, .7, 1.4, { n: 20 }); k.cyl(.022, .03, .5, GOLD, 1.35, .74, 1.4, { n: 10 }); k.box(.62, .03, .035, GOLD, 1.35, 1.2, 1.4, { r: .01, rz: .1 }); for (const s of [-1, 1]) { const y = 1.215 + s * .03; for (const e of [-.08, .08]) k.limb([1.35 + s * .29, y, 1.4], [1.35 + s * .29 + e, y - .24, 1.4], .006, .006, GOLD); k.cyl(.12, .07, .03, GOLD, 1.35 + s * .29, y - .27, 1.4, { n: 20, r: .008 }); }
    put1(v.crop[0], 1.64, .985, 1.4, .5); put1(v.fish[0], 1.06, .93, 1.4, .45, 1.2);
    put1(v.crop[1], .4, .7, 1.4, .95, .4); put1(v.crop.at(-1), .72, .7, 1.3, .8, 1.4); put1(v.fish[1], 2.08, .72, 1.42, .95, .6); put1(v.fish[2], 2.36, .72, 1.28, .85, 2.2);
    k.cyl(.27, .24, .56, wood, .02, 0, 1.0, { n: 22, m: 'wood' }); for (const y of [.12, .42]) k.tor(.268, .018, '#8f959e', .02, y, 1.0, { rx: 1.5708, n: 26, m: 'metal' }); k.cyl(.23, .23, .02, '#7fc4d8', .02, .53, 1.0, { n: 20, r: .004 }); put1(v.fish[0], .02, .5, 1.0, .9, .7);
    haybaleKit(k, 2.72, 1.72); const l = glowDisc(4); l.position.set(1.4, .07, 1.9); g.add(l); g.add(k.mesh());
    const P = this.P[a] = makeNpc(typeof v.look === 'function' ? v.look() : v.look); P.g.position.set(1.35, a === 'troll' ? .12 : .4, .72); P.face = 0; g.add(P.g); if (a === 'fairy') { const w = new Kit(); fairyWings(w, '#ffd9f2'); P.body.add(w.mesh()); }
    const b = v.beast[0], B = this.P[a + 'B'] = makeBeast(b, BEASTS[b].coats[1]); B.g.position.set(2.62, b === 'hen' ? .45 : 0, b === 'hen' ? 1.72 : .85); if (b !== 'hen') B.g.scale.setScalar(.8); B.face = .3; g.add(B.g); return g;
  },
  near() { const q = this.rect(World.area); if (!q || busy) return null; const p = me.g.position; return Math.hypot(p.x - q.x - 1.4, p.z - q.z - 2.6) < 1.15 ? { t: 'Trade with ' + TRADERS[World.area].n, go: () => this.open() } : null; },
  hit(x, y, z) { const q = this.rect(World.area); return q && y > 0 && y < 1.9 && x > q.x && x < q.x + 3 && z > q.z && z < q.z + 2 ? { trade: 1 } : null; },
  walk() { const q = this.rect(World.area); goTo((x, z) => z === q.z + 2 && x === q.x + 1, () => this.open()); },
  /* ---------- what is on the counter today ---------- */
  stock(a) {
    const v = TRADERS[a], r = rng(today() * 13 + Object.keys(TRADERS).indexOf(a) * 977 + 5), two = (L, n) => { L = [...L]; const o = []; while (o.length < n && L.length) o.push(L.splice(r() * L.length | 0, 1)[0]); return o; }, u = own().trade?.d === today() ? own().trade.u : {}, b = two(v.beast, 1)[0], coat = BEASTS[b].coats[r() * BEASTS[b].coats.length | 0];
    return [...two(v.fish, 2).map(k => [k, 3]), ...two(v.crop, 2).map(k => [k, 3]), ...two(v.goods, 1).map(k => [k, 2]), ['!' + b + coat, 1]].map(([k, n]) => ({ k, n: Math.max(0, n - (u[a + ':' + k] || 0)) }));
  },
  wants(a) { const v = TRADERS[a], r = rng(today() * 17 + Object.keys(TRADERS).indexOf(a) * 353 + 9), out = (O, no) => { const L = Object.keys(O).filter(k => !no.includes(k) && k !== 'boot'); return L[r() * L.length | 0]; }; return [out(FISH, v.fish), out(CROPS, v.crop), out(GOODS, v.goods)]; },
  gives(k) { return k[0] === '#' ? this.beast(k) ? BEASTS[this.beast(k).k].price / 2 : 0 : Math.round(good(k).sell * (this.T.want.includes(k) ? WANT : 1)); },
  beast: k => Farm.list().find(a => '#' + a.id === k),
  has: k => k[0] === '#' ? Trade.beast(k) ? 1 : 0 : own().basket[k] || 0,
  /* ---------- the panel ---------- */
  open() { if (busy || talk.on || this.T) return; const a = World.area, q = this.rect(a), v = TRADERS[a]; if (!v) return; me.path = []; faceTo(me, q.x + 1.4, q.z + .7); this.T = { a, want: this.wants(a), give: new Map(), get: new Map(), line: pick(v.say) }; act(this.P[a], 'wave'); setTimeout(() => this.P[a].act === 'wave' && act(this.P[a], null), 1300); Sound.play('pop'); $('#trade').hidden = false; $('#trade').scrollTop = 0; $('#trBody').scrollTop = 0; this.draw(); },
  close(q) { const T = this.T; if (!T) return; if (T.pal) { if (!q) this.tell(T, 'no'); if (T.ok && !T.done) this.late = { ...T, t: 4 }; if (T.wait) $('#ask').hidden = true; } this.T = null; $('#trade').hidden = true; drawer(); },
  sum(m, f) { let s = 0; for (const [k, n] of m) s += n * f(k); return s; },
  name(k) { if (k[0] === '#') { const a = this.beast(k); return a ? a.n + ' the ' + BEASTS[a.k].n.toLowerCase() : ''; } return k[0] === '!' ? BEASTS[k.slice(1).split('#')[0]].n : good(k).n; },
  th(k) { if (k[0] === '#') { const a = this.beast(k); return a ? '!' + a.k + a.c : ''; } return k[0] === '!' ? k.split('~')[0] : '@' + k; },
  chip(k, n, sub, act_, o = {}) { const b = document.createElement(act_ ? 'button' : 'div'); b.className = 'chip' + (o.star ? ' star' : ''); if (act_) { b.dataset.tr = act_; b.dataset.k = k; b.disabled = !!o.off; } const c = document.createElement('canvas'); c.width = c.height = 150; c.dataset.th = this.th(k); const t = document.createElement('b'), s = document.createElement('span'), e = document.createElement('em'); t.textContent = o.name || this.name(k); s.textContent = sub; e.textContent = n > 1 || o.count ? '×' + n : ''; b.append(c, t, s, e); if (act_) b.setAttribute('aria-label', (act_ === 'give' || act_ === 'get' ? 'Add ' : 'Take back ') + t.textContent); return b; },
  draw() {
    const T = this.T; if (!T) return; const v = TRADERS[T.a], pal = T.pal, fill = (id, L, none) => { const e = $(id); e.replaceChildren(...L); if (!L.length) { const p = document.createElement('p'); p.textContent = none; e.append(p); } e.querySelectorAll('canvas').forEach(c => Thumbs.draw(c)); };
    for (const [k, n] of [...T.give]) { const h = this.has(k); if (h < n) h ? T.give.set(k, h) : T.give.delete(k); }
    $('#trHead').textContent = pal ? 'Trade with ' + T.name : v.n + '’s trading station'; $('#trSay').textContent = pal ? 'Add what you’d like to swap. The trade happens once you both agree.' : T.line;
    fill('#trGive', [...T.give].map(([k, n]) => this.chip(k, n, pal ? '' : 'worth ' + this.gives(k) * n, 'ungive')), 'Nothing yet'); $('#trThem').textContent = pal ? T.name + ' gives' : 'You get';
    fill('#trGet', pal ? T.theirs.map(([k, n, nm]) => this.chip(k, n, '', '', { name: nm })) : [...T.get].map(([k, n]) => this.chip(k, n, 'worth ' + worth(k) * n, 'unget')), pal ? 'Nothing yet' : 'Pick something below');
    const mine_ = [...Object.keys(own().basket).filter(k => own().basket[k] > 0 && good(k)), ...Farm.list().map(a => '#' + a.id)], L = mine_.map(k => [k, this.has(k) - (T.give.get(k) || 0)]);
    fill('#trMine', L.filter(([, n]) => n > 0).map(([k, n]) => this.chip(k, n, pal ? '' : 'worth ' + this.gives(k), 'give', { star: !pal && T.want.includes(k), count: k[0] !== '#' })), mine_.length ? 'It’s all on the table' : 'You have nothing to swap yet. Grow something, catch a fish or keep a hen.');
    $('#trShop').hidden = !!pal; if (!pal) { $('#trWant').textContent = v.n + ' wants ' + T.want.map(k => good(k).p || good(k).n.toLowerCase()).join(', ').replace(/, ([^,]*)$/, ' and $1') + ' today, and gives half as much again for them.'; $('#trCount').textContent = 'On ' + v.n + '’s counter today'; fill('#trStock', this.stock(T.a).map(({ k, n }) => { n -= T.get.get(k) || 0; return this.chip(k, n, n ? 'worth ' + worth(k) : 'None left', 'get', { off: n < 1, count: 1 }); }), ''); }
    const go = $('#trGo'), note = $('#trNote'), room = this.fits(); let t = '', on = false;
    if (pal) { const any = T.give.size || T.theirs.length; on = !T.wait && !!any && room && !T.ok; t = T.wait ? 'Waiting for ' + T.name + ' to answer.' : !room ? 'Six farm animals is the most you can keep.' : T.ok ? 'You agreed. Waiting for ' + T.name + '.' : T.theirOk ? T.name + ' agrees with this trade. Do you?' : any ? 'Happy with it? Press Agree.' : ''; go.textContent = T.ok ? 'Agreed' : 'Agree'; }
    else { const a = this.sum(T.give, k => this.gives(k)), b = this.sum(T.get, worth); on = b > 0 && a >= b && room; t = !b && !a ? 'Pick what you want, then add things until it’s a fair swap.' : !b ? 'You’ve put in ' + a + '. Now pick something from the counter.' : !room ? 'Six farm animals is the most you can keep.' : a < b ? 'Add ' + (b - a) + ' more to make it fair.' : a > b * 1.3 + 5 ? 'Fair! You’re giving ' + (a - b) + ' more than you need to.' : 'That’s a fair swap!'; go.textContent = 'Trade'; $('#trBar').firstChild.style.width = (b ? Math.min(100, a / b * 100) : 0) + '%'; }
    $('#trBar').hidden = !!pal; note.textContent = t; go.disabled = !on; const f = pal ? null : this.pals()[0]; $('#trPal').hidden = !f; if (f) { $('#trPal').textContent = 'Trade with ' + f.name; $('#trPal').dataset.k = f.peer; }
  },
  /* room in the garden for the animals coming in */
  fits() { const T = this.T; let n = Farm.list().length; for (const [k] of T.give) if (k[0] === '#') n--; for (const [k, c] of T.pal ? T.theirs : T.get) if (k[0] === '!') n += c; return n <= MAXHERD; },
  tap(w, k) {
    const T = this.T; if (!T) return; const up = (m, d, max) => { const n = clamp((m.get(k) || 0) + d, 0, max); n ? m.set(k, n) : m.delete(k); };
    if (T.pal && T.done) return; if (w === 'give') { if (T.pal && !T.give.has(k) && T.give.size >= 8) return toast('Eight kinds of things is enough for one trade.'); up(T.give, 1, T.pal ? Math.min(99, this.has(k)) : this.has(k)); } if (w === 'ungive') up(T.give, -1, 99); if (w === 'get') up(T.get, 1, this.stock(T.a).find(s => s.k === k)?.n || 0); if (w === 'unget') up(T.get, -1, 99); Sound.play('pick'); if (T.pal) { T.rev++; T.ok = ''; T.theirOk = false; this.tell(T); } this.draw();
  },
  /* ---------- things change hands ---------- */
  move(give, get) {
    const o = own(), B = o.basket; let first = ''; for (const [k, n] of give) if (k[0] === '#') { const i = Farm.list().findIndex(a => '#' + a.id === k); if (i >= 0) o.herd.splice(i, 1); } else { B[k] = Math.max(0, (B[k] || 0) - n); if (!B[k]) delete B[k]; }
    for (const [k, n, nm] of get) if (k[0] === '!') { const [b, c] = k.slice(1).split('~')[0].split('#'), L = o.herd ||= [], used = L.map(a => a.n), d = BEASTS[b]; if (L.length < MAXHERD) L.push({ id: Math.max(0, ...L.map(a => a.id)) + 1, k: b, c: '#' + c, n: nm || d.names.find(n => !used.includes(n)) || d.n, t: Date.now() }); } else { B[k] = (B[k] || 0) + n; first ||= k; }
    if (!o.herd?.length) delete o.herd; const p = me.g.position; World.fx.burst(p.x, p.y + 1.3, p.z, ['#ffd95a', '#2fb5a3', '#ff7d6b', '#fff'], 30, { up: 3.4 }); Sound.play('done'); if (first) holdUp(first, 1.2); else me.hop = 1; hud(); basketPop(); save();
  },
  go() {
    const T = this.T; if (!T || $('#trGo').disabled) return; if (T.pal) { T.ok = T.rev + ':' + T.theirRev; this.tell(T); this.draw(); return this.settleUp(T); }
    const o = own(), u = o.trade?.d === today() ? o.trade.u : (o.trade = { d: today(), u: {} }).u, a = T.a, L = [...T.get]; for (const [k, n] of L) u[a + ':' + k] = (u[a + ':' + k] || 0) + n; const animal = L.find(([k]) => k[0] === '!'); this.move(T.give, L); const P = this.P[a]; P.hop = 1; this.close(); toast(animal ? 'Deal! Your new ' + this.name(animal[0]).toLowerCase() + ' is waiting in your garden at home.' : pick(['Deal! ' + TRADERS[a].n + ' shakes your hand.', 'A fair swap! Pleasure doing business.', 'Deal! It’s all in your basket.']));
  },

  /* ---------- with another player ----------
     Both pages show what they offer in the quests room. Every change raises a number, and agreeing names both numbers, so nobody can agree to one thing and get another. */
  pals() { if (!Party.room) return []; const L = []; for (const [k, a] of Net.avs) { const f = Net.friends.get(k); if (f && !f.off && !f.own && a.a === placeCode()) L.push(f); } return L; },
  tell(T, s) { Party.tell({ t: { i: T.i, to: T.pal, s: s || (T.ask ? 'ask' : 'on'), o: s === 'no' ? [] : [...T.give].map(([k, n]) => { const a = k[0] === '#' && this.beast(k); return a ? ['!' + a.k + a.c, 1, a.n] : [k, n]; }), r: T.rev, k: T.ok || 0, x: T.done ? T.ok : 0 } }); this.hush = 0; },
  begin(f, i, ask_) { this.T = { a: World.area, pal: f.peer, name: f.name, i, ask: ask_, wait: ask_, want: [], give: new Map(), get: new Map(), theirs: [], theirRev: 0, theirOk: false, rev: 1, ok: '', t: 0 }; $('#trade').hidden = false; $('#trBody').scrollTop = 0; this.tell(this.T); this.draw(); },
  invite(peer) { const f = this.pals().find(f => f.peer === peer); if (!f) return this.draw(); this.T = null; this.begin(f, Array.from(crypto.getRandomValues(new Uint8Array(8)), b => (b % 36).toString(36)).join(''), true); },
  /* what another page says it offers, rebuilt from the parts that make sense */
  read(o) { const L = []; for (const q of Array.isArray(o) ? o.slice(0, 14) : []) { if (!Array.isArray(q) || typeof q[0] !== 'string') continue; const k = q[0]; if (k[0] === '!') { const [b, c] = k.slice(1).split('#'); if (Object.hasOwn(BEASTS, b) && BEASTS[b].coats.includes('#' + c)) L.push([k + '~' + L.length, 1, cleanName(q[2]) || BEASTS[b].n]); } else if ([FISH, CROPS, GOODS].some(O => Object.hasOwn(O, k)) && Number.isInteger(q[1]) && q[1] > 0 && q[1] < 100 && !L.some(w => w[0] === k)) L.push([k, q[1]]); } return L; },
  hear(peers) {
    const T = this.T?.pal ? this.T : null, now = new Set(); let there = false;
    for (const p of peers) {
      const q = p.presence?.t; if (p.sameTab || p.kind !== 'viewer' || !q || q.to !== Net.me || typeof q.i !== 'string' || !/^[a-z0-9]{8}$/.test(q.i)) continue; const ok = typeof q.k === 'string' ? q.k : '', x = typeof q.x === 'string' ? q.x : '', flip = s => s.split(':').reverse().join(':');
      const w = this.late; if (w && w.i === q.i && x && flip(x) === w.ok) { this.late = null; this.move(w.give, w.theirs); toast('The trade with ' + w.name + ' went through just before you left.'); continue; }
      if (q.s === 'ask') { now.add(q.i); if (T?.wait && T.pal === p.peer) { if (q.i < T.i) { T.i = q.i; T.ask = T.wait = false; this.tell(T); this.draw(); } } else if (!this.seen.has(q.i)) { this.seen.add(q.i); if (this.calls.length < 3) this.calls.push({ i: q.i, peer: p.peer, t: 30 }); } }
      if (!T || T.pal !== p.peer || T.i !== q.i || T.done) continue; there = true;
      if (q.s === 'no') { this.close(true); this.tell(T, 'no'); Sound.play('no'); toast(T.wait ? T.name + ' can’t trade just now.' : T.name + ' stopped trading.'); return; }
      if (q.s !== 'on') continue; if (T.wait) { T.wait = T.ask = false; T.seen = true; this.tell(T); toast(T.name + ' wants to see what you’ve got!'); } T.seen = true; const r = Math.floor(+q.r || 0); if (r !== T.theirRev) { T.theirRev = r; T.theirs = this.read(q.o); if (T.ok) { T.ok = ''; this.tell(T); toast(T.name + ' changed the trade. Have another look.'); } }
      T.theirOk = ok === T.theirRev + ':' + T.rev || x === T.theirRev + ':' + T.rev; this.draw(); this.settleUp(T);
    }
    if (T && T.seen && !there && !T.done) { this.close(true); toast(T.name + ' has gone. Nothing was traded.'); }
    for (const c of this.calls) if (!now.has(c.i)) { c.t = 0; if (c.shown) { c.shown = false; $('#ask').hidden = true; toast('The trade was called off.'); } }
  },
  settleUp(T) { if (!T.ok || !T.theirOk || T.done || T.ok !== T.rev + ':' + T.theirRev) return; T.done = true; this.tell(T); this.hush = 6; const g = new Map(T.give), L = T.theirs; this.T = null; $('#trade').hidden = true; drawer(); this.move(g, L); toast('Deal! You traded with ' + T.name + '.'); },
  tick(dt) {
    const a = World.area, P = this.P[a]; if (P && this.G[a]?.visible && !inSpace) { const m = me.g.position, q = this.G[a].position, d = Math.hypot(m.x - q.x - 1.35, m.z - q.z - .7); if (d < 5) P.face = Math.atan2(m.x - q.x - 1.35, m.z - q.z - .7); else P.face = 0; P.face = clamp(P.face, -1, 1); animPerson(P, dt); if (a === 'fairy') { P.body.position.y += .22 + Math.sin(P.t * 2.2) * .05; } const B = this.P[a + 'B']; if (!B.act && Math.random() < dt * .1) { act(B, 'eat'); setTimeout(() => act(B, null), 1800); } animPet(B, dt); }
    if (this.hush > 0 && (this.hush -= dt) <= 0 && !this.T?.pal) Party.tell({ t: null }); if (this.late && (this.late.t -= dt) < 0) { this.late = null; if (!this.T?.pal) Party.tell({ t: null }); }
    const T = this.T; if (T) { if (inSpace || busy || World.area !== T.a) { this.close(); toast('You walked away from the trade.'); } else if (T.wait && (T.t += dt) > 30) { this.close(); toast(T.name + ' didn’t answer.'); } }
    this.calls = this.calls.filter(c => { if ((c.t -= dt) > 0) return true; if (c.shown) $('#ask').hidden = true; return false; }); const c = this.calls[0]; if (!c || c.shown) return; const f = Net.friends.get(c.peer);
    const no = () => { c.t = 0; Party.tell({ t: { i: c.i, to: c.peer, s: 'no', o: [], r: 0, k: 0, x: 0 } }); this.hush = 4; }; if (!f || f.own || this.T?.pal || inSpace || !this.pals().some(q => q.peer === c.peer)) return no(); if (this.T) { if (this.T.give.size + this.T.get.size) return no(); this.close(); } if (!Party.free()) return;
    c.shown = true; Sound.play('pick'); ask(f.name + ' wants to trade with you. Shall we see what they’ve got?', 'Let’s trade', () => { c.t = 0; c.shown = false; this.begin(f, c.i, false); }, 'Not now', () => { c.shown = false; no(); });
  },
  init() { $('#trade').addEventListener('click', e => { const b = e.target.closest('[data-tr]'); if (b && !b.disabled) this.tap(b.dataset.tr, b.dataset.k); }); $('#trGo').onclick = () => this.go(); $('#trClose').onclick = () => this.close(); $('#trPal').onclick = e => this.invite(e.currentTarget.dataset.k); },
};
function haybaleKit(k, x, z) { const q = new Kit(); haybale(q); for (const p of q.p) { p.g.scale(.5, .5, .5); p.g.translate(x - .1, 0, z); k.p.push(p); } }
