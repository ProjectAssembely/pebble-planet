/* Carrying a planet between devices, or between this site and another copy of the game: the whole save as one text code. */
const Move = {
  async squeeze(b, how) { const s = new Blob([b]).stream().pipeThrough(how); return new Uint8Array(await new Response(s).arrayBuffer()); },
  async pack(s) { const z = await this.squeeze(new TextEncoder().encode(JSON.stringify(s)), new CompressionStream('deflate-raw')); let t = ''; for (const c of z) t += String.fromCharCode(c); return 'PEBBLE1.' + btoa(t); },
  /* a code can come from anywhere, so every field is checked and rebuilt before it becomes your planet */
  async unpack(t) {
    const m = String(t).replace(/\s+/g, '').match(/^PEBBLE1\.([A-Za-z0-9+/=]{20,200000})$/); if (!m) return null;
    try {
      const raw = Uint8Array.from(atob(m[1]), c => c.charCodeAt(0)), s = JSON.parse(new TextDecoder().decode(await this.squeeze(raw, new DecompressionStream('deflate-raw')))); if (!Store.valid(s)) return null;
      const f = FRESH(), hex = c => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c), int = (v, a, b) => Number.isInteger(v) && v >= a && v <= b, h = s.house, num = v => Math.max(0, Math.min(1e9, Math.floor(+v || 0))); s.house = { ...f.house }; for (const k of Planet.H) if (hex(h[k])) s.house[k] = h[k]; for (const [k, l] of Object.entries(Planet.O)) if (l.includes(h[k])) s.house[k] = h[k];
      s.items = s.items.filter(i => i && Object.hasOwn(ITEMS, i.k) && ['yard', 'room'].includes(i.a) && int(i.x, -20, 20) && int(i.z, -20, 20) && int(i.r, 0, 3)).slice(0, 700).map((i, n) => ({ id: n + 1, k: i.k, a: i.a, x: i.x, z: i.z, r: i.r, c: hex(i.c) ? i.c : ITEMS[i.k].c, ok: 1, ...(i.hot ? { hot: 1 } : {}) })); s.nid = s.items.length + 1;
      s.plots = s.plots.filter(p => p && int(p.x, -20, 20) && int(p.z, -20, 20)).slice(0, 300).map(p => ({ x: p.x, z: p.z, c: Object.hasOwn(CROPS, p.c) ? p.c : null, g: num(p.g), w: num(p.w) }));
      s.coins = num(s.coins); s.name = cleanName(s.name); s.look = s.look ? LookCode.decode(LookCode.encode(s)) || undefined : undefined; if (!s.look) delete s.look; if (!['flow', 'auto', 'dawn', 'day', 'dusk', 'night'].includes(s.tod)) s.tod = 'flow'; const k = s.sky || {}, one = (v, l) => l.includes(v) ? v : ''; s.sky = { season: one(k.season, ['spring', 'summer', 'autumn', 'winter']), weather: one(k.weather, ['clear', 'cloudy', 'rain', 'storm']) };
      s.basket = Object.fromEntries(Object.entries(s.basket || {}).filter(([q]) => Object.hasOwn(CROPS, q) || Object.hasOwn(FISH, q) || Object.hasOwn(GOODS, q)).map(([q, n]) => [q, num(n)])); s.log = Object.fromEntries(Object.entries(s.log || {}).filter(([q, v]) => Object.hasOwn(FISH, q) && Array.isArray(v)).map(([q, v]) => [q, [num(v[0]), num(v[1])]])); return Store.clean(s);
    } catch { return null; }
  },
  async open() { $('#mvCode').value = ''; $('#mvIn').value = ''; $('#move').hidden = false; $('#mvCode').value = await this.pack(own()).catch(() => 'This browser is too old to make a code.'); $('#mvCopy').textContent = 'Copy code'; },
  init() {
    $('#moveBtn').onclick = () => { if (!Space.dive && !busy) this.open(); }; $('#mvClose').onclick = () => { $('#move').hidden = true; };
    $('#mvCopy').onclick = async () => { const e = $('#mvCode'); try { await navigator.clipboard.writeText(e.value); } catch { e.focus(); e.select(); try { document.execCommand('copy'); } catch { return; } } $('#mvCopy').textContent = 'Copied'; };
    $('#mvLoad').onclick = async () => { const s = await this.unpack($('#mvIn').value); if (!s) return toast('That code isn’t complete. Copy all of it and try again.'); $('#move').hidden = true; ask('Load ' + (s.name ? s.name + '’s planet' : 'this planet') + ' with ' + s.coins.toLocaleString() + ' coins? It replaces the planet on this device.', 'Keep mine', () => { }, 'Load it', () => { if (!inSpace || Space.dive || busy) return; s.born = Date.now(); s.met = !!s.met; loadState(s); dressMe(); $('#nameIn').value = s.name || ''; save(); Store.last = -1e9; Store.fails = 0; Store.push(performance.now()); Net.publish(); nearbyList(); toast('Your planet has arrived. Fly down!'); Sound.play('done'); }); };
  },
};
