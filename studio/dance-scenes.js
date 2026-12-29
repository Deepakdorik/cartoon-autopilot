// "That's NOT a Bunny!": a song to sing, clap, dance and guess along with. Every bar is one shot of two seconds, and every
// move, mouth and noise sits on the beat. The words and the tune are in songs/bunny.js; pictures, band and singers all read it.
import * as THREE from 'three';
import { lerp, ease, pop, clamp, mesh, paint } from './people.js';
import { R, mix, seg, lens, go, wob, burst, stream } from './tools.js';
import { sit, STARS, PARTY } from './munchy-scenes.js';
import { SONG } from './songs/bunny.js';

const { sin, cos, PI, abs, max, min, floor, exp } = Math;
export const BEAT = SONG.beat, BAR = 4 * BEAT; // 120 beats a minute

// ============================== the song ==============================
const FOUR = ['hamster', 'pig', 'bear', 'elephant'], FIVE = [...FOUR, 'hippo'];
const PARTS = Object.fromEntries(Object.entries(SONG.phrases).map(([name, [, parts]]) => [name, parts.split(' ')]));
export const NOTES = SONG.lines.flatMap(({ bar, who, up, notes }) => notes.map(([b, n, long, phrase, i]) => ({ t: bar * BAR + b * BEAT, bar, who, n: n + up, sec: long * BEAT, text: PARTS[phrase][i] })));

const WIDE = { "who's": .4, in: .45, the: .42, box: .9, we: .4, "don't": .6, know: .6, wig: .45, gle: .4, here: .5, go: .65, uh: .85, oh: .6, two: .4, long: .9, ears: .5, is: .45, it: .4, a: .6, bun: .85, ny: .45, hop: 1.05, three: .45, one: .75, "that's": 1.05, not: 1.0, "i'm": 1.05, hip: .55, po: .75, and: .9, i: 1.05, py: .45, stomp: 1.0, no: .8, that: 1.05 };
const wide = text => WIDE[text.toLowerCase().replace(/[^a-z']/g, '')] ?? .7;
const sing = (T, who) => { const n = NOTES.find(q => T >= q.t - .03 && T < q.t + q.sec && q.who.includes(who)); if (!n) return 0; const u = (T - n.t) / n.sec; return wide(n.text) * min(1, (u + .16) * 7) * min(1, (1 - u) * 5); };

// The words at the bottom, for whoever reads along: each one lights up when it is sung, and a small ball with bunny ears
// hops from word to word. No child has to read it.
const FONT = '"Baloo 2", "Segoe UI Black", "Arial Black", sans-serif';
function lyrics(g, T, W) {
  const line = SONG.lines.find(l => T >= l.bar * BAR && T < (l.bar + 1) * BAR); if (!line) return;
  const q = T - line.bar * BAR, list = NOTES.filter(n => n.bar === line.bar), first = max(0, list[0].t - line.bar * BAR - .3), k = pop((q - first) / .16) * (1 - ease((q - BAR + .1) / .1)); if (q < first || k <= .02) return;
  let size = line.big ? 150 : 108; const y = line.big ? 150 : 988, set = () => { g.font = `800 ${size}px ${FONT}`; g.textAlign = 'left'; g.textBaseline = 'middle'; g.lineJoin = 'round'; }; set();
  const words = list.map((n, i) => ({ ...n, s: n.text === 'Uh-' ? n.text : n.text.replace('-', ''), gap: i && !list[i - 1].text.endsWith('-') ? .34 : 0 })), length = () => words.reduce((x, w) => x + w.gap * size + g.measureText(w.s).width, 0);
  let all = length(); if (all > W - 220) { size *= (W - 220) / all; set(); all = length(); } let x = -all / 2; for (const w of words) { x += w.gap * size; w.x = x; w.w = g.measureText(w.s).width; x += w.w; }
  g.save(); g.translate(W / 2, y); g.scale(k, k); const up = w => { const a = clamp((T - w.t + .04) / .08); return a * exp(-max(0, T - w.t) * 5) * size * .14; };
  for (const [color, w] of [['#ffffff', .3], ['#2b2350', .16]]) { g.lineWidth = size * w; g.strokeStyle = color; for (const a of words) g.strokeText(a.s, a.x, -up(a)); }
  for (const a of words) { g.fillStyle = T >= a.t - .03 ? (line.big ? '#ff7ab8' : '#ffd21f') : '#ffffff'; g.fillText(a.s, a.x, -up(a)); }
  const i = words.findLastIndex(w => T >= w.t), from = words[max(0, i)], to = words[min(words.length - 1, i + 1)], mid = w => w.x + w.w / 2, span = max(.12, to.t - from.t), u = i < 0 ? 0 : clamp((T - from.t) / span), last = i === words.length - 1, bx = i < 0 ? mid(words[0]) : lerp(mid(from), mid(to), u), hop = i < 0 ? clamp((words[0].t - T) / .3) * 60 : last ? abs(sin((T - from.t) / BEAT * PI)) * 40 * exp(-(T - from.t) * 2) : sin(u * PI) * (34 + span * 90), r = size * .33, flat = 1 - .3 * exp(-(i < 0 ? 9 : T - from.t) * 18);
  if (!line.big) { g.translate(bx, -size * .62 - r - hop); g.scale(2 - flat, flat); const oval = (c, a, b, w, h, rot = 0) => { g.fillStyle = c; g.beginPath(); g.ellipse(a, b, w, h, rot, 0, 7); g.fill(); }; for (const [c, e] of [['#2b2350', r * .22], ['#ffffff', 0]]) { for (const s of [-1, 1]) oval(c, s * r * .42, -r * 1.35, r * .3 + e, r * .8 + e, s * .22); oval(c, 0, 0, r + e, r + e); } for (const s of [-1, 1]) { oval('#ff9ec4', s * r * .42, -r * 1.35, r * .15, r * .55, s * .22); oval('#2b2350', s * r * .36, -r * .08, r * .13, r * .18); oval('#ffb3d1', s * r * .62, r * .26, r * .17, r * .12); } oval('#ff5f9a', 0, r * .2, r * .13, r * .1); }
  g.restore();
}
// ============================== the dance ==============================
// b counts beats; every move snaps into its next pose exactly on the beat and then hangs there for a moment
const swing = b => { const i = floor(b), s = i % 2 ? 1 : -1; return lerp(-s, s, pop((b - i) * 2.6)); }, hit = b => exp(-(b - floor(b)) * 6), hopping = b => sin((b - floor(b)) * PI);
const CLAP = { l: [.05, .95, .5], r: [-.05, .95, .5] }, OPEN = { l: [.55, .95, .3], r: [-.55, .95, .3] }, UP = { l: [.5, 1.6, .1], r: [-.5, 1.6, .1] };
const between = (a, b, k) => ({ l: mix(a.l, b.l, k), r: mix(a.r, b.r, k) });
const clapAt = (b, times) => { let k = 1; for (const c of times) k = min(k, clamp(abs(b - c) * 5)); return between(CLAP, OPEN, ease(k)); };
const MOVE = {
  pump: b => { const s = swing(b), k = (s + 1) / 2; return { l: mix([.42, .5, .26], [.5, 1.68, .1], k), r: mix([-.5, 1.68, .1], [-.42, .5, .26], k), roll: s * .13, head: [0, s * .15, -s * .2], lift: hopping(b) * .1, sq: 1 - hit(b) * .14 + hopping(b) * .05, lf: [.17, max(0, -s) * .1, .04], rf: [-.17, max(0, s) * .1, .04] }; },
  sway: b => { const s = swing(b); return { l: [.42 + s * .24, 1.55, .12], r: [-.42 + s * .24, 1.55, .12], roll: -s * .16, head: [0, 0, s * .18], lift: hopping(b) * .07, sq: 1 - hit(b) * .13 }; },
  bum: b => { const s = swing(b * 2); return { turn: PI, l: [.44, .62, .1], r: [-.44, .62, .1], lean: s * .1, roll: s * .2, crouch: .06, pitch: .32, wag: 4, sq: 1 - hit(b * 2) * .1, head: [-.2, 0, -s * .25] }; },
  bunny: b => ({ l: [.15, 1.78 + sin(b * 12) * .03, .05], r: [-.15, 1.78 - sin(b * 12) * .03, .05], lift: hopping(b) * .42, sq: 1 - hit(b) * .2 + hopping(b) * .12, lf: [.13, hopping(b) * .1, .06], rf: [-.13, hopping(b) * .1, .06], head: [-.08, 0, swing(b) * .1] }),
  yes: () => ({ ...UP, head: [-.12, 0, 0] }),
  shrug: b => { const s = swing(b), k = hit(b); return { l: [.66, .92 + k * .16, .3], r: [-.66, .92 + k * .16, .3], roll: s * .1, head: [0, 0, s * .24], lift: hopping(b) * .06, sq: 1 - k * .12 }; },
};
const HEAD = { hamster: 1.12, pig: 1.2, bear: 1.2, elephant: 1.1, hippo: 1.15 }, TALL = { hamster: 1.75, pig: 1.05, bear: 1, elephant: 1, hippo: 1.35 };
const TRUNK = [[.13, -.07, .34], [.36, -.08, .42], [.52, .1, .34]]; // up and to the side, so that we can see the elephant sing
const GLAD = { pupil: 1.32, eye: 1.16, lid: -.08, brow: -.25, lift: .04 };
const act = (T, who, at, move, more = {}) => { const open = sing(T, who), o = { at, scale: TALL[who], bigHead: HEAD[who], ears: .8, face: 'happy', open, turn: -at[0] * .09, ...move, ...more, ...(more.open === undefined && open ? { open } : {}) }; if (o.face === 'love') { o.face = 'happy'; o.f = { ...GLAD, ...(o.f || {}) }; } if (who === 'elephant' && (o.open || 0) > .12 && !o.trunk) o.trunk = TRUNK; return o; };
const PLACE = { hamster: [-.62, .82], pig: [.68, .78], elephant: [-1.48, -.35], bear: [1.5, -.35], hippo: [0, -.62] };
const all = (T, who, f) => Object.fromEntries(who.map((w, i) => [w, act(T, w, PLACE[w], f(w, i))]));

// ============================== the things ==============================
const G = p => { const g = new THREE.Group(); if (p) p.add(g); return g; }, own = (color, more = {}) => new THREE.MeshStandardMaterial({ color, roughness: .6, ...more }), black = () => new THREE.MeshBasicMaterial({ color: 0x1b0f2e });
const egg = (m, p, x, y, z, a, b, c) => { const o = mesh(new THREE.SphereGeometry(1, 26, 18), m, p, x, y, z); o.scale.set(a, b, c); return o; };
const dots = () => own(0xffffff, { map: paint(256, 256, q => { q.fillStyle = '#ff4f9a'; q.fillRect(0, 0, 256, 256); q.fillStyle = '#ffffff'; for (const [x, y] of [[64, 64], [192, 64], [128, 128], [64, 192], [192, 192], [0, 128], [256, 128], [128, 0], [128, 256]]) { q.beginPath(); q.arc(x, y, 17, 0, 7); q.fill(); } }) });
const BOW = 0xffd21f;
export const EXTRA = {
  box: () => { // a present, one unit wide, that can rattle, peek and open
    const g = G(), skin = dots(), gold = own(BOW, { roughness: .35 }); mesh(new THREE.BoxGeometry(1, .8, 1), skin, g, 0, .4, 0); mesh(new THREE.BoxGeometry(.17, .81, 1.02), gold, g, 0, .4, 0); mesh(new THREE.BoxGeometry(1.02, .81, .17), gold, g, 0, .4, 0);
    const dark = mesh(new THREE.BoxGeometry(.94, 1, .94), black(), g, 0, .8, 0); dark.castShadow = false; const eyes = [-1, 1].map(k => { const e = G(g); egg(new THREE.MeshBasicMaterial({ color: 0xffffff }), e, 0, 0, 0, .095, .11, .03); const p = egg(black(), e, 0, 0, .025, .05, .06, .02); egg(new THREE.MeshBasicMaterial({ color: 0xffffff }), e, .02, .03, .045, .016, .018, .008); e.position.x = k * .14; return { e, p }; });
    const lid = G(g); mesh(new THREE.BoxGeometry(1.12, .2, 1.12), skin, lid, 0, .1, .56); mesh(new THREE.BoxGeometry(.17, .21, 1.14), gold, lid, 0, .1, .56); mesh(new THREE.BoxGeometry(1.14, .21, .17), gold, lid, 0, .1, .56); for (const k of [-1, 1]) { const b = mesh(new THREE.TorusGeometry(.13, .055, 12, 26), gold, lid, k * .15, .3, .56); b.scale.set(1.15, .85, 1); b.rotation.z = k * .5; } egg(gold, lid, 0, .25, .56, .08, .08, .08);
    g.userData.pose = p => { const gap = p.gap || 0; lid.visible = p.lid !== false; lid.position.set(0, .8 + gap, -.56); lid.rotation.x = -(p.open || 0); dark.visible = gap > .01 || p.open > 0; dark.scale.y = max(.02, gap); dark.position.y = .8 + gap / 2; eyes.forEach(({ e, p: q }) => { e.visible = gap > .1; e.position.y = .8 + gap / 2; e.position.z = .475; e.scale.y = max(.06, 1 - (p.shut || 0)); q.position.x = (p.look || 0) * .04; }); }; return g; },
  panel: () => { const g = G(); mesh(new THREE.BoxGeometry(1, .8, .07), dots(), g, 0, 0, 0); mesh(new THREE.BoxGeometry(.17, .81, .09), own(BOW, { roughness: .35 }), g, 0, 0, 0); return g; },
  ears: () => { // two long ears; only later do we see that they are a headband
    const g = G(), white = own(0xfffafc), pink = own(0xff9ec4), list = [-1, 1].map(k => { const e = G(g); egg(white, e, 0, .36, 0, .115, .4, .07); egg(pink, e, 0, .36, .045, .062, .29, .035); e.position.x = k * .17; return e; }), band = mesh(new THREE.TorusGeometry(.3, .03, 10, 30, PI), own(0xff4f9a), g, 0, -.26, 0);
    g.userData.pose = p => { band.visible = !!p.band; list.forEach((e, i) => { const k = i ? 1 : -1, u = p.up?.[i] ?? 1; e.visible = u > .02; e.scale.set(1, max(.02, u), 1); e.rotation.z = -k * .16 + (p.wave || 0) * (i ? 1 : -1) + (p.bend || 0); }); }; return g; },
  floor: () => { // a round dance floor: its pieces light up on the beat
    const g = G(), c = [0xff4f7b, 0xff9f2e, 0xffe14d, 0x57d977, 0x3fb8ff, 0xa06bff], rim = mesh(new THREE.CylinderGeometry(1.04, 1.06, .05, 80), own(0xffffff, { roughness: .3 }), g, 0, 0, 0), tiles = []; rim.receiveShadow = true;
    for (let r = 0; r < 3; r++) for (let i = 0; i < 18; i++) { const s = new THREE.RingGeometry(r / 3 + .008, (r + 1) / 3 - .008, 8, 1, i / 18 * PI * 2 + .012, PI / 9 - .024), m = new THREE.Mesh(s, own(c[(i + r * 2) % 6], { roughness: .3, emissive: c[(i + r * 2) % 6], emissiveIntensity: .1 })); m.rotation.x = -PI / 2; m.position.y = .028; m.receiveShadow = true; g.add(m); tiles.push([m.material, i + r]); }
    g.userData.pose = p => { const b = floor(p.beat || 0), k = hit(p.beat || 0); for (const [m, i] of tiles) m.emissiveIntensity = (i + b) % 3 === 0 ? .25 + .55 * k : .06; }; return g; },
  tail: () => { // a striped tail in the shape of a question mark
    const g = G(), c = new THREE.CatmullRomCurve3([[0, 0, 0], [0, .3, 0], [.06, .5, 0], [.24, .68, 0], [.22, .92, 0], [0, 1.0, 0], [-.2, .88, 0]].map(a => new THREE.Vector3(...a))), m = own(0xffffff, { map: paint(32, 256, q => { for (let i = 0; i < 12; i++) { q.fillStyle = i % 2 ? '#ffe14d' : '#28a745'; q.fillRect(0, i * 22, 32, 22); } }) }); m.map.rotation = PI / 2; mesh(new THREE.TubeGeometry(c, 60, .065, 14), m, g); egg(own(0x28a745), g, -.2, .88, 0, .075, .075, .075); return g; },
};

// ============================== the bars ==============================
const shot = (name, cues, draw) => ({ d: BAR, name, cues, draw });
const bar = (n, name, cues, draw) => shot(name, cues, (C, t) => draw(C, t, t / BEAT, n * BAR + t));
const disco = (b, more = {}) => ({ w: 'candy', set: 'open', clear: 'pond', tree: false, apples: false, punch: hit(b) * .28, room: 3, soft: .55, ...more }), stage = b => ({ floor: { at: [0, .012, .1], s: [2.5, 1, 1.72], beat: b } });
const lawn = (more = {}) => ({ w: 'meadow', set: 'open', room: 2.4, soft: .7, ...more });
const paper = (t, from, p, n = 46, v = 4) => burst(t, from, n, p, { k: 'bit', s: .07, v, life: 1.7, g: 5, up: 2.3, c: PARTY }), sparks = (t, from, p, n = 12, v = 1.6) => burst(t, from, n, p, { k: 'star', s: .09, v, life: .55, c: STARS, seed: 4 });
const HATS = C => { const h = C.cast.hippo.top(); return [h.x, h.y - .1, h.z]; };
const WATCH = { hamster: [-1.12, .62], pig: [1.2, .62], elephant: [-1.95, -.35], bear: [1.95, -.35] }, toBox = { hamster: .75, pig: -.75, elephant: .7, bear: -.7 };
const watching = (T, f) => Object.fromEntries(FOUR.map((w, i) => [w, act(T, w, WATCH[w], {}, { turn: toBox[w], ...f(w, i) })]));

const opening = [
  bar(0, 'peek', [[0, 'rattle'], [.25, 'rattle'], [.5, 'rattle'], [.75, 'rattle'], [1, 'boing'], [1, 'word', 'BOING!', '#ffd21f', 200, 440, 210], [1.02, 'hamster', 'cheer', .7], [1.5, 'pop', 700]], (C, t, b) => { const out = seg(t, .97, 1.2), k = pop(out), sh = t < 1 ? wob(t % .25, 0, 60, 12) * .09 : 0; return disco(b, {
    cam: go(lens([0, 1.25, 4.1], [0, .98, .4], 31), lens([0, 1.3, 3.9], [0, 1.16, .7], 32), ease(seg(t, .92, 1.15))), punch: t < 1 ? hit(b * 2) * .15 : max(0, 1 - (t - 1) * 3) * .8, lines: t > 1 && t < 1.4 ? .8 : 0,
    cast: { hamster: out ? act(0, 'hamster', [0, lerp(0, .95, ease(out))], {}, { y: sin(out * PI) * .32 + (out < 1 ? .1 : 0), face: 'love', open: 1.15, scale: lerp(1, 1.9, k), turn: 0, ...between(OPEN, UP, .5 + sin(t * 24) * .3), roll: sin(t * 16) * .08, sq: 1 + (1 - out) * .3 - wob(t, 1.2, 26, 7) * .14 }) : null },
    things: { ...stage(b), box: { at: [0, .03, -.1], s: 1.3, rot: sh, gap: t < 1 ? .3 + abs(sh) : 0, look: t < .5 ? -1 : 1, shut: t > .44 && t < .54 ? 1 : 0, open: out * 2 } }, bits: () => [...paper(t, 1, [0, 1, 0]), ...sparks(t, 1, [0, 1.3, .6])] }); }),
  bar(1, 'solo', [], (C, t, b, T) => { const jump = b >= 2 ? hopping(b) * .7 : 0; return disco(b, {
    cam: lens([swing(b) * .06, 1.2, 2.75], [0, 1.06, 0], 31),
    cast: { hamster: act(T, 'hamster', [0, jump * .5], b < 2 ? MOVE.sway(b) : { ...between(OPEN, UP, .4 + jump * .6), lift: jump * .16, sq: 1 - hit(b) * .2 + jump * .1, roll: (b < 3 ? -1 : 1) * jump * .2 }, { turn: 0, face: b >= 2 ? 'love' : 'happy' }) },
    things: stage(b), bits: () => [...sparks(t, 1, [-.5, 1.3, .2]), ...sparks(t, 1.5, [.5, 1.3, .2])] }); }),
  bar(2, 'answer', [[0, 'pop', 500], [.25, 'pop', 420], [.5, 'pop', 340]], (C, t, b, T) => { const who = ['pig', 'bear', 'elephant'], x = [-1.15, .02, 1.22]; return disco(b, {
    cam: go(lens([0, 1.5, 4.5], [0, 1.32, 0], 31), lens([0, 1.45, 4.1], [0, 1.3, 0], 31), ease(t / 2)),
    cast: Object.fromEntries(who.map((w, i) => { const u = pop(seg(b, i * .5 - .08, i * .5 + .34)); return [w, act(T, w, [x[i], 0], b < 2.5 ? MOVE.shrug(b) : clapAt(b, [3, 3.5]), { turn: 0, y: -2.1 * (1 - u), noSpot: true, face: b > 2.5 ? 'happy' : 'love', sq: 1 - hit(b) * .1 + (1 - u) * .2 })]; })),
    things: stage(b), bits: () => [3, 3.5].flatMap((c, k) => x.flatMap((q, i) => sparks(t, c * BEAT, [q, .72, .8], 6, .9 + k * .2).map(s => ({ ...s, s: s.s * (1 - i * .05) })))) }); }),
  bar(3, 'dance', [], (C, t, b, T) => disco(b, { cam: go(lens([-.9, 1.2, 5.3], [0, 1.08, .1], 33), lens([.8, 1.2, 4.8], [0, 1.08, .1], 33), t / 2), cast: all(T, FOUR, (w, i) => MOVE.pump(b + (i % 2))), things: stage(b), bits: () => stream(t + 1, 0, 9, 12, 1.4, (u, i) => ({ k: i % 3 ? 'star' : 'heart', p: [(R(i) - .5) * 5, .4 + u * 2.4, -.9], s: .09 * sin(u * PI), c: PARTY[i % 5], r: u * 4 + i, a: 1 })) })),
  bar(4, 'wiggle', [[0, 'squeaks', .95], [1, 'whoosh', .3]], (C, t, b, T) => { const back = b < 2, u = ease(seg(b, 1.85, 2.2)), j = b >= 3 ? sin(clamp(b - 3) * PI) : 0; return disco(b, {
    cam: go(lens([0, 1.05, 4.5], [0, .85, .1], 33), lens([0, 1.25, 5.7], [0, 1.4, .1], 34), ease(seg(b, 1.8, 2.3))), cast: all(T, FOUR, () => back ? { ...MOVE.bum(b), turn: PI * (1 - u) } : { ...between(OPEN, UP, b >= 3 ? 1 : .35), lift: j * .6, turn: 0, sq: 1 - hit(b) * .18 + j * .1, face: 'love' }), things: stage(b), bits: () => [...paper(t, 1.5, [0, 1.6, -.3], 50, 5)] }); }),
];

const guess = [
  bar(5, 'thud', [[.1, 'slideDown', .38], [.5, 'stomp'], [1, 'creak', .3]], (C, t, b, T) => { const y = 5 * (1 - seg(t, .06, .5) ** 2), after = t - .5, up = after > 0 ? sin(clamp(after / .36) * PI) : 0; return lawn({
    cam: go(lens([0, 1.5, 6.6], [0, 1.2, 0], 36), lens([0, 1.35, 5.9], [0, 1.22, 0], 36), ease(t / 2)), shake: max(0, 1.5 - after * 4) * (after > 0),
    cast: watching(T, (w, i) => ({ lift: up * (.45 + i * .05), face: t < .42 ? 'happy' : after < .5 ? 'shocked' : 'blank', f: after > .5 ? { look: [toBox[w] > 0 ? .5 : -.5, 0], eye: 1.15 } : t < .42 ? { look: [0, .9] } : {}, ...(after > 0 && after < .5 ? OPEN : {}), turn: after > .45 ? toBox[w] : toBox[w] * .3, head: [t < .42 ? -.3 : .05, 0, 0], sq: 1 - wob(t, .86, 24, 7) * .15 })),
    things: { box: { at: [0, y, 0], s: [1.45 * (1 + max(0, wob(t, .5, 24, 7)) * .25), 1.45 * (1 - wob(t, .5, 24, 7) * .28), 1.45], rot: t > 1.1 ? wob((t - 1.1) % .5, 0, 44, 9) * .07 : 0 } }, bits: () => [...burst(t, .5, 22, [0, .05, .1], { s: .1, v: 3.4, life: .5, up: .15, grow: .9, c: 0xffffff }), ...burst(t, .5, 12, [0, .1, .4], { k: 'bit', s: .05, v: 2.4, life: .8, g: 5, up: 1.6, c: C.M('meadow').look.grass })] }); }),
  bar(6, 'ears', [[0, 'boing'], [.5, 'boing'], [1, 'squeaks', .9]], (C, t, b, T) => { const e = [pop(seg(b, 0, .4)), pop(seg(b, 1, 1.4))], w = b > 2 ? sin(b * PI * 2) * .3 : 0, lean = ease(seg(b, .3, 1.2)); return lawn({
    cam: go(lens([0, 1.7, 4.6], [0, 1.42, 0], 32), lens([0, 1.7, 4.0], [0, 1.5, 0], 32), ease(t / 2)), punch: hit(b) * .2 * (b < 2),
    cast: { hamster: act(T, 'hamster', [lerp(-1.9, -1.12, lean), .35], {}, { turn: .55, y: .25, noSpot: true, face: 'happy', f: { look: [.5, .55], eye: 1.12 }, head: [-.2, 0, w * .5], l: [.25, .7, .3], r: [-.25, .7, .3] }), pig: act(0, 'pig', [lerp(2.1, 1.28, lean), .1], {}, { turn: -.5, face: b > 2 ? 'love' : 'blank', f: { look: [-.5, .45] }, open: b > 2 ? .4 : .05, head: [-.15, 0, w * .5], l: [.25, .8, .3], r: [-.25, .8, .3] }) },
    things: { box: { at: [0, 0, 0], s: 1.45, open: .62 + hit(b) * .12, rot: wob(t % .5, 0, 40, 10) * .04 }, ears: { at: [0, 1.08, .28], s: 1.25, up: e, wave: w } }, bits: () => [...sparks(t, 0, [-.2, 1.9, .3], 7, 1), ...sparks(t, .5, [.2, 1.9, .3], 7, 1)] }); }),
  bar(7, 'isit', [[0, 'pop', 420], [1, 'pop', 520]], (C, t, b, T) => { const second = b >= 2, pair = second ? ['bear', 'elephant'] : ['hamster', 'pig'], X = second ? { bear: -.68, elephant: .74 } : { hamster: -.62, pig: .66 }, high = second ? 1.2 : 1.02; return lawn({ // they ask the child who is watching
    cam: { ...lens([swing(b) * .05, high + .1, 3.3], [0, high, 0], 33), roll: (second ? -1 : 1) * .05 }, punch: hit(b) * .3,
    cast: Object.fromEntries(pair.map((w, i) => [w, act(T, w, [X[w], .5], MOVE.shrug(b + i), { turn: 0, y: 0, face: 'happy', f: { look: [0, 0], eye: 1.14, brow: .2 }, ...(w === 'hamster' ? { y: .16, noSpot: true } : {}) })])),
    things: { box: { at: [0, 0, -1.5], s: 1.7, open: .62 }, ears: { at: [0, 1.27 + hopping(b) * .1, -1.2], s: 1.45, wave: swing(b) * .2 } } }); }),
  bar(8, 'hop', [[0, 'boing'], [.5, 'boing'], [1, 'boing'], [1.5, 'boing']], (C, t, b, T) => lawn({
    cam: go(lens([1.0, 1.2, 6.4], [0, 1.12, 0], 34), lens([-.6, 1.2, 5.9], [0, 1.12, 0], 34), t / 2), punch: hit(b) * .2, cast: Object.fromEntries(FOUR.map((w, i) => [w, act(T, w, WATCH[w], MOVE.bunny(b), { turn: toBox[w] * .2, face: 'happy' })])),
    things: { box: { at: [0, 0, -.2], s: 1.45, open: .62, rot: swing(b) * .03 }, ears: { at: [0, 1.08 + hopping(b) * .12, .08], s: 1.25, wave: swing(b) * .14 } }, bits: () => [0, .5, 1, 1.5].flatMap(c => FOUR.flatMap((w, i) => burst(t, c, 4, [WATCH[w][0], .05, WATCH[w][1]], { s: .07, v: 1, life: .4, seed: i }))) })),
  bar(9, 'roll', [[0, 'drumroll', 1.9], [.2, 'creak', 1.5], [0, 'word', '3', '#ff7ab8', 300, 300, 250, .46], [.5, 'word', '2', '#ffd21f', 300, 1620, 250, .46], [1, 'word', '1', '#6be36b', 340, 300, 260, .8]], (C, t, b, T) => { const u = t / 2, s = 1.45 * (1 + u * .25), n = sin(t * 52) * (.02 + u * .07); return lawn({
    cam: go(lens([0, 1.45, 5.6], [0, 1.0, 0], 34), lens([0, 1.35, 3.7], [0, 1.0, 0], 34), ease(u)), shake: u * .8, cast: watching(T, (w, i) => ({ at: [WATCH[w][0] * (1 + u * .12), WATCH[w][1] - .5], face: 'shocked', l: [.13, 1.12, .42], r: [-.13, 1.12, .42], turn: toBox[w] * .7, roll: sin(t * 50 + i) * .02, crouch: u * .1, f: { look: [toBox[w] > 0 ? .6 : -.6, 0] } })),
    things: { box: { at: [n * .5, 0, 0], s: [s * (1 + n + u * .14), s * (1 - n), s * (1 + u * .1)], rot: n * .9, gap: .05 + abs(n) * 1.4 } }, bits: () => stream(t, .2, 2, 16, .5, (q, i) => ({ k: 'puff', p: [(R(i) - .5) * 1.6 * (1 + q), 1.35 + q * .5, .7], s: .05 + q * .1, a: .8 * (1 - q) })) }); }),
  bar(10, 'pop', [[0, 'cork'], [0, 'splat'], [.02, 'word', 'POP!', '#ff7ab8', 250, 370, 210], [1.0, 'blink'], [1.42, 'blink']], (C, t) => { const k = pop(seg(t, 0, .3)), fly = clamp(t / .9), still = t > .85, blink = (t > 1 && t < 1.1) || (t > 1.42 && t < 1.52); return lawn({
    cam: go(lens([0, 1.35, 4.6], [0, 1.25, 0], 36), lens([0, 1.45, 6.2], [0, 1.28, 0], 36), ease(seg(t, 0, .35))), shake: max(0, 2 - t * 4), lines: t < .5 ? .9 : 0,
    cast: { ...watching(0, (w, i) => { const f = ease(seg(t, 0, .35)); return { ...sit(), at: [WATCH[w][0] * (1 + .12 * f), WATCH[w][1]], turn: toBox[w] * .85, face: 'shocked', open: still ? .95 : 1.2, l: [.45, .3 + (1 - f), .1], r: [-.45, .3 + (1 - f), .1], lift: sin(f * PI) * .5, f: { look: [toBox[w] > 0 ? .6 : -.6, .35], pupil: .45 }, sq: 1 - wob(t, .35, 24, 7) * .15, head: [-.15, 0, 0], ears: 1, tip: 0, seed: i }; }),
      hippo: act(0, 'hippo', [0, 0], {}, { scale: TALL.hippo * lerp(.35, 1, k), turn: 0, face: 'love', f: blink ? { lid: 1 } : {}, open: 0, ...between(OPEN, UP, still ? 0 : .8), sq: 1 - wob(t, .28, 22, 6) * .2, tongue: 0 }) },
    things: () => ({ ears: { at: HATS(C), s: 1.15, band: 1, wave: wob(t, .2, 18, 4) * .4 }, panel: fly < 1 ? [[-1, .3], [1, .2], [-.55, .9], [.6, 1], [.05, 1.3]].map(([x, y], i) => ({ at: [x * (.6 + fly * 4.4), .7 + y * fly * 4.5 - fly * fly * 3.4, .3 + fly * (i % 2 ? 2 : -1)], turn: t * 9 + i, rot: t * 7 * (i % 2 ? 1 : -1), s: 1.3 })) : [] }), bits: () => [...paper(t, 0, [0, 1.2, .2], 60, 6), ...burst(t, 0, 20, [0, .3, 0], { s: .16, v: 6, life: .42, up: .3 }), ...sparks(t, .02, [0, 1.8, .6], 14, 3)] }); }),
  bar(11, 'not', [[0, 'stomp'], [.5, 'stomp'], [1.5, 'stomp']], (C, t, b, T) => { const X = { elephant: [-2.0, -.25], hamster: [-1.15, .75], pig: [1.2, .7], bear: [2.05, -.25] }, s = swing(b); return lawn({ // the joke of the whole song, sung straight at the viewer
    cam: go(lens([0, 1.5, 6.2], [0, 1.66, 0], 37), lens([0, 1.5, 5.8], [0, 1.66, 0], 37), ease(t / 2)), punch: hit(b) * .45, shake: hit(b) * .5 * (b < 2 || b > 3),
    cast: { ...Object.fromEntries(FOUR.map((w, i) => { const left = X[w][0] < 0; return [w, act(T, w, X[w], { ...(left ? { l: [.95, .84, .3], r: [-.42, .5, .26] } : { l: [.42, .5, .26], r: [-.95, .84, .3] }), head: [0, sin(b * PI * 2) * .28, 0], lift: hopping(b) * .26, sq: 1 - hit(b) * .2 + hopping(b) * .08, roll: (left ? -1 : 1) * .05 * (1 + s) }, { turn: 0, face: 'happy', seed: i })]; })),
      hippo: act(T, 'hippo', [0, -.2], { l: [.3, .62, .4], r: [-.3, .62, .4], roll: s * .05, head: [.08, 0, s * .1], sq: 1 - hit(b) * .1 }, { turn: 0, face: 'happy', f: { look: [b < 2 ? -.6 : .6, .1], eye: 1.18, pupil: 1.2, brow: .25 }, open: 0 }) },
    things: () => ({ ears: { at: HATS(C), s: 1.15, band: 1, wave: hit(b) * .25, bend: s * .12 } }), bits: () => FOUR.flatMap((w, i) => [0, .5, 1.5].flatMap(c => burst(t, c, 4, [X[w][0], .05, X[w][1]], { s: .09, v: 1.4, life: .4, seed: i }))) }); }),
  bar(12, 'tiny', [], (C, t, b, T) => { const s = swing(b); return lawn({
    cam: go(lens([0, 2.05, 4.3], [0, 1.88, 0], 30), lens([0, 2.05, 3.8], [0, 1.9, 0], 30), ease(t / 2)), soft: 1,
    cast: { hippo: act(T, 'hippo', [0, 0], { l: [.14, .86, .5], r: [-.14, .86, .5], roll: s * .07, head: [.03, s * .1, s * .13], sq: 1 - hit(b) * .06 }, { turn: 0, face: 'love', f: { lid: b > 2.9 && b < 3.1 ? 1 : -.1, look: [s * .3, .1] }, open: min(.5, sing(T, 'hippo') * .55) }) },
    things: () => ({ ears: { at: HATS(C), s: 1.15, band: 1, wave: hit(b) * .22, bend: s * -.1 } }), bits: () => stream(t + 1, 0, 9, 7, 1.1, (u, i) => ({ k: 'heart', p: [(i % 2 ? 1 : -1) * (.85 + R(i) * .5), 1.35 + u * 1.1, .2], s: .085 * sin(u * PI), c: i % 3 ? 0xff5f8f : 0xffffff, a: 1 })) }); }),
  bar(13, 'faces', [[0, 'pop', 620], [.25, 'pop', 540], [.5, 'pop', 460], [.75, 'pop', 380]], (C, t, b, T) => { const X = { hamster: -2.25, pig: -.75, bear: .75, elephant: 2.3 }, i = min(3, floor(b * 2)), w = FOUR[i], near = b < 2, tall = { hamster: 1.07, pig: 1.22, bear: 1.34, elephant: 1.38 }[w], u = ease(seg(b, 2, 2.3)); return lawn({
    cam: near ? lens([X[w] + (i % 2 ? .1 : -.1), tall + .1, 2.7], [X[w], tall, 0], 31) : go(lens([X.elephant, 1.45, 2.8], [X.elephant, 1.35, 0], 31), lens([0, 1.45, 6.7], [0, 1.1, 0], 34), u), punch: near ? hit(b * 2) * .4 : hit(b) * .2,
    cast: Object.fromEntries(FOUR.map((q, j) => [q, act(T, q, [X[q], 0], b < 2.4 ? { ...OPEN, roll: (j % 2 ? 1 : -1) * .09, sq: 1 - hit(b * 2) * .12, head: [0, 0, (j % 2 ? -1 : 1) * .12] } : clapAt(b, [3, 3.5]), { turn: 0, face: near && j > i ? 'shocked' : 'love', lift: b > 2 ? hopping(b) * .1 : 0 })])), bits: () => [3, 3.5].flatMap(c => FOUR.flatMap(q => sparks(t, c * BEAT, [X[q], .72, .8], 6, 1))) }); }),
];

const finale = [
  bar(14, 'stomp', [[1, 'stomp'], [1.25, 'stomp'], [1.5, 'stomp']], (C, t, b, T) => { const f = b - floor(b), toss = sin(clamp(f / .85) * PI), boom = max(...[2, 2.5, 3].map(c => b >= c ? exp(-(b - c) * 7) : 0)); return disco(b, {
    cam: go(lens([.8, 1.0, 6.0], [0, 1.3, 0], 35), lens([-.6, 1.0, 5.6], [0, 1.3, 0], 35), t / 2), shake: boom * 1.1,
    cast: { ...all(T, FOUR, (w, i) => ({ ...MOVE.pump(b), lift: b >= 2 ? boom * .45 : toss * (.5 + (i % 2) * .16), roll: swing(b) * .22, face: 'love', ...between(OPEN, UP, .5 + swing(b + i) * .4) })), hippo: act(T, 'hippo', PLACE.hippo, { ...MOVE.pump(b), roll: swing(b) * .1, lift: b < 2 ? sin(clamp((f - .3) / .7) * PI) * .16 : (1 - boom) * .2, sq: 1 - (b < 2 ? hit(b) : boom) * .22 }) },
    things: () => ({ ...stage(b), ears: { at: HATS(C), s: 1.15, band: 1, wave: hit(b) * .3 } }), bits: () => [1, 1.25, 1.5].flatMap(c => burst(t, c, 12, [0, .08, .2], { s: .15, v: 2.6, life: .45, up: .2, c: 0xffffff })) }); }),
  bar(15, 'round', [[0, 'pop', 420], [.25, 'pop', 500], [.5, 'pop', 580], [.75, 'pop', 660]], (C, t, b, T) => { const order = ['elephant', 'hamster', 'pig', 'bear'], i = min(3, floor(b * 2)), w = order[i], near = b < 2, tall = { hamster: 1.07, pig: 1.22, bear: 1.34, elephant: 1.38 }[w], [x, z] = PLACE[w], j = b >= 3 ? sin(clamp(b - 3) * PI) : 0, cast = near ? { [w]: act(T, w, [x, z], { ...between(OPEN, UP, .6), roll: (i % 2 ? 1 : -1) * .14, sq: 1 - hit(b * 2) * .15 }, { turn: 0, face: 'love' }) } : all(T, FIVE, q => ({ ...between(OPEN, UP, b >= 3 ? 1 : .3), lift: j * (q === 'hippo' ? .4 : .8), turn: 0, head: [0, b < 3 ? sin((b - 2) * PI * 2) * .5 : 0, 0], sq: 1 - hit(b) * .18 + j * .1, face: 'love' })); return disco(b, {
    cam: near ? { ...lens([x, tall + .05, z + 2.35], [x, tall, z], 32), roll: (i % 2 ? 1 : -1) * .1 } : lens([0, 1.35, 6.6], [0, 1.62, 0], 35), punch: near ? hit(b * 2) * .5 : hit(b) * .3, cast,
    things: () => ({ ...stage(b), ...(near ? {} : { ears: { at: HATS(C), s: 1.15, band: 1, wave: hit(b) * .3 } }) }), bits: () => [...paper(t, 1, [-1.8, 1.4, -.6], 26, 5), ...paper(t, 1.5, [1.4, 1.6, -.6], 30, 5)] }); }),
  bar(16, 'again', [[.5, 'bonk'], [.98, 'creak', .25], [1.02, 'boing']], (C, t, b, T) => { const y = lerp(4.6, 0, seg(t, .1, .5) ** 2), on = t > .5, up = pop(seg(t, 1, 1.3)), sq = on ? wob(t, .5, 24, 6) : 0, look = { hamster: [.4, 1], pig: [-.4, 1], elephant: [.7, .7], bear: [-.7, .7] }; return disco(b, {
    cam: go(lens([0, 1.3, 6.3], [0, 1.5, 0], 35), lens([0, 2.0, 7.3], [0, 1.78, 0], 38), ease(seg(t, .7, 1.5))), punch: 0, shake: on ? max(0, .8 - (t - .5) * 3) : 0,
    cast: { ...all(T, FOUR, w => ({ ...(on ? OPEN : UP), turn: PLACE[w][0] * -.25, face: on ? (t > 1 ? 'love' : 'shocked') : 'love', f: on ? { look: look[w] } : {}, ...(b < 2.4 ? { open: on ? .5 : .9 } : {}), head: [on ? -.4 : -.1, 0, 0], sq: 1 - wob(t, 0, 24, 7) * .14 })), hippo: act(T, 'hippo', PLACE.hippo, { ...(on ? { l: [.44, .5, .2], r: [-.44, .5, .2] } : UP) }, { face: on ? (t < .95 ? 'dizzy' : 'blank') : 'love', f: t > .95 ? { look: [0, 1] } : {}, open: on ? 0 : .8, sq: 1 - sq * .25 }) },
    things: () => { const h = C.cast.hippo.top(), q = [h.x, h.y - .03 + y, h.z]; return { ...stage(b), box: { at: q, s: .78, open: up * 1.9, rot: on ? sq * .25 : .2 }, ...(up > 0 ? { tail: { at: [q[0], q[1] + .5, q[2] + .12], s: [1.35, 1.35 * up, 1.35], rot: sin(t * 13) * .12 } } : {}) }; }, bits: () => [...sparks(t, .5, [0, 2.6, .2], 12, 1.6), ...sparks(t, 1.02, [0, 3.0, .1], 8, 1.1)] }); }),
];

export const DANCE = {
  worlds: ['candy', 'meadow'], cast: { hamster: 'hamster', elephant: 'elephant', bear: 'bear', pig: 'pig', hippo: 'hippo' }, things: EXTRA, over: lyrics,
  parts: [{ name: 'opening', shots: opening }, { name: 'guess', shots: guess }, { name: 'finale', shots: finale }],
};
void cos;
