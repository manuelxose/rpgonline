---
name: ashes-environments
description: Build modular dungeon sections, architecture, props and PBR materials for ASHES in Blender (procedural, reproducible), bake them, export browser GLB with LODs and place them on the tactical grid. Use for walls, set pieces, tiles, dungeon kits, stone/bone/metal materials and procedural modelling.
---

# Entornos modulares y materiales PBR

## Rejilla y contrato

- 1 unidad = 1 casilla. La casilla (x, y) ocupa x..x+1 y z = y..y+1 en el mundo; arriba es +Y. Muros: cajas opacas de 1,25 de alto (`WALL_H` en `render/board.ts`).
- En Blender: +X = x del juego, −Y = +z del juego (hacia la sala), +Z arriba. El exportador glTF hace el cambio de ejes.
- Una sección de muro va delante de la cara interior del muro (y ≤ 0 en Blender) y por debajo de la coronación (z < 1,25). Lo que quede detrás de la cara lo tapa el muro del juego.
- No invadir el centro de las casillas jugables: profundidad máxima ~0,2.

## Producción (ejemplo de referencia: osario de la Entrada)

`pnpm blender art/scripts/dungeon_section.py [--preview]`

1. **Geometría procedural** con `bmesh`: bloques biselados, dovelas, pilastras acanaladas, cornisa con dentículos, plantillas (cráneo, hueso) repetidas con variación determinista (`random.Random(semilla)`).
2. **Materiales** procedurales en nodos (ruido, Voronoi, desgaste de aristas por *pointiness*, suciedad en grietas por AO, relieve) → **horneado en Cycles** a un atlas por material: color, rugosidad, AO, normales en espacio tangente; ORM empaquetado (R = AO, G = rugosidad, B = metal) y oclusión exportada con el grupo «glTF Material Output».
3. **LOD**: nodo `LOD0` (completo) y `LOD1` (Decimate, 30–50 %) en el mismo GLB. El juego usa LOD1 en calidad Baja.
4. **Exportación** a `apps/web/public/assets/models/environment/<pieza>.glb` y fuente editable `art/blender/environment/<pieza>.blend` (Git LFS, imágenes empaquetadas).
5. **Autocomprobación**: el script reimporta el GLB y exige límites en casillas, nodos LOD y texturas PBR. Si falla, no hay activo.
6. **Optimización**: al final, el script llama a `node tools/optimize-glb.mjs <glb>` (KTX2 + meshopt; `--no-optimize` lo omite). Ver `ashes-runtime-optimization`.

Para retocar a mano: skill `blender-mcp`, luego pasar el cambio al script. Recetas generales: `.agents/skills/blender-modeling`, `blender-materials`, `blender-uv-texturing`, `blender-lighting`, `blender-export`.

## Colocación en el juego

`render/art/set-pieces.ts`, tabla `SET_PIECES[mapId]`: `{ model, area, x, z, side, cells }`. `x, z` = extremo oeste de la cara interior del muro; `side` como las demás piezas murales (0 = muro norte, mirando a +z); `cells` = ancho en casillas. Las piezas se cargan después del tablero y se suman a `art.pieces`, así que niebla, orientación y recorte de muros funcionan sin código extra. En el muro norte, `hasNorthSetPiece()` aparta la arcada procedural (`environment.ts`) y los estandartes (`heraldry.ts`) de las casillas que ocupa la pieza. Los props del mapa (estatuas, antorchas) se quedan: elegir un tramo de muro donde no tapen la pieza. Las texturas del suelo y muros genéricos siguen en `python art/scripts/environment.py`.

## Validación

- Vistas previas de Blender en `test-results/dungeon/` (luz neutra primero, luz de velas después): revisión de forma y material, no aceptación.
- Albedo comparable al de la mazmorra: medir el color horneado (media sRGB) frente a `assets/textures/walls/<familia>-color.webp`; el osario quedó en (0,35, 0,32, 0,27) frente a (0,31, 0,27, 0,22).
- Aceptación solo en ASHES: `node art/scripts/setpiece-capture.mjs [x y yaw dist]` (capturas sin interfaz en los cuatro preajustes, con LOD, KTX2, draw calls y triángulos) y `node art/scripts/bench.mjs` antes y después (GPU ms, bytes transferidos por tipo de recurso; `BENCH_SHOTS=1` guarda una captura por fila).
