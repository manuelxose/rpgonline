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
