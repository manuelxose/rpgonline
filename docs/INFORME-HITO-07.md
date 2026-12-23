# Informe del Hito 07 — El asedio de la Torre Celestial

Rama `feature/torre-quebrada`. Sin unir a `main` ni desplegar. Diseño y arquitectura: [ASEDIO-TORRE-CELESTIAL.md](ASEDIO-TORRE-CELESTIAL.md).

**Estado: pendiente del visto bueno del autor del juego.** La primera versión se rechazó el 23/12/2026: ni la misión, ni los mandos, ni el
tablero, ni el arte eran los de la referencia. Este informe describe la que la sustituye.

## Qué cambia respecto a la versión rechazada

| Se rechazó por | Ahora |
|---|---|
| Era otra misión | El asedio de la Torre Celestial, con sus salas, conexiones y dinámicas |
| Los mandos eran inventados | Sir Alric Farrow y Belthir, con figura propia esculpida y 26 animaciones cada uno |
| La cascada era decorado | Es una de las tres puertas: el agua se aparta con la puerta abierta y se junta al cerrarla |
| Faltaban la armería, la barbacana, las palancas y los laterales | Están las doce zonas del mapa. Los héroes salen de la armería y las tres palancas están en la barbacana |
| El arte no se parecía a las láminas | Interiores cálidos en corte por plantas, roca mojada, foso, basalto y castillo monumental |

Se conserva de la primera versión lo que no dependía del tablero: el motor vertical, el asedio configurable, el Creador de mundos y las salas en línea.

## Qué entra

- **Tablero** de 36 × 41 casillas, de −0,5 a 10 unidades de altura, con el castillo, el alto de la cascada, los dos laterales y el nido.
- **Reglas:** ocho campanadas, ocho puntos de brecha, tres puertas y tres palancas ocultas con una sola cerrada a la vez, aplastamiento,
  paso tras la cascada, vuelo de Belthir, refuerzos, una araña por turno y fuerza de apoyo.
- **Guarnición:** los Brutos de la barbacana no salen de ella. Sin esta regla, las partidas de dos héroes se perdían en la tercera campanada.
- **Campaña:** guarda el resultado y los rescatados. Da el Escudo de la Torre si cae Alric, y 25 o 50 de oro si se aguanta por poco.
- **Sucesos propios:** cae un tramo del adarve, se abre un muro entre la sala y la armería, y se parte la corona de la torre.
- **Cinemática y lámina del libro** nuevas, filmadas en el propio juego.

## Aceptación en navegador

| Lo que se pedía | Prueba |
|---|---|
| Dos figuras, una debajo de la galería y otra encima, se eligen por separado | `e2e/torre-quebrada.spec.ts`, primera prueba, con ratón |
| La puerta de la cascada da acceso y está animada | segunda prueba: al tirar de la palanca se cierra, el agua se junta y la ruta de Alric desaparece |
| Los mandos y las arañas llevan su propia figura | segunda prueba |
| Un volador llega a lo alto de la torre | segunda prueba |
| Llegan refuerzos | segunda prueba |
| Una caída se resuelve | segunda prueba: Kael baja con el muro que cede |
| La cascada no se para | segunda prueba: su reloj avanza de principio a fin |
| La campaña guarda el resultado | tercera prueba, con recarga incluida |
| Dos jugadores ven lo mismo | cuarta prueba, con dos navegadores, y `apps/game-server/src/room.spec.ts` |
| El escenario se abre, modifica y guarda en el Creador | `e2e/editor-siege.spec.ts` |

## Regresión

| Pruebas | Resultado |
|---|---|
| Reglas (`packages/game-core`) | 359 de 359 |
| Cliente (`apps/web`) | 61 de 61 |
| Servidor (`apps/game-server`) | 9 de 9 |
| Navegador: asedio, Creador del asedio, cinemáticas, libro, plantas, arte y efectos | 25 de 26 a la primera; la que falló era la cinemática del asedio, y pasa tras corregirla |
| Navegador: Paso del Cuervo, partida completa, mesa, sala de cuatro, narración, Silvia, menú, Creador y accesibilidad | 23 pasan; 2 se saltan porque necesitan las grabaciones del narrador, que no están en git |

Después de estas pasadas solo cambió la intensidad del halo de los fuegos en los castillos y la codificación de la cinemática.

## Fallos encontrados al validar, ya corregidos

- La cinemática nueva no se descodificaba en Chrome: salía en rango de color completo. El guion que la filma ya la codifica bien.
- Con la cámara en el lateral oeste, el tejado de la torre tapaba media pantalla. Ahora se abre lo que tapa a quien está actuando.
- Al cerrar la puerta de la cascada desde la palanca, el agua no se juntaba.

## Material

- [partida.mp4](art/torre-celestial/partida.mp4): la segunda prueba, grabada del juego.
- [capturas](art/torre-celestial/capturas): momentos del juego.
- [cinematica.mp4](art/torre-celestial/cinematica.mp4): la apertura, filmada en el juego.
- [renders](art/torre-celestial/renders): la escena maestra de Blender.

## Equilibrio

Doce partidas de bots por tamaño de grupo. Son bots: orientan, no sustituyen a jugadores.

| Héroes | Victorias |
|---:|---:|
| 1 | 10 de 12 |
| 2 | 4 de 12 |
| 3 | 6 de 12 |
| 4 | 6 de 12 |

Con un solo héroe es demasiado fácil y con dos, algo difícil. Conviene ajustarlo con partidas de personas.

## Rendimiento

RTX 3070 Laptop, 2049 × 1152, ms por fotograma. El presupuesto de 60 FPS es 16,7 ms.

| Calidad | Vista de juego, GPU / CPU | Mapa entero, GPU / CPU |
|---|---:|---:|
| Media | 2,7 / 4,3 | 5,5 / 27,7 |
| Alta | 6,1 / 9,8 | 5,9 / 36,2 |

La vista de juego cumple. Con el mapa entero en pantalla el procesador se queda en unos 30 FPS. No se han medido en este tablero las calidades
baja y ultra ni la gráfica integrada. Detalle en [PERFORMANCE.md](art/PERFORMANCE.md).

## Qué falta o queda por debajo de lo pedido

- **Paso tras la cascada con la llegada ocupada.** Se bloquea. En la referencia la figura sale en la casilla libre más cercana.
- **La guarnición no tiene mando en el Creador.** Se edita en el JSON del mapa.
- **Los renders de Blender quedan por debajo del juego** en luz y ambiente. Por eso la lámina y la cinemática salen del juego.
- **WebGPU.** El corte por plantas, la roca, la cascada y el humo solo funcionan en WebGL, el camino por defecto.
- **`validate_assets.py` falla** en `campaign/who-aldous.sm.webp`, que falta en el manifiesto. Ya fallaba en `main`, y corta la comprobación ahí.
- **Unión con `main`.** `main` ha avanzado mucho y tocará resolver choques en el motor y el tablero. Al unir hay que repetir toda la regresión.
