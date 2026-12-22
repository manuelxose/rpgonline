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

