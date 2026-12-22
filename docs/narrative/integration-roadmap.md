# Hoja de ruta de integración

Cómo llevar el Capítulo I al libro que ya existe, sin prototipo aparte. Cada fase se puede publicar sola y deja el juego jugable. Los nombres de tipos son los de [`campaign-book.ts`](../../packages/game-core/src/campaign-book.ts).

## Lo que ya sirve hoy

Escenas, elecciones con condición, consecuencias (`flag`, `meet`, `discover`, `world`, `wound`, `item`, `gold`), cadenas de escenas con `next`, eventos de mapa y de campamento, crónica, retratos, reparto con `castBook`, voces por línea y la misión `crypt`.

## Fase 1 — El capítulo en texto (sin tocar el motor) · **hecha**

El Capítulo I se lee y se decide en el libro. Se juegan las 8 escenas que ya existían y 46 de las 56 nuevas, más las cuatro páginas que sustituyen a los encuentros. Las otras diez necesitan un desenlace que todavía no existe: las derrotas de las escaramuzas, la retirada y los grados de la cripta.

- **Origen del texto.** `packages/game-core/src/content/ashes-chapter-1.ts` lo genera `node tools/check-narrative.mjs --write` a partir del guion y del grafo. No se edita a mano; sin `--write`, la herramienta avisa si está anticuado.
- **Líneas con condición.** Se omiten, con las excepciones declaradas en esa herramienta: cuatro escenas desdobladas (`SPLIT`), líneas que se cuentan al elegir el plan (`MOVED`) y una que vale siempre (`ALWAYS`). Las líneas escritas para «quien no sea X» se dicen siempre. `c1_eve › stories` está oculta.
- **Encuentros.** Los cuentan las [páginas provisionales](volumes/volume-01/chapter-01/dialogues/provisional.md).
- **Láminas.** Cada una sin pintar usa la existente que indica `standIn` en `assets.json`. Al pintarla, basta cambiar su `status` y regenerar. Los retratos pendientes están en `UNPAINTED`, en `desk.ts`.
- **Guardados.** Quien tenía el prólogo terminado sigue como antes: de las campanas al mapa y de la cripta al campamento.
- **Pruebas.** `ashes-chapter-1.spec.ts` recorre todas las decisiones y los siete finales; `e2e/book.spec.ts` lo lee en el navegador.

## Fase 2 — Condiciones en las líneas

| Cambio | Dónde | Tamaño |
|---|---|---|
| `Beat.when?: Condition[]` | `campaign-book.ts`, y quien pinta las líneas en `scene-page.ts` | Pequeño |
| `{ party: string }` en `Condition` | `campaign-book.ts` | Pequeño |
| `castBook` no toca los valores de `party`, y una línea con `party:X` positivo no se reparte | `campaign-book.ts`: hoy sustituye el nombre en todo el JSON del libro, y `party:kael` pasaría a `party:torvald`, siempre cierto. Prueba con un grupo sin Kael | Pequeño, imprescindible |
| `{ grade: [misión, grado] }` en `Condition`, función pura del informe guardado en `reports` | `campaign-book.ts` | Medio |
| Rescatados y vida del PNJ en `MissionReport` | motor y servidor | Pequeño |

Cuidado: hoy la narración es **una toma por escena**, atada por `narrationHash` al texto exacto de todas sus líneas; si cambia una, esa toma deja de sonar. Las ocho escenas existentes no cambian, así que conservan las suyas. Una escena con líneas condicionadas necesita una toma por línea (`escena.NN`): ampliar `NarrationManifest` y `cueFor` en `packages/game-core/src/narration.ts`.

Al terminar esta fase se vacían `SPLIT` y `MOVED`. Las cuatro escenas desdobladas (`c1_gate_father_lot_known`, `c1_gate_formal_lot_known`, `c1_won_seal_went_tower`, `c1_anselmo_rope_cut`) ya están en las crónicas guardadas: hay que conservar sus ids o convertir esos libros, porque un libro que nombra una escena desaparecida no se abre.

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
| El capítulo retrasa demasiado el primer combate (hoy, unas 27 páginas y 2.000 palabras antes de la cripta) | Sesiones de prueba de más de 45 min antes de tirar dados | Por el collado se lucha a los 10 min. Ofrecer «ir a la cripta» en campañas repetidas |
| Demasiado texto | Se pasa página sin leer | Recortar primero líneas `party:*`; ninguna es imprescindible |
| Las ventajas de la cripta la hacen fácil | Más del 75 % de victorias | Quitar una poción de `truth` |
| Fases a medias | `[falta]` visible para el jugador | Cada nodo tiene `engine.fallback` |
