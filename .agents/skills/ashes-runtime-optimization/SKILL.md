---
name: ashes-runtime-optimization
description: Make ASHES 3D assets and rendering cheap in the browser and prove it: GLB compression (meshopt, KTX2/Basis, WebP), LOD, instancing, texture budgets, progressive loading, and the controlled A/B frame benchmark against a known commit. Use before integrating any new GLB, when changing renderer/lighting/post-processing, or when a performance regression is suspected.
---

# Optimización en tiempo de ejecución

El jugador solo descarga lo que está en `apps/web/public/assets`. Las fuentes `.blend` y los GLB sin optimizar nunca se sirven tal cual.

## 1. Comprimir un GLB

`node tools/optimize-glb.mjs <entrada.glb> [salida.glb] [--webp]`

- Por defecto: **KTX2** + **meshopt** con cuantización. Normales en UASTC + zstd (ETC1S las llena de facetas) reducidas a 512² (`--normal-size=N` para cambiarlo); color, emisión y ORM en ETC1S. Antes pasa todo a PNG, porque `ktx` ignora en silencio las WebP que exporta Blender. El script falla si queda alguna textura sin convertir. La jerarquía se conserva (`--flatten/--join/--simplify false`), así que los nodos `LOD0`/`LOD1` sobreviven.
- Osario de referencia: 7,1 MB de Blender → 2,8 MB (WebP + meshopt habría dado 2,6 MB), y texturas en VRAM de ≈ 34 MB sin comprimir a ≈ 3,5 MB.
- **Personajes** (`tools/compress-character.mjs`, lo llama `characters.py`): meshopt con normales, colores y pesos cuantizados, pero **posiciones en float**: `character.ts` y `loadout.ts` leen alturas y cajas de la geometría, y en una malla con esqueleto la cuantización mete la escala en las matrices de enlace. Las 11 figuras: 8,25 → 3,14 MB (−62 %; cuantizando posiciones sería −69 %), ≈ 15 ms de decodificación para todas. No llevan texturas, así que KTX2 no aplica. `--decode` devuelve la copia en float que valida `validate_assets.py`.`n- `--webp`: algo menos de descarga, pero texturas sin comprimir en VRAM (≈ 5,6 MB por mapa de 1024² con mipmaps). Para personajes o piezas con muchas texturas, KTX2.
- Las posiciones cuantizadas son enteros normalizados: no aplicar `geometry.applyMatrix4` a una malla cargada (las recorta a ±1); colocar con la transformación del `Mesh`.
- Copia el transcodificador Basis de three a `apps/web/public/assets/libs/basis/`, que es donde `KTX2Loader` lo busca.
- Herramientas: `@gltf-transform/cli` (devDependency, MIT) y **KTX-Software 4.4.2** (Khronos, Apache-2.0), instalado en `~/.local/KTX-Software` (cambiar con `KTX_SOFTWARE`). Instalación: instalador firmado de la release de GitHub con `/S /D=%USERPROFILE%\.local\KTX-Software`. El servidor de producción no los necesita, solo quien genera los activos.
- Inspección: `npx gltf-transform inspect <glb>` (extensiones, VRAM estimada, vértices).

El cargador ya acepta ambos formatos: `render/art/character.ts` decodifica meshopt; `render/art/set-pieces.ts` usa `GLTFLoader` + `MeshoptDecoder` + `KTX2Loader` (un único KTX2Loader por sesión, `detectSupport(renderer)`).

## 2. Presupuestos (RTX 3070 Laptop, 1366×768, DPR 1,5)

| Recurso | Presupuesto orientativo |
|---|---|
| Sección de muro de 3 casillas | LOD0 ≤ 60 k tris, LOD1 ≤ 20 k, ≤ 3 MB en disco, ≤ 4 draw calls |
| Texturas por material | 1024² color + normal + ORM; 2048² solo si la cámara se acerca |
| Personaje | ver `ashes-characters` (rig, ≥ 20 clips) |
| Escena completa | Medio ≤ 300 draw calls; GPU ms en calidad Media < 8 ms |

Medido, no supuesto: comprimir reduce bytes y VRAM, pero no siempre sube los FPS. Mide antes de afirmarlo.

## 3. LOD, instancias y carga progresiva

- **LOD**: el GLB lleva `LOD0` y `LOD1`; el juego elige por preajuste (Baja → LOD1). Más niveles por distancia (`THREE.LOD`) solo si una medida lo justifica: la cámara táctica casi no cambia de distancia.
- **Instancias**: geometría repetida (cráneos, velas, losas) ya se fusiona por material en Blender (menos draw calls que instancing para piezas estáticas pequeñas). `InstancedMesh` cuando la misma malla aparece > ~50 veces en tiempo de ejecución con transformaciones distintas.
- **Carga progresiva**: las piezas de decorado se cargan en segundo plano tras construir el tablero (`board.addSetPieces()`), se añaden a `art.pieces` y heredan niebla, orientación y recorte. Si el tablero se destruye antes de terminar, se liberan.
- **Frustum culling**: activo por defecto en three; no desactivarlo en mallas con geometría ya colocada en mundo (la caja de contorno se recalcula al aplicar la matriz).

## 4. WebGPU

three 0.187 trae `WebGPURenderer` con *fallback* a WebGL 2, pero el juego depende de `EffectComposer` (bloom), `ShaderMaterial`/`onBeforeCompile` en piedra y muros y consultas `EXT_disjoint_timer_query_webgl2` para medir. Migrar implica reescribir esos materiales en TSL y el posprocesado en nodos. No se cambia de motor sin un hito propio, autorización y medidas A/B que lo justifiquen.

## 5. Benchmark controlado (A/B)

`node art/scripts/bench.mjs` (Chrome real, GPU real; `ASHES_PORT` apunta al cliente de desarrollo; `BENCH_VIEWS`, `BENCH_QUALITIES` acotan). Escribe `test-results/bench/bench.json` con GPU ms (consultas de tiempo), CPU ms, draw calls, triángulos, luces y heap.

Para comparar con un commit anterior sin ruido:

1. Nada pesado a la vez: ni Blender, ni E2E, ni horneados. Comprobar `nvidia-smi` (uso de GPU, reloj, temperatura) y la carga de CPU; anotar si otro Chrome usa la GPU.
2. Árbol de trabajo aparte en el commit de referencia: `git worktree add --detach <dir> <commit>`, `pnpm install`, y solo su cliente: `pnpm --filter @aoth/web exec ng serve --port 4610` (el benchmark en modo local no necesita servidor de juego).
3. El cliente propio en otro puerto: `ASHES_PORT=4620 node tools/dev.mjs` (servidor = cliente − 1633).
4. Ejecutar el **mismo** `bench.mjs` contra los dos, intercalado A/B/A/B, mismas vistas y preajustes. Comparar medianas por fila; una diferencia que no se repite en las dos parejas es ruido.
5. Si la regresión se confirma, bisecar con el mismo procedimiento antes de tocar el render.
