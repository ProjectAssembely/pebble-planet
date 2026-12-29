/* The two characters: you, and Pip the builder. Both are built from the kit with separate limbs so they can move. */
function makePerson(o) {
  const g = new THREE.Group(), body = new THREE.Group(), P = { g, body, t: Math.random() * 9, walk: 0, act: null, actT: 0, hop: 0, face: 0, speed: 0 };
  g.add(body);
  const part = (f, x = 0, y = 0, z = 0, parent = body) => { const k = new Kit('!skin'); f(k); const m = k.mesh(); m.position.set(x, y, z); parent.add(m); return m; };
  P.torso = part(o.torso);
  P.head = part(o.head, 0, o.neck, 0);
  const lids = k => { for (const s of [-1, 1]) k.sph(.062, o.skin, s * o.eye[0], o.eye[1], o.eye[2] + .012, { sy: 1.5, sz: .75, n: 10 }); };
  P.lids = part(lids, 0, 0, 0, P.head); P.lids.visible = false; P.lids.castShadow = false;
  P.arms = [-1, 1].map(s => part(k => o.arm(k, s), s * o.sh[0], o.sh[1], 0));
  P.legs = [-1, 1].map(s => part(k => o.leg(k, s), s * o.hip[0], o.hip[1], 0));
  P.tools = {};
  for (const [n, f] of Object.entries(o.tools || {})) { const m = part(f, 0, -.24, .06, P.arms[1]); m.visible = false; P.tools[n] = m; }
  P.hold = new THREE.Group(); P.hold.position.set(0, o.neck + o.top, 0); body.add(P.hold);
  g.scale.setScalar(o.scale || 1);
  return P;
}
function faceKit(k, o) {
  for (const s of [-1, 1]) {
    k.sph(.055, DARK, s * o.eye[0], o.eye[1], o.eye[2], { sy: 1.55, sz: .6, n: 12 });
    k.sph(.02, WHITE, s * o.eye[0] + .016, o.eye[1] + .038, o.eye[2] + .03, { n: 7 });
    k.sph(.07, o.blush, s * (o.eye[0] + .1), o.eye[1] - .125, o.eye[2] - .045, { sy: .6, sz: .3, n: 10 });
  }
}
function makePlayer({ hair = '#7a4a35', trim = '#ff7d6b', suit = '#fff6e2', hat = 'none' } = {}) {
  const skin = '#ffd9b8', eye = [.15, .27, .375];
  return makePerson({
    skin, eye, neck: .56, top: .85, sh: [.21, .53], hip: [.1, .2],
    torso(k) { k.cyl(.17, .245, .4, suit, 0, .16, 0, { r: .1 }); k.cyl(.235, .25, .06, trim, 0, .2, 0, { r: .02 }); k.tor(.15, .05, trim, 0, .56, 0, { rx: 1.57 }); k.star(.07, .03, GOLD, 0, .4, .2); k.box(.28, .28, .14, '#2fb5a3', 0, .26, -.22, { r: .06 }); },
    head(k) {
      k.sph(.42, skin, 0, .3, 0, { sy: .92, n: 24 }); faceKit(k, { eye, blush: '#ff9f8f' }); k.sph(.035, '#f7b590', 0, .2, .41, { n: 8 }); k.tor(.06, .014, '#a8483f', 0, .145, .385, { arc: 3.14, rz: 3.14, rx: .2, n: 10 });
      k.sph(.45, hair, 0, .39, -.07, { sy: .92, n: 22, rx: -.35 }); // cap of hair
      for (const [x, y, z, r] of [[-.27, .57, .19, .13], [-.09, .62, .24, .14], [.13, .6, .23, .13], [.31, .5, .13, .12], [-.36, .4, .1, .13], [.38, .3, .02, .12], [-.4, .26, 0, .12]]) k.sph(r, lt(hair, .08), x, y, z, { n: 12 });
      k.sph(.09, hair, .04, .8, -.05, { sy: 1.4, rz: -.4, n: 10 });
      for (const s of [-1, 1]) k.sph(.08, trim, s * .43, .28, -.02, { sx: .6, n: 10 });
      hatKit(k, hat, trim);
    },
    arm(k, s) { k.cyl(.06, .075, .22, suit, s * .03, -.22, 0, { r: .04, rz: s * .15 }); k.cyl(.078, .078, .05, trim, s * .045, -.24, 0, { r: .02 }); k.sph(.078, skin, s * .05, -.27, 0, { n: 10 }); },
    leg(k) { k.cyl(.085, .08, .16, suit, 0, -.12, 0, { r: .03 }); k.box(.17, .11, .25, trim, 0, -.2, .035, { r: .05 }); },
    tools: {
      rod(k) { k.limb([.05, -.03, 0], [.05, -.22, .38], .034, .03, '#5b4030', { m: 'wood', n: 9 }); k.limb([.05, -.2, .34], [.05, -.72, 1.42], .02, .006, '#b98a52', { m: 'wood' }); k.cyl(.05, .05, .05, '#8d949c', .09, -.17, .2, { rz: 1.57, n: 12, m: 'metal', r: .01 }); },
      hoe(k) { k.cyl(.028, .028, .9, WOOD, .05, -.5, .1, { rx: 1.25, n: 7 }); k.box(.2, .06, .22, STONE, .05, -.24, .54, { rx: .5, r: .02 }); },
      can(k) { k.cyl(.13, .15, .2, '#5bb8f0', .05, -.2, .2, { r: .03 }); k.cyl(.025, .04, .28, '#5bb8f0', .05, -.17, .4, { rx: .95, n: 7 }); k.cyl(.07, .04, .05, GOLD, .05, .02, .53, { rx: .95, n: 9 }); k.tor(.1, .02, GOLD, .05, .02, .2, { arc: 3.14, ry: 1.57 }); },
    },
  });
}
function makePip() {
  const skin = '#d99a6c', shirt = '#ffd95a', over = '#2f7fa8', hat = '#ff8f3c', eye = [.13, .27, .33];
  return makePerson({
    skin, eye, neck: .46, top: .72, sh: [.29, .46], hip: [.13, .17], scale: .86,
    torso(k) { k.sph(.31, over, 0, .34, 0, { sy: .92, n: 20 }); k.sph(.3, shirt, 0, .42, -.015, { sy: .72, n: 18 }); k.box(.3, .24, .08, over, 0, .29, .26, { r: .05, rx: -.12 }); k.box(.14, .1, .05, lt(over, .2), 0, .33, .295, { r: .02 }); for (const s of [-1, 1]) { k.box(.055, .24, .05, over, s * .13, .42, .22, { rx: -.6, r: .02 }); k.sph(.028, GOLD, s * .13, .49, .28, { n: 7 }); } k.tor(.3, .045, '#8a5636', 0, .235, 0, { rx: 1.57 }); k.box(.1, .16, .08, '#8a5636', .28, .13, .08, { r: .03 }); k.cyl(.018, .018, .16, '#ff5d5d', .28, .2, .08, { n: 6, r: .004 }); },
    head(k) {
      k.sph(.37, skin, 0, .26, 0, { sy: .9, n: 24 }); faceKit(k, { eye, blush: '#ff8f70' });
      k.sph(.095, '#f0a878', 0, .2, .37, { n: 12 });
      for (const s of [-1, 1]) { k.sph(.1, CREAM, s * .085, .115, .345, { sy: .55, sz: .55, rz: s * -.35, n: 10 }); k.sph(.055, CREAM, s * .18, .1, .315, { sy: .55, sz: .6, rz: s * .4, n: 8 }); k.box(.11, .035, .04, CREAM, s * .14, .385, .325, { r: .015, rz: s * -.15 }); k.sph(.085, skin, s * .37, .24, 0, { sx: .6, n: 10 }); }
      k.sph(.385, hat, 0, .36, -.02, { sy: .82, n: 22, rx: -.12 }); k.cyl(.44, .45, .045, hat, 0, .385, .045, { r: .02, n: 24, sz: 1.08 }); k.box(.1, .1, .62, lt(hat, .3), 0, .6, -.03, { r: .045 }); k.star(.075, .03, WHITE, 0, .54, .32, { rx: -.35 });
    },
    arm(k, s) { k.cyl(.07, .075, .16, shirt, s * .02, -.17, 0, { r: .04, rz: s * .15 }); k.sph(.085, skin, s * .04, -.23, 0, { n: 10 }); },
    leg(k) { k.cyl(.1, .09, .12, over, 0, -.08, 0, { r: .03 }); k.box(.19, .12, .27, '#8a5636', 0, -.17, .035, { r: .05 }); },
    tools: {
      hammer(k) { k.cyl(.026, .03, .5, WOOD, .02, -.25, .2, { rx: 1.3, n: 7 }); k.box(.12, .16, .3, STONE, .02, -.02, .42, { r: .03, rx: 1.3 }); },
      brush(k) { k.cyl(.022, .022, .6, WOOD, .02, -.26, .24, { rx: 1.2, n: 7 }); k.cyl(.09, .09, .34, '#ff9ec4', .02, -.06, .5, { rz: 1.57, r: .04 }); },
      box(k) { k.box(.3, .2, .16, '#ff5d5d', 0, -.24, 0, { r: .04 }); k.tor(.07, .02, DARK, 0, -.03, 0, { arc: 3.14 }); },
    },
  });
}
/* act: null | hammer | brush | hoe | water | lift | cheer | wave | talk */
function setTool(P, n) { for (const k in P.tools) P.tools[k].visible = k === n; }
function animPerson(P, dt) {
  P.t += dt; P.actT += dt; P.walk += dt * P.speed * 3.4;
  const m = clamp(P.speed / 3, 0, 1), s = Math.sin(P.walk), [L, R] = P.arms, t = P.t, b = P.body;
  let d = P.face - P.g.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); P.g.rotation.y += d * Math.min(1, dt * 13);
  P.legs[0].rotation.x = s * .95 * m; P.legs[1].rotation.x = -s * .95 * m;
  L.rotation.set(-s * .8 * m, 0, -.12 - Math.sin(t * 2) * .03); R.rotation.set(s * .8 * m, 0, .12 + Math.sin(t * 2) * .03);
  P.hop = Math.max(0, P.hop - dt * 2.2);
  b.position.y = Math.abs(Math.cos(P.walk)) * .055 * m + Math.sin(P.hop * Math.PI) * .45; b.rotation.set(m * .1, 0, s * .045 * m);
  b.scale.set(1, 1 + Math.sin(t * 2.4) * .012, 1);
  P.head.rotation.set(-m * .06, Math.sin(t * .6) * .1 * (1 - m), s * .04 * m);
  const a = P.act, q = P.actT;
  if (a === 'hammer') { const w = (q * 2.6) % 1; R.rotation.x = w < .65 ? mix(-.5, -2.5, w / .65) : mix(-2.5, -.45, (w - .65) / .35); b.rotation.x = w < .65 ? -.05 : .16; }
  if (a === 'brush') { R.rotation.x = -1.7 + Math.sin(q * 7) * .75; R.rotation.z = Math.sin(q * 3) * .3; b.rotation.y = Math.sin(q * 3) * .15; }
  if (a === 'hoe') { const w = (q * 1.9) % 1; R.rotation.x = L.rotation.x = w < .6 ? mix(-.7, -2.4, w / .6) : mix(-2.4, -.6, (w - .6) / .4); L.rotation.z = .5; b.rotation.x = w < .6 ? -.08 : .22; }
  if (a === 'water') { R.rotation.x = -.95 + Math.sin(q * 6) * .08; L.rotation.x = -.8; L.rotation.z = .5; b.rotation.x = .12; }
  if (a === 'cast') { const w = q < .28 ? mix(-1.1, -2.7, q / .28) : mix(-2.7, -1, Math.min(1, (q - .28) / .2)); R.rotation.set(w, 0, -.1); L.rotation.set(w * .8, 0, .5); b.rotation.x = q < .28 ? -.12 : .14; }
  if (a === 'fish') { R.rotation.set(-1.1 + Math.sin(t * 1.6) * .03, 0, -.1); L.rotation.set(-.95, 0, .5); }
  if (a === 'reel') { R.rotation.set(-1.9 + Math.sin(q * 22) * .1, 0, -.1); L.rotation.set(-1.5 + Math.sin(q * 26) * .25, 0, .5); b.rotation.x = -.2; }
  if (a === 'lift') { L.rotation.set(-2.9, 0, .25); R.rotation.set(-2.9, 0, -.25); b.position.y += Math.abs(Math.sin(q * 6)) * .1; }
  if (a === 'cheer') { L.rotation.set(-2.7 + Math.sin(q * 14) * .25, 0, -.3); R.rotation.set(-2.7 - Math.sin(q * 14) * .25, 0, .3); b.position.y += Math.abs(Math.sin(q * 8)) * .22; }
  if (a === 'wave') { R.rotation.set(-2.6, 0, .35 + Math.sin(q * 10) * .35); }
  if (a === 'talk') { P.head.rotation.x = Math.sin(q * 9) * .05; R.rotation.x = -.5 + Math.sin(q * 4) * .2; }
  if (a === 'sit') { P.legs[0].rotation.x = P.legs[1].rotation.x = -1.4; }
  P.lids.visible = (t % 3.7) < .13;
}
