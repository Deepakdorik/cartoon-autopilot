// The sound of the automatic stories with feeling (love.js): curious plucked notes while the family guesses, silence before
// the truth, then a soft piano and strings. All of it is made here from scratch.
import { band, loudness } from './sound.js';
import { instruments, voices } from './heart-sound.js';
const RATE = 48000, { max } = Math;

export async function serenade(story, show) {
  const end = story.end, L = story.lines, ac = new OfflineAudioContext(2, Math.round(end * RATE), RATE), B = band(ac, end, L), { tone, hiss, bell, beats, clunk, pizz, tick, popS } = B, { piano, strings, song } = instruments(ac, B);
  voices(ac, B, L); const truth = L.findIndex(l => l.beat === 'fix'), T = l => l.t0, first = b => L.find(l => l.beat === b), worse = first('worse'), climax = first('climax'), memory = L.filter(l => l.memory), twist = first('twist'), last = L.at(-1), turn = story.episode || L.length, up = [0, 2, -2][turn % 3]; // a slightly different tune from video to video

  // ---------- guessing: small, curious and playful ----------
  const sneak = [[62, 0, 66, 0, 69, 0, 68, 66], [62, 69, 0, 66, 64, 0, 61, 0]][turn % 2], a = .05, b = T(worse) - .15;
  beats(a, b, .27, (t, i) => { const n = sneak[(i + (i >> 3) * 2) % 8]; if (n) pizz(t, n + up, .15); if (i % 4 === 0) pizz(t, 50 + up + [0, -5, -7, -5][(i >> 2) % 4], .17); if (i % 2) tick(t, .018); }); bell(.1, 81 + up, .07);
  // ---------- it looks bad ----------
  strings(T(worse) - .2, T(climax) - .05, [47, 54, 62], .016, 700, .8); beats(T(worse), T(climax) - .1, .8, (t, i) => pizz(t, [47, 54][i % 2], .13)); strings(T(climax) - .1, L[truth - 1].t1 + .1, [45, 52, 61, 64], .017, 1300, 1);
  // ---------- the truth: almost nothing, then the memory ----------
  const quiet = L[truth].t1, m0 = memory.length ? show.turns[0] : quiet, m1 = memory.length ? show.turns.at(-1) : quiet, hug = show.hugAt ?? T(twist);
  piano(T(L[truth]) - .55, 74, .1, 2.6); if (m0 - T(L[truth]) > 1.2) piano(T(L[truth]) + .5, 71, .07, 2.4);
  song(m0 + .05, m1 - .05, ['D', 'G', 'b', 'A'], [[0, 78, 2], [3, 76], [4, 74, 2], [8, 74], [9, 76], [10, 78, 2], [13, 81], [14, 79, 2], [17, 78], [18, 76, 2], [22, 74, 2], [25, 73], [26, 71, 2]], { beat: .5, v: .1, str: .012 });
  song(m1 + .1, hug - .1, ['G', 'A', 'b', 'G'], [[0, 71], [1, 74], [2, 79, 2], [5, 78], [6, 76, 2], [9, 74], [10, 73, 2], [13, 74]], { beat: .48, v: .1, str: .013 });
  song(hug - .05, T(last) - .2, ['D', 'G', 'A', 'D'], [[0, 78], [1, 81], [2, 86, 2], [4, 83], [5, 81], [6, 79], [8, 81, 2]], { beat: .42, v: .16, str: .024 }); // the big one
  song(T(last) - .1, end - .55, ['D', 'G', 'A', 'D'], [[1, 78], [2, 81], [4, 83], [5, 81], [7, 86, 2]], { beat: .32, v: .11, str: .01 }); [74, 78, 81, 86].forEach((n, i) => piano(end - .95 + i * .07, n, .12, .8));

  // ---------- small real sounds ----------
  popS(.12, 480); clunk(T(L[1]) - .1, .3, 420); // a hand on the thing, caught
  const o = show.fixA + .15, S = { tiffin: () => { clunk(o, .3, 1500); tone(o, 2100, .06, .5); clunk(o + .5, .2, 1100); }, chai: () => { hiss(o, .1, .5, { from: 900, to: 1300, q: 1.6, a: .1 }); tone(o + .55, 2300, .06, .25); }, chashma: () => clunk(o, .16, 1300), chitthi: () => { hiss(o, .16, .25, { from: 2600, to: 4200, q: .8, a: .06 }); hiss(o + .3, .1, .2, { from: 3400, to: 2400, q: .8, a: .05 }); }, gullak: () => { clunk(o, .8, 260); hiss(o, .2, .2, { from: 2400, to: 900 }); for (let i = 0; i < 14; i++) tone(o + .08 + i * .05, 2300 + (i * 431) % 1700, .06, .12); }, ghadi: () => beats(show.fixA + (show.fixB - show.fixA) * .55, m0 + 1.5, .5, (t, i) => tone(t, i % 2 ? 1500 : 1900, .09, .03)) }[story.kind]; S?.();
  bell(T(last) + .1, 86, .05); bell(show.askAt(), 81, .05); void max;
  return loudness(await ac.startRendering(), L);
}