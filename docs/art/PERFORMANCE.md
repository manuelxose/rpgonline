# Rendimiento de arte

Las secciones de miniaturas y tablero son históricas. La tabla de preajustes mide la versión con figuras GLB, sin pergamino abierto ni efectos de lanzamiento.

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

## Preajustes en partida (17-12-2026)

Cripta, sala inicial con los cuatro héroes y figuras GLB. Viewport de 1366×768 con una densidad de píxeles de 1,5. El preajuste se cambia con `settings.patch({ quality })`, que reconstruye el tablero sin recargar.

| Preajuste | Búfer | Draw calls | Triángulos | Luces | FPS (panel visible) | GPU mediana |
|---|---|---|---|---|---|---|
| Bajo | 1092×614 | 128 | 162 k | 0 | 52–61 | 1,3 ms |
| Medio | 2049×1152 | 229 | 303 k | 6 | 58 | 3,2 ms |
| Alto (bloom) | 2049×1152 | 246 | 303 k | 10 | 61 | 4,6 ms |
| Ultra (bloom) | 2356×1324 | 246 | 303 k | 16 | 31–36 | 13,6 ms |

El montón JS ronda 150–185 MB, con 130–237 geometrías y 39–61 texturas.

Los FPS salen de contar `requestAnimationFrame` durante 3 s con el panel visible. La columna de GPU usa `EXT_disjoint_timer_query_webgl2`, pero se midió con el panel oculto, cuando la GPU baja de reloj. Se acepta como orden de magnitud, no para comparar variantes. Ultra es el único preajuste por debajo de 60 FPS en este equipo. Las causas posibles son un 32 % más de píxeles, 16 luces puntuales en el shader directo y dos sombras cúbicas. Los A/B con el panel oculto no fueron concluyentes, así que no se ha cambiado nada.

## Pendiente

- Ultra: repetir el A/B con el panel visible (escala 1,0 frente a 1,15, 10 frente a 16 luces, con y sin sombras de antorcha) y recortar lo que más cueste.
- Medir las Forjas y el Santuario con el mismo procedimiento.
- Preajuste Bajo: valorar sustituir los perfiles esculpidos por cápsulas y reducir segmentos.
- Instanciar los props repetidos (barriles, escombros).
