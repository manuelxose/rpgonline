# Dados: diferencias y decisiones pendientes

ASHES-DICE-01, 2026-12-23. Los dados de la campaña son los de [REGLAMENTO §7.1](../REGLAMENTO.md). Los de `ASHES-Dados-Referencia.json` son datos de investigación **sin verificar** y solo se usan en el perfil experimental `reference-2026-12-22`.

## Qué significa cada dado hoy

La equivalencia se hace **por función**, no por color: el ámbar de ASHES y el amarillo de referencia coinciden en papel, pero el marfil de ASHES (ataque, con ✕) equivale al azul, y el acero (defensa media) al gris.

| Función | ASHES | Caras 1 a 6 | Referencia | Caras 1 a 6 |
|---|---|---|---|---|
| Ataque, único con ✕ | marfil | ✕ · 2♥ 2→ · 1♥ 1✦ 3→ · 2♥ 4→ · 1♥ 5→ · 2♥ 1✦ 3→ | azul | ✕ · 1♥ 5→ · 2♥ 4→ · 2♥ 3→ · 1♥ 1✦ 6→ · 2♥ 1✦ 2→ |
| Fuerza | carmesí | vacía · 1♥ · 1♥ 1✦ · 2♥ · 2♥ · 3♥ | rojo | 3♥ 1✦ · 1♥ · 2♥ · 2♥ · 1♥ · 2♥ |
| Agilidad | ámbar | 1♥ · 1♥ 1→ · 2♥ · 1✦ · 1♥ 1✦ · 1♥ 2→ | amarillo | 2♥ · 1♥ 2→ · 1✦ 1→ · 1♥ 1✦ · 2♥ 1✦ · 1♥ 1→ |
| Sin equivalente | · | · | verde | 1♥ 1✦ · 1♥ · 1♥ 1✦ 1→ · 1✦ · 1✦ · 1♥ 1→ |
| Defensa ligera | ceniza | 0 · 0 · 0 · 1 · 1 · 2 | marrón | 1 · 1 · 0 · 0 · 0 · 2 |
| Defensa media | acero | 0 · 0 · 1 · 1 · 2 · 2 | gris | 1 · 1 · 0 · 1 · 3 · 2 |
| Defensa pesada | obsidiana | 0 · 1 · 2 · 2 · 2 · 3 | negro | 4 · 0 · 3 · 2 · 2 · 2 |

♥ daño · → alcance · ✦ brasa · ▲ escudo · ✕ fallo.

Diferencias con consecuencias en las reglas:

- **El rojo no tiene cara vacía.** `refluxStep` (Scriptorium) vuelve a inundar el ala «salvo que un carmesí muestre ♥»: con el rojo nunca se inundaría.
- **El gris y el negro llevan más ▲.** Las pruebas de atributo tiran acero + obsidiana y se pasan con pocos ▲, así que se vuelven mucho más difíciles ([BALANCE](BALANCE.md)).
- **El marrón es la ceniza** con las caras en otro orden: misma distribución.
- **Cara vacía y ✕ son cosas distintas.** Una cara sin ▲ de un dado de defensa nunca es un fallo.

## Decidido en este hito

| | Decisión | Motivo |
|---|---|---|
| D1 | El contenido sigue nombrando sus reservas con los seis dados de ASHES; el perfil los cambia en `diceOf`. | Una sola tabla de caras y ninguna carta tocada. |
| D2 | `GameState.dice` solo existe si la partida no usa los dados de la campaña. Un perfil desconocido se descarta al cargar. | Las partidas guardadas no cambian. |
| D3 | El perfil se elige al crear la partida: en el laboratorio, o con `AOTH_DICE` en un servidor en modo depuración. Ningún mensaje del cliente lo lleva. | El cliente no puede elegir dados ni caras. |
| D4 | La IA que calcula probabilidades exactas va unida al perfil experimental. | La IA de la campaña decide igual que antes. |
| D5 | Las caras se colocan 1 a 4 alrededor y 5 y 6 en los laterales, como `original_provisional_layout`. | La fuente no verifica la geometría. |
| D6 | A partir de 13 dados la tirada se dibuja en 2D. | Con 12, 130 de 150 tiradas se asientan a la primera y el resto se simula otra vez antes de enseñarse; con 20 fallaba una de cada tres. Antes los dados sobrantes no se dibujaban. |
| D7 | Un dado encima de otro vuelve a rodar. | Tapaba la cara del de abajo: pasaba en 10 de 150 tiradas de 9 dados. También se aplica a la campaña. |
| D8 | La Crónica espera a que se vea la tirada. | Contaba el daño con los dados aún en el aire. También se aplica a la campaña. |

## Pendiente de aprobar

| | Pregunta | Recomendación |
|---|---|---|
| P1 | ¿Pueden estos dados llegar a ser canónicos? REGLAMENTO §0 (17/12/2026) dice que las distribuciones del juego de referencia no se toman y que las caras se diseñan aquí. | **No**, mientras §0 siga vigente. |
| P2 | ¿Son correctas las 42 caras transcritas? La fuente se declara sin verificar. | Contrastarlas con los dados físicos antes de cualquier otra decisión. |
| P3 | ¿Vale la equivalencia por función de la tabla? | Sí para experimentar. |
| P4 | ¿Para qué sirve el verde? | Dejarlo en el laboratorio. |
| P5 | Pruebas de atributo: ¿otros dados u otro umbral con el perfil de referencia? | Conservar acero + obsidiana para las pruebas. |
| P6 | `refluxStep` con un dado sin cara vacía. | Pedir 2♥ o tirar otro dado. |
| P7 | ¿Elige el jugador en qué gasta las ✦? Hoy se gastan solas, en orden daño, perforar, estado, curación; cada efecto una vez. | Mantenerlo; es una regla nueva, no un arreglo. |
| P8 | ¿Usa la campaña la IA con probabilidades exactas? | Decidirlo con partidas reales. |
| P9 | ¿Se enseña al jugador la probabilidad de fallar y rematar? Hoy la campaña muestra solo las dos reservas, y el perfil experimental añade las cifras. | Decidirlo con partidas reales. |
