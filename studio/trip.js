// Directs one day of the road trip like a travel vlog. The story file names the place ("show") and the cameras ("cam") of every
// line; this file builds the places, seats everybody in the car, lets the road pass by and counts the money that is left.
import * as THREE from 'three';
import { Daily } from './daily.js';
import { cloud, softMap } from './stage.js';
import { makePerson, mat, mesh, paint, clamp, lerp, ease } from './people.js';
import { dress } from './pbr.js';
import { Film } from './film.js';
import { W, H } from './show.js';
import { R, SPAN, wrap, Row, bar, slab, merge, asphalt, grass, water, makeCar, makeTruck, palm, tree, pole, bush, hills, bridge, makeMap, pump, stall, sign, chikoo } from './garage.js';

const { sin, cos, PI, abs, max, min, floor, hypot } = Math, V = (...a) => new THREE.Vector3(...a), mix = (a, b, k) => a.map((v, i) => lerp(v, b[i], k));
export const TX = 200;
const SPEED = { mumbai: 15, road: 17, dusk: 15 };
const VENDOR = { name: 'Bhaiya', skin: 0xa8703f, hair: 0x1d1a1a, hairStyle: 'short', top: ['check', '#f3ead6', '#3f7fb0'], legs: 0x5a4a3c, shoes: 0x3a2a20, moustache: 0x1d1716, size: 1.02 };

// sky colours from the top to the horizon, and the colour far away on the ground
const SKY = {
  morning: { up: ['#2f78cf', '#79b4e8', '#cfe3ea', '#ffe2b4'], far: 0xe9dcc4, sun: [-.55, .32, -.77], glow: '255,232,190', cloud: '255,250,240' },
  noon: { up: ['#1f6bd0', '#5aa5ea', '#a9d5f5', '#e6f3f8'], far: 0xd3e6ee, sun: [-.4, .75, .5], glow: '255,250,235', cloud: '255,255,255' },
  dusk: { up: ['#1b2352', '#5a4380', '#d9697a', '#ffb060'], far: 0xc9786a, sun: [.25, .08, -.96], glow: '255,190,110', cloud: '255,140,120' },
  night: { up: ['#040817', '#0b1636', '#1a2a58', '#33406e'], far: 0x18213f, sun: [.45, .5, .74], glow: '190,210,255', cloud: '60,76,120', stars: 1 },
};
const skies = {};
function skyPaint(name) { // painted once: the soft clouds are blurred all together, because every blur is slow without a graphics card
  const s = SKY[name], W2 = 2048, H2 = 1024; return skies[name] ||= paint(W2, H2, q => {
    const e = q.createLinearGradient(0, 0, 0, H2 / 2); s.up.forEach((c, i) => e.addColorStop([0, .45, .8, 1][i], c)); q.fillStyle = e; q.fillRect(0, 0, W2, H2 / 2 + 2); q.fillStyle = '#' + new THREE.Color(s.far).getHexString(); q.fillRect(0, H2 / 2, W2, H2 / 2);
    if (s.stars) for (let i = 0; i < 900; i++) { q.fillStyle = `rgba(255,255,255,${.25 + .75 * R(i, 2)})`; q.beginPath(); q.arc(R(i) * W2, R(i, 1) ** .8 * H2 * .47, .6 + R(i, 3) * 1.3, 0, 7); q.fill(); }
    const soft = document.createElement('canvas'), z = soft.getContext('2d'); soft.width = W2; soft.height = H2; for (let i = 0; i < 26; i++) { const x = R(i, 5) * W2, y = H2 * (.24 + R(i, 6) * .2), big = 30 + R(i, 7) * 60; for (let k = 0; k < 9; k++) { const a = x + (k - 4) * big * .55, b = y + sin(k * 2 + i) * big * .12, r = big * (.75 - abs(k - 4) * .13), g = z.createRadialGradient(a, b, 0, a, b, r); g.addColorStop(0, `rgba(${s.cloud},${name === 'night' ? .16 : .42})`); g.addColorStop(1, `rgba(${s.cloud},0)`); z.fillStyle = g; for (const o of [-W2, 0, W2]) { z.save(); z.translate(o, 0); z.fillRect(a - r, b - r * .55, r * 2, r * 1.1); z.restore(); } } } q.filter = 'blur(7px)'; q.drawImage(soft, 0, 0); q.filter = 'none';
  });
}
function skyDome(name) {
  const m = new THREE.MeshBasicMaterial({ side: THREE.BackSide, fog: false, depthWrite: false, map: skyPaint(name) }); const o = new THREE.Mesh(new THREE.SphereGeometry(190, 48, 32), m); o.renderOrder = -5; o.frustumCulled = false; return o;
}
const halo = (parent, name) => { const s = SKY[name], g = new THREE.Group(), p = V(...s.sun).normalize().multiplyScalar(170); parent.add(g); const one = (size, k, o) => { const q = new THREE.Sprite(new THREE.SpriteMaterial({ map: softMap(), transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending, opacity: o, color: new THREE.Color(`rgb(${s.glow})`).multiplyScalar(k) })); q.position.copy(p); q.scale.setScalar(size); g.add(q); }; if (name === 'night') { const m = new THREE.Mesh(new THREE.SphereGeometry(5, 32, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.65, 1.8), fog: false })); m.position.copy(p); g.add(m); one(60, .35, .5); } else { one(26, 5, 1); one(110, .7, .7); } return g; };

export class Trip extends Daily {
  constructor(story, loud) {
    super(story, loud); this.grade = new Film(this.r, W, H); const K = this.kit(); const s = this.scene, r = this.r; story.end = story.lines.at(-1).t1 + (story.tail ?? 1); this.shots.at(-1).to = story.end;
    const world = this.world = new THREE.Group(); world.position.x = TX; s.add(world); const G = this.G = {}, group = n => { const g = new THREE.Group(); g.visible = false; world.add(g); return G[n] = g; };
    this.sky = Object.fromEntries(Object.keys(SKY).map(n => { const g = new THREE.Group(); g.visible = false; g.add(skyDome(n)); halo(g, n); world.add(g); return [n, g]; }));
    // light from the sky for all the reflections
    this.env = Object.fromEntries(Object.keys(SKY).map(n => { const e = new THREE.Scene(), d = skyDome(n); d.scale.setScalar(.1); e.add(d); const sun = new THREE.Mesh(new THREE.SphereGeometry(1.5, 16, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(`rgb(${SKY[n].glow})`).multiplyScalar(n === 'night' ? 6 : 26) })); sun.position.set(...SKY[n].sun).multiplyScalar(14); e.add(sun); const p = new THREE.PMREMGenerator(r), t = p.fromScene(e, .02, .1, 60).texture; p.dispose(); return [n, t]; }));
    this.car = makeCar(world, K.car); const plane = (w, l, m, parent, x, y) => { const o = mesh(new THREE.PlaneGeometry(w, l), m, parent, x, y, 0); o.rotation.x = -PI / 2; o.castShadow = false; return o; };

    // ---------- the road: ours with three lanes, a green strip and the other side ----------
    const tar = K.tar || asphalt(), tarM = (w) => { const m = new THREE.MeshStandardMaterial({ roughness: 1 }); for (const k of ['map', 'normalMap', 'roughnessMap']) { m[k] = tar[k].clone(); m[k].repeat.set(w / 5, SPAN / 5); m[k].needsUpdate = true; } this.rolling.push([m, 5]); return m; }; this.rolling = [];
    const lines = (g, xs, solid) => new Row(g, [[new THREE.BoxGeometry(.14, .012, solid ? 8.1 : 3).translate(0, .012, 0), mat(0xf4f1e4, { roughness: .6 })]], xs.flatMap(x => Array.from({ length: SPAN / 8 }, (_, i) => [x, i * 8]))); this.rows = [];
    { const g = group('road'); plane(12.6, SPAN, tarM(12.6), g, 0, 0); plane(11.5, SPAN, tarM(11.5), g, -14.2, 0); this.rows.push(lines(g, [-1.9, 1.9]), lines(g, [-5.7, 5.7], true), lines(g, [-12.3, -16.1]), lines(g, [-9, -19.6], true)); }
    const gr = grass(), field = group('field'), soil = new THREE.MeshStandardMaterial({ roughness: 1 }); for (const k of ['map', 'normalMap', 'roughnessMap']) { soil[k] = gr[k]; gr[k].repeat.set(60, 40); } this.rolling.push([soil, 6]); plane(360, SPAN * 1.5, soil, field, 0, -.03);
    this.rows.push(new Row(field, bush(), Array.from({ length: 60 }, (_, i) => [-7.4 + R(i) * .5, i * 4, .8 + R(i, 1) * .5, R(i, 2) * 6])), new Row(field, palm(), Array.from({ length: 22 }, (_, i) => [(i % 2 ? 1 : -1) * (13 + R(i) * 16) - (i % 2 ? 0 : 12), i * SPAN / 22 + R(i, 1) * 6, .85 + R(i, 2) * .4, R(i, 3) * 6])), new Row(field, tree(), Array.from({ length: 46 }, (_, i) => [(i % 2 ? 1 : -1) * (12 + R(i, 4) * 34) - (i % 2 ? 0 : 12), i * SPAN / 46 + R(i, 5) * 5, .8 + R(i, 6) * .9, R(i, 7) * 6])), new Row(field, pole(), Array.from({ length: 8 }, (_, i) => [9.4, i * 30])), new Row(field, [[new THREE.BoxGeometry(.18, .9, .12).translate(0, .45, 0), mat(0xffffff, { roughness: .6 })], [new THREE.BoxGeometry(.19, .2, .13).translate(0, .8, 0), mat(0xe2231a, { roughness: .6 })]], Array.from({ length: 24 }, (_, i) => [7.2, i * 10]))); this.ridge = new THREE.Group(); field.add(this.ridge); hills(this.ridge, 0x5f8a55);
    { const g = group('traffic'); [this.truck, this.truck2, this.taxi] = [0, 1, 2].map(i => makeTruck(g, K.trucks?.[i])); } { const g = group('gantry'); this.gantry = sign(g, 9.6, 3.3, K.gantry || [['NH 48', .2, .24, '#ffe14a'], ['VAPI · SURAT', .5, .24], ['GUJARAT', .8, .24]], { legs: 'gate', y: 6.9 }); this.gantry.rotation.y = PI; }
    // ---------- the sea bridge ----------
    { const g = group('mumbai'); plane(13.6, SPAN, tarM(13.6), g, 0, 0); const deck = mesh(new THREE.BoxGeometry(14.4, .8, SPAN), mat(0xcfcabd), g, 0, -.42, 0); deck.castShadow = false; this.rows.push(lines(g, [-1.9, 1.9]), lines(g, [-5.8, 5.8], true)); this.bridge = bridge(g); const w = water(); this.sea = new THREE.MeshPhysicalMaterial({ color: 0x1d6f86, roughness: .16, normalMap: w.normalMap, envMapIntensity: 1.1 }); w.normalMap.repeat.set(46, 40); this.sea.normalScale.set(.55, .55); plane(380, SPAN * 1.6, this.sea, g, 0, -7.5); }
    // ---------- stops ----------
    { const g = group('pump'); pump(g, K.pump); } { const g = group('stall'); const q = this.stall = stall(g, K.stall); q.position.set(.35, 0, -1.7); const mud = mesh(new THREE.CircleGeometry(7, 40), new THREE.MeshStandardMaterial({ color: 0xb58a5a, roughness: 1, normalMap: gr.normalMap }), g, 0, .0, -1); mud.rotation.x = -PI / 2; mud.castShadow = false; }
    { const g = group('night'); this.border = sign(g, 3.0, 1.9, K.border || [['WELCOME TO', .22, .16], ['GUJARAT', .5, .27, '#ffe14a'], ['VAPI', .8, .2]], { x: 4.3, y: 2.9, z: 1.6 }); this.border.rotation.y = PI - .35; this.border.face.material.emissiveIntensity = .35; this.flies = cloud(g, 26, softMap, true); }
    { const g = group('map'); this.map = makeMap(g, makeCar(g, K.car), K.map); }
    const v = this.people.vendor = makePerson(VENDOR); s.add(v.root); for (const n of ['kabir', 'papa', 'mummy', 'vendor']) dress(this.people[n]); const c = this.props.chikoo = new THREE.Group(); chikoo(c, 0, .1, .02, .088); s.add(c); c.visible = false; s.fog = new THREE.Fog(0xffffff, 40, 150);
    Object.assign(this.key.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: .5, far: 40 }); this.key.shadow.camera.updateProjectionMatrix(); this.key.shadow.radius = 3; this.key.shadow.bias = -.0008; this.key.shadow.normalBias = .035; this.rim.castShadow = false;
  }

  kit() { return {}; } // another trip (kidtrip.js) names its own car, signs, stall and map here
  extra() {} // and moves its own things before the picture is taken

  plan() {
    const st = this.story, lines = st.lines; this.S = {}; this.hero = 'kabir'; this.fixA = this.fixB = st.end; this.marks = {}; this.curve = [[0, .3], [st.end + 9, .3]]; const shots = [];
    lines.forEach((l, i) => { const from = i ? max(lines[i - 1].t1 + .02, l.t0 - (l.lead ?? .1)) : 0, n = l.cam.length; l.cam.forEach((view, j) => { const want = lerp(l.t0, l.t1, j / n), at = j ? l.words.reduce((b, w) => abs(w.a - want) < abs(b - want) ? w.a : b, want + 9) : from; shots.push({ from: at, view, line: l, seed: shots.length }); }); });
    shots.forEach((s, i) => { s.to = shots[i + 1]?.from ?? st.end; }); this.hook0 = st.hook; this.knocks = lines.filter(l => l.beat === 'worse' && l.lead || l.beat === 'climax' || l.beat === 'twist').flatMap(l => l.beat === 'worse' ? [l.t0 - .62, l.t0 - .42] : l.beat === 'climax' ? [l.t0 - .45, l.t0 - .25, l.t1 + .02, l.t1 + .2, l.t1 + .38] : []);
    this.spent = (st.money || []).slice(1).map(([id, left], i) => { const l = lines.find(q => q.id === id); return { at: lerp(l.t0, l.t1, id === 4 ? .5 : .2), left, was: st.money[i][1] }; }); return shots;
  }
  money(t) { let m = this.story.money?.[0][1] ?? 0; for (const s of this.spent) if (t > s.at) m = lerp(s.was, s.left, ease((t - s.at) / .5)); return Math.round(m / 10) * 10; }
  knock(t) { return max(0, ...this.knocks.map(k => t < k ? 0 : Math.exp(-(t - k) * 14))); }

  compose(s, t) {
    const l = s.line, lt = t - s.from, q = clamp(lt / (s.to - s.from)), e = ease(q), k = t >= l.t0 && t < l.t1 ? this.loud(l, t - l.t0) || 0 : 0, at = l.show, v = s.view, people = {}, hold = [], drive = SPEED[at] || 0, d = drive * t, bump = drive ? sin(t * 9.3) * .008 + sin(t * 14.1) * .005 : 0, inCar = ['cab', 'mom', 'link', 'low', 'chase'].includes(v);
    const go = (a, b) => ({ p: mix(a.p, b.p, e), look: mix(a.look, b.look, e), fov: lerp(a.fov, b.fov ?? a.fov, e) });
    let cam = ({
      cab: () => go({ p: [.1, 2.02, 3.05], look: [.02, 1.82, 0], fov: 60 }, { p: [.04, 2.0, 2.75], look: [.02, 1.84, 0] }), mom: () => go({ p: [.03, 1.98, .72], look: [0, 1.93, -.85], fov: 64 }, { p: [.0, 1.97, .55], look: [0, 1.95, -.85] }),
      link: () => go({ p: [-4.4, .8, 8.6], look: [.2, 4.0, -3], fov: 64 }, { p: [-3.0, 1.1, 7.4], look: [.1, 3.4, -3] }), chase: () => go({ p: [-3.6, 6.4, -13], look: [0, 2.6, 8], fov: 56 }, { p: [-1.7, 3.3, -8.4], look: [0, 3.2, 8] }), low: () => go({ p: [3.0, .62, 5.6], look: [-.1, 1.55, 0], fov: 56 }, { p: [2.2, .75, 5.0], look: [-.1, 1.6, 0] }),
      pump: () => go({ p: [-1.3, 1.62, 3.4], look: [-1.2, 1.38, -1], fov: 52 }, { p: [-1.25, 1.6, 2.95], look: [-1.2, 1.42, -1] }),
      stall: () => go({ p: [-.05, 1.5, 4.3], look: [.08, 1.75, -.6], fov: 52 }, { p: [-.05, 1.5, 3.7], look: [.08, 1.72, -.6] }), fruit: () => go({ p: [-.75, 1.75, -.35], look: [-.2, 1.2, -1.55], fov: 48 }, { p: [.15, 1.7, -.45], look: [.3, 1.2, -1.55] }),
      stallmom: () => go({ p: [-.2, 1.52, 2.25], look: [-.05, 1.36, -.4], fov: 52 }, { p: [-.2, 1.5, 1.95], look: [-.08, 1.38, -.4] }), stallpapa: () => go({ p: [.2, 1.55, 1.9], look: [.5, 1.4, -.5], fov: 50 }, { p: [.25, 1.55, 1.55], look: [.5, 1.43, -.5] }),
      boot: () => go({ p: [4.3, 1.5, -2.9], look: [-.2, 1.42, -2.55], fov: 50 }, { p: [3.8, 1.48, -2.9], look: [-.2, 1.42, -2.55] }), gate: () => go({ p: [1.0, 1.3, -6.3], look: [0, 1.42, -2], fov: 48 }, { p: [.4, 1.2, -5.1], look: [0, 1.36, -2] }),
      inside: () => go({ p: [0, 1.12, -.95], look: [0, 1.42, -2.7], fov: 78 }, { p: [0, 1.16, -1.08], look: [0, 1.44, -2.7] }), eyes: () => go({ p: [.5, 1.62, -5.2], look: [0, 1.4, -2], fov: 42 }, { p: [.2, 1.5, -4.4], look: [0, 1.36, -2] }), bye: () => go({ p: [.05, 1.42, -6.3], look: [.05, 1.36, -3.6], fov: 50 }, { p: [.05, 1.4, -6.05], look: [.05, 1.36, -3.6] }), map: () => null,
    }[v] || (() => ({ p: [0, 1.5, 5], look: [0, 1, 0], fov: 50 })))(); let route = 0;
    if (v === 'map') { route = clamp((t - l.t0 - .25) / (l.t1 - l.t0 - .7)); route = lerp(route, ease(route), .5); const p = this.map.curve.getPoint(max(.001, route)), a = ease(clamp(lt / (s.to - s.from)) * 1.08), z = lerp(5.4, 22.5, a); cam = { p: [lerp(p.x + .9, .55, a), z * .95, lerp(p.z, 1.1, a) + z * lerp(.6, .22, a)], look: [lerp(p.x + .9, .55, a), 0, lerp(p.z - .3, 1.1, a)], fov: 58 }; }
    const c = { p: [TX + cam.p[0], cam.p[1], cam.p[2]], look: [TX + cam.look[0], cam.look[1], cam.look[2]], fov: cam.fov };
    const put = (w, x, z, turn, gaze, more = {}) => { const me = w === l.who, f = more.face || (me ? l.face : (l.faces || {})[w] || l.others), stare = me && l.to === 'viewer' ? c.p : [TX + gaze[0], gaze[1], gaze[2]], i = w.length; people[w] = { at: [TX + x, z], turn, y: 0, gaze: stare, pose: me ? this.pose(l.act, t, k, lt + .3) : this.listen(f, t + i * 1.7, i), ...more, face: f }; };
    const fear = t > l.t0 - 1 && at === 'dusk';
    if (inCar) { // everybody has a seat; Papa drives, on the right as in India
      const y = bump, sway = drive ? sin(t * 1.9) * .012 : 0, wheel = [-1, 1].map(n => [TX - .54 + n * .17, 1.47 + y + n * sin(t * 1.7) * .02, .6]);
      put('papa', -.54, .1, l.who === 'papa' ? .25 : .06, l.to === 'papa' && !fear ? [.2, 1.9, -.6] : [-.4, 1.85, 4], { y: .33 + y }); people.papa.pose = { lW: wheel[1], rW: wheel[0], lGrip: .9, rGrip: .9, sway, bend: sway };
      put('kabir', .54, .12, l.who === 'kabir' ? -.12 : -.25, l.who === 'mummy' ? [.05, 1.95, -.6] : [.3, 1.8, 3], { y: .54 + y }); put('mummy', .0, -.86, .02, l.who === 'mummy' ? [-.45, 1.85, .4] : [.1, 1.9, 3], { y: .56 + y });
      if (v === 'mom') { delete people.kabir; delete people.papa; people.mummy.gaze = [TX + lerp(-.3, .05, ease(lt / .5)), 1.93, .6]; }
    } else if (at === 'pump') { put('papa', -.72, -.35, .22, [-1.2, 1.4, 1.5]); put('kabir', -1.75, -.7, .35, [-.7, 1.4, -.2]); put('mummy', .05, -1.05, -.35, [-.7, 1.5, -.3]); if (t < lerp(l.t0, l.t1, .42)) { people.papa.face = 'happy'; people.papa.pose = this.pose('hips', t, k, lt); } }
    else if (at === 'stall') {
      put('vendor', .75, -2.45, -.2, v === 'stallmom' || v === 'stallpapa' ? [.6, 1.4, -.5] : [-.3, 1.4, 1], { face: v === 'stallmom' ? 'shocked' : 'happy' });
      if (v === 'stall') { put('kabir', -.55, .15, .2, [0, 1.4, 3]); put('papa', .72, -.55, .1, [.7, 1.0, .5]); hold.push(['chikoo', 'kabir', 1, [.1, 1, .1]]); } else if (v !== 'fruit') { put('mummy', -.52, -.3, v === 'stallmom' ? .55 : .8, [.5, 1.5, -.3]); put('papa', .52, -.45, v === 'stallmom' ? -.35 : -.18, v === 'stallpapa' ? [-.5, 1.4, .3] : [-.2, 1.35, .6]); }
      if (people.papa && l.who !== 'papa') { const chew = abs(sin(t * 7)); Object.assign(people.papa, { face: v === 'stallmom' ? [.05, -.3, -.05, 0, -.2, .75, .1 + chew * .18, .8] : [.02, -.1, .25, .3, .7, .8, .06 + chew * .24, 1], pose: { r: [-.06, 1.2 + chew * .02, .33], l: [.14, 1.0, .33], rAim: [.4, 1, .1], lAim: [-.4, .4, .7], rGrip: .6, lGrip: .5, lean: .05 } }); hold.push(['chikoo', 'papa', 1, [.1, 1, .1]]); } if (v === 'stall') hold.pop();
    } else if (at === 'night') {
      const shake = sin(t * 33) * .006; if (v === 'boot') { put('papa', -.3, -2.75, .75, [.3, 1.35, -1.9]); put('kabir', .2, -3.3, 1.05, [.9, 1.3, -2.1]); put('mummy', -1.1, -3.95, 1.0, [.5, 1.4, -2]); people.papa.pose = { r: [-.2, 1.1, .42], rAim: [0, .2, 1], l: [.3, .95, .25], lean: .1, sway: shake }; }
      if (v === 'inside') { const u = ease((lt - .25) / .4); for (const [w, x, z] of [['papa', 0, -2.72], ['kabir', -.6, -2.62], ['mummy', .62, -2.86]]) { put(w, x, z, -x * .35, [-x * .1, 1.1, -1.0], { face: l.who === w ? l.face : 'shocked' }); const p = people[w]; p.y = w === 'kabir' ? .12 : 0; p.pose = { ...(w === 'papa' ? this.pose('explain', t, k, lt) : this.pose('fear', t, 0, 1)), lean: .24 - .12 * u, lift: u * .03 + (w === 'papa' ? k * .03 : 0), sway: shake }; } }
      if (v === 'bye') { put('kabir', .37, -3.8, PI + .12, [0, 1.4, -5.6]); }
    }
    const open = v === 'eyes' || v === 'bye' ? 1.25 + sin(t * 2) * .02 : v === 'gate' ? ease((t - (l.t1 + .62)) / .3) * .18 : 0;
    // ---------- light, air and what is there ----------
    const day = at === 'mumbai' ? 'morning' : at === 'dusk' ? 'dusk' : at === 'night' ? 'night' : 'noon', S = V(...SKY[day].sun), sun = (dx = 0, dz = 0, y = 1.4) => [[TX + dx + S.x * 16, y + S.y * 16, dz + S.z * 16], [TX + dx, y - .6, dz]], [a, b] = sun(at === 'pump' ? -1 : 0, at === 'night' ? -2.6 : at === 'stall' ? -.6 : 0);
    const lights = { morning: { hemi: [0xcfe4ff, 0xa89880, 1.1], key: [0xffe0b0, 3.4, a, b], rim: [0xfff0d8, 1.0, [TX + 3, 5, 9], [TX, 1.4, 0]], lamp: [0xfff0d8, 1.2, [TX + .2, 1.9, 1.9]] }, noon: { hemi: [0xd6ebff, 0x9aa070, 1.0], key: [0xfff1d8, 3.1, a, b], rim: [0xffffff, .55, [TX + 5, 4, 7], [TX, 1.2, 0]], lamp: [0xfff3e0, at === 'pump' ? 2.2 : .7, [TX + (at === 'pump' ? -1 : .1), 2.3, 2]] },
      dusk: { hemi: [0x9a8fd0, 0x6a4a50, 1.0], key: [0xff9a5a, 2.4, a, b], rim: [0xffb27a, 1.35, [TX - 4, 3, 8], [TX, 1.4, 0]], lamp: [0xffc890, 2.4, [TX + .1, 1.75, 1.7]] }, night: { hemi: [0x7f98e0, 0x3a3c55, 1.9], key: [0xb9ccff, 3.0, a, b], rim: [0x8fa8ff, 1.4, [TX + 5, 4, -8], [TX, 1.3, -3]], lamp: v === 'inside' ? [0xffd9a0, 3.2, [TX, 1.0, -1.7]] : v === 'bye' ? [0xffdfb0, 4.2, [TX + .1, 1.9, -5.4]] : [0xffc98a, 9, [TX + 1.5, 2.6, -4.8]] } }[day];
    if (at === 'map') Object.assign(lights, { hemi: [0xfff3dc, 0xb09070, .75], key: [0xffe9c0, 2.1, [TX - 7, 13, 6], [TX, 0, 0]], rim: [0xffe6c0, .5, [TX + 6, 6, -6], [TX, 0, 0]], lamp: null });
    const near = Object.values(people)[0], sharp = v === 'map' ? hypot(cam.p[0] - cam.look[0], cam.p[1], cam.p[2] - cam.look[2]) : near && !['link', 'low', 'chase', 'boot'].includes(v) ? hypot(near.at[0] - c.p[0], near.at[1] - c.p[2]) : hypot(...c.p.map((n, i) => n - c.look[i]));
    return { at, view: v, cam: c, people, hold, lights, day, d, drive, bump, route, open, look: open > .3 ? clamp((lt - (v === 'eyes' && s.from > .1 ? .35 : -1)) / .18) : 0, sharp, lt, k, brake: at === 'night' ? .6 : 0, on: at === 'dusk' ? .7 : at === 'night' ? .35 : 0,
      lens: { room: v === 'map' ? 9 : v === 'fruit' ? .5 : ['link', 'low', 'chase'].includes(v) ? 30 : 2.6, size: v === 'map' ? 8 : 20, amount: .85, corners: at === 'night' ? .55 : .32, bloom: at === 'night' ? .1 : .07, colour: 1.1, curve: .3, ...(day === 'night' ? { low: [.82, .95, 1.25], high: [1.05, 1, .95] } : day === 'dusk' ? { low: [.95, .95, 1.15], high: [1.08, 1, .92] } : { low: [.95, 1, 1.08], high: [1.05, 1, .95] }),
        fog: at === 'night' ? { lamp: [TX, 1.0, -2.6], lampColor: [.3, .03, .02], rays: .2, air: [.03, .045, .1], thick: .03, fall: .35, floor: .2, wall: -999 } : at === 'dusk' ? { air: [.7, .35, .25], thick: .006, fall: .2, floor: 1, wall: -999 } : at === 'map' ? { air: [0, 0, 0], thick: 0, wall: -999 } : { air: [.7, .78, .85], thick: .0035, fall: .15, floor: 1, wall: -999 } } };
  }

  draw(t) {
    const s = this.shots.findLast(q => q.from <= t + 1e-6) || this.shots[0], line = this.story.lines.find(l => t >= l.t0 && t < l.t1), o = this.compose(s, t), P = this.places, G = this.G, at = o.at; this.lights(o.lights); this.now = t;
    P.hall.visible = P.corridor.visible = P.lift.visible = P.building.visible = this.stage.kitchen.visible = false; for (const q of Object.values(this.stage.things)) q.g.visible = false;
    const road = at === 'road' || at === 'dusk' || at === 'night'; Object.entries({ road, field: road || at === 'pump' || at === 'stall', traffic: at === 'road' || at === 'dusk', gantry: o.view === 'chase', mumbai: at === 'mumbai', pump: at === 'pump', stall: at === 'stall', night: at === 'night', map: at === 'map' }).forEach(([n, on]) => { G[n].visible = on; }); for (const [n, g] of Object.entries(this.sky)) { g.visible = n === o.day && at !== 'map'; g.position.set(o.cam.p[0] - TX, 0, o.cam.p[2]); }
    this.scene.environment = this.env[at === 'map' ? 'noon' : o.day]; this.scene.environmentIntensity = { morning: .75, noon: .7, dusk: .6, night: .8 }[o.day]; const f = this.scene.fog; f.color.set(SKY[o.day].far); f.near = at === 'mumbai' ? 60 : at === 'night' ? 12 : 45; f.far = at === 'mumbai' ? 260 : at === 'night' ? 90 : 175; if (at === 'map') f.near = 300, f.far = 400;
    if (at !== 'map') { const d = at === 'pump' ? 37 : at === 'stall' ? 71 : at === 'night' ? 53 : o.d; for (const r of this.rows) r.set(d); this.bridge.set(d); for (const [m, size] of this.rolling) for (const n of ['map', 'normalMap', 'roughnessMap']) m[n].offset.y = -((d / size) % 1); this.sea.normalMap.offset.set(t * .012, -((d / 9.6) % 1) + t * .02); this.ridge.rotation.y = d * .0004;
      this.truck.position.set(3.8, 0, wrap(26 - (o.drive - 9) * (t - s.from) - (o.view === 'chase' ? 0 : 38), 400)); this.truck2.position.set(-14.2, 0, wrap(90 - 34 * t, 260)); this.truck2.rotation.y = PI; this.taxi.position.set(-17.6, 0, wrap(-20 - 38 * t, 300)); this.taxi.rotation.y = PI; if (o.view === 'chase') this.gantry.position.z = 44 - o.drive * .62 * o.lt; }
    else this.map.set(t, o.route);
    this.stall.board.visible = o.view === 'stall'; const hidden = at === 'map' || o.view === 'inside', C = this.car.g; C.visible = !hidden; if (at === 'pump') { C.position.set(1.25, 0, -2.4); C.rotation.y = -.5; } else if (at === 'stall') { C.position.set(-3.6, 0, -5.4); C.rotation.y = .75; } else { C.position.set(0, o.bump + this.knock(t) * .025 * (at === 'night' ? 1 : 0), 0); C.rotation.y = 0; }
    this.car.set({ t, d: at === 'mumbai' || at === 'road' || at === 'dusk' ? o.d : 0, open: o.open, look: o.look, on: o.on, brake: o.brake, rattle: at === 'night' ? this.knock(t) * 2 : 0 }); this.car.eyes.forEach((e, i) => { e.position.x = (i ? .13 : -.13) - (o.view === 'bye' ? .5 : 0); });
    this.flies((i, n) => ({ x: (R(i) - .5) * 9 + sin(t * .5 + i) * .5, y: .4 + R(i, 1) * 2.4 + sin(t * .8 + i * 2) * .25, z: -6 + R(i, 2) * 7, s: .07, o: max(0, sin(t * 1.4 + i * 2.7)) * .9, c: 0xc8ff7a }));
    for (const [n, p] of Object.entries(this.people)) { const q = o.people[n]; if (!q) { p.hide(); continue; } const [m, round] = this.talk(n, t); p.set({ ...q, time: t, talk: m, round, dark: at === 'night' ? .06 : 0 }); }
    this.extra(o, t, s); this.scene.updateMatrixWorld(true); this.carry(o.hold); const c = o.cam, shake = this.knock(t) * (at === 'dusk' ? .03 : at === 'night' ? .015 : 0), wob = o.view === 'map' ? .004 : .016; this.cam.fov = c.fov; this.cam.near = .1; this.cam.far = 420;
    this.cam.position.set(c.p[0] + (sin(t * 1.1) + .4 * sin(t * 2.7)) * wob, c.p[1] + (sin(t * 1.5 + 1) + .4 * sin(t * 3.1)) * wob * .8 + o.bump * .6 + shake * sin(t * 60), c.p[2]); this.cam.lookAt(c.look[0], c.look[1], c.look[2]); this.cam.rotateZ(sin(t * .8) * wob * .4); this.cam.setViewOffset(W, H, 0, -70, W, H); this.cam.updateProjectionMatrix(); this.cam.updateMatrixWorld(true);
    this.grade.render(this.scene, this.cam, { sharp: o.sharp, time: t, ...o.lens }, o.before); const g = this.g; g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.drawImage(this.r.domElement, 0, 0); if (o.view === 'inside') this.lid(g, o.lt); this.words(g, t, o, line);
  }

  lid(g, lt) { // looking out of the boot while its door swings up
    const u = ease((lt - .1) / .5); g.save(); g.fillStyle = '#040408'; g.filter = 'blur(10px)'; g.beginPath(); g.rect(-60, -60, W + 120, H + 120); g.roundRect(52, 330, W - 104, H - 420, 120); g.fill('evenodd'); g.filter = 'none'; g.fillRect(0, 0, W, 330 + (H - 400) * (1 - u)); g.restore();
  }

  words(g, t, o, line) { // the title becomes the vlog's counter: the day, the place and the money that is left
    const st = this.story; if (t >= this.hookEnd() - .1 && !(t > st.lines.at(-1).t0 + .25)) { const l = this.shots.findLast(s => s.from <= t + 1e-6).line; st.hook = [`DAY ${st.day} · ${l.place}`, `₹${this.money(t).toLocaleString('en-IN')} BACHE`]; } else if (t < this.hookEnd()) st.hook = this.hook0;
    this.titleSize = undefined; super.words(g, t, { ...o, peep: 0 }, line); st.hook = this.hook0;
    for (const s of this.spent) { const q = (t - s.at) / 1.1; if (q > 0 && q < 1) this.write(g, [[`− ₹${(s.was - s.left).toLocaleString('en-IN')}`, '#ff5a4a']], W / 2, lerp(470, 390, ease(q * 1.6)), 96, { alpha: min(1, q * 8, (1 - q) * 4) }); }
  }
  askAt() { return this.story.lines.at(-1).t0 + .9; }
}
void bar; void slab; void merge; void cos; void floor;
