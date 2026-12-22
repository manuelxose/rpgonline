# Hoja de ruta de integración

Cómo llevar el Capítulo I al libro que ya existe, sin prototipo aparte. Cada fase se puede publicar sola y deja el juego jugable. Los nombres de tipos son los de [`campaign-book.ts`](../../packages/game-core/src/campaign-book.ts).

## Lo que ya sirve hoy

Escenas, elecciones con condición, consecuencias (`flag`, `meet`, `discover`, `world`, `wound`, `item`, `gold`), cadenas de escenas con `next`, eventos de mapa y de campamento, crónica, retratos, reparto con `castBook`, voces por línea y la misión `crypt`.

## Fase 1 — El capítulo en texto (sin tocar el motor) · **hecha**

El Capítulo I se lee y se decide en el libro. Se juegan las 8 escenas que ya existían y, con la fase 2, todas las nuevas, con la fase 3 los cuatro encuentros y con la fase 5 `c1_retreat`.

- **Origen del texto.** `packages/game-core/src/content/ashes-chapter-1.ts` lo genera `node tools/check-narrative.mjs --write` a partir del guion y del grafo. No se edita a mano; sin `--write`, la herramienta avisa si está anticuado.
- **Láminas.** Cada una sin pintar usa la existente que indica `standIn` en `assets.json`. Al pintarla, basta cambiar su `status` y regenerar. Los retratos pendientes están en `UNPAINTED`, en `desk.ts`.
- **Guardados.** Quien tenía el prólogo terminado sigue como antes: de las campanas al mapa y de la cripta al campamento.
- **Pruebas.** `ashes-chapter-1.spec.ts` recorre todas las decisiones y los siete finales; `e2e/book.spec.ts` lo lee en el navegador.

## Fase 2 — Condiciones en las líneas · **hecha**

Cada línea se dice al grupo y al pasado para los que se escribió. Ya no hay escenas desdobladas ni líneas omitidas por falta de motor, y `c1_eve › stories` se puede elegir.

- **Condiciones.** `Beat.when` admite banderas, `{ party }` y `{ grade }`, y sus negaciones. Una condición sobre un héroe habla de ese héroe, no de su papel: `castBook` no la reparte.
- **Qué se lee en una página.** Lo decide `pageOf`, con lo que se sabía **al abrirla**, reconstruido desde la crónica. Al releerla dice lo mismo, y decidir no cambia lo ya leído.
- **Grado de la cripta.** `gradeOf` lo deduce del informe guardado: completa si no queda nadie derribado y se gana en 13 rondas o menos. `crypt_won` lleva a `c1_won_full` o a `c1_won_costly`, y de ahí al final del plan.
- **Informe de misión.** `npcs` guarda la vida de los escoltados y vigilados; quien salió conserva la suya y quien murió tiene 0. `rescued` ya existía. El libro no pasa por el servidor, así que allí no hay cambios.
- **Narración.** Las líneas del capítulo tienen id y se graban una a una (`escena.NN`, los nombres de la [hoja de grabación](volumes/volume-01/chapter-01/dialogues/recording-script.md)). Las escenas anteriores conservan su toma única.
- **Guardados.** `restoreBook` convierte los libros que nombran una escena desdoblada de la fase 1.

Quedan fuera:

| Qué | Por qué |
|---|---|
| `hv_intro`, `hv_won` y `hv_lost` | Ninguna escena del guion les da sitio. Necesitan página propia, y la primera retrasa más el primer combate |
| `hv_choice` | Es de quien votó en contra: necesita votación (fase 7) |

## Fase 3 — Escaramuzas · **hecha**

Los cuatro encuentros se juegan en su tablero, desde su página del libro, y el cuento sigue según cómo fueron.

- **Lugar `skirmish`.** Nombra la escena desde la que se lanza. No da XP, oro, Presagios, botín, campamento ni tienda, y no pide clase. `entrance` dice qué tablero espera: el del viaje o el de la página.
- **Desenlace.** Las salidas de la página son transiciones con `{ grade }` y sus propias consecuencias. Las genera `check-narrative.mjs` desde los `outcomes` del grafo.
- **Lo hecho antes.** `Place.odds` abre el tablero con banderas o rondas de más: bocacalles cerradas, un perro menos, dos rondas en las tres calles.
- **Mapas.** En `content/skirmishes.ts`. Reglas nuevas del motor: `relays` (refuerzos en rondas fijas), `ward.hunted` (van a por el vigilado) y `swims` (el agua no frena al Ahogado; también en las misiones que ya lo tenían).
- **Ajuste.** `pnpm simulate 50 skirmishes`. Medidas y metas, en [encuentros](volumes/volume-01/chapter-01/encounters/encounters.md#equilibrio-medido).
- **Páginas de entrada.** Textos en [entradas a los encuentros](volumes/volume-01/chapter-01/dialogues/briefings.md).

Quedan fuera las reglas opcionales (quietos ante los sabuesos, llamar por su nombre, agua que sube, humo que avanza), las voces de combate propias y las figuras de Tiso, los mineros, el sabueso y el ahogado, que usan suplentes.

## Fase 4 — Economía y campamento · **hecha**

El oro del capítulo se puede gastar antes de la cripta, y perder las calles se nota en el mercado.

- **Mercaderes.** `CampaignBook.shops` y `Scene.shop`, generados desde `shops` del grafo. `shopAt` dice quién vende en la página abierta y qué le queda; `BookProgress.bought` recuerda lo vendido. Reglas, en [mercaderes](volumes/volume-01/chapter-01/merchants/merchants-and-camps.md).
- **En el libro.** La página de la escena ofrece «Ver el género de…» y se vuelve a ella para seguir. Usa la misma doble página que el mercado.
- **Mercado reducido.** `CampaignBook.shortage`: tres cartas en el Acto I con `streets_lost`, y la página lo dice.
- **Equilibrio.** 200 de oro gastados antes de la cripta apenas la cambian: con bots se gana del 88 al 100 % comprando, y del 92 al 97 % sin comprar (60 partidas por caso, con las dos clases de cada héroe; escudo, espada o cuentas, más una poción).
- **Elegir clase** ya no quita del cuerpo lo comprado antes ni devuelve una poción gastada o vendida.
- **Guardados.** Los libros anteriores siguen valiendo; no tienen `bought` hasta la primera compra.

Quedan fuera:

| Qué | Por qué |
|---|---|
| El antídoto de la botica de Candela en los campamentos del Acto I (`saved_cereros`) | Se cobra después del capítulo, en las Forjas |
| Pagar con otra cosa que oro, regatear o descuentos | Las fichas de los mercaderes no los tienen |

## Fase 5 — La cripta escucha · **hecha**

La cripta responde a lo que se hizo de día. Nada de esto es necesario para terminar el capítulo.

- **Cómo llega.** `Place.odds` de `crypt`, según las banderas del libro; las aplica `applyOdds`. La misma cripta en partida rápida, en otros volúmenes o en un libro anterior al capítulo es la de siempre.
- **Retirada.** Orden `withdraw`, con todos los que siguen en pie en la escalera. Gana el Hueco: 1 XP y el botín, sin premio. El informe lleva `withdrew`, el grado es `retreat` y se cuenta en `c1_retreat`, no en `crypt_lost`. Después, `c1_e4` tiene dos guardias menos.
- **«Dejad el nombre».** Orden `leaveName`, con `plan_relief`: junto a Varkhul, una acción y una prueba de Voluntad, una sola vez.
- **Guardia cuarenta y tres.** `Unit.still`: no se mueve ni pega hasta que lo atacan.
- **Sala conocida.** `GameState.scouted`, con `stair_scouted`: se ve quién hay sin despertarlo.
- **Campana.** Con `rope_answered`, rondas 4, 8 y 12. No estaba en esta fase, pero sí en la ficha, y usa las mismas piezas.
- **Medidas**, en [encuentros](volumes/volume-01/chapter-01/encounters/encounters.md#equilibrio-medido). `pnpm simulate 20 skirmishes:crypt_of_ashes`.

Quedan fuera:

| Qué | Por qué |
|---|---|
| Las [voces de combate](volumes/volume-01/chapter-01/dialogues/barks.md) de la cripta, y callar las que contradicen el capítulo | Necesitan grabarse. Lo que se dice al dejar el nombre se lee en la crónica del tablero |
| Voces de arriba durante tres rondas, con `plan_truth` | Es solo sonido |
| Una figura propia para el guardia cuarenta y tres | Usa la del guardia hueco |

## Fase 6 — Libro ampliado · **hecha**

Todo sale del [storyboard](volumes/volume-01/chapter-01/cinematics/storyboard.md): el generador lo comprueba y lo pasa al libro. No añade reglas ni cambia lo guardado.

- **Dos retratos.** Quien habla, delante y con luz; quien escucha, detrás. La posición es la de cada línea.
- **El Hueco.** Sin nombre ni retrato, con la letra de quien dijo la frase (`Beat.echo`).
- **Planos.** Columna «Recorte»: la página se acerca y cambia de luz sobre una sola lámina.
- **Zonas.** Al señalar o enfocar una decisión se ilumina su parte de la lámina.
- **Plano de Brasal.** Dibujado a tinta en `c1_hub` y `c1_hub_late`. Las tres señales son también botones.
- **Descubrimientos.** Los seis de la [dirección](volumes/volume-01/chapter-01/cinematics/book-direction.md#descubrimientos-ocultos), con ratón o tabulador. Sin premio ni bandera.
- **Apertura y transiciones.** La brasa enciende el prólogo y `c1_lead`; la tinta corre desde la ruta elegida; la página se rasga al bajar al tablero y se queda en blanco tras la explosión de `c1_lost_seal`.
- **Móvil apaisado.** El libro entero cabe en la pantalla, con páginas más anchas y letra de 11,5 px o más; lo que no cabe se desplaza dentro de la página.
- **Sonido.** Columna «Suena» y música por escena, todo sintetizado. Los silencios y el pitido llevan subtítulo.

Quedan fuera:

| Qué | Por qué |
|---|---|
| Láminas propias, expresiones y retratos que faltan | Son producción artística. Con ellas hay que volver a medir los recortes; el comprobador avisa de cuáles |
| Efectos, música y ambientes grabados | Producción sonora. Sustituyen a los sintetizados con el mismo nombre |
| El Hueco con la misma toma «sin aire» | Necesita las voces de personaje |

## Fase 7 — Varios jugadores en el libro

Servidor que ejecuta `bookStep`, votación, portavoz rotatorio y pruebas de aceptación de [multijugador](volumes/volume-01/chapter-01/decisions/multiplayer.md).

## Producción artística y sonora

Independiente del código. Orden y encargos en el [manifiesto](volumes/volume-01/chapter-01/cinematics/asset-manifest.md). Requiere autorización por lotes: usa servicios de pago.

## Decisiones que son del usuario

1. **Nombres ajenos en el código y en `docs/guiones/`.** La [auditoría](canon/canon-audit.md) encontró nombres de un universo comercial. El Volumen I no usa ninguno, pero siguen en el juego. Cambiarlos afecta a textos y grabaciones ya hechas.
2. **Presupuesto de láminas y voces.**
3. **Qué fase se hace primero.** La 1 y la 2 juntas dan casi todo el valor narrativo.

## Riesgos

| Riesgo | Señal | Qué hacer |
|---|---|---|
| El capítulo retrasa demasiado el primer combate (hoy, unas 27 páginas y 2.200 palabras antes de la cripta) | Sesiones de prueba de más de 45 min antes de tirar dados | Por el collado se lucha a los 10 min. Ofrecer «ir a la cripta» en campañas repetidas |
| Demasiado texto | Se pasa página sin leer | Recortar primero líneas `party:*`; ninguna es imprescindible |
| Las ventajas de la cripta la hacen fácil | Más del 75 % de victorias | Quitar una poción de `truth`; si no basta, el escudo reforzado de `shop_garran` |
| Fases a medias | `[falta]` visible para el jugador | Cada nodo tiene `engine.fallback` |
