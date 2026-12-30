// Real-looking surfaces, all painted by code: every material gets a colour, bumps (a normal map) and its own places that are
// rough or polished. They tile without a seam. Also the mirror: a polished floor that truly reflects what stands on it.
import * as THREE from 'three';

const { sin, cos, PI, abs, max, min, floor, sqrt, imul } = Math;
const lerp = (a, b, k) => a + (b - a) * k, clamp = (v, a = 0, b = 1) => min(b, max(a, v)), step = (a, b, v) => { const k = clamp((v - a) / (b - a)); return k * k * (3 - 2 * k); };
const hash = (x, y, s) => { let h = imul(x, 374761393) + imul(y, 668265263) + imul(s + 7, 1274126177); h = imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export const noise = (u, v, nx, ny = nx, s = 0) => { const x = u * nx, y = v * ny, i = floor(x), j = floor(y), f = x - i, g = y - j, a = f * f * (3 - 2 * f), b = g * g * (3 - 2 * g), wx = q => ((q % nx) + nx) % nx, wy = q => ((q % ny) + ny) % ny; return lerp(lerp(hash(wx(i), wy(j), s), hash(wx(i + 1), wy(j), s), a), lerp(hash(wx(i), wy(j + 1), s), hash(wx(i + 1), wy(j + 1), s), a), b); };
export const fbm = (u, v, nx, ny = nx, o = 4, s = 0) => { let r = 0, k = .5, all = 0; for (let i = 0; i < o; i++) { r += k * noise(u, v, nx << i, ny << i, s + i); all += k; k *= .5; } return r / all; };
const mix3 = (a, b, k) => a.map((v, i) => lerp(v, b[i], k));

// f(u, v) gives { h: height, c: [r, g, b], r: roughness }
export function surface(size, f, { bumps = 1, repeat = [1, 1] } = {}) {
  const n = size * size, H = new Float32Array(n), C = new Uint8Array(n * 4), N = new Uint8Array(n * 4), Q = new Uint8Array(n * 4);
  for (let y = 0, i = 0; y < size; y++) for (let x = 0; x < size; x++, i++) { const o = f((x + .5) / size, (y + .5) / size); H[i] = o.h; const c = o.c || [1, 1, 1]; for (let k = 0; k < 3; k++) C[i * 4 + k] = clamp(c[k]) * 255; C[i * 4 + 3] = N[i * 4 + 3] = Q[i * 4 + 3] = 255; Q[i * 4 + 1] = clamp(o.r ?? .5) * 255; Q[i * 4] = 255; Q[i * 4 + 2] = 255; }
  const at = (x, y) => H[((y + size) % size) * size + (x + size) % size], k = bumps * size / 64;
  for (let y = 0, i = 0; y < size; y++) for (let x = 0; x < size; x++, i++) { const a = (at(x - 1, y) - at(x + 1, y)) * k, b = (at(x, y - 1) - at(x, y + 1)) * k, l = sqrt(a * a + b * b + 1); N[i * 4] = (a / l * .5 + .5) * 255; N[i * 4 + 1] = (b / l * .5 + .5) * 255; N[i * 4 + 2] = (1 / l * .5 + .5) * 255; }
  const tex = (d, srgb) => { const t = new THREE.DataTexture(d, size, size); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };
  return { map: tex(C, true), normalMap: tex(N), roughnessMap: tex(Q) };
}

export const SURFACES = {
  // dark varnished walnut boards; the grain runs along u
  walnut: () => surface(1024, (u, v) => { const boards = 4, b = floor(v * boards), e = v * boards - b, shift = hash(b, 3, 9), uu = (u + shift) % 1, wave = fbm(uu, v, 3, 8, 3, b * 5) - .5, ring = .5 + .5 * sin((e * 5 + wave * 3.2 + shift * 6) * PI * 2), fine = fbm(uu, v, 8, 256, 2, 40), pore = step(.72, .9, noise(uu, v, 60, 512, 77)), gap = step(0, .012, min(e, 1 - e)), k = clamp(ring * .45 + fine * .55); return { h: gap * .5 + fine * .05 - pore * .06, c: mix3(mix3([.13, .062, .035], [.36, .185, .1], k), [.03, .015, .01], max(1 - gap, pore * .5)), r: .16 + fine * .16 + pore * .2 + (1 - gap) * .5 + step(.55, .8, fbm(u, v, 5, 5, 3, 91)) * .13 }; }, { bumps: .55, repeat: [2.2, 2] }),
  brick: () => surface(1024, (u, v) => { const rows = 10, cols = 4, r = floor(v * rows), x = u * cols + (r % 2) * .5, c = floor(x), fx = x - c, fy = v * rows - r, edge = min(min(fx, 1 - fx) * 2.5, min(fy, 1 - fy)), rough = fbm(u, v, 24, 24, 4, 3), k = step(.03, .11, edge + (rough - .5) * .08), tone = hash(((c % cols) + cols) % cols, r, 5), chip = step(.62, .8, fbm(u, v, 12, 12, 3, 21)); return { h: k * (.8 + tone * .12 - chip * .2) + rough * .16, c: mix3([.32, .29, .27], mix3(mix3([.40, .17, .12], [.58, .28, .19], tone), [.3, .14, .11], rough * .8), k), r: .78 + rough * .2 }; }, { bumps: 1.5, repeat: [2.6, 1.6] }),
  metal: () => surface(512, (u, v) => { const line = noise(u, v, 4, 256, 3), dent = fbm(u, v, 6, 6, 4, 8), scratch = step(.93, .99, noise(u, v, 256, 6, 14)); return { h: line * .05 + dent * .06 - scratch * .12, c: mix3([.82, .82, .82], [1, 1, 1], dent), r: .3 + line * .28 + dent * .3 + scratch * .3 }; }, { bumps: .5, repeat: [2, 2] }),
  cloth: () => surface(256, (u, v) => { const n = 32, x = u * n, y = v * n, over = (floor(x) + floor(y)) % 2, a = abs(sin(x * PI)), b = abs(sin(y * PI)); return { h: over ? a * (.6 + .4 * b) : b * (.6 + .4 * a), c: [1, 1, 1], r: .85 }; }, { bumps: .45, repeat: [5, 5] }),
  skin: () => surface(256, (u, v) => { const p = fbm(u, v, 40, 40, 3, 4); return { h: p * .3, c: [1, 1, 1], r: .8 + p * .4 }; }, { bumps: .28, repeat: [3, 2] }),
  hair: () => surface(256, (u, v) => { const p = noise(u, v, 90, 5, 6) * .6 + noise(u, v, 180, 9, 9) * .4; return { h: p * .5, c: mix3([.72, .72, .72], [1, 1, 1], p), r: .6 + p * .6 }; }, { bumps: .5, repeat: [2, 1] }),
  leather: () => surface(512, (u, v) => { const a = fbm(u, v, 34, 34, 3, 2), b = abs(noise(u, v, 46, 46, 8) - .5) * 2; return { h: step(.05, .4, b) * .4 + a * .15, c: mix3([.62, .62, .62], [1, 1, 1], step(.05, .4, b) * .6 + a * .4), r: .42 + a * .3 }; }, { bumps: .6, repeat: [2, 2] }),
  // the round plate inside the bulb: fine turned rings
  plate: () => surface(1024, (u, v) => { const x = u - .5, y = v - .5, r = sqrt(x * x + y * y) * 2, a = Math.atan2(y, x), ring = abs(sin(r * 58)), mark = (abs(r - .5) < .006 || abs(r - .8) < .008 || abs(r - .96) < .01) ? 1 : 0, tick = r > .82 && r < .9 && abs(((a / PI * 36) % 1 + 1) % 1 - .5) < .07 ? 1 : 0, dust = fbm(u, v, 9, 9, 4, 6); return { h: ring * .022 - (mark + tick) * .3, c: mix3([.075, .085, .11], [.15, .17, .21], dust * .8 + (mark || tick ? .9 : 0)), r: .1 + ring * .06 + dust * .16 + (mark || tick ? .3 : 0) }; }, { bumps: .5 }),
};

const kept = {}, worn = name => kept[name] ||= SURFACES[name]();
export const finish = (name, more = {}, { bump = 1, painted = true } = {}) => { const s = worn(name), m = new THREE.MeshPhysicalMaterial({ normalMap: s.normalMap, roughnessMap: s.roughnessMap, roughness: 1, ...(painted ? { map: s.map } : {}), ...more }); m.normalScale.setScalar(bump); return m; };
export const METAL = { brass: 0xd9a441, copper: 0xd9733f, steel: 0xb9c0c8, nickel: 0xa9a59b, iron: 0x4a4d54, gold: 0xf2c14e };
export const metal = (kind, more = {}) => finish('metal', { color: METAL[kind], metalness: 1, roughness: .62, ...more }, { bump: .6 });

// the people get woven cloth, skin with pores, strands of hair and wet eyes, without changing who they are
export function dress(person) {
  const made = new Map(), better = m => {
    if (!m.isMeshStandardMaterial || m.transparent) return m; if (made.has(m)) return made.get(m); let n = m; const base = { color: m.color, map: m.map };
    if (m === person.eyeWhite) { m.roughness = .06; m.envMapIntensity = 1.6; } else if (m.roughness <= .2) n = new THREE.MeshPhysicalMaterial({ ...base, roughness: .12, clearcoat: 1, clearcoatRoughness: .03 });
    else if (abs(m.roughness - .85) < .01 || m.map) n = finish('cloth', { ...base, roughness: .95, sheen: .7, sheenRoughness: .55, sheenColor: m.color.clone().lerp(new THREE.Color(0xffffff), .45) }, { bump: .9, painted: false });
    else if (abs(m.roughness - .58) < .01) n = finish('skin', { ...base, roughness: .54, sheen: .5, sheenRoughness: .4, sheenColor: new THREE.Color(0xff9a78) }, { bump: .5, painted: false });
    else if (abs(m.roughness - .5) < .01 && m.metalness === 0) n = finish('hair', { ...base, roughness: .6 }, { bump: .8, painted: false });
    if (n.map && n !== m && base.map) n.map = base.map; made.set(m, n); return n;
  };
  person.root.traverse(o => { if (o.isMesh && !Array.isArray(o.material)) o.material = better(o.material); });
}

// light from all around for the reflections in metal and glass: a dark room, a cool window and warm lamps
export function around(renderer, { warm = 1, cool = 1 } = {}) {
  const s = new THREE.Scene(), add = (g, c, k, p, r) => { const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(...p); if (r) m.lookAt(0, 0, 0); s.add(m); return m; };
  add(new THREE.SphereGeometry(20, 24, 16), 0x141a30, 1, [0, 0, 0]); add(new THREE.PlaneGeometry(9, 9), 0x8fb6ff, 5 * cool, [-13, 8, -4], true); add(new THREE.PlaneGeometry(5, 10), 0xffc37a, 6 * warm, [13, 6, 6], true); add(new THREE.PlaneGeometry(10, 4), 0xffe6c4, 3.5 * warm, [0, 15, 7], true); add(new THREE.PlaneGeometry(30, 30), 0x2a1a12, 1, [0, -10, 0], true);
  const p = new THREE.PMREMGenerator(renderer), t = p.fromScene(s, .03).texture; p.dispose(); return t;
}

// A true mirror for flat floors: the scene is drawn once more from below the floor, and the floor shows it, softer where it is rough
export class Mirror {
  constructor(renderer, W, H) {
    this.r = renderer; this.to = new THREE.WebGLRenderTarget(W / 2, H / 2, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, samples: 4 });
    this.cam = new THREE.PerspectiveCamera(); this.cam.matrixAutoUpdate = this.cam.matrixWorldAutoUpdate = false; this.uniforms = { seen: { value: this.to.texture }, seenAt: { value: new THREE.Matrix4() } }; this.floors = [];
  }
  // base: how much it reflects seen from above; soft: how much rough places blur it; bend: how far bumps move it
  on(floor, { base = .12, soft = 7, bend = .05, power = 1 } = {}) {
    const m = floor.material; m.envMapIntensity = .12; this.floors.push(floor);
    m.onBeforeCompile = s => { Object.assign(s.uniforms, this.uniforms, { look: { value: new THREE.Vector4(base, soft, bend, power) } });
      s.vertexShader = 'uniform mat4 seenAt; varying vec4 vSeen;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvSeen = seenAt * modelMatrix * vec4(transformed, 1.);');
      s.fragmentShader = 'uniform sampler2D seen; uniform vec4 look; varying vec4 vSeen;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      { vec2 p = vSeen.xy / vSeen.w + (normal - nonPerturbedNormal).xy * look.z; float level = roughnessFactor * look.y, wide = exp2(level) * .0011; vec3 sum = vec3(0.);
        for (int i = 0; i < 10; i++) { float a = float(i) * 2.39996, r = sqrt((float(i) + .5) / 10.) * wide; sum += min(textureLod(seen, p + vec2(cos(a), sin(a) * .5625) * r, max(0., level - 1.2)).rgb, vec3(14.)); }
        totalEmissiveRadiance += sum / 10. * (look.x + (1. - look.x) * pow(1. - clamp(dot(normalize(vViewPosition), normal), 0., 1.), 5.)) * look.w; }`); };
    m.needsUpdate = true;
  }
  draw(scene, cam, y) {
    // the camera's mirror image below the floor; turned once more left to right, so that it stays a proper camera
    const m = this.cam, flip = new THREE.Matrix4().set(1, 0, 0, 0, 0, -1, 0, 2 * y, 0, 0, 1, 0, 0, 0, 0, 1); m.near = cam.near; m.far = cam.far; m.matrixWorld.copy(flip).multiply(cam.matrixWorld).multiply(new THREE.Matrix4().makeScale(-1, 1, 1)); m.matrixWorldInverse.copy(m.matrixWorld).invert();
    const P = m.projectionMatrix.copy(cam.projectionMatrix); P.elements[8] *= -1; this.uniforms.seenAt.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(P).multiply(m.matrixWorldInverse);
    // nothing below the floor may show up in it
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -y - .002).applyMatrix4(m.matrixWorldInverse), c = new THREE.Vector4(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant), e = P.elements, q = new THREE.Vector4((Math.sign(c.x) + e[8]) / e[0], (Math.sign(c.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); c.multiplyScalar(2 / c.dot(q)); e[2] = c.x; e[6] = c.y; e[10] = c.z + 1; e[14] = c.w; m.projectionMatrixInverse.copy(P).invert();
    const seen = this.floors.map(o => o.visible), r = this.r; this.floors.forEach(o => { o.visible = false; }); r.setRenderTarget(this.to); r.clear(); r.render(scene, m); this.floors.forEach((o, i) => { o.visible = seen[i]; }); r.setRenderTarget(null);
  }
}
