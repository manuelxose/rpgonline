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

`render/art/set-pieces.ts`, tabla `SET_PIECES[mapId]`: `{ model, area, x, z, side, cells }`. `x, z` = extremo oeste de la cara interior del muro; `side` como las demás piezas murales (0 = muro norte, mirando a +z); `cells` = ancho en casillas. Las piezas se cargan después del tablero y se suman a `art.pieces`, así que niebla, orientación y recorte de muros funcionan sin código extra. En el muro norte, `hasNorthSetPiece()` aparta la arcada procedural (`environment.ts`) y los estandartes (`heraldry.ts`) de las casillas que ocupa la pieza. Los props del mapa (estatuas, antorchas) se quedan: elegir un tramo de muro donde no tapen la pieza.

## Kit modular de familia (caliza de la Cripta, basalto de las Forjas)

`pnpm blender art/scripts/stone_kit.py --family limestone|basalt [--install] [--preview] [--no-optimize] [--cpu]` esculpe y hornea el suelo y el muro de una familia. Sin `--install` escribe en `test-results/stone_kit/<familia>/` para comparar sin tocar el juego; `--blend` guarda además el .blend sin tocar el juego. El .blend (`art/blender/environment/<kit>.blend`) se abre en vista de material sobre la colección SHOWROOM: las 16 losas como relieve real con su color horneado y una esquina de bloques de muro. El `WALL` del origen es el que exporta el juego. Cada familia es una entrada de `FAMILIES` (tonos, mortero, objetivo de color, GLB, saturación) más sus detalles propios bajo `BASALT`; la caliza sale igual que antes de añadir el basalto (normales y rugosidad idénticas byte a byte).

- **Relieve**: cada piedra es un campo de altura a 512 px por casilla (2× la salida): contorno tallado a mano, hombros gastados anchos (5–9 cm), aristas desconchadas, poros, vetas, grietas, losas hundidas e inclinadas, grava donde falta un adoquín, rosetas grabadas. Blender lo convierte en malla desplazada y Cycles hornea su luz de cielo, la oclusión y un sol bajo con sombra arrojada (la luz clave del pintor de miniaturas). Color, rugosidad y normales salen del mismo campo.
- **Normales solo de la forma de la piedra** (relieve suavizado 3 px): el grano y los poros van en el color. Con ellos en las normales, los mipmaps los convierten en un brillo especular gris a distancia de juego (comprobado intercambiando mapas en el estudio).
- **Suelo**: las 16 losas del atlas 4×4 (mismo reparto e índices que `environment.py`: 6 adoquines, 8 roseta tallada, 11 escombro, 14 losa rota) → `assets/textures/floors/limestone-{color,normal,roughness}.webp`. El juego no cambia: mismo atlas, mismo shader `flagstones()`.
- **Muro**: un bloque de 1 × WALL_H × 1 casilla con cuatro caras de sillería distintas (hiladas trabadas, zócalo saliente, bloques agrietados, humedad desde el suelo, churretes de hollín) en los cuadrantes de un atlas, sobre una caja de 12 triángulos → `assets/models/environment/crypt_wall.glb` (caliza) o `forge_wall.glb` (basalto). `loadKitWall()` (`set-pieces.ts`) lo pasa a float y `board.ts` lo cambia en el `InstancedMesh` de muros cuando llega; cada casilla gira el bloque según `stoneAt().turn`, así que los tramos largos no repiten cara. El recorte, la niebla y las sombras siguen como antes.
- **Calibración**: el color iluminado se escala a la media sRGB de la textura pintada que sustituye (caliza: suelo 0,538/0,478/0,384, muro 0,313/0,271/0,224; basalto: suelo 0,265/0,258/0,269, muro 0,198/0,174/0,172), conservando casi todo su tono, para que la luz de cada mazmorra siga valiendo.
- **Aceptación**: la misma sala y cámara del Estudio de arte (pestaña Salas) con el pintado y con el kit, lado a lado; solo se instala si gana. Las medias de color no bastan: dos versiones con estadísticas casi iguales se ven muy distintas en el juego. Con la media fijada, el contraste se gana oscureciendo el mortero y las manchas: las piedras suben solas. Así se pasó el basalto de gris y lavado a mejor que el pintado (juntas más anchas y casi negras, hollín, escoria quemada).
- El controlador NVIDIA tumba a veces Blender al hornear en GPU (`EXCEPTION_ACCESS_VIOLATION` en `nvcuda64.dll`): repetir, o usar `--cpu`.
- Basalto: vesículas de gas en vez de fósiles, sin vetas ni musgo, más grietas, juntas de 2 cm, óxido, hollín, sales de cobre junto a las juntas, quemaduras de escoria en 5 losas, roseta de bronce embutido y regueros de óxido en el muro.
- Otra familia (mármol, musgo): una entrada en `FAMILIES`, sus detalles propios, y añadirla a `KIT_WALLS` (`set-pieces.ts`), al salto de `environment.py` y a `validate_assets.py`. Mármol y musgo siguen pintados en `python art/scripts/environment.py`.

## Kit de cantería (`look: 'vault'`), el de las mazmorras nuevas

La planta, las cotas y la letra de suelo deciden la arquitectura (`render/art/vault.ts`): no se colocan muros a mano. Piezas, orden de fabricación, letras de suelo y render desde el mapa en `docs/art/ARQUITECTURA.md`. Al tocar piedra: `stones.py` (banco horneado, `mend.py` limpia los téxeles que el rayo no acierta) → `pavements.py` → `pieces.py` completo → `render.py` y `level-capture.mjs`. Una pieza sin cuerpo oscuro detrás de sus juntas deja pasar la luz del fondo.

## Validación

- Vistas previas de Blender en `test-results/dungeon/` (luz neutra primero, luz de velas después): revisión de forma y material, no aceptación.
- Albedo comparable al de la mazmorra: medir el color horneado (media sRGB) frente a `assets/textures/walls/<familia>-color.webp`; el osario quedó en (0,35, 0,32, 0,27) frente a (0,31, 0,27, 0,22).
- Aceptación solo en ASHES: `node art/scripts/setpiece-capture.mjs [x y yaw dist]` (capturas sin interfaz en los cuatro preajustes, con LOD, KTX2, draw calls y triángulos) y `node art/scripts/bench.mjs` antes y después (GPU ms, bytes transferidos por tipo de recurso; `BENCH_SHOTS=1` guarda una captura por fila).
