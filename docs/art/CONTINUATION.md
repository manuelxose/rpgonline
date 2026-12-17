# Continuación — M03-B

1. `pnpm dev` levanta el juego en 4200 y el servidor en 2567. Si ya están en marcha, se reutilizan.
2. Las figuras se revisan en `http://localhost:4200/dev/art-studio?kind=<figura>&view=full|face|back|table`.
3. En partida, `window.__aoth.board` (solo en desarrollo) da acceso a la escena y a `renderer.info`.
4. Las texturas se regeneran con `python art/scripts/environment.py`.
5. Verificación mínima en `apps/web`: `npx vitest run --config vitest.config.mts` y `npx tsc --noEmit -p tsconfig.app.json`. Ignorar TS6059, que ya existía.
6. Al terminar cada subhito, actualizar `art/progress.json` y `docs/art/ART-PROGRESS.md` y crear un commit local.

**Siguiente paso:** props al nivel de la sillería (puertas, rejas, cofres, sarcófagos, estatuas). Después, segunda pasada a Varkhul y al bruto, y luego M03B-12.

**Riesgos abiertos:** no hay build de producción ni E2E desde que empezó el rediseño. Una pieza que anime su propia transformación sin `live()` quedará fusionada y estática.
