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

## Dirección de personajes (obligatoria desde el 2026-12-18)

Los personajes de ASHES son humanos realistas de fantasía oscura cinematográfica: la autoridad visual son las ilustraciones aprobadas (`art/campaign/source/who-*.png`, `apps/web/public/assets/illustrations`). Las 11 figuras procedurales de `characters.py` son **legado**: sirven de prototipo de combate hasta que su sustituta pase todas las puertas, pero no se retocan para «parecerse más» a las láminas. Ese camino ya se probó y se rechazó (`docs/art/kael/rechazado`, `art/legacy/kael-procedural-grim.patch`).

**Rechazo automático** si el resultado tiene cualquiera de estos rasgos, aunque exporte sin errores: proporciones chibi o cabeza grande, extremidades cortas, anatomía de dibujo animado, cara de primitivas, pelo o barba en bloques o tablillas, armadura de cúpulas y cilindros hinchados, materiales lisos de plástico o color plano, ruido procedural como único desgaste, peana decorativa no pedida. Una figura de juguete con mejor luz sigue siendo un fallo.

**Flujo:** base humana con MPFB (extensión de Blender 5.3 instalada desde extensions.blender.org; código GPL, malla y activos de sistema CC0) o malla anatómica con licencia verificada. Nunca anatomía final hecha de primitivas en Python: las primitivas solo valen como blockout. Dos representaciones: maestro de alta resolución editable en `art/blender/<figura>/` y GLB de juego retopologizado con UV, normales horneadas, texturas comprimidas, LOD y esqueleto.

**Puertas, cada una con render revisado antes de pasar a la siguiente:** A hoja de referencia (frente, perfil, espalda, 3/4, cara, detalles; lo que la lámina no muestra se extrapola y se anota) · B anatomía sin armadura · C cara, pelo y barba · D armadura y ropa por capas · E materiales PBR · F render de Blender · G retopología y optimización · H rig y animación · I integración en el navegador · J revisión visual y de rendimiento. Geometría y materiales se juzgan con luz neutra de estudio; la luz cinematográfica solo después. Nada de esconder defectos con oscuridad, niebla, ángulo o posproceso.

**Revisión independiente:** cada puerta la compara contra la lámina un revisor que no ha hecho el modelo (subagente con las imágenes, sin las conclusiones del autor). Si parece una figurita de plástico, se rechaza.

**Servicios de pago** (API de imágenes, Meshy, Tripo, Hunyuan3D en la nube): nunca sin autorización expresa del usuario para ese trabajo concreto.

## Etapas

| Etapa | Herramienta |
|---|---|
| Concepto | `art/campaign/prompts.json` + `campaign-art.mjs`; láminas en `art/scripts/illustration-source` |
| Personajes realistas | MPFB en Blender (sin interfaz con `pnpm blender`); maestro en `art/blender/<figura>/`, estado por puerta en `docs/art/<figura>/` |
| Figuras legado: modelado, materiales, animación | `characters.py` (paleta y silueta), `character_mesh.py` (esculpido), `character_motion.py` (26 clips) |
| Exportación GLB | `character_glb.write_glb`: glTF 2.0 compacto, color por vértice, sin texturas |
| Comprobación en Blender | `pnpm blender art/scripts/character_import.py` importa los 11 GLB y verifica huesos, clips, pesos y normales. Con `--save` guarda `.blend` editables en `art/blender/characters` |
| Proyecto Blender | `pnpm blender art/scripts/blender_project.py` reúne las 11 figuras en `art/blender/ashes.blend` (colecciones Héroes/Enemigos/Jefes, clips `<figura>_<clip>`, luces y cámara). Regenerable desde los GLB |
| Diagnóstico del entorno | `pnpm blender art/scripts/art_doctor.py` clasifica Blender, MPFB, paquetes CC0, exportador glTF, Python, biblioteca y maestros; sale con 1 si falta algo obligatorio. Informe en `docs/art/AUDITORIA-PIPELINE.md` |
| Biblioteca de materiales PBR | `art/library/manifest.json` (13 conjuntos CC0 de ambientCG, 1K). `python -B art/scripts/library.py list|check|sync`; las texturas no se suben y `sync` las repone con SHA-256. En Blender, `library.pbr_material(nombre, id, tint, scale, rough, metal)` y `library.unwrap_world(objeto)` (1 UV = 1 m) |
| Kael: puertas D y E | `pnpm blender art/scripts/kael_armour.py [--fast]` (armadura por capas, ~3 min) y `pnpm blender art/scripts/kael_materials.py [--fast]` (UV y PBR de biblioteca, renders en `docs/art/kael/gate-e/`). Hojas de contacto con `python -B art/scripts/contact_sheet.py` |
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
