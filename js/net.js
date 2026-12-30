/* Playing together. Everyone with the page open shares a lobby; each player's planet travels there as a short code.
   Each planet also has its own room, where the people standing on it share their positions.
   Everything that arrives here was written by another player's page, so it is checked before use. */
const Planet = {
  B: '0123456789abcdefghijklmnopqrstuvwxyz', H: ['wall', 'roofC', 'door', 'trim', 'paper', 'floor'], O: { roof: ['gable', 'dome', 'cone'], siding: ['smooth', 'planks', 'logs'], paperP: Object.keys(PATTERNS), floorP: Object.keys(PATTERNS) },
  /* six characters per item: kind (2), x, z, rotation, colour. Short enough that several hundred items fit */
  encode(s) {
    const B = this.B, K = Object.keys(ITEMS), C = Object.keys(CROPS), it = a => s.items.filter(i => i.a === a).sort((a, b) => (layerOf(a.k) === 'rug') - (layerOf(b.k) === 'rug')).map(i => K.indexOf(i.k).toString(36).padStart(2, '0') + B[i.x + 20] + B[i.z + 20] + i.r + (i.c === ITEMS[i.k].c ? 'z' : B[Math.max(0, SWATCH.indexOf(i.c))]));
    const head = this.H.map(h => s.house[h].slice(1, 7)).join('') + Object.entries(this.O).map(([k, l]) => l.indexOf(s.house[k])).join(''), pl = s.plots.map(p => B[p.x + 20] + B[p.z + 20] + (p.c ? C.indexOf(p.c) : 'z') + (p.c ? stageOf(p) : 0) + (p.w > 0 ? 1 : 0));
    const take = (l, n) => l.slice(0, n).join(''); return [head, take(it('room'), 80), take(it('yard'), 380), take(pl, 150)].join('.');
  },
  decode(str) {
    const s = FRESH(), B = this.B, K = Object.keys(ITEMS), C = Object.keys(CROPS), [head = '', room = '', yard = '', pl = ''] = String(str).slice(0, 4000).split('.'); s.items = []; s.plots = []; s.met = true; let id = 1; const seen = new Set();
    this.H.forEach((h, i) => { const c = head.slice(i * 6, i * 6 + 6); if (/^[0-9a-f]{6}$/.test(c)) s.house[h] = '#' + c; }); Object.entries(this.O).forEach(([k, l], i) => { s.house[k] = l[head[36 + i]] || s.house[k]; });
    for (const [a, code] of [['room', room], ['yard', yard]]) for (let i = 0; i + 6 <= code.length; i += 6) { const k = K[parseInt(code.slice(i, i + 2), 36)], x = B.indexOf(code[i + 2]) - 20, z = B.indexOf(code[i + 3]) - 20, r = +code[i + 4], c = SWATCH[B.indexOf(code[i + 5])]; if (!k || !(r >= 0 && r < 4) || Math.abs(x) > 17 || Math.abs(z) > 17 || (ITEMS[k].layer === 'wall') && a !== 'room') continue; s.items.push({ id: id++, k, a, x, z, r, c: c || ITEMS[k].c, ok: 1 }); }
    for (let i = 0; i + 5 <= pl.length; i += 5) { const x = B.indexOf(pl[i]) - 20, z = B.indexOf(pl[i + 1]) - 20, c = C[B.indexOf(pl[i + 2])] || null, g = [.05, .4, .8, 1][pl[i + 3]] || 0; if (Math.abs(x) > 17 || Math.abs(z) > 17 || seen.has(x + ',' + z)) continue; seen.add(x + ',' + z); s.plots.push({ x, z, c, g: c ? g * CROPS[c].sec : 0, w: pl[i + 4] === '1' ? 1e5 : 0 }); }
    s.nid = id; return s;
  },
};
const cleanName = n => String(n ?? '').replace(/[^\p{L}\p{N}\p{P}\p{Zs}\p{S}]/gu, '').trim().slice(0, 18);
const hue = p => { let h = 7; for (const c of String(p)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };

const Net = {
  room: null, state: 'wait', me: null, friends: new Map(), avs: new Map(), cur: null, token: 0, sent: '', sentN: '', t: 0, pt: 0, since: 0,
  async connect() {
    try {
      const r = await window.claude?.use?.('room'); if (!r) { this.state = 'solo'; return nearbyList(); }
      this.room = r; this.since = performance.now(); Heist.join(r); Party.join(r); r.onPeers(c => this.lobby(c.peers), () => { this.state = 'solo'; this.room = null; this.friends.clear(); this.syncSky(); nearbyList(); });
      r.onConnection?.(on => { this.state = on ? 'on' : 'wait'; nearbyList(); });
    } catch { this.state = 'solo'; nearbyList(); }
  },
  lobby(peers) {
    const mineP = peers.find(p => p.sameTab)?.peer; if (mineP && !this.me) { this.me = mineP; this.state = 'on'; this.publish(true); if (!inSpace) this.enter(spot()); }
    const now = new Set(); let changed = false;
    for (const p of peers) {
      const q = p.presence || {}; if (p.sameTab || p.kind !== 'viewer' || typeof q.p !== 'string') continue; now.add(p.peer); let f = this.friends.get(p.peer); const name = cleanName(q.n) || 'A traveller';
      if (f && f.look !== q.l) { f.look = q.l; this.dropAv(p.peer); if (this.cur) this.here(this.cur.peers()); }
      if (!f) { f = { look: q.l, peer: p.peer, by: p.by || null, name, code: q.p, own: p.isMe, t: Date.now(), j: 0 }; this.friends.set(p.peer, f); changed = true; if (performance.now() - this.since > 4000 && !inSpace) toast(f.own ? 'Your other screen just joined.' : name + ' is out in space now. Fly up to visit!'); }
      else if (f.name !== name || f.code !== q.p) { const moved = f.code !== q.p; f.name = name; f.code = q.p; if (moved) f.t = Date.now(); changed = true; if (moved) { Space.dropFriend(f.peer); if (visit?.peer === f.peer) refreshVisit(f); } }
    }
    for (const p of peers) { const f = this.friends.get(p.peer); if (f && !f.off) f.j = clamp(Math.floor(+p.presence?.j || 0), 0, 60); }
    for (const [k, f] of this.friends) if (!f.off && !now.has(k)) { this.friends.delete(k); changed = true; if (visit?.peer === k) toast(f.name + ' has gone offline. You can stay as long as you like.'); }
    if (changed) { Heist.merge(); this.syncSky(); nearbyList(); }
  },
  /* people who are here now come first, then planets whose owners are away */
  list() { return [...this.friends.values()].sort((a, b) => !!a.off - !!b.off); },
  syncSky() { Space.setFriends(this.list().slice(0, 5)); },
  /* share my planet whenever it has changed */
  publish(force) { if (!this.room || !this.me) return; const s = own(), p = Planet.encode(s), n = cleanName(s.name), l = LookCode.encode(s), j = tillOf(s); if (!force && p === this.sent && n + l + j === this.sentN) return; this.sent = p; this.sentN = n + l + j; this.room.presence({ n, p, l, j }).catch(() => { this.sent = ''; }); },
  /* stand on a planet (its owner's peer label), or null when in space */
  async enter(peer) {
    const tk = ++this.token, old = this.cur; this.cur = null; this.at = peer; for (const k of [...this.avs.keys()]) this.dropAv(k); old?.leave?.().catch(() => { }); if (!peer || !this.room) return;
    try { const r = await this.room.join('p.' + String(peer).toLowerCase()); if (tk !== this.token) return r.leave(); this.cur = r; this.lastPos = ''; r.onPeers(c => tk === this.token && this.here(c.peers), () => { if (this.cur === r) { this.cur = null; for (const k of [...this.avs.keys()]) this.dropAv(k); } }); } catch { }
  },
  here(peers) {
    Party.read(peers);
    const now = new Set(), num = (v, m) => typeof v === 'number' && isFinite(v) ? clamp(v, -m, m) : null;
    for (const p of peers) {
      const q = p.presence || {}, x = num(q.x, 48), z = num(q.z, 48); if (p.sameTab || p.kind !== 'viewer' || x === null || z === null || this.avs.size > 12 && !this.avs.has(p.peer)) continue; now.add(p.peer); let a = this.avs.get(p.peer);
      if (!a) { const h = hue(p.peer), P = makePlayer(LookCode.decode(this.friends.get(p.peer)?.look) || { hair: ['#7a4a35', '#3b2f3a', '#e0a24a', '#b5533c', '#8d6bc4', '#4a8f8a'][h % 6], trim: ['#5bb8f0', '#2fb5a3', '#c58be8', '#ffb347', '#ff9ec4', '#5a78d6'][(h >> 3) % 6] }), e = document.createElement('div'); e.className = 'nametag'; document.body.append(e); a = { P, e, x, z }; this.avs.set(p.peer, a); P.g.position.set(x, 0, z); P.hop = 1; World.fx.burst(x, .4, z, ['#fff', '#ffd95a'], 14, { up: 3 }); if (!inSpace && !visit) toast(this.nameOf(p.peer) + (World.area === 'village' ? ' is in the village too!' : World.area === 'king' ? ' is at the castle too!' : World.area === 'quest' ? ' is on this quest too!' : PLANETS[World.area] ? ' is on ' + PLANETS[World.area].n + ' too!' : ' landed on your planet!')); }
      a.x = x; a.z = z; a.s = Math.floor(num(q.s, 9) || 0); a.r = q.r === 1 && q.a === 'dragon' ? clamp(num(q.y, 12) || 0, 0, 12) : null; a.rc = [0, 1, 2, 3].includes(q.rc) ? q.rc : -1; a.b = q.b === 1 && q.a !== 'room'; if (a.b && !a.boat) a.P.g.add(a.boat = Boat.other()); if (a.boat) a.boat.visible = a.b; a.f = num(q.f, 10) ?? 0; a.a = AREAS.includes(q.a) || typeof q.a === 'string' && q.a.startsWith('in-') && folk(q.a.slice(3)) ? q.a : 'yard'; const w = ['wave', 'hoe', 'water', 'lift', 'cast', 'fish', 'reel'].includes(q.w) ? q.w : null; if (w !== a.P.act) act(a.P, w, { hoe: 'hoe', water: 'can', cast: 'rod', fish: 'rod', reel: 'rod' }[w]);
    }
    for (const k of [...this.avs.keys()]) if (!now.has(k)) this.dropAv(k);
  },
  nameOf(peer) { const f = this.friends.get(peer); return f ? f.own ? f.name + ' (you)' : f.off ? f.name + ' (away)' : f.name : 'A traveller'; },
  dropAv(k) { const a = this.avs.get(k); if (!a) return; a.P.g.parent?.remove(a.P.g); a.P.g.traverse(o => o.geometry?.dispose()); a.e.remove(); this.avs.delete(k); },
  tick(dt) {
    this.pt += dt; if (this.pt > 2.5) { this.pt = 0; this.publish(); } if (inSpace) return;
    for (const [k, a] of this.avs) {
      const P = a.P, p = P.g.position, dx = a.x - p.x, dz = a.z - p.z, d = Math.hypot(dx, dz), vis = a.a === placeCode(), G = World[a.a] || World.room; P.g.visible = vis; if (P.g.parent !== G) { G.add(P.g); p.x = a.x; p.z = a.z; }
      if (d > 4) { p.x = a.x; p.z = a.z; P.speed = 0; } else if (d > .03) { const s = Math.min(d, Math.max(4.4, d * 6) * dt); p.x += dx / d * s; p.z += dz / d * s; P.speed = a.b ? 0 : d > .12 ? 4.4 : P.speed * .8; if (d > .12) P.face = Math.atan2(dx, dz); } else { P.speed = 0; P.face = a.f; }
      p.y = a.b ? -.47 + Math.sin(U.uT.value * 1.5) * .05 : G !== World.room ? groundY(p.x, p.z) : 0; if (a.r !== null) p.y = a.r + 1.3; animPerson(P, dt); Worlds.brewed(P, a.s, dt); Worlds.rider(a, vis, dt); const q = World.project(p.x, p.y + 1.75 * (P.big || 1), p.z); a.e.hidden = !vis || q.x < 0 || q.x > innerWidth || q.y < 0 || q.y > innerHeight; a.e.textContent = this.nameOf(k); a.e.style.transform = `translate(${q.x}px,${q.y}px) translate(-50%,-100%)`;
    }
    this.t += dt; if (this.cur && this.t > .1 && me.g.visible) { this.t = 0; const p = me.g.position, m = { x: +p.x.toFixed(2), z: +p.z.toFixed(2), f: +me.face.toFixed(2), a: placeCode(), w: me.act, ...(Boat.on ? { b: 1 } : { b: 0 }), s: Worlds.code(), ...(Ride.on ? { r: 1, y: +Ride.y.toFixed(1), rc: Ride.free ? Ember.w.c : -1 } : { r: 0 }), ...Party.out() }, j = JSON.stringify(m); if (j !== this.lastPos) { this.lastPos = j; this.cur.presence(m).catch(() => { }); } }
  },
};

/* where I am, for others: yard, room, village, or inside a villager's home */
const placeCode = () => visit?.npc ? 'in-' + visit.npc : World.area;
const spot = () => World.area === 'quest' ? Party.spot() : abroad() || (visit ? visit.peer : Net.me);

/* the panel in space that lists who is around */
function nearbyList() {
  const L = Net.list(), u = $('#nbList'); $('#nbHead').textContent = L.length ? L.length === 1 ? '1 planet nearby' : L.length + ' planets nearby' : 'Planets nearby'; $('#count').textContent = L.length; $('#count').hidden = !L.length;
  u.replaceChildren(...L.map(f => { const li = document.createElement('li'), b = document.createElement('b'), g = document.createElement('button'); b.textContent = Net.nameOf(f.peer); g.className = 'btn main'; g.textContent = 'Visit'; g.setAttribute('aria-label', 'Visit ' + f.name); g.onclick = () => flyTo(f.peer); li.append(b, g); return li; }));
  $('#nbNote').hidden = L.length > 0; $('#nbNote').textContent = Net.state === 'solo' ? 'You’re flying solo. Meeting other players needs ' + (window.PebbleOnline ? 'an internet connection.' : 'a signed-in visit from someone this page is shared with.') : Net.state === 'on' ? 'Nobody else is here yet. When a friend opens this page, their planet appears in your sky, and you can fly over and rob it.' : 'Looking for other planets…';
}
function flyTo(peer) { if (PLANETS[peer]) { if (inSpace && !busy) Space.startDive(PLANETS[peer].F); return; } if (peer === 'king') { if (inSpace && !busy) Space.startDive(King.F); return; } const f = Net.friends.get(peer); if (f && inSpace && !busy) Space.startDive(f); }
