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

Pendiente: valoración artística independiente.
