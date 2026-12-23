# Informe del Hito 07 — El asedio a la Torre Quebrada

Rama `feature/torre-quebrada`. Sin unir a `main` ni desplegar. Diseño y arquitectura: [ASEDIO-TORRE-QUEBRADA.md](ASEDIO-TORRE-QUEBRADA.md).

## Qué entra

- **Motor vertical.** Una casilla puede tener varias superficies. Hay plantas apiladas, puentes con paso por debajo, escalas,
  saltos, caídas, vuelo entre plantas, visión y alcance en altura y cobertura. Los mapas y partidas anteriores no cambian.
- **Escenario** de 44 × 34 casillas, de −3 a 19 niveles: valle, garganta, muralla, barbacana, patio, torre, armería y grutas.
- **Asedio configurable.** Rejas enlazadas a palancas ocultas, brecha, oleadas, posaderos, rescates y sucesos de calendario.
  La muralla se abre en la tercera campanada y la torre pierde media planta en la sexta.
- **Creador de mundos** con plantas, conexiones, objetos, asedio y sucesos. Un asedio completo se monta sin tocar código.
- **Campaña.** La misión «La Torre Quebrada» del Acto II guarda el resultado, los rescatados y si Hadrac salió, y lo recuerdan
  escenas posteriores.
- **Salas en línea.** El anfitrión elige escenario. Antes de este hito las salas solo jugaban la Cripta.
- **Arte.** Kit de fortaleza y de asedio, cascada horneada, valle con bosque y montañas, y una escena maestra de Blender con
  nueve renders y la cinemática de apertura.

## Aceptación en navegador

| Lo que se pedía | Prueba |
|---|---|
| Un héroe pasa bajo un puente y otro lo cruza; los dos se eligen por separado | `e2e/torre-quebrada.spec.ts`, primera prueba, con ratón |
| Disparo entre alturas; una muralla para la flecha | segunda prueba |
| Una reja cambia la ruta | segunda prueba: la palanca de arriba cierra el portón de abajo |
| Ruta subterránea a otra altura | segunda prueba: garganta → gruta por el túnel |
| Un volador llega a una plataforma alta | segunda prueba: la corona está al alcance de Ysmar |
| Llegan refuerzos | segunda prueba |
| Una caída se resuelve | segunda prueba: Kael cae con el adarve y pierde vida |
| La cascada no se para | segunda prueba: su reloj avanza de principio a fin |
| La campaña guarda el resultado | tercera prueba, con recarga incluida |
| El escenario se abre, modifica y guarda en el Creador | `e2e/editor-siege.spec.ts` |
| Dos jugadores ven lo mismo | cuarta prueba, con dos navegadores, y `apps/game-server/src/room.spec.ts` |

Las pruebas se hicieron en el puerto 4310. El 4200 lo usaba otra sesión.

## Regresión

| Pruebas | Resultado |
|---|---|
| Reglas (`packages/game-core`) | 354 de 354 |
| Cliente (`apps/web`) | 61 de 61 |
| Servidor (`apps/game-server`) | 9 de 9 |
| Navegador: asedio | 4 de 4 |
| Navegador: Creador, cinemáticas y plantas | 9 de 9 |
| Navegador: libro, arte, narración, cuatro jugadores y partida completa | pasan; 2 se saltan porque necesitan las grabaciones del narrador, que no están en git |
| Navegador: Silvia | 2 de 2 |
| Navegador: partida completa del Paso del Cuervo | pasa |

La fila del libro, el arte, la narración y los cuatro jugadores se pasó antes del último arreglo de las grutas; las demás, después.

## Material

- [partida.mp4](art/torre-quebrada/partida.mp4): el combate de la segunda prueba, grabado del juego.
- [capturas](art/torre-quebrada/capturas): seis momentos de la misma prueba.
- [renders](art/torre-quebrada/renders) y [cinematica.mp4](art/torre-quebrada/cinematica.mp4): la escena de Blender.

## Equilibrio

Doce partidas de bots por tamaño de grupo. Son bots: orientan, no sustituyen a jugadores.

| Héroes | Victorias |
|---:|---:|
| 1 | 25 % |
| 2 | 67 % |
| 3 | 75 % |
| 4 | 75 % |

## Rendimiento

RTX 3070 Laptop, GPU por fotograma en ms. El presupuesto de 60 FPS es 16,7 ms.

| Calidad | Vista de juego | Mapa entero |
|---|---:|---:|
| Media | 6,8 | 12,7 y 23,3 |
| Alta | 6,6 | 23,7 y 32,7 |
| Ultra | 8,2 | sin dato |

- La vista de juego cumple en todas las calidades. Con el mapa entero en pantalla no se garantiza.
- Con la gráfica integrada Iris Xe, media tarda 54 ms: ahí solo sirve la calidad baja. En el Paso del Cuervo pasa lo mismo.

Detalle y condiciones en [PERFORMANCE.md](art/PERFORMANCE.md).

## Fallos encontrados al validar, ya corregidos

- Las salas en línea solo jugaban la Cripta y el cliente montaba siempre su tablero.
- Montar el asedio congelaba la página unos 31 s. Ahora el primer dibujo sale a los 1,5–1,9 s, o a los 6–10 s con el equipo cargado.
- En el paso tras la cascada, la roca y una aguja del cantil tapaban a la figura. Ahora se ve en los cuatro giros de cámara.
- La cinemática podía acabar sin verse, o no descodificarse en Chrome.
- A 1280 px los letreros de la barra superior se pisaban.

## Qué falta o queda por debajo de lo pedido

- **Hadrac, Ysmar y la Tejedora no tienen figura propia.** Llevan el cuerpo de Brannoc, Seradyn y el barghest hasta que sus
  modelos pasen las puertas de anatomía.
- **Los renders son de 2560 × 1440, no 4K.** Con la GPU compartida con otras sesiones, un 4K no terminó en 20 minutos.
- **WebGPU.** El corte por plantas, la roca, la cascada y el humo solo funcionan en WebGL, el camino por defecto.
- **`validate_assets.py` falla** en `campaign/who-aldous.sm.webp`, que falta en el manifiesto. Ya fallaba en `main`.
- **Rendimiento con el mapa entero.** No llega a 60 FPS de forma fiable en media ni en alta, tampoco con la RTX 3070.
- **Dos fallos vistos y sin causa confirmada.** El medidor de rendimiento se cayó dos veces tras muchos montajes seguidos, con la memoria
  del equipo casi agotada. Una carga perdió el contexto gráfico y la escena quedó a oscuras; no se repitió en cuatro cargas.
- **Unión con `main`.** `main` ha avanzado mucho y chocan 17 archivos, entre ellos `engine.ts`, `ai.ts`, `map.ts`, `board.ts` y `game.ts`.
  Al unir hay que repetir toda la regresión.
