/* Sky, weather and seasons. Everything here eases from one state to the next, so nothing snaps. */
const SEASONS = ['spring', 'summer', 'autumn', 'winter'], WEATHERS = ['clear', 'cloudy', 'rain', 'storm'];
const SKY_GLSL = NOISE + `
uniform vec3 uSunDir,uMoonDir,uSunCol,uZen,uHor; uniform float uT,uNight,uCloud,uDark,uFlash,uLow; uniform vec2 uDrift;
vec3 skyBase(vec3 d,float e){
  float h=clamp(e,0.,1.); vec3 c=mix(uHor,uZen,1.-pow(1.-h,3.2));
  float m=max(dot(d,uSunDir),0.); float low=uLow;
  c+=uSunCol*(pow(m,5.)*.10+pow(m,40.)*.28)*(1.-uDark*.9);
  c=mix(c,uSunCol*vec3(1.,.55,.34)*.9,low*pow(1.-h,7.)*(.25+.75*pow(m,2.))*(1.-uDark));
  return c; }
vec3 skyCol(vec3 d,float e,float detail){
  vec3 c=skyBase(d,e); float night=uNight;
  if(detail>.5){
    float m=dot(d,uSunDir); c+=uSunCol*smoothstep(.9993,.9997,m)*14.*(1.-uDark)*(1.-night);
    float mm=dot(d,uMoonDir); float disc=smoothstep(.9988,.9991,mm); vec3 mo=vec3(.95,.97,1.)*(.75+.35*fbm(d.xy*60.)); c+=(mo*1.5*disc+vec3(.35,.45,.7)*pow(max(mm,0.),200.)*.35)*night*(1.-uDark);
    vec3 g=d*150.; vec3 i=floor(g); float s=hh(i.xy+i.z*17.13); float r=length(fract(g)-.5); c+=step(.988,s)*smoothstep(.34,0.,r)*(.55+.45*sin(uT*(1.+s*2.)+s*900.))*mix(vec3(1.,.8,.6),vec3(.7,.85,1.),fract(s*77.))*1.7*night*(1.-uDark);
    float band=fbm(d.xy*5.+d.z*3.); c+=vec3(.10,.12,.22)*smoothstep(.45,.8,band)*night*(1.-uDark)*.6;
  }
  // clouds on a high sheet, lit from the sun's side, thin at the rim
  float k=max(e,.0)+.10; vec2 p=d.xz/k*.55+uDrift; 
  float w=fbm(p*1.1+fbm(p*.7+uT*.004)*.8), dn=w+.35*(fbm(p*4.2-uT*.01)-.5); float th=mix(.70,.24,uCloud); float a=smoothstep(th,th+.26,dn);
  vec2 q=p+uSunDir.xz*.16; float w2=fbm(q*1.1+fbm(q*.7+uT*.004)*.8); float lit=clamp(.62+(w-w2)*3.4,0.,1.); lit*=1.-.45*smoothstep(th+.1,th+.55,dn);
  vec3 sun=uSunCol*mix(1.,.75,uLow), sh=mix(uHor,uZen,.45)*.75+.02; vec3 cc=mix(sh,sun*.95+uHor*.12,lit*(1.-uDark*.85)); cc=mix(cc,vec3(dot(cc,vec3(.33)))*vec3(.62,.68,.76),uDark*.75);
  cc+=uSunCol*pow(max(dot(d,uSunDir),0.),14.)*(1.-a)*.9*(1.-uDark); cc*=1.-night*.35; cc+=uFlash*vec3(.8,.85,1.)*(.4+w);
  a*=smoothstep(-.02,.16,e); c=mix(c,cc,a*.94); c+=uFlash*.25; return c; }
`;
const Sky = {
  U: { uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uMoonDir: { value: new THREE.Vector3(0, .5, -1) }, uSunCol: { value: new THREE.Color() }, uZen: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uT: U.uT, uNight: U.uNight, uCloud: { value: .3 }, uDark: { value: 0 }, uFlash: { value: 0 }, uLow: { value: 0 }, uDrift: { value: new THREE.Vector2() }, uDip: { value: .5 } },
  season: 'summer', weather: 'clear', hour: 12, cloud: .3, dark: 0, rain: 0, snow: 0, ground: 0, wet: 0, wind: .4, flash: 0, envAt: null, first: true,
  init(scene) {
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(150, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: this.U,
      vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: 'varying vec3 d; uniform float uDip;\n' + SKY_GLSL + `void main(){ vec3 n=normalize(d); float e=(n.y+uDip)*1.55; e=e>.8?.8+(e-.8)*.3:e; vec3 r=normalize(vec3(n.x,e,n.z)); gl_FragColor=vec4(skyCol(r,e,1.),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` })); this.dome.renderOrder = -5; this.dome.frustumCulled = false; scene.add(this.dome);
    // a second, plain copy of the sky lights every surface and is what water and metal reflect
    this.envScene = new THREE.Scene(); this.envScene.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { ...this.U, uGr: this.uGr = { value: new THREE.Color('#40502a') } },
      vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: 'varying vec3 d; uniform vec3 uGr;\n' + SKY_GLSL + 'void main(){ vec3 n=normalize(d); vec3 c=skyCol(n,max(n.y,0.),0.); vec3 g=uGr*(uHor*.7+uSunCol*.25*(1.-uDark)); gl_FragColor=vec4(mix(g,c,smoothstep(-.12,.03,n.y)),1.); }' })));
    this.warm = new THREE.Scene(); this.warm.add(new THREE.Mesh(new THREE.SphereGeometry(10, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { uN: U.uNight }, vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: 'varying vec3 d; uniform float uN; void main(){ vec3 n=normalize(d); vec3 c=mix(vec3(.30,.20,.13),vec3(.72,.63,.52),smoothstep(-.6,.8,n.y)); c+=vec3(3.,2.7,2.2)*smoothstep(.80,.93,dot(n,normalize(vec3(-.4,.75,.6)))); c=mix(c,c*vec3(.62,.50,.42),uN); gl_FragColor=vec4(c,1.); }' })));
    this.fall = new Fall(scene);
  },
  /* the date decides unless the player chose */
  seasonNow() { const s = own().sky?.season; if (SEASONS.includes(s)) return s; const m = new Date().getMonth(); return SEASONS[(m + 10) % 12 / 3 | 0]; },
  weatherNow() { const w = own().sky?.weather; if (WEATHERS.includes(w)) return w; const r = rng(Math.floor(Date.now() / 420000) * 77 + 5)(); return r < .44 ? 'clear' : r < .72 ? 'cloudy' : r < .93 ? 'rain' : 'storm'; }, // changes every seven minutes
  tick(dt) {
    const snap = this.first ? 1 : 0, go = (k, to, sp) => this[k] += (to - this[k]) * (snap || 1 - Math.exp(-dt * sp)); this.first = false;
    const Q = World.area === 'quest' && Quest.L?.sky, se = this.season = Q ? Q.se : this.seasonNow(), we = this.weather = Q ? Q.we : this.weatherNow(), win = se === 'winter', bad = we === 'rain' || we === 'storm';
    go('cloud', { clear: .22, cloudy: .74, rain: .95, storm: 1 }[we], .5); go('dark', { clear: 0, cloudy: .28, rain: .72, storm: 1 }[we], .5); go('rain', bad && !win ? we === 'storm' ? 1 : .6 : 0, .6); go('snow', Q ? Q.snow || 0 : bad && win ? we === 'storm' ? 1 : .55 : 0, .6);
    go('ground', win ? 1 : 0, .7); go('wet', bad && !win ? 1 : 0, bad ? .35 : .09); go('wind', { clear: .34, cloudy: .6, rain: .8, storm: 1.55 }[we] + (se === 'autumn' ? .18 : 0), .5);
    SEASONS.forEach((s, i) => { const v = U.uSea.value, k = 'xyzw'[i]; v[k] += ((s === se ? 1 : 0) - v[k]) * (snap || 1 - Math.exp(-dt * .9)); });
    const T = U.uT.value, wa = .55 + Math.sin(T * .021) * .5; U.uWind.value.set(Math.cos(wa), Math.sin(wa), this.wind * (1 + .25 * Math.sin(T * .17))); this.U.uDrift.value.x -= dt * U.uWind.value.x * this.wind * .012; this.U.uDrift.value.y -= dt * U.uWind.value.y * this.wind * .012;
    if (we === 'storm' && !win && World.area !== 'room' && !calm && Math.random() < dt * .13) { this.flash = 1; setTimeout(() => Sound.play('thunder'), 500 + Math.random() * 1500); } this.flash = Math.max(0, this.flash - dt * 3.2);
    const inn = World.area === 'room'; Sound.weather?.(inn ? .25 : 1, this.rain, this.wind); this.fall.tick(dt, inn);
  },
  /* where the sun is, and the colours that follow from it */
  light(hour, inn) {
    this.hour = hour; const u = this.U, a = (hour - 6) / 12 * Math.PI, el = Math.sin(a), sun = u.uSunDir.value, day = smooth(-.10, .22, el), low = smooth(.62, .10, el) * smooth(-.24, -.02, el); // sunrise is on the right, sunset on the left, both beyond the house
    sun.set(Math.cos(a) * .92, el * .95 + .02, mix(-.62, .42, smooth(.2, .85, el))).normalize(); u.uMoonDir.value.set(-Math.cos(a) * .55, Math.max(.2, -el * .55), -.85).normalize();
    const ng = 1 - smooth(-.16, .14, el), D = this.dark; U.uNight.value = inn ? Math.max(ng, 0) : Math.max(ng, D * .22); u.uLow.value = low; u.uCloud.value = this.cloud; u.uDark.value = D; u.uFlash.value = this.flash * this.flash;
    const lerp3 = (o, night, lowC, dayC) => o.setRGB(...dayC).lerp(_c.setRGB(...lowC), low).lerp(_c.setRGB(...night), ng), sc = u.uSunCol.value, z = u.uZen.value, h = u.uHor.value;
    lerp3(z, [.006, .012, .04], [.12, .19, .42], [.10, .33, .86]); lerp3(h, [.028, .05, .12], [.95, .52, .34], [.62, .88, 1.12]); lerp3(sc, [.10, .14, .26], [1.9, .85, .36], [1.55, 1.45, 1.28]);
    const g = (o, k, t) => { const l = o.r * .3 + o.g * .5 + o.b * .2; o.lerp(_c.setRGB(l * t[0], l * t[1], l * t[2]), k); }; g(z, D * .85, [.95, 1, 1.1]); g(h, D * .85, [.62, .66, .72]); h.multiplyScalar(1 - D * .28);
    // the light itself: sun by day, moon by night, never flat to the ground so shadows stay readable
    const L = World.sun, dir = this.dir ||= new THREE.Vector3(); if (el > -.06) dir.copy(sun); else dir.copy(u.uMoonDir.value); dir.y = Math.max(dir.y, .24); dir.normalize(); const fade = Math.min(1, Math.abs(el + .06) / .10);
    L.color.copy(sc).multiplyScalar(1 / Math.max(sc.r, sc.g, sc.b)); L.intensity = (el > -.06 ? mix(1.2, 4.3, day * (1 - low * .3)) : .95) * fade * (1 - D * .80); World.hemi.color.copy(h).lerp(z, .3); World.hemi.groundColor.setRGB(.16, .18, .10); World.hemi.intensity = .35;
    if (ng > .5) { World.hemi.color.setRGB(.25, .35, .7); World.hemi.intensity = .5; }
    this.uGr.value.setRGB(.13, .17, .06).lerp(_c.setRGB(.75, .8, .88), this.ground * .9);
    if (inn) { World.hemi.color.setRGB(1, .86, .7); World.hemi.groundColor.setRGB(.5, .35, .25); World.hemi.intensity = mix(.5, .35, ng); L.color.setRGB(1, .88, .72); L.intensity = mix(2.6, 1.1, Math.max(ng, D * .5)); }
    U.uSnow.value = inn ? 0 : this.ground; U.uWet.value = inn ? 0 : this.wet; U.uRain.value = inn ? 0 : this.rain;
    const f = World.scene.fog, thick = Math.max(this.rain, this.snow); f.color.copy(h).lerp(sc, low * .15).multiplyScalar(.92); f.near = inn ? 200 : mix(34, 18, thick); f.far = inn ? 400 : mix(120, 62, thick);
    this.dome.visible = !inn; if (inn) World.scene.background = _bg.setRGB(.030, .021, .05); else World.scene.background = null;
    glowMat.opacity = inn ? .10 + ng * .35 : 0; Gfx.exposure = inn ? .66 : mix(mix(.80, 1.12, low), 1.6, ng) * (1 + D * .22) * (1 - this.ground * (1 - ng) * .14);
    // refresh the reflected sky only when it has changed enough to notice
    if (!inn) this.lamps();
    const s = inn ? 'in' + ng.toFixed(1) : [el.toFixed(el < .35 ? 2 : 1), el > 0, a > 1.57, this.cloud.toFixed(1), D.toFixed(1), this.ground.toFixed(1)].join(); if (s !== this.envAt) { this.envAt = s; this.env(inn); }
  },
  /* the eight lamps closest to the player light the ground, grass and walls around them */
  lamps() {
    if ((this.lt = (this.lt || 0) + 1) % 20 !== 1) return; const root = World[World.area], f = World.focus, v = new THREE.Vector3(), L = [];
    root.traverseVisible(o => { if (o.userData.lamp && o.visible) { o.getWorldPosition(v); L.push([v.x, v.z, o.userData.lamp, Math.hypot(v.x - f.x, v.z - f.z)]); } }); L.sort((a, b) => a[3] - b[3]); U.uLamp.value.forEach((q, i) => { const l = L[i]; l ? q.set(l[0], 1, l[1], l[2] * .62) : q.set(0, 0, 0, 0); });
  },
  env(inn) { this.pm ||= new THREE.PMREMGenerator(renderer); const t = this.pm.fromScene(inn ? this.warm : this.envScene, 0, .1, 40); this.rt?.dispose(); this.rt = t; World.scene.environment = t.texture; },
};
const _bg = new THREE.Color(), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/* rain, snow, petals, leaves and fireflies: one set of small cards moved entirely by the graphics chip */
class Fall {
  constructor(scene) {
    const mk = (n, w, h, vs, fs, blend) => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-w, -h, 0, w, -h, 0, w, h, 0, -w, h, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const s = new Float32Array(n * 4), r = rng(n); for (let i = 0; i < s.length; i++) s[i] = r(); g.setAttribute('seed', new THREE.InstancedBufferAttribute(s, 4)); g.instanceCount = n;
      const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: blend || THREE.NormalBlending, uniforms: { ...U, uAmt: { value: 0 }, uCol: { value: new THREE.Color() }, uMode: { value: 0 } },
        vertexShader: `attribute vec4 seed; uniform float uAmt,uBend,uMode; uniform vec3 uFocus; varying vec2 q; varying vec4 vs; varying float fade,fadeT; uniform vec3 uCh;\n${NOISE}${WIND}
          void main(){ q=sign(position.xy); vs=seed; ${vs}
            vec2 bd=p.xz-uFocus.xz; p.y-=uBend*dot(bd,bd); fade=step(seed.w,uAmt); vec4 mv=viewMatrix*vec4(p,1.); ${'gl_Position=projectionMatrix*mv; if(fade<.5) gl_Position=vec4(2.,2.,2.,1.);'} }`,
        fragmentShader: `uniform vec3 uCol; uniform float uT,uNight,uMode; varying vec2 q; varying vec4 vs; varying float fade,fadeT; ${NOISE} void main(){ vec4 c; ${fs} gl_FragColor=c; 
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }` })); m.frustumCulled = false; m.renderOrder = 6; m.visible = false; scene.add(m); return m; };
    const cell = (sp, H) => `vec3 p; vec2 box=vec2(34.,30.); vec2 b=blow(uFocus.xz); float t=uT*${sp}*(.8+.4*seed.z)+seed.y*${H}.; p.y=${H}.-mod(t,${H}.); `, wrap = 'p.xz=uFocus.xz+vec2(0.,1.)+(fract((p.xz-uFocus.xz)/box)-.5)*box;';
    this.rain = mk(1500, .008, .30, cell('15.', 13) + `p.xz=seed.xz*box+uWind.xy*uWind.z*(-p.y*.28); ${wrap} vec3 up=normalize(vec3(uWind.x*uWind.z*.28,-1.,uWind.y*uWind.z*.28)); vec3 v=normalize(p-cameraPosition); vec3 s=normalize(cross(up,v)); p+=s*position.x+up*position.y;`, 'c=vec4(uCol,(1.-q.x*q.x)*.34*(1.-abs(q.y)*.6));');
    this.snow = mk(1700, .045, .045, cell('1.25', 11) + `p.xz=seed.xz*box+uWind.xy*uT*uWind.z*1.1+vec2(sin(uT*.9+seed.y*30.),cos(uT*.7+seed.x*30.))*.35; ${wrap} vec3 v=normalize(cameraPosition-p),s=normalize(cross(vec3(0.,1.,0.),v)),u=cross(v,s); p+=(s*position.x+u*position.y)*(.5+seed.x*.9);`, 'float r=length(q); if(r>1.) discard; c=vec4(uCol,smoothstep(1.,.2,r)*.9);');
    // mode 0 petals, 1 autumn leaves
    this.leaf = mk(170, .075, .045, cell('.75', 8) + `p.xz=seed.xz*box+uWind.xy*uT*(.5+uWind.z*1.6)+vec2(sin(uT*1.1+seed.y*30.),cos(uT*.8+seed.x*30.))*.5; ${wrap} float a=uT*(1.+seed.x*2.)+seed.y*9.,e=uT*(1.3+seed.y*1.5); vec3 x=vec3(cos(a),sin(e)*.6,sin(a)),y=normalize(cross(x,vec3(sin(e),.4,cos(e)))); p+=(x*position.x+y*position.y)*mix(.7,1.35,uMode); p.y=max(p.y,.04);`,
      'float r=abs(q.y)-(1.-q.x*q.x); if(r>0.) discard; vec3 k=mix(mix(vec3(.95,.66,.74),vec3(1.,.90,.93),vs.x),mix(vec3(.74,.40,.05),vec3(.60,.14,.03),vs.x),uMode); c=vec4(k*uCol,1.);');
    this.fly = mk(70, .06, .06, `vec3 p; vec2 box=vec2(26.,22.); p.xz=seed.xz*box+vec2(sin(uT*.3+seed.y*40.),cos(uT*.26+seed.x*40.))*1.6; p.xz=uFocus.xz+(fract((p.xz-uFocus.xz)/box)-.5)*box; p.y=.5+seed.y*1.3+sin(uT*.7+seed.x*20.)*.3; vec3 v=normalize(cameraPosition-p),s=normalize(cross(vec3(0.,1.,0.),v)),u=cross(v,s); p+=s*position.x+u*position.y;`, 'float r=length(q); float bl=smoothstep(.1,.9,sin(uT*1.4+vs.x*40.)); c=vec4(vec3(1.6,1.9,.5)*(smoothstep(1.,0.,r)*.5+smoothstep(.35,.1,r)*2.),bl*smoothstep(1.,.2,r));', THREE.AdditiveBlending);
    this.smoke = mk(46, .5, .5, `float t=fract(uT*.085+seed.y); vec2 b=blow(uCh.xz); vec3 p=uCh+vec3(0.,t*3.4,0.)+vec3(b.x,0.,b.y)*t*t*3.6+vec3(sin(t*7.+seed.x*20.),0.,cos(t*6.+seed.z*20.))*.22*t; fadeT=smoothstep(0.,.12,t)*(1.-t)*(1.-t); vec3 v=normalize(cameraPosition-p),s=normalize(cross(vec3(0.,1.,0.),v)),u=cross(v,s); float a=seed.x*6.28+uT*.2,sz=.28+t*1.7; vec2 o=mat2(cos(a),sin(a),-sin(a),cos(a))*position.xy*sz; p+=s*o.x+u*o.y;`,
      'float r=length(q); float n=fbm(q*1.6+vs.xy*20.); c=vec4(uCol,smoothstep(1.,.15,r)*smoothstep(.2,.7,n)*fadeT*.55);'); this.smoke.material.uniforms.uCh = { value: new THREE.Vector3(-1.65, 4.35, HOUSE.z + 1.8) };
  }
  tick(dt, inn) {
    const h = Sky.U.uHor.value, s = Sky.U.uSunCol.value, set = (m, v) => { m.material.uniforms.uAmt.value = v; m.visible = !inn && v > .01; }, sea = U.uSea.value, n = U.uNight.value;
    set(this.rain, Sky.rain); this.rain.material.uniforms.uCol.value.setRGB(.75, .82, .9).multiplyScalar(mix(1, .25, n)); set(this.snow, Sky.snow); this.snow.material.uniforms.uCol.value.setRGB(1, 1, 1.03).multiplyScalar(mix(1.05, .3, n));
    set(this.smoke, World.area === 'yard' && S.house.roof !== 'cone' ? 1 : 0); this.smoke.material.uniforms.uCol.value.copy(h).lerp(s, .35).multiplyScalar(.75);
    const L = this.leaf.material.uniforms, au = sea.z > sea.x; L.uMode.value = au ? 1 : 0; set(this.leaf, au ? sea.z * (.55 + Sky.wind * .4) : sea.x * .75); L.uCol.value.copy(h).multiplyScalar(.7).add(_c.copy(s).multiplyScalar(.45)); set(this.fly, sea.y * smooth(.6, .95, n) * (1 - Sky.rain));
  }
}
