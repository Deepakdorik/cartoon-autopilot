// The sound of "Who's in the Box?": the animals sing the song in nonsense words, a small band plays on the beat, and the
// noises of the story land on it too. The notes come from dance-scenes.js, so mouths and voices always agree.
import { toybox } from './munchy-sound.js';
import { level } from './voices.js';
import { orchestra, talker, SILLY } from './orchestra.js';
import { NOTES, SONG, CHORDS, BEAT, BAR } from './dance-scenes.js';

const RATE = 48000, { sin, cos, PI, exp, min, max, floor, round, random, abs } = Math;

// ============================== singing: a sum of pure tones, shaped like a mouth that opens and closes ==============================
const SHAPE = { u: [340, 820, 2350], a: [820, 1280, 2700], o: [540, 920, 2500], e: [520, 1950, 2700], i: [310, 2350, 3100], shut: [230, 700, 2200] };
const WORD = { boo: ['b', 'u', 'u'], ba: ['b', 'a', 'a'], bop: ['b', 'o', 'a', 'p'], hey: ['h', 'e', 'i'], uh: ['', 'a', 'o'], oh: ['', 'o', 'u'], ooh: ['', 'u', 'o'] };
const SINGER = { hamster: { shift: 0, size: 1.42, v: .34, pan: -.2, vib: .008 }, pig: { shift: -12, size: 1.12, v: .36, pan: .2, vib: .006, buzz: .1 }, bear: { shift: -24, size: .86, v: .46, pan: .35, vib: .005, buzz: .16 }, elephant: { shift: -12, size: .8, v: .3, pan: -.35, vib: .007, brass: 1 }, hippo: { shift: -24, size: .8, v: .34, pan: 0, vib: .005 }, tiny: { shift: 12, size: 1.75, v: .4, pan: 0, vib: .014 } };
export function sung(who, word, midi, sec) {
  const S = SINGER[who], [first, v0, v1, last] = WORD[word], f0 = 440 * 2 ** ((midi + S.shift - 69) / 12), n = round(sec * RATE), d = new Float32Array(n), H = max(3, min(44, floor(9500 / f0))), ph = new Float32Array(H), amp = new Float32Array(H), aim = new Float32Array(H); let base = 0, air = 0;
  for (let i = 0; i < n; i++) {
    const t = i / RATE, u = i / n;
    if (i % 96 === 0) { const open = first === 'b' ? min(1, t / .05) : 1, m = u * u * (3 - 2 * u), shut = last === 'p' ? max(0, (u - .82) / .18) : 0; for (let h = 0; h < H; h++) { const f = f0 * (h + 1); let a = 0; for (let k = 0; k < 3; k++) { const mouth = SHAPE[v0][k] * (1 - m) + SHAPE[v1][k] * m, c = (SHAPE.shut[k] + (mouth - SHAPE.shut[k]) * open * (1 - shut)) * S.size, w = [150, 190, 320][k] * S.size; a += [1, .75, .42][k] / (1 + ((f - c) / w) ** 2); } aim[h] = (a + .05) / (h + 1) ** (S.brass ? .35 : .62); } }
    const pitch = f0 * 2 ** ((-1.1 * exp(-t * 45) + sin(t * 2 * PI * 5.8) * S.vib * 17 * min(1, max(0, t - .12) * 5)) / 12); let x = 0;
    for (let h = 0; h < H; h++) { amp[h] += (aim[h] - amp[h]) * .006; ph[h] += pitch * (h + 1) / RATE; if (ph[h] > 1) ph[h] -= floor(ph[h]); x += sin(ph[h] * 2 * PI) * amp[h]; }
    if (S.buzz) { base += pitch / 2 / RATE; x *= 1 - S.buzz + S.buzz * sin(base * 2 * PI); } air += ((random() * 2 - 1) - air) * .4; x += air * (first === 'h' ? .5 * exp(-t * 22) : 0) + air * .02;
    d[i] = x * min(1, t / (first === 'b' ? .006 : .02)) * min(1, (sec - t) / (last === 'p' ? .035 : .06)) * (.8 + .2 * exp(-t * 9)) + (first === 'b' ? sin(2 * PI * 120 * S.size * t) * exp(-t * 70) * .5 : 0);
  }
  let p = 0; for (const x of d) p = max(p, abs(x)); for (let i = 0; i < n; i++) d[i] /= p || 1; return d;
}

// ============================== the band ==============================
const TRI = { C: [48, [60, 64, 67]], F: [41, [60, 65, 69]], G: [43, [59, 62, 67]] };
function groove(O, { bar, line, up, band }, tune) {
  const t0 = bar * BAR, full = band === 'full', toy = band === 'toy', at = b => t0 + b * BEAT;
  for (let i = 0; i < 8; i++) {
    const b = i / 2, [root, tri] = TRI[CHORDS[line][floor(b)]], t = at(b);
    if (!toy) { if (i % 2 === 0) O.drum(t, full ? .62 : .5); if (i % 4 === 2) { O.clap(t, full ? .3 : .22); if (full) O.snare(t, .12); } O.brush(t, i % 2 ? .13 : .05); O.note('bass', t, root + up + (i % 2 ? 12 : 0) - (root > 46 ? 12 : 0), i % 2 ? .3 : .52, -.1, .05); }
    if (i % 2) tri.forEach((n, j) => O.note('uke', t + j * .007, n + 12 + up, toy ? .12 : .17, -.4 + j * .06, .15)); else if (toy) O.note('pizz', t, root + 12 + up, .2, -.1, .2);
    if (full && i % 2 === 0) tri.forEach((n, j) => O.note('piano', t, n + up, .1, -.2 + j * .15, .15));
  }
  for (const [b, , n, long] of tune) { if (toy) O.note('box', at(b), n + 12, .16, .2, .5); else { O.note('marimba', at(b), n + up, full ? .26 : .16, .25, .2); if (full) { O.note('glock', at(b), n + 12 + up, .09, .35, .4); if (long > .7) { const tri = TRI[CHORDS[line][floor(b)]][1]; O.brass(at(b), tri.map(q => q + up), .2, .16); } } } }
  if (line === 'b' && bar !== 10) for (const b of [3, 3.5]) { O.clap(at(b), .5); O.clap(at(b) + .012, .35); } // the two claps to join in with
  if (full && line === 'c') O.cymbal(t0, .16); if (line === 'd') for (let k = 0; k < 4; k++) O.snare(at(2.5) + k * BEAT / 8, .07 + k * .035);
}

export async function score(show) {
  const len = show.end + 2, ac = new OfflineAudioContext(2, Math.ceil(len * RATE), RATE), B = toybox(ac, len, 0, {}), { NOISE, boom, clunk, popS, glide } = B, line = v => { const g = ac.createGain(); g.gain.value = v; g.connect(B.out); return g; };
  const band = line(.66), mouths = line(.92), O = orchestra(ac, band, len), M = orchestra(ac, mouths, len), talk = talker(M), silly = SILLY(M);
  for (const s of SONG) groove(O, s, NOTES.filter(n => n.t >= s.bar * BAR - .01 && n.t < (s.bar + 1) * BAR - .01).map(n => [(n.t - s.bar * BAR) / BEAT, n.word, n.n - s.up, n.sec / BEAT]));
  for (const n of NOTES) n.who.forEach((who, i) => { const S = SINGER[who], many = n.who.length; M.put(M.hold(`sing${who}${n.word}${n.n}${n.sec}`, () => sung(who, n.word, n.n, n.sec)), n.t + (many > 1 ? i * .004 : 0), S.v * (many > 1 ? 1.25 / many ** .55 : 1.15), many > 1 ? S.pan : 0, .16); });

  // the opening: a drum roll inside the box, then a chord when the hamster jumps out
  for (let k = 0; k < 8; k++) O.wood(k * BEAT / 4, k % 2 === 0, .16); O.brass(2 * BEAT, [60, 64, 67, 72], .3, .2); O.drum(2 * BEAT, .7); O.cymbal(2 * BEAT, .16); for (let k = 0; k < 4; k++) O.snare(3 * BEAT + k * BEAT / 4, .1 + k * .05);
  // the guessing part: tiptoe music, one step on every half beat
  const G = b => 5 * BAR + b * BEAT; O.brass(G(1), [45, 48, 51], .35, .2); O.drum(G(1), .7);
  [57, 0, 60, 0, 64, 63, 60, 0, 57, 0, 60, 0, 65, 64, 60, 0].forEach((n, i) => { const t = G(4 + i / 2); if (n) { O.note('pizz', t, n, .34, .15, .3); O.bassoon(t, n - 12, .16, .28); } if (i % 2 === 0) { O.wood(t, i % 4 === 0, .14); O.note('bass', t, 45, .34, 0, .1); if (i > 7) O.drum(t, .4); } if (i > 7 && i % 4 === 2) O.clap(t, .22); });
  for (let i = 0; i < 16; i++) { const t = G(12 + i / 4); if (i < 15) { O.note('pizz', t, 57 + i, .24 + i * .012, sin(i) * .4, .3); if (i % 2 === 0) { O.strings(t, [45 + i, 52 + i], .3, .05 + i * .005); O.drum(t, .2 + i * .03); } } }
  // the surprise: one huge chord, then nothing at all while everybody stares
  { const t = G(16); O.brass(t, [48, 55, 60, 64, 67, 72], .7, .22); O.cymbal(t, .3); O.drum(t, .9); boom(t, 1, 90); }
  // the end: a full stop, a bump, and a question that is not answered
  { const t = b => 14 * BAR + b * BEAT; O.brass(t(0), [50, 54, 57, 62, 66], .35, .22); O.drum(t(0), .8); O.cymbal(t(0), .2); O.note('bass', t(0), 38, .6); [[1.5, 62], [2, 66], [2.5, 69], [3, 74]].forEach(([b, n]) => { O.note('pizz', t(b), n, .36, .1, .3); O.note('glock', t(b), n + 12, .12, .3, .5); }); }

  const MORE = { ...silly, rattle: t => [0, .06, .12].forEach((d, i) => { clunk(t + d, .55 - i * .12, 520 + (i % 2) * 260); boom(t + d, .2, 150); }), drumroll: (t, d) => { for (let a = 0; a < d; a += .045) O.snare(t + a, .05 + .17 * a / d); }, blink: t => { popS(t, 1250); glide(t, t + .06, 1500, { to: 2300, v: .1 }); } };
  for (const [t, name, ...more] of show.cues) { if (SINGER[name]) talk(name, t, more[0], more[1] ?? .5); else if (MORE[name]) MORE[name](t, ...more); else if (NOISE[name]) NOISE[name](t, ...more); else throw new Error(`no such sound: ${name}`); }
  O.done(); M.done(); const b = await ac.startRendering(), n = round(show.end * RATE), out = new AudioBuffer({ numberOfChannels: 2, length: n, sampleRate: RATE });
  for (let c = 0; c < 2; c++) { const x = b.getChannelData(c).slice(0, n); for (let i = 0; i < 2400; i++) x[n - 1 - i] *= i / 2400; out.copyToChannel(x, c); } void cos; return level(out);
}
