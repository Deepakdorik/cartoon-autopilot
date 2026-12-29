// A long Munchy Meadow episode for the wide screen: one whole wordless story of several minutes in many places.
// The scenes are in long-scenes.js; this file owns the stage: the worlds, the animals, the food and the things of the story.
// Every picture depends only on its time, so many computers can draw parts of the film at the same moment.
import * as THREE from 'three';
import { lerp, ease, pop, clamp, mat, mesh } from './people.js';
import { makeBeast } from './zoo.js';
import { makeMeadow, PLACES } from './meadow.js';
import { makeFood, makeHalf } from './foods.js';
import { makeBits } from './terrace.js';
import { V, R, stream } from './tools.js';
import { Grade } from './grade.js';
import { dress, plant, sunny, wind, leafy, fuzz } from './plush.js';
import { STORIES, hill, TILT } from './long-scenes.js';

export const W = 1920, H = 1080;
const { sin, cos, PI, abs, max, min, floor } = Math, SIZE = 1.4;
const group = p => { const g = new THREE.Group(); if (p) p.add(g); return g; }, own = (color, more = {}) => new THREE.MeshStandardMaterial({ color, roughness: .85, ...more });
const egg = (m, p, x, y, z, a, b, c) => { const o = mesh(new THREE.SphereGeometry(1, 28, 20), m, p, x, y, z); o.scale.set(a, b, c); return o; };

// the things of the story, each built once
const THINGS = {
  bush: () => { const g = group(), c = [0x4fb84a, 0x5fca56, 0x43a845]; for (const [x, y, z, r, i] of [[0, .34, 0, .36, 0], [.27, .26, .04, .26, 1], [-.27, .26, .04, .26, 2], [.13, .56, 0, .24, 2], [-.14, .54, .03, .25, 1], [0, .2, .2, .26, 1], [.18, .4, .2, .17, 0], [-.2, .38, .2, .17, 2]]) egg(own(c[i]), g, x, y, z, r, r * .92, r); for (const [x, y, z] of [[.2, .62, .2], [-.28, .46, .27], [.36, .32, .24]]) for (let k = 0; k < 5; k++) { const a = k * 1.257; egg(own(k % 2 ? 0xffffff : 0xffd9ec), g, x + cos(a) * .04, y + sin(a) * .04, z, .03, .03, .015); }
    const eyes = g.userData.eyes = group(g); for (const k of [-1, 1]) { egg(mat(0xffffff, { roughness: .25 }), eyes, k * .1, .42, .33, .085, .105, .07); egg(mat(0x15120f, { roughness: .15 }), eyes, k * .1 - k * .01, .42, .39, .045, .055, .02); egg(new THREE.MeshBasicMaterial({ color: 0xffffff }), eyes, k * .1 + .02, .445, .405, .014, .016, .008); } return g; },
  nest: () => { const g = group(), c = [0xb98245, 0xa06c34, 0xcf9a58, 0x8f5f2c]; for (let i = 0; i < 90; i++) { const a = R(i) * PI * 2, r = .5 + R(i, 1) * .12, s = mesh(new THREE.CylinderGeometry(.014, .02, .42, 6), own(c[i % 4]), g, cos(a) * r, .07 + R(i, 2) * .17, sin(a) * r * .8); s.rotation.set(PI / 2 + (R(i, 3) - .5) * .5, 0, a + PI + (R(i, 4) - .5) * .5, 'YXZ'); s.rotation.set((R(i, 3) - .5) * .5, -a, PI / 2 - .25 + R(i, 4) * .5, 'YXZ'); s.rotateOnWorldAxis(new THREE.Vector3(0, 1, 0), PI / 2); } const rim = mesh(new THREE.TorusGeometry(.53, .1, 12, 40), own(0xa9753a), g, 0, .1, 0); rim.rotation.x = PI / 2; rim.scale.set(1, .8, 1); const floorM = mesh(new THREE.CircleGeometry(.5, 40), own(0xe7c98a), g, 0, .06, 0); floorM.rotation.x = -PI / 2; floorM.scale.set(1, .8, 1); return g; },
  leaf: () => { const g = group(); egg(own(0x4fb84a, { roughness: .5 }), g, 0, 0, 0, .5, .035, .32); const s = mesh(new THREE.CylinderGeometry(.018, .025, .3, 8), own(0x3a8f38), g, -.58, .04, 0); s.rotation.z = 1.2; for (const k of [-1, 1]) for (const x of [-.2, .05, .28]) { const v = mesh(new THREE.CylinderGeometry(.006, .006, .22, 5), own(0x8fdc7a), g, x, .036, k * .1); v.rotation.set(PI / 2, 0, k * .7); v.castShadow = false; } return g; },
  heap: () => { const g = group(), m = own(0xf7fbff); for (const [x, y, z, a, b, c] of [[0, .1, 0, .75, .5, .6], [.5, .05, .1, .5, .32, .45], [-.5, .05, .08, .52, .34, .45], [.1, .05, .4, .5, .26, .35]]) egg(m, g, x, y, z, a, b, c); return g; },
  cloud: () => { const g = group(), m = own(0xffffff, { emissive: 0xffe3f3, emissiveIntensity: .42, roughness: 1 }); for (const [x, y, z, r] of [[0, .22, 0, .5], [.5, .14, .05, .38], [-.5, .14, .05, .4], [.22, .42, -.05, .34], [-.24, .4, 0, .3], [.86, .06, 0, .24], [-.86, .06, 0, .24]]) egg(m, g, x, y, z, r, r * .86, r * .7).castShadow = false; return g; },
  ball: () => { const g = group(), m = own(0xf2f8ff); egg(m, g, 0, 0, 0, 1, 1, 1); for (let i = 0; i < 34; i++) { const y = 1 - 2 * (i + .5) / 34, r = Math.sqrt(1 - y * y), a = i * 2.4; egg(i % 3 ? m : own(0xdcecfa), g, cos(a) * r * .93, y * .93, sin(a) * r * .93, .2, .2, .2); } return g; },
  pine: () => { const g = group(), t = own(0x8a5a34); mesh(new THREE.CylinderGeometry(.13, .19, .7, 12), t, g, 0, .35, 0); const caps = g.userData.caps = group(g); [[.95, 1.15, .95], [.76, 1.0, 1.6], [.54, .9, 2.2]].forEach(([r, h, y], i) => { mesh(new THREE.ConeGeometry(r, h, 26), own([0x3f8f6f, 0x4aa17e, 0x57b18d][i]), g, 0, y, 0); const c = mesh(new THREE.ConeGeometry(r * .72, h * .62, 26), own(0xf7fbff), caps, 0, y + h * .24, 0); c.scale.set(1.04, 1, 1.04); }); return g; },
  slope: () => { const g = group(), T = PLACES.snow, b = mesh(new THREE.BoxGeometry(60, 1, 15), own(0xe9f3fd), g, 0, 0, 0); b.rotation.z = -TILT; b.position.set(0, hill(0) - .5 / cos(TILT), 2); for (let i = 0; i < 90; i++) { const x = -20 + i * .45, z = -4.2 + R(i) * 7.4; if (abs(z - .5) < 1.1) continue; const q = egg(own(i % 2 ? 0xffffff : 0xd6e6f6), g, x, hill(x), z, .3 + R(i, 1) * .5, .05 + R(i, 2) * .08, .2 + R(i, 3) * .25); q.rotation.z = -TILT; q.castShadow = false; } void T; return g; },
  stone: () => { const g = group(); egg(own(0x9aa3b2), g, 0, .12, 0, .42, .24, .34); egg(own(0x8a93a3), g, .26, .06, .12, .2, .14, .18); return g; },
  table: () => { const g = group(), b = mesh(new THREE.CylinderGeometry(1, 1.02, .05, 40), own(0xffffff), g, 0, .02, 0); b.scale.z = .6; return g; },
  shade: () => { const s = new THREE.Mesh(new THREE.CircleGeometry(1, 40), new THREE.MeshBasicMaterial({ color: 0x1d2a20, transparent: true, depthWrite: false })); s.rotation.x = -PI / 2; return s; },
};

export class Long {
  constructor(story) {
    this.story = story; const plot = STORIES[story.long], r = this.r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setPixelRatio(1); r.setSize(W, H, false); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.04; r.localClippingEnabled = true;
    this.canvas = document.createElement('canvas'); this.canvas.width = W; this.canvas.height = H; this.g = this.canvas.getContext('2d'); this.grade = new Grade(r, W, H); { const L = this.grade.last; L.fragmentShader = L.fragmentShader.replace('gl_FragColor.rgb, 1.1);', 'gl_FragColor.rgb, 1.16); gl_FragColor.rgb = mix(gl_FragColor.rgb, gl_FragColor.rgb * gl_FragColor.rgb * (3. - 2. * gl_FragColor.rgb), .22); { vec2 e = at - .5; gl_FragColor.rgb *= 1. - .34 * smoothstep(.2, .62, dot(e, e) * 1.5); }'); L.needsUpdate = true; }
    const s = this.scene = new THREE.Scene(); s.fog = new THREE.Fog(0xffffff, 24, 80); this.cam = new THREE.PerspectiveCamera(36, W / H, .05, 220);
    this.hemi = new THREE.HemisphereLight(); this.key = new THREE.DirectionalLight(); this.rim = new THREE.DirectionalLight(0xffe0a8, 2.2); s.add(this.hemi, this.key, this.key.target, this.rim, this.rim.target);
    this.key.castShadow = true; this.key.shadow.mapSize.set(2048, 2048); this.key.shadow.bias = -.0005; this.key.shadow.normalBias = .02; Object.assign(this.key.shadow.camera, { left: -6.5, right: 6.5, top: 6, bottom: -6, near: .1, far: 28 });
    this.worlds = Object.fromEntries(plot.worlds.map(name => { const g = group(s), M = makeMeadow(g, name); M.pond.position.set(0, 0, .1); M.pond.scale.set(1.9, 1, 1.7); M.burrows.scale.set(1.5, 1, 1.5); M.blanket.scale.set(1.75, 1, 1.55); const rich = plant(M, g, name); g.traverse(o => { if (o.isMesh && o.geometry.type === 'CircleGeometry' && o.material.fog === false) o.visible = false; }); sunny(g, M.look.sun); return [name, { g, M, rich }]; }));
    this.cast = Object.fromEntries(Object.entries(plot.cast).map(([name, kind]) => { const b = makeBeast(kind); s.add(b.root); return [name, dress(b)]; })); this.bits = makeBits(s); this.extra = plot.things || {}; this.over = plot.over; this.foods = {}; this.halves = {}; this.things = {};
    { const m = own(this.cast.elephant.Z.skin); this.tube = mesh(new THREE.BufferGeometry(), m, s); this.tube.frustumCulled = false; this.fist = mesh(new THREE.SphereGeometry(.078, 22, 16), m, s); this.coat = fuzz(this.tube, m.color.getHex(), 1.18); fuzz(this.fist, m.color.getHex(), 1.18); }

    // the time line
    this.shots = []; this.cues = []; this.parts = []; this.words = []; let at = 0;
    for (const part of plot.parts) { const from = at; for (const [i, q] of part.shots.entries()) { this.shots.push({ from: at, to: at + q.d, len: q.d, draw: q.draw, name: q.name, whip: i === 0 && this.shots.length > 0 && part.whip !== false ? (this.parts.length % 2 ? 1 : -1) : 0 }); for (const [t, name, ...more] of q.cues) (name === 'word' ? this.words : this.cues).push([at + t, name, ...more]); at += q.d; } this.parts.push({ from, to: at, name: part.name, mood: part.mood, tune: part.tune, music: part.music }); }
    this.end = at; this.cues.sort((a, b) => a[0] - b[0]);
  }

  M(name) { return this.worlds[name].M; }

  thing(name, i = 0) { const k = name + i; if (!this.things[k]) { this.things[k] = (THINGS[name] || this.extra[name])(); if (name === 'bush' || name === 'pine') leafy(this.things[k]); this.scene.add(this.things[k]); } this.things[k].visible = true; return this.things[k]; }

  put(o) { // one piece of food: { k: 'donut', at | hold: 'pig' | over: 'hamster', rot, s, turn, rx, sq }
    const n = this.used[o.k] = (this.used[o.k] ?? -1) + 1, list = this.foods[o.k] ||= []; if (!list[n]) { list[n] = makeFood(o.k); this.scene.add(list[n]); } const m = list[n], s = SIZE * (o.s ?? 1), q = o.sq || 1; if (s < .01) return; let p = o.at;
    if (o.hold) { const g = this.cast[o.hold]; p = g.hand(1).add(g.hand(-1)).multiplyScalar(.5).add(V(o.off || [0, 0, 0]).applyAxisAngle(V([0, 1, 0]), g.root.rotation.y)).toArray(); } if (o.over) { const h = this.cast[o.over].top(); p = [h.x + (o.off?.[0] || 0), h.y + .2 * s + (o.off?.[1] || 0), h.z + (o.off?.[2] || 0)]; }
    m.visible = true; m.position.set(...p); m.rotation.set(o.rx || 0, o.turn || 0, o.rot || 0); m.scale.set(s / Math.sqrt(q), s * q, s / Math.sqrt(q)); if (o.rx) m.scale.set(s / Math.sqrt(q), s / Math.sqrt(q), s * q);
  }

  half({ k, side, at, rot = 0, s = 1, turn = 0 }) { const key = k + side, m = this.halves[key] ||= (() => { const h = makeHalf(k, side); this.scene.add(h); return h; })(); m.visible = true; m.position.set(...at); m.rotation.set(0, turn, rot); m.scale.setScalar(SIZE * s); m.userData.cut(); }

  draw(t) {
    const s = this.shots.findLast(x => x.from <= t + 1e-6) || this.shots[0], q = min(t - s.from, s.len), on = v => typeof v === 'function' ? v() : v, o = s.draw(this, q, s.len), c = o.cam, { g: world, M } = this.worlds[o.w], T = M.look;
    for (const [name, w] of Object.entries(this.worlds)) w.g.visible = name === o.w; void world; this.scene.fog.color.set(T.fog); this.hemi.color.set(T.hemi[0]); this.hemi.groundColor.set(T.hemi[1]); this.hemi.intensity = T.hemi[2] * (o.w === 'snow' ? .8 : .66); wind.value = t; this.key.color.set(T.key[0]); this.key.intensity = T.key[1] * (o.w === 'snow' ? .95 : .98);
    const lk = V(c.look); this.key.target.position.copy(lk); this.key.position.copy(lk).add(V([4.6, 9.2, 6.2])); this.rim.target.position.copy(lk); this.rim.position.copy(lk).add(V([-4, 3, -5]));

    // the place
    M.set(o.set || 'open'); this.worlds[o.w].rich.clear(o.clear || o.set); M.bend(o.bend || 0, o.wob || 0); M.tree.visible = o.tree !== false; if (o.tree) M.tree.position.set(o.tree[0], 0, o.tree[1]); M.tree.updateMatrixWorld(true); M.apples.forEach((a, i) => { a.visible = o.apples !== false; a.position.copy(M.crownAt(...a.userData.home)).sub(M.tree.position); a.rotation.z = i; });
    M.saw.visible = o.saw !== undefined; M.saw.position.set(0, 0, .9); M.plank.rotation.z = o.saw || 0; M.melon.visible = M.sprout.visible = M.jet.visible = false;
    M.feather.visible = !!o.feather; if (o.feather) { M.feather.position.set(...o.feather.slice(0, 3)); M.feather.rotation.z = o.feather[3]; M.feather.scale.setScalar(1.9); }
    if (o.set === 'pond') { M.ripple(t, o.level ?? 1); const P = o.pads || []; M.pads.forEach((m, i) => { const p = P[i]; m.visible = !!p; if (p) { m.scale.setScalar(p[3] || 1.35); m.position.set(p[0], p[1] + (p[4] ? 0 : sin(t * 2.4 + i * 1.7) * .006), p[2]); m.rotation.set(p[4] || 0, i * 2 + .6, 0); } }); }

    // everybody in it, then what they hold
    for (const b of Object.values(this.cast)) b.hide(); for (const [name, pose] of Object.entries(o.cast || {})) { const v = on(pose); if (v) this.cast[name].set({ ...v, time: t }); }
    this.used = {}; for (const list of Object.values(this.foods)) for (const m of list) m.visible = false; for (const f of on(o.food) || []) if (f) this.put(f);
    for (const h of Object.values(this.halves)) h.visible = false; for (const h of on(o.halves) || []) this.half(h);
    for (const m of Object.values(this.things)) m.visible = false; for (const [name, list] of Object.entries(on(o.things) || {})) (Array.isArray(list) ? list : [list]).forEach((p, i) => { if (!p) return; const m = this.thing(name, i), k = p.s ?? 1; m.userData.pose?.(p); m.position.set(...p.at); m.rotation.set(0, p.turn || 0, p.rot || 0); if (Array.isArray(k)) m.scale.set(...k); else m.scale.setScalar(k); if (name === 'shade') { m.rotation.set(-PI / 2, 0, 0); m.material.opacity = p.a ?? .4; } if (name === 'pine') m.userData.caps.visible = p.snow !== false; if (name === 'bush') { m.userData.eyes.visible = (p.eyes || 0) > .02; m.userData.eyes.scale.set(1, max(.02, p.eyes || 0), 1); m.userData.eyes.position.y = .42 * (1 - max(.02, p.eyes || 0)); } });
    this.tube.visible = this.fist.visible = !!o.tube; if (o.tube) { const pts = on(o.tube).map(V), curve = new THREE.CatmullRomCurve3(pts); this.tube.geometry.dispose(); this.tube.geometry = this.coat.geometry = new THREE.TubeGeometry(curve, 30, .066, 14); this.fist.position.copy(pts.at(-1)); }

    M.tick(t); const air = { snow: [16, 'puff', .034, 0xffffff], leaf: [7, 'bit', .05, T.leaf], glow: [9, 'puff', .022, 0xfff2a0], star: [6, 'star', .035, [0xffffff, 0xffe14d]] }[T.air], mid = c.look;
    this.bits([...(o.bits ? o.bits() : []), ...(air ? stream(t + 8, 0, 9e9, air[0] / 3, 3, (u, i) => ({ k: air[1], p: [mid[0] + (R(i) - .5) * 9 + sin(u * 5 + i) * .25, mid[1] - .9 + (T.air === 'glow' ? .2 + u * 2.4 : 3.6 - u * 3.9), mid[2] - 1.2 + R(i, 1) * 2.6], s: air[2] * (.7 + R(i, 2) * .6), c: Array.isArray(air[3]) ? air[3][i % air[3].length] : air[3], r: u * 6 + i, ry: u * 7, a: .9 * sin(min(1, u * 1.1) * PI) ** .4 })) : [])]);
    const n = .008, sh = (o.shake || 0) * .03, cam = this.cam; cam.fov = c.fov * (1 - (o.punch || 0) * .1); cam.position.set(c.p[0] + sin(t * 1.3) * n + sin(t * 61) * sh, c.p[1] + sin(t * 1.7 + 1) * n + sin(t * 53) * sh, c.p[2]); cam.lookAt(...c.look); cam.rotateZ((c.roll || 0) + sin(t * 47) * sh * .4); cam.updateProjectionMatrix(); this.grade.render(this.scene, cam, { sharp: lk.distanceTo(cam.position), room: o.room ?? 2.2, amount: o.soft ?? .7 });

    const g = this.g; g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; if (s.whip && q < .36) { g.fillStyle = T.sky[1]; g.fillRect(0, 0, W, H); g.save(); g.beginPath(); g.arc(W / 2, H / 2, 40 + 1080 * ease(q / .36), 0, 7); g.clip(); g.drawImage(this.r.domElement, 0, 0); g.restore(); } else g.drawImage(this.r.domElement, 0, 0);
    this.now = o; this.overlay(g, t, o);
  }

  cover() { // the thumbnail: the funniest moment, brighter and without any words
    this.overlay = () => {}; try { this.draw(this.story.cover); } finally { delete this.overlay; } const c = document.createElement('canvas'), g = c.getContext('2d'), z = this.story.cover_zoom || 1; c.width = W; c.height = H; g.filter = 'saturate(1.08) contrast(1.04) brightness(1.05)'; g.drawImage(this.canvas, W / 2 * (1 - z), H * .58 * (1 - z), W * z, H * z); return c;
  }

  spot(p) { const q = V(p).project(this.cam); return [(q.x + 1) / 2 * W, (1 - q.y) / 2 * H]; }

  overlay(g, t, o) { // small children cannot read: one title and a few big sound words, never on a face
    const F = '"Baloo 2", "Segoe UI Black", "Arial Black", sans-serif', write = (s, size, fill, edge = '#2b2350') => { g.font = `800 ${size}px ${F}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = size * .3; g.strokeStyle = '#ffffff'; g.strokeText(s, 0, 0); g.lineWidth = size * .15; g.strokeStyle = edge; g.strokeText(s, 0, 0); g.fillStyle = fill; g.fillText(s, 0, 0); };
    if (o.lines) { g.save(); g.translate(W * .5, H * .5); for (let i = 0; i < 46; i++) { const a = i / 46 * PI * 2 + R(i, floor(t * 24)) * .1, r = 760 + R(i, floor(t * 24) + 9) * 240, w = .006 + R(i, 4) * .012; g.globalAlpha = .6 * o.lines; g.fillStyle = '#fff'; g.beginPath(); g.moveTo(cos(a) * r, sin(a) * r); g.lineTo(cos(a - w) * 1500, sin(a - w) * 1500); g.lineTo(cos(a + w) * 1500, sin(a + w) * 1500); g.fill(); } g.restore(); }
    if (o.iris) { const [x, y] = this.spot(on3(o.iris.at)), r = o.iris.r; g.save(); g.fillStyle = '#3b2f78'; g.beginPath(); g.rect(0, 0, W, H); g.moveTo(x + max(0, r), y); g.arc(x, y, max(0, r), 0, PI * 2); g.fill('evenodd'); g.lineWidth = 16; g.strokeStyle = '#ffd21f'; if (r > 6 && r < 1500) { g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); } g.restore(); }
    if (o.title) { const { lines, k } = o.title; lines.forEach(([s, y, size, fill], i) => { [...s].reduce((x, ch, j) => { g.font = `800 ${size}px ${F}`; const w = g.measureText(ch).width, a = clamp((k - i * .3 - j * .05) / .28), z = pop(a), out = 1 - ease((k - o.title.out) / .25); if (a > 0 && out > 0) { g.save(); g.translate(x + w / 2, y + sin(t * 4 + j * .6) * 7); g.scale(z * out, z * out); write(ch, size, fill); g.restore(); } return x + w; }, W / 2 - (g.font = `800 ${size}px ${F}`, g.measureText(s).width) / 2); }); }
    this.words.forEach(([t0, , s, fill, size, x, y, life = .95], i) => { const q = t - t0 - .02; if (q < 0 || q > life) return; const k = pop(q / .18) * (1 - ease((q - life + .14) / .14)); if (k <= .02) return; g.save(); g.translate(x, y); g.rotate(i % 2 ? .05 : -.06); g.scale(k, k); write(s, size, fill); g.restore(); });
    this.over?.(g, t, W);
  }
}
const on3 = p => p.toArray ? p.toArray() : p;
void lerp;
