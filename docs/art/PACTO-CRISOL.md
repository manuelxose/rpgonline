# El Pacto del Crisol

Misión de dos encuentros enlazados: `crucible_observatory` (El Observatorio del Hollín) y `crucible_chamber` (La Cámara del Crisol). En el primero hay que sacar cinco núcleos de condensación por el andén de carga antes de que se cierre la ventana. En el segundo, derribar al Custodio Vhar mientras la presión del crisol sube. Lo que se saque del primero decide con cuánta presión empieza el segundo.

## Auditoría previa

| Qué pide el encargo | Qué había ya | Qué falta |
| --- | --- | --- |
| Rejilla con alturas, pisos y conectores | `elevation`, `deck`, escaleras, rampas y saltos (`map.ts`, `pathfinding.ts`); línea de visión con pisos | Montacargas: un paso entre dos alturas que se abre y se cierra |
| Encuentro declarado como datos | `EncounterDef` (`encounter.ts`) y su panel en el creador de mundos | Cargas que se llevan, medidores que suben por ronda, aparatos con espera |
| Dos mapas y consecuencias | Misiones por secciones (`mission.next`, `s.entered`, `s.outcomes`) | Que el medidor de B arranque según cómo acabó A |
| Jefe con estados | Fases por vida, cartas con aviso y marcas en el suelo (`beasts.ts`) | Canalizar, sobrecalentarse y quedar expuesto |
| Aspecto | Juego de piedra tallada en Blender que levanta la arquitectura desde el mapa (`vault.ts`, `art/scripts/masonry`) | Terrazas abiertas al vacío, suelos circulares, barandas de hierro, pasarela, maquinaria con clips |
| Enemigos | 84 del bestiario; ninguno es un vigía, sabueso o autómata de la Orden | Cuatro figuras nuevas |
| Guardado, reconexión, niebla | Servidor autoritativo, instantáneas y `redact.ts` | Nada: los estados nuevos viajan en la misma instantánea |

Referencia de rendimiento antes de tocar nada: la de `LITURGIA-CARMESI.md` (misma máquina y mismo aspecto).

## ADR: decisiones de arquitectura

1. **Todo es dato.** Ninguna regla nombra estos mapas ni a Vhar. Los medidores, las cargas, el montacargas, la espera de los aparatos y las posturas de un jefe son campos de `EncounterDef`, `MapDef` o la ficha del enemigo, y se editan en el creador de mundos.
2. **Un solo medidor para alarma y presión** (`gauges`). La alarma de A y la presión de B son la misma pieza con números distintos: sube al cerrar la ronda, avisa a partir de un valor, deja de avisar por debajo de otro y, al llegar al tope, concede una ronda entera antes de romperse. Dos árbitros distintos acabarían contradiciéndose.
3. **Los núcleos son objetos del tablero, no cosas del inventario** (`cargo`). Su sitio (tablero, encima de alguien, fuera, perdido) y su estabilidad son dos datos aparte, como pide el encargo, y cada núcleo es un único objeto, así que no puede duplicarse.
4. **El montacargas es un paso, no una animación** (`MapDef.lifts`). Une dos casillas vecinas de distinta altura y solo se puede usar con su marca encendida. Vale igual para héroes y para la IA porque lo resuelve la búsqueda de caminos. La plataforma se mueve cuando el servidor confirma el paso.
5. **Alturas:** un nivel es media unidad. Los +2,4 m del encargo son 4 niveles, los −1,2 m son −2, los +1,8 m son 3 y los −4 m son −6. Se conservan proporciones y se respeta que un tramo de escalera sube dos niveles por casilla.
6. **Prioridad del último instante:** si Vhar cae en la misma ronda en que se cumple el plazo, gana la compañía. La muerte se resuelve al ocurrir y la presión solo al cerrar la ronda.
7. **Arquitectura desde el mapa.** Los planos se dibujan en `art/scripts/crisol/plan.py`. El aspecto `vault` levanta muros, arcos y barandas. Se le añaden terrazas que caen a la niebla, suelos circulares, pasarelas de hierro y un viaducto, que sirven a cualquier mapa.
8. **Las máquinas llevan clips.** Se exportan de Blender con sus piezas separadas y sus acciones con nombre; el juego las reproduce al recibir el estado del servidor y nunca al revés.

## Planos

`python art/scripts/crisol/plan.py` los imprime y escribe `crucible-plans.ts`.

| Observatorio | Altura | Papel |
| --- | --- | --- |
| Recepción | +2 | Llegada, en una terraza sobre la niebla |
| Pasarela | +2 | Cruza el patio por arriba hasta la galería; se camina también por debajo |
| Patio del horno | 0 | Centro; el foso ocupa el medio y se rodea |
| Galería de condensación | +2 | Estación y vigías |
| Filtros inferiores | −1 | Rampa desde el patio, canal seco, segunda estación, escalera de servicio al taller |
| Taller | 0 | Sabuesos, cofres, cobertura |
| Andén de carga | 0 | Terminal y pie del montacargas |
| Salida de mantenimiento | 0 | Tras la reja; de ahí parte el viaducto |

| Cámara | Altura | Papel |
| --- | --- | --- |
| Esclusa | 0 | Llegada |
| Anillo | 0 | Rodea el pozo; dos caminos a la plataforma |
| Regulación térmica | +1,5 | Volante; galería directa a la plataforma |
| Plataforma del Custodio | +1,5 | Vhar |
| Purga | 0 | Palanca; al usarla se abre el atajo |
| Enfriamiento | −1 | Compuerta y estanque |
| Pozo y foso | −3 | No se pisa |
| Evacuación | 0 | Tras la reja, el botín |

Capturas del esqueleto en el juego: `pacto-crisol/blockout-observatorio.jpg` y `pacto-crisol/blockout-camara.jpg`.

## Reglas

Perder no corta la campaña. Los datos están en `packages/game-core/src/content/crucible-pact.ts`. Las piezas nuevas (`gauge.ts`, `cargo.ts`, montacargas, mandos con descanso y posturas de jefe) sirven a cualquier mapa y se editan en el panel de encuentros del creador de mundos.

| Qué pide el encargo | Cómo funciona aquí | Prueba (`crucible.spec.ts`) |
| --- | --- | --- |
| Cinco núcleos | Coger, asentar en un alambique y depositar en la terminal: una acción cada cosa. La semilla decide dónde están | «se cogen, se estabilizan y se depositan…», «la semilla decide…» |
| Nadie duplica un núcleo | Un solo dueño; quien cae lo suelta al lado, donde se pueda coger | «no se cogen de lejos ni dos veces…», «quien cae suelta el suyo…» |
| Alarma | +1 por ronda. Avisa en 2 y 5, llama refuerzos en 3 y 6, y nunca más | «sube una por ronda, avisa una antes…» |
| Refuerzos limpios | Nunca encima de alguien ni a la vista si hay un sitio que no se vea | «nadie llega encima de otro…» |
| Final de A | 4–5 núcleos, éxito; 2–3, parcial; 0–1 o toda la compañía caída, revés. Los tres siguen a B | e2e: «el observatorio acaba…» |
| Presión | De 0 a 100. Empieza en 20, 35 o 50 según A. Sube 4 por ronda con dos héroes, 6 con tres y 8 con cuatro (la propuesta era 12 siempre; con 12 el jugador automático casi nunca ganaba). En el Acto II y en experto, 2, 3 y 6 | «no sale de 0 a 100…», «en el acto…, sube… por ronda desde la primera» |
| Térmico, enfriamiento, purga | −15 con dos rondas de descanso; −10 y la subida siguiente 6 menor; −20 una sola vez y abre el atajo | «el volante descansa dos rondas…» |
| Aviso y crisis | Avisa en 70 y calla por debajo de 45. En 100 queda una ronda entera para bajarla | «avisa a los 70…», «en el tope queda una ronda entera…» |
| Vhar | Guardia, canaliza (+8), sobrecalentado con el aviso encendido y expuesto si lo hieren bastante mientras canaliza. A media vida acuden sabuesos, salvo en el Acto II con dos o tres héroes | Bloque «Vhar» |
| Empate del último instante | Su muerte se resuelve al ocurrir y la presión al cerrar la ronda: quien lo derriba a tiempo gana | e2e: «Vhar cae con la presión a…» |

### Finales

| Final | Cuándo | Qué deja |
| --- | --- | --- |
| La noche más clara | Vhar cae con la presión por debajo de 70 | 1 de experiencia; vuelven las estrellas |
| Tres días de verde | Cae con 70 o más | 1 herida a cada héroe |
| Una columna muy recta | La presión se rompe | 2 heridas a un héroe |
| De vuestra talla | Cae la compañía | 1 herida a cada héroe |

Ningún objeto nuevo en el catálogo: los arcones dan pociones de curación que ya existían.

## Equilibrio

`npx tsx src/tools/pact.ts 40`, desde `packages/game-core`: un jugador automático sencillo que juega cadenas completas (A y después B). Acto II y experto, 100 por celda (cada porcentaje puede bailar unos diez puntos); Acto I y avanzado, 40 (unos quince). Medido otra vez el 26-12-2026: la misión de Arrizon cambió el jugador automático y las cifras anteriores ya no valían.

| Dificultad | Héroes | Núcleos | A: éxito / parcial / revés | Gana B | Éxito / costoso | Pierde por presión | Cae el grupo |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Acto I | 2 | 1,9 | 0 / 33 / 7 | 24 de 40 (60 %) | 3 / 21 | 6 | 10 |
| Acto I | 3 | 1,9 | 0 / 29 / 11 | 19 de 40 (48 %) | 0 / 19 | 17 | 4 |
| Acto I | 4 | 2,2 | 3 / 28 / 9 | 31 de 40 (78 %) | 1 / 30 | 9 | 0 |
| Acto II | 2 | 1,1 | 0 / 38 / 62 | 34 de 100 (34 %) | 10 / 24 | 12 | 54 |
| Acto II | 3 | 0,6 | 0 / 16 / 84 | 51 de 100 (51 %) | 2 / 49 | 25 | 24 |
| Acto II | 4 | 1,0 | 1 / 32 / 67 | 49 de 100 (49 %) | 1 / 48 | 40 | 11 |
| Épico avanzado | 2 | 1,8 | 0 / 31 / 9 | 25 de 40 (63 %) | 3 / 22 | 9 | 6 |
| Épico avanzado | 3 | 1,7 | 0 / 25 / 15 | 15 de 40 (38 %) | 0 / 15 | 24 | 1 |
| Épico avanzado | 4 | 2,0 | 0 / 28 / 12 | 34 de 40 (85 %) | 0 / 34 | 5 | 1 |
| Épico experto | 2 | 0,9 | 0 / 28 / 72 | 46 de 100 (46 %) | 12 / 34 | 10 | 44 |
| Épico experto | 3 | 0,7 | 0 / 10 / 90 | 41 de 100 (41 %) | 3 / 38 | 35 | 24 |
| Épico experto | 4 | 0,8 | 0 / 17 / 83 | 44 de 100 (44 %) | 0 / 44 | 51 | 5 |

**Suavizado para dos y tres héroes (25-12-2026).** Con las reglas de antes, el Acto II y Épico experto se ganaban entre el 8 y el 18 % de las veces. Con dos héroes caía sobre todo el grupo; con tres, reventaba la presión. Ahora, solo en el Acto II (Épico experto usa sus cifras) y solo con dos o tres héroes, la presión sube la mitad por ronda y no acuden sabuesos cuando Vhar llega a media vida. Son disparadores del mapa (`slower_*`, `half_pack*`), sin reglas nuevas. Medido aparte con 100 cadenas por celda:

| Dificultad | Héroes | Antes | Ahora |
| --- | --- | --- | --- |
| Acto II | 2 | 10 % | 34 % |
| Acto II | 3 | 6 % | 52 % |
| Épico experto | 2 | 14 % | 42 % |
| Épico experto | 3 | 9 % | 47 % |

**Suavizado para cuatro héroes (26-12-2026).** Con cuatro héroes casi todas las derrotas eran por la presión. En el Acto II y en experto sube ahora 6 por ronda, no 8 (los mismos disparadores `slower_*`). Los sabuesos de media vida siguen acudiendo.

| Dificultad | Héroes | Antes (300 cadenas) | Ahora (300 cadenas) |
| --- | --- | --- | --- |
| Acto II | 4 | 35 % | 47 % |
| Épico experto | 4 | 32 % | 49 % |

La diferencia que se había medido entre las dos (29 y 40 %) era azar de una muestra de 100. Con 5 por ronda ganaban el 66 y el 63 %: demasiado al lado de los grupos de tres. Acto I, avanzado y los grupos de dos y tres salen idénticos con y sin este cambio.

El jugador automático casi nunca saca cuatro núcleos y casi siempre gana con la presión por encima de 70. Falta ver qué hace una persona.

## Arte

- **Dos `.blend` de escena:** `art/blender/crisol/observatorio.blend` y `camara.blend`. Los levanta `art/scripts/masonry/render.py --save=` leyendo el tablero del juego, así que son la misma escena pieza por pieza, con sus luces y cámaras.
- **Biblioteca de piezas:** `art/blender/crisol/machines.blend` (18 máquinas con sus partes separadas y sus acciones con nombre) y `art/blender/masonry/{kit,pavements}.blend` (arquitectura, muebles y suelos).
- Los `.blend` quedan fuera de git, como todos los del proyecto; los GLB y las texturas, dentro. Todo se rehace con los guiones de `art/scripts/`.
- **Sin servicios de pago.** Las láminas del libro son fotografías del tablero repintadas con guiones propios.

### Segunda pasada de las escenas (25-12-2026)

Comparadas con la lámina del encargo, a las dos les faltaba detalle, luz y fondo. [Antes y después](../evidencias/crisol/antes-y-despues.jpg), con las mismas cámaras.

| Qué se añadió | Tipo de decorado | Dónde está hecho |
| --- | --- | --- |
| Bajos de una terraza, abiertos y con luz: almacén de frascos, banco de destilar y boca de horno | `undercroft_a`, `_b`, `_c` (2 casillas; terrazas de 3 a 5 niveles) | `crucible.py`, `vault.ts` |
| Boca de agua en el muro de un canal, con su cascada | `weir` (2 casillas; caída de 2,9 o más) | `crucible.py`, `falls()` en `masonry.ts` |
| Alfombra de la Orden, que sigue los peldaños. Se corta en los suelos redondos, donde taparía la rejilla | `runner` (2 de ancho) | `crucible.py`, `vault.ts` |
| Enredadera carmesí, en terrazas y muros | `creeper` | `wild.py` |
| Calderas de tres colores, con fuego y columna de vidrio | `boiler_red`, `_green`, `_violet` (3 de ancho) | `machines.py` |
| Gran esfera armilar que gira bajo la cúpula | `great_sphere` | `machines.py` |
| Torres con alguna ventana encendida, en la niebla | Solas, con `mountains` y `ruins` en el entorno | `far_tower` |

Todas están en la paleta del creador de mundos. Además:

- El crisol se rehízo: el borde pasa de 1,47 a 2,06 casillas de radio, con cadenas más gruesas, brasas bajo la panza y adornos de latón.
- La cúpula es dorada, el enlosado del patio es más gris y los filtros tienen suelo de adoquín.
- Hay más mobiliario y fuego en taller, andén, filtros, plataforma y salas de la Cámara, siempre contra los muros y en casillas marcadas en el plano.
- **Dos arreglos que valen para todos los mapas de bóveda.** Un charco ya no devuelve la luna como un foco blanco. Y cuando una pared baja para dejar ver, los vanos de dos casillas bajan enteros; antes la mitad quedaba al aire con el relleno a la vista.

### Los 27 recursos del manifiesto

El juego usa nombres propios del proyecto, que no cambian. Las rutas de los GLB son `apps/web/public/assets/models/environment/` y `…/characters/`.

| Pedido | En el juego | Estado |
| --- | --- | --- |
| `crisol.scene.observatory`, `.chamber` | Mapas `crucible_observatory`, `crucible_chamber`. Se montan por piezas, sin un GLB único por escena: así el editor puede cambiarlas y la rejilla manda | PASS |
| `crisol.arch.floor.limestone`, `.basalt` | Suelos `limestone` y `basalt`, más `round_pit` y `round_ring` | PASS |
| `crisol.arch.wall.arch` | `mason_wall_*`, `portal_*`, `pier_*`, `buttress`, `arcade` | PASS |
| `crisol.arch.stairs.ramp` | `mason_steps_*`, `cheek`, `newel` | PASS |
| `crisol.arch.bridge` | `mason_catwalk*`, `viaduct*` | PASS |
| `crisol.arch.rail` | `mason_railing_*`, `post*` | PASS |
| `crisol.arch.channels` | `mason_edge`, `tunnel`, `sluice`, `floor_drain`, foso y agua | PASS |
| `crisol.arch.door` | Arco `portal_1` y reja de hierro que sube | PARCIAL: la reja se construye en el código del juego, sin maestro en Blender |
| `crisol.prop.core` | `crisol_core` (`idle`, `pickup`, `carry`, `drop`, `stabilize`, `deposit`) | PASS |
| `crisol.prop.station` | `crisol_still` | PASS |
| `crisol.prop.terminal` | `crisol_terminal`; enseña un núcleo por cada entrega | PASS |
| `crisol.prop.furnace` | `crisol_furnace`; sigue la alarma | PASS |
| `crisol.prop.lift` | `crisol_lift` y su mando `crisol_panel` | PASS |
| `crisol.prop.alembic` | `crisol_alembic_*`, `crisol_vat_*` | PASS |
| `crisol.prop.chest` | `mason_coffer_closed`, `mason_coffer_open` | PASS |
| `crisol.prop.thermal`, `.cooling`, `.purge` | `crisol_thermal`, `crisol_cooling`, `crisol_purge` | PASS |
| `crisol.prop.crucible` | `crisol_crucible` (`stable`, `active`, `warning`, `critical`, `resolved`) | PASS |
| `crisol.prop.pipes` | `mason_bay_pipes`, `mason_floor_pipes` | PASS |
| `crisol.prop.banner` | `mason_bay_banner`, `order_standard` | PASS |
| `crisol.enemy.watch`, `.hound`, `.automaton` | `ash_watch`, `slag_hound`, `soot_automaton`, en [bestiary](bestiary/README.md) | PASS |
| `crisol.boss.vhar` | `vhar`, con guardia, canalizar, sobrecalentado y expuesto | PASS |

### Sonido

Todo se sintetiza en el juego (`core/audio.ts`, `core/soundscape.ts`); no hay audio de terceros.

| Pedido | En el juego |
| --- | --- |
| `hero_arrival` | La llegada escalonada de siempre |
| `core_pickup`, `core_bubble`, `core_deposit` | `glass`, `boil`, `seal` |
| `furnace`, `crucible_bubble` | Fuentes `furnace` y `cauldron`, que suben al acercarse |
| `lift_chain`, `door` | `hoist`, `gate` |
| `valve`, `purge` | `valve`, `steam`; además `sluice` en la compuerta y `pressure` en el aviso |
| `amb.observatory`, `amb.chamber` | Viento y brasas al aire libre; bajo tierra, sin viento, el peso de la roca |

## Rendimiento

RTX 3070 Laptop, Chrome, WebGL, 1920 × 1080, `art/scripts/crisol/perf.mjs`. Media y percentil 95 por fotograma, en milisegundos, con el servidor de desarrollo. Cada mapa, en un navegador nuevo.

| Mapa | Calidad | Inicio | Centro | General | Jefe | Llamadas | Triángulos | Memoria JS | Carga en frío |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Observatorio | Alta | 7,8 / 10,4 | 6,8 / 9,9 | 10,7 / 12,6 | 9,5 / 11,6 | 187–666 | 2,8–6,6 M | 281 MB | 19,7 s |
| Observatorio | Baja | 5,6 / 6,5 | 5,7 / 6,7 | 6,7 / 9,5 | 5,6 / 6,9 | 170–388 | 2,8–3,4 M | 316 MB | — |
| Cámara | Alta | 15,5 / 22,3 | 15,5 / 21,8 | 21,3 / 27,9 | 19,3 / 22,5 | 138–318 | 3,8–4,5 M | 280 MB | 20,9 s |
| Cámara | Media | 10,8 / 17,2 | 9,3 / 16,1 | 17,3 / 22,7 | 14,7 / 19,8 | 138–318 | 3,8–4,5 M | 314 MB | — |
| Cámara | Baja | 5,9 / 7,8 | 5,6 / 6,8 | 8,6 / 11,4 | 7 / 9,4 | 121–301 | 3,8–4,5 M | 317 MB | — |
| Liturgia carmesí | Alta | 17,6 / 20,7 | 20,8 / 23,3 | 21,8 / 24,9 | 19,4 / 22,8 | 213–444 | 3,2–3,5 M | 272 MB | 20,8 s |
| Archivos de Rellegar | Alta | 17,8 / 20,8 | 16,9 / 22,1 | 21 / 28,7 | 20,6 / 25,9 | 218–488 | 2,5–2,8 M | 262 MB | 19,9 s |
| Cripta de Cenizas | Alta | 5,5 / 6,6 | 5,7 / 7,2 | 5,8 / 6,6 | 5,6 / 6,9 | 261–596 | 0,3–0,5 M | 161 MB | 8,8 s |

**Cuidado al comparar filas.** Se midieron seguidas y el portátil se calienta. A 84–88 °C la gráfica baja sola de 1.710 a 780 MHz, y la misma vista de la Cámara pasa de 10 a 23 ms sin que cambie nada en la escena. El Observatorio se midió el primero, en frío; la Cámara y la Liturgia, ya en caliente.

**Antes y después.** Los tres mapas que ya existían, en `main` y en esta rama, en calidad alta:

| Mapa | `main`: inicio, centro, general, jefe | Rama |
| --- | --- | --- |
| Liturgia carmesí | 17,6 · 20,9 · 20,3 · 19,4 | 17,6 · 20,8 · 21,8 · 19,4 |
| Archivos de Rellegar | 17,8 · 18,4 · 21,3 · 21,4 | 17,8 · 16,9 · 21 · 20,6 |
| Cripta de Cenizas | 10,4 · 10,7 · 10,2 · 9,9 | 5,5 · 5,7 · 5,8 · 5,6 |

La rama no los encarece. La mejora de la Cripta no es real: es la temperatura.

**Lo que cuesta la segunda pasada de las escenas.** Versión anterior y nueva compiladas y medidas por turnos (vieja, nueva, nueva, vieja) para que las dos sufran el mismo calor, en calidad alta y con la gráfica entre 71 y 84 °C. Media en milisegundos:

| Mapa | Vista | Antes | Ahora |
| --- | --- | --- | --- |
| Observatorio | Centro | 14,8 | 14 |
| Observatorio | General | 15,2 | 19,8 |
| Observatorio | Galería | 13 | 15,3 |
| Cámara | Centro | 17 | 14,4 |
| Cámara | General | 24,6 | 23,1 |
| Cámara | Jefe | 18,9 | 19 |

Cada cifra baila varios milisegundos entre pasadas: la Cámara queda igual y el Observatorio se encarece algo, sobre todo en la vista general. La tabla de arriba es de antes de esta pasada. En calidad baja, con las escenas nuevas, el peor percentil 95 es 11,5 ms.

**Memoria.** Tres idas y vueltas entre los dos mapas: 228 geometrías y 108 texturas en el Observatorio, 188–189 y 97–101 en la Cámara, y 342–345 MB desde la segunda vuelta. No crece.

## Rehacer las pruebas

```powershell
$env:ASHES_PORT = '4260'                                                       # con «pnpm dev» en ese puerto
node art/scripts/crisol/approval.mjs test-results/crisol                       # las doce capturas de aprobación
node art/scripts/crisol/perf.mjs crucible_observatory,crucible_chamber         # tiempos, llamadas, triángulos, memoria y carga
npx playwright test e2e/crucible-pact.spec.ts
node art/scripts/vault-scene.mjs crucible_chamber test-results/camara.json     # la escena, leída del juego
pnpm blender art/scripts/masonry/render.py test-results/camara.json test-results/camara none --save=art/blender/crisol/camara.blend
```

## Informe de aceptación

PASS significa probado; PARCIAL, que falta algo que se dice.

### Dominio

| Comprobación | Resultado | Evidencia |
| --- | --- | --- |
| Núcleos: transiciones, caída y recogida | PASS | `crucible.spec.ts`, bloque «los núcleos» |
| Ventanas de ronda y límite de refuerzos | PASS | Bloque «la alarma» |
| Paso de A a B con 0 a 5 núcleos | PASS | `crucible.spec.ts` y e2e «el observatorio acaba…» en los tres finales |
| Presión: límites, descansos, aviso y recuperación | PASS | Bloque «la presión» y e2e «los tres mandos…» |
| Victoria y revés a la vez; se pierde una sola vez | PASS | Bloque «la presión» y e2e «a cien, una ronda de gracia…» |
| Determinismo | PASS | «la semilla decide dónde están…» |
| Dificultad | PARCIAL | Tabla de equilibrio: del 32 al 52 % en Acto II y experto. Solo la ha jugado el jugador automático |

### Escena

| Comprobación | Resultado | Evidencia |
| --- | --- | --- |
| Todo lo que hay que usar se alcanza | PASS | «se llega a todo lo que hay que usar…» |
| Montacargas y puertas cambian los caminos, en los dos sentidos | PASS | «el montacargas no lleva a nadie hasta que se conecta…» |
| Si un modelo no llega, la partida sigue | PASS | Con los siete modelos de máquinas de la Cámara bloqueados, el mando térmico baja la presión de 35 a 20 y no hay errores de página |
| Estados iguales al volver a cargar | PASS | [Lámina 11](../evidencias/crisol/aprobacion-11.jpg) |

### Capturas de aprobación

Biblia de arte, apartado 7. Todas del juego en marcha.

| Captura | Resultado | Lámina |
| --- | --- | --- |
| 1. A, vista general | PASS | [01](../evidencias/crisol/aprobacion-01.jpg) |
| 2. A, rampa, galería y filtros a altura de héroe | PASS | [02](../evidencias/crisol/aprobacion-02.jpg) |
| 3. A, losas, mortero y encuentro con el muro | PASS | [03](../evidencias/crisol/aprobacion-03.jpg) |
| 4. A, un núcleo en sus tres estados | PASS | [04](../evidencias/crisol/aprobacion-04.jpg) |
| 5. A, montacargas abajo, en marcha y arriba | PASS | [05](../evidencias/crisol/aprobacion-05.jpg) |
| 6. B, vista general | PASS | [06](../evidencias/crisol/aprobacion-06.jpg) |
| 7. B, cámara de juego con cuatro héroes y Vhar | PASS | [07](../evidencias/crisol/aprobacion-07.jpg) |
| 8. B, los tres mandos, antes y después | PASS | [08](../evidencias/crisol/aprobacion-08.jpg) |
| 9. B, crisol estable, activo, en alerta y en crisis | PASS | [09](../evidencias/crisol/aprobacion-09.jpg) |
| 10. B, derrota de Vhar, evacuación y final | PASS | [10](../evidencias/crisol/aprobacion-10.jpg) |
| 11. Rejilla activa y estados guardados | PASS | [11](../evidencias/crisol/aprobacion-11.jpg) |
| 12. Calidad alta y reducida | PASS | [12](../evidencias/crisol/aprobacion-12.jpg) |
| Blender frente al juego, misma cámara | PASS | [Lámina](../evidencias/crisol/blender-y-juego.jpg) |
| Figuras | PASS | Revisión independiente de las cuatro en [bestiary](bestiary/README.md). Solo se juzgaron imágenes fijas |

### IA y red

| Comprobación | Resultado | Evidencia |
| --- | --- | --- |
| La IA llega a sus objetivos, según su papel, y cierra su turno | PASS | `crucible.spec.ts` y 480 cadenas completas con el jugador automático, ninguna atascada |
| Dos jugadores, un solo dueño por núcleo | PASS | e2e «entre dos…» |
| Quien se cae al cambiar de mapa vuelve al mismo crisol | PASS | Ídem |
| Un cliente no ve de dónde salieron las cosas | PASS | «un cliente ve los medidores y las cargas…» |
| Libro: camino, portada, los dos mapas, finales y premio una vez | PASS | e2e «desde el libro…» · [camino](../evidencias/crisol/libro-camino.jpg) · [recompensas](../evidencias/crisol/recompensas.jpg) |
| Creador de mundos | PASS | e2e «el creador de mundos…» · [captura](../evidencias/crisol/creador-crucible_chamber.jpg) |

### Rendimiento

| Comprobación | Resultado | Evidencia |
| --- | --- | --- |
| 60 FPS en escritorio | PARCIAL | En calidad alta y con la gráfica caliente, el Observatorio va de 14 a 20 ms y la Cámara de 14 a 23 (43–71 FPS). En frío, las vistas cercanas del Observatorio bajan a 5–8 ms. En calidad baja, 5,9–9,1 ms |
| 30 FPS como mínimo en el perfil reducido | PASS | El peor percentil 95 en calidad baja es 11,5 ms. Solo se ha medido en este portátil |
| Los mapas anteriores no empeoran | PASS | Tabla «Antes y después» |
| Memoria estable | PASS | Tres idas y vueltas sin crecer, medidas antes de la segunda pasada de las escenas |

### Regresión

| Comprobación | Resultado | Evidencia |
| --- | --- | --- |
| Pruebas unitarias | PASS | 927 de reglas, 22 de servidor, 313 de web |
| Compilación de producción | PASS | Con un aviso: el paquete inicial pesa 7,89 MB y el límite del proyecto es 6 MB |
| Navegador | PASS | Las 69 de `crucible-pact`, `crimson-liturgy`, `rellegar-ruins`, `encounter-creator`, `book`, `mission-intro`, `torre-quebrada`, `editor-siege`, `multiplayer` y `menu`. Tres fallaron la primera vez y pasaron al repetirse solas: dos, mientras Blender renderizaba en la misma gráfica; la tercera, por la parada de abajo. Tras la segunda pasada de las escenas se repitieron las 19 de `crucible-pact`, `encounter-creator` y `editor-siege`, y pasaron. Con el último retoque se repitieron las 17 de las dos primeras: 15 a la primera y dos, por la parada de abajo, al repetirlas con otra ventana pintando. Tras suavizar la dificultad, las 12 de `crucible-pact`, a la primera |

**Parada del pintado, abierta.** En algunas partidas largas Chrome deja de pintar entre 28 y más de 90 segundos. La página sigue viva, el contexto gráfico no se pierde y la gráfica queda al 0 %. **También pasa en `main`**, en la Cripta de Cenizas, así que no la trae esta misión. Se vio en 3 de 6 partidas a solas y en ninguna de 6 (una, cortada a medias) con otra ventana pintando a la vez. El equipo llevaba horas con la pantalla apagada: quizá Chrome se queda sin señal de refresco, pero no está demostrado. Falta mirarlo con alguien delante.

## Lo que queda

- Equilibrio con personas: hasta ahora solo lo ha probado el jugador automático.
- Rendimiento de las dos escenas en calidad alta con el equipo caliente.
- Pruebas en un equipo modesto: no había ninguno.
- La reja no tiene maestro en Blender.
- Las animaciones se han revisado en hojas de fotogramas y en marcha, no en una revisión independiente.
