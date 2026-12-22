# Capítulo I — «El toque de relevo»

**Dónde encaja:** la Introducción de «La Campaña de las Cenizas». Amplía lo que hoy va de `prologue` a `act1`; las ocho escenas existentes se conservan palabra por palabra.
**Duración:** entre 90 y 150 minutos (de 35 a 50 de libro; la cripta y hasta tres encuentros más).
**Tiempo de la historia:** tres noches y dos días.

## Sinopsis

Cuatro desconocidos llegan a Brasal con cuatro plomos iguales. Esa noche tocan las campanas, vuelven los perros que el pueblo perdió y, por la mañana, los nichos de la cripta aparecen abiertos desde dentro. Hay un día para averiguar quién llama, y no llega para todo. Abajo, un rey hace guardia en un banco para dos.

## Partes

| Parte | Archivo | Escenas |
|---|---|---|
| 1. El camino | [01](scenes/01-el-camino.md) | `prologue` → `c1_ridge_lost` |
| 2. La noche del toque | [02](scenes/02-la-noche.md) | `c1_gate` → `c1_migas` |
| 3. Un día, tres sitios | [03](scenes/03-el-dia.md) | `c1_morning` → `c1_dusk_mine` |
| 4. La víspera | [04](scenes/04-la-vispera.md) | `c1_market` → `c1_voice_plain` |
| 5. La cripta y sus victorias | [05](scenes/05-la-cripta.md) | `crypt` → `c1_dawn` |
| 6. El humo | [06](scenes/06-el-humo.md) | `crypt_lost` → `c1_smoke` |
| 7. Cierre | [07](scenes/07-el-cierre.md) | `night_watch`, `market`, `act1` |

## Recorrido

```mermaid
flowchart TD
  prologue --> c1_lead --> c1_coffin --> c1_fork
  c1_fork -->|collado| c1_ridge
  c1_fork -->|rueda| c1_oda
  c1_ridge -->|correr| e1{{c1_e1}}
  c1_ridge -->|quietos| c1_ridge_still
  e1 --> c1_ridge_won & c1_ridge_lost
  c1_oda & c1_ridge_still & c1_ridge_won & c1_ridge_lost --> c1_gate
  c1_gate --> c1_supper --> c1_offer --> prologue_bells --> c1_square
  c1_square -->|defender| e2{{c1_e2}}
  c1_square -->|abrid| c1_hounds_open
  e2 --> c1_hounds_won & c1_hounds_lost
  c1_hounds_won & c1_hounds_open --> c1_migas --> c1_morning
  c1_hounds_lost --> c1_morning
  c1_morning --> hub[c1_hub · dos de tres]
  hub --> mina[c1_mine · c1_e3] & torre[c1_tower · c1_lot] & cera[c1_vigil]
  mina & torre & cera --> c1_dusk --> c1_market --> c1_eve --> c1_plan
  c1_eve -.-> c1_noa -.-> c1_plan
  c1_plan --> verja[c1_gate_*] --> voz[c1_voice_*] --> cripta{{crypt}}
  cripta -->|victoria| plan_v[c1_won_*] --> c1_dawn
  cripta -->|derrota o retirada| plan_d[c1_lost_* · c1_e4] --> c1_smoke
  c1_dawn & c1_smoke --> night_watch --> market --> act1
```

Todas las condiciones están en [campaign-graph.json](campaign-graph.json).

## Cómo se lee una escena

Cada escena lleva los dieciséis campos del encargo, numerados. El 7 y el 8 (narrador y diálogo) comparten una tabla porque comparten orden de lectura.

| Columna | Contenido |
|---|---|
| **Nº** | Orden. `escena.NN` es el id de la línea; en los desenlaces, `escena.eleccion.N` |
| **Voz** | Quién habla. `narrador` es narración. `hueco` no lleva retrato: usa la voz de quien dijo la frase |
| **Retrato y pose** | Expresión y postura. «—»: sin retrato |
| **Pos.** | `I` página izquierda, `D` derecha, `C` centro, sobre el lomo |
| **Dirección** | Interpretación, luz o efecto propios de la línea |
| **Si** | Condición: `bandera`, `!bandera`, `party:heroe`, `grade:grado`. `+` significa «y» |
| **Texto** | Lo que se graba y se lee |

Lo que una línea no dice (luz, efecto, paso al siguiente retrato) sigue los valores por defecto de la [dirección del libro](cinematics/book-direction.md). El fondo de cada línea es el arte del campo 16.

## Reglas de escritura

1. **Narrador:** «vosotros», presente o pretérito perfecto, frases cortas. Sabe más de lo que cuenta. No explica emociones.
2. **Brasal** habla de usted cuando miente (Bastián) y de tú cuando trabaja.
3. **El Hueco** solo repite. Cada frase suya figura en el [registro de citas](../../../characters/antagonists.md#registro-de-citas-del-hueco).
4. **Humor:** siempre sale de un personaje, nunca del narrador a costa de alguien.
5. **Ninguna elección** lleva marca de buena o mala, ni en el botón ni en el desenlace.
6. Si falta un héroe canónico, `castBook` reparte su papel. Ninguna línea sin condición usa un secreto personal.

## Quién aprende qué

| Quien juega puede acabar el capítulo sabiendo… | Mínimo garantizado | Máximo |
|---|---|---|
| Quién tocaba | Que no volverá a tocar | Anselmo, por qué y por quién |
| Qué calla Brasal | Que calla | El sorteo, la ficha y el nombre |
| Quién fue Varkhul | Un guardián cansado | Un rey que rechazó cuarenta y tres relevos |
| Cómo habla el Hueco | Que imita | Que solo repite |
| Adónde ir después | Calderas, lago, bosque | Y además, Ilvar |
