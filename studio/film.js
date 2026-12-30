// The big-film look (sample of 30 Dec 2026). The scene is drawn into a picture with its depth, then:
//   fog     light that hangs in the air: beams through the window and a halo around the lamp, walked through step by step
//   focus   what is far behind the people goes softly out of focus
//   bloom   bright things glow, near and wide at the same time (six sizes)
//   colour  cool shadows, warm lights, a soft contrast curve and darker corners
// Nothing here is random over time, so the picture never flickers.
import * as THREE from 'three';

const VERT = 'varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const DEPTH = 'uniform sampler2D depth; uniform vec2 range; float away(vec2 p) { float d = texture2D(depth, p).x; return range.x * range.y / (range.y - (range.y - range.x) * d); }';

const FOG = `varying vec2 at; uniform sampler2D depth; uniform mat4 back; uniform vec3 eye, beam, beamColor, lamp, lampColor, air; uniform vec4 pane, thick; uniform float time, rays;
float puff(vec3 p) { vec3 q = p * 1.1 + vec3(time * .12, -time * .05, time * .07); return .5 + .25 * (sin(q.x * 1.7 + sin(q.y * 1.3 + q.z)) + sin(q.y * 2.1 + sin(q.z * 1.9 + q.x * .7)) * .8 + sin(q.z * 1.6 + q.x * 1.1) * .6) * .8; }
float shaft(vec3 p) { vec3 h = p - beam * ((p.z - thick.w) / beam.z); vec2 q = (h.xy - pane.xy) / pane.zw; vec2 e = smoothstep(vec2(1.06), vec2(.92), abs(q)); float bars = smoothstep(.02, .1, abs(q.x)) * smoothstep(.02, .08, abs(fract(q.y * 1.5 + .5) - .5)); return e.x * e.y * bars * step(thick.w, p.z); }
void main() { vec4 w = back * vec4(at * 2. - 1., texture2D(depth, at).x * 2. - 1., 1.); vec3 ray = w.xyz / w.w - eye; float far = min(length(ray), 22.); ray = normalize(ray); float d = far / 26., j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))), clear = 1.; vec3 sum = vec3(0.);
  for (int i = 0; i < 26; i++) { vec3 p = eye + ray * (float(i) + j) * d, q = p - lamp; float much = thick.x * (.35 + puff(p)) * (.45 + exp(-max(0., p.y - thick.z) * thick.y)), r2 = dot(q, q); float a = atan(q.y, q.x); float ribs = 1. + rays * (.5 * sin(a * 9. + time * .35) + .5 * sin(a * 17. - time * .22)) * smoothstep(.2, 1.5, r2);
    vec3 light = air + beamColor * shaft(p) + lampColor * ribs / (.55 + r2 * 1.15); float lost = exp(-much * d); sum += clear * (1. - lost) * light; clear *= lost; }
  gl_FragColor = vec4(sum, clear); }`;
// the walk through the fog starts at a different place in every pixel; this takes that pattern out again, but not across edges
const CALM = `varying vec2 at; uniform sampler2D image; uniform vec2 px; ${DEPTH} void main() { float me = away(at); vec4 sum = vec4(0.); float n = 0.; for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) { vec2 p = at + vec2(float(x), float(y)) * px; float w = exp(-abs(away(p) - me) * 3. / me) + .002; sum += texture2D(image, p) * w; n += w; } gl_FragColor = sum / n; }`;
// scene and fog together; the fourth number says how far out of focus it is
// (the fog has half the size: each pixel takes it from the neighbours at its own distance, so that edges stay clean)
const LIT = `varying vec2 at; uniform sampler2D image, fog; uniform vec3 focus; uniform vec2 px; ${DEPTH} float soft(float d) { return smoothstep(0., 1., (d - focus.x) / focus.y); }
void main() { float me = away(at), n = 0., s = soft(me) * 2.; vec4 f = vec4(0.); vec2 h = px * 2., g = at / h - .5, b = floor(g), k = g - b; for (int i = 0; i < 4; i++) { vec2 o = vec2(i == 1 || i == 3 ? 1. : 0., i > 1 ? 1. : 0.), p = (b + .5 + o) * h, q = mix(1. - k, k, o); float w = q.x * q.y * exp(-abs(away(p) - me) * 5. / me) + .0002; f += texture2D(fog, p) * w; n += w; s += soft(away(at + (o * 2. - 1.) * px)); } f /= n;
gl_FragColor = vec4(min(texture2D(image, at).rgb, vec3(40.)) * f.a + f.rgb, focus.z * s / 6.); }`;
const BLUR = `varying vec2 at; uniform sampler2D image; uniform vec2 px; void main() { vec4 me = texture2D(image, at); vec3 sum = min(me.rgb, vec3(9.)) * .3; float n = .3; if (me.a > .01) for (int i = 0; i < 28; i++) { float a = float(i) * 2.39996, r = sqrt((float(i) + .5) / 28.); vec4 q = texture2D(image, at + vec2(cos(a), sin(a)) * r * me.a * px); float w = smoothstep(.0, .25, q.a); sum += min(q.rgb, vec3(9.)) * w; n += w; } gl_FragColor = vec4(sum / n, me.a); }`;
const DOWN = `varying vec2 at; uniform sampler2D image; uniform vec2 px; uniform float cut; vec3 one(vec2 p) { vec3 c = texture2D(image, p).rgb; if (cut > 0.) { float m = max(c.r, max(c.g, c.b)); c *= smoothstep(cut * .7, cut * 1.8, m) / (1. + m * .06); } return c; } void main() { vec3 s = one(at) * 4.; for (int i = 0; i < 4; i++) { vec2 o = vec2(i < 2 ? -1. : 1., i == 0 || i == 2 ? -1. : 1.); s += one(at + o * px) * 2. + one(at + o * px * 2.); } gl_FragColor = vec4(s / 16., 1.); }`;
const UP = `varying vec2 at; uniform sampler2D image, wide; uniform vec2 px; uniform float much; void main() { vec3 s = texture2D(wide, at).rgb * 4.; for (int i = 0; i < 4; i++) { float a = float(i) * 1.5707963; vec2 o = vec2(cos(a), sin(a)); s += texture2D(wide, at + o * px).rgb * 2.; o = vec2(o.x - o.y, o.x + o.y); s += texture2D(wide, at + o * px).rgb; } gl_FragColor = vec4(texture2D(image, at).rgb + s / 16. * much, 1.); }`;
const LAST = `varying vec2 at; uniform sampler2D image, blurred, glow; uniform vec4 look; uniform vec3 low, high;
void main() { vec4 a = texture2D(image, at); vec3 c = mix(a.rgb, texture2D(blurred, at).rgb, smoothstep(.04, .3, a.a)) + texture2D(glow, at).rgb * look.x; vec2 v = (at - vec2(.5, .52)) * vec2(.86, 1.); c *= 1. - look.y * smoothstep(.16, .62, dot(v, v) * 2.1); gl_FragColor = vec4(c, 1.);
#include <tonemapping_fragment>
c = gl_FragColor.rgb; float l = dot(c, vec3(.2126, .7152, .0722)); c = mix(vec3(l), c, look.z); c = c * mix(low, high, smoothstep(.02, .6, l)); vec3 s = sqrt(clamp(c, 0., 1.)); s = mix(s, s * s * (3. - 2. * s), look.w); gl_FragColor.rgb = s * s;
#include <colorspace_fragment>
gl_FragColor.rgb += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5) / 255.;
}`;

export class Film {
  constructor(renderer, W, H) {
    const pass = (code, uniforms) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: code, uniforms: Object.fromEntries(Object.entries(uniforms).map(([k, value]) => [k, { value }])), depthTest: false, depthWrite: false }), page = (w, h, more = {}) => new THREE.WebGLRenderTarget(Math.round(w), Math.round(h), { type: THREE.HalfFloatType, depthBuffer: false, ...more }), v = (...a) => new THREE.Vector2(...a), v3 = (...a) => new THREE.Vector3(...a);
    const depth = new THREE.DepthTexture(W, H, THREE.UnsignedIntType); this.r = renderer; this.W = W; this.H = H; this.full = page(W, H, { depthBuffer: true, depthTexture: depth, samples: 4 }); this.air = page(W / 2, H / 2); this.calmed = page(W / 2, H / 2); this.lit = page(W, H); this.half = page(W / 2, H / 2); this.round = page(W / 2, H / 2);
    this.small = Array.from({ length: 6 }, (_, i) => page(W >> (i + 1), H >> (i + 1))); this.grown = this.small.slice(0, 5).map((_, i) => page(W >> (i + 1), H >> (i + 1)));
    this.fog = pass(FOG, { depth, back: new THREE.Matrix4(), eye: v3(), beam: v3(0, 0, 1), beamColor: v3(), lamp: v3(), lampColor: v3(), air: v3(), pane: new THREE.Vector4(0, 0, 1, 1), thick: new THREE.Vector4(), time: 0, rays: 0 });
    this.calm = pass(CALM, { image: this.air.texture, px: v(2 / W, 2 / H), depth, range: v() }); this.join = pass(LIT, { image: this.full.texture, fog: this.calmed.texture, focus: v3(), px: v(1 / W, 1 / H), depth, range: v() }); this.blur = pass(BLUR, { image: this.lit.texture, px: v() });
    this.down = pass(DOWN, { image: null, px: v(), cut: 0 }); this.up = pass(UP, { image: null, wide: null, px: v(), much: .8 }); this.last = pass(LAST, { image: this.lit.texture, blurred: this.half.texture, glow: this.grown[0].texture, look: new THREE.Vector4(), low: v3(), high: v3() });
    this.eye = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.fog); this.quad.frustumCulled = false; this.stage = new THREE.Scene(); this.stage.add(this.quad);
  }

  render(scene, cam, { sharp = 2, room = .6, amount = 1, size = 26, time = 0, fog = {}, bloom = .085, corners = .5, colour = 1.05, curve = .32, low = [.9, .98, 1.14], high = [1.05, 1, .94] } = {}, before) {
    const r = this.r, step = (m, to) => { this.quad.material = m; r.setRenderTarget(to); r.render(this.stage, this.eye); }, F = this.fog.uniforms;
    before?.(); r.setRenderTarget(this.full); r.render(scene, cam); const auto = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false;
    F.back.value.copy(cam.matrixWorld).multiply(cam.projectionMatrixInverse); F.eye.value.copy(cam.position); F.time.value = time; F.rays.value = fog.rays || 0; F.beam.value.set(...(fog.beam || [0, 0, 1])).normalize(); F.beamColor.value.set(...(fog.beamColor || [0, 0, 0])); F.pane.value.set(...(fog.pane || [0, 0, 1, 1])); F.lamp.value.set(...(fog.lamp || [0, 0, 0])); F.lampColor.value.set(...(fog.lampColor || [0, 0, 0])); F.air.value.set(...(fog.air || [0, 0, 0])); F.thick.value.set(fog.thick ?? .03, fog.fall ?? .3, fog.floor ?? 0, fog.wall ?? -9);
    for (const m of [this.calm, this.join]) m.uniforms.range.value.set(cam.near, cam.far); this.join.uniforms.focus.value.set(sharp + room, .9 + sharp * .45, amount); this.blur.uniforms.px.value.set(size / this.W, size / this.H);
    step(this.fog, this.air); step(this.calm, this.calmed); step(this.join, this.lit); this.blur.uniforms.image.value = this.lit.texture; step(this.blur, this.round); this.blur.uniforms.image.value = this.round.texture; this.blur.uniforms.px.value.multiplyScalar(.32); step(this.blur, this.half); // the second, small blur fills the gaps between the points of the first
    let from = this.lit; this.small.forEach((to, i) => { const u = this.down.uniforms; u.image.value = from.texture; u.px.value.set(1 / from.width, 1 / from.height); u.cut.value = i ? 0 : 1; step(this.down, to); from = to; });
    for (let i = 4; i >= 0; i--) { const u = this.up.uniforms; u.image.value = this.small[i].texture; u.wide.value = from.texture; u.px.value.set(1 / from.width, 1 / from.height); u.much.value = .95; step(this.up, this.grown[i]); from = this.grown[i]; }
    const L = this.last.uniforms; L.look.value.set(bloom, corners, colour, curve); L.low.value.set(...low); L.high.value.set(...high); step(this.last, null); r.shadowMap.autoUpdate = auto;
  }
}
