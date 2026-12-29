/* All sound is generated here: effects, character babble and a slow tune. Nothing plays until the first click. */
const Sound = {
  on: true, ac: null, night: false,
  start() {
    if (this.ac) { this.ac.resume?.(); return; }
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    try { this.ac = new A(); } catch { return; }
    this.out = this.ac.createGain(); this.out.gain.value = this.on ? .5 : 0; this.out.connect(this.ac.destination);
    this.mus = this.ac.createGain(); this.mus.gain.value = .34; this.mus.connect(this.out);
    this.next = this.ac.currentTime + .4; this.beat = 0; setInterval(() => this.music(), 200);
  },
  toggle(v) { this.on = v; if (this.out) this.out.gain.setTargetAtTime(v ? .5 : 0, this.ac.currentTime, .05); },
  note(f, t, d, type = 'sine', v = .2, dest) {
    if (!this.ac) return; const o = this.ac.createOscillator(), g = this.ac.createGain(); o.type = type; o.frequency.value = f;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .012); g.gain.exponentialRampToValueAtTime(.0008, t + d);
    o.connect(g); g.connect(dest || this.out); o.start(t); o.stop(t + d + .03); return o;
  },
  noise(t, d, f, v) {
    if (!this.ac) return; const n = this.ac.sampleRate * d | 0, b = this.ac.createBuffer(1, n, this.ac.sampleRate), a = b.getChannelData(0); for (let i = 0; i < n; i++) a[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const s = this.ac.createBufferSource(), q = this.ac.createBiquadFilter(), g = this.ac.createGain(); s.buffer = b; q.type = 'bandpass'; q.frequency.value = f; g.gain.value = v; s.connect(q); q.connect(g); g.connect(this.out); s.start(t);
  },
  /* wind and rain: two looping noise beds whose loudness follows the sky */
  weather(near, rain, wind) {
    if (!this.ac) return; if (!this.bed) { const n = this.ac.sampleRate * 3, b = this.ac.createBuffer(1, n, this.ac.sampleRate), a = b.getChannelData(0); for (let i = 0; i < n; i++) a[i] = Math.random() * 2 - 1; this.bed = [['lowpass', 340], ['bandpass', 3200]].map(([t, f]) => { const s = this.ac.createBufferSource(), q = this.ac.createBiquadFilter(), g = this.ac.createGain(); s.buffer = b; s.loop = true; q.type = t; q.frequency.value = f; g.gain.value = 0; s.connect(q); q.connect(g); g.connect(this.out); s.start(); return g.gain; }); }
    const t = this.ac.currentTime, sw = .7 + .3 * Math.sin(t * .5) * Math.sin(t * .23 + 1); this.bed[0].setTargetAtTime(inSpace ? 0 : .10 * wind * sw * near, t, .4); this.bed[1].setTargetAtTime(inSpace ? 0 : .13 * rain * near, t, .4);
  },
  play(n) {
    if (!this.ac || !this.on || this.ac.state !== 'running') return; const t = this.ac.currentTime, N = (...a) => this.note(...a);
    if (n === 'tap') N(620, t, .08, 'triangle', .14);
    if (n === 'pick') { N(520, t, .1, 'triangle', .16); N(780, t + .06, .12, 'triangle', .14); }
    if (n === 'place') { N(330, t, .12, 'triangle', .22); this.noise(t, .09, 500, .4); }
    if (n === 'no') { N(210, t, .13, 'square', .06); N(170, t + .1, .16, 'square', .06); }
    if (n === 'hit') { N(240 + Math.random() * 60, t, .07, 'square', .07); this.noise(t, .06, 1600, .6); }
    if (n === 'siren') { N(660, t, .5, 'triangle', .05); N(495, t + .52, .5, 'triangle', .05); }
    if (n === 'page') this.noise(t, .13, 3400, .13);
    if (n === 'brush') this.noise(t, .16, 2600, .22);
    if (n === 'dig') this.noise(t, .16, 420, 1.1);
    if (n === 'water') for (let i = 0; i < 5; i++) this.noise(t + i * .09, .11, 3400 + Math.random() * 1500, .22);
    if (n === 'pop') { const o = N(300, t, .14, 'sine', .3); o.frequency.exponentialRampToValueAtTime(900, t + .1); }
    if (n === 'coin') { N(988, t, .1, 'triangle', .16); N(1319, t + .07, .32, 'triangle', .16); }
    if (n === 'done') [523, 659, 784, 1047].forEach((f, i) => N(f, t + i * .09, .32, 'triangle', .17));
    if (n === 'cast') this.noise(t + .25, .3, 1900, .3);
    if (n === 'plop') { const o = N(420, t, .16, 'sine', .25); o.frequency.exponentialRampToValueAtTime(140, t + .14); this.noise(t, .14, 1500, .3); }
    if (n === 'nibble') { const o = N(300, t, .08, 'sine', .14); o.frequency.exponentialRampToValueAtTime(190, t + .07); }
    if (n === 'bite') { this.noise(t, .3, 1300, .9); N(880, t, .1, 'triangle', .2); N(1175, t + .09, .16, 'triangle', .2); }
    if (n === 'thunder') { this.noise(t, 2.6, 90, 2.4); this.noise(t + .15, 1.8, 180, 1.2); }
    if (n === 'step') this.noise(t, .05, 700, .1);
    if (n === 'whoosh') { this.noise(t, 1.6, 500, .9); this.noise(t + .3, 1.4, 1100, .4); }
  },
  babble(ch, pitch = 1) { if (this.ac && this.on && /[a-z]/i.test(ch)) { const t = this.ac.currentTime, f = (260 + (ch.toLowerCase().charCodeAt(0) - 97) * 11) * pitch, o = this.note(f, t, .075, 'triangle', .13); o.frequency.linearRampToValueAtTime(f * 1.12, t + .06); } },
  music() {
    if (!this.ac || !this.on || this.ac.state !== 'running') { if (this.ac) this.next = this.ac.currentTime + .2; return; }
    const ch = this.night ? [[57, 60, 64, 67], [53, 57, 60, 64], [48, 55, 60, 64], [55, 59, 62, 64]] : [[60, 64, 67, 71], [57, 60, 64, 67], [53, 57, 60, 64], [55, 59, 62, 65]];
    const hz = m => 440 * Math.pow(2, (m - 69) / 12), step = this.night ? .4 : .33;
    while (this.next < this.ac.currentTime + .6) {
      const b = this.beat, c = ch[(b >> 3) % 4], i = b % 8, t = this.next;
      if (i === 0) { this.note(hz(c[0] - 12), t, step * 7, 'sine', .3, this.mus); }
      if (i === 4) this.note(hz(c[2] - 12), t, step * 4, 'sine', .2, this.mus);
      if ([1, 3, 4, 6].includes(i)) this.note(hz(c[(b * 3 + (b >> 4)) % 4]), t, .8, 'triangle', .11, this.mus);
      if (Math.random() < (i % 2 ? .22 : .42)) this.note(hz(c[Math.random() * 4 | 0] + 12), t, 1.1, 'sine', .17, this.mus);
      this.next += step * (i % 2 ? .9 : 1.1); this.beat++;
    }
  },
};
