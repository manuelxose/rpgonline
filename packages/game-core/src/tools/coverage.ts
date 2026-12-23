// The coverage matrix of docs/objetos/MATRIZ.md, counted from the catalogue itself: type × act × trade × what it is for × price × where it comes from.
import { ABILITIES, FAMILIES, FAMILY_NAME, ITEMS, POOLS, RELIC_ROWS, ROLES, THEMES, artOf, marketDeck, oddsOf, stateOf, weaponCard, type Family, type ItemDef, type Shelf } from '../index';
import type { Effect, Op } from '../content/effects';

const SHELF: Record<Shelf, [string, number]> = { melee: ['Cuerpo a cuerpo', 18], ranged: ['A distancia', 10], channel: ['Canalizadores', 12], defence: ['Defensas', 12], accessory: ['Accesorios', 12], utility: ['Utilitarios', 6] };
const ROLE = { warrior: 'Guerrero', scout: 'Explorador', mage: 'Mago', healer: 'Sanador' };
const THEME: Record<(typeof THEMES)[number], string> = { forge: 'forja', bone: 'hueso', crystal: 'cristal', root: 'raíces', marsh: 'ciénaga', ruin: 'ruinas', ash: 'ceniza', ice: 'hielo', fire: 'fuego', light: 'luz', shadow: 'sombras' };
/** What a card is for: an entry counts once in each job it does. */
const JOBS: [string, Op[], (i: ItemDef) => boolean][] = [
  ['Daño y penetración', ['damage', 'pierce', 'harm', 'edge', 'reroll'], (i) => !!(i.mods?.meleeDice || i.mods?.rangedDice || i.mods?.magicDice) || !!weaponCard(i.id)],
  ['Control', ['status', 'slow', 'push', 'pull', 'drain'], (i) => !!weaponCard(i.id)?.applies],
  ['Protección', ['armor', 'shield', 'guard', 'stand'], (i) => !!(i.mods?.defenseDice || i.mods?.maxHp || i.defense?.length || i.resist?.length)],
  ['Curación y limpieza', ['heal', 'cleanse', 'bless'], (i) => !!(i.use?.heal || i.use?.cleanse || i.mods?.healBonus)],
  ['Aguante y acciones', ['rest', 'act', 'refund', 'recharge'], (i) => !!i.mods?.stamina],
  ['Movimiento', ['move', 'blink'], (i) => !!i.mods?.speed],
  ['Exploración y botín', ['reveal', 'gold'], () => false],
];
const does = (i: ItemDef, ops: Op[]) => (i.fx ?? []).some((e) => ops.some((o) => e.do[o] !== undefined));
const spread = (e: Effect) => ['ally', 'allies'].includes(e.to ?? 'self');
const table = (head: string[], rows: (string | number)[][]) => [`| ${head.join(' | ')} |`, `|${head.map((_, k) => (k ? '---:|' : '---|')).join('')}`, ...rows.map((r) => `| ${r.join(' | ')} |`)].join('\n');

export function coverage(): string {
  const acts = [1, 2] as const, wares = acts.map((a) => [...new Set(marketDeck(a))].map((id) => ITEMS[id]!)), units = acts.map((a) => marketDeck(a).length), both = wares.flat();
  const shelf = (s: Shelf) => (i: ItemDef) => (FAMILIES[s] as readonly string[]).includes(i.family ?? '');
  const n = (a: 0 | 1, f: (i: ItemDef) => boolean) => wares[a]!.filter(f).length, pair = (f: (i: ItemDef) => boolean) => [n(0, f), n(1, f)];
  const prices = (l: ItemDef[]) => (l.length ? `${Math.min(...l.map((i) => i.price!))}–${Math.max(...l.map((i) => i.price!))}` : '—');
  const chest = [...new Set(Object.values(POOLS).flatMap((p) => p.entries.flatMap((e) => e.item ?? [])))], sold = new Set(both.map((i) => i.id));
  const all = [...both.map((i) => i.id), ...chest.filter((id) => !sold.has(id)), ...RELIC_ROWS.map((r) => r.id)];
  const fam = (Object.values(FAMILIES).flat() as Family[]).map((f) => ({ f, l: wares.map((w) => w.filter((i) => i.family === f)) }));
  return `# Matriz de cobertura del catálogo

> Generada con \`pnpm items matrix\` a partir de los datos del juego. No se edita a mano.

## Definiciones y ejemplares

${table(['Origen', 'Definiciones', 'Ejemplares'], [
    ['Mercado del Acto I', wares[0]!.length, units[0]!], ['Mercado del Acto II', wares[1]!.length, units[1]!],
    ['Solo en cofres', chest.filter((id) => !sold.has(id)).length, '—'], ['Reliquias', RELIC_ROWS.length, `${RELIC_ROWS.length * 2} caras`],
  ])}

## Tipo × acto

${table(['Tipo', 'Previsto por acto', 'Acto I', 'Acto II', 'Precio I', 'Precio II'], (Object.keys(SHELF) as Shelf[]).map((s) => [SHELF[s][0], SHELF[s][1], ...pair(shelf(s)), prices(wares[0]!.filter(shelf(s))), prices(wares[1]!.filter(shelf(s)))]))}

## Tipo × oficio

Cada carta cuenta en todos los oficios que pueden llevarla.

${table(['Tipo', ...ROLES.flatMap((r) => [`${ROLE[r]} I`, `${ROLE[r]} II`])], (Object.keys(SHELF) as Shelf[]).map((s) => [SHELF[s][0], ...ROLES.flatMap((r) => pair((i) => shelf(s)(i) && (i.roles?.includes(r) ?? true)))]))}

## Función × acto

Una carta que hace varias cosas cuenta en todas.

${table(['Función', 'Acto I', 'Acto II', 'Solo en cofres', 'Reliquias (héroes)'], JOBS.map(([name, ops, also]) => { const f = (i: ItemDef) => does(i, ops) || also(i); return [name, ...pair(f), chest.filter((id) => !sold.has(id) && f(ITEMS[id]!)).length, RELIC_ROWS.filter((r) => f(ITEMS[r.id]!)).length]; }).concat([['Ayuda a otros', ...pair((i) => !!i.fx?.some(spread) || !!i.use), chest.filter((id) => !sold.has(id) && ITEMS[id]!.fx?.some(spread)).length, RELIC_ROWS.filter((r) => r.hero.fx?.some(spread)).length]]))}

## Coste

${table(['Precio', 'Acto I', 'Acto II'], [[0, 75], [76, 125], [126, 200], [201, 275], [276, 400]].map(([a, b]) => [a ? `${a + 24}–${b}` : `Hasta ${b}`, ...pair((i) => i.price! >= a! && i.price! <= b!)]))}

## Materia

${table(['Materia', 'Acto I', 'Acto II', 'Reliquias'], THEMES.map((t) => [THEME[t], ...pair((i) => i.theme === t), RELIC_ROWS.filter((r) => r.theme === t).length]))}

## Familias

${table(['Familia', 'Acto I', 'Acto II', 'Precio', 'Oficios'], fam.filter((x) => x.l.flat().length).map(({ f, l }) => [FAMILY_NAME[f][0], l[0]!.length, l[1]!.length, prices(l.flat()), [...new Set(l.flat().flatMap((i) => i.roles ?? []))].map((r) => ROLE[r].toLowerCase()).join(', ') || 'todos']))}

Sin representación en el mercado: ${fam.filter((x) => !x.l.flat().length).map((x) => FAMILY_NAME[x.f][0].toLowerCase()).join(', ') || 'ninguna'}.

## Bolsas de cofre

${table(['Bolsa', 'Acto', 'Reparto', 'Se rellena', 'Resultados', 'Ejemplares', 'Con objeto', 'Vacío'], Object.values(POOLS).map((p) => [p.es, p.act, p.mode === 'bag' ? 'bolsa sin reposición' : 'pesos', p.reset === 'act' ? 'cada acto' : p.reset === 'mission' ? 'cada misión' : 'nunca', p.entries.length, p.mode === 'bag' ? p.entries.reduce((k, e) => k + (e.qty ?? 0), 0) : '—', ...[(e: { kind: string }) => ['item', 'itemAndGold', 'shop', 'resource'].includes(e.kind), (e: { kind: string }) => e.kind === 'empty'].map((f) => `${(oddsOf(p).filter((o) => f(o.entry)).reduce((k, o) => k + o.chance, 0) * 100).toFixed(1)} %`)]))}

## Reliquias

${table(['Papel', 'Parejas', 'Heraldo', 'Grupo', 'Encuentro'], (['offence', 'defence', 'support', 'field', 'command', 'events'] as const).map((k, j) => { const l = RELIC_ROWS.filter((r) => r.role === k); return [['Ofensiva', 'Defensa', 'Apoyo', 'Campo y control', 'Mando y tropas', 'Progresión y sucesos'][j]!, l.length, ...(['herald', 'group', 'field'] as const).map((s) => l.filter((r) => r.hollow.scope === s).length)]; }))}

## Estado

${table(['Estado', 'Entradas'], [...(['DRAFT', 'VALIDATED', 'BALANCED', 'GAMEPLAY_READY'] as const).map((s) => [s, all.filter((id) => stateOf(id) === s).length]), ...(['ART_READY', 'ART_PENDING'] as const).map((s) => [s, all.filter((id) => artOf(id) === s).length])])}

Cartas de arma con su propia tirada: ${both.filter((i) => ABILITIES[`w_${i.id}`]).length}.
`;
}
