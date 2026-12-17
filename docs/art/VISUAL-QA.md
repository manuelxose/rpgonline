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

Pendiente: valoración artística independiente y revisar el pergamino en pantallas estrechas.
