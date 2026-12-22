# Hoja de ruta de integración

Cómo llevar el Capítulo I al libro que ya existe, sin prototipo aparte. Cada fase se puede publicar sola y deja el juego jugable. Los nombres de tipos son los de [`campaign-book.ts`](../../packages/game-core/src/campaign-book.ts).

## Lo que ya sirve hoy

Escenas, elecciones con condición, consecuencias (`flag`, `meet`, `discover`, `world`, `wound`, `item`, `gold`), cadenas de escenas con `next`, eventos de mapa y de campamento, crónica, retratos, reparto con `castBook`, voces por línea y la misión `crypt`.

## Fase 1 — El capítulo en texto (sin tocar el motor)

Resultado: las 64 escenas se leen y se deciden, con las alternativas provisionales.

1. `ashes-book.ts`: encadenar `prologue` → `c1_lead` … → `c1_voice_*` por `next`; los nodos de encuentro son páginas con el desenlace de `provisional`.
2. Llegar a la cripta desde la última `c1_voice_*`. Hoy el prólogo acaba en el mapa y la cripta es su único destino: se conserva; el mapa se abre tras la voz.
3. `epilogue` de `crypt`: `crypt_won` y `crypt_lost` siguen con los desenlaces por plan.
4. `characters`: añadir `bastian`, `noa`, `lope`, `tiso`, `jimena`, `candela`, `anselmo`, `varkhul`, `portero` y `elias`.
5. Las líneas con condición se omiten, salvo donde la escena se queda sin sentido: ahí se duplica la escena con otra condición en `next`. `c1_eve › stories` se oculta hasta la fase 2: sin las historias no tiene sentido.
6. Pruebas: ampliar `campaign-book.spec.ts` con un recorrido por cada final (V1–V4, D1–D3).

**Guardados:** una partida empezada tiene `prologue_bells` ya leído. No se la obliga a volver: solo las campañas nuevas empiezan por el Capítulo I. Los ids existentes no cambian.

## Fase 2 — Condiciones en las líneas

| Cambio | Dónde | Tamaño |
|---|---|---|
| `Beat.when?: Condition[]` | `campaign-book.ts`, y quien pinta las líneas en `scene-page.ts` | Pequeño |
| `{ party: string }` en `Condition` | `campaign-book.ts` | Pequeño |
| `castBook` no toca los valores de `party`, y una línea con `party:X` positivo no se reparte | `campaign-book.ts`: hoy sustituye el nombre en todo el JSON del libro, y `party:kael` pasaría a `party:torvald`, siempre cierto. Prueba con un grupo sin Kael | Pequeño, imprescindible |
| `{ grade: [misión, grado] }` en `Condition`, función pura del informe guardado en `reports` | `campaign-book.ts` | Medio |
| Rescatados y vida del PNJ en `MissionReport` | motor y servidor | Pequeño |

Cuidado: hoy la narración es **una toma por escena**, atada por `narrationHash` al texto exacto de todas sus líneas; si cambia una, esa toma deja de sonar. Las ocho escenas existentes no cambian, así que conservan las suyas. Una escena con líneas condicionadas necesita una toma por línea (`escena.NN`): ampliar `NarrationManifest` y `cueFor` en `packages/game-core/src/narration.ts`.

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
| El capítulo retrasa demasiado el primer combate | Sesiones de prueba de más de 45 min antes de tirar dados | Por el collado se lucha a los 10 min. Ofrecer «ir a la cripta» en campañas repetidas |
| Demasiado texto | Se pasa página sin leer | Recortar primero líneas `party:*`; ninguna es imprescindible |
| Las ventajas de la cripta la hacen fácil | Más del 75 % de victorias | Quitar una poción de `truth` |
| Fases a medias | `[falta]` visible para el jugador | Cada nodo tiene `engine.fallback` |
