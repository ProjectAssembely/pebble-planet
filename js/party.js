/* Quests with a friend. The king's guest list: one player calls, the other answers, and both fly to the same land.
   The caller's page is the host: it runs the job and shares its state, while the friend's page sends what they do. If the host leaves, the friend's page takes over.
   Everything that arrives here was written by another player's page, so it is checked before use. */
const Party = {
  room: null, call: null, calls: [], seen: new Set(), ready: null, on: false, host: false, key: '', mate: '', e: [], en: 0, got: new Map(), beat: '', beatT: 0, last: 0, slow: 0,
  async join(r) { try { const q = this.room = await r.join('quests'); q.onPeers(c => this.hear(c.peers), () => { this.room = null; }); } catch { this.room = null; } },
  friends() { return this.room ? Net.list().filter(f => !f.off).slice(0, 4) : []; },
  tell(p) { this.room?.presence(p).catch(() => { }); },
  /* ---------- asking ---------- */
  invite(f, land, d) {
    const i = Array.from(crypto.getRandomValues(new Uint8Array(8)), b => (b % 36).toString(36)).join(''); this.call = { i, to: f.peer, land, d, name: f.name, t: 45 }; this.tell({ c: { i, to: f.peer, l: land, d } });
    ask('Waiting for ' + f.name + ' to answer…', 'Go by myself', () => { this.hang(); this.ready = { land }; }, 'Never mind', () => this.hang());
  },
  hang() { this.call = null; this.tell({ c: null }); },
  hear(peers) {
    Trade.hear(peers);
    const now = new Set(); for (const p of peers) {
      if (p.sameTab || p.kind !== 'viewer') continue; const c = p.presence?.c, a = p.presence?.a, w = this.call;
      if (c && c.to === Net.me && typeof c.i === 'string' && /^[a-z0-9]{8}$/.test(c.i) && typeof c.l === 'string' && Object.hasOwn(LANDS, c.l) && Number.isInteger(c.d) && c.d > 0 && c.d < 13) { now.add(c.i); if (!this.seen.has(c.i)) { this.seen.add(c.i); if (this.calls.length < 3) this.calls.push({ i: c.i, peer: p.peer, land: c.l, d: c.d, t: 40 }); } }
      if (w && p.peer === w.to && a && a.i === w.i) { $('#ask').hidden = true; this.call = null; setTimeout(() => this.call || this.tell({ c: null }), 3000); if (a.y === 1) this.ready = { land: w.land, d: w.d, i: w.i, host: true, mate: w.name }; else this.sorry(w, w.name + ' can’t come just now.'); }
    }
    for (const c of this.calls) if (!now.has(c.i)) { c.t = 0; if (c.shown) { $('#ask').hidden = true; toast('The invitation was called off.'); } }
  },
  sorry(w, t) { if (visit?.npc === 'king' && !busy && !talk.on) return Quest.say([t + ' Will you go by yourself?'], [{ t: 'Yes, by myself', go: () => { closeTalk(); this.ready = { land: w.land }; } }, { t: 'Not today', go: closeTalk }]); toast(t); },
  answer(c, y) { c.t = 0; this.tell({ a: { i: c.i, y } }); },
  free: () => S.met && !busy && !Ride.on && !Ember.fly && !Bowl.on && !Deeds.on && !talk.on && !place && !(inSpace && Space.dive) && !Police.on && !Fishing.on && !Heist.work && !(me.holdT > 0) && World.area !== 'quest' && !Library.up() && ['#ask', '#wardrobe', '#petShop', '#trade', '#market', '#move', '#fishlog'].every(q => $(q).hidden),
  tick(dt) {
    const w = this.call; if (w && (w.t -= dt) < 0) { this.hang(); $('#ask').hidden = true; this.sorry(w, w.name + ' didn’t answer.'); }
    this.calls = this.calls.filter(c => { if ((c.t -= dt) > 0) return true; if (c.shown && !$('#ask').hidden && c.t > -1) $('#ask').hidden = true; return false; }); const c = this.calls[0];
    if (c && !c.shown) { if (World.area === 'quest' && !inSpace || w) this.answer(c, 0); else if (this.free()) { c.shown = true; const n = Net.friends.get(c.peer)?.name || 'A traveller'; Sound.play('pick'); ask(n + ' wants you to come along on a quest to ' + LANDS[c.land].n + ' (level ' + c.d + '). Will you go?', 'Let’s go!', () => { this.answer(c, 1); this.ready = { land: c.land, d: c.d, i: c.i, host: false, mate: n }; }, 'Not now', () => this.answer(c, 0)); } }
    if (this.ready && !busy && !talk.on) { const r = this.ready; this.ready = null; Quest.go(r.land, r.i ? r : null); }
  },
  /* ---------- on the quest ---------- */
  begin(p) { this.on = !!p; this.key = p?.i || ''; this.host = !p || p.host; this.mate = p?.mate || ''; this.e = []; this.en = 0; this.got.clear(); this.beat = ''; this.beatT = -10; this.last = 0; this.slow = 0; this.met = false; },
  end() { this.begin(null); },
  /* am I the one whose page decides? Always so when alone */
  get lead() { return !this.on || this.host; },
  spot() { return this.key ? 'quest-' + this.key : 'quest-solo-' + Net.me; },
  /* everybody on this quest: yourself first */
  all() { const L = [{ id: 'me', p: me.g.position }]; if (this.on) for (const [k, a] of Net.avs) if (a.a === 'quest') L.push({ id: k, p: a.P.g.position }); return L; },
  /* what the friend's page asks the host to do */
  send(...a) { this.en++; this.e = [...this.e, [this.en, ...a]].slice(-5); },
  out() { if (!this.on || World.area !== 'quest') return {}; return this.host ? { k: { h: 1, b: Math.floor(performance.now() / 1000) % 1e6, n: Quest.n, z: Quest.done ? 1 : 0, s: Quest.L.pack() }, e: null } : { k: null, e: this.e }; },
  read(peers) {
    if (!this.on || World.area !== 'quest') return; const O = peers.filter(p => !p.sameTab && p.kind === 'viewer'), H = O.find(p => p.presence?.k?.h === 1); if (O.length) this.met = true;
    if (H && this.host) { const mineId = peers.find(p => p.sameTab)?.peer || ''; if (this.slow > 0 || !(H.presence.k.b === this.beat) && this.beat && String(mineId) < String(H.peer)) this.host = false; this.beat = H.presence.k.b; }
    if (H && !this.host) { const k = H.presence.k; if (k.b !== this.beat) { this.beat = k.b; this.beatT = 0; } if (k.s && typeof k.s === 'object') { try { Quest.L.unpack(k.s); } catch { } } const n = clamp(Math.floor(+k.n || 0), 0, Quest.goal), was = Quest.n; Quest.n = n; if (k.z === 1 && !Quest.done) Quest.finish(''); else if (!Quest.done && n > was) Quest.cheer(Quest.L.yay || 'Well done, both of you!'); else if (n < was && !Quest.done) { Sound.play('no'); toast(Quest.L.nay || 'Oh no!'); } }
    if (this.host) for (const p of O) { const e = p.presence?.e; if (!Array.isArray(e)) continue; let n = this.got.get(p.peer) || 0; for (const a of e.slice(-5)) if (Array.isArray(a) && Number.isInteger(a[0]) && a[0] > n) { n = a[0]; if (!Quest.done && a.slice(1).every(v => typeof v === 'string' && v.length < 3 || Number.isFinite(v))) Quest.L.does?.(a[1], a[2], a[3]); } this.got.set(p.peer, n); }
  },
  watch(dt) {
    if (!this.on) return; const t = performance.now(); if (this.last && t - this.last > 5000) this.slow = 4; this.last = t; this.slow -= dt;
    if (!this.host && (this.beatT += dt) > 8) { this.host = true; this.beat = ''; if (!Quest.done) toast((this.mate || 'Your friend') + ' is gone. You can finish the quest by yourself.'); }
  },
};
