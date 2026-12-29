# Manifiesto de activos de arte

El [manifiesto generado](../../art/manifests/assets.json) cataloga los archivos de `apps/web/public`. Para cada uno registra identificador, ruta relativa al servidor, origen, método, declaración de licencia, versión, bytes y SHA-256. Las imágenes indican resolución en píxeles. En los GLB figuran el tamaño de la caja en pose de reposo en unidades de tablero, triángulos, huesos y duraciones de clips en segundos. La declaración de autoría sigue la documentación local del proyecto.

| Ruta | Origen | Licencia |
|---|---|---|
| `apps/web/public/assets/textures/floors/{limestone,basalt}-{color,normal,roughness}.webp` | Kits de la Cripta y de las Forjas modelados y horneados en Blender: `art/scripts/stone_kit.py` | Propia |
| `apps/web/public/assets/textures/floors/{basalt,marble,moss}-{color,normal,roughness}.webp` | `art/scripts/environment.py` | Propia |
| `apps/web/public/assets/textures/walls/{limestone,basalt,marble}-{color,normal}.webp` | `art/scripts/environment.py` | Propia |
| `assets/illustrations/*.webp` | Dos láminas locales en `art/scripts/illustration-source` cortadas con FFmpeg por `illustrations.mjs` | Propia |
| `assets/illustrations/<carta u objeto de especialización>.webp` (63) | **Provisionales**: emblemas propios (`ui/spec-glyphs.ts`) grabados con `art/scripts/spec-plates.mjs`. Lo que falta por pintar está en [art-pending.json](../especializaciones/art-pending.json) | Propia |
| `assets/models/environment/*.glb` | Bloque de muro del kit de la Cripta (`crypt_wall` y `forge_wall`, `art/scripts/stone_kit.py`) y secciones de mazmorra procedurales de `art/scripts/dungeon_section.py` (Blender 5.3, horneado PBR en Cycles), comprimidas con `tools/optimize-glb.mjs` (KTX2 + meshopt). Fuente editable `art/blender/environment/*.blend` (LFS) | Propia |
| `assets/models/environment/caladen/pieces.glb`, `assets/textures/caladen/{blocks,rubble,broken,stone,lichen,plaster,wood,tiles,flags,straw}-{c,n}.webp`, `soil-{colour,detail}.ktx2` | Escaneos de Poly Haven retocados con `art/scripts/cruce/scans.py` y `pieces.mjs`; la hierba de `pieces.glb` es propia | CC0 1.0 (polyhaven.com/license) |
| `assets/textures/caladen/hide-{c,n}.webp` | Leather014 de ambientCG, retocado con `art/scripts/cruce/scans.py` | CC0 1.0 |
| `assets/models/environment/caladen/*.glb` (resto), `assets/textures/caladen/{bridge,village}-light.webp` | Esculpidos y horneados con `art/scripts/cruce/` | Propia |
| `assets/models/dice/*` | Siete dados del perfil experimental y su `manifest.json`: `art/scripts/dice.py`, sin fuentes, imágenes ni modelos ajenos, con `tools/optimize-glb.mjs --keep-leaves`. Fuente editable `art/blender/dice/ashes_dice.blend` | Propia |
| `assets/libs/basis/basis_transcoder.{js,wasm}` | Copia de `three/examples/jsm/libs/basis` hecha por `tools/optimize-glb.mjs` | Apache-2.0 (Binomial) |
| `assets/models/characters/*.glb` | Generador `characters.py`, mallas, animación y exportador `character_*.py`; meshopt con `tools/compress-character.mjs` | Propia |
| `assets/models/characters/{cultist,morvane}.glb` | Base anatómica MPFB (CC0), telas simuladas en Blender con `robed_figure.py` y esqueleto de `hero_rig.py` | Propia sobre CC0 |
| `assets/models/environment/caravan/{forest,den,caravan,camp,chest}_kit.glb` | «El acólito de Saradyn»: `forest_kit*.py`, `den_kit*.py`, `caravan_kit.py`, `camp_kit.py` y `chest_kit.py` de `art/scripts`, esculpido y horneado propio con masters en `art/blender/caravana/`. KTX2 y meshopt, tres niveles de detalle en los árboles. Los reutiliza el editor de mundos | Propia |
| `assets/models/characters/{acolyte,wounded_cleric_a,wounded_cleric_b,wounded_cleric_c}.glb` | Base anatómica MPFB (CC0); telas, pintura, esqueleto y clips con `art/scripts/folk_*.py` | Propia sobre CC0 |
| `assets/intros/saradyn_escort.webm` | Entrada de la misión rodada dentro del juego con `art/scripts/intro-capture.mjs` | Propia |
| `assets/campaign/*.webp` | `art/campaign/prompts.json`, imágenes de OpenAI con `campaign-art.mjs` y `campaign_assets.py`. Ver [CAMPANA.md](../CAMPANA.md) §6 | Propia |
| `art/*.webp` | Hito 03, imágenes de OpenAI según `docs/MANIFIESTO-DE-ASSETS.md`. Solo se conserva la versión WebP | Propia |
| `art/citadel-{plate,cloth,flow,light}.webp` | Capas y mapas de movimiento de la portada, recortados de `art/citadel.webp` con `art/scripts/citadel_motion.py`. Los lee `ui/menu-scene.ts` | Propia |
| `assets/campaign/gameria-{cover,glow,strap,lock}.webp` | Pantalla de carga (`ui/intro`): tapa de cuero con el logo de Gameria incrustado, su energía, la correa y el candado lacrado. Se pintan y procesan como el resto de la campaña | Propia |
| `assets/campaign/gameria-{cover,strap,lock}-{relief,matter}.webp` | Relieve y materia (dorados, rugosidad y metal) de esas tres piezas, calculados de su propia pintura por `campaign_assets.py`. Los lee la escena 3D `ui/intro/book-stage.ts` | Propia |
| `assets/music/title.ogg` | Tema de la portada, partitura original y orquesta sintetizada con `art/scripts/theme_music.py`, sin muestras de terceros | Propia |
| `favicon.svg`, `art/emboss.svg` | SVG editable en la ruta de uso | Propia |
| Miniaturas de reserva, arquitectura y objetos | Generación en ejecución desde `render/art/miniatures.ts`, `environment.ts` y `props.ts` | Propia |

El pergamino editable vive en `apps/web/src/app/ui/parchment.svg`. Angular lo empaqueta desde el CSS del componente. Los complementos de las miniaturas se generan en `render/art/loadout.ts`. Ambos son fuentes de la aplicación y quedan fuera del inventario de archivos públicos. Las acciones de espada y arco usan la ilustración del objeto correspondiente.

## Reproducir y comprobar

Desde la raíz, `python -B art/scripts/validate_assets.py` verifica los recursos y escribe el JSON únicamente si pasan las comprobaciones. Con `--check` compara sin escribir. Requiere NumPy y Pillow. La validación incluye lectura completa de WebP, dimensiones de atlas, detección de duplicados por contenido, inventario de modelos y análisis del formato GLB compacto del proyecto. Comprueba límites de índices, pesos, árbol de huesos, materiales, escala y muestras de las 26 animaciones. Se rechazan triángulos degenerados. El campo `opposedNormals` cuenta caras cuya orientación discrepa con la normal suavizada media. Se tolera menos de un 2 % por las aristas agudas y se requiere inspección visual de esas zonas.

Para regenerar una familia, ejecutar solo el comando correspondiente antes de actualizar el manifiesto.

- `python art/scripts/environment.py` genera los atlas de suelo y muro, salvo los suelos de caliza y basalto (`pnpm blender art/scripts/stone_kit.py --family <familia>`).
- `node art/scripts/illustrations.mjs` usa FFmpeg con soporte WebP.
- `python art/scripts/citadel_motion.py` recorta la portada (NumPy y Pillow). Con `--preview carpeta` guarda las máscaras para revisarlas. Hay que volver a trazar los contornos si cambia `citadel.webp`.
- `python art/scripts/theme_music.py` compone y mezcla el tema de la portada en unos dos minutos (NumPy, Numba y FFmpeg).
- `pnpm blender art/scripts/characters.py` ejecuta el generador dentro de Blender 5.3 sin interfaz (`tools/blender.mjs`). Se puede añadir un nombre de modelo como `sylra`. `pnpm blender art/scripts/character_import.py --save` comprueba la importación y guarda las escenas editables. Ver la skill `.agents/skills/ashes-art-pipeline`.

## Estudio

En [el estudio local](http://localhost:4200/dev/art-studio), la pestaña Personajes permite quitar y reponer armas, ver el esqueleto y exportar hojas de ángulos, comparación y poses a los 0,4 s. Cada GLB lleva su propio armamento. No se transfieren armas entre esqueletos. La pestaña Salas crea un estado independiente de la partida y usa el perfil Medio para medir la escena sin el pase final de bloom. La tirada de prueba en Dados no envía comandos al servidor.

Con el servidor de desarrollo abierto, `node art/scripts/validate_studio.mjs` recorre las seis pestañas con Chrome y Playwright, comprueba las descargas y guarda capturas en `test-results/art-studio`. El informe JSON del estudio estima la memoria de búferes y mapas de materiales visibles. Quedan fuera las reservas del controlador, sombras y búferes de pantalla. El tiempo de carga mide el paso al primer fotograma o la resolución del modelo, sin esperar todas las texturas asíncronas.
