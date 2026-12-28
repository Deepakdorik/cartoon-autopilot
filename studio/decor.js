// What makes the rooms of Dhamaka Heights look lived in: warm lights, plants, flowers over the doors, books and jars.
// Small things only, all behind the people, so that the picture stays calm and nothing stands in anybody's way.
import * as THREE from 'three';
import { mat, mesh } from './people.js';

const { sin, cos, PI, floor } = Math, glow = (color, power) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: power, roughness: .6 });
const still = m => { m.castShadow = false; return m; };
const box = (w, h, d, m, p, x, y, z) => still(mesh(new THREE.BoxGeometry(w, h, d), m, p, x, y, z)), tube = (a, b, h, m, p, x, y, z) => still(mesh(new THREE.CylinderGeometry(a, b, h, 20), m, p, x, y, z)), ball = (r, m, p, x, y, z) => still(mesh(new THREE.SphereGeometry(r, 12, 9), m, p, x, y, z));
const many = (geometry, material, p, places) => { const o = new THREE.InstancedMesh(geometry, material, places.length), d = new THREE.Object3D(); places.forEach(([x, y, z, s = [1, 1, 1], r = [0, 0, 0]], i) => { d.position.set(x, y, z); d.scale.set(...s); d.rotation.set(...r); d.updateMatrix(); o.setMatrixAt(i, d.matrix); }); o.frustumCulled = false; p.add(o); return o; };

function lights(p, x0, x1, y, z, colors = [0xffc65a, 0xffe2a0]) { // a string of small warm bulbs in soft bows
  const n = Math.round((x1 - x0) / .17), at = i => { const u = i / n, bow = u * Math.max(1, Math.round((x1 - x0) / 1.1)) % 1; return [x0 + (x1 - x0) * u, y - .13 * sin(PI * bow), z]; }, all = Array.from({ length: n + 1 }, (_, i) => at(i));
  still(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(all.map(q => new THREE.Vector3(...q))), n * 2, .006, 5), mat(0x3a4a3c), p)); colors.forEach((c, k) => many(new THREE.SphereGeometry(.026, 10, 8), glow(c, 2.6), p, all.filter((_, i) => i % colors.length === k).map(([a, b, c2]) => [a, b - .025, c2 + .02])));
}
function flowers(p, x, y, z, wide) { // marigolds and mango leaves over a door
  const n = 13, spots = Array.from({ length: n }, (_, i) => [x + (i / (n - 1) - .5) * wide, y - .07 * sin(PI * ((i / (n - 1) * 2) % 1)), z]), g = new THREE.IcosahedronGeometry(.045, 1);
  many(g, mat(0xff9a1f, { roughness: .9 }), p, spots.filter((_, i) => i % 2)); many(g, mat(0xffcf33, { roughness: .9 }), p, spots.filter((_, i) => i % 2 === 0)); many(new THREE.ConeGeometry(.032, .15, 6), mat(0x3f9a4c, { roughness: .8 }), p, spots.filter((_, i) => i % 2).map(([a, b, c]) => [a, b - .11, c, [1, 1, .4], [PI, 0, 0]]));
}
function plant(p, x, z, size, pot = 0xe07a4b, y = 0) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.scale.setScalar(size); p.add(g); tube(.17, .12, .28, mat(pot, { roughness: .7 }), g, 0, .14, 0); tube(.185, .185, .05, mat(pot, { roughness: .7 }), g, 0, .28, 0);
  const leaf = new THREE.SphereGeometry(.1, 10, 8), row = k => Array.from({ length: 9 }, (_, i) => { const a = (i * 2 + k) * 2.4, h = (i * 2 + k) / 18; return [cos(a) * (.1 + h * .14), .42 + h * .52, sin(a) * (.1 + h * .1), [.55, 1.75, .28], [sin(a) * .5, -a, -cos(a) * .75]]; }); many(leaf, mat(0x3fa65a, { roughness: .7 }), g, row(0)); many(leaf, mat(0x2c8550, { roughness: .7 }), g, row(1));
}
function books(p, x, y, z, n, along = 'x') { const c = [0xd9534f, 0xf2b632, 0x4a86c9, 0x5cae6a, 0x8a63c9, 0xf1ead8]; for (let i = 0; i < n; i++) { const h = .2 + (i * 7 % 5) * .018; const b = box(along === 'x' ? .045 : .15, h, along === 'x' ? .15 : .045, mat(c[i % 6], { roughness: .8 }), p, x + (along === 'x' ? i * .052 : 0), y + h / 2, z + (along === 'x' ? 0 : i * .052)); if (i === n - 1) b.rotation[along === 'x' ? 'z' : 'x'] = .18; } }

export function decorate(places, stage) {
  { const g = places.hall, cream = mat(0xf3e7d0, { roughness: .9 }), line = mat(0xe2d0b0, { roughness: .9 }), wood = mat(0x8a5531, { roughness: .6 }); // the hall
    for (const [x, w] of [[-1.34, 3.46], [2.38, 1.73]]) { box(w, .86, .03, cream, g, x, .5, -1.99); box(w, .05, .06, line, g, x, .95, -1.98); for (let i = 0; i < floor(w / .42); i++) box(.3, .58, .015, line, g, x - w / 2 + .23 + i * .42, .5, -1.97); }
    box(.03, .86, 5.4, cream, g, 3.03, .5, .6); box(.06, .05, 5.4, line, g, 3.02, .95, .6); box(6.1, .08, .06, line, g, 0, 2.9, -1.97);
    lights(g, -2.95, 2.95, 2.8, -1.93); flowers(g, .95, 2.32, -1.88, 1.25); plant(g, -2.68, -1.62, 1.12); plant(g, 1.72, -1.72, .72, 0x4a86c9);
    const shade = still(mesh(new THREE.CylinderGeometry(.13, .22, .26, 28, 1, true), new THREE.MeshStandardMaterial({ color: 0xffdca0, emissive: 0xffb84f, emissiveIntensity: 1.5, side: THREE.DoubleSide, roughness: .8 }), g, -.28, 1.5, -1.78)); void shade; tube(.013, .013, 1.4, wood, g, -.28, .72, -1.78); tube(.13, .15, .03, wood, g, -.28, .02, -1.78);
    for (const y of [1.45, 1.95]) { box(.24, .035, 1.15, wood, g, 2.96, y, -.35); books(g, 2.95, y + .02, -.85, 11, 'z'); } plant(g, 2.94, .1, .42, 0xf2b632, 1.97); }
  { const g = stage.kitchen, wood = mat(0x9a6238, { roughness: .6 }); // the kitchen
    lights(g, -2.95, 2.95, 2.86, -1.62); box(1.25, .04, .2, wood, g, -2.2, 1.42, -1.9); [[-2.7, 0xe3553d], [-2.52, 0xf2b632], [-2.34, 0x5cae6a], [-2.16, 0xd98a3a], [-1.98, 0x4a86c9]].forEach(([x, c]) => { tube(.062, .062, .15, new THREE.MeshStandardMaterial({ color: c, roughness: .25 }), g, x, 1.515, -1.89); tube(.066, .066, .03, wood, g, x, 1.605, -1.89); }); plant(g, -1.74, -1.88, .42, 0xf3e7d0, 1.44); plant(g, 2.86, -1.72, .52, 0xe07a4b, .89);
    box(.05, .05, 1.2, wood, g, 3.0, 1.75, -.7); [0xf0f0ee, 0xe07a4b, 0x7fc6e8, 0xf2b632].forEach((c, i) => { const q = tube(.05, .042, .1, mat(c, { roughness: .4 }), g, 2.95, 1.66, -1.15 + i * .28); void q; }); for (const [x, y] of [[-.55, 1.62], [2.72, 1.62]]) { for (let i = 0; i < 6; i++) { const c = still(mesh(new THREE.ConeGeometry(.018, .11, 7), mat(0xd9302c, { roughness: .4 }), g, x + (i % 2 ? .025 : -.025), y - i * .045, -1.93)); c.rotation.z = PI + (i % 2 ? -.45 : .45); } ball(.035, mat(0xb8d94a), g, x, y - .3, -1.93); } }
  { const g = places.corridor; // the corridor
    lights(g, -4.2, 4.2, 2.84, -1.94); flowers(g, 0, 2.34, -1.88, 1.25); plant(g, -3.35, -1.7, 1.15, 0x4a86c9); plant(g, 2.35, -1.72, .95, 0xf2b632); plant(g, -1.45, -1.78, .6, 0xe07a4b);
    box(.95, .62, .04, mat(0x8a5531, { roughness: .7 }), g, 3.2, 1.62, -1.98); box(.85, .52, .02, mat(0xd9b27a, { roughness: 1 }), g, 3.2, 1.62, -1.95); [[-.26, .1, 0xffffff, .1], [.02, .06, 0xffe27a, -.08], [.27, .1, 0x9fd8ff, .06], [-.2, -.13, 0xffb3c8, -.05], [.14, -.14, 0xffffff, .08]].forEach(([x, y, c, r]) => { box(.2, .17, .01, mat(c, { roughness: 1 }), g, 3.2 + x, 1.62 + y, -1.935).rotation.z = r; }); }
}
