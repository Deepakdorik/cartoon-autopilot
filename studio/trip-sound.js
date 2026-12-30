// Music and sounds of the road trip: a cheerful travelling tune, the car, the road, and quiet fear when something knocks.
// Everything is made here from scratch.
import { band, loudness } from './sound.js';
const RATE = 48000, { max, min, random } = Math;

export async function ride(story, show) {
  const end = story.end, L = story.lines, ac = new OfflineAudioContext(2, Math.round(end * RATE), RATE), B = band(ac, end, L), { room, hall, voice, music, N, tone, hiss, pizz, tuba, bell, boom, tick, pad, beats, whoosh, popS, clunk, slide } = B, line = id => L.find(l => l.id === id), at = (l, k) => l.t0 + (l.t1 - l.t0) * k;
  for (const l of L) { const b = ac.createBuffer(1, l.pcm.length, RATE); b.copyToChannel(l.pcm, 0); const s = ac.createBufferSource(); s.buffer = b; s.connect(voice); s.connect(l.show === 'night' ? hall : room); s.start(l.t0); }

  // ---------- the travelling tune: plucked strings, bass, claps and a shaker ----------
  const turn = show.shots.find(s => s.line.show === 'dusk').from, step = .1364, tune = [74, 0, 78, 81, 0, 78, 74, 0, 76, 0, 79, 83, 0, 79, 76, 0, 74, 0, 78, 81, 0, 86, 83, 81, 79, 0, 76, 73, 0, 76, 74, 0], bass = [50, 50, 43, 45], chord = [[62, 66, 69], [62, 66, 69], [59, 62, 67], [57, 61, 64]];
  const clap = (t, v) => { for (const d of [0, .012, .023]) hiss(t + d, v, .05, { from: 1500, to: 1200, q: 1.1, dest: music }); };
  beats(0, turn - .12, step, (t, i) => { const bar = (i >> 3) % 4, k = i % 8, n = tune[i % 32]; if (n) { pizz(t, n, .15); if (i % 64 > 31) pizz(t + .006, n - 12, .07); } if (k === 0 || k === 5) tuba(t, bass[bar] - 12 + (k ? 7 : 0), .27); if (k % 2) for (const c of chord[bar]) tone(t, N(c), .028, .1, { type: 'triangle', dest: music }); if (k === 0 || k === 3) boom(t, .5, 105); if (k === 4) clap(t, .2); tick(t, k % 2 ? .055 : .03); if (i % 64 === 0) bell(t, 86, .1); });
  // night: a low cloud of sound, a slow heart that gets quicker
  const c = L.find(l => l.beat === 'climax'), w = L.find(l => l.beat === 'twist'), z = L.at(-1); pad(turn, c.t0, [38, 45, 53], .024, 620); pad(c.t0, w.t0 - .1, [38, 44, 50], .034, 950); let t = turn + .2; while (t < w.t0 - .15) { const u = (t - turn) / (w.t0 - turn); boom(t, .5 + .2 * u, 72); boom(t + .16, .3 + .15 * u, 62); t += .95 - .45 * u; }
  tone(w.t0 - .75, 190, .16, .7, { type: 'sawtooth', to: 1050, cut: 1700, a: .3 }); for (const n of [38, 44, 50, 57, 63]) tone(w.t0 - .02, N(n), .13, 1.1, { type: 'sawtooth', cut: 1500, dest: music }); boom(w.t0 - .02, 1, 85); pad(w.t1, z.t1, [38, 45, 50], .022, 700); beats(z.t0, z.t1, .27, (q, i) => pizz(q, [62, 0, 65, 0, 63, 0, 62, 57][i % 8] || 50, i % 2 ? .05 : .14)); [62, 65, 69, 74].forEach((n, i) => bell(z.t1 + .1 + i * .09, n, .12)); boom(z.t1 + .46, .9, 80);

  // ---------- the car, the road and the places ----------
  for (const s of show.shots) {
    const a = s.from, d = s.to - s.from, p = s.line.show; if (['mumbai', 'road', 'dusk'].includes(p)) { const out = ['link', 'chase', 'low'].includes(s.view); tone(a, 62, out ? .11 : .07, d, { type: 'sawtooth', to: 66, cut: 210, a: .05 }); tone(a, 93, .04, d, { type: 'sawtooth', to: 99, cut: 260, a: .05 }); hiss(a, out ? .12 : .05, d, { from: 520, to: 760, q: .5, a: .08 }); if (out) whoosh(a + .1, .28); }
    if (p === 'night') { for (let q = a; q < s.to - .1; q += .42 + random() * .2) for (let i = 0; i < 4; i++) tone(q + i * .035, 4300 + (i % 2) * 140, .014, .028); hiss(a, .02, d, { from: 300, to: 380, q: .6, a: .2 }); }
    if (p === 'mumbai' && s.view === 'link') for (const [q, f] of [[.5, 2100], [.72, 1900], [1.3, 2200]]) tone(a + q, f, .035, .16, { to: f * .7, a: .03 }); // a gull
  }
  const horn = (q, v = .12) => { for (const [d, n] of [[0, 69], [.16, 69], [.34, 74]]) for (const f of [N(n), N(n) * 1.26]) tone(q + d, f, v, n === 74 ? .28 : .1, { type: 'square', cut: 2400, a: .008 }); }; horn(.02, .09); { const s = show.shots.find(q => q.view === 'low'); horn(s.from + .15); whoosh(s.from + .5, .35); }
  // the map: the line is drawn, a small bell for every town
  { const l = line(3), a = l.t0 + .25, d = l.t1 - l.t0 - .7; hiss(a, .05, d, { from: 2400, to: 3200, q: 1.6, a: .05 }); for (let i = 1; i < 12; i++) popS(a + d * i / 11.5, 420 + i * 34); bell(a + d, 86, .16); bell(a + d + .1, 90, .14); }
  for (const s of show.spent) { popS(s.at, 900); for (const [i, n] of [98, 103, 98, 91].entries()) tone(s.at + .03 + i * .055, N(n), .06, .09, { type: 'triangle' }); slide(s.at + .1, .45, false, .11); } // the money flies away
  { const l = line(4); hiss(l.t0 - .1, .07, 1.2, { from: 700, to: 1100, q: 1.4, a: .1 }); bell(at(l, .3), 88, .12); } { const l = line(7); for (let q = l.t0 + .1, i = 0; q < l.t1; q += .22, i++) hiss(q, .06, .06, { from: 900 + (i % 3) * 200, to: 500, q: 2 }); clunk(l.t0 - .05, .4, 180); }

  // ---------- something knocks ----------
  show.knocks.forEach((q, i) => { const v = q > c.t0 - 1 ? .95 : .75; clunk(q, v, 130 + (i % 2) * 24); tone(q, 74, v * .7, .22, { to: 40 }); }); tone(line(9).t0 - .1, 300, .1, .35, { to: 120, type: 'sawtooth', cut: 900 }); hiss(line(9).t0 + .1, .12, .5, { from: 1900, to: 900, q: 3, a: .02 });
  { const o = w.t0 - .1; for (let i = 0; i < 9; i++) tone(o + i * .055, 330 + i * 46 + (i % 2) * 60, .05, .08, { type: 'sawtooth', cut: 1500 }); clunk(o, .7, 260); } { const s = show.shots.find(q => q.view === 'eyes'); for (const d of [0, .11]) popS(s.from + .38 + d, 760 + d * 2000); } whoosh(show.shots.at(-1).from - .05, .2); bell(show.askAt(), 86, .12);
  void max; void min; return loudness(await ac.startRendering(), L);
}
