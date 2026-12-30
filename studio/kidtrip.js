// The road trip for small children: furry animals in the car of trip.js, cookies instead of money, and a small paw that takes
// them while nobody in the car looks. The road is wet after the rain, so it mirrors the car, the trees and the lamps.
import * as THREE from 'three';
import { Daily } from './daily.js';
import { Trip, TX } from './trip.js';
import { makeBeast } from './zoo.js';
import { dress, wind } from './plush.js';
import { Mirror } from './pbr.js';
import { cloud, softMap } from './stage.js';
import { mat, mesh, paint, clamp, lerp, ease, pop } from './people.js';
import { R, wetRoad, berry } from './garage.js';
import { W } from './show.js';

const { sin, cos, PI, abs, max, min } = Math;
const SIZE = { hamster: 1.45, bear: .9, elephant: .84, pig: .95 }, REST = [[0, -.1, .36], [.02, -.3, .4], [.04, -.47, .34]], UP = [[.13, -.07, .34], [.36, -.08, .42], [.52, .1, .34]], AWAY = [[-.1, -.1, .36], [-.27, -.1, .46], [-.36, .08, .46]], SNIFF = [[0, -.12, .4], [.05, -.16, .66], [.06, .1, .7]];
const ROUTE = [['HOME', -4.4, 5.6, 1, 0, 1], ['BERRY FARM', -2.4, 2.9, 1, 0, -1], ['SLEEPY WOODS', 2.6, 3.2, 1, 0, 1], ['RAINBOW HILL', 3.9, .3, 1, 0, 1], ['SNOW TOWN', .6, -1.7, 1, 0, 1], ['THE BIG SEA', -3.2, -3.9, 1, 0, 1]];

function settle(b) { // surprised eyebrows lie on the head and do not float in front of it
  const brows = []; b.root.traverse(m => { if (m.geometry?.type === 'CapsuleGeometry' && m.geometry.parameters.radius === .014) brows.push(m); }); const set = b.set; b.set = o => { set(o); for (const m of brows) { const p = m.position; if (p.y > .2 && !b.Z.eyesUp) { p.y = min(p.y, .262); p.z = .245 * Math.sqrt(max(0, 1 - (p.y / .275) ** 2 - (p.x / .27) ** 2)) + .05; } } }; return b;
}

export class KidTrip extends Trip {
  constructor(story, loud) {
    super(story, loud); const world = this.world, s = this.scene, G = this.G;
    this.beasts = Object.fromEntries(Object.keys(SIZE).map(n => { const b = makeBeast(n); s.add(b.root); return [n, settle(dress(b))]; }));
    // ---------- the wet road and the lake are real mirrors: everything is drawn once more from below ----------
    this.mirror = new Mirror(this.r, this.canvas.width, this.canvas.height); for (const g of [G.road, G.mumbai]) for (const m of g.children) if (m.geometry?.type === 'PlaneGeometry' && m.material !== this.sea) this.mirror.on(m, { base: .2, soft: 5.5, bend: .05, power: 1.05 });
    this.sea.roughness = .1; this.sea.color.set(0x1f8fb0); { const lake = G.mumbai.children.find(m => m.material === this.sea); this.lake = new Mirror(this.r, this.canvas.width, this.canvas.height); this.lake.on(lake, { base: .3, soft: 4, bend: .16, power: 1 }); }
    for (const r of this.rows) for (const m of r.all) if (m.geometry.parameters?.width === .14) this.mirror.floors.push(m); // painted lines lie flat on the road
    // ---------- the cookies ----------
    const cookieM = new THREE.MeshStandardMaterial({ roughness: .85, map: paint(256, 256, q => { q.fillStyle = '#d99a4e'; q.fillRect(0, 0, 256, 256); for (let i = 0; i < 160; i++) { q.fillStyle = `rgba(${i % 2 ? '255,214,150' : '150,90,40'},.16)`; q.beginPath(); q.arc(R(i) * 256, R(i, 1) * 256, 4 + R(i, 2) * 12, 0, 7); q.fill(); } }) }), chip = mat(0x3b1f12, { roughness: .4 });
    this.cookie = (p, r = .075) => { const g = new THREE.Group(); p.add(g); const c = mesh(new THREE.SphereGeometry(r, 26, 16), cookieM, g); c.scale.y = .28; for (let i = 0; i < 8; i++) { const a = i * 2.4, d = r * (.18 + .68 * R(i, 3)); const q = mesh(new THREE.SphereGeometry(r * .15, 10, 8), chip, g, cos(a) * d, r * .27 * Math.sqrt(1 - (d / r) ** 2), sin(a) * d); q.scale.y = .7; q.castShadow = false; } return g; };
    this.jar = new THREE.Group(); world.add(this.jar); const glass = new THREE.MeshPhysicalMaterial({ color: 0xdff4ff, transparent: true, opacity: .2, roughness: .03, clearcoat: 1, envMapIntensity: 1.8, side: THREE.DoubleSide, depthWrite: false }), body = mesh(new THREE.CylinderGeometry(.15, .145, .32, 36, 1, true), glass, this.jar, 0, .16, 0); body.renderOrder = 4; body.castShadow = false; mesh(new THREE.TorusGeometry(.15, .012, 10, 40), glass, this.jar, 0, .32, 0).rotation.x = PI / 2; mesh(new THREE.CylinderGeometry(.147, .147, .012, 36), mat(0xe8433a, { roughness: .4 }), this.jar, 0, .006, 0);
    this.inJar = Array.from({ length: 10 }, (_, i) => { const c = this.cookie(this.jar, .072), a = i * 2.2; c.position.set(cos(a) * .066, .045 + (i >> 1) * .056, sin(a) * .066); c.rotation.set((R(i, 7) - .5) * .5, R(i, 8) * 6, (R(i, 9) - .5) * .5); return c; });
    this.one = this.cookie(world, .13); this.fruit = new THREE.Group(); world.add(this.fruit); berry(this.fruit, 0, 0, 0, .12);
    // ---------- whose paw is this? ----------
    this.paw = new THREE.Group(); world.add(this.paw); const grey = mat(0x7d7a88, { roughness: .95 }), dark = mat(0x33303b, { roughness: .8 }); mesh(new THREE.CapsuleGeometry(.058, .5, 8, 20), grey, this.paw, 0, -.3, 0); const palm = mesh(new THREE.SphereGeometry(.078, 24, 18), dark, this.paw); palm.scale.set(1, .9, .8); for (const k of [-1, 0, 1]) { const f = mesh(new THREE.CapsuleGeometry(.022, .06, 6, 12), dark, this.paw, k * .05, .075, .01); f.rotation.z = -k * .4; } this.loot = this.cookie(this.paw, .085); this.loot.position.set(0, .13, .07); this.loot.rotation.x = 1.2;
    // ---------- a tree stump to stand on, water that sprays from the wheels, a rainbow ----------
    this.stump = new THREE.Group(); world.add(this.stump); mesh(new THREE.CylinderGeometry(.34, .4, .56, 30), mat(0x6d4a2f, { roughness: .95 }), this.stump, 0, .28, 0); mesh(new THREE.CylinderGeometry(.33, .33, .02, 30), new THREE.MeshStandardMaterial({ roughness: .8, map: paint(256, 256, q => { q.fillStyle = '#d9b27c'; q.fillRect(0, 0, 256, 256); q.strokeStyle = '#a97b47'; q.lineWidth = 4; for (let r = 12; r < 128; r += 15) { q.beginPath(); q.arc(128 + sin(r) * 3, 128, r, 0, 7); q.stroke(); } }) }), this.stump, 0, .565, 0);
    this.spray = cloud(world, 130, softMap, false);
    this.rainbow = new THREE.Mesh(new THREE.PlaneGeometry(190, 95), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, fog: false, opacity: .62, map: paint(1024, 512, q => { const e = q.createRadialGradient(512, 512, 372, 512, 512, 500); ['255,90,90', '255,170,70', '255,236,100', '120,225,120', '90,180,255', '150,120,255'].reverse().forEach((c, i) => { e.addColorStop(.12 + i * .14, `rgba(${c},.85)`); }); e.addColorStop(0, 'rgba(150,120,255,0)'); e.addColorStop(1, 'rgba(255,90,90,0)'); q.fillStyle = e; q.fillRect(0, 0, 1024, 512); }) })); this.rainbow.renderOrder = -3; world.add(this.rainbow);
  }

  kit() {
    return { tar: wetRoad(), car: { paint: 0x12a5b8, plate: 'MUNCHY', back: 'ARE WE THERE YET?', charm: false, left: true }, trucks: [{ cab: 0xff86ad, side: '#7fd9c8', top: 0xfff1d0, words: 'ICE CREAM' }, { cab: 0x6fb8ff, side: '#ffb84d', top: 0xffffff, words: 'PIZZA' }, { cab: 0xffc53d, side: '#b58cf0', top: 0xffffff, words: 'BALLOONS' }],
      gantry: [['BERRY FARM', .27, .28, '#ffe14a'], ['THE BIG SEA', .66, .26]], stall: { name: 'BERRY FARM', berries: true }, border: [['SLEEPY', .3, .27, '#ffe14a'], ['WOODS', .66, .27]],
      map: { route: ROUTE, place: ([, x, z]) => [x, z], more: (q, px) => { const [x, y] = px(-5.6, -6.4), e = q.createRadialGradient(x, y, 40, x, y, 620); e.addColorStop(0, '#3fb4dc'); e.addColorStop(.62, '#67c8e6'); e.addColorStop(.7, '#f7ecc4'); e.addColorStop(1, 'rgba(247,236,196,0)'); q.fillStyle = e; q.fillRect(0, 0, 2048, 2048); } } };
  }

  plan() {
    const shots = super.plan(), st = this.story, m = st.money || [[0, 0]]; this.spent = m.slice(1).map(([id, left, k = .5], i) => { const l = st.lines.find(q => q.id === id), s = shots.find(q => q.line === l && q.view === 'mom'); return { at: s ? s.from + (s.to - s.from) * .55 : lerp(l.t0, l.t1, k), left, was: m[i][1] }; }); return shots;
  }
  cookies(t) { let n = this.story.money?.[0][1] ?? 0; for (const s of this.spent) if (t >= s.at) n = s.left; return n; }

  // ---------- acting: where the hands go (seen from the animal itself), how it leans and hops ----------
  move(kind, t, k) {
    switch (kind) {
      case 'cheer': return { l: [.5, 1.02 + sin(t * 11) * .08, .2], r: [-.5, 1.02 + cos(t * 11) * .08, .2], lift: abs(sin(t * 8)) * .05, sq: 1 + sin(t * 16) * .025, ears: 1 };
      case 'point': return { r: [-.2, .82 + sin(t * 7) * .02, .56], l: [.38, .5, .16], pitch: .05 + k * .05 };
      case 'explain': return { l: [.44, .66 + k * .2 + sin(t * 8) * .03, .32], r: [-.44, .66 + k * .2 + cos(t * 8) * .03, .32], pitch: k * .05 };
      case 'stop': return { l: [.34, .88, .42], r: [-.34, .88, .42], pitch: -.06, ears: 1 };
      case 'fear': return { l: [.14 + sin(t * 31) * .008, .72, .38], r: [-.14 + sin(t * 33) * .008, .72, .38], roll: sin(t * 34) * .008, crouch: .03, ears: 0 };
      case 'whisper': return { r: [-.12, .9, .42], l: [.3, .5, .25], pitch: .12, tilt: .1, ears: 1 };
      case 'hips': return { l: [.36, .56, .06], r: [-.36, .56, .06], lean: sin(t * 3) * .03, pitch: k * .06 };
      case 'show': return { r: [-.3, .92 + sin(t * 5) * .03, .42], l: [.4, .56, .2], ears: 1 };
      case 'eat': return { r: [-.12, .84 + abs(sin(t * 7)) * .03, .42], l: [.2, .6, .34], pitch: .04 };
      default: return { l: [.36, .48 + sin(t * 2) * .02, .2], r: [-.36, .48 + cos(t * 2) * .02, .2] };
    }
  }

  compose(s, t) {
    const o = super.compose(s, t), l = s.line, lt = o.lt, v = o.view, at = o.at, b = o.beasts = {}, B = o.bump, len = s.to - s.from, say = this.now_ = t >= l.t0 && t < l.t1; o.people = {}; o.hold = []; o.k = say ? o.k : 0;
    const put = (w, x, z, turn, yaw = 0, more = {}) => { const me = w === l.who, i = w.length, [m] = this.talk(w, t), face = more.face || (me ? l.face : (l.faces || {})[w] || l.others || 'happy'), p = this.move(more.act || (me ? l.act : { shocked: 'fear', sad: 'fear', smug: 'hips', angry: 'hips' }[face] || ''), t + i * 1.7, me ? o.k : 0), blink = (t * .29 + i * .37) % 1 < .03;
      b[w] = { at: [TX + x, z], turn, scale: SIZE[w], face, time: t, open: m * 1.15, wag: 1, ...p, ...(blink && face !== 'shocked' ? { f: { lid: 1, pupil: 0 } } : {}), head: [(p.nod || 0) - m * .09 + sin(t * 1.3 + i) * .025, yaw + sin(t * .9 + i) * .05, sin(t * 1.1 + i) * .05 + (p.tilt || 0)], ...more };
      if (face === 'shocked' && !b[w].f) b[w].f = { lift: .01 }; if (w === 'elephant') { const u = me ? ease((t - l.t0 + .15) / .2) * ease((l.t1 + .2 - t) / .2) : 0, q = l.act === 'sniff' ? SNIFF : v === 'mom' ? AWAY : UP; b[w].trunk = REST.map((a, n) => a.map((c, j) => lerp(c + (j < 2 ? sin(t * 2.2 - n * .6) * .02 * n : 0), q[n][j], u))); if (l.act === 'sniff' && me) b[w].f = { look: [.1, -.6], eye: 1.2, lift: .01 }; } };
    if (['cab', 'mom', 'link', 'low', 'chase'].includes(v)) { // everybody has a seat; the bear drives
      const wheel = k => [k * .17, .74, .46 + k * sin(t * 1.7) * .02], seat = { noSpot: true };
      if (v !== 'mom') { put('bear', .54, .08, -.04, l.who === 'bear' ? -.2 : -.05, { ...seat, y: .66 + B, l: wheel(1), r: wheel(-1) }); put('hamster', -.52, .16, .12, l.who === 'hamster' ? .02 : .15, { ...seat, y: 1.0 + B }); }
      if (v === 'mom') o.cam = { p: [TX + lerp(.03, .0, ease(lt / len)), 2.05, lerp(.92, .78, ease(lt / len))], look: [TX + .015, 1.84, -.9], fov: 62 };
      put('elephant', v === 'mom' ? -.23 : -.04, v === 'mom' ? -.98 : -.86, v === 'mom' ? .1 : 0, 0, { ...seat, ...(v === 'mom' ? { scale: .74 } : {}), y: (v === 'mom' ? .94 : .82) + B, ...(l.act === 'sniff' && v === 'mom' ? { l: [.36, .5, .2], r: [-.36, .5, .2] } : {}) });
      if (v === 'low' || v === 'chase') for (const w of ['hamster', 'elephant']) Object.assign(b[w], this.move('cheer', t + w.length, 0), { face: 'happy', open: .8 });
    } else if (at === 'stall') {
      if (v !== 'fruit') put('pig', .95, -2.5, -.2, -.1, { face: v === 'stall' ? 'happy' : 'shocked', y: .12 });
      if (v === 'stall') { put('hamster', -.5, .3, .22, .05, { y: .57 }); put('bear', .62, -.45, -.1, -.1, { act: 'eat', face: 'love', cheeks: [.3, .3] }); o.stump = [-.5, .3]; }
      else if (v !== 'fruit') { put('elephant', -.43, -.4, v === 'stallmom' ? .28 : .75, v === 'stallmom' ? .1 : .25); put('bear', .56, -.5, v === 'stallmom' ? -.45 : -.12, v === 'stallmom' ? -.3 : .05, { cheeks: [.4, .4], ...(v === 'stallmom' ? { act: 'eat', face: 'blank' } : {}) }); }
      o.berry = v === 'fruit' ? null : 'bear';
    } else if (at === 'night') {
      const shy = { roll: sin(t * 33) * .006 }; if (v === 'boot') { o.cam = { p: [TX + lerp(4.9, 4.4, ease(lt / len)), 1.6, -3.4], look: [TX - .2, 1.5, -2.98], fov: 58 }; put('bear', -.15, -2.86, .85, .25, { act: 'fear', face: 'shocked', ...shy }); put('elephant', -.35, -3.95, 1.0, .2, shy); put('hamster', -.33, -3.9, 1.05, .2, { ...shy, y: 1.34, noSpot: true }); }
      if (v === 'inside') { const u = ease((lt - .25) / .4); put('bear', .12, -2.78, 0, -.05, { y: .1 + u * .04, pitch: .18 - .1 * u }); put('elephant', .74, -3.45, -.25, -.1, { y: .52, face: 'shocked', ...shy }); put('hamster', -.52, -2.66, .2, .1, { y: .64, face: 'shocked', open: .7, ...shy }); }
      if (v === 'bye') { put('hamster', .34, -3.85, PI + .1, 0, { y: .57 }); o.stump = [.34, -3.85]; }
    }
    if (v === 'link') { const e = ease(lt / len); o.cam = { p: [TX - lerp(4.1, 2.7, e), lerp(.75, 1.0, e), lerp(8.4, 7.0, e)], look: [TX + .1, lerp(2.9, 2.5, e), 0], fov: 60 }; }
    if (v === 'cab' && l.beat === 'hook') b.hamster.r = [-.33, 1.03 + sin(t * 7) * .04, .4];
    // the paw: up behind the seat, one cookie, gone again
    const a = clamp(lt / len); o.paw = v === 'mom' ? ease((a - .2) / .2) * ease((.86 - a) / .16) : 0; o.took = a > .55; o.steal = v === 'mom' ? ease((a - .38) / .14) * (1 - ease((a - .58) / .12)) : 0;
    // light that hangs in the air: rays around the low sun, a sunbeam at the farm, a secret glow in the trunk
    const F = o.lens.fog; if (at === 'mumbai') o.lens.fog = { lamp: [TX - 7, 5.2, -11], lampColor: [1.8, 1.25, .6], rays: .9, air: [.2, .3, .42], thick: .005, fall: .1, floor: 1, wall: -999 };
    if (at === 'road') o.lens.fog = { lamp: [TX - 6.5, v === 'chase' ? 9 : 6.4, v === 'chase' ? 10 : -10], lampColor: [3.0, 2.4, 1.3], rays: .9, air: [.3, .42, .55], thick: .0055, fall: .12, floor: 1, wall: -999 };
    if (at === 'stall') o.lens.fog = { ...F, air: [.1, .12, .1], thick: .006, beam: [.42, -.62, .7], beamColor: [3.6, 2.7, 1.3], pane: [TX - 2.6, 5.6, 2.3, 1.7], wall: -5.2, fall: .1, floor: 2 };
    if (at === 'dusk') o.lens.fog = { lamp: [TX + 2.2, 2.7, -10], lampColor: [3.2, 1.5, .6], rays: .9, air: [.5, .26, .24], thick: .014, fall: .15, floor: 1, wall: -999 };
    if (at === 'night') o.lens.fog = { lamp: [TX, 1.15, -2.3], lampColor: [.05, .42, .5].map(c => c * (o.open > .1 ? 1.5 : .35)), rays: .8, air: [.035, .055, .13], thick: .035, fall: .3, floor: .3, wall: -999 };
    o.lens.bloom = at === 'map' ? .06 : at === 'night' ? .12 : .1; o.lens.colour = 1.16; o.lens.corners *= .7;
    if (at === 'night') { o.lights.hemi[2] *= 1.25; if (v === 'inside') o.lights.lamp = [0xbff4ff, 2.6, [TX, 1.15, -1.6]]; if (v === 'boot') o.lights.rim[1] = 2.2; }
    const wet = ['mumbai', 'road', 'dusk', 'night'].includes(at); o.before = wet ? () => { this.mirror.draw(this.scene, this.cam, 0); if (at === 'mumbai') this.lake.draw(this.scene, this.cam, -7.5); } : undefined; return o;
  }

  extra(o, t, s) {
    wind.value = t; const b = this.beasts, v = o.view; for (const [n, q] of Object.entries(b)) { const p = o.beasts[n]; if (p) q.set(p); else q.hide(); }
    const inCar = ['cab', 'mom'].includes(v), n = this.cookies(t); this.jar.visible = inCar; this.jar.position.set(.455, 1.86 + o.bump, -1.2); this.inJar.forEach((c, i) => { c.visible = i < n; });
    this.paw.visible = o.paw > .01; this.paw.position.set(.455 + (1 - o.steal) * .02, lerp(1.55, 2.3, o.paw) - o.steal * .12, lerp(-1.42, -1.28, o.steal)); this.paw.rotation.set(o.steal * .9, 0, sin(t * 9) * .06 * o.paw); this.loot.visible = !!o.took;
    this.one.visible = o.view === 'cab' && s.line.beat === 'hook' && !!o.beasts.hamster; if (this.one.visible) { const h = b.hamster.hand(-1); this.one.position.set(h.x - TX, h.y + .1, h.z + .05); this.one.rotation.set(1.3 + sin(t * 5) * .1, 0, sin(t * 7) * .2); }
    this.fruit.visible = !!o.berry; if (o.berry) { const h = b[o.berry].hand(-1); this.fruit.position.set(h.x - TX, h.y + .06, h.z + .07); }
    this.stump.visible = !!o.stump; if (o.stump) this.stump.position.set(o.stump[0], 0, o.stump[1]);
    this.rainbow.visible = o.at === 'road'; this.rainbow.position.set(v === 'chase' ? 26 : -22, 30, v === 'chase' ? 150 : -150); this.rainbow.rotation.y = v === 'chase' ? PI : 0;
    const wet = v === 'low' || v === 'chase', big = v === 'low' ? .7 + pop(clamp((o.lt - .35) / .4)) * 1.1 : .9; // the puddle
    this.spray((i, all) => { if (!wet) return null; const q = (t * 1.9 + i / all * 7.3) % 1, k = i % 2 ? 1 : -1, r = R(i, 31), e = R(i, 32), h = (1.0 + 2.1 * r) * big; return { x: k * (.98 + q * (.5 + 1.5 * e) * big), y: max(.03, .08 + h * q - h * 1.05 * q * q), z: (i % 4 < 2 ? 1.1 : -1.3) - q * (1.2 + e), s: (.1 + .3 * e) * (1 + q), o: min(1, (1 - q) * 1.25), c: 0xf2fbff }; });
  }

  words(g, t, o, line) { // the title becomes a counter that even small children can follow
    const st = this.story; if (t >= this.hookEnd() - .1 && !(t > st.lines.at(-1).t0 + .25)) { const l = this.shots.findLast(s => s.from <= t + 1e-6).line, n = this.cookies(t); st.hook = [`DAY ${st.day} · ${l.place}`, `${n} ${n === 1 ? 'COOKIE' : 'COOKIES'} LEFT`]; if (o.view === 'map') st.hook = ['', '']; } else if (t < this.hookEnd()) st.hook = this.hook0;
    this.titleSize = undefined; Daily.prototype.words.call(this, g, t, { ...o, peep: 0 }, line); st.hook = this.hook0;
    for (const s of this.spent) { const q = (t - s.at) / 1.0; if (q > 0 && q < 1) this.write(g, [['NOM!', '#ffb43b'], [`-${s.was - s.left}`, '#ff6a5a']], W / 2, lerp(500, 420, ease(q * 1.6)) + (s.at < this.hookEnd() + .5 ? 125 : 0), 104, { alpha: min(1, q * 8, (1 - q) * 4) }); }
  }
}
