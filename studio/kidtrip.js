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
import { makeHill, height, trail, LOW } from './kidtrip-hill.js';

const { sin, cos, PI, abs, max, min } = Math;
export const SIZE = { mouse: 1.35, rabbit: 1.22, frog: 1.4, monkey: 1.16, cat: 1.2, koala: .9, panda: .9, lion: .9, hippo: .86, hamster: 1.45, bear: .9, elephant: .84, pig: .95, raccoon: 1.16 }, REST = [[0, -.1, .36], [.02, -.3, .4], [.04, -.47, .34]], UP = [[.13, -.07, .34], [.36, -.08, .42], [.52, .1, .34]], AWAY = [[-.1, -.1, .36], [-.27, -.1, .46], [-.36, .08, .46]], SNIFF = [[0, -.12, .4], [.05, -.16, .66], [.06, .1, .7]];
const ROUTE = [['HOME', -4.4, 5.6, 1, 0, 1], ['BERRY FARM', -2.4, 2.9, 1, 0, -1], ['SLEEPY WOODS', 2.6, 3.2, 1, 0, 1], ['RAINBOW HILL', 3.9, .3, 1, 0, 1], ['SNOW TOWN', .6, -1.7, 1, 0, 1], ['THE BIG SEA', -3.2, -3.9, 1, 0, 1]];

function settle(b) { // surprised eyebrows lie on the head and do not float in front of it
  const brows = []; b.root.traverse(m => { if (m.geometry?.type === 'CapsuleGeometry' && m.geometry.parameters.radius === .014) brows.push(m); }); const set = b.set; b.set = o => { set(o); for (const m of brows) { const p = m.position; m.visible = !b.Z.eyesUp; if (p.y > .2 && !b.Z.eyesUp) { p.y = min(p.y, .24); p.z = .245 * Math.sqrt(max(0, 1 - (p.y / .275) ** 2 - (p.x / .27) ** 2)) + .062; } } }; return b;
}

export class KidTrip extends Trip {
  constructor(story, loud) {
    super(story, loud); const world = this.world, s = this.scene, G = this.G;
    this.beasts = Object.fromEntries((story.crew || ['hamster', 'bear', 'elephant', 'pig', ...(story.cast.includes('raccoon') ? ['raccoon'] : [])]).map(n => { const b = makeBeast(n); s.add(b.root); return [n, settle(dress(b))]; }));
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
    // ---------- Rainbow Hill, the cookie that runs away, crumbs, and the inside of the open trunk ----------
    if (story.lines.some(l => l.show === 'hill')) this.hill = makeHill(world); this.runner = new THREE.Group(); this.runner.rotation.order = 'YXZ'; world.add(this.runner); this.cookie(this.runner, .2).rotation.z = -PI / 2;
    this.crumbs = new THREE.Group(); world.add(this.crumbs); for (let i = 0; i < 22; i++) { const q = mesh(new THREE.SphereGeometry(.013 + R(i, 50) * .014, 8, 6), i % 4 ? cookieM : chip, this.crumbs, (R(i, 51) - .5) * .34, (R(i, 52) - .5) * .3, 0); q.position.z = -.035 - .05 * Math.sqrt(max(0, 1 - (q.position.x / .2) ** 2)); }
    this.hollow = this.car.g.children.find(m => m.geometry?.type === 'PlaneGeometry' && m.geometry.parameters.width === 1.52);
    // ---------- whose paw is this? ----------
    this.paw = new THREE.Group(); world.add(this.paw); const grey = mat(0x7d7a88, { roughness: .95 }), dark = mat(0x33303b, { roughness: .8 }); mesh(new THREE.CapsuleGeometry(.058, .5, 8, 20), grey, this.paw, 0, -.3, 0); const palm = mesh(new THREE.SphereGeometry(.078, 24, 18), dark, this.paw); palm.scale.set(1, .9, .8); for (const k of [-1, 0, 1]) { const f = mesh(new THREE.CapsuleGeometry(.022, .06, 6, 12), dark, this.paw, k * .05, .075, .01); f.rotation.z = -k * .4; } this.loot = this.cookie(this.paw, .085); this.loot.position.set(0, .13, .07); this.loot.rotation.x = 1.2;
    // ---------- a tree stump to stand on, water that sprays from the wheels, a rainbow ----------
    this.stump = new THREE.Group(); world.add(this.stump); mesh(new THREE.CylinderGeometry(.34, .4, .56, 30), mat(0x6d4a2f, { roughness: .95 }), this.stump, 0, .28, 0); mesh(new THREE.CylinderGeometry(.33, .33, .02, 30), new THREE.MeshStandardMaterial({ roughness: .8, map: paint(256, 256, q => { q.fillStyle = '#d9b27c'; q.fillRect(0, 0, 256, 256); q.strokeStyle = '#a97b47'; q.lineWidth = 4; for (let r = 12; r < 128; r += 15) { q.beginPath(); q.arc(128 + sin(r) * 3, 128, r, 0, 7); q.stroke(); } }) }), this.stump, 0, .565, 0);
    this.spray = cloud(world, 130, softMap, false);
    this.rainbow = new THREE.Mesh(new THREE.PlaneGeometry(190, 95), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, fog: false, opacity: .62, map: paint(1024, 512, q => { const e = q.createRadialGradient(512, 512, 372, 512, 512, 500); ['255,90,90', '255,170,70', '255,236,100', '120,225,120', '90,180,255', '150,120,255'].reverse().forEach((c, i) => { e.addColorStop(.12 + i * .14, `rgba(${c},.85)`); }); e.addColorStop(0, 'rgba(150,120,255,0)'); e.addColorStop(1, 'rgba(255,90,90,0)'); q.fillStyle = e; q.fillRect(0, 0, 1024, 512); }) })); this.rainbow.renderOrder = -3; world.add(this.rainbow);
  }

  kit() {
    return { tar: wetRoad(), car: { paint: 0x12a5b8, plate: 'MUNCHY', back: 'ARE WE THERE YET?', charm: false, left: true }, trucks: [{ cab: 0xff86ad, side: '#7fd9c8', top: 0xfff1d0, words: 'ICE CREAM' }, { cab: 0x6fb8ff, side: '#ffb84d', top: 0xffffff, words: 'PIZZA' }, { cab: 0xffc53d, side: '#b58cf0', top: 0xffffff, words: 'BALLOONS' }],
      gantry: [[this.story.day === 2 ? 'RAINBOW HILL' : 'BERRY FARM', .27, .28, '#ffe14a'], ['THE BIG SEA', .66, .26]], stall: { name: 'BERRY FARM', berries: true }, border: [['SLEEPY', .3, .27, '#ffe14a'], ['WOODS', .66, .27]],
      map: { route: ROUTE, place: ([, x, z]) => [x, z], more: (q, px) => { const [x, y] = px(-5.6, -6.4), e = q.createRadialGradient(x, y, 40, x, y, 620); e.addColorStop(0, '#3fb4dc'); e.addColorStop(.62, '#67c8e6'); e.addColorStop(.7, '#f7ecc4'); e.addColorStop(1, 'rgba(247,236,196,0)'); q.fillStyle = e; q.fillRect(0, 0, 2048, 2048); } } };
  }

  plan() {
    const shots = super.plan(), st = this.story, m = st.money || [[0, 0]]; this.spent = m.slice(1).map(([id, left, k = .5, word], i) => { const l = st.lines.find(q => q.id === id), s = shots.find(q => q.line === l && q.view === 'mom'); return { at: s ? s.from + (s.to - s.from) * .55 : lerp(l.t0, l.t1, k), left, word, was: m[i][1] }; }); return shots;
  }
  cookies(t) { let n = this.story.money?.[0][1] ?? 0; for (const s of this.spent) if (t >= s.at) n = s.left; return n; }

  counter(t) { const n = this.cookies(t); return `${n} ${n === 1 ? 'COOKIE' : 'COOKIES'} LEFT`; }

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
    if (at === 'road' && this.beasts.raccoon) { put('raccoon', 1.12, -.95, .35, 0, { y: 1.0 + B, noSpot: true, ...this.move('cheer', t + 2, 0), face: 'happy', open: .8 }); b.elephant.at = [TX - .3, -.86]; }
    if (at === 'night' && ['pop', 'pip', 'group', 'sum', 'crumbs'].includes(v)) this.trunk(o, put, v, lt, len, t);
    if (at === 'hill') this.slope(o, put, v, lt, len, t, l); if (at === 'land') this.land(o, put, v, lt, len, t, l);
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

  view(o, p, look, fov, sharp) { o.cam = { p: [TX + p[0], p[1], p[2]], look: [TX + look[0], look[1], look[2]], fov }; o.sharp = sharp ?? Math.hypot(...p.map((n, i) => n - look[i])); }

  trunk(o, put, v, lt, len, t) { // the trunk is open and somebody sits in it
    const e = ease(lt / len), hop = v === 'pop' ? pop(clamp((lt - .06) / .45)) : 1, shy = { noSpot: true }; o.open = 1.25; o.look = 0; o.inside = true; o.lights.lamp = [0xffe6c4, 6, [TX + .1, 2.0, -3.1]]; o.lights.hemi = [0xaab4dc, 0x4a4650, 2.0];
    put('raccoon', v === 'sum' ? -.42 : v === 'crumbs' ? 9 : 0, -1.62, PI, 0, { ...shy, y: lerp(.45, 1.1, hop), ...(v === 'pop' ? { ...this.move('cheer', t, 0), open: 1.1, face: 'happy' } : {}) });
    if (v === 'pop') this.view(o, [.05, 1.9, lerp(-5.3, -4.8, e)], [0, 1.98, -1.7], 42); if (v === 'pip') this.view(o, [.12, 1.9, lerp(-4.5, -4.15, e)], [0, 2.02, -1.65], 40);
    if (v === 'group') { this.view(o, [.35, 1.55, lerp(-6.3, -5.9, e)], [.12, 1.3, -2.5], 48); put('elephant', .72, -3.0, -2.35, -.2); put('bear', -.78, -2.85, 2.3, .2); }
    if (v === 'sum') { this.view(o, [.05, 1.42, lerp(-6.3, -6.05, e)], [.05, 1.36, -3.6], 50, 2.3); put('hamster', .34, -3.85, PI + .1, 0, { y: .57 }); o.stump = [.34, -3.85]; o.lights.lamp = [0xffdfb0, 4.2, [TX + .1, 1.9, -5.4]]; }
    if (v === 'crumbs') { this.view(o, [0, 1.2, lerp(-7.4, -6.9, e)], [0, .95, -3.7], 46, 3); put('elephant', 0, -3.7, PI, 0, { cheeks: [.3, .3], l: [.12, .56, .34], r: [-.12, .56, .34] }); put('bear', .66, -2.75, PI - .35, 0, { face: 'angry', act: 'hips' }); put('hamster', -.62, -3.0, PI + .4, 0, { face: 'angry', act: 'hips', y: .57 }); o.stump = [-.62, -3.0]; o.lights.lamp = [0xffdfb0, 5, [TX + .1, 2.0, -5.9]]; o.crumbs = true; }
    void max;
  }

  slope(o, put, v, lt, len, t, l) { // the picnic, the race down the hill, and the rock
    const q = clamp(lt / len), e = ease(q), run = i => { const a = t * 13 + i * 1.9; return { l: [.4, .8 + sin(a) * .1, .24], r: [-.4, .8 - sin(a) * .1, .24], lf: [.14, max(0, sin(a)) * .17, cos(a) * .2], rf: [-.14, max(0, -sin(a)) * .17, -cos(a) * .2], lift: abs(sin(a)) * .07, pitch: .2, ears: 1, flap: .5 }; }, on = (w, x, z, turn, yaw = 0, more = {}) => put(w, x, z, turn, yaw, { y: height(x, z), noSpot: true, ...more }), roll = z => ({ x: trail(z), y: height(trail(z), z) + (v === 'run' ? .38 : .2) + abs(sin(z * 1.7)) * .05, z, spin: z / .2 * (v === 'run' ? .53 : 1), yaw: .35 * sin(z * .9) });
    let mid = 0; o.bow = [-22, 30, -150, 0]; Object.assign(o.lens, { room: 12, corners: .22 });
    if (v === 'picnic' || v === 'share') {
      on('elephant', .45, -1.75, -.12, -.05); on('bear', -.47, -1.75, .12, .05); on('hamster', -.92, -.7, .5, .1); on('raccoon', .9, -.66, -.35, 0); const up = v === 'share' ? ease((lt - len + .5) / .4) : 0; o.cookie = { x: 0, y: .09 + up * .16, z: -.32, flat: 1 - up, spin: 0, yaw: .3 * up };
      if (v === 'picnic') this.view(o, [0, 1.65, lerp(4.5, 4.0, e)], [0, .6, -1.0], 50); else this.view(o, [lerp(-.35, -.2, e), 1.05, lerp(2.75, 2.4, e)], [.42, .56, -.6], 44); o.lens.room = 3;
    } else if (v === 'roll' || v === 'run') {
      const z = v === 'roll' ? lerp(1.6, 8.2, q) : lerp(8.2, 17, q), far = v === 'roll' ? lerp(1.2, 0, ease(q * 1.6)) : 0; mid = z; o.cookie = roll(z);
      for (const [w, x, d, i] of [['hamster', v === 'run' ? -.75 : -.42, 2.1, 0], ['raccoon', v === 'run' ? .75 : .42, 2.9, 1], ['bear', v === 'run' ? -.95 : -.55, 4.2, 2], ['elephant', v === 'run' ? 1.0 : .55, 5.0, 3]]) { const Z = max(-1.6 - i * .35, z - d - far * 1.5); on(w, trail(max(1, Z)) + x, Z, 0, 0, { ...run(i), face: 'shocked', open: w === l.who ? undefined : .8 }); if (w === l.who) delete o.beasts[w].open; if (w === l.who) o.beasts[w].open = this.talk(w, t)[0] * 1.15; }
      const c = o.cookie; if (v === 'roll') this.view(o, [c.x + 1.0, c.y + .5, z + 2.3], [c.x + .1, c.y + .34, z - 1.2], 58, 2.6); else { this.view(o, [.1, height(0, z - 9.4) + 3.9, z - 9.4], [0, height(0, z + 2) + .5, z + 2], 52, 8); o.bow = [20, 24, 150, PI]; }
    } else { // down in the valley
      const Y = LOW; mid = 22; o.bow = [24, 24, 150, PI]; const top = Y + 1.62, land = v === 'rock' ? clamp((lt - .5) / .45) : 1, go = v === 'rock' ? clamp(lt / .5) : 1;
      o.cookie = go < 1 ? roll(lerp(18.5, 22, go)) : { x: lerp(0, .34, land), y: lerp(Y + .2, top, land) + sin(PI * land) * .95 + (land >= 1 && v === 'rock' ? abs(sin((lt - .95) * 11)) * .12 * Math.exp(-(lt - .95) * 6) : 0), z: lerp(22, 23.55, land), flat: land * .86, spin: land < 1 ? 22 / .2 + land * 9 : 0, yaw: .3 };
      if (v === 'rock') { this.view(o, [.5, Y + 2.1, lerp(14.0, 14.8, e)], [0, Y + 1.2, 25], 60, 7); const k = ease((lt - .15) / .6); on('elephant', 1.25, lerp(17.5, 20.3, k), lt < .8 ? .2 : PI - .55, .1, lt < .8 ? run(1) : {}); on('bear', -1.35, lerp(17.2, 20.9, k), lt < .8 ? -.1 : -.5, 0, lt < .8 ? run(2) : {}); on('hamster', .25, lerp(18, 21.3, k), 0, 0, lt < .8 ? run(3) : {}); on('raccoon', -.55, lerp(17.8, 21.1, k), 0, 0, lt < .8 ? run(4) : {}); }
      if (v === 'eye') { this.view(o, [lerp(.1, -.3, e), Y + 1.15, lerp(18.7, 19.7, e)], [-.34, Y + .8, 23.4], 44, 3.4); o.wake = ease((lt - .75) / .55); o.lens.room = 2.4; } if (v === 'bye2') { this.view(o, [0, Y + 1.0, lerp(16.9, 17.2, e)], [0, Y + .74, 21], 46, 3); on('hamster', .44, 20.0, PI + .1, 0); on('raccoon', 1.3, 21.6, PI - 1.9, 0, { face: 'shocked' }); o.wake = 1; o.lens.room = 3.2; }
    }
    const S = [-.42, .74, v === 'picnic' || v === 'share' || v === 'roll' ? .52 : -.52], y = height(0, mid); o.lights.key = [0xfff1d8, 3.2, [TX + S[0] * 16, y + S[1] * 16, mid + S[2] * 16], [TX, y, mid]]; o.lights.lamp = [0xfff3e0, .8, [o.cam.p[0], o.cam.p[1] + .8, o.cam.p[2]]];
    o.lens.fog = { lamp: [TX + S[0] * 14, y + 9, mid + S[2] * -14], lampColor: [2.4, 2.0, 1.2], rays: .7, air: [.3, .42, .5], thick: .0035, fall: .05, floor: LOW, wall: -999 };
  }

  extra(o, t, s) {
    if (this.hill) { const on = o.at === 'hill', c = o.cookie; this.hill.g.visible = on; this.runner.visible = on; if (on) { this.car.g.position.set(-3.5, 0, -5.2); this.car.g.rotation.y = .7; this.hill.eye(t, o.wake || 0); this.runner.position.set(c.x, c.y, c.z); this.runner.rotation.set(c.flat ? 0 : c.spin, c.yaw || 0, (c.flat || 0) * PI / 2); this.runner.scale.setScalar(o.view === 'run' ? 1.9 : 1); } } else this.runner.visible = false;
    this.hollow.visible = !o.inside; this.crumbs.visible = !!o.crumbs;
    wind.value = t; const b = this.beasts, v = o.view; for (const [n, q] of Object.entries(b)) { const p = o.beasts[n]; if (p) q.set(p); else q.hide(); } if (o.crumbs) { const m = b.elephant.belly(); this.crumbs.position.set(m.x - TX, m.y + .06, m.z); }
    const inCar = ['cab', 'mom'].includes(v), n = this.cookies(t); this.jar.visible = inCar; this.jar.position.set(.455, 1.86 + o.bump, -1.2); this.inJar.forEach((c, i) => { c.visible = i < n; });
    this.paw.visible = o.paw > .01; this.paw.position.set(.455 + (1 - o.steal) * .02, lerp(1.55, 2.3, o.paw) - o.steal * .12, lerp(-1.42, -1.28, o.steal)); this.paw.rotation.set(o.steal * .9, 0, sin(t * 9) * .06 * o.paw); this.loot.visible = !!o.took;
    this.one.visible = o.view === 'cab' && s.line.beat === 'hook' && !!o.beasts.hamster; if (this.one.visible) { const h = b.hamster.hand(-1); this.one.position.set(h.x - TX, h.y + .1, h.z + .05); this.one.rotation.set(1.3 + sin(t * 5) * .1, 0, sin(t * 7) * .2); }
    this.fruit.visible = !!o.berry; if (o.berry) { const h = b[o.berry].hand(-1); this.fruit.position.set(h.x - TX, h.y + .06, h.z + .07); }
    this.stump.visible = !!o.stump; if (o.stump) this.stump.position.set(o.stump[0], 0, o.stump[1]);
    const bow = o.bow || (v === 'chase' ? [26, 30, 150, PI] : [-22, 30, -150, 0]); this.rainbow.visible = o.at === 'road' || o.at === 'hill'; this.rainbow.position.set(bow[0], bow[1], bow[2]); this.rainbow.rotation.y = bow[3];
    const wet = v === 'low' || v === 'chase', big = v === 'low' ? .7 + pop(clamp((o.lt - .35) / .4)) * 1.1 : .9; // the puddle
    this.spray((i, all) => { if (!wet) return null; const q = (t * 1.9 + i / all * 7.3) % 1, k = i % 2 ? 1 : -1, r = R(i, 31), e = R(i, 32), h = (1.0 + 2.1 * r) * big; return { x: k * (.98 + q * (.5 + 1.5 * e) * big), y: max(.03, .08 + h * q - h * 1.05 * q * q), z: (i % 4 < 2 ? 1.1 : -1.3) - q * (1.2 + e), s: (.1 + .3 * e) * (1 + q), o: min(1, (1 - q) * 1.25), c: 0xf2fbff }; });
  }

  words(g, t, o, line) { // the title becomes a counter that even small children can follow
    const st = this.story; if (t >= this.hookEnd() - .1 && !(t > st.lines.at(-1).t0 + .25)) { const l = this.shots.findLast(s => s.from <= t + 1e-6).line; st.hook = [`DAY ${st.day} · ${l.place}`, this.counter(t, l)]; if (o.view === 'map') st.hook = ['', '']; } else if (t < this.hookEnd()) st.hook = this.hook0;
    this.titleSize = undefined; Daily.prototype.words.call(this, g, t, { ...o, peep: 0 }, line); st.hook = this.hook0;
    if (line?.sum) { const q = clamp((t - lerp(line.t0, line.t1, .3)) / .3), out = clamp((line.t1 + .25 - t) / .15); this.write(g, [[line.sum, '#7dff9a']], W / 2, 560 - pop(q) * 40, 128, { alpha: min(1, q * 3) * out }); }
    for (const s of this.spent) { const q = (t - s.at) / 1.0; if (s.word) { if (q > 0 && q < 1) this.write(g, [[s.word, '#ff6a5a']], W / 2, lerp(520, 470, ease(q * 1.6)), 120, { alpha: min(1, q * 8, (1 - q) * 4) }); continue; } if (q > 0 && q < 1) this.write(g, [['NOM!', '#ffb43b'], [`-${s.was - s.left}`, '#ff6a5a']], W / 2, lerp(500, 420, ease(q * 1.6)) + (s.at < this.hookEnd() + .5 ? 125 : 0), 104, { alpha: min(1, q * 8, (1 - q) * 4) }); }
  }
}
