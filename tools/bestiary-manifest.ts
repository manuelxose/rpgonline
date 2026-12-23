// Manifest and coverage table of the bestiary: inventory + rules + what is really on disk.
//   npx tsx tools/bestiary-manifest.ts        writes docs/art/bestiary/README.md and docs/art/bestiary/manifest.json
//   npx tsx tools/bestiary-manifest.ts --check  fails if a figure claims more than its files show
// Verdicts and measured frames live in docs/art/bestiary/review.json: the independent review writes them, never this tool.
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { ABILITIES, ENEMIES, type DieType } from '../packages/game-core/src/index';
import { BESTIARY, type Beast } from '../apps/web/src/app/render/art/bestiary';
import { SHEETS, REFS } from './bestiary-sheets';

type Verdict = 'PASS' | 'PARTIAL' | 'BLOCKED';
interface Review { verdict: Verdict; note: string }
const DOCS = 'docs/art/bestiary/', MODELS = 'apps/web/public/assets/models/characters/', ART = 'apps/web/public/art/';
const review: Record<string, Review> = existsSync(DOCS + 'review.json') ? JSON.parse(readFileSync(DOCS + 'review.json', 'utf8')) : {};
const DICE: Record<DieType, string> = { ivory: 'marfil', crimson: 'carmesí', amber: 'ámbar', ash: 'ceniza', steel: 'acero', obsidian: 'obsidiana' } as Record<DieType, string>;
const STATES: Record<string, string> = { poisoned: 'Envenenado', immobilized: 'Inmovilizado', weakened: 'Debilitado', burning: 'Ardiendo' };

interface Gltf { nodes: { name?: string }[]; meshes: { primitives: { indices: number; attributes: Record<string, number>; material: number }[] }[]; accessors: { count: number }[]; animations?: { name: string }[]; skins?: { joints: number[] }[]; materials?: { pbrMetallicRoughness?: { baseColorTexture?: unknown; metallicRoughnessTexture?: unknown }; normalTexture?: unknown }[]; images?: { mimeType: string; bufferView: number }[]; bufferViews: { byteLength: number }[] }
export const glb = (id: string): Gltf => { const b = readFileSync(`${MODELS}${id}.glb`); return JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString()); };

export function measure(id: string) {
  const path = `${MODELS}${id}.glb`;
  if (!existsSync(path)) return null;
  const g = glb(id), prims = g.meshes.flatMap((m) => m.primitives);
  return { path, kb: Math.round(statSync(path).size / 1024), triangles: prims.reduce((n, p) => n + g.accessors[p.indices]!.count / 3, 0), vertices: prims.reduce((n, p) => n + g.accessors[p.attributes['POSITION']!]!.count, 0),
    draws: prims.length, bones: Math.max(0, ...(g.skins ?? []).map((s) => s.joints.length)), clips: (g.animations ?? []).map((a) => a.name), textures: g.images?.length ?? 0,
    pbr: !!g.materials?.some((m) => m.pbrMetallicRoughness?.baseColorTexture && m.pbrMetallicRoughness.metallicRoughnessTexture && m.normalTexture) };
}

/** What §12 of the brief asks for, checked on disk. */
const evidence = (id: string, look = id) => ({
  modelo: existsSync(`${MODELS}${id}.glb`), fuente: existsSync(`art/scripts/bestiary/${SHEETS[id]?.source ?? id.replace(/_captain$/, '')}.py`), retrato: existsSync(`${ART}unit-${look}.webp`),
  vistas: existsSync(`${DOCS}${id}/turnaround.webp`), clips: existsSync(`${DOCS}${id}/clips.webp`), cinematica: existsSync(`${DOCS}${id}/cinematic.webp`), juego: existsSync(`${DOCS}${id}/game.webp`),
});

export function rows() {
  return Object.entries(BESTIARY as Record<string, Beast>).flatMap(([id, b]) => (b.captain ? [id, `${id}_captain`] : [id]).map((fig) => {
    const m = measure(fig), e = evidence(fig, id), missing = Object.entries(e).filter(([, ok]) => !ok).map(([k]) => k);
    if (m && !(m.pbr && m.bones && m.clips.length >= 26)) missing.push('materiales, esqueleto o clips');
    const asked = review[fig]?.verdict ?? 'PARTIAL', verdict: Verdict = !e.modelo ? 'BLOCKED' : missing.length && asked === 'PASS' ? 'PARTIAL' : asked;
    return { id: fig, def: ENEMIES[id]!, beast: b, model: m, evidence: e, missing, verdict, note: review[fig]?.note ?? 'Sin revisión independiente todavía.' };
  }));
}

const attack = (id: string) => { const a = ABILITIES[id]!; return `${a.name} (${[a.dice?.map((d) => DICE[d]).join(' + '), a.range > 1 && `alcance ${a.range}`, a.pierce && `perforante ${a.pierce}`, a.applies && STATES[a.applies.status]].filter(Boolean).join(', ') || 'apoyo'})`; };

function write() {
  const all = rows(), by = (v: Verdict) => all.filter((r) => r.verdict === v).length;
  const out = ['# Bestiario de ASHES', '',
    'Generado con `npx tsx tools/bestiary-manifest.ts` a partir del inventario, las reglas y los archivos que hay en disco. No se edita a mano: las fichas de diseño están en `tools/bestiary-sheets.ts` y los veredictos en `review.json`.', '',
    'Cada figura se esculpe con `pnpm blender art/scripts/bestiary/build.py <id>`: volumen, malla, UV, texturas horneadas, esqueleto, clips, GLB, `.blend` y láminas. No interviene ningún servicio de pago ni ningún modelo ajeno; la anatomía humana parte de la base CC0 de MPFB.', '',
    `**${all.length} figuras** en el juego: ${by('PASS')} PASS, ${by('PARTIAL')} PARTIAL, ${by('BLOCKED')} BLOCKED.`, '',
    '- **PASS** exige modelo, materiales, esqueleto, clips, integración, retrato, láminas y captura en el juego, además del visto bueno de la revisión independiente.', '- El tamaño «inventario» está confirmado en las referencias; «reglas» es el que el juego ya usaba; «propuesta» es nuestro y está pendiente de confirmar.', '',
    '## Cobertura del inventario', '', '| Referencia | Figura propia | Id | Variantes | Huella | Triángulos | Clips | Estado |', '|---|---|---|---|---|---|---|---|'];
  for (const [ref, r] of Object.entries(REFS)) {
    if (!r.id) { out.push(`| ${ref} | ${r.note} | — | — | — | — | — | PENDIENTE |`); continue; }
    const mine = all.filter((x) => x.beast.ref === ref);
    if (!mine.length) { const m = measure(r.id), d = ENEMIES[r.id]!; out.push(`| ${ref} | ${d.name}, ${d.title} | \`${r.id}\` | ${r.note} | ${r.cells} | ${m ? m.triangles.toLocaleString('es-ES') : '—'} | ${m?.clips.length ?? '—'} | ${m ? 'YA EN EL JUEGO' : 'BLOCKED'} |`); continue; }
    const [a] = mine; out.push(`| ${ref} | [${a!.def.name}, ${a!.def.title}](#${a!.id}) | \`${a!.id}\` | ${mine.length > 1 ? mine.slice(1).map((x) => (x.id.endsWith('_captain') ? 'capitán' : `\`${x.id}\``)).join(', ') : r.note ?? '—'} | ${a!.beast.cells.join('×')} (${a!.beast.from}) | ${a!.model?.triangles.toLocaleString('es-ES') ?? '—'} | ${a!.model?.clips.length ?? '—'} | ${mine.map((x) => x.verdict).join(' / ')} |`);
  }
  out.push('', '## Fichas', '');
  for (const r of all) {
    const s = SHEETS[r.id], d = r.def, cap = r.id.endsWith('_captain'), m = r.model;
    out.push(`<a id="${r.id}"></a>`, '', `### ${d.name}, ${d.title}${cap ? ' (capitán)' : ''} · \`${r.id}\``, '');
    if (r.evidence.cinematica) out.push(`![${d.name}](${r.id}/cinematic.webp)`, '');
    if (!cap) out.push(`*${d.lore}*`, '');
    out.push(`- **Referencia:** ${r.beast.ref}. **Papel:** ${d.role}. **Huella:** ${r.beast.cells.join('×')} (${r.beast.from}).`);
    if (s) out.push(`- **Anatomía y silueta:** ${s.shape}`, `- **Materiales y paleta:** ${s.surface}`, `- **Equipo:** ${s.gear}`);
    if (!cap) out.push(`- **En las reglas:** vida ${d.maxHp}${d.hpPerHero ? ` + ${d.hpPerHero} por héroe` : ''}, movimiento ${d.movement}, defensa ${d.defense.map((x) => DICE[x]).join(' + ') || 'ninguna'}. ${d.abilities.map(attack).join('; ')}.`);
    if (m) out.push(`- **Modelo:** [\`${r.id}.glb\`](../../../${m.path}), ${m.triangles.toLocaleString('es-ES')} triángulos, ${m.bones} huesos, ${m.clips.length} clips, ${m.draws} ${m.draws > 1 ? 'dibujados' : 'dibujado'}, ${m.kb.toLocaleString('es-ES')} KB.`);
    out.push(`- **Láminas:** ${[['vistas', 'turnaround'], ['clips', 'clips'], ['cinemática', 'cinematic'], ['en el juego', 'game']].map(([n, f]) => (existsSync(`${DOCS}${r.id}/${f}.webp`) ? `[${n}](${r.id}/${f}.webp)` : `~~${n}~~`)).join(' · ')}.`);
    out.push(`- **Estado:** ${r.verdict}. ${r.note}${r.missing.length ? ` Falta: ${r.missing.join(', ')}.` : ''}`, '');
  }
  writeFileSync(DOCS + 'README.md', out.join('\n'));
  writeFileSync(DOCS + 'manifest.json', JSON.stringify(all.map((r) => ({ id: r.id, ref: r.beast.ref, name: r.def.name, title: r.def.title, role: r.def.role, cells: r.beast.cells, cellsFrom: r.beast.from, ...r.model, clips: r.model?.clips, evidence: r.evidence, verdict: r.verdict })), null, 1) + '\n');
  console.log(`${all.length} figuras: ${by('PASS')} PASS, ${by('PARTIAL')} PARTIAL, ${by('BLOCKED')} BLOCKED`);
}

if (process.argv.includes('--check')) {
  const bad = rows().filter((r) => review[r.id]?.verdict === 'PASS' && r.verdict !== 'PASS');
  for (const r of bad) console.error(`${r.id}: PASS sin ${r.missing.join(', ')}`);
  process.exitCode = bad.length ? 1 : 0;
} else write();
