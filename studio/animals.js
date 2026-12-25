// Bakra (the goat) and Kauwa (the crow): our own two characters, built from simple shapes.
// They never speak, so the faces and bodies are made to stretch, squash and swell.
import * as THREE from 'three';
import { mat, mesh, paint, clamp, lerp } from './people.js';

const { sin, cos, PI, max, abs, sqrt } = Math;
const V = (x, y, z) => new THREE.Vector3(x, y, z), G = parent => { const g = new THREE.Group(); if (parent) parent.add(g); return g; };
const ball = (w = 32, h = 24) => new THREE.SphereGeometry(1, w, h);
const own = (color, more = {}) => new THREE.MeshStandardMaterial({ color, roughness: .75, ...more });
const egg = (m, p, x, y, z, a, b, c) => { const o = mesh(ball(), m, p, x, y, z); o.scale.set(a, b, c); return o; };

export const FACES = { // brow: + is angry, - is worried; lid: 0 open, 1 shut; smile: -1 to 1
  calm: { brow: 0, lift: 0, lid: .1, smile: .4, pupil: 1, eye: 1 }, happy: { brow: -.15, lift: .03, lid: .05, smile: 1, pupil: 1.15, eye: 1.05 }, bliss: { brow: -.2, lift: .04, lid: 1, smile: 1, pupil: 1, eye: 1 },
  angry: { brow: .55, lift: -.045, lid: .3, smile: -.9, pupil: .75, eye: 1 }, smug: { brow: .2, lift: .0, lid: .48, smile: .9, pupil: 1, eye: 1 }, shocked: { brow: -.3, lift: .09, lid: -.2, smile: -.3, pupil: .5, eye: 1.28 },
  sad: { brow: -.6, lift: .03, lid: .3, smile: -.8, pupil: 1.25, eye: 1 }, love: { brow: -.35, lift: .05, lid: -.1, smile: 1, pupil: 1.75, eye: 1.18 }, blank: { brow: 0, lift: .02, lid: .32, smile: 0, pupil: .8, eye: 1.05 }, dizzy: { brow: -.2, lift: .04, lid: .1, smile: -.2, pupil: 0, eye: 1.2, dizzy: 1 },
};

export function makeEye(parent, k, x, y, z, a, b, c, skin) {
  const g = G(parent), white = mesh(ball(), mat(0xffffff, { roughness: .25 }), g), pupil = mesh(ball(20, 14), mat(0x15120f, { roughness: .15 }), g), shine = mesh(ball(12, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }), g);
  const lid = mesh(new THREE.SphereGeometry(1.07, 28, 14, 0, PI * 2, 0, PI / 2), skin, g), swirl = mesh(new THREE.PlaneGeometry(1.7, 1.7), new THREE.MeshBasicMaterial({ transparent: true, map: paint(128, 128, q => { q.strokeStyle = '#1a1412'; q.lineWidth = 9; q.lineCap = 'round'; q.beginPath(); for (let i = 0; i < 90; i++) { const r = i * .62, an = i * .2; q.lineTo(64 + cos(an) * r, 64 + sin(an) * r); } q.stroke(); }) }), g);
  white.castShadow = pupil.castShadow = shine.castShadow = swirl.castShadow = false; swirl.position.z = 1.03;
  return f => { const e = f.eye; g.position.set(x, y, z); g.scale.set(a * e, b * e * (f.tall || 1), c); const [lx, ly] = f.look || [0, 0], px = clamp(lx - k * .12, -1, 1) * .42, py = clamp(ly, -1, 1) * .42, pz = sqrt(max(.1, 1 - px * px - py * py));
    pupil.visible = shine.visible = f.pupil > .05; pupil.position.set(px, py, pz * .92); pupil.scale.set(.44 * f.pupil, .44 * f.pupil * a / b * 1.12, .16); shine.position.set(px + .15 * f.pupil, py + .17 * f.pupil, pz * .92 + .15); shine.scale.set(.12 * f.pupil, .12 * f.pupil, .05); swirl.visible = !!f.dizzy; swirl.rotation.z = (f.time || 0) * 9 * k; lid.rotation.x = lerp(-.75, 1.5, clamp(f.lid, -.2, 1)); };
}

const UP = V(0, 1, 0);
export class Limb { // a rubber arm or leg that always reaches where it is told
  constructor(parent, r, m) { this.r = r; this.m = mesh(new THREE.BufferGeometry(), m, parent); this.m.frustumCulled = false; }
  set(a, b, bend) { const c = new THREE.QuadraticBezierCurve3(a, a.clone().add(b).multiplyScalar(.5).add(bend), b); this.m.geometry.dispose(); this.m.geometry = new THREE.TubeGeometry(c, 12, this.r, 10); return c.getTangent(1); }
}

export function makeGoat() {
  const root = G(), sq = G(root), cream = own(0xf7ead2), face = own(0xf7ead2), snout = own(0xf0c9a8), brown = own(0x9a5a32), hoof = mat(0x4a3428, { roughness: .45 }), horn = mat(0x8a6f55, { roughness: .6 }), horn2 = mat(0xa98d6e, { roughness: .6 }), pink = own(0xe88f86);
  const coat = own(0xffffff, { map: paint(1024, 512, (g, w, h) => { g.fillStyle = '#f7ead2'; g.fillRect(0, 0, w, h); g.fillStyle = '#a4633a'; for (const [x, y, a, b, r] of [[790, 190, 150, 105, .2], [640, 330, 60, 80, .4], [930, 330, 70, 60, 0], [40, 180, 70, 90, .3], [420, 150, 55, 45, .5]]) { g.beginPath(); g.ellipse(x, y, a, b, r, 0, 7); g.fill(); } }) });
  const body = G(sq); body.position.y = .42;
  const pg = ball(40, 30), p = pg.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), k = 1 - .2 * y; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k * (1 + .1 * max(0, p.getZ(i)))); } pg.computeVertexNormals(); const trunk = mesh(pg, coat, body);
  const tail = egg(cream, body, 0, .12, -.3, .05, .1, .05); tail.rotation.x = -.8; const neck = mesh(new THREE.CapsuleGeometry(.115, .2, 8, 20), cream, body);
  const collar = mesh(new THREE.TorusGeometry(.135, .024, 10, 30), mat(0xd6262f), body); collar.rotation.x = PI / 2 + .25; const bell = G(body); egg(mat(0xf4b92f, { metalness: .7, roughness: .25 }), bell, 0, -.05, 0, .055, .055, .055); const br = mesh(new THREE.TorusGeometry(.05, .01, 8, 20), mat(0xb87f16, { metalness: .6, roughness: .3 }), bell, 0, -.06, 0); br.rotation.x = PI / 2;
  const head = G(body); egg(face, head, 0, 0, 0, .25, .265, .235); const patch = egg(brown, head, .115, .085, .035, .145, .185, .205); patch.rotation.z = -.2; const muz = egg(snout, head, 0, -.1, .19, .168, .122, .195);
  for (const k of [-1, 1]) egg(mat(0x6b3a2a), head, k * .055, -.045, .365, .017, .024, .014);
  const inside = egg(mat(0x6d1420, { roughness: .6 }), head, 0, -.15, .2, .1, .05, .15), tongue = egg(own(0xf2707c, { roughness: .4 }), head, 0, -.2, .28, .065, .025, .12), teeth = G(head); for (const k of [-1, 1]) { const q = mesh(new THREE.BoxGeometry(.05, .062, .022), mat(0xfffdf4, { roughness: .3 }), teeth, k * .027, 0, 0); q.castShadow = false; }
  const jaw = G(head); egg(snout, jaw, 0, 0, .12, .128, .055, .16); for (const [x, z, s, a] of [[0, .17, 1, 0], [-.035, .13, .8, .2], [.035, .13, .8, -.2]]) { const c = mesh(new THREE.ConeGeometry(.042 * s, .2 * s, 14), brown, jaw, x, -.12 * s, z); c.rotation.set(PI + .15, 0, a); }
  const lip = mesh(new THREE.TorusGeometry(.066, .0085, 8, 26, PI), mat(0x5a2a22), head); lip.castShadow = false;
  const eyes = [-1, 1].map(k => makeEye(head, k, k * .098, .105, .165, .096, .125, .085, k > 0 ? brown : face)), brows = [-1, 1].map(k => mesh(new THREE.CapsuleGeometry(.017, .1, 6, 12), mat(0x4a2a18), head));
  const ears = [-1, 1].map(k => { const e = G(head); e.position.set(k * .22, .07, -.02); egg(k > 0 ? brown : face, e, 0, -.16, 0, .072, .18, .03); egg(pink, e, 0, -.165, .016, .044, .13, .022); return e; });
  for (const k of [-1, 1]) for (let i = 0; i < 16; i++) { const u = i / 15, a = u * 2.2, r = lerp(.056, .014, u), h = egg(i % 2 ? horn : horn2, head, k * (.085 + u * .12), .225 + sin(a) * .16, -.0 - (1 - cos(a)) * .13, r, r, r); h.scale.multiplyScalar(i % 2 ? 1 : .92); }
  const plaster = G(head); for (const r of [.7, -.7]) { const q = mesh(new THREE.BoxGeometry(.17, .045, .012), mat(0xf3b98a), plaster); q.rotation.z = r; } plaster.position.set(-.13, .25, .15); plaster.rotation.set(-.7, -.4, 0);
  const frock = G(body); { const cl = new THREE.MeshStandardMaterial({ roughness: .9, side: THREE.DoubleSide, map: paint(256, 256, (g, w, h) => { g.fillStyle = '#ff5fa2'; g.fillRect(0, 0, w, h); for (let i = 0; i < 12; i++) { const x = (i * 97 + 25) % w, y = (i * 61 + 30) % h; g.fillStyle = '#fff'; for (let q = 0; q < 5; q++) { g.beginPath(); g.arc(x + cos(q * 1.257) * 11, y + sin(q * 1.257) * 11, 8, 0, 7); g.fill(); } g.fillStyle = '#ffd23f'; g.beginPath(); g.arc(x, y, 7, 0, 7); g.fill(); } }, [4, 2]) });
    mesh(new THREE.LatheGeometry([[.2, .53], [.3, .42], [.335, .3], [.36, .16], [.47, -.1], [.56, -.22]].map(a => new THREE.Vector2(...a)), 48), cl, frock); const trim = mesh(new THREE.TorusGeometry(.56, .02, 8, 60), mat(0xffffff), frock, 0, -.22, 0); trim.rotation.x = PI / 2; const bow = G(frock); bow.position.set(0, .4, .3); for (const k of [-1, 1]) { const b = egg(mat(0xffd23f), bow, k * .06, 0, 0, .065, .042, .03); b.rotation.z = k * .4; } egg(mat(0xff9f1c), bow, 0, 0, .02, .025, .025, .025); }
  const hat = G(head); { const straw = mat(0xf6d57a, { roughness: .95 }); const b = mesh(new THREE.CylinderGeometry(.36, .38, .022, 44), straw, hat); void b; egg(straw, hat, 0, .04, 0, .2, .15, .2); const rb = mesh(new THREE.TorusGeometry(.2, .022, 10, 40), mat(0xd6262f), hat, 0, .03, 0); rb.rotation.x = PI / 2; hat.position.set(0, .3, .02); hat.rotation.set(-.12, 0, .14); }
  const arms = [new Limb(sq, .05, cream), new Limb(sq, .05, cream)], legs = [new Limb(sq, .058, cream), new Limb(sq, .058, cream)], hands = [0, 1].map(() => { const h = G(sq); const c = mesh(new THREE.CylinderGeometry(.056, .07, .1, 20), hoof, h, 0, .02, 0); void c; const s = mesh(new THREE.BoxGeometry(.012, .1, .15), mat(0x2b1c14), h, 0, .023, 0); s.scale.z = .5; return h; }), feet = [0, 1].map(() => { const h = G(sq); const c = mesh(new THREE.CylinderGeometry(.062, .088, .11, 20), hoof, h, 0, .055, .012); c.scale.z = 1.15; return h; });
  const base = [cream, face, snout, brown].map(m => m.color.clone()), hot = new THREE.Color(0xf0281a);

  function set(o = {}) {
    root.visible = true; const f = { ...FACES[o.face || 'calm'], ...(o.f || {}), time: o.time || 0 }, open = o.open || 0, B = o.belly || 1, s = o.sq || 1, w = 1 / sqrt(s);
    root.position.set(o.at?.[0] || 0, o.y || 0, o.at?.[1] || 0); root.rotation.set(0, o.turn || 0, 0); sq.scale.set(w * (o.thin || 1), s, w * (o.flat || 1)); sq.rotation.set(o.tip || 0, 0, o.roll || 0); sq.position.set(0, o.lift || 0, 0); // tip and roll turn the whole goat about its middle
    if (o.tip || o.roll) { const c = V(0, .62, 0).applyEuler(sq.rotation); sq.position.set(-c.x, .62 - c.y + (o.lift || 0), -c.z); }
    body.rotation.set(o.pitch || 0, o.twist || 0, o.lean || 0); body.position.set(0, .42 - (o.crouch || 0), 0);
    trunk.scale.set(.29 * B, .35 * (1 + (B - 1) * .72), .27 * B); trunk.position.set(0, .24 + (B - 1) * .1, (B - 1) * .1); tail.position.z = -.27 * B + (B - 1) * .1; tail.rotation.z = sin((o.time || 0) * 16) * (o.wag || 0); neck.position.set(0, .56 + (o.neck || 0) * .5, .03); neck.scale.y = 1 + (o.neck || 0) * 3.2;
    collar.position.set(0, .56, .035); collar.scale.setScalar(1 + (B - 1) * .25); bell.position.set(0, .5, .17 + (B - 1) * .16); bell.rotation.z = sin((o.time || 0) * 11) * (o.jingle ?? .15);
    const [hp, hy, hr] = o.head || [0, 0, 0]; head.position.set(0, .76 + (o.neck || 0), .07); head.rotation.set(hp, hy, hr); head.scale.setScalar(o.bigHead || 1);
    const gulp = clamp(open, 0, 1.6); inside.visible = gulp > .03; inside.position.set(0, -.145 - gulp * .085, .2); inside.scale.set(.112 + gulp * .035, .02 + gulp * .125, .165); jaw.position.set(0, -.18 - gulp * .19, .06 - gulp * .02); jaw.rotation.x = gulp * .34; muz.rotation.x = -gulp * .14; muz.position.y = -.1 + gulp * .018;
    tongue.visible = gulp > .1 || (o.tongue || 0) > 0; const tg = o.tongue || 0; tongue.position.set(0, -.17 - gulp * .15 - tg * .03, .27 + tg * .1); tongue.scale.set(.068, .024, .1 + tg * .1); tongue.rotation.x = .25 + tg * .7; teeth.visible = gulp > .05; teeth.position.set(0, -.178 + gulp * .02, .325 + gulp * .012);
    lip.visible = gulp < .06; const sm = f.smile; lip.position.set(0, -.135 - sm * .012, .372); lip.scale.set(1 + abs(sm) * .15, -(sm || .08) * .62, 1); lip.rotation.x = .2;
    eyes.forEach(e => e(f)); brows.forEach((b, i) => { const k = i ? 1 : -1; b.position.set(k * .1, .262 + f.lift * .8 + (f.eye - 1) * .07, .185); b.rotation.set(-.25, 0, PI / 2 + k * f.brow); });
    ears.forEach((e, i) => { const k = i ? 1 : -1; e.rotation.set(o.earBack || 0, 0, k * (.42 + (o.ears || 0) * 1.7) + sin((o.time || 0) * 13) * .04); });
    plaster.visible = !!o.plaster; frock.visible = hat.visible = !!o.frock; const red = o.red || 0; [cream, face, snout, brown].forEach((m, i) => { m.color.copy(base[i]).lerp(hot, i === 0 ? max(0, red - .5) * .8 : red * .92); m.emissive.set(0xff2200); m.emissiveIntensity = i === 0 ? 0 : red * .22; }); coat.color.set(0xffffff).lerp(hot, max(0, red - .6) * .8);
    body.updateMatrix(); const pt = (x, y, z) => V(x, y, z).applyMatrix4(body.matrix);
    [-1, 1].forEach((k, i) => { const h = V(...((k > 0 ? o.l : o.r) || [k * .36, .52, .1])), t = arms[i].set(pt(k * .2 * (1 + (B - 1) * .7), .42, .02 + (B - 1) * .06), h, V(k * .07, -.05, -.02)); hands[i].position.copy(h); hands[i].quaternion.setFromUnitVectors(UP, t.clone().negate().normalize());
      const q = V(...((k > 0 ? o.lf : o.rf) || [k * .14, 0, .02])), a = q.clone(), tf = o.kick || 0; a.y += .09; const tl = legs[i].set(pt(k * .13 * (1 + (B - 1) * .5), .02, 0), a, V(k * .015, 0, .05)); feet[i].position.copy(q); feet[i].quaternion.identity(); if (tf) { feet[i].quaternion.setFromUnitVectors(UP, tl.clone().negate().normalize()); feet[i].position.copy(a).addScaledVector(tl, .06); } });
  }
  const at = q => { root.updateMatrixWorld(true); return q; };
  return { root, set, hide: () => { root.visible = false; }, hand: k => at(hands[k > 0 ? 1 : 0]).getWorldPosition(V(0, 0, 0)), mouth: () => at(head).localToWorld(V(0, -.2, .36)), ear: k => at(head).localToWorld(V(k * .27, .1, 0)), top: () => at(head).localToWorld(V(0, .42, 0)), aim: () => V(0, 0, 1).transformDirection(at(head).matrixWorld) };
}

export function makeCrow() {
  const root = G(), sq = G(root), black = own(0x2a2d47, { roughness: .5 }), dark = own(0x1b1d31, { roughness: .5 }), grey = own(0x8b90a8), beak = own(0xf5a11f, { roughness: .4 }), leg = mat(0xe58a1c);
  const body = G(sq); body.position.y = .2; const trunk = egg(black, body, 0, .19, 0, .185, .225, .19), chest = egg(grey, body, 0, .29, .035, .15, .14, .165); void trunk; void chest;
  const tail = G(body); tail.position.set(0, .1, -.14); for (const k of [-1, 0, 1]) { const q = egg(k ? dark : black, tail, k * .06, 0, -.17, .06, .024, .21); q.rotation.y = k * .32; }
  const head = G(body); egg(black, head, 0, 0, 0, .175, .17, .165); const tufts = []; for (const [x, y, r, s] of [[0, .2, 0, 1], [-.045, .19, .5, .85], [.045, .19, -.5, .85]]) { const q = mesh(new THREE.ConeGeometry(.024 * s, .15 * s, 12), dark, head, x, y, -.02); q.rotation.z = r; tufts.push([q, r]); }
  const eyes = [-1, 1].map(k => makeEye(head, k, k * .072, .055, .115, .073, .098, .068, black)), brows = [-1, 1].map(() => mesh(new THREE.CapsuleGeometry(.013, .075, 6, 12), dark, head));
  const taper = (m, p, top) => { const g = new THREE.SphereGeometry(1, 26, 16, 0, PI * 2, 0, PI / 2); g.rotateX(top ? 0 : PI); const a = g.attributes.position; for (let i = 0; i < a.count; i++) { const z = a.getZ(i), u = clamp((z + 1) / 2), n = 1 - .82 * u ** 1.7; a.setXYZ(i, a.getX(i) * n * .078, a.getY(i) * n * (top ? .078 : .045) - (top ? u ** 3 * .035 : 0), z * .15 + .12); } g.computeVertexNormals(); const o = mesh(g, m, p); return o; };
  const bill = G(head); bill.position.set(0, -.035, .115); taper(beak, bill, true); const under = mesh(new THREE.CircleGeometry(1, 20), mat(0x7a1822, { side: THREE.DoubleSide }), bill, 0, .001, .1); under.scale.set(.055, .11, 1); under.rotation.x = -PI / 2; const low = G(bill); taper(beak, low, false); const lid = mesh(new THREE.CircleGeometry(1, 20), mat(0x9c2230, { side: THREE.DoubleSide }), low, 0, .002, .1); lid.scale.set(.05, .1, 1); lid.rotation.x = -PI / 2; const tongue = egg(own(0xff7a86, { roughness: .4 }), low, 0, .018, .11, .028, .014, .09);
  const wings = [-1, 1].map(() => { const g = G(sq); const a = egg(black, g, 0, .46, 0, .2, .47, .07); void a; for (const [x, r, l] of [[-.12, .16, .3], [0, 0, .34], [.12, -.16, .3]]) { const q = egg(dark, g, x * 1.1, .78, -.012, .085, l, .045); q.rotation.z = r; } return g; });
  const legs = [new Limb(sq, .017, leg), new Limb(sq, .017, leg)], feet = [0, 1].map(() => { const f = G(sq); for (const a of [-.55, 0, .55, PI]) { const c = mesh(new THREE.CapsuleGeometry(.014, a === PI ? .04 : .07, 5, 10), leg, f, sin(a) * .04, .015, cos(a) * .04); c.rotation.set(PI / 2, 0, -a); } return f; });

  function set(o = {}) {
    root.visible = true; const f = { ...FACES[o.face || 'calm'], ...(o.f || {}), time: o.time || 0 }, s = o.sq || 1, w = 1 / sqrt(s), S = 1.15; root.position.set(o.at?.[0] || 0, o.y || 0, o.at?.[1] || 0); root.rotation.set(0, o.turn || 0, 0); root.scale.setScalar(S); sq.scale.set(w, s, w); sq.position.y = o.lift || 0; sq.rotation.set(o.tip || 0, 0, o.roll || 0);
    body.rotation.set(o.pitch || 0, o.twist || 0, o.lean || 0); body.position.set(o.hip || 0, .2 - (o.crouch || 0), 0); tail.rotation.set(.35 + (o.tail || 0), 0, sin((o.time || 0) * 12) * (o.wag || 0));
    const [hp, hy, hr] = o.head || [0, 0, 0]; head.position.set(0, .475 + (o.neck || 0), .03); head.rotation.set(hp, hy, hr); const op = clamp(o.open || 0, 0, 1.3); low.rotation.x = op * .75; bill.rotation.x = -op * .2; tongue.visible = op > .1; const tg = o.tongue || 0; tongue.scale.z = .09 + tg * .11; tongue.position.set(0, .018 + tg * .01, .11 + tg * .14); tongue.rotation.x = tg * .25;
    const [e0, e1] = eyes; e0({ ...f, lid: o.wink ? lerp(f.lid, 1, o.wink) : f.lid }); e1(f); brows.forEach((b, i) => { const k = i ? 1 : -1; b.position.set(k * .078, .18 + f.lift * .7 + (f.eye - 1) * .1, .125); b.rotation.set(-.3, 0, PI / 2 + k * f.brow); }); tufts.forEach(([q, r]) => { q.rotation.z = r * (1 + (o.puff || 0)); q.rotation.x = -.35 + sin((o.time || 0) * 14) * .08; });
    body.updateMatrix(); const pt = (x, y, z) => V(x, y, z).applyMatrix4(body.matrix);
    [-1, 1].forEach((k, i) => { const a = pt(k * .15, .29, 0), h = V(...((k > 0 ? o.l : o.r) || [k * .24, .22, -.03])), d = h.clone().sub(a), n = max(.05, d.length()), y = d.normalize(), z = V(k * .25, 0, 1); z.addScaledVector(y, -z.dot(y)).normalize(); const g = wings[i]; g.position.copy(a); g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(V(0, 0, 0).crossVectors(y, z), y, z)); const wide = lerp(.42, .62, clamp((n - .3) / .4)); g.scale.set(wide, n, wide); g.userData.tip = h;
      const q = V(...((k > 0 ? o.lf : o.rf) || [k * .075, 0, .02])); legs[i].set(pt(k * .075, .02, 0), q.clone().add(V(0, .015, 0)), V(0, 0, .015)); feet[i].position.copy(q); feet[i].rotation.set(o.toes || 0, k * .15, 0); });
  }
  const at = q => { root.updateMatrixWorld(true); return q; };
  return { root, set, hide: () => { root.visible = false; }, hand: k => { at(root); return sq.localToWorld(wings[k > 0 ? 1 : 0].userData.tip.clone()); }, mouth: () => at(bill).localToWorld(V(0, -.01, .27)), top: () => at(head).localToWorld(V(0, .3, 0)) };
}
