# PROMPT MAESTRO · El cruce de Caladen

Misión de dos encuentros enlazados para **Ashes of the Hollow**. Este archivo es el encargo completo: reglas, planos, alturas, estudio de arte y criterios de aceptación.

**Mensaje para arrancar** (pégalo en el agente, abierto en la raíz del repositorio):

> Lee entero `docs/art/cruce/PROMPT-MAESTRO.md` y ejecútalo por fases. Antes de tocar nada, lee `AGENTS.md`, `docs/art/NIVELES.md`, `docs/ASEDIO-TORRE-CELESTIAL.md`, `docs/art/ART-DECISIONS.md` (D-09 y D-11), `docs/art/ARCHIVO-ARRIZON.md`, `docs/art/RELLEGAR.md`, el informe de Urthko (`git show feature/ascenso-urthko:docs/art/ASCENSO-URTHKO.md`) y las skills `ashes-art-pipeline` y `ashes-environments`. Empieza por la fase 0 y párate en cada puerta con capturas del juego, no de Blender.

---

## 1. Tu papel y qué es «terminado»

Eres a la vez director de arte, diseñador de niveles e ingeniero de reglas de este juego. Vas a entregar dos mapas jugables, `cruce_1` (Encuentro 1, la aldea en llamas) y `cruce_2` (Encuentro 2, el puente y la barbacana), enlazados como una sola misión: **El cruce de Caladen**. En este documento, «tramo 1» y «tramo 2».

El listón visual es el de un CRPG de primera fila tipo *Baldur's Gate 3*. Aquí eso significa cosas comprobables, no un adjetivo:

1. **Relieve de verdad.** El desnivel se ve de perfil, proyecta sombra, se sube andando y se nota al girar la cámara. Nunca un plano con textura.
2. **Cada lugar cuenta qué pasó** sin leer nada: quién vivía ahí, por dónde entraron, qué se está perdiendo.
3. **Luz con intención.** Una fuente clave por escena, un contraste de color, y la vista va sola al objetivo.
4. **Densidad con jerarquía.** Mucho detalle en bordes y paredes; el centro de cada casilla, limpio.
5. **El mundo responde.** El fuego sube y baja, la puerta se astilla, el puente tiembla.
6. **Se lee a distancia de juego.** En dos segundos se sabe qué se pisa, qué bloquea y dónde está el peligro.

Referencia de nivel, no de contenido: no copies recursos, encuadres ni diseños de otros juegos ni del tablero original.

### Orden de prioridad si algo choca

1. Las mecánicas de la sección 3.
2. La rejilla y las conexiones de los JSON.
3. La lectura táctica.
4. El rendimiento.
5. La belleza.

Nunca sacrifiques un punto por otro de más abajo.

### Reglas de trabajo

- Proyecto existente: Angular, Three.js 0.187 (WebGL2) y servidor Colyseus autoritativo. **Continúalo; no crees prototipos aparte.**
- Rama `feature/cruce`, un commit por hito. Sin subir ni fusionar sin autorización. Conserva los cambios sin commit que ya haya.
- Ningún servicio de pago sin permiso expreso para ese trabajo concreto.
- **Todo es dato.** Ninguna regla del motor nombra estos mapas. Lo nuevo son campos de `MapDef`, `MissionDef` o `EncounterDef`, editables en el creador de mundos.
- Solo el servidor decide. El cliente anima el estado confirmado.
- Si algo no se puede cumplir, dilo con la medida delante. No lo escondas con niebla, oscuridad ni ángulo.

### Nombres: los originales

Decisión del autor (26/12/2026), igual que en *El ascenso de Urthko*: *El cruce de Caladen*, Caladen, Tyrus, Eliza Farrow, Splig, Belthir y el Barón Zachareth. También los de las salas: Cabaña, Casa, Promontorio, Río, Puente, Barbacana, Arroyo, Campo de batalla, Sendero de guerra, Campamento de guerra. Anótalo en `REGLAMENTO.md` §0 junto a la excepción de la Torre Celestial.

Lo demás es propio: textos, diálogos, modelos, dibujo y láminas. **No transcribas los párrafos de ambientación del libro**; escribe los tuyos, en español e inglés, contando los mismos hechos:

- *Al empezar:* humo al oeste, la aldea atacada, Tyrus tirando piedras tras una barricada.
- *Fin del encuentro 1:* un cuerno al norte; los goblins huyen; eran la distracción.
- *Al empezar el 2:* los defensores que quedan se retiran al puente.
- *Si ganan los héroes:* el asalto se rompe, pero Eliza escapa del templo con un pergamino.
- *Si gana el Hueco:* cae la puerta; Eliza se va igualmente, entre las llamas.

### Los mapas hermanos: mismo oficio, mismas lecciones

Este juego ya tiene misiones de dos encuentros hechas así: *El reposo de Rellegar*, *La liturgia carmesí*, *El Pacto del Crisol*, *El archivo de Arrizon* y, en su rama, *El ascenso de Urthko*. Sigue su método: auditoría previa, decisiones escritas, plano por guion, reglas como dato, pruebas por regla, revisión independiente e informe con PASS y PARTIAL sinceros.

| Lección | Qué haces aquí |
|---|---|
| El autor **rechazó los planos de Urthko por pobres y genéricos** | La rejilla es la del tablero y no crece, así que la riqueza va en las vertientes, los edificios y **fuera** de las casillas. Que cada mapa tenga una imagen que no podría ser de otro: las dos casas con la peña en medio, y el puente sobre el barranco |
| La Torre Celestial se rechazó tres veces: bloque de hormigón, sin luz propia | Piedra por zonas, ruina con sus restos, luz de fuegos horneada |
| En Urthko la sima parecía un estanque | El barranco se oscurece y se enfría hacia el fondo; el arroyo se mueve y refleja |
| Huecos negros junto a muros rebajados | Revísalos en los cuatro giros, con el corte activo |
| Un vado que solo se notaba por las casillas azules | El agua jugable se reconoce sin ayuda de la interfaz |
| Arrizon: el riesgo se pregunta | Saltar del Puente: el primer clic avisa del riesgo; el segundo confirma |

**Tamaño.** Estos mapas tienen 154 y 148 casillas; los de Urthko, unas 700. Son compactos porque respetan la página: ahí está el ritmo de la misión. Se juegan más cerca, así que abre la cámara más próxima (`environment.view`) y sube el detalle.

**Continuidad.** Tyrus ya tiene figura en la rama de Urthko. Comprueba en `blood-books.ts` qué pasa antes y qué después, y si Tyrus debe verse más joven, propónlo antes de tocar la figura.

---

## 2. Los planos

| Archivo | Qué es |
|---|---|
| `cruce-1.json`, `cruce-2.json` | `MapDef` en borrador: casillas, alturas, áreas, salidas, búsquedas y bordes. **Son la verdad del trazado.** |
| `alturas-1.png`, `alturas-2.png` | Vista de volúmenes con la altura de cada casilla. Solo orientan. |

Todas las coordenadas de este documento son las de los JSON. El norte es `y = 0`, al fondo; el sur mira a la cámara. 1 casilla = 1 unidad. 1 nivel = 0,5 unidades. Una figura mide 1,4.

**Ya comprobado** (26/12/2026):

- `validateMapDef` devuelve `[]` en los dos.
- Las casillas jugables son 154 y 148, contadas sobre las fotos de las páginas. Los cinco obstáculos de la Casa están confirmados por el autor.
- Con un modelo aparte que sí aplica los bordes, la distancia en puntos de movimiento entre **cualquier** par de casillas es idéntica con alturas y en plano. El relieve no altera ni una ruta.

Si cambias una altura, repite esa última prueba (fase 1) y tiene que seguir dando cero diferencias.

**Provisional en los JSON:** los enemigos, los textos, `mission`, `clock`, la luz y las casillas de relleno alrededor. El relleno (`&`, `o`, `w`) es escenario: decóralo con libertad mientras siga siendo intransitable y opaco.

### Tramo 1 · Encuentro 1 (18 × 20)

| Área | Casillas (x, y) | Altura en unidades | Papel |
|---|---|---:|---|
| Entrada | 2–3, 15–16 | +0,5 | Llegan los héroes; después, los arqueros goblin de refuerzo |
| Camino de carros | 2–3, 9–14 | de +0,5 a 0 y a +0,5 | Ruta directa a la Cabaña |
| Casillas verdes | 2–3, 7–8 | +0,5 a +1 | Escalones ante la puerta. **No** cuentan como Cabaña |
| **Cabaña** | 2–7, 4–6, y porche 3–6, 3 | +1 (porche +0,5) | Primer edificio en llamas |
| **Promontorio** | 5–9, 7–8, y cuello 6–7, 9 | +1 a +2 | Peña entre los dos edificios. Primer grupo libre |
| **Casillas rojas** | 8–9, 5–6 | **+2,5** | Cima. Desde aquí se atiza el fuego de cualquiera de las dos casas |
| Río | 4–9, 10–13 | +0,5 a −0,5 | Prado y, en la fila 13, el agua |
| Carreta volcada | 10–13, 10–13 | 0 a +0,5 | Cruce de caminos |
| Huerto | 10–13, 7–8, y 11–12, 9 | +0,5 a +1 | Ante la puerta de la Casa |
| **Casa** | 10–15, 3–6 | +1 | Segundo edificio en llamas |
| Campamento de guerra | 10–13, 14–17 | +1 | Salen los arqueros goblin |
| Remates | 4–5, 2 · 13–14, 2 · 9, 15–16 | +0,5 · +0,5 · +1,5 | Casillas normales sin salida |

Distancias en puntos de movimiento: Entrada → agua 5, → Cabaña 9, → Casa 13, → rojas 9. Agua → cualquiera de las dos casas 7. Campamento → rojas 9.

Fichas de búsqueda (número = desde cuántos héroes aparece): (4,2) 4 · (5,8) 2 · (13,7) 3 · (4,13) 2.

### Tramo 2 · Encuentro 2 (25 × 15)

| Área | Casillas (x, y) | Altura en unidades | Papel |
|---|---|---:|---|
| Entrada de la ciudad | 2–3, 4–5 | +4,5 a +5 | Si un lugarteniente sale por aquí, gana el Hueco |
| **Puente** | 4–9, 4–6 | **+4,5** | Salida de héroes y guardias. Vano libre en x 5–8 |
| Barbacana, dentro y fuera | 10–11 y 12–13, 5–6 | +4,5 | La puerta está en el borde entre x 11 y x 12 |
| **Campo de batalla** | 14–19, 4–7 | de +4,5 a +3,5 | Cae hacia el sur. Un grupo libre |
| Bajada y canchal | 16–17, 8 y 12–17, 9–10 | de +3 a +1 | Ladera de piedra suelta hasta el arroyo |
| **Arroyo** | 6–11, 7–12 | 0 a +0,5, agua −0,5 | Fondo del barranco |
| Ribera y Salida | 4–5, 7–10 y 2–3, 7–8 | +0,5 a +1 | Por la Salida se cuelan y dañan la barbacana |
| Sendero de guerra | 20–21, 3–8 | de +5 a +3,5 | Refuerzos y lugarteniente. Un grupo libre |
| Campamento de guerra | 19–22, 9–12 | +3 a +2,5 | Refuerzos |
| Remates | 20–21, 2 · 18, 10–11 | +5,5 · +3 | Sin salida |

La **posición elevada** es (8,7), a ras de suelo, justo bajo el pretil: 4,5 unidades de caída, tres figuras de alto.

Agua: (7,7) (7,8) (7,9) (7,10) (8,9) (8,10) (9,10) (9,11) (9,12).

Distancias: Sendero (20,5) → Salida 18; Campamento → Salida 21; desde el pie del salto → Salida 7.

Búsqueda: (4,6) 2 · (4,9) 4 · (10,7) 3 · (15,4) 2.

### Bordes: la pieza que falta en el motor

En el tablero, el filo negro de cada loseta es un muro sin grosor, y las puertas también están en el filo. El motor hoy solo sabe bloquear casillas enteras. Los JSON traen un campo nuevo, **`edges`**, que el motor todavía ignora:

```ts
edges?: { a: [number, number]; b: [number, number]; kind: 'wall' | 'door' | 'barbican'; id?: string }[]
```

- `wall`: 17 en el tramo 1 y 13 en el tramo 2. Corta paso, visión, adyacencia y conteo entre esas dos casillas.
- `door`: Cabaña (2–3, entre y 6 y 7) y Casa (11–12, entre y 6 y 7). Cada una es una sola puerta de dos casillas.
- `barbican`: una sola puerta de dos casillas, con vida.

**Sin `edges` los mapas cargan, pero se atraviesan muros.** Por eso va en la fase 1.

Donde el muro coincide con un desnivel de 1 unidad o más, el risco ya lo explica. En estos otros hay que **construir** la separación, porque a la vista parecería que se pasa:

| Borde | Qué lo tapa |
|---|---|
| Tramo 1: (3,10)·(4,10) | Zarzal sobre un muro de piedra seca |
| Tramo 1: (9,10)·(10,10) | Seto y poste de linde |
| Tramo 1: (10,6)·(10,7) y (13,6)·(13,7) | La propia fachada de la Casa |
| Tramo 1: (10,13)·(10,14) y (13,13)·(13,14) | Empalizada goblin |
| Tramo 2: (19,7)·(20,7) y (19,4)·(20,4) | Talud del camino con raíces y estacas |
| Tramo 2: (17,10)·(18,10) | Espolón de roca |
| Tramo 2: (5,7)·(6,7) y (5,8)·(6,8) | Peñascos y un tronco de riada |

---

## 3. Mecánicas (no negociables)

Correspondencias: Señor Supremo = el Hueco · incremento = brasa ✦ · corazones = ♥ · dado azul = Marfil · dado amarillo = Ámbar. «Al comienzo de cada turno del Señor Supremo» = **paso del Hueco** (§3 bis del reglamento). En ese paso se resuelve primero lo que cuenta o quema y después los refuerzos.

### 3.1 Generales

- Moverse cuesta 1; entrar en agua, 2. Diagonal siempre, también entre dos casillas bloqueadas. Alrededor de la punta de un borde también: solo se corta si **los dos** caminos en ángulo recto están cortados.
- Las casillas a los dos lados de una puerta cerrada no son adyacentes.
- Visión de esquina a esquina. Corta si cruza o recorre un muro, puerta cerrada, obstáculo o figura; si solo toca una punta, no.
- **La altura se trata como en los demás mapas del juego**, no de una forma propia:
  - la visión es la de siempre, con alturas (`sightBetween`): desde arriba se ve por encima de figuras, y un risco tapa lo que hay a su pie;
  - `rules: { falls: true, fallLevels: 3, highGroundRange: 1 }`, igual que en *El archivo de Arrizon*: disparar desde al menos un nivel por encima pide 1 menos de alcance;
  - subir **no** cuesta movimiento extra, y andando no se cae nadie.
  La página no da ningún bono por altura: esa casilla de menos es la única concesión. Si el autor prefiere la regla pura, se quita `highGroundRange` y nada más.
- Un borde con muro corta la visión siempre, por alto que esté quien mira, y un empujón contra él choca: nadie sale despedido del Puente. La única caída con regla es el salto.
- Los cinco obstáculos de la Casa bloquean paso y visión: (10,6), (12,3), (13,6), (14,6) y (15,3).

### 3.2 Tramo 1

**Preparativos.** Arqueros goblin en el Campamento. Un grupo libre en el Promontorio; el otro, en reserva. Cuatro cubos junto al río. Dos indicadores de fuego en la Cabaña y dos en la Casa, todos **avivados**. Héroes en la Entrada.

**Los edificios arden.** Cada uno lleva sus indicadores (avivados o sofocados) y su **ruina**. En cada paso del Hueco:

| Condición | Ruina |
|---|---|
| Sus indicadores están avivados | +1 a ese edificio |
| Hay 1 o más arqueros goblin dentro | +1 a ese edificio |
| Hay 1 o más arqueros goblin en las casillas rojas | +1 a la Cabaña **o** a la Casa, a elección del Hueco |

- Importa que haya alguno, no cuántos. Las tres se suman.
- Con 4 o más de ruina se descartan **al momento** 1 indicador y 4 de ruina de ese edificio.
- Un edificio sin indicadores no recibe ruina.
- Solo cuentan los arqueros goblin, no otros enemigos.
- Las casillas verdes no son Cabaña. El porche (fila 3) sí, porque es de su misma loseta.

**Agua.** Al entrar en una casilla de agua, un héroe **puede** coger un cubo, sin gastar acción. Uno por héroe, cuatro en total. Si quien lo lleva sufre 1 ♥ o más, hace una prueba de Fuerza **o** Voluntad, a su elección; si falla, el cubo vuelve al río.

**Apagar.** Acción, dentro de la Cabaña o la Casa y con cubo:

- si los indicadores están avivados, los sofoca todos;
- si ya estaban sofocados, los descarta, y **por cada uno descartado los héroes ganan 1 aldeano**.

Es decir: dos acciones de apagar por edificio, y salvarlo pronto vale hasta dos aldeanos.

**Pedir ayuda.** Una vez en el tramo, al final del turno de cualquier héroe: −2 de ruina en la Casa o en la Cabaña, a elección.

**Refuerzos.** En cada paso del Hueco puede colocar arqueros goblin en la Entrada, hasta el límite de grupo. La primera vez que un héroe entra en una casilla vacía de la Cabaña o de la Casa, el grupo de reserva aparece **en ese edificio**, hasta su límite, y cada figura hace 1 acción en el acto.

**Final.** El tramo acaba cuando no queda ningún indicador, por agua o por ruina. No hay derrota aquí: lo que pasa al tramo 2 son los aldeanos, de 0 a 4.

*Ritmo esperado:* si nadie interviene, un edificio que solo arde pierde un indicador en el paso 4 y otro en el 8; con goblins dentro y en las rojas, a razón de 3 por paso.

### 3.3 Tramo 2

**Preparativos.** Héroes y aldeanos, ahora **guardias**, en el Puente, colocados por los jugadores. Un grupo libre en el Campo de batalla y otro en el Sendero. Quedan tres grupos y el lugarteniente en reserva.

**Guardias.** Cuentan como figuras de héroe. Una vez por ronda, tras el turno de cualquier héroe, su jugador los activa **a todos** antes de seguir: 1 acción de mover y 1 de atacar cada uno. Vida 6, Velocidad 4, ataque a distancia Marfil + Ámbar, ✦: +1 ♥. Defensa: 1 dado, *Acero* (ver dudas).

**El Puente.** Para héroes y guardias que estén en él:

- sus ataques a distancia **pueden** trazar visión y contar casillas desde la posición elevada (8,7), y entonces las demás figuras no tapan;
- solo los héroes: por 1 punto de movimiento, **saltan**. Se colocan adyacentes a la posición elevada y hacen dos pruebas, Fuerza e Instinto. Cada una fallada, 3 ♥.

**La barbacana.** No se abre de forma normal. Vida 6 + 2 por héroe. Los monstruos la atacan desde una casilla vacía adyacente, como a una figura; siempre se defiende con 3 ▲ fijos. Al agotarse su vida, el paso queda abierto.
Héroes, familiares y guardias **adyacentes** a ella pueden moverse, ver y contar a través. No pueden atacarla cuerpo a cuerpo a través. Los monstruos, nada de eso hasta que caiga.

**Salidas de monstruos.** Pueden salir por la Entrada de la ciudad o por la Salida. Cada uno que sale por la **Salida** hace 3 ♥ a la barbacana, sin defensa.

**Refuerzos.** En cada paso del Hueco, +1 al reloj. En el **2, 4 y 6** entra un grupo libre, repartido como quiera entre el Sendero y el Campamento. En **una** de esas veces, a su elección, entra además un lugarteniente en el Sendero: Splig, Belthir o el Barón Zachareth. En el código, `splig`, `belthir` e `ilvar`, con `names: { ilvar: 'Barón Zachareth' }` como hacen los demás capítulos. Revisa que su ficha y sus frases no digan «Ilvar».

**Final.**

- Ganan los héroes con el reloj en 8 o si cae el lugarteniente.
- Gana el Hueco si el lugarteniente sale por la **Entrada de la ciudad**. Salir por la Salida no le da la victoria.

**Recompensas.** 1 XP para todos. Si ganan los héroes, 25 de oro por héroe. Si gana el Hueco, 1 XP más; y otro más si quien cruzó fue Zachareth. El lugarteniente elegido **no vuelve a aparecer** en misiones posteriores de la campaña, gane quien gane.

### 3.4 Qué hay en el motor y qué falta

| Regla | Reutiliza | Añadir, como dato genérico |
|---|---|---|
| Muros y puertas de filo | — | `MapDef.edges`. Una sola función central de contacto y otra de conteo; que pasen por ellas movimiento, visión, melé, áreas, buscar, reanimar y refuerzos |
| Edificios que arden | `gauges`; `scorch`, `burn` y `trails` de Arrizon para el fuego por tramos | `encounter.blazes`: áreas, indicadores, umbral, qué especie atiza y área que atiza a elección |
| Cubos | `Unit.carries`, `cargo` | Recoger gratis al entrar en un terreno y prueba al sufrir daño |
| Grupo que sale al entrar | Disparador `enters` + `spawn` | Que actúe en el acto y ocupe el edificio pisado |
| Pedir ayuda | — | Mando de grupo de un solo uso |
| Aldeanos → guardias | `mission.next`, `outcomes` | Pasar una cantidad; figuras aliadas que manejan los jugadores |
| Puerta con vida | `support` | Objeto de filo con vida, defensa fija y paso asimétrico |
| Salto con dos pruebas | `links` (`jump`) | Destino «adyacente a», dos pruebas y daño por fallo |
| Disparar desde otra casilla | — | `vantage`: área, casilla de origen y figuras que no tapan |
| Reloj de 8 | `clock` + `survive` | Nada |
| Refuerzos en 2, 4 y 6 | `spawners.atClock` | Elegir grupo y punto; lugarteniente una sola vez |
| Dos salidas distintas | `siege.breach` | Efecto por salida: victoria o daño a un objeto |

La IA tiene que entender los objetivos: atizar desde las rojas, meterse en el edificio con más ruina, elegir entre romper la puerta y colarse por el barranco, y guardar al lugarteniente para cuando haga daño.

### 3.5 Dudas que resuelve el autor

Impleméntalas con el valor por defecto, como dato, y deja la lista en tu informe.

| Duda | Por defecto |
|---|---|
| ¿El agua llega a (4,13), que tapa la ficha de búsqueda? | Sí |
| ¿El cubo se gasta al apagar? La página no lo dice | Sí, vuelve al río |
| Segundo atributo de la prueba del cubo, leído de un icono | Voluntad |
| Color del dado de defensa del guardia | Gris: *Acero* |

Nada en las erratas oficiales consultadas (v1.6) habla de esta aventura.

---

## 4. Estudio de arte

### 4.1 La idea

**Una noche, un río, una puerta.** El primer tramo es la hora dorada estropeada por el humo: aún se puede salvar algo. El segundo es la misma noche, más arriba y más fría: ya solo se puede aguantar.

| | Encuentro 1, la aldea | Encuentro 2, el puente |
|---|---|---|
| Emoción | Urgencia, dudar a qué casa ir | Vértigo y cerco |
| Hora | Último sol, rasante | Luna alta, antorchas |
| Contraste | Ámbar del fuego contra azul de río | Plata fría contra brasas lejanas |
| Eje | Horizontal: dos casas y una peña en medio | Vertical: puente arriba, arroyo abajo |
| Forma dominante | Triángulo: tejado, humo, estaca | Rectángulo roto: sillar, almena, arco |
| Movimiento | Humo y pavesas hacia el nordeste | Agua, bruma y estandartes |
| Sonido | Crepitar, vigas, perros, campana de aldea | Viento en el vano, ariete, cuerno lejano |

**Hilo entre los dos:** desde el tramo 2 se ve abajo, a lo lejos, el resplandor de la aldea. Una columna de humo por edificio **perdido** en el tramo 1; si se salvó, ventanas encendidas.

### 4.2 Paleta

| Uso | Tramo 1 | Tramo 2 |
|---|---|---|
| Luz clave | `#FFB070` | `#9FB6E8` |
| Relleno y sombra | `#4A5B7C` | `#1B2440` |
| Acento | llama `#FF7A2A`, núcleo `#FFE2A0` | antorcha `#FFA24C` |
| Suelo dominante | barro `#5E4632`, pasto `#6B7040` | roca `#5A5D66`, musgo `#4C5A44` |
| Construcción | madera `#7A5636`, paja `#A98A4E`, cal `#B9AC94` | sillar `#8A8880`, hierro `#3C3A3C` |
| Agua | `#2F5D73`, reflejo de fuego | `#22384A`, espuma `#B8C8D0` |
| Goblins | cuero `#5B3A24`, ocre `#A8752C`, trapo rojo `#8E2F24` | igual |

- La saturación alta queda **solo** para fuego y señales de juego.
- Los colores de interfaz del tablero (azul movimiento, rojo ataque, naranja peligro…) no se usan en el decorado del suelo.
- Comprueba todo también en escala de grises y con el modo daltónico.

### 4.3 El relieve, la prueba de fuego

- **Cada escalón tiene cara vertical modelada**: tierra con raíces, roca estratificada o mampostería. Prohibido estirar la textura del suelo por el canto.
- **Las laderas se pisan.** Por fuera, terreno continuo; en el centro de cada casilla, un rellano casi llano para la peana. Ningún pie flota ni se hunde más de 0,03.
- **Tres escalas:** masa (risco), corte (estratos, sillares), grano (gravilla, musgo).
- **El filo se ve.** Labio gastado y más claro en el borde alto, oclusión y humedad al pie.
- **Prueba de la vista rasante:** con la cámara casi horizontal, las cotas de la sección 2 se distinguen en silueta.
- **Vano del puente:** en las casillas `notas.vano` el terreno **no se rellena**. Se ve el arco y el arroyo pasa por debajo. Es solo dibujo: para las reglas es suelo a nivel 9, porque las figuras grandes no pueden pisar un `deck` y aquí sí deben cruzar.

### 4.4 Piezas maestras del tramo 1, la aldea

**1. La Cabaña.** Entramado de madera, adobe y paja. La puerta está al sur, sobre dos escalones. El muro norte ha caído: entre el interior y el porche no hay muro en las reglas, así que tiene que verse **abierto**, con solera baja, dos postes y una viga caída por encima de las cabezas. Dentro: cama, mesa, cuna vacía junto a la pared, ristras de ajos.

**2. La Casa.** Más rica: zócalo de piedra, suelo de tablón, chimenea. Los obstáculos son muebles macizos que se entienden como tales: aparador, telar, alacena, arcón con leña, hogar. Puerta al sur; al norte, el paso al patio.

**Los cuatro estados del edificio.** Van con el estado del servidor y cambian en menos de 1,5 s:

| Estado | Qué se ve |
|---|---|
| Dos avivados | Llamas por ventanas y cumbrera, humo negro denso, luz ámbar que late |
| Uno perdido | Medio tejado hundido, vigas al aire, brasas por el suelo |
| Sofocado | Humo blanco y vapor, brasas, madera mojada que brilla |
| Salvado / perdido | Farol en la ventana y mantas al hombro / esqueleto negro y ceniza al viento |

La **ruina** de 0 a 3 se lee en el propio edificio: 1, chispas en el alero; 2, crujidos y una viga que cede; 3, el tejado se comba y la luz parpadea rápido. Y además, un contador claro en la interfaz.

**3. La peña.** Roca clara entre las dos casas, con el sendero en ese y raíces. Arriba, las casillas rojas: corona de tierra quemada, haces de flechas con estopa, un caldero de pez y un parapeto de tablas. Desde ahí se ven los dos tejados. Cuando el Hueco atiza, un virote encendido vuela en arco hasta el edificio elegido.

**4. El río.** Lámina baja y transparente en la fila jugable, con guijarros y cuatro cubos en un tablón de lavar. Al sur se hace hondo y oscuro. Refleja las dos casas: es la mejor imagen del mapa.

**5. La carreta.** Volcada en (12–13, 11–12), **bajo, aplastada y sin bloquear**: no es un obstáculo en las reglas. Tablas a ras de suelo, rueda tumbada, grano derramado.

**6. Campamento goblin.** Fuego de piedras en el cruce de cuatro casillas, trofeos robados de la aldea, tienda de pieles **fuera** de las casillas.

**Aldeanos y ayuda.** Cada aldeano ganado se ve salir y ponerse a cubierto. **Tyrus** está a la vista desde el principio, tras una barricada fuera de las casillas, tirando piedras. Al pedir ayuda se acerca al edificio elegido, alza las manos, las llamas se encogen y él cae rendido. Se usa una vez y se nota: después sigue ahí, sentado y tapado con una manta.

### 4.5 Piezas maestras del tramo 2, el puente

**1. El puente.** Dos estribos de sillar y un arco rebajado sobre el vano de cuatro casillas. Tablero de losa gastada, pretil de piedra con refuerzo de troncos. **El pretil sur mide 0,45 como mucho**: no tapa figuras y explica el salto. En (7–8, 6) está roto, con una cuerda deshilachada; justo debajo, la posición elevada: una laja clara, plana y visible desde arriba.

**2. La barbacana.** Dos torreones desmochados y una puerta de roble con herrajes a lo ancho de dos casillas. Los torreones ocupan **solo relleno**, al norte y al sur; dentro de las casillas nada pasa de 0,2 por el filo. Rejas laterales y aspilleras explican que los de dentro vean y golpeen a distancia a través.

| Vida | Qué se ve |
|---|---|
| Más de 2/3 | Intacta, con flechas clavadas |
| 1/3 a 2/3 | Tablas partidas, luz de antorcha por las grietas, puntales por dentro |
| Menos de 1/3 | Hoja descolgada, herrajes sueltos, polvo a cada golpe |
| 0 | Revienta hacia dentro. Los restos quedan bajos y se pisan |

Cuando un monstruo sale por la Salida, el golpe llega **desde dentro**: retumba y salta polvo del lado de la ciudad.

**3. El barranco.** Dos paredes de roca estratificada. El arroyo entra bajo el arco y gira hacia la cámara. Bruma solo en el fondo, por debajo de las rodillas.

**4. El canchal.** Seis casillas de lajas sueltas que bajan 2 unidades. Las piedrecillas ruedan al pasar.

**5. Campo de batalla.** Pendiente pisoteada, estacas partidas, escudos y una torre de asalto quemada **fuera** de la rejilla.

**6. El sendero.** Rodadas hondas y hogueras en fila que se pierden arriba: dicen cuántos faltan por llegar. Con el reloj en 2, 4 y 6 se apaga una y baja el grupo.

**La ciudad.** Dos torres y tejados con luz tras la Entrada, en segundo plano. Al llegar a 8 suenan sus campanas y clarea.

### 4.6 Luz

- Tono ACES, como el resto del juego. Clave direccional con sombra; ambiente frío; fuegos horneados en lo fijo y solo su parpadeo en vivo.
- Luces dinámicas de la **reserva fija**: añadir o quitar luces recompila shaders.
- Tramo 1: el sol entra bajo desde el oeste. Al avanzar las rondas baja un poco y manda el fuego.
- Tramo 2: luna por el nordeste, contraluz en puente y torreones. Ámbar solo en antorchas, campamento y aldea.
- Una figura en sombra se distingue siempre del suelo. Si no, sube su luz de contorno, no la exposición global.
- El fuego no quema el blanco: núcleo por debajo de 1 tras el tono, resplandor suave.

### 4.7 Cámara y lo que tapa

- Isométrica a 45°, giro de 90°, como siempre. **Los dos mapas se validan en los cuatro giros.**
- Edificios como casa de muñecas: tejado fuera al entrar una figura, al apuntar dentro o al acercar. Paredes hacia la cámara, a altura de antepecho. El corte enseña el grosor del muro.
- El humo nunca tapa casillas: sube y se inclina hacia fuera. Con una figura detrás, se aclara.
- Puente y torreones se cortan si ocultan el arroyo.
- **Línea de visión:** al apuntar, dibuja el trazo que usa la regla, en arco sobre el relieve. Desde el Puente, que nazca en la posición elevada. Si una regla permite ver lo que el ojo cree tapado, esto lo explica.

### 4.8 Lectura táctica

- Rejilla sutil siempre; clara al mover.
- Los bordes con muro, con remate de piedra al pasar el cursor cerca.
- Fichas de búsqueda, cubos y puertas, con contorno al resaltar.
- Nada de decorado de más de 0,25 de alto dentro de una casilla jugable, salvo obstáculos.
- Un obstáculo **parece** intransitable, y nada transitable lo parece.
- Verdes y rojas con marca propia en el suelo, sin depender del color: brotes en las verdes, tierra quemada y flechas en las rojas.

### 4.9 Reutilizar antes de modelar

Mira primero `apps/web/public/assets/models/environment`:

- `forest/`: árboles, arbustos, helechos, rocas, troncos, `camp_fire`, `camp_tent`, `camp_wagon`, `camp_bench`.
- `bridge_*`, `mason_*` (sillería, barriles, cajas), `pave_*`, `rellegar_*` (chimenea, estantes, mesa, faroles), `siege_kit`, `caravan/camp_kit`.
- Módulos: `terrain.ts`, `bridges.ts`, `gorge.ts`, `modelled-castle.ts`, `river-model.ts`, `waterfall.ts`, `warmth.ts`, `woodland`.
- En la rama `feature/ascenso-urthko`, aún sin fusionar: la figura `tyrus`, los arcos de piedra `mason_span*`, `environment.bridges: 'stone'` y `environment.stone`. **No los copies ni los rehagas:** pregunta al autor si se fusiona antes.
- Aspecto exterior de Rellegar (`look: 'twilight'`): suelos que se mezclan por altura, senderos y agua con orilla. Parte de él y cambia la luz.
- Figuras: `goblin_archer`, `splig`, `belthir`, `ilvar`. Los guardias necesitan figura nueva: humanos realistas, por las puertas de la skill de personajes.

**A modelar en Blender:** Cabaña y Casa con sus estados, peña, puente con arco, barbacana con sus estados y paredes del barranco. D-11 limita el edificio entero a la Torre Celestial: propón **D-12** en `ART-DECISIONS.md` para estas seis piezas, con el mismo trato (nacen del JSON y, si el plano cambia, se vuelve al kit).

### 4.10 Láminas de concepto

Pinta o encarga estas cinco **antes** de modelar. Si no hay generador autorizado, haz un repintado sobre la captura del bloque gris. Los textos van listos para usar:

1. **La aldea, plano general.** «Dark fantasy riverside hamlet at sunset seen from a high three-quarter isometric angle, two timber-framed thatched cottages on fire left and right, a pale rocky knoll rising between them higher than the cottages, shallow river in the foreground mirroring the flames, muddy cart track, goblin camp in the lower right, low warm raking sun, cool blue shadows, smoke leaning to the upper right, painterly realism, readable terrain levels, no text, no characters in close-up»
2. **La Cabaña, cuatro estados.** «Four-panel architectural concept sheet of one timber and wattle cottage, open collapsed back wall, cutaway view: fully ablaze, half roof collapsed, doused and steaming, saved with a lantern in the window, neutral background, consistent camera»
3. **El puente y el barranco.** «Moonlit stone bridge with a single low arch over a deep narrow gorge, ruined gatehouse with a heavy oak door at the right end, stream winding below toward the viewer, scree slope descending on the right, distant village glow, cold silver key light, torch accents, high three-quarter isometric angle, strong vertical separation, painterly realism, no text»
4. **La barbacana, cuatro estados.** «Concept sheet of a ruined gatehouse oak door two spans wide between broken stone towers: intact, splintered, hanging from its hinges, burst open with low walkable debris, neutral lighting»
5. **Corte de alturas.** «Side elevation cross-section of the gorge map, bridge deck four and a half units above the stream, human figure one and a half units tall for scale, labelled strata of soil, rock and masonry»

### 4.11 Rechazo automático

- Terreno plano, o altura fingida con textura o paralaje.
- Cajas sin bisel, aristas perfectas, piedras repetidas a la vista.
- Plástico, brillo uniforme, ruido como único desgaste.
- Fuego hecho con un solo plano, humo opaco sobre las casillas.
- Edificio impecable con llamas encima.
- Vegetación clavada en cuadrícula.
- Todo del mismo valor en escala de grises.
- Niebla o viñeta tapando huecos sin acabar.

---

## 5. Rendimiento

Techo por mapa, calidad Alta y vista general. La vara es Urthko, medido en el mismo portátil (RTX 3070) entre 8 y 16 ms, con 197–439 llamadas y 3,8–4,9 M de triángulos. Aquí el tablero es la cuarta parte, así que tiene que ir mejor:

| | Objetivo |
|---|---:|
| Llamadas de dibujo | ≤ 300 |
| Triángulos a la vista | ≤ 3,5 M |
| Descarga de modelos propios | ≤ 20 MB |
| Media por fotograma, Alta, tarjeta fresca | ≤ 12 ms |
| Media por fotograma, Baja | ≤ 7 ms |

GLB con meshopt y KTX2, dos LOD, piezas repetidas instanciadas. Los estados de un edificio comparten atlas. Mide con `art/scripts/bench.mjs` y anota en `PERFORMANCE.md`. Al cambiar de estado un edificio, ningún tirón de más de 50 ms.

---

## 6. Fases y puertas

Cada puerta se cierra con pruebas y capturas **del juego**. No pases a la siguiente con la anterior a medias.

**Fase 0 · Comprender.** Lee los documentos del mensaje de arranque, comprueba qué ramas se han fusionado, valida los dos JSON y escribe `docs/art/cruce/PLAN.md` con lo que ya existe, lo que falta y los riesgos.

**Fase 1 · Rejilla fiel.** `edges` en `game-core`, el validador y el editor. Registra los mapas y sus textos en `en.ts`.
*Puerta:* pruebas de que ningún muro se cruza, se ve ni se golpea a través; de que las puntas sí se rodean; y de que las distancias con y sin alturas coinciden entre **todos** los pares de casillas. Con los bordes ya activos, saca la lista de pares que se verían en plano y la altura tapa, y revisa que ninguno estropee una regla de la sección 3. El resto de mapas, sin cambios.

**Fase 2 · Reglas.** Todo el apartado 3 con volúmenes grises.
*Puerta:* una prueba por fila de las tablas 3.2 y 3.3; partida completa del bot de punta a punta; dos navegadores ven lo mismo; reconectar a media partida conserva ruina, cubos, vida de la puerta y reloj.

**Fase 3 · Bloque gris con luz.** Volúmenes, alturas, cámara y luz definitivas, sin detalle.
*Puerta:* 8 capturas (2 mapas × 4 giros) y una rasante por mapa. Se lee el relieve y se ve todo lo jugable. **Enséñalas al autor y espera su visto bueno.** Es la puerta más importante: en Urthko los planos se rechazaron después de hacer el arte.

**Fase 4 · Láminas.** Las cinco de 4.10, sobre las capturas de la fase 3. *Puerta:* visto bueno del autor.

**Fase 5 · Piezas maestras.** Una por una, de Blender al juego, en este orden: Cabaña, peña, río, Casa; puente, barranco, barbacana, canchal.
*Puerta por pieza:* comparada con su lámina por un revisor que no la haya hecho. Mínimo 4 de 5 en forma, material, luz, relato y lectura.

**Fase 6 · Vida.** Fuego, humo, agua, estados, sonido, aldeanos, guardias y gestos de cámara. Con *movimiento reducido*, sin temblores ni destellos.

**Fase 7 · Equilibrio.** Simula 40 partidas por casilla de la tabla (2, 3 y 4 héroes; Acto I y II). Busca que los héroes ganen entre el 45 y el 65 %, y que cada aldeano salvado se note en el tramo 2. **Ajusta grupos y cifras de enemigos, nunca las reglas de la sección 3.**

**Fase 8 · Cierre.** `pnpm test`, `pnpm test:e2e`, banco de rendimiento, revisión visual y `docs/art/cruce/INFORME.md`: qué pasa, qué no, las dudas de 3.5 y capturas finales.

### Encuadres obligatorios

| Mapa | Encuadre | Qué demuestra |
|---|---|---|
| 1 | General desde el sur, las dos casas ardiendo | Composición y jerarquía |
| 1 | A ras de río, reflejo de las casas | Agua y luz |
| 1 | Desde las casillas rojas hacia los dos tejados | Altura con función |
| 1 | Cabaña cortada con figuras dentro | Interior y oclusión |
| 2 | General desde el sur | Los tres pisos: puente, ladera, arroyo |
| 2 | Desde el pretil hacia (8,7) | Vértigo del salto |
| 2 | Barranco mirando al arco | Vano y agua |
| 2 | Barbacana a 1/3 de vida | Estados |

### Lista final

- [ ] 154 y 148 casillas, con sus conexiones y nada más.
- [ ] Cero diferencias de distancia entre plano y relieve.
- [ ] La altura se comporta como en los demás mapas: visión propia y 1 menos de alcance desde arriba. Ningún coste de movimiento.
- [ ] Nombres originales en juego, libro y creador, en los dos idiomas.
- [ ] Todas las reglas de 3.2 y 3.3 con prueba automática.
- [ ] Los cuatro giros, legibles, en los dos mapas.
- [ ] Ruina, indicadores, cubos, guardias, puerta y reloj, visibles en el mundo y en la interfaz.
- [ ] Español e inglés, teclado y modo daltónico.
- [ ] Presupuesto cumplido, con medidas.
- [ ] Textos, modelos y dibujo propios; ningún párrafo copiado del libro.

**Empieza por la fase 0.**
