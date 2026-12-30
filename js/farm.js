/* Farm animals: bought from Clover on the king's planet, then they live in your garden and make something to collect.
   They graze, so they never need feeding. To add one: an entry in BEASTS, a model in makeBeast, and its goods in GOODS. */
const GOODS = {
  egg: { n: 'Egg', sell: 18, c: '#fff1dc', the: 'an egg' }, wool: { n: 'Wool', sell: 60, c: '#fffaf0', the: 'some wool' }, cheese: { n: 'Goat’s cheese', sell: 44, c: '#ffe08a', the: 'some goat’s cheese' }, milk: { n: 'Milk', sell: 90, c: '#ffffff', the: 'some milk' },
};
const BEASTS = {
  hen: { n: 'Hen', price: 160, gives: 'egg', sec: 180, coats: ['#fffaf0', '#b9683a', '#4a4148'], names: ['Henrietta', 'Dumpling', 'Pecky', 'Nugget'], snd: [520, 700, .09] },
  sheep: { n: 'Sheep', price: 320, gives: 'wool', sec: 480, coats: ['#fffaf0', '#cbb9a4', '#5b5258'], names: ['Marsh', 'Woolly', 'Cloud', 'Bramble'], snd: [330, 280, .34] },
  goat: { n: 'Goat', price: 380, gives: 'cheese', sec: 360, coats: ['#f4ead9', '#a8764a', '#6f6a70'], names: ['Billy', 'Nettle', 'Bounce', 'Gruff'], snd: [420, 300, .28] },
  cow: { n: 'Cow', price: 700, gives: 'milk', sec: 600, coats: ['#fffaf0', '#c98a5a', '#e8d6bd'], names: ['Buttercup', 'Daisy', 'Clementine', 'Moo'], snd: [150, 110, .6] },
};
const MAXHERD = 6;
function goodsModel(k, id, y = 0, s = 1) {
  const c = GOODS[id].c;
  if (id === 'egg') { k.sph(.14 * s, c, 0, y + .17 * s, 0, { sy: 1.25, m: 'smooth', n: 20 }); k.tor(.13 * s, .045 * s, '#c9a05a', 0, y + .05 * s, 0, { rx: 1.5708, m: 'cloth' }); }
  if (id === 'wool') { for (const [x, h, z, r] of [[0, .16, 0, .17], [-.13, .13, .03, .12], [.13, .13, .02, .12], [.02, .13, .13, .12], [-.03, .14, -.12, .13], [.05, .28, .01, .11]]) k.sph(r * s, c, x * s, y + h * s, z * s, { n: 14, m: 'cloth' }); k.tor(.17 * s, .018 * s, '#ff7d6b', 0, y + .16 * s, 0, { rx: 1.5708, m: 'cloth' }); }
  if (id === 'cheese') { k.cyl(.2 * s, .2 * s, .15 * s, c, 0, y + .03 * s, 0, { n: 26, r: .03 * s, m: 'smooth' }); k.cyl(.205 * s, .205 * s, .04 * s, '#f6f0df', 0, y + .16 * s, 0, { n: 26, r: .015 * s, m: 'smooth' }); for (const [a, h] of [[.3, .08], [1.1, .13], [-.5, .12]]) k.sph(.03 * s, '#d9a93f', Math.sin(a) * .19 * s, y + h * s, Math.cos(a) * .19 * s, { sz: .5, n: 8 }); }
  if (id === 'milk') { k.cyl(.12 * s, .13 * s, .28 * s, '#eaf4fb', 0, y, 0, { r: .03 * s, m: 'smooth', n: 20 }); k.cyl(.06 * s, .11 * s, .1 * s, '#eaf4fb', 0, y + .27 * s, 0, { r: .01, m: 'smooth', n: 20 }); k.cyl(.075 * s, .075 * s, .05 * s, '#5a78d6', 0, y + .36 * s, 0, { r: .012, n: 16 }); k.box(.15 * s, .11 * s, .02, '#5a78d6', 0, y + .09 * s, .125 * s, { r: .01 }); }
}
const haybale = (k, c = '#e3bd5a') => { k.cyl(.44, .44, .86, c, 0, .01, 0, { rz: 1.5708, n: 26, r: .05, m: 'cloth' }); for (const s of [-1, 1]) for (const r of [.14, .27, .38]) k.tor(r, .012, dk(c, .82), s * .432, .44, 0, { ry: 1.5708, n: 24, m: 'cloth' }); for (const x of [-.2, .2]) k.tor(.445, .014, '#a8743f', x, .44, 0, { ry: 1.5708, n: 28 }); };
const churn = (k, c = '#c3cbd4') => { const o = { m: 'metal', n: 22 }; k.cyl(.22, .24, .5, c, 0, 0, 0, o); k.cyl(.13, .22, .14, c, 0, .49, 0, { ...o, r: .01 }); k.cyl(.17, .15, .1, c, 0, .62, 0, o); for (const s of [-1, 1]) k.tor(.07, .018, dk(c), s * .23, .46, 0, { n: 12 }); };
Object.assign(ITEMS, {
  hay: { n: 'Hay bale', at: 'any', cat: 'Farm', known: 'clover', w: 1, d: 1, p: 25, c: '#e3bd5a', h: .9, f: haybale },
  churn: { n: 'Milk churn', at: 'any', cat: 'Farm', known: 'clover', w: 1, d: 1, p: 40, c: '#c3cbd4', h: .75, f: churn },
  trough: { n: 'Water trough', at: 'out', cat: 'Farm', known: 'clover', w: 2, d: 1, p: 55, c: WOOD, h: .5, f(k, c) { k.box(1.7, .1, .6, dk(c), 0, .08, 0, { r: .02 }); for (const s of [-1, 1]) { k.box(1.7, .36, .08, c, 0, .1, s * .3, { r: .02, rx: s * .12 }); k.box(.08, .36, .62, c, s * .82, .1, 0, { r: .02 }); k.box(.12, .14, .7, DWOOD, s * .6, 0, 0, { r: .02 }); } k.cyl(.27, .27, .02, '#5cc8e0', 0, .36, 0, { sx: 2.9, r: .004, n: 26 }); } },
  coop: { n: 'Hen house', at: 'out', cat: 'Farm', known: 'clover', w: 2, d: 2, p: 240, c: '#e8604f', h: 1.9, f(k, c) { for (const x of [-.6, .6]) for (const z of [-.45, .45]) k.box(.1, .45, .1, DWOOD, x, 0, z, { r: .02 }); k.box(1.5, .85, 1.2, c, 0, .42, 0, { r: .04, m: 'wood' }); k.prism(1.7, .55, 1.5, '#8a5a3c', 0, 1.27, 0); k.box(.5, .52, .06, DARK, -.25, .47, .6, { r: .03 }); k.box(.6, .06, .08, WHITE, -.25, .99, .62, { r: .02 }); for (const s of [-1, 1]) k.box(.06, .56, .08, WHITE, -.25 + s * .28, .45, .62, { r: .02 }); k.box(.34, .06, .85, WOOD, -.25, .18, .93, { rx: .52, r: .02 }); for (let i = 0; i < 4; i++) k.box(.34, .03, .04, DWOOD, -.25, .36 - i * .1, .72 + i * .16, { r: .008 }); k.box(.3, .3, .06, '#ffe9a8', .4, .75, .6, { r: .02, glow: .7 }); k.star(.12, .04, GOLD, 0, 1.5, .78); } },
});

function makeBeast(kind, c) {
  const g = new THREE.Group(), body = new THREE.Group(), P = { g, body, kind: kind === 'hen' ? 'duck' : 'beast', sort: kind, t: Math.random() * 9, walk: 0, speed: 0, face: 0, act: null, actT: 0, hop: 0, path: [], tools: {}, mood: 1, wait: Math.random() * 4 }; g.add(body);
  const part = (f, x, y, z) => { const k = new Kit('!skin'); f(k); const m = k.mesh(); m.position.set(x, y, z); body.add(m); return m; }, eyes = (k, x, y, z, r = .032) => { for (const s of [-1, 1]) { k.sph(r, DARK, s * x, y, z, { sy: 1.3, n: 11, m: 'smooth' }); k.sph(r * .36, WHITE, s * x + .009, y + r * .55, z + r * .8, { n: 6, m: 'smooth' }); } }, d = dk(c, .82);
  if (kind === 'hen') {
    P.trunk = part(k => { k.sph(.19, c, 0, 0, 0, { sz: 1.2, sy: .98, n: 22 }); k.sph(.12, c, 0, .1, -.17, { sz: .8, sy: 1.25, rx: -.5, n: 14 }); for (const a of [-.35, 0, .35]) k.sph(.05, d, a * .16, .24, -.25, { sy: 2.1, sx: .6, rx: -.45, rz: -a, n: 10 }); for (const s of [-1, 1]) k.sph(.11, d, s * .16, .01, -.02, { sx: .35, sz: 1.3, sy: .8, n: 14 }); }, 0, .3, 0);
    P.head = part(k => { k.sph(.085, c, 0, -.02, 0, { sy: 1.4, n: 16 }); k.sph(.1, c, 0, .1, .02, { n: 18 }); k.cone(.035, .09, '#f0a02c', 0, .045, .13, { rx: 1.57, n: 10, m: 'smooth' }); for (const [y, z, r] of [[.2, .06, .032], [.215, .015, .038], [.195, -.03, .03]]) k.sph(r, '#e0394a', 0, y, z, { sx: .6, sy: 1.3, n: 9 }); k.sph(.03, '#e0394a', 0, .02, .105, { sx: .7, sy: 1.5, n: 9 }); eyes(k, .055, .115, .085, .018); }, 0, .46, .15);
    P.legs = [-1, 1].map(s => part(k => { k.cyl(.013, .013, .14, '#f0a02c', 0, -.14, 0, { n: 6, r: .004 }); for (const a of [-.5, 0, .5]) k.box(.018, .014, .08, '#f0a02c', Math.sin(a) * .035, -.15, .03, { ry: a, r: .004 }); }, s * .07, .155, 0)); P.tail = new THREE.Group(); body.add(P.tail); return P;
  }
  const sheep = kind === 'sheep', goat = kind === 'goat', cow = kind === 'cow', H = cow ? .5 : .36, L = cow ? .36 : .23, W = cow ? .19 : .13, skin = sheep ? (c === '#5b5258' ? '#3b3438' : '#6a5a58') : c;
  P.trunk = part(k => {
    if (sheep) { k.sph(.29, c, 0, .02, 0, { sz: 1.25, n: 20, m: 'cloth' }); const r = rng(5); for (let i = 0; i < 34; i++) { const y = 1 - 2 * (i + .5) / 34, a = i * 2.4, q = Math.sqrt(1 - y * y); k.sph(.095 + r() * .035, c, Math.cos(a) * q * .27, .02 + y * .26, Math.sin(a) * q * .35, { n: 10, m: 'cloth' }); } }
    if (goat) { k.sph(.21, c, 0, 0, 0, { sz: 1.65, n: 22 }); k.sph(.15, lt(c, .4), 0, -.07, .02, { sz: 1.8, n: 16 }); k.sph(.14, c, 0, .1, .27, { sy: 1.4, rx: .5, n: 16 }); k.tor(.125, .02, '#5a78d6', 0, .19, .3, { rx: 1.1, n: 18, m: 'cloth' }); k.sph(.032, GOLD, 0, .1, .41, { n: 9, m: 'metal' }); }
    if (cow) { k.sph(.32, c, 0, .02, -.04, { sz: 1.6, n: 26 }); k.box(.5, .4, .3, c, 0, -.1, -.36, { r: .14 }); k.sph(.22, c, 0, .14, .38, { sz: 1.2, n: 18 }); const spot = c === '#fffaf0' ? '#3f3638' : lt(c, .62); for (const [x, y, z, r] of [[.2, .14, .12, .16], [-.22, .1, -.2, .19], [.23, -.02, -.34, .13], [-.17, .17, .26, .12], [.02, .27, -.16, .15]]) k.sph(r, spot, x, y, z, { sx: Math.abs(x) > .1 ? .62 : 1.1, sy: Math.abs(x) > .1 ? 1 : .4, n: 14 }); k.sph(.12, '#f4b3ac', 0, -.27, -.2, { sy: .7, n: 14 }); for (const x of [-.045, .045]) k.cyl(.016, .013, .06, '#ea9a94', x, -.38, -.18, { n: 8, r: .005 }); k.tor(.2, .028, '#e8604f', 0, .16, .5, { rx: .9, n: 22, m: 'cloth' }); k.sph(.055, GOLD, 0, -.03, .63, { n: 11, m: 'metal' }); }
  }, 0, H + (cow ? .16 : .1), 0);
  P.head = part(k => {
    if (sheep) { k.sph(.13, skin, 0, .02, .07, { sy: 1.12, sz: 1.2, n: 18 }); for (const [x, y, z, r] of [[0, .16, -.01, .12], [-.09, .12, -.02, .09], [.09, .12, -.02, .09], [0, .13, .09, .075]]) k.sph(r, c, x, y, z, { n: 12, m: 'cloth' }); for (const s of [-1, 1]) k.sph(.055, skin, s * .17, .04, .02, { sx: 1.5, sy: .6, rz: -s * .4, n: 10 }); eyes(k, .068, .05, .195, .022); k.sph(.022, '#f4b3ac', 0, -.03, .225, { sx: 1.4, n: 8 }); }
    if (goat) { k.sph(.125, c, 0, .05, .03, { n: 18 }); k.sph(.085, lt(c, .4), 0, 0, .15, { sz: 1.35, sy: .85, n: 14 }); k.cone(.035, .13, lt(c, .5), 0, -.19, .17, { rx: 3.0, n: 8, m: 'cloth' }); for (const s of [-1, 1]) { k.limb([s * .055, .15, 0], [s * .085, .29, -.06], .026, .02, '#8a7a66', { m: 'smooth' }); k.limb([s * .085, .285, -.055], [s * .1, .34, -.17], .02, .008, '#8a7a66', { m: 'smooth' }); k.sph(.05, d, s * .155, .06, -.01, { sx: 1.6, sy: .55, rz: -s * .5, n: 10 }); k.sph(.011, DARK, s * .025, .02, .255, { n: 6 }); } eyes(k, .075, .085, .125, .022); }
    if (cow) { k.sph(.185, c, 0, .06, .04, { sy: .98, sz: 1.05, n: 22 }); k.sph(.14, '#f4b9b0', 0, -.04, .2, { sx: 1.12, sy: .75, sz: .8, n: 18 }); for (const s of [-1, 1]) { k.sph(.02, '#b8736c', s * .055, -.02, .305, { n: 8 }); k.sph(.075, d, s * .23, .1, -.01, { sx: 1.5, sy: .6, rz: s * .25, n: 12 }); k.cone(.032, .13, '#efe3c8', s * .12, .19, -.02, { rz: -s * .45, n: 10, m: 'smooth' }); } if (c === '#fffaf0') k.sph(.1, '#3f3638', .1, .13, .1, { sz: .9, n: 14 }); eyes(k, .095, .1, .2, .028); }
  }, 0, H + (cow ? .4 : sheep ? .3 : .36), cow ? .62 : .4);
  P.legs = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([s, f]) => part(k => { const r = cow ? .062 : .038; k.cyl(r, r * .85, H - .02, sheep ? skin : c, 0, -H + .02, 0, { n: 10, r: .012 }); k.cyl(r * 1.08, r * 1.15, cow ? .09 : .06, '#4a3d3a', 0, -H, .005, { n: 10, r: .012 }); }, s * W, H + .02, f * L));
  P.tail = part(k => { if (cow) { k.limb([0, 0, 0], [0, -.34, -.07], .02, .014, c, { m: 'skin' }); k.sph(.045, '#4a3d3a', 0, -.38, -.075, { sy: 1.6, n: 9 }); } else k.sph(sheep ? .08 : .04, c, 0, .02, -.03, { sy: sheep ? 1 : 1.7, n: 10, m: sheep ? 'cloth' : undefined }); }, 0, H + (cow ? .3 : .2), cow ? -.6 : -.36);
  return P;
}

const Farm = {
  P: new Map(), bub: new Map(), shown: [], pick: {},
  list: () => own().herd || [],
  clean(s) { s.herd = (Array.isArray(s.herd) ? s.herd : []).filter(a => a && typeof a.k === 'string' && Object.hasOwn(BEASTS, a.k) && BEASTS[a.k].coats.includes(a.c)).slice(0, MAXHERD).map((a, i) => ({ id: i + 1, k: a.k, c: a.c, n: cleanName(a.n) || BEASTS[a.k].n, t: Math.min(Date.now(), +a.t || Date.now()) })); if (!s.herd.length) delete s.herd; },
  ready: a => Date.now() - a.t >= BEASTS[a.k].sec * 1000,
  cry(P, v = 1) { const [f, e, l] = BEASTS[P.sort].snd; if (!Sound.on || Sound.ac?.state !== 'running') return; const t = Sound.ac.currentTime, o = Sound.note(f, t, l, P.sort === 'hen' ? 'triangle' : 'sawtooth', (P.sort === 'hen' ? .12 : .045) * v); o?.frequency.linearRampToValueAtTime(e, t + l * .9); if (P.sort === 'hen') Sound.note(f * 1.1, t + .14, .08, 'triangle', .1 * v); },
  rid(P) { P.g.parent?.remove(P.g); P.g.traverse(o => o.geometry?.dispose()); },

  /* ---------- buying and selling ---------- */
  shop(p) {
    Object.assign(this.pick, p); const o = own(), n = this.list().length; $('#petShop h2').textContent = 'Clover’s farm animals'; $('#psCoins').textContent = o.coins.toLocaleString() + ' coins';
    $('#psList').innerHTML = Object.entries(BEASTS).map(([k, d]) => { const c = this.pick[k] || d.coats[0], G = GOODS[d.gives]; return `<li><canvas width="150" height="150" data-th="!${k}${c}"></canvas><div><b>${d.n}</b><span>Gives ${G.the} every ${d.sec / 60} minutes. Sells for ${G.sell}</span><div class="sws">${d.coats.map((q, i) => `<button class="sw${q === c ? ' on' : ''}" style="background:${q}" data-farm="coat" data-k="${k}" data-v="${q}" aria-label="Coat ${i + 1}"></button>`).join('')}</div></div><button class="btn main" data-farm="buy" data-k="${k}"${o.coins < d.price || n >= MAXHERD ? ' disabled' : ''}>${d.price}</button></li>`; }).join('');
    $('#psNote').textContent = n >= MAXHERD ? 'Your garden is full: six farm animals is the most you can keep.' : 'They live in your garden and feed themselves. You have ' + n + ' of 6.'; $('#petShop').hidden = false; $('#psList').querySelectorAll('canvas').forEach(c => Thumbs.draw(c));
  },
  buy(k, c) {
    const o = own(), d = BEASTS[k], L = o.herd ||= []; if (L.length >= MAXHERD || o.coins < d.price) return; const used = L.map(a => a.n), a = { id: Math.max(0, ...L.map(a => a.id)) + 1, k, c, n: d.names.find(n => !used.includes(n)) || d.n, t: Date.now() }; L.push(a); earn(-d.price); Sound.play('done'); toast(a.n + ' the ' + d.n.toLowerCase() + ' is yours! You’ll find them in your garden at home.'); this.shop();
  },
  sellMenu() { const L = this.list(); return L.length ? { t: 'Could you take one back?', panel: () => speak(['Of course. I pay half what you paid. Who is coming home to me?'], null, 'Clover, farmer', Village.npc.clover, [...L.map(a => ({ t: a.n + ' (' + BEASTS[a.k].price / 2 + ')', go: () => { const o = own(), i = o.herd.indexOf(a); if (i < 0) return closeTalk(); o.herd.splice(i, 1); earn(BEASTS[a.k].price / 2); speak(['There’s a good ' + BEASTS[a.k].n.toLowerCase() + '. ' + a.n + ' can have the sunny corner. Here are your ' + BEASTS[a.k].price / 2 + ' coins.'], null, 'Clover, farmer', Village.npc.clover); } })), { t: 'Never mind', go: closeTalk }]) } : null; },

  /* ---------- at home ---------- */
  sync() {
    const L = visit ? [] : this.list(); for (const [id, P] of this.P) { const a = L.find(a => a.id === id); if (!a || a.k !== P.sort || a.c !== P.c) { if (visit) { P.g.visible = false; continue; } this.rid(P); this.P.delete(id); this.bub.get(id)?.remove(); this.bub.delete(id); } }
    for (const a of L) { let P = this.P.get(a.id); if (!P) { P = makeBeast(a.k, a.c); P.c = a.c; this.P.set(a.id, P); World.yard.add(P.g); const q = Pets.free(-7 + a.id * 2.1 % 11, 2 + a.id * 1.7 % 5); put(P, q.x, q.z, Math.random() * 6); } P.g.visible = true; }
  },
  wander(P, dt, near) {
    const q = P.g.position; if (P.graze > 0) { P.graze -= dt; if (P.graze <= 0) act(P, null); }
    if (near) { P.path = []; P.speed = 0; if (P.act !== 'love') { act(P, null); P.graze = 0; } faceTo(P, me.g.position.x, me.g.position.z); return; }
    if (walkPath(P, dt, P.sort === 'hen' ? 1.3 : .9) && (P.wait -= dt) < 0) { P.wait = 3 + Math.random() * 6; if (Math.random() < .55) { act(P, 'eat'); P.graze = P.wait - 1; } else { act(P, null); P.graze = 0; const a = Math.round(clamp(q.x + (Math.random() - .5) * 7, -10, 9)), b = Math.round(clamp(q.z + (Math.random() - .5) * 6, -2, 10)); if (walkable('yard', a, b)) P.path = (findPath('yard', q.x, q.z, (x, z) => x === a && z === b) || []).slice(0, 12); } }
  },
  tick(dt) {
    if (World.area === 'king') this.pen(dt); if (World.area !== 'yard') { for (const e of this.bub.values()) e.hidden = true; return; } this.sync(); if (visit) { for (const e of this.bub.values()) e.hidden = true; return; } const m = me.g.position, night = isNight();
    for (const a of this.list()) { const P = this.P.get(a.id), q = P.g.position, dm = Math.hypot(q.x - m.x, q.z - m.z); if (P.busy > 0) { P.busy -= dt; P.speed = 0; if (P.busy <= 0) act(P, null); } else if (night && dm > 2) { P.path = []; P.speed = 0; if (P.act !== 'sleep') act(P, 'sleep'); } else { if (P.act === 'sleep') act(P, null); this.wander(P, dt, dm < 1.5); } animPet(P, dt); this.bubble(a, P); }
  },
  bubble(a, P) {
    let e = this.bub.get(a.id); const on = this.ready(a) && !talk.on && !inSpace; if (!on) { if (e) e.hidden = true; return; } if (!e) { e = document.createElement('div'); e.className = 'petbub goods'; e.innerHTML = '<canvas width="150" height="150" data-th="@' + BEASTS[a.k].gives + '"></canvas>'; document.body.append(e); this.bub.set(a.id, e); Thumbs.draw(e.firstChild); }
    const q = P.g.position, v = World.project(q.x, q.y + (a.k === 'cow' ? 1.35 : a.k === 'hen' ? .9 : 1.15), q.z); e.hidden = v.x < 0 || v.x > innerWidth || v.y < 40; e.style.transform = `translate(${v.x}px,${v.y}px) translate(-50%,-100%)`;
  },
  meet(a) {
    const P = this.P.get(a.id); if (!P || busy) return; faceTo(me, P.g.position.x, P.g.position.z); P.path = []; const q = P.g.position; this.cry(P); if (this.ready(a)) { const k = BEASTS[a.k].gives, b = own().basket; a.t = Date.now(); b[k] = (b[k] || 0) + 1; P.hop = 1; holdUp(k, 1.3); hud(); basketPop(); save(); Sound.play('done'); World.fx.burst(q.x, q.y + .6, q.z, [GOODS[k].c, '#ffd95a', '#fff'], 14, { up: 3 }); return toast(a.n + ' gave you ' + GOODS[k].the + '!'); }
    act(P, 'love'); P.busy = 1.2; act(me, 'talk'); setTimeout(() => me.act === 'talk' && !talk.on && act(me, null), 1100); Pets.hearts(P, 6); const s = Math.ceil((BEASTS[a.k].sec * 1000 - Date.now() + a.t) / 60000); toast(a.n + ' will have ' + GOODS[BEASTS[a.k].gives].the + ' in about ' + (s === 1 ? 'a minute.' : s + ' minutes.'));
  },
  near() { if (visit || World.area !== 'yard') return null; const m = me.g.position; let r = null, b = 1.6; for (const a of this.list()) { const P = this.P.get(a.id); if (!P || P.busy > 0) continue; const d = Math.hypot(P.g.position.x - m.x, P.g.position.z - m.z) - (this.ready(a) ? .4 : 0); if (d < b) { b = d; r = a; } } return r && { t: this.ready(r) ? 'Collect ' + GOODS[BEASTS[r.k].gives].the : 'Stroke ' + r.n, go: () => this.meet(r) }; },
  hit(x, y, z) { if (visit || World.area !== 'yard' || y > 1.3) return null; for (const a of this.list()) { const P = this.P.get(a.id); if (P && Math.hypot(P.g.position.x - x, P.g.position.z - z) < (a.k === 'cow' ? .6 : .42)) return { herd: a }; } return null; },

  /* ---------- the royal farm: animals behind the fence ---------- */
  pen(dt) {
    const R = PEN; if (!this.shown.length) this.shown = [['cow', '#fffaf0'], ['sheep', '#fffaf0'], ['sheep', '#5b5258'], ['goat', '#a8764a'], ['hen', '#b9683a'], ['hen', '#fffaf0']].map(([k, c], i) => { const P = makeBeast(k, c); World.king.add(P.g); put(P, R.x + .8 + i % 3 * 1.25, R.z + 1 + (i >> 1) * .85, i); return P; });
    const night = isNight(); for (const P of this.shown) { const q = P.g.position; if (night) { P.speed = 0; P.to = null; if (P.act !== 'sleep') act(P, 'sleep'); } else { if (P.act === 'sleep') act(P, null); P.speed = 0; if (P.to) { const dx = P.to.x - q.x, dz = P.to.z - q.z, d = Math.hypot(dx, dz), v = P.sort === 'hen' ? 1.1 : .7, block = this.shown.some(o => o !== P && Math.hypot(o.g.position.x - q.x - dx / d * .5, o.g.position.z - q.z - dz / d * .5) < .55); if (d < .08 || block) P.to = null; else { P.speed = v; P.face = Math.atan2(dx, dz); q.x += dx / d * v * dt; q.z += dz / d * v * dt; } } else if ((P.wait -= dt) < 0) { P.wait = 2 + Math.random() * 5; if (Math.random() < .5) act(P, 'eat'); else { act(P, null); P.to = { x: R.x + .75 + Math.random() * (R.w - 1.5), z: R.z + .75 + Math.random() * (R.d - 1.5) }; } if (Math.random() < .12 && Math.hypot(q.x - me.g.position.x, q.z - me.g.position.z) < 7) this.cry(P, .5); } } animPet(P, dt); }
  },
  init() { $('#petShop').addEventListener('click', e => { const b = e.target.closest('[data-farm]'); if (!b || b.disabled) return; const { farm: a, k, v } = b.dataset, y = $('#psList').scrollTop; if (a === 'coat') { Sound.play('tap'); this.shop({ [k]: v }); } if (a === 'buy') this.buy(k, this.pick[k] || BEASTS[k].coats[0]); $('#psList').scrollTop = y; }); },
};
