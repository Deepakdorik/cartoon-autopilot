// The sound of a long episode, made part by part: a computer mixes ten short pieces much faster than one of four minutes.
// Every part has its own tune and mood; the noises come from the same toy box as the short episodes.
import { toybox } from './munchy-sound.js';
import { level } from './voices.js';
import { ZOO } from './zoo.js';
import { STORIES } from './long-scenes.js';

const RATE = 48000, TAIL = 2, { random, min, max, floor } = Math;

async function piece(show, part, plot) {
  const len = part.to - part.from + TAIL, ac = new OfflineAudioContext(2, Math.ceil(len * RATE), RATE), B = toybox(ac, len, part.tune || 0, {}), { NOISE, say, tune, play, key, beats, pizz, tuba, bell, boom, pad, tick, hiss, glide, throat, wobble, step, whoosh, clunk, popS } = B;
  const kind = name => plot.voices?.[name] || ZOO[plot.cast[name]].voice, shots = show.shots.filter(s => s.from >= part.from - 1e-6 && s.from < part.to - 1e-6), cues = show.cues.filter(c => c[0] >= part.from - 1e-6 && c[0] < part.to - 1e-6).map(([t, ...c]) => [t - part.from, ...c]);

  const MOOD = {
    chase: (a, b) => { tune(a, b, .118, { drums: 1 }); beats(a, b, .236, (t, i) => { tick(t + .118, .05); if (i % 4 === 3) hiss(t, .07, .05, { from: 2000, to: 1500, dest: B.music }); }); },
    tender: (a, b) => { const C = [[60, 64, 67, 72], [57, 60, 64, 69], [53, 57, 60, 65], [55, 59, 62, 67]]; beats(a, b, 1.6, (t, i) => { const c = C[i % 4].map(n => n + key), end = min(b, t + 1.62); if (end - t > .3) pad(t, end, c.slice(0, 3), .02, 800); [0, 1, 2, 3].forEach(k => { if (t + k * .4 < b - .1) bell(t + k * .4, c[[0, 2, 1, 3][k]] + 12, .075); }); if (i % 2 === 1 && t + .8 < b) bell(t + .8, c[3] + 14, .06); }); },
  };
  shots.forEach((s, i) => { const mood = part.music?.[i]; if (!mood) return; let j = i; if (part.music[i - 1] === mood) return; while (part.music[j + 1] === mood) j++; const a = s.from - part.from + (i ? .02 : 0), b = shots[j].to - part.from - .06, hush = cues.find(c => ['cork', 'success', 'stomp', 'honk'].includes(c[1]) && c[0] > a + 1 && c[0] < b - 1); if (MOOD[mood]) MOOD[mood](a, b); else if (['sneak', 'play', 'party', 'build'].includes(mood)) play({ mood, name: s.name }, a, b, mood === 'build' ? undefined : mood === 'play' ? undefined : hush?.[0] < a + 1.5 ? hush[0] : undefined); else play({ mood, name: s.name }, a, b); });
  if (part.from > 0 && shots[0].whip) whoosh(.01, .2);

  const MORE = {
    sniff: t => { hiss(t, .3, .14, { from: 900, to: 2600, q: 1.2, a: .05 }); hiss(t + .17, .3, .12, { from: 1000, to: 3000, q: 1.2, a: .05 }); }, gulp: t => { glide(t, t + .13, 520, { to: 170, v: .35 }); glide(t + .13, t + .24, 190, { to: 420, v: .3 }); popS(t + .24, 380); },
    whistle: (t, d) => beats(t, t + d, .23, (a, i) => glide(a, a + .2, [1320, 1568, 1760, 1568, 1320, 1175][i % 6], { to: [1330, 1600, 1740, 1500, 1320, 1180][i % 6], v: .055, vib: .012 })), freeze: t => { [79, 78].forEach((n, i) => pizz(t + i * .09, n + key, .24)); clunk(t, .25, 900); },
    stomps: (t, d) => beats(t, t + d, .42, (a, i) => { const v = .45 + .5 * i * .42 / d; boom(a, v, 100); hiss(a, v * .22, .12, { from: 500, to: 200 }); }), waddle: (t, d) => beats(t, t + d, .35, (a, i) => { boom(a, .6, 90); glide(a, a + .2, 200 + (i % 2) * 40, { to: 330, v: .14, type: 'triangle' }); }),
    chatter: (t, d) => beats(t, t + d, .055, a => clunk(a, .22, 1500 + random() * 300)), sled: (t, d) => { hiss(t, .22, d, { from: 1600, to: 2200, q: .5, a: .3 }); beats(t + .3, t + d, .57, a => hiss(a, .14, .2, { from: 3000, to: 1400, q: .8, a: .05 })); }, roll: (t, d) => { beats(t, t + d, .1, (a, i) => { boom(a, .16 + .2 * i * .1 / d, 70 + random() * 30); }); hiss(t, .26, d, { from: 260, to: 420, q: .7, a: .3 }); },
    spin: (t, d) => { for (let i = 0; i < d / .16; i++) glide(t + i * .16, t + i * .16 + .15, 400 + i * 45, { to: 760 + i * 60, v: .08, type: 'triangle' }); }, honk: t => { throat(t, .6, 190, { to: 120, bend: 1.3, v: .95, rough: 27, deep: .7, mouth: [480, 1000, 2100], wide: 2, breath: .4, a: .02 }); wobble(t + .02, .6, 160, { to: 110, rate: 24, v: .4 }); }, burp: t => throat(t, .42, 210, { to: 130, v: .8, rough: 34, deep: .8, mouth: [420, 900, 1900], breath: .15, a: .015 }),
  };
  for (const [t, name, ...more] of cues) { if (plot.cast[name]) say(kind(name), t, more[0], more[1]); else if (MORE[name]) MORE[name](t, ...more); else if (NOISE[name]) NOISE[name](t, ...more); else throw new Error(`no such sound: ${name}`); }
  void tuba; void step; return ac.startRendering();
}

export async function score(show) {
  const plot = STORIES[show.story.long], n = Math.round(show.end * RATE), all = new AudioBuffer({ numberOfChannels: 2, length: n, sampleRate: RATE });
  for (const part of show.parts) { const b = await piece(show, part, plot), at = floor(part.from * RATE); for (let c = 0; c < 2; c++) { const to = all.getChannelData(c), from = b.getChannelData(c), m = min(from.length, n - at); for (let i = 0; i < m; i++) to[at + i] += from[i]; } }
  void max; return level(all);
}
