# Rendimiento de arte

Las secciones de miniaturas y tablero son históricas. La tabla de preajustes mide la versión con figuras GLB, sin pergamino abierto ni efectos de lanzamiento.

Equipo de referencia: RTX 3070 Laptop 8 GB, viewport 1366×768, Chrome del panel integrado.

## Miniaturas (estudio, calidad Ultra, sombras activas)

| Figura | Antes de fusionar | Después |
|---|---|---|
| Sylra | 226 draw calls · ~31 k tris | 126 draw calls · 25,7 k tris · 65 mallas |
| Seradyn | — | 63 draw calls · 12,5 k tris · 38 mallas |

Los draw calls del estudio incluyen la pasada de sombras.

## Tablero

Cripta, sala inicial con cuatro héroes: 702 draw calls y 129 k triángulos por fotograma (con sombras), 259 geometrías y 27 texturas. La arquitectura añade de 2 a 4 mallas por sala, porque se hornea por sala y lado.

Con los props fusionados (puertas, rejas, cofres, sarcófagos y estatuas pasan por `bake()`), la misma vista baja a 561 draw calls y 152 k triángulos.

## Preajustes en partida (17-12-2026)

Cripta, sala inicial con los cuatro héroes y figuras GLB. Viewport de 1366×768 con una densidad de píxeles de 1,5. El preajuste se cambia con `settings.patch({ quality })`, que reconstruye el tablero sin recargar.

| Preajuste | Búfer | Draw calls | Triángulos | Luces | FPS (panel visible) | GPU mediana |
|---|---|---|---|---|---|---|
| Bajo | 1092×614 | 128 | 162 k | 0 | 52–61 | 1,3 ms |
| Medio | 2049×1152 | 229 | 303 k | 6 | 58 | 3,2 ms |
| Alto (bloom) | 2049×1152 | 246 | 303 k | 10 | 61 | 4,6 ms |
| Ultra (bloom) | 2356×1324 | 246 | 303 k | 16 | 31–36 | 13,6 ms |

El montón JS ronda 150–185 MB, con 130–237 geometrías y 39–61 texturas.

Los FPS salen de contar `requestAnimationFrame` durante 3 s con el panel visible. La columna de GPU usa `EXT_disjoint_timer_query_webgl2`, pero se midió con el panel oculto, cuando la GPU baja de reloj. Se acepta como orden de magnitud, no para comparar variantes. Ultra es el único preajuste por debajo de 60 FPS en este equipo. Las causas posibles son un 32 % más de píxeles, 16 luces puntuales en el shader directo y dos sombras cúbicas. Los A/B con el panel oculto no fueron concluyentes, así que no se ha cambiado nada.

## Banco reproducible

`node art/scripts/bench.mjs`, con el servidor de desarrollo en el 4200. Abre su propio Chrome con la GPU real, sin depender del panel, a 1366×768 y densidad 1,5. Mide las tres mazmorras y los cuatro preajustes en dos vistas: la sala inicial y una vista general. Para cada caso guarda la mediana de GPU de 40 fotogramas y los demás datos en `test-results/bench/bench.json`.

Segunda pasada (ms de GPU, mediana):

| Mazmorra · vista | Bajo | Medio | Alto | Ultra |
|---|---|---|---|---|
| Cripta · inicio | 1,8 | 3,2 | 3,5 | 9,8 |
| Cripta · general | 1,5 | 2,6 | 3,6 | 11,0 |
| Forjas · inicio | 1,3 | 2,5 | 10,4 | 15,4 |
| Forjas · general | 1,8 | 2,5 | 3,2 | 6,0 |
| Santuario · inicio | 1,5 | 3,7 | 4,5 | 12,4 |
| Santuario · general | 1,6 | 2,4 | 8,2 | 10,7 |

Todos los casos quedan por debajo de 16,7 ms. Entre pasadas, una celda puede variar entre 2 y 3 veces, porque la GPU cambia de reloj, así que las cifras sirven para comparar órdenes de magnitud. Hay 90–260 draw calls y 150–305 k triángulos, y la CPU de render se mantiene en 1,5–4,7 ms. Ultra cuesta 2–4 veces más que Alto y es el único preajuste que se acerca al límite. En el panel integrado, en partida, bajó a 31–36 FPS. En la sala de Varkhul, con combate, incluso Medio bajó a 16 FPS. Allí había 670 draw calls, 457 k triángulos y unos 22 ms de GPU. El coste se repartía entre figuras, props y suelo, sin un grupo dominante.

## Fuga al reconstruir el tablero (corregida)

Cada cambio de preajuste o de mazmorra dejaba vivo el tablero anterior completo, unos 19 MB de montón JS, aunque estuviera desechado. Los materiales, texturas y geometrías en caché se comparten entre tableros: el agua y `matCache3` de las figuras. El `WebGLRenderer` les cuelga oyentes `dispose`, que retienen su canvas, este sus oyentes de entrada, y estos el tablero. `BoardRenderer.dispose()` ahora llama a `dispose()` sobre todo lo de la escena antes de desmontar figuras y props. El renderer siguiente vuelve a subir lo que use. Con seis reconstrucciones seguidas, el montón pasa de crecer de 89 a 202 MB a estabilizarse en 108–110 MB. La escena se ve igual antes y después de reconstruir.

## Sala del jefe y sombras estáticas

El banco tiene dos vistas más: `boss`, la sala del jefe, y `revealed`, la vista general con todo el mapa revelado. Las dos usan la orden de depuración `skipToBoss`, que abre puertas, revela todas las áreas, elimina a los esbirros y coloca al grupo a tres casillas del jefe. Para medir solo esas vistas: `BENCH_VIEWS=boss,revealed BENCH_QUALITIES=medium`.

Los props eran la mayor parte de las mallas: antorchas, braseros, velas, sarcófagos, runas, puertas y barriles. Casi la mitad proyectaban sombra. La sombra de la luna usa una cámara fija sobre todo el mapa, así que repetía cada fotograma un pase con todo el escenario revelado. Ahora la luna, igual que las antorchas de Ultra, redibuja su mapa de sombras solo en estos casos:
- una figura camina;
- hay animaciones de una sola vez en curso;
- el tween del tablero está activo;
- durante 1,5 s después de abrir un objeto o de una muerte;
- en el resto del tiempo, cuatro veces por segundo.

Medio, 1366×768 y densidad 1,5:

| Vista | Draw calls antes → después | CPU de render (ms) |
|---|---|---|
| Cripta · jefe | 723 → 295 | 13,9 → 3,3 |
| Cripta · revelada | 1101 → 676 | 17,1 → 7,4 |
| Forjas · jefe | 684 → 334 | 10,6 → 4,8 |
| Santuario · jefe | 557 → 215 | 9,2 → 4,7 |

Comprobado con capturas: tras `skipToBoss`, los héroes proyectan sombra en la sala del jefe y la sala inicial queda sin sombras fantasma. El tiempo de GPU en la sala del jefe sigue entre 9 y 15 ms en Medio. Es coste de fragmento: nueve luces puntuales a 2049×1152.

## Props estáticos fusionados

`BoardRenderer.mergeStaticProps()` funde las piezas rígidas de los props que nunca cambian de estado: antorchas, braseros, pilares, escombros, escaleras, runas, estatuas y decorado. Funde por material, por grupo de niebla y por bloques de 8×8 casillas.
- **Grupo de niebla:** cada grupo reúne las casillas que se revelan a la vez, así que un mesh fundido nunca enseña una sala sin explorar.
- **Bloques de 8×8:** conservan el descarte por frustum de cerca. Con bloques de 4×4 casi nada coincidía en un bloque, y sin bloques la sala del jefe subía de 268 a 495 draw calls porque ya no se descartaba nada.
- **Lo que queda fuera:** lo que `update()` mueve u oculta (llamas, cadenas), lo transparente, los sprites y los objetos con estado (puertas, cofres, sarcófagos, sellos, palancas).

Draw calls en Medio, en la misma pasada del banco:

| Vista | Antes | Fusionado |
|---|---|---|
| Cripta, jefe | 268 | 235 |
| Cripta, revelada | 689 | 555 |
| Forjas, jefe | 274 | 231 |
| Forjas, revelada | 582 | 495 |
| Santuario, jefe | 202 | 190 |
| Santuario, revelado | 548 | 459 |

La comparación de capturas antes y después (inicio y todo revelado) es idéntica, sin errores en consola. Los tiempos de GPU de esa pasada no sirven: el equipo estaba cargado y daba entre 20 y 170 ms en ambos casos.

## Pendiente

- Lo que queda en la sala del jefe son objetos con estado, sprites de llama, partes transparentes y figuras.
- Coste de fragmento en la sala del jefe: probar a reducir luces del grupo en Medio.
- Ultra: comparar en el banco la escala 1,0 frente a 1,15 y 10 frente a 16 luces.
- Preajuste Bajo: valorar sustituir los perfiles esculpidos por cápsulas y reducir segmentos.
- Barriles: siguen sueltos porque llevan partes animadas; se podrían fundir sus piezas fijas si el banco lo justifica.
