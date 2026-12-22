# GDD — Ashes of the Hollow · Hito 01: La Cripta de las Cenizas

> Desde el Hito 03, el movimiento, los dados, los estados, la fatiga y el derribo siguen [REGLAMENTO.md](REGLAMENTO.md) §5–§14, no las secciones 3, 6 y 7 de este documento. El balance medido actual está en [INFORME-HITO-03.md](INFORME-HITO-03.md).

Dungeon crawler táctico cooperativo por turnos, de 1 a 4 jugadores, sobre un tablero isométrico que imita un diorama de mesa. Fantasía oscura original: los cuatro héroes descienden a una cripta sellada para detener a Varkhul, Señor de las Cenizas.

Todo el contenido de este documento procede del código (`packages/game-core/src/content/*` y `dice.ts`). Si hay discrepancia, manda el código.

## 1. Bucle de partida

1. **Fase de héroes.** Los héroes actúan en cualquier orden, de uno en uno. Cada activación tiene **2 PA**.
   - *Mover* concede la asignación de movimiento del héroe, utilizable antes y después de la otra acción.
   - El resto de acciones cuestan 1 PA: habilidad, ataque, interactuar, revivir, defender, buscar y usar objeto.
   - Equipar y desequipar es gratis.
   - Una activación puede terminarse antes (con confirmación). Se cierra sola al quedarse sin PA ni movimiento.
2. **Fase enemiga.** Cada enemigo despierto actúa según una IA de utilidad. En modo depuración se puede ver el porqué de cada decisión.
3. **Fase de entorno.** Hacen efecto quemaduras y venenos, se resuelven las erupciones telegrafiadas y los refuerzos.
4. **Resolución de ronda.** Bajan las duraciones de los estados y se reinician las activaciones.

**Victoria:** derrotar a Varkhul. **Derrota:** los cuatro héroes inconscientes a la vez.

## 2. Mazmorra: La Cripta de las Cenizas (24×18)

| Área | Contenido |
|---|---|
| La Entrada Olvidada | Inicio. Puerta de madera hacia la Sala de Sepelios. |
| La Sala de Sepelios | Guardias huecos y arqueros. Cofres y barriles. |
| La Galería Inundada | Agua (terreno difícil, coste 2). La palanca vacía la galería. |
| La Cámara Ritual | Cultistas y bruto. Dos sellos que abren la reja de hierro. Santuario de curación. |
| El Trono Ceniciento | Varkhul. Braseros. Puntos de refuerzo. |

- El mapa es un dato (`content/crypt.ts`). Al cargarlo se valida automáticamente que todas las áreas son alcanzables.
- **Niebla de guerra.** Las áreas no exploradas están ocultas. Las exploradas pero sin visión se muestran atenuadas. Los enemigos fuera de visión no se envían al cliente: la censura la hace el servidor.

## 3. Reglas de rejilla

- **Pathfinding A\*.** Los pasos ortogonales y diagonales cuestan 1, sin cortar esquinas.
- **Casillas.** El terreno difícil cuesta 2. Puertas cerradas y muros bloquean. Las casillas ocupadas no son destino válido y los enemigos no se pueden atravesar.
- **Combate a distancia.** Línea de visión por rejilla. La cobertura (pilares, estatuas, escombros) añade 1 dado de defensa.
- **Trampas.** Ocultas hasta detectarlas con *Buscar* (radio 2) o *Detectar trampas*.
- **Colores de la interfaz:**
  - azul: alcanzable
  - dorado: casilla bajo el cursor
  - rojo: ataque
  - morado: magia
  - verde: curación
  - naranja: peligro telegrafiado

## 4. Héroes

Cada héroe dispone de 2 PA y de un ataque final por ronda. El final cuesta 1 PA. El sello de la carta cambia de 1/1 a 0/1 al resolverlo y se recarga al empezar la ronda siguiente.

| Héroe | PV | Mov | Defensa | Habilidades |
|---|---|---|---|---|
| **Kael**, guerrero | 16 | 4 | Alta (3 acero) | Tajo de espada, Golpe de escudo, Postura protectora, Intercepción · **Inquebrantable** |
| **Sylra**, exploradora | 10 | 6 | Baja (1 acero) | Disparo preciso, Doble disparo, Retirada ágil, Detectar trampas · **Lluvia de flechas** |
| **Eldric**, mago | 8 | 4 | Baja (1 acero) | Proyectil arcano, Bola de fuego, Nova de escarcha, Teletransporte · **Cataclismo arcano** |
| **Maelis**, clériga | 12 | 4 | Media (2 acero) | Golpe sagrado, Luz sanadora, Escudo divino, Purificación · **Segundo amanecer** |
| **Silvia**, hechicera de la marea (ocupa el sitio de otro) | 9 | 4 | Baja (1 ceniza) | Latigazo de marea, Resaca, Rompiente, Agua viva · **Dragón desatado** |

### Habilidades destacadas

- **Tajo de espada:** 3 carmesí, cuerpo a cuerpo.
- **Golpe de escudo:** 2 carmesí. Si causa daño, empuja 1 casilla y aturde (recarga 2).
- **Disparo preciso:** 3 ámbar a alcance 7. La precisión anula escudos.
- **Bola de fuego:** 2 azur en un área 3×3 y Ardiendo 2.
- **Nova de escarcha:** 2 azur a los adyacentes y Congelado 1.
- **Luz sanadora:** cura 1 + 2 marfil.
- **Ataques finales**
  - *Inquebrantable* golpea con 2 carmesí a los enemigos adyacentes visibles, cura 6, otorga Escudado 4 y provoca durante 2 rondas.
  - *Lluvia de flechas*: 3 ámbar a cada enemigo en un 3×3.
  - *Cataclismo arcano*: 4 azur a cada enemigo en un 5×5, ignora cobertura.
  - *Segundo amanecer* ataca con 2 azur a los enemigos visibles a 2 casillas, revive a los caídos con media vida, cura 4 al resto y otorga Bendecido 2.

### Pergamino y objetos

| Héroe | Equipo inicial | Mochila inicial |
|---|---|---|
| Kael | Espada del Umbral y Escudo del centinela | Poción curativa |
| Sylra | Arco de Velmorra | Antídoto |
| Eldric | Báculo de las Brasas | Poción curativa |
| Maelis | Maza del Alba y Escudo solar | Poción curativa |
| Silvia | Tinta de marea (sus tatuajes) | Poción curativa |

Las cartas iniciales permiten jugar las habilidades de clase que ya conoce el héroe, con el mismo coste, dados, mejoras y recarga. Cambiar de equipo conserva las habilidades aprendidas. El botín puede añadir bonificaciones y ataques. La provisión se entrega una sola vez al comenzar la partida o campaña.

Las fichas de estamina representan PA. Se pueden arrastrar a una casilla para moverse o a un enemigo para atacar. La ficha de reanimación permite levantar a un aliado caído adyacente con 4 PV por 1 PA. El contador de escudo indica la absorción restante.

Las cartas de habilidad se pueden reordenar arrastrando una sobre otra. Cambiar el orden cambia también los atajos numéricos de la mano durante la partida.

Tira del borde superior del pergamino hacia arriba para desplegar el equipo y hacia abajo para recogerlo. También puedes tocar el rodillo o pulsar **I**. Arrastra una carta de la mochila al hueco de arma, mano izquierda o abalorio. El equipo sustituido vuelve a la mochila. Para quitar una pieza, devuélvela a la mochila o pulsa su botón. La miniatura muestra las piezas equipadas. Equipar es gratis. La mano de habilidades permanece a la vista. Se puede cambiar de héroe desde los retratos del pergamino sin gastar acciones.

Pulsa **Jugar** para plegar el inventario y elegir destino, o arrastra directamente la carta a un objetivo. **Esc** cancela primero el arrastre o la selección y después pliega el pergamino. En el campamento, las cartas de mejora ocupan la mano y se puede consultar el equipo en el mismo pergamino.

| Carta | Destino | Efecto por 1 PA |
|---|---|---|
| Poción curativa | Propio héroe o aliado adyacente herido o caído | Recupera 5 PV |
| Antídoto | Propio héroe o aliado adyacente que pueda beneficiarse | Limpia Ardiendo, Envenenado y Debilitado, recupera 1 PV |
| Hoja de retorno | Enemigo visible hasta 3 casillas con línea de visión | La espada equipada regresa tras atacar con 3 dados carmesí |
| Flecha encantada | Enemigo visible hasta 6 casillas con línea de visión | Disparo con arco equipado, 2 dados ámbar y 1 adicional por el arco |

## 5. Enemigos

| Enemigo | PV | Mov | Def | Habilidades |
|---|---|---|---|---|
| Guardia Hueco | 4 | 4 | 1 | Hoja oxidada (2 carmesí) |
| Arquero de Tumba | 3 | 4 | 1 | Flecha de hueso (2 ámbar, alcance 6) |
| Cultista Ceniciento | 4 | 4 | 1 | Maleficio de ceniza (Debilitado), Maldición ígnea (Ardiendo + Envenenado), Remiendo oscuro |
| Bruto de la Cripta | 9 | 3 | 2 | Mazo aplastante (3 carmesí + empuje), Barrido (2 carmesí a cada adyacente) |
| **Varkhul, Señor de las Cenizas** | 26 | 3 | 2 | Espadón de ceniza (4 carmesí), Erupción de ceniza (área 3×3 telegrafiada un turno antes), Llamada de los huecos (invoca 2 guardias) |

**Fases de Varkhul:**
- Entrada con rugido y cámara.
- **Fase defensiva** al bajar del 70 %: Escudado 2 durante 5 rondas e invoca 2 guardias.
- **Enfurecido** por debajo del 40 %: actúa dos veces por ronda.
- Animación de derrota.

**IA de utilidad.** Cada acción candidata recibe una puntuación por daño esperado, probabilidad de matar, amenaza, distancia y cobertura. Gana la mejor. La traza completa se ve en el panel de depuración.

## 6. Dados físicos

Cinco dados de seis caras. El servidor decide el resultado con un RNG determinista inyectable. El cliente solo anima con Rapier una tirada que termina exactamente en esas caras: se elige una simetría del cubo que lleva la cara deseada arriba. **La física del cliente nunca decide resultados.**

Símbolos:
- daño (1 o 2)
- crítico (vale 2 de daño y marca crítico)
- escudo
- precisión (anula 1 escudo del defensor)
- magia (cuenta como daño)
- curación
- fallo

| Dado | Caras | P(fallo) | Valor esperado |
|---|---|---|---|
| Carmesí (ataque) | fallo · 1 · 1 · 2 · 1 · crítico | 1/6 = 16,7 % | 7/6 ≈ **1,17** de daño · P(crítico) 16,7 % |
| Ámbar (precisión) | fallo · precisión · 1 · 1+precisión · 1 · crítico | 1/6 = 16,7 % | 5/6 ≈ **0,83** de daño + **0,33** de precisión · P(crítico) 16,7 % |
| Azur (arcano) | fallo · magia · magia · 2 magia · fallo · crítico | 2/6 = 33,3 % | 6/6 = **1,00** de daño mágico · P(crítico) 16,7 % |
| Acero (defensa) | fallo · escudo · escudo · escudo · 2 escudos · fallo | 2/6 = 33,3 % | 5/6 ≈ **0,83** escudos |
| Marfil (apoyo) | cura · cura · 2 curas · escudo · fallo · cura+escudo | 1/6 = 16,7 % | 5/6 ≈ **0,83** de curación + **0,33** escudos |

**Resolución de un ataque:**
1. Ataque = daño + magia + 2 × críticos.
2. Defensa efectiva = máx(0, escudos − precisión), con +1 dado de acero si hay cobertura.
3. Daño = máx(0, ataque − defensa efectiva).
4. Después, el estado *Escudado* absorbe tanto daño como su valor. (*Debilitado* y *Bendecido* actúan antes, quitando o añadiendo un dado de ataque.)

**Ejemplos:**
- 3 carmesí: 3,5 de daño medio.
- Contra 1 acero se esperan unos 2,67 de daño.
- Contra Kael (3 acero) unos 1,0.

El panel *Cómo jugar* calcula esta misma tabla en vivo a partir de los datos.

## 7. Estados

| Estado | Efecto | Duración / apilado |
|---|---|---|
| Ardiendo | 1 de daño en la fase de entorno | Rondas; refrescar renueva la duración, no apila |
| Congelado | No puede moverse | 1 ronda |
| Envenenado | 1 de daño en la fase de entorno | Rondas; renueva duración |
| Aturdido | Pierde su próxima activación | 1 ronda |
| Escudado | Absorbe N de daño | Valor y rondas; se queda el mayor valor |
| Bendecido | +1 dado de ataque | Rondas |
| Debilitado | −1 dado de ataque (mínimo 1) | Rondas |
| Provocando | Los enemigos prefieren atacar a esta unidad (Inquebrantable) | Rondas |

## 8. Interacciones y botín

- **Interacciones:**
  - puertas de madera
  - reja de hierro (cerrada hasta romper los 2 sellos)
  - cofres
  - cofre trampa (detectable)
  - barriles
  - santuario de curación (un uso)
  - palanca (vacía la galería)
  - sellos rituales
  - botín en el suelo
- **Objetos:**
  - Poción curativa: +5 PV, revive a un aliado adyacente.
  - Antídoto: limpia Envenenado, Ardiendo y Debilitado, cura 1.
  - Espada de hierro: +1 carmesí en cuerpo a cuerpo.
  - Escudo reforzado: +1 acero.
  - Arco encantado: +1 ámbar y +1 de alcance.
  - Anillo arcano: +1 azur.
  - Amuleto sagrado: +2 PV máx y +1 a las curaciones.

## 9. Balance medido

`pnpm simulate` juega partidas completas con el bot heurístico: 10/10 victorias, 13,5 rondas de media. La partida completa en navegador (`e2e/playthrough.spec.ts`) se resume en `docs/PRUEBAS.md`.

## 10. Campaña: «La Campaña de las Cenizas» (Hito 02)

Tres mazmorras de 24×18 en orden. Las tres pasan el mismo validador de mapas (`core.spec.ts`, `describe.each(MAPS)`): áreas conectadas, objetos y botín sobre casillas válidas, un único jefe en su sala y la sala del jefe inaccesible sin abrir la verja.

| # | Mazmorra | Jefe | Rasgos |
|---|---|---|---|
| 1 | La Cripta de las Cenizas | Varkhul, Señor de las Cenizas | La del Hito 01, sin cambios de reglas. |
| 2 | Las Forjas Anegadas | **Brannoc, el Herrero de Cadenas** (38 PV, def 2) | Cisterna inundada (palanca para drenarla); dos sellos de forja; Brannoc golpea con la cadena a 2 casillas y empuja, y anuncia **Colada fundida** (área, Ardiendo). Invoca Guardias Huecos. |
| 3 | El Santuario Hueco | **Seradyn, la Voz del Vacío** (44 PV, def 3) | Ábside arriba, coro con los sellos en el centro; Seradyn ataca con **Lanza del Vacío** (mágico, Debilitado) y anuncia **Colapso del Vacío** (área, Congelado). Invoca Acólitos. |

Los jefes son datos (`UnitDef.boss`, `summon`, `bossText`; `MapDef.keyArea`, `bossArea`, `intro`, `features`), así que el motor, la IA y el bot no tienen casos especiales por mapa.

### Progresión

- **Victoria → campamento.** Cada héroe sube un nivel (**+2 PV máximos por nivel**) y elige **una mejora** para una habilidad normal o la carta del arma equipada. Las que tiran dados ganan **+1 dado** (copia del primero) y las demás reducen su recarga una ronda. Las mejoras se acumulan por héroe y por carta. Al volver a equipar el mismo tipo de arma se conserva la mejora. La partida avanza cuando todos han elegido.
- **Equipo y mochila** pasan de una mazmorra a la siguiente. En el campamento se puede reequipar.
- **Derrota → reintentar.** La misma mazmorra con el grupo **tal como entró** (nivel, mejoras, equipo y mochila de la entrada), no como cayó.
- **Guardado.** En local, la campaña se guarda en el navegador entre mazmorras y tras una derrota; se borra al completarla. En línea, el servidor guarda el punto de control en SQLite con un **código de campaña** de 8 caracteres (visible en el menú de pausa). Tras reiniciar el servidor, el anfitrión crea una sala, elige «Campaña» y la retoma con ese código desde la entrada de la mazmorra en curso (o el campamento, con las mejoras ya elegidas).

**Desviación respecto a la propuesta:** no hay puntos de experiencia. La subida es de un nivel por mazmorra superada. Con tres mazmorras y una partida de unos 13 turnos, la experiencia por enemigo solo añadía contabilidad sin decisiones nuevas.

### Balance medido (`pnpm simulate`)

| Simulación | Resultado |
|---|---|
| `pnpm simulate 30 campaign` (hasta 3 reintentos por mazmorra) | 30/30 campañas completadas. Victoria por intento: 100 % / 100 % / 97 %. Rondas medias: 13,3 / 12,2 / 13,1. |
| Cada mazmorra a nivel 1, 20 partidas | Cripta 20/20 (13 rondas); Forjas 20/20 (17,1); Santuario 14/20 (30,3). |

La curva queda casi plana *para el bot*: la dificultad creciente de las mazmorras 2 y 3 la compensan los niveles y las mejoras. Falta comprobarla con jugadores reales.
