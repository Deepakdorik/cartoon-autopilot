// Our own 3D cartoon people. Everything is drawn from simple shapes in code, so it costs nothing and is all ours.
import * as THREE from 'three';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, k) => a + (b - a) * k;
export const ease = k => { k = clamp(k); return k * k * (3 - 2 * k); };
export const pop = k => { k = clamp(k); const c = 1.9; return 1 + (c + 1) * (k - 1) ** 3 + c * (k - 1) ** 2; }; // overshoots, then settles

const mats = new Map();
export function mat(color, more = {}) {
  const key = color + JSON.stringify(more);
  if (!mats.has(key)) mats.set(key, new THREE.MeshStandardMaterial({ color, roughness: .72, metalness: 0, ...more }));
  return mats.get(key);
}
export function mesh(geometry, material, parent, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
  if (parent) parent.add(m);
  return m;
}
export function paint(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}
const ball = (r, w = 28, h = 20) => new THREE.SphereGeometry(r, w, h);
const CLOTH = {
  check: (a, b) => paint(128, 128, (g, w, h) => { g.fillStyle = a; g.fillRect(0, 0, w, h); g.globalAlpha = .55; g.fillStyle = b; g.fillRect(0, 0, w, h * .4); g.fillRect(0, 0, w * .4, h); g.globalAlpha = 1; g.fillStyle = '#fff'; g.fillRect(0, h * .7, w, 4); g.fillRect(w * .7, 0, 4, h); }, [6, 5]),
  stripes: (a, b) => paint(64, 64, (g, w, h) => { g.fillStyle = a; g.fillRect(0, 0, w, h); g.fillStyle = b; g.fillRect(0, 0, w, h / 2); }, [1, 5]),
  flowers: (a, b) => paint(256, 256, (g, w, h) => { g.fillStyle = a; g.fillRect(0, 0, w, h); for (let i = 0; i < 9; i++) { const x = (i * 97 + 30) % w, y = (i * 61 + 34) % h; g.fillStyle = b; for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(x + Math.cos(k * 1.257) * 12, y + Math.sin(k * 1.257) * 12, 9, 0, 7); g.fill(); } g.fillStyle = '#ffe28a'; g.beginPath(); g.arc(x, y, 8, 0, 7); g.fill(); } }, [3, 3]),
};
const cloth = c => Array.isArray(c) ? new THREE.MeshStandardMaterial({ map: CLOTH[c[0]](c[1], c[2]), roughness: .85 }) : mat(c, { roughness: .85 });

let rosy; const blush = () => rosy ||= paint(64, 64, g => { const e = g.createRadialGradient(32, 32, 2, 32, 32, 31); e.addColorStop(0, '#fff'); e.addColorStop(1, '#000'); g.fillStyle = e; g.fillRect(0, 0, 64, 64); });
const R = .32; // head size
function shapeHead(geometry, grow = 1) {
  const p = geometry.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i) / R, y = p.getY(i) / R, z = p.getZ(i) / R;
    if (y < 0) { const k = (-y) ** 1.6; x *= 1 - .2 * k; z *= 1 - .1 * k; }
    x *= 1 + .07 * Math.exp(-((y + .28) ** 2) / .05);
    if (z > 0) z *= .97;
    p.setXYZ(i, x * R * grow, y * R * 1.04 * grow, z * R * .96 * grow);
  }
  geometry.computeVertexNormals();
  return geometry;
}
const scalp = (top, grow, tilt = 0) => { const g = shapeHead(new THREE.SphereGeometry(R, 36, 20, 0, Math.PI * 2, 0, top), grow); if (tilt) g.rotateX(tilt); return g; };

const HAIR = {
  short(h, m) { mesh(scalp(1.5, 1.07, -.42), m, h); for (const [x, y, z, s, r] of [[-.16, .27, .15, .09, .5], [-.05, .31, .17, .1, .2], [.07, .32, .16, .1, -.15], [.17, .27, .14, .09, -.5], [0, .36, .03, .11, 0]]) { const t = mesh(ball(s), m, h, x, y, z); t.scale.set(.8, 1.15, 1); t.rotation.z = r; } },
  bun(h, m, s) { mesh(scalp(1.5, 1.06, -.62), m, h); for (const k of [-1, 1]) { const f = mesh(ball(.17), m, h, k * .135, .285, .125); f.scale.set(1.05, .5, .72); f.rotation.z = -k * .55; } mesh(ball(.14), m, h, .02, .3, -.27); const band = mesh(new THREE.TorusGeometry(.085, .025, 10, 24), mat(s.accent || 0xff5da2), h, .02, .25, -.21); band.rotation.x = .9; },
  bald(h, m) { for (const k of [-1, 1]) { const f = mesh(ball(.13), m, h, k * .275, .02, -.08); f.scale.set(.5, 1.05, 1.15); } const b = mesh(ball(.24), m, h, 0, -.02, -.155); b.scale.set(1.12, .72, .72); for (const x of [-.07, 0, .07]) { const c = mesh(new THREE.CapsuleGeometry(.008, .12, 4, 8), m, h, x, .345, .02); c.rotation.set(-.6, 0, x * 5); } },
  plait(h, m, s) { mesh(scalp(1.5, 1.06, -.6), m, h); for (const k of [-1, 1]) { const f = mesh(ball(.19), m, h, k * .14, .28, .1); f.scale.set(1, .46, .8); f.rotation.z = -k * .62; } for (let i = 0; i < 6; i++) mesh(ball(.085 - i * .007), m, h, .1 + i * .022, -.12 - i * .1, -.27 + Math.min(i, 2) * .02); mesh(ball(.035), mat(s.accent || 0xff3d6e), h, .23, -.68, -.23); },
  curly(h, m) { mesh(scalp(1.5, 1.08, -.45), m, h); for (let i = 0; i < 34; i++) { const a = i * 2.4, y = .33 - (i / 34) * .46, r = Math.sqrt(Math.max(.02, .125 - y * y)) * 1.02; const z = Math.sin(a) * r - .05; if (z > .17 && y < .2) continue; mesh(ball(.1, 14, 10), m, h, Math.cos(a) * r, y, z); } },
  rollers(h, m) { mesh(scalp(1.5, 1.05, -.45), m, h); const pink = mat(0xff6fae, { roughness: .5 }); for (const [x, y, z, r] of [[0, .335, .1, 0], [0, .36, -.08, 0], [-.19, .275, .07, .7], [.19, .275, .07, -.7], [-.2, .26, -.12, .75], [.2, .26, -.12, -.75]]) { const c = mesh(new THREE.CylinderGeometry(.062, .062, .17, 18), pink, h, x, y, z); c.rotation.z = Math.PI / 2 + r; } },
  cap(h, m, s) { mesh(scalp(1.4, 1.045, -.5), m, h); const c = mat(s.capColor || 0x2b3f63); mesh(scalp(1.2, 1.12, -.1), c, h, 0, .03, 0); const v = mesh(new THREE.CylinderGeometry(.22, .22, .025, 28, 1, false, -Math.PI / 2, Math.PI), c, h, 0, .17, .2); v.rotation.y = -Math.PI / 2 + Math.PI / 2; v.rotation.x = .16; },
  thief(h) { const k = mat(0x2a2f3d, { roughness: .95 }); mesh(scalp(1.32, 1.09, -.16), k, h, 0, .02, 0); const rim = mesh(new THREE.TorusGeometry(R * 1.0, .038, 12, 40), mat(0x3d4558, { roughness: .95 }), h, 0, .155, .02); rim.rotation.x = Math.PI / 2 - .16; mesh(ball(.05), mat(0x3d4558), h, 0, .385, 0); const band = mesh(shapeHead(new THREE.SphereGeometry(R, 40, 14, 0, Math.PI * 2, Math.PI / 2 - .42, .5), 1.022), mat(0x1c2030, { roughness: .9 }), h); band.castShadow = false; const beard = mesh(shapeHead(new THREE.SphereGeometry(R, 40, 14, 0, Math.PI, Math.PI / 2 + .42, .75), 1.006), new THREE.MeshStandardMaterial({ color: 0x3a2a22, transparent: true, opacity: .38, roughness: .9 }), h); beard.castShadow = false; },
};

export const FACES = { //  brow height, brow tilt (+angry), upper lid, lower lid, smile, width, resting open, pupil
  neutral: [0, 0, .12, .02, .1, 1, 0, 1], happy: [.02, -.08, .1, .22, 1, 1.15, .12, 1.05], smug: [.01, .12, .42, .12, .8, 1, 0, 1],
  angry: [-.035, .5, .22, .1, -.6, 1.05, .15, .9], shocked: [.075, -.12, -.12, -.05, -.2, .8, .5, .62], scared: [.055, -.45, -.06, 0, -.7, 1.1, .22, .6],
  worried: [.03, -.38, .08, .05, -.45, .9, .03, .9], firm: [-.018, .3, .16, .08, -.12, .95, 0, 1], laugh: [.065, -.12, .2, .62, 1, 1.25, .62, 1.05], sly: [-.01, .28, .48, .16, .7, 1.1, .05, 1],
};

export function makePerson(s) {
  const root = new THREE.Group(), P = { root, spec: s, name: s.name };
  const skin = mat(s.skin, { roughness: .58 }), top = cloth(s.top), low = cloth(s.legs), hairM = mat(s.hair, { roughness: .5 });
  const girth = s.girth || 1, hipY = .6;
  const hips = new THREE.Group(); root.add(hips);
  const spine = new THREE.Group(); hips.add(spine);
  const belly = s.belly || 0;
  const pts = [[0, -.09], [.17, -.085], [.205, -.03], [.21 + belly * .5, .08], [.2 + belly, .2], [.195 + belly * .55, .34], [.19, .44], [.135, .52], [.07, .56], [0, .565]].map(([r, y]) => new THREE.Vector2(r * girth, y));
  const torso = mesh(new THREE.LatheGeometry(new THREE.SplineCurve(pts).getPoints(36), 36), top, spine); torso.scale.z = .8 + belly * 1.4;
  mesh(new THREE.CylinderGeometry(.075, .085, .14, 18), skin, spine, 0, .57, 0);
  if (s.vest) for (const k of [-1, 1]) { const a = mesh(ball(.085), skin, spine, k * .2 * girth, .455, 0); a.scale.set(1, 1, .9); }
  if (s.hood) { const t = mesh(new THREE.TorusGeometry(.13, .05, 12, 28), top, spine, 0, .54, -.03); t.rotation.x = 1.25; for (const k of [-1, 1]) mesh(new THREE.CapsuleGeometry(.009, .13, 4, 8), mat(0xffffff), spine, k * .055, .42, .165); }
  if (s.shawl) { const t = mesh(new THREE.TorusGeometry(.155 * girth, .07, 14, 32), cloth(s.shawl), spine, 0, .475, 0); t.rotation.x = 1.42; t.scale.set(1.22, 1, 1.15); for (const k of [-1, 1]) { const e = mesh(new THREE.CapsuleGeometry(.055, .24, 6, 12), cloth(s.shawl), spine, k * .09, .28, .19 + belly); e.rotation.z = k * .1; e.scale.z = .5; } }
  if (s.uniform) { for (const y of [.12, .24, .36]) mesh(ball(.013), mat(0xf3d060, { metalness: .5, roughness: .3 }), spine, 0, y, .175 + belly * .9); mesh(new THREE.BoxGeometry(.09, .035, .01), mat(0xf3d060), spine, .09, .38, .17); }
  if (s.skirt) { const len = s.skirt, sk = [[.2, .06], [.215, 0], [.235, -len * .4], [.255, -len * .75], [.275, -len], [.25, -len + .01]].map(([r, y]) => new THREE.Vector2(r * girth, y)); P.skirt = mesh(new THREE.LatheGeometry(sk, 36), low, hips); P.skirt.material.side = THREE.DoubleSide; P.skirt.scale.z = .85; }

  // head
  const neck = new THREE.Group(); neck.position.y = .6; spine.add(neck);
  const head = new THREE.Group(); head.position.y = .3; neck.add(head);
  const hs = s.headSize || 1; head.scale.setScalar(hs);
  mesh(shapeHead(ball(R, 48, 36)), skin, head);
  for (const k of [-1, 1]) { const e = mesh(ball(.075), skin, head, k * .315, -.01, -.01); e.scale.set(.45, 1, .75); if (s.earring) mesh(ball(.024), mat(0xffcf4a, { metalness: .7, roughness: .25 }), head, k * .33, -.095, .01); }
  const nose = mesh(ball(.05), mat(new THREE.Color(s.skin).multiplyScalar(.93).getHex(), { roughness: .5 }), head, 0, -.055, .315); nose.scale.set(...(s.nose || [1, .85, .8]));
  const eyes = [], er = .092;
  const white = mat(0xffffff, { roughness: .25 }), lidM = s.band ? mat(0x1c2030, { roughness: .9 }) : mat(new THREE.Color(s.skin).multiplyScalar(.9).getHex(), { roughness: .6 });
  P.eyeWhite = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .25, emissive: 0xffffff, emissiveIntensity: .06 });
  for (const k of [-1, 1]) {
    const e = new THREE.Group(); e.position.set(k * .112, .045, .238); e.scale.set(1, 1.12, .8); head.add(e);
    mesh(ball(er), P.eyeWhite, e).castShadow = false;
    const g = new THREE.Group(); e.add(g);
    const cap = (r, a, m) => { const c = new THREE.SphereGeometry(r, 24, 10, 0, Math.PI * 2, 0, a); c.rotateX(Math.PI / 2); const o = mesh(c, m, g); o.castShadow = false; return o; };
    cap(er * 1.012, .56, mat(s.iris || 0x4a2c17, { roughness: .2 })); const pupil = cap(er * 1.03, .34, mat(0x0b0708, { roughness: .1 }));
    const shine = mesh(ball(.014, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }), g, .026, .036, er * .99); const glint = mesh(ball(.007, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff }), g, -.03, -.028, er * .985); shine.castShadow = glint.castShadow = false;
    const lid = (flip) => { const c = new THREE.SphereGeometry(er * 1.075, 26, 12, 0, Math.PI * 2, 0, Math.PI / 2); if (flip) c.rotateX(Math.PI); const h = new THREE.Group(); e.add(h); mesh(c, lidM, h).castShadow = false; return h; };
    const up = lid(false), dn = lid(true);
    if (s.lashes) { const l = mesh(new THREE.TorusGeometry(er * 1.09, .009, 8, 26, Math.PI * .86), mat(0x140c0c), up, 0, 0, 0); l.rotation.set(Math.PI / 2, 0, Math.PI * .07); }
    const brow = new THREE.Group(); head.add(brow);
    const curve = new THREE.QuadraticBezierCurve3(V(-.075, -.008, -.012), V(0, .03, .012), V(.075, -.008, -.012));
    mesh(new THREE.TubeGeometry(curve, 14, s.browSize || .016, 8), mat(s.brow || s.hair), brow).castShadow = false;
    if (s.band) brow.visible = false;
    eyes.push({ g, up, dn, brow, k, pupil, shine, glint });
  }
  if (!s.band) for (const k of [-1, 1]) { const c = new THREE.Mesh(shapeHead(new THREE.SphereGeometry(R, 14, 12, Math.PI / 2 + k * .74 - .27, .54, Math.PI / 2 + .1, .46), 1.008), new THREE.MeshStandardMaterial({ color: 0xff6f5e, transparent: true, opacity: .3, alphaMap: blush(), roughness: .7, depthWrite: false })); c.renderOrder = 1; c.receiveShadow = true; head.add(c); } // rosy cheeks
  // mouth: a picture that lies on the curved face, so it can take any funny shape
  const mc = document.createElement('canvas'); mc.width = 320; mc.height = 240; const mg = mc.getContext('2d'), mt = new THREE.CanvasTexture(mc); mt.colorSpace = THREE.SRGBColorSpace;
  const mouth = new THREE.Mesh(shapeHead(new THREE.SphereGeometry(R, 32, 24, Math.PI / 2 - .74, 1.48, Math.PI / 2 + .1, 1.02), 1.012), new THREE.MeshStandardMaterial({ map: mt, transparent: true, roughness: .5 }));
  mouth.renderOrder = 2; head.add(mouth); let mouthKey = '';
  HAIR[s.hairStyle](head, hairM, s);
  if (s.bindi) { const b = mesh(ball(.018), mat(0xd3122c, { roughness: .3 }), head, 0, .165, .283); b.scale.z = .4; }
  if (s.glasses) { const gm = mat(s.glasses, { roughness: .3 }); for (const k of [-1, 1]) { mesh(new THREE.TorusGeometry(.112, .011, 10, 30), gm, head, k * .118, .04, .322); const a = V(k * .225, .05, .31), b2 = V(k * .325, .04, .02), arm = mesh(new THREE.CylinderGeometry(.008, .008, a.distanceTo(b2), 8), gm, head); arm.position.addVectors(a, b2).multiplyScalar(.5); arm.quaternion.setFromUnitVectors(V(0, 1, 0), b2.clone().sub(a).normalize()); } const b = mesh(new THREE.CylinderGeometry(.009, .009, .03, 8), gm, head, 0, .05, .333); b.rotation.z = Math.PI / 2; }
  let tache; if (s.moustache) { tache = new THREE.Group(); tache.position.set(0, -.118, .305); head.add(tache); for (const k of [-1, 1]) { const m = mesh(ball(.075), mat(s.moustache, { roughness: .6 }), tache, k * .062, 0, 0); m.scale.set(1.15, .42, .4); m.rotation.z = -k * .28; m.rotation.y = k * .3; } }
  const drop = mesh(ball(.03), mat(0x8fd8ff, { roughness: .1, transparent: true, opacity: .9 }), head, .23, .2, .2); drop.scale.y = 1.5; drop.visible = false;

  // limbs
  const limb = (r1, r2, m) => { const o = mesh(new THREE.CylinderGeometry(r2, r1, 1, 16), m, root); return o; }, joint = (r, m) => mesh(ball(r, 16, 12), m, root);
  const sleeve = s.bare ? skin : top, fore = s.longSleeve ? sleeve : skin, shin = s.shorts || s.skirt ? skin : low;
  const sides = [1, -1].map(k => {
    const hand = new THREE.Group(); root.add(hand); const palm = mesh(ball(.058, 16, 12), skin, hand, 0, .035, 0); palm.scale.set(.95, 1.05, .55);
    const fingers = [-.036, -.012, .012, .036].map(x => { const f = new THREE.Group(); f.position.set(x, .08, 0); hand.add(f); const a = mesh(new THREE.CapsuleGeometry(.0145, .038, 5, 10), skin, f, 0, .022, 0); return f; });
    const th = new THREE.Group(); th.position.set(-k * .045, .025, .012); th.rotation.z = k * .8; hand.add(th); mesh(new THREE.CapsuleGeometry(.017, .035, 5, 10), skin, th, 0, .022, 0);
    if (s.bangles) for (const y of [-.05, -.075]) { const b = mesh(new THREE.TorusGeometry(.046, .009, 8, 22), mat(y < -.06 ? 0xd61f3c : 0xffc93c, { metalness: .5, roughness: .3 }), hand, 0, y, 0); b.rotation.x = Math.PI / 2; }
    const shoe = new THREE.Group(); root.add(shoe); const b = mesh(ball(.09), mat(s.shoes), shoe, 0, .0, .045); b.scale.set(.82, .62, 1.35);
    return { k, up: limb(.054, .06, sleeve), lo: limb(.043, .05, fore), sh: joint(.066, sleeve), el: joint(.051, fore), hand, fingers, th, thigh: limb(.07, .088, low), shin: limb(.052, .066, shin), knee: joint(.067, shin === low ? low : skin), shoe };
  });
  if (s.skirt) for (const o of sides) o.thigh.visible = o.knee.visible = false;
  const Y = V(0, 1, 0), tmp = V(0, 0, 0);
  const span = (o, a, b) => { tmp.subVectors(b, a); const l = Math.max(.001, tmp.length()); o.position.copy(a).addScaledVector(tmp, .5); o.scale.y = l; o.quaternion.setFromUnitVectors(Y, tmp.divideScalar(l)); };
  const ik = (A, T, l1, l2, pole) => { const d = V(0, 0, 0).subVectors(T, A), n = clamp(d.length(), .06, l1 + l2 - .002); d.normalize(); const a = (l1 * l1 - l2 * l2 + n * n) / (2 * n), h = Math.sqrt(Math.max(0, l1 * l1 - a * a)), p = pole.clone().addScaledVector(d, -pole.dot(d)).normalize(); return [A.clone().addScaledVector(d, a).addScaledVector(p, h), A.clone().addScaledVector(d, n)]; };

  function drawMouth(open, smile, width, round) {
    const key = [open, smile, width, round].map(v => Math.round(v * 24)).join(); if (key === mouthKey) return; mouthKey = key;
    const g = mg, W = 320, cx = 160, cy = 118; g.clearRect(0, 0, W, 240);
    const w = 66 * width * (1 - round * .42), up = 7 + open * 20, dn = 7 + open * 74, bend = -smile * 24;
    const shape = grow => { g.beginPath(); g.moveTo(cx - w - grow, cy + bend); g.quadraticCurveTo(cx - w * .5, cy - up - grow, cx, cy - up * .8 - grow); g.quadraticCurveTo(cx + w * .5, cy - up - grow, cx + w + grow, cy + bend); g.quadraticCurveTo(cx + w * .62, cy + dn + grow, cx, cy + dn + grow); g.quadraticCurveTo(cx - w * .62, cy + dn + grow, cx - w - grow, cy + bend); g.closePath(); };
    g.lineJoin = g.lineCap = 'round';
    if (open < .05) { g.strokeStyle = s.lip || '#5a2320'; g.lineWidth = 9; g.beginPath(); g.moveTo(cx - w, cy + bend * .8); g.quadraticCurveTo(cx, cy - bend * 1.1, cx + w, cy + bend * .8); g.stroke(); }
    else {
      if (s.lip) { g.fillStyle = s.lip; shape(8); g.fill(); } else { g.fillStyle = '#5a2320'; shape(5); g.fill(); }
      g.save(); shape(0); g.clip(); g.fillStyle = '#4a0d16'; g.fillRect(0, 0, W, 240);
      g.fillStyle = '#f0697c'; g.beginPath(); g.ellipse(cx, cy + dn * .98, w * .62, dn * .46, 0, 0, 7); g.fill();
      g.fillStyle = '#fff'; g.beginPath(); g.ellipse(cx, cy - up * .85 + bend * .2, w * .84, 11 + open * 12, 0, 0, 7); g.fill(); g.restore();
    }
    mt.needsUpdate = true;
  }

  // Put the whole body into one pose. Nothing is remembered from earlier frames, so any frame can be made on its own.
  P.set = ({ at = [0, 0], y = 0, turn = 0, pose = {}, face = 'neutral', talk = 0, time = 0, look = [0, 0], gaze = null, sweat = 0, round = 0, dark = 0 }) => {
    const seed = s.name.length * 1.7 + s.name.charCodeAt(0), br = Math.sin(time * 2.2 + seed) * .006, f = typeof face === 'string' ? FACES[face] : face;
    root.visible = true; root.position.set(at[0], y + (pose.lift || 0), at[1]); root.rotation.set(pose.roll || 0, turn, pose.side || 0); root.scale.setScalar(s.size || 1);
    const crouch = pose.crouch || 0; let hy = 0, hp = 0;
    if (gaze) { const dx = gaze[0] - at[0], dz = gaze[2] - at[1], far = Math.hypot(dx, dz); let a = Math.atan2(dx, dz) - turn; a = Math.atan2(Math.sin(a), Math.cos(a)); hy = clamp(a * .62, -1.05, 1.05); const up = Math.atan2(gaze[1] - (y + 1.45 * (s.size || 1) - crouch), Math.max(.4, far)); hp = clamp(-up * .5, -.4, .45); look = [clamp(a - hy, -.52, .52), clamp(up * .6, -.35, .35)]; }
    hips.position.set(pose.sway || 0, hipY - crouch, pose.back || 0); hips.rotation.y = pose.hipTurn || 0;
    spine.rotation.set((pose.lean || 0) + talk * .03, pose.twist || 0, pose.bend || 0); spine.scale.set(1, 1 + br, 1 + br * 2);
    const nod = talk * .1 * Math.sin(time * 9 + seed);
    neck.rotation.set((pose.nod || 0) + hp - (pose.lean || 0) * .75 + nod, (pose.head || 0) + hy + Math.sin(time * 1.1 + seed) * .02, (pose.tilt || 0) + Math.sin(time * 1.7 + seed) * .018 + talk * .03 * Math.sin(time * 5));
    root.updateMatrixWorld(true);
    const toRoot = (obj, x, yy, z) => { const v = V(x, yy, z); obj.localToWorld(v); return root.worldToLocal(v); };
    sides.forEach((o, i) => {
      const k = o.k, A = toRoot(spine, k * .215 * girth, .455, 0), W = i ? pose.rW : pose.lW, H = W ? root.worldToLocal(V(...W)).toArray() : i ? pose.r : pose.l;
      const T = H ? V(H[0], H[1], H[2]) : V(k * (.3 + belly * .5) * girth + (pose.sway || 0), .62 - crouch * .6 + br * 2, .07);
      const pole = V(...((i ? pose.rPole : pose.lPole) || [k * .7, -.6, -.5]));
      const [e, w] = ik(A, T, .26, .26, pole);
      o.sh.position.copy(A); o.el.position.copy(e); span(o.up, A, e); span(o.lo, e, w); o.hand.position.copy(w);
      const dir = V(0, 0, 0).subVectors(w, e).normalize(); const aim = i ? pose.rAim : pose.lAim; if (aim) dir.set(...aim).normalize();
      const face3 = V(...((i ? pose.rPalm : pose.lPalm) || [-k * .3, 0, 1])); const zz = face3.addScaledVector(dir, -face3.dot(dir)).normalize(), xx = V(0, 0, 0).crossVectors(dir, zz);
      o.hand.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(xx, dir, zz));
      const grip = (i ? pose.rGrip : pose.lGrip) ?? .35, pt = i ? pose.rPoint : pose.lPoint;
      o.fingers.forEach((q, n) => { const index = k > 0 ? n === 0 : n === 3; q.rotation.x = pt && !index ? 2.1 : pt ? .05 : grip * 2; }); o.th.rotation.x = grip * .9;
      const B = V(k * .1 * girth + (pose.sway || 0), hipY - crouch - .05, (pose.back || 0)), F = (i ? pose.rf : pose.lf) || [k * .13, 0, 0];
      const [kn, an] = ik(B, V(F[0], F[1] + .1, F[2]), .27, .27, V(k * (pose.knees || .12), 0, 1));
      span(o.thigh, B, kn); span(o.shin, kn, an); o.knee.position.copy(kn); o.shoe.position.set(an.x, Math.max(.05, an.y - .05), an.z); o.shoe.rotation.set(F[3] || 0, k * .18, 0);
    });
    if (P.skirt) { P.skirt.rotation.x = Math.sin(time * 3 + seed) * .015; P.skirt.scale.y = Math.max(.4, 1 - crouch * 1.25); }
    // face
    const blinkAt = (time * .31 + seed * .37) % 1, blink = blinkAt < .035 ? Math.sin(blinkAt / .035 * Math.PI) : 0;
    for (const e of eyes) {
      const u = clamp(Math.max(f[2], blink) + (pose.lid || 0), -.15, 1), d = f[3] * (1 - blink * .3);
      e.shine.visible = u + look[1] * .8 < .4; e.glint.visible = u < .75 && d < .5; // a light in the eye never shines on a closed lid
      e.up.rotation.x = lerp(-.95, .62, u); e.dn.rotation.x = lerp(.8, -.35, clamp(d)); e.g.rotation.set(-look[1], look[0], 0); e.pupil.scale.setScalar(1); e.pupil.scale.x = e.pupil.scale.y = lerp(.8, 1, clamp(f[7]));
      e.brow.position.set(e.k * .118, .192 + f[0] + talk * .014, .287 - Math.max(0, f[0]) * .25); e.brow.rotation.set(-.25, e.k * .3, e.k * f[1]);
    }
    P.eyeWhite.emissiveIntensity = .06 + dark; const open = Math.max(f[6] * (talk > .02 ? .45 : 1), talk);
    drawMouth(clamp(open), f[4], f[5], round); if (tache) { tache.position.y = -.112 + open * .012; tache.rotation.z = Math.sin(time * 13) * .05 * talk; }
    drop.visible = sweat > 0; if (sweat) { const q = (time * .8 + seed) % 1; drop.position.y = .22 - q * .22; drop.scale.setScalar(.6 + sweat * .5); drop.scale.y *= 1.5; }
  };
  P.hide = () => { root.visible = false; };
  P.handPos = (right, out = V(0, 0, 0)) => sides[right ? 1 : 0].hand.getWorldPosition(out);
  P.hand = right => sides[right ? 1 : 0].hand;
  P.head = head;
  return P;
}

export const CAST = {
  papa: { name: 'Papa', skin: 0xc98d5c, hair: 0x3a3432, hairStyle: 'bald', top: 0xf4f1e8, vest: true, bare: true, belly: .085, girth: 1.1, legs: ['check', '#3b6fc9', '#e24f4f'], skirt: .5, shoes: 0x7a4a2a, moustache: 0x2d2726, browSize: .021, glasses: 0x2a2a33, nose: [1.25, 1, 1], size: 1.04, headSize: 1.02 },
  mummy: { name: 'Mummy', skin: 0xd9a06c, hair: 0x241a1c, hairStyle: 'plait', top: ['flowers', '#c2407e', '#ffd2e5'], legs: ['flowers', '#c2407e', '#ffd2e5'], skirt: .52, shoes: 0x9c2f4f, shawl: 0x2fa58a, bindi: true, earring: true, bangles: true, lashes: true, lip: '#b8323f', girth: 1.04, belly: .03, size: .98 },
  pooja: { name: 'Pooja', skin: 0xb97f54, hair: 0x2c2230, hairStyle: 'bun', top: 0xff8024, longSleeve: true, hood: true, legs: 0x36406b, shoes: 0xffd23f, lashes: true, lip: '#a53a3c', accent: 0xff4f9a, size: .95, girth: .92 },
  kabir: { name: 'Kabir', skin: 0xd29a68, hair: 0x5c3820, hairStyle: 'short', top: 0x1e90ff, longSleeve: true, hood: true, legs: 0x5a5046, shorts: true, shoes: 0xf2f2f2, size: .86, headSize: 1.08, girth: .96 },
  aunty: { name: 'Aunty', skin: 0xe0ab78, hair: 0x8b8791, hairStyle: 'rollers', top: ['flowers', '#6b4fd0', '#ffe07a'], legs: ['flowers', '#6b4fd0', '#ffe07a'], skirt: .52, shoes: 0xe0447c, bindi: true, earring: true, bangles: true, lashes: true, glasses: 0xc02a4a, lip: '#cf2f4c', belly: .1, girth: 1.18, size: .97 },
  tall: { name: 'Lamba', skin: 0xb0764a, hair: 0x222222, hairStyle: 'thief', band: true, top: ['stripes', '#20242c', '#cfd3da'], longSleeve: true, legs: 0x20242c, shoes: 0x111318, size: 1.12, girth: .84 },
  short: { name: 'Chhotu', skin: 0xc48a5a, hair: 0x222222, hairStyle: 'thief', band: true, top: ['stripes', '#20242c', '#cfd3da'], longSleeve: true, legs: 0x20242c, shoes: 0x111318, size: .84, belly: .1, girth: 1.15, headSize: 1.1 },
  zoya: { name: 'Zoya', skin: 0xdea670, hair: 0x33263f, hairStyle: 'curly', top: 0x8a4fe0, longSleeve: true, legs: 0x46705a, shoes: 0xffb703, glasses: 0xe8408c, lashes: true, size: .94, girth: .92 },
  diya: { name: 'Diya', skin: 0x7c5136, hair: 0x3a2418, hairStyle: 'curly', top: ['stripes', '#8c52ff', '#28a060'], longSleeve: true, legs: 0x783c3c, shoes: 0x1e90ff, earring: true, lashes: true, size: .9 },
  dadi: { name: 'Dadi', skin: 0xd2a077, hair: 0xe9e6ea, hairStyle: 'bun', top: ['flowers', '#e8dcc4', '#c7a15a'], legs: ['flowers', '#e8dcc4', '#c7a15a'], skirt: .52, shoes: 0x8a5a3a, shawl: 0x9c4f6a, bindi: true, earring: true, bangles: true, glasses: 0x5a4632, lip: '#a8505a', accent: 0xc7a15a, belly: .05, girth: 1.06, size: .9 },
  courier: { name: 'Courier', skin: 0xb77f52, hair: 0x1f1a19, hairStyle: 'cap', capColor: 0xf2a51e, top: 0xf2a51e, longSleeve: true, legs: 0x2d3340, shoes: 0x2a2a2e, size: 1.02, girth: .92 },
  guard: { name: 'Guard', skin: 0xa86f47, hair: 0x26211f, hairStyle: 'cap', top: 0x4d6a9e, uniform: true, longSleeve: true, legs: 0x27365a, shoes: 0x15151a, moustache: 0x1d1716, belly: .05, size: 1.06 },
};
