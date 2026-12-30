/* Drawing: the scene is rendered in high range, then given soft contact shadows, a little glow and a filmic finish.
   Slower machines step down one level at a time, and fall back to drawing straight to the screen. */
const Gfx = {
  level: 2, exposure: 1, t: null,
  LEVELS: [{ n: 'Light', px: 1, grass: .3, post: false, shadow: 1024 }, { n: 'Balanced', px: 1.25, grass: .6, post: true, ao: false, msaa: 2, shadow: 2048 }, { n: 'Full', px: 1.75, grass: 1, post: true, ao: true, msaa: 4, shadow: 2048 }],
  get q() { return this.LEVELS[this.level]; },
  init() {
    renderer.toneMapping = THREE.ACESFilmicToneMapping; const gl = renderer.getContext(); this.ok = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.sc = new THREE.Scene(); this.sc.add(this.quad);
    const M = (fs, u, screen) => new THREE.ShaderMaterial({ uniforms: u, depthTest: false, depthWrite: false, toneMapped: !!screen, vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: 'varying vec2 v;\n' + fs }), T = () => ({ value: null }), V2 = () => ({ value: new THREE.Vector2() });
    this.down = M('uniform sampler2D a; uniform vec2 px; uniform float cut; void main(){ vec3 c=vec3(0.); for(int i=0;i<4;i++){ vec2 o=vec2(i%2==0?-1.:1.,i<2?-1.:1.); c+=min(texture2D(a,v+o*px).rgb,vec3(12.)); } c*=.25; if(cut>0.){ float l=max(c.r,max(c.g,c.b)); c*=max(0.,l-cut)/max(l,.001); } gl_FragColor=vec4(c,1.); }', { a: T(), px: V2(), cut: { value: 0 } });
    this.upM = M('uniform sampler2D a; uniform vec2 px; void main(){ vec3 c=texture2D(a,v).rgb*4.; for(int i=0;i<4;i++){ vec2 o=vec2(i%2==0?-1.:1.,i<2?-1.:1.); c+=texture2D(a,v+o*px).rgb*2.; } for(int i=0;i<4;i++){ vec2 o=i==0?vec2(1,0):i==1?vec2(-1,0):i==2?vec2(0,1):vec2(0,-1); c+=texture2D(a,v+o*px*1.6).rgb; } gl_FragColor=vec4(c/16.,1.); }', { a: T(), px: V2() }); this.upM.blending = THREE.AdditiveBlending; this.upM.transparent = true;
    this.aoM = M(`uniform highp sampler2D z; uniform vec2 px; uniform mat4 P,Q; float h(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
      vec3 at(vec2 u){ vec4 c=Q*vec4(u*2.-1.,texture2D(z,u).r*2.-1.,1.); return c.xyz/c.w; }
      void main(){ vec3 p=at(v); if(p.z<-70.){ gl_FragColor=vec4(1.); return; } vec3 r=at(v+vec2(px.x,0.)),l=at(v-vec2(px.x,0.)),t=at(v+vec2(0.,px.y)),b=at(v-vec2(0.,px.y)); vec3 dx=abs(r.z-p.z)<abs(p.z-l.z)?r-p:p-l, dy=abs(t.z-p.z)<abs(p.z-b.z)?t-p:p-b; vec3 n=normalize(cross(dx,dy));
        float o=0.,a=h(gl_FragCoord.xy)*6.283; float R=.62*P[1][1]*.5/-p.z; for(int i=0;i<11;i++){ float f=(float(i)+.5)/11.; float g=a+float(i)*2.39996; vec3 q=at(v+vec2(cos(g)*P[0][0]/P[1][1],sin(g))*R*sqrt(f))-p; float d=length(q); o+=max(dot(q/max(d,1e-4),n)-.12,0.)*smoothstep(1.1,.2,d); } gl_FragColor=vec4(clamp(1.-o/11.*2.1,0.,1.)); }`, { z: T(), px: V2(), P: { value: new THREE.Matrix4() }, Q: { value: new THREE.Matrix4() } });
    this.out = M(`uniform sampler2D a,b,o; uniform vec2 px; uniform float ao,glow,flat_; float d(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))))-.5; }
      void main(){ vec3 c=texture2D(a,v).rgb; if(ao>0.){ float s=0.; for(int x=0;x<4;x++) for(int y=0;y<4;y++) s+=texture2D(o,v+(vec2(x,y)-1.5)*px).r; s/=16.; c*=mix(vec3(1.),mix(vec3(.10,.09,.13),vec3(1.),s),ao); }
        c+=texture2D(b,v).rgb*glow; float l=dot(c,vec3(.2126,.7152,.0722)); c=max(mix(vec3(l),c,1.16),0.); vec2 q=v-.5; c*=1.-dot(q,q)*.42; gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.rgb+=d(gl_FragCoord.xy)/255.; }`, { a: T(), b: T(), o: T(), px: V2(), ao: { value: 0 }, glow: { value: .1 } }, true);
  },
  resize(w, h) {
    const q = this.q; if (this.t) { this.t.depthTexture?.dispose(); this.t.dispose(); this.aoT?.dispose(); this.b.forEach(x => x.dispose()); this.t = null; } if (!q.post || !this.ok) return;
    const O = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false }; this.t = new THREE.WebGLRenderTarget(w, h, { ...O, depthBuffer: true, samples: q.msaa }); if (q.ao) { this.t.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); this.aoT = new THREE.WebGLRenderTarget(w >> 1, h >> 1, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false }); } else this.aoT = null;
    this.b = []; for (let i = 1; i <= 5; i++) this.b.push(new THREE.WebGLRenderTarget(Math.max(2, w >> i), Math.max(2, h >> i), O));
  },
  pass(m, to) { this.quad.material = m; renderer.setRenderTarget(to); renderer.render(this.sc, this.cam); },
  draw(scene, cam, o = {}) {
    renderer.toneMappingExposure = this.exposure; if (!this.t) { renderer.setRenderTarget(null); renderer.render(scene, cam); return; }
    const ac = renderer.autoClear, t = this.t; renderer.setRenderTarget(t); renderer.render(scene, cam); renderer.autoClear = false; let src = t;
    this.b.forEach((x, i) => { const u = this.down.uniforms; u.a.value = src.texture; u.px.value.set(.5 / src.width, .5 / src.height); u.cut.value = i ? 0 : .9 / this.exposure; this.pass(this.down, x); src = x; });
    for (let i = this.b.length - 1; i > 0; i--) { const u = this.upM.uniforms; u.a.value = this.b[i].texture; u.px.value.set(1 / this.b[i].width, 1 / this.b[i].height); this.pass(this.upM, this.b[i - 1]); }
    const u = this.out.uniforms; if (this.aoT && o.ao !== 0) { const a = this.aoM.uniforms; a.z.value = t.depthTexture; a.px.value.set(1 / t.width, 1 / t.height); a.P.value.copy(cam.projectionMatrix); a.Q.value.copy(cam.projectionMatrixInverse); this.pass(this.aoM, this.aoT); u.o.value = this.aoT.texture; u.px.value.set(1 / this.aoT.width, 1 / this.aoT.height); u.ao.value = .9; } else u.ao.value = 0;
    u.a.value = t.texture; u.b.value = this.b[0].texture; u.glow.value = o.glow ?? .16; this.pass(this.out, null); renderer.autoClear = ac;
  },
};

/* thousands of separate grass blades, bent by the wind and pushed aside as you walk */
const Grass = {
  N: 52000, masks: {}, mask: { value: null },
  init() {
    const n = this.N, g = new THREE.InstancedBufferGeometry(), P = [], I = [], r = rng(99), w = [1, .86, .6, 0], y = [0, .38, .74, 1]; for (let i = 0; i < 3; i++) P.push(-w[i], y[i], 0, w[i], y[i], 0); P.push(0, 1, 0); for (let i = 0; i < 2; i++) I.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); I.push(4, 5, 6);
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(21).fill(0).map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setIndex(I);
    const s = new Float32Array(n * 4); for (let i = 0; i < n;) { const tuft = r() < .5, a = r() * 6.283, R = Math.sqrt(r()) * 16.6, x = Math.cos(a) * R, z = Math.sin(a) * R; for (let j = 0; j < (tuft ? 5 : 1) && i < n; j++) { const X = x + (tuft ? (r() - .5) * .16 : 0), Z = z + (tuft ? (r() - .5) * .16 : 0); s.set([X, Z, (tuft ? 1.15 : .8) * (.6 + r() * .6), r()], i++ * 4); } }
    g.setAttribute('seed', new THREE.InstancedBufferAttribute(s, 4)); g.instanceCount = n; this.g = g;
    const mask = this.mask, m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: .62 });
    m.onBeforeCompile = q => { Object.assign(q.uniforms, U, { uMask: mask });
      q.vertexShader = `attribute vec4 seed; uniform float uBend,uSnow; uniform vec3 uFocus,uMe; uniform vec4 uSea; uniform sampler2D uMask; varying float vH,vR; varying vec2 vP;\n` + NOISE + WIND + EDGE_GLSL + q.vertexShader
        .replace('#include <beginnormal_vertex>', `float an=seed.w*6.283*13.; vec2 fd=vec2(cos(an),sin(an)); vec3 objectNormal=normalize(vec3(fd.x*.35,1.,fd.y*.35));`)
        .replace('#include <begin_vertex>', `vec2 gp=seed.xy; float cl=nn(gp*.55)*.6+nn(gp*1.7)*.4; float sh=length(gp)-edgeR(gp); float H=.27*seed.z*(.55+.9*cl)*(uSea.x*1.+uSea.y*1.1+uSea.z*.95+uSea.w*.62)*smoothstep(.06,-.45,sh); H*=texture2D(uMask,gp/40.+.5).r; H*=1.-uSnow*step(.15,fract(seed.w*31.));
          float t=position.y; vH=t; vR=seed.w; vP=gp; vec2 sd=vec2(-fd.y,fd.x); vec2 b=blow(gp); vec2 lean=fd*(.10+.25*fract(seed.w*7.))*H*t*t+b*(.55+.25*sin(uT*3.+seed.w*50.))*H*t*t; vec2 aw=gp-uMe.xz; float dm=length(aw); lean+=aw/max(dm,.05)*smoothstep(.62,.1,dm)*H*1.3*t; float ll=length(lean); 
          vec3 transformed=vec3(gp.x+sd.x*position.x*.022*(1.+.5*fract(seed.w*3.))+lean.x,H*t-min(ll*ll/max(H,.02)*.45,H*t*.7),gp.y+sd.y*position.x*.022*(1.+.5*fract(seed.w*3.))+lean.y); if(H<.02) transformed=vec3(gp.x,-1.,gp.y);`)
        .replace('#include <project_vertex>', `vec4 bw=modelMatrix*vec4(transformed,1.); vec2 bd=bw.xz-uFocus.xz; bw.y-=uBend*dot(bd,bd); vec4 mvPosition=viewMatrix*bw; gl_Position=projectionMatrix*mvPosition;`);
      q.fragmentShader = `uniform float uSnow,uWet,uT; uniform vec4 uSea; uniform float uNight; varying float vH,vR; varying vec2 vP;\n` + LAMPS + NOISE + GRASSCOL + q.fragmentShader.replace('#include <color_fragment>', `vec3 gc=grassCol(vP); gc*=mix(.45,1.35,vH)*(.72+.56*fract(vR*57.)); gc=mix(gc,gc*vec3(1.5,1.25,.5)+vec3(.05,.035,0.),step(.90,fract(vR*91.))*.6); gc=mix(gc,vec3(.86,.9,.96),uSnow*(.72+.24*vH)); diffuseColor.rgb=gc*(1.-uWet*.2);`)
        .replace('#include <normal_fragment_maps>', 'normal=normalize(vNormal);').replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.62,.3,uWet);')
        .replace('#include <opaque_fragment>', `
          #if NUM_DIR_LIGHTS > 0
            float th=pow(saturate(dot(normalize(-vViewPosition),directionalLights[0].direction)*.5+.5),4.); outgoingLight+=gc*directionalLights[0].color*th*vH*.22;
          #endif
          outgoingLight+=min(gc,vec3(.38))*lampLight(vec3(vP.x,vH*.2,vP.y))*(.3+.8*vH);
          #include <opaque_fragment>`); };
    m.customProgramCacheKey = () => 'grass'; this.m = new THREE.Mesh(g, m); this.m.receiveShadow = true; this.m.frustumCulled = false; World.scene.add(this.m); this.set();
  },
  set() { if (this.g) this.g.instanceCount = this.N * Gfx.q.grass | 0; },
  /* where grass may not grow: 40 by 40 metres, four samples to a metre */
  paint(area, f) { const N = 160, d = new Uint8Array(N * N); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) d[j * N + i] = f((i + .5) / 4 - 20, (j + .5) / 4 - 20) * 255; const t = this.masks[area] ||= new THREE.DataTexture(d, N, N, THREE.RedFormat); t.image.data = d; t.magFilter = t.minFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; },
  tick() { this.m.visible = World.area !== 'room' && (World.area !== 'quest' || !!Quest.L?.grass); if (this.masks[World.area]) this.mask.value = this.masks[World.area]; },
};
const GRASSCOL = `vec3 grassCol(vec2 p){ float b=nn(p*.28)*.6+nn(p*1.1)*.4; float d=nn(p*.6+9.);
  vec3 sp=mix(vec3(.13,.29,.045),vec3(.24,.42,.07),b), su=mix(vec3(.085,.21,.03),vec3(.19,.31,.05),b), au=mix(vec3(.19,.20,.045),vec3(.36,.27,.08),b), wi=mix(vec3(.18,.19,.09),vec3(.30,.27,.15),b);
  vec3 c=sp*uSea.x+su*uSea.y+au*uSea.z+wi*uSea.w; return mix(c,c*vec3(1.3,1.05,.7),smoothstep(.6,.85,d)*.5); }\n`;
