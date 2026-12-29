// Animal voices for the kids' channel, made from scratch: a buzzing throat shaped by a mouth. No recordings are used.
const RATE = 48000, { random } = Math;

export function voices(ac, end, fx) {
  const nb = ac.createBuffer(1, RATE, RATE), nd = nb.getChannelData(0); for (let i = 0; i < RATE; i++) nd[i] = random() * 2 - 1;
  const throat = (t, d, f, { to = f, v = .5, mouth = [700, 1250, 2700], shake = 0, deep = .7, rough = 0, breath = .1, wide = 6, bend = 0, a = .02, type = 'sawtooth' } = {}) => {
    if (t < 0 || t >= end) return; const o = ac.createOscillator(), o2 = ac.createOscillator(), n = ac.createBufferSource(), out = ac.createGain(), am = ac.createGain(), src = ac.createGain(); o.type = o2.type = type; o2.detune.value = 9;
    for (const q of [o, o2]) { q.frequency.setValueAtTime(f, t); if (bend) q.frequency.linearRampToValueAtTime(f * bend, t + d * .35); q.frequency.exponentialRampToValueAtTime(to, t + d); q.connect(src); }
    n.buffer = nb; n.loop = true; const ng = ac.createGain(); ng.gain.value = breath * 2; n.connect(ng).connect(src);
    if (shake || rough) { const l = ac.createOscillator(), lg = ac.createGain(); l.type = rough ? 'square' : 'sine'; l.frequency.value = rough || shake; lg.gain.value = deep / 2; am.gain.value = 1 - deep / 2; l.connect(lg).connect(am.gain); l.start(t); l.stop(t + d + .1); if (shake) { const vg = ac.createGain(); vg.gain.value = f * .05; l.connect(vg); vg.connect(o.frequency); vg.connect(o2.frequency); } }
    mouth.forEach((m, i) => { const b = ac.createBiquadFilter(), g = ac.createGain(); b.type = 'bandpass'; b.frequency.value = m; b.Q.value = wide; g.gain.value = [1, .8, .45][i] * 2.2; src.connect(b).connect(g).connect(am); });
    out.gain.setValueAtTime(0, t); out.gain.linearRampToValueAtTime(v, t + a); out.gain.setValueAtTime(v, t + d * .7); out.gain.linearRampToValueAtTime(0, t + d); am.connect(out); out.connect(fx); for (const q of [o, o2, n]) { q.start(t); q.stop(t + d + .05); }
  };
  // each kind of animal says the same feelings in its own way
  const sing = { // [pitch, mouth, extras]
    trumpet: (t, d, k, o) => { throat(t, d, 300 * k, { to: 470 * k, bend: 1.5, mouth: [520, 1150, 2500], wide: 3, breath: .12, a: .03, shake: 26, deep: .28, ...o }); },
    squeak: (t, d, k, o) => throat(t, d, 880 * k, { to: 1080 * k, bend: 1.25, mouth: [1100, 2300, 3700], wide: 3, breath: .05, type: 'triangle', a: .012, ...o, v: (o?.v || .5) * 1.5 }),
    roar: (t, d, k, o) => throat(t, d, 135 * k, { to: 120 * k, bend: 1.3, mouth: [430, 900, 2100], wide: 3, breath: .3, rough: 31, deep: .45, a: .04, ...o }),
    oink: (t, d, k, o) => throat(t, d, 235 * k, { to: 200 * k, bend: 1.4, mouth: [520, 1500, 2500], wide: 4, breath: .25, rough: 38, deep: .6, a: .02, ...o }),
    croak: (t, d, k, o) => throat(t, d, 170 * k, { to: 210 * k, mouth: [600, 1300, 2600], rough: 46, deep: .85, wide: 4, ...o }),
    peep: (t, d, k, o) => throat(t, d, 1500 * k, { to: 1900 * k, bend: 1.2, mouth: [1900, 3000, 4200], wide: 2, breath: .03, type: 'triangle', a: .01, ...o, v: (o?.v || .5) * 1.4 }),
  };
  const say = (kind, t, mood, v = .5) => { const s = sing[kind], low = ['trumpet', 'roar'].includes(kind) ? 1 : .55; switch (mood) {
    case 'strain': return s(t, .42 * low, .62, { v: v * .8, bend: 1.05, shake: 18 });
    case 'shout': return s(t, .75 * low, 1.1, { v });
    case 'ooh': return s(t, .5 * low, .95, { v: v * .85, bend: 1.35 });
    case 'sad': return s(t, .7 * low + .1, .8, { v: v * .7, to: undefined, bend: 1.0, shake: 6 });
    case 'yum': return s(t, .36 * low + .06, .72, { v: v * .7, bend: 1.2 });
    case 'cheer': for (const [i, k] of [1, 1.18, 1.36].entries()) s(t + i * .2 * low, .2 * low + .03, k, { v }); return;
    case 'laugh': for (let i = 0; i < 6; i++) s(t + i * .13, .09, 1.15 - i * .03, { v: v * .8 }); return;
    default: return s(t, .3 * low, 1, { v }); } };
  const wobble = (t, d, f, { to = f, rate = 13, depth = .35, v = .4, type = 'triangle', cut = 3000 } = {}) => { const o = ac.createOscillator(), l = ac.createOscillator(), lg = ac.createGain(), g = ac.createGain(), q = ac.createBiquadFilter(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + d); l.frequency.value = rate; lg.gain.setValueAtTime(f * depth, t); lg.gain.linearRampToValueAtTime(f * depth * .1, t + d); l.connect(lg).connect(o.frequency); q.type = 'lowpass'; q.frequency.value = cut; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .008); g.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(q).connect(g).connect(fx); o.start(t); l.start(t); o.stop(t + d + .02); l.stop(t + d + .02); };
  const glide = (a, b, f, { to = f, v = .1, type = 'sine', cut = 16000, vib = 0 } = {}) => { const o = ac.createOscillator(), g = ac.createGain(), q = ac.createBiquadFilter(); o.type = type; o.frequency.setValueAtTime(f, a); o.frequency.exponentialRampToValueAtTime(to, b); q.type = 'lowpass'; q.frequency.value = cut; g.gain.setValueAtTime(0, a); g.gain.linearRampToValueAtTime(v, a + Math.min(.08, (b - a) / 3)); g.gain.setValueAtTime(v, b - Math.min(.05, (b - a) / 3)); g.gain.linearRampToValueAtTime(0, b + .02); if (vib) { const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = 6; lg.gain.value = f * vib; l.connect(lg).connect(o.frequency); l.start(a); l.stop(b); } o.connect(q).connect(g).connect(fx); o.start(a); o.stop(b + .04); };
  return { throat, say, wobble, glide };
}

// loud enough for a phone, never clipped
export function level(buf, rms = .15) { even(buf); let s = 0, n = 0; const d0 = buf.getChannelData(0); for (let i = 0; i < d0.length; i += 4) { s += d0[i] ** 2; n++; } const k = rms / Math.sqrt(s / n); for (let c = 0; c < 2; c++) { const d = buf.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = Math.tanh(d[i] * k) * .93; } return buf; }

// quiet moments come up and loud ones go down a little, slowly, so a phone speaker plays all of it
function even(buf) { const L = buf.getChannelData(0), Rr = buf.getChannelData(1), step = 2400, n = Math.ceil(L.length / step), e = []; for (let i = 0; i < n; i++) { let s = 0; for (let j = i * step; j < Math.min(L.length, (i + 1) * step); j++) s += L[j] ** 2; e.push(s / step); }
  const wide = e.map((_, i) => { let s = 0, c = 0; for (let k = -5; k <= 5; k++) if (e[i + k] !== undefined) { s += e[i + k]; c++; } return Math.sqrt(s / c); }), mid = [...wide].sort((a, b) => a - b)[n >> 1], g = wide.map(v => Math.min(3, Math.max(.6, (mid / Math.max(v, mid * .05)) ** .5)));
  for (let i = 0; i < L.length; i++) { const p = i / step - .5, a = Math.max(0, Math.floor(p)), k = Math.min(1, Math.max(0, p - a)), v = g[a] * (1 - k) + g[Math.min(n - 1, a + 1)] * k; L[i] *= v; Rr[i] *= v; } }
