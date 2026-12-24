# Informe del Hito 07 — El asedio de la Torre Celestial

Unido a `main` el 24/12/2026, sin desplegar. Diseño y arquitectura: [ASEDIO-TORRE-CELESTIAL.md](ASEDIO-TORRE-CELESTIAL.md).

**Estado: aceptado por el autor del juego el 24/12/2026.** La primera versión se rechazó el 23/12/2026: ni la misión, ni los mandos, ni el
tablero, ni el arte eran los de la referencia. La segunda se rechazó por el arte y por el plano: el llano quedaba detrás y tras la cascada
había una cueva. La tercera cambió el mapa, y se rechazó por el detalle: la cascada quedaba lejos de la lámina, el castillo parecía un bloque
de hormigón y los derrumbes no se notaban. Este informe describe la cuarta: mismo mapa y mismas reglas, con río, piedra y ruinas rehechos.

## Qué cambia respecto a las versiones rechazadas

| Se rechazó por | Ahora |
|---|---|
| Era otra misión | El asedio de la Torre Celestial, con sus salas, conexiones y dinámicas |
| Los mandos eran inventados | Sir Alric Farrow y Belthir, con figura propia esculpida y 26 animaciones cada uno |
| La cascada era decorado | Es una de las tres puertas: el agua se aparta con la puerta abierta y se junta al cerrarla |
| Faltaban la armería, la barbacana, las palancas y los laterales | Están las doce zonas del mapa. Los héroes salen de la armería y las tres palancas están en la barbacana |
| El arte no se parecía a las láminas | Castillo modelado entero, con la luz de sus fuegos horneada, interiores en corte, torreones de pizarra y riscos esculpidos |
| El llano quedaba detrás | El llano de los atacantes está delante, al pie de la muralla |
| El río no cruzaba el castillo | Baja desde el fondo en varias caídas, pasa bajo el puente y sobre la sala, y cae en el llano |
| Tras la cascada había una cueva | Tras la gran caída se entra a la Sala del Agua, dentro del castillo |
| La cascada no llegaba al detalle de la lámina | Río simulado sobre la roca: unos 2.000 hilos que se parten en los salientes, con espuma, gotas y bruma |
| El castillo parecía un bloque de hormigón | Fuera, sillares grandes y fríos con musgo, contrafuertes, torreones con almenas y remates rotos; dentro, piedra cálida. Las escaleras laterales tienen peldaños y pretil |
| No se veía qué se destruía | Tres derrumbes con ruina propia: torrecilla y galería, tapiado de la escalera y corona de la torre |

Se conserva de la primera versión lo que no dependía del tablero: el motor vertical, el asedio configurable, el Creador de mundos y las salas en línea.

## Qué entra

- **Tablero** de 36 × 37 casillas en terrazas, de −0,5 a 15 unidades de altura: llano y poza, barbacana y sala, cruce y armería, nido y salida, con un lateral a cada lado.
- **Reglas:** ocho campanadas, ocho puntos de brecha, tres puertas y tres palancas ocultas con una sola cerrada a la vez, aplastamiento,
  paso tras la cascada, vuelo de Belthir, refuerzos, una araña por turno y fuerza de apoyo.
- **Guarnición:** los Brutos de la barbacana no salen de ella. Sin esta regla, las partidas de dos héroes se perdían en la tercera campanada.
- **Campaña:** guarda el resultado y los rescatados. Da el Escudo de la Torre si cae Alric, y 25 o 50 de oro si se aguanta por poco.
- **Sucesos propios:** una piedra descabeza la torrecilla y tira media galería; cede el tapiado de la escalera entre la sala y la armería con la otra media; se parte la corona de la torre.
- **Campana mayor:** en lo alto de la torre. Se toca una vez por partida: la siguiente oleada no entra y los invasores que ya están dentro pierden un turno. Se hunde con la corona.
- **Paso ocupado:** si las dos casillas del otro lado de la cascada están tomadas, quien entra sale en la casilla libre más cercana de la sala.
- **Cinemática y lámina del libro** nuevas, filmadas en el propio juego.

## Aceptación en navegador

| Lo que se pedía | Prueba |
|---|---|
| Dos figuras, una debajo de la galería y otra encima, se eligen por separado | `e2e/torre-quebrada.spec.ts`, primera prueba, con ratón |
| La puerta de la cascada da acceso y está animada | segunda prueba: al tirar de la palanca se cierra, el agua se junta y la ruta de Alric desaparece |
| Los mandos y las arañas llevan su propia figura | segunda prueba |
| Un volador llega a lo alto de la torre | segunda prueba |
| Llegan refuerzos | segunda prueba |
| La campana de la torre se toca y frena la oleada | primera prueba, con ratón |
| Una caída se resuelve | segunda prueba: Kael baja con la galería que cede |
| Lo que se destruye se ve | segunda prueba: las ruinas de los dos primeros sucesos aparecen al ocurrir, no antes |
| La cascada no se para | segunda prueba: su reloj avanza de principio a fin |
| La campaña guarda el resultado | tercera prueba, con recarga incluida |
| Dos jugadores ven lo mismo | cuarta prueba, con dos navegadores, y `apps/game-server/src/room.spec.ts` |
| El escenario se abre, modifica y guarda en el Creador | `e2e/editor-siege.spec.ts` |

## Regresión

| Pruebas | Resultado |
|---|---|
| Reglas (`packages/game-core`) | 879 de 879 |
| Cliente (`apps/web`) | 300 de 300 |
| Servidor (`apps/game-server`) | 22 de 22 |
| Navegador: asedio, Creador del asedio, cinemáticas, libro, plantas, arte y efectos | 26 de 26 |
| Navegador: Paso del Cuervo, partida completa, mesa, sala de cuatro, narración, Silvia, menú, Creador, isleta, introducción y accesibilidad | 23 pasan; 2 se saltan porque necesitan las grabaciones del narrador, que no están en git |

Todas se han pasado con el castillo y el río nuevos. Tras los últimos retoques de dibujo (agua del borde y luces) se repitieron las del asedio,
el Creador del asedio, plantas, arte, efectos, Paso del Cuervo, cinemáticas y libro: todas pasan. El resto no se ha repetido después. Dos del libro
fallaron por tiempo en una pasada con el equipo saturado; repetidas a solas, pasan las 12.

## Fallos encontrados al validar, ya corregidos

- La cinemática nueva no se descodificaba en Chrome: salía en rango de color completo. El guion que la filma ya la codifica bien.
- Con la cámara en el lateral oeste, el tejado de la torre tapaba media pantalla. Ahora se abre lo que tapa a quien está actuando.
- Al cerrar la puerta de la cascada desde la palanca, el agua no se juntaba.
- Tras la cascada se veía roca, como si fuera una cueva. Ahora se ve el muro de la Sala del Agua.
- Si las dos casillas del otro lado de la cascada estaban ocupadas, no se podía pasar. Ahora la figura sale en la libre más cercana de la sala.
- Las rejas traían sus propios pilares dentro de los arcos del castillo.
- Al caer la galería seguía viéndose la pasarela genérica encima, y parecía que no caía nada.
- Al caer la corona quedaban trozos de tejado y de muro flotando, porque el corte no llegaba al alero.
- El agua del borde del acueducto flotaba sobre la barbacana al abrirse el corte.

## Material

- [partida.mp4](art/torre-celestial/partida.mp4): la segunda prueba, grabada del juego.
- [capturas](art/torre-celestial/capturas): momentos del juego.
- [cinematica.mp4](art/torre-celestial/cinematica.mp4): la apertura, filmada en el juego.
- [renders](art/torre-celestial/renders): la escena maestra de Blender.

## Equilibrio

Doce partidas de bots por tamaño de grupo. Son bots: orientan, no sustituyen a jugadores.

| Héroes | Victorias |
|---:|---:|
| 1 | 11 de 12 |
| 2 | 8 de 12 |
| 3 | 10 de 12 |
| 4 | 10 de 12 |

Medido tras unir `main`, con sus especializaciones, objetos y bestiario. Antes de unirlo eran 11, 5, 9 y 10.

**La campana.** Con tres o más héroes los bots mandan a uno a tocarla. En las mismas partidas, con y sin ella (medido antes de unir `main`):

| Héroes | Sin campana | Solo frena la oleada | Frena la oleada y aturde (la que queda) |
|---:|---:|---:|---:|
| 3 | 16 de 24 | 11 de 24 | 17 de 24 |
| 4 | 31 de 36 | 32 de 36 | 31 de 36 |

Frenar solo la oleada no compensaba con tres héroes: quien sube falta varias rondas abajo, y los invasores que entran tan tarde ya no
alcanzan la Salida. Con el aturdimiento, subir ni regala la partida ni la estropea.

Con uno, tres y cuatro héroes sale fácil; con dos, algo menos. Conviene ajustarlo con partidas de personas.

## Rendimiento

RTX 3070 de portátil a 1920 × 1080, partida real con la cámara girando. La gráfica estaba caliente y se frenaba sola a menos de la mitad de su velocidad:

| Calidad | Paso del Cuervo | Torre Celestial |
|---|---:|---:|
| Baja | 136 FPS | 149 FPS |
| Media | 100 FPS | 45 FPS |
| Alta | 42 FPS | 34 FPS |

Así, la Torre solo pasa de 60 FPS en calidad baja. Con menos resolución (1600 × 900) y la cámara quieta llega a 60 en media. El coste está en pintar
las superficies, repartido entre castillo, riscos y terreno; el río casi no pesa. Detalle en [PERFORMANCE.md](art/PERFORMANCE.md).

## Qué falta o queda por debajo de lo pedido

- **Rendimiento en media y alta** con la gráfica caliente: 45 y 34 FPS.
- **La guarnición no tiene mando en el Creador.** Se edita en el JSON del mapa.
- **Los renders de Blender quedan por debajo del juego** en luz y ambiente. En la fachada de la sala, un estandarte cruza un ventanal; en el juego esa pared va siempre cortada. Por eso la lámina y la cinemática salen del juego.
- **Mirando desde detrás de la montaña** (cámara al norte) ya se ve el tablero, pero asoman trozos de roca y árboles cortados.
- **Desde el oeste, los pinos tapan parte de la escalera** de ese lado.
- **Gráfica integrada sin comprobar.** Al filmar sin forzar la gráfica rápida, una toma salió en negro y dos muy oscuras. La causa no está confirmada.
- **WebGPU.** El corte por plantas, la roca, la cascada y el humo solo funcionan en WebGL, el camino por defecto.
- **`validate_assets.py` falla** en `campaign/who-aldous.sm.webp`, que falta en el manifiesto. Ya fallaba en `main`, y corta la comprobación ahí.
  Sus reglas tampoco contemplan los archivos de este castillo, ni los del bosque, los personajes o las texturas de hitos anteriores.
- **Unión con `main`.** `main` ha avanzado mucho y tocará resolver choques en el motor y el tablero. Al unir hay que repetir toda la regresión.
