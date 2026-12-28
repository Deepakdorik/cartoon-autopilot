// The film look: what is behind the people goes softly out of focus, lights glow a little, and the colours are warm and clean.
// The scene is drawn into a picture with its depth first; three small steps then make the finished picture out of it.
import * as THREE from 'three';

const VERT = 'varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const FAR = 'uniform sampler2D depth; uniform vec2 range; uniform vec3 focus; float away(vec2 p) { float d = texture2D(depth, p).x; return range.x * range.y / (range.y - (range.y - range.x) * d); } float soft(vec2 p) { return focus.z * smoothstep(0., 1., (away(p) - focus.x) / focus.y); }';

// colour, and in the fourth number how far out of focus it is
const SPLIT = `varying vec2 at; uniform sampler2D image; ${FAR} void main() { gl_FragColor = vec4(min(texture2D(image, at).rgb, vec3(6.)), soft(at)); }`;
// a round blur that never pulls the sharp people into the background
const BLUR = `varying vec2 at; uniform sampler2D image; uniform vec2 px; void main() { vec4 me = texture2D(image, at); vec3 sum = me.rgb * .3; float n = .3; if (me.a > .01) for (int i = 0; i < 20; i++) { float a = float(i) * 2.39996, r = sqrt((float(i) + .5) / 20.); vec4 q = texture2D(image, at + vec2(cos(a), sin(a)) * r * me.a * px); float w = smoothstep(.0, .25, q.a); sum += q.rgb * w; n += w; } gl_FragColor = vec4(sum / n, me.a); }`;
const GLOW = 'varying vec2 at; uniform sampler2D image; uniform vec2 px; uniform float cut; void main() { vec3 sum = vec3(0.); float n = 0.; for (int i = -5; i <= 5; i++) { float w = exp(-float(i * i) / 11.); vec3 c = texture2D(image, at + px * float(i)).rgb; if (cut > 0.) c *= smoothstep(cut, cut * 2., max(c.r, max(c.g, c.b))); sum += c * w; n += w; } gl_FragColor = vec4(sum / n, 1.); }';
const LAST = `varying vec2 at; uniform sampler2D image, blurred, glow; uniform vec3 tint; uniform float glowing; ${FAR}
void main() { float k = soft(at); vec3 c = mix(texture2D(image, at).rgb, texture2D(blurred, at).rgb, smoothstep(.04, .3, k)); c += texture2D(glow, at).rgb * glowing; gl_FragColor = vec4(c * tint, 1.);
#include <tonemapping_fragment>
gl_FragColor.rgb = mix(vec3(dot(gl_FragColor.rgb, vec3(.2126, .7152, .0722))), gl_FragColor.rgb, 1.1);
#include <colorspace_fragment>
}`;

export class Grade {
  constructor(renderer, W, H) {
    const pass = (code, uniforms) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: code, uniforms: Object.fromEntries(Object.entries(uniforms).map(([k, value]) => [k, { value }])), depthTest: false, depthWrite: false });
    const page = (w, h, more = {}) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false, ...more }), v = (...a) => new THREE.Vector2(...a), w = W / 2, h = H / 2;
    const depth = new THREE.DepthTexture(W, H, THREE.UnsignedIntType); this.r = renderer; this.full = page(W, H, { depthBuffer: true, depthTexture: depth, samples: 4 }); this.a = page(w, h); this.b = page(w, h); this.c = page(w / 2, h / 2); this.d = page(w / 2, h / 2);
    const far = { depth, range: v(), focus: new THREE.Vector3() }; this.split = pass(SPLIT, { image: this.full.texture, ...far }); this.blur = pass(BLUR, { image: this.a.texture, px: v() }); this.g1 = pass(GLOW, { image: this.a.texture, px: v(4 / W, 0), cut: 1.1 }); this.g2 = pass(GLOW, { image: this.c.texture, px: v(0, 4 / H), cut: 0 }); this.last = pass(LAST, { image: this.full.texture, blurred: this.b.texture, glow: this.d.texture, tint: new THREE.Vector3(1.03, 1, .97), glowing: .3, ...far });
    this.eye = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.split); this.quad.frustumCulled = false; this.stage = new THREE.Scene(); this.stage.add(this.quad); this.W = W; this.H = H;
  }

  // sharp: how far away the people are; room: how deep the sharp part is; amount: 0 = everything sharp, 1 = a soft background
  render(scene, cam, { sharp = 2, room = .5, amount = 1, size = 24 } = {}) {
    const r = this.r, step = (m, to) => { this.quad.material = m; r.setRenderTarget(to); r.render(this.stage, this.eye); };
    for (const m of [this.split, this.last]) { m.uniforms.range.value.set(cam.near, cam.far); m.uniforms.focus.value.set(sharp + room, .9 + sharp * .4, amount); }
    this.blur.uniforms.px.value.set(size / this.W, size / this.H); r.setRenderTarget(this.full); r.render(scene, cam); step(this.split, this.a); step(this.blur, this.b); step(this.g1, this.c); step(this.g2, this.d); step(this.last, null);
  }
}
