// Music and sounds of the day the trunk opens: a counted surprise, a tiptoe tune under the stars, a happy morning,
// a fast race after a rolling cookie and a sleepy rock. Everything is made here from scratch.
import { band, loudness } from './sound.js';
const RATE = 48000, { random, max, min } = Math;

export async function jingle(story, show) {
  const end = story.end, L = story.lines, ac = new OfflineAudioContext(2, Math.round(end * RATE), RATE), B = band(ac, end, L), { room, hall, voice, music, N, tone, hiss, pizz, tuba, bell, boom, tick, pad, beats, whoosh, popS, clunk, slide } = B, line = id => L.find(l => l.id === id), shot = v => show.shots.find(s => s.view === v);
  for (const l of L) { const b = ac.createBuffer(1, l.pcm.length, RATE); b.copyToChannel(l.pcm, 0); const s = ac.createBufferSource(); s.buffer = b; s.connect(voice); s.connect(l.show === 'night' ? hall : room); s.start(l.t0); }

  // ---------- the tunes ----------
  const song = [79, 0, 76, 79, 0, 84, 0, 0, 81, 0, 77, 81, 0, 84, 0, 0, 79, 0, 76, 79, 0, 88, 86, 84, 83, 0, 79, 81, 83, 0, 0, 0], bass = [48, 53, 48, 55], chord = [[60, 64, 67], [60, 65, 69], [60, 64, 67], [59, 62, 67]];
  const whistle = (t, n, v = .07) => { tone(t, N(n) * .97, v, .19, { to: N(n), a: .02, dest: music }); tone(t + .01, N(n) * 2, v * .16, .12, { dest: music }); hiss(t, v * .1, .1, { from: 3200, to: 3000, q: 4, dest: music }); };
  const clap = (t, v) => { for (const d of [0, .011, .021]) hiss(t + d, v, .05, { from: 1600, to: 1300, q: 1.1, dest: music }); };
  const happy = (a, b, v = 1, step = .143, up = 0) => beats(a, b, step, (t, i) => { const bar = (i >> 3) % 4, k = i % 8, n = song[i % 32]; if (n) { whistle(t, n + up, .075 * v); pizz(t, n - 12 + up, .12 * v); } if (k === 0 || k === 4) tuba(t, bass[bar] + up - (k ? 5 : 0) - 12, .26 * v); if (k === 2 || k === 6) for (const c of chord[bar]) tone(t, N(c + up), .034 * v, .12, { type: 'triangle', dest: music }); if (k === 0 || k === 5) boom(t, .44 * v, 105); if (k === 4) clap(t, .17 * v); tick(t, k % 2 ? .05 * v : .028 * v); if (i % 64 === 0) bell(t, 84 + up, .1 * v); });
  const tiptoe = (a, b, v = 1) => beats(a, b, .2, (t, i) => { const n = [48, 0, 55, 0, 52, 0, 55, 57, 53, 0, 57, 0, 55, 0, 52, 50][i % 16]; if (n) pizz(t, n + 12, .15 * v); if (i % 4 === 0) { boom(t, .26 * v, 90); tuba(t, i % 8 ? 43 : 36, .13 * v); } tick(t, .022 * v); if (i % 16 === 14) bell(t, 84, .05 * v); });

  // ---------- "one, two, three" and the surprise ----------
  const pop = shot('pop'), say = (l, w) => l.words.find(q => q.w.toLowerCase().startsWith(w))?.a, one = line(1); beats(0, pop.from - .1, .3, (t, i) => { pizz(t, [48, 0, 51, 0, 50, 0, 51, 55][i % 8] || 43, i % 2 ? .05 : .16); if (i % 4 === 0) boom(t, .22, 80); }); pad(0, pop.from, [48, 55, 60], .013, 700);
  ['one', 'two', 'three'].forEach((w, i) => { const t = say(one, w); if (t == null) return; boom(t, .5 + i * .12, 90 + i * 12); clap(t, .12 + i * .05); bell(t, 72 + i * 4, .08); }); tone(.03, 520, .1, .2, { type: 'triangle', to: 880, a: .02 });
  { const t = pop.from + .06; slide(t, .3, true, .14); popS(t + .05, 420); for (const n of [60, 64, 67, 72, 76]) tone(t + .16, N(n), .1, .8, { type: 'triangle', dest: music }); [84, 88, 91, 96, 100].forEach((n, i) => bell(t + .18 + i * .06, n, .1)); boom(t + .16, .7, 95); for (let i = 0; i < 26; i++) hiss(t + .2 + i * .03, .05 * (1 - i / 30), .04, { from: 3000 + random() * 3000, to: 2500, q: 2 }); }
  const morning = shot('low').from; tiptoe(pop.from + .55, morning - .5);
  { const l = line(5), t = l.t0 + (l.t1 - l.t0) * .3; popS(t, 620); bell(t + .05, 84, .1); } { const l = line(6), t = l.t0 + (l.t1 - l.t0) * .3; [72, 76, 79].forEach((n, i) => { popS(t + i * .13, 480 + i * 120); bell(t + i * .13, n, .1); }); }
  { const l = line(7), t = l.t0 + (l.t1 - l.t0) * .3; for (let i = 0; i < 5; i++) { const q = shot('crumbs').from + .05 + i * .13; hiss(q, .24, .055, { from: 2600 - i * 200, to: 1100, q: .9 }); hiss(q + .03, .14, .05, { from: 4200, to: 2400, q: 1.2 }); } popS(t, 380); for (let i = 0; i < 7; i++) bell(t + i * .06, 72 + i * 2, .06); const w = l.t1 + .02; [58, 57, 53].forEach((n, i) => tone(w + i * .13, N(n), .13, i === 2 ? .3 : .12, { type: 'sawtooth', cut: 850, to: i === 2 ? N(51) : 0, a: .02 })); } // a small "oops" trumpet

  // ---------- the happy morning, the picnic, the race ----------
  const roll = shot('roll'), run = shot('run'), rock = shot('rock'), eye = shot('eye'), hit = rock.from + .95; happy(morning - .1, shot('picnic').from, 1); happy(shot('picnic').from, roll.from - .15, .62);
  tone(roll.from - .1, 900, .12, .4, { type: 'triangle', to: 260, a: .02 }); happy(roll.from + .2, hit - .1, .95, .108, 2);
  beats(roll.from + .15, hit - .45, .085, (t, i) => { const k = min(1, (t - roll.from) / 3); tone(t, 150 + (i % 3) * 22 + k * 40, .09, .06, { to: 100 }); hiss(t, .07, .045, { from: 1300 + (i % 2) * 500, to: 800, q: 1.4 }); }); // the cookie on the sand
  for (let q = roll.from + .5, i = 0; q < hit - .7; q += .62, i++) tone(q, 380 + (i % 3) * 60, .07, .1, { type: 'triangle', to: 560 }); beats(run.from, rock.from + .5, .16, (t, i) => { tone(t, i % 2 ? 105 : 125, .12, .06, { to: 60 }); hiss(t, .045, .035, { from: 800, to: 500 }); }); // little hops, and many feet
  slide(rock.from + .5, .4, true, .13); { boom(hit, .8, 100); clunk(hit, .5, 190); popS(hit + .3, 520); popS(hit + .52, 600); } happy(hit + .3, eye.from - .1, .55);

  // ---------- the rock wakes up ----------
  const w = eye.from + .75; pad(eye.from, end - .3, [48, 55, 60, 64], .02, 800); tone(eye.from + .1, 70, .34, .7, { to: 48, a: .2 }); hiss(eye.from + .15, .12, .6, { from: 240, to: 420, q: 1.3, a: .15 }); slide(w, .4, true, .09); [79, 84, 88, 91].forEach((n, i) => bell(w + .1 + i * .08, n, .11)); boom(w + .1, .6, 80);
  const z = L.at(-1); beats(w + .9, z.t1 - .1, .3, (t, i) => { pizz(t, [60, 0, 64, 0, 67, 0, 64, 62][i % 8] || 48, i % 2 ? .04 : .12); if (i % 4 === 0) boom(t, .2, 85); }); [72, 76, 79, 84].forEach((n, i) => bell(z.t1 + .12 + i * .09, n, .13)); boom(z.t1 + .5, .7, 85); bell(show.askAt(), 88, .12);

  // ---------- the places ----------
  for (const s of show.shots) {
    const a = s.from, d = s.to - s.from, p = s.line.show; if (p === 'road') { tone(a, 66, .08, d, { type: 'sawtooth', to: 70, cut: 210, a: .05 }); hiss(a, .12, d, { from: 900, to: 1200, q: .5, a: .08 }); whoosh(a + .1, .24); }
    if (p === 'night') { for (let q = a; q < s.to - .1; q += .5 + random() * .2) for (let i = 0; i < 4; i++) tone(q + i * .035, 4300 + (i % 2) * 140, .009, .028); hiss(a, .012, d, { from: 300, to: 380, q: .6, a: .2 }); }
    if (p === 'hill') { hiss(a, .014, d, { from: 500, to: 700, q: .6, a: .2 }); if (s.view === 'picnic' || s.view === 'rock' || s.view === 'share') for (const [q, f] of [[.3, 3100], [.42, 3500], [.54, 3200], [1.5, 2900], [1.6, 3400]]) if (q < d) tone(a + q, f, .025, .07, { to: f * 1.15, a: .01 }); }
  }
  { const a = shot('low').from; for (const [d, n] of [[.02, 72], [.17, 76]]) for (const f of [N(n), N(n) * 1.26]) tone(a + d, f, .08, d > .1 ? .22 : .09, { type: 'square', cut: 2400, a: .008 }); for (const [q, v] of [[.02, .3], [.34, .55], [.42, .35], [.7, .3]]) if (q < shot('low').to - a) hiss(a + q, v, .42, { from: 3600, to: 700, q: .6, a: .02 }); }
  for (const v of ['bye', 'group', 'sum', 'share', 'run', 'bye2']) whoosh(max(0, shot(v).from - .06), .14); void slide; return loudness(await ac.startRendering(), L);
}
