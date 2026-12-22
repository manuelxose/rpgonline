# Hoja de ruta de integración

Cómo llevar el Capítulo I al libro que ya existe, sin prototipo aparte. Cada fase se puede publicar sola y deja el juego jugable. Los nombres de tipos son los de [`campaign-book.ts`](../../packages/game-core/src/campaign-book.ts).

## Lo que ya sirve hoy

Escenas, elecciones con condición, consecuencias (`flag`, `meet`, `discover`, `world`, `wound`, `item`, `gold`), cadenas de escenas con `next`, eventos de mapa y de campamento, crónica, retratos, reparto con `castBook`, voces por línea y la misión `crypt`.

## Fase 1 — El capítulo en texto (sin tocar el motor) · **hecha**

El Capítulo I se lee y se decide en el libro. Se juegan las 8 escenas que ya existían y, con la fase 2, 48 de las 56 nuevas, más las cuatro páginas que sustituyen a los encuentros.

- **Origen del texto.** `packages/game-core/src/content/ashes-chapter-1.ts` lo genera `node tools/check-narrative.mjs --write` a partir del guion y del grafo. No se edita a mano; sin `--write`, la herramienta avisa si está anticuado.
- **Encuentros.** Los cuentan las [páginas provisionales](volumes/volume-01/chapter-01/dialogues/provisional.md).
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
| Ocho escenas: `c1_ridge_lost`, `c1_hounds_lost`, `c1_mine_partial`, `c1_mine_lost`, `c1_voice_mine`, `c1_streets_partial`, `c1_streets_lost`, `c1_retreat` | Dependen de escaramuzas perdidas (fase 3) o de la retirada (fase 5) |
| Grado de las escaramuzas | Fijo en el generador hasta que se jueguen (fase 3). Añadir entonces sus reglas a `gradeOf` |
| `hv_intro`, `hv_won` y `hv_lost` | Ninguna escena del guion les da sitio. Necesitan página propia, y la primera retrasa más el primer combate |
| `hv_choice` | Es de quien votó en contra: necesita votación (fase 7) |

## Fase 3 — Escaramuzas

| Cambio | Notas |
|---|---|
| `skirmish: true` en `Place` | Sin XP, oro por rescatado, Presagios comprados, botín, campamento ni tienda; vuelve a la escena siguiente |
| Misión lanzada desde una escena | Hoy solo se llega por viaje |
| Mapas `c1_e1` a `c1_e4` | Los ASCII ya pasan `check-mission-maps.mjs` |
| `summit` + reloj; `prisoners` + reloj | Sin precedente: prueba propia para cada una |
| Tiso como `npc` | Figura provisional: `townsfolk` |
| Ajuste | `pnpm simulate`. Objetivos: `c1_e1` 75 %, `c1_e2` 65 %, `c1_e3` 60 %, `c1_e4` 60 % de victorias de los héroes. Son metas, no medidas |

Reglas pequeñas, cada una opcional: quietos ante los sabuesos, llamar por su nombre, agua que sube, humo que avanza, campana que distrae.

## Fase 4 — Economía y campamento

Tiendas con nombre y existencias por bandera (`shops` del grafo), tienda desde una escena, mercado reducido con `streets_lost`.

## Fase 5 — La cripta escucha

Retirada por la escalera, acción «Dejad el nombre», guardia número cuarenta y tres, entrada revelada. Ninguna es necesaria para terminar el capítulo.

## Fase 6 — Libro ampliado

Dos retratos a la vez, texto del Hueco con letra ajena, planos sobre una lámina, zonas que se iluminan, plano de Brasal, descubrimientos ocultos, efectos y música por escena.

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
| Las ventajas de la cripta la hacen fácil | Más del 75 % de victorias | Quitar una poción de `truth` |
| Fases a medias | `[falta]` visible para el jugador | Cada nodo tiene `engine.fallback` |
