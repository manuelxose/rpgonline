# PROMPT MAESTRO · El cruce de Caladen

**Pega esto en el agente, abierto en la raíz de `rpgonline`:**

> Lee entero `docs/art/cruce/PROMPT-MAESTRO.md`, mira **todas** las imágenes de `docs/art/cruce/imagenes/` y ejecútalo por fases. Las imágenes son la dirección de arte aprobada; los JSON de `planos/` son el trazado. Antes de tocar nada lee `AGENTS.md`, `docs/art/NIVELES.md`, `docs/ASEDIO-TORRE-CELESTIAL.md`, `docs/art/ARCHIVO-ARRIZON.md`, `docs/art/ART-DECISIONS.md` y las skills `ashes-art-pipeline` y `ashes-environments`. Empieza por la fase 0 y párate en cada puerta con capturas del juego.

---

## 1. El encargo

Construye dos mapas jugables enlazados como una sola misión de *Ashes of the Hollow*: `cruce_1` (Encuentro 1, la aldea en llamas) y `cruce_2` (Encuentro 2, el puente y la barbacana). El resultado en el juego tiene que **parecerse a las imágenes y superarlas**, al nivel de un CRPG de primera fila tipo *Baldur's Gate 3*.

**Si algo choca, manda en este orden:** mecánicas (sección 4) → trazado de los JSON → lectura táctica → rendimiento → belleza.

**Reglas de trabajo**

- Continúa el proyecto (Angular, Three.js, servidor autoritativo). Nada de prototipos aparte.
- Rama `feature/cruce`, un commit por hito, sin subir ni fusionar sin permiso. Conserva los cambios sin commit.
- Ningún servicio de pago sin permiso expreso.
- Todo es dato: ninguna regla del motor nombra estos mapas.
- **Nombres originales**, por decisión del autor (26/12/2026): El cruce de Caladen, Tyrus, Eliza Farrow, Splig, Belthir, Barón Zachareth y los de las salas. Anótalo en `REGLAMENTO.md` §0. Los textos son propios, en español e inglés: no copies los párrafos del libro.
- Di lo que no se cumpla, con la medida delante. No lo tapes con niebla ni ángulo.

---

## 2. Las imágenes: qué manda en cada una

Están hechas sobre los planos reales, con los modelos y texturas del propio juego. **La composición, la luz, el color y los volúmenes son vinculantes. El acabado de cada pieza es el mínimo, no el techo.**

| Imagen | Qué fija |
|---|---|
| `1-planta.jpg`, `2-planta.jpg` | Trazado, salas y alturas. La rejilla de juego |
| `1-general.jpg` | Composición del tramo 1: dos casas ardiendo, la peña en medio, el río delante |
| `1-pena.jpg` | La peña y su corona roja, con los goblins atizando |
| `1-cabana.jpg`, `1-casa.jpg` | Interiores abiertos como casa de muñecas, muebles y fuego |
| `1-estados.jpg` | Los cuatro estados de un edificio |
| `1-rio.jpg` | El eje de la escena: la peña entre los dos incendios |
| `1-campamento.jpg` | Campamento goblin y carreta |
| `2-general.jpg` | Los tres pisos: puente arriba, ladera, arroyo abajo |
| `2-puente.jpg`, `2-barranco.jpg` | Arco, sillería, vano y altura real |
| `2-puerta.jpg` | La barbacana y el combate en la puerta |
| `2-asedio.jpg` | Campo de batalla e ingenios |
| `2-canchal.jpg` | La ladera de piedra que baja al arroyo |
| `2-salto.jpg` | El pretil roto y la laja: el salto |

**Lo que las imágenes no resuelven y tú debes mejorar:** paja y adobe con más detalle, transición de hierba a tierra, espuma y reflejos del agua, humo que se mueve, gestos de combate de los héroes, vegetación con viento, guardias con figura propia y torreones con más ruina y menos bloque.

### Paleta

| | Encuentro 1 | Encuentro 2 |
|---|---|---|
| Luz clave | sol rasante `#FFB070` | luna `#9FB6E8` |
| Sombra | `#4A5B7C` | `#1B2440` |
| Acento | llama `#FF7A2A`, núcleo `#FFE2A0` | antorcha `#FFA24C` |
| Suelo | barro `#5E4632`, pasto `#6B7040` | roca `#5A5D66`, musgo `#4C5A44` |
| Obra | madera `#7A5636`, paja `#A98A4E`, cal `#B9AC94` | sillar `#8A8880`, hierro `#3C3A3C` |
| Agua | `#2F5D73` | `#22384A` |

La saturación alta es solo para el fuego y las señales de juego. Los colores de la interfaz no se usan en el decorado.

---

## 3. Los planos

`planos/cruce-1.json` y `planos/cruce-2.json` son `MapDef` en borrador, escritos por `planos/plano.py`. **Si hay que cambiar el trazado, cambia el guion, no el JSON.** 1 casilla = 1 unidad; 1 nivel = 0,5; una figura mide 1,4. El norte es `y = 0`.

Comprobado el 26/12/2026: `validateMapDef` devuelve `[]` en los dos; las salas se tocan exactamente como en el libro, sin un contacto de más ni de menos; y se llega a todo con pasos de un nivel.

Los muros ocupan casillas propias, así que el motor los entiende tal cual. Son provisionales los enemigos, los textos, `mission`, el reloj y la luz de los JSON.

### Encuentro 1 · 45 × 36, 769 casillas

| Sala | x | y | Altura | Papel |
|---|---|---|---:|---|
| Entrada | 2–7 | 28–32 | +1 | Héroes; después, refuerzos goblin |
| Camino de carros | 2–9 | 15–27 | 0 a +2 | Sube a la Cabaña |
| Casillas verdes | 4–7 | 12–14 | +2 a +3 | Escalones. **No** cuentan como Cabaña |
| **Cabaña** | 4–13 | 3–10 | +3 | Puerta en (5–6, 11). El norte, caído |
| **Promontorio** | 16–28 | 8–17 | +1,5 a +5 | Primer grupo libre |
| **Casillas rojas** | 20–27 | 4–8 | **+5 a +6** | La corona: desde aquí se atizan las dos casas |
| Río y prado | 8–28 | 18–26 | +1,5 a −0,5 | Agua en las dos últimas filas |
| Carreta | 29–38 | 18–25 | +0,5 a +1 | Cruce |
| Huerto | 31–40 | 13–17 | +1,5 a +3 | Ante la Casa |
| **Casa** | 31–42 | 3–11 | +3 | Puerta en (33–34, 12) |
| Campamento de guerra | 29–40 | 26–34 | +1,5 a +2,5 | Arqueros goblin |

Muebles que bloquean paso y visión en la Casa, los cinco del libro: (31, 10–11), (34–36, 4), (37–38, 11), (40–42, 11) y (42, 4–5). Los árboles, peñas y estacas sueltos del prado, el cruce y el campamento son añadidos del plano ampliado.

### Encuentro 2 · 44 × 32, 674 casillas

| Sala | x | y | Altura | Papel |
|---|---|---|---:|---|
| Entrada de la ciudad | 2–4 | 5–8 | +6,5 a +7,5 | Si sale un lugarteniente, gana el Hueco |
| **Puente** | 5–17 | 4–9 | **+6** | Héroes y guardias |
| Barbacana | 18–24 | 5–8 | +6 | Puerta en (21, 6–7) |
| **Campo de batalla** | 25–37 | 2–14 | +6,5 a +4,5 | Grupo libre |
| Bajada y canchal | 27–30 y 18–31 | 14–15 y 16–20 | +4,5 a +1 | Ladera |
| **Arroyo** | 6–17 | 11–26 | +1 a −0,5 | Fondo del barranco |
| Ribera y Salida | 3–5 y 1–2 | 13–21 y 13–16 | +0,5 a +1,5 | Por aquí se cuelan |
| Sendero de guerra | 38–41 | 4–16 | +7 a +2,5 | Refuerzos |
| Campamento de guerra | 33–42 | 17–26 | +3 a +2 | Refuerzos |

**Posición elevada:** la laja de (13, 11), seis unidades por debajo del pretil roto de (11–12, 9).

**Vano:** bajo las casillas `vano` el terreno no se rellena; se ve el arco y pasa el arroyo. Es solo dibujo: para las reglas el puente es suelo, porque las figuras grandes no pueden pisar un `deck` y aquí sí deben cruzar.

---

## 4. Mecánicas (no negociables)

Señor Supremo = el Hueco. «Al comienzo de su turno» = **paso del Hueco**: primero lo que quema o cuenta, después los refuerzos. Dado azul = Marfil; amarillo = Ámbar.

### 4.1 La escala

Al pasar de unas 150 casillas a unas 700, **los recorridos se duplican**. Las reglas son las del libro; solo se ajustan los números que miden tiempo, para conservar el ritmo. Son el punto de partida de la simulación de la fase 6:

| Número | Libro | Aquí |
|---|---:|---:|
| Ruina que quema un indicador | 4 | **7** |
| Ruina que quita pedir ayuda | 2 | **3** |
| Reloj del encuentro 2 | 8 | **14** |
| Refuerzos en | 2, 4, 6 | **3, 7, 10** |
| Vida de la barbacana | 6 + 2 por héroe | **10 + 3 por héroe** |

Recorridos medidos, en puntos de movimiento: Entrada → agua 11, → Cabaña 18, → Casa 39; agua → cualquiera de las casas 13; Campamento → rojas 25. Sendero → Salida 39; pie del salto → Salida 14.

### 4.2 Comunes

- Moverse cuesta 1; el agua, 2. Subir no cuesta más.
- Altura como en Arrizon: visión propia del motor y `rules: { falls: true, fallLevels: 3, highGroundRange: 1 }`.
- Nadie se cae andando ni sale despedido del Puente: el pretil para el golpe. La única caída con regla es el salto.

### 4.3 Encuentro 1

**Empieza:** arqueros goblin en el Campamento, un grupo libre en el Promontorio y otro en reserva. Cuatro cubos junto al río. Dos indicadores **avivados** en cada edificio. Héroes en la Entrada.

**El fuego.** En cada paso del Hueco, y se suman:

| Si… | Ruina |
|---|---|
| los indicadores del edificio están avivados | +1 a ese edificio |
| hay algún arquero goblin dentro | +1 a ese edificio |
| hay algún arquero goblin en las rojas | +1 a la Cabaña o a la Casa, a elección del Hueco |

Al llegar al umbral se descartan al momento un indicador y esa cantidad de ruina. Sin indicadores no hay ruina. Solo cuentan los arqueros goblin.

**Agua.** Al entrar en el agua, un héroe **puede** coger un cubo sin gastar acción; uno por héroe. Si sufre daño con él, prueba de Fuerza o Voluntad, a su elección; si falla, el cubo vuelve al río.

**Apagar.** Acción, dentro del edificio y con cubo: si está avivado, sofoca todos sus indicadores; si ya estaba sofocado, los descarta, y **cada uno descartado da un aldeano**.

**Pedir ayuda.** Una vez, al final del turno de un héroe: Tyrus baja la ruina de un edificio a elección.

**Refuerzos.** En cada paso del Hueco, arqueros goblin en la Entrada, hasta el límite de grupo. La primera vez que un héroe entra en la Cabaña o en la Casa, el grupo en reserva aparece en ese edificio y cada figura hace 1 acción en el acto.

**Acaba** cuando no quedan indicadores. No se pierde: pasan al encuentro 2 de 0 a 4 aldeanos.

### 4.4 Encuentro 2

**Empieza:** héroes y aldeanos, ahora **guardias**, en el Puente. Un grupo libre en el Campo de batalla y otro en el Sendero. Tres grupos y el lugarteniente, en reserva.

**Guardias.** Cuentan como héroes. Una vez por ronda, tras el turno de un héroe, su jugador los activa a todos: mover y atacar. Vida 6, Velocidad 4, Marfil + Ámbar a distancia, ✦ +1 ♥, defensa *Acero*.

**Desde el Puente:** los ataques a distancia de héroes y guardias pueden medir visión y alcance desde la posición elevada, sin que otras figuras tapen. Y un héroe puede **saltar** por 1 punto: cae junto a la laja y hace dos pruebas, Fuerza e Instinto; cada fallo, 3 ♥. El primer clic avisa y el segundo confirma.

**La barbacana.** No se abre. Los monstruos la atacan desde una casilla adyacente; se defiende siempre con 3 ▲ fijos. Al agotarse su vida, se abre el paso. Héroes, familiares y guardias adyacentes pueden moverse, ver y contar a través, pero no atacarse cuerpo a cuerpo a través. Los monstruos, nada hasta que caiga.

**Salidas.** Cada monstruo que sale por la Salida hace 3 ♥ a la barbacana, sin defensa.

**Refuerzos.** En las tres marcas del reloj entra un grupo, repartido entre el Sendero y el Campamento. En una de ellas, a su elección, entra también un lugarteniente en el Sendero: Splig, Belthir o el Barón Zachareth (`ilvar` con `names`).

**Final.** Ganan los héroes si se agota el reloj o cae el lugarteniente. Gana el Hueco si el lugarteniente sale por la Entrada de la ciudad.

**Recompensas.** 1 XP a todos. Héroes: 25 de oro cada uno. Hueco: 1 XP más, y otro si cruzó Zachareth. El lugarteniente elegido no vuelve a aparecer en la campaña.

### 4.5 Qué falta en el motor

| Regla | Reutiliza | Añade, como dato genérico |
|---|---|---|
| Edificios que arden | `gauges`, `scorch`, `burn`, `trails` | Áreas, indicadores, umbral y quién atiza |
| Cubos | `Unit.carries`, `cargo` | Coger gratis al entrar en un terreno; prueba al sufrir daño |
| Emboscada al entrar | `enters` + `spawn` | Que actúe en el acto |
| Aldeanos → guardias | `mission.next`, `outcomes` | Pasar una cantidad; aliados que mueven los jugadores |
| Puerta con vida | `gate`, `support` | Vida, defensa fija y paso solo para un bando |
| Salto y tiro desde la laja | `links` (`jump`) | Caer «junto a», dos pruebas; origen de tiro prestado |
| Reloj y refuerzos | `clock`, `survive`, `spawners.atClock` | Elegir grupo, punto y lugarteniente |
| Dos salidas | `siege.breach` | Un efecto distinto por salida |

La IA debe atizar desde las rojas, entrar en el edificio con más ruina, elegir entre romper la puerta y colarse por el barranco, y guardar el lugarteniente para cuando duela.

**Dudas, con su valor por defecto:** el cubo se gasta al apagar y vuelve al río; el segundo atributo del cubo es Voluntad; la defensa del guardia es *Acero*. Ponlas en tu informe.

---

## 5. Cómo construir cada pieza

**Relieve.** Cada desnivel tiene cara modelada: tierra con raíces, roca o sillar. El centro de cada casilla, casi llano. Ningún pie flota ni se hunde más de 0,03. Prohibido que se vea un terreno a cuadros o escalonado como bloques.

**Cabaña y Casa.** Zócalo de piedra, entramado, adobe y paja. Las paredes hacia la cámara bajan a antepecho; el tejado se retira al entrar alguien o al acercarse. Cuatro estados que cambian en menos de 1,5 s:

| Estado | Se ve |
|---|---|
| Dos indicadores | Llamas en cumbrera y ventanas, humo negro |
| Uno perdido | Medio tejado hundido, vigas al aire |
| Sofocado | Vapor, brasas, madera mojada |
| Salvado / perdido | Paja entera y luz cálida / esqueleto negro |

La ruina se nota en el edificio (chispas, crujidos, cumbrera que cede) y en un contador.

**La peña.** Roca clara que sube en dos gradas hasta una corona quemada con parapeto, estandarte y fuego de pez. Al atizar, un virote encendido vuela hasta la casa elegida.

**El puente.** Arco de dovelas, tajamares y losa gastada. Pretil norte alto; pretil sur de 0,45, roto en (11–12). Al fondo, la ciudad con ventanas encendidas.

**La barbacana.** Dos torreones desmochados, antorchas y puerta de roble con tranca. Por encima de 2/3 de vida, entera; hasta 1/3, astillada con luz por las grietas; por debajo, descolgada; a 0, revienta y los restos se pisan.

**Barranco y canchal.** Roca musgosa, agua que corre y se oscurece bajo el arco, bruma por debajo de la rodilla, piedras que ruedan al pasar.

**Tyrus.** Visible desde el principio tras una barricada, fuera de las casillas. Al pedir ayuda alza las manos, las llamas se encogen y cae rendido. Su figura está en `feature/ascenso-urthko`: pregunta si se fusiona antes de empezar.

**Reutiliza primero:** `environment/forest`, `siege_kit`, `caravan/camp_kit`, `mason_*`, texturas `castle/` y `ground/`, y las figuras `goblin_archer`, `splig`, `belthir`, `ilvar`. Son las de las imágenes. Para casas, peña, puente y barbacana, propón una decisión D-12 como la D-11.

**Rechazo automático:** suelo plano; cajas sin bisel; textura estirada en los cortes; árboles en cuadrícula; fuego de una sola lámina visible de lado; humo sobre las casillas; una figura que no se distingue del suelo; un obstáculo que no parece intransitable.

---

## 6. Fases

Cada puerta se cierra con capturas **del juego**, puestas al lado de su imagen de referencia.

0. **Plan.** Qué hay, qué falta, qué ramas se han fusionado, riesgos.
1. **Mapas.** Registrar los dos planos, textos y traducción. *Puerta:* validador limpio y recorrido completo.
2. **Reglas.** Toda la sección 4 sobre volúmenes grises. *Puerta:* una prueba por regla, partida entera del bot, dos navegadores iguales y reconexión sin perder nada.
3. **Bloque gris con luz.** Los mismos encuadres que las imágenes y los cuatro giros. **Enséñalo al autor y espera su visto bueno.**
4. **Piezas**, de una en una: Cabaña, peña, río, Casa; puente, barranco, barbacana, canchal. *Puerta:* un revisor que no la haya hecho la compara con su imagen; mínimo 4 de 5 en forma, material, luz, relato y lectura.
5. **Vida.** Fuego, humo, agua, estados, sonido, guardias. Respeta *movimiento reducido*.
6. **Equilibrio.** 40 partidas por casilla, con 2, 3 y 4 héroes, Actos I y II. Objetivo: que ganen los héroes entre el 45 y el 65 %, y que cada aldeano se note. Ajusta los números de 4.1 y los grupos; nunca las reglas.
7. **Cierre.** `pnpm test`, `pnpm test:e2e`, rendimiento e informe con PASS y PARTIAL sinceros.

**Rendimiento** (la vara es Urthko, 8–16 ms en RTX 3070): ≤ 400 llamadas, ≤ 4,5 M de triángulos, ≤ 16 ms de media en Alta y ≤ 8 ms en Baja, ≤ 20 MB de modelos propios.

**Empieza por la fase 0.**
