import { expect, it } from 'vitest';
import { BLOOD_BOOK, HERO_IDS, autoplay, createGame, getMap, placeOf } from './index';

const owners = Object.fromEntries(HERO_IDS.map(id => [id, 'p1']));

it.each(['rellegar', 'acolito'])('Acto I · %s conserva el terreno de Raven Pass y es jugable', id => {
  const mapId = placeOf(BLOOD_BOOK, id).mapId!;
  const m = getMap(mapId), pass = getMap('raven_pass');
  expect(m.def.environment).toEqual(pass.def.environment);
  const x = id === 'rellegar' ? 28 : 0;
  const soil = m.def.ground!.slice(1, -1).map(row => row.slice(1, -1));
  expect(soil).toEqual(pass.def.ground!.slice(36, 36 + soil.length).map(row => row.slice(x, x + m.width - 2)));
  const { state } = autoplay(createGame({ seed: 1, owners, mapId }), { maxCommands: 3000 });
  expect(state.phase, JSON.stringify([state.round, state.revealedAreas, state.objective])).toBe('victory');
}, 30000);
