# Informe — Especializaciones

Fecha: 2026-12-24 · Rama `feature/especializaciones`, desde `main` 07aef57.

**Resultado: PARTIAL.** El sistema funciona y está probado. Faltan las ilustraciones definitivas, y el modelado y los efectos propios quedan para el hito siguiente, como pedía el encargo.

| Parte | Estado | Por qué |
|---|---|---|
| Datos, motor, XP y fatiga | PASS | Una sola fuente de datos, validada por pruebas |
| Migración de partidas | PASS | Campaña, misión a medias y juego épico; se puede repetir sin efecto |
| Interfaz | PASS | 21 fichas, combate, elección y campamento vistos en el navegador |
| IA aliada, campaña y multijugador | PASS | Pruebas de motor, servidor y navegador. La de cuatro jugadores necesita más de sus 20 s de límite en este equipo (ver Pruebas) |
| Cinco héroes protegidos | PASS | Definición y 59 recursos idénticos antes y después |
| Balance | PARTIAL | Medido con la IA en un solo mapa y con 20 partidas por fila |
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
| Silvia | `tidecaller` | 100 / 90 / 100 % | 95 % | 2,9 | 3,43 | 2,61 | 0,52 | 3,1 | 0,13 | 0,62 | 1,03 | 0 |
| Silvia | `inkbound` | 100 / 95 / 95 % | 95 % | 2,74 | 3,04 | 3,18 | 0,23 | 4,31 | 0,11 | 0,8 | 0,68 | 0 |
| Íñigo | `sunreaper` | 95 / 95 / 90 % | 95 % | 2,96 | 2,66 | 1,99 | 0,82 | 4,38 | 0,02 | 0,58 | 0,71 | 0 |
| Manveth | `lastcaller` | 100 / 95 / 95 % | 100 % | 2,57 | 3,13 | 0,55 | 0 | 4,38 | 0,11 | 0,41 | 1,03 | 0 |
| Martiño | `greyknight` | 85 / 80 / 95 % | 85 % | 2,51 | 2,9 | 1,99 | 0,38 | 3,91 | 0,03 | 0,29 | 0,75 | 0 |

Media de las 22 filas: 87 % de victorias con 0 XP, 89 % con 4 y 92 % con 8, en unas 12,8 rondas. Antes, con 4 XP: 91 % en 12,7 rondas.

- Con 20 partidas, una diferencia de 15 puntos cabe en el azar. La tabla sirve para ver desajustes grandes, no para afinar.
- **Orsen y Runa** ganan menos que el resto, también antes de este cambio. En 60 partidas aparte, casi todas las derrotas de Orsen fueron por el reloj de la misión, no por bajas.
- **Torvald y Jarek** ganan menos que antes. Repetido con 40 partidas y 4 XP: Torvald 78 % (antes 93 %) y Jarek 82 % (antes 88 %). Lo de Torvald parece real: *Pulso salvaje* le quita la protección a cambio de daño. No se ha tocado; conviene probarlo con personas.
- Se corrigió por esta medición: el motivo de Orsen cura 1, *Cambio de cadencia* solo responde por un aliado a media vida o menos, y la IA aliada juega ya las cartas de cura, escudo y provocación, que nunca usaba.

## Pruebas

Con el código de esta entrega, sin unir lo que `main` ha recibido después de 07aef57:

| Prueba | Resultado |
|---|---|
| Motor (`packages/game-core`, `npx vitest run --testTimeout=60000`) | 458 de 458 |
| Interfaz (`apps/web`, `npx vitest run --config vitest.config.mts`) | 81 de 81 |
| Servidor (`apps/game-server`, `npx vitest run`) | 9 de 9 |
| Tipos (`npx tsc -p tsconfig.json --noEmit` en motor y servidor) | Limpios |
| Producción (`npx ng build`) | Compila. Avisa de que pasa de 6 MB (6,96); esta entrega añade unos 0,13 MB sin comprimir |
| Héroes protegidos (`npx tsx src/tools/protected-snapshot.ts`) | 5 héroes y 59 recursos idénticos |
| Navegador: demostración, mesa y partida completa | 4 de 4, 8 de 8 y 1 de 1 |
| Navegador: libro | 5 de 5 con el código final (cripta y escaramuza jugadas, retirada, campamento y partida antigua). Las 22 del libro pasaron antes de los últimos retoques de la IA |
| Navegador: cuatro jugadores | Pasa entera (sala, sincronización, recarga, victoria y revancha) con 90 s de margen. Con los 20 s de serie, no |
| Navegador: el resto (editor, efectos, menú, accesibilidad…) | Pasó antes de los últimos retoques de la IA aliada; no se ha repetido |
| Narración | 2 pruebas saltadas: necesitan los archivos de voz, que solo están en la carpeta principal |

**La prueba de cuatro jugadores no pasa con su límite de 20 s en este equipo.** Ha pasado una vez, con una versión casi final, y ha fallado seis: cuatro al volver el jugador 4 tras recargar, una al cargar el tablero por primera vez y una porque reinicié el servidor a mitad. No es un error de la reconexión:

- El servidor devuelve al jugador a su sala en medio segundo; lo que tarda es montar el cuarto tablero 3D. Con un solo navegador, seis recargas de seis vuelven en 1,5–3 s.
- Esta entrega no carga más lenta. Con cuatro navegadores a calidad baja, el tablero vuelve en 10,4–23,7 s (4 recargas); con el código anterior, en 10,0–20,2 s (4 recargas). El hito de los dados, sin estos cambios, anotó 22 s.
- Al medir, la gráfica estaba a 94 °C y frenada a 210 MHz, con otras sesiones usando Blender.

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
- `main` ha avanzado (dados, llegada de los héroes y bestiario). Al unir chocan 9 archivos, entre ellos `engine.ts`, `ai.ts`, `bot.ts` y `types.ts`; después habrá que repetir pruebas y balance.
- También chocarán `feature/objetos-reliquias`, `feature/caravana-acolito`, `feature/rellegar-ruinas` y `feature/torre-quebrada`.
