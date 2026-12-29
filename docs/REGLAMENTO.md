# Reglamento — Ashes of the Hollow

**Estado:** el núcleo de reglas (§5–§9, §11 y §14) funciona desde el Hito 03, y el Hueco (§3, §15–§17) desde el Hito 04; lo que entró y lo que quedó fuera está en [INFORME-HITO-03.md](INFORME-HITO-03.md) y [INFORME-HITO-04.md](INFORME-HITO-04.md). El resto sigue siendo diseño objetivo, y lo que hoy funciona fuera del núcleo está en [GDD.md](GDD.md). Este documento dice adónde va el juego. Los huecos entre uno y otro, y los hitos que los cubren, están al final (§22 y §23).

## 0. Origen y límites

Este reglamento adapta la **estructura de reglas** de un dungeon crawler de tablero conocido: dos acciones por héroe, fatiga, dados de ataque con alcance, incrementos, grupos de monstruos, cartas del villano y una campaña con experiencia, oro y actos.

**Se adoptan** las mecánicas, porque son de género. **No se toma nada más:**
- ni nombres de héroes, lugares, misiones, clases o cartas (los de enemigos sí, ver «Nombres de enemigos» en la tabla);
- ni textos de cartas ni del manual;
- ni el mapa de campaña, ni las distribuciones de los dados, ni el arte.

Todo el contenido es del mundo de Ashes of the Hollow, y las caras de los dados están diseñadas aquí.

**Excepción: *El asedio de la Torre Celestial*.** Decisión del autor del juego del 23/12/2026: esta misión lleva los nombres del original (la Torre Celestial, Sir Alric Farrow, Belthir, los Arqueros goblins y las Arañas de las cavernas) y conecta sus salas igual que él. Los textos, los modelos, el dibujo del tablero y las cifras siguen siendo propios. Vale solo para esta misión.

**Excepción: *El cruce de Caladen*.** Decisión del autor del juego del 26/12/2026: esta misión lleva los nombres del original (El cruce de Caladen, Eliza Farrow, Splig, Belthir, el Barón Zachareth y los de sus salas) y conecta sus salas igual que él. Desde el 28/12/2026, también por decisión del autor, el caballero que guarda el puente se llama Sir Osric y no Tyrus: ese es el nombre del niño de *Saradyn en llamas*. Los textos, los modelos, el dibujo del tablero y las cifras siguen siendo propios.

Decisiones tomadas el 17/12/2026:

| Tema | Decisión |
|---|---|
| Bando enemigo | Lo controla una **IA**, *el Hueco*, que también juega un mazo de cartas (*Presagios*). El juego sigue siendo cooperativo para 1–4 jugadores. |
| Dados | Se adopta la estructura: dado de ataque con fallo y alcance, dados de potencia y de defensa, y **brasas** (incrementos). |
| Progresión | XP, clases, oro, mercado por actos y reliquias. Sustituye a «un nivel por mazmorra». |
| Entrega | Este documento primero; después, tres hitos (§23). |
| Nombres de enemigos (24/12/2026) | Las campañas pueden usar los 84 nombres de [nombres-descent2e.md](narrative/bestiary/nombres-descent2e.md). Solo el nombre: historia, frases, modelos y cifras siguen siendo propios. |

### Reglas de oro

1. **Lo concreto manda sobre lo general.** El texto de una carta, habilidad o misión prevalece sobre este reglamento, y una carta prevalece sobre la misión.
2. **Si dos efectos se disparan a la vez,** decide el orden el bando que está jugando su turno.
3. **El servidor decide.** Las tiradas y la mano del Hueco las resuelve el servidor. El cliente solo anima y nunca ve lo que el bando contrario oculta.

## 1. Resumen

De 1 a 4 jugadores controlan entre 2 y 4 héroes. Un jugador puede llevar varios. Juntos afrontan una **misión**, dividida en uno o dos **tramos** (mapas). Cada misión fija qué tiene que conseguir cada bando. El primero que cumpla su objetivo en el último tramo gana la misión.

En campaña, las misiones se encadenan (§20) y el resultado de cada una decide qué misiones quedan disponibles.

## 2. Héroes

Cada héroe tiene:

- **Velocidad:** puntos de movimiento que da una acción de mover.
- **Vida:** daño que aguanta antes de caer **derribado**.
- **Aliento:** fatiga máxima que puede acumular (§6).
- **Defensa:** sus dados de defensa base.
- **Atributos:** Fuerza, Saber, Voluntad e Instinto, de 1 a 5. Se usan en las pruebas (§9).
- **Capacidad:** una regla propia, siempre activa.
- **Heroica:** un efecto potente, **una vez por tramo**. Hoy se usa una vez por mazmorra.
- **Arquetipo:** decide qué especializaciones puede elegir (§19).

Estos valores son los del juego desde el Hito 03. De las capacidades de la última columna solo está implementada la de Eldric; las otras tres no aparecen todavía en la ficha.

| Héroe | Arquetipo | Vel | Vida | Aliento | Defensa | Fue / Sab / Vol / Ins | Capacidad |
|---|---|---|---|---|---|---|---|
| **Kael** | Guerrero | 4 | 14 | 4 | Acero | 4 / 2 / 3 / 2 | *Mole:* una vez por ronda, cuando un héroe adyacente sufre daño, Kael puede recibir 1 de ese daño en su lugar. |
| **Sylra** | Exploradora | 5 | 10 | 5 | Ceniza | 2 / 3 / 2 / 4 | *Ojo de rastro:* al buscar, roba 2 cartas de botín, se queda 1 y devuelve la otra al fondo del mazo. |
| **Eldric** | Mago | 4 | 8 | 5 | Ceniza | 1 / 5 / 3 / 2 | *Rescoldo:* los monstruos a 3 casillas o menos de Eldric restan 1 ♥ a cada ataque, sin bajar de 1. |
| **Maelis** | Sanadora | 4 | 12 | 4 | Acero | 2 / 3 / 4 / 2 | *Vela:* al empezar su turno, un héroe a 2 casillas o menos recupera 1 de daño. |
| **Silvia** | Control | 4 | 9 | 5 | Ceniza | 2 / 4 / 3 / 2 | Por decidir. Es una quinta heroína: el grupo sigue siendo de cuatro y ella ocupa el sitio de otro. |

Otros doce héroes, tres por arquetipo, Dorrin, Silvia, Íñigo, Manveth y Martiño amplían la compañía hasta veintiuno. Sus valores, capacidades y proezas, todas implementadas, están en [HEROES.md](HEROES.md). Un grupo lleva como máximo dos héroes del mismo arquetipo.

Las heroicas actuales se conservan (*Inquebrantable*, *Lluvia de flechas*, *Cataclismo arcano* y *Segundo amanecer*), con su efecto traducido a los dados nuevos.

## 3. Ronda

1. **Turnos de los héroes.** Los héroes juegan de uno en uno, en el orden que acuerde el grupo, que puede cambiar cada ronda. Un héroe termina su turno antes de que empiece el siguiente.
2. **Turno del Hueco** (§16):
   - Expiran sus efectos «hasta su próximo turno».
   - Roba 1 Presagio y puede jugar los de «al empezar su turno».
   - Se resuelven los peligros que se anunciaron la ronda anterior (erupciones, coladas, colapsos).
   - Activa **todos** sus grupos de monstruos, de uno en uno y en el orden que elija.
3. **Fin de ronda.** Los héroes quedan listos para la ronda siguiente.

Desaparece la *fase de entorno* actual: quemaduras y venenos se resuelven en el turno de quien los sufre (§8).

## 3 bis. Orden de turnos (iniciativa)

Sustituye a «todos los héroes y después todos los monstruos».

- **Iniciativa:** cada héroe tira 1d4 + Instinto; cada grupo de monstruos tira una vez para todas sus figuras, 1d4 + (Movimiento − 2); los heraldos, como los héroes. La tirada se hace una vez y vale para toda la misión.
- **Orden:** de mayor a menor; en los empates van primero los héroes. Las figuras de un mismo grupo de monstruos van seguidas (§15).
- **Turno compartido:** los héroes que quedan seguidos en el orden comparten el turno y actúan en el orden que quieran.
- **Primera ronda:** la primera ronda de cada tablero es de los héroes; desde la segunda manda la iniciativa.
- **Monstruos que despiertan o llegan** a mitad de ronda actúan al final de esa ronda y entran por su iniciativa en la siguiente.
- **Paso del Hueco:** reloj, Presagios, refuerzos y ataques anunciados se resuelven cuando ha jugado el último héroe de la ronda, y el cierre de ronda cuando han jugado todos.
- **Terminar ronda** hace pasar a todos los héroes que no han jugado.

## 4. Turno del héroe

1. **Inicio.**
   - Expiran los efectos «hasta tu próximo turno».
   - Se resuelven los estados del héroe (§8) y se aplican sus capacidades «al empezar tu turno».
   - Se **reponen** todas sus cartas agotadas.
2. **Equipar.** Puede cambiar el equipo dentro de los límites de §10. Es el único momento para hacerlo.
3. **Dos acciones,** en cualquier orden. Se puede repetir la misma.

| Acción | Efecto |
|---|---|
| **Mover** | Gana tantos puntos de movimiento como su Velocidad (§5). |
| **Atacar** | Ataca con un arma equipada, o sin arma (§7). |
| **Habilidad** | Usa una carta de su especialización marcada como acción y paga su coste en fatiga. |
| **Descansar** | Al final de este turno, recupera **toda** la fatiga. |
| **Buscar** | Revela una ficha de búsqueda en su casilla o en una adyacente (§12). |
| **Levantarse** | Solo si está derribado (§11). |
| **Reanimar** | Levanta a un héroe derribado adyacente (§11). |
| **Puerta** | Abre o cierra una puerta adyacente (§13). |
| **Especial** | Lo que permitan la misión o una carta: palancas, sellos, santuarios, recoger o soltar un objetivo… |

- Las **pociones** y demás cartas de botín de un solo uso se usan en el propio turno, sin gastar acción.
- La acción *Defender* desaparece. Pasa a ser una habilidad de clase (*Postura protectora*, §19).
- Al terminar las acciones, el turno se cierra. Se puede cerrar antes, con confirmación, como ahora.

## 5. Movimiento

- Una acción de mover da tantos puntos como la Velocidad. Dos acciones de mover dan el doble.
- Entrar en una casilla cuesta 1 punto (el agua cuesta 2, §14).
- **Interrumpir:** el movimiento se puede cortar para hacer otra acción y retomarse después con los puntos que queden.
- **Diagonales:** se puede mover en diagonal **siempre**, también entre dos esquinas bloqueadas. *Cambio respecto a hoy, que prohíbe cortar esquinas.*
- **Atravesar y terminar:**
  - Se pueden atravesar figuras aliadas, pero no enemigas.
  - No se puede terminar en una casilla ocupada.
- **Movimiento extra:** en cualquier momento de su turno, el héroe puede sufrir 1 de fatiga por cada punto de movimiento extra, sin pasar de su Aliento.
- **Intercambio:** durante una acción de mover, el héroe puede dar y recibir objetos de un héroe adyacente, sin coste. Lo recibido se equipa a partir de su próximo turno. Las cartas de clase no se intercambian.
- **Monstruos:** mueven igual que los héroes, pero no pueden comprar movimiento extra.

## 6. Fatiga y Aliento

La fatiga sustituye a las **recargas** actuales.

- **Cuándo se sufre:**
  - las habilidades tienen un coste en fatiga;
  - el movimiento extra cuesta fatiga;
  - algunos ataques enemigos la infligen.
- **Límite voluntario:** no se puede pagar un coste que dejaría la fatiga por encima del Aliento.
- **Fatiga forzada:** la que impone un efecto y no cabe en el Aliento se convierte en **daño**.
- **Monstruos:** no tienen Aliento, así que cualquier fatiga que sufran cuenta como daño.
- **Cómo se recupera:**
  - *Descansar* la recupera toda al final del turno;
  - 1 brasa en un ataque recupera 1 (§7.4);
  - también la recuperan algunas cartas y el paso entre tramos.

## 7. Combate

### 7.1 Dados

Seis dados de seis caras sustituyen a los cinco actuales: se retira el azur, y el marfil cambia de papel. Símbolos:

- **♥** daño
- **✦** brasa (incremento)
- **número** alcance
- **▲** escudo
- **✕** fallo

| Dado | Familia | Caras | Media |
|---|---|---|---|
| **Marfil** | Ataque, siempre 1 | ✕ · 2♥ a2 · ♥✦ a3 · 2♥ a4 · ♥ a5 · 2♥✦ a3 | 1,33 ♥ · alcance 2,83 · 0,33 ✦ · fallo 1/6 |
| **Carmesí** | Potencia (fuerza) | — · ♥ · ♥✦ · 2♥ · 2♥ · 3♥ | 1,50 ♥ · 0,17 ✦ |
| **Ámbar** | Potencia (agilidad) | ♥ · ♥ +1a · 2♥ · ✦ · ♥✦ · ♥ +2a | 1,00 ♥ · +0,50 alcance · 0,33 ✦ |
| **Ceniza** | Defensa (ligera) | — · — · — · ▲ · ▲ · 2▲ | 0,67 ▲ |
| **Acero** | Defensa (media) | — · — · ▲ · ▲ · 2▲ · 2▲ | 1,00 ▲ |
| **Obsidiana** | Defensa (pesada) | — · ▲ · 2▲ · 2▲ · 2▲ · 3▲ | 1,67 ▲ |

El simulador no pidió cambiar ninguna cara, así que el Hito 03 las deja como están. El balance se ajustó con la defensa y la vida de los monstruos (ver el informe). El panel *Cómo jugar* calcula la tabla a partir de los datos.

### 7.2 Secuencia de un ataque

1. **Arma y objetivo.**
   - El atacante elige un arma equipada y una casilla con un enemigo en su línea de visión.
   - Cuerpo a cuerpo: solo casillas adyacentes.
   - A distancia: cualquier casilla visible.
   - Sin arma: solo casillas adyacentes, y se tira solo el Marfil.
   - Si se tienen dos armas, solo cuentan las capacidades de la que ataca.
2. **Tirada.**
   - El atacante tira Marfil más los dados del arma o del monstruo.
   - El defensor tira su defensa: la base más la armadura y otros efectos.
   - Los dados extra se añaden **antes** de tirar.
   - Si hay varios objetivos, se hace una sola tirada de ataque, y cada objetivo tira su propia defensa.
3. **Alcance** (solo a distancia).
   - La distancia se cuenta desde una casilla adyacente al atacante.
   - Si la suma de alcance de la tirada no llega a esa distancia, el ataque falla.
   - Cualquier **✕** hace fallar el ataque, sea cuerpo a cuerpo o a distancia.
4. **Brasas.** Se gastan en los efectos ✦ del arma, la habilidad, el monstruo o la capacidad.
   - Cada ✦ se gasta una sola vez.
   - Cada efecto se activa como mucho una vez por ataque. Si dos fuentes dan el mismo efecto, cuentan como dos.
   - Un héroe puede gastar **una** ✦ por ataque en recuperar 1 de fatiga.
5. **Daño.**
   - Cada ▲ anula 1 ♥, y el resto se inflige.
   - Los ▲ sobrantes se pierden.
   - La defensa solo se tira contra ataques: el daño de otros efectos no se puede anular.

Desaparecen el **crítico**, la **precisión** y la **cobertura**. La precisión pasa a ser *Perforante*. La cobertura la sustituyen los obstáculos, que bloquean la visión (§14).

### 7.3 Propiedades

- **Estallido:** afecta también a las casillas adyacentes al objetivo, tanto a enemigos como a aliados. Solo la casilla objetivo necesita alcance y visión, y cada figura se ve afectada una sola vez.
- **Largo alcance:** un arma cuerpo a cuerpo llega hasta 2 casillas, siempre que haya visión.
- **Perforante N:** ignora N ▲ del defensor. Los valores se suman.
- **Estado al impactar:** si el ataque inflige al menos 1 ♥ después de la defensa, el objetivo sufre el estado indicado.

Los efectos de área actuales (3×3 de *Bola de fuego*, la línea de un aliento…) se escriben como propiedades o como texto de la habilidad.

### 7.4 Línea de visión y contar casillas

- **Visión:** hay visión si se puede trazar una recta desde cualquier esquina de la casilla del atacante hasta cualquier esquina del objetivo sin cruzar muros, puertas cerradas, obstáculos ni figuras.
  - Si la recta recorre el borde de una casilla bloqueada, la visión queda cortada.
  - Si solo toca su esquina, no.
- **Adyacencia:** las casillas adyacentes siempre se ven. Dos casillas separadas por una puerta **no** son adyacentes.
- **Contar casillas:** para el alcance y los efectos «a N casillas» se cuenta ignorando el terreno que no sea obstáculo. No se cuenta a través de puertas, y no hace falta visión salvo que el efecto la pida.

## 8. Estados

Una figura no puede tener dos veces el mismo estado.

| Estado | Efecto | Cómo se quita |
|---|---|---|
| **Envenenado** | Al empezar su turno, prueba de Fuerza; si falla, sufre 1 ♥. | Superar la prueba. |
| **Ardiendo** | Al empezar su turno sufre 1 ♥. | Prueba de Instinto al final de su turno, o pisar agua. |
| **Inmovilizado** | No puede mover ni comprar movimiento. | Prueba de Fuerza al final de su turno. |
| **Aturdido** | Su próximo turno tiene **1** acción, no 2. | Se quita al terminar ese turno. |
| **Debilitado** | Tira 1 dado de potencia menos al atacar. | Prueba de Voluntad al final de su turno. |
| **Escudado N** | Absorbe N ♥ después de la defensa. | Se gasta, o expira cuando dice la carta. |
| **Bendecido** | +1 Carmesí en su próximo ataque. | Al atacar. |
| **Provocando** | Los monstruos que puedan atacarle deben elegirle a él. | Cuando dice la carta. |

- **Monstruos:** fallan todas las pruebas. Por eso, en ellos un estado dura hasta el final de su siguiente activación.
- **Héroes derribados:** no pueden recibir estados, y al caer descartan los que tenían.

## 9. Pruebas de atributo

- **Tirada:** Acero + Obsidiana. Se supera si los ▲ son **iguales o menos** que el atributo.
- **Probabilidad de éxito** con las caras propuestas:

  | Atributo | 1 | 2 | 3 | 4 | 5 |
  |---|---|---|---|---|---|
  | Éxito | 17 % | 44 % | 72 % | 94 % | 100 % |

  Con 5, la prueba no se puede fallar. De momento solo Eldric tiene un 5 (Sabiduría), y ningún estado se quita con Sabiduría, así que se deja así.
- **Quién hace pruebas:**
  - los **heraldos** tienen atributos y hacen pruebas como los héroes;
  - los monstruos normales y los familiares fallan siempre.
- Lo que modifica «dados de defensa» no afecta a las pruebas, salvo que lo diga.

## 10. Equipo

Límites de lo equipado a la vez:

| Tipo | Límite |
|---|---|
| **Manos** | 2 iconos de mano en total. Un arma a dos manos ocupa ambas. |
| **Armadura** | 1. Sus dados se suman a la defensa. |
| **Abalorio** | 2. |
| Sin icono | Sin límite. |

- **Armas:** definen los dados de ataque (Marfil más lo que indique la carta), si son de cuerpo a cuerpo o a distancia, sus efectos ✦ y sus propiedades.
- **Objetos no equipados:** se llevan en la mochila, pero no funcionan.
- **Equipar:** solo en el paso 2 del turno (§4) y en la fase de campaña.

En los datos son cinco sitios: arma, mano secundaria, armadura y dos abalorios. El catálogo, los efectos y su importador están en [OBJETOS.md](OBJETOS.md).

Las dos manos se cumplen para todos los héroes desde las especializaciones: al equipar un arma a dos manos, lo que hubiera en la otra pasa a la mochila, y al revés.

## 11. Daño, derrota y derribo

- **Monstruo** con daño igual o mayor que su Vida: sale del tablero.
- **Héroe** con daño igual o mayor que su Vida: queda **derribado**.
  - Su daño y su fatiga suben al máximo, y descarta sus estados.
  - Se sustituye por una ficha. La ficha no bloquea el paso ni la visión y es inmune a ataques.
  - El Hueco roba 1 Presagio.
  - Si cae durante su propio turno, el turno termina.
- **Levantarse:** es la única acción de un héroe derribado y gasta todo su turno.
  - Tira 2 Carmesí: recupera tanto daño como ♥ saque y tanta fatiga como ✦ saque.
  - Vuelve a la casilla de su ficha. Si está ocupada, va a la casilla libre más cercana.
- **Reanimar:** un héroe adyacente hace la misma tirada por el derribado, que actúa con normalidad en su siguiente turno.
- **Curación:** cualquier curación de al menos 1 levanta también a un héroe derribado, por ejemplo una poción o *Luz sanadora*.

## 12. Búsqueda y botín

- **Fichas de búsqueda:** cofres, barriles y sarcófagos pasan a ser fichas de búsqueda.
  - *Buscar* revela una, adyacente o en la casilla propia, y roba 1 carta del **mazo de botín**.
  - Cada carta trae un objeto de un solo uso o equipable y un **valor en oro** para la campaña.
  - Cada mapa dice de qué **bolsa** sale su cofre. Lo que se saca de la bolsa de un acto no vuelve hasta agotarla o cambiar de acto.
  - También puede salir oro, un suceso, nada o una carta del mercado del acto. Esa carta no se cambia por oro al terminar: es del grupo.
- **Fichas únicas:** las define la misión: llaves, sellos u objetivos.
- **Cofre trampa:** se conserva. *Buscar* lo detecta igual que ahora.
- **Fichas de objetivo:**
  - se recogen y se sueltan con una acción especial, en la casilla propia o en una adyacente;
  - solo una figura puede llevar cada ficha;
  - si quien la lleva cae, la ficha se queda en su casilla.

## 13. Puertas

- **Abrir o cerrar:** una acción, para héroes y para monstruos.
- **Puerta cerrada:** no deja pasar ni ver, y rompe la adyacencia.
- **Puertas con cerrojo y rejas selladas:** no se abren con la acción normal, sino con la regla de la misión (como hoy los sellos y la reja).
- **Barricada** (`EncounterDef.bulwark`; hoy, la barbacana de Caladen): tiene vida y no se abre. Héroes, familiares y guardias la cruzan, y ven a través desde las casillas contiguas. Los enemigos la golpean con su propio ataque desde una casilla contigua, contra 3 ▲ fijos, y no pasan hasta que cae. Nadie ataca cuerpo a cuerpo a través de ella.
- **Pretil** (`MapDef.parapets`): donde lo hay, un empujón no tira a nadie por el borde.

## 14. Terreno

| Terreno | Regla | En los mapas actuales |
|---|---|---|
| **Obstáculo** | Bloquea el movimiento y la visión. | Pilar, estatua, escombros, brasero, sarcófago, trono. Hoy dan cobertura; pasan a bloquear. |
| **Agua** | Cuesta 2 puntos entrar. Apaga *Ardiendo*. | La galería y la cisterna (ya existe). |
| **Foso** | Al entrar: 2 ♥ y fin del movimiento. Dentro solo se ve y se es visto desde casillas adyacentes. Salir es una acción especial que lleva a la casilla libre adyacente más cercana. No se puede saltar. | Nuevo, para el editor. |
| **Lava** | Al entrar: 1 ♥. Quien **termina su turno** en lava queda derrotado. Un héroe derrotado así deja su ficha en la casilla sin lava más cercana. | Nueva. Encaja en las Forjas. |
| **Muro** | Infranqueable. | Igual que ahora. |

## 15. Monstruos

- **Grupos:** los monstruos se colocan y se activan por **grupos** del mismo tipo. El Hueco activa un grupo entero antes de pasar al siguiente, y está obligado a activarlos todos.
- **Comunes y capitanes:** cada tipo tiene dos versiones. El capitán se distingue en el tablero con un aro y brasas rojas.
- **Activación:** cada monstruo hace **2 acciones** (mover, atacar, acción propia, puerta, especial), con **un solo ataque** como máximo. Una acción propia que ataca cuenta como ese ataque.
- **Tamaño del grupo:** depende del número de héroes y va en los datos del monstruo, `group: { 2: [comunes, capitanes], 3: [...], 4: [...] }`.
- **Acto I y Acto II:** cada monstruo tiene dos fichas de valores. Desde el Acto II se usa la segunda: los monstruos tienen 2 de Vida más y 1 dado de poder más en sus ataques (ámbar a distancia, carmesí el resto); los heraldos, 4 de Vida base más y también 1 dado de poder más.
- **Ficha propia:** un monstruo puede traer sus cuatro caras escritas (común y capitán, Acto I y II) en `sheet`: Vida, dados de defensa, dados de poder, lo que compra una ✦ (daño o alcance) y sus capacidades. Con ficha propia no se aplican los bonos generales de capitán ni de Acto II. La llevan el Arquero Goblin y el Barghest.
- **Capacidades de ficha:** *Aullido* (acción: cada héroe a 3 casillas o menos prueba Voluntad y, si falla, sufre 1 de fatiga), *Depredador nocturno* (1 dado de ceniza más en defensa contra un héroe no adyacente), *Cobarde* (no gasta ✦ si no tiene un capitán o un heraldo a 3 casillas o menos) y *Escurridizo* (atraviesa casillas con héroes).
- **Monstruos grandes:** ocupan varias casillas.
  - Mueven como si ocuparan solo una (a elección del Hueco) y al terminar se recolocan con cualquier orientación que quepa.
  - Solo cuenta como «entrada» la casilla final.
  - El foso y la lava solo los afectan si **todas** sus casillas lo son.
- **Bestiario ampliado:** las 40 criaturas y los 7 jefes de la ampliación añaden avisos en el suelo, zonas que caducan y cartas propias; sus fichas, en [art/bestiary](art/bestiary/README.md), y cómo encajan en estas reglas, en [BESTIARIO.md](BESTIARIO.md).
- **Encuentros según el lugar:** un mapa puede pedir un grupo por escenario en vez de nombrar cada monstruo (`muster`). El grupo se forma con un tope de amenaza de 8, 11 o 14 para 2, 3 o 4 héroes.

Correspondencia con los enemigos actuales:

| Actual | Pasa a |
|---|---|
| Guardia Hueco, Arquero de Tumba, Cultista Ceniciento | Grupos con común y capitán. |
| Bruto de la Cripta | Monstruo grande de 1×2, con común y capitán. |
| Acólito | Grupo invocable. |
| Varkhul, Brannoc, Seradyn | **Heraldos** (§17). |

## 16. El Hueco y los Presagios

El Hueco es el bando enemigo. Lo juega la IA de utilidad actual, ampliada para que también decida qué Presagios jugar.

- **Mazo:**
  - Hay 15 Presagios básicos.
  - Mano inicial: tantas cartas como héroes.
  - Roba 1 al empezar su turno y 1 cada vez que derriba a un héroe.
  - La mano no tiene límite. Cuando se agota el mazo, se baraja el descarte.
- **Mano oculta:** el servidor la censura, igual que hoy la niebla de guerra, y los clientes solo saben cuántas cartas tiene.
- **Cómo se juega una carta:**
  - Cada carta dice en qué momento se juega y no tiene coste.
  - No se pueden jugar dos cartas con el mismo nombre sobre el mismo objetivo por la misma condición.
- **Tipos** (las cartas concretas, con nombres y textos propios, se escriben en el Hito 04):
  - **Hueste:** refuerza a los monstruos (acción extra, más dados, refuerzos).
  - **Insidia:** trampas que los héroes evitan con una prueba de atributo.
  - **Maleficio:** fatiga, estados y repeticiones de tiradas.
- **Campaña:** el Hueco gana XP y compra Presagios de nivel 1, 2 o 3.
  - Cada carta cuesta tantos XP como su nivel.
  - Para comprar una de nivel 2 hacen falta 2 de nivel 1 de ese tipo.
  - Para una de nivel 3 hacen falta 3 cartas de ese tipo.
  - Hay también Presagios **universales** sin requisito.
  - Antes de cada misión, la IA puede apartar cartas, pero el mazo nunca baja de 15.

## 17. Heraldos

- **Qué son:** los jefes actuales, con nombre propio.
- **Reglas:**
  - Son monstruos a todos los efectos y cada uno forma su propio grupo.
  - Además tienen **atributos** y hacen pruebas.
  - Sus valores dependen del número de héroes y del acto.
- **Lo que conservan:** las fases (defensiva y enfurecido), los peligros anunciados y las invocaciones. Todo eso es texto de su carta y, por la regla de oro, manda.
- **Reliquias:** un heraldo puede llevar una reliquia del Hueco (§20.5).

## 18. Familiares

- **Qué son:** criaturas que otorga una carta de especialización. La única que hay, el *Servidor de hollín*, sigue las reglas de marca en el tablero (§19), no las de esta sección.
- **Activación:** se activan una vez en el turno de su héroe, antes o después de sus acciones, sin interrumpirlas.
- **Qué hacen:** mueven según su Velocidad y hacen lo que diga su carta.
- **Familiar normal:**
  - No bloquea el paso ni la visión, ni se le puede atacar.
  - Trata todo terreno, salvo los obstáculos, como agua.
- **Familiar «figura»:**
  - Bloquea el paso y la visión, y se le puede atacar.
  - Sufre el terreno y los estados.
  - Falla las pruebas.
  - Si cae, sale del tablero.
- **Guardias** (`EncounterDef.levy`; hoy, los de Caladen): no son familiares de una carta, sino gente a las órdenes del grupo. Cuentan como héroes para los enemigos. Una vez por ronda, al acabar el turno de un héroe, su jugador los mueve y ataca con todos, o lo deja para después de otro héroe. Quien cae no se reanima.

## 19. Especializaciones

Cada arquetipo tiene **tres especializaciones** y cinco héroes (Silvia, Dorrin, Íñigo, Manveth y Martiño) tienen la suya, que nadie más puede elegir. La especialización se elige en la entrada de la primera mazmorra, se puede cambiar hasta que se resuelve la primera misión y dos héroes del grupo no pueden compartirla. Cada una da:
- **equipo inicial**, que no se intercambia y se revende por 25;
- una **carta inicial** gratuita;
- un mazo de cinco cartas que se compran con XP en el campamento: dos de 1, dos de 2 y una de 3.

En la mazmorra el héroe juega su carta inicial, la de cada objeto de su equipo inicial que lleve puesto, las que haya comprado y su heroica. En una partida suelta lleva el conjunto fijo de su ficha.

| De | Especialización | Idea | Equipo inicial | Inicial | 1 XP | 2 XP | 3 XP |
|---|---|---|---|---|---|---|---|
| Guerrero | **Segador de la Guardia** | Dos hojas cortas, pasos medidos y varios enemigos a la vez. | Sable de la Guardia, Hoja corta de la Guardia | *Paso de acero* | *Ritmo de hierro*, *Golpe desgarrador* | *Finta cenicienta*, *Embestida* | *Danza de la brecha* |
| Guerrero | **Bastión del Hierro** | Cubre a los suyos y sostiene el frente. | Espada del Umbral, Escudo del centinela | *Formación de guardia* | *Punto firme*, *Intercepción* | *Escolta de acero*, *Último bastión* | *Muralla itinerante* |
| Guerrero | **Quebrantador** | Cambia protección por daño y remata en círculo. | Hacha de doble filo | *Pulso salvaje* | *Cuerpo curtido*, *Hacha giratoria* | *Impacto de ruptura*, *Golpe del verdugo* | *Fulgor del último aliento* |
| Mago | **Artífice de Sellos** | Prepara el suelo antes de que empiece la pelea. | Báculo de las Brasas | *Trazar el sello* | *Resonancia latente*, *Bola de fuego* | *Cierre del umbral*, *Infierno* | *Convergencia* |
| Mago | **Custodio de las Cenizas** | Lo que cae alimenta a un servidor de hollín. | Vara de escarcha, Relicario de ceniza | *Recoger vestigios* | *Servidor de hollín*, *Esquirla de hielo* | *Velo de restos*, *Prisión glacial* | *Pacto del rescoldo* |
| Mago | **Geómetra del Velo** | Clava un ancla y dobla el espacio a su alrededor. | Vara de tormenta, Orbe del Velo | *Punto de anclaje* | *Eco de posición*, *Teletransporte* | *Pliegue del espacio*, *Ventisca* | *Cámara imposible* |
| Explorador | **Vigía del Umbral** | Lee el terreno y lo domina a distancia. | Arco de Velmorra | *Rastro leído* | *Puesto elevado*, *Doble disparo* | *Disparo de contención*, *Disparo perforante* | *Dominio del terreno* |
| Explorador | **Tejedor de Penumbras** | Pelea desde sombras que teje sobre el tablero. | Hachuela del camino, Cristal de humo | *Huella velada* | *Borde umbrío*, *Hoja envenenada* | *Desliz del velo*, *Golpe en la sombra* | *Eclipse táctico* |
| Explorador | **Buscavetas** | Herramientas, trampas y la ocasión justa. | Dagas gemelas, Herramientas de veta | *Manos rápidas* | *Trampa de paso*, *Retirada ágil* | *Ángulo favorable*, *Cuchillos arrojadizos* | *Botín calculado* |
| Sanador | **Mediador del Rescoldo** | Enlaza a un aliado con quienes ya no están. | Cayado de los cuervos, Relicario de piedra | *Señal del rescoldo* | *Memoria de los vivos*, *Purificación* | *Guía del umbral*, *Plegaria reparadora* | *Círculo de memoria* |
| Sanador | **Guardaluz** | Protección directa y un refugio que camina. | Maza ligera, Escudo solar, Lámpara de latón | *Luz de refugio* | *Vigilia*, *Escudo divino* | *Mano firme*, *Égida radiante* | *Santuario móvil* |
| Sanador | **Cronista del Eco** | Lleva el compás: el grupo se mueve con él. | Maza ligera, Salterio del eco | *Compás de marcha* | *Respuesta al motivo*, *Bendición* | *Cambio de cadencia*, *Plegaria reparadora* | *Coro del rescoldo* |
| Dorrin | **Herrero del Alba** | Cura, prende y golpea sobre lo que arde. | Martillo votivo | *Luz sanadora* | *Escudo divino*, *Juicio* | *Fuego sagrado*, *Temple del horno* | *Martillo del mártir* |
| Íñigo | **Jornalero de la Siega** | Llama a todos a su alrededor y siega de una pasada. | Hacha de doble filo | *Desafío* | *Hacha giratoria*, *Golpe desgarrador* | *Golpe del verdugo*, *La última gavilla* | *Golpe demoledor* |
| Manveth | **Último Parroquiano** | Entra, pincha y sale; las risas levantan al grupo. | Dagas gemelas | *Retirada ágil* | *Hoja envenenada*, *Detectar trampas* | *Cuchillos arrojadizos*, *Invita la casa* | *Golpe en la sombra* |
| Martiño | **Caballero Gris** | Aguanta por los que faltan y cuida de los que quedan. | Espada del Umbral, Escudo del centinela | *Postura protectora* | *Desafío*, *Intercepción* | *Embestida*, *Pasar lista* | *Último bastión* |
| Silvia | **Mareante** | Control a distancia. | Tinta de marea | *Resaca* | *Rompiente*, *Agua viva* | *Vorágine*, *Piel de tormenta* | *Mordisco del leviatán* |
| Silvia | **Pielmarcada** | El dragón pelea cuerpo a cuerpo. | Tinta del dragón | *Piel de escamas* | *Zarpazo de sal*, *Rompiente* | *Piel de tormenta*, *Vorágine* | *Abrazo del dragón* |

**Presupuesto de XP.** El mazo entero cuesta 9. Cada misión principal da 1 XP a cada héroe, se gane o se pierda, y una campaña tiene nueve: antes de la última hay 8 para gastar. Nadie lo compra todo, y la carta de 3 XP retrasa las demás. Las escaramuzas no dan XP. El XP no gastado se guarda.

**Cuatro cosas distintas.** El *XP* compra cartas, una vez, en el campamento. La *fatiga* se paga cada vez que se juega una carta que la pida (§6). La *fatiga opcional* se gasta en mover o levantarse (§5). El *oro* compra objetos en el mercado (§20.4).

**Tipos de carta.**
- **Acción:** gasta una de las dos del turno.
- **Sin acción:** solo fatiga, una vez por turno. Hay que jugarla antes de agotar las acciones y el movimiento, porque ahí se cierra el turno (§4).
- **Pasiva:** siempre activa. No se juega ni gasta nada.
- **Reacción:** responde sola en su momento, una vez por ronda, y paga entonces su fatiga. El jugador puede reservarla para que no responda, y soltarla después, sin coste. Una reacción nunca provoca otra.

**Marcas en el tablero** (sellos, anclas, penumbras, trampas, santuarios, servidor de hollín…). Todas dicen cuánto duran y cuántas puede haber. Al poner una de más desaparece la más antigua. Se colocan en casillas libres a la vista y respetan la altura. Se borran al caer su dueño, al cambiar de tramo o al acabar su ronda; si el jugador se desconecta, siguen su cuenta. No bloquean el paso ni la vista, y no atraviesan paredes ni puertas cerradas. Las casillas que marcan los monstruos (§15) son otra cosa: no pueden elegir a un héroe oculto en una penumbra, pero sí alcanzarlo si ya estaban puestas.

**Dos armas.** Cada una ataca con su propia carta y gasta su acción: nunca se suman los dados de las dos.

**Las ✦** se gastan una sola vez cada una, en este orden: daño, Perforante, estado y cura de la carta. Solo las que sobran sirven para *Letanía de guerra*.

**Clases anteriores.** Las ocho clases del Hito 05 (Baluarte, Verdugo, Saeta, Rastreadora, Piromante, Criomante, Custodia y Penitente) ya no se eligen. Al abrir una campaña guardada, cada héroe pasa a su especialización, conserva las cartas compradas que sigan en el mazo nuevo y recupera el XP de las demás. No se pierde equipo ni oro. Detalle en [especializaciones/INFORME.md](especializaciones/INFORME.md).

## 20. Campaña

### 20.1 Estructura

1. Introducción.
2. 3 misiones del Acto I.
3. Interludio.
4. 3 misiones del Acto II.
5. Final.

Son 9 misiones en total.

- **Ramas del Acto I:** cada misión del Acto I abre una de **dos** misiones del Acto II, según quién la ganara. Una misión del Acto I que no se jugó cuenta como ganada por el Hueco.
- **Interludio y Final:** hay dos versiones de cada uno. Se juega una u otra según quién haya ganado al menos 2 de las 3 misiones del acto.
- **Contenido:** en total hay 14 misiones y 25 tramos. Las tres mazmorras actuales son 3 de esos tramos, y los otros 22 mapas ya están diseñados en [MISIONES.md](MISIONES.md).

### 20.2 Perder una misión

Perder ya **no** obliga a repetirla: la campaña sigue, el Hueco cobra su recompensa y las ramas cambian. *Esto sustituye al reintento actual.*

### 20.3 Paso entre tramos

- **Se conserva:** el daño y los estados.
- **Se recupera:** toda la fatiga y la heroica.
- **Derribados:** se levantan gratis.
- **Botín:** se conserva, también el ya usado.
- **El Hueco:** conserva su mano.

### 20.4 Fase de campaña

Se juega después de cada misión, no después de cada tramo.

1. **Botín a oro.** Se suma el oro de todas las cartas de botín conseguidas, aunque se hayan usado, y las cartas vuelven al mazo.
2. **Descanso.** Los héroes se curan del todo y los estados se descartan. El Hueco baraja su mazo.
3. **Recompensas.** Cada héroe y el Hueco ganan 1 XP, y el ganador recibe además la recompensa de la misión.
4. **Gastar XP.**
   - Los héroes compran cartas de su especialización (§19).
   - El Hueco compra Presagios.
   - El XP es de cada uno y no se reparte. Se puede ahorrar.
5. **Mercado.** Se muestran 1 objeto por héroe, más 1, del mazo de mercado del acto en curso.
   - El oro es común al grupo.
   - Se venden unidades: dos copias son dos ventas.
   - Se puede comprar lo que se pague.
   - **Reventa:** a la mitad del precio, redondeando a la baja al múltiplo de 25; el equipo inicial se revende por 25.
   - Los objetos se pueden intercambiar libremente entre héroes.
6. **Siguiente misión.** La elige el ganador de la anterior; si ganó el Hueco, la elige la IA.
7. **Viaje.** Cada tramo de ruta en el mapa de la campaña tiene iconos. Por cada icono se roba un **evento de viaje**.
   - Lo que se sufre en un evento se lleva a la misión.
   - Las elecciones las vota el grupo.

### 20.5 Reliquias

- **Cómo se consiguen:** solo como recompensa de una misión. No se compran ni se venden.
- **Dos caras:** cada reliquia tiene una cara para los héroes y otra para el Hueco.
- **En manos del Hueco:**
  - cada una dice quién la lleva: un heraldo, un grupo de monstruos o el encuentro entero, y nadie lleva dos;
  - como mucho 2 por misión en el Acto I y 3 en el Acto II, y una menos si el grupo viene de dos derrotas seguidas;
  - si su portador cae, o el último del grupo, o el último capitán o heraldo en la del encuentro, deja de funcionar durante esa misión, pero el Hueco la conserva.
- **Un solo dueño:** si la que daba la misión ya la tiene alguien, se entrega la que guardaba para el otro bando.
- **Recuperarlas:** en las misiones que lo dicen, si cae quien la llevaba, los héroes se la quedan al ganar.

### 20.6 Acto II

Al terminar el Interludio:
1. Los monstruos y heraldos pasan a sus valores de Acto II.
2. Se ofrece **todo** lo que queda del mercado del Acto I para comprarlo.
3. Después, el mercado del Acto I se retira y entra el del Acto II.

### 20.7 Guardado

- **Qué se guarda en el punto de control:** XP, oro, clases, habilidades, equipo, reliquias, el mazo del Hueco, el registro de ganadores y la misión actual.
- **Dónde:** en el navegador. El libro se juega en local; las salas en línea juegan mazmorras sueltas hasta que el libro pase al servidor.
- **Campañas antiguas:** las guardadas con el sistema de niveles no se migran. Se avisa y se descartan. Al abrir el juego, una partida local de esa campaña se borra con un aviso. El servidor ya no lee `aoth.sqlite`: deja el archivo intacto y avisa en el registro si existe.

## 21. Juego épico

Sirve para jugar una misión suelta con personajes ya avanzados.

| Nivel | Héroes | Hueco |
|---|---|---|
| Básico | Partida normal. | Partida normal. |
| Avanzado | 3 XP en habilidades y 150 de oro de mercado del Acto I por héroe; el oro se puede juntar. | 4 XP en Presagios. |
| Experto | 6 XP y 250 de oro de mercado del Acto I o II. | 8 XP en Presagios y valores de Acto II. |

## 22. Huecos respecto al juego actual

| Regla | Hoy (GDD) | Cambio | Hito |
|---|---|---|---|
| Dados | 5 dados propios, alcance fijo, crítico y precisión | 6 dados en 3 familias, alcance en la tirada, brasas, sin crítico | 03 |
| Cobertura | +1 dado de acero | Desaparece; los obstáculos bloquean la visión | 03 |
| Habilidades | Recargas en rondas | Fatiga, Aliento y cartas que se agotan | 03 |
| Movimiento | Sin cortar esquinas | Diagonales siempre y movimiento extra con fatiga | 03 |
| Acción *Descansar* | No existe | Nueva | 03 |
| Acción *Defender* | Existe | Pasa a ser habilidad de clase | 03 |
| Atributos y pruebas | No existen | Nuevos | 03 |
| Estados | 8, resueltos en la fase de entorno | Resueltos en el turno de quien los sufre, con pruebas; *Congelado* pasa a *Inmovilizado* | 03 |
| Derribo | Revivir | *Levantarse* y *Reanimar* con tirada; el Hueco roba al derribar | 03 |
| Propiedades | Áreas definidas a mano | Estallido, Largo alcance y Perforante | 03 |
| Terreno | Agua; obstáculos con cobertura | Obstáculo, foso y lava | 03 |
| Puertas | Interactuar | Acción de puerta; también la usan los monstruos | 03 |
| Equipo | Arma, mano secundaria y abalorio | Manos, armadura y abalorios; intercambio al mover | 03 |
| Búsqueda | Botín fijo por cofre | Mazo de botín con valor en oro | 03 |
| Grupos de monstruos | Enemigos sueltos, despiertos por área | Grupos con común y capitán, tamaño por héroes, 2 acciones y 1 ataque | 04 |
| Monstruos grandes | No existen | Bruto y jefes | 04 |
| Presagios | No existen | Mazo, mano oculta e IA que juega cartas | 04 |
| Heraldos | Jefes | Con atributos, valores por héroes y acto, y reliquia | 04 |
| Objetivos de misión | Victoria al matar al jefe; derrota con todos caídos | Objetivos de los dos bandos y tramos | 04 |
| Fase de entorno | Existe | Desaparece | 04 |
| Progresión | Un nivel por mazmorra y +1 dado o −1 de recarga | XP, clases, oro, mercado, reventa y reliquias | 05 |
| Estructura de campaña | 3 mazmorras lineales y reintento | 9 misiones, ramas, actos, Interludio, Final y viaje | 05 |
| Juego épico | No existe | Niveles de poder | 05 |

**Tras el Hito 03.** Ya funcionan: dados, cobertura, fatiga y *Descansar*, diagonales, atributos y pruebas, estados, *Levantarse* y *Reanimar*, y el terreno (obstáculos, foso y lava). Quedan para más adelante: Estallido con fuego amigo, puertas que abren los monstruos, el equipo por manos y armadura con intercambio, el mazo de botín con oro, y que el Hueco robe una carta al derribar a un héroe (necesita los Presagios del Hito 04). *Defender* ya no existe como acción general; la protección de Kael vive en sus cartas.

**Tras el Hito 04.** Ya funcionan: grupos con común y capitán y tamaño según los héroes, activación por grupos con 2 acciones y un ataque, el Bruto como monstruo grande de 1×2, los 15 Presagios básicos con mano oculta y la IA que los juega, los heraldos con atributos y Vida por héroe, el reloj de cada misión, la derrota al final de la ronda y la retirada de la fase de entorno. Quedan para el Hito 05: valores de Acto II, reliquias, Presagios de nivel 2 y 3 y la compra entre misiones. El robo al derribar ya funciona.
**Tras el Hito 05.** Ya funcionan: las ocho clases con su mazo, XP por héroe y del Hueco, oro del botín, mercado de dos actos con compra y reventa, Presagios de nivel 1 a 3 que el Hueco compra con su XP, reliquias de dos caras y premio del ganador, Acto II tras el Interludio y juego épico. Después se añadieron El Bosque de Ceniza Fría (I-3) los dos Interludios, La Bóveda del Relicario y La Brecha de Brasal, las dos misiones de las Calderas, Las Minas del Lingote (II-1a) y La Fundición Desatada (II-1b), El Scriptorium Sumergido (II-2a), La Procesión de los Huecos (II-2b), La Torre del Vigía (II-3a), El Puente de Raíces (II-3b) y los dos Finales, El Último Fuego y El Trono Vacío, con figuras suplentes; ver las notas en MISIONES. La campaña lineal antigua por niveles ya no existe (§20.7): el libro es la única campaña. Detalle en [INFORME-HITO-05.md](INFORME-HITO-05.md).

## 23. Hitos propuestos

### Hito 03 — Núcleo de reglas

**Qué entra.** Todo lo marcado como «03» en §22:
- en `types.ts`: dados, símbolos, estados, equipo, fatiga y atributos;
- `dice.ts`, `engine.ts` y `pathfinding.ts` (diagonales y visión por esquinas);
- `map.ts`: obstáculos, foso y lava;
- contenido: héroes, armas y botín;
- render de los dados nuevos (`DIE_STYLE` y `drawSymbol`);
- *Cómo jugar* y los textos en inglés.

**Hecho cuando:**
- Hay pruebas unitarias de la tabla de dados, de la visión (borde frente a esquina), de los límites de fatiga, de las pruebas de atributo, de *Levantarse* y de cada terreno.
- `pnpm simulate` ha reajustado el balance.
- Las tres E2E actuales pasan con las reglas nuevas.

### Hito 04 — El Hueco

**Qué entra:**
- grupos de monstruos y activación por grupo;
- capitanes;
- monstruos grandes;
- Presagios: 15 básicos y la IA que los juega;
- mano oculta en `redact.ts`;
- heraldos;
- objetivos por misión y tramos;
- retirada de la fase de entorno.

**Hecho cuando:**
- Hay pruebas de la censura de la mano, de los tamaños de grupo de 2 a 4 héroes y de la ocupación de los monstruos grandes.
- Hay una E2E en la que el Hueco gana una misión por objetivo.

### Hito 05 — Campaña completa

**Qué entra:**
- 8 clases con sus mazos;
- XP, oro, mercado de dos actos, reventa y reliquias;
- Presagios de nivel 1 a 3;
- estructura de 9 misiones con ramas;
- viaje y eventos;
- juego épico;
- guardado nuevo;
- **6 misiones nuevas**, más las 2 versiones de Interludio y las 2 de Final.

**Hecho cuando:**
- Hay una campaña simulada completa por las dos ramas.
- Hay una E2E de una fase de campaña con compra, reventa y elección de misión.

### Riesgos

- **Contenido.** Los mapas, los personajes y el arte de las misiones ya están diseñados en [MISIONES.md](MISIONES.md); falta pasarlos a datos. Siguen pendientes unas 120 cartas: habilidades, botín, mercado, Presagios, reliquias y eventos.
- **Balance.** El sistema de dados cambia por completo y el simulador es la única medida hasta que haya pruebas con personas.
- **Guardados.** Las campañas guardadas con el sistema actual dejan de valer (§20.7).
- **Derrota.** Resuelto en el Hito 04: el reloj de cada misión y los Presagios devuelven la derrota (ver el informe).
- **Propiedad intelectual.** Al escribir las cartas del Hito 05 hay que respetar §0. Se adapta la mecánica, nunca el texto ni los nombres.
