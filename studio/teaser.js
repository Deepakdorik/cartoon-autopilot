// A Short that makes people curious about a long story (episode.js): its best moments, drawn again for the phone, with the
// same recorded voices. It never tells who the thief is.
import { W, H, FPS } from './show.js';
import { Episode } from './episode.js';
import { person as sticker_, sticker, backdrop } from './cover.js';
import { clamp, lerp, ease, pop } from './people.js';

const { sin, tan, atan, PI, max } = Math, COLORS = { papa: '#ffd54a', kabir: '#5cc8ff', mummy: '#ff8fc4', dadi: '#ffe9c2', guard: '#9dbcff' };
// how the wide pictures fit the tall screen: how much more is seen from top to bottom, and where the camera looks (x, y)
const TALL = { heavy: [1.32, .4, .12], heavy2: [1.4, .1, .06], scare: [1.3, .03, .0], hand: [1.2, .08, -.03], one: [1.3, 0, .03], react: [1.35, .02, .03, -.3], sip: [1.3, .08, .02], specs: [1.75, -.07, .0], room: [1.3, 0, 0], peek: [1.2, -.12, .08], scream: [1.85, -.14, .02], charge: [1.35, -.03, .12], chase: [1.5, 0, .1], lights: [1.25, -.06, .1], card: [1.4, 0, .17] };

export class Teaser extends Episode {
  constructor(story, loud) {
    super(story, loud); const { T, E } = this, L = story.lines, V = v => this.shots.find(s => s.view === v), at = []; let t = 0;
    const cue = (pt, d, more = {}) => { at.push({ at: t, to: t + d, pt, ...more }); t += d; return at.at(-1); }, said = this.said = [], say = (n, t0) => { const l = L[n - 1], k = t0 - l.t0, words = l.words.map(w => ({ ...w, a: w.a + k, b: w.b + k })), chunks = []; let c = []; for (const w of words) { c.push(w); if (/[!?.]$/.test(w.w) || /,$/.test(w.w) && c.length > 1 || c.length === 4 || c.map(q => q.w).join(' ').length > 15) { chunks.push(c); c = []; } } if (c.length) { if (c.length === 1 && chunks.length && !/[!?.]$/.test(chunks.at(-1).at(-1).w)) chunks.at(-1).push(...c); else chunks.push(c); } said.push({ ...l, t0, t1: l.t1 + k, words, chunks }); return said.at(-1); };
    const play = (n, before, after, more) => { const c = cue(T(n) - before, E(n) - T(n) + before + after, more); say(n, c.at + before); return c; };
    { const c = cue(0, E(1) + .12); say(1, T(1)); this.first = c.to; } // the pot is heavy again
    play(3, .12, .12); { const s = V('hand'); this.drop = cue(s.from, 1.3).at + .87; } // a hand in the dark
    play(7, .1, .2); // a thief takes money, he does not bring any
    { const l = say(24, t + .12), half = l.words[4].a - .06; this.stamps = [[t + .3, half, 'SHAK 1'], [half + .22, l.t1 + .2, 'SHAK 2']]; cue(V('sip').from + .1, half - t, { shot: V('sip'), mute: 1 }); cue(V('specs').from, l.t1 + .2 - t, { shot: V('specs'), mute: 1 }); }
    { const c = play(28, .1, .2); this.third = [lerp(c.at, c.to, .42), c.to]; }
    this.midnightAt = cue(V('room').from, .94, { shot: V('room') }).at; play(29, .3, .1, { shot: V('peek') }); this.screamAt = t; play(31, .08, .02, { shot: V('scream') }); play(32, .22, .05); this.runAt = t; cue(this.chaseAt + .1, 1.0);
    { const s = V('lights'); this.litAt = t + .1; const c = play(35, .22, 3.1, { shot: { ...s, to: s.from + 4.6 } }); this.endAt = c.to - 3.0; }
    this.cues = at; this.cuts = at.slice(1).map(c => c.at); story.end = Math.round(t * FPS) / FPS;
  }
  pick(t) { return this.cue?.shot || super.pick(t); }
  talk(n, t) { return !this.cue?.mute && this.tt < this.endAt ? super.talk(n, t) : [0, 0]; }
  view(o, st, who, how) { super.view(o, st, who, { ...how, shift: 0 }); }
  compose(s, t) { const o = super.compose(s, t), c = o.cam, [k, x, y, dx = 0] = TALL[s.n === 28 ? 'card' : s.view] || [1.35, 0, 0]; o.cam = { p: [c.p[0] + x * .6 + dx, c.p[1] + y * .4, c.p[2]], look: [c.look[0] + x, c.look[1] + y, c.look[2]], fov: 2 * atan(tan(c.fov * PI / 360) * k) * 180 / PI }; if (s.view === 'chase') { const b = o.people, m = (b.papa.at[0] + b.dadi.at[0]) / 2; o.cam.look[0] = m; o.cam.p[0] = m * .5; } return o; }
  draw(t) { this.tt = t; this.cue = this.cues.findLast(c => c.at <= t + 1e-6) || this.cues[0]; super.draw(this.cue.pt + t - this.cue.at); }

  words(g, pt, o) {
    const t = this.tt, r = this.r.domElement; for (const b of this.cuts) { const d = t - b; if (d < -.1 || d > .17) continue; const z = d < 0 ? ease(1 + d / .1) : 1 - ease(d / .17); for (let i = 0; i < 5; i++) { const k = 1 + z * (.16 + i * .045); g.globalAlpha = 1 / (i + 1); g.drawImage(r, W / 2 * (1 - k), H / 2 * (1 - k), W * k, H * k); } g.globalAlpha = 1; } // a quick, soft zoom into the next moment
    const v = g.createRadialGradient(W / 2, H * .46, H * .34, W / 2, H * .5, H * .68); v.addColorStop(0, 'rgba(8,6,24,0)'); v.addColorStop(1, 'rgba(8,6,24,.45)'); g.fillStyle = v; g.fillRect(0, 0, W, H);
    const rows = (a, b, k, alpha, y = 250) => { g.save(); g.translate(W / 2, y); g.scale(k, k); g.translate(-W / 2, -y); this.write(g, [[a, '#ffffff']], W / 2, y, 112, { alpha }); this.write(g, [[b, '#ffd93b']], W / 2, y + 138, 150, { alpha }); g.restore(); };
    const q = 1 - ease((t - this.first + .22) / .2), [a, b] = this.story.hook; if (q > 0) rows(a, b, .92 + .08 * pop((t + .25) / .3), q);
    for (const [from, to, text] of this.stamps) if (t > from && t < to) { const k = pop((t - from) / .3), z = 1.6 - .6 * k; g.save(); g.globalAlpha = clamp((t - from) / .08); g.translate(W / 2, 330); g.rotate(-.08); g.scale(z, z); g.shadowColor = 'rgba(0,0,0,.4)'; g.shadowBlur = 26; g.shadowOffsetY = 8; g.fillStyle = '#fffdf5'; g.beginPath(); g.roundRect(-300, -105, 600, 210, 30); g.fill(); g.shadowColor = 'transparent'; g.lineWidth = 12; g.strokeStyle = '#c51d2b'; g.beginPath(); g.roundRect(-280, -85, 560, 170, 20); g.stroke(); g.fillStyle = '#c51d2b'; g.font = '800 150px "Baloo 2", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 0, 12); g.restore(); }
    { const [from, to] = this.third; if (t > from && t < to) { const k = pop((t - from) / .35); g.save(); g.translate(W / 2, 335); g.rotate(.06 + (1 - k) * .5); g.scale(k, k); this.card(g, this.photo.dadi, 'SHAK 3', 330); g.restore(); } }
    const line = this.said.find(l => t >= l.t0 && t < l.t1 + .05); if (line) { const c = line.chunks.find(p => t < p.at(-1).b) || line.chunks.at(-1), u = clamp((t - c[0].a + .05) / .09); if (u > 0) this.write(g, c.map(w => [w.w, t >= w.a && t < w.b ? COLORS[line.who] : '#ffffff']), W / 2, 1420 + (1 - ease(u)) * 14, 96, { wide: 900, alpha: ease(u) }); }
    const e = t - this.endAt; if (e > 0) { const k = pop(e / .32); rows('CHOR', 'KAUN THA?', k * (1 + .012 * sin(e * 5)), clamp(e / .1), 262); const k2 = pop((e - .55) / .32) * (e > .55 ? 1 : 0), push = 1 + .03 * max(0, sin(e * 5.2)); if (k2 > 0) { g.save(); g.translate(W / 2, 1385); g.scale(k2 * push, k2 * push); g.shadowColor = 'rgba(0,0,0,.4)'; g.shadowBlur = 30; g.fillStyle = '#e5202b'; g.beginPath(); g.roundRect(-430, -125, 860, 250, 60); g.fill(); g.shadowColor = 'transparent'; g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '800 104px "Baloo 2", sans-serif'; g.fillText('POORI KAHANI', 0, -44); g.font = '800 74px "Baloo 2", sans-serif'; g.fillStyle = '#ffe78a'; g.fillText('CHANNEL PAR DEKHO', 0, 62); g.restore(); } }
  }

  cover() { // the hand in the dark, and the boy who has just seen it
    const own = this.words; this.words = () => {}; this.compose = (s, t) => ({ ...Episode.prototype.compose.call(this, s, t), cam: { p: [-.1, 1.2, 1.7], look: [-.1, .86, .14], fov: 44 }, lampBoost: [0xffc070, 3.4, [-.1, 1.25, .8]] }); try { this.draw(this.drop - .15); } finally { delete this.compose; delete this.words; } void own;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); backdrop(g, this.canvas, .2); sticker(g, sticker_(this, 'kabirN', { x: 330, y: 1530, size: 430, turn: .15, face: [.0, -.3, -.2, -.1, -.1, 1.2, .9, .5], gaze: [1.6, 2.8, 4], pose: { r: [-.2, 1.1, .3], l: [.2, 1.1, .3], rAim: [.25, 1, 0], lAim: [-.25, 1, 0], rPalm: [.6, 0, -.6], lPalm: [-.6, 0, -.6], rGrip: .1, lGrip: .1, tilt: -.08 } }), 14);
    const [a, b] = this.story.cover || this.story.hook; g.save(); g.translate(W / 2, 300); g.rotate(-.03); this.write(g, [[a, '#ffffff']], 0, -40, 130, { wide: 940, edge: .26 }); this.write(g, [[b, '#ffe21f']], 0, 130, 200, { wide: 960, edge: .24 }); g.restore(); return c;
  }
}

// ---------- the sound: the voices again, and a small trailer tune ----------
import { band, loudness } from './sound.js';
import { instruments, voices } from './heart-sound.js';
export async function trailer(story, show) {
  const RATE = 48000, end = story.end, L = show.said, ac = new OfflineAudioContext(2, Math.round(end * RATE), RATE), B = band(ac, end, L), { tone, hiss, pizz, tuba, bell, boom, tick, beats, whoosh, popS, clunk, step, slide } = B, { strings, heart, dread } = instruments(ac, B), S = n => show.cues[n].at;
  voices(ac, B, L); const clink = (t, v = .16) => { tone(t, 2637, v, .5); tone(t + .01, 3951, v * .7, .4); tone(t + .02, 5274, v * .3, .25); }, sneak = (a, b, key = 0, gap = .25) => beats(a, b, gap, (t, i) => { const n = [50, 0, 57, 0, 56, 0, 57, 53, 50, 53, 0, 57, 50, 0, 56, 0][i % 16]; if (n) pizz(t, n + key, .2); if (i % 4 === 0) boom(t, .3); tick(t, i % 2 ? .016 : .034); });
  const mid = show.midnightAt, run = show.screamAt, lit = show.litAt;
  bell(.03, 81, .1); tone(0, 73, .4, .9, { to: 55 }); sneak(.05, S(2)); dread(.2, S(3), .018); heart(S(2), S(3) - .05, .5, .6); clink(show.drop, .24); clunk(show.drop, .24, 720);
  sneak(S(3), mid - .15, 3, .23); strings(S(4), mid, [50, 57, 62], .012, 1300, .6); for (const [a] of [...show.stamps, show.third]) { popS(a, 520); clunk(a + .04, .55, 260); boom(a + .04, .6, 90); }
  for (let k = 0; k < 3; k++) { tone(mid + .05 + k * .8, 196, .24, 1.6); tone(mid + .05 + k * .8, 588, .08, 1.0); } dread(mid, run, .026); heart(mid + .5, run - .1, .46, .75); tone(run - 1.1, 110, .05, 1.05, { type: 'sawtooth', to: 440, cut: 900, a: .9 });
  boom(run, 1, 80); tone(run, 1400, .05, .9, { to: 1900, a: .1 }); beats(run + .05, lit - .04, .145, (t, i) => { boom(t, i % 4 === 0 ? .55 : .2, i % 4 ? 140 : 95); if (i % 2 === 0) { tuba(t, [38, 45, 38, 44][(i >> 1) % 4], .22); pizz(t, [62, 65, 69, 74, 73, 69, 65, 68][(i >> 1) % 8], .17); } else pizz(t, [74, 77, 81, 80][(i >> 1) % 4], .07); tick(t, .05); }); beats(show.runAt, lit - .05, .125, (t, i) => step(t, i % 2 ? .13 : .2)); whoosh(show.runAt + .2, .4);
  slide(lit - .02, .5, false, .16); clunk(lit, .7, 1500); boom(lit + .02, .9, 76);
  { const a = show.endAt; boom(a, 1, 70); clunk(a, .5, 240); [50, 57, 62, 65].forEach(n => tone(a, B.N(n), .07, 1.5, { type: 'sawtooth', cut: 1400, a: .02, dest: B.music })); popS(a + .55, 620); [74, 77, 81, 86].forEach((n, i) => bell(a + .6 + i * .09, n, .09)); sneak(a + 1.1, end - .12, 0, .2); }
  for (const b of show.cuts) hiss(b - .14, .13, .3, { from: 700, to: 2600, q: .9, a: .12 });
  return loudness(await ac.startRendering(), L);
}
