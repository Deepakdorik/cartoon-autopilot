// The sound of a story with feeling (heart.js): a soft piano and strings that follow the story, a heartbeat when it gets
// dangerous, and small real sounds. All of it is made here from scratch.
import { band, loudness } from './sound.js';
const RATE = 48000, { sin, PI, max, min, floor } = Math;

export function voices(ac, { room, hall, voice }, lines) {
  for (const l of lines) { // the voices; a phone voice is thin, a shout echoes in the kitchen
    const b = ac.createBuffer(1, l.pcm.length, RATE); b.copyToChannel(l.pcm, 0); const s = ac.createBufferSource(); s.buffer = b; let o = s; const g = ac.createGain(); g.gain.value = (l.soft || 1) * (l.phone ? .8 : 1);
    if (l.phone) { const lo = ac.createBiquadFilter(), hi = ac.createBiquadFilter(); lo.type = 'highpass'; lo.frequency.value = 420; hi.type = 'lowpass'; hi.frequency.value = 3200; s.connect(lo).connect(hi); o = hi; }
    o.connect(g); g.connect(voice); g.connect(['hook', 'climax'].includes(l.beat) ? hall : room); s.start(l.t0);
  }
}

export function instruments(ac, { hall, music, N, tone, hiss, beats }) {
  const wet = ac.createGain(); wet.gain.value = .5; wet.connect(hall);
  const piano = (t, n, v = .16, d = 1.9) => { const f = N(n); tone(t, f, v, d, { a: .006, dest: music }); tone(t, f * 2.001, v * .42, d * .6, { a: .004, dest: music }); tone(t, f * 3.003, v * .16, d * .35, { a: .003, dest: music }); tone(t, f, v * .35, d * .9, { a: .006, dest: wet }); hiss(t, v * .05, .02, { from: 1800, to: 900, dest: music }); };
  const strings = (a, b, notes, v = .016, bright = 1100, rise = .9) => { if (b - a < .2) return; for (const n of notes) for (const k of [-7, 0, 7]) { const o = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain(), w = ac.createOscillator(), wg = ac.createGain(); o.type = 'sawtooth'; o.frequency.value = N(n); o.detune.value = k; w.frequency.value = 5; wg.gain.value = 5; w.connect(wg).connect(o.detune); f.type = 'lowpass'; f.frequency.value = bright; const up = min(rise, (b - a) / 2), down = min(.7, (b - a) / 3); g.gain.setValueAtTime(0, a); g.gain.linearRampToValueAtTime(v, a + up); g.gain.setValueAtTime(v, b - down); g.gain.linearRampToValueAtTime(0, b); o.connect(f).connect(g); g.connect(music); g.connect(wet); o.start(a); w.start(a); o.stop(b + .05); w.stop(b + .05); } };
  const CH = { D: [50, 57, 62, 66], A: [45, 57, 61, 64], b: [47, 54, 62, 66], G: [43, 55, 59, 62], e: [52, 55, 59, 64], F: [54, 57, 61, 66] }; // D major: warm, simple
  const song = (a, b, chords, tune, { beat = .42, v = .12, str = .012 } = {}) => { const bar = beat * 4; for (let i = 0, t = a; t < b - .1; i++, t += bar) { const c = CH[chords[i % chords.length]], stop = min(b, t + bar); [0, 1, 2, 3].forEach(k => { const at = t + k * beat; if (at < b - .1) piano(at, c[k], k ? v * .62 : v, 1.8); }); if (str) strings(t, min(b + .3, stop + .25), c.slice(1), str); } tune.forEach(([p, n, d = 1]) => { const at = a + p * beat; if (at < b - .1) piano(at, n, v * 1.25, 1.2 + d * beat); }); };
  const heart = (a, b, gap, v = .75) => beats(a, b, gap, t => { tone(t, 62, v, .2, { to: 40, a: .008 }); tone(t + .17, 54, v * .7, .22, { to: 36, a: .008 }); });
  const dread = (a, b, v = .03) => { strings(a, b, [38, 39, 45], v, 520, 1.2); };
  return { piano, strings, song, heart, dread };
}

export async function score(story, show) {
  const end = story.end, lines = story.lines, ac = new OfflineAudioContext(2, Math.round(end * RATE), RATE), B = band(ac, end, lines), { music, tone, hiss, bell, beats, clunk, step, popS } = B, { T, E, M } = show, { piano, strings, song, heart, dread } = instruments(ac, B); voices(ac, B, lines);
  const seep = (a, b, v) => { const f = t => show.gasAt(t); beats(a, b, .35, t => hiss(t, v * (.25 + f(t)), .45, { from: 5200, to: 5700, q: 1.3, a: .14 })); };

  // ---------- the story in music ----------
  dread(0, show.flash, .04); heart(.05, T(1) - .1, .5, .95); tone(T(1) - .06, 98, .5, .8, { to: 46, dest: music }); seep(0, show.flash, .11);
  song(show.flash + .15, T(5) - .1, ['D', 'G', 'D', 'A'], [[0, 74], [2, 78], [4, 79], [6, 78], [7, 76], [8, 74], [10, 78], [12, 76, 2], [16, 74], [18, 78], [20, 81, 2], [24, 78], [26, 76], [28, 74, 2]], { beat: .4, v: .11 });
  song(T(5) + .1, show.boil - .15, ['b', 'G', 'D', 'A'], [[4, 74, 2], [8, 73], [10, 71], [12, 69, 2], [18, 66], [20, 69], [22, 71, 2], [26, 73], [28, 74, 3]], { beat: .52, v: .1, str: .01 }); // the smile goes away
  dread(show.boil, T(7) - .25, .03); heart(show.outAt, T(7) - .35, .62, .6);
  song(T(7) - .2, E(7) + .5, ['D', 'G'], [[0, 78], [1, 79], [2, 81], [4, 83], [5, 81], [6, 78]], { beat: .3, v: .11 }); // he comes home happy
  dread(E(7) + .55, show.airAt, .038); heart(M(8, .5), T(9) - .1, .5, .7); heart(show.reach - .1, T(10) - .1, .46, .95); heart(E(10) + .05, show.airAt, .4, .55); strings(show.reach, T(10), [62, 63], .013, 1500, 1.8);
  tone(T(10) - .08, 92, .5, 1, { to: 40 }); hiss(T(10) - .4, .16, .4, { from: 400, to: 2400, q: 1, a: .3 });
  [69, 74, 78, 81].forEach((n, i) => piano(show.airAt + .1 + i * .16, n, .13, 2.2)); strings(show.airAt, T(12) - .4, [50, 57, 62], .014);
  song(T(12) - .7, show.hugAt - .15, ['b', 'G', 'e', 'A'], [[4, 74], [6, 73], [8, 71, 2], [14, 69], [16, 71], [18, 74], [20, 76, 2], [24, 78, 2]], { beat: .5, v: .09, str: .011 });
  song(show.hugAt - .05, show.eatAt - .05, ['D', 'G', 'A', 'D'], [[0, 78], [1, 81], [2, 86, 2], [4, 83], [5, 81], [6, 79], [8, 81, 2]], { beat: .42, v: .16, str: .024 }); // the big one
  song(show.eatAt + .05, T(14) - .1, ['D', 'A'], [[0, 74], [1, 78], [2, 81]], { beat: .34, v: .1, str: 0 }); song(E(14) + .05, T(15) - .08, ['G'], [[0, 79], [1, 78]], { beat: .3, v: .1, str: 0 });
  song(T(15), end - .5, ['D', 'G', 'A', 'D'], [[4, 78], [5, 81], [6, 83], [7, 81], [8, 86, 2], [11, 83], [12, 81], [14, 86, 3]], { beat: .34, v: .13, str: .015 }); [74, 78, 81, 86].forEach((n, i) => piano(end - .95 + i * .07, n, .12, .8));

  // ---------- small real sounds ----------
  beats(show.flash + .2, T(4) - .6, .33, (t, i) => { hiss(t, .035, .3, { from: 420, to: 520, q: 1.4, a: .1 }); if (i % 4 === 0) clunk(t, .05, 1300); }); // it cooks, the ladle touches the pot
  { const s = show.sneeze; hiss(s - .5, .09, .42, { from: 900, to: 2400, q: 1.2, a: .3 }); hiss(s, .6, .22, { from: 2600, to: 900, q: .6 }); tone(s, 520, .3, .2, { type: 'sawtooth', to: 260, cut: 1700, a: .01 }); }
  tone(T(4) - .38, 1400, .05, .06); tone(E(6) + .12, 480, .1, .16); tone(E(6) + .3, 480, .1, .16); // the call ends
  beats(show.flash * 0 + E(6) + .7, show.boil - .2, 1, (t, i) => { tone(t, i % 2 ? 1500 : 1900, .05, .03); }); // the clock while she waits
  beats(show.boil + .1, show.outAt + .2, .07, (t, i) => tone(t, 260 + (i * 83) % 260, .07, .07, { to: 520 + (i * 61) % 300 })); hiss(show.outAt - .6, .3, .9, { from: 3800, to: 1500, q: .7, a: .1 }); hiss(show.outAt, .16, .3, { from: 900, to: 200 }); seep(show.outAt + .3, T(7) - .3, .17); seep(show.reach - .4, show.airAt + .6, .1);
  beats(T(7) - .3, T(7) + .8, .27, t => step(t, .13)); for (const k of [.35, .62]) hiss(E(7) + k, .16, .16, { from: 1500, to: 2600, q: 1.4, a: .05 }); clunk(show.dropAt + .38, .8, 130); clunk(show.dropAt + .55, .3, 170);
  beats(T(10) - .3, T(10) + .35, .1, t => step(t, .2)); hiss(T(10) + .3, .3, .05, { from: 1600, to: 800 }); clunk(show.shutAt + .1, .85, 240); clunk(show.shutAt + .22, .4, 420); hiss(show.airAt - .3, .22, .45, { from: 700, to: 1500, q: 1.2, a: .15 }); clunk(show.airAt + .15, .45, 300); hiss(show.airAt + .1, .16, 1.6, { from: 500, to: 900, q: .5, a: .5 });
  for (const k of [.4, .4 + (T(15) - .95 - show.eatAt)]) clunk(show.eatAt + k, .14, 1700); beats(show.eatAt + .85, T(14) - .1, .17, (t, i) => hiss(t, .16, .05, { from: 1300 + (i % 3) * 500, to: 700, q: 1.5 })); beats(T(15) - .55, T(15) - .1, .15, t => hiss(t, .13, .05, { from: 1500, to: 800, q: 1.5 })); // burnt kheer is crunchy
  { const ha = (t, f, v) => { for (let i = 0; i < 5; i++) tone(t + i * .19, f * (1 - i * .03), v * (1 - i * .13), .12, { type: 'sawtooth', to: f * .82, cut: 1100, a: .02 }); }; ha(E(15) + .1, 250, .1); ha(E(15) + .22, 150, .12); ha(E(15) + 1.25, 262, .08); ha(E(15) + 1.33, 146, .09); }
  bell(show.askAt(), 86, .05); void popS; void floor; void sin; void PI; void max;
  return loudness(await ac.startRendering(), lines);
}
