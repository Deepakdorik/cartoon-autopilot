// A science Short in the same 3D world: the family has a question, then two of them shrink and go INSIDE the thing.
// Lines with "show": "inside" play in the cut-open cooker; "step" says what happens there: trap, hot or lift.
import * as THREE from 'three';
import { Daily } from './daily.js';
import { cloud, flameMap, softMap, fireAt } from './stage.js';
import { mat, mesh, paint, clamp, lerp, ease, pop } from './people.js';
import { W, H } from './show.js';

const { sin, cos, PI, abs, max, min, floor } = Math, X0 = 100, VEIL = .22;
const tri = v => abs(((v % 2) + 2) % 2 - 1) * 2 - 1; // back and forth between -1 and 1, like a ball between two walls
const ball = (r, m, p, x = 0, y = 0, z = 0) => mesh(new THREE.SphereGeometry(r, 20, 14), m, p, x, y, z);

export function makeCooker(scene) {
  const g = new THREE.Group(); g.position.x = X0; scene.add(g); g.visible = false;
  const steel = mat(0xb9c3cc, { metalness: .55, roughness: .38, side: THREE.DoubleSide }), cut = mat(0xff8a3a, { roughness: .6 }), black = mat(0x20232b, { roughness: .6 });
  const bg = new THREE.Mesh(new THREE.PlaneGeometry(16, 20), new THREE.MeshBasicMaterial({ map: paint(256, 320, (q, w, h) => { const e = q.createRadialGradient(w / 2, h * .5, 10, w / 2, h * .5, h * .6); e.addColorStop(0, '#3f6fb0'); e.addColorStop(.5, '#24386e'); e.addColorStop(1, '#0d1330'); q.fillStyle = e; q.fillRect(0, 0, w, h); }) })); bg.position.set(0, 2, -5); g.add(bg);
  const half = (pts, m) => { const o = mesh(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), 48, PI / 2, PI), m, g); o.receiveShadow = true; return o; };
  half([[0, .36], [1.15, .36], [1.25, .46], [1.25, 2.55], [1.32, 2.6]], steel); half([[1.32, 2.64], [1.2, 2.8], [.8, 2.96], [.13, 3.04]], steel);
  // the orange edge shows where the cooker was cut open
  const edge = (pts, w = .075) => { const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], p[1], 0)), false, 'catmullrom', .08); mesh(new THREE.TubeGeometry(c, 60, w / 2, 10), cut, g); };
  edge([[-1.33, 2.58], [-1.25, 2.5], [-1.25, .5], [-1.12, .36], [1.12, .36], [1.25, .5], [1.25, 2.5], [1.33, 2.58]]); for (const k of [-1, 1]) { edge([[k * 1.33, 2.68], [k * 1.2, 2.81], [k * .8, 2.97], [k * .13, 3.05]]); ball(.055, black, g, k * 1.31, 2.63, 0); }
  for (const k of [-1, 1]) { const h = mesh(new THREE.CapsuleGeometry(.09, .5, 8, 16), black, g, k * 1.62, 2.5, -.05); h.rotation.z = PI / 2; }
  const vent = mesh(new THREE.CylinderGeometry(.075, .075, .2, 20, 1, true), steel, g, 0, 3.12, 0); vent.castShadow = false;
  const weight = new THREE.Group(); g.add(weight); mesh(new THREE.CylinderGeometry(.17, .21, .36, 28), mat(0x3b404c, { metalness: .6, roughness: .3 }), weight, 0, .18, 0); mesh(new THREE.CylinderGeometry(.1, .14, .1, 24), mat(0xe23b34, { roughness: .4 }), weight, 0, .41, 0);
  mesh(new THREE.CylinderGeometry(.75, .85, .1, 36), black, g, 0, -.12, -.1);

  const wet = new THREE.MeshStandardMaterial({ color: 0x4fb4ee, transparent: true, opacity: .42, roughness: .1, side: THREE.DoubleSide, depthWrite: false }), water = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.17, .92, 44, 1, false, PI / 2, PI), wet); water.position.y = .88; g.add(water); const face = new THREE.Mesh(new THREE.PlaneGeometry(2.4, .92), wet); face.position.set(0, .88, .0); g.add(face);
  const dal = Array.from({ length: 46 }, (_, i) => { const o = ball(.055, mat(i % 3 ? 0xf5b52c : 0xffcf5e, { roughness: .5 }), g); o.scale.set(1.15, .7, 1); return o; }), bub = Array.from({ length: 44 }, () => { const o = ball(.05, new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: .6, roughness: .1 }), g); o.castShadow = false; return o; });
  // the steam: a crowd of small cloud people who want to get out
  const white = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .5, emissive: 0xbfe3ff, emissiveIntensity: .35 }), ink = mat(0x18202e, { roughness: .4 }), mad = Array.from({ length: 30 }, (_, i) => { const p = new THREE.Group(); g.add(p); ball(.125, white, p); for (const [x, y, r] of [[-.1, -.03, .08], [.1, -.03, .08], [.03, .09, .08], [-.05, .07, .07]]) ball(r, white, p, x, y, -.02); p.brows = []; for (const k of [-1, 1]) { const e = ball(.026, ink, p, k * .045, .025, .108); e.scale.set(.85, 1.25, .5); const b = mesh(new THREE.CapsuleGeometry(.009, .045, 4, 8), ink, p, k * .05, .073, .112); b.rotation.z = PI / 2 + k * .45; p.brows.push([b, k]); } const m = ball(.024, mat(0x7a1b2a), p, 0, -.045, .113); p.lips = m; p.seed = i; return p; });
  const fire = cloud(g, 40, flameMap, true), jet = cloud(g, 40, softMap), mist = cloud(g, 14, softMap), shell = ball(.62, new THREE.MeshPhysicalMaterial({ color: 0xbfeaff, transparent: true, opacity: .2, roughness: .03, metalness: 0, clearcoat: 1, depthWrite: false }), g); shell.castShadow = false; shell.renderOrder = 5; const shine = ball(.03, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .8, toneMapped: false }), g); shine.scale.set(.8, 2.4, .3); shine.castShadow = false; shine.renderOrder = 6;

  // p: how strong the pressure is (0..1), up: how far the weight is lifted (0..1), home: where the glass ball with the two people is
  return { g, set(t, since, p, up, home) {
    const go = since * (1.1 + since * .055), boil = .35 + p * .65;
    dal.forEach((o, i) => { const a = i * 2.4 + t * (.5 + boil) * (i % 2 ? 1 : -1) * .5, r = .25 + (i * .37 % 1) * .82; o.position.set(cos(a) * r, .5 + abs(sin(t * (1.2 + boil * 1.7) + i * 1.7)) * (.16 + .5 * boil), -abs(sin(a) * r) * .8 - .06); o.rotation.set(t * 3 + i, i, t * 2); });
    bub.forEach((o, i) => { const q = (t * (.5 + boil * .9) + i * .137) % 1; o.position.set(sin(i * 7.7) * 1.08, .45 + q * .88, -.05 - (i * .31 % 1) * .6); o.scale.setScalar((.35 + q * .9) * (.6 + boil * .5)); });
    mad.forEach((o, i) => { const out = up > .02 && i % 3 === 0; o.visible = i < 9 + 21 * p; let x, y, z = -.1 - (i * .29 % 1) * .5, s = .85 + (i % 4) * .12; if (out) { const q = (since * 1.5 + i * .11) % 1; x = sin(i * 5 + q * 3) * q * .7; y = 2.7 + q * 2.4; z = .05; s *= .55 + q * .6; o.visible &&= true; o.scale.set(s * .85, s * (1.25 - q * .2), s); }
      else { x = tri(go * (.5 + (i % 5) * .11) + i * .61) * 1.0; const top = 2.74 - x * x * .13, k = tri(go * (.62 + (i % 7) * .09) + i * .37); y = lerp(1.52, top, (k + 1) / 2); const hit = max(0, (k - .86) / .14); o.scale.set(s * (1 + hit * .28), s * (1 - hit * .3), s); }
      o.position.set(x, y, z); o.rotation.z = sin(t * 5 + i) * .16; o.brows.forEach(([b, w]) => { b.rotation.z = PI / 2 + w * (out ? -.35 : .2 + .5 * p); }); o.lips.scale.set(1.2, out ? 1.9 : .6 + abs(sin(t * 6 + i)) * (.4 + p), .5); });
    weight.position.set(sin(t * 57) * .012 * (p > .7 ? p : 0), 3.13 + up * (.32 + sin(t * 41) * .05), 0); weight.rotation.z = sin(t * 49) * (.02 * p + .07 * up);
    fire((i, n) => { const q = fireAt(t, .85, { x: 0, y: -.1, z: .15, wide: .95, high: .3 })(i, n); if (q) { q.s *= .8; q.h *= .8; q.o *= 1.5; q.c = i % 4 ? 0x3f8cff : 0xff9a3c; } return q; });
    jet((i, n) => { const q = (t * 2.1 + i / n) % 1, a = i * 2.4; return up > .03 && { x: cos(a) * (.1 + q * .75), y: 3.2 + q * 2.1, z: sin(a) * .3 * q, s: .25 + q * 1.1, o: .75 * up * (1 - q), c: 0xf4fbff, r: a }; });
    mist((i, n) => { const q = (t * .25 + i / n) % 1, a = i * 2.4; return { x: cos(a) * .95, y: 1.35 + q * .6, z: -.3, s: .55, o: .3 * sin(PI * q), c: 0xe6f6ff, r: a }; });
    shell.position.set(home[0], home[1], home[2]); shell.scale.set(1 + sin(t * 3) * .02, 1 - sin(t * 3) * .02, 1); shine.position.set(home[0] - .2, home[1] + .53, home[2] + .2); shine.rotation.z = -1.15;
  } };
}

export class Science extends Daily {
  constructor(story, loud) { super(story, loud); this.cooker = makeCooker(this.scene); for (const p of Object.values(this.people)) { const set = p.set; p.set = q => { set(q); if (q.mini) p.root.scale.multiplyScalar(q.mini); }; } }

  plan() {
    const shots = super.plan(), lines = this.story.lines, n = {}; const PICK = { trap: ['wide', 'crowd', 'us', 'lid'], hot: ['water', 'wide', 'us', 'water'], lift: ['lid', 'out', 'us', 'out'], none: ['us', 'crowd', 'us'] };
    for (const s of shots) if (s.line.show === 'inside') { const i = n[s.line.id] = (n[s.line.id] ?? -1) + 1, list = PICK[s.line.step || 'none']; s.view = 'in-' + list[i % list.length]; s.whipped = false; }
    const ins = lines.filter(l => l.show === 'inside'), lift = ins.find(l => l.step === 'lift'); this.inA = shots.find(s => s.line.show === 'inside').from; this.inB = shots.find(s => s.from > this.inA && s.line.show !== 'inside').from; this.hot = ins.find(l => l.step === 'hot'); this.liftAt = lift.t0 + (lift.t1 - lift.t0) * .16; return shots;
  }

  compose(s, t) {
    const G = this.cooker.g; if (!s.view.startsWith('in-')) { G.visible = false; const o = super.compose(s, t), left = this.inA - t; if (left > 0 && left < .55) { const k = ease(1 - left / .55), c = o.cam; o.cam = { p: c.p.map((v, i) => lerp(v, [60.12, 1.22, -1.05][i], k)), look: c.look.map((v, i) => lerp(v, [60.12, 1.1, -1.66][i], min(1, k * 1.8))), fov: lerp(c.fov, 40, k) }; } return o; }
    G.visible = true; const l = s.line, lt = t - s.from, q = clamp(lt / (s.to - s.from)), since = t - this.inA, p = clamp(this.level(t) * 1.02 - .02), up = clamp((t - this.liftAt) / .18), bob = sin(t * 1.7) * .05, home = [-.12 + sin(t * .9) * .08, 1.42 + bob, 1.05]; this.cooker.set(t, since, p, up, home);
    const view = s.view.slice(3), cam = { wide: { p: [.25 - q * .3, 2.0, 7.0 - q * .7], look: [0, 1.72, 0], fov: 42 }, crowd: { p: [.5 - q * .5, 2.0, 3.1], look: [0, 2.2, 0], fov: 50 }, us: { p: [home[0] + .16, 1.5, 3.05 - q * .16], look: [home[0], 1.36, 1], fov: 47 }, water: { p: [.75 - q * .5, 1.35, 4.3], look: [0, 1.15, 0], fov: 46 }, lid: { p: [.75 - q * .25, 2.5, 3.5], look: [0, 2.98, 0], fov: 48 }, out: { p: [.5, 2.9 + q * .2, 5.6], look: [0, 3.05, 0], fov: 48 } }[view];
    const cs = { p: [X0 + cam.p[0], cam.p[1], cam.p[2]], look: [X0 + cam.look[0], cam.look[1], cam.look[2]], fov: cam.fov * (since < .4 ? 1 + .5 * (1 - ease(since / .4)) : 1) }, k = this.loud(l, t - l.t0) || 0, duo = ['zoya', 'kabir'], people = {};
    duo.forEach((w, i) => { const me = w === l.who, side = i ? 1 : -1, y = home[1] - .43, near = view === 'us', aim = near && me ? [X0 + home[0], y + 1.42, 6] : [X0 + home[0] + side * .3, y + 2.1, near ? 3.2 : -3]; people[w] = { at: [X0 + home[0] + side * .235, home[2] + (i ? .02 : -.04)], y, mini: .53, turn: near ? -side * .28 : -side * .28 + (view === 'wide' ? 0 : side * .1), face: me ? l.face : l.others || 'shocked', gaze: aim, pose: me ? this.pose(l.act, t, k, lt) : this.listen(l.others || 'shocked', t + i, i), sweat: p > .55 ? 1 : 0 }; });
    if (['crowd', 'lid', 'out'].includes(view)) { for (const w of duo) delete people[w]; this.cooker.set(t, since, p, up, [0, -9, 0]); }
    return { place: 'inside', cam: cs, people, hold: [], k: this.level(t), fix: 0, safe: false, punch: up > 0 && t - this.liftAt < .3 ? .8 - (t - this.liftAt) * 2.6 : 0, shake: .12 + p * .25 + up * .35, tight: true,
      lights: { hemi: [0xf6f3ff, 0xb07a55, 2.1], key: [0xfff4e2, 2.9, [X0 + 2.4, 5, 5.5], [X0, 1.6, 0]], rim: [0x8fd0ff, 1.3, [X0 - 3, 3.5, -1], [X0, 1.6, 0]], lamp: [0xff8a3a, 5 + sin(t * 13) * .6, [X0, .1, 1.2]] } };
  }

  words(g, t, o, line) {
    if (o.place === 'inside' && this.hot && t > this.hot.t0 + .2 && t < this.hot.t1 + .25) { // the thermometer: the one number to remember
      const h = this.hot, a = h.words[min(h.degree ?? 0, h.words.length - 1)].a, k = pop((t - h.t0 - .2) / .3), n = Math.round(lerp(100, 120, ease((t - a + .1) / .7))), hot = n > 110, F = '"Baloo 2", "Segoe UI Black", sans-serif'; g.save(); g.translate(W / 2, 470); g.scale(k, k); g.fillStyle = 'rgba(9,14,34,.9)'; g.strokeStyle = hot ? '#ff5a3a' : '#7ad0ff'; g.lineWidth = 9; g.beginPath(); g.roundRect(-330, -105, 660, 210, 44); g.fill(); g.stroke(); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `800 40px ${F}`; g.fillStyle = '#fff'; g.fillText(hot ? 'COOKER KE ANDAR' : 'KHULA BARTAN', 0, -62); g.font = `800 136px ${F}`; g.fillStyle = hot ? '#ff6a4a' : '#8fd8ff'; g.fillText(`${hot ? '~' : ''}${n}°C`, 0, 34); g.restore();
    }
    super.words(g, t, o, line);
    for (const [at, before, after] of [[this.inA, .1, VEIL], [this.inB, .12, .18]]) { const d = t - at, v = d < 0 ? 1 + d / before : 1 - d / after; if (v > 0 && v <= 1) { g.fillStyle = `rgba(245,251,255,${v * .92})`; g.fillRect(0, 0, W, H); } } // a puff of steam hides the jump inside
  }
}
