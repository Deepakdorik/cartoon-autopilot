// Music and sounds of the animal quiz: a bouncy quiz tune, one rising note for every pillow, and a ticking clock while the
// children guess. Everything is made here from scratch.
import { band, loudness } from './sound.js';
const RATE = 48000, { min, random } = Math;

const TUNE = [72, 0, 76, 79, 0, 76, 84, 0, 81, 79, 0, 76, 77, 0, 74, 0, 71, 0, 74, 79, 0, 77, 83, 0, 81, 0, 79, 77, 76, 0, 0, 0], BASS = [48, 53, 55, 48], CHORD = { 48: [60, 64, 67], 53: [60, 65, 69], 55: [59, 62, 67] };

export async function quiz(story, show) {
  const end = story.end, L = story.lines, ac = new OfflineAudioContext(2, Math.round(end * RATE), RATE), B = band(ac, end, L), { room, voice, music, N, tone, hiss, pizz, tuba, bell, boom, tick, pad, beats, whoosh, popS, clunk, slide } = B, slot = n => L.find(l => l.slot === n), at = v => show.shots.find(s => s.view === v).from;
  for (const l of L) { const b = ac.createBuffer(1, l.pcm.length, RATE); b.copyToChannel(l.pcm, 0); const s = ac.createBufferSource(); s.buffer = b; s.connect(voice); s.connect(room); s.start(l.t0); }

  const happy = (a, b, v = 1) => beats(a, b, .145, (t, i) => { const k = i % 8, root = BASS[(i >> 3) % 4], n = TUNE[i % 32]; if (n) { tone(t, N(n), .07 * v, .16, { type: 'triangle', a: .015, dest: music }); pizz(t, n - 12, .11 * v); } if (k === 0 || k === 4) tuba(t, root - (k ? 5 : 0) - 12, .25 * v); if (k === 2 || k === 6) for (const c of CHORD[root]) tone(t, N(c), .032 * v, .12, { type: 'triangle', dest: music }); if (k === 0 || k === 5) boom(t, .42 * v, 105); if (k === 4) hiss(t, .15 * v, .05, { from: 1600, to: 1300, q: 1.1, dest: music }); tick(t, k % 2 ? .045 * v : .025 * v); });
  const lullaby = (a, b, v = 1) => { pad(a, b, [48, 55, 64], .014, 800); beats(a, b, .3, (t, i) => { const n = [76, 72, 79, 72, 77, 74, 79, 74][i % 8]; bell(t, n, .055 * v); if (i % 4 === 0) boom(t, .16 * v, 80); }); };
  const tiptoe = (a, b, v = 1) => { beats(a, b, .21, (t, i) => { const n = [48, 0, 51, 0, 50, 0, 51, 55][i % 8]; if (n) pizz(t, n + 12, .15 * v); if (i % 4 === 0) boom(t, .22 * v, 82); tick(t, .02 * v); }); pad(a, b, [48, 55, 60], .012, 700); };
  const tada = (t, v = 1) => { for (const n of [60, 64, 67, 72, 76]) tone(t, N(n), .1 * v, .8, { type: 'triangle', dest: music }); [84, 88, 91, 96, 100].forEach((n, i) => bell(t + i * .06, n, .1 * v)); boom(t, .7 * v, 95); };

  const guess = at('guess'), koala = at('koala'), win = at('win'), why = at('why'), least = at('least'), two = at('two'), bye = at('bye');
  tone(.03, 520, .12, .22, { type: 'triangle', to: 1040, a: .02 }); boom(.02, .55, 100); happy(0, guess - .1, .9);
  tiptoe(guess, koala - .05); lullaby(koala, win - .05); happy(win + .7, why - .1); lullaby(why, least - .1); tiptoe(least, two - .1, 1.1); happy(two + .6, bye - .1, 1.05); lullaby(bye, end - .4, .9);

  for (const w of ['cat', 'lion', 'koala']) { // the pillows: the same eased climb as in the picture (kidquiz.js: grow)
    const l = slot(w), n = story.hours[w], long = Math.max(.3, l.big - l.t0); let u = 0; for (let i = 1; i <= n; i++) { while (u < 1 && u * u * (3 - 2 * u) * n < i - .5) u += .002; popS(l.t0 + min(u, 1) * long, 300 + i * 34); } bell(l.big + .08, 88, .14); boom(l.big + .08, .45, 100);
  }
  { const l = slot('lion'), t = l.t0 + (l.t1 - l.t0) * .76; slide(t, .5, false, .09); tone(l.t1 + .02, 92, .1, .4, { type: 'sawtooth', to: 64, cut: 300, a: .15 }); }
  { const l = slot('guess'); for (const { a, n } of l.nums) { popS(a, 420 + n * 90); bell(a, 80 - n * 2, .13); boom(a, .4, 100); } let i = 0; for (let t = guess + .1; t < koala - .1; t += .25) clunk(t, .14, i++ % 2 ? 900 : 1200); }
  slide(win - .12, .25, true, .12); tada(win + .12); clunk(win + .6, .3, 1500); for (let i = 0; i < 26; i++) hiss(win + .3 + i * .03, .05 * (1 - i / 30), .04, { from: 3000 + random() * 3000, to: 2500, q: 2 });
  { const a = why; for (let q = a + .5; q < least - .4; q += .62) for (const e of [0, .13]) hiss(q + e, .09, .06, { from: 2600, to: 1400, q: 1.4 }); }
  boom(least + .05, .5, 70); tone(two - .02, 233, .1, .28, { type: 'sawtooth', to: 350, cut: 1500, a: .04 }); tone(two + .24, 350, .11, .4, { type: 'sawtooth', to: 440, cut: 1700, a: .03 }); tada(two + .1, .8); for (const q of [.2, .75, 1.3]) { clunk(two + q, .4, 130); boom(two + q, .45, 70); }
  whoosh(bye - .05, .14); for (const v of ['cat', 'lion', 'guess', 'why']) whoosh(Math.max(0, at(v) - .06), .12); [72, 76, 79, 84].forEach((n, i) => bell(L.at(-1).t1 + .15 + i * .1, n, .13)); bell(show.askAt(), 88, .12);
  return loudness(await ac.startRendering(), L);
}
