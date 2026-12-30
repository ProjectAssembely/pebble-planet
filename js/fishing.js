/* Fishing: cast from the shore, a jetty or a pond, wait for the float to go under, then pull.
   To add a fish, add a line to FISH (keep existing keys, they are in people's saves).
   sell: coins   w: how common   at: sea | pond   se: seasons (0 spring to 3 winter)   when: day | night   wx: needs rain   cm: size range   c: colours */
const FISH = {
  sardine: { n: 'Sardine', p: 'sardines', sell: 5, w: 10, at: 'sea', cm: [12, 22], c: ['#7f9db5', '#e6edf2'], thin: 1 },
  mackerel: { n: 'Mackerel', p: 'mackerel', sell: 9, w: 7, at: 'sea', se: '012', cm: [25, 42], c: ['#2f7f8f', '#dfe9ea'], stripes: '#184a58', thin: 1 },
  seabass: { n: 'Sea bass', p: 'sea bass', sell: 14, w: 6, at: 'sea', cm: [38, 82], c: ['#6f7f88', '#e9e6dc'] },
  cod: { n: 'Cod', p: 'cod', sell: 16, w: 7, at: 'sea', se: '3', cm: [50, 105], c: ['#8a7a4f', '#efe8d2'] },
  flounder: { n: 'Flounder', p: 'flounders', sell: 19, w: 4, at: 'sea', cm: [24, 50], c: ['#a07f55', '#c8a878'], shape: 'flat' },
  crab: { n: 'Shore crab', p: 'shore crabs', sell: 22, w: 3, at: 'sea', cm: [6, 16], c: ['#d4532f', '#f08a5c'], shape: 'crab' },
  snapper: { n: 'Red snapper', p: 'red snappers', sell: 26, w: 3.5, at: 'sea', se: '12', when: 'day', cm: [35, 78], c: ['#d8453f', '#f7b7a3'], tall: 1 },
  puffer: { n: 'Pufferfish', p: 'pufferfish', sell: 34, w: 2, at: 'sea', se: '1', cm: [15, 38], c: ['#d9b23c', '#fbf4dc'], shape: 'puffer' },
  squid: { n: 'Squid', p: 'squid', sell: 30, w: 3.5, at: 'sea', when: 'night', cm: [20, 55], c: ['#e58a86', '#f7c9bf'], shape: 'squid' },
  oarfish: { n: 'Oarfish', p: 'oarfish', sell: 150, w: 1.1, at: 'sea', wx: 1, cm: [280, 620], c: ['#b9c9d6', '#eef3f6'], shape: 'long', fin: '#e0453a' },
  starfin: { n: 'Starfin', p: 'starfins', sell: 120, w: .8, at: 'sea', when: 'night', cm: [30, 64], c: ['#3b4aa0', '#8f9bff'], glow: '#ffe58a' },
  boot: { n: 'Soggy boot', p: 'soggy boots', sell: 1, w: 1, at: 'any', cm: [24, 31], c: ['#6b4a35', '#8f6a4c'], shape: 'boot' },
  minnow: { n: 'Minnow', p: 'minnows', sell: 4, w: 9, at: 'pond', cm: [5, 10], c: ['#8f9a5a', '#e8ead0'], thin: 1 },
  goldfish: { n: 'Goldfish', p: 'goldfish', sell: 12, w: 6, at: 'pond', cm: [8, 20], c: ['#f2842c', '#ffd08a'], tall: 1 },
  carp: { n: 'Carp', p: 'carp', sell: 13, w: 6, at: 'pond', cm: [35, 80], c: ['#8c7440', '#dcc78c'] },
  frog: { n: 'Pond frog', p: 'pond frogs', sell: 20, w: 3, at: 'pond', se: '01', cm: [5, 11], c: ['#5d9a35', '#d6e5a0'], shape: 'frog' },
  pike: { n: 'Pike', p: 'pike', sell: 32, w: 3, at: 'pond', se: '23', cm: [50, 112], c: ['#5f7a45', '#dfe0bd'], stripes: '#3f5a30', thin: 1 },
  catfish: { n: 'Catfish', p: 'catfish', sell: 26, w: 4, at: 'pond', when: 'night', cm: [40, 98], c: ['#4b4f57', '#c9c4b8'], shape: 'cat' },
  koi: { n: 'Koi', p: 'koi', sell: 55, w: 1.6, at: 'pond', when: 'day', cm: [40, 74], c: ['#fbf6ea', '#ffffff'], spots: '#e2502c' },
};
const good = k => FISH[k] || CROPS[k] || GOODS[k];
/* a fish seen from the side, nose to the right */
function fishModel(k, id, y = 0, s = 1) {
  const f = FISH[id], [c, b] = f.c, O = (o = {}) => ({ m: 'smooth', ...o }), Y = y + .2 * s, S = (r, col, X, V, Z, o) => k.sph(r * s, col, X * s, Y + V * s, Z * s, O(o)), eye = (X, V, Z, r = .028) => { for (const q of [-1, 1]) { S(r, WHITE, X, V, Z * q, { n: 9 }); S(r * .62, DARK, X + .008, V, (Z + r * .62) * q, { n: 8 }); } };
  const tail = (X, col, h = .13) => { for (const q of [-1, 1]) S(h, col, X - .05, q * h * .55, 0, { sx: .95, sy: .5, sz: .16, rz: -q * .75, n: 10 }); };
  if (f.shape === 'crab') { S(.17, c, 0, 0, 0, { sx: 1.25, sy: .62 }); for (const q of [-1, 1]) { S(.075, c, q * .27, .08, .1, { sy: .8 }); S(.045, b, q * .3, .15, .12, { sy: 1.5, rz: -q * .5, n: 8 }); for (let i = 0; i < 3; i++) S(.03, c, q * (.2 + i * .035), -.07, .1 - i * .09, { sx: 2.4, rz: -q * .7, n: 7 }); S(.03, WHITE, q * .06, .13, .1, { n: 8 }); S(.018, DARK, q * .06, .135, .125, { n: 7 }); } return; }
  if (f.shape === 'boot') { k.cyl(.1 * s, .11 * s, .3 * s, c, -.06 * s, y + .12 * s, 0, { m: 'cloth' }); k.box(.36 * s, .15 * s, .2 * s, c, .04 * s, y + .02 * s, 0, { r: .07 * s, m: 'cloth' }); k.box(.38 * s, .04 * s, .21 * s, '#3b2a20', .04 * s, y, 0, { r: .015 * s, m: 'cloth' }); k.cyl(.115 * s, .115 * s, .05 * s, b, -.06 * s, y + .39 * s, 0, { m: 'cloth', r: .02 * s }); return; }
  if (f.shape === 'squid') { S(.13, c, .08, 0, 0, { sx: 2, sy: .85 }); for (const q of [-1, 1]) S(.1, b, .26, q * .08, 0, { sz: .2, rz: q * .6, n: 9 }); eye(-.14, .02, .09, .034); for (let i = 0; i < 6; i++) k.limb([-.16 * s, Y + (i - 2.5) * .028 * s, ((i % 2) - .5) * .06 * s], [(-.42 - (i % 3) * .04) * s, Y + (i - 2.5) * .06 * s, ((i % 2) - .5) * .1 * s], .02 * s, .006 * s, b, { m: 'smooth' }); return; }
  if (f.shape === 'frog') { S(.16, c, 0, -.02, 0, { sx: 1.25, sy: .8 }); S(.12, b, .08, -.07, 0, { sx: 1.1, sy: .6 }); for (const q of [-1, 1]) { S(.05, c, .1, .1, q * .075, { n: 10 }); S(.026, DARK, .13, .115, q * .09, { n: 8 }); S(.08, c, -.12, -.08, q * .13, { sx: 1.4, sy: .6, n: 10 }); S(.03, c, .12, -.14, q * .1, { sx: 1.5, n: 7 }); } return; }
  if (f.shape === 'puffer') { S(.2, c, 0, 0, 0); S(.185, b, .02, -.045, 0, { sy: .85 }); for (let i = 0; i < 26; i++) { const t = i * 2.4, v = 1 - (i + .5) / 13, r = Math.sqrt(1 - v * v); k.cone(.012 * s, .06 * s, b, Math.cos(t) * r * .21 * s, Y + v * .21 * s - .03 * s, Math.sin(t) * r * .21 * s, { n: 5, rz: -Math.cos(t) * r * 1.4, rx: Math.sin(t) * r * 1.4, m: 'smooth' }); } tail(-.22, c, .08); eye(.13, .07, .125, .036); return; }
  if (f.shape === 'flat') { S(.2, c, 0, 0, 0, { sx: 1.4, sz: .22 }); S(.22, b, 0, 0, -.004, { sx: 1.45, sz: .1 }); for (const [X, V] of [[-.08, .07], [.02, -.08], [.1, .06], [-.15, -.03]]) S(.024, dk(c, .7), X, V, .036, { sz: .4, n: 8 }); tail(-.3, b, .09); for (const V of [.03, .095]) { S(.024, WHITE, .2, V, .035, { n: 8 }); S(.014, DARK, .205, V, .052, { n: 7 }); } return; }
  if (f.shape === 'long') { for (let i = 0; i < 9; i++) { const X = .42 - i * .105, V = Math.sin(i * .9) * .035, r = .075 * (1 - i * .07); S(r, i % 2 ? c : b, X, V, 0, { sx: 1.25, sz: .5 }); S(r * .5, f.fin, X, V + r, 0, { sx: 1.7, sz: .15, n: 8 }); } S(.09, f.fin, .42, .13, 0, { sx: .3, sy: 1.3, sz: .15, rz: -.3 }); eye(.45, .02, .036, .02); return; }
  const h = f.thin ? .62 : f.tall ? 1.15 : .85, L = f.thin ? 1.95 : f.tall ? 1.45 : 1.75;
  S(.15, c, 0, 0, 0, { sx: L, sy: h, sz: .58, n: 22 }); S(.143, b, .015, -.028 * h, 0, { sx: L * .97, sy: h * .86, sz: .59, n: 20 }); tail(-.15 * L - .02, f.shape === 'cat' ? c : dk(c, .82), f.tall ? .13 : .105);
  S(.1, dk(c, .85), -.02, .13 * h, 0, { sx: 1.2, sy: .55, sz: .13 }); S(.055, dk(c, .85), -.05, -.13 * h, 0, { sx: 1, sy: .7, sz: .15, rz: .5, n: 8 }); for (const q of [-1, 1]) S(.05, dk(c, .9), .05, -.03, q * .088, { sx: 1.3, sy: .7, sz: .2, rz: .5, n: 9 }); eye(.15 * L * .68, .025, .062);
  if (f.stripes) for (let i = 0; i < 5; i++) S(.022, f.stripes, .1 - i * .075, .055 * h, 0, { sy: 2.1, sz: 3.6, rz: .25, n: 8 });
  if (f.spots) for (const [X, V, r] of [[.1, .06, .06], [-.06, .05, .075], [-.18, .01, .045]]) S(r, f.spots, X, V, 0, { sz: 1.12, sy: .75, n: 12 });
  if (f.shape === 'cat') for (const q of [-1, 1]) k.limb([.24 * s, Y - .02 * s, .03 * q * s], [.34 * s, Y - .12 * s, .13 * q * s], .008 * s, .003 * s, DARK, { m: 'smooth' });
  if (f.glow) for (let i = 0; i < 5; i++) for (const q of [-1, 1]) k.star(.03 * s, .012 * s, f.glow, (.13 - i * .075) * s, Y + Math.sin(i * 2) * .03 * s, .088 * q * s, { glow: 1 });
}
const produce = (q, k, y, s) => FISH[k] ? fishModel(q, k, y, s * 1.15) : GOODS[k] ? goodsModel(q, k, y, s) : cropProduce(q, k, y, s);

const isNight = () => { const h = hourNow(); return h < 5.8 || h > 18.6; };
function bites(at) { const se = String(SEASONS.indexOf(Sky.season)), n = isNight(), wet = Sky.weather === 'rain' || Sky.weather === 'storm'; return Object.keys(FISH).filter(k => { const f = FISH[k]; return (f.at === at || f.at === 'any' || at === 'deep' && f.at === 'sea' && f.sell > 8) && (!f.se || f.se.includes(se)) && (!f.when || (f.when === 'night') === n) && (!f.wx || wet); }); }
function hookOne(at) { const L = bites(at); let t = L.reduce((a, k) => a + FISH[k].w, 0) * Math.random(); for (const k of L) if ((t -= FISH[k].w) <= 0) return k; return L[0]; }

const Fishing = {
  on: null,
  ponds() { return World.area === 'village' ? [{ x: -9.5, z: 8.5 }] : World.area === 'yard' ? S.items.filter(i => i.k === 'pond' && i.a === 'yard' && i.ok).map(midOf) : []; },
  /* where the float would land from here, or null when there is no water in reach. (tx, tz) is a wished-for spot */
  spot(tx, tz) {
    if (visit || World.area === 'room') return null; const p = me.g.position;
    for (const q of this.ponds()) { const d = Math.hypot(q.x - p.x, q.z - p.z); if (d < 2.6) { const e = Math.max(d, .1); return { x: q.x + (p.x - q.x) / e * .3, z: q.z + (p.z - q.z) / e * .3, y: .1, at: 'pond' }; } }
    if (shore(p.x, p.z) < .8) return null; const base = tx === undefined ? Math.atan2(p.x, p.z) : Math.atan2(tx - p.x, tz - p.z);
    for (const a of [0, .35, -.35, .7, -.7, 1.1, -1.1]) for (const d of [3.3, 4.2]) { const x = p.x + Math.sin(base + a) * d, z = p.z + Math.cos(base + a) * d; if (shore(x, z) > 4.5 && !(Math.abs(x) < 3 && z > 14 && z < 19.4)) return { x, z, y: -.72, at: Boat.on && shore(x, z) > 9 ? 'deep' : 'sea' }; }
    return null;
  },
  start(tx, tz) {
    const s = this.spot(tx, tz); if (!s || this.on || busy || talk.on || place) return; if (sel) select(null); me.path = []; me.then = null; me.todo = []; doing = null; clearMarks(); pan.set(0, 0, 0); faceTo(me, s.x, s.z); act(me, 'cast', 'rod'); Sound.play('cast');
    if (!this.g) { const g = this.g = new THREE.Group(), k = new Kit(); k.sph(.1, '#e8402f', 0, .03, 0, { m: 'smooth', n: 16 }); k.sph(.102, '#fffdf6', 0, .012, 0, { m: 'smooth', n: 16, sy: .72 }); k.cyl(.012, .012, .13, '#fffdf6', 0, .1, 0, { n: 7, r: .003 }); this.bob = k.mesh(); const flat = (r0, r1, m) => { const q = new THREE.Mesh(new THREE.RingGeometry(r0, r1, 32).rotateX(-Math.PI / 2), m); q.frustumCulled = false; q.renderOrder = 4; return q; }; this.ring = flat(.85, 1, ghostMat('#ffffff')); this.shade = flat(.001, 1, ghostMat('#06141c'));
      this.line = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(66), 3)), new THREE.LineBasicMaterial({ color: '#f4f8fa', transparent: true, opacity: .75 })); this.line.frustumCulled = false; this.line.renderOrder = 5; g.add(this.bob, this.ring, this.shade, this.line); }
    World[World.area].add(this.g); this.g.visible = true; this.ring.visible = this.shade.visible = false; const k = hookOne(s.at), a = Math.random() * 6.283;
    this.on = { ...s, area: World.area, st: 'cast', t: 0, k, wait: (2.6 + Math.random() * 4.2) * (Court.has('fish') ? .4 : 1), nib: Math.random() * 3 | 0, dip: 0, ang: a, size: clamp(FISH[k].cm[1] / 90, .28, 1.1) };
  },
  /* the one button: pull */
  pull() { const f = this.on; if (!f) return; if (f.st === 'bite') { f.st = 'reel'; f.t = 0; act(me, 'reel', 'rod'); Sound.play('water'); $('#bite').hidden = true; } else if (f.st === 'wait' && f.t > .35) { toast(f.hinted ? 'Too soon! Wait until the float goes right under.' : 'You reel in an empty hook.'); this.stop(); } },
  stop() { if (!this.on) return; this.on = null; this.g.parent?.remove(this.g); $('#bite').hidden = true; if (['cast', 'fish', 'reel'].includes(me.act)) act(me, null); },
  splash(n, up = 2) { const f = this.on; World.fx.burst(f.x, f.y + .05, f.z, ['#dff3fa', '#ffffff', '#a9d8ea'], n, { up, sp: .9, g: 7, size: .06, life: .6, floor: f.y }); },
  ripple() { this.rt = 0; },
  tick(dt) {
    const f = this.on; if (!f) return; if (busy || talk.on || place || visit || inSpace || World.area !== f.area || !$('#market').hidden || !['cast', 'fish', 'reel'].includes(me.act)) return this.stop();
    f.t += dt; const T = U.uT.value, tip = me.tools.rod.localToWorld(new THREE.Vector3(.05, -.72, 1.42)), b = this.bob.position; let sag = .35;
    if (f.st === 'cast') { const t = clamp((f.t - .28) / .5, 0, 1); b.set(mix(tip.x, f.x, t), mix(tip.y - .2, f.y, t) + Math.sin(t * Math.PI) * 1.1, mix(tip.z, f.z, t)); sag = .1; if (t >= 1) { f.st = 'wait'; f.t = 0; act(me, 'fish', 'rod'); this.splash(10); this.ripple(); Sound.play('plop'); f.next = f.nib ? f.wait * .4 : 1e9; this.shade.visible = true; } }
    if (f.st === 'wait') {
      if (f.nib > 0 && f.t > f.next) { f.nib--; f.next = f.t + .7 + Math.random() * .9; f.dip = 1; f.hinted = true; this.ripple(); Sound.play('nibble'); } f.dip = Math.max(0, f.dip - dt * 3.4);
      if (f.t > f.wait && f.dip <= 0) { f.st = 'bite'; f.t = 0; this.splash(16, 2.8); this.ripple(); Sound.play('bite'); $('#bite').hidden = false; }
      b.set(f.x, f.y + Math.sin(T * 2.2) * .02 - Math.sin(f.dip * Math.PI) * .09, f.z);
    }
    if (f.st === 'bite') { b.set(f.x + Math.sin(T * 23) * .04, f.y - .16 + Math.sin(T * 17) * .03, f.z + Math.cos(T * 19) * .04); sag = 0; if (Math.random() < dt * 14) this.splash(2, 1.4); if (f.t > 1.25) { toast('It got away! Pull as soon as the float goes under.'); Sound.play('no'); return this.stop(); } }
    if (f.st === 'reel') { const t = clamp(f.t / .55, 0, 1), p = me.g.position; b.set(mix(f.x, p.x, t), mix(f.y, p.y + 1.4, t) + Math.sin(t * Math.PI) * 1.3, mix(f.z, p.z, t)); sag = 0; if (f.t < .1) this.splash(8, 3); this.shade.visible = false; if (t >= 1) return this.land(f); }
    b.y = Math.max(b.y, f.y - .3); this.bob.rotation.set(Math.sin(T * 1.7) * .15, 0, Math.cos(T * 1.3) * .15);
    // the shadow circles in, then lies under the float
    if (f.st === 'wait' || f.st === 'bite') { const u = clamp(f.t / f.wait, 0, 1), r = f.st === 'bite' ? .12 : mix(1.5, .22, u) + f.dip * -.12, a = f.ang + T * .55; const s = f.at === 'pond' ? .7 : 1; this.shade.position.set(f.x + Math.cos(a) * r * s, f.y + .005, f.z + Math.sin(a) * r * s); this.shade.rotation.y = -a - Math.PI / 2; this.shade.scale.set(.34 * f.size * s + .06, 1, .13 * f.size * s + .03); this.shade.material.opacity = .38 * u; }
    this.rt = (this.rt ?? 9) + dt; const q = this.rt / 1.1; this.ring.visible = q < 1; if (q < 1) { this.ring.position.set(f.x, f.y + .015, f.z); this.ring.scale.setScalar(.15 + q * (f.at === 'pond' ? .5 : .9)); this.ring.material.opacity = .5 * (1 - q); }
    const L = this.line.geometry.attributes.position, d = Math.hypot(b.x - tip.x, b.z - tip.z); for (let i = 0; i < 22; i++) { const t = i / 21, x = mix(tip.x, b.x, t), z = mix(tip.z, b.z, t); L.setXYZ(i, x, mix(tip.y, b.y + .2, t) - Math.sin(t * Math.PI) * sag * d * .25 - World.bendDrop(x, z), z); } L.needsUpdate = true;
    if (f.st === 'bite') { const v = World.project(f.x, f.y + .7, f.z); $('#bite').style.transform = `translate(${clamp(v.x, 40, innerWidth - 40)}px,${clamp(v.y, 90, innerHeight - 170)}px) translate(-50%,-100%)`; }
  },
  land(f) {
    this.stop(); const k = f.k, F = FISH[k], o = own(), L = (o.log ||= {})[k] || [0, 0], r = Math.pow(Math.random(), 1.6), cm = Math.round(mix(F.cm[0], F.cm[1], r)), first = !L[0], best = !first && cm > L[1]; o.log[k] = [L[0] + 1, Math.max(L[1], cm)]; o.basket[k] = (o.basket[k] || 0) + 1;
    me.face = 0; holdUp(k, 1.9); const p = me.g.position; World.fx.burst(p.x, p.y + 1.6, p.z, ['#dff3fa', '#ffd95a', '#fff'], 18, { up: 2.6 }); Sound.play('done'); hud(); basketPop(); save();
    const size = cm >= 100 ? (cm / 100).toFixed(1) + ' m' : cm + ' cm'; toast(k === 'boot' ? 'A soggy boot. Somebody is hopping about somewhere.' : F.n + ', ' + size + '! ' + (first ? 'New in your fish log.' : best ? 'Your biggest yet.' : 'Worth ' + F.sell + ' coins.'));
  },
};
const fishHint = f => [f.at === 'any' ? 'Any water' : f.at === 'sea' ? 'Sea' : f.at === 'deep' ? 'Deep sea, from your boat' : 'Ponds', f.se && f.se.split('').map(i => SEASONS[i]).join(' and ').replace('spring and summer and autumn', 'spring to autumn'), f.when && 'by ' + f.when, f.wx && 'in rain or snow'].filter(Boolean).join(', ');
function fishLog() {
  const L = own().log || {}, all = Object.keys(FISH), got = all.filter(k => L[k]); $('#flHead').textContent = 'Fish log, ' + got.length + ' of ' + all.length;
  $('#flList').innerHTML = all.map(k => { const f = FISH[k], g = L[k]; return g ? `<li><canvas width="150" height="150" data-th="@${k}"></canvas><b>${f.n}</b><span>Best ${g[1] >= 100 ? (g[1] / 100).toFixed(1) + ' m' : g[1] + ' cm'}, caught ${g[0]}</span></li>` : `<li class="un"><i>?</i><b>Not caught yet</b><span>${fishHint(f)}</span></li>`; }).join('');
  $('#market').hidden = true; $('#fishlog').hidden = false; $('#flList').querySelectorAll('canvas').forEach(c => Thumbs.draw(c)); $('#flClose').focus();
}
/* Finn's fish order, a new one each day, from fish that can be caught in every season */
const fishOrder = () => { const r = dayRng(3), k = ['sardine', 'seabass', 'flounder', 'crab', 'minnow', 'goldfish', 'carp'][r() * 7 | 0], n = k === 'crab' || k === 'flounder' ? 1 : 2 + (r() * 2 | 0); return { k, n, pay: Math.max(30, Math.round(FISH[k].sell * n * 2.5 / 5) * 5) }; };
const someFish = (n, k) => n + ' ' + (n === 1 ? FISH[k].n.toLowerCase() : FISH[k].p);
