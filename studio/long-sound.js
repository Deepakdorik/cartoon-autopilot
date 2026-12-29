// The sound of a long episode, made part by part: a computer mixes ten short pieces much faster than one of four minutes.
// A small orchestra plays, every animal has its own voice, and the simple noises come from the toy box of the short episodes.
import { toybox } from './munchy-sound.js';
import { level } from './voices.js';
import { orchestra, play, talker, SILLY } from './orchestra.js';
import { STORIES } from './long-scenes.js';

const RATE = 48000, TAIL = 2, { random, min, max, floor } = Math;

async function piece(show, part, plot) {
  const len = part.to - part.from + TAIL, ac = new OfflineAudioContext(2, Math.ceil(len * RATE), RATE), B = toybox(ac, len, part.tune || 0, {}), { NOISE, say, key, beats, pizz, boom, hiss, glide, throat, wobble, whoosh, clunk, popS } = B;
  const shots = show.shots.filter(s => s.from >= part.from - 1e-6 && s.from < part.to - 1e-6), cues = show.cues.filter(c => c[0] >= part.from - 1e-6 && c[0] < part.to - 1e-6).map(([t, ...c]) => [t - part.from, ...c]);
  const line = v => { const g = ac.createGain(); g.gain.value = v; g.connect(B.out); return g; }, band = line(.62), mouth = line(.8), O = orchestra(ac, band, len), M = orchestra(ac, mouth, len), talk = talker(M), silly = SILLY(M), KEY = { picnic: 0, off: 2, pond: -2, candy: 5, balloon: 0, snow: 3, trap: -2, woods: 2, why: 0, home: 0, feast: 5, again: 0 }[part.name] || 0;
  shots.forEach((s, i) => { const mood = part.music?.[i]; if (!mood || part.music[i - 1] === mood) return; let j = i; while (part.music[j + 1] === mood) j++; play(O, mood, s.from - part.from + (i ? .02 : 0), shots[j].to - part.from - .05, part.tune || 0, KEY); });
  // the band steps back a little while somebody calls out or something big happens
  for (const [t, name] of cues) if (plot.cast[name] || ['stomp', 'cork', 'burp', 'spit', 'splat', 'raspberry', 'sneeze', 'slurpUp', 'trumpetIn'].includes(name)) { band.gain.setTargetAtTime(.4, max(0, t - .03), .03); band.gain.setTargetAtTime(.62, t + .4, .12); }
  const inside = (who, mood, seed) => t => { const b = M.hold(who + 'inside', () => { const box = talker({ put: d => d, hold: (_, f) => f() }); let d; for (let i = 0; i <= seed; i++) d = box(who, 0, mood); let a = 0, c = 0; return d.map(x => { a += (x - a) * .07; c += (a - c) * .07; return c * 5; }); }); M.put(b, t, .45, 0, .1); };
  if (part.from > 0 && shots[0].whip) whoosh(.01, .2);

  const MORE = {
    ...silly, drumroll: (t, d) => beats(t, t + d, .045, (a, i) => O.snare(a, .05 + .16 * i * .045 / d)), boom: t => boom(t, .9, 90), hamsterIn: inside('hamster', 'ooh', 0), trumpetIn: inside('elephant', 'cheer', 1), hic: t => { glide(t, t + .07, 340, { to: 1300, v: .3 }); clunk(t, .5, 500); popS(t + .05, 700); }, spit: t => { popS(t, 260); hiss(t, .7, .3, { from: 2600, to: 700, q: .6 }); glide(t, t + .35, 300, { to: 1500, v: .16 }); boom(t, .8, 120); },
    sniff: t => { hiss(t, .3, .14, { from: 900, to: 2600, q: 1.2, a: .05 }); hiss(t + .17, .3, .12, { from: 1000, to: 3000, q: 1.2, a: .05 }); }, gulp: t => { glide(t, t + .13, 520, { to: 170, v: .35 }); glide(t + .13, t + .24, 190, { to: 420, v: .3 }); popS(t + .24, 380); },
    whistle: (t, d) => beats(t, t + d, .23, (a, i) => glide(a, a + .2, [1320, 1568, 1760, 1568, 1320, 1175][i % 6], { to: [1330, 1600, 1740, 1500, 1320, 1180][i % 6], v: .055, vib: .012 })), freeze: t => { [79, 78].forEach((n, i) => pizz(t + i * .09, n + key, .24)); clunk(t, .25, 900); },
    stomps: (t, d) => beats(t, t + d, .42, (a, i) => { const v = .45 + .5 * i * .42 / d; boom(a, v, 100); hiss(a, v * .22, .12, { from: 500, to: 200 }); }), waddle: (t, d) => beats(t, t + d, .35, (a, i) => { boom(a, .6, 90); glide(a, a + .2, 200 + (i % 2) * 40, { to: 330, v: .14, type: 'triangle' }); }),
    chatter: (t, d) => beats(t, t + d, .055, a => clunk(a, .22, 1500 + random() * 300)), sled: (t, d) => { hiss(t, .22, d, { from: 1600, to: 2200, q: .5, a: .3 }); beats(t + .3, t + d, .57, a => hiss(a, .14, .2, { from: 3000, to: 1400, q: .8, a: .05 })); }, roll: (t, d) => { beats(t, t + d, .1, (a, i) => { boom(a, .16 + .2 * i * .1 / d, 70 + random() * 30); }); hiss(t, .26, d, { from: 260, to: 420, q: .7, a: .3 }); },
    spin: (t, d) => { for (let i = 0; i < d / .16; i++) glide(t + i * .16, t + i * .16 + .15, 400 + i * 45, { to: 760 + i * 60, v: .08, type: 'triangle' }); }, honk: t => { throat(t, .6, 190, { to: 120, bend: 1.3, v: .95, rough: 27, deep: .7, mouth: [480, 1000, 2100], wide: 2, breath: .4, a: .02 }); wobble(t + .02, .6, 160, { to: 110, rate: 24, v: .4 }); }, burp: t => throat(t, .42, 210, { to: 130, v: .42, rough: 34, deep: .8, mouth: [420, 900, 1900], breath: .15, a: .015 }),
  };
  for (const [t, name, ...more] of cues) { if (plot.cast[name]) { const who = plot.cast[name], v = more[1] ?? .5; if (who === 'elephant' && ['shout', 'cheer'].includes(more[0])) say('trumpet', t, more[0], v * .75); else talk(who, t, more[0], v); } else if (MORE[name]) MORE[name](t, ...more); else if (NOISE[name]) NOISE[name](t, ...more); else throw new Error(`no such sound: ${name}`); }
  O.done(); M.done(); return ac.startRendering();
}

export async function score(show) {
  if (show.story.long === 'dance') return (await import('./dance-sound.js')).score(show); // a song is made in one piece
  const plot = STORIES[show.story.long], n = Math.round(show.end * RATE), all = new AudioBuffer({ numberOfChannels: 2, length: n, sampleRate: RATE });
  for (const part of show.parts) { const b = await piece(show, part, plot), at = floor(part.from * RATE); for (let c = 0; c < 2; c++) { const to = all.getChannelData(c), from = b.getChannelData(c), m = min(from.length, n - at); for (let i = 0; i < m; i++) to[at + i] += from[i]; } }
  void max; return level(all);
}
