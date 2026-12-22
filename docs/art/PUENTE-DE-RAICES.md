# El Puente de Raíces: escenario, figuras y demostración autónoma

Misión `root_gully` (El Barranco) → `sap_heart` (El Corazón de Savia). Diciembre de 2026, rama `feature/rootbridge-cinematic`. Todo vive dentro del juego: no hay prototipo aparte.

## Verla

- Desde la campaña, como cualquier misión.
- Demostración autónoma: botón del menú, o `/?demo` (`&seed=<n>` fija la semilla). Usa su propia ranura de guardado y solo existe en partida local.
- Un toque, una tecla o el ratón devuelven el mando al momento. A los 15 s sin tocar nada, sigue sola; se puede apagar desde su panel.

## Qué hay y dónde

| Pieza | Archivo |
|---|---|
| Barranco: tierra, paredes, puente, bosque, faroles | `render/art/gorge.ts` |
| Sala del Corazón: cuenco de raíces, tronco, savia, cristales | `render/art/heartwood.ts` |
| Raíces, corteza, musgo, «lo que tapa a la figura se deshace» | `render/art/roots.ts` (reutilizable en cualquier mapa) |
| Raíz y corazón como figuras | `render/art/root-figures.ts` |
| Sabueso y Cuervo | `render/art/hound.ts`, `hound-clips.ts`, `crow-figure.ts` |
| Cultista y Morvane | `art/scripts/robed_figure.py` → `hero_rig.py` → `render/art/cast-figure.ts` |
| Demostración | `packages/game-core/src/director.ts` (decide) y el panel del cliente |
| Capturas y sesión larga | `art/scripts/rootbridge-capture.mjs`, `art/scripts/rootbridge-demo.mjs` |

Cultista y Morvane salen de la base anatómica MPFB (CC0) con telas simuladas en Blender; no se ha usado ningún servicio de pago. El Cultista nuevo sustituye al anterior en **todos** los mapas.

## Decisiones que cambian algo más que el dibujo

- **Rejilla del Barranco.** A petición expresa, el puente pasó de una casilla de ancho a ocupar casi todo el mapa, con una garganta de 4. La regla de las raíces se adaptó de «una casilla por turno» a «una fila por turno», y se sigue cerrando en 6 turnos (`docs/MISIONES.md`, II-3b).
- **Efectos.** Cada uno se apaga por separado en Gráficos; el HUD se dibuja aparte, a resolución nativa.
- **Suavizado de bordes.** Solo lo lleva el búfer donde se dibuja la escena; en Medio es ×2. Afecta a todos los mapas de exterior.

## Lo que hace la demostración para no hacer trampas

Llama a `botCommand()` y envía las órdenes de una en una, como un jugador. No usa `autoplay`, no lee información oculta ni toca dados. La semilla elige entre cuatro estilos de juego. Si pasa 6 s sin progreso, vuelve a pensar.

## Validación (22 de diciembre de 2026)

| Prueba | Resultado |
|---|---|
| Sesión autónoma de 15 min, semilla 777 | Victoria, reinicio sola y segunda partida en la segunda sala; parada máxima 4,6 s, 0 rescates |
| Semillas 11, 22, 33, 44 y 55, partidas enteras | 5 victorias en 272–536 s, 0 rescates |
| Derrota, resumen y reinicio; mando manual por toque y por tecla | `e2e/demo.spec.ts`, 4 pruebas |
| Sonido entrando desde el menú | Suena. Con el enlace `/?demo` el navegador exige un toque antes |
| Unidad | cliente 67, reglas 329, servidor 8 |
| E2E completa | 43 pasan, 2 omitidas, 3 fallan: dos fallan igual en la base (`book.spec.ts:90` y `:147`); la de plantas era de esta rama y está corregida |
| Consola | Solo el 404 que ya existía |

Un intento de la sesión larga, grabando vídeo, se quedó colgado a los 11 min con el navegador entero esperando a la tarjeta gráfica, mientras otras baterías gráficas arrancaban en la misma máquina. No se ha repetido y no se conoce la causa.

## Arte: lo que queda

Segunda revisión independiente: todo «pasa con arreglos». Se corrigieron la cintura del Cultista, el gesto de Morvane, los cortes en el muro de raíces y las raíces sueltas; esos arreglos no han tenido una tercera revisión. Quedan: pelo de Morvane en tiras visible muy de cerca, poco detalle en el fondo del barranco bajo el puente, y la cascada con bordes duros.
