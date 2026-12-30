// Day 3 of the children's road trip: the green rock is Shelly, a giant turtle. She stands up, finds the cookie on her own nose,
// carries the whole car on her back to Snow Town, is a sledge for everybody, and falls asleep. Then an egg moves.
import * as THREE from 'three';
import { KidDay } from './kidday.js';
import { TX } from './trip.js';
import { cloud, softMap } from './stage.js';
import { mat, mesh, clamp, lerp, ease, pop } from './people.js';
import { finish } from './pbr.js';
import { R, merge } from './garage.js';
import { LOW, height } from './kidtrip-hill.js';

const { sin, cos, PI, abs, max } = Math, V = (x, y, z) => new THREE.Vector3(x, y, z);

export function makeTurtle(parent) { // looks towards +z; up 0 = lies like a rock, 1 = stands; out = how far the head is out
  const g = new THREE.Group(); parent.add(g); const moss = finish('leather', { color: 0x56803a, roughness: 1.7 }, { painted: false, bump: .9 }), skin = finish('leather', { color: 0x7a9c4e, roughness: 1.6 }, { painted: false, bump: .7 }), pale = finish('leather', { color: 0xc9cf8e, roughness: 1.6 }, { painted: false, bump: .5 });
  const stone = (p, m, x, y, z, a, b, c, k = .02) => { const q = new THREE.IcosahedronGeometry(1, 22), s = q.attributes.position; for (let i = 0; i < s.count; i++) { const X = -s.getX(i), Y = s.getY(i), Z = -s.getZ(i), n = 1 + k * (sin(X * 5.1 + Z * 3) * cos(Y * 4.3) + .5 * sin(X * 9 + Y * 7) * cos(Z * 8)); s.setXYZ(i, -X * n * a, Y * n * b, -Z * n * c); } q.computeVertexNormals(); return mesh(q, m, p, x, y, z); };
  const shell = new THREE.Group(); g.add(shell); stone(shell, moss, 0, .3, -.3, 3.0, 2.35, 2.5, .045); const rim = mesh(new THREE.TorusGeometry(1, .075, 12, 60), pale, shell, 0, .34, -.3); rim.rotation.x = PI / 2; rim.scale.set(2.98, 2.5, 2.2); stone(shell, pale, 0, .28, -.3, 2.7, .62, 2.25);
  const petals = merge(Array.from({ length: 5 }, (_, i) => { const q = new THREE.SphereGeometry(.032, 8, 6); q.scale(1, .4, 1); q.translate(cos(i * 1.257) * .036, 0, sin(i * 1.257) * .036); return [q]; })); for (let i = 0; i < 34; i++) { const a = R(i, 40) * 2 * PI, e = .35 + R(i, 41) * 1.1, x = -3.0 * cos(a) * cos(e), y = 2.35 * sin(e) + .3, z = -2.5 * sin(a) * cos(e) - .3, f = mesh(petals, new THREE.MeshLambertMaterial({ color: [0xff6fa3, 0xffffff, 0xffd23f][i % 3] }), shell, x, y, z); f.quaternion.setFromUnitVectors(V(0, 1, 0), V(x / 9, (y - .3) / 5.5, (z + .3) / 6.25).normalize()); f.scale.setScalar(2.4); f.castShadow = false; }
  const legs = [[-1.75, 1.45], [1.75, 1.45], [-1.7, -1.9], [1.7, -1.9]].map(([x, z]) => { const l = new THREE.Group(); l.position.set(x, 0, z); g.add(l); const q = stone(l, skin, 0, 0, 0, .66, 1, .74); for (const k of [-1, 0, 1]) { const n = mesh(new THREE.SphereGeometry(.13, 16, 12), pale, l, k * .32, .1, .62); n.scale.set(1, .8, .9); } return { l, q, x, z }; });
  const neck = mesh(new THREE.CylinderGeometry(.62, .78, 1, 30), skin, g), head = new THREE.Group(); g.add(head); stone(head, skin, 0, 0, 0, 1.16, .92, .96); stone(head, pale, 0, -.3, .3, .8, .5, .72);
  const black = mat(0x0b0a0c, { roughness: .08 }), eyes = [-1, 1].map(k => { const e = new THREE.Group(); e.position.set(k * .47, .26, .68); head.add(e); const ball = (p, r, m, x, y, z, a = 1, b = 1, c = 1) => { const o = mesh(new THREE.SphereGeometry(r, 32, 24), m, p, x, y, z); o.scale.set(a, b, c); o.castShadow = false; return o; }; ball(e, .36, mat(0xfffbe6, { roughness: .16 }), 0, 0, 0); const look = new THREE.Group(); e.add(look); ball(look, .21, new THREE.MeshStandardMaterial({ color: 0xffa31a, roughness: .2, emissive: 0xc45a00, emissiveIntensity: .35 }), 0, 0, .31, 1, 1, .4); ball(look, .125, black, 0, 0, .375, 1, 1.1, .34); ball(look, .04, new THREE.MeshBasicMaterial({ color: 0xffffff }), -.06, .08, .41, 1, 1, .5);
    const lids = [1, -1].map(n => { const q = new THREE.SphereGeometry(.4, 32, 14, 0, 2 * PI, 0, PI / 2); if (n < 0) q.rotateX(PI); const m = skin.clone(); m.side = THREE.DoubleSide; const o = mesh(q, m, e); o.castShadow = false; return o; }); return { look, lids }; });
  const cheeks = [-1, 1].map(k => { const c = mesh(new THREE.SphereGeometry(1, 20, 14), mat(0xff8fa3, { transparent: true, opacity: .5 }), head, k * .78, -.14, .6); c.scale.set(.17, .12, .08); c.rotation.y = k * .8; c.castShadow = false; return c; }), hole = mesh(new THREE.SphereGeometry(1, 28, 20), new THREE.MeshBasicMaterial({ color: 0x4d0b18 }), head, 0, -.36, .86), tongue = mesh(new THREE.SphereGeometry(1, 24, 16), mat(0xff7a88, { roughness: .4 }), head, 0, -.48, .92), smile = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 13 }, (_, i) => { const u = i / 6 - 1, x = u * .4, y = -.38 + .16 * u * u; return V(x, y, .335 + .72 * Math.sqrt(1 - (x / .8) ** 2 - ((y + .3) / .5) ** 2)); })), 40, .024, 10), mat(0x3d4a26), head); hole.castShadow = tongue.castShadow = smile.castShadow = false; void cheeks;
  for (const k of [-1, 1]) { const n = mesh(new THREE.SphereGeometry(.035, 10, 8), black, head, k * .11, .02, .985); n.scale.z = .4; n.castShadow = false; }
  const tail = stone(g, skin, 0, .5, -2.9, .2, .18, .55), up_ = V(0, 1, 0);
  return { g, head, hide: () => { g.visible = false; }, set(o) {
    g.visible = true; const up = o.up ?? 1, out = o.out ?? 1, t = o.t, w = (o.walk || 0), a = t * 4.2, lift = up * .95 + abs(sin(a)) * .06 * w + (o.shake ? abs(sin(t * 31)) * .03 * o.shake : 0); g.position.set(o.at[0], o.y || 0, o.at[1]); g.rotation.set(o.pitch || 0, o.turn || 0, (o.roll || 0) + sin(a) * .03 * w + (o.shake ? sin(t * 27) * .012 * o.shake : 0)); g.scale.setScalar(o.scale || 1);
    shell.position.y = lift; shell.scale.set(1, 1, o.long || 1); tail.position.set(0, .45 + lift, -2.75 * (o.long || 1)); legs.forEach(({ l, q, x, z }, i) => { const s = sin(a + (i === 0 || i === 3 ? 0 : PI)) * w; l.position.set(x * lerp(1, .92, up), max(0, s) * .3, z * (o.long || 1) + cos(a + (i === 0 || i === 3 ? 0 : PI)) * .42 * w + (o.flat ? (z > 0 ? .5 : -.5) : 0)); q.position.y = lerp(.1, .55, up); q.scale.y = lerp(.42, .95, up); });
    const nod = sin(t * 1.4) * .04 + (o.nod || 0), H = V((o.sway || 0) + sin(a * .5) * .08 * w, lerp(.62, lerp(1.0, 2.35, up), out) + (o.shake ? sin(t * 29) * .02 * o.shake : 0), lerp(2.62, 3.45, out) * lerp(1, o.long || 1, .75)), B = V(0, .75 + lift * .9, 1.5 * (o.long || 1)); head.position.copy(H); head.rotation.set(nod - (o.open || 0) * .08, o.yaw || 0, (o.tilt || 0) + sin(t * 1.1) * .03); const d = H.clone().sub(B); neck.visible = out > .15; neck.position.copy(B).addScaledVector(d, .5); neck.scale.set(1, d.length(), 1); neck.quaternion.setFromUnitVectors(up_, d.clone().normalize());
    eyes.forEach((e, i) => { const open = (o.eyes || [1, 1])[i], blink = open > .8 && (t * .37) % 1 < .04 ? .1 : 1, r = 1.2 * open * blink; e.lids[0].rotation.x = -r; e.lids[1].rotation.x = r; e.look.rotation.set((o.look?.[1] || 0) + .05 * sin(t * .9), (o.look?.[0] || 0) + .12 * sin(t * 1.3), 0); e.look.visible = open > .03; });
    const m = clamp(o.open || 0, 0, 1.4); hole.visible = tongue.visible = m > .05 && out > .3; hole.scale.set(.3 + m * .05, .03 + m * .24, .12); hole.position.y = -.33 - m * .1; tongue.scale.set(.19, .06 + m * .05, .1); tongue.position.y = -.38 - m * .24; smile.visible = m <= .05 && out > .3; g.updateMatrixWorld(true);
  }, nose: () => head.localToWorld(V(0, .14, 1.02)) };
}

export class KidDay3 extends KidDay {
  constructor(story, loud) {
    super(story, loud); this.turtle = makeTurtle(this.world); this.powder = cloud(this.world, 150, softMap, false); this.rock = this.hill.g.children.find(q => q.isGroup && abs(q.position.z - 26.3) < .01);
  }
  counter(t) { return `${t < this.shots.find(s => s.view === 'reveal').from + 1 ? 4 : 5} FRIENDS`; }

  slope(o, put, v, lt, len, t, l) { // everything on Rainbow Hill happens in front of the rock that is not a rock
    super.slope(o, put, 'bye2', lt, len, t, l); for (const k of Object.keys(o.beasts)) delete o.beasts[k]; const Y = LOW, q = clamp(lt / len), e = ease(q), on = (w, x, z, turn, yaw = 0, more = {}) => put(w, x, z, turn, yaw, { y: height(x, z), noSpot: true, ...more }), [m] = this.talk('turtle', t), T = o.turtle = { at: [0, 26.3], y: Y, turn: PI, t, up: 1, out: 1, eyes: [1, 1], open: m * 1.1 }; o.lens.room = 5;
    const crowd = (k = 1) => { on('hamster', .55 * k, 19.3, PI + .15, .1); on('raccoon', -.62 * k, 19.5, PI - .2, -.1); on('bear', -1.22, 20.9, PI - .35, -.1); on('elephant', 1.24, 21.0, PI + .35, .1); };
    if (v === 'clue') { Object.assign(T, { up: 0, out: 0, eyes: [0, 1], shake: .4 + .6 * abs(sin(t * 2.2)), look: [-.35 * sin(t * 2), 0] }); on('hamster', .92, 20.5, PI - .55, -.1); on('raccoon', 1.75, 22.0, PI - 1.4, 0, { face: 'shocked' }); this.view(o, [.12, Y + 1.12, lerp(17.6, 18.1, e)], [.1, Y + .84, 23], 47, 4.2); }
    if (v === 'reveal') { const u = ease((lt - .25) / 1.0), k = ease((lt - .5) / .8), back = { face: 'shocked', act: 'fear' }; Object.assign(T, { up: u, out: k, eyes: [ease((lt - .9) / .3), 1], shake: 1 - ease((lt - 1.0) / .4), nod: -.1 }); on('hamster', .7, 18.9, .12, 0, back); on('raccoon', -.8, 19.0, -.12, 0, back); on('bear', -1.75, 19.9, .3, 0, back); on('elephant', 1.8, 20.0, -.3, 0, back); this.view(o, [.1, Y + lerp(1.3, 1.9, e), lerp(15.6, 14.4, e)], [0, Y + lerp(1.3, 2.1, u), 25], 56, 8.5); o.lens.room = 9; }
    if (v === 'ask') { crowd(); T.look = [0, .35]; T.nod = .12; this.view(o, [.0, Y + 2.15, lerp(13.9, 14.4, e)], [0, Y + 1.6, 21.5], 54, 5.6); o.lens.room = 7; }
    if (v === 'cookie') { const u = clamp((lt - .15) / .9), c = o.cookie; T.look = [0, u > .9 ? .1 : -.3]; T.nod = -.06; o.nose = u; void c; this.view(o, [.35, Y + 2.45, lerp(16.6, 17.2, e)], [0, Y + 2.4, 22.8], 47, 5.2); o.lens.room = 4; }
    if (v === 'face') { T.nod = .02; this.view(o, [-.35, Y + 2.35, lerp(16.6, 17.2, e)], [0, Y + 2.35, 22.8], 47, 5.2); o.lens.room = 4; if (l.act === 'cheer') T.sway = sin(t * 5) * .08; }
    if (v === 'big') { crowd(1.1); on('hamster', 0, 18.6, PI, 0); T.look = [0, .3]; T.nod = .1; o.carAt = [4.1, 22.6, -.9]; T.at = [-1.0, 26.3]; this.view(o, [.4, Y + 3.3, lerp(12.6, 13.0, e)], [.55, Y + 1.35, 21.5], 56, 6); o.lens.room = 9; }
    if (v !== 'cookie' && v !== 'clue' && v !== 'reveal') o.nose = l.id > 4 ? 2 : 1; if (v === 'reveal') o.cookie.y += T.up * .95;
  }

  land(o, put, v, lt, len, t, l) {
    const [m] = this.talk('turtle', t), q = clamp(lt / len), e = ease(q), T = { t, turn: 0, y: 0, scale: .7, up: 1, out: 1, eyes: [1, 1], open: m * 1.1 }, own = ['sled', 'sleepy'].includes(v); super.land(o, put, own ? 'group' : v, lt, len, t, l);
    if (v === 'arrive') { o.x.car = null; o.turtle = { ...T, at: [1.75, -5.0], turn: -.2 }; }
    if (v === 'spot') o.turtle = { ...T, at: [-.1, -6.0], turn: .25, up: 0, out: 0, eyes: [0, 0] }, o.beasts.raccoon.at = [TX - .3, -.72], o.beasts.raccoon.turn = .55, o.beasts.hamster.at = [TX - 1.0, -1.35];
    if (own) for (const k of Object.keys(o.beasts)) delete o.beasts[k];
    if (v === 'sled') { // counting on the top of the slope, then down through the snow
      const go = l.big, u = max(0, t - go + .05), run = clamp(u / max(.6, l.t1 + .6 - go)), z = -5.6 + 7.0 * run ** 1.35, x = sin(run * 5) * .45 * run, ready = u <= 0 ? sin(t * 9) * .02 : 0; o.turtle = { ...T, at: [x, z], up: .06, flat: 1, out: 1, pitch: .06, roll: cos(run * 5) * .09 * (u > 0), open: u > 0 ? 1 : m, nod: -.12 };
      for (const [w, a, b, turn] of [['hamster', .5, .55, 0], ['raccoon', -.5, .5, 0], ['bear', -.95, -.45, .1], ['elephant', .95, -.45, -.1]]) { const y = .21 + 1.645 * Math.sqrt(1 - (a / 2.1) ** 2 - ((b + .21) / 1.75) ** 2); put(w, x + a, z + b, turn, 0, { y: y + .02 + ready + (u > 0 ? abs(sin(t * 11 + a * 4)) * .1 : 0), noSpot: true, ...(u > 0 ? { ...this.move('cheer', t + a, 0), face: 'happy', ...(w === l.who ? {} : { open: .8 }) } : {}) }); }
      this.view(o, [.1, lerp(2.7, 2.2, e), z + lerp(8.6, 8.0, run)], [x * .7, .72, z], 54, 7.4); o.lens.room = 8; o.powder = u > 0 ? [x, z, run] : null; o.x.car = null;
    }
    if (v === 'sleepy') { const u = ease((t - l.t1 + .35) / .5), d = ease((lt - .8) / max(.5, len - 1.3)); o.turtle = { ...T, at: [0, -4.7], turn: 0, up: .06 * (1 - u), flat: 1 - u, out: 1 - u, eyes: [lerp(.8, .16, d) * (1 - u), lerp(.8, .22, d) * (1 - u)], nod: .08 + d * .22, tilt: d * .12 }; put('hamster', -.92, -.45, .5, .1, { act: 'whisper' }); put('raccoon', .92, -.5, -.5, -.1); this.view(o, [.1, 1.4, lerp(4.0, 3.6, e)], [0, .95, -1.6], 48, 4.4); o.lens.room = 3.4; o.zzz = u; }
  }

  compose(s, t) {
    const o = super.compose(s, t); if (o.at !== 'road') return o; const [m] = this.talk('turtle', t), up = 2.56, q = clamp(o.lt / (s.to - s.from)), e = ease(q), bob = abs(sin(t * 4.2)) * .05 + sin(t * 2.1) * .02; // the car rides on the turtle
    o.turtle = { t, at: [0, -.15], turn: 0, scale: .82, up: 1, out: 1, long: 1.32, walk: 1, eyes: [1, 1], open: m || .35, nod: -.05 }; o.d = 2.4 * t; o.drive = 0; o.carUp = up + bob; for (const b of Object.values(o.beasts)) { b.y = (b.y || 0) + up + bob - o.bump; b.noSpot = true; } o.bump = 0;
    if (o.view === 'chase') this.view(o, [lerp(-6.8, -5.6, e), 1.3, lerp(4.2, 7.6, e)], [.1, 2.9, .6], 58, 8); else this.view(o, [lerp(3.6, 2.9, e), .85, lerp(10.4, 9.2, e)], [0, lerp(2.5, 2.9, e), 0], 58, 8.4); o.view = 'ride'; o.lens.room = 30; return o;
  }

  extra(o, t, s) {
    super.extra(o, t, s); const T = this.turtle, C = this.car.g; if (this.rock) this.rock.visible = false; if (o.turtle) T.set(o.turtle); else T.hide(); if (o.view === 'ride') { C.position.y = o.carUp; C.rotation.set(sin(t * 4.2) * .012, 0, sin(t * 2.1) * .02); this.G.traffic.visible = false; } else if (o.at === 'hill') C.rotation.set(0, C.rotation.y, 0);
    if (o.at === 'hill') { if (o.carAt) { C.position.set(o.carAt[0], height(o.carAt[0], o.carAt[1]), o.carAt[1]); C.rotation.y = o.carAt[2]; } const c = this.runner; if (o.nose !== undefined) { const n = T.nose(), u = min1(o.nose), top = V(TX + .34, LOW + 3.6, 23.9), a = clamp(u / .55), b = clamp((u - .55) / .45); c.visible = o.nose < 2; const p = u < .55 ? top.clone().lerp(V(TX + .1, LOW + 3.35, 23.0), a) : V(TX + .1, LOW + 3.35, 23.0).lerp(n, b); p.y += u < 1 ? sin(PI * (u < .55 ? a : b)) * .35 : 0; c.position.set(p.x - TX, p.y + (u >= 1 ? .06 : 0), p.z); c.rotation.set(-u * 14, PI / 2 * ease(b * 1.4), 0); } }
    const P = o.powder; this.powder((i, n) => { if (!P) return null; const u = (t * 1.7 + i / n * 9.1) % 1, k = i % 2 ? 1 : -1, r = R(i, 7), f = clamp(P[2] * 4); return { x: P[0] + k * (1.4 + u * (.5 + r * 1.8)), y: .05 + (.6 + 1.7 * R(i, 8)) * 4 * u * (1 - u) * .55, z: P[1] + 1.7 - u * 2.6 + R(i, 9) * .6, s: (.14 + .3 * r) * (.6 + u), o: f * (1 - u) * .95, c: i % 3 ? 0xffffff : 0xe3f1ff }; });
  }

  words(g, t, o, line) { super.words(g, t, o, line); if (o.zzz > .5) [0, 1, 2].forEach(i => { const u = (t * .8 + i * .33) % 1; this.write(g, [['Z', '#bfe6ff']], 640 + i * 46 + u * 60, 620 - u * 240, 70 + u * 70, { alpha: Math.sin(PI * u) }); }); }
}
const min1 = u => Math.min(1, u);
void pop;
