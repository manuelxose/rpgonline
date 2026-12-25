# La liturgia carmesí

Mapa `crimson_liturgy`, capítulo de Herederos de Sangre tras Kethiri. Bajo la ermita de la ribera, Ivenna canta detrás de una puerta con tres cerraduras y paga con su sangre un rito que levanta a los muertos. Hay que romper tres sellos y callarla antes de que caiga la última gota.

Todo lo que ocurre es dato: `packages/game-core/src/content/crimson-liturgy.ts`, con el esquema de `encounter.ts` y el rito de `rite.ts`. Ninguna regla nombra este mapa ni a Ivenna, así que otro mapa puede celebrar su propio rito desde el panel de encuentros del creador de mundos.

## La casa

Seis salas a varias alturas (media unidad por escalón). El santuario queda cinco unidades por encima del fondo de la gruta abisal.

| Sala | Qué es | Papel |
| --- | --- | --- |
| Vestíbulo | Escalones bajos, dos fuegos, arco roto | Entrada; la sangre nunca llega aquí |
| Atrio de las tres cerraduras | Hundido en el centro, galerías alrededor, la gran puerta al fondo | Reparte los caminos |
| Gruta funeraria | Roca viva, nichos con difuntos, osarios, velas | Sello de los que esperan (Conocimiento) |
| Gruta abisal | La más honda y ancha: cristales, filtraciones, raíces de sangre | Sello de los que cayeron (Instinto) |
| Oratorio inundado | Poza central y paso seco alrededor | Sello de los que prometieron (Voluntad), en isla seca |
| Santuario carmesí | Altar en alto, cáliz, dos rutas laterales | Ivenna y sus custodios |

El plano se dibuja en `art/scripts/liturgia/plan.py`, que imprime alturas, casillas y suelos alineados.

## Reglas

| Qué pide el encargo | Cómo funciona aquí | Prueba |
| --- | --- | --- |
| Tres sellos independientes | Al lado, en turno propio, una acción y su prueba de atributo, en cualquier orden | `rite.spec.ts`: «un sello pide estar al lado…», «en cualquier orden…» |
| Fallar tiene consecuencia y no bloquea | Conocimiento: 2 de fatiga. Instinto: 1 de vida. Voluntad: dos manchas de sangre. El sello sigue ahí | ídem |
| El último abre la puerta una sola vez | Disparador único; dos jugadores a la vez tampoco la abren dos veces | `room.spec.ts`: «the last seal…» |
| Nada rodea la puerta | Ni a pie, ni saltos, teletransportes, diagonales o regresos | `rite.spec.ts`: «ningún salto…» |
| El rito avanza solo con sus acciones | **Ofrenda:** 1 de vida, +1. **Gran invocación:** dado carmesí, paga cada ♥; +1 y, si supera Voluntad, +1 por ♥ pagado. Ni el tiempo ni los presagios lo mueven | «solo avanza con sus acciones…», «las cartas de presagio…» |
| Nunca se mata pagando | Reserva de 4 de vida | «nunca paga por debajo…» |
| Límite | 40, 36 y 30 para 2, 3 y 4 héroes (la propuesta era 24) | «el límite sale del tamaño…» |
| Sangre del suelo | Suelo libre a la vista, a 1–3 casillas de un héroe, 8 a la vez como mucho, nunca en el vestíbulo. En Acto II y experto la ofrenda no mancha, la invocación mancha una casilla (dos con cuatro héroes) y su sangre no baja a las grutas ni al oratorio | «solo cae en suelo libre…», «La sangre más floja del Acto II» |
| Pisarla | 1 de fatiga, una vez, y se borra. Sin Aliento, 1 de vida | «quien la pisa…» |
| Renacidos | Lo que siga ahí en el turno siguiente del Hueco levanta uno, si cabe en su grupo y en su casilla. Lo que sobra se queda | «da un turno entero…» |
| Golpe compartido | Un custodio pegado a ella se lleva hasta la mitad y 3 como máximo, una vez por ronda, sin pasar de la vida que le queda ni volver a repartir. El total no cambia | «lo que recibe el guardián…», «cada guardián una vez…» |
| Empate | Manda el orden en que el servidor resuelve. Si ella cae antes, victoria; si el rito se cumple antes, derrota firme | «la última gota es derrota…» |
| IA | Puntúa ofrenda, invocación y ataques; busca a sus custodios y se aparta de los héroes; con el rito a tres cuartos no hay golpe que valga más. Cada decisión deja su porqué | «lo cierra si puede…», «a tres cuartos nada…» |
| Misma semilla, misma partida | Determinista | «dos partidas con la misma semilla…» |
| Sin información oculta | El cliente no recibe a quien está tras la puerta, pero sí el avance del rito y las manchas | «el cliente no ve…» |

La matriz de símbolos de «las dos fotografías» que cita el encargo **no se ha podido hacer**: esas fotografías no venían en la carpeta.

### Finales

| Final | Cuándo | En el libro |
| --- | --- | --- |
| La copa vacía | Ivenna cae con el rito por debajo de tres cuartos | Las alianzas se devuelven: 60 de oro |
| Lo que rebosó | Cae con el rito a tres cuartos o más | Un pozo se enturbia: un punto menos de vida |
| La última gota | El rito se cumple | Los muertos vuelven e Ivenna visita el campamento |
| Cuatro nombres en la losa | Cae toda la compañía | Nombres nuevos en la gruta |

Perder no corta la campaña. El **Cáliz de Ivenna** (reliquia) se entrega una sola vez, a quien gana.

## Equilibrio

`npx tsx src/tools/liturgy.ts [partidas] [mapa] [nivel]`, desde `packages/game-core`: un jugador automático sencillo. Acto II y experto, 100 partidas por celda (cada porcentaje puede bailar unos diez puntos); Acto I y avanzado, 20 (unos veinte).

| Dificultad | Héroes | Gana | Pierde por el rito | Cae el grupo | Rondas | Puerta abierta en la ronda |
| --- | --- | --- | --- | --- | --- | --- |
| Acto I | 2 | 45 % | 15 % | 40 % | 26,3 | 18,1 |
| Acto I | 3 | 70 % | 15 % | 15 % | 24,8 | 17,2 |
| Acto I | 4 | 90 % | 10 % | 0 % | 22,3 | 14,5 |
| Acto II | 2 | 33 % | 5 % | 62 % | 24,3 | 17 |
| Acto II | 3 | 46 % | 28 % | 26 % | 27 | 20,1 |
| Acto II | 4 | 41 % | 49 % | 10 % | 23,4 | 17,3 |
| Épico avanzado | 2 | 20 % | 40 % | 40 % | 27,4 | 18,1 |
| Épico avanzado | 3 | 45 % | 35 % | 20 % | 27,7 | 20,2 |
| Épico avanzado | 4 | 85 % | 10 % | 5 % | 21,4 | 13,4 |
| Épico experto | 2 | 31 % | 6 % | 63 % | 25,5 | 17,3 |
| Épico experto | 3 | 26 % | 46 % | 28 % | 26,3 | 22,1 |
| Épico experto | 4 | 38 % | 42 % | 20 % | 21,5 | 16,9 |

Medido otra vez el 24-12-2026, con las especializaciones, los objetos y las reliquias de `main`. Al medir apareció una partida de 1.513 rondas: dos héroes caían y se levantaban por turnos e Ivenna prefería rematarlos a seguir. Desde entonces no deja pasar tres rondas sin avanzar el rito si puede pagarlo.

### Suavizado del Acto II y de experto

Medido el 25-12-2026. En Acto II y experto, dos y tres héroes ganaban del 1 al 7 % de 100 partidas, y cuatro, del 11 al 15 %. Lo que más los tumbaba era el Renacido: salían más de los que podían matar y la puerta se quedaba cerrada en casi la mitad de las partidas o más. Con dos, además, el cultista del oratorio los perseguía por toda la casa.

| Dificultad | Héroes | Ganaba | Gana | Puerta abierta antes | Ahora |
| --- | --- | --- | --- | --- | --- |
| Acto II | 2 | 7 % | 33 % | 54 % | 89 % |
| Acto II | 3 | 2 % | 46 % | 29 % | 84 % |
| Acto II | 4 | 11 % | 41 % | 55 % | 86 % |
| Épico experto | 2 | 5 % | 31 % | 46 % | 84 % |
| Épico experto | 3 | 1 % | 26 % | 7 % | 59 % |
| Épico experto | 4 | 15 % | 38 % | 51 % | 72 % |

Con cuatro, otras 200 partidas nuevas por dificultad dan 49 % en Acto II y 41 % en experto.

- **La sangre de Ivenna, más floja** (`rite.blood.mild`, en Acto II): la ofrenda no mancha y la invocación mancha una casilla con dos o tres héroes y dos con cuatro (antes, tres), solo en el atrio y el santuario. Es una lista: vale el primer caso que cumpla sus condiciones. El sello que falla mancha igual que siempre.
- **El cultista guarda el oratorio** (evento `cultist_stays`, en Acto II con dos héroes): pelea desde su sala y no sale de ella.

Son datos del mapa y se editan en el creador de mundos («Rito: sangre más floja» y «Eventos»). El Acto I y el avanzado no cambian: las partidas repetidas salen idénticas. Con una sola casilla, cuatro héroes ganaban el 63 % en Acto II y el 43 % en experto; con dos quedan a la par de los grupos de tres. Lo más duro pasa a ser tres héroes en experto (26 %).

## Arte

- **Kit:** `art/scripts/masonry/crypt_kit.py` añade al kit de cantería la roca de las grutas, tumbas, nichos, osarios, sellos, la gran puerta con sus tres luces, altar, cáliz, anillo ritual, incensarios, exvotos, cristales, estalagmitas y raíces de sangre. Maestros en `art/blender/masonry/` (fuera de git); GLB y texturas, sí.
- **Figuras:** Ivenna (`chalice_priestess`), el Custodio (`chalice_warden`) y el Renacido (`risen_penitent`), en [bestiary](bestiary/README.md).
- **Guarniciones:** guardias huecos y arqueros del osario en la gruta funeraria y el atrio, ahogados y araña del velo en la abisal, sectario y Última Vela en el oratorio. Crecen con el grupo.
- **Humo, sangre y luz del rito:** `render/art/rite.ts`. El color crece con el avance sin tapar la cuadrícula.
- **Libro:** cuatro láminas fotografiadas del tablero y repintadas (`art/scripts/liturgia/plates.mjs` y `plates.py`). Sin servicios de pago.

### Avisos de sonido y escena

`apps/web/src/app/game/cues.ts`. Todos los sonidos se sintetizan en el juego.

| Aviso | Cuándo |
| --- | --- |
| `heroes_enter_sequential` | Llegada escalonada de siempre (`render/arrival`) |
| `seal_disabled` | Se rompe un sello |
| `sanctuary_unsealed` | El tercero abre la puerta |
| `sanctuary_reveal` | Se ve por primera vez el santuario |
| `ritual_state_changed` | El rito cambia de fase (38, 75 y 100 %) |
| `corruption_created`, `corruption_consumed` | Cae sangre; alguien la pisa |
| `revenant_spawned` | Un renacido se levanta |
| `boss_defeated`, `ritual_completed` | Cae Ivenna; cae la última gota |
| `encounter_resolved` | Cartel final con sus páginas |

Todas las escenas se saltan con Escape o con el botón.

## Rehacer las pruebas

```powershell
$env:ASHES_PORT = '4380'
node art/scripts/liturgia/shots.mjs test-results/liturgia          # las seis salas y la vista general, con tiempos
node art/scripts/liturgia/scenes.mjs test-results/liturgia         # escenas de sello, rito, victoria y derrota
npx playwright test e2e/crimson-liturgy.spec.ts
```

## Informe de aceptación

Sigue la lista de `05-Pruebas-Aceptacion.md`. PASS significa probado; PARCIAL, que falta algo que se dice; BLOCKED, que no se pudo hacer aquí.

### 1. Diseño

| Comprobación | Resultado | Evidencia |
| --- | --- | --- |
| Auditar arquitectura, reglas, escenarios y bestiario | PASS | Se reutilizan los encuentros por datos de Rellegar, el kit de cantería y el bestiario por módulos |
| Matriz referencia → concepto → adaptación → prueba | PARCIAL | La tabla «Reglas» de arriba. Sin las dos fotografías que cita el encargo |
| Plano original con rutas independientes | PASS | `plan.py`; `rite.spec.ts` recorre cada ruta sin pasar por el santuario |
| Atributos, dados, costes, límites, recompensas y número de héroes | PASS | De 2 a 4 héroes. Atributos y dados son los del juego |

### 2. Arte

| Comprobación | Resultado | Evidencia |
| --- | --- | --- |
| Zonas en escena final de Blender, seis capturas y vista general | PASS | [Primera hoja](../evidencias/liturgia/blender-y-juego-1.jpg), [segunda hoja](../evidencias/liturgia/blender-y-juego-2.jpg) y las siete `sala-*.jpg` |
| Piedra detallada, PBR, escala uniforme, nada de bloques | PASS | Ídem |
| Contexto exterior, sin vacío negro | PASS | Peñasco y agua alrededor en la vista general |
| Sellos y altar identificables a distancia de juego | PASS | `sala-*.jpg` |
| Losas legibles con el rito al máximo | PASS | [Santuario con el rito al 90 %](../evidencias/liturgia/santuario-rito-maximo.jpg) |
| Comparativa Blender y navegador | PASS | Misma cámara, izquierda Blender y derecha juego. El juego levanta más la roca de las grutas y el agua exterior. Al comparar salió que escalones y cantos eran el doble de claros, y se oscurecieron |
| Cámara, oclusión, altura, escaleras y agua | PASS | Los muros se pliegan ante la cámara; `crimson-liturgy.spec.ts`: «al aterrizar los héroes la cámara obedece ya…» |
| Figuras, exportación y clips | PASS | Revisión independiente: las tres en PASS, con detalles menores anotados en [bestiary](bestiary/README.md). Solo se juzgaron imágenes fijas |

### 3. Reglas

| Comprobación | Resultado | Evidencia |
| --- | --- | --- |
| Estado inicial | PASS | `rite.spec.ts` |
| Acción distante, fuera de turno, sin recursos o duplicada | PASS | ídem |
| Éxito y fallo consistentes | PASS | ídem |
| El último sello abre una vez, también con reconexión | PASS | ídem y `room.spec.ts` |
| Ninguna ruta ilegal | PASS | ídem |
| Ofrenda e invocación con dados reales | PASS | ídem |
| Daño compartido | PASS | ídem |
| Sangre una vez, refuerzos en su cupo | PASS | ídem |
| IA legal, sin información oculta ni atascos | PASS | ídem; más de 1.000 partidas simuladas, ninguna atascada |
| Victoria, derrotas, empate y estados terminales | PASS | ídem y tres finales en `crimson-liturgy.spec.ts` |
| Equilibrio por grupo y dificultad | PARCIAL | Tabla de arriba. Acto II y experto suavizados: ganan del 26 al 46 %. Sin probar en mesa |

### 4. Persistencia y red

| Comprobación | Resultado | Evidencia |
| --- | --- | --- |
| Dos clientes iguales; último sello a la vez | PASS | `room.spec.ts`, `crimson-liturgy.spec.ts` «entre dos» |
| Reconexión en plena escena y en el turno enemigo | PASS | «entre dos» |
| Guardado, campaña y recompensa una vez | PASS | `crimson-liturgy.spec.ts`, `campaign-book.spec.ts` |
| Nadie aparece fuera de fase ni tras el final | PASS | `rite.spec.ts` |
| Regresión | PASS | Tras unir `main`: 850 pruebas de reglas, 300 de web y 21 de servidor. En navegador: libro, creador de encuentros y de mundos, cinemáticas, Rellegar entero y multijugador de 2 y de 4. Con la máquina cargada por otras sesiones, algunas agotaron su tiempo y pasaron al repetirse solas |

### 5. Rendimiento

RTX 3070 Laptop, Chrome, WebGL.

| Comprobación | Resultado | Evidencia |
| --- | --- | --- |
| Prueba en el puerto 4200 | PASS | Ya en `main`: siete vistas en reposo y otras tantas con el rito al 95 % y los héroes dentro |
| Tiempos frente a un mapa existente | PASS | Tablas de abajo |
| Se liberan recursos, sin errores de WebGL | PASS | Cuatro reinicios seguidos: 219 geometrías, 85 texturas, 85 programas y 224–225 MB las cuatro veces. Al volver a la Cripta, 91 geometrías |
| 30 FPS sostenidos, 60 deseables | PASS | En reposo, más de 60 en todas las vistas. Con el rito al 95 % y los héroes dentro, de 8,3 a 15,6 ms; el santuario, con todo a la vez, 20,2 ms (percentil 95: 22,2), unos 50 FPS |

Tiempo por fotograma a 1920 × 1080, DPR 1, con la gráfica libre y en el puerto 4200: de 7,6 a 10,7 ms de mediana en las seis salas y la vista general (percentil 95: de 8,6 a 12 ms).

Coste de gráfica por fotograma (2049 × 1152, calidad alta, `bench.mjs`):

| Mapa | Inicio | Vista general | Jefe | Memoria JS |
| --- | --- | --- | --- | --- |
| La liturgia carmesí | 5,2 ms | 7,4 ms | 6,6 ms | 300–393 MB |
| Archivos de Rellegar | 5,6 ms | 9,3 ms | 10,4 ms | 421–481 MB |
| Cripta de Cenizas | 2,8 ms | 1,8 ms | 4,6 ms | 416–463 MB |

La memoria sube con el orden de la medición, así que no compara mapas entre sí. 

Carga con el servidor de desarrollo y la gráfica ocupada por otras sesiones, así que son cotas altas: la primera vez 27 s (Rellegar, 21 s); al reiniciar, 9 s en ambos. Transferencia de los tres mapas medidos: 50 MB de modelos y 25 MB de texturas.

Durante una de las pruebas la página se cayó al reiniciar el mapa mientras Blender renderizaba en la misma gráfica. Con la gráfica libre no se repitió en cuatro reinicios; la causa no está demostrada.
