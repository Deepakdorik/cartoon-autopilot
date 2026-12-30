// Music and sounds of an automatic trip day. The tune, its key and its speed change from day to day; every camera and every
// game has its own sounds, placed exactly where the picture needs them. Everything is made here from scratch.
import { band, loudness } from './sound.js';
const RATE = 48000, { random, max, min, abs, sin } = Math;

// four little tunes of 32 steps, our own: 0 is a rest
const TUNES = [
  [79, 0, 76, 79, 0, 84, 0, 0, 81, 0, 77, 81, 0, 84, 0, 0, 79, 0, 76, 79, 0, 88, 86, 84, 83, 0, 79, 81, 83, 0, 0, 0],
  [72, 76, 79, 0, 76, 0, 79, 0, 81, 0, 79, 77, 76, 0, 0, 0, 74, 77, 81, 0, 77, 0, 81, 0, 83, 0, 81, 79, 84, 0, 0, 0],
  [84, 0, 0, 83, 84, 0, 79, 0, 81, 0, 0, 79, 81, 0, 76, 0, 77, 0, 77, 79, 81, 0, 79, 77, 76, 0, 74, 0, 72, 0, 0, 0],
  [76, 0, 76, 79, 0, 79, 81, 0, 84, 0, 81, 0, 79, 0, 0, 0, 77, 0, 77, 81, 0, 81, 83, 0, 86, 0, 84, 83, 84, 0, 0, 0],
], BASS = [[48, 53, 48, 55], [48, 45, 50, 55], [48, 53, 50, 48], [48, 45, 53, 55]];
const CHORD = { 48: [60, 64, 67], 53: [60, 65, 69], 55: [59, 62, 67], 45: [60, 64, 69], 50: [62, 65, 69] };

export async function jingle(story, show) {
  const end = story.end, L = story.lines, ac = new OfflineAudioContext(2, Math.round(end * RATE), RATE), B = band(ac, end, L), { room, hall, voice, music, N, tone, hiss, pizz, tuba, bell, boom, tick, pad, beats, whoosh, popS, clunk, slide } = B, slot = n => L.find(l => l.slot === n), shot = v => show.shots.find(s => s.view === v), night = l => l.show === 'land' && story[l.land === 'a' ? 'from' : 'to'].land === 'woods';
  for (const l of L) { const b = ac.createBuffer(1, l.pcm.length, RATE); b.copyToChannel(l.pcm, 0); const s = ac.createBufferSource(); s.buffer = b; s.connect(voice); s.connect(night(l) ? hall : room); s.start(l.t0); }

  // ---------- the tunes ----------
  const d = story.day, song = TUNES[d % 4], bass = BASS[d % 4], up = [0, 2, -2, 3, 1][d % 5], pace = [.143, .136, .15][d % 3], flute = d % 2;
  const lead = (t, n, v) => { if (flute) { tone(t, N(n), v, .17, { type: 'triangle', a: .02, dest: music }); tone(t, N(n) * 3, v * .1, .08, { dest: music }); } else { tone(t, N(n) * .97, v, .19, { to: N(n), a: .02, dest: music }); tone(t + .01, N(n) * 2, v * .16, .12, { dest: music }); } hiss(t, v * .1, .1, { from: 3200, to: 3000, q: 4, dest: music }); };
  const clap = (t, v) => { for (const q of [0, .011, .021]) hiss(t + q, v, .05, { from: 1600, to: 1300, q: 1.1, dest: music }); };
  const happy = (a, b, v = 1, step = pace, more = 0) => beats(a, b, step, (t, i) => { const k = i % 8, root = bass[(i >> 3) % 4], n = song[i % 32], u = up + more; if (n) { lead(t, n + u, .075 * v); pizz(t, n - 12 + u, .12 * v); } if (k === 0 || k === 4) tuba(t, root + u - (k ? 5 : 0) - 12, .26 * v); if (k === 2 || k === 6) for (const c of CHORD[root]) tone(t, N(c + u), .034 * v, .12, { type: 'triangle', dest: music }); if (k === 0 || k === 5) boom(t, .44 * v, 105); if (k === 4) clap(t, .17 * v); tick(t, k % 2 ? .05 * v : .028 * v); if (i % 64 === 0) bell(t, 84 + u, .1 * v); });
  const tiptoe = (a, b, v = 1) => { beats(a, b, .21, (t, i) => { const n = [48, 0, 51, 0, 50, 0, 51, 55, 48, 0, 53, 0, 51, 50, 48, 0][i % 16]; if (n) pizz(t, n + 12 + up, .15 * v); if (i % 4 === 0) boom(t, .24 * v, 82); tick(t, .02 * v); if (i % 16 === 15) bell(t, 84 + up, .05 * v); }); pad(a, b, [48, 55, 60].map(n => n + up), .012, 700); };
  const tada = (t, v = 1) => { for (const n of [60, 64, 67, 72, 76]) tone(t, N(n + up), .1 * v, .8, { type: 'triangle', dest: music }); [84, 88, 91, 96, 100].forEach((n, i) => bell(t + i * .06, n + up, .1 * v)); boom(t, .7 * v, 95); };
  const wiggle = (a, b, kind, v = 1) => { for (let q = a + .1; q < b; q += 1.11) { if (kind === 'hole') { for (const [e, f] of [[0, 740], [.13, 980]]) popS(q + e, f); continue; } if (kind === 'walker') { for (let i = 0; i < 6; i++) tone(q + i * .17, i % 2 ? 300 : 350, .09 * v, .06, { type: 'triangle', to: 180 }); continue; } for (let i = 0; i < 3; i++) { tone(q + i * .14, 230 + i * 40, .14 * v, .08, { type: 'triangle', to: 120 }); hiss(q + i * .14, .07 * v, .05, { from: kind === 'egg' ? 2600 : 1300, to: 700, q: 1.3 }); } } };

  // ---------- the parts of the day ----------
  const reveal = shot('reveal'), out = reveal.from + .3, spot = shot('spot'), last = L.at(-1), first = shot('low').from, tense = { sneeze: ['tickle', 'achoo'], hunt: ['head', 'found'] }[story.game], music_ = [];
  tiptoe(0, out - .1); tone(.03, 520, .12, .22, { type: 'triangle', to: 1040, a: .02 }); boom(.02, .55, 100); wiggle(0, reveal.from, story.from.hide);
  { slide(out - .22, .3, true, .14); popS(out, 420); clunk(out, .45, 260); tada(out + .1); for (let i = 0; i < 26; i++) hiss(out + .15 + i * .03, .05 * (1 - i / 30), .04, { from: 3000 + random() * 3000, to: 2500, q: 2 }); }
  happy(out + .65, first - .1, .6); let from = first - .05;
  if (tense) { const a = shot(tense[0]).from, b = tense[1] === 'found' ? slot('solved').big : slot('achoo').big; happy(from, a - .1, .85); tiptoe(a, b - .12, 1); from = b + (story.game === 'sneeze' ? .9 : .35); }
  if (story.game === 'dance') { const z = slot('freeze').big, r = shot('fall').from + .2; happy(from, z, 1.05, .134); from = r + 1.5; }
  happy(from, spot.from - .1, tense ? .85 : .9); void music_;
  tiptoe(spot.from + .15, last.t1 - .1, .9); tone(spot.from + .05, 880, .1, .35, { type: 'triangle', to: 420, a: .02 }); wiggle(spot.from + .5, last.t1, story.to.hide, .7); [72, 76, 79, 84].forEach((n, i) => bell(last.t1 + .12 + i * .09, n + up, .13)); boom(last.t1 + .5, .7, 85); bell(show.askAt(), 88, .12);

  // ---------- numbers, and what happens in each game ----------
  for (const l of L.filter(q => q.count)) l.nums.forEach(({ a, n }, i) => { popS(a, 420 + n * 90); bell(a, [72, 74, 76, 79, 81][(n - 1) % 5] + up, .12); boom(a, .3 + i * .06, 95 + i * 10); });
  const thud = (t, v = .6) => { clunk(t, v, 130); boom(t, v * .8, 80); hiss(t, v * .25, .12, { from: 700, to: 250, q: .8 }); }, boing = t => { tone(t, 180, .22, .3, { type: 'triangle', to: 620, a: .01 }); tone(t + .1, 420, .1, .26, { type: 'triangle', to: 240 }); };
  if (story.game === 'hunt') { const s = slot('solved'); boing(s.big + .4); [.62, .9].forEach((q, i) => popS(s.big + q, 380 - i * 60)); slide(s.big + .1, .3, false, .1); }
  if (story.game === 'tower') { const j = shot('jump'); for (let t = j.from; t < j.to; t += 1 / 1.35) { slide(t + .05, .3, true, .1); thud(t + .72, .45); } const c = slot('count'); c.nums.forEach(({ a }, i) => i && boing(a - .25)); const h = shot('heap').from; for (let i = 0; i < 7; i++) clunk(h - .5 + i * .085, .3 + i * .05, 300 - i * 25); thud(h + .06, .9); tada(h + .5, .6); }
  if (story.game === 'push') { const s = shot('stuck'); beats(s.from, s.to, .055, (t, i) => { hiss(t, .1, .05, { from: 500 + (i % 3) * 120, to: 300, q: 1.2 }); }); tone(s.from, 90, .13, s.to - s.from, { type: 'sawtooth', to: 120, cut: 320, a: .05 }); const p = slot('count').big; beats(p, shot('boop').from, .09, (t, i) => tone(t, 95 + i * 7, .1, .08, { type: 'sawtooth', cut: 420 })); const b = slot('boop').big + .1; popS(b, 1200); whoosh(b + .06, .5); tone(b + .05, 160, .22, .9, { type: 'sawtooth', to: 900, cut: 1500, a: .02 }); for (let i = 0; i < 5; i++) hiss(b + .1 + i * .12, .2 - i * .03, .16, { from: 1800 + i * 400, to: 900, q: .8 }); }
  if (story.game === 'sneeze') { const k = shot('tickle'); for (let q = k.from + .2; q < k.to; q += .32) tone(q, 1500 + random() * 700, .035, .06, { to: 2300 }); const z = slot('achoo').big; tone(z - .5, 220, .1, .45, { type: 'triangle', to: 900, a: .3 }); hiss(z, .7, .55, { from: 2600, to: 380, q: .5, a: .01 }); boom(z, 1, 70); tone(z, 260, .3, .4, { type: 'sawtooth', to: 80, cut: 900 }); whoosh(z + .12, .5); slide(z + .15, .9, true, .1); slide(z + .3, .9, true, .08); thud(z + 1.1, .6); thud(z + 1.24, .5); slot('count').nums.forEach(({ a }) => { hiss(a - .08, .2, .14, { from: 900, to: 2200, q: .8 }); boing(a - .06); }); }
  if (story.game === 'dance') { for (const l of [slot('teach'), slot('dance')]) for (const m of l.moves) { if (m.k === 'clap') clap(m.a + .08, .5); else if (m.k === 'spin') { slide(m.a, .35, true, .16); whoosh(m.a + .05, .25); } else { popS(m.a, 340); boom(m.a + .2, .5, 100); } } const z = slot('freeze').big; clunk(z, .5, 700); bell(z, 96, .16); tone(z, N(84), .1, .5, { to: N(83) }); const f = slot('fall'), go = f.t0 + (f.t1 - f.t0) * .42; tone(shot('fall').from, 300, .07, max(.2, go - shot('fall').from), { type: 'triangle', to: 420, a: .05 }); [0, .2, .32, .45, .6].forEach((q, i) => { slide(go + q, .3, false, .09); thud(go + q + .36, .75 - i * .08); }); }

  if (story.game === 'sled') { // the giant turtle: the ground shakes when she stands up and when she walks, she is a sledge, and she snores
    const a = reveal.from; for (let i = 0; i < 9; i++) thud(a + .2 + i * .11, .35 + i * .05); const w = shot('low').from; beats(w, shot('arrive').from, .374, t => { boom(t, .8, 62); hiss(t, .1, .14, { from: 500, to: 200, q: .8 }); }); const c = slot('cookie'); for (let i = 0; i < 4; i++) popS(c.t0 + .2 + i * .22, 700 - i * 90); const z = slot('count').big; whoosh(z, .6); slide(z, 1.4, false, .16); hiss(z, .3, slot('count').t1 + 1.5 - z, { from: 900, to: 2600, q: .5, a: .2 }); const s = slot('sleepy'); for (const q of [.15, 1.0]) tone(s.t1 + q, 95, .16, .5, { type: 'sawtooth', to: 62, cut: 300, a: .2 });
  }

  // ---------- the places ----------
  for (const s of show.shots) {
    const a = s.from, len = s.to - s.from, l = s.line; if (l.show === 'road') { tone(a, 66, .08, len, { type: 'sawtooth', to: 70, cut: 210, a: .05 }); hiss(a, .12, len, { from: 900, to: 1200, q: .5, a: .08 }); whoosh(a + .1, .24); continue; }
    const land = story[l.land === 'a' ? 'from' : 'to'].land; if (land === 'woods') for (let q = a; q < s.to - .1; q += .5 + random() * .2) for (let i = 0; i < 4; i++) tone(q + i * .035, 4300 + (i % 2) * 140, .009, .028); if (land === 'beach') hiss(a, .035, len, { from: 420, to: 760, q: .5, a: len * .45 }); if (land === 'snow') hiss(a, .014, len, { from: 700, to: 1100, q: 1.4, a: .3 }); if (['meadow', 'pumpkin', 'candy'].includes(land) && len > 1.6) for (const [q, f] of [[.3, 3100], [.42, 3500], [.54, 3200], [1.3, 2900], [1.4, 3400]]) tone(a + q, f, .02, .07, { to: f * 1.15, a: .01 });
    if (['together', 'talk', 'group', 'found', 'hold', 'bye'].includes(s.view)) whoosh(max(0, a - .06), .1);
  }
  { const a = shot('low').from; for (const [q, n] of [[.02, 72], [.17, 76]]) for (const f of [N(n), N(n) * 1.26]) tone(a + q, f, .08, q > .1 ? .22 : .09, { type: 'square', cut: 2400, a: .008 }); for (const [q, v] of [[.02, .3], [.34, .55], [.42, .35], [.7, .3]]) if (q < shot('low').to - a) hiss(a + q, v, .42, { from: 3600, to: 700, q: .6, a: .02 }); }
  { const a = shot('arrive').from; for (let i = 0; i < 8; i++) tone(a + .1 + i * .13, 340 + (i % 3) * 60, .06, .08, { type: 'triangle', to: 520 }); tada(a + .75, .45); }
  void min; void abs; void sin; return loudness(await ac.startRendering(), L);
}
