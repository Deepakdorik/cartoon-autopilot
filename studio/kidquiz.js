// An animal quiz for small children: who sleeps the most? Every animal climbs on one pillow for each hour it sleeps, so even a
// child who cannot read yet sees who wins. The facts stand in the story file; this file only knows how it looks.
import * as THREE from 'three';
import { Daily } from './daily.js';
import { KidDay } from './kidday.js';
import { TX } from './trip.js';
import { mat, mesh, clamp, lerp, ease, pop } from './people.js';
import { R } from './garage.js';
import { W, H } from './show.js';

const { sin, cos, PI, abs, sign, sqrt } = Math, HIGH = .084, SOFT = [0xf0427f, 0x1f9bf0, 0xffb800, 0x35b858, 0x8a52ee], TINT = { cat: '#ffb05a', lion: '#ffd93b', koala: '#9fe0ff', elephant: '#b9c8ff' };

function pillow() { // a square cushion with thin edges
  const q = new THREE.SphereGeometry(1, 36, 22), p = q.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = Math.max(.001, Math.hypot(x, z)), k = n / Math.max(abs(x) / n, abs(z) / n); const a = x / n * lerp(n, k, .72), b = z / n * lerp(n, k, .72); p.setXYZ(i, a * .47, sign(y) * sqrt(abs(y)) * HIGH * .56, b * .37); } q.computeVertexNormals(); return q;
}

export class KidQuiz extends KidDay {
  constructor(story, loud) {
    super(story, loud); this.hours = story.hours; const soft = pillow(), skins = SOFT.map(c => new THREE.MeshStandardMaterial({ color: c, roughness: .8, envMapIntensity: .6 }));
    this.stacks = Object.fromEntries(Object.entries(this.hours).map(([w, n], k) => { const g = new THREE.Group(); this.world.add(g); return [w, { g, all: Array.from({ length: n }, (_, i) => mesh(soft, skins[(i + k) % 5], g)) }]; }));
    const gold = new THREE.MeshStandardMaterial({ color: 0xffc62e, metalness: .85, roughness: .22 }), c = this.crown = new THREE.Group(); this.world.add(c); mesh(new THREE.CylinderGeometry(.17, .155, .07, 40, 1, true), gold, c, 0, .035, 0).material.side = THREE.DoubleSide; for (let i = 0; i < 7; i++) { const a = i / 7 * 2 * PI; mesh(new THREE.ConeGeometry(.05, .15, 14), gold, c, cos(a) * .165, .13, sin(a) * .165); mesh(new THREE.SphereGeometry(.026, 16, 12), mat([0xff4f7a, 0x4fb8ff][i % 2], { roughness: .15 }), c, cos(a) * .168, .215, sin(a) * .168); }
    const l = this.leaf = new THREE.Group(), green = mat(0x5da24a, { roughness: .6 }); this.world.add(l); mesh(new THREE.CylinderGeometry(.008, .012, .42, 8), mat(0x7a5a38), l, 0, .12, 0); for (let i = 0; i < 7; i++) { const s = mesh(new THREE.SphereGeometry(1, 18, 12), green, l, (i % 2 ? 1 : -1) * .075, -.0 + i * .052, .01); s.scale.set(.095, .034, .012); s.rotation.z = (i % 2 ? 1 : -1) * .75; }
  }

  land(o, put, v, lt, len, t, l) {
    super.land(o, put, 'group', lt, len, t, l); for (const w of Object.keys(o.beasts)) delete o.beasts[w];
    const e = ease(clamp(lt / len)), X = o.x, H_ = this.hours, up = clamp((t - l.t0) / Math.max(.3, l.big - l.t0)), grow = w => H_[w] * ease(up); Object.assign(X, { stacks: {}, asleep: [], tags: {}, car: null, hide: null }); o.lens.room = 6; o.day = 'noon';
    const on = (w, x, z, n = 0, more = {}) => { X.stacks[w] = [x, z, n]; put(w, x, z, -x * .14, 0, { y: n * HIGH, noSpot: n > 0, ...more }); }, host = (x = 0, z = -.2, more = {}) => put('hamster', x, z, -x * .3, 0, more);
    const nap = w => { X.asleep.push(w); const i = w.length; return { f: { lid: 1, pupil: 0 }, face: 'calm', head: [.26 + sin(t * 1.5 + i) * .05, 0, .2 + sin(t * .8 + i) * .04], l: [.3, .42, .2], r: [-.3, .42, .2], pitch: .08 + sin(t * 1.5 + i) * .02, ears: 0, sq: 1 + sin(t * 1.5 + i) * .018 }; }, jolt = i => ({ act: 'fear', face: 'shocked', lift: abs(sin(t * 9 + i)) * .1 });
    const show = (...list) => list.forEach(w => { X.tags[w] = Math.round(X.stacks[w][2]); });

    switch (v) {
      case 'line': on('lion', -.55, -2.3, 0, nap('lion')); on('elephant', .62, -2.35, 0, { face: 'happy', f: { eye: 1.2 } }); on('cat', -.95, -1.15, 0, nap('cat')); on('koala', .95, -1.15, 0, nap('koala')); host(0, -.35); this.view(o, [lerp(.25, 0, e), 1.35, lerp(3.35, 2.75, e)], [0, .72, -1.2], 52, 3.4); break;
      case 'cat': case 'lion': { const n = grow(v), y = n * HIGH, tall = v === 'lion' ? 1.02 : .8, tired = v === 'lion' && t > l.t0 + (l.t1 - l.t0) * .76; on(v, 0, -1.5, n, tired ? { ...nap('lion'), open: this.talk('lion', t)[0] * .7, f: { lid: .85 } } : { face: up < 1 ? l.face : 'smug', ...(up < 1 ? { lift: abs(sin(t * 10)) * .04 } : {}) }); X.big = [Math.round(n), v]; this.view(o, [lerp(.35, -.1, e), y + tall * .95 + .25, 1.35], [0, y + tall * .92, -1.5], 54, 2.9); break; }
      case 'guess': on('cat', -.98, -2.1, H_.cat, { face: 'happy' }); on('lion', .98, -2.1, H_.lion, { face: 'smug' }); on('koala', 0, -2.2, 0, nap('koala')); host(0, -.15); show('cat', 'lion'); this.view(o, [0, 1.42, lerp(4.1, 3.7, e)], [0, 1.37, -1.6], 57, 5); break;
      case 'koala': { const n = grow('koala'); on('cat', -.98, -2.1, H_.cat, up > .7 ? jolt(1) : { face: 'happy' }); on('lion', .98, -2.1, H_.lion, up > .85 ? jolt(2) : { face: 'smug' }); on('koala', 0, -1.9, n, { ...nap('koala'), open: this.talk('koala', t)[0] * .9, f: { lid: .62 } }); X.asleep = []; show('cat', 'lion', 'koala'); const u = ease(up); this.view(o, [0, lerp(1.45, 1.95, u), lerp(3.5, 3.75, u)], [0, lerp(1.5, 1.74, u), -1.9], 57, lerp(5.0, 5.6, u)); break; }
      case 'win': on('cat', -.98, -2.1, H_.cat, this.move('cheer', t, 0)); on('lion', .98, -2.1, H_.lion, this.move('cheer', t + 1, 0)); on('koala', 0, -1.9, H_.koala, nap('koala')); host(0, -1.0); X.crown = clamp((lt - .15) / .45); X.bits = { at: [0, 2.6, -1.6], from: l.t0 + .3, n: 150 }; show('cat', 'lion', 'koala'); this.view(o, [0, 1.6, lerp(4.0, 3.6, e)], [0, 1.62, -1.8], 59, 5.4); break;
      case 'why': { const y = H_.koala * HIGH; on('koala', 0, -1.6, H_.koala, { f: { lid: lerp(.35, .85, e) }, face: 'happy', r: [-.2, .72 + sin(t * 4) * .02, .42], l: [.32, .5, .2], head: [.05 + e * .14, 0, .1 * e] }); X.crown = 1; X.leaf = true; this.view(o, [lerp(-.3, -.12, e), y + 1.05, lerp(1.0, .8, e)], [0, y + 1.0, -1.6], 50, 2.5); break; }
      case 'least': host(-.12, -.35, { act: 'whisper' }); on('elephant', .42, -2.0, 0, { face: 'happy', f: { eye: 1.25, look: [-.2, 0] }, lift: abs(sin(t * 6)) * .05 }); this.view(o, [.05, 1.0, lerp(2.1, 1.75, e)], [.06, .8, -.9], 50, 2.2); break;
      case 'two': { on('cat', -1.15, -3.6, H_.cat, jolt(1)); on('lion', 1.2, -3.8, H_.lion, jolt(2)); on('elephant', 0, -1.1, H_.elephant * ease(clamp(lt / .4)), { ...this.move('cheer', t, 0), flap: 1 }); X.big = [2, 'elephant']; this.view(o, [0, 2.0, lerp(3.1, 2.65, e)], [0, 1.22, -1.2], 54, 3.9); break; }
      default: on('cat', -1.12, -2.3, H_.cat, jolt(1)); on('lion', -.38, -2.5, H_.lion, jolt(2)); on('koala', .4, -2.5, H_.koala, nap('koala')); on('elephant', 1.16, -2.3, H_.elephant, { face: 'happy' }); host(-.62, .5, { act: 'whisper' }); X.crown = 1; show('cat', 'lion', 'koala', 'elephant'); this.view(o, [0, 1.4, lerp(4.3, 3.95, e)], [0, 1.28, -1.8], 58, 5.4);
    }
  }

  extra(o, t, s) {
    super.extra(o, t, s); const X = o.x || {}, b = this.beasts;
    for (const [w, { g, all }] of Object.entries(this.stacks)) { const p = X.stacks?.[w]; g.visible = !!p && p[2] > .02; if (!g.visible) continue; g.position.set(p[0], 0, p[1]); all.forEach((m, i) => { const k = clamp(p[2] - i), press = i > p[2] - 2 ? .86 : 1; m.visible = k > .02; m.position.set((R(i, 71) - .5) * .05 + sin(t * 1.3) * .0009 * i, (i + .5) * HIGH, (R(i, 72) - .5) * .04); m.rotation.y = (R(i, 73) - .5) * .3; m.scale.set(lerp(.5, 1, pop(k)), press * lerp(.4, 1, k), lerp(.5, 1, pop(k))); }); }
    this.crown.visible = X.crown !== undefined && X.crown !== null; if (this.crown.visible) { const h = b.koala.top(); this.crown.position.set(h.x - TX, h.y - .03 + (1 - ease(X.crown)) * 1.1, h.z); this.crown.rotation.set(0, t * .4, -.16); }
    this.leaf.visible = !!X.leaf; if (X.leaf) { const h = b.koala.hand(-1); this.leaf.position.set(h.x - TX, h.y, h.z + .05); this.leaf.rotation.set(.1, 0, .25 + sin(t * 4) * .06); }
  }

  spot(p) { const q = p.clone().project(this.cam); return [(q.x + 1) / 2 * W, (1 - q.y) / 2 * H]; } // where a point of the world is on the screen

  words(g, t, o, line) {
    this.story.hook = this.hook0; this.titleSize = undefined; Daily.prototype.words.call(this, g, t, { ...o, peep: 0 }, line); const X = o.x || {};
    for (const [w, n] of Object.entries(X.tags || {})) if (n) { const [x, y] = this.spot(this.beasts[w].top()); this.write(g, [[String(n), TINT[w]]], x, y - (w === 'koala' && X.crown ? 128 : w === 'elephant' ? 60 : 72), 92); }
    if (X.big?.[0]) this.write(g, [[String(X.big[0]), TINT[X.big[1]]], [X.big[0] === 1 ? 'HOUR' : 'HOURS', '#ffffff']], W / 2, X.big[1] === 'elephant' ? 462 : 500, X.big[1] === 'elephant' ? 106 : 128);
    for (const w of X.asleep || []) { const [x, y] = this.spot(this.beasts[w].top()); for (const i of [0, 1, 2]) { const u = (t * .55 + i / 3 + w.length * .13) % 1; this.write(g, [['Z', '#d6ecff']], x + 62 + u * 74, y + 26 - u * 120, 40 + u * 40, { alpha: sin(PI * u) }); } }
    const n = line?.count && line.nums.findLast(q => t >= q.a - .03); if (n) { const u = (t - n.a + .03) / .8; if (u < 1) this.write(g, [[String(n.n), ['#ff6f91', '#ffd93b', '#6fdcff'][n.n % 3]]], W / 2, 640, 250 * (.55 + .45 * pop(clamp(u * 4))), { alpha: Math.min(1, (1 - u) * 5) }); }
  }

  coverShot() { const s = this.shots.find(q => q.view === 'guess'); return { t: s.from + .5, cam: { p: [TX, 1.75, 4.1], look: [TX, 1.95, -2], fov: 56 } }; }
}
