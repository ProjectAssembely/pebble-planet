/* Shape kit: small rounded primitives merged into one vertex-coloured mesh per object.
   Also the shared materials, which bend the world so the ground curves away like a small planet. */
const U = {
  uT: { value: 0 }, uBend: { value: 0 }, uFocus: { value: new THREE.Vector3() }, uNight: { value: 0 }, uMe: { value: new THREE.Vector3(0, -9, 0) },
  uWind: { value: new THREE.Vector3(.8, .6, .4) },        // direction (x, z) and strength
  uSea: { value: new THREE.Vector4(0, 1, 0, 0) },          // how much spring, summer, autumn, winter
  uSnow: { value: 0 }, uWet: { value: 0 }, uRain: { value: 0 }, uSurf: { value: null }, uLamp: { value: Array.from({ length: 8 }, () => new THREE.Vector4()) }, // lamps near the player: position and reach
};

/* ---------- scanned surfaces, kept in one texture with a layer for each ---------- */
const LAYER = { paint: 0, wood: 1, bark: 2, rock: 3, cloth: 4, slate: 5, grass: 6, sand: 7, snow: 8, soil: 9, litter: 10, smooth: 11, metal: 12, glass: 13, leaf: 14, skin: 15 }, NL = 11;
const Surf = {
  init() {
    const N = 512, t = U.uSurf.value = new THREE.DataArrayTexture(new Uint8Array(N * N * 4 * NL).fill(128), N, N, NL);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4;
    this.ready = (async () => {
      const s = atob(SURFACES), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
      const im = await createImageBitmap(new Blob([b], { type: 'image/webp' })), c = document.createElement('canvas'); c.width = N * 4; c.height = N; const g = c.getContext('2d', { willReadFrequently: true }), out = t.image.data;
      for (let l = 0; l < NL; l++) { g.drawImage(im, 0, l * N, N * 4, N, 0, 0, N * 4, N); const d = g.getImageData(0, 0, N * 4, N).data; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const o = ((l * N + y) * N + x) * 4, q = y * N * 16; for (let k = 0; k < 4; k++) out[o + k] = d[q + (x + k * N) * 4]; } }
    })().catch(() => { }).then(() => { t.needsUpdate = true; }); // without it, surfaces are just smooth
  },
};
Surf.init();

const NOISE = `
float hh(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float nn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*nn(p); p=mat2(1.6,1.2,-1.2,1.6)*p+7.1; a*=.5; } return s; }
`;
/* wind: slow gusts roll across the island and everything that can move leans with them */
const WIND = `
uniform float uT; uniform vec3 uWind;
float gust(vec2 p){ float a=dot(p,uWind.xy)*.32-uT*(1.1+uWind.z*.6); float g=.5+.5*sin(a+sin(dot(p,uWind.yx*vec2(1.,-1.))*.21+uT*.23)*1.7); return g*g*(.7+.3*sin(a*2.7+p.x*.4)); }
vec2 blow(vec2 p){ return uWind.xy*uWind.z*(.35+1.3*gust(p)); }
`;
const LAMPS = `
uniform vec4 uLamp[8];
vec3 lampLight(vec3 p){ float l=0.; for(int i=0;i<8;i++){ vec4 q=uLamp[i]; if(q.w<=0.) continue; vec3 d=(p-q.xyz)*vec3(1.,.6,1.); float r=dot(d,d)/(q.w*q.w); l+=max(0.,1.-r)*max(0.,1.-r)/(.25+r*3.); } return vec3(1.,.56,.20)*l*uNight*.42; }
`;
/* moves leaves and other swaying parts. kinds: 1 leaf that falls in autumn, 2 evergreen, 3 hides in winter */
const SWAY = `
vec3 swayed(vec4 bw){ float a=fx.y; if(a<=0.) return bw.xyz; vec2 b=blow(bw.xz); float q=mt.z*40.; bw.xz+=b*a*.22; bw.y-=dot(b,b)*a*.03;
  if(mt.y>.5&&mt.y<2.5) bw.xyz+=vec3(sin(uT*5.+q),sin(uT*6.3+q*1.7),cos(uT*4.4+q))*(.006+.03*length(b))*min(a,1.); return bw.xyz; }
bool gone(){ return mt.y>.5&&mt.y<1.5 ? mt.z<uSea.w*1.02+uSea.z*.22 : mt.y>2.5&&mt.y<3.5 ? uSea.w>.5 : false; }
`;
/* o.color runs after the colour is known; o.flat = [layer, tiles] for meshes without part data; o.basic skips lighting */
function bendify(m, key, o = {}) {
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, o.uniforms || {});
    s.vertexShader = `uniform float uBend; uniform vec3 uFocus; uniform vec4 uSea; attribute vec2 fx; attribute vec3 mt; varying float vGlow; varying vec3 vW,vMt; varying vec2 vS; varying float vTree; varying vec3 vB;\n` + WIND + SWAY + (o.vhead || '') + s.vertexShader
      .replace('#include <uv_vertex>', '#include <uv_vertex>\nvS=uv;' + (o.flat ? `vS*=vec2(${o.flat[1]});` : ''))
      .replace('#include <project_vertex>', `
        if(gone()) transformed=vec3(0.);
        vec4 bw = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          bw = instanceMatrix * bw;
        #endif
        bw = modelMatrix * bw;
        bw.xyz = swayed(bw); ${o.vert || ''}
        vW = bw.xyz; vGlow = fx.x; vMt=${o.flat ? `vec3(${o.flat[0]}.,0.,.3)` : 'mt'}; vTree=fract(modelMatrix[3].x*.37+modelMatrix[3].z*.71);
        vec2 bd = bw.xz - uFocus.xz;
        bw.y -= uBend * dot(bd, bd); vB = bw.xyz;
        vec4 mvPosition = viewMatrix * bw;
        gl_Position = projectionMatrix * mvPosition;`);
    s.fragmentShader = `precision highp sampler2DArray; uniform float uT,uNight,uSnow,uWet,uRain; uniform vec4 uSea; uniform sampler2DArray uSurf; varying float vGlow; varying vec3 vW,vMt; varying vec2 vS; varying float vTree; varying vec3 vB; uniform vec3 uMe; float gRough,gMetal,gBump; vec4 gTex; vec3 gUp;\n` + LAMPS + NOISE + (o.head || '') + '\n' + s.fragmentShader;
    if (o.basic) return;
    s.fragmentShader = s.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        gUp=inverseTransformDirection(normalize(vNormal),viewMatrix); gMetal=0.; gBump=0.; gRough=.6; gTex=vec4(.5);
        ` + (o.color || `
        float L=floor(vMt.x+.5); int K=int(vMt.y+.5);
        if(K>0&&K<3&&uMe.y>-5.){ vec3 e=uMe+vec3(0.,.55,0.)-cameraPosition,q=vB-cameraPosition; float l=length(e),t=dot(q,e)/l,r=length(q-e/l*t)*l/max(t,.1); if(t<l-.7&&smoothstep(.75,1.45,r)<fract(52.9829*fract(dot(floor(gl_FragCoord.xy),vec2(.06711,.00584))))*.96+.03) discard; } // leaves between you and the camera thin out
        vec2 suv=vS+vMt.z*7.3; float str=1.,sc=1.;
        if(L<.5){ sc=.55; str=.45; gRough=.52; gBump=.35; } else if(L<1.5){ sc=.62; str=.95; gRough=.55; gBump=.7; } else if(L<2.5){ sc=.9; str=.9; gRough=.95; gBump=1.6; } else if(L<3.5){ sc=.55; str=.75; gRough=.85; gBump=1.1; }
        else if(L<4.5){ sc=2.; str=.9; gRough=.95; gBump=.8; } else if(L<5.5){ sc=.42; str=.9; gRough=.7; gBump=1.; } else if(L<10.5){ sc=.6; str=.9; gRough=.95; gBump=1.; }
        if(L<10.5){ gTex=texture(uSurf,vec3(suv*sc,L)); diffuseColor.rgb*=mix(1.,gTex.r*2.,str); gRough=clamp(gRough+(gTex.a-.5)*.3,.08,1.); }
        else if(L<11.5){ gRough=.38; } else if(L<12.5){ gRough=.24; gMetal=.95; } else if(L<13.5){ gRough=.06; } else if(L<14.5){ gRough=.55; }
        else { gRough=.62; float f=nn(vS*60.)*.5+nn(vS*150.)*.5; diffuseColor.rgb*=.93+f*.12; }
        if(K==1){ // leaves turn with the season
          vec3 g=diffuseColor.rgb; float r=vMt.z; bool pink=g.r>g.g;
          vec3 au=mix(mix(vec3(.72,.36,.03),vec3(.62,.13,.02),smoothstep(.25,.7,vTree+r*.35-.15)),vec3(.38,.05,.02),step(.86,r)*.7);
          g=mix(g,au*(.6+.8*r),clamp(uSea.z*1.2-.2*r,0.,1.)); if(!pink&&vTree>.45) g=mix(g,mix(vec3(.95,.62,.70),vec3(1.,.90,.92),fract(r*17.)),uSea.x*step(.38,fract(r*7.))); else g=mix(g,g*vec3(1.25,1.2,.75),uSea.x*.6);
          diffuseColor.rgb=g; }
        `) + `
        float gSnow=0.;
        #ifndef INDOOR
        if(vMt.y<4.5){ float lay=${o.land ? '1.' : 'smoothstep(.28,.62,gUp.y+(nn(vW.xz*3.)-.5)*.35+(gTex.r-.5)*.25)'}; gSnow=${o.snow || 'clamp(uSnow*1.15,0.,1.)*lay'}; vec3 sn=texture(uSurf,vec3(vW.xz*.35,8.)).rgb; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.90,.96)*(.75+.5*sn.r),gSnow); gRough=mix(gRough,.55,gSnow); gMetal*=1.-gSnow; gBump*=1.-gSnow*.75;
          float w=uWet*(1.-gSnow)*smoothstep(-.2,.7,gUp.y); diffuseColor.rgb*=1.-.34*w; gRough=mix(gRough,.16,w*.75); }
        #endif`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gRough;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=gMetal;')
      .replace('#include <normal_fragment_maps>', o.normal || `
        if(vMt.y>.5&&vMt.y<2.5) normal=normalize(vNormal);
        #ifndef FLAT_FAST
        if(gBump>.01){ vec3 q0=dFdx(-vViewPosition),q1=dFdy(-vViewPosition); vec2 s0=dFdx(vS),s1=dFdy(vS); vec3 a=cross(q1,normal),b=cross(normal,q0); vec3 T=a*s0.x+b*s1.x,B=a*s0.y+b*s1.y; float d=max(dot(T,T),dot(B,B)); if(d>0.){ d=inversesqrt(d)*faceDirection; vec2 nm=(gTex.gb*2.-1.)*gBump; normal=normalize(normal+(T*nm.x+B*nm.y)*d); } }
        #endif`)
      .replace('#include <opaque_fragment>', `
        ${o.leafy === 0 ? '' : `if(vMt.y>.5&&vMt.y<2.5){ // light through leaves
          #if NUM_DIR_LIGHTS > 0
            float th=pow(saturate(dot(normalize(-vViewPosition),directionalLights[0].direction)*.5+.5),3.); outgoingLight+=diffuseColor.rgb*directionalLights[0].color*th*.16;
          #endif
        }`}
        outgoingLight=mix(outgoingLight,diffuseColor.rgb*1.1,vGlow*mix(.25,.4,uNight)); outgoingLight+=diffuseColor.rgb*vGlow*uNight*2.6;
        #ifndef INDOOR
          outgoingLight+=min(diffuseColor.rgb,vec3(.38))*lampLight(vW)*(.35+.65*saturate(gUp.y+.5));
        #endif
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => key;
  return m;
}
const PBR = o => new THREE.MeshStandardMaterial(o);
const MAT = bendify(PBR({ vertexColors: true, side: THREE.DoubleSide }), 'vc');
const paintMat = c => bendify(PBR({ vertexColors: true, color: c, side: THREE.DoubleSide }), 'vc');
const texMat = (o, layer, tiles) => { const m = bendify(PBR(o), 'tex' + layer, { flat: [layer, tiles] }); m.defines.INDOOR = ''; return m; };
const ghostMat = c => bendify(new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: .42, depthWrite: false }), 'ghost', { basic: true });
/* shadows of leaves have to sway, and fall, with the leaves */
const LEAFDEPTH = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
LEAFDEPTH.onBeforeCompile = s => { Object.assign(s.uniforms, U); s.vertexShader = 'uniform vec4 uSea; attribute vec2 fx; attribute vec3 mt;\n' + WIND + SWAY + s.vertexShader.replace('#include <project_vertex>', 'if(gone()) transformed=vec3(0.); vec4 bw=modelMatrix*vec4(transformed,1.); bw.xyz=swayed(bw); vec4 mvPosition=viewMatrix*bw; gl_Position=projectionMatrix*mvPosition;'); };

const _c = new THREE.Color();
const dk = (c, a = .78) => '#' + _c.set(c).multiplyScalar(a).getHexString();
const lt = (c, a = .35) => '#' + _c.set(c).lerp(new THREE.Color('#fff'), a).getHexString();

function roundBox(w, h, d, r) {
  const g = new THREE.BoxGeometry(w, h, d, 3, 3, 3), p = g.attributes.position, n = g.attributes.normal;
  r = Math.min(r, w / 2 - .001, h / 2 - .001, d / 2 - .001);
  const H = [w / 2, h / 2, d / 2], a = [0, 0, 0], b = [0, 0, 0];
  for (let i = 0; i < p.count; i++) {
    a[0] = p.getX(i); a[1] = p.getY(i); a[2] = p.getZ(i);
    let L = 0;
    for (let k = 0; k < 3; k++) {
      const s = Math.sign(a[k]) || 1, full = Math.abs(a[k]) > H[k] * .9;
      b[k] = s * (H[k] - r); a[k] = full ? s : 0; L += a[k] * a[k];
    }
    L = Math.sqrt(L) || 1;
    p.setXYZ(i, b[0] + a[0] / L * r, b[1] + a[1] / L * r, b[2] + a[2] / L * r);
    n.setXYZ(i, a[0] / L, a[1] / L, a[2] / L);
  }
  return g;
}

/* y is the BOTTOM of box, cyl and cone, and the centre of sph, tor and custom shapes. */
const _h = { h: 0, s: 0, l: 0 };
/* guesses what a part is made of from its colour, so most furniture needs no notes: browns are wood, greys are stone, small gold bits are metal */
function stuff(c, o, base) {
  if (base && base[0] === '!') return base.slice(1); if (c.isColor) return base || 'paint'; _c.set(c).getHSL(_h, THREE.SRGBColorSpace); const { h, s, l } = _h;
  if (o.glow > .4) return 'smooth'; if (c === GOLD && !o.sway) return base === 'cloth' ? 'cloth' : 'metal'; if (o.sway && h > .17 && h < .47 && s > .2) return 'leaf';
  if (h > .035 && h < .115 && s > .2 && s < .62 && l > .15 && l < .72) return 'wood'; if (s < .16 && l > .35 && l < .9) return 'rock'; return base || 'paint';
}
/* texture coordinates in metres, with the grain running along the longest side */
function metres(g, kind) {
  const p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2); g.computeBoundingBox(); const b = g.boundingBox, d = [b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z], long = d.indexOf(Math.max(...d)), old = g.attributes.uv, R = Math.max(d[0], d[2]) / 2;
  for (let i = 0; i < p.count; i++) {
    const P = [p.getX(i), p.getY(i), p.getZ(i)], N = [Math.abs(n.getX(i)), Math.abs(n.getY(i)), Math.abs(n.getZ(i))]; let u, v;
    if (kind === 'round' && N[1] < .8) { u = old.getX(i) * Math.max(1, Math.round(R * 6.283)); v = P[1]; } else { const ax = N[0] > N[1] && N[0] > N[2] ? 0 : N[1] > N[2] ? 1 : 2, a = (ax + 1) % 3, c = (ax + 2) % 3; if (a === long) { v = P[a]; u = P[c]; } else { v = P[c]; u = P[a]; } }
    uv[i * 2] = u; uv[i * 2 + 1] = v;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}
let partN = 0;
class Kit {
  constructor(m) { this.p = []; this.m = m; }
  add(g, c, x = 0, y = 0, z = 0, o = {}) {
    if (!g.index) { const n = g.attributes.position.count; g.setIndex([...Array(n).keys()]); }
    if (!g.userData.uv) metres(g, /Lathe|Cone|Cylinder/.test(g.type) ? 'round' : '');
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(o.rx || 0, o.ry || 0, o.rz || 0)),
      new THREE.Vector3(o.sx || 1, o.sy || 1, o.sz || 1));
    g.applyMatrix4(m);
    this.p.push({ g, c: new THREE.Color(c), glow: o.glow || 0, sway: o.sway || 0, layer: LAYER[o.m || stuff(c, o, this.m)], kind: o.kind || (this.m === '!skin' ? 5 : 0), rnd: o.rnd ?? (partN = (partN + .618034) % 1) });
    return this;
  }
  box(w, h, d, c, x = 0, y = 0, z = 0, o = {}) { return this.add(roundBox(w, h, d, o.r ?? .06), c, x, y + h / 2, z, o); }
  cyl(a, b, h, c, x = 0, y = 0, z = 0, o = {}) {
    // soft-edged cylinder, a = top radius, b = bottom radius
    const e = Math.min(o.r ?? .05, h / 2.2, Math.max(a, b) * .6), V = (r, t) => new THREE.Vector2(Math.max(r, 0), t - h / 2);
    const pts = [V(0, 0), V(b - e, 0), V(b - e * .3, e * .3), V(b, e), V(a, h - e), V(a - e * .3, h - e * .3), V(a - e, h), V(0, h)];
    return this.add(new THREE.LatheGeometry(pts, o.n || 16), c, x, y + h / 2, z, o);
  }
  sph(r, c, x = 0, y = 0, z = 0, o = {}) { return this.add(new THREE.SphereGeometry(r, o.n || 16, Math.ceil((o.n || 16) * .7)), c, x, y, z, o); }
  cone(r, h, c, x = 0, y = 0, z = 0, o = {}) { return this.add(new THREE.ConeGeometry(r, h, o.n || 16, 1), c, x, y + h / 2, z, o); }
  tor(r, t, c, x = 0, y = 0, z = 0, o = {}) { return this.add(new THREE.TorusGeometry(r, t, 8, o.n || 20, o.arc || Math.PI * 2), c, x, y, z, o); }
  star(r, t, c, x = 0, y = 0, z = 0, o = {}) {
    const s = new THREE.Shape(), N = o.pts || 5;
    for (let i = 0; i <= N * 2; i++) { const a = i / N * Math.PI + Math.PI / 2, q = i % 2 ? r * .52 : r; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); }
    const g = new THREE.ExtrudeGeometry(s, { depth: t, bevelSize: r * .12, bevelThickness: t * .35, bevelSegments: 2 });
    g.translate(0, 0, -t / 2); return this.add(g, c, x, y, z, o);
  }
  /* triangular prism, for gables: width along x, height along y, depth along z */
  prism(w, h, d, c, x, y, z, o = {}) {
    const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, h); s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }); g.translate(0, 0, -d / 2);
    return this.add(g, c, x, y, z, o);
  }
  /* rows of separate roof tiles down one slope. (x, y, z) is the ridge, s the side, a the slope */
  tiles(w, L, rows, cols, x, y, z, s, a, seed) {
    const r = rng(seed * 31 + cols), tw = w / cols, th = L / rows, g0 = new THREE.BoxGeometry(tw * .965, .055, th * 1.5);
    for (let i = 0; i < rows; i++) for (let j = 0; j < cols + (i % 2); j++) { const half = i % 2 && (j === 0 || j === cols), X = -w / 2 + (j + (i % 2 ? 0 : .5)) * tw + (half ? (j ? -tw / 4 : tw / 4) : 0), q = (i + .62) * th + r() * .015, v = .80 + r() * .22, g = g0.clone(); if (half) g.scale(.5, 1, 1);
      this.add(g, new THREE.Color(v, v * (.98 + r() * .03), v * (.97 + r() * .05)), x + X, y - Math.sin(a) * q + .03 * Math.cos(a), z + s * (Math.cos(a) * q + .03 * Math.sin(a)), { rx: s * (a - .055 + r() * .012), m: 'slate' }); }
    return this;
  }
  /* a branch between two points */
  limb(a, b, r0, r1, c, o = {}) { const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A), L = d.length(), g = new THREE.CylinderGeometry(r1, r0, L, o.n || 7, 1, true); metres(g, 'round'); g.userData.uv = 1; g.translate(0, L / 2, 0); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); return this.add(g, c, ...a, { m: 'bark', ...o }); }
  /* a cloud of real leaves around a centre. each leaf is a small folded blade and keeps the light of the whole crown */
  leaves(n, c, x, y, z, R, o = {}) {
    const r = rng((x * 91 + y * 57 + z * 33 + n) | 0 || 5), P = new Float32Array(n * 12), N = new Float32Array(n * 12), C = new Float32Array(n * 12), T = new Float32Array(n * 4), I = new Uint32Array(n * 6), uv = new Float32Array(n * 8), size = o.size || .1, col = new THREE.Color(c), v = new THREE.Vector3(), d = new THREE.Vector3(), s = new THREE.Vector3(), up = new THREE.Vector3(), q = new THREE.Color(), hs = {};
    for (let i = 0; i < n; i++) {
      v.set(r() * 2 - 1, r() * 2 - 1, r() * 2 - 1).normalize(); if (v.y < -.35) v.y *= -.6; const k = .62 + .42 * Math.sqrt(r()); d.set(r() * 2 - 1, r() * 1.6 - 1.1, r() * 2 - 1).addScaledVector(v, .8).normalize(); s.set(r() - .5, r() - .5, r() - .5).cross(d).normalize(); up.crossVectors(s, d);
      const cx = x + v.x * R * k * (o.sx || 1), cy = y + v.y * R * k * (o.sy || .85), cz = z + v.z * R * k * (o.sz || 1), L = size * (.7 + r() * .7), W = L * (o.w || .36), rn = r(); col.getHSL(hs); q.setHSL(hs.h + (r() - .5) * .035, hs.s * (.85 + r() * .25), hs.l * (.62 + r() * .55) * (.55 + .45 * (k - .4) / .6));
      [[-L * .5, 0, 0], [0, W, .12], [0, -W, .12], [L * .5, 0, -.05]].forEach(([a, b, h], j) => { const e = (i * 4 + j) * 3; P[e] = cx + d.x * a + s.x * b + up.x * h * L; P[e + 1] = cy + d.y * a + s.y * b + up.y * h * L; P[e + 2] = cz + d.z * a + s.z * b + up.z * h * L; const nx = v.x + up.x * .35, ny = v.y + .25 + up.y * .35, nz = v.z + up.z * .35, l = Math.hypot(nx, ny, nz) || 1; N[e] = nx / l; N[e + 1] = ny / l; N[e + 2] = nz / l; C[e] = q.r; C[e + 1] = q.g; C[e + 2] = q.b; T[i * 4 + j] = rn; });
      I.set([0, 1, 2, 1, 3, 2].map(e => e + i * 4), i * 6);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(new THREE.BufferAttribute(I, 1)); g.userData = { uv: 1, col: C, rnd: T }; this.leafy = true;
    return this.add(g, c, 0, 0, 0, { m: 'leaf', kind: 1, sway: .6, ...o, sx: 1, sy: 1, sz: 1 });
  }
  /* one fir bough: a drooping stem with a fringe of needles */
  bough(c, y, a, L, sway, r) {
    const n = 26, P = [], N = [], C = [], T = [], I = [], col = new THREE.Color(c), dx = Math.cos(a), dz = Math.sin(a), rn = r();
    for (let i = 0; i < n; i++) { const t = (i + r()) / n, s = i % 2 ? 1 : -1, R = L * (.12 + .88 * t), Y = y - t * t * L * .30 + (r() - .5) * .05, l = (.17 + r() * .06) * (1 - t * .45) * (.6 + L * .6), px = dx * R, pz = dz * R, sx = -dz * s, sz = dx * s, ex = px + (dx * .75 + sx * .8) * l, ez = pz + (dz * .75 + sz * .8) * l, ey = Y - .05 + (r() - .4) * .05, w = .030, v = (.55 + .65 * t) * (.8 + r() * .4), e = P.length / 3;
      P.push(px - dx * w, Y, pz - dz * w, px + dx * w, Y + .012, pz + dz * w, ex + dx * w * .7, ey, ez + dz * w * .7, ex - dx * w * .7, ey - .02, ez - dz * w * .7); for (let j = 0; j < 4; j++) { N.push(dx * .55, .8, dz * .55); C.push(col.r * v, col.g * v, col.b * v); T.push(rn); } I.push(e, e + 1, e + 2, e, e + 2, e + 3); }
    const g = new THREE.BufferGeometry(), F = (a, q) => new THREE.Float32BufferAttribute(a, q); g.setAttribute('position', F(P, 3)); g.setAttribute('normal', F(N, 3)); g.setAttribute('uv', F(new Array(n * 8).fill(0), 2)); g.setIndex(I); g.userData = { uv: 1, col: C, rnd: T }; return this.add(g, c, 0, 0, 0, { m: 'leaf', kind: 2, sway });
  }
  geo() {
    let nv = 0, ni = 0; for (const { g } of this.p) { nv += g.attributes.position.count; ni += g.index.count; }
    const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), C = new Float32Array(nv * 3), F = new Float32Array(nv * 2), T = new Float32Array(nv * 2), M = new Float32Array(nv * 3), I = new Uint32Array(ni), ends = [];
    let v = 0, i = 0;
    for (const { g, c, glow, sway, layer, kind, rnd } of this.p) {
      const n = g.attributes.position.count;
      P.set(g.attributes.position.array, v * 3); T.set(g.attributes.uv.array, v * 2); const lc = g.userData.col, lr = g.userData.rnd; N.set(g.attributes.normal.array, v * 3);
      for (let k = 0; k < n; k++) { C[(v + k) * 3] = c.r; C[(v + k) * 3 + 1] = c.g; C[(v + k) * 3 + 2] = c.b; F[(v + k) * 2] = glow; F[(v + k) * 2 + 1] = sway; M[(v + k) * 3] = layer; M[(v + k) * 3 + 1] = kind; M[(v + k) * 3 + 2] = lr ? lr[k] : rnd; }
      if (lc) C.set(lc, v * 3);
      for (const q of g.index.array) I[i++] = q + v;
      v += n; ends.push(i); g.dispose();
    }
    const G = new THREE.BufferGeometry();
    G.setAttribute('position', new THREE.BufferAttribute(P, 3)); G.setAttribute('normal', new THREE.BufferAttribute(N, 3));
    G.setAttribute('color', new THREE.BufferAttribute(C, 3)); G.setAttribute('fx', new THREE.BufferAttribute(F, 2));
    G.setAttribute('uv', new THREE.BufferAttribute(T, 2)); G.setAttribute('mt', new THREE.BufferAttribute(M, 3)); G.userData.leafy = this.p.some(p => p.sway > 0);
    G.setIndex(new THREE.BufferAttribute(I, 1)); G.computeBoundingBox(); G.computeBoundingSphere(); G.userData.ends = ends;
    return G;
  }
  mesh(m = MAT, shadow = true) { const q = new THREE.Mesh(this.geo(), m); return dress(q, shadow); }
}

function dress(q, shadow = true) { q.castShadow = shadow; q.receiveShadow = true; q.frustumCulled = false; if (q.geometry.userData.leafy) q.customDepthMaterial = LEAFDEPTH; return q; }
function canvasTex(w, h, draw, rx = 1, ry = 1) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
/* repeatable random numbers, so the planet looks the same each visit */
function rng(s) { return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t;
const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
