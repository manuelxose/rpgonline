# Informe: pipeline profesional de personajes 3D (2026-12-18)

Hito M04-05 sobre la rama `feature/m03b-art-direction-overhaul`. Primer personaje piloto: Kael (guerrero). Todo lo de abajo está hecho por ejecución y revisado en imagen; nada se da por bueno por existir en el disco.

## Veredicto

| Criterio | Estado |
|---|---|
| TECHNICAL PASS | **Sí, parcial.** Entorno auditado y reproducible (`art_doctor.py`), biblioteca de materiales CC0 indexada y sincronizable, UV a escala real, materiales PBR por código, exportación glTF con texturas funcionando. Falta la retopología/LOD, el horneado y el rig con los 26 clips del juego (puertas G y H). |
| ARTISTIC PASS | **No.** Dos revisiones independientes: D pasó de 24 a 14 hallazgos y sigue en FAIL (bloqueante: la capa inflada); E en FAIL por la capa rosada, los cantos cromados y las tramas a escala de arpillera. Los ajustes de material baratos se aplicaron y renderizaron en esta sesión, y la 3.ª pasada de D corrigió el bloqueante de la capa (el casco de colisión tomaba el cuerpo en pose A) más escudo, guanteletes, codal, cintura del peto y puntera; la 3.ª revisión (`docs/art/kael/gate-e/REVISION-2.md`) la hizo el mismo agente porque el cliente no dejó lanzar el revisor aparte: D con 0 bloqueantes y 4 mayores, E con 0 bloqueantes y 3 mayores; ambas siguen en FAIL y necesitan una revisión de otro. El personaje ya no es comparable al prototipo procedural (`docs/art/kael/compare/antes-despues.jpg`), pero el revisor lo describe aún como «figura de maqueta bien pintada». |
| RUNTIME PASS | **No.** El GLB de prueba exporta y carga sus texturas, pero pesa 67 MB con 1,07 M de triángulos (subdivisión aplicada) y no lleva los clips ni los anclajes `WeaponL/WeaponR/Head/Chest` que exige `render/art/character.ts`. El juego sigue usando el Kael legado. |

## Entregables

1. **Auditoría del entorno:** `docs/art/AUDITORIA-PIPELINE.md`; repetible con `pnpm blender art/scripts/art_doctor.py` (sale con 1 si falta algo obligatorio).
2. **Inventario de herramientas:** misma auditoría. Nada se reinstaló: Blender 5.3.1, MPFB 2.0.18, paquetes CC0 de MakeHuman, exportador glTF y Rigify ya funcionaban. Blender MCP está instalado y sin configurar (no lo necesita un pipeline sin interfaz). LoopTools y BlenderKit, opcionales, no instalados.
3. **Biblioteca de activos:** `art/library/manifest.json` (nuevo) con 13 conjuntos PBR; texturas fuera de Git (`.gitignore`) y recuperables con `python -B art/scripts/library.py sync` (SHA-256). Sin duplicar `art/manifests/assets.json`, que sigue inventariando los activos de ejecución.
4. **Catálogo de materiales:** `python -B art/scripts/library.py list` (metales: acero rayado, hierro oxidado, hierro rayado, bronce erosionado, latón abollado, cota de malla; cueros: cosido, viejo con rozaduras, oscuro; telas: lana gris, lana roja, tela basta; madera: tablas clavadas). Lo que pide el encargo y falta (acero pulido, plata, terciopelo, lino, hueso, piedra, barro, ceniza) se añade al manifiesto cuando una pieza lo necesite; no se descargó nada sin uso.
5. **Manifiesto de licencias:** cada entrada lleva URL, autor, licencia (CC0 1.0), fecha de descarga, SHA-256 del archivo y mapas. Solo CC0 o propio.
6. **Instalación reproducible:** en Windows limpio: Blender 5.3 desde blender.org, MPFB desde extensions.blender.org (`Extensiones → MPFB → Instalar`), paquetes de activos de MakeHuman desde la pestaña de MPFB (CC0), Python 3.12 con `pip install numpy pillow`, Node 22 + `pnpm install`; luego `python -B art/scripts/library.py sync` y `pnpm blender art/scripts/art_doctor.py` hasta que diga «Entorno artístico completo». Idempotente: nada se repite si ya está.
7. **Pipeline de producción:** skill `.agents/skills/ashes-art-pipeline/SKILL.md` (puertas A–J). Nuevo en este hito: `library.py` (índice, sync, `pbr_material`, `unwrap_world`), `art_doctor.py`, `contact_sheet.py`, `kael_materials.py` (puerta E), `kael_export.py` (sonda de la puerta G), `kael_compare.py` (antes/después).
8. **Maestro de Blender del guerrero:** `art/blender/kael/kael_pbr.blend` (regenerable: `kael_base.py` → `kael_head.py` → `kael_armour.py` → `kael_materials.py`; unos 7 min en total). El legado se conserva intacto en `characters.py` y `apps/web/public/assets/models/characters/kael.glb`.
9. **Personaje optimizado:** no entregado. `test-results/kael/kael_pbr.glb` es la sonda sin optimizar (cifras abajo). La ruta prevista: subdivisión a 0 en las piezas, decimado por pieza, horneado de normales y color a un atlas de 2K, tarjetas de pelo a partir de las hebras, meshopt.
10. **Renders antes/después:** `docs/art/kael/compare/antes-despues.jpg` (misma luz, cámara y estatura).
11. **Capturas en el juego:** no hay, porque el personaje aún no carga en el juego (puertas H e I).
12. **Validación técnica:** esta sección y `docs/art/kael/ESTADO.md`.
13. **Revisión artística independiente:** `docs/art/kael/gate-d/REVISION-1.md` (revisión 1 de D, FAIL, 24 hallazgos) y `docs/art/kael/gate-e/REVISION-1.md` (revisión 2 de D y 1 de E, ambas FAIL). Veredicto literal: «ya no es un prototipo procedural desnudo, pero todavía es una figura de maqueta bien pintada: los cantos cromados, la capa rosada e inflada, las manos de mitón y la piel limpia impiden que lea como un veterano de fantasía oscura». De los 14 defectos de material, 9 recibieron ajuste de parámetros en la misma sesión (capa, gambesón, malla, acero base y rebordes, latón, madera, piel); los de D (capa, escudo al brazo, dedos, codal, cintura del peto, puntera) quedan para la 3.ª pasada.
14. **Escalado a los demás personajes:** abajo.

## Presupuesto de ejecución medido

| Exportación (`kael_export.py`) | Tamaño | Triángulos | Imágenes | Mallas |
|---|---|---|---|---|
| Maestro tal cual, modificadores aplicados, sin pelo (3.ª pasada de D) | 69,7 MB | 1 124 788 | 37 (JPEG 1K incrustadas) | 103 |
| Mismo con decimado 0,2 por pieza (prueba de la 2.ª pasada, sin hornear) | 43,7 MB | 219 161 | 37 | 95 |

El peso lo dominan las texturas (37 mapas de 1K a 80 % de JPEG, unos 35 MB) y la subdivisión de las placas. Sin pelo: las 160 000 hebras no se exportan y pasarán a tarjetas en la puerta G.

Referencia actual del juego (`docs/art/PERFORMANCE.md`): el Kael legado pesa 643 KB y las tres mazmorras corren en Medio con las 11 figuras. El maestro realista exportado tal cual es 100 veces mayor; la puerta G tiene que dejarlo en el orden de 20–40 k triángulos y 2–4 MB con texturas, que es lo que cabe para cuatro héroes y varios enemigos en pantalla a distancia de mesa.

## Qué cambió en el personaje este hito

- Puerta D, 2.ª pasada: cuerpo enmascarado bajo guantes y botas; bota en dos piezas (caña y pie) con suela cosida y tacón; greba cortada en el tobillo y más ajustada; una sola placa de guantelete; falda de malla recta; gambesón de cuerpo entero bajo las placas; capa más pegada, con menos holgura y bajo rasgado continuo; arriaz con holgura; tablero del escudo más grueso con normales recalculadas.
- Puerta E, 1.ª pasada: UV a escala real en 87 piezas, 12 materiales PBR de biblioteca con tinte al retrato, piel tostada con poros.

## Recomendaciones para escalar

1. Cerrar D y E de Kael con revisiones independientes antes de tocar otro personaje; cada hallazgo corregido en `kael_gear.py` sirve a todos.
2. Puerta G antes que H: medir primero en el navegador (`art/scripts/bench.mjs`) cuánto cabe; luego hornear.
3. Puerta H: el rig `game_engine` de MPFB (53 huesos) no es el esqueleto legado; hay que retargetear los 26 clips de `character_motion.py` o generarlos sobre el rig nuevo. Es el mayor trabajo pendiente.
4. Para Sylra, Maelis y Eldric reutilizar `kael_base.py` con otros macros de MPFB y la misma biblioteca; la cara pide el esculpido por código de `kael_sculpt.py` adaptado a cada lámina.
5. Enemigos y jefes no humanos (bruto, Seradyn, Varkhul) no caben en MPFB: necesitan esculpido o malla con licencia; evaluarlo tras el primer héroe en juego.
6. No contratar generación 3D de pago ni instalar modelos locales hasta que la puerta G demuestre el presupuesto; con 8 GB de VRAM no hay margen para Hunyuan3D a la vez que Blender.
