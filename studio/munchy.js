// Munchy Meadow, one new wordless episode a day. The story file names two animals, a food, a place and seven scenes;
// this file puts them on one time line and draws any moment of it.
import * as THREE from 'three';
import { lerp, ease, pop, mesh } from './people.js';
import { makeBeast } from './zoo.js';
import { makeMeadow, PLACES } from './meadow.js';
import { makeFood, makeHalf } from './foods.js';
import { makeBits } from './terrace.js';
import { V, R, mix, seg, stream } from './tools.js';
import { Grade } from './grade.js';
import { OPEN, LOSS, TRY, TEAM, SHARE, BONUS } from './munchy-scenes.js';

export const W = 1080, H = 1920;
const { sin, cos, PI, abs, max, min, floor } = Math, SIZE = 1.4, TAIL = .8;
const PARTS = [OPEN, LOSS, TRY, TRY, TEAM, SHARE, BONUS], CRUMBS = { watermelon: [0xff4b57, 0xff8a92], donut: [0xff7fb4, 0xe0a35a], cookie: [0xd9964c, 0x4a2716], cheese: [0xffcb2e, 0xffe27a], strawberry: [0xf5313f, 0xff8a92], cupcake: [0xffa6cc, 0xfff0d0], pizza: [0xffd34d, 0xe8a94e], 'ice cream': [0xff9cc2, 0xfff3d9], carrot: [0xff8a24, 0xffb066], banana: [0xffd83a, 0xfff3c0], corn: [0xffd83a, 0xffe777], apple: [0xf03a3a, 0xfff0c8] };
const WORDS = { sneeze: ['ACHOO!', '#5cc8ff', 200], bite: ['YUM!', '#ff5c7a', 210], cork: ['POP!', '#ffd21f', 210], splash: ['SPLASH!', '#5cc8ff', 180], gush: ['WHOOSH!', '#5cc8ff', 170], stomp: ['BOING!', '#ffd21f', 190], crunch: ['CHOMP!', '#ff8a24', 180] };

export class Munchy {
  constructor(story) {
    this.story = story; const T = PLACES[story.place];
    const r = this.r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setPixelRatio(1); r.setSize(W, H, false); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.04; r.localClippingEnabled = true;
    this.canvas = document.createElement('canvas'); this.canvas.width = W; this.canvas.height = H; this.g = this.canvas.getContext('2d');
    this.grade = new Grade(r, W, H); const s = this.scene = new THREE.Scene(); s.fog = new THREE.Fog(T.fog, 24, 80); this.cam = new THREE.PerspectiveCamera(40, W / H, .05, 220);
    this.hemi = new THREE.HemisphereLight(...T.hemi); this.key = new THREE.DirectionalLight(...T.key); this.rim = new THREE.DirectionalLight(0xffe0a8, 1.3); s.add(this.hemi, this.key, this.key.target, this.rim, this.rim.target);
    this.key.castShadow = true; this.key.shadow.mapSize.set(2048, 2048); this.key.shadow.bias = -.0005; this.key.shadow.normalBias = .02; Object.assign(this.key.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: .1, far: 26 });
    const M = this.M = makeMeadow(s, story.place); this.big = makeBeast(story.big); this.small = makeBeast(story.small); s.add(this.big.root, this.small.root); this.bits = makeBits(s);
    this.kB = this.big.Z.size; this.kS = this.small.Z.size; this.isle = [.66, .26, .3]; this.crumbs = CRUMBS[story.food];
    const food = () => { const f = makeFood(story.food); s.add(f); f.visible = false; return f; }; this.food = food(); this.giant = food(); this.crumb = food(); this.half = { small: makeHalf(story.food, 1), big: makeHalf(story.food, -1) }; s.add(this.half.small, this.half.big);
    this.rain = Array.from({ length: 24 }, food); this.orchard = [[.1, .42, .95], [-.62, .3, .72], [.66, .3, .62], [-.3, -.08, .92], [.42, -.06, .9], [-.42, 1.0, .58], [.45, .95, .55], [0, 1.5, .5], [-1.05, .02, .45]].map(p => { const f = food(); f.userData.home = p; return f; });
    this.cloud = M.clouds[0].clone(); s.add(this.cloud); this.cloud.visible = false;
    { const g = this.butterfly = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: 0xff6fb0, side: THREE.DoubleSide, roughness: .6 }), m2 = new THREE.MeshStandardMaterial({ color: 0xffd23f, side: THREE.DoubleSide, roughness: .6 }); this.wings = [-1, 1].map(k => { const w = new THREE.Group(); g.add(w); for (const [x, y, a, b, q] of [[.055, .035, .055, .045, m], [.045, -.03, .04, .035, m2]]) { const e = mesh(new THREE.CircleGeometry(1, 24), q, w, k * x, y, 0); e.scale.set(a, b, 1); } return w; }); mesh(new THREE.CapsuleGeometry(.009, .07, 5, 10), new THREE.MeshStandardMaterial({ color: 0x3a2a2a }), g); s.add(g); }
    { const g = this.paddle = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: 0xc98a4b, roughness: .7 }); mesh(new THREE.CylinderGeometry(.018, .018, .8, 10), m, g, 0, -.1, 0); const b = mesh(new THREE.SphereGeometry(1, 20, 14), new THREE.MeshStandardMaterial({ color: 0xff5c7a, roughness: .5 }), g, 0, -.52, 0); b.scale.set(.085, .15, .022); s.add(g); }
    { const m = new THREE.MeshStandardMaterial({ color: this.big.Z.limb || this.big.Z.skin, roughness: .78 }); this.tube = mesh(new THREE.BufferGeometry(), m, s); this.tube.frustumCulled = false; this.fist = mesh(new THREE.SphereGeometry(.105, 22, 16), new THREE.MeshStandardMaterial({ color: this.big.Z.limb || this.big.Z.foot, roughness: .6 }), s); }

    // the time line
    M.set('picnic'); M.bend(0); M.tree.updateMatrixWorld(true); this.shots = []; this.cues = []; this.parts = []; let at = 0;
    story.scenes.forEach((name, i) => { const make = PARTS[i][name]; if (!make) throw new Error(`no such scene: ${name}`); const q = make(this); q.shots.forEach(([from, draw], k) => this.shots.push({ from: at + from, base: at, start: from, len: (q.shots[k + 1]?.[0] ?? q.d) - from, draw, name: `${name} ${k + 1}`, whip: k === 0 && [2, 3, 4, 5].includes(i) ? (i % 2 ? -1 : 1) : 0 })); q.cues.forEach(([t, ...c]) => this.cues.push([at + t, ...c])); this.parts.push({ from: at, to: at + q.d, name, mood: q.mood }); at += q.d; });
    const first = this.shots[0]; this.shots.push({ ...first, from: at, base: at + TAIL, start: -TAIL, whip: 1, name: 'again' }); this.parts.push({ from: at, to: at + TAIL, name: 'again', mood: this.parts[0].mood }); this.again = at; this.end = at + TAIL; this.cues.sort((a, b) => a[0] - b[0]); // it runs into its own first picture
    this.shots.forEach((q, i) => { q.to = this.shots[i + 1]?.from ?? this.end; });
    this.words = this.cues.filter(([, n, v]) => WORDS[n] && !(n === 'splash' && v < .9) && !(n === 'stomp' && !this.story.scenes.includes('seesaw'))).filter(([t, n], i, all) => n !== 'stomp' || i === all.findLastIndex(q => q[1] === 'stomp')).map(([t, n]) => [t, ...WORDS[n]]);
  }

  nook() { return this.M.crownAt(.06, .42, .98); }

  place(m, at, rot = 0, s = 1, turn = 0) { m.visible = true; m.position.set(...(at.toArray ? at.toArray() : at)); m.rotation.set(0, turn, rot); m.scale.setScalar(SIZE * s); }

  held(o) { const g = this[o.in]; const p = g.hand(1).add(g.hand(-1)).multiplyScalar(.5); return p.add(V(o.off || [0, 0, 0]).applyAxisAngle(V([0, 1, 0]), g.root.rotation.y)); }

  draw(t) {
    const s = this.shots.findLast(x => x.from <= t + 1e-6) || this.shots[0], q = t - s.base, lt = t - s.from, M = this.M, tm = { time: t }, on = v => typeof v === 'function' ? v() : v;
    M.set('picnic'); M.bend(0); M.crown.updateMatrixWorld(true); const o = s.draw(q, q - s.start, s.len), c = o.cam, pond = o.set === 'pond'; M.set(o.set); M.bend(o.bend || 0, o.wob || 0); M.tree.updateMatrixWorld(true);
    const lk = V(c.look); this.key.target.position.copy(lk); this.key.position.copy(lk).add(V([4.0, 8, 5.4])); this.rim.target.position.copy(lk); this.rim.position.copy(lk).add(V([-4, 3, -5]));
    for (const n of ['big', 'small']) { const v = on(o[n]); if (v) this[n].set({ ...v, ...tm }); else this[n].hide(); }

    // the food: in the tree, on its lily pad, in somebody's hands, or flying about
    const f = this.food, at = o.isleAt; f.visible = false; if (o.food) this.place(f, o.food.in ? this.held(o.food) : o.food.at, o.food.rot, o.food.s, o.food.in ? this[o.food.in].root.rotation.y * .6 : 0); else if (o.inTree) this.place(f, this.nook(), .12 + (o.wob || 0) * .8 - (o.bend || 0) * .4); else if (pond && at && o.isleFood !== false && o.food === undefined) this.place(f, [at[0], at[1] + sin(t * 3) * .012 - (o.dip || 0), at[2]], sin(t * 2.2) * .05);
    for (const n of ['small', 'big']) { const h = this.half[n], w = o.halves?.[n]; h.visible = !!w; if (!w) continue; const g = this.small, given = o.halves.big === 'big', p = n === 'small' ? (given ? this.held({ in: 'small', off: [-.05, .06, .05] }) : g.hand(1).add(V([-.02, .07, .06]))) : w === 'big' ? (this.big.Z.trunk ? this.big.tipOf().add(V([.05, .02, .05])) : this.held({ in: 'big', off: [.06, .06, .05] })) : g.hand(-1).add(V([.02, .07, .06])); this.place(h, p, n === 'small' ? -.14 : .14, .84, (n === 'big' && w === 'big' ? this.big : g).root.rotation.y * .5); h.userData.cut(); }

    // the tree's own apples, and the fall of three of them
    const T = M.tree.position; M.apples.forEach((a, i) => { const h = M.crownAt(...a.userData.home), hit = o.apples?.[i]; a.visible = !o.orchard && this.story.food !== 'apple'; a.rotation.z = i; if (hit !== undefined) { const head = [-.38, 1.0 * this.kB + .72, .32], rest = [[-1.25, .1, .9], [.35, .1, 1.05], [-.85, .1, 1.25]][i]; let p = h.toArray(); if (q >= hit) { const u = seg(q, hit, hit + .6); p = mix(head, rest, u); p[1] += sin(u * PI) * .55; if (u < 1) a.rotation.z = q * 9; } else if (q > hit - .3) p = mix(p, head, seg(q, hit - .3, hit) ** 2); h.set(...p); } a.position.copy(h).sub(T); });

    // things that belong to one scene only
    M.saw.visible = o.saw !== undefined; M.plank.rotation.z = o.saw || 0; M.melon.visible = false;
    M.feather.visible = !!o.feather; if (o.feather) { M.feather.position.set(...o.feather.slice(0, 3)); M.feather.rotation.z = o.feather[3]; M.feather.scale.setScalar(1.6); }
    M.sprout.visible = !!o.sprout && o.sprout.s > .01; if (M.sprout.visible) { M.sprout.position.set(...o.sprout.at); M.sprout.scale.setScalar(o.sprout.s); }
    this.butterfly.visible = !!o.butterfly; if (o.butterfly) { this.butterfly.position.set(...o.butterfly); this.butterfly.scale.setScalar(1.5); this.wings.forEach((w, i) => { w.rotation.y = (i ? -1 : 1) * (.2 + abs(sin(t * 19)) * 1.1); }); }
    if (pond) { M.ripple(t, o.level ?? 1); const P = o.pads || [[-.32, .035, .72], [1.02, .035, -.12], [.98, .035, .68]], wave = (x, i) => sin(t * 2.4 + i * 1.7) * .006; M.pads[0].visible = !!at; if (at) M.pads[0].position.set(at[0], .035 - (o.dip || 0), at[2]); P.forEach((p, i) => { const m = M.pads[i + 1]; m.visible = true; m.position.set(p[0], p[1] + wave(p, i), p[2]); m.rotation.set(0, i * 2, 0); }); if (o.hat) { const g = o.hat === 'small' ? this.small : this.big, m = M.pads[o.hat === 'small' ? 3 : 1], h = g.top(); m.position.set(h.x, h.y - .02, h.z); m.rotation.set(.12, 1, sin(t * 5) * .06); } }
    this.paddle.visible = !!o.paddle; if (o.paddle) { const p = this.held({ in: 'small' }); this.paddle.position.set(p.x + .02, p.y - .02, p.z + .06); this.paddle.rotation.set(-.55, 0, .35 + o.paddle.side * .4); }
    M.jet.visible = !!o.jet; if (o.jet) { M.jet.position.set(o.jet.at[0], 0, o.jet.at[1]); M.jet.scale.set(1 + sin(t * 30) * .05, max(.01, o.jet.h), 1 + cos(t * 27) * .05); }
    this.tube.visible = this.fist.visible = !!o.tube; if (o.tube) { const a = V(o.tube.from), b = V(o.tube.to), m = a.clone().lerp(b, .45); m.y = max(a.y, b.y) + .3; this.tube.geometry.dispose(); this.tube.geometry = new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, m, b), 26, .068, 14); this.fist.position.copy(b); }

    // the surprise at the end
    this.giant.visible = o.giant > .01; if (this.giant.visible) { this.giant.position.set(0, 1.12 * o.giant, -.45); this.giant.rotation.set(0, sin(t * 2) * .12, sin(t * 3) * .03); this.giant.scale.setScalar(4.6 * o.giant); } M.tree.visible = !(o.giant > .01);
    this.crumb.visible = !!o.crumb; if (o.crumb) this.place(this.crumb, o.crumb, t * 9, .45);
    this.cloud.visible = o.cloud > .01; if (this.cloud.visible) { this.cloud.position.set(0, 3.3 + sin(t * 2) * .05, -.4); this.cloud.scale.setScalar(.42 * o.cloud); }
    this.rain.forEach((m, i) => { const r = o.rain ? o.rain.t - i * .07 : -1; m.visible = r > 0; if (r <= 0) return; const x = (i % 2 ? 1 : -1) * (.25 + R(i) * 1.0), z = i % 3 ? -.75 + R(i, 1) * .6 : 1.3 + R(i, 1) * .25, floorY = .26, fall = .55, u = r / fall; let y = floorY, spin = i; if (u < 1) y = lerp(3.4, floorY, u * u); else { const b = (r - fall) / .42; y = floorY + (b < 1 ? sin(b * PI) * .42 : b < 1.6 ? sin((b - 1) / .6 * PI) * .12 : 0); spin = i + min(r - fall, .67) * (i % 2 ? 3 : -3); } this.place(m, [x, y, z], (u < 1 ? i + r * 5 : spin) % 6.28 * .15, .8); });
    this.orchard.forEach((m, i) => { const r = o.orchard === undefined ? -1 : o.orchard - i * .085; m.visible = r > 0; if (r > 0) this.place(m, M.crownAt(...m.userData.home), sin(t * 4 + i) * .12, .82 * pop(r / .22)); });

    M.tick(t); const air = { snow: [16, 'puff', .034, 0xffffff], leaf: [7, 'bit', .05, M.look.leaf], glow: [7, 'puff', .022, 0xfff2a0], star: [6, 'star', .035, [0xffffff, 0xffe14d]] }[M.look.air];
    this.bits([...(o.bits ? o.bits() : []), ...(air ? stream(t + 8, 0, 99, air[0] / 3, 3, (u, i) => ({ k: air[1], p: [(R(i) - .5) * 5 + sin(u * 5 + i) * .25, M.look.air === 'glow' ? .3 + u * 2.4 : 3.9 - u * 3.9, -1.2 + R(i, 1) * 2.4], s: air[2] * (.7 + R(i, 2) * .6), c: Array.isArray(air[3]) ? air[3][i % air[3].length] : air[3], r: u * 6 + i, ry: u * 7, a: .9 * sin(min(1, u * 1.1) * PI) ** .4 })) : [])]);
    const n = .008, sh = (o.shake || 0) * .03, cam = this.cam; cam.fov = c.fov * (1 - (o.punch || 0) * .1); cam.position.set(c.p[0] + sin(t * 1.3) * n + sin(t * 61) * sh, c.p[1] + sin(t * 1.7 + 1) * n + sin(t * 53) * sh, c.p[2]); if (s.base > t || s.base === 0) { cam.position.x -= sin(t * 1.3) * n; cam.position.y -= sin(t * 1.7 + 1) * n; } cam.lookAt(...c.look); cam.rotateZ(sin(t * 47) * sh * .5); cam.updateProjectionMatrix(); this.grade.render(this.scene, cam, { sharp: lk.distanceTo(cam.position), room: 1.6, amount: .75 });
    const g = this.g; g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; if (s.whip && lt < .3) { g.fillStyle = M.look.sky[1]; g.fillRect(0, 0, W, H); g.save(); g.beginPath(); g.arc(W / 2, H * .5, 120 + 1000 * ease(lt / .3), 0, 7); g.clip(); g.drawImage(this.r.domElement, 0, 0); g.restore(); } else g.drawImage(this.r.domElement, 0, 0);
    this.overlay(g, t, o);
  }

  overlay(g, t, o) { // only a few sound words: small children cannot read, and it must work in every country
    const F = '"Baloo 2", "Segoe UI Black", "Arial Black", sans-serif';
    if (o.lines) { g.save(); g.translate(W * .5, H * .5); for (let i = 0; i < 46; i++) { const a = i / 46 * PI * 2 + R(i, floor(t * 24)) * .1, r = 640 + R(i, floor(t * 24) + 9) * 260, w = .006 + R(i, 4) * .012; g.globalAlpha = .6 * o.lines; g.fillStyle = '#fff'; g.beginPath(); g.moveTo(cos(a) * r, sin(a) * r); g.lineTo(cos(a - w) * 1500, sin(a - w) * 1500); g.lineTo(cos(a + w) * 1500, sin(a + w) * 1500); g.fill(); } g.restore(); }
    this.words.forEach(([t0, s, fill, size], i) => { const q = t - t0 - .02, life = .8; if (q < 0 || q > life) return; const k = pop(q / .18) * (1 - ease((q - life + .14) / .14)); if (k <= .02) return; g.save(); g.translate(540, 440); g.rotate(i % 2 ? .06 : -.08); g.scale(k, k); g.font = `800 ${size}px ${F}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = size * .3; g.strokeStyle = '#ffffff'; g.strokeText(s, 0, 0); g.lineWidth = size * .14; g.strokeStyle = '#2b2350'; g.strokeText(s, 0, 0); g.fillStyle = fill; g.fillText(s, 0, 0); g.restore(); });
  }
}
