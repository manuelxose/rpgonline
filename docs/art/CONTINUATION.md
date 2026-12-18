# Continuación — M03-B

1. `pnpm dev` levanta el juego en 4200 y el servidor en 2567. Si ya están en marcha, se reutilizan.
2. Las figuras se revisan en `http://localhost:4200/dev/art-studio?kind=<figura>&view=full|face|back|table`.
3. En partida, `window.__aoth.board` (solo en desarrollo) da acceso a la escena y a `renderer.info`.
4. Las texturas se regeneran con `python art/scripts/environment.py`.
5. Las verificaciones están en pausa por petición del usuario. Cuando las autorice, ejecutar pruebas, compilación, E2E, validación de activos y revisión visual. Registrar los errores completos.
6. Al terminar cada subhito, actualizar `art/progress.json` y `docs/art/ART-PROGRESS.md` y crear un commit local.

La [entrega local](ENTREGA-M03B.md) recoge los cambios de miniaturas, mesa y combate. El siguiente paso es M03B-21. El nuevo pergamino y el equipo dinámico quedan fuera de las capturas anteriores.

Personajes realistas (M04): estado por puertas en `kael/ESTADO.md`; siguiente paso, cerrar la puerta D de Kael con la 3.ª revisión y afinar E; después G (presupuesto en navegador con `kael_export.py` y `bench.mjs`). Entorno: `pnpm blender art/scripts/art_doctor.py`; texturas de biblioteca: `python -B art/scripts/library.py sync`.
