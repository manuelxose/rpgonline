// Coverage matrix of the hero animations: registry + rules + what the laboratory really played.
//   node art/scripts/hero-lab.mjs            plays every card in /dev/animation-lab (dev server running) → docs/art/qa/heroes/lab.json
//   npx tsx tools/animation-matrix.ts        writes docs/art/MATRIZ-ANIMACION.md
import { readFileSync, writeFileSync } from 'node:fs';
import { ABILITIES, HEROES, ROSTER, createGame, type HeroId } from '../packages/game-core/src/index';
import { CASTS, CLIP_STANCE, LOOKS, stanceOf, type Stance } from '../apps/web/src/app/render/art/archetypes';
import { CLIPS } from '../apps/web/src/app/render/art/clips';

interface Row { hero: HeroId; ability: string; expected: string; played: string[]; events: string[]; ms: number; error: string }
const QA = 'docs/art/qa/heroes/';
const rows: Row[] = JSON.parse(readFileSync(QA + 'lab.json', 'utf8'));
/** Verdicts of the independent review: per hero, and per clip or card where something is wrong. */
const review: { heroes: Record<string, string>; notes: Record<string, string>; multiplayer: string[] } = JSON.parse(readFileSync(QA + 'review.json', 'utf8'));
const SHEET: Record<string, string> = { orsen: 'Avric', ismere: 'Leoric', nilo: 'Tumbo', vesna: 'Ravaella', torvald: 'Grisban', runa: 'Ashrian', aldous: 'Rendiel', liss: 'Jain', kerra: 'Tinashi', sabeth: 'Viuda Tarha', ingrith: 'Syndrael', jarek: 'Orkell' };

const stance = (h: HeroId): Stance => stanceOf(createGame({ seed: 1, heroes: [h], owners: {} }).units[h]!.equipment.weapon);
const used = new Map<string, Set<string>>();
for (const r of rows) if (r.expected) (used.get(r.expected) ?? used.set(r.expected, new Set()).get(r.expected)!).add(r.ability);
const times = (clip: string) => { const c = CLIPS[clip]!; return [c.hits && `impacto ${c.hits.join(', ')}`, c.swing && `estela ${c.swing.join('–')}`, c.steps && 'pasos'].filter(Boolean).join('; ') || '—'; };

const out = [
  '# Matriz de cobertura de animación', '',
  'Generada con `npx tsx tools/animation-matrix.ts` a partir del registro, las reglas y lo que el laboratorio ha jugado de verdad. No se edita a mano.', '',
  '- **Clip:** «propio» si solo lo usa esa carta; «compartido» si otras cartas usan el mismo gesto. Un clip compartido no cuenta como animación única.',
  '- Las cartas de mazo, que se compran con experiencia, y las de armas encontradas se jugaron con el arma de su clase en un héroe del arquetipo; cualquiera del mismo arquetipo puede usarlas.',
  '- **Navegador:** la carta se jugó con el motor real en `/dev/animation-lab` y se vio sonar el clip esperado.',
  '- **Pasivas y reacciones:** el motor las dispara solo cuando toca (`specialization.spec.ts`); el laboratorio enseña lo que se ve en ese momento. Una pasiva no tiene gesto: solo su nombre y su marca.',
  '- **Multijugador:** la carta se jugó con dos navegadores en la misma sala. Las demás usan el mismo camino de código, pero no se han probado así.',
  '- Fuente de todos los clips: `art/scripts/hero_clips.py` → `art/blender/heroes/hero_clips.blend` → `characters/hero-clips.glb`.', '',
  '## Resumen', '',
];
const heroesOf = (h: HeroId) => rows.filter((r) => r.hero === h);
const failed = rows.filter((r) => r.error);
out.push(`- Cartas jugadas: **${rows.length}** entre ${new Set(rows.map((r) => r.hero)).size} héroes; con fallo: **${failed.length}**.`);
out.push(`- Clips en la biblioteca: **${Object.keys(CLIPS).length}**. Gestos distintos usados por estas cartas: **${used.size}**, de los que ${[...used.values()].filter((s) => s.size === 1).length} son propios de una sola carta.`);
const never = Object.keys(CASTS).filter((a) => !rows.some((r) => r.ability === a));
out.push(`- Cartas con entrada en el registro que el laboratorio no ha jugado: ${never.length ? never.map((a) => ABILITIES[a]?.name ?? a).join(', ') : 'ninguna'}.`, '');

for (const h of ROSTER) {
  const s = stance(h);
  out.push(`## ${HEROES[h]!.name} (\`${h}\`)`, '', `Ficha: ${SHEET[h] ?? 'héroe original'} · postura \`${s}\` · figura \`characters/${LOOKS[h].stand ?? h}.glb\`${LOOKS[h].stand ? ' **(prestada)**' : ''} · revisión: ${review.heroes[h] ?? 'sin revisar'}`, '',
    '| Carta | Reglas | Clip | Eventos (s) | Efecto | Sonido | Navegador | Multijugador | Defectos |', '|---|---|---|---|---|---|---|---|---|');
  for (const r of heroesOf(h)) {
    if (!r.expected) { out.push(`| ${ABILITIES[r.ability]!.name} \`${r.ability}\` | pasiva | sin gesto | — | marca | — | ${r.error ? '✗ ' + r.error : '✓'} | no probada | ${review.notes[r.ability] ?? '—'} |`); continue; }
    const c = CASTS[r.ability], others = [...used.get(r.expected)!].filter((a) => a !== r.ability);
    const own = CLIP_STANCE[r.expected] ? '' : ' de todas las posturas';
    out.push(`| ${ABILITIES[r.ability]!.name} \`${r.ability}\` | ${r.error && !r.played.length ? 'fallo' : 'jugable'} | \`${r.expected}\` ${others.length ? `compartido con ${others.map((a) => ABILITIES[a]!.name).join(', ')}` : 'propio'}${own} | ${times(r.expected)} | ${[c?.proj, c?.burst].filter(Boolean).join(' + ') || (CLIPS[r.expected]!.swing ? 'estela' : '—')} | ${c?.sfx ?? '—'} | ${r.error ? '✗ ' + r.error : '✓'} | ${review.multiplayer.includes(r.ability) ? '✓' : 'no probada'} | ${review.notes[r.ability] ?? review.notes[r.expected] ?? '—'} |`);
  }
  out.push('');
}
writeFileSync('docs/art/MATRIZ-ANIMACION.md', out.join('\n'));
console.log(rows.length, 'cartas,', failed.length, 'con fallo');
