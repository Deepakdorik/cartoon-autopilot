// The sound of "That's NOT a Bunny!": the singers (songs/bunny.mp3, made once by autopilot/sing.py), a small band that
// plays the same tune, and the noises of the story, all on the beat.
import { toybox } from './munchy-sound.js';
import { level } from './voices.js';
import { orchestra, talker, SILLY } from './orchestra.js';
import { SONG } from './songs/bunny.js';
const RATE = 48000, BEAT = SONG.beat, BAR = 4 * BEAT, { sin, round, floor } = Math, ANIMALS = ['hamster', 'pig', 'bear', 'elephant'];

// ============================== the band ==============================
const TRI = { C: [48, [60, 64, 67]], F: [41, [60, 65, 69]], G: [43, [59, 62, 67]] };
function groove(O, { bar, chords, up, band, clap = [], notes }) {
  const t0 = bar * BAR, full = band === 'full', toy = band === 'toy', at = b => t0 + b * BEAT;
  for (let i = 0; i < 8; i++) {
    const b = i / 2, [root, tri] = TRI[chords[floor(b)]], t = at(b);
    if (!toy) { if (i % 2 === 0) O.drum(t, full ? .62 : .5); if (i % 4 === 2) { O.clap(t, full ? .3 : .22); if (full) O.snare(t, .12); } O.brush(t, i % 2 ? .13 : .05); O.note('bass', t, root + up + (i % 2 ? 12 : 0) - (root > 46 ? 12 : 0), i % 2 ? .3 : .52, -.1, .05); }
    if (i % 2) tri.forEach((n, j) => O.note('uke', t + j * .007, n + 12 + up, toy ? .12 : .17, -.4 + j * .06, .15)); else if (toy) O.note('pizz', t, root + 12 + up, .2, -.1, .2);
    if (full && i % 2 === 0) tri.forEach((n, j) => O.note('piano', t, n + up, .1, -.2 + j * .15, .15));
  }
  for (const [b, n, long] of notes) { if (toy) O.note('box', at(b), n + 12, .16, .2, .5); else { O.note('marimba', at(b), n + up, full ? .26 : .16, .25, .2); if (full) { O.note('glock', at(b), n + 12 + up, .09, .35, .4); if (long > .7) { const tri = TRI[chords[floor(b)]][1]; O.brass(at(b), tri.map(q => q + up), .2, .16); } } } }
  for (const b of clap) { O.clap(at(b), .5); O.clap(at(b) + .012, .35); } // the two claps to join in with
  if ([3, 11, 14].includes(bar)) O.cymbal(t0, .16); if ([4, 15].includes(bar)) for (let k = 0; k < 4; k++) O.snare(at(2.5) + k * BEAT / 8, .07 + k * .035);
}

export async function score(show) {
  const len = show.end + 2, ac = new OfflineAudioContext(2, Math.ceil(len * RATE), RATE), B = toybox(ac, len, 0, {}), { NOISE, boom, clunk, popS, glide } = B, line = v => { const g = ac.createGain(); g.gain.value = v; g.connect(B.out); return g; };
  const band = line(.54), mouths = line(.92), O = orchestra(ac, band, len), M = orchestra(ac, mouths, len), talk = talker(M), silly = SILLY(M);
  for (const s of SONG.lines) if (s.band) groove(O, s);
  { const file = await fetch('songs/bunny.mp3'); if (!file.ok) throw new Error('The singers are missing'); const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = await ac.decodeAudioData(await file.arrayBuffer()); g.gain.value = 1.25; s.connect(g).connect(B.out); s.start(0); }
  // the opening: a drum roll inside the box, then a chord when the hamster jumps out
  for (let k = 0; k < 8; k++) O.wood(k * BEAT / 4, k % 2 === 0, .16); O.brass(2 * BEAT, [60, 64, 67, 72], .3, .2); O.drum(2 * BEAT, .7); O.cymbal(2 * BEAT, .16); for (let k = 0; k < 4; k++) O.snare(3 * BEAT + k * BEAT / 4, .1 + k * .05);
  // the guessing part: tiptoe music, one step on every half beat, and a run upwards while they count
  const G = b => 5 * BAR + b * BEAT; O.brass(G(1), [45, 48, 51], .35, .2); O.drum(G(1), .7);
  const STEPS = [57, 0, 60, 0, 64, 0, 60, 0]; for (let i = 0; i < 24; i++) { const t = G(4 + i / 2), n = STEPS[i % 8]; if (n) { O.note('pizz', t, n, .32, .15, .3); O.bassoon(t, n - 12, .16, .24); } if (i % 2 === 0) { O.wood(t, i % 4 === 0, .14); O.note('bass', t, 45, .34, 0, .1); if (i > 7) O.drum(t, .4); } if (i > 7 && i % 4 === 2) O.clap(t, .22); }
  for (let i = 0; i < 16; i++) { const t = G(16 + i / 4); if (i < 15) { O.note('pizz', t, 57 + i, .2 + i * .01, sin(i) * .4, .3); if (i % 2 === 0) { O.strings(t, [45 + i, 52 + i], .3, .04 + i * .004); O.drum(t, .2 + i * .03); } } }
  // the surprise: one huge chord, then nothing at all while everybody stares
  { const t = G(20); O.brass(t, [48, 55, 60, 64, 67, 72], .7, .22); O.cymbal(t, .3); O.drum(t, .9); boom(t, 1, 90); }
  // the end: a full stop, a bump, and a question that is not answered
  { const t = b => 16 * BAR + b * BEAT; O.brass(t(0), [50, 54, 57, 62, 66], .35, .22); O.drum(t(0), .8); O.cymbal(t(0), .2); O.note('bass', t(0), 38, .6); [[1.5, 62], [2, 66], [2.5, 69], [3, 74]].forEach(([b, n]) => { O.note('pizz', t(b), n, .36, .1, .3); O.note('glock', t(b), n + 12, .12, .3, .5); }); }

  const MORE = { ...silly, rattle: t => [0, .06, .12].forEach((d, i) => { clunk(t + d, .55 - i * .12, 520 + (i % 2) * 260); boom(t + d, .2, 150); }), drumroll: (t, d) => { for (let a = 0; a < d; a += .045) O.snare(t + a, .05 + .17 * a / d); }, blink: t => { popS(t, 1250); glide(t, t + .06, 1500, { to: 2300, v: .1 }); } };
  for (const [t, name, ...more] of show.cues) { if (ANIMALS.includes(name)) talk(name, t, more[0], more[1] ?? .5); else if (MORE[name]) MORE[name](t, ...more); else if (NOISE[name]) NOISE[name](t, ...more); else throw new Error(`no such sound: ${name}`); }
  O.done(); M.done(); const b = await ac.startRendering(), n = round(show.end * RATE), out = new AudioBuffer({ numberOfChannels: 2, length: n, sampleRate: RATE });
  for (let c = 0; c < 2; c++) { const x = b.getChannelData(c).slice(0, n); for (let i = 0; i < 2400; i++) x[n - 1 - i] *= i / 2400; out.copyToChannel(x, c); } return level(out);
}
