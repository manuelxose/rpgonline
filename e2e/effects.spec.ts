import { expect } from '@playwright/test';
import {idle, view, test } from './helpers';

test('la bandeja WebGL respeta las treinta y seis caras y no modifica la partida', async ({page}) => {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto('/');
  await page.getByTestId('new-game').click();
  await idle(page);
  const revision = (await view(page))!.revision;
  const visible = await page.evaluate(async () => {
    const {game} = (window as any).__aoth;
    const tray = game.tray;
    const faces = [];
    for (let face = 0; face < 6; face++) {
      const dice = ['ivory','crimson','amber','ash','steel','obsidian'].map(die => ({die, face}));
      await tray.roll([{rolls:dice.slice(0,3),group:'attack'},{rolls:dice.slice(3),group:'defense'}], 0);
      for (const mesh of tray.dice) {
        mesh.updateMatrix();
        const m = mesh.matrix.elements;
        const heights = [m[1],-m[1],m[5],-m[5],m[9],-m[9]];
        const up = heights.indexOf(Math.max(...heights));
        faces.push(up === face && mesh.material[up].emissiveIntensity > 0);
      }
    }
    return faces;
  });
  expect(visible).toEqual(Array(36).fill(true));
  expect((await view(page))!.revision).toBe(revision);
  expect(errors).toEqual([]);
});
