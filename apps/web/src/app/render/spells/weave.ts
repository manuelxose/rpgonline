/**
 * The materials of the spells for WebGPURenderer, which does not take GLSL. They are not written twice: the four programs of shaders.ts are read here
 * and told again in nodes, statement by statement, so what is drawn there and what is drawn in WebGL cannot drift apart. Part of the ./gpu chunk.
 * It reads the GLSL those programs are made of and no more; what it does not know it says by name.
 */
import * as THREE from 'three';
import { NodeMaterial, type NodeBuilder } from 'three/webgpu';
import * as TSL from 'three/tsl';
import { LAID } from '../arrival/noise';
import type { Weave } from './kit';

/** A node, or a number not yet turned into one. TSL's own types cannot follow what is only known when the text is read. */
type N = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const T = TSL as unknown as Record<string, N>;

// ------------------------------------------------------------------ reading
type Scope = Map<string, N>;
type Does = (s: Scope) => N;
interface Routine { type: string; takes: { type: string; name: string }[]; does: Does[] }
interface Program { uniform: Map<string, string>; attribute: Map<string, string>; varying: Map<string, string>; routines: Map<string, Routine> }

const TYPES = new Set(['void', 'float', 'int', 'bool', 'vec2', 'vec3', 'vec4', 'mat2', 'mat3', 'mat4']);
const RANK: Record<string, number> = { '||': 1, '&&': 2, '==': 3, '!=': 3, '<': 4, '>': 4, '<=': 4, '>=': 4, '+': 5, '-': 5, '*': 6, '/': 6 };
const SAYS: Record<string, string> = { '||': 'or', '&&': 'and', '==': 'equal', '!=': 'notEqual', '<': 'lessThan', '>': 'greaterThan', '<=': 'lessThanEqual', '>=': 'greaterThanEqual', '+': 'add', '-': 'sub', '*': 'mul', '/': 'div' };
/** Marks where a routine is left before its end: what follows is told as the other branch. */
const LEAVES = Symbol('return');

/** The text without comments, without what three adds to it, and with only the parts meant for `flags`. */
function plain(text: string, flags: Set<string>) {
  const on = [true];
  return text.replace(/\/\*[^]*?\*\//g, '').split('\n').map((line) => {
    const [, word, what] = /^\s*#(\w+)\s*(.*?)\s*$/.exec(line.replace(/\/\/.*/, '')) ?? [];
    if (word === 'ifdef') on.push(on.at(-1)! && flags.has(what!)); else if (word === 'endif') on.pop(); else if (!word && on.at(-1)) return line.replace(/\/\/.*/, '');
    return '';
  }).join('\n');
}

export function read(text: string, flags = new Set<string>()): Program {
  const words = plain(text, flags).match(/\d+\.?\d*(?:e-?\d+)?|\.\d+|[A-Za-z_]\w*|\+\+|--|&&|\|\||[=!<>+\-*/]=|[^\s\w]/g) ?? [];
  let i = 0;
  const peek = (n = 0) => words[i + n], next = () => words[i++]!, is = (w: string) => peek() === w && !!++i;
  const must = (w: string) => { if (!is(w)) throw Error(`spells/weave: expected "${w}" and found "${words.slice(i, i + 6).join(' ')}"`); };
  const out: Program = { uniform: new Map(), attribute: new Map(), varying: new Map(), routines: new Map() };
  const made = (type: string, v: N) => T[type](v).toVar();

  function atom(): Does {
    const w = next();
    if (w === '(') { const e = value(); must(')'); return e; }
    if (w === '-') { const e = after(atom()); return (s) => e(s).negate(); }
    if (w === '!') { const e = after(atom()); return (s) => e(s).not(); }
    if (/^[\d.]/.test(w)) { const v = Number(w), kind = /[.e]/.test(w) ? 'float' : 'int'; return () => T[kind](v); }
    if (peek() !== '(') return (s) => { const v = s.get(w); if (v === undefined) throw Error(`spells/weave: nobody has said what "${w}" is`); return typeof v === 'function' ? v() : v; };
    must('('); const gives: Does[] = [];
    while (!is(')')) { gives.push(value()); is(','); }
    return (s) => {
      const given = gives.map((g) => g(s)), own = out.routines.get(w);
      if (own) return call(own, given, s);
      if (TYPES.has(w)) return T[w](...given);
      const f = BUILT[w]; if (!f) throw Error(`spells/weave: "${w}" is not known here`);
      return f(...given);
    };
  }
  function after(e: Does): Does {
    for (;;) {
      if (is('.')) { const of = e, part = next().replace(/[rgba]/g, (c) => 'xyzw'['rgba'.indexOf(c)]!); e = (s) => of(s)[part]; }
      else if (is('[')) { const of = e, at = Number(next()); must(']'); e = (s) => of(s).element(at); }
      else return e;
    }
  }
  function sum(least = 1): Does {
    let a = after(atom());
    for (let r = RANK[peek()!]; r && r >= least; r = RANK[peek()!]) { const say = SAYS[next()]!, x = a, y = sum(r + 1); a = (s) => { const left = x(s); return left[say](y(s)); }; }
    return a;
  }
  function value(): Does {
    const a = sum();
    if (is('?')) { const b = value(); must(':'); const c = value(); return (s) => T['select'](a(s), b(s), c(s)); }
    const w = peek()!;
    if (w === '=') { next(); const b = value(); return (s) => { const v = b(s); a(s).assign(v); return v; }; }
    if (/^[+\-*/]=$/.test(w)) { next(); const say = SAYS[w[0]!]!, b = value(); return (s) => { const v = b(s), t = a(s); t.assign(t[say](v)); return t; }; }
    return a;
  }
  /** One statement, or several between braces, as what is to be done in order. */
  function block(): Does[] { if (!is('{')) return statement(); const all: Does[] = []; while (!is('}')) all.push(...statement()); return all; }
  function statement(): Does[] {
    const w = peek()!;
    if (is(';')) return [];
    if (w === '{') { const all = block(); return [(s) => { run(all, new Map(s)); }]; }
    if (is('if')) {
      must('('); const when = value(); must(')'); const yes = block(), no = is('else') ? block() : null, leaves = yes.at(-1) as N;
      const does: N = (s: Scope, rest?: () => void) => { const f = T['If'](when(s), () => { run(yes, new Map(s)); }); if (no || rest) f.Else(() => { if (no) run(no, new Map(s)); rest?.(); }); }; // each branch has names of its own
      does[LEAVES] = !!leaves?.[LEAVES]; return [does];
    }
    if (is('for')) { // for (float i = 0.; i < n; i++), the only one they use
      must('('); const type = next(), name = next(); must('='); const from = value(); must(';'); must(name); const condition = next(), to = value(); must(';'); must(name); must('++'); must(')'); const body = block();
      return [(s) => { T['Loop']({ type, name, start: from(s), end: to(s), condition }, (at: Record<string, N>) => { run(body, new Map(s).set(name, at[name])); }); }];
    }
    if (is('return')) { if (is(';')) { const does: N = () => {}; does[LEAVES] = true; return [does]; } const e = value(); must(';'); return [(s) => s.set(' result', e(s))]; }
    if (is('discard')) { must(';'); return [() => T['Discard']()]; }
    if (TYPES.has(w)) {
      const type = next(), all: Does[] = [];
      do { const name = next(), e = is('=') ? value() : null; all.push((s) => s.set(name, made(type, e ? e(s) : 0))); } while (is(','));
      must(';'); return all;
    }
    const e = value(); must(';'); return [e];
  }

  while (peek()) {
    const w = next();
    if (w === 'uniform' || w === 'attribute' || w === 'varying') { if (peek() === 'sampler3D') { next(); next(); must(';'); continue; } const type = next(); do out[w].set(next(), type); while (is(',')); must(';'); continue; }
    const name = next(), takes: Routine['takes'] = []; must('(');
    while (!is(')')) { takes.push({ type: next(), name: next() }); is(','); }
    out.routines.set(name, { type: w, takes, does: block() });
  }
  return out;

  /** Written out where it is called, each thing it is given in a variable of its own: nothing is worked out twice, nor inside a branch and then used outside of it. */
  function call(r: Routine, given: N[], s: Scope) {
    const own: Scope = new Map(s.get(' world') as Scope); r.takes.forEach((p, k) => own.set(p.name, made(p.type, given[k])));
    run(r.does, own); return own.get(' result').toVar();
  }
}
/** `s`: what every routine of the program may name. */
function begin(p: Program, s: Scope) { const main: Scope = new Map(s); s.set(' world', s); main.set(' world', s); run(p.routines.get('main')!.does, main); }
function run(all: Does[], s: Scope) {
  all.every((does, k) => { if ((does as N)[LEAVES] && does.length) { (does as N)(s, () => run(all.slice(k + 1), s)); return false; } does(s); return true; });
}

// ------------------------------------------------------------------ what GLSL brings with it
const NOT_A_NUMBER = (v: N) => T['floatBitsToUint'](v).bitAnd(T['uint'](0x7f800000)).equal(T['uint'](0x7f800000)); // endless ones too; compared with itself it could be taken for granted
let air: THREE.Data3DTexture;
const BUILT: Record<string, (...a: N[]) => N> = {
  textureLod: (_, p) => T['texture3D'](air, p).level(0),
  smoothstep: (a, b, x) => { const t = x.sub(a).div(b.sub(a)).clamp(0, 1).toVar(); return t.mul(t).mul(T['float'](3).sub(t.mul(2))); }, // WGSL only promises it from the lower to the higher, and here half of them fall
  mod: (x, y) => x.sub(y.mul(x.div(y).floor())), // and its % keeps the sign of what is divided
  isnan: NOT_A_NUMBER, isinf: NOT_A_NUMBER,
  ...Object.fromEntries(['abs', 'any', 'atan', 'clamp', 'cos', 'cross', 'dot', 'exp', 'floor', 'fract', 'fwidth', 'length', 'max', 'min', 'mix', 'normalize', 'pow', 'sign', 'sin', 'sqrt', 'step'].map((n) => [n, (...a: N[]) => T[n](...a)])),
};

/** All it can tell of what GLSL has. */
export const KNOWN = [...TYPES, ...Object.keys(BUILT)];

// ------------------------------------------------------------------ telling
interface Told { vertex: N; fragment: N }
const told = new Map<string, Told>();
/** Both stages of a program. The nodes ask each material for its own numbers, so all that share a program share what it is compiled to. */
function tell(program: { vertex: string; fragment: string }, figure: boolean, sample: Record<string, THREE.IUniform>): Told {
  const key = `${figure}${program.fragment}`, known = told.get(key); if (known) return known;
  const uniforms = (p: Program): Scope => new Map([['air', null] as [string, N], ...[...p.uniform].map(([name, type]) => [name, T['materialReference'](`uniforms.${name}.value`, (sample[name]?.value as THREE.Color | undefined)?.isColor ? 'color' : type)] as [string, N])]);
  const varyings = (p: Program): [string, N][] => [...p.varying].map(([name, type]) => [name, T['varyingProperty'](type, name)]);
  const vertex = T['Fn']((builder: NodeBuilder) => {
    const copies = !!(builder.object as THREE.InstancedMesh).isInstancedMesh, p = read(program.vertex, new Set([figure && 'FIGURE', copies && 'USE_INSTANCING'].filter((x): x is string => !!x))), s = uniforms(p), at = T['vec4'](0).toVar();
    for (const [name, type] of p.attribute) s.set(name, T['attribute'](name, type));
    for (const [name, v] of varyings(p)) s.set(name, v);
    s.set('position', T['positionLocal']).set('normal', T['normalLocal']).set('uv', () => T['uv']()).set('viewMatrix', T['cameraViewMatrix']).set('projectionMatrix', T['cameraProjectionMatrix']).set('modelMatrix', T['modelWorldMatrix']);
    if (copies) s.set('instanceMatrix', T['referenceAttribute']('instanceMatrix', 'mat4')).set('gl_InstanceID', T['int'](T['instanceIndex']));
    begin(p, s.set('gl_Position', at)); return at;
  })();
  const fragment = T['Fn'](() => {
    const p = read(program.fragment), s = uniforms(p), color = T['vec4'](0).toVar();
    for (const [name, v] of varyings(p)) s.set(name, v.toVar()); // some are changed on the way
    begin(p, s.set('gl_FragColor', color)); return color;
  })();
  const both = { vertex, fragment }; told.set(key, both); return both;
}

/** Bent by its bones and nothing else: where each copy stands is the program's own business. */
class Woven extends NodeMaterial {
  uniforms: Record<string, THREE.IUniform> = {};
  override setupPosition(builder: NodeBuilder): N { const o = builder.object as THREE.SkinnedMesh; if (o.isSkinnedMesh) T['skinning'](o); return T['positionLocal']; }
}

export const weave: Weave = (program, uniforms, { solid, figure }) => {
  air = uniforms['air']!.value as THREE.Data3DTexture;
  const m = new Woven(), { vertex, fragment } = tell(program, figure, uniforms);
  Object.assign(m, LAID, { depthWrite: solid, side: THREE.DoubleSide, forceSinglePass: true, fog: false, lights: false, uniforms }); m.vertexNode = vertex; m.fragmentNode = fragment;
  return m;
};
