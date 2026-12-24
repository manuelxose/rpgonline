# El acólito de Saradyn (`saradyn_escort`)

Encuentro de escolta y rescate en un bosque medieval, junto a una ruta comercial, justo después de una emboscada.
Rama `feature/caravana-acolito`. Este documento es el informe inicial, el plano (puerta A) y el estado de las puertas.

## 1. Informe inicial (2026-12-22)

### Ya existe y se conserva

- Reglas en `MissionDef.relief` (`engine.ts`): heridos y registros por número de héroes, +2 de vida a los barghests, −1 de
  movimiento al escolta, cesión del acólito a un héroe adyacente (gratis en la ronda 1), saqueo al empezar y al acabar el turno
  del Hueco, hasta dos arqueros de refuerzo dentro del límite de grupo, victoria sin barghests y derrota con siete fichas.
- Recompensas y persistencia en `campaign-book.ts`: 25 de oro por herido, 1 PE por jugador y extra del bando ganador.
- Página `acolito` del libro (`blood-books.ts`), minimapa, turnos por iniciativa, simulador (`simulate.ts relief`).
- Ilustraciones aprobadas de acólito, clérigo herido, barghest y arquero goblin.

### Había que corregir

| Qué | Estado encontrado |
|---|---|
| Mapa | Un islote prestado de Rellegar (18 × 28) flotando sobre una pintura; guía «Prueba de dinámica» |
| Saqueo | Los arqueros solo iban a la caravana si no tenían a quién disparar: con 3–4 héroes el bot ganaba el 100 % y el saqueo medio era de 0,2–0,6 sobre 7 |
| Rescate | Se levantaba el primer herido adyacente, sin elegir y sin guardar cuál |
| Final | El orden entre «sin barghests» y «siete fichas» no estaba definido ni probado |
| Acólito y heridos | GLB estáticos; el acólito, pegado al héroe como una pieza |
| Barghest | De pie, como un hombre lobo; el encargo pide una bestia a cuatro patas |
| Bosque | Árboles facetados, suelo de 512 px solo con color, sin relieve de superficie |
| Presentación | Accesorios y cinemática de Rellegar; el HUD no muestra escolta, saqueo, heridos ni bestias |

### Hay que desarrollar

Terreno continuo propio (`woodland.ts`), materiales PBR horneados, kits de caravana, bosque, guarida y campamento, figuras
animadas, IA con objetivos, HUD, cinemática y sonido propios.

### Reglas: qué está verificado y qué no

La hoja de referencia que dio el dueño está fotografiada con partes cortadas.

- **Legible y aplicado:** todo lo de «Ya existe», más: el escolta que acaba su turno junto a heridos **elige** uno; el saqueo suma
  uno por comprobación y no uno por arquero.
- **No legible, sin inventar:** cuántos aldeanos conservan los héroes tras una derrota («excepto…»; el código ya conservaba **uno** y
  así se deja); el final de la frase del oro; el nombre completo de la aventura siguiente («…Torre Cele…»); parte del texto
  narrado. **Pendiente de que el dueño aporte el fragmento.**
- El tablero de la hoja solo se usa por su función táctica; planta, medidas y arte son propios.

## 2. Puerta A · Plano

![Plano](caravana/plano.png)

34 × 30 casillas, 597 transitables, sin escaleras: todos los desniveles se suben andando (un nivel, 0,5 u, por casilla).
La caravana es el cubo de la rueda: los demás sectores se tocan con ella o entre sí, y ninguno queda detrás de una sola puerta.

| Sector | Función | Altura |
|---|---|---|
| El camino viejo (SE) | Aparición de los héroes | 1–2 |
| El vado | El arroyo cruza el camino, por el tobillo casi en todas partes | 1–2 |
| **La caravana (centro)** | Zona de saqueo: 49 casillas, 45 a dos o menos de un carro; tres pasillos | 2–3 |
| El risco | Domina la caravana (47 de sus 49 casillas); subidas desde la vaguada, la guarida y el camino | 4–5 |
| El campo de batalla (SO) | Arqueros; cobertura en grupos y tronco caído | 2–3 |
| La vaguada (O) | Del campo a la guarida | 3–4 |
| La guarida (NO) | Barghests y dos bocas de refuerzo en la roca | 4–6 |
| El árbol talado (N) | El tronco que detuvo a la caravana; paso entre guarida y campamento | 3–4 |
| El campamento (NE) | Un herido por héroe, en su terraza | 3–5 |

Pasos entre centros: camino–caravana 14, campo–caravana 12, guarida–caravana 14, campamento–caravana 10, camino–campamento 18,
guarida–campamento 20, risco a 8 de caravana, campo y guarida. Un arquero que no dispara recorre 10 y una bestia 8.

La cámara mira desde el sureste: la guarida y su roca quedan al fondo, la caravana en el centro y la entrada delante.

**Primera versión, rechazada.** La revisión independiente señaló que el plano inicial era el tablero comercial en espejo, con la
caravana en una esquina, un risco que no veía nada y un campo sin cobertura. Se rehízo entero y la segunda revisión lo aprobó con
cuatro arreglos menores, ya aplicados. Queda una reserva suya: el orden de las esquinas (entrada, campo, guarida, campamento)
recuerda al de la hoja girado; lo que cambia es que todo gira alrededor de la caravana.

## 3. Dirección artística

- **Tarde húmeda tras la lluvia.** Sol bajo y cálido entre las copas, sombra fría, niebla baja solo fuera del tablero. Los
  materiales tienen que aguantar sin niebla y con luz neutra.
- **Identidad por sector:** barro y lona clara en la caravana; pradera parda y troncos podridos en el campo; roca azulada, raíces
  negras y tierra arañada en la guarida; ámbar de hoguera y lona remendada en el campamento.
- **Emblema de Saradyn:** una candela dentro de un aro de espigas. Va en lonas, cofres y relicarios.
- **Fuentes de material:** suelos, cortezas y rocas se hornean desde geometría propia en Blender; madera, cuero, tela y metal salen de
  la biblioteca CC0 ya registrada en `art/library/manifest.json`. Sin servicios de pago y sin descargas nuevas.

## 4. Puertas

| Puerta | Qué | Estado |
|---|---|---|
| A | Concepto y plano | **Aprobada** en segunda revisión independiente |
| B–E | Volumen, geometría, PBR, terreno | **Aprobadas con correcciones** (cuarta revisión independiente) |
| F | Personajes y animación | **Aprobada con correcciones** (cuarta revisión; la segunda la rechazó) |
| G | Luz, sonido y cinemática | **Aprobada con correcciones** (cuarta revisión). El sonido y el ritmo de la película no los ha podido juzgar el revisor, que solo ve imágenes |
| H | Legibilidad e integración | **Aprobada** (última comprobación; la segunda revisión la rechazó) |
| I | Partida, multijugador y persistencia | **Superada** en el puerto 4200 (2026-12-23), jugada entera: 2 héroes, derrota por saqueo en la ronda 5; 3 héroes, victoria en la 6; 4 héroes, victoria en la 10. Dos jugadores con traspaso, reconexión y rescate; cuatro jugadores en la cripta; ciclo del libro |
| J | Comparación con el puente y la Torre Quebrada | **Aprobada**: mejor en vegetación y suelo; por debajo en silueta icónica (puente) y contraste de luz (torre) |

### Primera revisión independiente de B–J (2026-12-23)

Rechazó la vegetación (E) y la legibilidad (H); el resto, aprobado con correcciones. Lo que se cambió:

| Defecto | Causa | Corrección |
|---|---|---|
| Las copas tapaban el tablero | Solo se abrían sobre las figuras | Se abren también en el centro de la vista, con radio según la distancia |
| Plantas negras, copas a medias oscuras | La cara trasera de la hoja leía su normal en un marco sin girar | Se gira el marco completo en `living.ts` |
| Bestias invisibles en la guarida | El pelaje claro solo se aplicaba en mapas con luz de cripta | Se aplica también en el bosque |
| Dos clérigos posando igual | Compartían postura, con un codo en alto | Dos posturas de herido y otra orientación |
| Taludes y rocas rayados | Suelo arañado y losas proyectados en vertical | Tierra sin dirección; roca solo donde la pide el terreno |
| Corteza de roble como escamas | Placas redondas con borde negro | Crestas largas que se abren y se juntan |
| Barro metálico, espuma de papel, raíces cortadas, aros hundidos | Brillo directo, umbral, piezas junto a troncos, profundidad | Corregido en `ground.ts`, `living.ts`, `dress.ts` y `board.ts` |
| Fuego colgando bajo la lona | Mal situado | Arde la paja de la caja rota |

### Segunda y tercera revisión (2026-12-23)

| Defecto | Causa | Corrección |
|---|---|---|
| Un arbusto tapaba al héroe (rechazo de H) | Las matas bajas no se abrían delante de las figuras, ni ante el acólito | Se abren para héroes, bestias y acólito; un helecho no tapa la casilla que se puede pisar |
| Troncos cortados a media altura, rocas como aros huecos | La transparencia se calculaba por trozos | Un tronco o los tallos de un arbusto se quitan enteros o se quedan enteros; las rocas bajas no se tocan |
| Aros hundidos por un lado en las orillas | El aro era horizontal | Se inclina con el terreno (`layRings`) |
| Los clérigos sentados parecían llevar una toalla y la sangre, manchas de vaca (rechazo de F) | Torso desnudo sobre tela clara; manchas grandes de borde nítido | Camisa oscura con mangas, venda en cintura y frente, manchas pequeñas y oscuras en el centro |
| Musgo como piel de reptil | Cojines cerrados en la textura | Manto continuo, sin celdas |
| Campo de batalla sin foco y oscuro | Restos repartidos por igual | Estandarte caído, escudos, barro pisado y un fuego junto al gran tronco |
| Espuma en rayas blancas, llamas de papel, charcos de plástico | Umbral, pocas capas, reflejo del cielo | Espuma solo en la orilla, once lenguas por fuego, charcos sin reflejo blanco |
| Un plano sin sujeto y la bestia cortada en la película | Recorrido entre la maleza | La cámara pasa por encima de la guarida |

### Cuarta revisión (2026-12-23): ninguna puerta rechazada

Pidió tres cosas antes de cerrar. En una última comprobación las dio por resueltas:

| Defecto | Corrección |
|---|---|
| Un helecho tapaba los pies y el anillo del acólito | Ninguna planta se dibuja sobre los pies ni el anillo de una figura (`living.ts`) |
| El campamento de la película no enseñaba a los heridos | Plano nuevo: los tres heridos alrededor del fuego. La guarida se encuadra más abierta y las bestias pierden el halo lila de cerca |
| La película no pasaba de medio segundo en Chrome (lo vieron las pruebas, no la revisión) | El vídeo llevaba el color en rango completo, heredado de los JPEG; `intro-capture.mjs` lo pasa al rango estándar |
| Tocón con forma de tortuga, atravesado por un tronco | Tronco partido con astillas y raíces finas; un tronco ya no cruza un tocón |

Quedan como pulido: en la película, una copa borrosa entre la caravana y el campamento, un arbusto delante de la guarida al volver y una bestia
cortada por abajo; las astillas del tocón, algo cónicas, y el corte del tocón de hacha, en pico; algunas hojas planas en los arbustos, tallos oscuros al abrirse una mata, la camisa limpia de la mujer de la
camilla, puntos claros en la tela de un clérigo y rocas algo blandas de cerca.

### Rendimiento

En una RTX 3070 portátil los cuatro ajustes van de 1,6 a 12,5 ms en juego. En una Iris Xe solo Baja va fluida (4,5 ms); Media y Alta
rondan 50 ms. Tabla y método en [PERFORMANCE.md](PERFORMANCE.md).

## 5. Reglas en el motor, orden final e IA

**Elegir al herido.** `endActivation` admite `woundedId`. El servidor solo acepta a uno que siga en el tablero y al que llegue el
escolta (`woundedBeside`); si no, responde `mustBeByWounded`. Sin `woundedId` se levanta el primero por identificador, siempre el
mismo. Con dos o más al alcance, el turno no se acaba solo aunque no queden acciones, para dar lugar a elegir. Hoy solo pasa con
cuatro héroes: `wounded_2` y `wounded_3` son la única pareja con una casilla que toca a los dos. Quién se salvó, y en qué orden,
queda en `rescuedIds` (partida, informe de misión y campaña).

**Orden final.** La partida acaba una sola vez, con lo primero que se cumpla:

1. Muere el último barghest, en cualquier turno y por cualquier causa: ganan los héroes, aunque el saqueo esté a una ficha o estén
   todos caídos. El turno en curso no termina, así que quien lo mata junto a un herido ya no lo levanta.
2. Séptima ficha en la comprobación de apertura del Hueco: derrota antes de que actúen los monstruos que falten.
3. Séptima ficha en la comprobación de cierre: derrota.
4. Todos los héroes caídos tras el cierre: derrota.

Los refuerzos entran después, y solo si la partida sigue: hasta dos arqueros, sin pasar del límite del grupo ni entrar en casillas
ocupadas.

**Presagios.** «Llamada del Hueco» y «Marea de tumbas» no reponen lo que la misión pide destruir: completan a los arqueros. Antes
devolvían barghests muertos. **Decisión de reglas para que la confirme el dueño.**

**Arqueros.** Uno dentro basta para la ficha (dos si hay tres o más héroes junto a los carros); los demás lo cubren. Se atreven
junto a su capitán; solos se quedan a cubierto hasta que el saqueo va avanzado y nadie guarda el sitio. Evitan las casillas a tres
o menos de un héroe y se lanzan todos a por la última ficha.

**Barghests.** Persiguen antes al escolta y a quien va solo. El capitán guarda la guarida hasta que un héroe se acerca a diez
casillas, sangra a su vista o lo hiere.

**Equilibrio.** Bot contra IA, 60 partidas por casilla, héroes iniciales (`simulate.ts relief`). Entre paréntesis, saqueo medio sobre 7 y
heridos salvados. «Reparto»: el escolta va a por los heridos y el resto a la caravana. «Saqueo»: todos a la caravana.

| Plan | Acto | 2 héroes | 3 héroes | 4 héroes |
|---|---|---|---|---|
| Reparto | 1 | 52 % (5,7 · 2,0) | 67 % (3,9 · 2,0) | 78 % (3,4 · 1,7) |
| Reparto | 2 | **17 %** (6,7 · 2,0) | 38 % (5,2 · 1,6) | 55 % (4,8 · 1,3) |
| Saqueo | 1 | 88 % (1,9 · 0) | 82 % (2,8 · 0) | 80 % (3,5 · 0) |
| Saqueo | 2 | 47 % (3,8 · 0) | 62 % (3,5 · 0) | 60 % (4,7 · 0) |

Objetivo del reparto: 50–80 % en el acto 1 y 35–75 % en el 2. Se cumple salvo con **dos héroes en el acto 2**, donde un solo
defensor no frena a tres arqueros con más vida.

Después de esa tabla el segundo herido pasó de (24,10) a (26,10), junto al primero, para que la elección entre dos exista también con
dos y tres héroes. Medido con 40 partidas por casilla, reparto: 55 % (acto 1, dos héroes), 10 % (acto 2, dos héroes) y 38 % (acto 2, tres
héroes). El resto de casillas no se ha vuelto a medir. **Dos héroes en el acto 2 sigue sin cumplir el objetivo.**

## Unión con `main` (24-12-2026)

- La llegada de los héroes ocurre también aquí, después de la película; el acólito aparece cuando su escolta ya ha caído en pie.
- Bajo la película vale el telón de `main` (no se dibuja nada); se quitó el fotograma por segundo de esta rama.
- Reparto tras la unión, con 20 partidas por casilla y 2, 3 y 4 héroes: 55, 70 y 75 % en el acto 1; 10, 45 y 70 % en el 2.
- `e2e/multiplayer.spec.ts` (cripta, 4 jugadores) falla igual en `main` sin la caravana: al recargar, el tablero del cuarto jugador
  tarda más de 20 s con los otros tres dibujando en la misma gráfica integrada.
