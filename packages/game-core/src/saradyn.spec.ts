import { expect, it } from 'vitest';
import { BLOOD_BOOK, HERO_IDS, UNIT_DEFS, autoplay, createGame, getMap, placeOf, validateMapDef } from './index';

const owners = Object.fromEntries(HERO_IDS.map(id => [id, 'p1']));

it('Rellegar conserva calzada y camino de tierra entre orillas y bosque automáticos', () => {
  const m = getMap('rellegar_rest');
  expect(validateMapDef(m.def)).toEqual([]);
  expect(m.groundAt(5, 13)).toBe('stone');
  expect(m.groundAt(14, 14)).toBe('dirt');
  expect(m.groundAt(4, 12)).toBe('wet');
  expect(m.groundAt(4, 10)).toBe('mud');
  expect(m.groundAt(3, 7)).toBe('forest_floor');
});

it('el Acto I abre a Splig en Rellegar y la escolta en el acólito', () => {
  expect(['rellegar', 'acolito'].map(id => placeOf(BLOOD_BOOK, id).mapId)).toEqual(['rellegar_rest', 'saradyn_escort']);
});

// saradyn_escort has a map of its own since the caravan was redrawn: relief.spec.ts validates it and plays it to the end
it.each([['rellegar_rest', 28, 'splig'], ['saradyn_isle', 0, 'ilvar']] as const)('%s conserva el terreno de Raven Pass y es jugable', (mapId, x, boss) => {
  const m = getMap(mapId), pass = getMap('raven_pass');
  expect(m.def.environment).toEqual(pass.def.environment);
  const soil = m.def.ground!.slice(1, -1).map(row => row.slice(1, -1));
  expect(soil).toEqual(pass.def.ground!.slice(36, 36 + soil.length).map(row => row.slice(x, x + m.width - 2)));
  const game = createGame({ seed: 1, owners, mapId });
  const bosses = Object.values(game.units).filter(u => UNIT_DEFS[u.defId]?.boss);
  expect(bosses.map(u => u.defId)).toEqual([boss]);
  const { state } = autoplay(game, { maxCommands: 3000 });
  for (const b of bosses) expect(state.units[b.id]?.dead).toBe(true);
  expect(state.phase, JSON.stringify([state.round, state.revealedAreas, state.objective])).toBe('victory');
}, 30000);
