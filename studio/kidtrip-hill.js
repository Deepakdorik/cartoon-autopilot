// Rainbow Hill: a green slope with a sandy trail, grass, flowers and trees. Down in the valley lies a big mossy rock,
// and the rock has an eye. Built only for the stories that go there.
import * as THREE from 'three';
import { mat, mesh, paint, clamp } from './people.js';
import { finish } from './pbr.js';
import { R, Row, tree, hills, grass, merge } from './garage.js';

const { sin, cos, PI, abs } = Math, soft = q => q * q * (3 - 2 * q);
export const LOW = -4.6; // the floor of the valley
export const trail = z => .5 * sin(z * .28) * clamp((z - 1) / 4) * clamp((23 - z) / 4);
export const height = (x, z) => LOW * soft(clamp((z - 1.2) / 21)) + .35 * sin(x * .4 + 1) * cos(z * .23) * clamp((abs(x) - 2.5) / 5) * clamp((40 - z) / 10);

export function makeHill(parent) {
  const g = new THREE.Group(); parent.add(g); const gr = grass(), soil = new THREE.MeshStandardMaterial({ roughness: 1 }); for (const k of ['map', 'normalMap', 'roughnessMap']) { soil[k] = gr[k]; gr[k].repeat.set(26, 26); }
  const lay = (w, l, nx, nz, m, x0, z0, up, bend = () => 0, wide = () => 1) => { const q = new THREE.PlaneGeometry(w, l, nx, nz); q.rotateX(-PI / 2); q.translate(x0, 0, z0); const p = q.attributes.position; for (let i = 0; i < p.count; i++) { const z = p.getZ(i), x = p.getX(i) * wide(z) + bend(z); p.setXYZ(i, x, height(x, z) + up, z); } q.computeVertexNormals(); const o = mesh(q, m, g); o.castShadow = false; return o; };
  lay(110, 110, 150, 190, soil, 0, -5, 0); const sand = grass(); for (const k of ['normalMap', 'roughnessMap']) sand[k].repeat.set(1, 16); lay(1.15, 22, 6, 130, new THREE.MeshStandardMaterial({ color: 0xcfa265, roughness: 1, normalMap: sand.normalMap }), 0, 12, .018, trail, z => Math.sqrt(clamp((z - 1) / 1.6)) * (1 + .07 * sin(z * 2.3) + .05 * sin(z * 5.1)));
  const far = mesh(new THREE.CircleGeometry(185, 48), new THREE.MeshStandardMaterial({ color: 0x6f9f4f, roughness: 1 }), g, 0, LOW - .12, 0); far.rotation.x = -PI / 2; far.castShadow = false; { const q = new THREE.Group(); q.position.y = -3; g.add(q); hills(q, 0x679a58); }
  const wood = new Row(g, tree(), Array.from({ length: 46 }, (_, i) => { const k = i % 2 ? 1 : -1, x = k * (6.5 + R(i, 4) * 26), z = -26 + i * 1.5 + R(i, 5) * 3; return [x, z, .55 + R(i, 6) * .5, R(i, 7) * 6, height(x, z) - .05]; })); wood.set(0);
  // grass and flowers along the trail
  const put = (geo, m, n, spot, colors) => { const f = new THREE.InstancedMesh(geo, m, n), o = new THREE.Object3D(); for (let i = 0; i < n; i++) { const [x, y, z, s, turn = 0, tilt = 0] = spot(i); o.position.set(x, y, z); o.rotation.set(tilt, turn, 0); o.scale.setScalar(s); o.updateMatrix(); f.setMatrixAt(i, o.matrix); if (colors) f.setColorAt(i, new THREE.Color(colors[i % colors.length])); } f.frustumCulled = false; f.receiveShadow = true; g.add(f); return f; };
  const blade = merge([0, 1, 2, 3, 4].map(i => { const q = new THREE.ConeGeometry(.013, 1, 3); q.translate(0, .5, 0); q.rotateX(.18 + (i % 3) * .16); q.rotateY(i * 1.257); return [q]; })), side = (i, near, wide) => { const z = -6 + R(i, 1) * 32, k = R(i, 2) > .5 ? 1 : -1, x = (z > 0 ? trail(z) : 0) + k * (near + R(i, 3) ** 2 * wide); return [x, z]; };
  put(blade, new THREE.MeshLambertMaterial({ color: 0xffffff }), 8500, i => { let [x, z] = side(i, z0(i), 9); if (abs(x) < 1.35 && z > -1.45 && z < .8) z = -1.6 - R(i, 9) * 4; return [x, height(x, z) - .01, z, .1 + R(i, 4) * .11, R(i, 5) * 6]; }, [0x5fae3c, 0x79c24b, 0x4f9d38, 0x8ccf58]);
  function z0(i) { return .56 + R(i, 8) * .1; }
  const petals = merge([...Array.from({ length: 5 }, (_, i) => { const q = new THREE.SphereGeometry(.032, 8, 6); q.scale(1, .4, 1); q.translate(cos(i * 1.257) * .036, 0, sin(i * 1.257) * .036); return [q]; })]), flower = i => { let [x, z] = side(i + 5000, .75, 7); if (abs(x) < 1.5 && z > -1.5 && z < .9) z = -2 - R(i, 9) * 3; const s = .9 + R(i, 6) * .9; return [x, height(x, z) + .13 * s, z, s, R(i, 5) * 6, .35]; };
  put(petals, new THREE.MeshLambertMaterial({ color: 0xffffff }), 420, flower, [0xff6fa3, 0xffffff, 0xffd23f, 0x9d7bff, 0xff8f4a]); put(new THREE.SphereGeometry(.02, 8, 6).translate(0, .012, 0), new THREE.MeshLambertMaterial({ color: 0xffc22e }), 420, flower);
  // the picnic
  const rug = mesh(new THREE.PlaneGeometry(1.75, 1.25), new THREE.MeshStandardMaterial({ roughness: .95, map: paint(512, 384, (q, w, h) => { q.fillStyle = '#fff6ea'; q.fillRect(0, 0, w, h); q.fillStyle = 'rgba(226,58,58,.55)'; for (let i = 0; i < 8; i += 2) q.fillRect(i * w / 8, 0, w / 8, h); for (let i = 0; i < 6; i += 2) q.fillRect(0, i * h / 6, w, h / 6); }) }), g, 0, .03, -.32); rug.rotation.x = -PI / 2; rug.castShadow = false; mesh(new THREE.CylinderGeometry(.27, .2, .035, 40), new THREE.MeshPhysicalMaterial({ color: 0x5cc4ff, roughness: .25, clearcoat: 1 }), g, 0, .05, -.32);
  // the rock
  const rock = new THREE.Group(); rock.position.set(0, LOW, 26.3); g.add(rock); const moss = finish('leather', { color: 0x56803a, roughness: 1.7 }, { painted: false, bump: .9 }), skin = finish('leather', { color: 0x7a9c4e, roughness: 1.6 }, { painted: false, bump: .7 });
  const stone = (m, x, y, z, a, b, c, k) => { const q = new THREE.IcosahedronGeometry(1, 24), p = q.attributes.position; for (let i = 0; i < p.count; i++) { const X = p.getX(i), Y = p.getY(i), Z = p.getZ(i), s = 1 + k * (sin(X * 5.1 + Z * 3) * cos(Y * 4.3) + .5 * sin(X * 9 + Y * 7) * cos(Z * 8)); p.setXYZ(i, X * s * a, Y * s * b, Z * s * c); } q.computeVertexNormals(); return mesh(q, m, rock, x, y, z); };
  stone(moss, 0, .3, .3, 3.0, 2.35, 2.5, .045); stone(skin, 0, .62, -2.62, 1.16, .92, .96, .02); for (const [x, z] of [[1.75, -1.75], [-1.8, -1.7]]) stone(skin, x, .1, z, .62, .42, .8, .03);
  for (let i = 0; i < 34; i++) { const a = R(i, 40) * 2 * PI, e = .35 + R(i, 41) * 1.1, x = 3.0 * cos(a) * cos(e), y = 2.35 * sin(e) + .3, z = 2.5 * sin(a) * cos(e) + .3, f = mesh(petals, new THREE.MeshLambertMaterial({ color: [0xff6fa3, 0xffffff, 0xffd23f][i % 3] }), rock, x, y, z); f.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(x / 9, (y - .3) / 5.5, (z - .3) / 6.25).normalize()); f.scale.setScalar(2.4); f.castShadow = false; }
  const eye = new THREE.Group(); eye.position.set(-.44, .84, -3.32); rock.add(eye); const ball = (r, m, x, y, z, a = 1, b = 1, c = 1) => { const o = mesh(new THREE.SphereGeometry(r, 36, 26), m, eye, x, y, z); o.scale.set(a, b, c); o.castShadow = false; return o; };
  ball(.36, mat(0xfffbe6, { roughness: .16 }), 0, 0, 0); const look = new THREE.Group(); eye.add(look); const add = o => { look.add(o); return o; }; add(ball(.21, new THREE.MeshStandardMaterial({ color: 0xffa31a, roughness: .2, emissive: 0xc45a00, emissiveIntensity: .35 }), 0, 0, -.31, 1, 1, .4)); add(ball(.115, mat(0x0b0a0c, { roughness: .08 }), 0, 0, -.375, 1, 1.1, .34)); add(ball(.036, new THREE.MeshBasicMaterial({ color: 0xffffff }), .06, .08, -.405, 1, 1, .5));
  const lids = [1, -1].map(k => { const q = new THREE.SphereGeometry(.4, 36, 16, 0, 2 * PI, 0, PI / 2); if (k < 0) q.rotateX(PI); const m = skin.clone(); m.side = THREE.DoubleSide; const o = mesh(q, m, eye); o.castShadow = false; return o; });
  return { g, rug, eye: (t, open) => { const blink = open > .95 && (t * .43) % 1 < .045 ? .1 : 1, a = 1.2 * open * blink; lids[0].rotation.x = a; lids[1].rotation.x = -a; look.rotation.set(.1 * sin(t * .9), .34 * sin(t * 1.7), 0); look.visible = open > .03; } };
}
