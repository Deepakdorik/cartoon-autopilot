// The sound of a Munchy Meadow episode, built from its cue list: one happy tune per day and a toy box of soft noises.
import { band } from './sound.js';
import { voices, level } from './voices.js';
import { ZOO } from './zoo.js';
const RATE = 48000, { random } = Math;

// four tunes of 32 steps (0 is a rest), each with its own bass; the key changes from day to day as well
const TUNES = [
  [[72, 0, 76, 79, 0, 76, 72, 0, 74, 0, 77, 81, 0, 77, 74, 0, 76, 0, 79, 84, 0, 79, 76, 0, 77, 76, 74, 71, 72, 0, 72, 0], [48, 43, 48, 43, 50, 43, 50, 43, 48, 43, 48, 43, 53, 43, 48, 48]],
  [[79, 0, 79, 76, 0, 72, 74, 76, 77, 0, 77, 74, 0, 71, 72, 74, 76, 0, 79, 0, 84, 0, 83, 81, 79, 77, 76, 74, 72, 0, 67, 0], [48, 52, 55, 52, 50, 53, 55, 53, 48, 52, 53, 57, 55, 43, 48, 43]],
  [[67, 72, 0, 72, 74, 76, 0, 72, 69, 74, 0, 74, 76, 77, 0, 74, 71, 76, 0, 76, 77, 79, 0, 76, 84, 0, 79, 76, 74, 71, 72, 0], [48, 48, 43, 43, 50, 50, 45, 45, 52, 52, 48, 48, 53, 43, 48, 48]],
  [[84, 0, 0, 79, 81, 0, 79, 0, 76, 0, 77, 79, 0, 0, 72, 0, 74, 0, 0, 77, 76, 0, 74, 0, 79, 77, 76, 74, 72, 0, 84, 0], [48, 55, 52, 55, 53, 57, 55, 52, 50, 57, 53, 57, 55, 50, 48, 43]],
];

export function toybox(ac, end, seed, who) {
  const B = band(ac, end, []), { fx, room, tone, hiss, pizz, tuba, bell, boom, tick, beats, whoosh, popS, clunk, step, music } = B, { say, wobble, glide, throat } = voices(ac, end, fx);
  const wet = ac.createGain(); wet.gain.value = .4; fx.connect(wet); wet.connect(room); music.gain.value = 1.35; fx.gain.value = .6;
  const [LEAD, BASS] = TUNES[seed % TUNES.length], key = [0, 2, -2, 3, 5][Math.floor(seed / 4) % 5];

  // ---------- music: the same tune all day, dressed for each part of the story ----------
  const tune = (a, b, st, { up = 0, soft = 1, drums = 1, from = 0 } = {}) => beats(a, b, st, (t, n) => { const i = n + from, m = LEAD[i % 32]; if (m) { pizz(t, m + key + up, .19 * soft); if (drums > 1) bell(t, m + 12 + key + up, .05); } if (i % 2 === 0) tuba(t, BASS[(i >> 1) % 16] + key + up, .2 * soft); if (drums) { if (i % 4 === 0) boom(t, .38); if (i % 4 === 2) hiss(t, .09, .06, { from: 1800, to: 1400, dest: music }); tick(t, i % 2 ? .03 : .05); } });
  const play = (p, a, b, H) => { switch (p.mood) {
    case 'play': tune(a, H ? H - .1 : b, .15, { from: p.name === 'again' ? 26 : 0 }); if (H) tune(H + .6, b, .15, { up: 2 }); break;
    case 'sneak': beats(a, H ? H - .1 : b, .2, (t, k) => { pizz(t, [60, 63, 67, 63, 60, 63, 68, 67][k % 8] + key + 12, .17); if (k % 2 === 0) tuba(t, [48, 43][(k >> 1) % 2] + key, .15); tick(t, .04); }); if (H) beats(H + .6, b, .14, (t, k) => pizz(t, [79, 76, 72, 67][k % 4] + key, .16)); break;
    case 'fall': beats(a + .9, b, .28, (t, k) => pizz(t, [67, 66, 65, 64][k % 4] + key, .2)); break;
    case 'build': beats(a, a + (b - a) * .55, .11, (t, k) => { pizz(t, 60 + key + Math.min(24, k), .1 + Math.min(.1, k * .006)); if (k % 4 === 0) boom(t, .25); }); beats(a + (b - a) * .6, b, .16, (t, k) => pizz(t, [72, 76, 74, 71][k % 4] + key, .16)); break;
    case 'team': tune(a + .3, H ? H - .05 : b, .14, { up: 5 }); if (H) tune(H + .5, b, .14, { up: 5, drums: 2 }); break;
    case 'soft': beats(a, b, .18, (t, k) => { pizz(t, [72, 76, 79, 84, 81, 79, 76, 74][k % 8] + key, .14); if (k % 4 === 0) tuba(t, [48, 45, 53, 55][(k >> 2) % 4] + key, .18); if (k % 8 === 4) bell(t, 84 + key, .07); }); break;
    case 'party': tune(H ? H + .5 : a, b, .14, { drums: 2, up: p.name === 'whack' ? 2 : 0 }); break; } };

  // ---------- noises ----------
  const crunch = (t, v = .4) => { for (let i = 0; i < 8; i++) hiss(t + i * .016 + random() * .008, v * (1 - i * .08) * (.6 + random() * .5), .022, { from: 2000 + random() * 2600, to: 1400, q: 1.6 }); }, water = (t, v, d, f = 1500) => { hiss(t, v, d, { from: f * 1.6, to: f * .5, q: .5, a: .01 }); for (let i = 0; i < 6 * d + 3; i++) { const a = t + .05 + random() * d; glide(a, a + .07, 500 + random() * 500, { to: 1000 + random() * 900, v: .07 }); } };
  const bonk = (t, f = 420) => { clunk(t, .7, f); wobble(t, .3, f * .85, { rate: 22, v: .3 }); }, boing = (t, f = 200, d = .5) => wobble(t, d, f, { to: f * 1.35, rate: 16, v: .4 });
  const NOISE = {
    big: (t, m, v) => say(who.big, t, m, v), small: (t, m, v) => say(who.small, t, m, v),
    squeaks: (t, d) => beats(t, t + d, .2, (a, i) => glide(a, a + .15, 260 + (i % 2) * 60, { to: 330 + (i % 2) * 60, v: .06, type: 'triangle' })), whoosh: (t, v) => whoosh(t, v), bonk, pop: (t, f) => popS(t, f), boing,
    squirt: t => { popS(t, 900); glide(t, t + .3, 500, { to: 2000, v: .13 }); hiss(t, .2, .12, { from: 2500, to: 1500 }); }, snore: (t, d) => { throat(t, d * .55, 85, { to: 105, v: .55, rough: 24, deep: .8, mouth: [300, 700, 1500], breath: .5, a: .1 }); glide(t + d * .6, t + d * .95, 900, { to: 600, v: .05 }); }, tiptoe: (t, d) => beats(t, t + d, .13, (a, i) => pizz(a, 84 + key + (i % 2) * 3, .12)),
    slideUp: (t, d) => glide(t, t + d, 500, { to: 1800, v: .13 }), slideDown: (t, d) => glide(t, t + d, 1700, { to: 420, v: .13 }), leaves: t => { hiss(t, .32, .3, { from: 2600, to: 1500, q: .7 }); hiss(t + .15, .14, .5, { from: 3600, to: 2400, q: .7 }); },
    splash: (t, v) => { water(t, .75 * v, .45 + v * .25, 1400); boom(t, .7 * v, 100); }, plop: t => { glide(t, t + .09, 320, { to: 900, v: .3 }); popS(t, 420); }, bubble: (t, d) => beats(t, t + d, .08, a => glide(a, a + .06, 300 + random() * 300, { to: 800 + random() * 500, v: .11 })), sink: (t, d) => { glide(t, t + d, 700, { to: 160, v: .15, type: 'triangle' }); NOISE.bubble(t + .15, d); }, spout: (t, d) => water(t, .3, d, 2000), spray: (t, d) => { water(t, .7, d, 1900); wobble(t, d, 220, { to: 140, rate: 21, v: .2 }); }, gush: (t, d) => { boom(t, .9, 90); water(t, .8, d, 1500); glide(t, t + .5, 220, { to: 900, v: .16, type: 'triangle' }); }, slurp: (t, d) => beats(t, t + d, .16, (a, i) => { hiss(a, .3, .11, { from: 700, to: 1900, q: 1.4 }); glide(a, a + .12, 240 + i * 14, { to: 480 + i * 22, v: .14, type: 'sawtooth', cut: 900 }); }),
    suck: (t, d) => { hiss(t, .32, d, { from: 500, to: 2600, q: .8, a: d * .8 }); glide(t, t + d, 180, { to: 520, v: .1, type: 'triangle' }); }, blow: (t, d) => { hiss(t, .55, d, { from: 1900, to: 700, q: .6, a: .04 }); throat(t, d * .9, 140, { to: 210, v: .3, breath: .6, mouth: [350, 800, 1800] }); }, fall: (t, i) => glide(t, t + .28, 1500 - i * 150, { to: 700 - i * 60, v: .1 }), birds: (t, d) => beats(t, t + d, .2, (a, i) => tone(a, 2300 + (i % 3) * 350, .06, .07, { to: 3000 })),
    stomp: t => { boom(t, .95, 110); clunk(t, .4, 260); wobble(t, .5, 160, { to: 320, rate: 19, depth: .5, v: .5 }); }, thud: t => { boom(t, .9, 95); hiss(t, .35, .2, { from: 900, to: 400 }); }, flutter: (t, d) => { beats(t, t + d, .06, a => hiss(a, .06, .03, { from: 3500, to: 2500 })); beats(t, t + d, .22, (a, i) => bell(a, [88, 86, 83, 81][i % 4] + key, .08)); }, ah: (t, k) => throat(t, .2, 210 * k, { to: 330 * k, v: .4, breath: .5, mouth: [650, 1150, 2500], a: .06 }),
    sneeze: t => { hiss(t, .85, .42, { from: 3400, to: 900, q: .5, a: .004 }); throat(t, .5, 420, { to: 190, v: .7, breath: .7, mouth: [600, 1300, 2700], a: .008 }); wobble(t + .03, .8, 150, { rate: 15, depth: .5, v: .5 }); }, creak: (t, d) => { for (let i = 0; i < d / .17; i++) glide(t + i * .17, t + .14 + i * .17, 170 + i * 22, { to: 210 + i * 26, v: .12, type: 'sawtooth', cut: 1100 }); },
    poke: t => { glide(t, t + .16, 300, { to: 620, v: .25, type: 'triangle' }); popS(t, 520); }, rumble: (t, d) => throat(t, d, 62, { to: 78, v: .75, rough: 13, deep: .8, mouth: [170, 380, 900], wide: 2, breath: .15, a: .05 }), muffled: (t, d) => throat(t, d, 190, { to: 150, v: .5, rough: 9, deep: .6, mouth: [220, 420, 800], wide: 3 }), cork: t => { popS(t, 300); glide(t, t + .1, 200, { to: 1100, v: .35 }); boom(t, .7, 130); }, stretch: (t, d) => glide(t, t + d, 160, { to: 620, v: .14, type: 'sawtooth', cut: 1300 }), crunch: (t, v) => { crunch(t, v * 1.4); clunk(t, .4, 700); },
    ding: t => { bell(t, 84 + key, .2); bell(t + .1, 88 + key, .2); }, running: (t, d) => beats(t, t + d, .11, a => { step(a, .35); boom(a, .25, 90); }), paddle: (t, d) => beats(t, t + d, .45, a => water(a, .22, .22, 1700)), success: t => { [72, 76, 79, 84, 88, 91].forEach((n, i) => bell(t + i * .06, n + key, .15)); popS(t, 700); }, tada: t => { [[0, 72], [0, 76], [.13, 76], [.13, 79], [.26, 79], [.26, 84], [.26, 88]].forEach(([d, n]) => { pizz(t + d, n + key, .2); bell(t + d, n + key, .1); }); },
    snap: t => { crunch(t, .8); clunk(t, .5, 700); popS(t + .05, 800); }, bite: t => { crunch(t, 1.1); crunch(t + .03, .8); beats(t + .3, t + .9, .3, a => crunch(a, .25)); }, sprout: t => { popS(t, 380); glide(t, t + .3, 400, { to: 1300, v: .12 }); [79, 84, 88].forEach((n, i) => bell(t + i * .08, n + key, .16)); }, grow: (t, d) => { glide(t, t + d, 150, { to: 900, v: .2, type: 'triangle' }); boom(t, 1, 110); wobble(t + d * .6, .6, 190, { rate: 13, v: .35 }); }, thunder: t => { boom(t, .8, 80); hiss(t, .25, .5, { from: 300, to: 150, q: .7 }); },
  };
  return { ...B, NOISE, tune, play, key, say, glide, throat, wobble };
}

export async function mix(show) {
  const { story, end, cues, parts } = show, ac = new OfflineAudioContext(2, Math.round(end * RATE), RATE), { NOISE, play, whoosh } = toybox(ac, end, story.seed || 0, { big: ZOO[story.big].voice, small: ZOO[story.small].voice });
  const quiet = ['sneeze', 'cork', 'gush', 'success', 'grow'], hush = cues.filter(q => quiet.includes(q[1])).map(q => q[0]);
  parts.forEach((p, i) => { const a = p.from + (i ? .04 : 0), b = p.to - .05; play(p, a, b, hush.find(t => t > a + .6 && t < b)); });
  parts.slice(2, 6).forEach(p => whoosh(Math.max(0, p.from - .05), .16)); whoosh(show.again - .05, .2);
  for (const [t, name, ...more] of cues) { if (!NOISE[name]) throw new Error(`no such sound: ${name}`); if (t < end - .1) NOISE[name](t, ...more); }
  return level(await ac.startRendering());
}
