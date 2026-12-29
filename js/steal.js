/* Stealing. On someone else's planet you can pocket ripe crops, one piece of furniture and the coins in their stall till.
   Nobody can write to another player's save, so a thief only announces what was taken. The owner's own page checks each
   announcement, removes the thing, and keeps the final say. Announcements travel in a shared room while both are online,
   and through the page's database (planets, thefts) when the owner is away. */
const HAUL = { c: 6, f: 1, m: 1 }, LOSS = { c: 12, f: 2, m: 3 }; // most one thief may take from one planet in a day, and most one planet can lose in a day
const tillOf = s => clamp(Math.floor((s.coins || 0) * .1), 0, 60);
const Heist = {
  room: null, uid: null, db: null, away: new Map(), live: new Map(), work: null, sent: '', sentDoc: '', docT: -1e9, t: 0, writing: false, seenG: new Set(),
  /* ---------- what a save may hold ---------- */
  clean(s) {
    const n = v => Math.max(0, Math.floor(+v || 0)), L = Array.isArray; s.loot = Object.fromEntries(Object.entries(s.loot || {}).filter(([k, v]) => ITEMS[k] && n(v)).map(([k, v]) => [k, Math.min(99, n(v))]));
    s.hit = (L(s.hit) ? s.hit : []).filter(i => typeof i === 'string').slice(-200); s.took = (L(s.took) ? s.took : []).map(r => this.valid(r)).filter(Boolean).slice(-30); s.news = (L(s.news) ? s.news : []).filter(q => q && typeof q.w === 'string').map(q => ({ n: cleanName(q.n) || 'Somebody', w: q.w.slice(0, 40), c: n(q.c) })).slice(-40); if (typeof s.swag !== 'object') s.swag = null; if (typeof s.lost !== 'object') s.lost = null;
  },
  /* an announcement, rebuilt from only the parts that make sense */
  valid(r) {
    if (!r || typeof r !== 'object' || typeof r.i !== 'string' || r.i.length > 16 || !(r.t > 0)) return null; const s = v => typeof v === 'string' ? v.slice(0, 80) : '', o = { i: r.i, v: s(r.v), p: s(r.p), a: r.a, t: +r.t }; if (r.a === 'm') { o.q = clamp(Math.floor(+r.q || 0), 0, 60); return o.q ? o : null; }
    if (!Number.isInteger(r.x) || !Number.isInteger(r.z)) return null; o.x = r.x; o.z = r.z; o.q = r.q; if (r.a === 'c') return Object.hasOwn(CROPS, r.q) ? o : null; if (r.a === 'f' && Object.hasOwn(ITEMS, r.q)) { o.r = r.r === 'room' ? 'room' : 'yard'; return o; } return null;
  },
  words: r => r.a === 'c' ? CROPS[r.q].n.toLowerCase() : r.a === 'f' ? ITEMS[r.q].n.toLowerCase() : 'coins',
  tally(key, id) { const o = own(), d = today(); if (o[key]?.d !== d) o[key] = { d }; return id ? o[key][id] ||= {} : o[key]; },

  /* ---------- being the thief ---------- */
  can: () => !!visit && !visit.npc && !visit.own,
  mark: f => f.by || f.peer, matches: (r, f) => !!r.v && r.v === f.by || !!r.p && r.p === f.peer,
  room4(a) { return HAUL[a] - (this.tally('swag', this.mark(visit))[a] || 0); },
  full: { c: 'Your pockets are full of their crops. Come back tomorrow.', f: 'One piece of furniture a day is all you can carry.', m: 'You already emptied this till today.' },
  /* things you took stay gone while the owner's page catches up */
  overlay(s, f) { const n = Date.now(); for (const r of own().took || []) { if (!this.matches(r, f) || !(r.t > f.t || n - r.t < 20000)) continue; if (r.a === 'c') { const p = s.plots.find(p => p.x === r.x && p.z === r.z && p.c === r.q); if (p) { p.c = null; p.g = 0; } } if (r.a === 'f') s.items = s.items.filter(i => !(i.k === r.q && i.a === r.r && i.x === r.x && i.z === r.z)); } return s; },
  state(f) { const s = this.overlay(Planet.decode(f.code), f), o = mine; s.tod = o.tod; s.coins = o.coins; s.basket = o.basket; return s; },
  loose: i => i.ok && ['floor', 'small'].includes(layerOf(i.k)) && !(layerOf(i.k) === 'floor' && cellsOf(i).some(([x, z]) => at(i.a, x, z).small)),
  near() {
    if (!this.can() || this.work) return null; const p = me.g.position, D = (x, z) => Math.hypot(p.x - x, p.z - z), a = World.area; let b = 1.5, q = null;
    if (a === 'yard') { if (this.room4('c') > 0) for (const o of S.plots) if (o.c && stageOf(o) === 3 && D(o.x + .5, o.z + .5) < b) { b = D(o.x + .5, o.z + .5); q = o; } if (q) return { t: 'Steal ' + CROPS[q.c].n.toLowerCase(), go: () => this.crop(q) }; if (visit.j > 0 && this.room4('m') > 0 && D(STALL.x + 1, STALL.z + 1.5) < 1.5) return { t: 'Raid the till', go: () => this.till() }; }
    if (this.room4('f') < 1) return null; b = .7; for (const i of S.items) if (i.a === a && this.loose(i)) { const [w, d] = dims(i.k, i.r), e = Math.hypot(Math.max(i.x - p.x, 0, p.x - i.x - w), Math.max(i.z - p.z, 0, p.z - i.z - d)); if (e < b) { b = e; q = i; } } return q ? { t: 'Steal ' + ITEMS[q.k].n.toLowerCase(), go: () => this.furniture(q) } : null;
  },
  tap(hit, x, z) {
    if (!this.can()) return toast('That’s your own planet, on your other screen.'); const p = at(World.area, x, z).plot;
    if (hit === 'stall') return goTo((a, b) => b === STALL.z + 1 && a >= STALL.x && a <= STALL.x + 1, () => this.till());
    if (hit && hit.k) return goTo(beside(cellsOf(hit)), () => this.furniture(hit)); if (p?.c) { if (stageOf(p) < 3) return toast('It isn’t ripe yet. Even thieves have to wait.'); return goTo(beside([[x, z]]), () => this.crop(p)); }
  },
  start(a, x, z, go) { if (this.work || busy || !this.can()) return; if (this.room4(a) < 1) { Sound.play('no'); return toast(this.full[a]); } me.path = []; faceTo(me, x, z); act(me, 'water'); this.work = { a, go, el: 0, at: visit, area: World.area }; Sound.play('step'); },
  crop(p) { this.start('c', p.x + .5, p.z + .5, () => { if (!p.c || !S.plots.includes(p)) return; const k = p.c; p.c = null; p.g = 0; World.fx.burst(p.x + .5, .6, p.z + .5, [CROPS[k].c, '#fff'], 12, { up: 3 }); own().basket[k] = (own().basket[k] || 0) + 1; holdUp(k); basketPop(); this.record({ a: 'c', x: p.x, z: p.z, q: k }, 'You swiped a ' + CROPS[k].n.toLowerCase() + '!'); }); },
  till() { if (!(visit?.j > 0)) return toast('The till is empty.'); this.start('m', STALL.x + 1, STALL.z, () => { const n = visit.j; visit.j = 0; World.fx.burst(STALL.x + 1, 1, STALL.z + 1, ['#ffd95a', '#fff'], 18, { up: 3.4 }); earn(n); this.record({ a: 'm', q: n }, 'You emptied the till: ' + n + ' coins!'); }); },
  furniture(i) {
    if (!this.can() || this.work) return; if (!this.loose(i)) return toast('Something is standing on it.'); if (this.room4('f') < 1) { Sound.play('no'); return toast(this.full.f); }
    ask('Steal this ' + ITEMS[i.k].n.toLowerCase() + ' from ' + visit.name + '? You can carry off one piece of furniture a day.', 'Leave it', () => { }, 'Steal it', () => { const m = midOf(i); if (S.items.includes(i)) this.start('f', m.x, m.z, () => { if (!S.items.includes(i)) return; removeItem(i); World.fx.burst(m.x, .5, m.z, ['#fff', '#ffd95a'], 18, { up: 2 }); const L = own().loot ||= {}; L[i.k] = (L[i.k] || 0) + 1; me.hop = 1; this.record({ a: 'f', x: i.x, z: i.z, q: i.k, r: i.a }, 'You made off with it! Place it for free from Furnish, under Stolen.'); }); }); $('#askA').focus();
  },
  record(r, msg) { const o = own(), T = this.tally('swag', this.mark(visit)); T[r.a] = (T[r.a] || 0) + 1; o.took = [...(o.took || []), { i: Math.random().toString(36).slice(2, 12), v: visit.by || '', p: visit.off ? '' : visit.peer, t: Date.now(), ...r }].slice(-30); Sound.play('done'); toast(msg); hud(); save(); this.tell(); this.writeTook(); Police.noticed(r.a); },
  /* the owner caught you: hand it all over and get off their planet */
  caught(name, ids) {
    const o = own(), L = (o.took || []).filter(r => ids.includes(r.i)); if (!L.length) return; this.work = null; for (const r of L) { if (r.a === 'c' && o.basket[r.q] && --o.basket[r.q] <= 0) delete o.basket[r.q]; if (r.a === 'f' && o.loot?.[r.q] && --o.loot[r.q] <= 0) delete o.loot[r.q]; if (r.a === 'm') { o.coins = Math.max(0, o.coins - r.q); if (visit) S.coins = o.coins; } }
    o.took = o.took.filter(r => !ids.includes(r.i)); hud(); save(); this.tell(); this.writeTook(); Sound.play('no'); toast(name + ' caught you! You had to give everything back.'); if (visit && !visit.npc) { $('#ask').hidden = true; me.hop = 1; Police.stop(); this.flee = 1.4; }
  },

  /* ---------- being robbed ---------- */
  mineToo: r => !!r.v && r.v === Heist.uid || !!r.p && r.p === Net.me,
  /* one announcement from another player. Anything untrue, repeated or over the daily limit is ignored */
  suffer(raw, who, name, peer) {
    const r = this.valid(raw), o = own(), n = Date.now(); if (!r || !this.mineToo(r) || r.t <= (o.born || 0) || r.t > n + 6e5 || n - r.t > 30 * 864e5) return; const id = String(who).slice(0, 40) + '/' + r.i; if ((o.hit ||= []).includes(id)) return; o.hit.push(id); if (o.hit.length > 200) o.hit.shift();
    const T = this.tally('lost'); if ((T[r.a] || 0) >= LOSS[r.a]) return save(); let undo = null, w = this.words(r), c = 1; const seen = S === o;
    if (r.a === 'c') { if (seen) growPlots(n); const p = o.plots.find(p => p.x === r.x && p.z === r.z && p.c === r.q); if (p && (stageOf(p) === 3 || !seen)) { const g = p.g; p.c = null; p.g = 0; undo = () => { if (!p.c && own().plots.includes(p)) { p.c = r.q; p.g = g; } }; } }
    if (r.a === 'f') { const i = o.items.find(i => i.k === r.q && i.a === r.r && i.x === r.x && i.z === r.z && i.ok); if (i && !(place?.moving === i)) { if (seen) { if (sel === i) select(null); removeItem(i); } else o.items = o.items.filter(q => q !== i); undo = () => { const q = own(); if (S === q && canPlace(i.k, i.a, i.x, i.z, i.r)) { S.items.push(i); reindex(); show(i); } else (q.loot ||= {})[i.k] = (q.loot[i.k] || 0) + 1; }; } }
    if (r.a === 'm') { c = Math.min(r.q, tillOf(o)); if (c > 0) { o.coins -= c; if (!seen) S.coins = o.coins; undo = () => { own().coins += c; if (S !== own()) S.coins = own().coins; }; } }
    if (!undo) return save(); T[r.a] = (T[r.a] || 0) + 1; name = cleanName(name) || 'Somebody'; hud(); drawer();
    if (peer && n - r.t < 25000) { const L = this.live.get(peer) || []; L.push({ i: r.i, undo }); this.live.set(peer, L); Sound.play('no'); toast(name + ' just stole ' + (r.a === 'm' ? c + ' coins from your till!' : 'your ' + w + '!') + (visit || inSpace || World.area === 'village' ? '' : ' Get close to catch them.')); } else (o.news ||= []).push({ n: name, w, c });
    save(); Net.publish(); this.docT = Math.min(this.docT, performance.now() - 26000);
  },
  /* Pip tells you what went missing while you were out */
  report() {
    const L = own().news; if (!L?.length || visit || inSpace || busy || talk.on || !S.met || place || World.area === 'village' || Library.up() || !$('#ask').hidden) return; const by = {}; for (const q of L) { const e = (by[q.n] ||= {}); e[q.w] = (e[q.w] || 0) + q.c; }
    const say = ([n, e]) => { const w = Object.entries(e).map(([k, c]) => k === 'coins' ? c + ' coins' : c > 1 ? k + ' × ' + c : k); return n + ' took: ' + w.join(', ') + '.'; }, A = Object.entries(by); own().news = []; save(); speak(['Bad news, I’m afraid. We had thieves while you were out.', ...A.slice(0, 3).map(say), ...(A.length > 3 ? ['And a few others had a go, too.'] : []), 'If you see one on our planet, get right up close and catch them. They have to give it all back.']);
  },
  /* a thief within reach on your own planet */
  suspect() { if (visit || World.area === 'village') return null; const m = me.g.position; for (const [k, a] of Net.avs) if (this.live.get(k)?.length && a.a === World.area && Math.hypot(a.P.g.position.x - m.x, a.P.g.position.z - m.z) < 2) return { t: 'Catch ' + (Net.friends.get(k)?.name || 'the thief') + '!', go: () => this.nab(k) }; return null; },
  nab(k) { const L = this.live.get(k); if (!L?.length) return; this.live.delete(k); for (const q of L) q.undo(); const a = Net.avs.get(k); if (a) { faceTo(me, a.P.g.position.x, a.P.g.position.z); a.P.hop = 1; } this.g = { p: k, i: L.map(q => q.i).slice(-20) }; act(me, 'wave'); setTimeout(() => me.act === 'wave' && act(me, null), 900); Sound.play('done'); toast('Caught! You got everything back from ' + (Net.friends.get(k)?.name || 'the thief') + '.'); hud(); save(); this.tell(); Net.publish(); },

  /* ---------- carrying the news ---------- */
  async join(r) { try { this.room = await r.join('heist'); this.sent = ''; this.tell(); this.room.onPeers(c => this.hear(c.peers), () => { this.room = null; }); } catch { this.room = null; } },
  tell() { if (!this.room) return; const m = { t: (own().took || []).filter(r => Date.now() - r.t < 7 * 864e5).slice(-12), g: this.g || null, b: this.back || null }, j = JSON.stringify(m); if (j === this.sent) return; this.sent = j; this.room.presence(m).catch(() => { this.sent = ''; }); },
  hear(peers) {
    if (!Store.settled) { this.again = 1; return; }
    for (const p of peers) { if (p.isMe || p.kind !== 'viewer') continue; const q = p.presence || {}, name = Net.friends.get(p.peer)?.name;
      if (Array.isArray(q.t)) for (const r of q.t.slice(0, 12)) if (r && (r.p === Net.me && Net.me || r.v === this.uid && this.uid)) { if (!name) { this.again = 1; continue; } this.suffer(r, p.by || p.peer, name, p.peer); }
      if (Array.isArray(q.b) && this.live.has(p.peer)) { const L = this.live.get(p.peer), R1 = L.filter(e => q.b.includes(e.i)); if (R1.length) { this.live.set(p.peer, L.filter(e => !R1.includes(e))); for (const e of R1) e.undo(); hud(); save(); Net.publish(); Sound.play('done'); toast('The police caught ' + (name || 'the thief') + '! Your things are back.'); } }
      const g = q.g; if (g && g.p === Net.me && Array.isArray(g.i)) { const ids = g.i.filter(i => typeof i === 'string' && (own().took || []).some(r => r.i === i && (r.v && r.v === p.by || r.p === p.peer))); if (ids.length) this.caught(name || 'The owner', ids); } }
    for (const k of this.live.keys()) if (!peers.some(p => p.peer === k)) this.live.delete(k);
  },
  /* the shared shelf in the database: my planet as I left it, and what I took */
  online(db, id) {
    this.db = db; this.uid = id; const fail = () => { };
    try { db.collection('planets').orderBy('t', 'desc').limit(24).onSnapshot(s => { this.away = new Map(s.docs.filter(d => d.id !== id).map(d => [d.id, d.data()])); this.merge(); }, fail); db.collection('thefts').orderBy('t', 'desc').limit(60).onSnapshot(s => { this.docs = s.docs.filter(d => d.id !== id).map(d => [d.id, d.data()]); this.read(); }, fail); } catch { }
    if (this.room) this.hear(this.room.peers());
  },
  read() { if (!Store.valid(own())) return; for (const [id, d] of this.docs || []) if (Array.isArray(d?.l)) for (const r of d.l.slice(-30)) this.suffer(r, id, d.n, null); },
  /* planets whose owners are away join the list, unless that person is here now */
  merge() {
    const F = Net.friends, here = new Set([...F.values()].filter(f => !f.off).map(f => f.by)); let n = 0, ch = false; const keep = new Set();
    for (const [id, d] of this.away) { if (here.has(id) || n >= 12 || typeof d?.p !== 'string') continue; n++; const k = 'away-' + hue(id).toString(36), f = F.get(k), t = +d.t || 0, x = { off: true, by: id, peer: k, name: cleanName(d.n) || 'A traveller', code: d.p, look: d.l, t, j: clamp(Math.floor(+d.j || 0), 0, 60) }; keep.add(k); if (!f) { F.set(k, x); ch = true; } else if (f.t !== t) { const moved = f.code !== x.code; Object.assign(f, x); ch = true; if (moved) { Space.dropFriend(k); if (visit?.peer === k) refreshVisit(f); } } }
    for (const [k, f] of F) if (f.off && !keep.has(k)) { F.delete(k); ch = true; } if (ch) { Net.syncSky(); nearbyList(); }
  },
  async writeTook() { if (!this.db || this.noWrite) return; if (this.busyT) { this.moreT = true; return; } this.busyT = true; try { await this.db.doc('thefts/' + this.uid).set(JSON.parse(JSON.stringify({ n: cleanName(own().name), t: Date.now(), l: (own().took || []).slice(-30) }))); } catch { this.noWrite = (this.fails = (this.fails || 0) + 1) > 3; } this.busyT = false; if (this.moreT) { this.moreT = false; this.writeTook(); } },
  async writePlanet() { const s = own(), now = performance.now(); if (!this.db || this.noWrite || this.writing || !s.met || !started || now - this.docT < 30000) return; const m = { n: cleanName(s.name), p: Planet.encode(s), l: LookCode.encode(s), j: tillOf(s) }, k = JSON.stringify(m); if (k === this.sentDoc) return; this.writing = true; this.docT = now; try { await this.db.doc('planets/' + this.uid).set({ ...m, t: Date.now() }); this.sentDoc = k; } catch { this.noWrite = (this.fails = (this.fails || 0) + 1) > 3; } this.writing = false; },
  tick(dt) {
    this.t += dt; if (this.t > 1) { this.t = 0; this.writePlanet(); this.report(); if (this.again && this.room) { this.again = 0; this.hear(this.room.peers()); } }
    if (this.flee > 0 && (this.flee -= dt) <= 0) leavePlanet(); const w = this.work; if (!w) return; if (w.at.peer !== visit?.peer || w.area !== World.area || me.speed > 0 || busy) { this.work = null; if (me.act === 'water') act(me, null); return; } w.el += dt; if (w.el > .9) { this.work = null; act(me, null); w.go(); }
  },
};
