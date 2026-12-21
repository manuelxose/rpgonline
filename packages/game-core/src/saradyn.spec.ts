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

it.each(['rellegar', 'acolito'])('Acto I · %s conserva el terreno de Raven Pass y es jugable', id => {
  const mapId = placeOf(BLOOD_BOOK, id).mapId!;
  const m = getMap(mapId), pass = getMap('raven_pass');
  expect(m.def.environment).toEqual(pass.def.environment);
  const x = id === 'rellegar' ? 28 : 0;
  const soil = m.def.ground!.slice(1, -1).map(row => row.slice(1, -1));
  expect(soil).toEqual(pass.def.ground!.slice(36, 36 + soil.length).map(row => row.slice(x, x + m.width - 2)));
  const game = createGame({ seed: 1, owners, mapId });
  const bosses = Object.values(game.units).filter(u => UNIT_DEFS[u.defId]?.boss);
  expect(bosses.map(u => u.defId)).toEqual([id === 'rellegar' ? 'splig' : 'ilvar']);
  const { state } = autoplay(game, { maxCommands: 3000 });
  expect(state.units[bosses[0]!.id]?.dead).toBe(true);
  expect(state.phase, JSON.stringify([state.round, state.revealedAreas, state.objective])).toBe('victory');
}, 30000);
