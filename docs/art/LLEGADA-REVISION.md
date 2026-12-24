# Revisión de arte de la llegada

La hizo un agente independiente, que no escribió el código, mirando el juego real en `localhost:4200`: vídeos de 1920×1080 con sonido, fotogramas sueltos y la partida en marcha. Cómo funciona la llegada está en [LLEGADA.md](../LLEGADA.md).

## Primera ronda: no aprobada

Ningún criterio de rechazo automático, pero sí dos fallos que impedían aprobar.

| Hallazgo | Qué era | Qué se hizo |
|---|---|---|
| **Bloqueo.** Eldric, Maelis, Ismere y Orsen bajaban sin cabeza | El plano de la grieta pasaba por el eje del héroe y tapaba lo que quedaba detrás | La grieta se dibuja a la profundidad de la espalda, en el mismo sitio de la pantalla |
| **Bloqueo.** La bruma se tragaba el aterrizaje de Torvald y a medio Nilo | La bruma subía hasta la cintura junto al héroe | Techo bajo la rodilla cerca del héroe (`lid`) hasta que se incorpora, y bruma más fina a cielo abierto |
| Hacha 8 cm bajo la losa | Pose de la mano en el clip | Clip corregido en Blender: el filo queda a 2 cm |
| Suelas y dagas hundidas de 6 a 10 cm | Cada cuerpo flexiona el esqueleto común de forma distinta | `scrub.plant` mide las suelas en cada figura y la apoya: entre −2,3 y +2,7 cm |
| Tirón de cámara al empezar y al acabar | La velocidad cambiaba 13,2 u/s en un fotograma | Muelle amortiguado y vuelta de 1,05 s: 1,3 u/s como mucho |
| Líneas del tablero sobre la bruma en la torre | La rejilla recuperaba su tinta durante la carga | Oculta hasta que vuelve el control |
| Fase 1 casi invisible | Entraba tarde y sin aire | Más polvo aspirado, distorsión desde el principio, luz en las juntas |
| La capa de Kael ardía hasta el salmón | La luz del golpe, pegada a la tela | Tope de luz en lo ya formado: del 45 % de píxeles quemados al 0 % |
| Parón de 430–616 ms al volver el control | La ficha del héroe se creaba en ese instante | Se monta durante la llegada, invisible e inerte |
| Golpe solo por debajo de 120 Hz | Faltaba ataque en medios | Ataque en medios de 7 a 12 dB sobre lo anterior |
| Todas las grietas con la misma forma | Un solo contorno | Anchura y dientes por perfil (`gash`) |
| El impacto no rebotaba | Dos claves en la flexión | Rebote de 2,5 cm |

Al repetir las capturas aparecieron tres fallos que la revisión no había señalado:

- **Destellos blancos de un fotograma.** El tope de luz dividía entre casi cero cuando la luz ambiente salía negativa: un −0,17 pasaba a +289. Se corta en cero. Medido en los 492 fotogramas de la Cripta: los picos de 50–330 han desaparecido.
- **Un arco tapaba a tres héroes en la torre.** La vista se elegía antes de que cargara el decorado. Ahora lo espera. Tres cargas seguidas, la misma vista.
- **Los primeros hilos de la silueta parpadeaban.** Entran más apagados.

## Segunda ronda: aprobada

El mismo revisor, sobre películas nuevas de la Cripta y del Paso del Cuervo, fotogramas de la torre y la partida en vivo. **Ningún criterio de rechazo automático y los dos bloqueos resueltos.**

| Aspecto | Primera | Segunda |
|---|---|---|
| Calidad cinematográfica | 7 | 8 |
| Complejidad visual | 8 | 8 |
| Materialización | 4 | 8 |
| Animación natural | 7 | 8 |
| Peso | 7 | 8 |
| Aterrizaje | 5 | 8 |
| Bruma | 6 | 8 |
| Luz | 7 | 8 |
| Sincronía del sonido | 9 | 9 |
| Integración con el escenario | 6 | 7 |
| Orden de la secuencia | 8 | 9 |
| Rendimiento | 6 | 6 |

Lo que pidió y lo que se hizo después de su aprobado. Estos cambios los comprobó sobre capturas quien los programó, no el revisor:

| Hallazgo | Qué era | Qué se hizo |
|---|---|---|
| Rayas horizontales junto a las grietas | El grano fino del filo modulaba también el halo ancho, y el aire se deformaba igual en una grieta lejana que en una cercana | El halo sigue la grieta y no sus dientes; la distorsión va en proporción al tamaño en pantalla |
| Destellos con forma de junta sobre tierra | La luz corría por las juntas de las losas en cualquier suelo | Sobre suelo natural no hay juntas: solo vetas |
| Las casillas azules aparecían de golpe | El tablero las pintaba al volver el control | Suben con las líneas del tablero |
| Los héroes ya posados se estiraban mientras caía otro | Sus gestos de reposo corren al azar | Esperan a que llegue el último |
| Saltos de 110–164 ms al volver el control | La máquina estaba saturada, y parte del trabajo del cambio de turno caía en ese fotograma | Medido otra vez con la gráfica dedicada: queda un fotograma de 56 ms, casi todo esperando a que el navegador pinte la barra, y ninguno más pasa de 26 ms. Está en [PERFORMANCE.md](PERFORMANCE.md) |

Queda como está:

- La cuarta grieta del Paso cruza por delante de Torvald entre 6,00 y 6,45 s.
- El golpe sigue teniendo casi toda su energía por debajo de 120 Hz, y el del mago destaca poco sobre su preludio.
- En el Paso, tres o cuatro fotogramas del cuarto destello dejan ver rayas de sombra sobre la tierra.

No se revisó: la fluidez en una máquina libre, el sonido de oído, los presets Medio y Ultra, el movimiento reducido, el móvil, ni diez de los veintiún héroes en esta ronda.

Fotogramas: [fases](qa/llegada/fases.jpg) y [perfiles](qa/llegada/perfiles.jpg).
