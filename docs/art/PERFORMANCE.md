# Rendimiento de arte

Las mediciones de esta página son históricas. Falta medir la versión con figuras GLB, equipo dinámico, pergamino y efectos de lanzamiento.

Equipo de referencia: RTX 3070 Laptop 8 GB, viewport 1366×768, Chrome del panel integrado.

## Miniaturas (estudio, calidad Ultra, sombras activas)

| Figura | Antes de fusionar | Después |
|---|---|---|
| Sylra | 226 draw calls · ~31 k tris | 126 draw calls · 25,7 k tris · 65 mallas |
| Seradyn | — | 63 draw calls · 12,5 k tris · 38 mallas |

Los draw calls del estudio incluyen la pasada de sombras.

## Tablero

Cripta, sala inicial con cuatro héroes: 702 draw calls y 129 k triángulos por fotograma (con sombras), 259 geometrías y 27 texturas. La arquitectura añade de 2 a 4 mallas por sala, porque se hornea por sala y lado.

Con los props fusionados (puertas, rejas, cofres, sarcófagos y estatuas pasan por `bake()`), la misma vista baja a 561 draw calls y 152 k triángulos.

## Pendiente

- Medir FPS reales en partida con el grupo completo y enemigos (`window.__aoth.board`).
- Preajuste Bajo: valorar sustituir los perfiles esculpidos por cápsulas y reducir segmentos.
- Instanciar los props repetidos (barriles, escombros).
