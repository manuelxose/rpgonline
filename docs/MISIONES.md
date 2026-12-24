# Misiones — «La Campaña de las Cenizas»

**Estado:** diseño. La estructura de la campaña (ramas, rutas, campamento y mercado) ya se juega en el [libro de campaña](CAMPANA.md); de los mapas existen tres. Las reglas están en [REGLAMENTO.md](REGLAMENTO.md). Este documento recoge:
- las misiones de la campaña, con un mapa por celdas para cada tramo;
- los personajes nuevos (grupos de monstruos, heraldos y PNJ);
- la dirección de arte por región;
- las especificaciones de modelado 3D.

Los mapas se pasan a `MapDef` en los Hitos 04 y 05 (§9). Hasta entonces, `tools/check-mission-maps.mjs` comprueba su forma y su conectividad.

## 0. Qué se toma de la guía de misiones

De la guía del juego de tablero solo se toman **plantillas de misión**. Son estructuras de género que aparecen en cualquier dungeon crawler (§2).

**No se toma nada más:**
- ni los mapas ni la distribución de sus losetas;
- ni las historias, los nombres (salvo los de enemigos, [REGLAMENTO §0](REGLAMENTO.md)), los personajes, los textos o las recompensas concretas;
- ni las ilustraciones ni el aspecto.

Cada misión de abajo combina las plantillas de una forma propia, en el mundo de Ashes of the Hollow. Ninguna repite la combinación de una misión del original.

La excepción es *El asedio de la Torre Celestial*, por decisión del autor del juego (REGLAMENTO §0).

## 1. Formato de una misión

| Campo | Contenido |
|---|---|
| **Tramos** | Uno o dos mapas. La Introducción y los Interludios tienen 1; el resto, 2. |
| **Monstruos** | Grupos fijos y **grupos libres**. Un grupo libre lo elige la IA del Hueco entre los que comparten un **rasgo** de la misión (§5.1). |
| **Preparación** | Dónde va cada grupo y cada ficha. Las fichas de búsqueda dependen del número de héroes: `2` siempre, `3` con 3 o más héroes, `4` con 4. |
| **Reglas especiales** | Las propias de la misión. Prevalecen sobre el reglamento. |
| **Refuerzos** | Cuándo y dónde entran monstruos. Siempre **respetan el tamaño máximo del grupo**: un grupo no supera el número de figuras que le corresponde por el número de héroes. |
| **Victoria** | Lo que tiene que conseguir **cada bando**. El primero que lo cumple gana el tramo. |
| **Arrastre** | Cómo cambia el tramo 2 según quién ganó el tramo 1. |
| **Recompensas** | 1 XP para todos, más el premio del ganador: oro, XP extra o una reliquia. |

**El reloj del Hueco.** Muchas misiones tienen un **reloj**: un contador que avanza cuando ocurre algo concreto. Cuando llega a su límite, gana el Hueco. La interfaz lo muestra siempre, porque toda la información de una misión es pública salvo la mano de Presagios.

## 2. Plantillas de misión

| Id | Plantilla | Reglas que necesita |
|---|---|---|
| **P1** | **Fuga:** las figuras enemigas intentan salir por una salida, y cada una que sale avanza el reloj. | Salidas (`Z`), reloj |
| **P2** | **Carrera de carga:** los dos bandos se disputan fichas que hay que llevar a un sitio. | Acarrear fichas (§12 del reglamento) |
| **P3** | **Identidad oculta:** fichas boca abajo; solo algunas son lo que se busca. Se revelan con una acción o una prueba. | Fichas ocultas censuradas por el servidor |
| **P4** | **Escolta:** un PNJ lento tiene que llegar a la salida y lo mueven los héroes al final de la ronda. | PNJ (§5.3) |
| **P5** | **Defensa:** hay que proteger un PNJ o un punto durante N rondas. | Reloj inverso |
| **P6** | **Cerrar fuentes:** puntos de aparición que se cierran con una prueba de atributo, a veces sin saber de antemano qué atributo pide cada uno. | Pruebas de atributo, refuerzos por fuente |
| **P7** | **Llave:** una ficha de búsqueda única abre una puerta sellada. | Ficha única (`*`) |
| **P8** | **Terreno vivo:** el mapa cambia cada ronda (sube el agua, avanza la lava, caen escombros, crecen raíces). | Cambio de terreno en el turno del Hueco |
| **P9** | **Objetivo con Vida:** una ficha que se ataca como un monstruo, sin tirar defensa. | Objetivo atacable |
| **P10** | **Heraldo:** derrotar al heraldo antes de que cumpla su plan. | Heraldos (§17 del reglamento) |
| **P11** | **Arrastre:** el resultado del tramo 1 cambia el tramo 2 (más Vida para el jefe, un turno perdido, aliados, un efecto de noche…). | Estado de misión entre tramos |
| **P12** | **Puertas que se abren al entrar:** abrir una puerta por primera vez hace aparecer un grupo al otro lado. | Disparadores de puerta |

## 3. Leyenda de los mapas

Los mapas usan la leyenda de `map.ts` más estos signos nuevos. Todos tienen borde de muro y se juegan en vista isométrica, como ahora.

| Signo | Significado | Signo | Significado |
|---|---|---|---|
| `#` | muro | `E` | casilla de inicio de los héroes |
| `.` | suelo | `Z` | salida: salir cuesta 1 punto de movimiento desde aquí |
| `~` | agua (cuesta 2) | `_` | foso (§14 del reglamento) |
| `=` | pasarela, puente o camino (`-` si la regla de la misión no lo cuenta) | `%` | lava |
| `R` | runa o zona marcada | `2` `3` `4` | ficha de búsqueda según el número de héroes |
| `D` | puerta | `*` | posible ficha única |
| `G` | reja sellada | `o` | ficha de objetivo |
| `L` | palanca en muro | `n` | PNJ |
| `P` | pilar o árbol (obstáculo) | `g` | grupo fijo de monstruos |
| `T` | estatua o tronco (obstáculo) | `l` | grupo libre |
| `,` | escombros o maleza (obstáculo) | `h` | heraldo (una casilla por cada que ocupa) |
| `F` | brasero (obstáculo) | `v` | segundo heraldo |
| `S` | sarcófago (obstáculo) | `r` | punto de refuerzo |
| `K` | trono (obstáculo) | `H` | santuario o altar |
| `O` | sello | | |

## 4. La campaña

### 4.1 Argumento

Bajo el pueblo minero de **Brasal** se guarda el **Ascua Primera**, el último rescoldo de un dios del fuego que murió antes de que hubiera reyes.

El **Hueco** es un hambre sin cuerpo que vacía todo lo que toca. Lleva siglos intentando apagar el Ascua y ocupar su sitio. Para ello convierte a los guardianes del Ascua en sus **heraldos**: primero cayó Varkhul, después Brannoc y Seradyn.

Los héroes descienden para cortarle el paso. Cada misión que gana el Hueco lo acerca a Brasal; cada misión que ganan los héroes lo aleja.

### 4.2 Estructura y ramas

```
Introducción: La Cripta de las Cenizas
        │
Acto I ─┬─ I-1 Las Forjas Anegadas ───► héroes: II-1a Las Minas del Lingote   │ Hueco: II-1b La Fundición Desatada
        ├─ I-2 El Santuario Hueco ────► héroes: II-2a El Scriptorium Sumergido │ Hueco: II-2b La Procesión de los Huecos
        └─ I-3 El Bosque de Ceniza Fría ► héroes: II-3a La Torre del Vigía     │ Hueco: II-3b El Puente de Raíces
        │
Interludio ─ héroes ≥2 victorias en el Acto I: INT-A La Bóveda del Relicario
           └ Hueco ≥2 victorias en el Acto I: INT-B La Brecha de Brasal
        │
Acto II ── las 3 misiones que hayan abierto las ramas
        │
Final ─ héroes ≥2 victorias en el Acto II: FIN-A El Último Fuego
      └ Hueco ≥2 victorias en el Acto II: FIN-B El Trono Vacío
```

En total hay 14 misiones y 25 tramos; una campaña concreta juega 9 misiones. Tres tramos ya existen: la Cripta, la Gran Forja (`forges.ts`) y el Ábside (`sanctum.ts`). Los otros **22 mapas** están en §6.

### 4.3 Mapa de la campaña y viaje

Brasal está en el centro. Las rutas pasan por iconos de viaje, y en cada icono se roba un evento de viaje (§20.4 del reglamento).

| Desde Brasal a | Iconos |
|---|---|
| Cripta, Bóveda del Relicario | ninguno (están bajo el pueblo) |
| Forjas, Minas, Fundición | camino, montaña |
| Santuario, Scriptorium, Procesión | camino, agua, camino |
| Bosque, Torre del Vigía, Puente de Raíces | camino, bosque, bosque |
| Brecha de Brasal, Último Fuego, Trono Vacío | ninguno |

Hay tres tipos de icono: **camino**, **montaña**/**agua** y **bosque**. Cada carta de evento trae un efecto para cada icono, y algunas no traen ninguno.

## 5. Personajes

### 5.1 Grupos de monstruos

Valores del Acto I, provisionales hasta que se ajusten con `pnpm simulate` en el Hito 04.

- **Formato:** Vel / Vida / Defensa / Ataque.
- **Tamaño del grupo:** se indica como común + capitán para 2, 3 y 4 héroes.
- **Capitán:** +2 Vida y un dado de defensa más fuerte.
- **Acto II:** +2 Vida y un dado de potencia más.

| Grupo | Rasgos | Tamaño 2 / 3 / 4 | Común | Brasas y reglas | Estado |
|---|---|---|---|---|---|
| **Guardia Hueco** | Cripta, Ceniza | 2+1 / 3+1 / 4+1 | 4 / 4 / Ceniza / Marfil+Carmesí, cuerpo a cuerpo | ✦ +1♥ | Existe |
| **Arquero de Tumba** | Cripta | 1+1 / 2+1 / 3+1 | 4 / 3 / Ceniza / Marfil+Ámbar, distancia | ✦ +1 alcance · ✦ Perforante 1 | Existe |
| **Cultista Ceniciento** | Vacío, Ceniza | 1+1 / 2+1 / 2+1 | 4 / 4 / Ceniza / Marfil+Carmesí, distancia | ✦ Ardiendo · Acción: *Maleficio* (Debilitado, prueba de Voluntad) | Existe |
| **Bruto de la Cripta** (grande 1×2) | Cripta, Forja | 1+0 / 0+1 / 1+1 | 3 / 9 / Acero / Marfil+Carmesí+Carmesí, cuerpo a cuerpo | ✦ empuja 1 · capitán: Estallido | Existe |
| **Sabueso de Ceniza** | Bosque, Ceniza | 2+1 / 3+1 / 3+2 | 6 / 3 / Ceniza / Marfil+Ámbar, cuerpo a cuerpo | *Manada:* +1♥ si otro sabueso está adyacente al objetivo | Nuevo |
| **Ahogado** | Agua, Cripta | 2+1 / 2+1 / 3+1 | 3 / 5 / Acero / Marfil+Carmesí, cuerpo a cuerpo | El agua no le cuesta más · ✦ Inmovilizado · *Arrastrar:* acerca 1 al objetivo | Nuevo |
| **Escoria Viva** (grande 1×2) | Forja | 1+0 / 0+1 / 1+1 | 3 / 8 / Obsidiana / Marfil+Carmesí, cuerpo a cuerpo | *Rastro:* las casillas que deja causan Ardiendo hasta su siguiente activación · ✦ Ardiendo | Nuevo |
| **Cuervo de Brasa** | Bosque, Ceniza | 2+1 / 3+1 / 4+1 | 5 / 2 / — / Marfil+Ámbar, cuerpo a cuerpo | *Vuelo:* ignora el terreno y las figuras al mover · ✦ Ardiendo | Nuevo |
| **Carcelero de Cadenas** | Forja, Vacío | 1+1 / 2+1 / 2+1 | 4 / 5 / Acero / Marfil+Carmesí, Largo alcance | ✦ *Atraer:* acerca 2 al objetivo · ✦ Inmovilizado | Nuevo |

Rasgos de cada misión: Cripta, Forja, Agua, Vacío, Bosque y Ceniza. Así cada misión tiene al menos 3 grupos posibles.

### 5.2 Heraldos

- **Vida:** se calcula como base + valor × número de héroes.
- **Acto II:** +1 dado de potencia y +4 Vida base.

| Heraldo | Misiones | Vel | Vida | Defensa | Fue / Sab / Vol / Ins | Ataque y rasgo |
|---|---|---|---|---|---|---|
| **Varkhul**, Señor de las Cenizas | Introducción, FIN-B | 3 | 10 + 4/héroe | Obsidiana | 4 / 2 / 3 / 2 | Marfil+Carmesí+Carmesí. Conserva *Erupción de ceniza* e invoca guardias. |
| **Brannoc**, el Herrero de Cadenas | I-1, II-1b | 3 | 12 + 4/héroe | Obsidiana | 5 / 3 / 2 / 1 | Largo alcance. Marfil+Carmesí+Ámbar. *Colada fundida* anunciada. |
| **Seradyn**, la Voz del Vacío | I-2, II-2a (como *Eco*), II-2b | 4 | 10 + 4/héroe | Acero+Ceniza | 1 / 4 / 5 / 3 | Distancia. Marfil+Carmesí. *Colapso del Vacío* anunciado. |
| **Morvane**, la Cosechadora (nueva) | I-3, II-3b (grande 2×2 fundida con el árbol) | 4 | 10 + 3/héroe | Acero | 3 / 3 / 4 / 4 | Largo alcance con hoz. Marfil+Carmesí. ✦ Inmovilizado (raíces). *Savia:* cura 2 a una raíz. |
| **Ilvar**, el Custodio Caído (nuevo) | INT-A, INT-B | 5 | 8 + 3/héroe | Acero | 3 / 4 / 3 / 4 | Marfil+Ámbar. *Sin mancha:* pasa por puertas cerradas. Si cae, huye y no muere (vuelve en el Final). |
| **La Boca del Hueco** (nueva, grande 2×2) | FIN-A, FIN-B | 2 | 20 + 6/héroe | Obsidiana+Ceniza | 5 / 5 / 5 / 2 | Marfil+Carmesí+Carmesí+Ámbar. Estallido. *Vaciar:* al empezar su activación, cada héroe a 3 casillas o menos sufre 1 de fatiga. |

### 5.3 PNJ

- **Bando:** cuentan como figuras de los héroes. Los mueve el jugador que juega el último turno de la ronda.
- **Lo que no pueden hacer:** no se curan, salvo que la misión diga lo contrario, y son inmunes a los estados.
- **Base:** todos van sobre una peana de borde **verde musgo**, distinta del oro de los héroes y del hueso de los monstruos.

| PNJ | Misión | Vida | Vel | Defensa | Notas |
|---|---|---|---|---|---|
| **Tavia la Fundidora** | II-1a | 8 | 4 | Ceniza | Guía. *Vetas:* una vez por ronda, revela una ficha de búsqueda a 3 casillas o menos. |
| **Peregrinos** (fichas `o` ocultas) | I-2 T1 | 4 | 3 | — | Unos son peregrinos y otros, acólitos disfrazados (P3). |
| **El Carro de Brasal** (grande 1×2) | I-3 T1 | 12 | 1 por ronda, por el camino | Acero | No sale del camino `=`. |
| **Ennis la Vigía** | II-3a T2 | 10 | 0 | Acero | Si cae, gana el Hueco. |
| **Prisioneros** | II-2b T2 | 4 | 3 | — | Empiezan en fosos. |
| **Vecinos de Brasal** | FIN-B T1 | 4 | 3 | — | Hay que llevarlos a la salida. |

## 6. Misiones

Notación: **H** = victoria de los héroes, **HU** = victoria del Hueco. En todas las misiones, el Hueco también gana el tramo si **todos los héroes están derribados a la vez** al final de una ronda. Por eso no se repite en cada tramo.

### Introducción — La Cripta de las Cenizas (1 tramo, existe)

- **Plantillas:** P10.
- **Mapa:** `crypt.ts`, sin cambios de celdas.
- **Monstruos:** Guardia Hueco, Arquero de Tumba, Cultista Ceniciento y Bruto. Varkhul es el heraldo.
- **Reglas especiales:**
  - Se conservan los sellos, la reja y la galería inundada.
  - **Reloj:** avanza 1 al final de cada ronda.
- **Victoria:**
  - **H:** derrotar a Varkhul.
  - **HU:** el reloj llega a 16. Hoy la partida media dura 13,5 rondas.
- **Recompensa:** 1 XP para todos. Si ganan los héroes, 25 de oro por héroe.

### I-1 — Las Forjas Anegadas (Acto I)

**Tramo 1: La Cisterna.** Plantillas P2, P8 y P11.

- **Monstruos:**
  - fijo: Ahogado;
  - libre: 1 grupo de rasgo Agua o Forja.
- **Preparación:**
  - 4 lingotes de hierro hueco (`o`) en la fundición del oeste;
  - el grupo fijo en la sala central (`g`);
  - el libre en `l`.
- **Reglas especiales:**
  - Un monstruo adyacente a un lingote puede cogerlo con una acción. Si sale por el desagüe (`Z`) con él, el Hueco se lo queda.
  - Un héroe que lleve un lingote puede **hundirlo** con una acción en cualquier casilla de agua; ese lingote ya no cuenta.
  - **Agua que sube:** al final de cada turno del Hueco, una fila de suelo que toque agua se convierte en agua, empezando por el estanque central.
- **Refuerzos:** al empezar el turno del Hueco, 1 monstruo en cada `r`.
- **Victoria:**
  - el tramo termina cuando no queda ningún lingote en el mapa;
  - **H:** se han hundido 3 o más;
  - **HU:** en cualquier otro caso.
- **Arrastre:** Brannoc tiene **+3 Vida por cada lingote** que se quedó el Hueco.

```mapa I1-T1 La Cisterna
######################
#EE..#...~~~~~~...#..#
#EE..D...~~==~~...D.Z#
#....#...~~==~~...#.Z#
##D###.,.~~~~~~.2.####
#....#............#..#
#.o..#..P.....P...D..#
#.o.3D............#4.#
#.o..#..P..g..P...#..#
#.o..#............#l.#
#..2.#,..~~~~~....#..#
###D##...~~=~~....##D#
#*.....r.~~~~~.....r.#
######################
```

**Tramo 2: La Gran Forja.** Existe (`forges.ts`). Plantillas P10 y P9.

- **Monstruos:** Brannoc como heraldo, Carcelero de Cadenas y 1 grupo libre de rasgo Forja.
- **Reglas especiales:**
  - Los dos sellos de forja siguen abriendo la reja.
  - **Cadenas:** al final de cada turno del Hueco, si Brannoc no tiene ningún héroe adyacente, forja una cadena y el reloj avanza 1.
- **Victoria:**
  - **H:** derrotar a Brannoc.
  - **HU:** el reloj llega a 8. Con 5, el simulador perdía 3 de cada 4 partidas.
- **Recompensa:** 1 XP para todos.
  - Si ganan los héroes: la reliquia *Martillo de la Última Llama*.
  - Si gana el Hueco: la reliquia *Cadena del Yunque*, que lleva un heraldo.

### I-2 — El Santuario Hueco (Acto I)

**Tramo 1: La Nave de los Penitentes.** Plantillas P3, P4 y P1.

- **Monstruos:**
  - fijo: Cultista Ceniciento;
  - libre: 1 grupo de rasgo Vacío.
- **Preparación:**
  - 6 encapuchados (`o`) boca abajo: 4 peregrinos y 2 acólitos;
  - el grupo fijo en el ábside rúnico (`g`);
  - los libres en `l`.
- **Reglas especiales:**
  - **Desenmascarar:** un héroe adyacente hace una prueba de Voluntad como acción.
    - Si es un peregrino, el héroe lo **escolta**: le sigue a una casilla adyacente.
    - Si es un acólito, se convierte en un Cultista común que actúa en este turno del Hueco.
  - **Raptar:** un monstruo puede desenmascarar sin prueba. Si raptó a un peregrino y lo lleva a las runas del ábside (`R`), el peregrino queda **sacrificado**.
  - Un peregrino escoltado sale por `Z`.
- **Victoria:** el tramo termina cuando no quedan fichas.
  - **H:** han salvado 3 o más peregrinos.
  - **HU:** en cualquier otro caso.
- **Arrastre:**
  - Por cada peregrino sacrificado, Seradyn empieza con 1 Cultista más.
  - Por cada peregrino salvado, un héroe empieza Bendecido.

```mapa I2-T1 La Nave de los Penitentes
######################
#ZEE#..P....P....#RRR#
#.EE#............#RgR#
#...D..o..o...o..D.RR#
#.2.#............#..3#
#####.P..P..P..P.#####
#...#............#...#
#.3.D..o..o..o...D.4.#
#...#.P..g...P...#...#
##D##............##D##
#*l.........2.......l#
######################
```

**Tramo 2: El Ábside.** Existe (`sanctum.ts`). Plantillas P10 y P5.

- **Monstruos:** Seradyn como heraldo y Cultistas.
- **Reglas especiales:**
  - **Rito:** al empezar cada turno del Hueco, si hay un Cultista sobre un círculo rúnico, el reloj avanza 1.
- **Victoria:**
  - **H:** derrotar a Seradyn.
  - **HU:** el reloj llega a 6.
- **Recompensa:** 1 XP para todos.
  - Si ganan los héroes: la reliquia *Lámpara del Coro*.
  - Si gana el Hueco: *Velo de Seradyn*.

### I-3 — El Bosque de Ceniza Fría (Acto I, nueva)

**Tramo 1: El Camino del Carro.** Plantillas P4, P1 y P11.

- **Monstruos:**
  - fijo: Sabueso de Ceniza;
  - libre: 2 grupos de rasgo Bosque o Ceniza.
- **Preparación:** el Carro (`n`) al oeste del camino y los grupos en `g` y `l`.
- **Reglas especiales:**
  - **Avance del Carro:** al final de la ronda, avanza 1 casilla por el camino si no hay ningún monstruo adyacente.
  - **Ataques al Carro:** los monstruos lo pueden atacar. Tira defensa Acero.
- **Refuerzos:** al empezar el turno del Hueco, 1 monstruo en `r`.
- **Victoria:**
  - **H:** el Carro llega a la salida (`Z`).
  - **HU:** el Carro queda destruido.
- **Arrastre:** si el Carro llega, los héroes empiezan el tramo 2 con 2 *Odres de aceite* (botín: el siguiente ataque contra una raíz hace +2♥). Si no llega, cada héroe empieza con 1 de fatiga.

```mapa I3-T1 El Camino del Carro
######################
#..,,..P.....,,..P.,.#
#..2.....l......,..4.#
#.P...,,.....P.......#
#EE.....,.......l....#
#nE=================Z#
#EE..................#
#...P..,,....g...P...#
#.,......3.....,,....#
#..*..P........P..*.r#
######################
```

**Tramo 2: El Árbol Hueco.** Plantillas P9, P10 y P8.

- **Monstruos:** Morvane como heraldo (grande 1×2 en este tramo), Cuervo de Brasa y 1 grupo libre de rasgo Bosque.
- **Preparación:** 3 raíces (`o`) con 6 Vida, más 2 por héroe.
- **Reglas especiales:**
  - Las raíces se atacan sin tirar defensa.
  - *Savia* de Morvane cura una raíz.
  - **Maleza:** al final de cada turno del Hueco, una casilla de suelo adyacente a una raíz pasa a ser maleza (`,`).
- **Victoria:**
  - **H:** destruir las 3 raíces. Morvane huye y vuelve en el Acto II.
  - **HU:** pasan 8 rondas.
- **Recompensa:** 1 XP para todos.
  - Si ganan los héroes: 50 de oro por héroe.
  - Si gana el Hueco: 1 XP más para el Hueco.

```mapa I3-T2 El Árbol Hueco
####################
#..,,....RR....,,..#
#.o....,.RR.,....o.#
#.....P..hh..P.....#
#..,....TTTT....,..#
#.......TTTT.......#
#.l..2..TTTT..3..l.#
#.......,..,.......#
#...P....o.....P...#
#..,,..........,,..#
#....4.......*.....#
#.......EEEE.......#
####################
```

**Cómo está hecho (diciembre de 2026).** Jugable desde el libro (`cart_road` y `hollow_tree` en `content/forest.ts`). Se hizo así:

- **Tramos:** al acabar el tramo 1, gane quien gane, la misma partida pasa al tramo 2 en el mapa del Árbol. Los héroes caídos se levantan con 1 de Vida y el arrastre se aplica solo. El libro anota la misión entera como I-3.
- **El Carro:** figura de misión de 1×2 con 12 de Vida y defensa Acero, sin estados. Los monstruos lo atacan cuando no tienen un héroe mejor a mano.
- **Héroe en el camino:** si un héroe ocupa la casilla siguiente, se aparta a una casilla libre fuera del camino y el Carro avanza. Si es un monstruo, el Carro espera. La ficha no lo decía; sin esta regla un héroe parado podía bloquear la misión.
- **Límite del tramo 1:** el tramo 1 tiene un límite de **24 rondas**, que gana el Hueco. La ficha no lo tenía: con refuerzos en cada turno, un sabueso pegado al Carro lo podía retener para siempre. Hacen falta 18 rondas sin parar.
- **Odres de aceite:** pasivos. El siguiente golpe del portador contra una raíz hace +2♥ y gasta el odre.
- **Figuras suplentes:** hasta que tengan modelo propio, cada figura nueva usa uno que ya existe (AGENTS.md). Los modelos reales siguen el flujo de arte por puertas.

  | Figura | Suplente |
  |---|---|
  | Sabueso | arquero esqueleto |
  | Cuervo | cultista |
  | Morvane | Seradyn |
  | Raíz | pilar roto |
  | Carro | sarcófago |
  | Maleza | escombros |
  | Tronco | un pilar roto grande sobre todo el bloque |

- **Simulación con bots** (12 partidas): los héroes ganan el tramo 1 en 11 de 12 y la misión entera en 6 de 12.

### INT-A — La Bóveda del Relicario (Interludio, héroes ≥2)

**Tramo único.** Plantillas P2, P7 y P11.

- **Monstruos:** Ilvar como heraldo y 2 grupos libres de rasgo Cripta o Vacío.
- **Preparación:**
  - el Ascua (`o`) en el centro de la bóveda;
  - Ilvar en `h`;
  - los héroes en el vestíbulo.
- **Reglas especiales:**
  - El Ascua la pueden coger Ilvar o cualquier héroe. Quien la lleva sufre 1 de fatiga al empezar su turno.
  - **Palancas:** las palancas de muro (`L`) abren y cierran las puertas de la fila de abajo, que empiezan cerradas. Ilvar las ignora.
  - **Ficha única:** la ficha `*` es un *Sello de paso* que permite salir por `Z` sin gastar movimiento.
- **Victoria:**
  - **H:** un héroe sale por cualquier `Z` con el Ascua.
  - **HU:** Ilvar sale con ella.
- **Arrastre a los Finales:** quien tenga el Ascua empieza el Final con ventaja (FIN-A §T2).
- **Recompensa:** la reliquia *Ascua Primera* para el ganador. Tiene una cara para cada bando.

```mapa INT-A La Bóveda del Relicario
######################
#...#.....RR.....#...#
#.2.D....RoRR....D.3.#
#...#.....RR.....#...#
##L##............##L##
#...#..P......P..#...#
#.h.D..............D.#
#...#..P..EE..P..#...#
#.4.#.....EE.....#.*.#
###D###..g..g..###D###
#.....D..........D...#
#.,,..#..r....r..#..Z#
#Z....#....2.....#..Z#
######################
```

**Cómo está hecho (diciembre de 2026).** Jugable desde el libro (`relic_vault` en `content/vault.ts`). Se hizo así:

- **El Ascua:** se coge al terminar un movimiento junto a ella, o con una acción si ya se está al lado. Lo mismo vale para Ilvar. Mientras se lleva cuenta como un objeto del inventario, y el portador brilla en ámbar en el tablero.
- **Caída del portador:** si cae inconsciente, el Ascua queda en su casilla. Si cae Ilvar, se pierde en las sombras (huye, no muere), suelta el Ascua y la misión sigue.
- **Fatiga:** el portador héroe sufre 1 de fatiga al empezar su turno. Ilvar no la sufre, porque los monstruos no tienen fatiga.
- **Palancas:** cada palanca abre y cierra las dos puertas de abajo de su lado. La del oeste mueve (3,9) y (6,10); la del este, (18,9) y (17,10). Esas cuatro puertas son rejas que no se abren a mano. Una reja no se cierra sobre una figura. Ilvar atraviesa puertas y rejas cerradas.
- **Salida:** con el Ascua, entrar en una `Z` cuesta 1 punto de movimiento más y se sale al llegar. El *Sello de paso* (el cofre del cuarto este) quita ese punto. Si sale un héroe, ganan los héroes; si sale Ilvar, gana el Hueco.
- **Mapa:**
  - La fila 6 de la ficha tenía la puerta este dos casillas desviada; está corregida.
  - Las fichas de búsqueda `2` `3` `4` son cofres que están siempre, sea cual sea el número de héroes.
  - La ficha no da regla de refuerzos, así que los puntos `r` no se usan.
- **Monstruos:** los dos grupos libres son Guardias Huecos y Arqueros de Tumba (rasgo Cripta).
- **Figuras suplentes:** Ilvar usa el modelo de Varkhul y el Ascua un brasero, hasta que tengan los suyos.
- **Simulación con bots** (12 partidas): los héroes ganan 6. Duran de 2 a 6 rondas.

### INT-B — La Brecha de Brasal (Interludio, Hueco ≥2)

**Tramo único.** Plantillas P6, P1 y P5.

- **Monstruos:** Ilvar como heraldo y 3 grupos libres, uno por fisura.
- **Preparación:**
  - 3 fisuras (`R` con `r`) al norte;
  - la puerta de la ciudad (`Z`) al sur;
  - los héroes en la plaza.
- **Reglas especiales:**
  - **Cerrar una fisura:** acción con prueba de Fuerza, Saber o Instinto. Al preparar el tramo se asigna en secreto un atributo distinto a cada fisura, y solo vale ese.
  - Cada fallo revela qué atributo **no** es.
  - Una fisura cerrada ya no trae refuerzos.
- **Refuerzos:** al empezar el turno del Hueco, 1 monstruo en cada fisura abierta.
- **Victoria:**
  - **H:** cerrar las 3 fisuras.
  - **HU:** 5 monstruos salen por la puerta de la ciudad, o pasan 10 rondas.
- **Recompensa:** la reliquia *Ascua Primera* para el ganador.

```mapa INT-B La Brecha de Brasal
######################
#..Rr.....RRr.....Rr.#
#..RR......R......RR.#
#.,...P........P...,.#
#....................#
###D####.EEEE.####D###
#..2#............#.3.#
#...D....P....P...D..#
#####..............###
#.4......l....l.....*#
#..,,..P.......P..,,.#
#........ZZZZ........#
######################
```

**Cómo está hecho (diciembre de 2026).** Jugable desde el libro (`brasal_breach` en `content/breach.ts`). Se hizo así:

- **Fisuras:** están en las casillas `r` de la ficha.
  - Al preparar la partida, cada una recibe en secreto un atributo distinto (Fuerza, Saber o Instinto).
  - Para cerrarla, un héroe a su lado elige atributo (1 acción). Si no es el bueno, queda descartado y la crónica lo dice; si lo es, hace la prueba y, si la pasa, la fisura se cierra.
  - En partidas en línea el atributo no llega a los jugadores.
- **Refuerzos:** al empezar el turno del Hueco, cada fisura abierta saca 1 monstruo de su grupo, sobre la propia fisura. Si hay una figura encima, no sale nadie. Ningún grupo pasa de su tamaño (§15), pero los que caen o escapan dejan hueco.
- **Monstruos:**
  - Grupos: oeste, Guardias Huecos; centro, Arqueros de Tumba; este, Sabuesos de Ceniza.
  - Cada grupo empieza con una sola figura y el resto va saliendo por su fisura. Con los grupos completos desde el principio los héroes caían casi siempre.
  - Las dos `l` junto a la puerta no se usan, porque la ficha pide un grupo por fisura.
- **La puerta de la ciudad:**
  - Un monstruo que no tiene a quién atacar avanza un movimiento hacia las casillas `Z`; con dos movimientos salían cinco en dos rondas.
  - Al terminar su movimiento en una `Z` sale del tablero. Con el quinto, gana el Hueco.
  - Ilvar no sale nunca: es el heraldo y pelea.
- **Ilvar:** si cae, se pierde en las sombras y la misión sigue.
- **Mapa:**
  - El cuarto este de la ficha estaba desplazado una columna; ahora es simétrico al oeste.
  - Las fichas de búsqueda son cofres que están siempre.
- **Figuras suplentes:** cada fisura es una runa encendida mientras está abierta; Ilvar sigue con el modelo de Varkhul.
- **Simulación con bots** (24 partidas, los héroes van juntos de fisura en fisura): los héroes ganan 12. De las derrotas, 12 son porque caen todos; en un tercio de las partidas escapa algún monstruo.

### II-1a — Las Minas del Lingote (Acto II, si los héroes ganaron I-1)

**Tramo 1: Las Galerías.** Plantillas P7, P8 y P11.

- **Monstruos:** Escoria Viva y 1 grupo libre de rasgo Forja.
- **PNJ:** Tavia, en `n`.
- **Reglas especiales:**
  - **Ficha única:** la ficha `*` es el *Plano de vetas*.
  - **Derrumbe:** al final de cada turno del Hueco, se pone un escombro en una casilla de galería sin figuras, elegida por la IA. El reloj avanza 1.
- **Victoria:**
  - **H:** un héroe sale por `Z` con el Plano.
  - **HU:** el reloj llega a 10.
- **Arrastre:** si ganan los héroes, el tramo 2 empieza con las cargas ya junto a ellos. Si gana el Hueco, las cargas están en la sala del fondo.

```mapa II1a-T1 Las Galerías
######################
#EE..#.....=====...2.#
#EE..#.###.#####.###.#
#.n..=.#*#.....#.#4#.#
###.##.#.#####.#.#.#.#
#.......#...g#.....#.#
#.##.##.#.#..###.###.#
#.#3..#...#..*...#...#
#.#####.#######.##.#.#
#...l...#.....#....#.#
#.###.###.###.###.##.#
#..*.......2....#...Z#
######################
```

**Tramo 2: La Veta Madre.** Plantillas P2 y P5.

- **Monstruos:** Ahogado y Escoria Viva. Sin heraldo.
- **Reglas especiales:**
  - Hay 3 cargas de pólvora (`o`) que hay que colocar en las 3 runas (`R`). Colocar una carga es una acción, estando sobre la runa.
  - Cuando las 3 están colocadas, empieza una **cuenta de 3 rondas**.
- **Victoria:**
  - **H:** al acabar la cuenta, todos los héroes han salido por `Z` o están fuera de la caverna (al norte de la puerta).
  - **HU:** un héroe sigue dentro, o pasan 12 rondas sin colocar las cargas.
- **Recompensa:** 1 XP para todos.
  - Si ganan los héroes: 50 de oro por héroe y el objeto *Pico de Tavia*.
  - Si gana el Hueco: 1 XP más para el Hueco.

```mapa II1a-T2 La Veta Madre
####################
#Z..o.o.o..#.......#
#EE........D...P...#
#EE....,,..#..R....#
###D########.......#
#......P.....,,.r..#
#..R...........4...#
#......,,...P......#
#.2...g......R..g..#
#..........,,......#
#....P.........3...#
#.r.......*.....r..#
####################
```

**Cómo está hecho (diciembre de 2026).** Jugable desde el libro (`ingot_galleries` y `mother_vein` en `content/mines.ts`). Se hizo así:

- **El Plano de vetas:**
  - Al empezar se esconde al azar en uno de los tres cofres de capataz (`*`). Las fichas de búsqueda son cofres que están siempre.
  - Quien abre el cofre bueno se lleva el Plano. Si cae, lo conserva y los demás lo levantan.
- **Tavia:**
  - Antes de cada turno del Hueco camina hasta el héroe en pie más cercano.
  - Después lee el cofre de capataz más cercano a 3 casillas o menos y dice si guarda el Plano o no.
  - Se queda en las galerías: no baja al tramo 2.
- **Derrumbe:** el escombro cae en la casilla libre del camino del héroe que más lo alarga, hacia los cofres o, si ya lleva el Plano, hacia la salida. Nunca cierra el paso.
- **Grupo libre del tramo 1:** tres Carceleros de Cadenas.
- **Las cargas:**
  - Cogerla cuesta 1 acción, desde una casilla de al lado. Colocarla cuesta 1 acción, estando sobre la runa.
  - Con la tercera colocada, el reloj de 12 rondas deja de contar.
  - La ronda en que se enciende no cuenta: siguen tres rondas enteras y estalla al final de la tercera.
  - «Fuera de la caverna» es el rellano, al norte de la puerta, con la salida `Z` incluida. Un héroe caído dentro cuenta como dentro.
- **Monstruos del tramo 2:**
  - Dos Ahogados y una Escoria Viva. Con dos Escorias los héroes ganaban 5 de 16; con una, 18 de 32.
  - No salen refuerzos cada turno: las `r` son los puntos donde aparecen los monstruos que invoca el Hueco.
- **El Ahogado:**
  - *Arrastrar* alcanza 2 casillas. La ficha dice cuerpo a cuerpo, pero acercar 1 a quien ya está al lado no hace nada.
  - El agua no le cuesta más (`swims`): a los héroes, 2 por casilla.
- **Figuras suplentes:**
  - El Ahogado usa el modelo del Arquero de Tumba (el del Guardia Hueco lo lleva el Carcelero, con quien coincide en el Scriptorium) y Tavia el de Seradyn.
  - Las cargas son barriles de pólvora y cada runa vacía brilla como una fisura abierta.
- **Simulación con bots** (32 partidas de la misión entera, fuerza del Acto II): los héroes ganan 18.
  - El tramo 1 suele ganarlo el grupo.
  - En el tramo 2 los bots ponen la carga más honda primero y la de la galería alta al final, a tres casillas de la puerta del rellano.
  - Encienden la última mecha con todos cerca, o cuando al reloj le quedan dos rondas.
- **Falta:** el objeto *Pico de Tavia* de la recompensa; por ahora los héroes cobran solo el oro.

### II-1b — La Fundición Desatada (Acto II, si el Hueco ganó I-1)

**Tramo 1: El Canal de Colada.** Plantillas P8 y P6.

- **Monstruos:** Escoria Viva, Carcelero de Cadenas y 1 grupo libre.
- **Reglas especiales:**
  - **Avance de la lava:** al final de cada turno del Hueco, la lava (`%`) avanza 1 columna hacia el este, por las casillas de suelo de su fila y de las adyacentes.
  - **Compuertas:** cada palanca (`L`) es una compuerta. Accionarla, con prueba de Fuerza, detiene la lava de su lado.
- **Victoria:**
  - **H:** las 3 compuertas accionadas, o todos los héroes en `Z`.
  - **HU:** pasan 8 rondas.
- **Arrastre:** por cada compuerta sin accionar, el tramo 2 empieza con 1 casilla de lava más alrededor del crisol.

```mapa II1b-T1 El Canal de Colada
######################
#EE.....#L####L####..#
#EE..2..#..........D.#
#.......D..g..3....#.#
#%%%%%%%%%%==%%%%%%%.#
#%%%%%%%%%%==%%%%%%%.#
#.......D..........#.#
#.4..l..#..,,...*..D.#
#.......#L####.....#Z#
######################
```

**Tramo 2: El Crisol.** Plantillas P10 y P9.

- **Monstruos:** Brannoc (Acto II) como heraldo y Escoria Viva.
- **Reglas especiales:**
  - El **Crisol** (`o`, 2×2) tiene 10 Vida, más 3 por héroe.
  - **Colada:** cada vez que Brannoc está adyacente al Crisol al empezar su activación, el Crisol vierte. Las casillas en línea recta desde el Crisol hasta el muro pasan a ser lava hasta el final de la ronda siguiente.
- **Victoria:**
  - **H:** destruir el Crisol o derrotar a Brannoc.
  - **HU:** pasan 10 rondas.
- **Recompensa:** 1 XP para todos.
  - Si ganan los héroes: la reliquia *Yunque de Bolsillo*.
  - Si gana el Hueco: la reliquia *Corazón de Escoria*.

```mapa II1b-T2 El Crisol
####################
#.......r..r.......#
#..%%%%%%=%%%%%%%..#
#..%............%..#
#..%..P......P..%..#
#..=.....oo.....=..#
#..%.....oo..h..%..#
#..%..P......P..%..#
#..%............%..#
#..%%%%%%=%%%%%%%..#
#.2......EE......3.#
#..4.....EE.....*..#
####################
```

**Cómo está hecho (diciembre de 2026).** Jugable desde el libro (`casting_channel` y `foundry_crucible` en `content/foundry.ts`). Se hizo así:

- **La lava del tramo 1:**
  - Al final de cada turno del Hueco, el frente avanza una columna desde el oeste por las filas 3 a 6 (las de la colada y las dos de al lado) y convierte en lava el suelo que encuentra.
  - Cada compuerta guarda unas filas: la palanca norte del oeste, la fila 3; la sur, la fila 6; la del este, las filas 4 y 5. Una compuerta cerrada para el frente en su columna, solo en sus filas.
  - Accionarla cuesta 1 acción y una prueba de Fuerza; si falla, puede repetirse.
- **Salida:** «todos los héroes en `Z`» necesita una casilla por héroe, así que la salida son las cuatro últimas casillas del pasillo este, no una.
- **Mapa del tramo 1:**
  - Las puertas junto a la lava no tenían muro a ese lado; aquí son pasos abiertos.
  - Se cerró con muro la casilla (19,1).
  - El grupo libre es un Bruto de Cripta, y las fichas de búsqueda son cofres que están siempre.
- **Arrastre:** cada compuerta sin cerrar deja una casilla de lava permanente pegada al Crisol en el tramo 2.
- **El Crisol:**
  - Es una figura fija de 2×2: no se mueve, no ataca y no le afectan empujones ni tirones.
  - La ficha no le da defensa; aquí tira dos dados de obsidiana, porque con uno caía en dos rondas.
  - Brannoc lo cuida: mientras el Crisol sigue en pie, solo se mueve a casillas pegadas a él que no sean lava, y si se aleja vuelve.
  - Al verter, cada línea recta desde el Crisol hasta el muro pasa a ser lava hasta el final de la ronda siguiente. Se exceptúa la línea en la que está el propio Brannoc. El héroe que queda en la colada se quema como si pisara la lava.
  - Las dos `r` del norte traen Escoria Viva, una por turno del Hueco, hasta completar su grupo.
- **Monstruos nuevos:**
  - La Escoria Viva es grande y deja un rastro: las casillas que abandona queman al héroe que entra en ellas hasta que vuelve a activarse.
  - El Carcelero de Cadenas atrae al blanco dos casillas hacia él, pero solo con un ✦ de sobra.
- **Corrección compartida:** el Presagio que repone un grupo corto ya no cuenta las figuras sin grupo (el Crisol o la raíz del Bosque). Antes sacaba Crisoles nuevos en los puntos de refuerzo.
- **Figuras suplentes:**
  - Escoria Viva con el modelo del Bruto de Cripta.
  - Carcelero con el del Guardia Hueco.
  - El Crisol es un brasero grande.
  - La lava nueva o vertida se pinta como costra oscura con grietas encendidas.
- **Simulación con bots** (16 partidas, fuerza del Acto II, como las juega el libro): los héroes ganan 12.
  - El tramo 1 suele ganarlo el Hueco, porque los héroes no llegan a cerrar las tres compuertas a tiempo.
  - El tramo 2 suele ganarlo el grupo, rompiendo el Crisol o derribando a Brannoc.

### II-2a — El Scriptorium Sumergido (Acto II, si los héroes ganaron I-2)

**Tramo 1: Los Archivos.** Plantillas P7, P8 y P3.

- **Monstruos:** Ahogado y 1 grupo libre de rasgo Agua o Vacío.
- **Reglas especiales:**
  - **Libros:** las 3 fichas `*` son los *Tomos del Eco*.
  - **Esclusas:** al accionar cualquier palanca (`L`), el ala inundada se vacía (su agua `~` pasa a ser suelo) o se vuelve a inundar.
  - Dos de los tomos están en esa ala.
  - Buscar en agua cuesta 1 de fatiga.
  - **Reflujo:** al final de cada turno del Hueco, si el ala está vacía, se vuelve a inundar con una tirada: 1 Carmesí sin ♥.
- **Victoria:**
  - **H:** encontrar los 3 tomos.
  - **HU:** pasan 9 rondas.
- **Arrastre:** cada tomo encontrado revela 1 espejo falso en el tramo 2.

```mapa II2a-T1 Los Archivos
######################
#EE.#~~~~~~#......#..#
#EE.D~~*~~~D..2...D.*#
#...#~~~~~~#......#..#
#.#.#~#~~#~#.#..#.#..#
#...L~~~~~~L......L..#
#.#.#~#~~#~#.#..#.#..#
#.3.#~~~~~~#..g...#.4#
#...D~~~~~~D......D..#
#.l.#~~*~~~#......#..#
######################
```

**Tramo 2: La Cámara del Eco.** Plantillas P3 y P9.

- **Monstruos:** Seradyn (Acto II, como *Eco*) como heraldo y Cultistas.
- **Reglas especiales:**
  - Hay 3 espejos (`o`) con 5 Vida. Solo uno guarda a la Seradyn verdadera.
  - Mientras su espejo exista, Seradyn **no recibe daño**.
  - Los espejos falsos revelados por el tramo 1 ya están rotos.
- **Victoria:**
  - **H:** derrotar a Seradyn.
  - **HU:** pasan 10 rondas.
- **Recompensa:** 1 XP para todos.
  - Si ganan los héroes: la reliquia *Espejo Velado*.
  - Si gana el Hueco: *Velo de Seradyn*, si no lo tenía ya.

```mapa II2a-T2 La Cámara del Eco
####################
#...,....o.....,...#
#..P.....RR.....P..#
#.......RRRR.......#
#.o....RRhRR.....o.#
#.......RRRR.......#
#..P.....RR.....P..#
#..2............3..#
#....l........l....#
#.4......EE......*.#
#........EE........#
####################
```

**Cómo está hecho (diciembre de 2026).** Jugable desde el libro (`drowned_archives` y `echo_chamber` en `content/scriptorium.ts`). Se hizo así:

- **Los Tomos:**
  - Son tres cofres que están siempre; las fichas de búsqueda también lo son. Se cuentan al abrirlos, no se llevan encima.
  - Quien busca un tomo desde una casilla de agua sin vaciar gana 1 de fatiga.
  - El número de tomos encontrados pasa al tramo 2 gane quien gane, y cada uno rompe un espejo falso. Como solo hay dos falsos, el tercer tomo no rompe nada más.
- **Esclusas:**
  - Cualquier palanca vacía el ala o la vuelve a inundar, y todas las palancas muestran el mismo estado.
  - Con el ala vacía, el agua cuesta 1 en vez de 2.
  - Al final de cada turno del Hueco, con el ala vacía, se tira 1 carmesí: si sale en blanco (una vez de cada seis), el ala se vuelve a inundar.
- **Monstruos del tramo 1:** grupos completos para el número de héroes. El fijo son Ahogados en la sala de lectura. El libre son Carceleros de Cadenas (rasgo Vacío) en el atrio.
- **Los espejos:**
  - Son figuras fijas de 5 Vida, sin defensa, que no se mueven ni atacan.
  - Al empezar, uno al azar guarda a la Seradyn verdadera. Los jugadores no saben cuál: el servidor no lo envía.
  - Mientras ese espejo exista, los golpes atraviesan a Seradyn. Al romperlo, la crónica lo anuncia y ya se la puede herir.
- **Seradyn, el Eco:**
  - Es una figura nueva con los valores de heraldo de la ficha (10 + 4 por héroe, Acero+Ceniza) y *Lanza del eco* (marfil + carmesí, hasta 5).
  - Conserva el *Colapso del Vacío* anunciado y llama Cultistas al protegerse.
- **Figuras suplentes:**
  - El Eco usa el modelo de Seradyn y los espejos son sellos de pie.
  - El Ahogado pasa a usar el modelo del Arquero de Tumba, porque el del Guardia Hueco ya lo lleva el Carcelero, que sale con él.
- **Simulación con bots** (32 partidas de la misión entera, fuerza del Acto II):
  - El tramo 1 lo ganan los héroes 20 veces y el Hueco 12.
  - El tramo 2 lo ganan siempre: los espejos caen en una o dos rondas y Seradyn poco después.
  - Probé con más Vida para el Eco y con seis Cultistas, y solo bajaba a 15 de 16. Queda pendiente de decidir si se endurece y cómo.

### II-2b — La Procesión de los Huecos (Acto II, si el Hueco ganó I-2)

**Tramo 1: La Calzada.** Plantillas P1, P9 y P11.

- **Monstruos:** Cultista Ceniciento, Guardia Hueco y 1 grupo libre.
- **Reglas especiales:**
  - El **Palanquín** (`o`) avanza 2 casillas por el camino al final de cada turno del Hueco, si tiene al menos un monstruo adyacente.
  - Tiene 8 Vida, más 3 por héroe, y se ataca sin tirar defensa.
- **Victoria:**
  - **H:** destruir el Palanquín.
  - **HU:** el Palanquín sale por `Z`.
- **Arrastre:** si sale, Seradyn empieza el tramo 2 con Escudado 4.

```mapa II2b-T1 La Calzada
########################
#..,..P...,,....P..,...#
#.2.....l.......l....3.#
#g.....................#
#o====================Z#
#g.....................#
#...P....,,...P....,,..#
#.4..EE....*.....EE..r.#
#....EE..........EE....#
########################
```

**Tramo 2: La Fosa de los Votos.** Plantillas P4 y P10.

- **Monstruos:** Seradyn como heraldo, Carcelero de Cadenas y 1 grupo libre.
- **Reglas especiales:**
  - Hay 4 prisioneros (`n`) encadenados al borde de los fosos (`_`).
  - **Liberar a un prisionero:** acción desde una casilla adyacente, con prueba de Fuerza. Después se escolta como en I-2.
  - Los ✦ del Carcelero pueden *Atraer* a un héroe a un foso.
- **Victoria:**
  - **H:** sacar 2 prisioneros por `Z`.
  - **HU:** mueren 2 prisioneros, o pasan 10 rondas.
- **Recompensa:** 1 XP para todos.
  - Si ganan los héroes: 50 de oro por héroe.
  - Si gana el Hueco: 1 XP más para el Hueco.

```mapa II2b-T2 La Fosa de los Votos
####################
#EE......,......._.#
#EE..__.....__..._.#
#....n_..P..n_.....#
#...........__.....#
#..2...h........3..#
#.__.......P....__.#
#.n_..l.........n_.#
#...........l......#
#.4.....__.......*.#
#Z......__.........#
####################
```

**Cómo está hecho (diciembre de 2026).** Jugable desde el libro (`procession_causeway` y `vow_pits` en `content/procession.ts`). Se hizo así:

- **El Palanquín:**
  - Es una figura fija con 8 + 3 por héroe de Vida y sin dados de defensa.
  - Al final de cada turno del Hueco avanza 2 casillas por el camino `=` hacia la salida si tiene un monstruo al lado. Un héroe que le cierra el paso se aparta, como con el Carro de I-3.
  - Los Guardias Huecos son sus porteadores: solo atacan desde su lado y, si no tienen a quién, se quedan junto a él.
  - Si sale por `Z`, gana el Hueco y Seradyn empieza el tramo 2 Escudada 4.
- **Los prisioneros:**
  - Usan la ficha de PNJ: 4 de Vida, velocidad 3 y sin defensa.
  - Se liberan rompiendo sus cadenas desde una casilla adyacente, con prueba de Fuerza, que gasta una acción.
  - Desde entonces siguen al héroe que los liberó, como los peregrinos de I-2: tras cada movimiento suyo se ponen a su lado y, si a su lado queda una salida libre, salen por ella. Antes del turno del Hueco salen solos si tienen la salida a su alcance.
  - Encadenados, el Hueco no los ataca, porque son su ofrenda. En cuanto se liberan, sí.
  - Sacar dos gana. Si mueren dos o pasan 10 rondas, gana el Hueco. Derribar a Seradyn no gana: huye.
- **Seradyn, la Voz del Vacío:** figura nueva con la ficha de heraldo (10 + 4 por héroe, Acero+Ceniza), *Lanza del eco* y *Colapso del Vacío*. No invoca, porque su ficha no lo dice.
- **Monstruos:** tres figuras por grupo en la Calzada y dos en la Fosa, porque en las dos salas despierta todo a la vez. El grupo libre son Arqueros de Tumba (Cripta) en la Calzada y Cultistas (Vacío) en la Fosa.
- **Las figuras fijas** (el Palanquín, los espejos, el Crisol) ya no se mueven aunque un Presagio les dé velocidad.
- **Figuras suplentes:** Seradyn usa su modelo, los prisioneros el de Maelis y el Palanquín es un sarcófago. El tablero aún no dibujaba fosos: ahora son un hueco oscuro, y la figura que cae en uno se hunde un poco.
- **Simulación con bots** (32 partidas de la misión entera, fuerza del Acto II):
  - Los héroes ganan la misión 20 veces (62 %).
  - El tramo 1 lo ganan 31 veces. Con 20 de Vida sin defensa y 21 casillas hasta la puerta, el Hueco solo gana la Calzada si derriba a todo el grupo.
- **Lo que aprendió el bot:**
  - Ataca primero al Palanquín.
  - Libera a un prisionero cada vez: el héroe más cercano y solo si no hay monstruos a 3 casillas, salvo en las 4 últimas rondas.
  - Quien lleva a un prisionero se acerca a la salida.
  - Ya no acaba sus movimientos en un foso y, si cae en uno, sale primero.

### II-3a — La Torre del Vigía (Acto II, si los héroes ganaron I-3)

**Tramo 1: La Escalera Exterior.** Plantillas P1 y P8.

- **Monstruos:** Cuervo de Brasa y Sabueso de Ceniza.
- **Reglas especiales:**
  - **Viento:** al empezar cada ronda, cada héroe junto a un foso (`_`) hace una prueba de Instinto. Si falla, cae al foso.
  - Los Cuervos ignoran los fosos.
- **Victoria:**
  - **H:** todos los héroes en pie llegan a `Z`, arriba.
  - **HU:** pasan 9 rondas.
- **Arrastre:** si el Hueco gana, en el tramo 2 cada héroe pierde su primer turno.

```mapa II3a-T1 La Escalera Exterior
################
#____ZZZZ______#
#_.....,,.....,#
#_..P......P.._#
#_.2.......l.._#
#__....__....._#
#_..,.....,..._#
#_......3....__#
#__..P.....P.._#
#_....l.......4#
#_.....__....._#
#_..*......,.._#
#__...EEEE...__#
#_....EEEE...._#
################
```

**Tramo 2: La Linterna.** Plantillas P5 y P9.

- **Monstruos:** Cuervo de Brasa y 2 grupos libres de rasgo Bosque o Ceniza.
- **PNJ:** Ennis (`n`) junto a la gran linterna.
- **Reglas especiales:**
  - Hay 3 odres de aceite (`o`). Llevar uno a Ennis es una acción adyacente y alarga la luz: el reloj retrocede 1.
- **Refuerzos:** al empezar el turno del Hueco, 1 monstruo en cada `r`.
- **Victoria:**
  - **H:** sobrevivir hasta que el reloj, que empieza en 8 y baja 1 por ronda, llegue a 0.
  - **HU:** Ennis cae.
- **Recompensa:** 1 XP para todos.
  - Si ganan los héroes: la reliquia *Ojo de la Vigía*.
  - Si gana el Hueco: *Pluma de Ceniza*.

```mapa II3a-T2 La Linterna
##################
#r......o.......r#
#..P..........P..#
#.......RR.......#
#.o....RnRR....o.#
#.......RR.......#
#..2..........3..#
#....P......P....#
#.4.....EE.....*.#
#.......EE.......#
#r..............r#
##################
```

**Cómo está hecho (diciembre de 2026).** Jugable desde el libro (`outer_stair` y `great_lantern` en `content/watchtower.ts`). Se hizo así:

- **La Escalera Exterior:**
  - **Viento:** al empezar cada ronda, desde la 2, cada héroe en pie con un foso al lado (también en diagonal) hace una prueba de Instinto. Si falla, cae al foso: 2 de daño, y salir cuesta una acción.
  - Gana el tramo quien tenga a todos los héroes en pie sobre `Z`. Si pasan 9 rondas o cae todo el grupo, gana el Hueco.
  - La escalera se divide en dos áreas: los Cuervos del rellano alto despiertan cuando un héroe sube hasta allí. Con una sola área despertaba todo a la vez y el grupo caía entero en la segunda ronda.
  - **Arrastre:** si gana el Hueco, al llegar a la Linterna los héroes pierden su primer turno y el Hueco juega en seguida.
- **La Linterna:**
  - **Ennis la Vigía:** usa la ficha de PNJ (10 de Vida, velocidad 0, Acero). Si cae, gana el Hueco.
  - **El reloj** cuenta hacia el alba: llegar a 8 da la victoria a los héroes. El Hueco nunca juega *La hora de la ceniza* sobre él.
  - **Odres de aceite:** recoger uno es una acción. Verterlo en la gran linterna, que está junto a Ennis, es otra acción y acerca el alba una ronda. Entiendo «el reloj retrocede 1» así: el reloj baja hacia 0.
  - **Refuerzos:** al empezar cada turno del Hueco entra un monstruo en tres de los cuatro `r`; la esquina que descansa va rotando. Con uno en cada `r`, los bots solo ganaban 3 de 16. Los tipos se turnan entre Cuervos (fijos), Sabuesos de Ceniza (Bosque y Ceniza) y Guardias Huecos (Ceniza), siempre dentro del tamaño de grupo.
- **Figuras suplentes:** Ennis usa el modelo de Maelis, los odres son barriles y la gran linterna es un brasero encendido. La ambientación de las dos salas es provisional.
- **Simulación con bots** (32 partidas de la misión entera, fuerza del Acto II):
  - Los héroes ganan la misión 18 veces (56 %).
  - La Escalera la ganan 21 veces. Las 11 que la pierden ganan aun así la Linterna 6 veces.
- **Lo que aprendió el bot:**
  - En la Escalera sube; solo se para a pelear si tiene un monstruo pegado. Si la salida más cercana está ocupada, busca otra libre a su alcance.
  - En la Linterna, quien lleva aceite lo vierte. Si nadie lleva, el héroe más cercano va a por el odre más próximo y los demás defienden la sala.

### II-3b — El Puente de Raíces (Acto II, si el Hueco ganó I-3)

**Tramo 1: El Barranco.** Plantillas P8, P9 y P1.

- **Monstruos:** Morvane, en `h`, solo hace crecer raíces y no ataca en este tramo. Además, Sabueso de Ceniza y 1 grupo libre.
- **Reglas especiales:**
  - **Raíces:** al final de cada turno del Hueco brotan raíces (`o`, 4 Vida cada una) en todas las casillas libres de la siguiente fila de la garganta del puente (`=`), de este a oeste. El puente ocupa casi todo el mapa; su garganta mide 4 casillas de ancho y se cierra en 6 turnos. El resto del puente (`-`) se pisa igual, pero ahí no brotan raíces.
  - Una raíz bloquea su casilla; romper una basta para pasar.
- **Victoria:**
  - **H:** todos los héroes cruzan a `Z`.
  - **HU:** el puente queda bloqueado entero, o pasan 9 rondas.
- **Arrastre:** cada fila del puente con alguna raíz en pie da 2 de Vida a Morvane en el tramo 2.

```mapa II3b-T1 El Barranco
######################
#EE.______________P..#
#EE.----______----.h.#
#...----======----...#
#..2----======-l--3..#
#...-P--======----..Z#
#...----======----P.Z#
#..l----______---*...#
#.4.______________...#
######################
```

**Tramo 2: El Corazón de Savia.** Plantillas P10 y P9.

- **Monstruos:** Morvane (grande 2×2, inmóvil) como heraldo y Cuervo de Brasa.
- **Reglas especiales:**
  - Hay 3 corazones (`o`) con 5 Vida.
  - Morvane solo recibe daño cuando no queda ningún corazón.
  - Al empezar cada turno del Hueco, un corazón destruido vuelve con 3 Vida si hay un monstruo adyacente.
- **Victoria:**
  - **H:** derrotar a Morvane.
  - **HU:** pasan 10 rondas.
- **Recompensa:** 1 XP para todos.
  - Si ganan los héroes: la reliquia *Semilla de Fresno Blanco*.
  - Si gana el Hueco: *Hoz de Morvane*.

```mapa II3b-T2 El Corazón de Savia
####################
#..,.....o.....,...#
#.P...............P#
#......,..hh..,....#
#.o.......hh.....o.#
#......,......,....#
#..l...........l...#
#.2..P.......P...3.#
#..................#
#.4......EE......*.#
#........EE........#
####################
```

**Cómo está hecho (diciembre de 2026).** Jugable desde el libro (`root_gully` y `sap_heart` en `content/rootbridge.ts`). Se hizo así:

- **El Barranco:**
  - **Raíces:** al final de cada turno del Hueco, mientras Morvane siga en pie, brotan raíces en todas las casillas libres de la siguiente fila de la garganta (`=`), de este a oeste. Una casilla con un héroe encima no cuenta como libre. La raíz es una figura: 4 de Vida, sin defensa; no se mueve ni ataca. Si la garganta queda cerrada de lado a lado en toda su longitud, gana el Hueco. Antes el puente medía una casilla de ancho y brotaba una raíz por turno; al ensancharlo, la regla pasó de casilla a fila para que siguiera cerrándose en los mismos 6 turnos.
  - **Morvane** ni se mueve, ni ataca, ni invoca en este tramo. Si la derriban, huye y deja de crecer.
  - **Victoria:** el mapa solo tiene dos casillas `Z` y el grupo es de hasta cuatro, así que «todos cruzan a `Z`» se lee como todos los héroes en pie al otro lado del puente. Si pasan 9 rondas, gana el Hueco.
  - **Arrastre:** cada raíz en pie al acabar el tramo da 2 de Vida a Morvane en el tramo 2, gane quien gane.
- **El Corazón de Savia:**
  - Morvane es un bloque fijo de 2×2, como el Crisol, y no recibe daño mientras quede un corazón.
  - Los corazones son una figura nueva: 5 de Vida (7 con la fuerza del Acto II), sin defensa.
  - Al empezar cada turno del Hueco, un corazón caído vuelve con 3 de Vida si tiene un monstruo al lado y su casilla está libre. El monstruo móvil más cercano a cada corazón caído vuelve a su lado.
  - Derrotar a Morvane gana. Si pasan 10 rondas, gana el Hueco.
- **Aspecto:** las dos salas tienen escenario propio y Morvane, el Cultista, el Sabueso, el Cuervo, las raíces y los corazones, su figura. Detalle, medidas y demostración autónoma en `docs/art/PUENTE-DE-RAICES.md`.
- **Simulación con bots** (32 partidas de la misión entera, fuerza del Acto II): **los héroes ganan las 32. Demasiado fácil, como el tramo 2 de II-2a.**
  - El Barranco se cruza en 4 a 7 rondas de las 9, casi siempre sin dejar raíces. Solo en 2 partidas llegó Morvane al tramo 2 con +2 de Vida.
  - El Corazón cae en 3 a 6 rondas de las 10. Los Cuervos (4 de Vida) mueren en dos rondas; después nadie revive los corazones, y Morvane (26 de Vida) cae en una o dos rondas.
  - Probé dos cambios que no movieron nada (16 de 16 con los dos) y los deshice: un Cuervo de refuerzo por turno, y que la *Savia* de Morvane curase también a los corazones. Hace falta repasar el equilibrio del Acto II entero, en especial la Vida de los heraldos frente a los héroes con equipo de ese acto, en lugar de inventar cifras para esta misión.
- **Lo que aprendió el bot:**
  - En el Barranco primero limpia de monstruos su lado y después cruza en grupo, salvo que queden 3 rondas o menos. Ya al otro lado, espera, y solo pelea con lo que tenga pegado.
  - En el Corazón ataca primero a los corazones.

### FIN-A — El Último Fuego (Final, héroes ≥2)

**Tramo 1: El Descenso.** Plantillas P6 y P12.

- **Monstruos:** Ilvar como heraldo, si lo tiene el Hueco, y 3 grupos libres.
- **Reglas especiales:**
  - Los 3 sellos (`O`) abren la reja (`G`). Avivar un sello es una acción con prueba de Voluntad.
  - **Puertas que se abren al entrar:** la primera vez que se abre cada puerta, aparece un grupo libre en la sala del otro lado.
- **Victoria:**
  - **H:** todos los héroes cruzan la reja hasta `Z`.
  - **HU:** pasan 10 rondas.
- **Arrastre:** si ganan los héroes, el tramo 2 empieza con la Boca a mitad de Vida.

```mapa FIN-A-T1 El Descenso
######################
#EE.#.....O....#.....#
#EE.D..........D..O..#
#...#..P....P..#.....#
#.2.#..........#..3..#
##D####D####D###D#####
#.....#......#.......#
#..O..D..l...D...l...#
#.....#......#.......#
#####G############D###
#ZZ.....r....,....4.*#
######################
```

**Tramo 2: El Altar del Ascua.** Plantillas P2, P5 y P10.

- **Monstruos:** la Boca del Hueco como heraldo (grande 2×2) y 2 grupos libres.
- **Preparación:** si los héroes tienen el Ascua, la lleva un héroe en `E`. Si la tiene el Hueco, el Ascua (`o`) está junto a la Boca.
- **Reglas especiales:**
  - **Re-sellar:** un héroe con el Ascua sobre el altar (`R`) puede colocarla con una acción. Después, el altar tiene que estar ocupado por un héroe al final de **2 rondas seguidas**.
- **Victoria:**
  - **H:** el Ascua queda re-sellada, o derrotar a la Boca.
  - **HU:** pasan 12 rondas.
- **Recompensa:** el ganador de la campaña.

```mapa FIN-A-T2 El Altar del Ascua
####################
#r.......o........r#
#..P...........P...#
#........hh........#
#.......,hh,.......#
#..................#
#.l.....RRR.....l..#
#.......RRR........#
#.......RRR........#
#..2............3..#
#..P...........P...#
#.4......EE......*.#
#........EE........#
####################
```

**Cómo está hecho (diciembre de 2026).** Jugable desde el libro (`last_descent` y `ember_altar` en `content/finales.ts`). Se hizo así:

- **El Descenso:**
  - **Sellos:** avivar un sello es una acción con prueba de Voluntad. Si falla, la acción se gasta y el sello sigue apagado. Con los tres encendidos se abre la reja.
  - **Puertas:** «aparece un grupo libre al otro lado de cada puerta» se lee con las reglas de siempre: el grupo espera dormido en su sala y despierta cuando alguien abre la puerta. Hay 3 grupos libres: Cuervos en la sala de los sellos, Guardias en la nave y Arqueros en el osario (las dos marcas `l` del mapa más la sala de los sellos). La cripta baja y el ala del este están vacías.
  - **Ilvar** solo baja si el Hueco tiene la reliquia del Ascua Primera. Si lo derriban, huye.
  - **Victoria:** como en II-3b, solo hay dos `Z` para hasta cuatro héroes, así que gana tener a todos los héroes en pie en el paso de detrás de la reja. Si pasan 10 rondas, gana el Hueco.
  - **Arrastre:** si ganan los héroes, la Boca empieza el tramo 2 con la mitad de su Vida.
- **El Altar del Ascua:**
  - **La Boca del Hueco** es una figura nueva: 20 + 6 por héroe de Vida, Obsidiana + Ceniza, atributos 5/5/5/2, mueve 2.
    - Ataca con *Dentellada* (marfil + 2 carmesí + ámbar).
    - *Estallido* se aproxima con el *Barrido* del Bruto, que golpea a cada héroe adyacente.
    - *Vaciar*: al empezar su activación, cada héroe a 3 casillas o menos sufre 1 de fatiga, sin pasar de su aguante.
    - Es grande como las demás (§15): ocupa dos casillas, no 2×2.
  - **El Ascua:** si un héroe tiene la reliquia del Ascua Primera, entra llevando el Ascua, con la fatiga de cada turno de la Bóveda. Si no, está en el suelo junto a la Boca y se recoge como en la Bóveda.
  - **Re-sellar:** el portador coloca el Ascua al pisar el altar (`R`), sin gastar acción; es una simplificación. Si al final de 2 rondas seguidas hay un héroe en pie sobre el altar, ganan los héroes. Una ronda sin nadie pone la cuenta a cero.
  - Derrotar a la Boca también gana. Si pasan 12 rondas, gana el Hueco.
- **Figuras suplentes:** la Boca usa el Bruto de la Cripta e Ilvar usa a Varkhul (como ya hacía). La ambientación es provisional.
- **Simulación con bots** (24 partidas por caso, fuerza del Acto II):
  - Nadie con el Ascua (selector de mazmorras): los héroes ganan 14; el tramo 1, 20.
  - El Hueco tiene el Ascua (baja Ilvar, el Ascua está junto a la Boca): ganan 10; el tramo 1, 9.
  - Los héroes tienen el Ascua (la traen al altar): ganan 18; el tramo 1, 20.
  - Que quien guardó el Ascua llegue con ventaja es lo que cuenta la historia, así que no se igualó.
- **Lo que aprendió el bot:**
  - En el Descenso abre primero las puertas que llevan a un sello apagado. Con la reja abierta, todos bajan.
  - Probé que el grupo se repartiera, un héroe por sello: salió peor (5 de 16), porque los héroes solos caen. El grupo sigue yendo junto.
  - En el Altar el portador va directo al altar. Ya colocado el Ascua, el héroe más cercano lo sostiene y el resto pelea.

### FIN-B — El Trono Vacío (Final, Hueco ≥2)

**Tramo 1: La Ciudad Cenicienta.** Plantillas P4, P8 y P5.

- **Monstruos:** Sabueso de Ceniza, Guardia Hueco y 2 grupos libres.
- **Reglas especiales:**
  - Hay 5 vecinos (`n`) que llevar a `Z`.
  - **Fuego:** al final de cada turno del Hueco, una casilla de suelo junto a lava (`%`) pasa a ser lava (las casas arden).
- **Victoria:**
  - **H:** 3 vecinos salen.
  - **HU:** 3 vecinos caen, o pasan 9 rondas.
- **Arrastre:** cada vecino salvado da 1 *Odre de agua* a los héroes (botín: apaga Ardiendo y cura 2).

```mapa FIN-B-T1 La Ciudad Cenicienta
########################
#EE.#...%..#.n...#...n.#
#EE.D......D.....D.....#
#...#..n...#..%..#.....#
#####..........,......##
#...........P..........#
#..2....l.......l....3.#
####D###.%....####D#####
#.n.#......n.....#.....#
#...D....P.......D..4..#
#*..#.......%....#....Z#
########################
```

**Tramo 2: El Trono.** Plantillas P10 y P5.

- **Monstruos:** la Boca del Hueco en el trono como heraldo y Varkhul (Acto II) como segundo heraldo (`v`).
- **Reglas especiales:**
  - Mientras Varkhul viva, la Boca tiene Escudado 3, que se renueva al empezar cada ronda.
  - El trono (`K`) es un objetivo con 10 Vida que se ataca desde una casilla adyacente. Mientras esté en pie, la Boca cura 2 al empezar su activación.
- **Victoria:**
  - **H:** derrotar a la Boca.
  - **HU:** pasan 12 rondas.
- **Recompensa:** el ganador de la campaña.

```mapa FIN-B-T2 El Trono
####################
#r......KKKK......r#
#..F....hh.......F.#
#.......hh.........#
#..P............P..#
#......v...........#
#.l..............l.#
#..2....,..,....3..#
#..P............P..#
#.4......EE......*.#
#........EE........#
####################
```

**Cómo está hecho (diciembre de 2026).** Jugable desde el libro (`ashen_city` y `empty_throne` en `content/finales.ts`). Se hizo así:

- **La Ciudad Cenicienta:**
  - **Vecinos:** son los prisioneros de II-2b con otra figura (Vecino de Brasal). Sacarlos de casa es la misma acción con prueba de Fuerza; después siguen al héroe y salen solos por `Z`. Mientras siguen atrapados, el Hueco no los ataca. Salen 3: ganan los héroes. Caen 3 o pasan 9 rondas: gana el Hueco.
  - **Fuego:** al final de cada turno del Hueco, una casilla de suelo libre (sin figuras ni objetos) junto a la lava pasa a lava, elegida al azar.
  - **Grupos:** Sabuesos, Guardias, y Cultistas y Cuervos como los dos grupos libres, en las marcas `l`.
  - **Arrastre:** cada vecino salvado da un *Odre de agua* a los héroes, gane quien gane el tramo. Es un objeto nuevo: cura 2 y quita Ardiendo (como el Antídoto, también Envenenado y Debilitado).
  - La puerta (4,7) del mapa no lleva a ninguna parte: queda entre la calle y un muro. Se deja como está.
- **El Trono:**
  - La Boca empieza en el trono y Varkhul, en `v`. Solo la caída de la Boca gana; si cae Varkhul, la Boca pierde el escudo.
  - **Escudado 3** mientras Varkhul viva, renovado al empezar cada ronda.
  - **El trono:** una de las cuatro casillas `K` es una figura nueva de 10 de Vida que no se mueve ni ataca; se ataca desde una casilla de al lado. Mientras siga en pie, la Boca cura 2 al empezar su activación.
  - **Sin grupos libres:** el texto pone como monstruos solo los dos heraldos, pero el mapa marca dos `l`. Con los dos grupos los héroes perdían 12 de 12, así que se sigue el texto.
  - Derrotar a la Boca gana. Si pasan 12 rondas, gana el Hueco.
- **Figuras suplentes:** la Boca usa el Bruto, los vecinos usan a Maelis y el trono que se rompe es un trono más. La ambientación es provisional.
- **Simulación con bots** (24 partidas de la misión entera, fuerza del Acto II): **los héroes ganan 11.**
  - El tramo 1 lo ganan solo 2: los bots sacan pocos vecinos a tiempo. Como el arrastre es el mismo gane quien gane (un odre por vecino), pesa poco.
  - Solo la sala del trono, con héroes frescos: ganan 7 de 16.
- **Bot:** ataca primero al trono y a Varkhul.

## 7. Dirección de arte por región

Todo sigue la idea de [DIRECCION-VISUAL.md](DIRECCION-VISUAL.md): un diorama de mesa en una habitación a oscuras, miniaturas pintadas sobre peanas, luz de luna y fuego.

**Lo que se mantiene igual en todas las regiones:**
- la paleta de la interfaz;
- el tonemapping ACES;
- el pool fijo de luces dinámicas.

**Lo que cambia por región:**
- el **material del suelo** (variantes de `getFloorMaterial` y `getWallMaterial`);
- el **color de la luna y de la luz de relleno**;
- las **partículas**: `createDust`, `createEmbers` y `createGroundMist`;
- un **kit de props**.

| Región | Misiones | Paleta (3 colores) | Luz | Partículas | Props nuevos |
|---|---|---|---|---|---|
| Cripta | Intro | `#2a2622` piedra, `#d86a2a` brasa, `#5b8bdc` luna | Luna fría, braseros | Polvo y brasas | — |
| Forjas y Minas | I-1, II-1a | `#3a2f28` hollín, `#c8782a` metal al rojo, `#2f4a52` agua negra | Cálida y baja, reflejos en el agua | Vapor y chispas | Raíles, vagonetas, lingotes, grúa de cadenas |
| Fundición | II-1b | `#1e1612` escoria, `#ff7a1a` lava, `#6e1f2a` óxido | Emisiva desde la lava; la luna, casi apagada | Brasas densas y calima | Crisol 2×2, compuertas, canales |
| Santuario y Scriptorium | I-2, II-2a | `#2b2a33` piedra lavada, `#7a5ac8` vacío, `#3f6b55` musgo | Luna violeta, velas | Motas mágicas y niebla baja | Bancos, atriles, estanterías, espejos rúnicos |
| Calzada y Fosa | II-2b | `#24202a` pizarra, `#7a5ac8` vacío, `#c9a45c` oro gastado | Antorchas de procesión | Ceniza que cae | Palanquín, estandartes, fosos con cadenas |
| Bosque de Ceniza Fría | I-3, II-3b | `#3b3d42` corteza gris, `#c9c4b8` ceniza-nieve, `#d99a3a` savia | Luna blanca, contraluz | Ceniza en copos y niebla | Abedules muertos, el carro, raíces vivas, tocones |
| Torre del Vigía | II-3a | `#1b2230` noche, `#d99a3a` linterna, `#8a8f99` piedra al viento | Linterna central como luz clave; viento | Hojas y brasas arrastradas | Barandas rotas, la gran linterna, odres |
| Relicario y Brasal | INT-A, INT-B, FIN-B | `#2a2218` madera vieja, `#e6c886` oro, `#d86a2a` fuego | Braseros y ciudad en llamas | Brasas y humo | Casas de entramado, relicario, fisuras |
| El Altar y el Trono | FIN-A, FIN-B | `#0b0a0c` obsidiana, `#d99a3a` Ascua, `#7a5ac8` vacío | Toda la luz sale del Ascua o de la Boca | Ceniza que *sube* | Altar del Ascua, trono roto |

**Reglas de lectura del tablero.** Se mantienen sobre cualquier paleta:
- Lava, foso y agua se distinguen por su forma, no solo por el color:
  - la **lava** tiene grietas emisivas animadas;
  - el **foso** es un hueco con borde de piedra y un degradado a negro;
  - el **agua** tiene reflejo y ondas.
- **Fichas de objetivo:** discos de latón con un glifo en relieve, de un color por tipo. Siempre tienen un halo en el overlay.
- **Salidas `Z`:** un arco de piedra con runas encendidas en el borde del mapa.
- **Modo daltónico:** cada tipo de casilla tiene además un patrón: rayas en la lava, puntos en el foso y ondas en el agua.

## 8. Modelado 3D

### 8.1 Cómo se hace

- **Técnica:** las figuras siguen siendo **geometría procedural** en `apps/web/src/app/render/art/miniatures.ts`, con los mismos esqueletos: `humanSpec` y `skeletonBase`, más los dos nuevos de §8.2.
- **Conexión con el render:** todas las figuras se crean con `createMiniature(kind)` y devuelven la interfaz `Miniature`. El día que haya modelos glTF esculpidos se sustituyen figura a figura sin tocar el render (ver DIRECCION-VISUAL, *Pendiente*).
- **Presupuesto:** cada figura nueva cabe en el mismo que las actuales: geometrías compartidas con `G()`, materiales de `paint()` reutilizados y una sola peana instanciada (ver [RENDIMIENTO.md](RENDIMIENTO.md)).

### 8.2 Esqueletos nuevos

- **Cuadrúpedo**, para el Sabueso: torso horizontal y cuatro patas en dos pares de articulaciones. Animación de trote cíclico.
- **Ave**, para el Cuervo: cuerpo, dos alas articuladas en hombro y codo, y una cola. Flota a 0,4 casillas sobre la peana con un balanceo senoidal.
- Los **grandes** (Bruto, Escoria, Morvane fundida, la Boca) usan peana alargada (1×2) o cuadrada (2×2), con la escala del cuerpo ajustada a ella.

### 8.3 Fichas de figura

| Kind | Esqueleto | Silueta (lo que se reconoce desde la vista isométrica) | Materiales | Animaciones propias |
|---|---|---|---|---|
| `ash_hound` Sabueso | Cuadrúpedo | Lomo con crestas de hueso, cabeza baja y cola rígida | Hueso `#cfc6b4`, grietas emisivas `#d86a2a` | Trote; mordisco al saltar |
| `drowned` Ahogado | `humanSpec` encorvado | Brazos largos que arrastran algas; cabeza hundida entre los hombros | Piel `#5a6b66` húmeda (roughness 0,3), algas `#2f4a52` | Arrastre (tira hacia sí) |
| `living_slag` Escoria Viva | Masa sin esqueleto, peana 1×2 | Bloque de escoria con forma de hombros, sin cabeza, y un núcleo visible | `obsidianEmber()` y núcleo `#ff7a1a` | Pulso del núcleo; deja un rastro (decal emisivo que se desvanece) |
| `ember_crow` Cuervo | Ave | Alas abiertas con puntas encendidas | Pluma `#17141a`, puntas `#d99a3a` | Planeo; picado |
| `chain_warden` Carcelero | `humanSpec` alto | Yelmo de cubo y una cadena larga en espiral alrededor del brazo | Hierro `#4a4a50` metalness 0,8, cuero `#3a2f28` | Latigazo de cadena (reutiliza el *chain lash* de Brannoc) |
| `morvane` | `humanSpec` alto; versión 2×2 fundida en tronco | Hoz enorme, capucha de corteza y raíces en lugar de pies | Corteza `#3b3d42`, savia `#d99a3a` emisiva | Siega; en la versión 2×2, las raíces se retuercen |
| `ilvar` | `humanSpec` | Armadura de guardián con la mitad dorada y la otra mitad vacía (hueca, oscura por dentro) | Oro `#c9a45c`, vacío `#0b0a0c` con borde `#7a5ac8` | Paso fantasmal al atravesar puertas (fundido de opacidad) |
| `hollow_maw` La Boca del Hueco | Masa, peana 2×2 | Anillo de dientes de obsidiana alrededor de un pozo de vacío, con brazos de ceniza | Obsidiana, vacío con partículas que *suben* | Respiración (el anillo se abre y se cierra); *Vaciar* (onda en el suelo) |
| PNJ (`npc_*`) | `humanSpec` con ropa civil | Herramienta o farol en la mano que dice su oficio | Telas apagadas; peana de borde verde `#3f6b55` | Animación de las figuras actuales |
| Carro de Brasal | Prop móvil 1×2 | Carro de dos ruedas con lona y faroles | Madera `#2a2218`, lona `#8a8f99` | Ruedas que giran al avanzar |

### 8.4 Variantes

- **Capitanes:**
  - la misma figura a 1,15 de escala;
  - un borde rojo en la peana `#6e1f2a`;
  - un aura de brasas pequeña (reutiliza `createEmbers` con 6 partículas).
- **Clases de los héroes:** cada héroe cambia solo el **equipo**, que se monta en las articulaciones de la mano y la espalda. El cuerpo es el mismo.
  - Kael: Baluarte (espada y escudo) o Verdugo (hacha a dos manos).
  - Sylra: Saeta (arco largo) o Rastreadora (dagas gemelas).
  - Eldric: Piromante (bastón de ascuas) o Criomante (vara de escarcha).
  - Maelis: Custodia (maza y relicario) o Penitente (martillo).
- **Fichas 3D:**
  - **objetivo:** disco de latón con glifo extruido;
  - **búsqueda:** disco de piedra con el número;
  - **ficha única:** disco con borde dorado;
  - **raíces y espejos:** props con barra de Vida, como un monstruo;
  - **lingotes, odres y pólvora:** cuando una figura los lleva, van montados en su mano.

### 8.5 Props nuevos

Se añaden como casos de `createProp`:
- **Grandes:** `crucible` (2×2), `cart`, `palanquin`, `lantern_great`, `mirror_rune`.
- **De escenario:** `root`, `rail`, `minecart`, `sluice_gate`, `bookshelf`, `pew`, `banner`, `timber_house`.
- **De borde:** `pit_edge`, `exit_arch`.
- **Casillas:** `lava` (variante emisiva de `getWaterFloorMaterial` con la textura de grietas de `emberCrackTexture`) y `pit` (hueco con degradado a negro).

## 9. Implementación

| Pieza | Hito |
|---|---|
| Signos nuevos en `map.ts`: `_`, `%`, `Z`, `E`, `2`, `3`, `4`, `*`, `o`, `n`, `g`, `l`, `h`, `v`, `r`. Mapas de tamaño variable (hasta 24×18). | 03 |
| `MapDef` con plantillas, reloj, arrastre y PNJ. `validateMapDef` deja de exigir *explore / seals / boss* y valida según la misión. | 04 |
| I-1, I-2 e I-3 (Acto I completo) e Interludios. Grupos nuevos: Sabueso, Ahogado, Cuervo. Heraldos: Morvane, Ilvar. | 04 |
| Acto II, Finales, Escoria, Carcelero y la Boca. Regiones de arte y props restantes. | 05 |

**Comprobación de los mapas.** `node tools/check-mission-maps.mjs` lee los bloques ` ```mapa ` de este documento y comprueba en cada uno:
- que es rectangular, con borde de muro y signos de la leyenda;
- que tiene al menos 4 casillas de inicio;
- que hay al menos una ficha `2`;
- que todas las casillas transitables se alcanzan desde el inicio, contando las puertas como abiertas.

También lista lo que contiene cada mapa, para cuadrarlo con el texto de la misión.
