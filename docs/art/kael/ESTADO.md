# Kael realista — estado por puertas

Primera figura del nuevo método de personajes (skill `ashes-art-pipeline`, «Dirección de personajes»). El Kael procedural sigue en el juego como prototipo de combate hasta que este pase la puerta J. Lo rechazado está en `rechazado/`.

| Puerta | Estado | Evidencia |
|---|---|---|
| A · Referencia | Parcial: lectura del retrato, extrapolación razonada, paleta y recortes. Faltan las vistas ilustradas de cuerpo entero, que necesitan generación de imágenes autorizada | `REFERENCIA.md`, `gate-a/` |
| B · Anatomía | **PASS** en la 3.ª revisión independiente | `gate-b/sheet.jpg` (frente, perfil, espalda, 3/4, perfil sin sombras) |
| C · Cara, pelo, barba | Pendiente | |
| D · Armadura y ropa | Pendiente | |
| E · Materiales PBR | Pendiente | |
| F · Render de Blender | Pendiente | |
| G · Retopología y optimización | Pendiente | |
| H · Rig y animación | Pendiente | |
| I · Integración en el navegador | Pendiente | |
| J · Revisión final | Pendiente | |

## Puerta B

- Herramienta: MPFB 2.0.18 en Blender 5.3 (extensions.blender.org). Código GPL; malla base, targets y rigs CC0, así que el modelo resultante se puede usar sin restricciones.
- Script determinista: `pnpm blender art/scripts/kael_base.py`. Guarda el maestro editable en `art/blender/kael/kael_base.blend` (regenerable, no se sube) y los renders en `gate-b/`.
- Resultado: 1,77 m, unas 7,5 cabezas, 13 380 vértices de malla base y rig `game_engine` de 53 huesos (MPFB también trae los rigs `mixamo` y Rigify).
- Revisión 1, FAIL: torso plano de perfil, poca masa de veterano (cuello, trapecios, antebrazos), piernas largas y finas, pelvis inclinada, dedos en garra. La marca de la cadera resultó ser sombra de los dedos.
- Revisión 2, FAIL: piernas y dorsales de culturista, cabeza pequeña frente a los trapecios. Una prueba sin sombras confirmó que la marca de la cadera era la sombra de la mano.
- Revisión 3, **PASS**: hombre pesado y curtido de unos cuarenta, no culturista. Se aplicaron sus dos retoques menores: solo la luz principal proyecta sombra y tobillos algo más gruesos para las grebas. Queda la nota de que los trapecios quedarán bajo la gola.

## Siguiente: puerta C

Ojos, cejas, piel y pelo de MPFB vienen en los paquetes de activos de MakeHuman (CC0), que se descargan aparte. La cara se ajustará con los targets faciales de MPFB contra `gate-a/cara.jpg`. El pelo y la barba se harán primero con curvas para el maestro y después con tarjetas de pelo para el navegador.
