/**
 * The four materials every spell is made of. All of them write light and body apart (`finish`), so one program gives fire that glows,
 * smoke that covers and ice that does both, and the whole book of spells costs a handful of programs.
 */
import { finish } from '../arrival/noise';

const HEAD = `uniform sampler3D air; uniform float time, gain, thick, fade, open, seed, heat; uniform vec3 lit, deep; uniform int style;
float cloud(vec3 p) { return textureLod(air, p, 0.).r; }
float ridge(vec3 p) { return textureLod(air, p, 0.).g; }
float sq(float x) { return x * x; }
float hash(vec2 p) { return fract(sin(dot(p, vec2(41.7, 289.3))) * 43758.5); }
/** Deep colour, then its own light, then paler: how anything that shines grows stronger. It keeps its hue to the end. */
vec3 ramp(float h) { return mix(mix(deep, lit, smoothstep(.12, .6, h)), lit * .66 + .34, smoothstep(.78, 1.05, h) * .7) * (.3 + h); }
/** The same for fire, whose body hides what is behind: tongues over tongues stay orange instead of adding up to white. */
vec3 burn(float h) { return mix(mix(deep * .7, lit, smoothstep(.1, .62, h)), lit * .78 + vec3(.22, .2, .07), smoothstep(.7, 1., h) * .8) * (.4 + .72 * h * h); }
`;
/** Nearer to the eye by `push`, in depth only: what lies on the ground or wraps a body is not cut by it. */
const NEAR = `uniform float push;
vec4 near(vec4 mv) { vec4 c = projectionMatrix * mv, n = projectionMatrix * (mv + vec4(0., 0., push, 0.)); c.z = n.z / max(n.w, .001) * c.w; return c; }
`;
/** Nothing to draw, or a number that is not one: a single such pixel would spread through the bloom and black out the screen. */
const SOUND = `if (any(isnan(vec4(mat, alpha))) || any(isnan(glow)) || any(isinf(glow)) || !(alpha + glow.r + glow.g + glow.b >= .004)) discard; glow = min(glow, vec3(24.));`;
const OUT = finish('mat', 'alpha', 'glow');

/** Motes, tongues of flame, puffs of smoke, sparks, flakes, drops and scraps: each is born once and the card moves it. */
export const SPRAY = {
  vertex: `${HEAD}${NEAR}attribute vec4 born, way, form; uniform float drag, fall, swirl, wander, stretch, pull; uniform vec3 core; varying vec4 vAt; varying float vUp;
void main() {
  float t = time - born.w, age = t / max(way.w, .001); vAt = vec4(position.xy, age, form.w); vUp = position.y;
  if (t < 0. || age >= 1. || way.w <= 0.) { gl_Position = vec4(2., 2., 2., 1.); return; }
  float d = drag > .01 ? (1. - exp(-drag * t)) / drag : t;
  vec3 p = born.xyz + way.xyz * d - vec3(0., .5 * fall * t * t, 0.), v = way.xyz * exp(-drag * t) - vec3(0., fall * t, 0.);
  if (wander > 0.) p += (vec3(cloud(born.xyz * .7 + form.w + vec3(0., time * .16, 0.)), cloud(born.yzx * .7 + form.w * 2. + vec3(time * .14, 0., 0.)), cloud(born.zxy * .7 + form.w * 3. + vec3(0., 0., time * .15))) - .5) * wander * min(1., t * 2.) * 2.;
  if (swirl != 0.) { float a = swirl * t, c = cos(a), s = sin(a); vec2 q = p.xz - core.xz; p.xz = core.xz + vec2(c * q.x + s * q.y, c * q.y - s * q.x); }
  if (pull > 0.) { p = mix(p, core, pow(age, pull)); v += (core - born.xyz) * age; }
  vec4 mv = viewMatrix * vec4(p, 1.);
  float size = mix(form.x, form.y, age); vec2 q = position.xy;
  if (style == 1) { vec2 w = (viewMatrix * vec4(v * .22 + vec3(0., .75, 0.), 0.)).xy, tip = w / max(length(w), .001); mv.xy += tip * (q.y + .22) * size * 1.7 + vec2(tip.y, -tip.x) * q.x * size; } // a tongue points where the air takes it
  else if (stretch > 0.) { vec2 w = (viewMatrix * vec4(v, 0.)).xy, way2 = w / max(length(w), .001); mv.xy += way2 * q.y * size * (1. + stretch * length(w)) + vec2(-way2.y, way2.x) * q.x * size; }
  else { float a = form.z * t + (style == 4 || style == 6 ? form.w * 6.28 : 0.), c = cos(a), s = sin(a); mv.xy += mat2(c, s, -s, c) * q * size * (style == 6 ? vec2(1., .35 + .65 * abs(sin(time * 5. + form.w * 40.))) : vec2(1.)); }
  gl_Position = near(mv);
}`,
  fragment: `${HEAD}varying vec4 vAt; varying float vUp;
void main() {
  vec2 p = vAt.xy; float age = vAt.z, own = vAt.w, r = length(p) * 2., left = 1. - age, alpha = 0.; vec3 mat = vec3(0.), glow = vec3(0.);
  if (style == 0) { float b = exp(-r * r * 5.) * smoothstep(1., .7, r) * min(1., left * 2.5) * min(1., age * 9. + .25); glow = mix(deep, lit, b) * b * 1.7 + pow(b, 5.) * .9; }
  else if (style == 1) { // a tongue of fire: broad at its root, bitten from the tip down
    float y = p.y + .5, bend = (cloud(vec3(own * 5., y * .5 - time * .8, own)) - .5) * .7 * y, x = p.x + bend, wide = .4 * pow(max(0., 1. - y), .75) * smoothstep(-.02, .2, y) + .012;
    float n = cloud(vec3(x * .8 + own * 3., y * .5 - time * 1.1, own)) * .6 + cloud(vec3(x * 1.9 + own, y * 1.2 - time * 1.9, own * 2.)) * .4;
    float shape = (1. - abs(x) / wide) * .9 + (n - .5) * (.8 + 1.5 * y) - age * age * (.35 + .9 * y), h = smoothstep(-.05, .95, shape) * smoothstep(1., .8, y) * smoothstep(0., .12, y) * smoothstep(.5, .36, abs(p.x)), c = smoothstep(0., .6, h) * min(1., left * 1.8);
    glow = burn(h * (1.1 - age * .5) * (1.05 - .35 * y)) * c; alpha = c * .5 * thick;
  }
  else if (style == 2) { // smoke: a round body eaten by the same air that moves it
    float n = cloud(vec3(p * .5 + own * 3.1, time * .42 + own)) * .62 + cloud(vec3(p * 1.35 + own, time * .8)) * .38, shape = (1. - r) * 1.2 + (n - .5) * 1.7 - age * age * .8;
    float h = smoothstep(.02, .55, shape) * smoothstep(1., .72, r); alpha = h * thick * min(1., age * 7.) * left * left; mat = mix(deep, lit, smoothstep(-.55, .5, vUp + (n - .5) * 1.4)); glow = vec3(1., .3, .06) * heat * h * exp(-age * 6.) * smoothstep(.15, -.75, vUp + (n - .5) * 1.6) * .8;
  }
  else if (style == 3) { float w = 1. - abs(p.y) * 1.7, b = exp(-sq(p.x * 2. / max(w, .08)) * 5.) * smoothstep(1., .3, abs(p.y) * 2.) * min(1., left * 3.); glow = mix(lit, vec3(1.), b * b * .7) * b * 2.; }
  else if (style == 4) { float d = abs(p.x) * 2.9 + abs(p.y) * 1.15, b = smoothstep(.5, .44, d) * min(1., left * 4.), side = p.x > 0. ? 1. : .55; mat = mix(deep, lit, side); alpha = b * .8 * thick; glow = b * lit * (.16 + .8 * smoothstep(.34, .48, d) * .5 + pow(abs(sin(time * 5. + own * 40.)), 12.) * .8); }
  else if (style == 5) { float b = smoothstep(1., .8, r) * min(1., left * 5.), h = sqrt(max(0., 1. - r * r)); mat = deep; alpha = b * .7 * thick; glow = b * (lit * pow(max(0., 1. - h), 1.6) * .7 + smoothstep(.2, .05, length(p - vec2(-.13, .17))) * .9); }
  else { float n = cloud(vec3(p * 1.1 + own * 5., own)), e = max(abs(p.x) * 1.15, abs(p.y)) + (n - .5) * .3 + age * .12, b = smoothstep(.44, .4, e) * min(1., left * 4.); mat = lit * (.55 + .45 * smoothstep(-.4, .4, vUp)); alpha = b; glow = deep * b * smoothstep(.3, .43, e) * heat; }
  ${SOUND}
  alpha = clamp(alpha * fade, 0., 1.); glow *= gain * fade;
  ${OUT}
}`,
};

/** Trails, lashes, lightning, threads and serpents: a strip along a path that always shows its face. */
export const RIBBON = {
  vertex: `${NEAR}attribute vec3 ahead; attribute float side, along, wide; varying vec2 vAt;
void main() { vec4 mv = viewMatrix * vec4(position, 1.); vec3 n = cross((viewMatrix * vec4(ahead, 0.)).xyz, mv.xyz); mv.xyz += n / max(length(n), .0001) * side * wide; vAt = vec2(along, side); gl_Position = near(mv); }`,
  fragment: `${HEAD}uniform float len, tail; varying vec2 vAt;
void main() {
  float u = vAt.x, v = vAt.y, far = u * len, alpha = 0.; vec3 mat = vec3(0.), glow = vec3(0.);
  float ends = smoothstep(tail - .001, tail + .16, u) * smoothstep(open + .001, open - .035, u), n = cloud(vec3(far * .55 - time * 1.3, v * .3 + seed, time * .3)), m = cloud(vec3(far * 1.5 - time * 2.4, v * .55 + seed * 2., time * .5));
  float torn = (1. - smoothstep(0., .13, u - tail) * smoothstep(0., .1, min(open, 1.) - u)) * 1.1;
  if (ends <= .001) discard;
  if (style == 1 || style == 4 || style == 7) { float slim = smoothstep(tail - .001, tail + .26, u) * smoothstep(min(open, 1.) + .001, min(open, 1.) - .26, u); v /= max(.03, sqrt(slim)); if (abs(v) > 1.) discard; } // liquid and thread end in a point, never in a cut
  if (style == 0) { float b = exp(-v * v * 26.) * .9 + exp(-v * v * 4.) * (.12 + .75 * smoothstep(.42, .75, n * .6 + m * .4)) * (1. - v * v); glow = ramp(b * ends) * b * ends; }
  else if (style == 1) { // water: dark body, bright veins, torn foam at its borders
    float edge = abs(v) + (m - .5) * .5, b = smoothstep(1., .82, edge) * ends, vein = pow(ridge(vec3(far * 1.7 - time * 1.6, v * .3 + seed, time * .22)), 2.5), foam = smoothstep(.55, .86, edge + (n - .5) * .5) * smoothstep(1., .9, edge);
    mat = mix(deep, lit * .55, .35 + .5 * vein); alpha = b * thick; glow = b * (lit * vein * .75 + mix(lit * .7, vec3(.6, .9, .95), step(lit.r, lit.b)) * foam * .42 + smoothstep(.12, .0, abs(v + .38 + (n - .5) * .4)) * .55 * lit);
  }
  else if (style == 2) { float b = exp(-v * v * 60.), halo = exp(-v * v * 5.) * (1. - v * v); glow = (vec3(1.) * b * 2.4 + lit * b + lit * halo * .55 + deep * halo * .5) * ends; }
  else if (style == 3) { float b = smoothstep(.05, .6, (1. - abs(v)) * 1.1 + (n * .6 + m * .4 - .5) * 1.9 - .15 - torn) * ends; mat = mix(deep, lit, smoothstep(.35, .7, n)); alpha = b * thick; glow = lit * heat * b * smoothstep(.55, .75, m); }
  else if (style == 4) { float a = v - .55 * sin(far * 7. - time * 5.), c = v + .55 * sin(far * 7. - time * 5.), b = exp(-a * a * 60.) + exp(-c * c * 60.) + exp(-v * v * 90.) * .6, bead = pow(max(0., sin(far * 7. - time * 5. + 1.57)), 14.) * exp(-v * v * 14.); glow = (lit * b * .9 + deep * exp(-v * v * 5.) * .5 * (1. - v * v) + (lit + .4) * bead) * ends; }
  else if (style == 5) { float h = smoothstep(.0, .8, (1. - abs(v)) * 1.2 + (n * .55 + m * .45 - .5) * 1.8 - .12 - (1. - u) * .35 - torn) * ends, c = smoothstep(.04, .45, h); glow = burn(h) * c; alpha = c * .75; }
  else if (style == 7) { // thick and slow: blood, sap, wax or iron; a round cord that swells and narrows, wet along one side
    float swell = cloud(vec3(far * 1.3 - time * .9, seed, time * .15)), q = v / mix(.5, 1., smoothstep(.3, .68, swell)); if (abs(q) > 1.) discard;
    float h = sqrt(1. - q * q), b = smoothstep(1., .82, abs(q)) * ends; mat = mix(deep, lit, .12 + .6 * h * (.55 + .6 * swell)); alpha = b * thick;
    glow = b * (burn(min(1., (.35 + .6 * h) * heat)) * min(1., heat) + (lit * .5 + .25) * pow(max(0., 1. - abs(q + .36) * 2.8), 3.) * smoothstep(.42, .62, m) * .7); }
  else if (style == 8) { float tip = smoothstep(0., .3, u) * smoothstep(1., .7, u), w = v / max(.05, sqrt(tip)); if (abs(w) > 1.) discard; float b = pow(max(0., 1. - w * w), 2.4) * mix(smoothstep(.22, .62, n * .7 + m * .3 + .12), .8 + .2 * n, heat) * ends * tip; glow = mix(deep, lit, b) * b; mat = lit * .3; alpha = b * .2 * thick; } // sound: a broad front with no wire inside it, broken by the air unless it is heated
  else { float cell = far * 6. - time * 2., id = floor(cell), q = fract(cell) - .5, o = hash(vec2(id, 3.)), w = v * 1.5, b = 0.; // signs written in the air
    b = max(smoothstep(.09, .04, abs(q + .2)), smoothstep(.09, .04, abs(q - (o - .5) * .5))) * step(abs(w), .4 + .5 * o); b = max(b, smoothstep(.2, .1, abs(w - (o - .5))) * step(abs(q), .3)); b = max(b, smoothstep(.2, .08, abs(abs(w) - 1.2)) * .6); glow = (lit * b * 1.4 + deep * .35 * exp(-v * v * 3.)) * ends; }
  ${SOUND}
  alpha = clamp(alpha * fade, 0., 1.); glow *= gain * fade;
  ${OUT}
}`,
};

/** What a spell leaves on the ground, drawn in polar coordinates; `open` is how far it has spread or been traced. */
export const MARK = {
  vertex: `${NEAR}varying vec2 vAt, vOn; void main() { vAt = position.xz; vOn = (modelMatrix * vec4(position, 1.)).xz; gl_Position = near(viewMatrix * modelMatrix * vec4(position, 1.)); }`,
  fragment: `${HEAD}uniform float points, spin; varying vec2 vAt, vOn;
float line(float d, float w) { return smoothstep(w + fwidth(d), w * .4, abs(d)); }
vec2 turn(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(c * p.x - s * p.y, s * p.x + c * p.y); }
void main() {
  vec2 p = vAt; float r = length(p), a = atan(p.y, p.x) / 6.28318 + .5, alpha = 0.; vec3 mat = vec3(0.), glow = vec3(0.);
  if (r > 1.) discard;
  float n = cloud(vec3(p * .55 + seed, seed + time * .05)), m = cloud(vec3(p * 1.7 - seed, time * .12));
  if (style == 0) { // a sigil that a point of light traces
    float pen = fract(a + seed), told = smoothstep(open * 1.055 + .004, open * 1.055 - .05, pen) * step(.001, open) * (open < .995 ? smoothstep(0., .05, pen) : 1.), tip = open < .995 ? exp(-sq((pen - open) * 34.)) : 0.;
    float l = line(r - .95, .008) + line(r - .86, .005) + line(r - .60, .006);
    float around = max(6., points * 4.), cell = fract(a + time * spin * .03) * around, id = floor(cell), o = hash(vec2(id, points)), o2 = hash(vec2(id, 7.)); vec2 q = vec2((fract(cell) - .5) * 6.28318 * r / around / .075, (r - .73) / .075);
    if (abs(q.y) < 1. && abs(q.x) < .75) { float g = line(q.x + .35 * step(.5, o), .07) + line(q.y - (o - .5) * 1.4, .07) * step(abs(q.x), .5) + line(q.x * .8 + q.y * (o2 > .5 ? 1. : -1.), .07) * step(.35, o2); l += min(1., g) * .9; }
    vec2 s = turn(p, time * spin); if (r < .6) for (float i = 0.; i < points; i++) { float t = i * 6.28318 / points; l += line(dot(s, vec2(cos(t), sin(t))) - .6 * cos(3.14159 * floor((points - 1.) * .5) / points), .006); }
    l = min(1.3, l) * told; float veil = (1. - r) * .1 + exp(-abs(r - .9) * 16.) * .3 + exp(-abs(r - .6) * 20.) * .16;
    glow = lit * l * 1.25 + deep * veil * told + (lit * 1.7 + .12) * tip * (exp(-abs(r - .95) * 40.) + exp(-abs(r - .6) * 40.)) * 1.5; mat = deep * .05; alpha = told * veil * .8 * thick;
  }
  else if (style == 1) { float b = smoothstep(1., .45, r / max(open, .05) + (n - .5) * 1.1 + (m - .5) * .35), v = pow(ridge(vec3(p * 1.3 + seed, time * .04)), 3.); mat = vec3(.014, .011, .012); alpha = b * .78 * thick; glow = burn(min(1., v * .75 * heat)) * v * b * min(1.2, heat); }
  else if (style == 2) { // frost creeps outwards in needles, thin enough to see the stone
    float w = (n - .5) * .5, c = (a + w * .05) * 13., k = abs(fract(c + seed) - .5) * 2., id = floor(c + seed), len = .45 + .55 * hash(vec2(id, 4.)), needle = smoothstep(.34, .0, k * (.35 + r)) * smoothstep(len, len - .3, r), barb = smoothstep(.55, .95, 1. - abs(fract(r * 9. - k * 1.7) - .5) * 2.) * smoothstep(1., .2, k) * smoothstep(len + .05, len - .3, r);
    float veil = smoothstep(.95, .1, r + w), fern = clamp(needle * .8 + barb * .45 + pow(m, 3.) * .5, 0., 1.), on = smoothstep(open, open - .2, r + w * .5); mat = mix(deep * .7 + .06, lit * .4 + .5, fern); alpha = on * veil * (.16 + .5 * fern) * thick; glow = lit * on * veil * (pow(fern, 3.) * .22 + smoothstep(open - .2, open - .03, r + w * .5) * .5 * step(open, .98)); }
  else if (style == 3) { // rings on water
    float reach = smoothstep(open, open - .12, r + (n - .5) * .16), w = sin((r - open) * 30. + (n - .5) * 5.), crest = pow(max(0., w), 5.) * smoothstep(open - .75, open, r), foam = smoothstep(.5, .72, m + crest * .3) * smoothstep(open - .3, open - .04, r); mat = deep; alpha = reach * thick * smoothstep(1., .75, r) * .7; glow = reach * smoothstep(1., .85, r) * (lit * crest * .55 + vec3(.7, .95, 1.) * foam * .45 + lit * pow(ridge(vec3(p * 1.6, time * .16)), 3.) * .22); }
  else if (style == 4) { float ray = pow(cloud(vec3(cos(a * 6.28318) * 1.6, sin(a * 6.28318) * 1.6, time * .12 + seed)), 1.5) * 1.8, reach = smoothstep(open, open - .5, r); glow = (mix(deep, lit, ray * reach) * ray * exp(-r * 1.7) * .85 + lit * exp(-r * r * 22.) * .3) * reach * smoothstep(1., .62, r); }
  else if (style == 5) { float c = ridge(vec3(p * .72 + seed, seed)) * .75 + ridge(vec3(p * 1.9 + seed, .3)) * .33, on = smoothstep(open, open - .2, r + (n - .5) * .4), wide = smoothstep(.7, .86, c) * on, thin = smoothstep(.84, 1., c) * on; mat = vec3(.01); alpha = wide * .75 * thick * smoothstep(1., .7, r); glow = burn(min(1., thin * .55 * heat + .1)) * thin * min(1.2, heat) * smoothstep(1., .75, r) + deep * on * heat * .1; }
  else if (style == 6) { float w = cloud(vec3(turn(p, r * 2.4 - time * .5) * .9, time * .1)), e = r / max(open, .05) + (w - .5) * .5, b = smoothstep(1., .72, e); mat = deep * .12; alpha = b * thick; glow = lit * (smoothstep(.62, .86, e) * smoothstep(1.02, .9, e) * .26 + b * pow(w, 5.) * .5); }
  else if (style == 7) { float d = r - open, w = mix(.3, .05, open) * min(1., 1.7 / max(points, .2)), b = exp(-d * d / (w * w) * (d > 0. ? 26. : 3.)) * smoothstep(.2, .62, n + .16) * smoothstep(1., .9, r); glow = mix(deep, lit, b) * b; mat = lit * .4; alpha = b * .22 * thick; }
  else if (style == 8) { float k = 9., f = abs(fract(a * k) - .5) / k * 6.28318 * r, sag = r + .05 * pow(abs(fract(a * k) - .5) * 2., 2.), l = line(f - 3.14159 / k * r, .007) + line(fract(sag * 7. - .2) / 7. - .07, .006); float on = smoothstep(open, open - .1, r + (n - .5) * .2); mat = lit; alpha = min(1., l) * on * .8 * thick; glow = lit * l * on * .12; }
  else if (style == 10) { // a wave that shows the joints of the paving as it goes by
    vec2 w = vOn * 2.1; float row = floor(w.y + (m - .5) * .16); w.x = w.x * .72 + hash(vec2(row, 3.)); vec2 g = .5 - abs(fract(w + (m - .5) * .16) - .5); float joint = line(min(g.x / .72, g.y), .016), d = r - open, wave = exp(-d * d * (d > 0. ? 1400. : 70.)), wake = step(d, 0.) * exp(d * 2.4);
    glow = (lit * joint * (wave * 1.5 + wake * .5) + mix(deep, lit, .3) * wave * .16) * smoothstep(1., .8, r); mat = deep * .1; alpha = joint * (wave + wake) * .45 * thick * smoothstep(1., .8, r); }
  else if (style == 11) { // the print of a boot that walks towards +z
    vec2 q = p; q.x += .1 * q.y * q.y; float sole = length((q - vec2(.0, .3)) / vec2(.36 - .06 * q.y, .52)), heel = length((q - vec2(.02, -.6)) / vec2(.27, .26)), s = min(sole, heel), in_ = smoothstep(1., .9, s) * smoothstep(open + .05, open - .15, p.y * .5 + .5), tread = smoothstep(.15, .4, abs(fract(q.y * 5.5 + abs(q.x) * .7) - .5)), rimmed = smoothstep(.72, .97, s);
    glow = lit * in_ * (.22 + .5 * rimmed + .45 * tread * (1. - rimmed)) * (.6 + .8 * m) + deep * exp(-max(0., s - 1.) * 5.) * .35 * smoothstep(1., .7, r); mat = deep * .1; alpha = in_ * .55 * thick; }
  else if (style == 12) { // a feather, its quill along z
    float u = p.y * .5 + .5, bow = p.x - .16 * sin(p.y * 1.6), wide = .3 * pow(max(0., sin(min(1., max(0., (u - .16) / .84)) * 3.0)), .7), ax = abs(bow), vane = smoothstep(wide, wide - .05, ax) * step(.16, u), barb = smoothstep(.1, .42, abs(fract((p.y - ax * 1.1) * 7. + step(0., bow) * .5) - .5)), split = smoothstep(.0, .05, abs(p.y - .25 - ax * 1.1)) , quill = smoothstep(.035, .012, ax) * smoothstep(1., .9, u);
    float on = smoothstep(open + .05, open - .12, u) * smoothstep(1., .96, r); glow = (lit * (vane * barb * split * (.3 + .45 * smoothstep(wide * .5, wide, ax)) + quill * .9) + deep * exp(-max(0., ax - wide) * 9.) * .3 * step(.1, u)) * on; mat = deep * .12; alpha = max(vane * split * .6, quill) * on * thick; }
  else if (style == 13) { // moss: clumps that creep over the stone, matt and close to it
    float c1 = cloud(vec3(vOn * 1.5, seed)), c2 = cloud(vec3(vOn * 6., seed + .4)), on = smoothstep(open, open - .3, r + (n - .5) * .9), b = on * smoothstep(.4, .6, c1 + (c2 - .5) * .5) * smoothstep(1., .62, r + (m - .5) * .4); mat = mix(deep, lit, clamp(c2 * 1.5 - .3, 0., 1.)) * (.55 + .6 * c2); alpha = b * .92 * thick; glow = vec3(0.); }
  else if (style == 14) { // a slab that gives, and the wheel under it
    float t = abs(fract(a * 9. + spin * time * .1) - .5) * 2., R = mix(.38, .5, smoothstep(.4, .56, t)), q = max(abs(p.x), abs(p.y)), cog = line(r - R, .022) + line(r - .14, .018), arm = line(abs(fract(a * 4. + spin * time * .1) - .5) / 4. * 6.28318 * r, .02) * step(.14, r) * step(r, .34), plate = line(q - .66, .018) + smoothstep(.05, .03, length(abs(p) - .58)), told = smoothstep(open, open - .25, r);
    glow = (lit * min(1.2, cog + arm + plate) + deep * exp(-abs(q - .66) * 14.) * .5 + deep * smoothstep(R + .02, R - .02, r) * .35) * told; mat = deep * .06; alpha = smoothstep(.7, .66, q) * .6 * told * thick; }
  else { // the board itself folded about a point
    float pull = open * (1. - smoothstep(0., 1., r)); vec2 q = turn(p, pull * 2.2) * (1. + pull * .9) * 3.; vec2 g = abs(fract(q + .5) - .5); float l = line(min(g.x, g.y), .02) + line(r - .96 * open, .008); glow = (lit * min(1., l) + deep * exp(-min(g.x, g.y) * 10.) * .5) * smoothstep(open, open - .12, r) * (.3 + .7 * r + pull) * .58; mat = deep * .05; alpha = smoothstep(open, open - .2, r) * .45 * thick; }
  ${SOUND}
  alpha = clamp(alpha * fade, 0., 1.); glow *= gain * fade;
  ${OUT}
}`,
};

/** Orbs, domes, pillars, ice and the figures that magic takes: any mesh with normals and UVs. */
export const BODY = {
  vertex: `${HEAD}${NEAR}uniform float wob, rough, twist; varying vec3 vN, vV, vP; varying vec2 vUv; varying float vOwn;
#ifdef FIGURE
uniform vec4 foot; // whoever lends their shape: where they stand and how tall they are
#endif
#include <skinning_pars_vertex>
void main() {
  vec3 p = position, n0 = normal; mat4 m = modelMatrix; vOwn = 0.; vUv = uv;
  #include <skinbase_vertex>
  #ifdef USE_SKINNING
    mat4 posed = bindMatrixInverse * (boneMatX * skinWeight.x + boneMatY * skinWeight.y + boneMatZ * skinWeight.z + boneMatW * skinWeight.w) * bindMatrix; p = (posed * vec4(p, 1.)).xyz; n0 = normalize((posed * vec4(n0, 0.)).xyz);
  #endif
  #ifdef USE_INSTANCING
    m = modelMatrix * instanceMatrix; vOwn = fract(float(gl_InstanceID) * .618);
  #endif
  if (wob > 0.) p += n0 * (cloud(p * rough + vec3(0., -time * .5, time * .23 + seed)) - .5) * wob * 2.;
  if (twist != 0.) { float a = twist * uv.y, c = cos(a), s = sin(a); p.xz = vec2(c * p.x + s * p.z, c * p.z - s * p.x); n0.xz = vec2(c * n0.x + s * n0.z, c * n0.z - s * n0.x); }
  vec4 mv = viewMatrix * m * vec4(p, 1.); vP = p; vV = -mv.xyz;
  #ifdef FIGURE
    vP = (m * vec4(p, 1.)).xyz - foot.xyz; vUv = vec2(vP.x + vP.z, vP.y / foot.w);
  #endif
  vN = mat3(viewMatrix) * mat3(m) * (n0 / vec3(dot(m[0].xyz, m[0].xyz), dot(m[1].xyz, m[1].xyz), dot(m[2].xyz, m[2].xyz)));
  gl_Position = near(mv);
}`,
  fragment: `${HEAD}uniform float rim, edge, fill, soft; uniform vec2 tile; varying vec3 vN, vV, vP; varying vec2 vUv; varying float vOwn;
float line(float d, float w) { return smoothstep(w + fwidth(d), w * .4, abs(d)); }
float comb(vec2 p) { p = abs(p); return max(dot(p, vec2(.5, .8660254)), p.x); }
void main() {
  vec3 N = normalize(vN); vec2 uv = vUv; float f = min(1., abs(dot(N, normalize(vV)))), e = pow(max(0., 1. - f), rim), alpha = thick, pat = 0.; vec3 mat = deep, glow;
  float so = abs(open), high = open < 0. ? 1. - uv.y : uv.y, top = so >= 1. ? 1. : smoothstep(so + .02, so - .08, high + (cloud(vec3(uv * vec2(3., 1.), seed)) - .5) * .16), line_ = so >= 1. ? 0. : exp(-abs(high - so) * 26.); // told backwards, it comes undone from below
  if (top + line_ < .004) discard;
  if (style == 0 && soft == 0.) e *= smoothstep(0., .42, f) * 2.4 * smoothstep(.38, .74, cloud(vP * 1.1 + vec3(seed, -time * .5, seed * 2.)) * .65 + cloud(vP * 2.7 + vec3(-seed, time * .8, 0.)) * .35); // a shell of moving air is torn: glass would be a bubble
  if (style == 1) { vec2 q = uv * tile, s = vec2(1., 1.7320508), h = s * .5, a = mod(q, s) - h, b = mod(q - h, s) - h, g = dot(a, a) < dot(b, b) ? a : b; float o = hash(floor((q - g) * 10. + .5)); pat = smoothstep(.41, .485, comb(g)) + .35 * pow(max(0., sin(time * 2.2 + o * 30.)), 6.); }
  else if (style == 2) { vec2 q = uv * tile; float row = floor(q.y); q.x += .5 * mod(row, 2.); vec2 g = vec2(fract(q.x) - .5, fract(q.y)); float d = length(vec2(g.x, g.y * .8 - .1)); pat = smoothstep(.36, .5, d) * smoothstep(.62, .5, d) * step(.12, g.y) + .3 * pow(max(0., sin(time * 2. + row * .7 + uv.x * 12.)), 8.); }
  else if (style == 3) { float s = cloud(vec3(cos(uv.x * 6.28318) * .5, sin(uv.x * 6.28318) * .5, seed + time * .08 - uv.y * .12)), s2 = cloud(vec3(cos(uv.x * 6.28318) * .8, sin(uv.x * 6.28318) * .8, seed - uv.y * .9 + time * .25)); pat = .22 + smoothstep(.25, .9, s) * .55 + smoothstep(.3, 1., s2) * .3; if (soft > 0.) top *= smoothstep(1., .25, uv.y) * smoothstep(-.02, .2, uv.y); }
  else if (style == 4) { // water: dark and clear in its body, veined with light, white and torn where it breaks
    float n = cloud(vec3(uv.x * tile.x * .16, uv.y * tile.y * .1 - time * .35, seed)); vec2 q = uv * tile; pat = pow(ridge(vec3(q * .1 + vec2(0., -time * .1), time * .12 + seed)), 2.4) + .5 * pow(ridge(vec3(q * .26 + vec2(time * .06, 0.), seed)), 3.);
    float crest = uv.y + (n - .5) * .7, foam = smoothstep(.84, 1.02, crest) * smoothstep(.34, .7, pat + n * .5); alpha *= (.26 + .3 * pat + .5 * e + foam * .3) * smoothstep(1.12, .98, crest); mat = mix(deep, vec3(.7, .92, .92), foam * .7); pat = pat * .3 + foam * .22; e *= .4; }
  else if (style == 5) { // the air runs through the solid itself: no seam and no facet shows
    float up = clamp(vP.y, 0., 1.), n = cloud(vec3(vP.x * .55, vP.y * .8 - time * .75, vP.z * .55 + seed)) * .6 + cloud(vec3(vP.x * 1.4, vP.y * 1.9 - time * 1.5, vP.z * 1.4 + seed)) * .4, h = smoothstep(0., .75, (1. - up) * 1.1 + (n - .5) * 2.3 - .22) * smoothstep(.02, .6, f), c = smoothstep(.04, .45, h); glow = burn(h) * c * top; alpha = c * .72 * thick; }
  else if (style == 6) { float vein = ridge(vP * .9 + vOwn), grain = cloud(vP * 2.3 + vOwn); mat = mix(deep * .55, lit * .7, clamp(-.08 + .5 * abs(N.y) + .45 * grain * uv.y + .22 * uv.y, 0., 1.)); pat = pow(vein, 5.) * .6 + smoothstep(.86, 1., uv.y) * .3; alpha *= .34 + .66 * e; e *= .5; pat *= .6; }
  else if (style == 7) { float s = cloud(vec3(uv.x * tile.x + uv.y * 1.6 - time * 1.3, uv.y * tile.y, seed)), s2 = cloud(vec3(uv.x * tile.x * 2. + uv.y * 2.4 - time * 2.1, uv.y * tile.y * 2.2, seed + .4)); pat = smoothstep(.54, .78, s) * .8 + smoothstep(.62, .8, s2) * .7; pat *= smoothstep(0., .2, uv.y) * smoothstep(1., .45, uv.y); alpha *= min(1., pat); }
  else if (style == 8) { vec2 q = uv * tile; vec3 g = abs(fract(vec3(q.x, q.x * .5 + q.y * .866, q.x * .5 - q.y * .866)) - .5); float d = min(g.x, min(g.y, g.z)); pat = line(d, .035) + .5 * exp(-d * 12.) * pow(max(0., sin(time * 3. - uv.y * 9.)), 4.); }
  else if (style == 9) { float w = cloud(vP * 1.6 + vec3(0., -time * .5, seed)); mat = deep * .1; pat = pow(w, 4.) * .9 * (1. - f); }
  else if (style == 10) { float shade = .45 + .55 * abs(N.y * .6 + N.x * .4 + .2), ink = step(.12, uv.x) * step(uv.x, .88) * step(.1, uv.y) * step(uv.y, .9) * smoothstep(.34, .2, abs(fract(uv.y * 11.) - .5)) * step(.3, cloud(vec3(uv.x * 5., floor(uv.y * 11.) * .37, vOwn))); mat = lit * shade * (1. - ink * .72); glow = deep * (ink * .9 + e * .5) * heat; }
  else if (style == 11) { float band = line(uv.y - .12, .012) + line(uv.y - .2, .008) + line(uv.y - .62, .008) + line(uv.y - .7, .012), cell = fract(uv.x * 14.) - .5, o = hash(vec2(floor(uv.x * 14.), 2.)), g = step(abs(uv.y - .66), .025) * (smoothstep(.12, .05, abs(cell)) + smoothstep(.12, .05, abs(cell - (o - .5) * .7))); pat = min(1.2, band + g) + .25 * pow(max(0., N.x * .6 + N.y * .5 + .35), 12.) * 3.; }
  else if (style == 12) { float day = .3 + .7 * clamp(N.y * .7 + N.x * .25 + .35, 0., 1.); mat = mix(deep, lit, day) * (.8 + .4 * cloud(vP * 3. + vOwn)); }
  else if (style == 13) { vec2 g = min(uv, 1. - uv); float d = max(0., min(g.x, g.y)), sheen = smoothstep(.09, .0, abs(uv.x + uv.y * .7 - .85 - .4 * sin(time * 1.1 + vOwn * 6.))); pat = line(d, .011) + .4 * exp(-d * 16.) + sheen * .16; mat = deep * .07; e *= .35; } // a pane: dark within, light along its edges
  else if (style == 14) { float g = ridge(vec3(cos(uv.x * 6.28318) * .5, sin(uv.x * 6.28318) * .5, uv.y * 3.4 + seed)), g2 = cloud(vP * 5. + seed), day = .3 + .7 * clamp(N.y * .7 + N.x * .25 + .35, 0., 1.); mat = mix(deep, lit, day) * (.35 + .9 * g2) * (1. - .7 * smoothstep(.6, .85, g)); e *= .25; } // bark, in plates with clefts between them
  if (style == 7) { glow = lit * pat * (.1 + .32 * fill) * smoothstep(0., .4, f) * top; mat = mix(deep, lit, .65); }
  else if (style != 5 && style != 10) { glow = (lit * (e * edge + pat * (.35 + .65 * fill)) + deep * fill * .5) * (style > 0 && style < 5 && thick < .4 ? mix(.8, .22, f) : 1.); /* whoever wears a shell shows through it */ if (soft > 0.) { float s = pow(f, soft * (style == 0 ? 2. : 1.)) * (style == 0 ? .7 + .6 * cloud(vP * 1.3 + vec3(seed, -time * .9, 0.)) : 1.); glow = (lit * pat * .8 + mix(deep, lit, s) * fill * s) * smoothstep(0., .35, f); alpha *= s; } glow *= top; }
  glow += mix(lit * 1.1 + .06, vec3(1.5, .42, .06), style == 10 ? 0. : heat) * line_ * .8 * (soft > 0. ? f : 1.); alpha = clamp(alpha * top * fade, 0., 1.); glow *= gain * fade;
  ${SOUND}
  ${OUT}
}`,
};
