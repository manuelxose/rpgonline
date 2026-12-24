import { describe, expect, it } from 'vitest';
import { Tweener } from './tween';

describe('Tweener', () => {
  it('quien se retira del tablero no deja a nadie esperando su animación', async () => {
    const tw = new Tweener(), seen: number[] = [];
    const falling = (async () => { await tw.run(2, (k) => { seen.push(k); }); await tw.run(1, (k) => { seen.push(k); }); })();
    tw.update(0.1);
    tw.finish();
    await falling; // the second leg starts after its owner has gone
    expect(seen.at(-1)).toBe(1);
    expect(tw.busy).toBe(false);
  });
});
