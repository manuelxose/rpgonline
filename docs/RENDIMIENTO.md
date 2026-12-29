# Rendimiento (medido)

## Cómo se midió

Fecha: 17/12/2026.

**Equipo y entorno:**
- Portátil con **NVIDIA GeForce RTX 3070 Laptop**, ANGLE con Direct3D 11.
- Chromium del panel de navegador de Claude Desktop.
- Viewport de 1920×1080 con `devicePixelRatio` 1,5.
- Build de **desarrollo** (`ng serve`, sin optimizar). Un build de producción solo puede ir igual o más rápido en CPU; la carga de GPU es la misma.

**Procedimiento** (script en la consola de la página, usando el gancho de desarrollo `window.__aoth`):
1. Se fija el preset en `localStorage`, se recarga y se pulsa *Nueva partida*.
2. Se cuentan los `requestAnimationFrame` durante 5 s en **La Entrada Olvidada**, la escena de inicio.
3. Se usa `skipToBoss` y, cuando termina la animación, se miden otros 5 s en **El Trono Ceniciento**. Es la escena más pesada: todas las áreas reveladas, Varkhul, braseros, sellos y niebla.
4. Las llamadas de dibujo y los triángulos salen de `renderer.info.render` del último frame.

## Resultados

| Preset | Resolución interna | Escena | FPS medios | Peor frame | Draw calls | Triángulos | Heap JS |
|---|---|---|---|---|---|---|---|
| **Bajo** | 1920×1080 (pixel ratio 1) | Entrada | 59,0 | 116,7 ms (frame de arranque) | 384 | 30 296 | — |
| **Bajo** | 1920×1080 | Trono + jefe | **60,2** | 16,8 ms | 598 | 46 656 | — |
| **Medio** | 2880×1620 | Entrada | 60,2 | 16,8 ms | 736 | 55 802 | — |
| **Medio** | 2880×1620 | Trono + jefe | **60,2** | 16,9 ms | 2 011 | 138 686 | 88 MB |
| **Alto** | 2880×1620 | Entrada | 60,2 | 16,8 ms | 736 | 55 802 | — |
| **Alto** | 2880×1620 | Trono + jefe | **55,8** | 33,4 ms | 2 014 | 138 692 | 102 MB |

60 FPS es el límite de refresco de la pantalla (vsync).

## Diferencias entre presets (código: `board.ts`, `art/*`)

| | Bajo | Medio | Alto |
|---|---|---|---|
| Antialiasing | no | sí | sí |
| Pixel ratio máximo | 1 | 1,5 | 2 |
| Sombras (luna) | no | PCF 1024² | PCF 2048² |
| Luces puntuales de props | 4 | 10 | todas |
| Partículas de atmósfera | ×0,3 | ×0,65 | ×1 |

En este equipo (`devicePixelRatio` 1,5), Medio y Alto renderizan a la misma resolución. Alto solo añade el mapa de sombras de 2048² y todas las luces de props. Por eso el número de draw calls es casi igual pero el coste de GPU por frame es mayor: 55,8 FPS en la escena del jefe.

## Lectura honesta

- En esta GPU de gama alta, los tres presets van a 55–60 FPS a 1080p.
- **No se ha medido** en una GPU integrada ni a 1366×768 ni a 2560×1440 en hardware real. Las tres resoluciones se comprobaron visualmente (maquetación), no en rendimiento.
- **Coste principal en Medio y Alto: unas 2000 draw calls en la escena del jefe.** Los props (huesos, velas, escombros, piezas de las miniaturas) no se instancian; solo se instancian suelos y muros. Es la primera optimización recomendada para el Hito 02: fusionar geometría estática por área e instanciar los props repetidos.
- **Bundle inicial de producción: 5,5 MB** (1,48 MB transferidos con compresión). Three.js y el WASM de Rapier incrustado son la mayor parte.

## Actualización: héroes animados (22/12/2026)

Mismo portátil (RTX 3070 Laptop), Chrome sin ventana con ANGLE D3D11, 1920×1080, preset Medio, build de desarrollo, 6 s por medida. «Antes» es el commit `c4e146f`.

| Escena | Antes | Después | Percentil 95 (antes / después) |
|---|---|---|---|
| La Entrada Olvidada | 59,3–60 | 60 | 16,8 / 16,8 ms |
| El Trono Ceniciento, con Varkhul a la vista (GPU compartida con otros programas) | 48,4 · 51,2 · 55,8 | 47,9 · 50,7 · 53,2 | 33,3–33,4 / 33,4 ms |
| La misma sala, equipo libre: grupo original | sin medir | 57 | — / 16,8 ms |
| La misma sala, equipo libre: Torvald, Nilo, Vesna y Runa | — | 52,2 | — / 33,3 ms |

- **Tras unir `main`, con las mallas nuevas:** 60 FPS en la entrada y en la sala del jefe con los dos grupos, a 45.000 triángulos por figura. Con Orsen, Liss, Ingrith y Sabeth, 59,3 en la sala del jefe y un fotograma suelto de 67 ms. Percentil 95 de 16,8 ms en todos. Una medida de 6 s por escena, el mismo día. No se ha investigado a qué se debe la mejora.
- **Antes de unir `main`, la sala del jefe no llegaba a 60 FPS.** Tampoco llegaba antes de los héroes: medidas alternadas, las dos versiones se solapan. Con el equipo libre solo se ha medido la nueva; hubo un tirón aislado de 317 ms en una de las dos tandas.
- Las figuras ya no son más pesadas: Kael pasa de 32 305 a 29 546 triángulos y de 5 materiales a 1. El controlador de los cuatro héroes gasta 0,25 ms de CPU por fotograma.
- Los clips se comparten entre los dieciocho héroes: 3,5 MB (586 KB con gzip) una sola vez. Con los gestos de los hechizos (28-12-2026) son 340 clips y 5,4 MB (2,0 MB con gzip); los 45 nuevos suman 1 MB (0,4 MB con gzip).
- Lo que cuesta un hechizo en su peor momento, medido sin GPU en los 111: 7 llamadas de dibujo de mediana (29 el que más, *Coro del rescoldo*), 319 partículas como mucho (*Infierno*) y menos de 0,15 ms de CPU por fotograma. *Dragón desatado* gasta 7 ms una sola vez, al formar el cuerpo. Falta medir el relleno de pantalla en una GPU de verdad.
- No se ha medido en otra GPU ni en móvil.
