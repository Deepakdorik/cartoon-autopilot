// Music and sound effects for any daily story, picked from what happens in it. All of it is made here from scratch.
import { band, loudness } from './sound.js';
const RATE = 48000, { sin, PI, max, min, floor, random, tanh } = Math;

export function dryVoices(story) { // silent-ish stand-ins of a realistic length, to try a story without any recording
  for (const l of story.lines) { const d = max(.9, l.voice.length * .068), N = floor(d * RATE), x = l.pcm = new Float32Array(N); for (let i = 0; i < N; i++) x[i] = .12 * sin(i / RATE * 2 * PI * 170) * max(0, sin(i / RATE * PI * 9)) * min(1, (N - i) / 3000); l.len = d; l.curve = Array.from({ length: floor(d * 100) }, (_, i) => max(0, sin(i / 100 * PI * 9)) * .8); l.voiced = l.curve.map(() => true); l.said = []; }
}

const LOW = ['talk', 'hook', 'stop'];
export async function tune(story, show) {
  const end = story.end, lines = story.lines, ac = new OfflineAudioContext(2, Math.round(end * RATE), RATE), B = band(ac, end, lines), { room, hall, voice, music, fx, N, tone, hiss, pizz, tuba, bell, boom, tick, pad, beats, whoosh, popS, zap, clunk, step, slide } = B, S = show.S, kind = story.kind;

  for (const l of lines) { // the voices: a scammer sounds like a phone, a shout echoes
    const b = ac.createBuffer(1, l.pcm.length, RATE); b.copyToChannel(l.pcm, 0); const s = ac.createBufferSource(); s.buffer = b; let o = s; const g = ac.createGain();
    if (l.who === 'fraud') { const lo = ac.createBiquadFilter(), hi = ac.createBiquadFilter(), w = ac.createWaveShaper(); lo.type = 'highpass'; lo.frequency.value = 380; hi.type = 'lowpass'; hi.frequency.value = 3400; w.curve = Float32Array.from({ length: 1024 }, (_, i) => tanh((i / 512 - 1) * 2) * .85); s.connect(lo).connect(w).connect(hi); o = hi; g.gain.value = .85; }
    o.connect(g); g.connect(voice); g.connect(l.act === 'shout' || kind === 'lift' ? hall : room); s.start(l.t0);
  }

  // ---------- music, section by section ----------
  const seed = [...story.title].reduce((a, c) => a + c.charCodeAt(0), 0) % 5, key = seed - 2, P = (t, n, v) => pizz(t, n + key, v), U = (t, n, v) => tuba(t, n + key, v);
  const fixAt = lines.find(l => l.beat === 'fix') || lines.find(l => l.beat === 'recap') || lines.at(-1);
  const groups = []; for (const l of lines) { const mood = LOW.includes(l.beat) ? 'sneak' : ['recap', 'ask', 'end'].includes(l.beat) ? 'happy' : l.beat; const g = groups.at(-1); if (g && g.mood === mood) g.b = l.t1; else { if (g) g.b = l.t0; groups.push({ mood, a: l.t0, b: l.t1 }); } }
  groups[0].a = 0; groups.at(-1).b = end - .45; const walk = [[50, 0, 57, 0, 56, 0, 57, 53], [50, 53, 0, 57, 50, 0, 56, 0], [50, 0, 62, 57, 0, 56, 53, 0], [38, 50, 0, 53, 0, 57, 56, 0], [50, 57, 53, 0, 58, 57, 0, 53]][seed];
  let part = 0; for (const { mood, a, b } of groups) {
    if (mood === 'sneak') part++ % 2 ? beats(a, b, .25, (t, i) => { if (i % 2 === 0) U(t, i % 4 ? 45 : 38); else P(t, [62, 65, 63, 65][(i >> 1) % 4], .13); if (i % 8 === 0) boom(t, .3); tick(t, .03); }) : beats(a, b, .25, (t, i) => { const n = walk[i % 8]; if (n) P(t, n, .2); if (i % 8 === 0) boom(t, .34); tick(t, i % 2 ? .02 : .04); });
    if (mood === 'worse') { pad(a, b, [38, 44, 50].map(n => n + key), .028, 800); beats(a, b, .62, t => { boom(t, .58, 74); boom(t + .17, .36, 62); }); }
    if (mood === 'climax') { pad(a, b, [38, 45, 46].map(n => n + key), .032, 1100); beats(a, b, .165, (t, i) => { boom(t, i % 4 === 0 ? .62 : .24, i % 4 ? 130 : 95); P(t, 50 + [0, 1, 0, 3][i % 4], .14); }); }
    if (mood === 'fix') beats(a, b, .15, (t, i) => { boom(t, i % 4 === 0 ? .55 : .2, i % 4 ? 140 : 95); if (i % 2 === 0) P(t, [62, 65, 69, 74, 73, 69, 65, 64][(i >> 1) % 8], .16); tick(t, .05); });
    if (mood === 'twist') beats(a, b, .27, (t, i) => { if (i % 2 === 0) U(t, [38, 38, 43, 45][(i >> 1) % 4], .28); else P(t, 57, .1); });
    if (mood === 'happy') beats(a, b, .25, (t, i) => { P(t, [50, 57, 62, 57, 55, 59, 62, 59][i % 8] + (i % 16 > 7 ? 2 : 0), .13); if (i % 8 === 0) bell(t, 74 + key, .07); if (i % 4 === 0) boom(t, .3); if (i % 4 === 2) hiss(t, .06, .08, { from: 1800, to: 1500, dest: music }); tick(t, .025); });
  }

  // ---------- the danger itself, louder as it grows ----------
  const stop = show.fixB, lvl = t => show.level(t) * (1 - show.fixed(t)), every = (gap, f) => { for (let t = .05, i = 0; t < stop; t += gap(t, i), i++) f(t, lvl(t), i); };
  const bed = (gap, v, o) => every(() => gap, (t, k) => hiss(t, v * k, gap * 1.1, { a: gap * .4, ...o }));
  ({
    fire: () => { bed(.5, .13, { from: 500, to: 700, q: .5 }); every(() => .05 + random() * .16, (t, k) => hiss(t, .16 * k, .02, { from: 2600 + random() * 2500, to: 1500, q: 2 })); },
    heater: () => every(() => .1 + random() * .3, (t, k) => hiss(t, .1 * k + .03, .02, { from: 2400 + random() * 2000, to: 1400, q: 2 })),
    gas: () => bed(.4, .12, { from: 5200, to: 5600, q: 1.4 }),
    cooker: () => { bed(.3, .09, { from: 3800, to: 4300, q: 1 }); every(() => .14, (t, k) => k > .3 && clunk(t, .07 * k, 900)); for (const l of lines) if (l.beat === 'climax' && l.show === 'inside' || ['hook', 'worse', 'climax'].includes(l.beat) && l.show !== 'inside') { const t = l.beat === 'hook' ? .05 : show.liftAt ?? l.t0 - .15; const loud = story.show === 'science' ? 2.6 : 1; tone(t, 1750, .11 * loud, .75, { to: 2350, a: .05 }); hiss(t, .2 * min(2, loud), .8, { from: 2600, to: 3600, q: 1.6, a: .05 }); if (loud > 1 && l.show) { tone(t + .8, 1850, .24, 1, { to: 2400, a: .05 }); boom(t, .9, 90); } }
      if (show.inA) { whoosh(show.inA - .12, .4); whoosh(show.inB - .1, .3); hiss(show.inA, .1, show.inB - show.inA, { from: 260, to: 420, q: .8, a: .4 }); for (let t = show.inA + .1, i = 0; t < show.inB - .1; t += .09 + (i * .37 % 1) * .14, i++) tone(t, 240 + (i * 83) % 260, .05 + .05 * lvl(t), .07, { to: 520 + (i * 61) % 300 }); } }, // the water boils around them
    shock: () => every(() => .7 + random() * .9, (t, k) => k > .15 && zap(t)),
    quake: () => { bed(.35, .5, { from: 90, to: 130, q: .8 }); every(() => .09, (t, k) => k > .3 && clunk(t + random() * .03, .1 * k, 300 + random() * 500)); },
    snake: () => every(() => 1.9 + random(), (t, k) => hiss(t, .16 * k + .03, .75, { from: 6200, to: 5000, q: 1.2, a: .12 })),
    phoneheat: () => { bed(.35, .08, { from: 4200, to: 3600, q: 1.5 }); every(() => .15 + random() * .4, (t, k) => k > .5 && hiss(t, .15 * k, .025, { from: 4600, to: 2200, q: 2 })); },
    lift: () => { every(() => 1.6 + random() * 1.4, (t, k) => { tone(t, 190, .1 * k, .7, { type: 'sawtooth', to: 120, cut: 700, a: .15 }); clunk(t + .5, .35 * k, 120); }); clunk(.12, .9, 90); },
    smoke: () => { bed(.6, .12, { from: 320, to: 420, q: .6 }); every(() => .6, (t, k, i) => i % 2 === 0 && tone(t, 1050, .035, .22, { type: 'square', cut: 2600 })); },
    scam: () => [0, .16, .32, .48, .64, .8].forEach((t, i) => { tone(t + .02, i % 2 ? 660 : 880, .13, .12, { type: 'triangle' }); tone(t + .02, i % 2 ? 990 : 1320, .06, .1); }),
    otp: () => { tone(.03, 784, .2, .5, { type: 'triangle' }); tone(.33, 622, .2, .8, { type: 'triangle' }); },
    door: () => { [.03, .2, .37].forEach(t => clunk(t, .7, 150)); for (const l of lines) if (['worse', 'climax'].includes(l.beat)) beats(l.t0 - .15, l.t0 + .7, .11, (t, i) => clunk(t, i % 3 ? .2 : .32, 380 + (i % 4) * 60)); },
    gift: () => beats(.05, stop, .5, (t, i) => clunk(t, .05 + .1 * lvl(t), i % 2 ? 1500 : 1900)),
    bulb: () => { // the lamp hums, sparks tick along the wire, the glass breaks, and the switch clicks
      tone(0, 100, .05, show.offAt, { type: 'sawtooth', cut: 420, a: .2 }); tone(0, 200, .03, show.offAt, { a: .2 }); whoosh(show.inA - .5, .3); whoosh(show.inA - .12, .5); tone(show.inA - .6, 240, .15, .7, { to: 1500, a: .4 }); whoosh(show.inB - .1, .4);
      for (let t = show.inA + .1, i = 0; t < show.inB - .1; t += .11 + (i * .37 % 1) * .12, i++) if (t < show.snapAt || t > show.healAt) tone(t, 1300 + (i * 211) % 700, .022, .045, { to: 2100 });
      const b = show.bustAt, s = show.snapAt, h = show.healAt; hiss(b, .5, .09, { from: 7000, to: 3000, q: .8 }); clunk(b, .8, 420); [2637, 3520, 3136, 4186, 2960, 3729].forEach((f, i) => tone(b + .03 + i * .05 + (i * .37 % 1) * .03, f, .07, .28)); whoosh(b + .08, .5); hiss(b + .1, .16, s - b, { from: 400, to: 1500, q: .8, a: .3 }); tone(b + .25, 180, .13, s - b - .2, { type: 'sawtooth', to: 760, cut: 1400, a: .4 });
      zap(s); boom(s, 1, 85); clunk(s, .8, 900); hiss(s + .03, .22, h - s - .1, { from: 3200, to: 900, q: .7 }); [74, 79, 86].forEach((n, i) => bell(h + i * .06, n, .12)); for (const [d, v, f] of [[-.05, .9, 1500], [0, .8, 700]]) clunk(show.offAt + d, v, f); tone(show.offAt, 200, .14, .8, { to: 45 }); clunk(end - .24, .5, 1400);
      for (const l of lines) if (l.number) bell(l.t0 + (l.t1 - l.t0) * .16, 86, .16); },
    lens: () => { // a hum around the lens, a rush into it, and the small crowd chattering inside
      const say = { trap: [300, 700, .09], push: [180, 330, .12], fast: [500, 1200, .06], burst: [420, 1500, .06], slow: [240, 200, .3], rise: [300, 620, .14], sink: [520, 240, .14], grow: [220, 520, .16], stick: [400, 430, .16], vanish: [700, 260, .11], wave: [330, 500, .13], spin: [420, 640, .1] };
      every(() => .5, t => { if (t < show.inA) tone(t, 880, .03, .5, { to: 930, a: .2 }); }); whoosh(show.inA - .4, .3); whoosh(show.inA - .1, .45); tone(show.inA - .45, 260, .16, .6, { to: 1500, a: .3 }); whoosh(show.inB - .1, .35); tone(show.inB - .2, 1200, .12, .4, { to: 300 });
      for (const p of show.steps) { const [lo, hi, gap] = say[p.step] || [360, 560, .13]; popS(p.from, 520); for (let t = p.from + .1, i = 0; t < p.to - .1; t += gap * (.7 + (i * .37 % 1) * .8), i++) tone(t, lo + (i * 83) % 160, .035, .08, { to: hi + (i * 61) % 180 }); if (p.step === 'burst') { boom(p.from, .9, 90); hiss(p.from, .3, .6, { from: 1800, to: 500 }); } }
      for (const l of lines) if (l.number) bell(l.t0 + (l.t1 - l.t0) * .3, 86, .16); },
  }[kind.split('-')[0]] || (() => {}))();

  // ---------- cuts, comic words and body sounds ----------
  lines.forEach((l, i) => {
    if (l.beat === 'stop') { clunk(l.t0 - .04, .5, 190); tone(l.t0 - .04, 110, .4, .5, { to: 45 }); }
    if (l.beat === 'worse') tone(l.t0 - .1, 73, .42, 1.2, { type: 'sawtooth', cut: 260, to: 55 });
    if (l.beat === 'climax') { tone(l.t0 - .5, 200, .16, .5, { type: 'sawtooth', to: 900, cut: 1500, a: .3 }); boom(l.t0, 1, 80); boom(l.t0 + .02, .7, 50); }
    if (['run', 'dance', 'jump', 'celebrate'].includes(l.act)) beats(l.t0, l.t1, l.act === 'run' ? .13 : .3, t => step(t, .12));
    if (l.act === 'faint') { slide(l.t0 + .1, .5, false, .12); clunk(l.t0 + .65, .7, 85); }
    if (l.act === 'facepalm') hiss(l.t0 + .1, .35, .04, { from: 1800, to: 900 });
    if (['smug', 'laugh'].includes(l.face) && i % 2 && l.beat !== 'climax') slide(l.t1 - .05, .18, true, .06);
    if (l.beat === 'twist') [58, 57, 56].forEach((n, q) => tone(l.t1 + q * .13, N(n), .13, q === 2 ? .4 : .14, { type: 'sawtooth', cut: 900, a: .03 }));
  });
  if (fixAt.beat === 'fix') { clunk(show.fixA + (stop - show.fixA) * .55, .8, 230); [74, 78, 81, 86].forEach((n, i) => bell(stop + i * .07, n + key, .12)); }
  const r = lines.find(l => l.beat === 'recap'); if (r && story.recap) story.recap.forEach(({ word }, i) => { const t = r.words[min(word, r.words.length - 1)].a; bell(t + .06, 79 + i * 3, .16); });
  const last = lines.at(-1); { bell(last.t0 + .4, 86, .12); bell(last.t0 + .52, 91, .12); }
  void fx; return loudness(await ac.startRendering(), lines);
}

export function wav(buf) { // 16-bit stereo file
  const n = buf.length, out = new DataView(new ArrayBuffer(44 + n * 4)), put = (at, s) => [...s].forEach((c, i) => out.setUint8(at + i, c.charCodeAt(0))); put(0, 'RIFF'); out.setUint32(4, 36 + n * 4, true); put(8, 'WAVEfmt '); out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, 2, true); out.setUint32(24, buf.sampleRate, true); out.setUint32(28, buf.sampleRate * 4, true); out.setUint16(32, 4, true); out.setUint16(34, 16, true); put(36, 'data'); out.setUint32(40, n * 4, true);
  const l = buf.getChannelData(0), r = buf.getChannelData(1); for (let i = 0; i < n; i++) { out.setInt16(44 + i * 4, max(-1, min(1, l[i])) * 32767, true); out.setInt16(46 + i * 4, max(-1, min(1, r[i])) * 32767, true); } return new Blob([out.buffer], { type: 'audio/wav' });
}
