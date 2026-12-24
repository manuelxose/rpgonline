# Informe — Especializaciones

Fecha: 2026-12-24 · Rama `feature/especializaciones`, desde `main` 07aef57 y unida después con `main` 3e38f7c (dados, llegada de los héroes, bestiario, caravana y nombres de enemigos).

**Resultado: PARTIAL.** El sistema funciona y está probado. Faltan las ilustraciones definitivas, y el modelado y los efectos propios quedan para el hito siguiente, como pedía el encargo.

| Parte | Estado | Por qué |
|---|---|---|
| Datos, motor, XP y fatiga | PASS | Una sola fuente de datos, validada por pruebas |
| Migración de partidas | PASS | Campaña, misión a medias y juego épico; se puede repetir sin efecto |
| Interfaz | PASS | 21 fichas, combate, elección y campamento vistos en el navegador |
| IA aliada, campaña y multijugador | PASS | Pruebas de motor, servidor y navegador |
| Cinco héroes protegidos | PASS | Definición y 59 recursos idénticos antes y después |
| Balance | PARTIAL | Medido solo con la IA; falta jugarlo con personas |
| Arte 2D | PARTIAL | 63 láminas provisionales; las definitivas constan como `ART_PENDING` |
| Modelos, animación, efectos y sonido | No iniciado | Reservado al siguiente hito; solo está el inventario |

## Qué hay

![Elección de especialización](eleccion.webp)
![Cartas en el campamento](campamento.webp)

- **18 especializaciones:** tres por arquetipo (12) y seis personales para los cinco protegidos (Silvia tiene dos). Tabla en [REGLAMENTO §19](../REGLAMENTO.md); razones, héroe a héroe, en [MATRIZ.md](MATRIZ.md).
- **54 cartas nuevas** (`content/spec-cards.ts`) y **9 objetos iniciales nuevos** (`content/items.ts`).
- **Reglas** en `specialization.ts` y marcas de tablero en `content/zones.ts`. La IA aliada las juega con `bot-spec.ts`.
- **Arte pendiente:** [art-pending.json](art-pending.json), con 63 encargos completos. Las [láminas actuales](laminas-provisionales.webp) son emblemas propios provisionales.
- **Siguiente hito:** [asset-production-backlog.json](asset-production-backlog.json), 163 entradas: 110 reutilizables, 12 modelos, 9 animaciones, 23 efectos, 8 sonidos y 1 decisión abierta (dónde se cuelga un abalorio en la figura).

## Presupuesto de XP

Cada misión principal da 1 XP a cada héroe, se gane o se pierda. Antes de la última misión hay 8 para gastar, y el mazo entero cuesta 9 (1, 1, 2, 2 y 3). Siempre queda una carta fuera, y empezar por la de 3 retrasa las demás tres misiones. Las escaramuzas no dan XP y lo que no se gasta se guarda.

## Partidas guardadas

- Las ocho clases antiguas se convierten al abrir la partida. Cada héroe conserva las cartas que siguen en su mazo nuevo y recupera el XP de las demás, incluida la diferencia si ahora cuestan menos.
- El equipo y el oro no se pierden. Lo que no quepa en las dos manos va a la mochila.
- El juego épico no tiene campamento: ese XP se gasta solo en las cartas más baratas del mazo nuevo.
- `undoRespecialize` deshace la conversión. Es una función para desarrollo, sin botón en el juego.

## Los cinco protegidos

`npx tsx src/tools/protected-snapshot.ts`, en `packages/game-core`, compara la definición de los cinco y la huella de 59 archivos con la copia tomada antes de empezar. Resultado: `identical: 5 heroes, 59 assets`.

Dos cambios sí les afectan en la partida, sin tocar su identidad:
- En campaña eligen su especialización personal, no las del arquetipo.
- Se aplica la regla de las dos manos, que estaba escrita y no se cumplía. Un arma a dos manos ya no convive con un escudo.

## Balance

`npx tsx src/tools/simulate.ts 20 specs:0` (y `specs:4`, `specs:8`), en `packages/game-core`. Cada fila son 20 partidas con semilla en la Cripta: el héroe con su especialización y ese XP gastado, junto a los primeros héroes de los otros tres arquetipos, sin cartas compradas. «Antes» es el juego en 07aef57 con 4 XP. Salvo las victorias, son cifras por ronda con 4 XP.

| Héroe | Especialización | Victorias con 0 / 4 / 8 XP | Antes | Daño | Antes | Recibido | Cura | Casillas | Control | Fatiga | Cartas | Reacciones |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Kael | `bastion` | 95 / 95 / 95 % | 95 % | 2,35 | 2,88 | 1,38 | 0,57 | 4,9 | 0,03 | 0,77 | 1 | 0,54 |
| Sylra | `watcher` | 95 / 100 / 95 % | 95 % | 3,41 | 2,41 | 1,72 | 0 | 3,33 | 0,01 | 0,68 | 1,47 | 0,08 |
| Eldric | `sealwright` | 95 / 95 / 95 % | 95 % | 3,91 | 3,24 | 1,71 | 0,2 | 2,71 | 0,02 | 0,62 | 1,09 | 0,05 |
| Maelis | `lightwarden` | 95 / 95 / 100 % | 95 % | 1,94 | 2,01 | 1,3 | 3,17 | 3,1 | 0,01 | 0,31 | 0,95 | 0,36 |
| Orsen | `echochronicler` | 70 / 55 / 70 % | 65 % | 0,89 | 0,74 | 1,9 | 1,36 | 3,59 | 0,01 | 0,71 | 1,26 | 0,4 |
| Ismere | `veilwright` | 80 / 95 / 95 % | 100 % | 3,2 | 2,75 | 0,84 | 0,14 | 2,58 | 0,02 | 0,44 | 1,37 | 0,29 |
| Nilo | `veinseeker` | 70 / 80 / 100 % | 95 % | 1,75 | 3,19 | 0,62 | 0 | 4,74 | 0,01 | 0,58 | 1,29 | 0,18 |
| Vesna | `veilwright` | 95 / 85 / 95 % | 90 % | 3,19 | 3,24 | 0,33 | 0,1 | 3,22 | 0,03 | 0,44 | 1,6 | 0,35 |
| Torvald | `breaker` | 70 / 75 / 85 % | 95 % | 2,49 | 2,23 | 1,3 | 0,14 | 3,6 | 0,01 | 0,44 | 1,04 | 0,32 |
| Runa | `embermediator` | 70 / 70 / 60 % | 65 % | 1,03 | 0,71 | 0,95 | 0,36 | 3,8 | 0,31 | 0,64 | 1,35 | 0,49 |
| Aldous | `lightwarden` | 80 / 90 / 95 % | 75 % | 0,8 | 0,51 | 1,18 | 1 | 4,25 | 0 | 0,51 | 0,64 | 0,35 |
| Liss | `watcher` | 95 / 100 / 100 % | 100 % | 4,02 | 3,45 | 0,69 | 0 | 3,28 | 0,01 | 0,95 | 1,67 | 0,22 |
| Kerra | `gloomweaver` | 85 / 95 / 90 % | 100 % | 2,24 | 3,14 | 0,82 | 0 | 4,95 | 0,02 | 0,22 | 0,91 | 0,07 |
| Sabeth | `ashkeeper` | 85 / 95 / 95 % | 95 % | 2,68 | 3,18 | 0,81 | 0,06 | 3,15 | 0,11 | 0,85 | 1,63 | 0,59 |
| Ingrith | `bastion` | 75 / 95 / 95 % | 75 % | 2,49 | 2,22 | 0,63 | 0,02 | 5,09 | 0,03 | 1,04 | 1,13 | 0,64 |
| Jarek | `reaper` | 85 / 75 / 80 % | 100 % | 2,49 | 2,3 | 2,53 | 0,3 | 6,42 | 0,03 | 0,86 | 0,85 | 0,18 |
| Dorrin | `dawnsmith` | 95 / 100 / 95 % | 95 % | 1,44 | 1,48 | 0,7 | 2,26 | 2,84 | 0,07 | 0,16 | 0,92 | 0 |
| Silvia | `tidecaller` | 100 / 90 / 95 % | 95 % | 2,9 | 3,43 | 2,61 | 0,52 | 3,1 | 0,13 | 0,62 | 1,03 | 0 |
| Silvia | `inkbound` | 100 / 95 / 95 % | 95 % | 2,74 | 3,04 | 3,18 | 0,23 | 4,31 | 0,11 | 0,8 | 0,68 | 0 |
| Íñigo | `sunreaper` | 95 / 95 / 90 % | 95 % | 2,96 | 2,66 | 1,99 | 0,82 | 4,38 | 0,02 | 0,58 | 0,71 | 0 |
| Manveth | `lastcaller` | 100 / 95 / 95 % | 100 % | 2,57 | 3,13 | 0,55 | 0 | 4,38 | 0,11 | 0,41 | 1,03 | 0 |
| Martiño | `greyknight` | 85 / 80 / 95 % | 85 % | 2,51 | 2,9 | 1,99 | 0,38 | 3,91 | 0,03 | 0,29 | 0,75 | 0 |

Media de las 22 filas: 87 % de victorias con 0 XP, 89 % con 4 y 91 % con 8, en unas 12,9 rondas. Antes, con 4 XP: 91 % en 12,7 rondas. Las victorias están repetidas tras la unión con `main`; solo cambió una fila (Silvia, *tidecaller*, con 8 XP). Las cifras por ronda son de antes de la unión.

- Con 20 partidas, una diferencia de 15 puntos cabe en el azar. La tabla sirve para ver desajustes grandes, no para afinar.
- **Orsen y Runa** ganan menos que el resto, también antes de este cambio. En 60 partidas aparte, casi todas las derrotas de Orsen fueron por el reloj de la misión, no por bajas.
- **Torvald y Jarek** ganan menos que antes. Repetido con 40 partidas y 4 XP: Torvald 78 % (antes 93 %) y Jarek 82 % (antes 88 %). Lo de Torvald parece real: *Pulso salvaje* le quita la protección a cambio de daño. No se ha tocado; conviene probarlo con personas.
- Se corrigió por esta medición: el motivo de Orsen cura 1, *Cambio de cadencia* solo responde por un aliado a media vida o menos, y la IA aliada juega ya las cartas de cura, escudo y provocación, que nunca usaba.

### El resto de misiones, tras la unión

`npx tsx src/tools/simulate.ts 12 <mapa>` en las 34 misiones y tramos, con el grupo de serie y sin XP, frente a `main`: ninguna partida se atasca. Con 12 partidas por mapa solo se ven cambios grandes. Los tres que más bajaban se repitieron con 50:

| Misión | `main`, sin XP | Con especializaciones, sin XP | `main`, 8 XP | Con especializaciones, 8 XP |
|---|---|---|---|---|
| `ashen_city` | 90 % | 74 % | 78 % | 84 % |
| `hollow_sanctum` | 94 % | 86 % | 98 % | 92 % |
| `mother_vein` | 74 % | 82 % | – | – |

`ashen_city` es del último acto. Jugada suelta y sin XP es más dura que antes; con la XP que se tiene al llegar a ella en la campaña, no. La diferencia viene de las especializaciones, no de la unión: la rama daba las mismas cifras antes de unir.

## La unión con `main`

Chocaban 11 archivos. Lo que git no avisaba y se corrigió:

- **La carta básica de Silvia estaba pisada en `main`** desde el bestiario: el Oráculo de las Mareas traía otra carta con el mismo nombre interno (`tide_lash`), y Silvia atacaba con un dado menos y sin su ✦. La del Oráculo se llama ahora `oracle_lash`, y una prueba vigila que ninguna criatura repita el nombre de una carta ajena.
- *Paso firme* frena también los desplazamientos de las criaturas nuevas.
- Las marcas de las criaturas nuevas no eligen a quien está oculto en una penumbra.
- La previsión de tirada (dados experimentales) y la IA aliada cuentan el daño, la perforación y el alcance que suman las cartas.

## Pruebas

Con el código unido a `main` 3e38f7c:

| Prueba | Resultado |
|---|---|
| Motor (`packages/game-core`, `npx vitest run`) | 539 de 539 |
| Interfaz (`apps/web`, `npx vitest run --config vitest.config.mts`) | 292 de 292 |
| Servidor (`apps/game-server`, `npx vitest run`) | 17 de 17 |
| Tipos (`npx tsc -p tsconfig.json --noEmit` en motor y servidor) | Limpios |
| Producción (`npx ng build`) | Compila. Avisa de que pasa de 6 MB (7,26); esta entrega añade unos 0,13 MB sin comprimir |
| Héroes protegidos (`npx tsx src/tools/protected-snapshot.ts`) | 5 héroes y 59 recursos idénticos |
| Navegador: mesa, dados, demostración, Silvia, menús, partida completa y caravana | 40 de 40 |
| Navegador: llegada, película de misión, caravana entre dos, Paso del Cuervo, plantas y editores | 17 de 17 |
| Navegador: libro | 21 de 22 a la primera; la que falló pasa 3 de 3 al repetirla (ver debajo) |
| Navegador: cuatro jugadores | Pasa entera (sala, sincronización, recarga, victoria y revancha) con su límite de serie |
| Narración | 2 pruebas saltadas: necesitan los archivos de voz, que solo están en la carpeta principal |

El navegador se probó con la compilación de desarrollo servida como archivos, no con `ng serve`: gasta 2,8 GB menos de memoria.

**«Dejad el nombre» puede fallar por azar.** El Hueco puede jugar *Pavor* sobre Kael, que pierde una acción y se queda sin ninguna para pulsar el botón. El juego hace lo correcto; la prueba no cuenta con ese presagio. No se ha cambiado.

**La prueba de cuatro jugadores depende de la carga del equipo.** Antes de la unión falló seis veces de siete con su límite de 20 s, con la gráfica a 94 °C y frenada a 210 MHz. Tras la unión ha pasado a la primera. Lo que tarda es montar el cuarto tablero 3D: el servidor devuelve al jugador a su sala en medio segundo.

La configuración de pruebas pide ahora la tarjeta rápida: Chrome estaba cogiendo la integrada.

## Revisión independiente

Un revisor aparte leyó el código sin conocer mis conclusiones. No halló fallos críticos. Lo que encontró y cómo quedó:

| Hallazgo | Arreglo |
|---|---|
| Un cliente podía colocar en cualquier casilla una marca que nace en el propio héroe | El motor ignora esa casilla |
| *Respuesta al motivo* no llegaba al primer aliado si Orsen jugaba antes | Orsen ya no cuenta como primero |
| Dos bonificaciones de ataque se pisaban | Van por separado; cuenta la mejor, una vez |
| Una partida épica antigua perdía el XP de las cartas retiradas | Se gasta en cartas nuevas |
| Las marcas atravesaban paredes | Ya no; tampoco puertas cerradas |
| *Resonancia latente* decía cosas distintas en español e inglés | Texto español corregido |
| El turno se cierra aunque queden cartas «sin acción» | Es la regla (§4); ahora la carta lo avisa |

Cada arreglo del motor tiene su prueba. Los arreglos no han pasado una segunda revisión independiente.

## Fallo anterior encontrado por el camino

El mapa de campaña se quedaba en blanco con cualquier grupo que no fuera el del preludio, y no se podía viajar. Ya pasaba en `main`. Está corregido en `ui/book/world.ts`, con su prueba.

## Decisiones propias

- Las reacciones responden solas, una vez por ronda, en vez de preguntar. El jugador puede reservarlas. Preguntar habría parado la partida en línea a cada golpe.
- Doce especializaciones para dieciséis héroes: cuatro se repiten como propias (Bastión, Geómetra, Vigía y Guardaluz). En la campaña dos héroes del grupo no pueden compartirla.
- Los nombres, textos y números son originales. No se ha usado ninguna carta, texto ni imagen comercial.

## Límites conocidos

- El sable y la hoja corta de Jarek usan piezas 3D provisionales. Los otros siete objetos nuevos no se ven en la figura.
- El servidor de hollín es una marca en el suelo, no una figura.
- Los efectos visuales reutilizan formas que ya existían.
- *Rastro leído* no cuenta la zona de salida.
- La IA aliada no usa *Teletransporte*, *Retirada ágil* ni *Detectar trampas*.
- Las páginas del libro solo están en español, como el resto del libro.
- Chocarán con esto `feature/rellegar-ruinas` y `feature/torre-quebrada` cuando se unan.
