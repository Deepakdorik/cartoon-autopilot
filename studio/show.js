// The story itself: who stands where, what the camera sees and what appears on screen at every moment.
// Every frame depends only on its time, so frames can be made in any order.
import * as THREE from 'three';
import { makePerson, CAST, clamp, lerp, ease, pop } from './people.js';
import { makePlaces, makeProps } from './places.js';

export let W = 1080, H = 1920; export const FPS = 30;
export const widescreen = () => { W = 1920; H = 1080; }; // before the show is made: a long episode for the wide screen
const { sin, cos, PI, abs, max, min, floor } = Math;
const V = a => new THREE.Vector3(...a);
const mix = (a, b, k) => a.map((v, i) => lerp(v, b[i], k));

// seconds of silence before each line, where something happens first
const BEFORE = { 1: .5, 4: .08, 7: .3, 8: .3, 9: 1.35, 10: .3, 13: 1.15, 14: .1, 15: 1.5, 17: .45, 18: .35, 19: 1.7, 20: .6, 21: 1.6, 22: .3, 24: .35 };

export function layout(story, heard = () => null) {
  let t = 0;
  for (const l of story.lines) { t += l.gap ?? BEFORE[l.id] ?? .12; l.t0 = t; t += l.len; l.t1 = t; }
  story.end = t + .95;
  for (const l of story.lines) { // word times for the captions: longer words take longer to say
    const words = l.text.split(' '), size = w => w.replace(/[^A-Za-z0-9]/g, '').length + 1.6 + (/\.\.\.$/.test(w) ? 5 : /[!?.,]$/.test(w) ? 2 : 0), all = words.reduce((a, w) => a + size(w), 0), real = heard(l, words, size); let at = l.t0;
    l.words = real ? real.map((r, i) => ({ w: words[i], a: l.t0 + r[0], b: l.t0 + r[1] })) : words.map(w => { const d = (l.t1 - l.t0) * size(w) / all, o = { w, a: at, b: at + d }; at += d; return o; });
    l.chunks = []; let c = [];
    for (const o of l.words) { c.push(o); if (c.length === 3 || /[!?.,]$/.test(o.w) || c.map(x => x.w).join(' ').length > 15) { l.chunks.push(c); c = []; } } if (c.length) l.chunks.push(c);
  }
  return story;
}

const COLORS = { papa: '#ffd54a', pooja: '#ff9a3d', kabir: '#5cc8ff', mummy: '#ff8fc4', aunty: '#c9a4ff', chor: '#ff6b5e' };

export class Show {
  constructor(story, loud) {
    this.story = story; this.loud = loud;
    const r = this.r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setPixelRatio(1); r.setSize(W, H, false);
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.0;
    this.canvas = document.createElement('canvas'); this.canvas.width = W; this.canvas.height = H; this.g = this.canvas.getContext('2d');
    const s = this.scene = new THREE.Scene(); s.background = new THREE.Color(0x0b1130); this.cam = new THREE.PerspectiveCamera(40, W / H, .05, 120);
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 1); s.add(this.hemi);
    const sun = () => { const l = new THREE.DirectionalLight(0xffffff, 1); s.add(l, l.target); return l; };
    this.key = sun(); this.key.castShadow = true; this.key.shadow.mapSize.set(2048, 2048); this.key.shadow.bias = -.0006; this.key.shadow.normalBias = .02; Object.assign(this.key.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: .1, far: 20 });
    this.rim = sun(); this.lamp = new THREE.PointLight(0xffffff, 0, 9, 1.6); s.add(this.lamp);
    this.torch = new THREE.SpotLight(0xfff1cf, 0, 12, .5, .6, 1.2); this.torch.castShadow = true; this.torch.shadow.mapSize.set(1024, 1024); this.torch.shadow.bias = -.002; s.add(this.torch, this.torch.target);
    this.places = makePlaces(s); this.props = makeProps(s); this.people = Object.fromEntries(Object.entries(CAST).map(([n, spec]) => { const p = makePerson(spec); s.add(p.root); return [n, p]; }));
    const cone = new THREE.Mesh(new THREE.ConeGeometry(1, 1, 40, 1, true), new THREE.MeshBasicMaterial({ color: 0xfff0c0, transparent: true, opacity: .07, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })); cone.geometry.translate(0, -.5, 0); s.add(cone); this.cone = cone;
    this.shots = this.plan();
  }

  L(n) { return this.story.lines[n - 1]; }

  talk(who, t) { // how wide the mouth is open: taken from the real recording
    const l = this.story.lines.find(x => x.who === who && t >= x.t0 && t < x.t1 + .05); if (!l) return [0, 0];
    const v = this.loud(l, t - l.t0), q = floor(t * 7.5 + l.id); return [clamp(v * (.82 + .3 * sin(q * 2.7))), clamp(sin(q * 4.1) * .9)];
  }

  lights({ hemi, key, rim, lamp, torch }) {
    this.hemi.color.set(hemi[0]); this.hemi.groundColor.set(hemi[1]); this.hemi.intensity = hemi[2];
    this.key.color.set(key[0]); this.key.intensity = key[1]; this.key.position.set(...key[2]); this.key.target.position.set(...key[3]);
    this.rim.color.set(rim[0]); this.rim.intensity = rim[1]; this.rim.position.set(...rim[2]); this.rim.target.position.set(...rim[3]);
    this.lamp.intensity = lamp ? lamp[1] : 0; if (lamp) { this.lamp.color.set(lamp[0]); this.lamp.position.set(...lamp[2]); }
    this.torch.intensity = torch ? torch[0] * .3 : 0; this.cone.visible = false;
    if (torch) { this.torch.position.set(...torch[1]); this.torch.target.position.set(...torch[2]); this.torch.angle = torch[3] || .5; if (torch[4]) { const a = V(torch[1]), d = V(torch[2]).sub(a), n = min(d.length(), 3.2), q = Math.tan(torch[3] || .5) * n * .8; this.cone.visible = true; this.cone.position.copy(a); this.cone.scale.set(q, n, q); this.cone.quaternion.setFromUnitVectors(V([0, -1, 0]), d.normalize()); } }
  }

  plan() {
    const L = n => this.L(n), T = n => L(n).t0, E = n => L(n).t1, at = (n, k) => lerp(T(n), E(n), k);
    const hallOn = (k = 1) => ({ hemi: [0xfff6e6, 0xc09a78, 2.7 * k], key: [0xfff0d6, 3.7 * k, [2.2, 4.2, 4.4], [0, .8, -1]], rim: [0xffe2b0, .9 * k, [-3, 3, -1], [0, 1, 0]] });
    const dark = (torch, lamp = [0xffc48a, 1.6, [.6, 2.0, 1.6]]) => ({ hemi: [0x7f97ee, 0x2c2650, .95], key: [0x9db8ff, 1.7, [-4.6, 3.4, 2.6], [.2, .7, -1]], rim: [0x6f8cff, 1.6, [3.2, 3, -2.4], [0, 1, 0]], lamp, torch });
    const corridor = (k = 1) => ({ hemi: [0xffeccb, 0x5b5f6e, .75 * k], key: [0xffe0a8, 1.9 * k, [21.6, 3.4, 2.4], [20, .8, -1.5]], rim: [0x9fc3ff, .8, [17, 3, 0], [20, 1, -1]], lamp: [0xffd998, 3 * k, [20.2, 2.6, -.2]] });
    const night = (k = 1) => ({ hemi: [0x8398ee, 0x40386e, 1.0 * k], key: [0xb9ccff, 1.7, [-54, 14, 12], [-60, 6, -1]], rim: [0xffc877, .8, [-66, 6, 3], [-60, 6, -1]] });
    const lens = (p, look, fov = 38, more = {}) => ({ p, look, fov, ...more });
    const go = (a, b, k) => ({ p: mix(a.p, b.p, k), look: mix(a.look, b.look, k), fov: lerp(a.fov, b.fov, k) });
    // --- acting ---
    const say = (t, k, more = {}) => ({ r: [-.4 + sin(t * 5) * .03, .98 + k * .16 + sin(t * 7) * .03, .3], rPalm: [.2, .5, 1], l: [.33, .7, .14], lean: .03 + k * .04, ...more });
    const both = (t, k, more = {}) => ({ r: [-.42, 1.0 + k * .16 + sin(t * 8) * .03, .28], l: [.42, 1.0 + k * .16 + cos(t * 8) * .03, .28], rPalm: [.1, .8, .8], lPalm: [-.1, .8, .8], ...more });
    const fear = (t, more = {}) => ({ r: [-.1 + sin(t * 33) * .008, 1.02, .28], l: [.1 + sin(t * 31) * .008, 1.0, .29], rPalm: [.7, 0, .4], lPalm: [-.7, 0, .4], crouch: .05 + sin(t * 30) * .003, sway: sin(t * 34) * .006, knees: -.1, ...more });
    const run = (t, f = 9, s = .3, more = {}) => { const a = t * f, w = k => [k * .12, max(0, sin(a + (k > 0 ? 0 : PI))) * .17, cos(a + (k > 0 ? 0 : PI)) * s]; return { lf: w(1), rf: w(-1), l: [.33, .86 - cos(a) * .1, -cos(a) * s], r: [-.33, .86 + cos(a) * .1, cos(a) * s], lean: .16, lift: abs(sin(a)) * .05, bend: sin(a) * .05, lGrip: .9, rGrip: .9, ...more }; };
    const sit = (more = {}) => ({ crouch: .2, back: -.12, lf: [.14, 0, .3], rf: [-.14, 0, .3], ...more });
    const HANDLE = [.6, 1.03, -1.82], S = [], shot = (from, draw, more = {}) => S.push({ from, draw, ...more, whipped: /whip: -?1/.test(draw.toString()) });
    const cushion = { at: [-1.75, -1.1], turn: .35 };

    // 1 - the light goes out while the family is busy; Papa heads straight for the door
    shot(0, (t, lt) => { const off = lt > .32, k = ease((lt - .5) / 1.2); return { ...(off ? dark([26, [-.55, 1.3, .9], [.2, 1.1, -1.4], .42]) : hallOn()), tube: off ? (lt < .5 && floor(lt * 30) % 2 ? .6 : 0) : 1.4,
      cam: go(lens([.1, 1.42, 3.1], [-.15, 1.02, -1.0], 47), lens([.35, 1.5, 2.0], [.05, 1.2, -1.0], 42), k), punch: off ? max(0, 1 - (lt - .32) * 5) : 0,
      papa: { at: [lerp(-.25, .1, k), lerp(-.35, -.6, k)], turn: lerp(.1, .5, k), face: off ? 'angry' : 'happy', gaze: off && lt < 1.3 ? [0, 2.4, 1] : [1.2, 1.4, .6], pose: off ? both(t, .7) : say(t, 0) },
      kabir: { at: [-1.2, -.95], turn: .2, face: off ? 'shocked' : 'laugh', gaze: [0, 1.6, 1.4], y: .18, pose: sit(off ? { l: [.3, 1.1, .2], r: [-.3, 1.1, .2] } : { r: [-.1, .9, .3] }) },
      mummy: { at: [1.35, -.95], turn: -.45, face: off ? 'worried' : 'happy', gaze: [-.2, 1.7, .5], pose: off ? fear(t) : say(t, 0) } }; });
    shot(at(1, .5), (t, lt, d) => { const k = ease(lt / (d * .8)); return { ...dark([20, [-.8, 1.6, 1.4], [.5, 1.1, -1.7], .45]), cam: go(lens([1.75, 1.45, .75], [.25, 1.2, -1.4], 46), lens([1.45, 1.38, .2], [.38, 1.18, -1.6], 40), k),
      papa: { at: [lerp(-.42, .1, k), lerp(-1.02, -1.42, k)], turn: 1.25, face: 'angry', gaze: [.7, 1.35, -1.7], pose: k < .96 ? run(t, 8, .2, { lean: .06, l: [.3, lerp(.8, 1.02, k), lerp(.2, .42, k)] }) : { lW: HANDLE, lGrip: .8, lean: .05 } } }; });
    // 2 - Pooja stops him
    shot(T(2) - .06, (t, lt) => { const k = pop(lt / .3); return { ...dark([24, [.2, 1.5, 1.5], [.2, 1.2, -1], .5]), whip: 1, cam: lens([.1, 1.42, .95 - k * .12], [.1, 1.32, -1], 36), pooja: { at: [.1, lerp(-1.7, -.75, k)], face: 'shocked', gaze: [.1, 1.45, 1], pose: { r: [-.42, 1.35, .42], l: [.4, 1.28, .42], rAim: [0, 1, .3], lAim: [0, 1, .3], rGrip: 0, lGrip: 0, lean: .12 } } }; });
    shot(at(2, .5), (t, lt) => { const k = pop(lt / .16), j = sin(t * 45) * .006 * max(0, 1 - lt * 1.6); return { ...dark([14, [-.2, 1.9, .3], HANDLE, .42], [0xffc48a, 1.2, [.9, 1.7, -.7]]), shake: max(0, .5 - lt), cam: lens([.95, 1.42, -.72], [.55, 1.05, -1.8], 38),
      papa: { at: [.05, -1.38], turn: 1.2, face: 'shocked', gaze: [1, 1.4, -1.2], pose: { lW: [HANDLE[0] + j, HANDLE[1] + j, HANDLE[2]], lGrip: .85 } }, pooja: { at: [1.3, -1.12], turn: -1.35, face: 'angry', gaze: [.1, 1.5, -1.3], pose: { rW: mix([1.0, 1.3, -1.2], [HANDLE[0] + .07 + j, HANDLE[1] + .1 + j, HANDLE[2] + .06], k), rGrip: .75, rPalm: [0, -1, 0] } } }; });
    // 3 - Papa jokes about a ghost
    shot(T(3) - .05, (t, lt, d, k) => ({ ...dark([22, [1.3, 1.2, .6], [.2, 1.4, -1.2], .45]), cam: lens([.62, 1.5, .2 - lt * .05], [.16, 1.42, -1.2], 38), papa: { at: [.12, -1.25], turn: .55, face: 'smug', gaze: [.9, 1.5, -.2], pose: both(t, k, { tilt: .12, r: [-.42, 1.25, .24], l: [.44, 1.25, .24] }) } }));
    // 4 - look outside: everyone has light, only our flat is dark
    shot(T(4) - .05, (t, lt, d, k) => ({ ...dark([24, [.5, 1.5, 1.2], [-1.4, 1.3, -.2], .5]), cam: lens([.25, 1.5, 1.45], [-1.3, 1.35, -.15], 44), pooja: { at: [-1.15, .2], turn: -.35, face: 'firm', gaze: lt < .5 ? [.4, 1.5, 1.2] : [-3, 1.7, .1], pose: { rW: [-2.1, 1.62, .15], rPoint: true, l: [.34, .72, .1], lean: .05 } }, papa: { at: [-.35, -.75], turn: .1, face: 'worried', gaze: [-3, 1.6, 0] } }));
    shot(at(4, .34), (t, lt, d) => { const k = ease((lt - d * .3) / (d * .5)); return { ...night(), home: 0, cam: go(lens([-60.6, 7.4, 21], [-60, 8.4, 0], 47), lens([-60.9, 7.7, 7.2], [-61.15, 7.75, -1], 36), k), ring: k > .85 ? pop((k - .85) / .15) : 0 }; });
    // 5, 6 - Mummy blames the bill
    shot(T(5) - .05, (t, lt, d, k) => ({ ...dark([22, [.3, 1.3, 1.5], [.1, 1.3, -.6], .5]), whip: -1, cam: lens([-.12, 1.45, .78], [.02, 1.36, -.7], 37), mummy: { at: [.02, -.62], turn: -.12, face: 'smug', gaze: [.9, 1.55, .4], pose: say(t, k, { r: [-.36, 1.18, .34], rPoint: true, rAim: [1, .5, .3], l: [.3, .78, 0], tilt: -.1 }) }, kabir: { at: [-.72, -1.3], turn: .3, face: 'worried', gaze: [.6, 1.5, .2], pose: fear(t) } }));
    shot(T(6) - .05, (t, lt, d, k) => ({ ...dark([22, [.5, 1.2, 1.3], [.1, 1.4, -.8], .5]), cam: lens([.2, 1.34, .7], [.12, 1.4, -1], 40), papa: { at: [.1, -.85], turn: .12, face: 'shocked', sweat: 1, gaze: [-.9, 1.5, .3], pose: both(t, k, { r: [-.16, 1.02, .3], rPalm: [.6, 0, -.4], bend: sin(t * 6) * .04 }) } }));
    // 7 - the switch is outside; somebody did this on purpose
    shot(T(7) - .28, (t, lt, d) => ({ ...dark([20, [-.5, .9, 1.3], [.1, 1.4, -.8], .45], [0xff9d6a, 1.4, [-.5, 1.1, .6]]), cam: lens([.1, 1.44, lerp(1.1, .55, ease(lt / d))], [.08, 1.4, -.8], 35), pooja: { at: [.08, -.7], turn: .1, face: 'worried', gaze: [.8, 1.4, -.4], pose: { r: [-.1, 1.14, .3], rAim: [.2, 1, 0], rPoint: true, l: [.22, .95, .2], tilt: .05 } } }));
    shot(at(7, .3), (t, lt, d) => ({ ...corridor(.75), cam: go(lens([20.55, 1.5, .1], [20.7, 1.46, -2], 38), lens([20.86, 1.5, -.85], [20.98, 1.47, -2], 36), ease(lt / d)), lever: 1 }));
    shot(at(7, .62), (t, lt, d) => ({ ...dark([18, [.6, .8, .9], [.1, 1.4, -.9], .45], [0xff6a4a, 2.2, [.3, .95, .1]]), punch: max(0, .5 - lt * 2.5), cam: lens([.1, 1.42, lerp(.32, .2, lt / d)], [.1, 1.42, -.9], 34), pooja: { at: [.1, -.7], face: 'scared', gaze: [.1, 1.45, 1], pose: { l: [.2, .95, .25], r: [-.2, .95, .25] } } }));
    // 8 - Kabir hides behind a cushion
    shot(T(8) - .28, (t, lt) => ({ ...dark([20, [-.4, 1.1, .8], [-1.7, 1.0, -1.1], .4]), whip: 1, cam: lens([-1.2, 1.18, .15], [-1.72, 1.06, -1.1], 38), kabir: { ...cushion, y: .12, face: 'scared', sweat: 1, gaze: [-.6, 1.4, .4], pose: sit(fear(t, { crouch: .17 + max(0, .2 - lt) * .5, back: -.1, lf: [.14, 0, .3], rf: [-.14, 0, .3] })) } }));
    // 9 - tiptoe to the peephole ... two men are waiting
    shot(T(9) - 1.33, (t, lt) => { const k = ease(lt / 1.0); return { ...dark([16, [-.9, 1.6, .9], [.9, 1.3, -1.9], .42, 1], lt > .55 ? [0xffd2a0, 3.2, [1.75, 1.75, -.9]] : undefined), cam: go(lens([-.55, 1.5, .75], [.6, 1.25, -1.6], 42), lens([1.95, 1.44, -1.05], [.86, 1.33, -1.66], 46), clamp((lt - .55) / .01)), pooja: { at: [lerp(-.1, .72, k), lerp(-.7, -1.5, k)], turn: 2.5, face: 'worried', gaze: [.95, 1.5, -2], pose: k < .97 ? run(t, 6, .16, { lean: .1, r: [-.24, 1.0, .2], l: [.24, 1.0, .2], lift: .02 }) : { rW: [1.12, 1.4, -1.9], lW: [.75, 1.3, -1.9], rGrip: .05, lGrip: .05, lean: .16 } }, papa: { at: [-.75, -1.1], turn: 1.5, face: 'worried', gaze: [.8, 1.4, -1.8], pose: fear(t) } }; });
    const crooks = (t, more = {}) => ({ tall: { at: [19.42, -.3], turn: 2.75, face: 'sly', gaze: [20, 1.45, -2], pose: { crouch: .12, lean: .12, r: [-.3, 1.12, .3], rGrip: .9, l: [.12, 1.0, .32], lPoint: true, lAim: [0, 1, .2], sway: sin(t * 3) * .01 } }, short: { at: [20.55, -.25], turn: -2.75, face: 'sly', gaze: [20, 1.4, -2], pose: { crouch: .06, lean: .12, r: [-.1, .98, .3], rPoint: true, rAim: [.2, 1, 0], l: [.2, .8, .25] } }, hold: [['rod', 'tall', 1, [-.35, 1, 0]]], ...more });
    shot(at(9, .0) + .55, (t, lt) => ({ ...corridor(.9), lamp: [0xffe0b0, 5, [20, 2.0, -1.7]], cam: lens([20.0, 1.5, -1.9], [19.98, 1.18, 0], 84, { tight: 1 }), peep: pop(lt / .25), ...crooks(t) }));
    shot(at(9, .56), (t, lt, d) => ({ ...dark([18, [.3, .9, .5], [.6, 1.4, -1.4], .45], [0xff8a5a, 1.7, [.7, 1.1, -.4]]), cam: lens([.62, 1.45, lerp(.05, -.12, lt / d)], [.62, 1.42, -1.5], 36), pooja: { at: [.62, -1.38], turn: 0, face: 'scared', gaze: [.5, 1.45, .6], pose: { r: [-.03, 1.22, .3], rAim: [.1, 1, .1], rPoint: true, l: [.3, .95, .2], lean: .1 } }, mummy: { at: [-.35, -1.55], turn: .5, face: 'scared', gaze: [.6, 1.5, -.9], pose: fear(t) } }));
    // 10, 11 - Papa's "bat"
    shot(T(10) - .25, (t, lt, d, k) => { const u = pop(lt / .45); return { ...dark([26, [.7, .5, 1.2], [.1, 1.5, -.9], .5]), whip: -1, cam: lens([.35, .72, 1.05], [.05, 1.42, -.9], 48), papa: { at: [.05, -.85], turn: .1, face: 'angry', gaze: [.6, 1.6, .8], pose: { r: mix([-.35, .8, .2], [-.4, 1.52 + sin(t * 9) * .03, .12], u), rGrip: .9, l: [.36, .72, .05], lean: -.06, crouch: .02, knees: .5 } }, hold: [['racket', 'papa', 1, [sin(t * 9) * .15 - .1, 1, .1]]] }; });
    shot(T(11) - .05, (t, lt, d, k) => { const zap = lt > d * .62; return { ...dark([24, [.1, 1.3, 1.6], [.1, 1.4, -.7], .55], zap && floor(t * 22) % 2 ? [0x7fd8ff, 2.4, [.3, 1.6, .3]] : undefined), cam: lens([.1, 1.42, 1.22], [.08, 1.36, -.7], 42), shake: zap ? .5 : 0, papa: { at: [.45, -.75], turn: -.35, face: zap ? 'shocked' : 'worried', gaze: zap ? [.4, 1.8, .4] : [-.4, 1.5, .1], pose: { r: [-.4, 1.02, .36], rGrip: .9, l: [.36, .8, .1], sway: zap ? sin(t * 60) * .02 : 0 } }, mummy: { at: [-.52, -.78], turn: .5, face: 'angry', gaze: [.4, 1.6, -.3], pose: say(t, k, { l: [.3, 1.25, .38], lPoint: true, lAim: [.8, .4, .3] }) }, hold: [['racket', 'papa', 1, [-.05, 1, .15]]], zap: zap ? [.02, 1.36, -.36] : 0 }; });
    // 12 - Pooja blocks the door
    shot(T(12) - .05, (t, lt, d, k) => ({ ...dark([24, [.1, 1.4, 1.2], [.9, 1.3, -1.8], .45]), cam: lens([.62, 1.46, lerp(.5, .1, lt / d)], [.9, 1.32, -1.8], 38), pooja: { at: [.95, -1.55], turn: -.12, face: 'firm', gaze: [.2, 1.6, .4], pose: { lW: [1.42, 1.25, -1.82], rW: lt < d * .6 ? [.48, 1.25, -1.82] : undefined, r: [-.34, 1.24, .4], rPoint: true, rAim: [.1, .3, 1], lGrip: .05, rGrip: .05, lean: .05 + k * .05 } } }));
    // 13 - the handle moves
    shot(E(12) + .1, (t, lt) => ({ ...corridor(.7), lamp: [0xffe0b0, 4, [20.3, 2.1, -1.2]], cam: lens([20.5, 1.32, -.95], [19.38, 1.12, -1.74], 47), ...crooks(t, { short: { at: [18.72, -.85], turn: 1.7, face: 'worried', gaze: [20.4, 1.3, -.9], pose: fear(t) }, tall: { at: [19.12, -1.4], turn: 1.95, face: 'sly', gaze: [19.75, 1.0, -1.75], pose: { crouch: .12, lean: .14, lW: [19.66, 1.05 - sin(t * 16) * .03, -1.84], lGrip: .8, r: [-.25, .95, .2] } }, hold: [], turnOut: sin(t * 16) * .35 }) }));
    shot(T(13) - .1, (t, lt, d) => ({ ...dark([18, [-.3, 1.3, 1], [-.2, 1.1, -.9], .5]), cam: lens([.3, 1.2, .35], [-.2, 1.12, -.9], 38), whip: 1, kabir: { at: [-.2, -.85], turn: .15, face: 'scared', sweat: 1, gaze: [.75, 1.2, -.1], pose: { l: [.3, 1.05, .4], lPoint: true, lAim: [.5, .1, 1], r: [-.1, 1.0, .25], sway: sin(t * 34) * .008 } }, handleIn: 0 }));
    shot(at(13, .5), (t, lt) => ({ ...dark([12, [.1, 1.6, -.3], HANDLE, .35], [0xff5a3a, 1.6, [.9, 1.3, -1.2]]), cam: lens([.72, 1.18, lerp(-1.02, -1.16, lt)], [.63, 1.04, -1.9], 40), handleIn: sin(t * 18) * .55, shake: .25 }));
    // 14 - lock it and block it
    shot(T(14) - .04, (t, lt) => ({ ...dark([14, [.2, 1.9, -.2], [.6, 1.3, -1.9], .4], [0xffb27a, 1.5, [.9, 1.7, -.9]]), cam: lens([.88, 1.52, -1.0], [.6, 1.34, -1.9], 42), bolt: ease((lt - .15) / .12), punch: lt > .25 ? max(0, .4 - (lt - .25) * 3) : 0, pooja: { at: [1.18, -1.42], turn: -2.1, face: 'firm', gaze: [.6, 1.35, -1.9], pose: { rW: [lerp(.72, .6, ease((lt - .15) / .12)), 1.38, -1.8], rGrip: .7, l: [.3, .8, .1] } } }));
    shot(at(14, .5), (t, lt, d) => { const k = clamp(lt / d), x = lerp(-1.1, .55, 1 - (1 - k) ** 2); return { ...dark([24, [.2, 1.7, 2.1], [.2, .8, -1.2], .6]), cam: go(lens([-.5, 1.4, 2.6], [-1.15, .95, -1.2], 54), lens([-.1, 1.3, 2.4], [-.15, .92, -1.3], 52), ease(k)), sofa: [x, -1.38], shake: k < .85 ? .12 : max(0, 1.2 - (k - .85) * 9), bolt: 1, papa: { at: [x - 1.35, -1.2], turn: 1.45, face: 'angry', sweat: 1, gaze: [1.5, 1.2, -1.4], pose: run(t, 11, .2, { lean: .42, r: [-.2, .82, .5], l: [.2, .82, .5], rGrip: .1, lGrip: .1, lift: 0 }) }, kabir: { at: [x - 1.1, -.72], turn: 1.35, face: 'shocked', gaze: [1.5, 1.0, -1.2], pose: run(t + .2, 12, .24, { lean: .5, r: [-.2, .72, .46], l: [.2, .72, .46], rGrip: .1, lGrip: .1, lift: 0 }) } }; });
    // 15 - Pooja calls 112
    shot(T(15) - .35, (t, lt, d, k) => ({ ...dark([18, [-.6, 1.1, .8], [-.1, 1.4, -.8], .42], [0xa9cfff, 1.7, [-.55, 1.35, -.2]]), cam: lens([-.12 - lt * .03, 1.44, .62], [.03, 1.38, -.8], 43), pooja: { at: [0, -.72], turn: .2, face: 'worried', gaze: [.9, 1.45, .1], pose: { r: [-.31, 1.36, .1], rAim: [.25, 1, .1], rPalm: [1, 0, 0], rGrip: .55, l: [.24, 1.0 + k * .08, .3], lean: .05 } }, hold: [['phone', 'pooja', 1, [.12, 1, .1], [1, 0, .2]]], mummy: { at: [.78, -1.35], turn: -.3, face: 'scared', gaze: [0, 1.4, -.6], pose: fear(t) } }));
    // 16 - Mummy has a better weapon: Secretary Aunty
    shot(T(16) - .05, (t, lt, d, k) => ({ ...dark([22, [.3, 1.2, 1.4], [0, 1.3, -.7], .5]), whip: -1, cam: lens([-.1, 1.42, .82], [.0, 1.34, -.7], 39), mummy: { at: [0, -.62], turn: .06, face: lt > d * .45 ? 'happy' : 'firm', gaze: [.4, 1.5, .8], pose: both(t, k, { r: [-.3, 1.26, .22], rGrip: .6, rAim: [.1, 1, .1], l: [.4, 1.1 + k * .15, .3] }) }, hold: [['phone2', 'mummy', 1, [.05, 1, .1]]] }));
    // 17 - AUNTY
    const by = 1.04 + 3 * 2.9;
    shot(T(17) - .42, (t, lt, d, k) => { const loud = clamp(lt / .5); return { ...night(1.1), home: 0, wave: clamp((lt - .6) / 1.2), cam: go(lens([-57.8, by + .75, 3.0], [-58.8, by + 1.15, -.5], 46), lens([-58.1, by + 1.0, 1.75], [-58.55, by + 1.32, -.5], 44), ease(lt / .5)), lamp: [0xffd08a, 4, [-58.1, by + 1.9, 1]], shake: k * .8, shout: k, aunty: { at: [-58.85, -.62], y: by, turn: .85, face: 'angry', gaze: [-57.2, by + 1.2, .9], pose: { r: [-.08, 1.24, .42], rGrip: .8, l: [.4, 1.35 + k * .1, .12], lGrip: .95, lean: .1 + k * .08, lift: k * .04 } }, hold: [['mega', 'aunty', 1, null, [1, .12, .75]]] }; });
    const crowd = (t) => { const wins = [[1, 'zoya', 'belan', -.25], [2, 'guard', 'bat', .15], [0, 'diya', 'broom', .3]]; const o = { hold: [] }; wins.forEach(([q, n, prop, tr], i) => { const x = -63.45 + q * 2.3; o[n] = { at: [x + .15, -.45], y: 1.04 + 2.9 * (i === 1 ? 1 : i === 0 ? 3 : 2), turn: tr, face: i === 2 ? 'shocked' : 'angry', gaze: [-60, 6, 6], pose: { r: [-.38, 1.42 + abs(sin(t * 7 + i)) * .12, .1], rGrip: .9, l: [.3, 1.0, .3], lift: abs(sin(t * 7 + i)) * .05 } }; o.hold.push([prop, n, 1, [sin(t * 7 + i) * .3, 1, 0]]); }); return o; };
    shot(at(17, .48), (t, lt, d) => ({ ...night(1.2), home: 0, wave: 1, cam: go(lens([-60.6, 5.4, 13.5], [-60.7, 6.9, 0], 48), lens([-61.0, 7.0, 9.8], [-61.0, 7.95, 0], 50), ease(lt / d)), shake: .25, ...crowd(t) }));
    // 18 - the thieves run for the lift
    shot(T(18) - .3, (t, lt, d) => { const k = clamp(lt / d); return { ...corridor(1), whip: 1, cam: go(lens([19.6, 1.25, 1.35], [19.9, 1.15, -1.1], 52), lens([18.6, 1.3, 1.5], [18.3, 1.1, -1.4], 60), ease(k)), shake: .3, lift: ease((k - .25) / .3), tall: { at: [lerp(20.6, 18.0, k), lerp(-.7, -1.25, k)], turn: -1.35, face: 'scared', sweat: 1, gaze: [17.4, 1.4, 1.4], pose: run(t, 15, .36, { lean: .26, r: [-.35, 1.4, .1], l: [.35, 1.4, .1] }) }, short: { at: [lerp(21.7, 18.7, k), lerp(-.35, -.75, k)], turn: -1.35, face: 'shocked', sweat: 1, gaze: [18.2, 1.3, 1.6], pose: run(t, 18, .3, { lean: .22 }) } }; });
    shot(E(18) + .02, (t, lt) => { const k = clamp(lt / .7); return { ...corridor(1), lamp: [0xe8f4ff, 5, [17.72, 2.05, -1.55]], cam: lens([17.75, 1.35, .95], [17.72, 1.12, -2.2], 44), lift: 1 - ease((lt - .45) / .5), shake: lt > .95 ? .4 : 0, tall: { at: [17.45, lerp(-1.6, -2.75, k)], turn: lerp(PI, 0, ease((lt - .3) / .3)), face: 'smug', gaze: [17.7, 1.4, 1], pose: { l: [.3, .8, .1], sway: sin(t * 20) * .01 } }, short: { at: [18.05, lerp(-1.3, -2.65, k)], turn: lerp(PI, 0, ease((lt - .35) / .3)), face: 'happy', gaze: [17.7, 1.3, 1], pose: { r: [-.3, 1.3 + sin(t * 14) * .05, .2], rGrip: 0 } } }; });
    // 19 - Aunty owns the lift switch
    shot(T(19) - .5, (t, lt, d, k) => { const pull = ease((t - E(19) - .1) / .2); return { ...corridor(1.05), whip: -1, cam: go(lens([19.35, 1.42, .6], [19.3, 1.28, -1.6], 45), lens([19.28, 1.42, .3], [19.27, 1.33, -1.7], 42), ease(lt / d)), pull, punch: pull > .9 ? max(0, .45 - (t - E(19) - .3) * 2) : 0, aunty: { at: [19.55, -1.35], turn: -.25, face: 'smug', gaze: [19.3, 1.45, .8], pose: { rW: [19.02, lerp(1.63, 1.27, pull), -1.8], rGrip: .85, l: [.4, .74, .05], lean: .03, tilt: -.06 } }, zoya: { at: [20.35, -1.75], turn: -.4, face: 'happy', gaze: [19.4, 1.5, -1.2], pose: { r: [-.35, 1.3, .15], rGrip: .9 } }, hold: [['belan', 'zoya', 1, [.2, 1, 0]]] }; });
    // 20 - and now their light is gone
    shot(T(20) - .22, (t, lt, d) => { const off = lt > .16; return { hemi: [0x93a8ff, 0x20243a, off ? .16 : 1.3], key: [0xffffff, off ? .05 : 1.6, [41, 3, 3], [40, 1, 0]], rim: [0x6f8cff, off ? .35 : .6, [38, 2, 1], [40, 1, 0]], cabin: off ? 0 : 1.6, eyes: off ? .85 : 0, cam: lens([40.03, 1.3, lerp(3.0, 2.5, ease(lt / d))], [40.03, 1.2, -.3], 48), punch: off ? max(0, .5 - (lt - .16) * 4) : 0, tall: { at: [39.62, -.2], turn: .2, face: off ? 'scared' : 'smug', gaze: off ? [40.1 + sin(t * 3) * .4, 1.4, 2.4] : [40.4, 1.2, .5], pose: fear(t) }, short: { at: [40.45, -.1], turn: -.2, face: off ? 'scared' : 'smug', gaze: off ? [39.9 - sin(t * 3) * .4, 1.5, 2.4] : [39.6, 1.5, .5], pose: fear(t) } }; });
    // 21 - light is back; Papa understands
    shot(E(20) + .75, (t, lt, d, k) => { const on = lt > .3; return { ...(on ? hallOn() : dark(undefined)), tube: on ? 1.4 : 0, home: 1, bolt: 1, sofa: [.55, -1.38], cam: go(lens([.3, 1.45, 2.5], [-.05, 1.05, -.9], 46), lens([.1, 1.45, 1.55], [-.05, 1.25, -.9], 40), ease((lt - .2) / 1.3)), papa: { at: [-.08, -.45], turn: .08, face: on ? 'shocked' : 'scared', sweat: 1, gaze: [.1, 1.5, 1.5], pose: k > .02 ? { r: [-.12, 1.1 + k * .03, .3], rPalm: [.5, 0, -.6], l: [.42, 1.0 + k * .15, .28], lPalm: [0, .8, .8], lean: .05 } : fear(t) }, mummy: { at: [-.85, -.8], turn: .4, face: 'smug', gaze: [0, 1.5, -.3], pose: { l: [.33, .74, .03], r: [-.33, .74, .03] } }, kabir: { at: [.75, -.6], turn: -.35, face: 'happy', gaze: [0, 1.5, -.2], pose: { l: [.35, 1.45 + sin(t * 9) * .05, .1], r: [-.35, 1.45 + cos(t * 9) * .05, .1], lift: abs(sin(t * 6)) * .06 } } }; });
    // 22 - what to remember
    const fam = (t, k) => ({ papa: { at: [-.72, -1.2], turn: .3, face: 'happy', gaze: [.1, 1.5, .2], pose: { l: [.12, .92, .33], r: [-.12, .92, .33], nod: sin(t * 5) * .05 } }, mummy: { at: [.72, -1.2], turn: -.3, face: 'happy', gaze: [0, 1.5, .2], pose: { l: [.1, .92, .3], r: [-.1, .92, .3], nod: sin(t * 4 + 1) * .05 } } });
    shot(T(22) - .1, (t, lt, d, k) => ({ ...hallOn(), tube: 1.4, home: 1, whip: 1, cam: go(lens([0, 1.46, 1.95], [0, 1.06, -.8], 42), lens([0, 1.44, 1.6], [0, 1.03, -.8], 42), ease(lt / d)), ...fam(t, k), pooja: { at: [0, -.5], face: lt > 1.2 ? 'firm' : 'happy', gaze: [0, 1.46, 2], pose: { r: [-.26, 1.24 + k * .06 + sin(t * 6) * .02, .36], rPoint: true, rAim: [.1, 1, .25], l: [.36, .85 + k * .14, .24], lPalm: [-.1, .8, .7], lean: .03, tilt: sin(t * 1.8) * .05 } } }));
    // 23 - the question
    shot(T(23) - .06, (t, lt, d, k) => ({ ...hallOn(), tube: 1.4, home: 1, cam: lens([.05, 1.46, lerp(1.0, .82, lt / d)], [.02, 1.3, -.7], 41), ...fam(t, k), pooja: { at: [0, -.5], face: 'happy', gaze: [.05, 1.46, 1.6], pose: lt < d * .45 ? { r: [-.2, 1.14, .5], rPoint: true, rAim: [.1, .15, 1], l: [.35, .75, .1], tilt: .1, lean: .08 } : both(t, k, { r: [-.46, 1.2, .28], l: [.46, 1.2, .28], tilt: sin(t * 3) * .1 }) } }));
    // 24 - Kabir's answer, then it all starts again
    shot(T(24) - .32, (t, lt, d, k) => { const o = pop((lt - .1) / .4), off = t > this.story.end - .5; return { ...(off ? dark(undefined) : hallOn(.95)), tube: off ? 0 : 1.4, home: 1, whip: -1, punch: off ? max(0, 1 - (t - this.story.end + .5) * 5) : 0, fridge: o, cam: lens([2.2, 1.28, 1.35], [2.46, 1.02, -1.6], 38), lamp: [0xcfeaff, 3 * o, [2.5, 1.5, -.75]], kabir: { at: [2.5, -1.5], turn: -.12, y: .06, face: off ? 'shocked' : k > .02 ? 'happy' : 'scared', gaze: [2.2, 1.3, 1.4], pose: { crouch: .08, l: [.2, 1.02, .24], r: [-.2, 1.02, .24], lPalm: [-.7, 0, .5], rPalm: [.7, 0, .5], sway: sin(t * 40) * .009 } } }; });
    S.sort((a, b) => a.from - b.from); S.forEach((s, i) => { s.to = i + 1 < S.length ? S[i + 1].from : this.story.end; }); return S;
  }

  draw(t) {
    const s = this.shots.findLast(x => x.from <= t + 1e-6) || this.shots[0], lt = t - s.from, d = s.to - s.from, line = this.story.lines.find(l => t >= l.t0 && t < l.t1), loud = line ? this.loud(line, t - line.t0) : 0, o = s.draw(t, lt, d, loud), P = this.places;
    this.lights(o);
    P.hall.visible = o.cam.p[0] < 10 && o.cam.p[0] > -20; P.corridor.visible = o.cam.p[0] > 10 && o.cam.p[0] < 30; P.lift.visible = o.cam.p[0] > 30; P.building.visible = o.cam.p[0] < -20;
    P.tube.material.emissiveIntensity = o.tube || 0; P.cabin.material.emissiveIntensity = o.cabin ?? 1.6; P.lamp.material.emissiveIntensity = 1 + 2 * (floor(t * 4) % 2);
    P.sofa.position.set(o.sofa ? o.sofa[0] : -1.35, 0, o.sofa ? o.sofa[1] : -1.4); P.fridgeDoor.rotation.y = (o.fridge || 0) * 1.75; P.fridgeLight.material.emissiveIntensity = (o.fridge || 0) * 1.6;
    P.door.handle.rotation.z = -(o.handleIn || 0); P.outDoor.handle.rotation.z = o.turnOut || 0; P.door.bolt.position.x = -.86 - .07 * (o.bolt || 0); P.lever.rotation.x = 2.6; P.liftLever.rotation.x = lerp(.1, 2.4, o.pull || 0);
    P.liftL.position.x = -.41 - .78 * (o.lift || 0); P.liftR.position.x = .41 + .78 * (o.lift || 0); P.liftSign.material.emissiveIntensity = o.pull > .5 ? 0 : .8;
    P.windows.forEach(w => { const ours = w.r === 2 && w.q === 1, on = ours ? o.home : 1; w.m.emissiveIntensity = on ? .95 : 0; w.m.color.set(on ? 0xffc961 : 0x171d3a); });
    for (const [n, p] of Object.entries(this.people)) { const q = o[n]; if (!q) { p.hide(); continue; } const voice = n === 'tall' ? 'chor' : n, other = line && ((line.id === 18 && t > lerp(line.t0, line.t1, .62)) || (line.id === 20 && t > lerp(line.t0, line.t1, .4))), [m, round] = n === 'short' ? (other ? this.talk('chor', t) : [0, 0]) : n === 'tall' && other && line.id === 18 ? [0, 0] : this.talk(voice, t); p.set({ ...q, time: t, talk: m, round, dark: o.eyes || 0 }); }
    this.scene.updateMatrixWorld(true);
    for (const g of Object.values(this.props)) if (g) g.visible = false;
    for (const [prop, who, right, up, front] of o.hold || []) { const g = this.props[prop], p = this.people[who].handPos(right); g.visible = true; g.position.copy(p); if (up) { const y = V(up).normalize(); if (front) { const z = V(front); z.addScaledVector(y, -z.dot(y)).normalize(); g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(y, z), y, z)); } else g.quaternion.setFromUnitVectors(V([0, 1, 0]), y); } else g.quaternion.setFromUnitVectors(V([0, 0, 1]), V(front).normalize()); }
    const c = { ...o.cam }, n = .012, sh = (o.shake || 0) * .045; this.cam.near = .05; const gap = Math.hypot(c.p[0] - c.look[0], c.p[1] - c.look[1], c.p[2] - c.look[2]), wide = c.tight ? 1 : 1 + .42 * clamp((2.6 - gap) / 1.1); this.cam.fov = 2 * Math.atan(Math.tan(c.fov * PI / 360) * wide) * 180 / PI * (1 - (o.punch || 0) * .1);
    this.cam.position.set(c.p[0] + sin(t * 1.3) * n + sin(t * 61) * sh, c.p[1] + sin(t * 1.7 + 1) * n + sin(t * 53) * sh, c.p[2]); this.cam.lookAt(c.look[0] + sin(t * .9) * n, c.look[1] + cos(t * 1.1) * n, c.look[2]); this.cam.rotateZ(sin(t * .7) * .006 + sin(t * 47) * sh * .4); this.cam.setViewOffset(W, H, 0, s.from < this.L(3).t0 - .1 ? -170 : -40, W, H); this.cam.updateProjectionMatrix();
    this.r.render(this.scene, this.cam);
    const g = this.g; g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.fillStyle = '#05060f'; g.fillRect(0, 0, W, H);
    if (o.whip && lt < .2) { const k = 1 - ease(lt / .2), dx = o.whip * W * .55 * k; for (let i = 0; i < 9; i++) { g.globalAlpha = 1 / (i + 1); g.drawImage(this.r.domElement, dx - o.whip * i * 34 * k - W * .02, -H * .02, W * 1.04, H * 1.04); } g.globalAlpha = 1; } else g.drawImage(this.r.domElement, 0, 0);
    this.overlay(g, t, lt, o, line, loud);
  }

  project(p) { const v = V(p).project(this.cam); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H]; }

  overlay(g, t, lt, o, line, loud) {
    const F = '"Baloo 2", "Segoe UI Black", "Arial Black", sans-serif', box = (x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
    const big = (s, x, y, size, fill, stroke = 14) => { g.font = `800 ${size}px ${F}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = stroke; g.strokeStyle = '#0b0b14'; g.strokeText(s, x, y); g.fillStyle = fill; g.fillText(s, x, y); };
    if (o.peep) { const r = 505 * o.peep; g.save(); g.beginPath(); g.rect(0, 0, W, H); g.moveTo(W / 2 + r, 960); g.arc(W / 2, 960, r, 0, 2 * PI, true); g.closePath(); g.fillStyle = '#030308'; g.fill('evenodd'); const e = g.createRadialGradient(W / 2, 960, r * .72, W / 2, 960, r); e.addColorStop(0, 'rgba(0,0,0,0)'); e.addColorStop(1, 'rgba(0,0,0,.85)'); g.fillStyle = e; g.beginPath(); g.arc(W / 2, 960, r, 0, 7); g.fill(); g.strokeStyle = '#8b6a2c'; g.lineWidth = 16; g.beginPath(); g.arc(W / 2, 960, r + 6, 0, 7); g.stroke(); g.restore(); }
    if (o.ring) { const [x, y] = this.project([-61.15, 7.85, -.95]); g.strokeStyle = '#ff2f2f'; g.lineWidth = 16; g.beginPath(); g.ellipse(x, y, 205 * o.ring, 225 * o.ring, sin(t * 8) * .03, 0, 7); g.stroke(); big('HAMARA GHAR', x, y - 285, 74, '#ff5a4a'); }
    if (o.zap) { const [x, y] = this.project(o.zap); for (let i = 0; i < 7; i++) { const a = i * .9 + floor(t * 20); g.strokeStyle = i % 2 ? '#fff' : '#66d9ff'; g.lineWidth = 9; g.beginPath(); g.moveTo(x, y); for (let q = 1; q < 5; q++) g.lineTo(x + cos(a + sin(q * 7 + floor(t * 20)) * .5) * q * 46, y + sin(a + cos(q * 5 + floor(t * 20)) * .5) * q * 46); g.stroke(); } }
    if (o.shout) { const [x, y] = this.project([-58.35, 11.0, .4]); for (let i = 0; i < 4; i++) { const q = (t * 1.6 + i / 4) % 1; g.globalAlpha = (1 - q) * .8 * clamp(o.shout * 2); g.strokeStyle = '#ffe27a'; g.lineWidth = 20 * (1 - q) + 4; g.beginPath(); g.arc(x, y, 90 + q * 620, -.55, .9); g.stroke(); } g.globalAlpha = 1; }
    const v = g.createRadialGradient(W / 2, H * .46, H * .3, W / 2, H * .5, H * .66); v.addColorStop(0, 'rgba(0,0,10,0)'); v.addColorStop(1, 'rgba(0,0,14,.62)'); g.fillStyle = v; g.fillRect(0, 0, W, H);
    const danger = [[0, .12], [this.L(4).t1, .3], [this.L(7).t1, .5], [this.L(9).t0, .55], [this.L(9).t1, .75], [this.L(13).t0, .8], [this.L(13).t1, .97], [this.L(15).t1, .85], [this.L(17).t0, .8], [this.L(17).t1, .5], [this.L(19).t1, .25], [this.L(20).t0, 0]]; let lv = 0; for (let i = 0; i < danger.length - 1; i++) if (t >= danger[i][0] && t < danger[i + 1][0]) lv = lerp(danger[i][1], danger[i + 1][1], ease((t - danger[i][0]) / (danger[i + 1][0] - danger[i][0])));
    const hookEnd = this.L(3).t0;
    if (t < hookEnd) { const k = .86 + .14 * pop(t / .28), out = clamp((hookEnd - t) / .16); g.save(); g.globalAlpha = out; g.translate(W / 2, 0); g.scale(k, k); g.translate(-W / 2, 0); big('SIRF HAMARE GHAR KI', W / 2, 268, 92, '#fff', 20); big('LIGHT GAYI! 😱', W / 2, 372, 124, '#ffe03b', 22); if (t > .9) { const q = pop((t - .9) / .3); g.translate(W / 2, 492); g.scale(q, q); g.fillStyle = '#e0202b'; box(-372, -52, 744, 104, 30); g.fill(); g.lineWidth = 7; g.strokeStyle = '#fff'; g.stroke(); g.font = `800 66px ${F}`; g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('DARWAZA KHOLOGE?', 0, 5); } g.restore(); }
    else { const k = pop((t - hookEnd) / .3), safe = t >= this.L(20).t0; g.save(); g.translate(0, -60 * (1 - k)); g.globalAlpha = clamp(k); g.fillStyle = 'rgba(10,12,28,.82)'; box(150, 196, 780, 132, 36); g.fill(); g.lineWidth = 5; g.strokeStyle = safe ? '#37d67a' : lv > .7 && floor(t * 5) % 2 ? '#ff3b3b' : '#ffffff'; g.stroke(); g.font = `800 45px ${F}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText(safe ? 'DHAMAKA HEIGHTS' : 'DARWAZA KHOLOGE YA RUKOGE?', W / 2, 236); g.font = `800 32px ${F}`; g.textAlign = 'left'; g.fillStyle = safe ? '#37d67a' : '#ff6a5e'; g.fillText(safe ? 'SAFE!' : 'KHATRA', 186, 292); const x0 = 330, w0 = 566; g.fillStyle = 'rgba(255,255,255,.2)'; box(x0, 278, w0, 26, 13); g.fill(); const e = g.createLinearGradient(x0, 0, x0 + w0, 0); e.addColorStop(0, '#37d67a'); e.addColorStop(.5, '#ffd23f'); e.addColorStop(1, '#ff2f2f'); g.fillStyle = safe ? '#37d67a' : e; box(x0, 278, max(26, w0 * (safe ? 1 : lv)), 26, 13); g.fill(); g.restore(); }
    // captions: two or three words at a time, the spoken word lit up
    if (line) { const ch = line.chunks.find(c => t < c[c.length - 1].b) || line.chunks[line.chunks.length - 1]; if (t >= ch[0].a - .02) { const k = pop((t - ch[0].a) / .14 * .9 + .1); let size = 92; const words = ch.map(o2 => o2.w); g.font = `800 ${size}px ${F}`; const wide = () => words.reduce((a, w) => a + g.measureText(w).width, 0) + (words.length - 1) * size * .27; while (wide() > 900) { size -= 4; g.font = `800 ${size}px ${F}`; } const total = wide(); let x = W / 2 - total / 2; g.textAlign = 'left'; g.textBaseline = 'middle'; g.lineJoin = 'round'; const y = 1395; g.save(); g.translate(W / 2, y); g.scale(.82 + .18 * k, .82 + .18 * k); g.translate(-W / 2, -y); ch.forEach(q => { const on = t >= q.a && t < q.b; g.lineWidth = 24; g.strokeStyle = '#0b0b14'; g.strokeText(q.w, x, y); g.fillStyle = on ? COLORS[line.who] : '#fff'; g.fillText(q.w, x, y); x += g.measureText(q.w).width + size * .27; }); g.restore(); } }
    // the three things to remember
    const m = this.L(22); if (t > m.t0 && t < m.t1 + .15) { const find = w => m.words.find(o2 => o2.w.toLowerCase().startsWith(w)).a; [['mat', 'DARWAZA MAT KHOLO', '✋'], ['khidki', 'KHIDKI SE DEKHO', '👀'], ['112', '112 MILAO', '📞']].forEach(([w, text, icon], i) => { const q = (t - find(w)) / .3; if (q < 0) return; const k = pop(q), y = 1088 + i * 98; g.save(); g.translate(W / 2 + (1 - k) * -700, y); g.fillStyle = 'rgba(9,14,34,.9)'; box(-395, -43, 790, 86, 26); g.fill(); g.strokeStyle = '#37d67a'; g.lineWidth = 6; g.stroke(); g.font = `800 56px ${F}`; g.fillStyle = '#fff'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(`${i + 1}. ${text}`, -355, 5); g.textAlign = 'right'; g.fillText(icon, 360, 4); g.restore(); }); }
    const q = this.L(23); if (t > q.t0 && t < q.t1 + .1) { const st = q.words.find(o2 => o2.w.startsWith('Darwaza')).a, st2 = q.words.find(o2 => o2.w === 'khidki').a; for (const [a, s, x, c, y] of [[st, 'A  DARWAZA', 292, '#e0202b', 1262], [st2, 'B  KHIDKI', 788, '#1d9e58', 1262]]) { if (t < a) continue; const k = pop((t - a) / .3); g.save(); g.translate(x, y); g.scale(k, k); g.rotate(sin(t * 5 + x) * .02); g.fillStyle = c; box(-222, -62, 444, 124, 34); g.fill(); g.lineWidth = 8; g.strokeStyle = '#fff'; g.stroke(); g.font = `800 62px ${F}`; g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, 0, 5); g.restore(); } if (t > st2 + .5) big('COMMENT KARO 👇', W / 2, 1535, 66, '#ffe03b'); }
    if (o.punch > .6) { g.fillStyle = `rgba(0,0,8,${(o.punch - .6) * .9})`; g.fillRect(0, 0, W, H); }
  }
}
