---
name: ashes-art-pipeline
description: Producir, exportar e integrar arte 3D de ASHES con Blender (sin interfaz) y validarlo dentro del juego en el navegador. Usar al crear o cambiar figuras GLB, texturas, salas o al medir rendimiento de arte.
---

# Pipeline de arte de ASHES

Blender y los generadores de imagen son herramientas de producción offline. El juego solo consume lo que hay en `apps/web/public/assets`. Nunca se instala Blender, Python ni modelos de IA en el servidor ni en el equipo del jugador.

## Entorno

- Blender 5.3 en `C:/Program Files/Blender Foundation/Blender 5.3`. `pnpm blender <script.py> [args]` (`tools/blender.mjs`) lo localiza, lo lanza sin interfaz con `--factory-startup` y devuelve código de salida 1 si el script falla. Para otra ruta, definir `BLENDER_EXE`.
- Los scripts con `bpy` se ejecutan con el Python de Blender, que ya trae NumPy. Los demás (`environment.py`, `validate_assets.py`) usan el Python del sistema con NumPy y Pillow.
- Servidor de desarrollo: `pnpm dev` (cliente 4200, servidor 2567). Si ya responde en 4200, reutilizarlo.

## Etapas

| Etapa | Herramienta |
|---|---|
| Concepto | `art/campaign/prompts.json` + `campaign-art.mjs`; láminas en `art/scripts/illustration-source` |
| Modelado, materiales, animación | `characters.py` (paleta y silueta), `character_mesh.py` (esculpido), `character_motion.py` (26 clips) |
| Exportación GLB | `character_glb.write_glb`: glTF 2.0 compacto, color por vértice, sin texturas |
| Comprobación en Blender | `pnpm blender art/scripts/character_import.py` importa los 11 GLB y verifica huesos, clips, pesos y normales. Con `--save` guarda `.blend` editables en `art/blender/characters` |
| Proyecto Blender | `pnpm blender art/scripts/blender_project.py` reúne las 11 figuras en `art/blender/ashes.blend` (colecciones Héroes/Enemigos/Jefes, clips `<figura>_<clip>`, luces y cámara). Regenerable desde los GLB |
| Inventario | `python -B art/scripts/validate_assets.py` (`--check` sin escribir) actualiza `art/manifests/assets.json` |
| Integración | `render/art/character.ts` carga `/assets/models/characters/<figura>.glb` |
| Validación en el juego | Ver abajo. Un render de Blender nunca da una figura por terminada |

Regenerar una figura: `pnpm blender art/scripts/characters.py kael` (unos 20 s). La salida es determinista: si no se toca el generador, el GLB sale idéntico byte a byte.

## Validación en el navegador (obligatoria por hito artístico)

1. Estudio: `http://localhost:4200/dev/art-studio?kind=<figura>&view=full|face|back|table`. `node art/scripts/validate_studio.mjs` recorre sus pestañas y guarda capturas en `test-results/art-studio`.
2. Rendimiento: `node art/scripts/bench.mjs` mide las tres mazmorras en Bajo, Medio, Alto y Ultra (GPU, draw calls, triángulos, luces, memoria) y escribe `test-results/bench/bench.json`. Filtrar con `BENCH_VIEWS=start,overview,boss,revealed` y `BENCH_QUALITIES=low,medium,high,ultra`.
3. En partida, `window.__aoth.board.renderer.info` (solo desarrollo) da draw calls y triángulos.
4. E2E: `pnpm test:e2e e2e/art.spec.ts`; multijugador en `e2e/multiplayer.spec.ts`.
5. Anotar cifras en `docs/art/PERFORMANCE.md` y el estado en `art/progress.json` y `docs/art/ART-PROGRESS.md`. Un commit por subhito.

## Reglas del repositorio

- Fuentes en `art/`, activos de ejecución en `apps/web/public/assets`. No mezclar.
- `*.blend` va por Git LFS (`.gitattributes`). Los `.blend` de `art/blender/characters` se pueden regenerar desde los GLB: solo se suben si se editan a mano.
- Nunca subir credenciales, pesos de modelos, cachés, `test-results/` ni renders temporales.

## Pendiente frente a los requisitos del proyecto

- El renderer es `THREE.WebGLRenderer`; no hay ruta WebGPU.
- Los GLB no usan meshopt ni KTX2 (las figuras no llevan texturas; las de entorno son WebP). Tampoco hay LOD de figuras.
- No hay servidor MCP de Blender configurado: el pipeline es por scripts sin interfaz.
