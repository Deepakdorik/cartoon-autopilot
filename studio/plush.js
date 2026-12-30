// The rich look of the long episodes: soft fur, shining eyes, real grass and little things growing in every world.
// It dresses animals and meadows that are already built, so the short daily episodes stay exactly as they are.
import * as THREE from 'three';
import { mesh, paint, lerp } from './people.js';
import { R } from './tools.js';

const { sin, cos, PI, abs, max } = Math, own = (color, more = {}) => new THREE.MeshStandardMaterial({ color, roughness: .8, ...more }), G = p => { const g = new THREE.Group(); if (p) p.add(g); return g; };
const egg = (m, p, x, y, z, a, b, c) => { const o = mesh(new THREE.SphereGeometry(1, 24, 18), m, p, x, y, z); o.scale.set(a, b, c); return o; };
export const wind = { value: 0 };

// ============================== fur: the same shape drawn many times, each time a little larger and with thinner hairs ==============================
const HASH = `float hash(vec2 p) { vec3 q = fract(p.xyx * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec2 skin_(vec3 p, vec3 s) { vec3 a = abs(p); vec2 f, w; float k; if (a.x >= a.y && a.x >= a.z) { f = p.zy / a.x; w = s.zy; k = p.x > 0. ? 0. : 37.; } else if (a.y >= a.z) { f = p.xz / a.y; w = s.xz; k = p.y > 0. ? 74. : 111.; } else { f = p.xy / a.z; w = s.xy; k = p.z > 0. ? 148. : 185.; } return atan(f) * w + k; }`;
function furMaterial(color, { long, dense, base, layers, tube, head, droop = .35, dark = .6 }) {
  const m = new THREE.MeshLambertMaterial({ color, alphaToCoverage: true });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { long_: { value: long }, dense: { value: dense }, base: { value: base }, wind, droop: { value: droop }, dark: { value: dark } });
    s.vertexShader = `uniform float long_, wind, droop; uniform vec3 base; varying vec3 hair, span; varying float lay;\n${s.vertexShader}`
      .replace('#include <beginnormal_vertex>', `vec3 size_ = vec3(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz), length(modelMatrix[2].xyz)); vec3 objectNormal = normal;`)
      .replace('#include <begin_vertex>', `lay = (float(gl_InstanceID) + 1.) / ${layers.toFixed(1)}; vec3 out_ = normalize(normal / size_);
        vec3 down = (vec4(0., -1., 0., 0.) * modelMatrix).xyz / size_; vec3 bent = normalize(out_ + (down + vec3(sin(wind * 2.3 + position.y * 5.), 0., cos(wind * 1.9 + position.x * 5.)) * .18) * droop * lay * lay);
        float near_ = ${head ? 'mix(1., .3, smoothstep(.1, .75, normal.z))' : '1.'}; vec3 transformed = position + bent * lay * long_ * near_ / size_; hair = ${tube ? 'vec3(uv.x * base.x, uv.y * 6.2831853 * base.y, 0.)' : 'position'}; span = base;`);
    s.fragmentShader = `uniform float dense, dark; varying vec3 hair, span; varying float lay; ${HASH}\n${s.fragmentShader}`
      .replace('#include <color_fragment>', `vec2 q = (${tube ? 'hair.xy' : 'skin_(hair, span)'}) * dense; q.x += .37 * hash(vec2(floor(q.y), 1.)) * 7.; vec2 cell = floor(q), mid = fract(q) - .5; float tall = .45 + .55 * hash(cell), clump = hash(floor(q / 5.) + 9.); float d = length(mid + (vec2(hash(cell + 3.), hash(cell + 7.)) - .5) * .4);
        float a = 1. - smoothstep(0., .2, d - .62 * (1. - lay / tall) - .06); if (a < .04) discard; diffuseColor.a = a; diffuseColor.rgb *= mix(dark, 1.16, pow(lay, .8)) * (.9 + .13 * hash(cell + 5.) + .07 * clump);`);
  };
  m.customProgramCacheKey = () => `fur${layers}${!!tube}${!!head}`; return m;
}
function grow(m, color, o) { // puts fur on one shape
  const f = new THREE.InstancedMesh(m.geometry, furMaterial(color, o), o.layers), one = new THREE.Matrix4(); for (let i = 0; i < o.layers; i++) f.setMatrixAt(i, one); f.frustumCulled = false; f.castShadow = false; f.receiveShadow = true; m.add(f); m.userData.fur = f; return f;
}

const COAT = { raccoon: [.05, 80], hamster: [.055, 84], bear: [.065, 66], chick: [.055, 84], pig: [.02, 110], elephant: [.016, 110], hippo: [.02, 110], frog: [.008, 120], rabbit: [.055, 80], panda: [.06, 68], monkey: [.045, 80], cat: [.045, 84], koala: [.06, 70], lion: [.045, 74], mouse: [.04, 90] }; // how long the hair is and how dense
const IRIS = { raccoon: 0x8a5a24, hamster: 0x7a4a1e, bear: 0x6b4a22, chick: 0x3a6fb0, pig: 0x3d7f5a, elephant: 0x3f6fc4, hippo: 0x7a4fc0, frog: 0xb8862a, rabbit: 0x8a5a34, panda: 0x5a3a1e, monkey: 0x7a4a1e, cat: 0x3f9a4a, koala: 0x6b4a22, lion: 0xa8701c, mouse: 0x4a5fb0 };

export function dress(b) {
  b.set({}); b.root.updateMatrixWorld(true); const [long, dense] = COAT[b.kind] || [.03, 40], Z = b.Z, size = Z.size, soft = new Set([Z.skin, Z.light, Z.limb, Z.earColor, Z.inner, Z.mask && Z.patch].filter(Boolean)), tubes = [], half = new THREE.Color(Z.skin).lerp(new THREE.Color(Z.light), .3).getHex(); soft.add(half);
  let mouth; const list = []; b.root.traverse(m => { if (m.isMesh && !m.isInstancedMesh) list.push(m); });
  for (const m of list) {
    const c = m.material.color?.getHex(), type = m.geometry.type, s = m.scale;
    if (c === 0x8a1e2c) { m.material = new THREE.MeshBasicMaterial({ color: 0x4d0b18 }); m.castShadow = false; mouth = m; continue; }
    if (c === 0x15120f) { iris(m, IRIS[b.kind] || 0x6b4a22); continue; }
    if (!soft.has(c) || m.material.map || !m.material.isMeshStandardMaterial || (c === 0xffffff && m.material.roughness < .5)) continue; // white eyes and teeth stay smooth
    if (!m.geometry.attributes.position || (type === 'TubeGeometry')) { if (m.parent && type === 'TubeGeometry' && !m.frustumCulled) tubes.push([m, grow(m, c, { long: long * size * .8, dense, base: new THREE.Vector3(.42, .06, 0), layers: 9, tube: true })]); continue; }
    if (m.geometry.parameters.radius === 1.07) continue; if (type !== 'SphereGeometry' && type !== 'CapsuleGeometry' && type !== 'ConeGeometry') continue; const wide = max(s.x, s.y, s.z); if (type === 'SphereGeometry' && wide < .049) continue;
    const thin = s.z < .06 && type === 'SphereGeometry', cheek = c === half, small = wide < .13 && type === 'SphereGeometry' && !cheek, trunk = Z.trunk && wide < .11 && type === 'SphereGeometry'; if (trunk && abs(s.x - .05) > .06) continue;
    grow(m, c, { long: long * size * (trunk ? .5 : small ? .4 : thin ? .5 : cheek ? .8 : wide < .2 ? .4 : 1), head: type === 'SphereGeometry' && abs(s.y - .26) < .001, dense: dense * (cheek ? 1.5 : 1), base: cheek ? new THREE.Vector3(.3, .3, .3) : type === 'SphereGeometry' ? s.clone() : new THREE.Vector3(1, 1, 1), layers: trunk ? 4 : small || thin ? 7 : 13, droop: thin ? .1 : .35 });
  }
  // a soft dark place under the feet, so nobody floats
  const spot = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, map: under(), opacity: .5 })); spot.rotation.x = -PI / 2; spot.renderOrder = 1; b.root.parent.add(spot);
  const set = b.set, hide = b.hide; b.set = o => { set(o); if (mouth) mouth.scale.z *= .62; for (const [m, f] of tubes) f.geometry = m.geometry; const y = o.y || 0, k = max(0, 1 - y * .8); spot.visible = !o.noSpot && y > -.12 && k > 0; spot.position.set(o.at?.[0] || 0, .026, o.at?.[1] || 0); spot.scale.setScalar(size * (o.scale || 1) * (1.15 + y * .4)); spot.material.opacity = .55 * k; }; b.hide = () => { hide(); spot.visible = false; }; b.hide(); return b;
}
let UNDER; const under = () => UNDER ||= paint(128, 128, q => { const s = q.createRadialGradient(64, 64, 4, 64, 64, 62); s.addColorStop(0, 'rgba(16,28,18,.95)'); s.addColorStop(.45, 'rgba(16,28,18,.55)'); s.addColorStop(1, 'rgba(16,28,18,0)'); q.fillStyle = s; q.fillRect(0, 0, 128, 128); });

// a coloured ring around the black middle of the eye, and a second small light
function iris(m, color) {
  const k = 1.34, q = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .12 }); q.onBeforeCompile = s => { s.uniforms.ring = { value: new THREE.Color(color) }; s.vertexShader = `varying vec3 eye_;\n${s.vertexShader}`.replace('#include <begin_vertex>', `vec3 transformed = position * ${k}; eye_ = position;`); s.fragmentShader = `varying vec3 eye_; uniform vec3 ring;\n${s.fragmentShader}`.replace('#include <color_fragment>', 'float r = length(eye_.xy), a = atan(eye_.y, eye_.x); vec3 c = ring * (1.05 - eye_.y * .9) * (.86 + .14 * sin(a * 23.)); c = mix(vec3(.012, .01, .012), c, smoothstep(.6, .68, r)); c = mix(c, ring * .12, smoothstep(.84, .97, r)); diffuseColor.rgb = c;'); }; q.customProgramCacheKey = () => 'iris'; m.material = q;
  const l = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffffff })); l.position.set(-.36, -.42, 1.12); l.scale.set(.17, .17, .1); m.add(l);
}

// ============================== the ground ==============================
const GREEN = { meadow: [0x4da83a, 0x8fdc55], autumn: [0x74703a, 0xbda65a], sunset: [0x3f8f52, 0x93cf6a], candy: [0x63c99a, 0xc4f7dc] };

export const fuzz = (m, color, size) => grow(m, color, { long: .016 * size, dense: 110, base: new THREE.Vector3(1.1, .066, 0), layers: 7, tube: m.geometry.type !== 'SphereGeometry' });
export const leafy = g => { const list = []; g.traverse(m => { if (m.isMesh && m.geometry.type === 'ConeGeometry') list.push(m); }); for (const m of list.splice(0)) grow(m, m.material.color.getHex(), { long: m.scale.x > 1 ? .05 : .09, dense: 24, base: new THREE.Vector3(1, 1, 1), layers: 6, droop: .9, dark: .55 }); g.traverse(m => { if (m.isMesh && m.geometry.type === 'SphereGeometry' && [0x4fb84a, 0x5fca56, 0x43a845].includes(m.material.color?.getHex())) list.push(m); }); for (const m of list) grow(m, m.material.color.getHex(), { long: .06, dense: 30, base: m.scale.clone(), layers: 8, droop: .7, dark: .5 }); };

export function plant(M, g, name) { // blades of grass that move in the wind, then the small things of each place
  const P = { hole: { value: new THREE.Vector4(0, 0, 0, 0) }, holes: { value: [0, 1, 2].map(() => new THREE.Vector3(0, 0, 0)) }, square: { value: 0 } }, colors = GREEN[name], things = G(g);
  if (colors) {
    const blades = 5, pos = [], tip = [], idx = []; for (let b = 0; b < blades; b++) { const a = b * 1.257 + .3, lean = .35 + (b % 3) * .22, w = .013; for (let j = 0; j < 4; j++) { const u = j / 3, y = u * (.75 + (b % 2) * .3), o = lean * u * u * .55; for (const k of j < 3 ? [-1, 1] : [0]) { pos.push(cos(a) * o - sin(a) * w * k * (1 - u * .7) * 7, y, sin(a) * o + cos(a) * w * k * (1 - u * .7) * 7); tip.push(u); } } const n = b * 7; idx.push(n, n + 1, n + 2, n + 1, n + 3, n + 2, n + 2, n + 3, n + 4, n + 3, n + 5, n + 4, n + 4, n + 5, n + 6); }
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.setAttribute('tip', new THREE.Float32BufferAttribute(tip, 1)); q.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); q.setIndex(idx);
    const m = new THREE.MeshLambertMaterial({ color: 0xffffff, side: THREE.DoubleSide }), lo = new THREE.Color(colors[0]), hi = new THREE.Color(colors[1]); m.onBeforeCompile = s => { Object.assign(s.uniforms, P, { wind, lo: { value: lo }, hi: { value: hi } });
      s.vertexShader = `attribute float tip; varying float tip_, tone_; uniform float wind, square; uniform vec4 hole; uniform vec3 holes[3];\n${s.vertexShader}`.replace('#include <begin_vertex>', `vec3 at_ = instanceMatrix[3].xyz; float keep = 1.; tip_ = tip; tone_ = fract(sin(dot(at_.xz, vec2(12.9, 78.2))) * 4375.5);
        if (hole.z > 0.) { vec2 e = abs(at_.xz - hole.xy) / hole.zw; float r = square > .5 ? max(e.x, e.y) : length(e); keep = smoothstep(1., 1.12, r); } for (int i = 0; i < 3; i++) if (holes[i].z > 0.) keep *= smoothstep(1., 1.3, length((at_.xz - holes[i].xy) * vec2(1., 1.2)) / holes[i].z);
        vec3 transformed = position * keep; transformed.x += (sin(wind * 1.8 + at_.x * 1.3 + at_.z) + sin(wind * 3.1 + at_.x * 3.)) * .07 * tip * tip;`);
      s.fragmentShader = `varying float tip_, tone_; uniform vec3 lo, hi;\n${s.fragmentShader}`.replace('#include <color_fragment>', 'diffuseColor.rgb = mix(lo * .72, mix(hi, hi * vec3(.86, 1.02, .8), tone_), smoothstep(-.1, 1., tip_)) * (.88 + .24 * tone_);').replace('#include <normal_fragment_begin>', 'vec3 normal = normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz); vec3 nonPerturbedNormal = normal;'); };
    const n = 9000, f = new THREE.InstancedMesh(q, m, n), o = new THREE.Object3D(); for (let i = 0; i < n; i++) { const z = lerp(3.6, -5.2, R(i, 1) ** .9), x = (R(i) - .5) * 28; o.position.set(x, 0, z); o.rotation.y = R(i, 2) * 6.28; const h = (.085 + R(i, 3) * .085) * (sin(x * 1.7) * sin(z * 2.1 + x) * .35 + 1); o.scale.set(h * 1.1, h, h * 1.1); o.updateMatrix(); f.setMatrixAt(i, o.matrix); } f.frustumCulled = false; f.receiveShadow = true; g.add(f);
  }
  if (name === 'autumn') g.traverse(o => { if (o.isMesh && o.geometry.type === 'CircleGeometry' && o.material.map) o.material.color.set(0xcfc4b8); });
  // leaves on the big tree
  for (const l of M.leaves) grow(l, l.material.color.getHex(), { long: .17, dense: 17, base: l.scale.clone(), layers: 8, droop: .9, dark: .5 });
  const far = (n, z0, z1, f) => { for (let i = 0; i < n; i++) { const x = (i - n / 2 + R(i, 7) * .8) * (24 / n), z = lerp(z0, z1, R(i, 8)); f(x, z, i, .8 + R(i, 9) * .5); } };
  if (name === 'meadow' || name === 'sunset') far(9, -4.6, -3.6, (x, z, i, s) => { const c = [0x3f9f3c, 0x57b74b, 0x4aa845][i % 3]; for (const [a, b, r] of [[0, .22, .3], [.26, .16, .22], [-.26, .16, .22]]) { const q = egg(own(c), things, x + a * s, b * s, z, r * s, r * s * .9, r * s); grow(q, c, { long: .08, dense: 26, base: q.scale.clone(), layers: 6, droop: .6, dark: .5 }); } for (let k = 0; k < 5; k++) egg(own([0xff6fa3, 0xffffff, 0xffd23f][i % 3]), things, x + (R(i, k) - .5) * .7 * s, (.25 + R(i, k + 9) * .22) * s, z + .27 * s, .045, .045, .03); });
  if (name === 'autumn') { far(11, -4.4, -2.4, (x, z, i, s) => { if (i % 2) { const c = 0xf08a2c; for (let k = 0; k < 7; k++) { const a = k / 7 * PI * 2; egg(own(k % 2 ? c : 0xe27a20, { roughness: .5 }), things, x + cos(a) * .13 * s, .19 * s, z + sin(a) * .13 * s, .15 * s, .19 * s, .15 * s); } const t = mesh(new THREE.CylinderGeometry(.025 * s, .04 * s, .16 * s, 8), own(0x5f8a3a), things, x, .43 * s, z); t.rotation.z = .3; } else { mesh(new THREE.CylinderGeometry(.05 * s, .07 * s, .28 * s, 14), own(0xfff1dc), things, x, .14 * s, z); const t = mesh(new THREE.SphereGeometry(.2 * s, 24, 14, 0, PI * 2, 0, PI / 2), own(0xe8433a, { roughness: .45 }), things, x, .24 * s, z); for (let k = 0; k < 6; k++) { const a = k * 1.05; egg(own(0xffffff), t, cos(a) * .13 * s, .14 * s, sin(a) * .13 * s, .026 * s, .015 * s, .026 * s); } } });
    const lm = new THREE.MeshLambertMaterial({ color: 0xffffff, side: THREE.DoubleSide }), s = new THREE.Shape(); s.moveTo(0, -.06); s.quadraticCurveTo(.06, 0, 0, .08); s.quadraticCurveTo(-.06, 0, 0, -.06); const f = new THREE.InstancedMesh(new THREE.ShapeGeometry(s), lm, 420), o = new THREE.Object3D(); for (let i = 0; i < 420; i++) { o.position.set((R(i, 20) - .5) * 20, .05 + R(i, 21) * .07, lerp(3, -4, R(i, 22))); o.rotation.set(-PI / 2 + (R(i, 23) - .5) * .8, 0, R(i, 24) * 6); o.scale.setScalar(.8 + R(i, 25)); o.updateMatrix(); f.setMatrixAt(i, o.matrix); f.setColorAt(i, new THREE.Color([0xe5602a, 0xf7ad3a, 0xd9432b, 0xf08a2c][i % 4])); } f.receiveShadow = true; g.add(f); }
  { const list = []; g.traverse(m => { if (m.isMesh && !m.isInstancedMesh && m.geometry.type === 'SphereGeometry' && M.look.far.includes(m.material.color?.getHex()) && !m.castShadow) list.push(m); }); for (const m of list) grow(m, m.material.color.getHex(), { long: .22, dense: 8, base: m.scale.clone(), layers: 6, droop: .8, dark: .55 }); }
  if (name === 'snow') far(16, -5, -2.2, (x, z, i, s) => { const q = egg(own(i % 3 ? 0xffffff : 0xe2effb), things, x, -.02, z, .75 * s, .2 * s, .4 * s); q.castShadow = false; });
  if (name === 'candy') far(12, -4.8, -2.9, (x, z, i, s) => { if (i % 3 === 0) { mesh(new THREE.CylinderGeometry(.035, .035, 1.5 * s, 10), own(0xffffff), things, x, .75 * s, z); const d = mesh(new THREE.CylinderGeometry(.42 * s, .42 * s, .12, 40), new THREE.MeshStandardMaterial({ roughness: .2, map: paint(256, 256, q => { const c = [['#ff5fa2', '#fff'], ['#6fc3ff', '#fff'], ['#ffb52e', '#fff4c2']][(i / 3 | 0) % 3]; q.fillStyle = c[1]; q.fillRect(0, 0, 256, 256); q.strokeStyle = c[0]; q.lineWidth = 17; q.beginPath(); for (let a = 0; a < 26; a += .1) q.lineTo(128 + cos(a) * a * 5, 128 + sin(a) * a * 5); q.stroke(); }) }), things, x, 1.7 * s, z); d.rotation.x = PI / 2; } else if (i % 3 === 1) { const c = new THREE.CatmullRomCurve3([[0, 0, 0], [0, .7, 0], [0, 1.1, 0], [.14, 1.32, 0], [.34, 1.28, 0], [.4, 1.08, 0]].map(a => new THREE.Vector3(...a).multiplyScalar(s))); const m = mesh(new THREE.TubeGeometry(c, 40, .07 * s, 12), new THREE.MeshStandardMaterial({ roughness: .25, map: paint(64, 64, q => { q.fillStyle = '#fff'; q.fillRect(0, 0, 64, 64); q.fillStyle = '#ff3d5e'; q.beginPath(); q.moveTo(0, 0); q.lineTo(32, 0); q.lineTo(64, 64); q.lineTo(32, 64); q.fill(); }, [9, 1]) }), things, x, 0, z); m.rotation.y = R(i) * .8 - .4; } else { const c = [0xff7fb4, 0x8f7bff, 0x5fd0c0, 0xffc83d][i % 4], d = mesh(new THREE.SphereGeometry(.3 * s, 28, 16, 0, PI * 2, 0, PI / 2), own(c, { roughness: .35 }), things, x, 0, z); d.scale.y = 1.35; } });
  return { things, clear: where => { const H = P.holes.value; P.square.value = where === 'picnic' ? 1 : 0; if (where === 'picnic') P.hole.value.set(0, .54, 1.86, 1.08); else if (where === 'pond') P.hole.value.set(0, .1, 2.4, 1.62); else P.hole.value.set(0, 0, 0, 0); H.forEach((h, i) => { const q = where === 'burrows' ? M.HOLES[i] : null; h.set(q ? q[0] * 1.5 : 0, q ? q[1] * 1.5 : 0, q ? q[2] * 1.5 * 1.18 : 0); }); } };
}

// a glowing sun instead of a flat disc
export function sunny(g, color) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ fog: false, transparent: true, depthWrite: false, map: paint(256, 256, q => { const c = new THREE.Color(color), rgb = [c.r, c.g, c.b].map(v => Math.round(255 * v ** .45)).join(','), k = q.createRadialGradient(128, 128, 6, 128, 128, 126); k.addColorStop(0, 'rgba(255,255,255,1)'); k.addColorStop(.17, `rgba(${rgb},1)`); k.addColorStop(.24, `rgba(${rgb},.5)`); k.addColorStop(1, `rgba(${rgb},0)`); q.fillStyle = k; q.fillRect(0, 0, 256, 256); }) })); s.position.set(-9, 17, -37); s.scale.setScalar(19); g.add(s); return s; }
