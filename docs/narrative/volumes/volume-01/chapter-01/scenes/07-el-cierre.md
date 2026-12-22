# Secuencia 7 — Cierre y enlace

Todas las ramas pasan por aquí. Son escenas que ya existen; se conservan palabra por palabra.

## `night_watch` — La primera guardia

- **1 Id.** `night_watch` (existente; texto sin cambios).
- **2 Lugar.** Campamento a las afueras de Brasal. Noche.
- **3 Propósito.** Hacer la pregunta del volumen y contestarla sin que nadie se dé cuenta.
- **4 Entrada.** `crypt` resuelta, gane quien gane. Fase de campamento **[hay]**.
- **5 Presentes.** Los cuatro héroes.
- **6 Entorno.** Fuego, mantas y el carro de los enterradores, que alguien ha arrastrado hasta aquí.

**7–8 Narración y diálogo.**

| Nº | Voz | Retrato y pose | Pos. | Dirección | Si | Texto |
|---|---|---|---|---|---|---|
| 01 | eldric | Mirada en la brasa | D | Canon | | Un fuego que lleva siglos ardiendo sin leña. ¿Nadie más se pregunta de qué se alimenta? |
| 02 | maelis | Se cambia la venda | I | Canon. No subrayar | | De que alguien lo vigile. |
| 03 | narrador | — | — | Canon | | Hay que repartir la guardia. El que se quede despierto verá lo que haya que ver. |

- **9 Emociones.** Calma. La respuesta de Maelis pasa como una frase bonita.
- **10 Cámara.** Lámina `camp`. El fuego es la única luz.

**11 Elecciones.**

| Elección | Botón | Si | Quién decide | Qué mueve |
|---|---|---|---|---|
| sylra | Que vigile Sylra | | grupo | Descubre el Paso de los Leones |
| kael | Que vigile Kael | | grupo | Encuentra una poción |

**Desenlaces.**

| Nº | Voz | Retrato y pose | Pos. | Dirección | Si | Texto |
|---|---|---|---|---|---|---|
| sylra.1 | sylra | Vuelve con escarcha en las pestañas | I | Canon | | He seguido a un zorro monte arriba. Hay una escalera entre las peñas, con dos leones. No está en el mapa. |
| kael.1 | kael | Un frasco en la mano | D | Canon | | Nada en toda la noche. He aprovechado para registrar el carro que dejaron los enterradores. |

- **12 Juego.** Curación completa y tienda de campamento **[hay]**.
- **13 Resultados.** Dos.
- **14 Estado.** `lions` y lugar `lions`, o poción.
- **15 Transición.** Amanece. → `market`
- **16 Recursos.** Arte `camp`. Sonido `amb-hearth`.

## `market` — El mercado de Brasal

- **1 Id.** `market` (existente; texto sin cambios).
- **2 Lugar.** Soportales de Brasal. Día.
- **3 Propósito.** Gastar lo ganado. Ver en los puestos lo que pasó.
- **4 Entrada.** Tras el campamento. Fase de tienda **[hay]**.
- **5 Presentes.** Garrán, los cuatro héroes.
- **6 Entorno.** Con `streets_lost`, la mitad de los puestos vacíos. Con `town_knows`, dos vecinos discuten de política sobre un saco de nabos.

**7–8 Narración y diálogo.**

| Nº | Voz | Retrato y pose | Pos. | Dirección | Si | Texto |
|---|---|---|---|---|---|---|
| 01 | garran | Brazos cruzados | D | Canon | | Los puestos huelen a hierro y a sebo. El oro es del grupo; lo que se compra, se comparte. |

- **9 Emociones.** Normalidad como un triunfo.
- **10 Cámara.** Panorama existente.

**11 Elecciones.** Ninguna de historia.

- **12 Juego.** Mercado del Acto I **[hay]**; con `streets_lost`, tres cartas **[hay]**.
- **13 Resultados.** Según bolsa.
- **14 Estado.** Sin cambios.
- **15 Transición.** Se despliega el mapa. → `act1`
- **16 Recursos.** Arte `market`. Sonido `amb-market`.

## `act1` — Tres caminos

- **1 Id.** `act1` (existente; texto sin cambios).
- **2 Lugar.** Mapa del valle.
- **3 Propósito.** Página de cambio de capítulo. Entrega el estado al Capítulo II.
- **4 Entrada.** `crypt` resuelta. Evento de mapa **[hay]**.
- **5 Presentes.** Nadie.
- **6 Entorno.** Tres caminos salen de Brasal. En el mapa se ve lo que haya quedado del pueblo.

**7–8 Narración y diálogo.**

| Nº | Voz | Retrato y pose | Pos. | Dirección | Si | Texto |
|---|---|---|---|---|---|---|
| 01 | narrador | — | — | Canon | | La cripta era solo la primera puerta. El Hueco tira de Brasal desde tres sitios a la vez: las calderas, el lago y el bosque. |
| 02 | narrador | — | — | Canon | | Se puede ir a los tres. No se puede llegar a tiempo a todos. |

- **9 Emociones.** Amplitud y peso.
- **10 Cámara.** Lámina de capítulo `chapter-1`; después, el mapa se abre con las tres rutas.

**11 Elecciones.** Ninguna; el siguiente paso es del mapa.

- **12 Juego.** Quedan abiertas `i1`, `i2` e `i3` **[hay]**.
- **13 Resultados.** Fin del Capítulo I.
- **14 Estado.** Se exporta entero (ver [finales](../outcomes/outcomes.md)).
- **15 Transición.** Al Capítulo II.
- **16 Recursos.** Arte `chapter-1`, `world-map`. Sonido `amb-wind`, `sfx-hammer-seven`. Voz: narrador (grabada).
