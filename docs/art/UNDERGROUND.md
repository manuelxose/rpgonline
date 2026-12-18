# Los subterráneos de ASHES

[Comparar las capturas de Chrome y ver los recorridos](underground.html) · [Mediciones](PERFORMANCE.md) · [Prompts y procedencia](../../art/underground/manifest.json)

## Diagnóstico en el puerto 4200

El cliente usa three.js con una cámara en perspectiva de 34°, distancia de 5 a 38 casillas, giro libre y por cuartos, inclinación de 0,1 a 1,54 radianes y modo cenital. Una casilla mide una unidad y los muros miden 1,25. La cara superior de las losas queda junto a Y=0. Las casillas sin descubrir se ocultan escalando las instancias a cero. Bajo las visibles había una mesa de 90 × 70 a Y=−0,42 que recibía sombras. Detrás quedaba el color de borrado casi negro de cada escenario. Faltaba geometría entre los muros y ese fondo.

Se revisaron las once entradas del registro. La ruta de carros, el árbol y la brecha urbana mantienen la mesa. Las ocho secciones subterráneas reciben un preajuste al registrarse. Se conservaron las filas originales, las áreas, los objetos y las reglas de exploración.

| Escenario | Casillas | Dirección visual |
| --- | --- | --- |
| La Cripta de las Cenizas | 24 × 18 | Osarios, caliza, cámaras funerarias azul pizarra y velas |
| Las Forjas Anegadas | 24 × 18 | Basalto, maquinaria, agua turquesa y rejillas de horno |
| El Santuario Hueco | 24 × 18 | Mármol, capiteles, escaleras suspendidas y bruma violeta |
| Las Galerías | 22 × 13 | Madera, puentes mineros, poleas y pozos verde cobre |
| La Veta Madre | 20 × 13 | Galería alta y abismo más profundo, vista girada de las minas |
| La Bóveda del Relicario | 22 × 14 | Necrópolis más cercana, contrafuertes y luz cálida |
| El Canal de Colada | 22 × 10 | Complejo industrial entre humos y canales de lava |
| El Crisol | 20 × 13 | Interior del complejo, tiro más profundo y reflejos de fundición |

## Capas y límites

- Cuatro pinturas originales de 1254 × 1254 con centro de fuga en el pozo. Los PNG se conservan en `art/underground/source`. Se exportaron a WebP de calidad 89 para el cliente. Cada familia comparte una pintura. La galería del borde y el centro del pozo usan distintas profundidades de proyección y admiten imágenes independientes.
- `underground.ts` reconstruye los rayos de la cámara en una malla de 48 × 28 segmentos. Intersecta dos esferas concéntricas alrededor del mapa. La proyección radial mantiene el muestreo dentro del círculo inscrito, incluso en vista rasante. La traslación se limita suavemente y el giro sigue la cámara. Con una sola pintura se interpolan las coordenadas antes de leer la textura. El plano está al fondo del búfer de profundidad.
- `underground-contour.ts` agrupa instancias por módulo. Usa el borde de las celdas que ya se ven y una semilla por lado. Las zonas nuevas desplazan el decorado anterior al descubrirse. Ninguna pieza modifica la malla de navegación, la visión o la selección de casillas. Las estructuras quedan por debajo de los muros. Los efectos de luz y bruma se atenúan en profundidad.
- `art/scripts/underground_contour.py` genera tres riscos, escombros, una pasarela, un arco funerario, una chimenea y una escalera con pilares. Piedra procedural, madera y metal CC0 de ambientCG (`acg-planks020`, `acg-metal056b`). Se reutilizan las luces y las superficies PBR del juego. El GLB tiene 9 texturas de 512², KTX2 y meshopt. La suma de los ocho módulos es de 9100 triángulos en LOD0 y 3440 en LOD1. Baja y media usan LOD1. Las plataformas lejanas mantienen su roca simplificada también en alta y ultra.
- El grupo arranca a 16,5 casillas en los subterráneos. Si el centro de la sala está a más de tres casillas del grupo, se encuadra al grupo. Cuando la guía está al sur de todos los puntos de aparición la cámara parte del lado opuesto. Se mantienen los límites de zoom, la inspección y la rotación manual.

## Editor y persistencia

En el editor de desarrollo, abrir **Entorno subterráneo**, elegir un preajuste y ajustar tema, fondo, primer plano, estructuras, borde, iluminación, profundidad, niebla y partículas. **Pintar** permite sustituir un módulo en los bordes dorados o suprimirlo con **Ninguno**. **Automático** recupera la propuesta. **Copiar estilo** conserva las colocaciones del destino. **Probar en el tablero** carga el borrador en el mismo renderizador que la partida.

El campo opcional `MapDef.environment` se conserva en JSON y en el autoguardado del borrador. Admite PNG, JPEG y WebP incrustados de hasta 1,2 MB por capa o rutas del proyecto en `/assets/`. Conviene usar pinturas cuadradas radiales con el punto de fuga centrado. Los mapas publicados, la campaña y las partidas guardadas siguen resolviendo su estilo por ID compartido entre clientes. Los borradores del editor siguen siendo locales y no se envían a la sala multijugador.

## Producción y revisión

Con el servidor de desarrollo existente en el puerto 4200, desde la raíz en PowerShell

```powershell
$env:ASHES_PORT='4200'
$env:UNDERGROUND_TOUR='1'
node art/scripts/underground-capture.mjs after
$env:UNDERGROUND_COMBAT='1'
pnpm --dir packages/game-core exec tsx ../../art/scripts/underground-capture.mjs after
```

La galería lee `test-results/underground/before` y `after` en la copia de trabajo. Las capturas son locales. La serie inicial corresponde al cliente anterior al cambio. Para recrearla se necesita la versión de ese momento. La comparación de inicio incluye la mejora de encuadre. El mapa completo se obtiene con la orden de desarrollo de revelar áreas. El combate parte de una partida simulada con semilla 42 hasta la primera acción que causa daño. El cliente ejecuta esa acción mediante la sesión local. Los vídeos WebM muestran el lienzo durante media vuelta, con cambios de inclinación y distancia.

El maestro editable se regenera con `pnpm blender art/scripts/underground_contour.py --blend` tras sincronizar la biblioteca local. Se requieren las dependencias de glTF del proyecto y las herramientas de compresión de `tools/optimize-glb.mjs`. La revisión de activos se ejecuta con `python -B art/scripts/validate_assets.py --check`.

## Evaluación

La revisión independiente confirmó la eliminación de la superficie negra y la mejor lectura del grupo en las vistas generales. Se corrigieron estiramiento en ángulo bajo, bases de piedra sin luz, transición a la bruma, rejillas demasiado claras y encuadre de la guía. Se mantienen reservas artísticas. Desde ciertos giros los arcos de la Cripta todavía parecen aislados y algunas pasarelas mineras terminan contra muros. La composición radial tiene menos detalle al mirar casi horizontalmente. Las cuatro familias se reutilizan entre secciones. No se sustituyeron las figuras provisionales.
