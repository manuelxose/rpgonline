# QA visual

Los resultados que siguen corresponden a revisiones anteriores. Quedan pendientes las comprobaciones del pergamino, el equipo dinámico y los cuatro ataques finales. Las capturas de `after/` muestran una versión intermedia de la mesa.

Revisión en el navegador integrado a 1366×768.

| Comprobación | Resultado |
|---|---|
| Cripta, sala inicial: losetas, sillería, arcada, estandartes | OK: arcada integrada en tono; los héroes se leen sobre la caliza |
| Forjas: basalto, forja con engranaje, tuberías | OK |
| Santuario: mármol, rosetón, contrafuertes | OK |
| Estudio: las 11 figuras cargan sin errores de consola | OK |
| Kael, Sylra, Eldric y Maelis: rostro, cuerpo y espalda | OK |
| Guardia, arquero, cultista y bruto | OK |
| Brannoc y Seradyn tras el repaso | OK. El puño derecho de Seradyn queda dentro de la manga junto a la túnica |
| Varkhul | Aceptable; pendiente de una segunda pasada |
| Fusión de mallas: animaciones `extras` siguen vivas | OK: cristal, motas, brasa, eslabones y orbe |
| Tests unitarios web (9) y tipos | OK |

## M03B-21 · 17-12-2026

El árbol de trabajo incluye cambios del libro de campaña aún sin confirmar, de otra edición en paralelo.

| Comprobación | Resultado |
|---|---|
| Build de producción (`pnpm -r run build`) | OK. Único aviso: `ws` no es ESM (ya conocido). Paquete inicial de 5,94 MB, 1,60 MB transferidos |
| Tests unitarios | OK: núcleo 86, cliente 18, servidor 9 |
| Giro de cámara de 360° en las salas del jefe, con todo revelado (`skipToBoss`) | OK en las tres mazmorras: el recorte abre los muros delanteros y el jefe y los héroes se ven en los cuatro cuartos de giro. En el Santuario, desde algunos ángulos, un pilar delantero tapa a medias a un héroe |
| Consola durante giros y cambios de mazmorra | Sin errores |
| E2E completo (22 pruebas, 15,9 min) | 16 aprobadas en la primera pasada. Cinco fallaron al guardar trazas (EPERM/ENOENT en `test-results/artifacts`) porque había otra ejecución E2E en paralelo. Al repetirlas sin trazas y con su propia carpeta, las cinco aprobaron (9 min): libro y cripta reales, libro antiguo, campaña completa, editor y multijugador con reconexión y revancha |
| E2E `book.spec.ts:217` (teclado y movimiento reducido) | Falla: cuatro recursos devuelven 404 en la pantalla del libro de campaña, que está en edición paralela y sin confirmar. No usa el tablero |

Hojas de giro: [Cripta](qa/giro-crypt_of_ashes.jpg), [Forjas](qa/giro-drowned_forges.jpg) y [Santuario](qa/giro-hollow_sanctum.jpg). En las capturas se oculta la mano de cartas para ver el tablero.

### Pantallas estrechas

Se revisaron 1024×768, 1280×720, 900×600 y 768×1024 en vertical. En ningún tamaño hay desbordes ni botones fuera de pantalla. El grupo, sin embargo, quedaba tapado por el pergamino desde 1280×720: la cámara centraba la vista en toda la pantalla y el pergamino ocupa el tercio inferior. `BoardRenderer.resize()` aplica ahora un `setViewOffset` que sube el punto de mira un 10 % de la altura. Con eso el grupo queda libre en los cuatro tamaños. Se comprobó que la selección por clic coincide con y sin el desplazamiento: 25 de 28 casillas. Las otras tres quedan justo detrás de las figuras, y el clic acierta en la figura, como está previsto. Las 11 pruebas E2E que hacen clic en el tablero siguen aprobando.

En 768×1024 en vertical, el pergamino se escala por anchura y deja la letra de las cartas y los botones de turno muy pequeños: unos 8 px de texto y unos 25 px de alto de botón. Es la capa de interfaz, en edición paralela, así que queda anotado.

### Equipo y siluetas (estudio, hojas de ángulos)

Se revisaron Kael, Sylra, Eldric, Maelis, Varkhul, Brannoc y Seradyn de frente, en primer plano, de espaldas y a distancia de mesa. No hay cruces visibles del equipo con las capas ni las hombreras: la capa cae detrás de las hombreras, y espadas, bastones y el martillo no la atraviesan.

Hallazgo: los tres jefes GLB reutilizan piezas reconocibles de los héroes. Seradyn es Maelis en violeta, con el mismo halo solar, el mismo bastón y la misma trenza. Varkhul lleva el escudo del león y el sol de Kael, y el yelmo de Brannoc comparte forma con el de Kael. A distancia de mesa se leen como recoloreados y no como figuras propias. Además, no coinciden con la descripción de la biblia de arte: Seradyn debería tener capucha abierta y rostro vacío. **Corregido el mismo día** en `art/scripts/characters.py`. Los tres jefes conservan el esqueleto, las 26 animaciones y las rutas de archivo:
- **Seradyn:** capucha alta y abierta, con un rostro vacío en el que solo arden los ojos. No lleva trenza, corona ni halo solar; en su lugar, un halo roto de esquirlas oscuras. Lleva mangas acampanadas y un bastón con una esfera oscura entre dos anillos cruzados, que ya no comparte con Eldric.
- **Varkhul:** yelmo de obsidiana sobre la calavera, con dos cuernos hacia atrás. No lleva escudo: empuña un espadón más largo y ancho con la acanaladura encendida, y tiene fuego vivo en la mano izquierda.
- **Brannoc:** yelmo de forja de copa plana, con una sola rendija encendida y ala remachada. Lleva mandil de cuero chamuscado, una cadena con gancho que cuelga de la mano izquierda hasta la peana, y martillo sin sol.

Kael, Maelis y Eldric se regeneraron byte a byte idénticos. `validate_assets.py` pasa: pesos, árbol de huesos, clips y triángulos.

### Valoración artística independiente (tablero 3D)

Un revisor sin contexto previo comparó 12 capturas con la biblia: inicio, grupo de cerca, sala del jefe y mapa completo de cada mazmorra, a 1366×768 y en calidad Alta. Su veredicto:
- **Cripta:** cumple, pero el ámbar se come la luna de pizarra.
- **Forjas:** cumplen a medias. El turquesa no ilumina y los cauces no se reconocen.
- **Santuario:** cumple en los motivos, pero el material parece ladrillo lavanda y no mármol frío.

Corregido el mismo día:
- **Las juntas tapaban la rejilla** en Forjas y Santuario (alta). Cada casilla se partía en 4 a 8 sillares con juntas tan oscuras como el borde de la casilla. Ahora la mitad de los aparejos menudos pasan a losa grande, de una, dos o tres piezas. Además, el sombreado oscurece una banda en el borde de cada losa, de modo que el límite de la casilla queda siempre más oscuro que cualquier junta interior. Las 16 losas siguen apareciendo.
- **Los círculos rituales usaban el zafiro de las zonas de paso** (alta). Ahora llevan el metal del capítulo: bronce en la Cripta, óxido en las Forjas y violeta apagado en el Santuario. El zafiro queda solo para el movimiento.

Abiertos, por orden de impacto:
1. ~~**Las Forjas no siguen su paleta (alta).**~~ **Corregido:**
   - La luz principal y el cielo del rig pasan a turquesa (#6cc2c8 a 1,7), y la luz cálida direccional baja de 1,35 a 0,8.
   - El basalto se oscurece un 20 %.
   - Los cauces de las esquinas eran guiones naranjas cortados por travesaños. Ahora son un canal hundido y continuo de agua turquesa oscura entre bordes de óxido.
   - Hornos y antorchas siguen siendo los acentos cálidos.
2. ~~**Los braseros queman el bloom en las salas del jefe (alta).**~~ **Corregido:**
   - La luz de cada brasero baja de 9 a 5,4 de intensidad y de 6,5 a 4,5 casillas de alcance.
   - El resplandor sube su umbral de 1,05 a 1,35, con algo menos de fuerza y de radio.
   - Las salas del jefe de la Cripta y las Forjas pasan de naranja de pared a pared a piedra neutra con charcos cálidos alrededor de cada brasero.
   - Las brasas, las llamas y la magia siguen brillando.
   - El halo de Maelis se quema menos. Está en su GLB y no se ha tocado.
3. ~~**El mármol del Santuario lleva el violeta en el material (media).**~~ **Corregido.** Las texturas apenas tenían violeta, con saturación de 0,07 a 0,1; el lavanda venía del rig. Cambios:
   - La luz principal pasa a plata fría (#dde3f0).
   - El violeta #a685e5 queda en la luz de cielo y en el contraluz.
   - El rebote del suelo baja a obsidiana (#100e18), así que las sombras se hunden.
   - El suelo pasa a gris frío un 15 % más claro.
   - Un tinte verdoso neutraliza el lavanda del sillar de mármol.
   - La sala del jefe ya no lleva el tinte rosado de las otras mazmorras, sino uno gris violáceo.
   - Rosetones, alfombra, ritual y la túnica de Seradyn conservan el violeta.
4. ~~**Los muros interiores y los rosetones tapan casillas en la vista de mapa (media).**~~ **Corregido.** El muro interior ya se recortaba; lo que tapaba la sala de atrás era la arquitectura montada encima: rosetones, hornos, estandartes y contrafuertes, que seguía a toda altura. Con el recorte activo, una pieza mural se oculta en dos casos:
   - Cuando el centro de la vista queda más allá de su muro, a más de media casilla.
   - Con la cámara alejada (distancia de más de 20), cuando su muro está bajado.

   En el Santuario, con todo revelado y vista de mapa, se ven 18 de 45 piezas. Las de los muros exteriores del fondo se conservan, y la vista de juego no cambia.
5. ~~**Los enemigos se pierden a distancia de mapa (media).**~~ **Corregido:**
   - Cada enemigo vivo lleva, justo fuera de la peana, un aro burdeos de peligro (#722634 aclarado a #b03a4e para que se lea sobre piedra oscura).
   - El aro mide un 15 % del radio de la peana y se oculta al morir el enemigo.
   - La geometría se comparte por radio y el material es único, así que no queda memoria al retirar enemigos.
   - Se descartó la luz de contorno: habría exigido un material por figura.
   - Comprobado de cerca con los tres jefes y contados los aros en todos los enemigos. No se ha capturado un grupo de esbirros vivos a distancia de mapa.
6. ~~**Las franjas claras de losas con agujeros atraen la vista** en la entrada de la Cripta y en el Santuario (media).~~ **Corregido.** Eran las escaleras de entrada (`s`):
   - Las huellas usaban la piedra clara tallada, con una banda de desgaste un 18 % más clara todavía. Ahora quedan un 26 % por debajo del tono de la piedra y el desgaste apenas se distingue.
   - Los «agujeros» redondos eran montoncitos de polvo oscuro y se han quitado.
   - Los cuadrados negros eran la mella del borde, hecha con el material de junta. Ahora es de piedra.
7. ~~**La alfombra de la entrada y los círculos del jefe se repiten** con otro color en los tres capítulos (baja).~~ **Corregido.** Cada capítulo tiene ahora sus propios motivos:
   - **Emblema de la alfombra y los estandartes:** conservan el marco común, con el centro propio de cada capítulo:
     - Cripta: sol hueco de ocho rayos sobre una tapa de sarcófago.
     - Forjas: rueda dentada de doce dientes con un yunque.
     - Santuario: tubos de órgano bajo un arco apuntado.
   - **Gran círculo del jefe:** deja el pentagrama genérico por la marca del culto que describe la biblia, el sol de ocho rayos deformado. Lleva anillos rotos en arcos desiguales y púas, y sus rayos son hoces en la Cripta, hojas dentadas en las Forjas y espinas bifurcadas en el Santuario.
   - **Losas de sello (`R`):** su brillo dejaba de ser zafiro y toma el metal del capítulo.

   El zafiro queda solo para el movimiento.

El encuadre de la sala del jefe, que corta al jefe, sale del salto de depuración. No es la cámara de juego, así que no se cuenta como hallazgo.
