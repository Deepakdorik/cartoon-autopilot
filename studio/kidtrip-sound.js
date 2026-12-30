// Music and sounds of the children's road trip: a bouncy whistled tune, puddles, munching, and a sneaky (never scary) night.
// Everything is made here from scratch.
import { band, loudness } from './sound.js';
const RATE = 48000, { random } = Math;

export async function jingle(story, show) {
  if (story.day === 2) return (await import("./kidtrip-sound2.js")).jingle(story, show); // the day the trunk opens has its own sounds
  const end = story.end, L = story.lines, ac = new OfflineAudioContext(2, Math.round(end * RATE), RATE), B = band(ac, end, L), { room, hall, voice, music, N, tone, hiss, pizz, tuba, bell, boom, tick, pad, beats, whoosh, popS, clunk, slide } = B, line = id => L.find(l => l.id === id), shot = v => show.shots.find(s => s.view === v);
  for (const l of L) { const b = ac.createBuffer(1, l.pcm.length, RATE); b.copyToChannel(l.pcm, 0); const s = ac.createBufferSource(); s.buffer = b; s.connect(voice); s.connect(l.show === 'night' ? hall : room); s.start(l.t0); }

  // ---------- the happy tune: a whistle, plucked strings, bass and claps ----------
  const turn = show.shots.find(s => s.line.show === 'dusk').from, step = .143, song = [79, 0, 76, 79, 0, 84, 0, 0, 81, 0, 77, 81, 0, 84, 0, 0, 79, 0, 76, 79, 0, 88, 86, 84, 83, 0, 79, 81, 83, 0, 0, 0], bass = [48, 53, 48, 55], chord = [[60, 64, 67], [60, 65, 69], [60, 64, 67], [59, 62, 67]];
  const whistle = (t, n, v = .07) => { tone(t, N(n) * .97, v, .19, { to: N(n), a: .02, dest: music }); tone(t + .01, N(n) * 2, v * .16, .12, { dest: music }); hiss(t, v * .1, .1, { from: 3200, to: 3000, q: 4, dest: music }); };
  const clap = (t, v) => { for (const d of [0, .011, .021]) hiss(t + d, v, .05, { from: 1600, to: 1300, q: 1.1, dest: music }); };
  const happy = (a, b, v = 1) => beats(a, b, step, (t, i) => { const bar = (i >> 3) % 4, k = i % 8, n = song[i % 32]; if (n) { whistle(t, n, .075 * v); pizz(t, n - 12, .12 * v); } if (k === 0 || k === 4) tuba(t, bass[bar] - (k ? 5 : 0) - 12, .26 * v); if (k === 2 || k === 6) for (const c of chord[bar]) tone(t, N(c), .034 * v, .12, { type: 'triangle', dest: music }); if (k === 0 || k === 5) boom(t, .44 * v, 105); if (k === 4) clap(t, .17 * v); tick(t, k % 2 ? .05 * v : .028 * v); if (i % 64 === 0) bell(t, 84, .1 * v); });
  happy(0, turn - .12);
  // the woods: tiptoe notes, a soft glow, then a big surprise and the happy tune again for the last words
  const c = L.find(l => l.beat === 'climax'), w = L.find(l => l.beat === 'twist'), z = L.at(-1); beats(turn, w.t0 - .9, .3, (t, i) => { pizz(t, [48, 0, 51, 0, 50, 0, 51, 55][i % 8] || 43, i % 2 ? .05 : .17); if (i % 4 === 0) boom(t, .24, 80); if (i % 8 === 7) bell(t, 87, .05); }); pad(turn, w.t0 - .2, [48, 55, 60], .014, 700);
  tone(w.t0 - .7, 260, .12, .62, { type: 'triangle', to: 1300, a: .25 }); for (const n of [60, 64, 67, 72, 76]) tone(w.t0 - .02, N(n), .1, .9, { type: 'triangle', dest: music }); [84, 88, 91, 96, 100].forEach((n, i) => bell(w.t0 + i * .07, n, .11)); boom(w.t0 - .02, .7, 95); happy(z.t0 - .1, z.t1 + .1, .6); [72, 76, 79, 84].forEach((n, i) => bell(z.t1 + .12 + i * .09, n, .13)); boom(z.t1 + .5, .7, 85);

  // ---------- the car, the wet road and the places ----------
  for (const s of show.shots) {
    const a = s.from, d = s.to - s.from, p = s.line.show; if (['mumbai', 'road', 'dusk'].includes(p)) { const out = ['link', 'chase', 'low'].includes(s.view); tone(a, 66, out ? .08 : .05, d, { type: 'sawtooth', to: 70, cut: 210, a: .05 }); hiss(a, out ? .13 : .045, d, { from: 900, to: 1200, q: .5, a: .08 }); if (out) whoosh(a + .1, .26); }
    if (p === 'night') { for (let q = a; q < s.to - .1; q += .46 + random() * .2) for (let i = 0; i < 4; i++) tone(q + i * .035, 4300 + (i % 2) * 140, .011, .028); hiss(a, .015, d, { from: 300, to: 380, q: .6, a: .2 }); if (s.view === 'boot') for (const [q, f] of [[.25, 392], [.62, 330]]) tone(a + q, f, .06, .3, { to: f * .92, a: .05 }); } // an owl
    if (p === 'stall') for (const [q, f] of [[.3, 3100], [.42, 3500], [.54, 3200], [1.5, 2900], [1.6, 3400]]) tone(a + q, f, .03, .07, { to: f * 1.15, a: .01 }); // a bird
    if (p === 'mumbai' && s.view === 'link') for (const [q, f] of [[.5, 2100], [.72, 1900]]) tone(a + q, f, .03, .16, { to: f * .7, a: .03 });
  }
  const horn = (q, v) => { for (const [d, n] of [[0, 72], [.15, 76]]) for (const f of [N(n), N(n) * 1.26]) tone(q + d, f, v, d ? .22 : .09, { type: 'square', cut: 2400, a: .008 }); }; horn(.02, .08);
  { const s = shot('low'); for (const [q, v] of [[.02, .3], [.34, .6], [.42, .4], [.7, .3], [1.05, .28]]) if (s.from + q < s.to) { hiss(s.from + q, v, .42, { from: 3600, to: 700, q: .6, a: .02 }); tone(s.from + q, 320, v * .3, .16, { to: 90 }); } horn(s.from + .08, .09); }
  { const l = line(3), a = l.t0 + .25, d = l.t1 - l.t0 - .7; hiss(a, .05, d, { from: 2400, to: 3200, q: 1.6, a: .05 }); for (let i = 1; i < 6; i++) popS(a + d * i / 5.3, 440 + i * 60); bell(a + d, 88, .15); }
  // every cookie that goes: crunch, crunch, and a small falling note
  for (const s of show.spent) { popS(s.at - .04, 760); for (const [i, q] of [.06, .2, .34].entries()) { hiss(s.at + q, .3, .06, { from: 2600 - i * 300, to: 1100, q: .9 }); hiss(s.at + q + .03, .18, .05, { from: 4200, to: 2400, q: 1.2 }); tone(s.at + q, 210, .12, .05, { to: 120 }); } slide(s.at + .46, .24, false, .06); }
  for (const s of show.shots.filter(q => q.view === 'mom')) for (let i = 0; i < 4; i++) pizz(s.from + (s.to - s.from) * (.2 + i * .07), 72 + i * 2, .08); // the paw on tiptoe
  { const l = line(9); tone(l.t1 + .12, 180, .14, .3, { type: 'sawtooth', to: 420, cut: 1300, a: .04 }); hiss(l.t1 + .1, .1, .3, { from: 700, to: 1700, q: 1.5, a: .05 }); } // the elephant looks into its own trunk
  { const l = line(7); for (let q = l.t0 - .5, i = 0; q < l.t0; q += .2, i++) hiss(q, .06, .07, { from: 900 + (i % 3) * 200, to: 500, q: 2 }); }

  // ---------- something knocks ----------
  show.knocks.forEach((q, i) => { clunk(q, .75, 170 + (i % 2) * 40); tone(q, 120, .4, .14, { to: 70 }); }); { const o = w.t0 - .1; for (let i = 0; i < 9; i++) tone(o + i * .05, 420 + i * 60, .035, .07, { type: 'triangle' }); clunk(o, .5, 300); }
  { const s = shot('eyes'); for (const d of [0, .11]) popS(s.from + .38 + d, 760 + d * 2000); } whoosh(show.shots.at(-1).from - .05, .2); bell(show.askAt(), 88, .12); void c; return loudness(await ac.startRendering(), L);
}
