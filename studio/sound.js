// Voices, music and sound effects. All music and effects are made here from scratch, so nothing is borrowed.
const RATE = 48000, { sin, PI, max, min, abs, floor, random } = Math;
const FASTER = { kabir: 1.13 }; // Kabir is a child: a little higher and quicker

export async function loadVoices(story) {
  const ac = new OfflineAudioContext(1, RATE, RATE), files = {}, words = {};
  for (const n of new Set(story.lines.map(l => l.cut[0]))) { files[n] = (await ac.decodeAudioData(await (await fetch(`voice/voice-${n}.wav`)).arrayBuffer())).getChannelData(0); words[n] = await (await fetch(`voice/voice-${n}.json`)).json().catch(() => []); }
  for (const l of story.lines) {
    const [n, a, b] = l.cut, src = files[n], k = l.speed || FASTER[l.who] || 1, N = floor((b - a) * RATE / k), x = l.pcm = new Float32Array(N); let sum = 0, c = 0;
    for (let i = 0; i < N; i++) { const p = a * RATE + i * k, q = floor(p), f = p - q; x[i] = (src[q] || 0) * (1 - f) + (src[q + 1] || 0) * f; if (abs(x[i]) > .02) { sum += x[i] ** 2; c++; } }
    const g = .15 / Math.sqrt(sum / max(1, c)); for (let i = 0; i < N; i++) x[i] = Math.tanh(x[i] * g * 1.25) / 1.1 * min(1, i / 500, (N - i) / 1400);
    l.len = N / RATE; const E = []; for (let i = 0; i < N; i += 480) { let s = 0; for (let j = i; j < min(N, i + 480); j++) s += x[j] ** 2; E.push(Math.sqrt(s / 480)); }
    const top = [...E].sort((p, q) => p - q)[floor(E.length * .92)]; l.curve = E.map((_, i) => min(1, max(0, ((E[i - 1] || 0) + E[i] * 2 + (E[i + 1] || 0)) / 4 / top - .06)) ** .75); l.voiced = E.map(e => e > top * .07);
    l.said = []; for (const [s, e, w] of words[n]) { const m = (s + e) / 2; if (m < a || m > b) continue; if (w.startsWith('-') && l.said.length) l.said[l.said.length - 1][1] = (e - a) / k; else l.said.push([(s - a) / k, (e - a) / k]); }
  }
}

// when each written word is spoken: the listened times if the word count matches, else spread over the parts that are not silent
export function heard(l, words, size) {
  if (l.said.length === words.length) { const r = l.said.map(([a, b]) => [max(0, a), min(l.len, b)]); if (r[0][0] < 1) r[0][0] = 0; r.forEach((q, i) => { if (i + 1 < r.length && r[i + 1][0] - q[1] < .25) q[1] = r[i + 1][0]; }); return r; }
  const idx = l.voiced.map((v, i) => v ? i : -1).filter(i => i >= 0), len = w => max(1, size(w)), all = words.reduce((a, w) => a + len(w), 0); let at = 0;
  return words.map(w => { const p = floor(at / all * idx.length); at += len(w); const q = min(idx.length - 1, floor(at / all * idx.length)); return [idx[min(p, idx.length - 1)] / 100, idx[q] / 100]; });
}

// the mixing desk and the small instruments, shared by the demo and the daily stories
export function band(ac, end, lines) {
  const out = ac.createDynamicsCompressor(); out.threshold.value = -10; out.ratio.value = 5; out.attack.value = .004; out.release.value = .16; const last = ac.createGain(); last.gain.value = 1.12; out.connect(last).connect(ac.destination);
  const bus = (v, to = out) => { const g = ac.createGain(); g.gain.value = v; g.connect(to); return g; };
  const echo = (sec, k) => { const c = ac.createConvolver(), b = ac.createBuffer(2, sec * RATE, RATE); for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); for (let i = 0; i < d.length; i++) d[i] = (random() * 2 - 1) * (1 - i / d.length) ** k; } c.buffer = b; return c; };
  const room = echo(.45, 5), hall = echo(1.9, 3); const roomG = bus(.07), hallG = bus(.22); room.connect(roomG); hall.connect(hallG);
  const voice = bus(1.0), duck = bus(1), music = bus(.62, duck), fx = bus(.75);
  // music steps back while someone speaks
  for (const l of lines) { const g = duck.gain; g.setTargetAtTime(.42, max(0, l.t0 - .05), .05); g.setTargetAtTime(1, l.t1 - .02, .12); }
  const noise = ac.createBuffer(1, RATE * 3, RATE); { const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = random() * 2 - 1; }
  // ---------- small instruments ----------
  const env = (g, t, v, a, d) => { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0008, t + a + d); };
  const tone = (t, f, v, d, { type = 'sine', to = 0, a = .004, dest = fx, cut = 0 } = {}) => { if (t < 0 || t >= end) return; const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + d); env(g, t, v, a, d); let x = o; if (cut) { const q = ac.createBiquadFilter(); q.type = 'lowpass'; q.frequency.value = cut; o.connect(q); x = q; } x.connect(g).connect(dest); o.start(t); o.stop(t + a + d + .05); };
  const hiss = (t, v, d, { from = 1000, to = 1000, q = 1, type = 'bandpass', a = .005, dest = fx } = {}) => { if (t < 0 || t >= end) return; const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + d); env(g, t, v, a, d); s.connect(f).connect(g).connect(dest); s.start(t, (t * 7) % 2); s.stop(t + a + d + .05); };
  const N = n => 440 * 2 ** ((n - 69) / 12);
  const pizz = (t, n, v = .2) => { tone(t, N(n), v, .22, { type: 'triangle', dest: music }); tone(t, N(n + 12), v * .35, .1, { dest: music }); hiss(t, v * .12, .02, { from: 2500, to: 1800, dest: music }); };
  const tuba = (t, n, v = .24) => tone(t, N(n), v, .26, { type: 'sawtooth', cut: 420, a: .02, dest: music });
  const bell = (t, n, v = .12) => { tone(t, N(n), v, .7, { dest: music }); tone(t, N(n) * 2.76, v * .3, .3, { dest: music }); };
  const boom = (t, v = .6, f = 95) => { tone(t, f, v, .38, { to: 38, dest: music }); hiss(t, v * .12, .05, { from: 700, to: 200, dest: music }); };
  const tick = (t, v = .06) => hiss(t, v, .035, { from: 7500, to: 6500, type: 'highpass', dest: music });
  const pad = (a, b, notes, v, cut = 700) => { for (const n of notes) for (const k of [-6, 6]) { const o = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain(); o.type = 'sawtooth'; o.frequency.value = N(n); o.detune.value = k; f.type = 'lowpass'; f.frequency.setValueAtTime(cut * .5, a); f.frequency.linearRampToValueAtTime(cut, b); g.gain.setValueAtTime(0, a); g.gain.linearRampToValueAtTime(v, a + min(1.2, (b - a) / 2)); g.gain.setValueAtTime(v, b - .15); g.gain.linearRampToValueAtTime(0, b); o.connect(f).connect(g).connect(music); o.start(a); o.stop(b + .02); } };
  const beats = (a, b, step, f) => { for (let i = 0, t = a; t < b - .04; i++, t = a + i * step) f(t, i); };

  const whoosh = (t, v = .22) => hiss(t, v, .26, { from: 500, to: 3200, q: 1.2, a: .09 }), popS = (t, f = 520) => tone(t, f, .22, .1, { to: f * 2.1 });
  const zap = t => { for (let i = 0; i < 6; i++) { hiss(t + i * .055, .16 * (1 + random()), .035, { from: 5200, to: 3400, q: .8 }); tone(t + i * .055, 110 + random() * 60, .1, .045, { type: 'square', cut: 2600 }); } };
  const clunk = (t, v = .5, f = 210) => { tone(t, f, v, .1, { to: f * .45, type: 'triangle' }); hiss(t, v * .5, .045, { from: 2600, to: 1200, q: 2 }); };
  const step = (t, v = .1) => { tone(t, 120, v, .07, { to: 60 }); hiss(t, v * .4, .03, { from: 900, to: 500 }); };
  const slide = (t, d, up = false, v = .12) => tone(t, up ? 300 : 900, v, d, { to: up ? 1100 : 220, a: .02 });
  return { out, bus, room, hall, voice, music, fx, N, tone, hiss, pizz, tuba, bell, boom, tick, pad, beats, whoosh, popS, zap, clunk, step, slide };
}

export function loudness(buf, lines) { // loud and clear on a phone, never clipped
  let s = 0, n = 0; for (const l of lines) { const d = buf.getChannelData(0); for (let i = floor(l.t0 * RATE); i < l.t1 * RATE; i += 4) { s += d[i] ** 2; n++; } } const k = .185 / Math.sqrt(s / n); for (let c = 0; c < 2; c++) { const d = buf.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = Math.tanh(d[i] * k) * .93; }
  return buf;
}

export async function mix(story, shots) {
  const end = story.end, ac = new OfflineAudioContext(2, Math.round(end * RATE), RATE), T = n => story.lines[n - 1].t0, E = n => story.lines[n - 1].t1;
  const { room, hall, voice, music, N, tone, hiss, pizz, tuba, bell, boom, tick, pad, beats, whoosh, popS, zap, clunk, step, slide } = band(ac, end, story.lines);

  for (const l of story.lines) {
    const b = ac.createBuffer(1, l.pcm.length, RATE); b.copyToChannel(l.pcm, 0); const s = ac.createBufferSource(); s.buffer = b; const g = ac.createGain(); g.gain.value = { 9: .92, 13: .95, 17: .5, 20: 1.15 }[l.id] || 1; let o = s;
    if (l.id === 17) { const lo = ac.createBiquadFilter(), hi = ac.createBiquadFilter(), w = ac.createWaveShaper(); lo.type = 'highpass'; lo.frequency.value = 420; hi.type = 'lowpass'; hi.frequency.value = 4200; w.curve = Float32Array.from({ length: 1024 }, (_, i) => Math.tanh((i / 512 - 1) * 2.6) * .8); s.connect(lo).connect(w).connect(hi); o = hi; const d = ac.createDelay(1), f = ac.createGain(); d.delayTime.value = .27; f.gain.value = .3; hi.connect(d).connect(f).connect(voice); f.connect(hall); }
    o.connect(g); g.connect(voice); g.connect([18, 20].includes(l.id) ? hall : room); s.start(l.t0);
  }

  // ---------- music ----------
  beats(T(2), T(5), .25, (t, i) => { const n = [50, 0, 57, 0, 56, 0, 57, 53][i % 8]; if (n) pizz(t, n, .2); if (i % 8 === 0) boom(t, .3); tick(t, i % 2 ? .02 : .04); });
  beats(T(5) - .05, T(7) - .3, .25, (t, i) => { if (i % 2 === 0) tuba(t, i % 4 ? 45 : 38); else pizz(t, [62, 65][(i >> 1) % 2], .13); }); // Mummy and Papa argue
  pad(T(7) - .28, T(10) - .3, [38, 45, 46], .028, 620); beats(T(7), T(10) - .4, .86, t => { boom(t, .55, 72); boom(t + .2, .34, 62); });
  beats(T(10) - .25, T(12) - .1, .25, (t, i) => { if (i % 2 === 0) tuba(t, [38, 45, 41, 45][(i >> 1) % 4], .26); else pizz(t, 62 + [0, 3, 7, 3][(i >> 1) % 4], .13); tick(t, .04); });
  pad(T(12) - .05, T(14), [38, 44, 50], .03, 900); beats(T(12), T(14) - .05, .62, t => { boom(t, .6, 74); boom(t + .17, .36, 62); });
  beats(T(14) - .04, T(15) - .6, .165, (t, i) => { boom(t, i % 4 === 0 ? .62 : .26, i % 4 ? 130 : 95); pizz(t, 50 + [0, 1, 0, 3][i % 4], .14); });
  pad(T(15) - .3, T(16), [38, 45, 53], .026, 800); beats(T(15) - .3, T(16), .43, (t, i) => { boom(t, i % 2 ? .24 : .45, 78); tick(t, .05); });
  beats(T(16), T(17) - .55, .22, (t, i) => { pizz(t, 50 + [0, 7, 12, 7, 3, 7, 10, 7][i % 8], .17); if (i % 2 === 0) boom(t, .3); });
  beats(T(17) + .1, T(19) - .5, .15, (t, i) => { boom(t, i % 4 === 0 ? .55 : .22, i % 4 ? 140 : 95); if (i % 2 === 0) pizz(t, [62, 65, 69, 74, 73, 69, 65, 64][(i >> 1) % 8], .16); tick(t, .05); });
  beats(T(19) - .4, E(19), .27, (t, i) => { if (i % 2 === 0) tuba(t, [38, 38, 43, 45][(i >> 1) % 4], .28); else pizz(t, 57, .1); });
  beats(E(20) + 1.05, T(22) - .1, .24, (t, i) => { if (i % 2 === 0) tuba(t, i % 4 ? 45 : 38); else pizz(t, 62 + [0, 4, 7, 4][(i >> 1) % 4], .14); });
  beats(T(22) - .1, end - .52, .25, (t, i) => { pizz(t, [50, 57, 62, 57, 55, 59, 62, 59][i % 8] + (i % 16 > 7 ? 2 : 0), .13); if (i % 8 === 0) bell(t, 74, .07); if (i % 4 === 0) boom(t, .3); if (i % 4 === 2) hiss(t, .06, .08, { from: 1800, to: 1500, dest: music }); tick(t, .025); });

  // ---------- effects ----------
  const off = t => { tone(t, 150, .65, .5, { to: 32 }); tone(t, 420, .16, .65, { type: 'sawtooth', to: 40, cut: 1200 }); hiss(t, .3, .05, { from: 3000, to: 800 }); };
  off(.32); popS(.9, 440); for (const s of shots) if (s.whipped) whoosh(max(0, s.from - .06));
  tone(0, 100, .02, .3); // the hum of the tube light, before it dies
  beats((T(1) + E(1)) / 2, E(1) - .1, .24, t => step(t, .09)); clunk(T(2) - .02, .3, 320); popS(T(3), 700); slide(E(3) + .0, .22, true, .06); popS(T(4) + (E(4) - T(4)) * .74, 880); tone(E(4) - .35, 147, .22, .7, { type: 'sawtooth', cut: 500 });
  slide(E(5), .16, false, .07); tone(T(7) + (E(7) - T(7)) * .62, 62, .6, 1.1, { to: 40 }); hiss(T(7) + (E(7) - T(7)) * .3, .09, .9, { from: 200, to: 900, a: .5 });
  beats(T(9) - 1.3, T(9) - .35, .21, t => step(t, .07)); tone(T(9) + .55, 73, .5, 1.3, { type: 'sawtooth', cut: 260, to: 55 }); tone(T(9) + .55, 1480, .05, .9, { to: 1400, a: .2 });
  whoosh(T(10) + .1, .16); tone(T(10) + .12, 660, .14, .5, { type: 'triangle' }); tone(T(10) + .24, 880, .14, .6, { type: 'triangle' }); zap(T(11) + (E(11) - T(11)) * .62); zap(T(11) + (E(11) - T(11)) * .84); slide(E(11) - .05, .3, false, .1);
  const rattle = (a, b) => beats(a, b, .11, (t, i) => clunk(t + random() * .02, i % 3 === 0 ? .34 : .2, 380 + (i % 4) * 60)); rattle(E(12) + .12, T(13) - .1); rattle((T(13) + E(13)) / 2, E(13));
  clunk(T(14) + .2, .7, 260); clunk(T(14) + .27, .4, 520); { const a = (T(14) + E(14)) / 2; hiss(a, .26, T(15) - .35 - a, { from: 260, to: 420, q: 1.4, a: .06 }); clunk(a + (T(15) - .35 - a) * .86, .95, 95); }
  [1336, 1336, 1477].forEach((f, i) => { tone(T(15) - .95 + i * .15, f, .08, .09); tone(T(15) - .95 + i * .15, 697 + i * 40, .08, .09); });
  tone(T(17) - .42, 900, .12, .3, { type: 'square', to: 1500, cut: 3000 }); // megaphone squeal
  const crowd = (a, b, v) => { for (let i = 0; i < 26; i++) { const t = a + (i / 26) * (b - a), f = 160 + (i * 83) % 260; tone(t, f, v, .3, { type: 'sawtooth', to: f * 1.35, cut: 900 + (i * 131) % 900, a: .05 }); } hiss(a, v * .9, b - a, { from: 700, to: 900, q: .6, a: .4 }); };
  crowd((T(17) + E(17)) / 2, E(18), .05); beats(T(18) - .3, E(18), .105, t => { step(t, .16); step(t + .05, .1); });
  { const t = E(18) + .5; hiss(t - .05, .12, .5, { from: 500, to: 260, q: 1.5, a: .1 }); clunk(t + .5, .5, 130); tone(t + .62, 1320, .14, .6); tone(t + .82, 1047, .14, .8); }
  clunk(E(19) + .18, .9, 170); slide(E(19) - .1, .2, true, .05); off(T(20) - .06); [58, 57, 56].forEach((n, i) => tone(E(20) + .02 + i * .24, N(n), .2, i === 2 ? .6 : .2, { type: 'sawtooth', cut: 900, to: i === 2 ? N(53) : 0, a: .03 }));
  clunk(E(20) + 1.05, .35, 700); [74, 78, 81, 86].forEach((n, i) => bell(E(20) + 1.08 + i * .07, n, .12)); crowd(E(20) + 1.05, E(20) + 2.0, .035);
  const L = story.lines[21], at = w => L.words.find(o => o.w.toLowerCase().startsWith(w)).a; ['mat', 'khidki', '112'].forEach((w, i) => { whoosh(at(w) - .05, .1); bell(at(w) + .06, 79 + i * 3, .16); });
  const Q = story.lines[22]; popS(Q.words.find(o => o.w.startsWith('Darwaza')).a, 520); popS(Q.words.find(o => o.w === 'khidki').a, 700); popS(Q.words.find(o => o.w === 'khidki').a + .5, 900);
  hiss(T(24) - .24, .14, .2, { from: 700, to: 2000 }); clunk(T(24) - .2, .25, 240); slide(E(24) - .1, .3, true, .08); off(end - .5);
  return loudness(await ac.startRendering(), story.lines);
}
