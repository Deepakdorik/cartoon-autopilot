// A science Short about ANY everyday thing: it floats in Zoya's magic lens, then Kabir and Zoya shrink and jump inside it.
// The story file picks the world in there, who lives in it (a crowd of small characters) and what the crowd does line by line.
import * as THREE from 'three';
import { Daily, SITS } from './daily.js';
import { cloud, softMap } from './stage.js';
import { mat, mesh, paint, clamp, lerp, ease, pop } from './people.js';
import { W, H } from './show.js';

const { sin, cos, PI, abs, max, min, floor, sqrt } = Math, X0 = 100, N = 34, VEIL = .22, LENS = [.36, 1.3, .22], MID = 1.75;
const R = (i, k = 0) => { const v = sin(i * 127.1 + k * 311.7 + 1.3) * 43758.5453; return v - floor(v); };
const tri = v => abs(((v % 2) + 2) % 2 - 1) * 2 - 1;
const ball = (r, m, p, x = 0, y = 0, z = 0) => mesh(new THREE.SphereGeometry(r, 18, 12), m, p, x, y, z);
const box = (w, h, d, m, p, x = 0, y = 0, z = 0) => mesh(new THREE.BoxGeometry(w, h, d), m, p, x, y, z);

export const HUES = { red: 0xe8553f, orange: 0xf08a3c, yellow: 0xe9b93a, green: 0x4fae5c, blue: 0x3f8fe0, purple: 0x8a63d2, pink: 0xf08aa6, grey: 0x8f9bab, brown: 0x9a6a45, white: 0xdfe6ee };
// who can live in there: colour, shape, and whether they shine
export const CROWDS = { heat: [0xff6a2a, 'drop', .55], cold: [0x9fe3ff, 'cube', .25], water: [0x3fa9ff, 'drop', .1], steam: [0xffffff, 'cloud', .3], air: [0xd4efff, 'cloud', .3], gas: [0xb58cff, 'cloud', .25], smell: [0xff9ad5, 'cloud', .25], spark: [0xffdf3a, 'bolt', .6], signal: [0x4be0ff, 'bolt', .6], light: [0xffef9a, 'ball', .8], sound: [0xc77dff, 'ring', .4], germ: [0x6fd14e, 'spiky', .1], dust: [0xc09a6b, 'spiky', 0], salt: [0xf4f8ff, 'cube', .15], sugar: [0xffe3ee, 'cube', .15], metal: [0xb9c3cc, 'cube', 0], oil: [0xf5b52c, 'ball', .1], soap: [0x8ff0e4, 'ball', .25], cell: [0xff7f9f, 'ball', .1], acid: [0xb6f03a, 'drop', .3], oxygen: [0xff4a3a, 'ball', .22], argon: [0x8fa8ff, 'ball', .12] };
export const WORLDS = ['box', 'pipe', 'water', 'sky', 'ground', 'body', 'space', 'circuit'];
export const STEPS = ['wander', 'trap', 'flow', 'push', 'stick', 'split', 'rise', 'sink', 'spin', 'vanish', 'fast', 'slow', 'grow', 'burst', 'wave', 'bounce'];
const ANGRY = new Set(['trap', 'push', 'fast', 'burst']);

for (const place of ['hall', 'kitchen']) { const cam = { p: [.1, 1.42, 1.95], look: [.02, 1.2, -.1], fov: 55 }, go = { at: [-.4, -.3], turn: .75, W: [.0, 1.2, .16], cam }; SITS['lens-' + place] = { place, things: ['lens'], marks: [[-.55, -.4], [1.08, -.5], [-1.15, -.95], [.32, -1.2]], spot: LENS, lamp: 0x8fe3ff, power: 2.2, thing: { p: [.62, 1.42, 1.62], look: [LENS[0], LENS[1] - .04, LENS[2]], fov: 46 }, thing2: { p: [.1, 1.4, 2.3], look: [.15, 1.2, -.2], fov: 58 }, wrong: go, fix: go }; }

export function makeLens(scene, x, emoji) { // the everyday thing, floating in a golden magnifying glass
  const g = new THREE.Group(), c = new THREE.Group(); g.position.x = x; c.position.set(...LENS); g.add(c); scene.add(g); g.visible = false;
  const gold = mat(0xf0b429, { metalness: .75, roughness: .25 }); mesh(new THREE.TorusGeometry(.335, .034, 14, 52), gold, c); const h = mesh(new THREE.CapsuleGeometry(.038, .3, 6, 14), mat(0x7a3f22, { roughness: .5 }), c, .345, -.345, 0); h.rotation.z = PI / 4;
  const back = new THREE.Mesh(new THREE.CircleGeometry(.325, 48), new THREE.MeshBasicMaterial({ map: paint(256, 256, q => { const e = q.createRadialGradient(128, 118, 10, 128, 128, 128); e.addColorStop(0, '#ffffff'); e.addColorStop(.55, '#bdeaff'); e.addColorStop(1, '#4aa3e8'); q.fillStyle = e; q.fillRect(0, 0, 256, 256); }) })); back.position.z = -.012; c.add(back);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(.47, .47), new THREE.MeshBasicMaterial({ transparent: true, map: paint(512, 512, q => { q.font = '400px "Noto Color Emoji", "Segoe UI Emoji", sans-serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillStyle = '#222'; q.fillText(emoji, 256, 282); }) })); face.position.z = .02; c.add(face);
  const halo = cloud(g, 1, softMap, true), dots = cloud(g, 16, softMap, true);
  return { g, c, gone: 1e9, set(t, k) { c.visible = t < this.gone; if (!c.visible) { halo(() => null); dots(() => null); return; } c.position.y = LENS[1] + sin(t * 2.1) * .025; c.rotation.set(sin(t * 1.3) * .06, sin(t * .9) * .16, sin(t * 1.7) * .05); face.scale.setScalar(1 + sin(t * 5) * .03 + max(0, sin(t * 11)) * .06 * k); face.rotation.z = sin(t * 23) * .06 * k;
    halo(() => ({ x: LENS[0], y: LENS[1], z: LENS[2] - .12, s: 1.35 + sin(t * 3) * .08, o: .55, c: 0x9fe6ff })); dots((i, n) => { const q = (t * .5 + i / n) % 1, a = i * 2.4 + t * .6; return { x: LENS[0] + cos(a) * (.4 + q * .22), y: LENS[1] + sin(a) * (.4 + q * .22), z: LENS[2] + .03, s: .055, o: sin(PI * q), c: i % 2 ? 0xffe27a : 0xbfefff }; }); } };
}

function makeSet(g, world, hue) { // the place itself; returns what moves in it
  const c = new THREE.Color(hue), css = (k, w = '#ffffff') => '#' + c.clone().lerp(new THREE.Color(w), k).getHexString(), dark = (k) => css(k, '#0a0f24'), m = (k, o = {}) => mat(c.clone().lerp(new THREE.Color(k < 0 ? 0x0a0f24 : 0xffffff), abs(k)).getHex(), { roughness: .75, ...o });
  const sky = (stops) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(22, 24), new THREE.MeshBasicMaterial({ map: paint(128, 256, (q, w, h) => { const e = q.createLinearGradient(0, 0, 0, h); stops.forEach((s, i) => e.addColorStop(i / (stops.length - 1), s)); q.fillStyle = e; q.fillRect(0, 0, w, h); }) })); p.position.set(0, 2, -5.5); g.add(p); }, cut = mat(0xff8a3a, { roughness: .6 }), moves = [];
  if (world === 'box') { sky([dark(.55), dark(.78), '#0a0f24']); box(2.9, 3.0, .1, m(.35), g, 0, MID, -1.3); for (const k of [-1, 1]) { box(.12, 3.0, 1.35, m(.12), g, k * 1.45, MID, -.65); box(2.9, .12, 1.35, m(.12), g, 0, MID + k * 1.5, -.65); box(.14, 3.14, .06, cut, g, k * 1.45, MID, .04); box(3.04, .14, .06, cut, g, 0, MID + k * 1.5, .04); } for (let i = 0; i < 12; i++) ball(.05, m(-.25), g, -1.1 + (i % 4) * .73, MID - 1.1 + floor(i / 4) * 1.1, -1.24); for (const y of [.55, 0, -.55]) box(2.3, .03, .03, m(-.15), g, 0, MID + y, -1.23); }
  if (world === 'pipe') { sky([dark(.6), dark(.8), '#0a0f24']); const p = mesh(new THREE.CylinderGeometry(1.45, 1.45, 11, 56, 1, true, PI / 2, PI), m(.18, { side: THREE.DoubleSide }), g, 0, MID, 0); p.rotation.set(0, 0, PI / 2); p.rotation.order = 'XYZ'; p.receiveShadow = true; for (const k of [-1, 1]) { const e = mesh(new THREE.CylinderGeometry(.07, .07, 11, 12), cut, g, 0, MID + k * 1.45, 0); e.rotation.z = PI / 2; } const rings = Array.from({ length: 9 }, () => { const r = mesh(new THREE.TorusGeometry(1.4, .045, 8, 40, PI), m(-.2), g); r.rotation.set(0, PI / 2, 0); return r; }); moves.push(t => rings.forEach((r, i) => { r.position.set(((i * 1.2 + t * 1.1) % 10.8) - 5.4, MID, 0); r.rotation.set(0, PI / 2, PI / 2); })); }
  if (world === 'water') { sky([css(.55), css(.1), dark(.35), dark(.6)]); const ray = cloud(g, 5, softMap, true), sand = mat(0xe7c98a, { roughness: .95 }); for (let i = 0; i < 9; i++) { const b = ball(1, sand, g, (i - 4) * .9, -.05, -1.4 - R(i) * .9); b.scale.set(1.1, .38 + R(i, 1) * .2, .9); } moves.push(t => ray(i => ({ x: -2 + i + sin(t * .4 + i) * .25, y: 3, z: -2.6, s: .8, h: 6.5, o: .2 + .08 * sin(t + i), c: 0xdff6ff, r: .28 }))); const bub = Array.from({ length: 34 }, () => { const b = ball(.05, new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: .5, roughness: .1 }), g); b.castShadow = false; return b; }); moves.push(t => bub.forEach((b, i) => { const q = (t * (.16 + R(i) * .12) + R(i, 1)) % 1; b.position.set((R(i, 2) - .5) * 4.4 + sin(t * 2 + i) * .06, q * 4.2, -.4 - R(i, 3) * 1.8); b.scale.setScalar(.4 + q * 1.3); })); }
  if (world === 'sky') { sky([css(.0), css(.45), css(.85)]); const far = cloud(g, 26, softMap); moves.push(t => far((i) => ({ x: ((R(i) * 12 + t * (.12 + R(i, 1) * .15)) % 12) - 6, y: .4 + floor(i / 4) * .75 + R(i, 2) * .3, z: -3.2 + R(i, 3), s: 1.5 + R(i, 4) * 1.4, h: .9 + R(i, 5) * .5, o: .75, c: 0xffffff }))); for (let i = 0; i < 6; i++) { const b = ball(1.2, mat([0x6cbf5a, 0x86cf66][i % 2], { roughness: .95 }), g, (i - 2.5) * 1.6, -.9, -2.4); b.scale.y = .75; } }
  if (world === 'ground') { sky([css(.75), css(.45), css(.2)]); for (let i = 0; i < 26; i++) { const b = ball(1, m(R(i) * .3 - .08, { roughness: .9 }), g, (R(i, 1) - .5) * 5.2, .02 - R(i, 4) * .1, .2 - R(i, 2) * 2.6); b.scale.set(.5 + R(i, 3) * .5, .3 + R(i, 5) * .35, .5); } box(12, .2, 6, m(-.05), g, 0, .05, -1.6); }
  if (world === 'body') { sky([dark(.4), dark(.7), dark(.4)]); const s = mesh(new THREE.SphereGeometry(2.7, 40, 28), m(.05, { side: THREE.BackSide, roughness: .5 }), g, 0, MID, -.4); s.scale.set(1, .95, .8); s.castShadow = false; const lumps = Array.from({ length: 34 }, (_, i) => { const a = i * 2.4, r = .5 + R(i) * 1.9, b = ball(.3, m(R(i, 2) * .35, { roughness: .45 }), g, cos(a) * r, MID + sin(a) * r * .95, -.4 - sqrt(max(0, 7.2 - r * r)) * .78); b.userData = [.7 + R(i, 1) * .8, i]; return b; }); moves.push(t => lumps.forEach(b => b.scale.setScalar(b.userData[0] * (1 + sin(t * 3.4 + b.userData[1]) * .07)))); for (let i = 0; i < 5; i++) { const pts = Array.from({ length: 5 }, (_, j) => new THREE.Vector3(-2.2 + j * 1.1, MID - 1.5 + i * .75 + sin(j * 2 + i) * .3, -1.95 + abs(j - 2) * .3)); mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, .035, 8), m(-.3), g); } }
  if (world === 'space') { sky(['#070a1e', '#151240', '#070a1e']); const stars = cloud(g, 70, softMap, true); moves.push(t => stars(i => ({ x: (R(i) - .5) * 9, y: -.5 + R(i, 1) * 6.5, z: -4.6, s: .05 + R(i, 2) * .1, o: .5 + .5 * sin(t * 2 + i * 3), c: i % 5 ? 0xffffff : 0xffe0a0 }))); const p = ball(.85, m(.0, { roughness: .8 }), g, 1.25, 3.35, -2.8), r = mesh(new THREE.TorusGeometry(1.25, .06, 6, 60), m(.5), p); r.rotation.x = 1.25; r.scale.z = .3; moves.push(t => { p.rotation.y = t * .3; p.rotation.z = .3; }); for (let i = 0; i < 7; i++) { const b = ball(1, mat(0x8b8fa3, { roughness: 1 }), g, (i - 3) * 1.0, -.35, -1.2 - R(i)); b.scale.set(1, .6, .8); } }
  if (world === 'circuit') { sky(['#081a22', '#0b2a2e', '#081a22']); const tr = new THREE.Mesh(new THREE.PlaneGeometry(7, 7), new THREE.MeshBasicMaterial({ map: paint(700, 700, q => { q.fillStyle = '#0c3a33'; q.fillRect(0, 0, 700, 700); q.lineWidth = 7; q.lineJoin = 'round'; for (let i = 0; i < 26; i++) { const y = 20 + i * 27, k = 60 + R(i) * 380, d = (R(i, 1) > .5 ? 1 : -1) * 27; q.strokeStyle = i % 3 ? '#2f8f74' : css(.2); q.beginPath(); q.moveTo(0, y); q.lineTo(k, y); q.lineTo(k + 27, y + d); q.lineTo(700, y + d); q.stroke(); q.fillStyle = '#ffd98a'; q.beginPath(); q.arc(k, y, 9, 0, 7); q.fill(); } }) })); tr.position.set(0, MID, -1.5); g.add(tr); for (const [x, y, w, h] of [[-1.05, 2.75, .7, .5], [1.0, 1.0, .8, .6], [1.1, 2.7, .5, .7], [-1.1, .75, .55, .4]]) { box(w, h, .16, mat(0x14171f, { roughness: .4 }), g, x, y, -1.4); for (let i = 0; i < 4; i++) for (const k of [-1, 1]) box(.05, .07, .06, mat(0xd8dde4, { metalness: .7, roughness: .3 }), g, x - w / 2 + (i + .5) * w / 4, y + k * (h / 2 + .03), -1.42); } const run = cloud(g, 30, softMap, true); moves.push(t => run(i => ({ x: ((R(i) * 7 + t * (1.4 + R(i, 1))) % 7) - 3.5, y: -.8 + floor(R(i, 2) * 19) * .27, z: -1.42, s: .16, o: .85, c: i % 2 ? 0x6fffd8 : 0xffe27a }))); }
  return t => moves.forEach(f => f(t));
}

export function makeOne(g, kind) { // one small character with a face
  const [color, shape, shine] = CROWDS[kind] || CROWDS.air, p = new THREE.Group(), body = makeOne[kind] ||= new THREE.MeshStandardMaterial({ color, roughness: .4, emissive: color, emissiveIntensity: shine, metalness: kind === 'metal' ? .5 : 0 }), ink = makeOne.ink ||= mat(0x161c2a, { roughness: .4 }); let z = .12;
  if (shape === 'cloud') { ball(.125, body, p); for (const [x, y, r] of [[-.1, -.03, .08], [.1, -.03, .08], [.03, .09, .08], [-.05, .07, .07]]) ball(r, body, p, x, y, -.02); }
  if (shape === 'ball') ball(.14, body, p), z = .135; if (shape === 'cube') { const b = box(.23, .23, .23, body, p); b.rotation.set(.06, .1, .05); z = .128; }
  if (shape === 'drop') { ball(.13, body, p); const q = mesh(new THREE.ConeGeometry(.112, .19, 18), body, p, 0, .14, 0); q.castShadow = true; z = .125; }
  if (shape === 'spiky') { ball(.12, body, p); for (let i = 0; i < 12; i++) { const a = i / 12 * PI * 2, q = mesh(new THREE.ConeGeometry(.026, .08, 8), body, p, cos(a) * .145, sin(a) * .145, 0); q.rotation.z = a - PI / 2; } z = .115; }
  if (shape === 'bolt') { ball(.115, body, p); for (const k of [-1, 1]) { const q = mesh(new THREE.ConeGeometry(.06, .2, 4), body, p, k * .07, k * .14, -.01); q.rotation.z = k > 0 ? -.35 : PI - .35; } z = .11; }
  if (shape === 'ring') { ball(.1, body, p); for (const r of [.15, .2]) mesh(new THREE.TorusGeometry(r, .012, 6, 26), body, p); z = .098; }
  const white = makeOne.white ||= mat(0xffffff, { roughness: .2 }); p.brows = []; p.eyes = []; for (const k of [-1, 1]) { const w = ball(.036, white, p, k * .047, .024, z - .018); w.scale.z = .6; const e = ball(.02, ink, p, k * .044, .022, z + .006); p.eyes.push([e, k]); const b = mesh(new THREE.CapsuleGeometry(.009, .05, 4, 8), ink, p, k * .05, .078, z); p.brows.push([b, k]); } p.lips = ball(.024, mat(0x7a1b2a), p, 0, -.047, z); return p;
}

// where everybody in the crowd is; since = seconds since this movement began, len = how long it lasts
function spot(step, i, t, since, len, fast, two) {
  const a = R(i), b = R(i, 1), c = R(i, 2), z = -.95 + c * .85, w = (s) => [tri(t * s * (.35 + a * .4) + i * .61) * 1.12, MID + tri(t * s * (.3 + b * .4) + i * .37) * 1.12, z, 1]; const side = two ? (i % 2 ? 1 : -1) : i % 2 ? 1 : -1;
  switch (step) {
    case 'trap': { const p = w(1.9 * fast), hit = max(0, (max(abs(p[0]), abs(p[1] - MID)) / 1.12 - .85) / .15); return [p[0] * 1.06, MID + (p[1] - MID) * 1.08, z, 1 + hit * .18, hit]; }
    case 'flow': { const q = (a + t * (.2 + b * .14) * fast) % 1; return [lerp(-2.1, 2.1, q), MID - 1.0 + ((i * .618) % 1) * 2.0 + sin(t * 3 + i) * .09, z, 1]; }
    case 'push': { const s = max(0, sin(t * 5.2)), row = i % 6, col = floor(i / 6); return [1.12 - col * .3 - (1 - s) * .22 + sin(i) * .03, MID - 1.05 + row * .42 + (col % 2) * .18, z * .6, 1 + s * .1, s]; }
    case 'stick': case 'grow': { const u = (i + .5) / N, y = 1 - 2 * u, r = sqrt(1 - y * y), g = i * 2.4 + t * .25, k = (step === 'grow' ? .62 + .5 * ease(since / max(.8, len * .8)) : .72) * (1 + sin(t * 8 + i) * .012); return [cos(g) * r * k, MID + y * k, -.55 + sin(g) * r * k * .6, step === 'grow' ? .8 + .55 * ease(since / max(.8, len * .8)) : 1]; }
    case 'split': { const k = .1 + .24 * ease(since / .7); return [side * (k + a * .46) + sin(t * 3 + i) * .03, MID - 1.0 + b * 2.0 + sin(t * 2.4 + i) * .06, z, 1]; }
    case 'rise': case 'sink': { let q = (a + t * (.17 + b * .13) * fast) % 1; if (step === 'sink') q = 1 - q; return [(c - .5) * 2.2 + sin(t * 2 + i) * .08, MID - 1.35 + q * 2.9, z, min(1, sin(PI * q) * 3)]; }
    case 'spin': { const g = i * 2.4 + t * (1.5 + .5 * a) * fast, r = .35 + a * .8; return [cos(g) * r, MID + sin(g) * r * .95, -.5 + sin(g * 1.3) * .3, 1]; }
    case 'vanish': { const q = (a + t * .42) % 1, g = i * 2.4; return [cos(g) * 1.25 * (1 - q), MID + sin(g) * 1.25 * (1 - q), z, max(.02, 1 - q * q)]; }
    case 'fast': return w(4.2 * fast);
    case 'slow': { const p = w(.22); return [p[0] + sin(t * 38 + i) * .008, p[1], z, 1]; }
    case 'burst': { const q = (a + since * .85) % 1, g = i * 2.4, r = q * 1.75; return [cos(g) * r, MID + sin(g) * r, -.6 + q * 1.1, .55 + q * .75]; }
    case 'wave': { const u = (i % 12) / 11, row = floor(i / 12); return [lerp(-1.35, 1.35, u), MID - .5 + row * .55 + sin(u * 7 - t * 6.5 * fast) * .42, -.35 - row * .3, 1]; }
    case 'bounce': { const q = (a + t * .42 * fast) % 1, lane = (b - .5) * .7; return [lerp(-1.5, 1.5, q) + lane * .4, MID - 1.05 + abs(2 * q - 1) * 2.1 + lane * .3, z, 1]; }
    default: return w(1);
  }
}

export function makeInside(scene, { world, hue, crowd, rival }) {
  const g = new THREE.Group(); g.position.x = X0; scene.add(g); g.visible = false; const move = makeSet(g, WORLDS.includes(world) ? world : 'box', HUES[hue] ?? HUES.blue), two = !!CROWDS[rival] && rival !== crowd, all = Array.from({ length: N }, (_, i) => { const p = makeOne(g, two && i % 2 ? rival : crowd); g.add(p); return p; });
  const shell = ball(.62, new THREE.MeshPhysicalMaterial({ color: 0xbfeaff, transparent: true, opacity: .07, roughness: .15, depthWrite: false }), g); shell.castShadow = false; shell.renderOrder = 5; const shine = ball(.03, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .8, toneMapped: false }), g); shine.scale.set(.8, 2.4, .3); shine.castShadow = false; shine.renderOrder = 6; const pow = cloud(g, 26, softMap, true);
  return { g, all, two, set(t, now, was, k, home, star, talk) { // now and was: [step, since, length]
    move(t); const mix = ease(now[1] / .7), fast = 1, mad = ANGRY.has(now[0]);
    all.forEach((o, i) => { const q = spot(now[0], i, t, now[1], now[2], fast, two), p = was && mix < 1 ? spot(was[0], i, t, was[1], was[2], fast, two) : q; const s = lerp(p[3], q[3], mix) * (.92 + R(i, 5) * .22), hit = q[4] || 0; o.position.set(lerp(p[0], q[0], mix), lerp(p[1], q[1], mix), lerp(p[2], q[2], mix)); o.rotation.set(0, sin(t * 1.4 + i) * .25, sin(t * 4 + i) * .13); let big = s; if (star && i === (two && star === 2 ? 1 : 0)) { o.position.set(.0, MID + .12 + sin(t * 6) * .03, .62); o.rotation.set(0, sin(t * 2) * .12, sin(t * 7) * .07); big = 1.25; } o.scale.set(big * (1 + hit * .2), big * (1 - hit * .22), big); o.visible = big > .04;
      o.brows.forEach(([b, w]) => { b.rotation.z = PI / 2 + w * (mad ? .5 : -.3); }); o.eyes.forEach(([e, w]) => { e.position.x = w * .044 + sin(t * 1.7 + i) * .008; }); o.lips.scale.set(mad ? 1.3 : 1.5, star && i < 2 ? .5 + talk * 1.8 : mad ? .6 + abs(sin(t * 6 + i)) * 1.1 : .55 + abs(sin(t * 3 + i)) * .5, .5); });
    pow((i, n) => { const q = (now[1] * 1.3 + i / n) % 1, a = i * 2.4; return now[0] === 'burst' && { x: cos(a) * q * 1.9, y: MID + sin(a) * q * 1.9, z: -.7, s: .2 + q * .45, o: .3 * (1 - q), c: i % 2 ? 0xffd27a : 0xffffff }; });
    shell.position.set(...home); shell.scale.set(1 + sin(t * 3) * .02, 1 - sin(t * 3) * .02, 1); shine.position.set(home[0] - .2, home[1] + .53, home[2] + .2); shine.rotation.z = -1.15;
  } };
}

export class Inside extends Daily {
  constructor(story, loud) { super(story, loud); this.world = makeInside(this.scene, story.inside); this.lens = makeLens(this.scene, story.kind === 'lens-kitchen' ? 60 : 0, story.inside.emoji || '🔎'); this.stage.things.lens = this.lens; this.lens.gone = this.inB; for (const p of Object.values(this.people)) { const set = p.set; p.set = q => { set(q); if (q.mini) p.root.scale.multiplyScalar(q.mini); }; } }

  plan() {
    const shots = super.plan(), ins = this.ins = this.story.lines.filter(l => l.show === 'inside'), n = {}; let turn = 0; const LIST = [['wide', 'crowd', 'us'], ['us', 'star', 'crowd'], ['crowd', 'wide', 'star'], ['star', 'us', 'wide'], ['wide', 'us', 'crowd']];
    for (const s of shots) if (s.line.show === 'inside') { const id = s.line.id; n[id] ??= [turn++, -1]; const i = ++n[id][1], list = s.line.beat === 'climax' ? ['crowd', 'wide', 'us'] : LIST[n[id][0] % LIST.length]; s.view = 'in-' + list[i % list.length]; }
    this.inA = shots.find(s => s.line.show === 'inside').from; this.inB = shots.find(s => s.from > this.inA && s.line.show !== 'inside').from;
    this.steps = []; for (const l of ins) { const last = this.steps.at(-1), step = STEPS.includes(l.step) ? l.step : last?.step || 'wander'; if (l.beat === 'recap') { const seen = this.steps.map(s => s.step), three = [seen[0], seen[seen.length >> 1], seen.at(-1)]; this.story.recap?.forEach(({ word }, i) => this.steps.push({ step: three[i] || seen.at(-1), from: l.words[min(word, l.words.length - 1)].a })); } else if (!last || last.step !== step) this.steps.push({ step, from: last ? l.t0 : this.inA }); } this.steps.forEach((s, i) => { s.to = this.steps[i + 1]?.from ?? this.inB; }); return shots;
  }

  compose(s, t) {
    const G = this.world.g; if (!s.view.startsWith('in-')) { G.visible = false; const o = super.compose(s, t), left = this.inA - t, x = this.story.kind === 'lens-kitchen' ? 60 : 0; if (left > 0 && left < .55) { const k = ease(1 - left / .55), c = o.cam; o.cam = { p: c.p.map((v, i) => lerp(v, [x + LENS[0], LENS[1], LENS[2] + .42][i], k)), look: c.look.map((v, i) => lerp(v, [x + LENS[0], LENS[1], LENS[2]][i], min(1, k * 1.8))), fov: lerp(c.fov, 44, k) }; } return o; }
    G.visible = true; const l = s.line, lt = t - s.from, q = clamp(lt / (s.to - s.from)), since = t - this.inA, view = s.view.slice(3), bob = sin(t * 1.7) * .05, home = [-.12 + sin(t * .9) * .08, 1.3 + bob, 1.05], k = this.loud(l, t - l.t0) || 0, lv = this.level(t), i = max(0, this.steps.findLastIndex(p => p.from <= t)), at = this.steps[i], was = this.steps[i - 1], people = {}, big = l.beat === 'climax', hidden = ['crowd', 'star'].includes(view);
    this.world.set(t, [at.step, t - at.from, at.to - at.from], was && [was.step, t - was.from, was.to - was.from], lv, hidden ? [0, -9, 0] : home, view === 'star' ? 1 + (this.world.two && s.seed % 2 ? 1 : 0) : 0, k);
    const cam = { wide: { p: [.3 - q * .35, 1.9, 5.5 - q * .5], look: [0, 1.7, 0], fov: 43 }, crowd: { p: [.45 - q * .6, 1.85, 3.15 - q * .25], look: [0, MID, -.4], fov: 54 }, us: { p: [home[0] + .16, 1.4, 3.05 - q * .16], look: [home[0], 1.25, 1], fov: 47 }, star: { p: [.22 - q * .3, MID + .1, 2.15 - q * .15], look: [0, MID + .05, .4], fov: 46 } }[view];
    const cs = { p: [X0 + cam.p[0], cam.p[1], cam.p[2]], look: [X0 + cam.look[0], cam.look[1], cam.look[2]], fov: cam.fov * (since < .4 ? 1 + .5 * (1 - ease(since / .4)) : 1) };
    if (!hidden) ['zoya', 'kabir'].forEach((w, j) => { const me = w === l.who, side = j ? 1 : -1, y = home[1] - .43, near = view === 'us', aim = near && me ? [X0 + home[0], y + 1.42, 6] : [X0 + home[0] + side * .3, y + 2.1, near ? 3.2 : -3]; people[w] = { at: [X0 + home[0] + side * .235, home[2] + (j ? .02 : -.04)], y, mini: .53, turn: near ? -side * .28 : -side * .2, face: me ? l.face : l.others || 'shocked', gaze: aim, pose: me ? this.pose(l.act, t, k, lt) : this.listen(l.others || 'shocked', t + j, j), sweat: big ? 1 : 0 }; });
    return { place: 'inside', cam: cs, people, hold: [], k: lv, fix: 0, safe: false, punch: big && t - l.t0 < .3 ? .8 - (t - l.t0) * 2.6 : 0, shake: .08 + (ANGRY.has(at.step) ? .18 : 0) + (big ? .22 : 0), tight: true, tag: hidden ? view : '',
      lights: { hemi: [0xf6f3ff, 0x9a86a8, 1.65], key: [0xfff4e2, 2.7, [X0 + 2.4, 5, 5.5], [X0, 1.6, 0]], rim: [0x8fd0ff, 1.3, [X0 - 3, 3.5, 1], [X0, 1.6, 0]], lamp: [0xffd9a8, 1.6, [X0 + .6, 2.6, 2.6]] } };
  }

  words(g, t, o, line) {
    if (o.place === 'inside') {
      const I = this.story.inside, shot = this.shots.findLast(s => s.from <= t + 1e-6), named = this.shots.filter(s => ['in-crowd', 'in-star'].includes(s.view)).slice(0, 2).includes(shot), c = line?.number; // who lives here is written next to them once or twice, not all the time
      if (o.tag && named && !c) { const put = []; [I.crowd_name, this.world.two ? I.rival_name : ''].forEach((name, i) => { if (!name || o.tag === 'star' && this.world.all[i].position.z < .5) return; const v = this.world.all[i].position.clone(); v.x += X0; v.y += o.tag === 'star' ? .34 : .26; v.project(this.cam); const x = clamp((v.x + 1) / 2 * W, 240, W - 240); let y = clamp((1 - v.y) / 2 * H, 620, 1240); if (put.length && abs(x - put[0]) < 420 && abs(y - put[1]) < 80) y = put[1] + 84; put.push(x, y); this.write(g, [[name, i ? '#ffb3c8' : '#aee6ff']], x, y, o.tag === 'star' ? 68 : 58, { wide: 520, alpha: clamp((t - shot.from) / .2) }); }); }
      if (c) { const k = pop((t - line.t0 - (line.t1 - line.t0) * .3) / .3); if (k > .02) { g.save(); g.translate(W / 2, 470); g.scale(k, k); this.write(g, [[c.big, '#ffd93b']], 0, 0, 150, { edge: .15 }); this.write(g, [[c.label, '#ffffff']], 0, 104, 52); g.restore(); } } // one number, big and alone
    }
    super.words(g, t, o, line);
    for (const [at, before, after] of [[this.inA, .1, VEIL], [this.inB, .12, .18]]) { const d = t - at, v = d < 0 ? 1 + d / before : 1 - d / after; if (v > 0 && v <= 1) { g.fillStyle = `rgba(245,251,255,${v * .92})`; g.fillRect(0, 0, W, H); } } // a flash of the lens hides the jump
  }
}
