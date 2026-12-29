import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, afterNextRender, inject, viewChild } from '@angular/core';
import { SettingsService } from '../core/settings';

const ART = { w: 1672, h: 941 };
/** Painting and maps, cut by art/scripts/citadel_motion.py, in the order of the sampler uniforms. */
const MAPS = ['citadel', 'citadel-plate', 'citadel-cloth', 'citadel-flow', 'citadel-light'];
const SAMPLERS = ['uArt', 'uPlate', 'uCloth', 'uFlow', 'uLight', 'uNoise'];

/**
 * Where the painting sits on screen, as the still background underneath (.menu-screen): as wide as the window, so
 * nobody is cut at the sides; above and below it is cropped or fades to black. Only upright windows crop the sides.
 * Returns the art coordinates of the top left corner and the size of the screen, where 1 is the whole painting.
 */
export function frame(width: number, height: number): [number, number, number, number] {
  const k = Math.max(width / ART.w, (height * 0.72) / ART.h), w = ART.w * k, h = ART.h * k;
  return [((w - width) * 0.8) / w, (h - height) / 2 / h, width / w, height / h];
}

const VERTEX = `#version 300 es
out vec2 at;
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  at = vec2(p.x, 1. - p.y);
  gl_Position = vec4(p * 2. - 1., 0., 1.);
}`;

// Distances are pixels of the painting, so every position below can be read off the image.
const FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D uArt, uPlate, uCloth, uFlow, uLight, uNoise;
uniform vec4 uView;
uniform float t;
in vec2 at;
out vec4 result;
const vec2 SIZE = vec2(${ART.w}., ${ART.h}.);
const vec2 CRYSTAL = vec2(1321., 463.), SUN = vec2(1426., 508.);

float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  return texture(uNoise, (i + f * f * (3. - 2. * f) + .5) / 256.).r;
}
float fbm(vec2 p) { return noise(p) * .53 + noise(p * 2.07 + 17.) * .28 + noise(p * 4.31 + 5.) * .19; }
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

/** Sparks that rise from the fires: one per cell of a grid that climbs. */
vec3 embers(vec2 px, float cell, float speed, float size, float halo) {
  px += vec2(sin(t * .7 + px.y * .013) * 14. + t * cell * .06, t * speed);
  vec2 id = floor(px / cell);
  float r = hash(id), life = .5 + .5 * sin(t * (1.5 + 3. * r) + r * 40.);
  vec2 c = (id + .2 + .6 * vec2(hash(id + 3.), hash(id + 9.))) * cell;
  float d = length((px - c) * vec2(1., .72));
  float on = step(.62 - halo * .35, r) * life;
  return (vec3(1., .62, .22) * smoothstep(size, 0., d) * 1.5 + vec3(1., .3, .05) * exp(-d * d / (size * size * 7.)) * .35) * on;
}

void main() {
  // the camera breathes
  vec2 drift = vec2(sin(t * .11), sin(t * .083 + 1.)) * .002;
  vec2 place = uView.xy + at * uView.zw, uv = (place - .5) * .995 + .5 + drift, px = uv * SIZE;
  vec4 light = texture(uLight, uv), cloth = texture(uCloth, uv);
  float heroes = light.b;

  // ---- wall, fires and floor
  vec2 heat = vec2(noise(px * vec2(.075, .05) + vec2(3., t * 2.6)), noise(px * vec2(.06, .04) + vec2(40., t * 2.1))) - .5;
  vec2 shift = heat * vec2(11., 15.) * light.r;
  float rocks = max(smoothstep(0., 26., 548. + (px.y - 826.) * 1.5 - px.x), smoothstep(0., 20., px.x - 1672. + (px.y - 846.) * 1.9) * step(846., px.y));
  float water = smoothstep(808., 824., px.y) * (1. - rocks) * (1. - smoothstep(.2, .6, heroes));
  float depth = clamp((px.y - 806.) / 135., 0., 1.);
  float ripple = noise(vec2(px.x * .010 + t * .12, px.y * .085 - t * .55)) + noise(vec2(px.x * .024 - t * .2, px.y * .19 - t * .9)) - 1.;
  shift += vec2(ripple * (3. + 9. * depth), ripple * 1.8) * water;
  vec3 back = texture(uPlate, (px + shift) / SIZE).rgb;

  float spurt = noise(vec2(px.x * .06, px.y * .035 + t * 2.9)) * noise(vec2(px.x * .11 + 9., px.y * .06 + t * 4.3));
  back *= 1. + light.r * (spurt * 2.8 - .42);
  back += vec3(1., .46, .1) * smoothstep(.22, .62, spurt) * light.r * .95;
  back += back * smoothstep(.25, .9, dot(back, vec3(.4))) * water * max(ripple, -.4) * 1.5;

  // moonlight: shafts that come and go across the windows and the haze
  float high = smoothstep(470., 300., px.y);
  float moon = clamp((min(back.g, back.b) - back.r) * 2.2, 0., 1.) * high;
  float shaft = noise(vec2((px.x + px.y * .55) * .017 + t * .05, t * .11)) * .65 + noise(vec2((px.x + px.y * .55) * .043 - t * .07, t * .16 + 8.)) * .35;
  back *= 1. + moon * (shaft - .47) * 1.2;
  back += vec3(.05, .2, .22) * moon * smoothstep(.5, .85, shaft) * .6;

  // magic: the staff pulses, and every blue spark of the painting with it
  float pulse = .62 + .25 * sin(t * 2.3) + .22 * noise(vec2(t * 7., 2.));
  vec2 c = px - CRYSTAL;
  float near = length(c);
  float blue = clamp((back.b - max(back.r, back.g * 1.02)) * 2.6, 0., 1.);
  float charged = blue * step(1110., px.x) * step(px.x, 1372.);
  back *= 1. + charged * (noise(vec2(px.x * .03 + floor(t * 11.) * 3.7, px.y * .03)) * 1.5 - .6) * smoothstep(0., 60., near) * step(px.y, 806.);
  back *= 1. + charged * (pulse - .7) * .9;

  // the saint's halo: a glint that goes round
  vec2 s = px - SUN;
  float ring = smoothstep(26., 32., length(s)) * smoothstep(80., 62., length(s)) * clamp((back.r - back.b) * 2.5, 0., 1.);
  float turn = .5 + .5 * cos(atan(s.y, s.x) - t * .7), across = .5 + .5 * cos(atan(s.y, s.x) * 2. + t * .45);
  back *= 1. + ring * (pow(turn, 10.) * .95 + pow(across, 14.) * .5 - .12);

  // mist climbs the stairs behind the heroes
  float mist = fbm(vec2(px.x * .0042 + t * .035, px.y * .0085 + t * .022) + fbm(px * .003 - t * .02) * 1.3);
  float band = smoothstep(395., 640., px.y) * smoothstep(850., 770., px.y);
  vec3 air = mix(vec3(.30, .46, .50), vec3(.62, .36, .17), clamp(light.g * 1.1, 0., .75));
  back = mix(back, air, smoothstep(.42, .86, mist) * band * .48 * (1. - heroes));

  // ---- cloth and hair: waves that are born where the cloth hangs and run to its free edge
  vec4 flow = texture(uFlow, uv);
  vec2 dir = normalize(flow.rg * 2. - 1. + 1e-4), side = vec2(-dir.y, dir.x);
  float kind = flow.b, away = cloth.b * 420., q = dot(px, side);
  float k = mix(.034, .105, kind), w = mix(1.75, 4.1, kind);
  float gust = .5 + .75 * noise(vec2(px.x * .0021 + t * .33, t * .19)) ;
  float phase = away * k - t * w + q * k * .42 + noise(px * .006) * 2.4;
  float second = phase * 1.87 - t * w * .35 + 1.7, third = away * k * 3.3 - t * w * 2.1 + q * k * 1.4;
  float swing = sin(phase) * .6 + sin(second) * .28 + sin(third) * .12 + sin(t * .62 + px.x * .006) * .45;
  float travel = cloth.g * gust;
  vec2 move = (side * swing + dir * (cos(phase) * .34 + cos(second) * .16)) * travel * mix(13.5, 9., kind);
  vec2 from = (px - move) / SIZE;
  float a = texture(uCloth, from).r * (1. - smoothstep(.3, .85, heroes - cloth.r));
  vec3 front = texture(uArt, from).rgb;
  float slope = cos(phase) * .62 + cos(second) * .34 + cos(third) * .16;
  front *= 1. + slope * travel * .34;  // folds catch the light as they pass
  float gold = clamp((front.r - front.b * 1.35) * 2., 0., 1.) * clamp((front.g - front.r * .45) * 5., 0., 1.);
  front += front * gold * pow(.5 + .5 * sin(away * .03 + q * .012 - t * 1.1), 16.) * min(1., cloth.g * 6.) * .9;
  vec3 col = mix(back, front, a);

  // ---- light that falls on everything
  float flick = noise(vec2(px.x * .006 + t * 5.2, px.y * .006)) * .6 + noise(vec2(px.y * .004 + 30., t * 11.)) * .4;
  col *= 1. + light.g * (flick - .48) * .62;
  col += vec3(.035, .10, .34) * exp(-near / 62.) * pulse * 1.15;

  // lightning around the crystal, struck again eight times a second
  for (int i = 0; i < 3; i++) {
    float seed = floor(t * 8. + float(i) * .37) + float(i) * 19.;
    float angle = hash(vec2(seed, 1.)) * 6.283, reach = 34. + 48. * hash(vec2(seed, 5.));
    vec2 d = vec2(cos(angle), sin(angle));
    float along = dot(c, d), off = dot(c, vec2(-d.y, d.x)) - (noise(vec2(along * .13, seed * 7.)) - .5) * 26. * smoothstep(0., 24., along);
    float bolt = step(8., along) * smoothstep(reach, reach * .35, along) * step(.55, hash(vec2(seed, 8.)));
    col += (vec3(.55, .78, 1.) * smoothstep(1.5, 0., abs(off)) + vec3(.06, .2, .8) * exp(-abs(off) * .35) * .5) * bolt;
  }

  // a thin veil over the wet floor, sparks and dust
  float veil = fbm(vec2(px.x * .0035 - t * .05, px.y * .012 + t * .015) + 50.);
  col = mix(col, air * .8, smoothstep(.5, .9, veil) * smoothstep(740., 830., px.y) * smoothstep(941., 850., px.y) * .3);
  col += embers(px, 92., 34., 1.9, light.g) + embers(px + 400., 150., 58., 2.6, light.g) * .9 + embers(px * 1.0 + 900., 58., 19., 1.2, light.g) * .6;
  vec2 m = px + vec2(t * 5., -t * 3.5);
  vec2 cell = floor(m / 46.);
  float mote = smoothstep(1.5, 0., length(m - (cell + .2 + .6 * vec2(hash(cell), hash(cell + 7.))) * 46.)) * step(.7, hash(cell + 2.));
  col += vec3(.35, .75, .78) * mote * (.5 + .5 * sin(t + hash(cell) * 30.)) * (moon * .8 + high * .12);

  vec2 end = smoothstep(0., .07, vec2(place.y, 1. - place.y));
  result = vec4(mix(vec3(.035, .039, .051), col, end.x * end.y), 1.);
}`;

/** The title painting, alive: wind in capes, hair and banners, fire, mist, moonlight and wet stone. One full-screen shader. */
@Component({
  selector: 'aoth-menu-scene',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: '<canvas #canvas aria-hidden="true"></canvas><i></i>',
  styles: `
    :host { position: fixed; inset: 0; z-index: 0; pointer-events: none; }
    canvas, i { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0; transition: opacity 1.2s; }
    canvas.ready, canvas.ready + i { opacity: 1; }
    i { background: linear-gradient(90deg, #040608f5, #08080bbd 24%, #0405092b 45%, transparent 64%); } /* as .menu-screen, for the text */
  `,
})
export class MenuSceneComponent {
  private canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  private settings = inject(SettingsService);
  private stop = () => {};
  private gone = false;

  constructor() {
    inject(DestroyRef).onDestroy(() => { this.gone = true; this.stop(); });
    // without WebGL 2, or if a map is missing, the still painting of the background remains
    afterNextRender(() => void this.start(this.canvas().nativeElement).catch((e) => console.warn('[menu] still background:', e)));
  }

  private async start(canvas: HTMLCanvasElement) {
    const images = await Promise.all(MAPS.map(async (name) => { const i = new Image(); i.src = `art/${name}.webp`; await i.decode(); return i; }));
    if (this.gone) return;
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance' });
    if (!gl) return;
    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(shader) ?? 'shader');
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    gl.useProgram(program);

    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); // the maps are numbers, not colours
    SAMPLERS.forEach((name, unit) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      const image = images[unit], picture = unit < 2;
      if (image) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB8, gl.RGB, gl.UNSIGNED_BYTE, image);
      else gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 256, 256, 0, gl.RED, gl.UNSIGNED_BYTE, crypto.getRandomValues(new Uint8Array(65536)));
      if (picture) gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, picture ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
      if (image) for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, gl.CLAMP_TO_EDGE);
      gl.uniform1i(gl.getUniformLocation(program, name), unit);
    });

    const view = gl.getUniformLocation(program, 'uView'), time = gl.getUniformLocation(program, 't');
    let request = 0, first = 0, last = 0, slow = 0, detail = 1, frames = 0;
    const draw = (now: number) => {
      request = requestAnimationFrame(draw);
      first ||= now;
      // a machine that cannot keep up gets fewer pixels, never fewer effects
      slow = now - last > 30 && now - last < 400 ? slow + 1 : Math.max(0, slow - 1);
      if (slow > 40 && detail > 0.4) { detail *= 0.75; slow = 0; }
      last = now;
      const { clientWidth: w, clientHeight: h } = canvas;
      if (!w || !h) return;
      if (frames > 3 && +document.documentElement.style.getPropertyValue('--title-lit') < .01 && canvas.closest('.arriving')) return; // ready, and still under the loading screen
      frames++;
      const k = Math.min(devicePixelRatio, 2200 / w) * Math.min(1, this.settings.s.renderScale) * detail;
      const pw = Math.round(w * k), ph = Math.round(h * k);
      if (canvas.width !== pw || canvas.height !== ph) { canvas.width = pw; canvas.height = ph; gl.viewport(0, 0, pw, ph); }
      gl.uniform4f(view, ...frame(w, h));
      gl.uniform1f(time, (now - first) / 1000 + 20);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      canvas.classList.add('ready');
    };
    this.stop = () => { cancelAnimationFrame(request); gl.getExtension('WEBGL_lose_context')?.loseContext(); };
    canvas.addEventListener('webglcontextlost', () => { cancelAnimationFrame(request); canvas.classList.remove('ready'); });
    request = requestAnimationFrame(draw);
  }
}
