// Small helpers shared by the wordless animal cartoons: easing between cameras, repeatable chance, bursts and streams.
import * as THREE from 'three';
import { clamp, lerp, ease } from './people.js';

const { sin, cos, PI, max, min, floor } = Math;
export const V = a => new THREE.Vector3(...a), R = (i, k = 0) => { const x = sin(i * 127.1 + k * 311.7 + 1.3) * 43758.5453; return x - floor(x); };
export const mix = (a, b, k) => a.map((v, i) => lerp(v, b[i], k)), seg = (t, a, b) => clamp((t - a) / (b - a)), lens = (p, look, fov = 40) => ({ p, look, fov }), go = (a, b, k) => ({ p: mix(a.p, b.p, k), look: mix(a.look, b.look, k), fov: lerp(a.fov, b.fov, k) });
export const wob = (t, t0, f = 30, d = 5) => t < t0 ? 0 : sin((t - t0) * f) * Math.exp(-(t - t0) * d);
export const burst = (t, t0, n, p, { k = 'puff', s = .12, v = 1.6, life = .7, c = 0xffffff, g = 0, up = .5, flat = 1, grow = 1.6, seed = 0, long } = {}) => { const q = (t - t0) / life; if (q < 0 || q >= 1) return []; const e = 1 - (1 - q) ** 2, d = t - t0; return Array.from({ length: n }, (_, i) => { const a = R(i, seed) * PI * 2, w = v * (.5 + R(i, seed + 1) * .7), l = life * .7; return { k, long, p: [p[0] + cos(a) * w * e * l, max(.03, p[1] + (up * (.3 + R(i, seed + 2)) * w) * (g ? d : e * l) - g * d * d / 2), p[2] + sin(a) * w * e * l * flat], s: s * (.6 + R(i, seed + 3) * .8) * (k === 'puff' ? .5 + q * grow : 1 - q * .5), a: 1 - q ** 2, c: Array.isArray(c) ? c[i % c.length] : c, r: a + d * 6, ry: d * 5 }; }); };
export const stream = (t, from, to, rate, life, f) => { const out = []; for (let i = max(0, Math.ceil((t - life - from) * rate)); i <= (min(t, to) - from) * rate; i++) { const b = from + i / rate, q = (t - b) / life; if (q >= 0 && q < 1) out.push(f(q, i, b)); } return out; };
export const halo = (t, p, n = 5, r = .34) => Array.from({ length: n }, (_, i) => { const a = t * 5 + i / n * PI * 2; return { k: 'star', p: [p.x + cos(a) * r, p.y + .02 + sin(t * 7 + i) * .03, p.z + sin(a) * r], s: .062, c: 0xffd21f, r: t * 3 + i, a: 1 }; });
void ease;
