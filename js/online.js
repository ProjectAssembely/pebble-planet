/* Online play for the copy of the game that lives on its own website. The game asks window.claude for a "room"; here that
   room is built from PeerJS: one player's browser relays for everyone, and if it leaves another one takes over.
   There is no server and no account, so each browser keeps its own save. */
if (!window.claude) (() => {
  const club = (new URLSearchParams(location.search).get('room') || 'main').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 20) || 'main', HOSTS = [0, 1, 2].map(i => 'pebble-planet-v1-' + club + '-' + i), OPT = window.PEER_OPTS || {};
  const rand = n => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => (b % 36).toString(36)).join(''), me = rand(14); let uid; try { uid = localStorage.getItem('pebble-uid') || ''; if (!/^[a-z0-9]{20}$/.test(uid)) localStorage.setItem('pebble-uid', uid = rand(20)); } catch { uid = rand(20); }
  const rooms = new Map(); let link = null, host = null, up = false, tries = 0, busy = false, beat = 0; const conns = new Set(), stuck = [];

  /* ---------- the relay: the state of every room, sent on to whoever is in it ---------- */
  function relay(peer) {
    const seats = new Map(), dirty = new Map(), H = { peer, last: Date.now() }; let n = 0;
    const mark = (r, p) => { if (!dirty.has(r)) dirty.set(r, new Set()); dirty.get(r).add(p); };
    H.join = send => { const seat = { send, id: '', by: '', rooms: new Map(), n: 0 }; return {
      take(m) {
        if (!m || typeof m !== 'object') return; if (m.k === 'hi') { if (seat.id || !/^[a-z0-9]{14}$/.test(m.me) || !/^[a-z0-9]{20}$/.test(m.by) || seats.has(m.me) || seats.size >= 40) return; seat.id = m.me; seat.by = m.by; seats.set(seat.id, seat); return send({ k: 'ok' }); }
        if (!seat.id || typeof m.r !== 'string' || !/^[a-z0-9_.-]{0,48}$/.test(m.r) || ++seat.n > 200) return;
        if (m.k === 'out') { seat.rooms.delete(m.r); mark(m.r, seat.id); } if (m.k === 'set' && m.d && typeof m.d === 'object' && JSON.stringify(m.d).length < 6000) { const fresh = !seat.rooms.has(m.r); if (fresh && seat.rooms.size > 6) return; seat.rooms.set(m.r, m.d); mark(m.r, seat.id); if (fresh) send({ k: 'all', r: m.r, l: [...seats.values()].filter(s => s.rooms.has(m.r)).map(s => [s.id, s.by, s.rooms.get(m.r)]) }); }
      },
      gone() { if (!seat.id || seats.get(seat.id) !== seat) return; seats.delete(seat.id); for (const r of seat.rooms.keys()) mark(r, seat.id); seat.id = ''; } }; };
    H.timer = setInterval(() => { const t = Date.now(); if (t - H.last > 6000) return drop(); H.last = t; for (const [r, ps] of dirty) { const l = [...ps].map(p => { const s = seats.get(p); return [p, s?.by || '', s?.rooms.get(r) || null]; }); for (const s of seats.values()) if (s.rooms.has(r)) s.send({ k: 'up', r, l }); } dirty.clear(); if (++n % 10 === 0) for (const s of seats.values()) { s.n = 0; s.send({ k: 'beat' }); } }, 90);
    peer.on('connection', c => { if (conns.size >= 40) return c.close(); conns.add(c); const s = H.join(m => { try { c.open && c.send(m); } catch { } }); c.on('data', m => s.take(m)); const off = () => { conns.delete(c); s.gone(); }; c.on('close', off); c.on('error', off); });
    H.stop = () => { clearInterval(H.timer); try { peer.destroy(); } catch { } conns.clear(); }; return H;
  }

  /* ---------- this player's side ---------- */
  const snap = R => Object.freeze([...R.seen].map(([p, [by, d]]) => ({ peer: p, by, isMe: p === me || by === uid, sameTab: p === me, kind: 'viewer', guest: false, presence: d })).sort((a, b) => b.sameTab - a.sameTab));
  const tell = R => { R.now = snap(R); for (const f of R.subs) f({ peers: R.now }); };
  function hear(m) {
    beat = Date.now(); if (!m || m.k === 'beat') return; if (m.k === 'ok') { up = true; tries = 0; for (const R of rooms.values()) if (R.in) link.send({ k: 'set', r: R.name, d: R.mine }); for (const f of watch) f(true); return; }
    const R = rooms.get(m.r); if (!R || !Array.isArray(m.l)) return; if (m.k === 'all') R.seen.clear(); for (const e of m.l) { if (!Array.isArray(e) || !/^[a-z0-9]{14}$/.test(e[0])) continue; if (e[2] && typeof e[2] === 'object') R.seen.set(e[0], [String(e[1]).slice(0, 20), e[2]]); else R.seen.delete(e[0]); } if (R.in) R.seen.set(me, [uid, R.mine]); tell(R); cache(m.r);
  }
  const watch = new Set();
  function room(name) {
    let R = rooms.get(name); if (R) return R.api; R = { name, mine: {}, in: true, seen: new Map([[me, [uid, {}]]]), subs: new Set(), now: [] }; R.now = snap(R); rooms.set(name, R); let q = 0;
    const push = () => { if (q) return; q = 1; setTimeout(() => { q = 0; if (R.in && up) link?.send({ k: 'set', r: name, d: R.mine }); }, 40); }; push();
    return R.api = { name, peers: () => R.now, connected: () => up, onPeers(f) { R.subs.add(f); queueMicrotask(() => f({ peers: R.now })); return () => R.subs.delete(f); }, onConnection(f) { watch.add(f); queueMicrotask(() => f(up)); return () => watch.delete(f); },
      async presence(p) { const d = { ...R.mine }; for (const k in p) if (p[k] === null) delete d[k]; else d[k] = p[k]; if (JSON.stringify(d).length > 5000) throw Error('too large'); R.mine = d; R.seen.set(me, [uid, d]); push(); }, join: async n => room(n), async leave() { R.in = false; rooms.delete(name); R.subs.clear(); if (up) link?.send({ k: 'out', r: name }); } };
  }
  function drop() { const was = up; up = false; const l = link, h = host; link = host = null; l?.close(); h?.stop(); if (was) { for (const R of rooms.values()) { R.seen = new Map([[me, [uid, R.mine]]]); tell(R); } for (const f of watch) f(false); } if (!document.hidden) setTimeout(connect, 300 + Math.random() * 1500 + Math.min(tries++, 6) * 1500); }
  const open = (id, ms) => new Promise(ok => { const p = new Peer(id || undefined, OPT), t = setTimeout(() => { p.destroy(); ok(null); }, ms); p.on('open', () => { clearTimeout(t); ok(p); }); p.on('error', e => { if (e.type === 'peer-unavailable') return; clearTimeout(t); p.destroy(); ok(e.type === 'unavailable-id' ? 'taken' : null); }); });
  /* look for a relay that answers, and only become one if nobody does */
  async function connect() {
    if (busy || up || document.hidden) return; busy = true;
    try {
      const p = await open(null, 9000); if (!p?.connect) return void setTimeout(connect, 5000 + Math.min(tries++, 8) * 4000);
      const found = await new Promise(ok => { let done = false, left = 3; const live = [], end = () => { if (done) return; done = true; live.sort((a, b) => a.i - b.i); for (const c of live.slice(1)) c.c.close(); ok(live[0]?.c || null); }; p.on('error', e => { if (e.type === 'peer-unavailable' && --left <= 0) end(); }); HOSTS.forEach((h, i) => { const c = p.connect(h, { reliable: true, serialization: 'json' }); c.on('open', () => { live.push({ i, c }); if (!i) end(); else setTimeout(end, 700); }); }); setTimeout(end, 5500); });
      if (found) { let shut = false; link = { send: m => { try { found.open && found.send(m); } catch { } }, close: () => { shut = true; p.destroy(); } }; const off = () => { if (!shut) { shut = true; p.destroy(); drop(); } }; found.on('data', m => !shut && hear(m)); found.on('close', off); found.on('error', off); beat = Date.now(); stuck.length = 0; link.send({ k: 'hi', me, by: uid }); return; }
      p.destroy();
      /* somebody else became the relay a moment ago: join them. Only skip a name that stays taken and never answers */
      for (const [i, h] of HOSTS.entries()) { const q = await open(h, 7000); if (q === 'taken' && (stuck[i] = (stuck[i] || 0) + 1) < 4) return void setTimeout(connect, 500 + Math.random() * 1200); if (!q?.connect) continue; stuck.length = 0; host = relay(q); host.i = i; q.on('disconnected', () => { try { q.reconnect(); } catch { } }); const s = host.join(m => setTimeout(() => hear(m), 0)); link = { send: m => s.take(JSON.parse(JSON.stringify(m))), close() { s.gone(); } }; beat = Date.now(); link.send({ k: 'hi', me, by: uid }); return; }
      setTimeout(connect, 4000 + Math.random() * 4000);
    } finally { busy = false; }
  }
  /* two relays can still start apart, for example after a lost connection: the later one looks for an earlier one and folds into it */
  setInterval(() => { const H = host; if (!H || !H.i || !up) return; for (const h of HOSTS.slice(0, H.i)) { let c; try { c = H.peer.connect(h, { reliable: true, serialization: 'json' }); } catch { continue; } if (!c) continue; c.on('open', () => { c.close(); if (host === H) drop(); }); setTimeout(() => { if (!c.open) c.close(); }, 6000); } }, 15000);
  setInterval(() => { if (link && Date.now() - beat > 9000) drop(); }, 2000);
  /* a page in the background is put to sleep, so it hands over instead of leaving everyone hanging */
  document.addEventListener('visibilitychange', () => { if (document.hidden) { if (host || link) drop(); } else setTimeout(connect, 200); }); addEventListener('pagehide', () => { host?.stop(); link?.close(); }); addEventListener('online', connect);

  /* ---------- planets you have met stay in your sky as "away" ---------- */
  let met = {}, saveT = 0; try { met = JSON.parse(localStorage.getItem('pebble-met')) || {}; } catch { }
  function cache(r) { if (r !== '') return; for (const [p, [by, d]] of rooms.get('').seen) if (by !== uid && typeof d.p === 'string' && d.n) met[by] = { n: String(d.n).slice(0, 18), p: d.p.slice(0, 4000), l: String(d.l || '').slice(0, 4), j: +d.j || 0, t: Date.now() }; const L = Object.entries(met).sort((a, b) => b[1].t - a[1].t).slice(0, 12); met = Object.fromEntries(L); if (Date.now() - saveT > 5000) { saveT = Date.now(); try { localStorage.setItem('pebble-met', JSON.stringify(met)); } catch { } } Heist.away = new Map(L); }
  window.claude = { use: async k => { if (k !== 'room') return null; if (!window.Peer) return null; Heist.uid = uid; Heist.away = new Map(Object.entries(met)); setTimeout(() => Heist.merge(), 0); connect(); return room(''); } };
  window.PebbleOnline = { state: () => ({ up, host: !!host, me, uid, rooms: [...rooms.keys()] }) };
})();
