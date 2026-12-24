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

test('el tablero recupera sus reflejos cuando se pierde el contexto gráfico', async ({page}) => {
  await page.goto('/');
  await page.getByTestId('new-game').click();
  await idle(page);
  const seen = await page.evaluate(async () => {
    const board = (window as any).__aoth.game.board, renderer = board.renderer, gl = renderer.getContext();
    const mean = () => {
      renderer.setRenderTarget(null); renderer.render(board.scene, board.camera);
      const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, px = new Uint8Array(w * h * 4);
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
      return px.reduce((sum, v, i) => i % 4 === 3 ? sum : sum + v, 0) / (w * h * 3);
    };
    const before = mean(), intensity = board.scene.environmentIntensity;
    board.scene.environmentIntensity = 0; const bare = mean(); board.scene.environmentIntensity = intensity;
    const lose = gl.getExtension('WEBGL_lose_context');
    const back = new Promise((done) => renderer.domElement.addEventListener('webglcontextrestored', done, { once: true }));
    lose.loseContext(); await new Promise((r) => setTimeout(r, 200)); lose.restoreContext(); await back;
    await new Promise((r) => setTimeout(r, 1500));
    return { before, bare, after: mean() };
  });
  expect(seen.before - seen.bare).toBeGreaterThan(1); // the reflections do count on this board
  expect(seen.after - seen.bare).toBeGreaterThan((seen.before - seen.bare) * 0.7);
});
