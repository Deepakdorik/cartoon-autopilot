// Directs a story with feeling by itself: playful like the daily stories until the truth comes out, then quiet, golden and
// slow, with soft pictures of what is remembered and a hug. Every frame depends only on its time.
import * as THREE from 'three';
import { W, H } from './show.js';
import { Daily, X } from './daily.js';
import { FACE } from './heart.js';
import { mat, mesh, clamp, lerp, ease } from './people.js';

const { sin, cos, PI, abs, max } = Math, mix = (a, b, k) => a.map((v, i) => lerp(v, b[i], k));
const SOFT = { worried: FACE.sad, scared: FACE.sad, shocked: FACE.sad, neutral: FACE.sad, angry: FACE.sad, firm: FACE.brave, sly: FACE.love, smug: FACE.love, happy: FACE.love, laugh: 'happy' };
const DAY = x => ({ hemi: [0xfff6e6, 0xc09a78, 2.6], key: [0xfff0d6, 3.5, [x + 2.2, 4.2, 4.4], [x, .8, -1]], rim: [0xffe2b0, .9, [x - 3, 3, -1], [x, 1, 0]], lamp: [0xffd77a, .8, [x, 1.2, .5]], tube: 1.2 });
const GOLD = x => ({ hemi: [0xffe0b8, 0x94694f, 2.0], key: [0xffd39a, 2.9, [x + 2.6, 3.0, 3.6], [x, .9, -1]], rim: [0xffb865, 1.7, [x - 3.2, 2.6, -1.6], [x, 1.1, -.6]], lamp: [0xffb468, 2.4, [x + .4, 1.7, .4]], tube: 0 });
const THEN = x => ({ hemi: [0xfff1d2, 0xb89470, 2.5], key: [0xffe2ae, 3.1, [x - 2.4, 3.4, 3.4], [x, .9, -1]], rim: [0xffc983, 2.2, [x + 2.8, 2.8, -1.5], [x, 1.1, -.6]], lamp: [0xffd49a, 1.6, [x, 2.3, .2]], tube: .2 });
const blend = (a, b, k) => Object.fromEntries(['hemi', 'key', 'rim', 'lamp', 'tube'].map(n => [n, Array.isArray(a[n]) ? a[n].map((v, i) => Array.isArray(v) ? mix(v, b[n][i], k) : v > 255 ? new THREE.Color(v).lerp(new THREE.Color(b[n][i]), k).getHex() : lerp(v, b[n][i], k)) : lerp(a[n], b[n], k)]));

export class Love extends Daily {
  constructor(story, loud) {
    story.end = story.lines.at(-1).t1 + (story.tail ?? 1.8); super(story, loud); this.wet = {};
    const m = mat(0xbfe8ff, { roughness: .05, transparent: true, opacity: .9 }); for (const p of Object.values(this.people)) p.tears = [-1, 1].map(k => { const d = mesh(new THREE.SphereGeometry(.02, 12, 10), m, p.head, k * .13, -.06, .3); d.castShadow = false; d.visible = false; return d; });
  }

  // ---------- when things happen ----------
  plan() {
    const early = super.plan(), L = this.story.lines, n = L.findIndex(l => l.beat === 'fix'), t = this.truth = L[n].t0; this.hush = L[n - 1].t1 + .15; this.heart = L[n].who; this.hugLine = L.find(l => l.hug); this.turns = [];
    this.fixA = t + .25; this.fixB = max(t + 1.1, L[n].t1 + .25); this.calmFrom = this.hush; const s = early.filter(q => q.from < this.hush), cut = (from, view, line) => s.push({ from, view, line, seed: s.length });
    L.slice(n).forEach((l, i) => {
      const before = L[n + i - 1], from = i ? before.t1 + (l.t0 - before.t1) * .45 : this.hush, half = lerp(l.t0, l.t1, .52);
      if (l.memory) { if (!before.memory) this.turns.push(from); cut(from, 'memory', l); if (l.t1 - from > 4) cut(half, 'memory', l); if (!L[n + i + 1]?.memory) this.turns.push(l.t1 + (L[n + i + 1].t0 - l.t1) * .45); }
      else if (l.hug) { cut(from, 'close', l); this.hugAt = lerp(l.t0, l.t1, .42); cut(this.hugAt, 'hug', l); }
      else if (l.beat === 'end') cut(from, 'home', l); else { cut(from, 'close', l); if (!i) cut(lerp(l.t0, l.t1, .5), 'thing', l); else if (l.t1 - l.t0 > 2.6) cut(half, 'react', l); }
    });
    s.sort((a, b) => a.from - b.from); s.forEach((q, i) => { q.to = i + 1 < s.length ? s[i + 1].from : this.story.end; }); return s;
  }
  level(t) { return t < this.hush ? super.level(t) * .5 : 0; }
  askAt() { return this.story.lines.at(-1).t1 + .15; } // never over the last joke
  quiet() { return this.now >= this.hush && this.now < this.story.lines.at(-1).t0 - .25; }

  light(place, k, safe, t) { const x = X[place], day = DAY(x), l = blend(day, GOLD(x), ease((t - this.hush + .3) / 1.8)); if (place === 'corridor') return { ...l, key: [l.key[0], l.key[1] * .75, [x + 1.6, 3.4, 2.4], [x, .8, -1.5]] }; return l; }

  // ---------- quieter acting once the truth is out ----------
  pose(act, t, k, lt) {
    if (!this.quiet() || ['laugh', 'show', 'think', 'run'].includes(act)) return super.pose(act, t, k, lt);
    return { r: [-.2, 1.0 + sin(t * 1.7) * .03 + k * .04, .32], rPalm: [.3, .7, .6], l: [.07, .95, .3], lPalm: [-.7, 0, .4], lean: .04, nod: .03 + sin(t * 1.3) * .015, tilt: .04 };
  }
  listen(face, t, i) { return this.quiet() ? { r: [-.07, .98, .3], l: [.07, .97, .3], rPalm: [.7, 0, .4], lPalm: [-.7, 0, .4], tilt: i % 2 ? .08 : -.07, nod: .05, sway: sin(t * 1.1) * .008 } : super.listen(face, t, i); }
  soft(face) { return typeof face === 'string' ? SOFT[face] || face : face; }

  scenePeople(s, t, lt, d) {
    const r = super.scenePeople(s, t, lt, d), last = this.story.lines.at(-1); if (t < this.hush) return r;
    for (const [n, q] of Object.entries(r.people)) {
      if (t > last.t0 - .25) { q.face = n === this.body(last.who) && t < last.t1 ? last.face || 'happy' : 'laugh'; if (q.face === 'laugh') q.pose = super.pose('laugh', t * .8, 0, 1); continue; }
      q.face = this.soft(t < this.truth - .1 && n === this.body(this.heart) ? 'worried' : q.face); if (t < this.truth && n === this.body(this.heart)) q.gaze = [q.at[0] + .25, .85, q.at[1] + 1.2];
    }
    return r;
  }
  tearsFor(n, t) { const h = this.hugAt ?? 1e9; if (t > this.story.lines.at(-1).t0 - .3) return 0; return n === this.body(this.heart) ? ease((t - this.truth - .8) / 1.2) * .8 : n === this.body(this.hero) ? ease((t - h + 1.6) / 1) : 0; }

  // ---------- the pictures of this kind of story only ----------
  compose(s, t) {
    const lt = t - s.from, q = clamp(lt / (s.to - s.from)); if (!['memory', 'hug', 'home'].includes(s.view)) return super.compose(s, t);
    const o = { punch: 0, shake: 0, k: 0, fix: 1, safe: true, tight: true, people: {}, hold: [], lens: { amount: .6 } }, size = n => this.people[n].spec.size || 1, eye = n => 1.42 * size(n), go = (a, b) => ({ p: mix(a.p, b.p, ease(q)), look: mix(a.look, b.look, ease(q)), fov: lerp(a.fov, b.fov, ease(q)) });
    if (s.view === 'memory') {
      const m = s.line.memory, x = X[m.place], a = this.body(m.who), b = m.with && this.body(m.with), z = m.place === 'corridor' ? -.85 : -.7, flip = s.seed % 2 ? -1 : 1, gives = m.act === 'show', both = { r: [-.12, 1.0, .34], l: [.12, 1.0, .34], rGrip: .3, lGrip: .3, rAim: [.4, .1, 1], lAim: [-.4, .1, 1] };
      const still = { r: [-.08, .95, .3], l: [.08, .94, .3], rPalm: [.7, 0, .4], lPalm: [-.7, 0, .4], nod: .06 }, act = gives ? { ...both, lean: .05 } : ['laugh', 'think', 'phone', 'hips', 'celebrate', 'dance'].includes(m.act) ? super.pose(m.act, t * .7, 0, 1) : { ...still, r: [-.2, 1.02 + sin(t * 2) * .03, .32], rPalm: [.3, .7, .6] };
      o.place = m.place; o.memory = 1; o.lights = THEN(x); if (m.place === 'corridor') o.lights.key[1] *= .8;
      o.people[a] = { at: [x - (b ? .45 : .05) * flip, z], turn: (b ? .85 : .3) * flip, face: this.soft(m.face), gaze: b ? [x + .45 * flip, eye(b), z + .1] : [x + .3 * flip, 1.0, z + 1.4], pose: act };
      if (b) o.people[b] = { at: [x + .45 * flip, z - .04], turn: -.85 * flip, face: this.soft(['sad', 'worried', 'scared', 'shocked', 'neutral'].includes(m.face) ? 'worried' : 'happy'), gaze: [x - .45 * flip, eye(a), z + .1], pose: gives ? { ...still, r: [-.13, 1.0, .33], l: [.13, 1.0, .33], rAim: [0, .3, 1], lAim: [0, .3, 1], rPalm: [0, 1, .2], lPalm: [0, 1, .2], rGrip: 0, lGrip: 0 } : still };
      if (gives) o.hold.push([this.story.kind, a, 'both']); const h = b ? (eye(a) + eye(b)) / 2 : eye(a), far = b ? 2.3 : 1.95, c = { p: [x + .3 * flip, h + .06, far + z], look: [x, h - .22, z], fov: b ? 63 : 54 }; o.cam = go(c, { ...c, p: [x + .12 * flip, h + .02, far + z - .25] });
    } else if (s.view === 'hug') { // over the young one's shoulder: the other face, both arms around
      const x = .85, [young, old] = this.hugLine.hug.map(n => this.body(n)), h = ease(lt / .55), k = size(young), e = eye(old), third = Object.keys(this.marks).map(n => this.body(n)).find(n => n !== young && n !== old);
      o.place = 'hall'; o.people[young] = { at: [x + .27, lerp(-.5, -.7, h)], turn: PI + .42, face: FACE.cry, gaze: [x - .3, 1.1, -2], pose: { lean: .13 * h, l: [.12, 1.0, .34], r: [-.12, .95, .34], tilt: .12 * h } };
      o.people[old] = { at: [x - .2, -1.03], turn: .42, face: FACE.asleep.map((v, i) => i === 4 ? .8 : v), gaze: [x - .25, 1.2, .8], pose: { crouch: .05, lean: .13 * h, lW: [x + .36, .98 * k, lerp(-.75, -.45, h)], rW: [x + .06, .85 * k, lerp(-.75, -.47, h)], lGrip: .1, rGrip: .1, tilt: -.1 * h } };
      if (third) o.people[third] = { at: [x - .95, -1.3], turn: .5, face: FACE.love, gaze: [x, 1.2, -.9], pose: this.listen('happy', t, 0) };
      const c = { p: [x - .5, e + .06, 1.75], look: [x + .02, e - .3, -.95], fov: 48 }; o.cam = go(c, { ...c, p: [x - .44, e + .03, 1.3] }); o.lights = this.light('hall', 0, true, t);
    } else { // home again: everybody close together, laughing
      const r = this.frame('hall', Object.keys(this.marks).filter(n => this.marks[n].place === 'hall').slice(0, 3), t, { near: .85, side: .08, high: .05, k: q }); s.place = o.place = 'hall'; s.cam = o.cam = r; Object.assign(o, this.scenePeople(s, t, lt, 1)); o.lights = this.light('hall', 0, true, t);
      if (q < .5 && t < s.line.t1 - .3) { const c = this.frame('hall', [this.hero], t, { near: .95, side: .2, k: q }); o.cam = s.cam = c; this.clear(c, o.people, [this.body(this.hero)]); }
    }
    return o;
  }

  draw(t) { this.now = t; super.draw(t); }
  carry(hold) {
    super.carry(hold.filter(h => h[2] !== 'both')); const V = () => new THREE.Vector3();
    for (const [prop, who, how] of hold) if (how === 'both' && this.props[prop]) { const g = this.props[prop], p = this.people[who]; g.visible = true; g.position.copy(p.handPos(true, V())).add(p.handPos(false, V())).multiplyScalar(.5); g.position.y -= .02; g.quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), p.root.rotation.y * .6); }
    const memory = this.shots.some(s => s.view === 'memory' && this.now >= s.from && this.now < s.to);
    for (const [n, p] of Object.entries(this.people)) { const k = memory || this.now < this.hush ? 0 : this.tearsFor(n, this.now); p.tears?.forEach((d, i) => { const f = (this.now * .5 + i * .43) % 1; d.visible = k > .05; d.position.set((i ? 1 : -1) * (.135 + f * .02), -.035 - f * .15, .3 - f * .012); d.scale.set(.8, 1.25, .6).multiplyScalar(k * (1 - f * .35)); }); }
  }
  words(g, t, o, line) {
    if (o.memory) { // softer and warmer, bright at the edges: everybody sees that this was then
      g.save(); g.filter = 'sepia(.42) saturate(1.2) brightness(1.08)'; g.drawImage(this.r.domElement, 0, 0); g.restore(); const e = g.createRadialGradient(W / 2, H * .47, H * .2, W / 2, H * .5, H * .6); e.addColorStop(0, 'rgba(255,236,196,0)'); e.addColorStop(1, 'rgba(255,232,186,.8)'); g.fillStyle = e; g.fillRect(0, 0, W, H);
    }
    const f = max(0, ...this.turns.map(b => 1 - abs(t - b) / .3)); if (f > 0) { g.fillStyle = `rgba(255,240,210,${ease(f) * .95})`; g.fillRect(0, 0, W, H); }
    super.words(g, t, o, line);
  }
}
void cos;