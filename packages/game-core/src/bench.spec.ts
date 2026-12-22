// Every effect of every item and of both faces of every relic, set off on a real board (bench.ts).
import { afterAll, describe, expect, it } from 'vitest';
import { ITEMS } from './content/items';
import { RELICS } from './content/relics';
import { unregisterMap } from './map';
import { rehearse } from './bench';

afterAll(() => { unregisterMap('bench'); unregisterMap('bench_ledge'); });
describe('each effect answers when it should, and only then', () => {
  const worn = Object.values(ITEMS).filter((i) => i.fx?.length);
  it.each(worn.map((i) => i.id))('%s', (id) => expect(rehearse({ id })).toEqual([]));
  it.each(Object.values(RELICS).filter((r) => r.hollow.fx?.length).map((r) => r.id))('the other face of %s', (id) => expect(rehearse({ id, hollow: true })).toEqual([]));
});
