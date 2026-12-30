/* The place you live: island, house outside, room inside, light, collision and picking. */
let RX = 5, RZ = 4; // room half-size in tiles; the throne hall is larger
const HOUSE = { x: -3, z: -8, w: 6, d: 5 }, HUT = { x: -12, z: -1, w: 3, d: 2 }, PAD = { x: 7, z: 5, w: 2, d: 2 }, STALL = { x: 5, z: -4, w: 2, d: 1 };
const edgeR = a => 15.6 * (1 + .035 * Math.sin(3 * a + 1) + .025 * Math.sin(5 * a));
const shore = (x, z) => World.area === 'quest' && Quest.L?.dry ? -5 : Math.hypot(x, z) - edgeR(Math.atan2(z, x));
const landY = (x, z) => { const s = shore(x, z); if (s <= 0) return 0; const t = clamp(s / .8, 0, 1); return -.34 * t * t * (3 - 2 * t) - Math.max(0, s - .8) * .13 - Math.max(0, s - 3.4) * .2; };
const onJetty = (x, z) => Math.abs(x) < .95 && z > 14.4 && z < 19;
const groundY = (x, z) => { if (World.area === 'quest' && Quest.L) return Quest.h(x, z); if (onJetty(x, z)) return .12; return landY(x, z); };
const EDGE_GLSL = `float edgeR(vec2 p){ float a=atan(p.y,p.x); return 15.6*(1.+.035*sin(3.*a+1.)+.025*sin(5.*a)); }\n`;

const PATTERNS = {
  plain: () => {},
  stripes: (g, w, h) => { for (let i = 0; i < 4; i++) g.fillRect(i * w / 4, 0, w / 8, h); },
  dots: (g, w, h) => { for (const [x, y] of [[.25, .25], [.75, .75]]) { g.beginPath(); g.arc(x * w, y * h, w * .11, 0, 7); g.fill(); } },
  stars: (g, w, h) => { for (const [x, y, r] of [[.27, .27, .15], [.77, .73, .15], [.77, .22, .05], [.27, .78, .05]]) { g.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283 - 1.57, q = (i % 2 ? .5 : 1) * r * w; g.lineTo(x * w + Math.cos(a) * q, y * h + Math.sin(a) * q); } g.fill(); } },
  gingham: (g, w, h) => { g.fillRect(0, 0, w / 2, h); g.fillRect(0, 0, w, h / 2); },
  planks: (g, w, h) => { for (let i = 0; i < 4; i++) { g.globalAlpha = [.0, .5, .2, .65][i]; g.fillRect(i * w / 4, 0, w / 4, h); g.globalAlpha = 1; g.fillStyle = 'rgba(70,35,15,.28)'; g.fillRect(i * w / 4, 0, 3, h); g.fillRect(i * w / 4, (i * .37 % 1) * h, w / 4, 3); g.fillStyle = g.S; } },
  tiles: (g, w, h) => { g.fillRect(0, 0, w / 2, h / 2); g.fillRect(w / 2, h / 2, w / 2, h / 2); g.strokeStyle = 'rgba(60,40,30,.16)'; g.lineWidth = 4; g.strokeRect(0, 0, w / 2, h / 2); g.strokeRect(w / 2, h / 2, w / 2, h / 2); },
};
const patTex = (name, shade, rx, ry) => canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.fillStyle = g.S = shade; PATTERNS[name](g, w, h); }, rx, ry);

const glowTex = canvasTex(128, 128, g => { const r = g.createRadialGradient(64, 64, 2, 64, 64, 64); r.addColorStop(0, 'rgba(255,214,130,.85)'); r.addColorStop(.4, 'rgba(255,190,100,.32)'); r.addColorStop(1, 'rgba(255,180,90,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); });
const glowMat = bendify(new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }), 'glow', { basic: true });
function glowDisc(size) { const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size, 8, 8).rotateX(-Math.PI / 2), glowMat); m.position.y = .07; m.frustumCulled = false; m.renderOrder = 3; m.userData.lamp = size; return m; }

const World = {
  scene: new THREE.Scene(), cam: new THREE.PerspectiveCamera(34, 1, .5, 220), yard: new THREE.Group(), room: new THREE.Group(), village: new THREE.Group(), king: new THREE.Group(), quest: new THREE.Group(), area: 'yard', focus: new THREE.Vector3(0, 0, 2), zoom: 1, tilt: .38, hour: 12,
  init(house) {
    const S = this.scene; S.add(this.yard, this.room, this.village, this.king, this.quest); this.quest.visible = false; this.village.visible = this.king.visible = false; this.room.visible = false; S.fog = new THREE.Fog('#bfe9f5', 40, 95);
    this.hemi = new THREE.HemisphereLight('#dff3ff', '#a8b878', 1.5); this.sun = new THREE.DirectionalLight('#fff1d0', 3); S.add(this.hemi, this.sun, this.sun.target);
    const sh = this.sun.shadow; this.sun.castShadow = true; sh.mapSize.set(Gfx.q.shadow, Gfx.q.shadow); sh.camera.near = 1; sh.camera.far = 90; Object.assign(sh.camera, { left: -19, right: 19, top: 19, bottom: -19 }); sh.bias = -.0006; sh.normalBias = .04; sh.radius = 2.4;
    Sky.init(S);
    this.buildLand(); this.setHouse(house); this.buildRoom(house); this.fx = new Particles(S); Grass.init();
  },
  buildLand() {
    const polar = (r0, r1, nr, na, f) => { const P = [], I = []; for (let i = 0; i <= nr; i++) for (let j = 0; j <= na; j++) { const a = j / na * 6.2832, r = r0 + (r1 - r0) * i / nr, x = Math.cos(a) * r, z = Math.sin(a) * r; P.push(x, f(x, z), z); } for (let i = 0; i < nr; i++) for (let j = 0; j < na; j++) { const a = i * (na + 1) + j, b = a + na + 1; I.push(a, a + 1, b, b, a + 1, b + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g; };
    const land = new THREE.Mesh(polar(0, 22, 88, 144, landY), bendify(PBR(), 'land', { head: EDGE_GLSL + GRASSCOL, land: 1, uniforms: { uMask: Grass.mask }, color: `
      vec2 p=vW.xz; float s=length(p)-edgeR(p); float n1=nn(p*1.3),n2=fbm(p*.8+3.);
      vec4 tg=texture(uSurf,vec3(p*.42,6.)),tg2=texture(uSurf,vec3(p.yx*.13+.3,6.)),ts=texture(uSurf,vec3(p*.34,7.)),tl=texture(uSurf,vec3(p*.30,10.)),tm=texture(uSurf,vec3(p*.4,9.));
      vec3 gr=grassCol(p)*mix(.62,1.05,tg.r)*(.6+.8*tg2.r); float bare=smoothstep(.60,.74,n2)*.55; gr=mix(gr,vec3(.17,.105,.055)*tm.r*2.,bare);
      float lit=uSea.z*smoothstep(.40,.56,fbm(p*.55+11.)+.16*(tl.r-.5)); gr=mix(gr,mix(vec3(.42,.20,.045),vec3(.30,.09,.025),n1)*tl.r*1.7,lit*.85);
      float damp=smoothstep(1.5,2.7,s+n1*.5); vec3 sa=mix(vec3(.66,.50,.30),vec3(.76,.61,.40),n1)*(.35+1.3*ts.r); sa=mix(sa,sa*vec3(.50,.47,.45),damp); sa*=1.-.10*sin(s*16.+n1*5.+sin(p.x*1.5)*1.3)*smoothstep(.5,.9,s)*(1.-damp);
      float w=smoothstep(-.10,.16,s+(n1-.5)*.35+(tg.r-.5)*.3); diffuseColor.rgb=mix(gr,sa,w); gTex=mix(mix(tg,tl,lit),ts,w); gBump=mix(1.1,.75,w); gRough=mix(.92,mix(.95,.28,damp),w);
      float pud=uWet*(1.-w)*smoothstep(.57,.66,fbm(p*.45+31.)); diffuseColor.rgb*=1.-.45*pud; gRough=mix(gRough,.04,pud); gBump*=1.-pud;`,
      snow: 'clamp(smoothstep(1.-uSnow,1.25-uSnow,.35+nn(p*.7)*.45+tg.r*.25)*uSnow*1.2,0.,1.)*(1.-smoothstep(1.2,2.1,s+n1*.5))' }));
    land.receiveShadow = true; land.frustumCulled = false; this.landM = land; land.receiveShadow = true; this.yard.add(land);
    const sea = new THREE.Mesh(polar(14, 100, 90, 144, () => -.74), bendify(PBR({ transparent: true }), 'sea', { head: 'vec2 gW;\n' + EDGE_GLSL + WIND.replace('uniform float uT;', '') + `
      float wave(vec2 p){ float a=0.,k=1.,f=.42; vec2 d=uWind.xy; for(int i=0;i<5;i++){ a+=k*(1.-abs(sin(dot(p,d)*f+uT*(.7+f*.55)+nn(p*f*.6+float(i)*5.)*3.2))); d=mat2(.62,.78,-.78,.62)*d; f*=1.75; k*=.52; } return a; }`,
      vert: 'float sw=sin(bw.x*.32+uT*.9)*cos(bw.z*.27-uT*.7); bw.y+=sw*.05*(.6+uWind.z)*smoothstep(17.,24.,length(bw.xz));', land: 1, snow: '0.', color: `
      vec2 p=vW.xz; float s=length(p)-edgeR(p); float n=nn(p*.6+uT*.12);
      float depth=smoothstep(2.6,7.5,s+n*1.5); vec3 c=mix(vec3(.16,.42,.38),mix(vec3(.018,.13,.19),vec3(.010,.055,.085),smoothstep(9.,34.,s)),depth);
      float amp=(.6+uWind.z*.75)*smoothstep(2.8,4.8,s); float e=.10+s*.006, h0=wave(p),hx=wave(p+vec2(e,0.)),hz=wave(p+vec2(0.,e)); gW=vec2(h0-hx,h0-hz)/e*.16*amp;
      if(uRain>.02){ vec2 g=p*2.2,i=floor(g); vec2 f=fract(g)-.5; float t=fract(uT*1.3+hh(i)*7.); float d=length(f); gW+=normalize(f+1e-3)*sin((d-t*.5)*38.)*smoothstep(.09,.0,abs(d-t*.5))*(1.-t)*.5*uRain; }
      float swash=s-3.35-.35*sin(uT*.8+nn(p*.25)*3.)-n*.5; float lace=smoothstep(.42,.68,nn(p*4.2+uT*.12)*.55+nn(p*9.-uT*.1)*.45); float foam=smoothstep(.40,.0,abs(swash))*(.35+.65*lace)+.75*smoothstep(.38,.05,abs(swash-1.35-.3*sin(uT*.8+1.)))*lace; foam+=smoothstep(1.28,1.62,h0*(.62+uWind.z*.32))*lace*.8*smoothstep(5.,9.,s);
      foam=clamp(foam,0.,1.); diffuseColor=vec4(mix(c,vec3(.86,.92,.94),foam),smoothstep(-.1,.16,swash+.2)*mix(mix(.52,1.,smoothstep(2.6,5.2,s)),1.,foam)); gRough=mix(.075,.7,foam);`,
      normal: 'normal=normalize(mat3(viewMatrix)*normalize(vec3(gW.x,1.,gW.y)));' }));
    sea.receiveShadow = false; sea.frustumCulled = false; this.seaM = sea; this.yard.add(sea); Village.jetty(this.yard, 'yard');
    U.uFocus.value.set(0, 0, 0);
    // scattered grass tufts, shells and far islets
    const k = new Kit(), r = rng(21);
    for (let i = 0; i < 16; i++) { const a = r() * 6.283, q = edgeR(a) + 1.1 + r() * 1.2, x = Math.cos(a) * q, z = Math.sin(a) * q; i % 3 ? k.sph(.12, ['#ffc6b8', '#fff3e0', '#ffd98a'][i % 3], x, groundY(x, z) + .02, z, { sy: .45, n: 8 }) : k.star(.17, .06, '#ff8d6b', x, groundY(x, z) + .05, z, { rx: -1.4, rz: r() * 3 }); }
    /* ISLETS in boat.js keeps the boat off these */
    for (const [a, d, s] of [[-2.1, 31, 1.5], [-1.15, 35, 2], [-.2, 29, 1.2]]) { const x = Math.cos(a) * d, z = Math.sin(a) * d; k.sph(1.7 * s, '#c9ad78', x, -1.1, z, { sy: .35, m: 'sand' }); k.sph(1.35 * s, '#5d8a2e', x, -.8, z, { sy: .42, m: 'grass' }); k.limb([x, -.6, z], [x + .1, 1.2 * s, z], .17 * s, .1 * s, DWOOD); k.sph(.6 * s, '#33591f', x, 1.4 * s, z, { sway: .5, kind: 3, m: 'leaf' }); k.leaves(420, '#4f8f2f', x, 1.4 * s, z, .85 * s, { size: .2 }); k.leaves(200, '#5b9a35', x + .6 * s, 1. * s, z + .4 * s, .5 * s, { size: .2 }); }
    this.yard.add(k.mesh());
    // Pip's hut: a hard-hat tent
    const h = new Kit(), hx = HUT.x + 1.5, hz = HUT.z + 1; h.cyl(1, 1.15, .95, '#fff0cf', hx, 0, hz - .05, { n: 22 }); h.sph(1.28, '#ff8f3c', hx, .92, hz - .05, { sy: .72, n: 26 }); h.cyl(1.42, 1.45, .1, '#ff8f3c', hx, .88, hz + .02, { n: 28 }); h.box(.24, .16, 2.1, '#ffb574', hx, 1.72, hz - .05, { r: .08 }); h.box(.62, .84, .12, '#2f7fa8', hx, 0, hz + 1.02, { r: .06 }); h.sph(.045, GOLD, hx + .2, .42, hz + 1.1); h.star(.2, .07, WHITE, hx, 1.42, hz + 1.13, { rx: -.5 }); for (let i = 0; i < 4; i++) h.box(.9, .09, .2, i % 2 ? WOOD : lt(WOOD, .2), hx + 1.6, i * .1, hz + .55 + (i % 2) * .05, { r: .02, ry: i * .06 }); this.yard.add(h.mesh());
    // market stall
    const m = new Kit(), sx = STALL.x + 1, sz = STALL.z + .5; m.box(1.8, .62, .7, WOOD, sx, 0, sz); m.box(1.92, .1, .84, lt(WOOD, .25), sx, .62, sz); for (const x of [-.86, .86]) m.box(.1, 1.7, .1, DWOOD, sx + x, 0, sz - .3, { r: .03 }); for (let i = 0; i < 7; i++) m.box(.3, .07, 1.15, i % 2 ? WHITE : '#2fb5a3', sx - .9 + i * .3, 1.62, sz + .05, { rx: .34, r: .03 }); m.box(.5, .24, .42, '#e9c58f', sx - .5, .72, sz); m.box(.5, .24, .42, '#e9c58f', sx + .5, .72, sz); for (const x of [-.12, .12]) { m.sph(.12, '#ff8a3c', sx - .5 + x, .98, sz); m.sph(.12, '#ff5d7a', sx + .5 + x, .98, sz + .05); } m.star(.2, .06, GOLD, sx, .34, sz + .38); this.yard.add(m.mesh());
    // landing pad and the rocket
    const p = new Kit(), px = PAD.x + 1, pz = PAD.z + 1; p.cyl(1.05, 1.15, .1, '#cfd4da', px, 0, pz, { n: 28 }); p.cyl(.8, .8, .03, '#ff7d6b', px, .09, pz, { n: 28, r: .01 }); p.cyl(.6, .6, .04, '#eef1f4', px, .09, pz, { n: 28, r: .01 }); this.yard.add(p.mesh());
    this.rocket = makeRocket(); this.rocket.position.set(px, .72, pz); this.rocket.scale.setScalar(.95); this.rocket.flame.visible = false; this.yard.add(this.rocket);
  },
  setHouse(h) { // rebuilds the outside of the house from its settings
    if (this.house) { this.yard.remove(this.house); this.house.traverse(o => o.geometry?.dispose()); }
    const g = this.house = new THREE.Group(); g.position.set(0, 0, HOUSE.z + 2.4); const W = 5.3, D = 4.1, H = 2.25, w = new Kit(h.siding === 'plaster' || h.siding === 'smooth' ? '!paint' : '!wood'), r = new Kit('!rock'), d = new Kit('!wood'), t = new Kit('!wood'), e = new Kit(), I = '#ffffff';
    if (h.siding === 'planks') { w.box(W, H, D, '#e8e8e8', 0, 0, 0); for (let i = 0; i < 8; i++) w.box(W + .08, .25, D + .08, i % 2 ? I : '#f1f1f1', 0, .02 + i * .28, 0, { r: .05 }); }
    else if (h.siding === 'logs') { w.box(W - .1, H, D - .1, '#cccccc', 0, 0, 0); for (let i = 0; i < 7; i++) { const c = i % 2 ? I : '#eeeeee'; w.cyl(.17, .17, W + .3, c, 0, .17 + i * .32 - (W + .3) / 2, D / 2 - .16, { rz: 1.57, n: 10 }); for (const s of [-1, 1]) w.cyl(.17, .17, D + .3, c, s * (W / 2 - .16), .3 + i * .32 - (D + .3) / 2, 0, { rx: 1.57, n: 10 }); } }
    else w.box(W, H, D, I, 0, 0, 0, { r: .12 });
    if (h.roof === 'gable') {
      const rise = 1.75, run = D / 2 + .42, a = Math.atan2(rise, run), L = Math.hypot(rise, run); w.prism(D - .02, rise * .86, W - .06, I, 0, H - .03, 0, { ry: 1.5708 });
      for (const s of [-1, 1]) { r.box(W + .62, .05, L + .02, '#8a8a8a', 0, H + rise / 2 - .06, s * run / 2, { rx: s * a, r: .02 }); r.tiles(W + .7, L, 9, 17, 0, H + rise + .02, 0, s, a, 3 + s); }
      r.cyl(.14, .14, W + .76, '#e6e6e6', 0, H + rise + .08 - (W + .76) / 2, 0, { rz: 1.5708, n: 12 });
      // dormer
      w.box(1.3, .95, 1.2, I, 0, H + .28, 1.42); w.prism(1.3, .55, 1.2, I, 0, H + 1.2, 1.42); for (const s of [-1, 1]) r.box(1.06, .12, 1.75, I, s * .4, H + 1.42, 1.25, { rz: -s * .7, r: .05 });
      e.cyl(.3, .3, .06, '#ffe9a8', 0, H + .8, 2.02, { rx: 1.5708, n: 20, glow: .9, r: .02 }); t.tor(.32, .06, I, 0, H + .83, 2.05); t.box(.05, .6, .05, I, 0, H + .53, 2.06, { r: .01 });
    } else if (h.roof === 'dome') { r.add(new THREE.SphereGeometry(1, 44, 16, 0, 6.2832, 0, 1.5708), I, 0, H - .12, 0, { sx: W / 2 + .7, sy: 2, sz: D / 2 + .75 }); r.cyl(1, .9, .22, '#ececec', 0, H - .3, 0, { sx: W / 2 + .7, sz: D / 2 + .75, n: 44, r: .08 }); for (const [x, y, s] of [[-1.5, .42, .34], [.1, .75, .42], [1.65, .5, .36], [-.75, .2, .22], [.95, .24, .24], [-2.3, .14, .2], [2.4, .16, .2]]) { const nx = x / (W / 2 + .7), nz = Math.sqrt(Math.max(0, 1 - nx * nx - y * y)); e.sph(s, WHITE, x, H - .12 + y * 2, nz * (D / 2 + .75), { sz: .35, rx: -y * .9, ry: nx * .9, n: 14 }); } }
    else { for (let i = 0; i < 4; i++) r.cyl(1.05 - i * .27, 1.42 - i * .27, .72, i % 2 ? '#efefef' : I, 0, H - .05 + i * .62, 0, { sx: (W / 2 + .5) / 1.42, sz: (D / 2 + .6) / 1.42, n: 40, r: .06 }); r.cone(.3, .9, I, 0, H + 2.42, 0); e.star(.34, .14, GOLD, 0, H + 3.45, 0, { glow: .8 }); }
    const F = D / 2; // front face
    d.box(1, 1.62, .12, '#f4f4f4', 0, .16, F + .02, { r: .08 }); d.cyl(.5, .5, .12, I, 0, 1.68, F + .02, { rx: 1.5708, n: 24, r: .04 }); for (const x of [-.24, .24]) d.box(.36, .62, .05, '#dedede', x, .36, F + .08, { r: .03 });
    e.cyl(.2, .2, .06, '#ffe9a8', 0, 1.62, F + .08, { rx: 1.5708, n: 16, glow: 1, r: .01 }); e.sph(.07, GOLD, .36, .95, F + .13);
    t.tor(.6, .1, I, 0, 1.7, F + .04, { arc: 3.1416, n: 24 }); for (const s of [-1, 1]) t.box(.2, 1.72, .18, I, s * .6, 0, F + .04, { r: .05 });
    for (const s of [-1, 1]) { const x = s * 1.72; e.box(.86, .8, .06, '#ffe9a8', x, .86, F + .01, { r: .02, glow: .9 }); t.box(1.04, .12, .14, I, x, 1.62, F + .05, { r: .04 }); t.box(.1, .84, .1, I, x - .46, .84, F + .05, { r: .03 }); t.box(.1, .84, .1, I, x + .46, .84, F + .05, { r: .03 }); t.box(.06, .8, .07, I, x, .86, F + .05, { r: .02 }); t.box(.86, .06, .07, I, x, 1.24, F + .05, { r: .02 }); t.box(1.14, .24, .32, I, x, .62, F + .18, { r: .06 }); const fc = ['#ff7d6b', '#ffd95a', '#ff9ec4']; for (let i = 0; i < 5; i++) { e.sph(.13, LEAF, x - .42 + i * .21, .88, F + .2, { n: 8, sway: .2 }); e.sph(.075, fc[i % 3], x - .42 + i * .21, .98, F + .26, { n: 8, sway: .25 }); } }
    for (const x of [-1, 1]) for (const z of [-1, 1]) t.box(.22, H, .22, I, x * (W / 2 - .03), 0, z * (D / 2 - .03), { r: .06 });
    e.box(W + .3, .16, D + .3, STONE, 0, 0, 0); e.box(1.5, .12, .5, '#d3d5d8', 0, 0, F + .42); if (h.roof !== 'cone') { e.box(.52, 1.3, .52, '#d9765c', -1.65, H + .72, -.6, { r: .06 }); e.box(.66, .16, .66, '#fff0dd', -1.65, H + 1.98, -.6, { r: .05 }); }
    this.hm = {}; for (const [n, k, c] of [['wall', w, h.wall], ['roof', r, h.roofC], ['door', d, h.door], ['trim', t, h.trim]]) g.add(this.hm[n] = k.mesh(paintMat(c)));
    g.add(e.mesh()); const gl = glowDisc(8); gl.position.z = F + 1.6; g.add(gl); this.yard.add(g);
  },
  buildRoom(h) {
    const R = this.room, H = 3.3, wall = (w, x, z, ry) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, H, 1, 1), this.paperM); m.position.set(x, H / 2, z); m.rotation.y = ry; m.receiveShadow = true; m.userData.w = w; R.add(m); return m; };
    this.paperM = texMat({ color: h.paper, map: patTex('plain', '#fff', 1, 1) }, 0, '5.,3.3'); this.floorM = texMat({ color: h.floor, map: patTex('plain', '#fff', 1, 1) }, 1, '10.,8.');
    for (const [w, x, z, ry] of [[RX * 2, 0, -RZ, 0], [RZ * 2, -RX, 0, 1.5708], [RZ * 2, RX, 0, -1.5708]]) { const m = wall(w, x, z, ry), uv = m.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * w / 10); }
    const f = new THREE.Mesh(new THREE.PlaneGeometry(RX * 2, RZ * 2).rotateX(-Math.PI / 2), this.floorM); f.receiveShadow = true; R.add(f);
    const k = new Kit(), T = '#fff6e4', E = '#8a5a3e'; k.box(RX * 2, .26, .1, T, 0, 0, -RZ + .05, { r: .03 }); for (const s of [-1, 1]) { k.box(.1, .26, RZ * 2, T, s * (RX - .05), 0, 0, { r: .03 }); k.box(.34, H + .16, RZ * 2 + .34, E, s * (RX + .18), -.12, -.1, { r: .06 }); k.box(.38, .16, RZ * 2 + .4, T, s * (RX + .18), H, -.1, { r: .06 }); }
    k.box(RX * 2 + .7, H + .16, .34, E, 0, -.12, -RZ - .18, { r: .06 }); k.box(RX * 2 + .74, .16, .38, T, 0, H, -RZ - .18, { r: .06 }); k.box(RX * 2 + .7, .4, RZ * 2 + .5, E, 0, -.45, .02); k.box(RX * 2, .1, .1, T, 0, H - .3, -RZ + .05, { r: .03 });
    k.box(2, .05, .9, '#2fb5a3', 0, 0, RZ - .5, { r: .02 }); k.box(1.7, .056, .62, '#8fdccf', 0, 0, RZ - .5, { r: .02 }); k.box(2.4, .16, .5, '#e9d5b4', 0, -.2, RZ + .42);
    const m = k.mesh(MAT, false); R.add(m); this.roomParts = [...R.children]; this.setPattern(h);
  },
  setPattern(h) { const s = (m, p, x, y, c) => { m.map?.dispose(); m.map = patTex(p, c, x, y); m.needsUpdate = true; }; s(this.paperM, h.paperP, 7, 2.3, '#e2dcd6'); s(this.floorM, h.floorP, 5, 4, '#dccbbb'); },
  light(hour) { Sky.light(hour, this.area === 'room'); },
  camera(dt, target, snap) {
    const inn = this.area === 'room', c = this.cam, port = c.aspect < 1, F = this.focus; F.lerp(target, snap ? 1 : 1 - Math.exp(-dt * 5)); U.uFocus.value.copy(F); U.uBend.value = inn ? 0 : 1 / 150; U.uFocus.value.y = 0;
    if (inn && King.big) { const d = (port ? 25 : 18.5) * this.zoom; c.position.set(F.x * .8, d * .6 + .6, d * .76 + F.z * .75); c.lookAt(F.x * .8, 1.1, -.6 + F.z * .75); }
    else if (inn) { const d = (port ? 26 : 16.4) * this.zoom; c.position.set(F.x * (port ? .75 : .35), d * .66 + .6, d * .74 + F.z * .2); c.lookAt(F.x * (port ? .75 : .35), port ? .2 : .55, -.5 + F.z * .2); }
    else { const d = (port ? 24 : 21) * this.zoom; const e = clamp(this.tilt, 0, 1), p = mix(.40, .74, e); c.position.set(F.x, F.y + d * p, F.z + d * (.94 - .22 * e)); c.lookAt(F.x, F.y + mix(port ? 1.4 : 1.9, .7, e), F.z - (port ? 0 : .6)); }
    Sky.dome.position.copy(c.position); Sky.U.uDip.value = Math.min(.9, Math.sqrt(Math.max(0, c.position.y) * U.uBend.value * 4) / Math.hypot(1, Math.sqrt(Math.max(0, c.position.y) * U.uBend.value * 4))); c.updateMatrixWorld();
    const sc = this.sun.shadow.camera, half = inn ? King.big ? 14 : 9 : 19; if (sc.right !== half) { Object.assign(sc, { left: -half, right: half, top: half, bottom: -half }); sc.updateProjectionMatrix(); }
    const sx = Math.round((inn ? 0 : F.x) * 2) / 2, sz = Math.round((inn ? 0 : F.z - 2) * 2) / 2; this.sun.target.position.set(sx, 0, sz); inn ? this.sun.position.set(sx - 6, 13, sz + 14) : this.sun.position.set(sx, 0, sz).addScaledVector(Sky.dir || _up, 45); this.sun.target.updateMatrixWorld();
  },
  bendDrop(x, z) { const f = U.uFocus.value; return U.uBend.value * ((x - f.x) ** 2 + (z - f.z) ** 2); },
  project(x, y, z) { const v = new THREE.Vector3(x, y - this.bendDrop(x, z), z).project(this.cam); return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight, on: v.z < 1 }; },
  /* march along the view ray through the bent world. solids(x,y,z) may return something hit before the ground */
  pick(px, py, solids) {
    const o = this.cam.position, d = new THREE.Vector3(px / innerWidth * 2 - 1, 1 - py / innerHeight * 2, .5).unproject(this.cam).sub(o).normalize(), inn = this.area === 'room';
    for (let t = 4; t < 110; t += t < 45 ? .07 : .3) { const x = o.x + d.x * t, z = o.z + d.z * t, y = o.y + d.y * t + this.bendDrop(x, z);
      if (inn && z < -RZ && Math.abs(x) < RX && y < 3.4) return { x, y, z: -RZ, wall: true };
      if (y > (this.area === 'quest' ? 12 : 5)) continue; if (solids) { const h = solids(x, y, z); if (h) return { x, y, z, hit: h }; }
      if (y <= (inn ? 0 : this.area === 'quest' ? groundY(x, z) : Math.min(0, groundY(x, z)))) return { x, y: 0, z }; }
    return null;
  },
};

const _up = new THREE.Vector3(-.4, .7, .6);
class Particles {
  constructor(scene, n = 260) { const k = new Kit(); k.sph(1, '#ffffff', 0, 0, 0, { n: 8 }); this.m = new THREE.InstancedMesh(k.geo(), bendify(PBR({ vertexColors: true }), 'vc'), n); this.m.frustumCulled = false; this.n = n; this.i = 0; this.a = Array.from({ length: n }, () => ({ l: 0 })); this.M = new THREE.Matrix4(); const z = new THREE.Matrix4().makeScale(0, 0, 0); for (let i = 0; i < n; i++) { this.m.setMatrixAt(i, z); this.m.setColorAt(i, _c.set('#fff')); } scene.add(this.m); }
  burst(x, y, z, cs, n, o = {}) { for (let i = 0; i < n; i++) { const q = this.a[this.i], a = Math.random() * 6.283, s = (o.sp ?? 1.6) * (.4 + Math.random() * .6); Object.assign(q, { x, y, z, vx: Math.cos(a) * s + (o.dx || 0), vz: Math.sin(a) * s + (o.dz || 0), vy: (o.up ?? 2) * (.4 + Math.random() * .8), g: o.g ?? 5, fl: o.floor ?? .03, l: 1, d: 1 / ((o.life ?? .7) * (.7 + Math.random() * .6)), s: (o.size ?? .1) * (.6 + Math.random() * .8), grow: o.grow }); this.m.setColorAt(this.i, _c.set(cs[Math.random() * cs.length | 0])); this.i = (this.i + 1) % this.n; } this.m.instanceColor.needsUpdate = true; }
  update(dt) { for (let i = 0; i < this.n; i++) { const p = this.a[i]; if (p.l <= 0) continue; p.l -= dt * p.d; p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.g > 0 && p.y < p.fl) { p.y = p.fl; p.vy *= -.3; p.vx *= .7; p.vz *= .7; } const s = p.l <= 0 ? 0 : p.s * (p.grow ? (1.6 - p.l) * Math.min(1, p.l * 3) : Math.min(1, p.l * 2)); this.M.makeScale(s, s, s).setPosition(p.x, p.y, p.z); this.m.setMatrixAt(i, this.M); } this.m.instanceMatrix.needsUpdate = true; }
}
