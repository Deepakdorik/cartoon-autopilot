// Directs any daily story by itself: the story file says who speaks, how they feel and what happens; this file decides
// where everybody stands, what the camera sees and what appears on screen. Every frame depends only on its time.
import * as THREE from 'three';
import { Show, W, H } from './show.js';
import { makeStage, moreProps } from './stage.js';
import { clamp, lerp, ease, pop } from './people.js';

const { sin, cos, PI, abs, max, min, floor, hypot, atan2 } = Math;
const V = a => new THREE.Vector3(...a);
const COLORS = { papa: '#ffd54a', pooja: '#ff9a3d', kabir: '#5cc8ff', mummy: '#ff8fc4', aunty: '#c9a4ff', dadi: '#ffe9c2', zoya: '#6fe3ff', diya: '#b9f27c', guard: '#8fb4ff', courier: '#ffcf5a', chor: '#ff6b5e', fraud: '#ff6b5e' };
export const X = { hall: 0, corridor: 20, lift: 40, kitchen: 60 }, ROOM = { hall: [2.75, 3.4], corridor: [3.6, 1.55], lift: [.9, 3.4], kitchen: [2.75, 3.4] };
const FRONT = [[-.52, -.55], [.54, -.58], [.02, -1.08], [1.05, -1.1]], HANDLE = [.6, 1.03, -1.82];

// Where each kind of story happens. marks: where people stand; out: where somebody outside the room stands;
// thing: the close look at the danger; wrong: the hero about to do the wrong thing; fix: how it is solved.
export const SITS = {
  gas: { place: 'kitchen', things: ['gas'], marks: [[-.62, -.55], [.66, -.6], [-1.25, -1.0], [1.3, -1.0]], spot: [0, .75, -.95], lamp: 0xc8ff6a,
    thing: { p: [.35, 1.15, .75], look: [.02, .62, -.95], fov: 50 }, wrong: { at: [-.74, -1.38], turn: -1.15, W: [-1.18, 1.3, -1.92], cam: { p: [-1.75, 1.5, .1], look: [-.98, 1.27, -1.55], fov: 54 } }, fix: { at: [-.42, -.75], turn: 1.25, W: [-.02, .84, -.95], crouch: .16, cam: { p: [.55, 1.3, .9], look: [-.15, .92, -.9], fov: 52 } } },
  fire: { place: 'kitchen', things: ['fire'], marks: [[-.62, -.72], [.82, -.75], [-1.25, -1.15], [1.45, -.95]], spot: [.12, 1.45, -1.05], lamp: 0xff8a2a, power: 4,
    thing: { p: [.25, 1.55, .15], look: [.12, 1.3, -1.6], fov: 52 }, wrong: { at: [-.62, -1.0], turn: 1.35, hold: 'bucket', pose: { r: [-.16, 1.12, .42], l: [.18, 1.0, .4], lean: -.1 }, cam: { p: [-.25, 1.42, 1.15], look: [-.22, 1.22, -1.3], fov: 56 } }, fix: { at: [-.55, -1.05], turn: 1.6, W: [-.12, 1.32, -1.5], cam: { p: [.55, 1.6, .55], look: [-.05, 1.22, -1.5], fov: 52 } } },
  cooker: { place: 'kitchen', things: ['cooker'], burner: 1, marks: [[-.62, -.72], [.82, -.75], [-1.25, -1.15], [1.45, -.95]], spot: [.12, 1.4, -1.0], lamp: 0xffb27a, power: 1.6,
    thing: { p: [.3, 1.5, .0], look: [.14, 1.28, -1.6], fov: 48 }, wrong: { at: [-.5, -1.15], turn: 1.9, W: [-.1, 1.3, -1.52], cam: { p: [.45, 1.5, .55], look: [-.12, 1.25, -1.5], fov: 54 } }, fix: { at: [-.4, -1.05], turn: 2.2, W: [.12, .95, -1.4], cam: { p: [.75, 1.4, .3], look: [.0, 1.1, -1.5], fov: 54 } } },
  phoneheat: { place: 'hall', things: ['phoneheat'], marks: [[-.15, -.75], [.8, -.7], [-1.85, -.55], [1.35, -1.2]], spot: [-.95, .9, -.7], lamp: 0xff7a3a,
    thing: { p: [-.55, 1.15, .05], look: [-.92, .66, -1.1], fov: 46 }, wrong: { at: [-.42, -.72], turn: -1.9, W: [-.8, .68, -1.0], crouch: .2, lean: .3, cam: { p: [-1.05, 1.35, 1.2], look: [-.68, .92, -.9], fov: 54 } }, fix: { at: [-.12, -1.35], turn: -2.5, W: [-.42, .66, -1.88], crouch: .22, lean: .3, cam: { p: [-.35, 1.4, .7], look: [-.35, .9, -1.5], fov: 52 } } },
  heater: { place: 'hall', things: ['heater'], night: 1, marks: [[-.62, -.55], [.66, -.6], [.02, -1.1], [1.2, -1.15]], spot: [.02, .7, .3], lamp: 0xff7a2a, power: 6,
    thing: { p: [.25, 1.5, 1.2], look: [.02, .42, .12], fov: 50 }, thing2: { p: [.3, .95, 2.15], look: [0, .92, -.3], fov: 60 }, wrong: { at: [-2.35, .0], turn: -1.57, W: [-2.9, 1.5, .05], cam: { p: [-1.05, 1.5, 1.35], look: [-2.55, 1.3, -.05], fov: 58 } }, fix: { at: [-2.35, .0], turn: -1.57, W: [-2.9, 1.5, .55], cam: { p: [-1.05, 1.5, 1.35], look: [-2.55, 1.3, -.05], fov: 58 } } },
  snake: { place: 'hall', things: ['snake'], marks: [[-.62, -.85], [.66, -.9], [.02, -1.3], [1.25, -1.25]], spot: [.05, .8, .4], lamp: 0xb8ff8a,
    thing: { p: [.42, .95, 1.35], look: [.05, .33, .1], fov: 48 }, thing2: { p: [.25, .5, 1.75], look: [.02, .86, -.35], fov: 64 }, wrong: { at: [-.55, -.5], turn: .75, hold: 'broom', pose: { r: [-.36, 1.45, .1], rGrip: .9, lean: -.05 }, up: [.1, 1, .1], cam: { p: [.75, .75, 1.75], look: [-.25, .95, -.3], fov: 60 } }, fix: { at: [-.5, -1.0], turn: 1.1, pose: { l: [.5, 1.2, .25], r: [-.5, 1.2, .25], lPalm: [0, 0, -1], rPalm: [0, 0, -1] }, cam: { p: [.1, 1.5, 2.3], look: [-.1, .85, -.7], fov: 58 } } },
  shock: { place: 'hall', things: ['shock'], marks: [[1.15, -.8], [.35, -.75], [-.4, -1.0], [.75, -1.35]], spot: [2.2, 1.3, -.9], lamp: 0x8fdcff, power: 7,
    thing: { p: [1.55, 1.35, .75], look: [2.4, .98, -1.4], fov: 56 }, wrong: { at: [1.55, -.95], turn: 1.35, W: [2.08, 1.15, -1.2], cam: { p: [1.45, 1.45, 1.15], look: [1.9, 1.15, -1.1], fov: 54 } }, fix: { at: [.35, -1.45], turn: 3.0, W: [.33, 1.5, -1.93], cam: { p: [1.1, 1.5, -.35], look: [.35, 1.35, -1.8], fov: 54 } } },
  quake: { place: 'hall', things: ['quake'], shaky: 1, noSofa: 1, marks: [[-.85, .45], [.85, .45], [-1.35, -.35], [1.35, -.35]], spot: [0, 1.8, .6], lamp: 0xffd08a,
    thing: { p: [.35, 1.15, 2.6], look: [-.05, 1.85, -.4], fov: 62 }, wrong: { at: [.35, -1.3], turn: 2.3, W: HANDLE, cam: { p: [1.45, 1.5, .5], look: [.55, 1.2, -1.6], fov: 56 } }, fix: { group: [[-.42, -.12], [.42, -.12], [-.02, -.42], [.78, -.4]], pose: { crouch: .38, lean: .3, l: [.16, 1.0, .1], r: [-.16, 1.0, .1], lPole: [1, 0, 0], rPole: [-1, 0, 0], lf: [.14, 0, .12], rf: [-.14, 0, .12] }, cam: { p: [.1, .95, 2.2], look: [0, .72, -.3], fov: 56 } } },
  scam: { place: 'hall', things: ['call'], cut: 1, phone: 1, marks: FRONT, spot: [0, 1.3, .6], lamp: 0xff6a5a,
    thing: { p: [80.12, 1.46, 1.75], look: [80, 1.42, 0], fov: 56 }, wrong: { at: [0, -.6], turn: .1, hold: 'phone', pose: { l: [.02, 1.12, .34], r: [-.1, 1.02, .4], rPoint: true, rAim: [.6, .5, .5], nod: .16 }, face: 'scared', cam: { p: [.35, 1.6, .75], look: [0, 1.25, -.5], fov: 54 } }, fix: { at: [0, -.6], hold: 'phone', pose: { l: [.02, 1.12, .34], r: [-.06, 1.1, .4], rPoint: true, rAim: [.6, .3, .6] }, cam: { p: [-.35, 1.5, .85], look: [0, 1.28, -.5], fov: 54 } } },
  otp: { place: 'corridor', things: ['otp'], open: 1, marks: [[-.12, -1.62], [-.62, -1.05], [-1.25, -.85], [-1.85, -.95]], out: [[.78, -.55]], outHold: 'parcel', spot: [.2, 1.6, -.6], lamp: 0xffd08a,
    thing: { p: [.0, 1.5, 1.0], look: [.7, 1.1, -.5], fov: 50 }, wrong: { at: [-.12, -1.5], turn: .35, hold: 'phone', pose: { r: [-.1, 1.16, .34], rPalm: [0, 0, -1], l: [.32, .8, .15], nod: .12 }, face: 'happy', cam: { p: [.6, 1.55, .15], look: [-.08, 1.3, -1.4], fov: 54 } }, fix: { at: [-.12, -1.5], turn: .6, pose: { r: [-.3, 1.3, .45], rAim: [0, 1, .3], rGrip: 0, l: [.33, .75, .05] }, cam: { p: [.75, 1.45, .75], look: [.15, 1.22, -1.2], fov: 56 } } },
  door: { place: 'hall', things: [], night: 1, marks: [[.0, -.95], [1.15, -.9], [-.75, -.75], [1.7, -1.3]], out: [[-.58, -1.1], [.62, -.85]], spot: [.9, 1.7, -.8], lamp: 0xff9a5a, crooks: 1,
    wrong: { at: [.06, -1.4], turn: 1.25, W: HANDLE, cam: { p: [1.45, 1.42, .1], look: [.4, 1.18, -1.6], fov: 54 } }, fix: { at: [1.18, -1.42], turn: -2.1, W: [.6, 1.38, -1.8], cam: { p: [.72, 1.52, -.35], look: [.75, 1.3, -1.8], fov: 56 } } },
  lift: { place: 'lift', things: ['lift'], shaky: .5, marks: [[-.42, .1], [.42, .05], [.0, -.42], [-.75, -.45]], out: [[-2.0, -1.05], [-2.75, -.85]], spot: [0, 2.0, .9], lamp: 0xff5a4a,
    thing: { p: [.0, .8, 2.7], look: [0, 1.5, .25], fov: 58 }, wrong: { at: [-.1, .2], turn: .1, act: 'jump', face: 'scared', cam: { p: [.1, .85, 2.7], look: [-.05, 1.35, 0], fov: 52 } }, fix: { at: [.45, .1], turn: 1.0, W: [.93, 1.3, .42], cam: { p: [.1, 1.5, 1.75], look: [.68, 1.3, .2], fov: 52 } } },
  smoke: { place: 'corridor', things: ['smoke'], marks: [[-.25, -.75], [.6, -.8], [.2, -1.35], [1.25, -1.25]], spot: [-1.7, 1.4, -.2], lamp: 0xff8a3a, power: 5, bright: 1.45,
    thing: { p: [-.75, 1.3, 1.3], look: [-2.75, 1.15, -1.3], fov: 60 }, wrong: { at: [-.62, -1.25], turn: -2.3, W: [-.96, 1.4, -1.8], cam: { p: [.3, 1.5, .5], look: [-.85, 1.28, -1.6], fov: 56 } }, fix: { group: [[.3, -.7], [.95, -.85], [1.5, -.75], [2.05, -.95]], move: 1, pose: { crouch: .22, lean: .45, r: [-.02, 1.16, .26], rPalm: [0, 0, -1] }, turn: 1.3, cam: { p: [1.2, 1.25, 1.5], look: [1.35, 1.15, -1.0], fov: 74 } } },
  samosa: { place: 'hall', things: ['table', 'samosa'], obj: 1 }, wallet: { place: 'hall', things: ['table', 'wallet'], obj: 1 }, gift: { place: 'hall', things: ['table', 'gift'], obj: 1 }, pot: { place: 'hall', things: ['table', 'pot'], obj: 1 }, report: { place: 'hall', things: ['table', 'report'], obj: 1 },
};
for (const s of Object.values(SITS)) if (s.obj) Object.assign(s, { marks: FRONT, spot: [0, 1.2, .5], lamp: 0xffd77a, thing: { p: [.2, 1.5, 1.05], look: [.0, .76, .12], fov: 48 }, thing2: { p: [.25, 1.12, 1.95], look: [0, 1.05, -.3], fov: 56 }, wrong: { at: [-.38, -.5], turn: .55, W: [-.06, .88, .05], lean: .2, cam: { p: [.45, 1.35, 1.75], look: [-.18, 1.05, -.2], fov: 54 } }, fix: { at: [-.3, -.5], turn: .5, W: [.02, .9, .1], lean: .18, cam: { p: [-.35, 1.4, 1.75], look: [-.1, 1.05, -.2], fov: 54 } } });

const TARGET = { hook: .35, stop: .4, climax: 1 }, CALM = new Set(['recap', 'ask', 'end']);

export class Daily extends Show {
  constructor(story, loud) { super(story, loud); this.stage = makeStage(this.scene); Object.assign(this.props, moreProps(this.scene)); }

  plan() {
    const st = this.story, S = st.sit = SITS[st.kind], lines = st.lines, x0 = X[S.place]; this.S = S;
    // --- how dangerous it is over time, and when it is solved ---
    let lv = .25; this.curve = [[0, .3]]; for (const l of lines) { lv = l.beat === 'talk' ? min(.62, lv + .05) : l.beat === 'worse' ? min(.88, lv + .16) : TARGET[l.beat] ?? lv; this.curve.push([l.t1, lv]); }
    const fixes = lines.filter(l => l.beat === 'fix'); this.fixA = fixes.length ? fixes[0].t0 : lines.find(l => CALM.has(l.beat)).t0; this.fixB = fixes.length ? lerp(this.fixA, fixes.at(-1).t1, .92) : this.fixA + .3;
    // --- who is where ---
    const speakers = [...new Set(lines.map(l => l.who))], outside = new Set((S.out ? ['chor', 'courier', 'fraud', ...(st.kind === 'lift' ? ['guard', 'aunty', 'dadi', 'diya'] : [])] : ['fraud']));
    const hero = lines[0].who, early = lines[floor(lines.length * .4)].t0, marks = {}; let m = 0, q = 0;
    for (const w of [hero, ...speakers.filter(s => s !== hero), ...(st.extras || [])]) { if (marks[w] || w === 'fraud') continue; const first = lines.find(l => l.who === w); if (outside.has(w) && w !== hero && S.out) { const o = S.out[min(q, S.out.length - 1)]; q++; marks[w] = { place: 'corridor', at: [20 + o[0], o[1]], from: 0 }; } else { const o = S.marks[min(m, 3)]; m++; marks[w] = { place: S.place, at: [x0 + o[0], o[1]], from: !first || first.t0 < early ? 0 : first.t0 - .12 }; } }
    if (S.crooks) { marks.chor = { place: 'corridor', at: [19.42, -.55], from: 0 }; marks.short = { place: 'corridor', at: [20.6, -.5], from: 0 }; }
    this.marks = marks; this.hero = hero;
    // --- shots: a new picture every second or two ---
    const shots = []; let turn = 0, last = '';
    const TALK = [['close', 'react'], ['pair', 'close'], ['med', 'thing'], ['all', 'close'], ['low', 'react'], ['close', 'all']], n = { talk: 0 };
    lines.forEach((l, i) => {
      const call = l.who === 'fraud', d = l.t1 - l.t0, from = i ? max(lines[i - 1].t1 + .02, l.t0 - .1) : 0;
      let list = { hook: ['open', 'wrong', 'close'], stop: ['smash', 'pair'], worse: turn++ % 2 ? ['close', 'thing', 'react'] : ['thing', 'close', 'react'], climax: ['thing', 'low', 'all'], fix: S.fix.group ? ['fix', 'thing', 'fix'] : l === fixes[0] ? ['fix', 'thing', 'close'] : ['med', 'react'], twist: ['close', 'react', 'pair'], recap: ['teach', 'all', 'teach'], ask: ['med', 'close'], end: ['close', 'med'] }[l.beat] || TALK[n.talk++ % TALK.length];
      if (call) list = ['thing', 'react', 'thing']; if (l.show === 'thing' && list[0] !== 'thing') list = ['thing', ...list.filter(v => v !== 'thing')]; if (!call && list[0] === last && list.length > 1) list = [list[1], list[0], ...list.slice(2)];
      const many = min(list.length, max(1, floor((d + .55) / (CALM.has(l.beat) ? 2.3 : 1.05)))), cuts = [from]; for (let j = 1; j < many; j++) { const want = lerp(l.t0, l.t1, j / many + (j === 1 && l.beat === 'hook' ? .06 : 0)); cuts.push(l.words.reduce((b, w) => abs(w.a - want) < abs(b - want) ? w.a : b, want + 9)); }
      cuts.forEach((c, j) => { const a = j && c > cuts[j - 1] + .5 && c < l.t1 - .35 ? c : j ? null : c; if (a === null) return; shots.push({ from: a, view: list[j], line: l, seed: shots.length, whipped: j === 0 && i > 0 && ['stop', 'worse', 'recap', 'twist', 'end'].includes(l.beat) }); last = list[j]; });
    });
    shots.sort((a, b) => a.from - b.from); shots.forEach((s, i) => { s.to = i + 1 < shots.length ? shots[i + 1].from : st.end; }); return shots;
  }

  level(t) { const c = this.curve; for (let i = 0; i < c.length - 1; i++) if (t < c[i + 1][0]) return lerp(c[i][1], c[i + 1][1], ease((t - c[i][0]) / (c[i + 1][0] - c[i][0]))); return c.at(-1)[1]; }
  onCall(t) { return this.story.lines.some(l => l.who === 'fraud' && l.t1 > t); } // he may still be talking after the solution
  fixed(t) { return clamp((t - this.fixA) / max(.4, this.fixB - this.fixA)); }
  talk(who, t) { return super.talk(who === 'tall' ? 'chor' : who, t); }

  light(place, k, safe, t) {
    const x = X[place], S = this.S, dim = S.night && !safe, hot = safe ? 0 : clamp(k * 1.1 - .15), P = S.spot, lampPower = safe ? 0 : (S.power || 3.2) * (.35 + hot) * (.88 + .12 * sin(t * 17) * sin(t * 7.3)), lamp = [S.lamp, place === S.place ? lampPower : 0, [x + P[0], P[1], P[2]]];
    const calm = (c, a) => new THREE.Color(c).lerp(new THREE.Color(a), hot * .55).getHex();
    if (place === 'corridor') { const s = st => st * (S.night ? .95 : 1.15) * (S.bright || 1); return { hemi: [calm(0xffeccb, 0xc98a80), 0x5b5f6e, s(.95)], key: [0xffe0a8, s(2.1), [21.6, 3.4, 2.4], [20, .8, -1.5]], rim: [0x9fc3ff, .8, [17, 3, 0], [20, 1, -1]], lamp: lamp[1] ? lamp : [0xffd998, 3, [20.2, 2.6, -.2]] }; }
    if (place === 'lift') { const out = !safe && k > .55 && (sin(t * 9) + sin(t * 23) > .9); return { hemi: [calm(0xf2f5ff, 0xe0a0a4), 0x4a5066, out ? .7 : 2.1], key: [0xffffff, out ? .5 : 2.2, [x + 1.2, 3, 3.2], [x, 1, 0]], rim: [0x6f8cff, .7, [x - 2, 2, 1], [x, 1, 0]], lamp, cabin: out ? .1 : 1.6 }; }
    if (dim) return { hemi: [0xb4bdf4, 0x4a3c66, 1.95], key: [0xc4d2ff, 2.5, [x - 4.6, 3.4, 2.6], [x + .2, .7, -1]], rim: [0x6f8cff, 1.4, [x + 3.2, 3, -2.4], [x, 1, 0]], lamp: [lamp[0], lamp[1] + 1.2, lamp[2]] };
    return { hemi: [calm(0xfff6e6, 0xe59a86), 0xc09a78, lerp(2.6, 1.7, hot)], key: [calm(0xfff0d6, 0xffc0a0), lerp(3.6, 2.7, hot), [x + 2.2, 4.2, 4.4], [x, .8, -1]], rim: [0xffe2b0, .9, [x - 3, 3, -1], [x, 1, 0]], lamp, tube: 1.4 };
  }

  // ---------- acting ----------
  pose(act, t, k, lt) {
    const say = { r: [-.4 + sin(t * 5) * .03, .98 + k * .16 + sin(t * 7) * .03, .3], rPalm: [.2, .5, 1], l: [.33, .72, .14], lean: .03 + k * .04 };
    const both = { r: [-.42, 1.0 + k * .16 + sin(t * 8) * .03, .28], l: [.42, 1.0 + k * .16 + cos(t * 8) * .03, .28], rPalm: [.1, .8, .8], lPalm: [-.1, .8, .8] };
    const fear = { r: [-.1 + sin(t * 33) * .008, 1.02, .28], l: [.1 + sin(t * 31) * .008, 1.0, .29], rPalm: [.7, 0, .4], lPalm: [-.7, 0, .4], crouch: .05 + sin(t * 30) * .003, sway: sin(t * 34) * .006, knees: -.1 };
    const run = (f = 12, s = .26) => { const a = t * f, w = q => [q * .12, max(0, sin(a + (q > 0 ? 0 : PI))) * .17, cos(a + (q > 0 ? 0 : PI)) * s]; return { lf: w(1), rf: w(-1), l: [.33, .98 - cos(a) * .12, .1 - cos(a) * s], r: [-.33, .98 + cos(a) * .12, .1 + cos(a) * s], lean: .16, lift: abs(sin(a)) * .05, lGrip: .9, rGrip: .9 }; };
    switch (act) {
      case 'explain': return both;
      case 'point': return { r: [-.22, 1.2 + sin(t * 7) * .02, .48], rPoint: true, rAim: [.1, .2, 1], l: [.36, .78, .05], lean: .08 + k * .05 };
      case 'stop': { const p = pop(lt / .25); return { r: [-.36, 1.05 + .28 * p, .2 + .24 * p], l: [.36, 1.0 + .26 * p, .2 + .24 * p], rAim: [0, 1, .3], lAim: [0, 1, .3], rGrip: 0, lGrip: 0, lean: .1 }; }
      case 'fear': return fear;
      case 'shout': return { r: [-.14, 1.32, .3], l: [.14, 1.32, .3], rAim: [.5, .4, .7], lAim: [-.5, .4, .7], rGrip: .2, lGrip: .2, lean: -.05 + k * .14, lift: k * .03 };
      case 'facepalm': return { r: [-.04, 1.36, .3], rAim: [.3, 1, 0], rPalm: [0, 0, -1], rGrip: .1, l: [.32, .74, .05], nod: .14 };
      case 'hips': return { r: [-.27, .78, .08], l: [.27, .78, .08], rPole: [-1, 0, -.3], lPole: [1, 0, -.3], rAim: [1, -.3, .2], lAim: [-1, -.3, .2], lean: .02 + k * .05, sway: sin(t * 3) * .015 };
      case 'think': return { r: [-.05, 1.2, .3], rAim: [.2, 1, 0], rPoint: true, l: [.12, .95, .28], tilt: .12 };
      case 'laugh': return { l: [.1, .92, .3], r: [-.1, .92, .3], lean: .12 + sin(t * 15) * .06, lift: abs(sin(t * 15)) * .02 };
      case 'celebrate': { const a = abs(sin(t * 7)); return { l: [.35, 1.42 + sin(t * 9) * .05, .1], r: [-.35, 1.42 + cos(t * 9) * .05, .1], lGrip: .9, rGrip: .9, lift: a * .09 }; }
      case 'dance': return { l: [.42, 1.15 + sin(t * 9) * .22, .15], r: [-.42, 1.15 - sin(t * 9) * .22, .15], sway: sin(t * 9) * .06, bend: sin(t * 9) * .1, lift: abs(sin(t * 9)) * .04, lf: [.15, max(0, sin(t * 9)) * .08, .03], rf: [-.15, max(0, -sin(t * 9)) * .08, .03] };
      case 'run': return run();
      case 'jump': { const a = max(0, sin(t * 7.5)); return { l: [.38, 1.1 + a * .25, .15], r: [-.38, 1.1 + a * .25, .15], lift: a * .24, crouch: (1 - a) * .08 }; }
      case 'hide': return { crouch: .22, lean: .25, l: [.13, 1.02, .16], r: [-.13, 1.02, .16], lPole: [1, 0, 0], rPole: [-1, 0, 0], sway: sin(t * 34) * .006 };
      case 'phone': return { r: [-.31, 1.36, .1], rAim: [.25, 1, .1], rPalm: [1, 0, 0], rGrip: .55, l: [.24, 1.0 + k * .08, .3], lean: .05 };
      case 'show': return { r: [-.24, 1.22, .42], rAim: [.1, 1, .3], rGrip: .7, l: [.34, .78, .1], lean: .05 };
      case 'fan': return { r: [-.05 + sin(t * 16) * .06, 1.3, .32], rAim: [.3, 1, 0], rGrip: 0, l: [.3, .8, .1], tilt: .08 };
      case 'cough': { const a = max(0, sin(t * 8)); return { r: [-.02, 1.16, .26], rGrip: .9, l: [.12, .9, .28], lean: .16 + a * .12, crouch: .04 }; }
      case 'faint': { const a = ease((lt - .15) / .5); return { roll: 0, side: a * .2, l: [.4, 1.15, .1], r: [-.12, 1.38, .2], rPalm: [0, 0, 1], crouch: a * .12, lean: -.12 * a }; }
      case 'angry': return { r: [-.34, 1.12 + sin(t * 13) * .05, .3], l: [.34, 1.12 - sin(t * 13) * .05, .3], rGrip: 1, lGrip: 1, lean: .1 + k * .05 };
      default: return say;
    }
  }
  listen(face, t, i) { return this.pose({ scared: 'fear', worried: i % 2 ? 'fear' : 'think', shocked: 'explain', angry: 'hips', firm: 'hips', laugh: 'laugh', happy: i % 2 ? 'celebrate' : 'laugh', smug: 'hips', sly: 'hips' }[face] || 'hips', t, 0, 1); }

  // the camera for one or more people: far enough to show them all, never through a wall
  frame(place, who, t, { near = .72, side = 0, high = 0, k = 0, drop = .13 } = {}) {
    const ps = who.map(w => [...this.where(w, t).at, 1.5 * (this.people[this.body(w)].spec.size || 1)]), xs = ps.map(p => p[0]), zs = ps.map(p => p[1]), top = max(...ps.map(p => p[2])), low = min(...ps.map(p => p[2])), cx = (min(...xs) + max(...xs)) / 2, cz = max(...zs), wide = max(near, max(...xs) - min(...xs) + near * 1.12), [rx, rz] = ROOM[place], x0 = X[place];
    const d = clamp(wide / .57, 1.42, 3.6) * (1 - .07 * k), eye = (top + low) / 2 - .03, p = [clamp(cx + sin(side) * d, x0 - rx, x0 + rx), max(.35, eye + high), min(rz, cz + cos(side) * d)], look = [cx, eye - drop - wide * .16, cz - .05], far = hypot(p[0] - cx, p[2] - cz);
    return { p, look, fov: clamp(2 * Math.atan(wide / (2 * far * .5625)) * 180 / PI, 36, 78) };
  }
  body(w) { return w === 'chor' ? 'tall' : w; }
  where(w, t) { const m = this.marks[w]; if (!m) return { place: this.S.place, at: [X[this.S.place], -.8] }; const F = this.S.fix, a = this.fixed(t), i = Object.keys(this.marks).filter(q => this.marks[q].place === m.place).indexOf(w); if (F.group && m.place === this.S.place && a > .02 && !this.calm(t)) { const g = F.group[min(i, 3)], u = F.move ? ease(a) : ease(a * 4); return { place: m.place, at: [lerp(m.at[0], X[m.place] + g[0], u), lerp(m.at[1], g[1], u)], group: u }; } return m; }
  calm(t) { return t >= (this.calmFrom ??= this.story.lines.find(l => CALM.has(l.beat) || l.beat === 'twist')?.t0 ?? 1e9); }

  scenePeople(s, t, lt, d) {
    const l = s.line, S = this.S, k = this.story.lines.find(q => t >= q.t0 && t < q.t1) === l ? this.loud(l, t - l.t0) : 0, place = s.place, o = {}, hold = [], there = Object.keys(this.marks).filter(w => this.marks[w].place === place && t >= this.marks[w].from), to = l.to && l.to !== l.who && this.marks[l.to]?.place === place ? l.to : null, spot = V([X[S.place] + S.spot[0], S.spot[1] - .1, S.spot[2]]), safe = this.fixed(t) >= 1;
    there.forEach((w, i) => {
      const m = this.where(w, t), me = w === l.who, came = lt + s.from - this.marks[w].from, side = m.at[0] >= X[place] ? 1 : -1, arrive = this.marks[w].from ? ease(came / .55) : 1;
      const face = me ? l.face || 'neutral' : (l.faces || {})[w] || l.others || 'worried', other = me ? to : l.who, target = CALM.has(l.beat) && me ? [s.cam.p[0], 1.45, s.cam.p[2]] : me && (l.to === 'danger' || (!to && !safe && s.seed % 3 === 0)) ? spot.toArray() : other && this.marks[other]?.place === place && other !== w ? [this.where(other, t).at[0], 1.42, this.where(other, t).at[1]] : !safe && place === S.place ? spot.toArray() : [s.cam.p[0], 1.45, s.cam.p[2]];
      const camA = atan2(s.cam.p[0] - m.at[0], s.cam.p[2] - m.at[1]), far = hypot(s.cam.p[0] - m.at[0], s.cam.p[2] - m.at[1]), room = far < 2.1 ? .34 : .62; let a = atan2(target[0] - m.at[0], target[2] - m.at[1]) - camA; a = clamp(atan2(sin(a), cos(a)), -room, room); const g = camA + a * 1.25, gaze = [m.at[0] + sin(g) * 1.5, target[1], m.at[1] + cos(g) * 1.5]; a = camA + a * .8;
      const act = me ? l.act : null, p = m.group > .3 && this.S.fix.pose ? { ...this.S.fix.pose, sway: sin(t * 20 + i) * .008 } : arrive < 1 ? this.pose('run', t, 0, lt) : me ? this.pose(act, t, k, lt) : this.listen(face, t + i * 1.7, i);
      o[this.body(w)] = { at: [m.at[0] + (1 - arrive) * side * 1.5, m.at[1]], turn: m.group > .3 && this.S.fix.turn ? this.S.fix.turn : arrive < 1 ? -side * 1.2 : a, face, gaze, pose: p, sweat: ['scared', 'shocked'].includes(face) && this.level(t) > .7 && !safe ? 1 : 0 };
      if (me && act === 'phone') hold.push(['phone2', this.body(w), 1, [.12, 1, .1]]);
      else if (me && l.hold && this.props[l.hold]) { hold.push([l.hold, this.body(w), 1, [sin(t * 7) * .15, 1, .12]]); if (!['show', 'point'].includes(act)) o[this.body(w)].pose = { ...p, ...this.pose('show', t, k, lt) }; }
      else if (S.outHold && this.marks[w].place === 'corridor' && w === 'courier') { hold.push([S.outHold, w, 1, [0, 1, .05]]); o[w].pose = { ...o[w].pose, r: [-.1, .92, .36], l: [.16, .9, .36], rGrip: .3 }; }
    });
    if (S.crooks && place === 'corridor') { o.short = { at: this.marks.short.at, turn: -.5, face: o.tall?.face || 'sly', gaze: [19.5, 1.5, -.5], pose: this.pose(k > .1 ? 'fear' : 'think', t, 0, 1) }; hold.push(['rod', 'tall', 0, [.2, 1, 0]]); }
    if (S.phone && !hold.length && !this.calm(t) && o[this.hero] && this.hero !== l.who) { hold.push(['phone', this.hero, 1, [.05, 1, .15], [0, .2, -1]]); o[this.hero].pose = { ...o[this.hero].pose, r: [-.12, 1.12, .34] }; }
    return { people: o, hold, there };
  }

  stageSpecial(s, t, lt, F, more = {}) { // one person (or everybody) at the wrong or the right thing
    const x = X[this.S.place], l = s.line, off = a => [x + a[0], a[1], a[2]], w = more.who, me = this.body(w), c = F.cam, u = ease(lt / .45), base = { ...this.pose(F.act || 'say', t, 0, lt), ...(F.pose || {}) };
    if (F.W) { base[F.left ? 'lW' : 'rW'] = V([x + F.at[0] + (F.W[0] - F.at[0]) * .4, 1.1, lerp(F.at[1], F.W[2], .4)]).lerp(V(off(F.W)), u).toArray().map((v, i) => v + (i < 2 ? sin(t * 40 + i) * .004 : 0)); base.rGrip = .5; } if (F.crouch) base.crouch = F.crouch; if (F.lean) base.lean = F.lean;
    s.cam = { p: off(c.p), look: off(c.look), fov: c.fov }; const r = this.scenePeople(s, t, lt, 1); if (!F.group) { const at = [x + F.at[0], F.at[1]], camA = atan2(s.cam.p[0] - at[0], s.cam.p[2] - at[1]), raw = (F.turn || 0) - camA, gap = atan2(sin(raw), cos(raw)); for (const [n, q] of Object.entries(r.people)) if (n !== me && hypot(q.at[0] - at[0], q.at[1] - at[1]) < .62) delete r.people[n]; r.people[me] = { ...(r.people[me] || {}), at, turn: camA + clamp(gap, -.95, .95), face: more.face || F.face || l.face || 'neutral', gaze: [at[0] + sin(camA + clamp(gap, -.62, .62)) * 1.5, F.W ? lerp(F.W[1], 1.4, .5) : 1.4, at[1] + cos(camA + clamp(gap, -.62, .62)) * 1.5], pose: base }; this.clear(s.cam, r.people, [me], 1.25); r.hold = r.hold.filter(h => r.people[h[1]] && h[1] !== me); if (F.hold) r.hold.push([F.hold, me, 1, F.up || (F.hold === 'phone' ? [.05, 1, .15] : [0, 1, 0]), F.hold === 'phone' ? [0, .2, -1] : undefined]); }
    return r;
  }

  compose(s, t) {
    const S = this.S, l = s.line, lt = t - s.from, d = s.to - s.from, q = clamp(lt / d), k = this.level(t), fix = this.fixed(t), safe = fix >= 1, x = X[S.place], marks = this.marks, call = l.who === 'fraud', mine = marks[l.who]?.place || S.place, hash = (s.seed * 37 + 11) % 7;
    const present = p => Object.keys(marks).filter(w => marks[w].place === p && (t >= marks[w].from)); let view = s.view, place = mine, r;
    const others = present(place).filter(w => w !== l.who && w !== 'short'), partner = l.to && others.includes(l.to) ? l.to : others[(s.seed + 1) % max(1, others.length)];
    const off = c => ({ p: [x + c.p[0], c.p[1], c.p[2]], look: [x + c.look[0], c.look[1], c.look[2]], fov: c.fov });
    if (call && view !== 'thing') { place = S.place; } if ((view === 'react' || view === 'pair') && !partner) view = 'low'; if (view === 'wrong' && S.thing) view = 'thing'; if (view === 'thing' && !S.thing && !S.crooks) view = 'low'; s.place = place;
    const o = { punch: 0, shake: 0 };
    if (view === 'thing' && (!safe || call || l.beat === 'fix')) {
      if (S.crooks) { s.place = 'corridor'; const c = s.seed % 2 ? { p: [20.5, 1.36, .7], look: [19.5, 1.15, -1.7], fov: 56 } : { p: [20.0, 1.5, -1.9], look: [19.98, 1.2, 0], fov: 92 }; s.cam = c; r = this.scenePeople(s, t, lt, d); o.cam = c; if (s.seed % 2) { r.people.tall = { at: [19.12, -1.4], turn: 1.95, face: 'sly', gaze: [19.75, 1.0, -1.75], pose: { crouch: .12, lean: .14, lW: [19.66, 1.05 - sin(t * 16) * .03, -1.84], lGrip: .8, r: [-.25, .95, .2] } }; o.turnOut = sin(t * 16) * .35 * k; } else { o.peep = pop(lt / .25); for (const n of ['tall', 'short']) if (r.people[n]) r.people[n].turn = n === 'tall' ? 2.8 : -2.8; } }
      else if (S.cut) { o.cam = { ...S.thing, p: [S.thing.p[0], S.thing.p[1], S.thing.p[2] - q * .18] }; r = { people: {}, hold: [] }; o.place = 'call'; }
      else { const far = S.thing2 && s.seed % 2 === 0, c = far ? this.around(off(S.thing2), [0, -.22, .2][s.seed % 3], 0) : this.around(off(S.thing), [0, -.5, .42, -.24][s.seed % 4], s.seed % 3 * .12); c.p = c.p.map((v, i) => lerp(v, c.look[i], .14 * ease(q))); s.place = S.place; s.cam = c; r = this.scenePeople(s, t, lt, d); o.cam = c; for (const [n, q] of Object.entries(r.people)) if (q.at[1] > c.look[2] - .05 || hypot(q.at[0] - c.p[0], q.at[1] - c.p[2]) < .8) delete r.people[n]; }
    } else if (view === 'open') { s.place = S.place; const who = this.hero; if (S.wrong.cam && s.seed === 0) { const b = off(S.wrong.cam); r = this.stageSpecial(s, t, lt, S.wrong, { who, face: l.face }); const pull = 1 - ease(q); o.cam = { p: b.p.map((v, i) => v + (v - b.look[i]) * .32 * pull), look: b.look, fov: b.fov + 4 }; o.cam.p[2] = min(o.cam.p[2], ROOM[S.place][1]); } }
    else if (view === 'wrong') { s.place = S.place; r = this.stageSpecial(s, t, lt + 1, S.wrong, { who: this.hero, face: l.face }); const b = off(S.wrong.cam); o.cam = { ...b, fov: b.fov * .82 }; }
    else if (view === 'fix') { s.place = S.place; const who = marks[l.who]?.place === S.place ? l.who : this.hero; r = this.stageSpecial(s, t, lt, S.fix, { who }); o.cam = off(S.fix.cam); if (S.fix.move) { o.cam.p[0] += fix * .5; o.cam.look[0] += fix * .5; } }
    if (!r) { // people shots
      const side = [-.42, .3, .5, -.25, .12, -.5, .38][hash], who = view === 'react' ? [partner || this.hero] : view === 'pair' && partner ? [l.who, partner] : view === 'all' || call ? present(place).slice(0, 4) : [l.who], few = who.filter(w => marks[w]);
      const cam = this.frame(place, few.length ? few : [this.hero], t, view === 'smash' ? { near: .72 - .1 * ease(q), side: side * .3 } : view === 'low' ? { near: .95, side, high: -.62, k: q, drop: -.02 } : view === 'med' ? { near: 1.05, side: side * .8, k: q } : view === 'teach' ? { near: 1.05, side: .05, k: q, drop: .2 } : view === 'pair' ? { near: .82, side: side * .35, k: q } : view === 'all' ? { near: .85, side: side * .3, high: .08, k: q } : { near: .78, side, k: q });
      s.cam = o.cam = cam; r = this.scenePeople(s, t, lt, d); if (view === 'smash') o.punch = max(0, .8 - lt * 3.2);
      this.clear(cam, r.people, few.map(w => this.body(w)));
    }
    r.hold = r.hold.filter(h => r.people[h[1]]); Object.assign(o, r); o.place ||= s.place; o.lights = this.light(o.place === 'call' ? 'hall' : o.place, k, safe, t);
    const wild = k * (1 - fix); if (S.shaky && !this.calm(t)) o.shake = wild * 1.15 * S.shaky; if (l.beat === 'climax') { o.shake = max(o.shake, .22); if (lt < .3) o.punch = max(o.punch, .55 - lt * 2); }
    if (s.whipped) o.whip = s.seed % 2 ? 1 : -1; o.k = k; o.fix = fix; o.safe = safe; o.tight = true; return o;
  }

  around(c, turn, up) { const dx = c.p[0] - c.look[0], dz = c.p[2] - c.look[2], [rx, rz] = ROOM[this.S.place], x = X[this.S.place]; return { ...c, p: [clamp(c.look[0] + dx * cos(turn) + dz * sin(turn), x - rx, x + rx), c.p[1] + up, min(rz, c.look[2] + dz * cos(turn) - dx * sin(turn))] }; }
  clear(cam, people, seen, close = .85) { // nobody stands between the camera and the one we are looking at
    const c = cam.p, ff = seen.map(n => people[n]).filter(Boolean); for (const [n, g] of Object.entries(people)) if (!seen.includes(n) && (hypot(g.at[0] - c[0], g.at[1] - c[2]) < close || ff.some(f => { const L = hypot(f.at[0] - c[0], f.at[1] - c[2]), u = ((g.at[0] - c[0]) * (f.at[0] - c[0]) + (g.at[1] - c[2]) * (f.at[1] - c[2])) / L, a = abs((g.at[0] - c[0]) * (f.at[1] - c[2]) - (g.at[1] - c[2]) * (f.at[0] - c[0])) / L; return u < L - .12 && a < .82 * u / L + .08; }))) delete people[n];
  }

  draw(t) {
    const s = this.shots.findLast(q => q.from <= t + 1e-6) || this.shots[0], lt = t - s.from, st = this.story, S = this.S, line = st.lines.find(l => t >= l.t0 && t < l.t1), loud = line ? this.loud(line, t - line.t0) : 0, o = this.compose(s, t), P = this.places, G = this.stage;
    this.lights(o.lights); const at = o.place; P.hall.visible = at === 'hall'; P.corridor.visible = at === 'corridor'; P.lift.visible = at === 'lift'; P.building.visible = false; G.kitchen.visible = at === 'kitchen';
    P.tube.material.emissiveIntensity = o.lights.tube || 0; P.cabin.material.emissiveIntensity = o.lights.cabin ?? 1.6; P.lamp.material.emissiveIntensity = 1 + 2 * (floor(t * 4) % 2); P.sofa.visible = !S.noSofa; P.sofa.position.set(-1.35, 0, -1.4); P.fridgeDoor.rotation.y = 0; P.fridgeLight.material.emissiveIntensity = 0;
    P.door.handle.rotation.z = S.crooks && !o.safe ? sin(t * 18) * .4 * max(0, o.k - .5) : 0; P.outDoor.handle.rotation.z = o.turnOut || 0; P.outDoor.hinge.rotation.y = S.open ? 1.75 : 0; P.door.bolt.position.x = -.86 - .07 * o.fix; P.lever.rotation.x = 2.6; P.liftLever.rotation.x = .1; P.liftL.position.x = -.41; P.liftR.position.x = .41; P.liftSign.material.emissiveIntensity = .8;
    if (G.blades) G.blades.rotation.z = t * 3; G.burner((i, n) => { const q = i / n * PI * 2; return S.burner && o.fix < .3 && { x: -.23 + cos(q) * .1, y: .13 + sin(t * 14 + i) * .008, z: sin(q) * .1, s: .07, h: .12, o: .8, c: 0x5aa8ff }; });
    for (const [n, q] of Object.entries(G.things)) { const on = S.things.includes(n), here = n === 'call' ? at === 'call' : at === S.place; q.g.visible = on && here; if (q.g.visible) q.set(t, o.k, n === 'call' && this.onCall(t) ? 0 : o.fix, n === 'call' ? this.talk('fraud', t)[0] : 0, t < this.hookEnd()); }
    for (const [n, p] of Object.entries(this.people)) { const q = o.people[n]; if (!q) { p.hide(); continue; } const [m, round] = n === 'short' ? [0, 0] : this.talk(n, t); p.set({ ...q, time: t, talk: m, round, dark: S.night && !o.safe ? .12 : 0 }); }
    this.scene.updateMatrixWorld(true); this.carry(o.hold); this.shoot(o, t);
    const g = this.g; g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.fillStyle = '#05060f'; g.fillRect(0, 0, W, H);
    if (o.whip && lt < .2) { const k = 1 - ease(lt / .2), dx = o.whip * W * .55 * k; for (let i = 0; i < 9; i++) { g.globalAlpha = 1 / (i + 1); g.drawImage(this.r.domElement, dx - o.whip * i * 34 * k - W * .02, -H * .02, W * 1.04, H * 1.04); } g.globalAlpha = 1; } else g.drawImage(this.r.domElement, 0, 0);
    this.words(g, t, o, line);
  }

  carry(hold) {
    for (const g of Object.values(this.props)) if (g) g.visible = false;
    for (const [prop, who, right, up, front] of hold) { const g = this.props[prop]; if (!g) continue; g.visible = true; g.position.copy(this.people[who].handPos(right)); const y = V(up).normalize(); if (front) { const z = V(front); z.addScaledVector(y, -z.dot(y)).normalize(); g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(y, z), y, z)); } else g.quaternion.setFromUnitVectors(V([0, 1, 0]), y); }
  }
  shoot(o, t) {
    const c = o.cam, n = .01, sh = (o.shake || 0) * .045; this.cam.fov = c.fov * (1 - (o.punch || 0) * .12); this.cam.near = .05;
    this.cam.position.set(c.p[0] + sin(t * 1.3) * n + sin(t * 61) * sh, c.p[1] + sin(t * 1.7 + 1) * n + sin(t * 53) * sh, c.p[2]); this.cam.lookAt(c.look[0] + sin(t * .9) * n, c.look[1] + cos(t * 1.1) * n, c.look[2]); this.cam.rotateZ(sin(t * .7) * .006 + sin(t * 47) * sh * .4); this.cam.setViewOffset(W, H, 0, t < this.hookEnd() ? -190 : -40, W, H); this.cam.updateProjectionMatrix(); this.r.render(this.scene, this.cam);
  }
  hookEnd() { return this.story.lines[min(2, this.story.lines.length - 1)].t0; }

  // ---------- everything written on the screen ----------
  words(g, t, o, line) {
    const st = this.story, F = '"Baloo 2", "Noto Color Emoji", "Segoe UI Black", sans-serif', box = (x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); }, fit = (s, size, wide) => { g.font = `800 ${size}px ${F}`; while (g.measureText(s).width > wide && size > 24) { size -= 3; g.font = `800 ${size}px ${F}`; } return size; };
    const big = (s, x, y, size, fill, stroke = 14, wide = 960) => { fit(s, size, wide); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = stroke; g.strokeStyle = '#0b0b14'; g.strokeText(s, x, y); g.fillStyle = fill; g.fillText(s, x, y); };
    const plate = (x, y, w, h, r, fill, edge, lw = 7) => { g.fillStyle = fill; box(x, y, w, h, r); g.fill(); g.lineWidth = lw; g.strokeStyle = edge; g.stroke(); };
    if (o.peep) { const r = 505 * o.peep; g.save(); g.beginPath(); g.rect(0, 0, W, H); g.moveTo(W / 2 + r, 960); g.arc(W / 2, 960, r, 0, 2 * PI, true); g.closePath(); g.fillStyle = '#030308'; g.fill('evenodd'); g.strokeStyle = '#8b6a2c'; g.lineWidth = 16; g.beginPath(); g.arc(W / 2, 960, r + 6, 0, 7); g.stroke(); g.restore(); }
    const v = g.createRadialGradient(W / 2, H * .46, H * .3, W / 2, H * .5, H * .66), bad = o.k * (1 - o.fix), red = bad > .7 ? (bad - .7) * (.7 + .5 * sin(t * 7)) : 0; v.addColorStop(0, 'rgba(0,0,10,0)'); v.addColorStop(1, `rgba(${floor(190 * min(1, red * 2.4))},0,14,.6)`); g.fillStyle = v; g.fillRect(0, 0, W, H);
    const hookEnd = this.hookEnd();
    if (t < hookEnd) { const k = .86 + .14 * pop(t / .28), out = clamp((hookEnd - t) / .16); g.save(); g.globalAlpha = out; g.translate(W / 2, 0); g.scale(k, k); g.translate(-W / 2, 0); big(st.hook[0], W / 2, 268, 92, '#fff', 20); big(st.hook[1], W / 2, 372, 124, '#ffe03b', 22); if (t > .9) { const q = pop((t - .9) / .3); g.translate(W / 2, 492); g.scale(q, q); const size = fit(st.question, 66, 780), w = g.measureText(st.question).width + 90; plate(-w / 2, -52, w, 104, 30, '#e0202b', '#fff'); g.font = `800 ${size}px ${F}`; g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(st.question, 0, 5); } g.restore(); }
    else { const k = pop((t - hookEnd) / .3), safe = o.safe, lv = bad; g.save(); g.translate(0, -60 * (1 - k)); g.globalAlpha = clamp(k); plate(130, 196, 820, 132, 36, 'rgba(10,12,28,.82)', safe ? '#37d67a' : lv > .7 && floor(t * 5) % 2 ? '#ff3b3b' : '#ffffff', 5); const head = safe ? st.brand || 'DHAMAKA HEIGHTS' : st.question; fit(head, 46, 760); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText(head, W / 2, 238); g.font = `800 32px ${F}`; g.textAlign = 'left'; g.fillStyle = safe ? '#37d67a' : '#ff6a5e'; g.fillText(safe ? st.done || 'SAFE!' : st.meter || 'KHATRA', 166, 292); const x0 = 318, w0 = 598; g.fillStyle = 'rgba(255,255,255,.2)'; box(x0, 278, w0, 26, 13); g.fill(); const e = g.createLinearGradient(x0, 0, x0 + w0, 0); e.addColorStop(0, '#37d67a'); e.addColorStop(.5, '#ffd23f'); e.addColorStop(1, '#ff2f2f'); g.fillStyle = safe ? '#37d67a' : e; box(x0, 278, max(26, w0 * (safe ? 1 : lv)), 26, 13); g.fill(); g.restore(); }
    // a comic word slams in on the big moments
    if (line?.sticker && line.beat !== 'recap' && t > hookEnd) { const q = t - line.t0 - .08; if (q > 0 && q < 1.5) { const k = pop(q / .22), a = clamp((1.5 - q) / .2); g.save(); g.globalAlpha = a; g.translate(W / 2, 452); g.rotate(-.06 + sin(t * 30) * .012 * (1 - clamp(q))); g.scale(k * 1.0, k); const size = fit(line.sticker, 96, 800), w = g.measureText(line.sticker).width + 80; plate(-w / 2, -66, w, 132, 26, '#ffe03b', '#0b0b14', 10); g.font = `800 ${size}px ${F}`; g.fillStyle = '#c0121f'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(line.sticker, 0, 6); g.restore(); } }
    if (line) { const ch = line.chunks.find(c => t < c[c.length - 1].b) || line.chunks[line.chunks.length - 1]; if (t >= ch[0].a - .02) { const k = pop((t - ch[0].a) / .14 * .9 + .1); let size = 92; const ws = ch.map(q => q.w); g.font = `800 ${size}px ${F}`; const wide = () => ws.reduce((a, w) => a + g.measureText(w).width, 0) + (ws.length - 1) * size * .27; while (wide() > 900) { size -= 4; g.font = `800 ${size}px ${F}`; } let x = W / 2 - wide() / 2; const y = 1395; g.textAlign = 'left'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.save(); g.translate(W / 2, y); g.scale(.82 + .18 * k, .82 + .18 * k); g.translate(-W / 2, -y); ch.forEach(q => { const on = t >= q.a && t < q.b; g.lineWidth = 24; g.strokeStyle = '#0b0b14'; g.strokeText(q.w, x, y); g.fillStyle = on ? COLORS[line.who] || '#ffe03b' : '#fff'; g.fillText(q.w, x, y); x += g.measureText(q.w).width + size * .27; }); g.restore(); } }
    // the things to remember, each one as it is said
    const m = st.lines.find(l => l.beat === 'recap'); if (m && st.recap && t > m.t0 && t < m.t1 + .15) st.recap.forEach(({ word, text, icon }, i) => { const q = (t - m.words[min(word, m.words.length - 1)].a) / .3; if (q < 0) return; const k = pop(q), y = 1088 + i * 98; g.save(); g.translate(W / 2 + (1 - k) * -700, y); plate(-425, -43, 850, 86, 26, 'rgba(9,14,34,.92)', '#37d67a', 6); fit(`${i + 1}. ${text}`, 56, 690); g.fillStyle = '#fff'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(`${i + 1}. ${text}`, -392, 5); g.font = `54px ${F}`; g.textAlign = 'right'; g.fillText(icon, 398, 4); g.restore(); });
    const a = st.lines.find(l => l.beat === 'ask'), end = st.lines.at(-1); if (a && t > a.t0 + .25 && t < (end === a ? st.end : a.t1 + .1)) { const d = a.t1 - a.t0; st.options.forEach((s, i) => { const from = a.t0 + d * (i ? .55 : .28); if (t < from) return; const k = pop((t - from) / .3); g.save(); g.translate(i ? 792 : 288, 1255); g.scale(k, k); g.rotate(sin(t * 5 + i * 3) * .02); plate(-232, -62, 464, 124, 34, i ? '#1d9e58' : '#e0202b', '#fff', 8); fit(`${'AB'[i]}  ${s}`, 60, 410); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(`${'AB'[i]}  ${s}`, 0, 5); g.restore(); }); if (t > a.t0 + d * .75) big('COMMENT KARO 👇', W / 2, 1535, 66, '#ffe03b'); }
    if (t > end.t0 + .35 && end !== a) { const k = pop((t - end.t0 - .35) / .35), press = max(0, sin((t - end.t0) * 4.2)) ** 10; g.save(); g.translate(W / 2, 1235); g.scale(k * (1 - press * .07), k * (1 - press * .07)); plate(-300, -56, 600, 112, 56, press > .4 ? '#a80f1a' : '#e0202b', '#fff', 7); g.font = `800 56px ${F}`; g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('🔔 SUBSCRIBE KARO', 0, 5); g.restore(); }
    if (o.punch > .7) { g.fillStyle = `rgba(255,255,255,${(o.punch - .7) * 1.2})`; g.fillRect(0, 0, W, H); }
  }
}
