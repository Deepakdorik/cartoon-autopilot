// The cover (thumbnail) of a Short, made from the video itself: its own place, thing, people and hook words, without the
// captions that a plain frame has. One big face reacts in front of the most interesting picture of the video.
import * as THREE from 'three';
import { W, H } from './show.js';
import { X } from './daily.js';
import { lerp } from './people.js';

const { sin, cos, PI, abs, max, min, hypot } = Math, F = '"Baloo 2", "Noto Color Emoji", "Segoe UI Black", sans-serif';
const sheet = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; };
const middle = (s, k = .6) => s.from + (s.to - s.from) * k, long = s => s.to - s.from > .5;
const plain = s => s.replace(/[^\p{L}\p{N}\p{P}\p{Zs}₹]+/gu, '').trim(); // the letters need the room: no emoji

export function snap(show, t) { // one moment of the video without anything written on it
  const name = show.story.show === 'kids' ? 'overlay' : 'words'; show[name] = () => {}; // hides the method of the class for a moment
  try { show.draw(t); } finally { delete show[name]; }
  const c = sheet(); c.getContext('2d').drawImage(show.canvas, 0, 0); return c;
}

export function cutout(show, keep, cam) { // only these figures, on nothing: drawn on black and on white, the difference is what is see-through
  const s = show.scene, seen = s.children.map(c => c.visible), bg = s.background, fog = s.fog; s.children.forEach(c => { if (!c.isLight && !keep.includes(c)) c.visible = false; }); s.fog = null;
  const shot = color => { s.background = new THREE.Color(color); show.r.render(s, cam); const c = sheet(), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(show.r.domElement, 0, 0); return [c, g, g.getImageData(0, 0, W, H)]; };
  let c, g, a, b; try { [c, g, a] = shot(0x000000); [, , b] = shot(0xffffff); } finally { s.children.forEach((q, i) => { q.visible = seen[i]; }); s.background = bg; s.fog = fog; }
  const p = a.data, q = b.data; for (let i = 0; i < p.length; i += 4) { const k = 1 - max(0, q[i] - p[i], q[i + 1] - p[i + 1], q[i + 2] - p[i + 2]) / 255; if (k > .01) { p[i] /= k; p[i + 1] /= k; p[i + 2] /= k; } p[i + 3] = k * 255; }
  g.putImageData(a, 0, 0); return c;
}

export function sticker(g, c, edge = 13) { // a white edge and a soft shadow lift the figure off the picture
  const w = sheet(), q = w.getContext('2d'); q.drawImage(c, 0, 0); q.globalCompositeOperation = 'source-in'; q.fillStyle = '#fff'; q.fillRect(0, 0, W, H);
  const rim = sheet(), r = rim.getContext('2d'); for (let i = 0; i < 40; i++) r.drawImage(w, cos(i / 40 * 2 * PI) * edge, sin(i / 40 * 2 * PI) * edge);
  g.save(); g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = 46; g.shadowOffsetY = 12; g.drawImage(rim, 0, 0); g.restore(); g.drawImage(c, 0, 0);
}

export function person(show, name, { x, y, size, ...how }) { // x, y: where the middle of the head goes; size: how wide the head is, in pixels
  const p = show.people[name], k = p.spec.size || 1, head = 1.3 * k, d = 3.2, cam = new THREE.PerspectiveCamera(2 * Math.atan(H * .68 * k / size / 2 / d) * 180 / PI, W / H, .05, 60);
  p.set({ at: [0, 0], time: 1.3, talk: 1, round: .35, dark: 0, ...how });
  show.lights({ hemi: [0xffffff, 0xd0a890, 2.3], key: [0xfff4e2, 3.3, [1.6, 3.4, 4], [0, 1.1, 0]], rim: [0xa8d4ff, 2.6, [-2.6, 2.6, -2], [0, 1.2, 0]] });
  cam.position.set(0, head + .05, d); cam.lookAt(0, head, 0); cam.setViewOffset(W, H, W / 2 - x, H / 2 - y, W, H); cam.updateProjectionMatrix(); show.scene.updateMatrixWorld(true);
  return cutout(show, [p.root], cam);
}

export function backdrop(g, c, dark = .5) {
  g.save(); g.filter = `saturate(1.28) contrast(1.07) brightness(1.06)`; g.drawImage(c, 0, 0); g.restore(); if (!dark) return;
  const v = g.createLinearGradient(0, 0, 0, 720); v.addColorStop(0, `rgba(8,8,30,${dark + .22})`); v.addColorStop(.55, `rgba(8,8,30,${dark * .7})`); v.addColorStop(1, 'rgba(8,8,30,0)'); g.fillStyle = v; g.fillRect(0, 0, W, 720);
  const r = g.createRadialGradient(W / 2, H * .5, H * .32, W / 2, H * .5, H * .66); r.addColorStop(0, 'rgba(0,0,10,0)'); r.addColorStop(1, 'rgba(0,0,14,.5)'); g.fillStyle = r; g.fillRect(0, 0, W, H);
}

function hook(g, [top, big], tilt) {
  const row = (s, y, size, fill, line) => { g.font = `800 ${size}px ${F}`; while (g.measureText(s).width > 950 && size > 40) { size -= 4; g.font = `800 ${size}px ${F}`; } g.lineJoin = 'round'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 24; g.shadowOffsetY = 10; g.lineWidth = line; g.strokeStyle = '#0a0a14'; g.strokeText(s, 0, y); g.shadowColor = 'transparent'; g.fillStyle = fill; g.fillText(s, 0, y); };
  g.save(); g.translate(W / 2, 250); g.rotate(tilt); row(plain(top), 0, 150, '#ffffff', 36); row(plain(big), 180, 230, '#ffe21f', 44); g.restore();
}

function arrow(g, from, to, bend) { // a fat red arrow that points at the thing
  const mx = (from[0] + to[0]) / 2 + bend, my = (from[1] + to[1]) / 2, a = Math.atan2(to[1] - my, to[0] - mx), neck = [to[0] - cos(a) * 88, to[1] - sin(a) * 88];
  const draw = (extra, color) => { g.strokeStyle = g.fillStyle = color; g.lineCap = 'round'; g.lineJoin = 'round'; g.lineWidth = 46 + extra; g.beginPath(); g.moveTo(...from); g.quadraticCurveTo(mx, my, ...neck); g.stroke(); g.beginPath(); g.moveTo(...to); for (const k of [-1, 1]) g.lineTo(neck[0] - cos(a) * 14 + cos(a + PI / 2) * 82 * k, neck[1] - sin(a) * 14 + sin(a + PI / 2) * 82 * k); g.closePath(); if (extra) { g.lineWidth = extra; g.stroke(); } g.fill(); };
  g.save(); g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 26; draw(26, '#ffffff'); g.shadowColor = 'transparent'; draw(0, '#ff1f2d'); g.restore();
}

function lens(g, emoji, x, y, r) { // the everyday thing in the magic lens, as in the video
  g.save(); g.translate(x, y); g.rotate(-.08); g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 40; g.lineCap = 'round'; g.lineWidth = r * .24; g.strokeStyle = '#7a3f22'; g.beginPath(); g.moveTo(r * .8, r * .8); g.lineTo(r * 1.32, r * 1.32); g.stroke();
  const e = g.createRadialGradient(0, -r * .1, r * .05, 0, 0, r); e.addColorStop(0, '#ffffff'); e.addColorStop(.6, '#c9efff'); e.addColorStop(1, '#4aa3e8'); g.fillStyle = e; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); g.shadowColor = 'transparent'; g.lineWidth = r * .17; g.strokeStyle = '#f0b429'; g.stroke(); g.lineWidth = r * .04; g.strokeStyle = '#fff3c4'; g.beginPath(); g.arc(0, 0, r * .98, 3.4, 5.2); g.stroke();
  g.font = `${r * 1.22}px ${F}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#222'; g.fillText(emoji, 0, r * .09); g.restore();
}

function again(show, { zoom = 1, x = 0, y = 0 } = {}) { // the same moment once more, closer or moved aside, as sharp as before
  const w = W / zoom, h = H / zoom; show.cam.setViewOffset(W, H, (W - w) / 2 - x / zoom, (H - h) / 2 - y / zoom, w, h); show.cam.updateProjectionMatrix(); show.r.render(show.scene, show.cam); show.cam.clearViewOffset();
  const c = sheet(); c.getContext('2d').drawImage(show.r.domElement, 0, 0); return c;
}

function society(show, side) { // a story of the family: the danger behind, the one who is in trouble in front
  const S = show.S, before = show.shots.filter(s => s.from < show.fixA && long(s)), best = before.filter(s => s.view === 'thing').sort((a, b) => show.level(middle(b)) - show.level(middle(a)))[0], back = best || before.filter(s => ['all', 'pair', 'low'].includes(s.view)).at(-1) || show.shots[0], who = show.body(show.hero);
  snap(show, middle(back)); if (!best || !S.thing || S.cut) return { picture: again(show, { zoom: 1.2, x: -side * 200, y: 60 }), who }; // a call or somebody at the door: a face, not a thing
  const x = X[S.place], p = S.thing.p, look = S.thing.look, cam = show.cam; for (const q of Object.values(show.people)) { const r = q.root.position; if (r.z > look[2] - .05 || hypot(r.x - x - p[0], r.z - p[2]) < .8) q.root.visible = false; } // nobody in front of it
  cam.fov = S.thing.fov * 1.06; cam.position.set(x + p[0], p[1], p[2]); cam.lookAt(x + look[0], look[1], look[2]); return { picture: again(show, { x: -side * 235, y: -70 }), who, thing: [W / 2 - side * 235, H / 2 - 70] };
}

function science(show, story, number, side) { // the look inside: the cut-open cooker, or the crowd that lives in there
  const cooker = story.show === 'science', views = cooker ? ['in-wide', 'in-crowd'] : ['in-crowd', 'in-wide'], back = views.map(v => show.shots.filter(s => s.view === v && long(s)).at(-1)).find(Boolean) || show.shots.find(s => s.view.startsWith('in-'));
  snap(show, middle(back)); for (const q of Object.values(show.people)) q.root.visible = false; // the one in front is enough
  return { picture: again(show, cooker ? { zoom: 1.12, x: -side * 130, y: -40 } : { zoom: 1.25, x: -side * 150, y: -40 }), who: ['kabir', 'zoya'][(number >> 1) % 2] };
}

// when the thing that the title promises is really to be seen (from, to: part of the scene) and how close the camera may go
const WHEN = { '': [0, .45, 1.6], tree: [.5, 1, 1.25], pond: [.45, 1, 1.2], burrow: [.3, .56, 1.3], drink: [.38, .66, 1.5], boat: [.08, .75, 1.5], hop: [.1, .5, 1.6], stuck: [.1, .75, 1.6], arm: [.47, .62, 1.5], whack: [.1, .9, 1.7], bend: [.4, 1, 1.4], tower: [.1, .62, 1.6], stomp: [.55, 1, 1.7], blow: [.02, .24, 1.5], seesaw: [.62, .86, 1.7], toss: [.62, .86, 1.7], fountain: [.55, .72, 1.25], giant: [.56, 1, 1.05], rain: [.55, 1, 1.12], orchard: [.6, 1, 1.15] };

function kids(show) { // small children cannot read: the moment that the title is about, as close to both faces as it goes
  const kind = WHEN[show.story.title_kind] ? show.story.title_kind : '', scene = show.shots.filter(s => kind && s.name.startsWith(kind + ' ')), shots = scene.length ? scene : show.shots.slice(0, 1), [from, to, close] = WHEN[scene.length ? kind : ''], a = shots[0].from, b = shots.at(-1).to;
  const times = Array.from({ length: 9 }, (_, i) => lerp(a, b, lerp(from, to, (i + .5) / 9))).filter(t => shots.some(s => t > s.from + .24 && t < s.to));
  const at = (p, r) => { const q = p.clone().project(show.cam), up = new THREE.Vector3(0, r, 0).applyQuaternion(show.cam.quaternion).add(p).project(show.cam); return { x: (q.x + 1) / 2 * W, y: (1 - q.y) / 2 * H, r: abs(up.y - q.y) / 2 * H }; };
  const look = t => { // where the faces and the food are at this moment, how big, and whether the faces look at us
    snap(show, t); const cam = show.cam, on = q => q.x > 30 && q.x < W - 30 && q.y > 30 && q.y < H - 30, faces = [show.big, show.small].filter(q => q.root.visible).map(q => { const m = q.mouth(), top = q.top(), p = m.clone().lerp(top, .45), f = [m.x - top.x, m.z - top.z], c = [cam.position.x - p.x, cam.position.z - p.z]; return { ...at(p, .36 * q.Z.size), face: (f[0] * c[0] + f[1] * c[1]) / (hypot(...f) * hypot(...c) || 1) }; }).filter(on), food = show.food.visible ? [at(show.food.position, .3)].filter(on) : [];
    return { t, seen: [...faces, ...food], score: food.length * .6 + faces.reduce((n, q) => n + 1 + q.face + min(1, q.r / 260), 0) };
  };
  const best = (times.length ? times : [lerp(a, b, .5)]).map(look).sort((p, q) => q.score - p.score)[0]; look(best.t); const seen = best.seen; if (!seen.length) return again(show);
  const x0 = min(...seen.map(q => q.x - q.r * 1.4)), x1 = max(...seen.map(q => q.x + q.r * 1.4)), y0 = min(...seen.map(q => q.y - q.r * 1.7)), y1 = max(...seen.map(q => q.y + q.r * 2.2)), zoom = max(1, min(close, W / (x1 - x0), H / (y1 - y0))), room = [(zoom - 1) * W / 2, (zoom - 1) * H / 2], push = (v, m) => max(-m, min(m, v));
  return again(show, { zoom, x: push((W / 2 - (x0 + x1) / 2) * zoom, room[0]), y: push((H / 2 - (y0 + y1) / 2) * zoom, room[1]) });
}

function heart(show, story, c, g) { // a story with feeling: her hand on its way to the switch
  snap(show, show.reach + .95); const p = show.people.dadi.handPos(true).project(show.cam), move = { x: 70, y: 190 }, hand = [(p.x + 1) / 2 * W + move.x, (1 - p.y) / 2 * H + move.y];
  backdrop(g, again(show, move)); arrow(g, [hand[0] + 40, 1720], [hand[0] - 25, hand[1] + 90], -90); hook(g, story.hook, -.03); return c;
}

function lux(show, side) { // the glowing bulb alone, with all the light of the video
  const own = show.compose, t = show.shots.find(s => s.view === 'dive').from + .3, x = 100.62 + side * .75; show.compose = (...a) => { const o = own.apply(show, a); return { ...o, people: {}, cam: { p: [x, 2.5, 3.9], look: [x, 2.35, -1.6], fov: 58 } }; };
  let picture; try { picture = snap(show, t); } finally { delete show.compose; } return { picture, who: 'kabir' };
}
function trip(show, side) { // the loaded car on the road, on the free side of the picture
  const own = show.compose, s = show.shots.find(q => q.view === 'low' || q.view === 'link'), x = 200; show.compose = (...a) => { const o = own.apply(show, a); delete o.people.kabir; return { ...o, sharp: 6.4, cam: { p: [x + side * 2.2, .8, 6.2], look: [x + side * .85, 1.45, 0], fov: 62 } }; };
  let picture; try { picture = snap(show, middle(s)); } finally { delete show.compose; } return { picture, who: 'kabir' };
}
function kidtrip(show, story, c, g) { // two eyes in the dark trunk, and the hamster who has just seen them
  const rock = show.shots.find(q => q.view === 'eye'), s = rock || show.shots.find(q => q.view === 'eyes'), own = show.compose; show.compose = (...a) => { const o = own.apply(show, a); return { ...o, cam: rock ? { p: [200.1, -3.4, 19.2], look: [200.12, -4.0, 23.4], fov: 50 } : { p: [200 + .57, 1.5, -4.6], look: [200 + .43, 1.3, -2], fov: 50 } }; }; let picture; try { let t = s.from + (rock ? 1.7 : 1.0); while (rock && (t * .43) % 1 < .07) t += .1; picture = snap(show, t); } finally { delete show.compose; } backdrop(g, picture);
  const b = show.beasts.hamster, k = 1.45 * .5, cam = new THREE.PerspectiveCamera(26, W / H, .05, 60), y = 1.02 * k; b.set({ at: [0, 0], scale: 1.45, turn: .28, time: 1.3, face: 'shocked', f: { look: [.7, .3], eye: 1.25 }, open: 1.15, l: [.2, .8, .36], r: [-.2, .8, .36], head: [-.1, .12, -.08], ears: 1, noSpot: true });
  show.lights({ hemi: [0xffffff, 0xd0a890, 1.0], key: [0xfff0d8, 1.7, [1.6, 3.4, 4], [0, .6, 0]], rim: [0x8fe4ff, 2.4, [2.6, 2.2, -2], [0, .7, 0]] }); cam.position.set(0, y + .1, 3.35); cam.lookAt(0, y, 0); cam.setViewOffset(W, H, 215, -430, W, H); cam.updateProjectionMatrix(); show.scene.updateMatrixWorld(true); sticker(g, cutout(show, [b.root], cam)); hook(g, story.cover || story.hook, -.035); return c;
}
function kidday(show, story, c, g) { // tomorrow's hiding place, and the hamster who has just seen it move
  const q = show.coverShot(), own = show.compose; show.compose = (...a) => ({ ...own.apply(show, a), cam: q.cam, sharp: 3 }); let picture; const hide = show.beasts.hamster, set = hide.set; hide.set = () => hide.hide(); try { picture = snap(show, q.t); } finally { delete show.compose; hide.set = set; } backdrop(g, picture);
  const k = 1.45 * .5, cam = new THREE.PerspectiveCamera(26, W / H, .05, 60), y = 1.02 * k; hide.set({ at: [0, 0], scale: 1.45, turn: .28, time: 1.3, face: 'shocked', f: { look: [.7, .3], eye: 1.25 }, open: 1.15, l: [.2, .8, .36], r: [-.2, .8, .36], head: [-.1, .12, -.08], ears: 1, noSpot: true });
  show.lights({ hemi: [0xffffff, 0xd0a890, 1.0], key: [0xfff0d8, 1.7, [1.6, 3.4, 4], [0, .6, 0]], rim: [0x8fe4ff, 2.4, [2.6, 2.2, -2], [0, .7, 0]] }); cam.position.set(0, y + .1, 3.35); cam.lookAt(0, y, 0); cam.setViewOffset(W, H, 215, -430, W, H); cam.updateProjectionMatrix(); show.scene.updateMatrixWorld(true); sticker(g, cutout(show, [hide.root], cam)); hook(g, story.cover, -.035); return c;
}export function cover(show, story) {
  const c = sheet(), g = c.getContext('2d'); if (story.show === 'kids') { backdrop(g, kids(show), 0); return c; }
  if (story.show === 'kidtrip') return kidtrip(show, story, c, g); if (story.show?.startsWith('kidday')) return kidday(show, story, c, g);
  const number = story.episode ?? [...story.title].reduce((n, q) => n + q.codePointAt(0), 0), side = number % 2 ? 1 : -1; if (story.show === 'heart') return heart(show, story, c, g); const love = story.show === 'love', o = story.show === 'trip' ? trip(show, side) : story.show === 'lux' ? lux(show, side) : story.show && !love ? science(show, story, number, side) : society(show, side); // the face changes sides from video to video
  backdrop(g, o.picture);
  if (story.show === 'inside') lens(g, story.inside.emoji || '🔎', W / 2 - side * 300, 1440, 185);
  if (o.thing) arrow(g, [o.thing[0] - side * 150, 1560], [o.thing[0] - side * 20, o.thing[1] + 165], -side * 60);
  sticker(g, person(show, o.who, { x: W / 2 + side * 215, y: 1290, size: 590, turn: -side * .3, ...(love ? { talk: 0, round: 0 } : {}), face: love ? [.075, -.3, -.12, .05, -.25, .62, .12, .85] : [.03, -.22, -.2, -.1, -.35, .92, .9, .45], gaze: [-side * 2.2, love ? 1.0 : 2.6, 4], pose: love ? { r: [-.05, 1.2, .3], rAim: [.2, 1, 0], rPoint: true, l: [.12, .95, .28], tilt: side * .14 } : { r: [-.2, 1.1, .3], l: [.2, 1.1, .3], rAim: [.25, 1, 0], lAim: [-.25, 1, 0], rPalm: [.6, 0, -.6], lPalm: [-.6, 0, -.6], rGrip: .1, lGrip: .1, tilt: side * .1 } }));
  hook(g, story.hook, -.035); return c;
}