/* The opening: Pebble Planet in space, and the rocket you fly to it. */
function makeRocket() {
  const g = new THREE.Group(), k = new Kit(), red = '#ff7d6b';
  k.sph(.5, '#fffaf0', 0, 1, 0, { sy: 1.9, n: 24 }); k.cone(.36, .62, red, 0, 1.52, 0, { n: 24 }); k.sph(.07, GOLD, 0, 2.16, 0);
  k.cyl(.26, .26, .06, GOLD, 0, 1.13, .44, { rx: 1.5, r: .02 }); k.cyl(.19, .19, .08, '#8fe0f0', 0, 1.13, .45, { rx: 1.5, r: .02, glow: .5 });
  k.tor(.475, .05, red, 0, .7, 0, { rx: 1.57 }); k.cyl(.26, .33, .2, '#5b6470', 0, -.02, 0);
  for (let i = 0; i < 3; i++) { const a = i / 3 * 6.283 + 1.047; k.box(.1, .8, .42, red, Math.sin(a) * .55, -.22, Math.cos(a) * .55, { ry: a, r: .05 }); }
  g.add(k.mesh());
  const f = new Kit(); f.cone(.2, .8, '#ff9a3c', 0, -.8, 0, { rx: 3.14, glow: 1 }); f.cone(.11, .5, '#ffe58a', 0, -.52, .02, { rx: 3.14, glow: 1 });
  g.flame = f.mesh(MAT, false); g.add(g.flame); return g;
}
const Space = {
  scene: new THREE.Scene(), cam: new THREE.PerspectiveCamera(38, 1, .1, 400), yaw: .1, pitch: .32, vy: .0, dist: 36, want: 26, dive: 0, held: false,
  init() {
    const S = this.scene; 
    S.add(new THREE.HemisphereLight('#8fb4ff', '#1a1838', .35)); const sun = new THREE.DirectionalLight('#fff1dc', 4.2); this.sun = sun; S.add(sun, sun.target);
    // sky backdrop
    const sky = new THREE.Mesh(new THREE.SphereGeometry(180, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: U,
      vertexShader: 'varying vec3 d; void main(){ d=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec3 d; uniform float uT; float h(vec3 p){ return fract(sin(dot(p,vec3(12.98,78.2,37.7)))*43758.5); }
        float n(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
        void main(){ float a=n(d*2.6)*.6+n(d*6.)*.3+n(d*14.)*.1, b=n(d*3.1+7.)*.65+n(d*8.+3.)*.35;
          vec3 c=mix(vec3(.022,.045,.15),vec3(.05,.16,.32),smoothstep(-.5,.9,d.y+a*.5));
          c=mix(c,vec3(.10,.42,.50),smoothstep(.42,.9,a)*.35); c=mix(c,vec3(.85,.36,.36),smoothstep(.45,.95,b)*.30);
          vec3 g=d*90.; vec3 i=floor(g); float s=h(i); float r=length(fract(g)-.5); c+=step(.985,s)*smoothstep(.32,.0,r)*(.6+.4*sin(uT*2.+s*900.))*vec3(1.,.95,.82);
          gl_FragColor=vec4(c*.5,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }` })); S.add(sky); const pm = new THREE.PMREMGenerator(renderer); S.environment = pm.fromScene(S, 0, .1, 200).texture; pm.dispose();
    // chunky foreground stars
    const r = rng(4), sk = new Kit(); for (let i = 0; i < 26; i++) { const a = r() * 6.283, y = (r() - .5) * 60, R = 60 + r() * 40; sk.star(.35 + r() * .5, .15, ['#fff3c4', '#ffd95a', '#bfeaff'][i % 3], Math.cos(a) * R, y, Math.sin(a) * R, { ry: r() * 6, rz: r() * 6, glow: 1 }); }
    this.stars = sk.mesh(MAT, false); S.add(this.stars);
    this.planet = new THREE.Group(); S.add(this.planet); this.build();
    // moons
    const m1 = new Kit(); m1.sph(1.15, '#ffd9a0', 0, 0, 0, { n: 28 }); for (const [a, b, q] of [[.3, .5, .3], [1.6, -.2, .24], [2.8, .3, .35], [4.4, .1, .28], [5.4, -.5, .22]]) m1.sph(q, '#eebd80', Math.sin(a) * Math.cos(b) * 1, Math.sin(b) * 1, Math.cos(a) * Math.cos(b) * 1, { n: 12 }); this.moon = m1.mesh(); S.add(this.moon);
    const m2 = new Kit(); m2.sph(2.4, '#ff9e8a', 0, 0, 0, { n: 32 }); m2.sph(2.42, '#ffbf9e', 0, 0, 0, { n: 32, sy: .32 }); m2.tor(4, .34, '#ffe2b0', 0, 0, 0, { rx: 1.57, n: 60, sz: .16 }); m2.tor(4.75, .18, '#ffc6b0', 0, 0, 0, { rx: 1.57, n: 60, sz: .2 }); this.giant = m2.mesh(); this.giant.rotation.set(.35, 0, .4); S.add(this.giant);
    this.ship = makeRocket(); this.ship.scale.setScalar(.42); S.add(this.ship);
    this.trail = []; for (let i = 0; i < 18; i++) { const k = new Kit(); k.sph(.14, i % 2 ? '#fff3d9' : '#ffd0a0', 0, 0, 0, { n: 8, glow: .5 }); const m = k.mesh(MAT, false); m.life = i / 18; m.visible = false; S.add(m); this.trail.push(m); }
    this.shipPos = new THREE.Vector3(); this.steer = { x: 0, y: 0 };
  },
  build() {
    const P = this.planet, R = 6, hash = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
    const N = (x, y, z) => { const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), f = t => t * t * (3 - 2 * t), u = f(x - X), v = f(y - Y), w = f(z - Z); let r = 0; for (let i = 0; i < 8; i++) { const a = i & 1, b = i >> 1 & 1, c = i >> 2; r += hash(X + a, Y + b, Z + c) * (a ? u : 1 - u) * (b ? v : 1 - v) * (c ? w : 1 - w); } return r; };
    const home = new THREE.Vector3(.08, .52, .85).normalize(); this.home = home;
    const land = n => { let h = N(n.x * 1.7 + 9, n.y * 1.7 + 4, n.z * 1.7 + 2) * .7 + N(n.x * 4 + 3, n.y * 4, n.z * 4 + 8) * .3; const d = n.distanceTo(home); return h - .5 + Math.max(0, .42 - d * .72) - Math.max(0, .22 - Math.abs(d - .78)) * .55; };
    const g = new THREE.IcosahedronGeometry(R, 44), p = g.attributes.position, col = new Float32Array(p.count * 3), v = new THREE.Vector3(), c = new THREE.Color();
    const cs = ['#f6dfa2', '#93d964', '#74c653', '#58b04e', '#fff6e4'].map(x => new THREE.Color(x));
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).normalize(); const l = land(v), pole = Math.abs(v.y) > .9 + l * .1;
      const h = l < 0 ? -.12 : l < .035 ? .04 : l < .16 ? .17 : .17 + Math.min(.42, (l - .16) * 2.6) * (v.distanceTo(home) < .55 ? 0 : 1);
      c.copy(pole ? cs[4] : h < .05 ? cs[0] : h < .2 ? cs[l * 60 % 2 < 1 ? 1 : 1] : h < .4 ? cs[2] : cs[3]); v.multiplyScalar(R + h + (pole && l > 0 ? .06 : 0)); p.setXYZ(i, v.x, v.y, v.z); col.set([c.r, c.g, c.b], i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    // smooth normals across shared corners
    const map = new Map(), key = i => (p.getX(i) * 50 | 0) + ',' + (p.getY(i) * 50 | 0) + ',' + (p.getZ(i) * 50 | 0); g.computeVertexNormals(); const nn = g.attributes.normal;
    for (let i = 0; i < p.count; i++) { const k = key(i), a = map.get(k) || [0, 0, 0]; a[0] += nn.getX(i); a[1] += nn.getY(i); a[2] += nn.getZ(i); map.set(k, a); }
    for (let i = 0; i < p.count; i++) { const a = map.get(key(i)), L = Math.hypot(...a) || 1; nn.setXYZ(i, a[0] / L, a[1] / L, a[2] / L); }
    P.add(new THREE.Mesh(g, bendify(PBR({ vertexColors: true }), 'pland', { snow: '0.', land: 1, color: `
      vec3 n=normalize(vW); float r=length(vW)-6.; vec3 w=abs(n); w=pow(w,vec3(6.)); w/=w.x+w.y+w.z; vec3 q=vW*.55; vec4 a=texture(uSurf,vec3(q.zy,6.))*w.x+texture(uSurf,vec3(q.xz,6.))*w.y+texture(uSurf,vec3(q.xy,6.))*w.z, k=texture(uSurf,vec3(q.zy*.8,3.))*w.x+texture(uSurf,vec3(q.xz*.8,3.))*w.y+texture(uSurf,vec3(q.xy*.8,3.))*w.z;
      vec3 rq=mat3(.36,.48,-.8,-.8,.6,0.,.48,.64,.6)*q; float f=fbm(rq.xy*2.3+rq.z*1.7), g=fbm(rq.yz*5.+rq.x*3.); float green=smoothstep(.02,.10,diffuseColor.g-diffuseColor.r), pole=step(.8,diffuseColor.b);
      vec3 sp=mix(vec3(.10,.24,.04),vec3(.22,.36,.07),f),su=mix(vec3(.045,.13,.022),vec3(.15,.25,.05),f),au=mix(vec3(.30,.13,.03),vec3(.34,.24,.06),f),wi=mix(vec3(.15,.15,.09),vec3(.30,.27,.18),f); vec3 gr=(sp*uSea.x+su*uSea.y+au*uSea.z+wi*uSea.w)*(.35+1.3*a.r);
      vec3 rock=mix(vec3(.20,.17,.14),vec3(.36,.32,.27),g)*(.3+1.4*k.r), sand=mix(vec3(.60,.46,.29),vec3(.72,.59,.40),g); vec3 c=mix(sand*(.7+.6*k.r),gr,green); c=mix(c,rock,smoothstep(.27,.40,r+(g-.5)*.22)*green); float sn=smoothstep(.50,.60,r+(g-.5)*.2)+pole+uSea.w*smoothstep(.40,.62,f*.7+abs(n.y)*.35+.12)*green; c=mix(c,vec3(.84,.89,.96),clamp(sn,0.,1.));
      diffuseColor.rgb=c; gRough=.92;`, normal: 'vec3 bq=mat3(.36,.48,-.8,-.8,.6,0.,.48,.64,.6)*vW*3.3; vec3 bg=vec3(fbm(bq.yz)-fbm(bq.yz+.12),fbm(bq.zx)-fbm(bq.zx+.12),fbm(bq.xy)-fbm(bq.xy+.12)); normal=normalize(normal+mat3(viewMatrix)*bg*1.5);' })));
    const sea = new THREE.Mesh(new THREE.SphereGeometry(R, 96, 64), bendify(PBR(), 'psea', { snow: '0.', land: 1, color: `
      float d=fbm(vW.xy*.7+vW.z*.5); diffuseColor.rgb=mix(vec3(.008,.055,.12),vec3(.02,.16,.22),smoothstep(.35,.7,d)); gRough=.20;`, normal: 'vec3 bq=vW*5.5+uT*.10; vec3 bg=vec3(nn(bq.yz)-nn(bq.yz+.3),nn(bq.zx-uT*.2)-nn(bq.zx+.3-uT*.2),nn(bq.xy)-nn(bq.xy+.3)); normal=normalize(normal+mat3(viewMatrix)*bg*.20);' })); P.add(sea);
    const air = new THREE.Mesh(new THREE.SphereGeometry(R * 1.13, 48, 32), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.BackSide, blending: THREE.AdditiveBlending, vertexShader: 'varying vec3 n,v; void main(){ n=normalize(normalMatrix*normal); vec4 p=modelViewMatrix*vec4(position,1.); v=normalize(p.xyz); gl_Position=projectionMatrix*p; }', fragmentShader: 'varying vec3 n,v; void main(){ float f=pow(clamp(dot(n,v),0.,1.),2.6); gl_FragColor=vec4(vec3(.16,.42,1.)*f*2.6,1.); }' })); P.add(air);
    // trees and the little house, standing on the surface
    const k = new Kit(), r = rng(11), up = new THREE.Vector3(0, 1, 0);
    const stand = (n, f, s, h = .17) => { const q = new Kit(); f(q); const M = new THREE.Matrix4().compose(n.clone().multiplyScalar(R + h), new THREE.Quaternion().setFromUnitVectors(up, n), new THREE.Vector3(s, s, s)); for (const a of q.p) { a.g.applyMatrix4(M); k.p.push(a); } };
    let made = 0; for (let i = 0; i < 1500 && made < 90; i++) { const n = new THREE.Vector3(r() - .5, r() - .5, r() - .5).normalize(), l = land(n); if (l < .06 || l > .15 || n.distanceTo(home) < .14 || Math.abs(n.y) > .88) continue; made++;
      const t = made % 4; stand(n, q => { q.cyl(.07, .1, .4, DWOOD, 0, 0, 0, { n: 6 }); if (t === 1) { q.cone(.36, .6, '#3fa67c', 0, .3, 0, { n: 9 }); q.cone(.27, .5, '#4fb98a', 0, .65, 0, { n: 9 }); } else { const c = { spring: ['#6aa53e', '#7fb84c', '#7fb84c', '#f2b3c6'], summer: ['#3c7a2a', '#4d8c33', '#4d8c33', '#6b9a3a'], autumn: ['#c9731c', '#b5451b', '#d9982a', '#a8351c'], winter: ['#eef3fa', '#dfe8f2', '#cfd9e4', '#f4f7fb'] }[Sky.seasonNow()][t]; q.sph(.36, c, 0, .62, 0, { n: 9 }); q.sph(.24, lt(c, .12), .14, .85, .05, { n: 8 }); q.sph(.22, dk(c, .85), -.2, .55, .12, { n: 8 }); } }, .75 + r() * .5); }
    stand(home, q => { q.box(1, .7, .8, '#fff3d9', 0, 0, 0); q.prism(1.0, .5, .78, '#fff3d9', 0, .68, 0); for (const s of [-1, 1]) q.box(.8, .1, 1, '#ff7d6b', s * .3, .84, 0, { rz: -s * .78, r: .04 }); q.box(.26, .44, .06, '#2fb5a3', 0, 0, .4, { r: .02 }); q.box(.2, .2, .05, '#ffe9a8', -.32, .28, .4, { r: .02, glow: 1 }); q.box(.2, .2, .05, '#ffe9a8', .32, .28, .4, { r: .02, glow: 1 }); q.box(.16, .42, .16, '#d9765c', .3, .9, -.15); }, .85);
    // Pebble Village, a cluster of tiny roofs across the bay
    [['#5a78d6', '#ffe3ae', 0, 0, 1.25], ['#d9914f', '#ffe9c9', .11, -.02, .95], ['#c58be8', '#ffc4dc', -.11, -.01, .95], ['#4fa843', '#c9f2e6', .06, -.12, .9], ['#e8604f', '#8fc4dc', -.05, -.12, .85]].forEach(([c, w, x, y, z]) => stand(new THREE.Vector3(this.home.x - .37 + x, this.home.y - .2 + y, this.home.z).normalize(), q => { q.box(.5, .36, .42, w, 0, 0, 0); q.cone(.42, .4, c, 0, .34, 0, { n: 4, ry: .785 }); q.box(.12, .2, .04, '#ffe9a8', 0, 0, .21, { r: .01, glow: .8 }); }, z));
    const props = k.mesh(MAT, false); P.add(props);
    this.clouds = new THREE.Mesh(new THREE.SphereGeometry(R + .62, 96, 64), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uT: U.uT, uL: { value: this.sun.position } }, vertexShader: 'varying vec3 p,w; void main(){ p=normalize(position); w=normalize(mat3(modelMatrix)*position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec3 p,w; uniform float uT; uniform vec3 uL; float h(vec3 q){ q=fract(q*.3183+.1); q*=17.; return fract(q.x*q.y*q.z*(q.x+q.y+q.z)); }
        float n(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
        float fb(vec3 q){ float a=.5,s=0.; for(int i=0;i<6;i++){ s+=a*n(q); q=q*2.07+3.1; a*=.5; } return s; }
        void main(){ vec3 q=p*vec3(2.2,3.1,2.2); float k=fb(q+fb(q*1.3+uT*.01)*1.1); float a=smoothstep(.62,.82,k); vec3 L=normalize(uL); float k2=fb(q+L*.12+fb(q*1.3+uT*.01)*1.1); float l=clamp(dot(w,L)*1.1+.16,0.02,1.)*clamp(.8+(k-k2)*3.,.45,1.2); gl_FragColor=vec4(vec3(1.,.98,.95)*l*1.55,a*.93);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }` })); this.clouds.renderOrder = 2; P.add(this.clouds);
  },
  /* other players' planets hang at fixed places in the view, so they are always in sight */
  friends: new Map(), goal: null,
  setFriends(list) {
    const ids = new Set(['king', ...Object.keys(PLANETS), ...list.map(f => f.peer)]); for (const k of [...this.friends.keys()]) if (!ids.has(k)) this.dropFriend(k);
    for (const f of list) if (!this.friends.has(f.peer) && this.friends.size < 9) this.friends.set(f.peer, this.makeFriend(f));
    for (const f of list) { const o = this.friends.get(f.peer); if (o) o.e.textContent = Net.nameOf(f.peer); }
  },
  dropFriend(k) { const o = this.friends.get(k); if (!o || this.goal?.peer === k) return; this.scene.remove(o.g); o.g.geometry.dispose(); o.e.remove(); this.friends.delete(k); },
  makeFriend(f) {
    const s = Planet.decode(f.code), h = s.house, r = rng(hue(f.peer)), k = new Kit(), up = new THREE.Vector3(0, 1, 0), R = 2, sea = ['#35b8cf', '#5a8fe0', '#7cc7e8', '#8f86e0', '#4fc4a4'][hue(f.peer) % 5];
    const stand = (n, fn, q, d = R) => { const t = new Kit(); fn(t); const M = new THREE.Matrix4().compose(n.clone().multiplyScalar(d), new THREE.Quaternion().setFromUnitVectors(up, n), new THREE.Vector3(q, q, q)); for (const a of t.p) { a.g.applyMatrix4(M); k.p.push(a); } };
    k.sph(R, sea, 0, 0, 0, { n: 36 }); const home = new THREE.Vector3(0, .62, .78).normalize(); stand(home, t => { t.sph(1.25, '#f6dfa2', 0, 0, 0, { sy: .16, n: 22 }); t.sph(1.13, '#84cf58', 0, .03, 0, { sy: .19, n: 22 }); }, 1, R - .13);
    for (let i = 0; i < 6; i++) stand(new THREE.Vector3(r() - .5, r() - .6, r() - .5).normalize(), t => { t.sph(.75, '#f6dfa2', 0, 0, 0, { sy: .16, n: 14 }); t.sph(.65, '#84cf58', 0, .03, 0, { sy: .2, n: 14 }); t.cyl(.04, .06, .3, DWOOD, 0, 0, 0, { n: 6 }); t.sph(.24, i % 2 ? '#6cc24a' : '#ff9ec4', 0, .45, 0, { n: 9 }); }, .6 + r() * .4, R - .06);
    stand(home, t => { t.box(.8, .5, .6, h.wall, 0, .1, 0); if (h.roof === 'dome') t.sph(.56, h.roofC, 0, .58, 0, { sy: .75, n: 14 }); else if (h.roof === 'cone') t.cone(.62, .85, h.roofC, 0, .56, 0); else { t.prism(.6, .36, .8, h.wall, 0, .58, 0, { ry: 1.5708 }); for (const q of [-1, 1]) t.box(1, .08, .56, h.roofC, 0, .7, q * .19, { rx: q * .86, r: .03 }); } t.box(.2, .32, .05, h.door, 0, .1, .31, { r: .01 }); }, .85, R + .02);
    const trees = s.items.filter(i => i.a === 'yard' && ITEMS[i.k].tree).slice(0, 9); for (const i of trees) { const n = home.clone().add(new THREE.Vector3(i.x / 26, 0, i.z / 26 * .7)).normalize(); stand(n, t => { t.cyl(.04, .06, .2, DWOOD, 0, 0, 0, { n: 6 }); i.k === 'pine' ? t.cone(.17, .42, i.c, 0, .14, 0, { n: 8 }) : t.sph(.18, i.k === 'apple' ? '#7dcb52' : i.c, 0, .32, 0, { n: 9 }); }, 1, R + .1); }
    const g = k.mesh(MAT, false); this.scene.add(g); const e = document.createElement('button'); e.className = 'plabel'; e.onclick = () => flyTo(f.peer); document.body.append(e); return { g, e, f, sc: 0 };
  },
  /* a phone has room for four planets, so there friends are only in the list */
  placeFriends(dt, c, rt, uv, fw, wide) {
    const slots = wide ? [[12.9, .6], [11.6, 6.9], [5.6, 8.2], [-2.5, 7.2], [-4.9, -7.2], [-12.4, -8.2], [-9.4, 8.6], [1.2, -8.8], [-14.6, 2]] : [[3.05, 4.9], [-3.05, 5.1], [-3.15, 1.75], [3.15, 1.6], [0, 5.6], [0, 5.6], [0, 5.6], [0, 5.6], [0, 5.6]], D = 30; let i = 0;
    for (const [k, o] of this.friends) {
      const [x, y] = slots[i++]; o.sc += (1 - o.sc) * Math.min(1, dt * 2.5); if (!(this.dive && this.goal)) { const a = wide ? c.aspect / 1.62 : 1; o.g.position.copy(c.position).addScaledVector(fw, D).addScaledVector(rt, x * clamp(a, .7, 1.25)).addScaledVector(uv, y + Math.sin(U.uT.value * .7 + i * 2) * .22); o.g.quaternion.copy(c.quaternion); o.g.rotateX(.12); o.g.rotateY(Math.sin(U.uT.value * .16 + i) * .45); }
      const far = !wide && i > 4 && !(this.dive && this.goal?.peer === k); o.g.visible = !far; const fix = k === 'king' || PLANETS[k]; o.g.scale.setScalar(o.sc * (wide ? fix ? .92 : .8 : fix ? .64 : .62)); const v = o.g.position.clone().addScaledVector(uv, wide ? -2.45 : -1.5).project(c); o.e.hidden = !!this.dive || far; o.e.style.transform = `translate(${clamp((v.x + 1) / 2 * innerWidth, 60, innerWidth - 60)}px,${clamp((1 - v.y) / 2 * innerHeight, 8, innerHeight - 44)}px) translate(-50%,0)`;
    }
  },
  startDive(goal) { if (this.dive || busy || !$('#ask').hidden) return; this.goal = goal && this.friends.has(goal.peer) ? goal : null; this.visitCode = goal || null; this.c0 = this.cam.position.clone(); this.q0 = this.cam.quaternion.clone(); this.dive = .0001; this.d0 = this.dist; this.y0 = this.yaw; this.p0 = this.pitch; Sound.start(); Sound.play('whoosh'); },
  /* returns true on the frame the rocket reaches the planet */
  update(dt, inp) {
    U.uBend.value = 0; U.uNight.value = .75; U.uSnow.value = U.uWet.value = 0; U.uLamp.value.forEach(q => q.w = 0); Sky.lt = 0;
    if (!this.dive) {
      this.yaw += (inp.x * 1.1) * dt + this.vy * dt; this.pitch = clamp(this.pitch + inp.y * .8 * dt, -.5, 1.1); this.vy *= Math.exp(-dt * 2.5);
      if (!inp.x && !this.held) this.yaw += dt * .035;
      if (inp.thrust) this.want -= dt * 7 * inp.thrust; this.want = clamp(this.want, 10, 34); this.dist += (this.want - this.dist) * Math.min(1, dt * 2.4);
      if (this.dist < 12) this.startDive();
    }
    let done = false, up = 0;
    if (this.dive) {
      this.dive = Math.min(1, this.dive + dt / 2.7); const t = ease(this.dive), hy = Math.atan2(this.home.x, this.home.z), hp = Math.asin(this.home.y);
      let dy = hy - this.y0; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); this.yaw = this.y0 + dy * Math.min(1, t * 1.5); this.pitch = mix(this.p0, hp - .1, Math.min(1, t * 1.4)); this.dist = mix(this.d0, 9.2, t * t); up = t; done = this.dive >= 1;
    }
    const c = this.cam, cp = Math.cos(this.pitch); c.position.set(Math.sin(this.yaw) * cp, Math.sin(this.pitch), Math.cos(this.yaw) * cp).multiplyScalar(this.dist * (c.aspect > 1 ? 1 : mix(1.5, 1, up)));
    const wide = c.aspect > 1; c.up.set(0, 1, 0); c.lookAt(0, 0, 0);
    const G = this.dive && this.goal && this.friends.get(this.goal.peer);
    // idle framing: planet sits clear of the title
    const off = (1 - up) * clamp((this.dist - 9) / 12, 0, 1); if (wide) c.translateX(-off * this.dist * .13); else c.translateY(-off * this.dist * .16); 
    if (G) { const t = ease(this.dive), to = G.g.position, a = this.c0.clone().sub(to), look = new THREE.Matrix4(); c.position.copy(to).add(a.setLength(mix(a.length(), this.goal.king || this.goal.world ? 6.4 : 4.4, Math.min(1, t * t * 1.05)))); look.lookAt(c.position, to, new THREE.Vector3(0, 1, 0).applyQuaternion(this.q0)); c.quaternion.copy(this.q0).slerp(new THREE.Quaternion().setFromRotationMatrix(look), Math.min(1, t * 2.2)); }
    c.updateMatrixWorld();
    const rt = new THREE.Vector3().setFromMatrixColumn(c.matrixWorld, 0), uv = new THREE.Vector3().setFromMatrixColumn(c.matrixWorld, 1), fw = new THREE.Vector3().setFromMatrixColumn(c.matrixWorld, 2).negate();
    this.sun.position.copy(rt).multiplyScalar(-9).addScaledVector(uv, 8).addScaledVector(fw, -9);
    this.clouds.rotation.y += dt * .03; this.stars.rotation.y += dt * .004;
    const T = U.uT.value; this.moon.position.set(Math.cos(T * .12) * 10.5, 2.5 + Math.sin(T * .12) * 1.5, Math.sin(T * .12) * 10.5); this.moon.rotation.y = T * .1;
    this.giant.position.copy(fw).multiplyScalar(34).addScaledVector(rt, wide ? 21 : 9).addScaledVector(uv, wide ? 10 : 17).add(c.position);
    this.placeFriends(dt, c, rt, uv, fw, wide);
    // rocket flies just ahead of the camera
    this.steer.x += (inp.x - this.vy * .6 - this.steer.x) * Math.min(1, dt * 4); this.steer.y += (inp.y - this.steer.y) * Math.min(1, dt * 4);
    const s = this.ship, far = mix(7.5, G ? 2.6 : 5.4, up), want = c.position.clone().addScaledVector(fw, far).addScaledVector(rt, mix(wide ? -.1 : .35, 0, up) + this.steer.x * .7 + Math.sin(T * .9) * .08).addScaledVector(uv, mix(wide ? -1.75 : -.35, -.7, up) + this.steer.y * .4 + Math.sin(T * 1.5) * .09);
    s.position.copy(want);
    const dir = fw.clone().addScaledVector(rt, .45 * (1 - up) + this.steer.x * .7).addScaledVector(uv, .55 * (1 - up) + this.steer.y * .5).normalize(); s.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    const pow = this.dive ? 1.5 : .6 + Math.abs(inp.thrust || 0) * .9; s.flame.scale.set(1, pow * (1 + Math.sin(T * 40) * .16), 1);
    for (const m of this.trail) { m.life -= dt * 1.5; if (m.life <= 0) { m.life = 1; m.visible = true; m.position.copy(s.position).addScaledVector(dir, -.3); m.v = dir.clone().multiplyScalar(-1.4).add(new THREE.Vector3(Math.random() - .5, Math.random() - .5, Math.random() - .5).multiplyScalar(.5)); } else if (m.v) m.position.addScaledVector(m.v, dt); m.scale.setScalar(m.life * .75); }
    return done;
  },
};
