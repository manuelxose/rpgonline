// Manifest and coverage table of the bestiary: inventory + rules + what is really on disk.
//   npx tsx tools/bestiary-manifest.ts        writes docs/art/bestiary/README.md and docs/art/bestiary/manifest.json
//   npx tsx tools/bestiary-manifest.ts --check  fails if a figure claims more than its files show
// Verdicts and measured frames live in docs/art/bestiary/review.json: the independent review writes them, never this tool.
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { ABILITIES, BEASTS, ENEMIES, type BeastSheet, type DieType } from '../packages/game-core/src/index';
import { ALL_BEASTS } from '../apps/web/src/app/render/art/bestiary';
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
  return Object.entries(ALL_BEASTS).flatMap(([id, b]) => (b.captain ? [id, `${id}_captain`] : [id]).map((fig) => {
    const m = measure(fig), e = evidence(fig, id), missing = Object.entries(e).filter(([, ok]) => !ok).map(([k]) => k);
    if (m && !(m.pbr && m.bones && m.clips.length >= 26)) missing.push('materiales, esqueleto o clips');
    const asked = review[fig]?.verdict ?? 'PARTIAL', verdict: Verdict = !e.modelo ? 'BLOCKED' : missing.length && asked === 'PASS' ? 'PARTIAL' : asked;
    return { id: fig, def: ENEMIES[id]!, beast: b, model: m, evidence: e, missing, verdict, note: review[fig]?.note ?? 'Sin revisión independiente todavía.' };
  }));
}

const attack = (id: string) => { const a = ABILITIES[id]!; return `${a.name} (${[a.dice?.map((d) => DICE[d]).join(' + '), a.range > 1 && `alcance ${a.range}`, a.pierce && `perforante ${a.pierce}`, a.applies && STATES[a.applies.status]].filter(Boolean).join(', ') || 'apoyo'})`; };

/** An action of the expansion as the rules resolve it (packages/game-core/src/beasts.ts), field by field. */
function card(b: BeastSheet): string {
  const r = b.act.rule, turn = 'en su turno', rounds = (n: number) => (n === 1 ? 'hasta su próximo turno' : `${n} rondas`);
  const row = (when: string, lasts: string, on: string, limit: string, events: string, shown: string) =>
    `disparador ${when}; duración ${lasts}; coste ${r.kind === 'trait' ? 'ninguno' : '1 de sus 2 acciones'}; objetivo ${on}; límite ${limit}; eventos ${events}; en pantalla ${shown}`;
  switch (r.kind) {
    case 'zone': {
      const blow = r.mark === 'blow' || r.mark === 'charge';
      return row(turn, r.lasts ? `${r.lasts + 1} rondas` : rounds(1), `${r.cells > 1 ? `hasta ${r.cells} casillas` : 'una casilla'} a ${r.range}${r.on ? ' con agua' : ''}${r.line ? ' en línea' : ''}`,
        `una marca suya de cada clase a la vez; cada figura la sufre una sola vez${r.once ? '; se gasta al pisarla' : ''}${blow ? '; resolverla le ocupa el turno entero' : ''}; nunca tapa una salida`, `\`marks\`${blow ? ', `attack`' : ['harm', 'surge', 'spike'].includes(r.mark) ? ', `damage`' : ''}`,
        `casillas ${blow ? 'rojas con aviso' : ['harm', 'surge', 'spike'].includes(r.mark) ? 'naranjas' : ['toll', 'mud', 'chill', 'snare', 'duel'].includes(r.mark) ? 'moradas' : 'doradas'}, texto al pasar el cursor y crónica`);
    }
    case 'aid': return row(turn, r.gift === 'mend' ? 'inmediata' : r.gift === 'ward' ? '2 rondas o hasta absorber' : 'una activación', `${r.count ?? 1} aliado${(r.count ?? 1) > 1 ? 's' : ''} a la vista a ${r.range}`, r.charges ? `${r.charges} vez por partida` : 'no se acumula sobre la misma figura', r.gift === 'mend' ? '`heal`' : r.gift === 'ward' ? '`status`, `log`' : '`log`', 'crónica y estado de la figura');
    case 'self': return row(turn, 'hasta su próximo turno', 'ella misma', 'no se acumula', '`log`, `status`', 'crónica y estado de la figura');
    case 'dash': return row(turn, 'inmediata', `un héroe al final de ${r.way === 'leap' ? 'un salto' : 'una carrera recta'} de ${r.range}`, 'avanza y golpea en la misma acción; no cruza figuras ni terreno mortal', '`moved`, `attack`', 'movimiento, dados y crónica');
    case 'plunge': case 'recall': return row(r.kind === 'plunge' ? 'en su turno, dentro del agua' : 'en su turno, con un reflejo dejado antes', 'inmediata', `una casilla libre a ${r.range}`, 'su bloque entero debe caber', '`moved`', 'movimiento y crónica');
    case 'perch': return row(turn, '3 rondas', 'la casilla que ocupa', 'una a la vez', '`marks`', 'casilla dorada y crónica');
    case 'snort': return row('en su turno, con una marca propia en el suelo', 'inmediata', 'su propia marca', 'la apaga y da un paso', '`marks`, `moved`', 'la casilla se apaga; crónica');
    case 'breach': return row('en su turno, junto a un barril, zarzas o un derrumbe', 'inmediata', 'un obstáculo contiguo', 'uno por acción', '`object`', 'el obstáculo se rompe; crónica');
    case 'sluice': return row('en su turno, junto a la palanca de una esclusa', 'hasta que alguien la mueva', 'la esclusa del mapa', 'solo donde la misión tiene esclusa', '`log`, el agua cambia', 'el agua sube; crónica');
    case 'threat': return row(turn, 'hasta su próximo turno', 'un héroe contiguo', 'una presa a la vez', '`log`', 'crónica');
    case 'trait': return row('siempre', 'permanente', 'según el texto', 'no gasta acción', 'los del ataque', 'texto de la carta y crónica');
  }
}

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
    if (!mine.length) { const m = measure(r.file ?? r.id), d = ENEMIES[r.id]!; out.push(`| ${ref} | ${d.name}, ${d.title} | \`${r.id}\` | ${r.note} | ${r.cells} | ${m ? m.triangles.toLocaleString('es-ES') : '—'} | ${m ? m.clips.length || 'los de los héroes' : '—'} | ${m ? 'YA EN EL JUEGO' : 'BLOCKED'} |`); continue; }
    const [a] = mine; out.push(`| ${ref} | [${a!.def.name}, ${a!.def.title}](#${a!.id}) | \`${a!.id}\` | ${mine.length > 1 ? mine.slice(1).map((x) => (x.id.endsWith('_captain') ? 'capitán' : `\`${x.id}\``)).join(', ') : r.note ?? '—'} | ${a!.beast.cells.join('×')} (${a!.beast.from}) | ${a!.model?.triangles.toLocaleString('es-ES') ?? '—'} | ${a!.model?.clips.length ?? '—'} | ${mine.map((x) => x.verdict).join(' / ')} |`);
  }
  out.push('', '## Cobertura de la ampliación', '', '| Entrada | Figura propia | Id | Huella | Triángulos | Clips | Estado |', '|---|---|---|---|---|---|---|');
  for (const r of all.filter((x) => !x.beast.ref.startsWith('REF'))) out.push(`| ${r.beast.ref} | [${r.def.name}, ${r.def.title}](#${r.id}) | \`${r.id}\` | ${r.beast.cells.join('×')} | ${r.model?.triangles.toLocaleString('es-ES') ?? '—'} | ${r.model?.clips.length ?? '—'} | ${r.verdict} |`);
  out.push('', '## Fichas', '');
  for (const r of all) {
    const s = SHEETS[r.id], d = r.def, cap = r.id.endsWith('_captain'), m = r.model;
    out.push(`<a id="${r.id}"></a>`, '', `### ${d.name}, ${d.title}${cap ? ' (capitán)' : ''} · \`${r.id}\``, '');
    if (r.evidence.cinematica) out.push(`![${d.name}](${r.id}/cinematic.webp)`, '');
    if (!cap) out.push(`*${d.lore}*`, '');
    out.push(`- **Referencia:** ${r.beast.ref}. **Papel:** ${d.role}. **Huella:** ${r.beast.cells.join('×')} (${r.beast.from}).`);
    if (s) out.push(`- **Anatomía y silueta:** ${s.shape}`, `- **Materiales y paleta:** ${s.surface}`, `- **Equipo:** ${s.gear}`);
    if (!cap) out.push(`- **En las reglas:** vida ${d.maxHp}${d.hpPerHero ? ` + ${d.hpPerHero} por héroe` : ''}, movimiento ${d.movement}, defensa ${d.defense.map((x) => DICE[x]).join(' + ') || 'ninguna'}. ${d.abilities.map(attack).join('; ')}.`);
    const b = BEASTS[r.id];
    if (b) out.push(`- **${b.act.name[0]}:** ${b.act.text[0]} (${card(b)})`, `- **${b.trait.name[0]}:** ${b.trait.text[0]}`, `- **Amenaza:** ${b.hall ? `encuentro propio; vida ${b.hp.join(' / ')} (Acto I / II), ×1,25 con 3 héroes y ×1,5 con 4` : `coste ${b.cost.join(' / ')} y vida ${b.hp.join(' / ')} (normal y capitán, Acto I; normal y capitán, Acto II)`}. **Lugares:** ${b.biomes.join(', ')}.`);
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
