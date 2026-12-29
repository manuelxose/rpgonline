# Rendimiento de arte

## La Torre Celestial

Chrome WebGL, RTX 3070 Laptop, 24-12-2026, ventana de 1920 × 1080. Partida real con la cámara girando sin parar, siete segundos y una sola
pasada por fila, sin límite de fotogramas. **La gráfica estaba caliente:** entre 85 y 88 °C, y con carga continua se frena sola de 1.710 a unos 780 MHz.

| Calidad | Paso del Cuervo | Torre Celestial, antes del ajuste | Torre Celestial, ahora |
|---|---:|---:|---:|
| Baja | 136 FPS | 149 FPS | sin repetir |
| Media | 100 FPS | 39 FPS | 45 FPS |
| Alta | 42 FPS | 21 FPS | 34 FPS |

- **Con la gráfica frenada, la Torre no llega a 60 FPS en media ni en alta. En baja, sí.** A 1600 × 900, en media y con la cámara quieta, dio 60,9 FPS.
- **Los números bailan.** El freno entra y sale: repetida en otro momento, la fila del Paso del Cuervo en media dio entre 63 y 78 FPS. Valen como orden de magnitud.
- **El ajuste:** el castillo horneado, los riscos, el monte y el bosque ya no calculan los 13 fuegos, que no les llegan o ya llevan horneados. Riscos,
  monte y bosque se dibujan después del castillo, que los tapa en parte. La imagen casi no cambia: algo menos de brillo junto a los braseros.
- **Dónde se va el resto:** en pintar superficies. Sin escena, el fotograma baja a 5 ms. Castillo, riscos y terreno cuestan de 4 a 7 ms cada uno, y el
  suavizado de bordes ×4, otros 4. El río no se distingue del ruido.
- **Medir en ráfagas cortas engaña aquí.** `bench.mjs` mide 40 fotogramas y puede pillar la gráfica frenada o sin frenar. Para comparar, carga continua y control antes de cada prueba.
- **Sin medir en este tablero:** la calidad ultra y la gráfica integrada. En el tablero anterior la Iris Xe solo cumplía en baja.
- **Chrome elige la gráfica, no el juego.** En un portátil con dos, puede dibujar con la integrada aunque el juego pida la rápida. El medidor
  mide la rápida con `BENCH_DISCRETE=1` y las pruebas de navegador la fuerzan siempre; la primera línea de la salida dice cuál se usó.
- **Contexto gráfico.** Con el equipo cargado, Chrome a veces no consigue crear el contexto WebGL al arrancar. Ese día fallaron dos de
  cuatro exportaciones del tablero, una de ellas con ese error a la vista. Al repetir, entraron. La causa no está confirmada.

## Ampliación del bestiario (diciembre de 2026)

Partida real en la Cripta con la figura en juego, Chrome con WebGL, 1920 × 1080, preajuste gráfico por defecto. `ASHES_PORT=<puerto> node art/scripts/bestiary-capture.mjs all` repite la medida y deja `game.webp` y `metrics.json`.

| Medida (47 figuras, una por partida) | Mínimo–máximo | Mediana |
|---|---:|---:|
| Fotogramas por segundo | 18–54 | 29 |
| Dibujo por fotograma, ms de CPU | 1,5–5,1 | 2,1 |
| Llamadas de dibujo de la escena | 109–131 | 116 |
| Triángulos de la escena | 360.036–467.992 | 385.758 |
| Carga del GLB, ms | 188–1580 | 891 |
| Peso del GLB, KB | 1306–3885 | 2362 |

Los fotogramas por segundo no valen como referencia de velocidad: el equipo compartía procesador y memoria con otras sesiones y con el horneado. Sí valen las llamadas, los triángulos y el peso. Cada figura añade una malla y un material; no hay LOD porque la mayor tiene 136.592 triángulos y en una partida coinciden pocas. Falta repetirlo con el equipo en reposo.

## Bestiario del inventario (diciembre de 2026)

Partida real en la Cripta con la figura en juego, Chrome con WebGL, 1920 × 1080, preajuste gráfico por defecto. `ASHES_PORT=<puerto> node art/scripts/bestiary-capture.mjs all` repite la medida y deja `game.webp` y `metrics.json`.

| Medida (30 figuras, una por partida) | Mínimo–máximo | Mediana |
|---|---:|---:|
| Fotogramas por segundo | 9–49 | 30 |
| Dibujo por fotograma, ms de CPU | 1,4–7,4 | 3,0 |
| Llamadas de dibujo de la escena | 109–129 | 114 |
| Triángulos de la escena | 358.512–401.812 | 384.508 |
| Carga del GLB, ms | 65–12199 | 952 |
| Peso del GLB, KB | 1755–3268 | 2218 |

Los fotogramas por segundo no valen como referencia de velocidad: el equipo compartía procesador y memoria con otras sesiones y con el horneado. Sí valen las llamadas, los triángulos y el peso. Cada figura añade una malla y un material; no hay LOD porque la mayor tiene 71.256 triángulos y en una partida coinciden pocas. Falta repetirlo con el equipo en reposo.

## El Puente de Raíces

Chrome, RTX 3070 Laptop, 1600 × 900, diciembre de 2026. Tiempo de GPU medido con `EXT_disjoint_timer_query`, con la tarjeta frenada por temperatura (86 °C, 780 MHz de 1700): es el peor caso; a 1500 MHz sale la mitad. Encuadres: juego / medio / general.

| Barranco, calidad Alta | GPU ms a 780 MHz |
|---|---|
| MSAA ×4 en los dos búferes (antes) | 18,4 / 20,6 / 22,9 |
| MSAA ×4 solo donde se dibuja la escena | 15,9 / 18,4 / 20,4 |
| Calidad Media (×2) | 11,3–15,7 / 15,7 / 16,3 |

El mejor de dos pases de cada variante; con la tarjeta estrangulada los pases malos doblan estas cifras. Con la tarjeta menos caliente, las dos salas en reposo dan 60 fps. **En una sesión larga no se sostienen:** 15 minutos en Alta dieron 35 fps de mediana (p10: 19), con la tarjeta por encima de 86 °C y otras pruebas gráficas en marcha. Falta repetirla con la máquina libre y fría.

Barranco: ~160 llamadas y 1,2 M de triángulos en reposo. En acción se redibujaba la sombra de todo el bosque en cada fotograma (mediana de 2,57 M); ahora, uno sí y otro no (1,45 M).

**Carga.** El 90 % era `getProgramInfoLog`: el navegador esperaba cada shader por turno, con la página congelada. `BoardRenderer.shadersReady()` los pide todos a la vez con `compileAsync` y no dibuja hasta tenerlos. Vale para todos los mapas.

| Hasta que la imagen va fluida | Antes | Ahora |
|---|---:|---:|
| Barranco, primera carga | 16,3 s | 8,4 s |
| Corazón de Savia, primera carga | 10,8 s | 1,9 s |

## El acólito de Saradyn

Chrome WebGL, 2049 × 1152, 2026-12-23, `bench.mjs` con un proceso por ajuste. Milisegundos de GPU, inicio / vista general.

| | Baja | Media | Alta | Ultra |
|---|---|---|---|---|
| RTX 3070 Laptop (`BENCH_DISCRETE=1`) | 1,6 / 4,4 | 4,3 / 8,2 | 5,2 / 12,4 | 12,5 / 19,2 |
| Intel Iris Xe | 4,5 / 14,1 | 52 / 98 | 48 / 102 | 75 / 218 |

57–153 llamadas y 0,4–1,5 M de triángulos. Descarga: 53,5 MB de modelos y 18–38 MB de texturas KTX2.

El bosque se pinta de cerca a lejos y antes que el suelo, y el sombreado deja de mirar las figuras que no existen: la vista general pasó
de 17,2 a 8,2 ms en Media y de 30,3 a 12,4 ms en Alta. La tarjeta varía con la temperatura: entre dos pases de Alta seguidos hubo 19,0 y 12,4.

**Carga.** El primer bloqueo de la página bajó de 5,5 a 1,9 s: 4 s eran la distancia de cada punto del suelo al camino y al arroyo (`along`,
`land.ts`), que ahora prepara cada tramo una vez y recuerda el último punto. Los sombreadores del bosque se piden juntos al llegar sus modelos, y
el parón de 3 s a mitad de la película desaparece. Mientras una película de misión tapa el tablero, este no se dibuja (telón de `board.ts`):
en la Iris la película iba a tirones y ahora va a su ritmo.

**En gráfica integrada solo Baja va fluida.** Media y Alta dan unos 20 fps en juego; el Puente, en la misma Iris, 75 y 71 ms. Falta bajar el
coste por píxel (follaje con recorte y profundidad de campo) para esos equipos.

## El reposo de Rellegar

### El vado y los archivos, estilo «valle encantado» (2026-12-22)

RTX 3070 Laptop, 2049 × 1152, un navegador por mapa y calidad. La GPU estaba limitada por temperatura (88 °C, 780 de 2100 MHz) y con otras aplicaciones abiertas: las cifras solo sirven para comparar mapas entre sí.

| Mapa | Calidad | Apertura | General | Llamadas | Triángulos |
| --- | --- | --- | --- | --- | --- |
| `raven_pass` | alta | 21,6 ms | 40,5 ms | 414 / 594 | 11,6 M / 6,1 M |
| `rellegar_ford` | alta | 42,7 ms | 34,0 ms | 276 / 263 | 3,4 M / 2,0 M |
| `rellegar_archives` (bóveda) | alta | 13,5 ms | 7,4 ms | 91 / 210 | 0,5 M / 0,6 M |
| `raven_pass` | media | 5,8 ms | 42,8 ms | 414 / 257 | 8,9 M / 4,5 M |
| `rellegar_ford` | media | 17,4 ms | 26,2 ms | 276 / 263 | 3,2 M / 1,8 M |

De cerca, el follaje recortado del valle cuesta más que las coníferas del paso; en vista general, menos. Falta repetir la medida con la GPU en reposo. La fila de los archivos se midió aparte tras su rediseño, a 1710 MHz: dos pasadas dieron 43,7 / 46,1 ms y 13,5 / 7,4 ms, y en la segunda `raven_pass` dio 6,6 / 16,7 ms. No es comparable con las otras filas.

Recrear el tablero muchas veces seguidas en la misma pestaña (el medidor alterna calidades) acaba cerrándola: ocurre también en `raven_pass` y en `main` sin estos cambios. Por eso cada fila sale de un navegador nuevo.

Chrome WebGL, calidad media, 2049 × 1152, vista general. Con un arbusto por casilla de matorral se registraron 209 llamadas y 1 231 518 triángulos. En alta y ultra se mantienen los dos arbustos. El resultado local está en `test-results/rellegar-final/bench-webgl.json`.

La GPU ya estaba al 100 % y a 780 MHz al comenzar. Los 303,93 ms de GPU por fotograma quedan fuera del presupuesto y requieren una medición en reposo antes de comparar velocidades. Se descartó la primera toma de apertura porque aún se veía la cinemática. El medidor espera ahora a que termine. La nueva apertura registró 96 llamadas, 1 195 390 triángulos y 17,22 ms de GPU en `test-results/rellegar-apertura/bench-webgl.json`.

## Subterráneos HD-2D

Chrome, RTX 3070 Laptop, calidad media, 2049 × 1152, apertura, mediana de 40 dibujos por variante. `BENCH_AB=1` alterna mesa y entorno con el mismo encuadre. Resultados locales en `test-results/underground/bench-matched/bench.json`.

| Escenario | Mesa, GPU ms | Entorno, GPU ms |
|---|---:|---:|
| Cripta | 6,15 | 10,43 |
| Forjas | 7,25 | 5,24 |
| Santuario | 14,01 | 9,91 |
| Galerías | 13,96 | 12,98 |
| Veta Madre | 12,30 | 9,44 |
| Bóveda | 29,08 | 27,45 |
| Canal | 5,14 | 3,26 |
| Crisol | 5,13 | 106,72 |

La carga de GPU fue variable y algunas muestras incluyeron el refresco de sombras. El Crisol requiere otra medición aislada. No se da por aprobado el rendimiento global. El GLB y los cuatro WebP suman 3 636 558 bytes. Cada escenario carga solo la pintura de su familia por defecto.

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

`node art/scripts/bench.mjs`, con el servidor de desarrollo en el 4200. Abre su propio Chrome con la GPU real, sin depender del panel, a 1366×768 y densidad 1,5. Mide las tres mazmorras y los cuatro preajustes en dos vistas: la sala inicial y una vista general. Para cada caso guarda la mediana de GPU de 40 fotogramas y los demás datos en `test-results/bench/bench-webgl.json` (`bench-webgpu.json` con `BENCH_RENDERER=webgpu`).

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

## Regresión sospechada: A/B controlado (M03-C2, 18-12-2026)

Mismo `bench.mjs`, vistas `start,boss`, cuatro preajustes, intercalado A/B/A/B. A = rama `feature/m03c-blender-toolchain` sobre `2613fe9`, sin pieza de Blender. B = `5539c90`, la versión de las cifras de arriba, en un árbol de trabajo aparte, servida solo como cliente en el 4610. GPU antes de cada pasada: 0–15 % de uso, 780–1245 MHz, 86 °C. Durante las pasadas, otro Chrome del usuario usaba la GPU (≈ 29 %).

| Caso | A: draw calls / k tris | B: draw calls / k tris | GPU ms A (2 pasadas) | GPU ms B (2 pasadas) |
|---|---|---|---|---|
| Cripta · inicio · Medio | 97 / 163 | 229 / 303 | 5,6 · 2,6 | 3,2 · 3,3 |
| Cripta · inicio · Alto | 113 / 163 | 245 / 303 | 11,6 · 4,9 | 4,7 · 5,2 |
| Cripta · jefe · Medio | 233 / 253 | 720 / 598 | 5,2 · 4,5 | 7,5 · 7,4 |
| Forjas · jefe · Medio | 230 / 250 | 683 / 533 | 4,4 · 4,5 | 7,2 · 7,7 |
| Santuario · jefe · Medio | 180 / 253 | 556 / 505 | 4,4 · 4,4 | 6,2 · 6,0 |

Conclusión: **no hay regresión**. La rama actual dibuja menos (fusión de props estáticos y sombras bajo demanda) y en las salas del jefe gasta menos GPU. Las alarmas anteriores tenían dos causas:
- **Ruido**: el mismo caso varía hasta 5× entre pasadas (Cripta · inicio · Ultra: 41,5 y 8,4 ms en A) cuando la GPU cambia de reloj o la comparten Blender, E2E u otro Chrome.
- **Picos de sombras**: el banco mide `renderer.info` del último fotograma, que a veces es uno en el que se redibujan las sombras de las antorchas (≈ 1,1 M triángulos, 471–582 draw calls). Le pasa igual a B (pasada 4: 582 / 1048 k).

Para medir variantes: el procedimiento de la skill `ashes-runtime-optimization` (§5). Si la GPU ya está ocupada antes de empezar, la pasada no vale.

## Primera sección de mazmorra de Blender: osario de la Entrada (M03-C2)

`art/scripts/dungeon_section.py` → `assets/models/environment/ossuary_wall.glb`, en el muro norte de la Entrada de la Cripta (casillas 4–6). Valores deterministas, medidos en el juego:

| | Sin pieza | Con pieza |
|---|---|---|
| Cripta · inicio · Bajo (LOD1) | 94 draw calls · 163 k tris | 97 · 178 k |
| Cripta · inicio · Medio (LOD0) | 97 · 163 k | 100 · 212 k |
| GLB | — | 2,78 MB (7,1 MB al salir de Blender) |
| Texturas en VRAM | — | ≈ 3,5 MB (KTX2: normales UASTC 512², resto ETC1S 1024²; en WebP serían ≈ 34 MB) |
| Transcodificador Basis | — | 527 KB de wasm, una vez por sesión |

La arcada procedural y los estandartes del muro norte desaparecen bajo la pieza, así que en otras vistas el cómputo de draw calls queda igual o baja. Los ms de GPU con y sin pieza no se pudieron aislar: durante esas pasadas, otra sesión ejecutaba E2E con Chrome sin interfaz (≈ 45 % de la GPU) y Blender, e incluso las mazmorras sin pieza salieron 2–5× más lentas. Queda pendiente una medida emparejada con la GPU libre: encender y apagar la pieza en la misma página, seis veces.

## Viabilidad del resto de mejoras (M03-C2)

| Mejora | Estado | Evidencia o motivo |
|---|---|---|
| meshopt + KTX2 en piezas de entorno | Hecho | `tools/optimize-glb.mjs`; loader con `MeshoptDecoder` + `KTX2Loader` |
| LOD de entorno | Hecho | `LOD0`/`LOD1` en el GLB; Bajo usa LOD1 (19,6 k frente a 54,5 k tris) |
| Carga progresiva | Hecho (decorado) | las piezas llegan después del primer fotograma del tablero |
| meshopt en personajes | Hecho (M03-C3) | ver «Personajes con meshopt» abajo |
| LOD de personajes | Aplazado | mismo motivo; la cámara táctica apenas cambia de distancia |
| Instancias | No hace falta hoy | piezas repetidas ya fundidas por material en Blender y props fundidos por bloque |
| WebGPU con WebGL 2 de reserva | A/B hecho en M07 (ver abajo), no migrado | `WebGPURenderer` exige pasar bloom (`EffectComposer`), `onBeforeCompile` de piedra y muros y las consultas de tiempo a TSL/nodos. Necesita su propio hito con A/B; no se cambia de motor sin autorización |

## Personajes con meshopt (M03-C3, 18-12-2026)

`tools/compress-character.mjs`, llamado por `characters.py`: meshopt (`EXT_meshopt_compression` + `KHR_mesh_quantization`) con normales octaédricas de 8 bits, colores y pesos de 8 bits, rotaciones de 16 bits y animación remuestreada. Las posiciones se quedan en float: `character.ts` y `loadout.ts` sacan la altura y las cajas de la geometría, y cuantizar una malla con esqueleto pasa esa escala a las matrices de enlace. Las 11 figuras no tienen texturas (color por vértice), así que KTX2 no aplica.

| Medida | Antes | Después |
|---|---|---|
| 11 GLB de personajes | 8 247 664 B | 3 140 520 B (−62 %) |
| GLB descargados en una partida (los 11 + osario) | 11,0 MB | 5,93 MB |
| Decodificación meshopt de los 11 | — | ≈ 15 ms (Node, mismo WASM) |

Comprobado: dimensiones, triángulos, huesos y duración de los 26 clips idénticos en las 11 figuras (`validate_assets.py` sobre la copia decodificada); normales opuestas 124 → 126 en el peor caso, por la precisión de 8 bits. Las 11 importan en Blender (`character_import.py`). `characters.py hollow_guard` regenera el mismo GLB comprimido byte a byte. En el juego, capturas en los cuatro preajustes sin errores. La compresión solo afecta a la transferencia: de 24 filas del banco comparables con la pasada C1, 17 coinciden en draw calls y triángulos, y las otras 7 son los fotogramas de refresco de sombras ya descritos o diferencias de ±5 draw calls por el estado de la partida. Cuantizando también las posiciones se ganaría otro 7 % (2,6 MB), a cambio de leer la altura del esqueleto en vez de la geometría.

## Kit modular de la Cripta (M03-D, 18-12-2026)

`art/scripts/crypt_kit.py` (hoy `stone_kit.py --family limestone`): suelo de caliza y bloque de muro esculpidos como relieve en Blender y horneados en Cycles.

| | Antes (pintado) | Kit de Blender |
|---|---|---|
| Suelo | atlas WebP 1024², 3 mapas: 129 + 232 + 26 KB | mismos archivos y tamaño: 370 + 184 + 44 KB (el grano fino pesa en el color) |
| Muro | caja de 12 tris + WebP 256×320 | caja de 12 tris + atlas 2×2 KTX2 1024² (normales UASTC 512²) |
| GLB del muro | — | 414 KB (127 KB en WebP al salir de Blender) |
| Draw calls y triángulos | — | iguales: el bloque sigue en el mismo `InstancedMesh` |

Banco (`bench.mjs`, ms de GPU, mediana) de la Cripta con el kit:

| Vista | Bajo | Medio | Alto | Ultra |
|---|---|---|---|---|
| Inicio | 1,4 | 2,3 | 4,7 | 8,6 |
| General | 1,3 | 2,0 | 3,2 | 5,1 |
| Jefe | 2,1 | 4,7 | 11,8 | 16,0 |
| Revelada | 4,0 | 4,1 | 4,9 | 8,2 |

Todo queda por debajo de 16,7 ms y dentro de la variación entre pasadas descrita arriba; la sala del jefe en Ultra sigue siendo el caso más justo, como antes del kit. En esta pasada, la vista general en Medio y en Ultra contó 157 y 454 draw calls (95 y 111 en la anterior): la captura cayó mientras el tablero aún cargaba piezas. El kit no puede causarlo, porque no añade draw calls. La textura pintada del muro (≈ 30 KB) se sigue descargando: es la que se ve hasta que llega el GLB.

## Kit modular de las Forjas (M03-D, 18-12-2026)

`stone_kit.py --family basalt`: el mismo método con basalto. Sustituye el suelo pintado de las Forjas Anegadas y su caja de muro.

| | Antes (pintado) | Kit de Blender |
|---|---|---|
| Suelo | atlas WebP 1024², 3 mapas: 83 + 233 + 32 KB | mismos archivos y tamaño: 250 + 192 + 83 KB |
| Muro | caja de 12 tris + WebP 256×320 | `forge_wall.glb`: caja de 12 tris + atlas 2×2 KTX2, 409 KB |
| Draw calls y triángulos | — | iguales: el bloque sigue en el mismo `InstancedMesh` |

Banco (`bench.mjs`, ms de GPU, mediana) de las Forjas con el kit:

| Vista | Bajo | Medio | Alto | Ultra |
|---|---|---|---|---|
| Inicio | 1,7 | 3,1 | 4,9 | 13,3 |
| General | 1,1 | 3,6 | 3,2 | 9,6 |
| Jefe | 2,7 | 4,2 | 10,6 | 15,6 |
| Revelada | 0,6 | 5,0 | 9,0 | 7,2 |

Todo queda por debajo de 16,7 ms. Frente a la medida anterior de las Forjas (inicio 1,3 / 2,5 / 10,4 / 15,4; general 1,8 / 2,5 / 3,2 / 6,0), las diferencias van en los dos sentidos y caben en la variación entre pasadas: el kit no añade draw calls ni triángulos, solo cambia texturas. La sala del jefe en Ultra sigue siendo el caso más justo. Transferencia del banco: WebP 684 KB, GLB 6,05 MB.

## A/B de WebGPURenderer (M07, 18-12-2026)

En desarrollo, el tablero se puede dibujar con el `WebGPURenderer` de three (r187): `?renderer=webgpu`, o `webgpu-gl` para el mismo renderer sobre su reserva WebGL 2. Medir: `BENCH_RENDERER=webgpu node art/scripts/bench.mjs`. En producción siempre es `WebGLRenderer`. Todo lo que importa `three/webgpu` y TSL vive en `render/gpu.ts`, un chunk perezoso de 144 KB (632 KB sin comprimir) que solo se descarga si se pide. La descarga inicial sigue en 1,66 MB, igual que `main`.

Qué se portó: bloom (`RenderPipeline` + `BloomNode`, mismos parámetros), el entorno PMREM y el suelo de losas (`onBeforeCompile` → material de nodos con la misma celda de atlas, banda de borde y tinte por mazmorra). Los muros, figuras y props pasan solos a nodos.

Banco, 3 mazmorras × 4 preajustes × 4 vistas, 48 casos (segunda pasada, con la GPU libre):

| Preajuste | GPU WebGL (mediana / máx.) | GPU WebGPU (mediana / máx.) | CPU WebGL | CPU WebGPU |
|---|---|---|---|---|
| Bajo | 3,6 / 11,6 | 0,5 / 0,9 | 2,9 | 3,0 |
| Medio | 5,8 / 12,5 | 3,8 / 8,1 | 4,0 | 4,8 |
| Alto | 9,3 / 18,9 | 4,1 / 9,8 | 4,5 | 7,4 |
| Ultra | 16,6 / 34,3 | 8,6 / 14,6 | 5,0 | 6,5 |
| Todos | 6,8 (10 casos > 16,7 ms) | 3,5 (ninguno > 16,7 ms) | 3,9 | 5,0 |

En la primera pasada, con otra carga en la GPU, las medianas fueron 6,5 ms (WebGL) frente a 6,6 ms (WebGPU), con la CPU en 3,4 frente a 5,5 ms. WebGPU sobre WebGL 2 dio 15,1 ms de GPU, con picos de 204 ms en Ultra, y queda descartado. Los dos relojes de GPU no son idénticos: el temporizador de WebGL incluye esperas entre envíos y los timestamps de WebGPU cubren solo los pases. La lectura honesta es «GPU igual o mejor y CPU entre un 30 y un 60 % peor», no «el doble de rápido».

Imagen en Medio, en luminancia media de la captura: Forjas 57,1 frente a 58,7 y Santuario 71,4 frente a 71,9, con 2,6–3,1 de diferencia media por píxel. Un suelo más claro en WebGPU venía del tinte por mazmorra (`material.color`): `colorNode` lo sustituía. Ya está corregido con `materialColor`.

Lo que WebGPU aún no reproduce (necesita TSL o rehacerse):

- `onBeforeCompile` de la pintura de miniaturas (`miniatures.ts`) y de los personajes (`character-paint.ts`): salen con el material base. Los hechizos sí salen iguales desde el 29-12-2026: `spells/weave.ts` pasa sus shaders a nodos y `art/scripts/weave-check.mjs` compara los dos motores píxel a píxel.
- Partículas `Points` con textura: WebGPU solo dibuja puntos de 1 px (de ahí el aviso «Vertex attribute "uv" not found»). Habría que pasarlas a sprites instanciados.
- La primera mazmorra tarda más de 5 s en dar su primer fotograma, porque se compilan todos los pipelines. Haría falta `compileAsync` detrás de la pantalla de carga.
- `info.render.triangles` vale 0 en WebGPU y `drawCalls` cuenta pases extra (hasta 957 frente a 577).
- Siguen en WebGL la bandeja de dados, el Estudio, el menú y los retratos.

Decisión: se queda `WebGLRenderer`. WebGPU no está bloqueado por rendimiento de GPU, sino por la CPU y por los huecos visuales de arriba. El A/B queda en el código, solo en desarrollo, para repetir la medida cuando se porten esos materiales a TSL.

## Llegada de los héroes (23-12-2026)

`node art/scripts/arrival-capture.mjs --bench --quality <preset> [--map <mapa>] [--discrete]`, a 1280×720. En los cuatro momentos más caros alterna fotogramas con y sin la llegada (ABBA) en la misma escena, así que lo que otros programas carguen en la GPU pesa igual en los dos lados. La columna «Control», ya sin llegada, da casi el mismo valor en ambos.

En este portátil hay dos gráficas y **Chrome usa la integrada si no se le pide otra cosa**. `--discrete` pide la dedicada; el guion escribe cuál ha usado.

GPU, ms (mediana, sin → con llegada):

| Gráfica · mapa · preset | Descenso | Aterrizaje | Dos a la vez | Tercer aterrizaje | Control |
|---|---|---|---|---|---|
| RTX 3070 · Cripta · Bajo | 0,26 → 0,31 | 0,25 → 0,31 | 0,29 → 0,39 | 0,33 → 0,46 | 0,35 → 0,37 |
| RTX 3070 · Cripta · Medio | 0,87 → 0,90 | 0,88 → 1,01 | 0,97 → 1,24 | 1,08 → 1,57 | 1,16 → 1,17 |
| RTX 3070 · Cripta · Alto | 1,67 → 2,19 | 1,72 → 2,05 | 1,96 → 3,16 | 1,85 → 2,52 | 6,82 → 7,81 |
| RTX 3070 · Cripta · Ultra | 5,82 → 7,10 | 5,81 → 7,09 | 7,34 → 9,15 | 6,83 → 8,97 | 4,90 → 4,83 |
| RTX 3070 · Paso del Cuervo · Medio | 3,02 → 3,42 | 2,28 → 2,68 | 2,67 → 3,38 | 3,32 → 4,33 | 3,16 → 3,16 |
| RTX 3070 · Paso del Cuervo · Alto | 4,17 → 4,79 | 3,07 → 3,45 | 4,76 → 6,10 | 9,05 → 11,06 | 3,39 → 3,35 |
| Iris Xe · Cripta · Bajo | 4,06 → 4,48 | 4,01 → 4,61 | 4,34 → 5,60 | 4,16 → 5,49 | 3,81 → 3,80 |
| Iris Xe · Cripta · Medio | 8,92 → 9,69 | 8,41 → 9,34 | 9,79 → 11,91 | 9,89 → 12,00 | 10,82 → 10,84 |
| Iris Xe · Cripta · Alto | 19,34 → 22,33 | 18,74 → 21,99 | 18,26 → 23,46 | 17,90 → 23,37 | 19,76 → 19,70 |

La GPU dedicada cambia de reloj sola: compara dentro de una celda, no entre celdas (en Cripta · Alto el control bajó de frecuencia).

Partida corriendo a su ritmo (`--fps`), otros programas en marcha:

| Gráfica · mapa · preset | Llegada | Partida que sigue |
|---|---|---|
| RTX 3070 · Cripta · Alto | 66 FPS, p95 43 ms | 106 FPS, p95 39 ms |
| RTX 3070 · Paso del Cuervo · Alto | 56 FPS, p95 39 ms | 75 FPS, p95 42 ms |
| Iris Xe · Cripta · Medio | 42 FPS, p95 56 ms | 42 FPS, p95 48 ms |

- **Coste:** de 0,03 a 2,1 ms de GPU por fotograma en la RTX 3070 y de 0,4 a 5,5 ms en la integrada, durante los 8–10 s de la llegada. Después, cero.
- **CPU:** 1,9–5,5 ms por fotograma dibujado. La bruma avanza a 40 pasos por segundo, de 4 a 6 ms cada uno en Alto con la máquina cargada, hasta que se disipa.
- **Draw calls:** de 3 a 5 más (grietas, bruma, partículas y distorsión del aire). Como los héroes van entrando, el total durante la llegada (70–121) no llega al de la partida (92–124).
- **Memoria:** al acabar se libera lo que añade: 6 geometrías, 2 texturas y entre 11 y 18 programas de shader según el preset. La biblioteca de clips crece de 3,52 a 3,80 MB por los nueve aterrizajes.
- **Tirones:** había cuatro, de 90 a 320 ms: al aparecer el primer héroe, al devolverle sus materiales, con el primer sonido y al devolver el control. Eran shaders, sombras, reverberación y una ficha de héroe que se preparaban en ese momento; ahora se preparan durante la carga (`rehearse`, `AudioService.hall`, `game.html`). **Queda uno:** el fotograma en que vuelve el control tarda 56 ms, casi todo esperando a que el navegador pinte la barra. Con la máquina saturada el revisor midió ahí saltos de 110–164 ms.
- **Bruma:** era casi todo el coste, más que la escena entera de la Cripta. Se dibujan solo las teselas donde hay bruma, los píxeles vacíos se descartan antes del ruido y las capas bajan de 12/18/26 a 10/14/20 en Medio, Alto y Ultra, sin diferencia visible al comparar capturas.
- **Carga:** el primer dibujo del tablero espera a que se enlacen los shaders (21 s con la integrada y sin caché). Ya pasaba sin la llegada. Desde la fusión, `shadersReady` pide todos los shaders a la vez y no congela la página; estas cifras son anteriores y no se han repetido.

Lo que no cubre: una máquina en reposo, móviles y la Iris Xe en exteriores.

## Dados modelados (ASHES-DICE-01, 23-12-2026)

Bandeja del laboratorio a 1600×1000 en Iris Xe, con todos los dados parados; 90 fotogramas con lectura de un píxel para esperar a la GPU. Medido con otras sesiones trabajando en el mismo equipo.

| Dados | Aspecto | Llamadas | Triángulos | Mediana | p95 |
|---|---|---|---|---|---|
| 4 | Pintados (campaña) | 67 | 5.892 | 6,6 ms | 21,5 ms |
| 4 | Modelados | 55 | 7.788 | 4,2 ms | 6,6 ms |
| 12 | Pintados (campaña) | 195 | 17.668 | 8,7 ms | 13,1 ms |
| 12 | Modelados | 159 | 23.356 | 4,8 ms | 6,4 ms |

Los siete GLB suman 8,7 MB (0,92 a 1,78 MB cada uno, 972 triángulos y mapas de 1536×1024 en KTX2). Solo se descargan con el perfil experimental o en el laboratorio: una partida de campaña no pide ninguno.

## Pendiente

- Repetir la medida emparejada del osario con la GPU libre.
- KTX2 en los personajes MPFB cuando lleven texturas.
- Lo que queda en la sala del jefe son objetos con estado, sprites de llama, partes transparentes y figuras.
- Coste de fragmento en la sala del jefe: probar a reducir luces del grupo en Medio.
- Ultra: comparar en el banco la escala 1,0 frente a 1,15 y 10 frente a 16 luces.
- Preajuste Bajo: valorar sustituir los perfiles esculpidos por cápsulas y reducir segmentos.
- Barriles: siguen sueltos porque llevan partes animadas; se podrían fundir sus piezas fijas si el banco lo justifica.
