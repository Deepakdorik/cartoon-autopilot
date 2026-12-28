// The housing society "Dhamaka Heights": the flat's hall, the corridor outside, the building at night, and the lift.
import * as THREE from 'three';
import { mat, mesh, paint } from './people.js';

const box = (w, h, d, m, p, x, y, z) => mesh(new THREE.BoxGeometry(w, h, d), m, p, x, y, z);
const sign = (text, w, h, bg, fg, font = 'bold 74px "Baloo 2", "Segoe UI Black", sans-serif') => new THREE.MeshStandardMaterial({ roughness: .6, map: paint(1024, Math.round(1024 * h / w), (g, W, H) => { g.fillStyle = bg; g.fillRect(0, 0, W, H); g.strokeStyle = fg; g.lineWidth = 12; g.strokeRect(14, 14, W - 28, H - 28); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; const size = parseInt(font.match(/(\d+)px/)[1]); const rows = text.split('\n'); g.font = font; rows.forEach((r, i) => g.fillText(r, W / 2, H / 2 + (i - (rows.length - 1) / 2) * size * 1.05, W - 60)); }) });
const glow = (color, power = 1) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: power, roughness: .6 });
const tiles = (a, b, n) => paint(256, 256, (g, w, h) => { g.fillStyle = a; g.fillRect(0, 0, w, h); g.fillStyle = b; g.fillRect(0, 0, w / 2, h / 2); g.fillRect(w / 2, h / 2, w / 2, h / 2); g.strokeStyle = 'rgba(0,0,0,.18)'; g.lineWidth = 3; g.strokeRect(0, 0, w / 2, h / 2); g.strokeRect(w / 2, h / 2, w / 2, h / 2); }, n);
const cityNight = () => paint(1024, 768, (g, w, h) => { const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, '#0d1638'); s.addColorStop(1, '#35458a'); g.fillStyle = s; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; for (let i = 0; i < 60; i++) g.fillRect((i * 173) % w, (i * 97) % (h * .4), 3, 3); g.fillStyle = '#fff3cf'; g.beginPath(); g.arc(w * .82, h * .15, 46, 0, 7); g.fill(); for (const [x, y, bw] of [[20, 210, 300], [350, 130, 330], [710, 240, 300]]) { g.fillStyle = '#1b2450'; g.fillRect(x, y, bw, h); for (let r = 0; r < 7; r++) for (let c = 0; c < 4; c++) { g.fillStyle = (r * 3 + c * 5 + x) % 7 === 0 ? '#2b356b' : '#ffd66e'; g.fillRect(x + 24 + c * (bw - 30) / 4, y + 30 + r * 84, bw / 4 - 32, 48); } } });

function door(parent, x, z, face, number) {
  const wood = mat(0x8a4b25, { roughness: .55 }), dark = mat(0x5f3116), brass = mat(0xe6b450, { metalness: .75, roughness: .28 });
  const frame = mat(0x4b2712); for (const k of [-1, 1]) box(.1, 2.22, .16, frame, parent, x + k * .54, 1.11, z); box(1.18, .1, .16, frame, parent, x, 2.22, z);
  const hinge = new THREE.Group(); hinge.position.set(x + .49, 0, z); parent.add(hinge);
  box(.98, 2.16, .07, wood, hinge, -.49, 1.08, 0);
  for (const y of [.55, 1.62]) for (const k of [-1, 1]) { const p = box(.33, .72, .03, dark, hinge, -.49 + k * .21, y, face * .035); p.castShadow = false; }
  const handle = new THREE.Group(); handle.position.set(-.89, 1.02, face * .07); hinge.add(handle); box(.07, .2, .02, brass, handle, 0, 0, -face * .025); const bar = mesh(new THREE.CapsuleGeometry(.02, .13, 6, 12), brass, handle, .07, 0, face * .02); bar.rotation.z = Math.PI / 2;
  const eye = mesh(new THREE.TorusGeometry(.028, .012, 10, 24), brass, hinge, -.49, 1.52, face * .045); mesh(new THREE.CircleGeometry(.024, 18), glow(0xffe9b0, .5), hinge, -.49, 1.52, face * .046).rotation.y = face > 0 ? 0 : Math.PI;
  const bolt = new THREE.Group(); bolt.position.set(-.86, 1.36, face * .06); hinge.add(bolt); if (face > 0 && !number) { const b = mesh(new THREE.CapsuleGeometry(.019, .15, 6, 12), brass, bolt); b.rotation.z = Math.PI / 2; box(.12, .07, .02, brass, bolt, .02, 0, -.015); box(.05, .08, .06, brass, parent, x - .53, 1.36, z + .1); }
  if (number) box(.3, .15, .02, sign(number, .3, .15, '#1c2f6e', '#ffffff', 'bold 330px "Baloo 2", sans-serif'), hinge, -.49, 1.84, face * .05);
  return { hinge, handle, bolt, eye };
}

export function makePlaces(scene) {
  const P = {};

  { // ---------- the hall ----------
    const g = new THREE.Group(); scene.add(g); const wall = mat(0x86bdb2, { roughness: .95 }), low = mat(0xb98a63, { roughness: .95 });
    const floor = box(6.4, .1, 6, new THREE.MeshStandardMaterial({ map: tiles('#c9a98a', '#b58f6e', [5, 5]), roughness: .5 }), g, 0, -.05, .6); floor.castShadow = false;
    box(3.48, 2.95, .12, wall, g, -1.34, 1.47, -2.06); box(1.75, 2.95, .12, wall, g, 2.38, 1.47, -2.06); box(1.3, .7, .12, wall, g, .95, 2.6, -2.06); // back wall, with a gap for the door
    box(3.48, .09, .15, low, g, -1.34, .05, -2.03); box(1.7, .09, .15, low, g, 2.4, .05, -2.03);
    box(.12, 2.95, 1.2, wall, g, -3.1, 1.47, -1.45); box(.12, 2.95, 1.9, wall, g, -3.1, 1.47, 1.85); box(.12, .95, 1.8, wall, g, -3.1, .47, .02); box(.12, .6, 1.8, wall, g, -3.1, 2.65, .02); // left wall, with the window
    box(.12, 2.95, 5.6, wall, g, 3.1, 1.47, .6); box(6.4, .1, 6, mat(0xefe6d6, { emissive: 0xefe0cc, emissiveIntensity: .3 }), g, 0, 2.98, .6);
    const city = new THREE.Mesh(new THREE.PlaneGeometry(5.4, 4.05), new THREE.MeshBasicMaterial({ map: cityNight() })); city.position.set(-4.9, 1.85, .02); city.rotation.y = Math.PI / 2; g.add(city); P.city = city;
    const fr = mat(0xf5f1e8); for (const z of [-.88, .02, .92]) box(.1, 1.4, .05, fr, g, -3.07, 1.65, z); for (const y of [.97, 2.33]) box(.12, .06, 1.86, fr, g, -3.07, y, .02); for (let i = 0; i < 5; i++) { const b = mesh(new THREE.CylinderGeometry(.011, .011, 1.8, 8), mat(0x3b3f4a), g, -3.13, 1.2 + i * .24, .02); b.rotation.x = Math.PI / 2; }
    const cur = mat(0xd4484f, { roughness: .95 }); for (const k of [-1, 1]) for (let i = 0; i < 5; i++) { const c = mesh(new THREE.CapsuleGeometry(.055, 1.55, 6, 12), cur, g, -2.98, 1.52, .02 + k * (1.0 + i * .085)); c.scale.z = .9; } const rod = mesh(new THREE.CylinderGeometry(.02, .02, 3, 10), mat(0xc9973d, { metalness: .6, roughness: .3 }), g, -2.97, 2.45, .02); rod.rotation.x = Math.PI / 2;
    P.door = door(g, .95, -2.0, 1);
    const sofa = new THREE.Group(); sofa.position.set(-1.35, 0, -1.4); g.add(sofa); P.sofa = sofa; const sf = mat(0xc9862b, { roughness: .9 }), sf2 = mat(0xdf9d3c, { roughness: .9 });
    const pad = (w, h, d, m, x, y, z) => { const o = mesh(new THREE.CapsuleGeometry(h / 2, w - h, 8, 18), m, sofa, x, y, z); o.rotation.z = Math.PI / 2; o.scale.z = d / h; return o; };
    box(1.9, .3, .7, sf, sofa, 0, .22, 0); pad(1.0, .22, .72, sf2, -.46, .43, .03); pad(1.0, .22, .72, sf2, .46, .43, .03); box(1.95, .62, .2, sf, sofa, 0, .62, -.32); for (const k of [-1, 1]) { const a = mesh(new THREE.CapsuleGeometry(.12, .5, 8, 16), sf, sofa, k * .98, .5, .02); a.rotation.x = Math.PI / 2; box(.2, .42, .7, sf, sofa, k * .98, .25, .0); }
    for (const [x, c, r] of [[-.6, 0x4fa39a, .3], [.62, 0xf3e7d0, -.25]]) { const q = box(.34, .34, .13, mat(c, { roughness: .95 }), sofa, x, .68, -.12); q.rotation.set(-.3, 0, r); }
    const fridge = new THREE.Group(); fridge.position.set(2.52, 0, -1.62); g.add(fridge); const fw = mat(0xd4303f, { roughness: .3 }); box(.8, 1.75, .06, mat(0xe9eef2), fridge, 0, .9, -.33); for (const k of [-1, 1]) box(.05, 1.75, .68, fw, fridge, k * .39, .9, 0); box(.83, .05, .7, fw, fridge, 0, 1.78, 0); box(.83, .05, .7, fw, fridge, 0, .03, 0); P.fridgeLight = box(.7, .04, .3, glow(0xeaf6ff, 0), fridge, 0, 1.7, -.1);
    const fd = new THREE.Group(); fd.position.set(.41, 0, .36); fridge.add(fd); box(.82, 1.74, .06, fw, fd, -.41, .9, 0); box(.03, .5, .05, mat(0xe8ecef, { metalness: .6, roughness: .3 }), fd, -.75, 1.1, .05); P.fridgeDoor = fd; for (const [x, y, c] of [[-.3, 1.45, 0xffd23f], [-.5, 1.3, 0x4cc27a], [-.25, 1.2, 0x7c6cff]]) box(.09, .09, .02, mat(c), fd, x, y, .04);
    const clock = new THREE.Group(); clock.position.set(.95, 2.62, -1.97); g.add(clock); const cf = mesh(new THREE.CylinderGeometry(.21, .21, .05, 36), mat(0xd23c3c), clock); cf.rotation.x = Math.PI / 2; const dial = new THREE.Mesh(new THREE.CircleGeometry(.18, 36), new THREE.MeshStandardMaterial({ map: paint(256, 256, (q, w) => { q.fillStyle = '#fffdf2'; q.fillRect(0, 0, w, w); q.translate(128, 128); q.fillStyle = '#222'; q.font = 'bold 40px sans-serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; [12, 3, 6, 9].forEach((n, i) => q.fillText(n, Math.sin(i * Math.PI / 2) * 95, -Math.cos(i * Math.PI / 2) * 95)); q.lineCap = 'round'; q.strokeStyle = '#111'; for (const [a, l, b] of [[45, 52, 13], [180, 82, 8]]) { q.lineWidth = b; q.beginPath(); q.moveTo(0, 0); q.lineTo(Math.sin(a * Math.PI / 180) * l, -Math.cos(a * Math.PI / 180) * l); q.stroke(); } }), emissive: 0xffffff, emissiveIntensity: .05 })); dial.position.z = .03; clock.add(dial);
    P.tube = mesh(new THREE.CapsuleGeometry(.03, 1.1, 6, 12), glow(0xffffff, 0), g, -1.1, 2.72, -1.92); P.tube.rotation.z = Math.PI / 2; P.tube.castShadow = false;
    for (const [x, y, w, h, c] of [[-2.35, 1.75, .5, .62, '#7ec4cf'], [-1.65, 1.86, .42, .5, '#f6b26b'], [-.95, 1.75, .5, .62, '#c3a6e0']]) { box(w, h, .04, mat(0x5b3416), g, x, y, -1.97); const ph = new THREE.Mesh(new THREE.PlaneGeometry(w - .08, h - .08), new THREE.MeshStandardMaterial({ map: paint(200, 250, (q, W, H) => { q.fillStyle = c; q.fillRect(0, 0, W, H); for (const [px, r, s] of [[68, 34, '#c98d5c'], [132, 30, '#d9a06c']]) { q.fillStyle = s; q.beginPath(); q.arc(px, 105, r, 0, 7); q.fill(); q.fillStyle = '#2a2020'; q.beginPath(); q.arc(px, 92, r, Math.PI, 0); q.fill(); q.fillStyle = px < 100 ? '#e8593f' : '#3b6fc9'; q.fillRect(px - r, 138, r * 2, 120); } }) })); ph.position.set(x, y, -1.945); g.add(ph); }
    const rack = new THREE.Group(); rack.position.set(-.05, 0, -1.8); g.add(rack); box(.6, .06, .3, mat(0x6d4022), rack, 0, .5, 0); for (const k of [-1, 1]) box(.05, .5, .3, mat(0x6d4022), rack, k * .28, .25, 0); box(.6, .04, .3, mat(0x6d4022), rack, 0, .24, 0); for (const [x, y, c] of [[-.17, .3, 0xf2f2f2], [-.05, .3, 0xf2f2f2], [.12, .3, 0xd23c3c], [-.12, .56, 0x7a4a2a], [.0, .56, 0x7a4a2a], [.17, .06, 0x3b6fc9]]) { const s = mesh(new THREE.SphereGeometry(.055, 14, 10), mat(c), rack, x, y, .04); s.scale.set(.8, .6, 1.7); }
    const mat1 = box(.95, .02, .5, new THREE.MeshStandardMaterial({ color: 0x9c3b2e, roughness: 1 }), g, .95, .01, -1.55); mat1.castShadow = false; P.hall = g;
    const rug = mesh(new THREE.CylinderGeometry(1.25, 1.25, .015, 44), new THREE.MeshStandardMaterial({ map: paint(512, 512, (q, w) => { for (const [r, c] of [[256, '#7d2b45'], [225, '#e9b44c'], [205, '#a83b57'], [130, '#e9b44c'], [115, '#7d2b45']]) { q.fillStyle = c; q.beginPath(); q.arc(256, 256, r, 0, 7); q.fill(); } }), roughness: 1 }), g, -.5, .008, .5); rug.castShadow = false;
  }

  { // ---------- the corridor outside (x = 20) ----------
    const g = new THREE.Group(); g.position.x = 20; scene.add(g); const up = mat(0xe9dcc0, { roughness: .95 }), lo = mat(0x4f8f86, { roughness: .8 });
    box(9, .1, 4, new THREE.MeshStandardMaterial({ map: tiles('#a9adb5', '#8f949e', [9, 4]), roughness: .45 }), g, 0, -.05, 0);
    for (const [x, w] of [[-.97 - 1.75 + .4, 0]]) void x, w;
    const wallAt = (z) => { for (const [x, w] of [[2.55, 3.9], [-.98, .75], [-3.9, 1.4]]) { box(w, 1.75, .12, up, g, x, 2.08, z); box(w, 1.2, .12, lo, g, x, .6, z); } box(1.2, .72, .12, up, g, 0, 2.62, z); box(1.85, .7, .12, up, g, -2.28, 2.62, z); };
    wallAt(-2.06); box(9, 1.75, .12, up, g, 0, 2.08, 1.75); box(9, 1.2, .12, lo, g, 0, .6, 1.75); box(9, .1, 4, mat(0xf0ead9), g, 0, 2.98, 0);
    P.outDoor = door(g, 0, -2.0, 1, '301'); door(g, 1.1, 1.72, -1, '302');
    const mt = box(.95, .025, .5, sign('WELCOME', .95, .5, '#7b3f1d', '#ffe3a3', 'bold 190px "Baloo 2", sans-serif'), g, 0, .012, -1.5); mt.castShadow = false;
    const mb = new THREE.Group(); mb.position.set(.98, 1.5, -1.95); g.add(mb); box(.46, .56, .12, mat(0x8d97a6, { metalness: .4, roughness: .45 }), mb, 0, 0, 0); box(.4, .12, .02, sign('MAIN SWITCH', .4, .12, '#f6c21c', '#1a1a1a', 'bold 150px "Baloo 2", sans-serif'), mb, 0, .2, .07); P.lamp = mesh(new THREE.SphereGeometry(.03, 16, 12), glow(0xff2b2b, 2), mb, .15, -.2, .07); const lev = new THREE.Group(); lev.position.set(0, -.04, .08); mb.add(lev); box(.06, .2, .05, mat(0xd62828), lev, 0, .08, .02); P.lever = lev; box(.02, .02, 1, mat(0x555555), mb, 0, 1, 0).visible = false;
    const steel = mat(0xb9c2cc, { metalness: .65, roughness: .32 }); const lift = new THREE.Group(); lift.position.set(-2.28, 0, -2.02); g.add(lift); for (const k of [-1, 1]) box(.12, 2.3, .2, mat(0x6b7480, { metalness: .5, roughness: .4 }), lift, k * .86, 1.15, 0); box(1.84, .14, .2, mat(0x6b7480, { metalness: .5, roughness: .4 }), lift, 0, 2.27, 0); P.liftL = box(.82, 2.2, .05, steel, lift, -.41, 1.1, 0); P.liftR = box(.82, 2.2, .05, steel, lift, .41, 1.1, 0); box(1.6, 2.2, .05, mat(0x3a404a), lift, 0, 1.1, -1.4); box(.05, 2.2, 1.4, mat(0x59616d), lift, -.8, 1.1, -.7); box(.05, 2.2, 1.4, mat(0x59616d), lift, .8, 1.1, -.7);
    P.liftSign = box(.5, .2, .04, sign('LIFT 3', .5, .2, '#101318', '#ff5a36', 'bold 260px monospace'), lift, 0, 2.5, .08); P.liftSign.material.emissive = new THREE.Color(0xffffff); P.liftSign.material.emissiveMap = P.liftSign.material.map; P.liftSign.material.emissiveIntensity = .8;
    const lb = new THREE.Group(); lb.position.set(-.98, 1.45, -1.95); g.add(lb); box(.5, .62, .12, mat(0x2c7a4b, { roughness: .5 }), lb, 0, 0, 0); box(.44, .15, .02, sign('LIFT SWITCH', .44, .15, '#ffffff', '#c21c1c', 'bold 165px "Baloo 2", sans-serif'), lb, 0, .21, .07); const l2 = new THREE.Group(); l2.position.set(0, -.06, .07); lb.add(l2); mesh(new THREE.CapsuleGeometry(.022, .2, 6, 12), mat(0x222222), l2, 0, .11, .04); mesh(new THREE.SphereGeometry(.045, 16, 12), mat(0xff3b30, { roughness: .3 }), l2, 0, .24, .04); P.liftLever = l2;
    const lt = mesh(new THREE.CylinderGeometry(.2, .2, .06, 30), glow(0xfff0c8, 1.4), g, .2, 2.92, -.4); lt.castShadow = false; P.corridor = g;
    const pot = mesh(new THREE.CylinderGeometry(.16, .11, .26, 20), mat(0xc4572f), g, 1.75, .13, -1.75); for (let i = 0; i < 9; i++) { const l = mesh(new THREE.SphereGeometry(.09, 12, 8), mat(i % 2 ? 0x3fa34d : 0x2f8a40), g, 1.75 + Math.cos(i * 2.4) * .12, .38 + (i % 3) * .09, -1.75 + Math.sin(i * 2.4) * .12); l.scale.set(.6, 1.3, .6); } void pot;
  }

  { // ---------- the building at night (x = -60) ----------
    const g = new THREE.Group(); g.position.x = -60; scene.add(g); const body = mat(0x7a6fb0, { roughness: .95 }), trim = mat(0xf0c36a, { roughness: .8 });
    const sky = new THREE.Mesh(new THREE.PlaneGeometry(90, 60), new THREE.MeshBasicMaterial({ fog: false, map: paint(1024, 1024, (q, w, h) => { const s = q.createLinearGradient(0, 0, 0, h); s.addColorStop(0, '#070d26'); s.addColorStop(.6, '#1c2a63'); s.addColorStop(1, '#4b4f94'); q.fillStyle = s; q.fillRect(0, 0, w, h); for (let i = 0; i < 230; i++) { q.globalAlpha = .4 + (i % 5) * .15; q.fillStyle = '#fff'; const r = i % 9 ? 1.6 : 3; q.fillRect((i * 389) % w, (i * 211) % (h * .72), r, r); } q.globalAlpha = 1; }) })); sky.position.set(0, 16, -16); g.add(sky);
    const moon = new THREE.Mesh(new THREE.CircleGeometry(1.7, 40), new THREE.MeshBasicMaterial({ color: 0xfff4d2 })); moon.position.set(6.2, 19, -15); g.add(moon);
    for (const [x, h, c] of [[-13, 11, 0x2a3470], [12.5, 13, 0x25306a], [-20, 14, 0x212a5e], [20, 9, 0x2a3470]]) { box(6, h, 4, mat(c), g, x, h / 2, -9); for (let r = 0; r < h / 1.6 - 1; r++) for (let q = 0; q < 4; q++) if ((r * 5 + q * 3 + Math.abs(x)) % 4) { const w = box(.7, .7, .05, glow(0xffcf6b, .75), g, x - 2 + q * 1.33, 1.2 + r * 1.6, -6.97); w.castShadow = false; } }
    box(60, .1, 30, mat(0x33405e), g, 0, -.05, 0); box(9.6, 15.4, 4, body, g, 0, 7.7, -3); box(10.2, .4, 4.6, trim, g, 0, 15.5, -3);
    box(5.4, .95, .2, sign('DHAMAKA HEIGHTS', 5.4, .95, '#b3202f', '#ffe9a8', 'bold 104px "Baloo 2", "Segoe UI Black", sans-serif'), g, 0, 16.4, -1.2);
    P.windows = []; const rail = mat(0xe8e2f2);
    for (let r = 0; r < 5; r++) for (let q = 0; q < 4; q++) { const x = -3.45 + q * 2.3, y = 1.0 + r * 2.9, m = glow(0xffc961, 1); const w = box(1.35, 1.75, .06, m, g, x, y + 1.0, -.98); w.castShadow = false; box(.06, 1.75, .1, rail, g, x, y + 1.0, -.95); box(1.5, .08, .12, rail, g, x, y + 1.9, -.95);
      box(1.95, .12, 1.0, mat(0x9b91cc), g, x, y - .02, -.5); box(1.95, .06, .06, rail, g, x, y + .78, -.03); for (let i = 0; i < 9; i++) { const b = mesh(new THREE.CylinderGeometry(.016, .016, .8, 6), rail, g, x - .92 + i * .23, y + .38, -.03); b.castShadow = false; } P.windows.push({ m, r, q, x: x - 60, y: y + .04, z: -.5 }); }
    for (const [x, z, s] of [[-7.5, 1.5, 1.2], [7.6, 1.2, 1.4], [-11, 3, 1]]) { mesh(new THREE.CylinderGeometry(.16 * s, .24 * s, 2.4 * s, 12), mat(0x4a3324), g, x, 1.2 * s, z); for (let i = 0; i < 6; i++) mesh(new THREE.SphereGeometry(.85 * s, 18, 14), mat(i % 2 ? 0x234f45 : 0x1d4339), g, x + Math.cos(i * 1.05) * .75 * s, 2.9 * s + (i % 3) * .5 * s, z + Math.sin(i * 1.05) * .7 * s); }
    P.building = g;
  }

  { // ---------- inside the lift (x = 40) ----------
    const g = new THREE.Group(); g.position.x = 40; scene.add(g); const st = mat(0x9aa5b1, { metalness: .55, roughness: .38 }), st2 = mat(0x7b8591, { metalness: .55, roughness: .4 });
    box(2.3, 2.6, .08, st, g, 0, 1.3, -.95); for (const k of [-1, 1]) box(.08, 2.6, 2.4, st2, g, k * 1.12, 1.3, .2); box(2.3, .08, 2.4, mat(0x3f4650), g, 0, -.04, .2); box(2.3, .08, 2.4, mat(0xe6ebf0), g, 0, 2.6, .2); for (const x of [-.55, 0, .55]) box(.02, 2.5, .02, st2, g, x, 1.3, -.9);
    const r = mesh(new THREE.CylinderGeometry(.022, .022, 2, 12), mat(0xe9eef2, { metalness: .8, roughness: .2 }), g, 0, .95, -.84); r.rotation.z = Math.PI / 2; P.cabin = box(.9, .04, .5, glow(0xffffff, 1.6), g, 0, 2.55, 0); P.cabin.castShadow = false;
    const pn = box(.05, .8, .3, mat(0x2b3038, { metalness: .5, roughness: .3 }), g, 1.06, 1.35, .3); void pn; for (let i = 0; i < 6; i++) { const b = mesh(new THREE.CylinderGeometry(.03, .03, .02, 16), glow(0xffd36b, .9), g, 1.03, 1.1 + i * .1, .3); b.rotation.z = Math.PI / 2; } P.lift = g;
  }
  return P;
}

// ---------- things people hold ----------
export function makeProps(scene) {
  const add = f => { const g = new THREE.Group(); f(g); scene.add(g); g.visible = false; return g; };
  const steel = mat(0xc9d1d9, { metalness: .8, roughness: .25 });
  return {
    phone: add(g => { box(.085, .17, .014, mat(0x15171c, { roughness: .3 }), g, 0, .05, 0); const s = box(.074, .15, .004, glow(0xcfe6ff, 1.2), g, 0, .05, .009); s.castShadow = false; }),
    phone2: add(g => { box(.085, .17, .014, mat(0xd13b6a, { roughness: .3 }), g, 0, .05, 0); }),
    racket: add(g => { mesh(new THREE.CapsuleGeometry(.024, .22, 6, 12), mat(0x1d9bf0), g, 0, .02, 0); const r = mesh(new THREE.TorusGeometry(.15, .018, 10, 34), mat(0xffd23f), g, 0, .33, 0); r.scale.y = 1.25; const net = new THREE.Mesh(new THREE.CircleGeometry(.145, 34), new THREE.MeshStandardMaterial({ transparent: true, side: THREE.DoubleSide, map: paint(256, 256, (q, w) => { q.strokeStyle = '#dfe7ee'; q.lineWidth = 5; for (let i = 0; i <= w; i += 24) { q.beginPath(); q.moveTo(i, 0); q.lineTo(i, w); q.moveTo(0, i); q.lineTo(w, i); q.stroke(); } }) })); net.scale.y = 1.25; net.position.y = .33; g.add(net); }),
    rod: add(g => { mesh(new THREE.CylinderGeometry(.018, .018, .8, 12), steel, g, 0, .2, 0); }),
    mega: add(g => { const c = mesh(new THREE.CylinderGeometry(.045, .17, .34, 28, 1, true), new THREE.MeshStandardMaterial({ color: 0xffffff, side: THREE.DoubleSide, roughness: .4 }), g, 0, .13, .17); c.rotation.x = -Math.PI / 2; const b = mesh(new THREE.CylinderGeometry(.055, .055, .09, 20), mat(0xe0332f), g, 0, .13, -.03); b.rotation.x = Math.PI / 2; const e = mesh(new THREE.TorusGeometry(.17, .014, 10, 34), mat(0xe0332f), g, 0, .13, .34); void e; box(.035, .16, .045, mat(0xe0332f), g, 0, .04, 0); }),
    belan: add(g => { mesh(new THREE.CapsuleGeometry(.042, .26, 8, 16), mat(0xd9a560), g, 0, .1, 0); for (const y of [-.12, .32]) mesh(new THREE.CapsuleGeometry(.017, .08, 6, 12), mat(0xb98244), g, 0, y, 0); }),
    broom: add(g => { mesh(new THREE.CylinderGeometry(.018, .018, .7, 10), mat(0x3e8e5a), g, 0, .1, 0); const b = mesh(new THREE.ConeGeometry(.12, .4, 18), mat(0xe0b95a), g, 0, .6, 0); b.rotation.x = Math.PI; }),
    bat: add(g => { box(.11, .55, .05, mat(0xe2bd83), g, 0, .42, 0); mesh(new THREE.CapsuleGeometry(.021, .2, 6, 12), mat(0x222222), g, 0, .05, 0); }),
    ball: null,
  };
}
