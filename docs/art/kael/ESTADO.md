# Kael realista — estado por puertas

Primera figura del nuevo método de personajes (skill `ashes-art-pipeline`, «Dirección de personajes»). El Kael procedural sigue en el juego como prototipo de combate hasta que este pase la puerta J. Lo rechazado está en `rechazado/`.

| Puerta | Estado | Evidencia |
|---|---|---|
| A · Referencia | **PASS** (revisión independiente): lectura del retrato, hojas ilustradas de cuerpo entero, cabeza y equipo, y una decisión escrita para cada contradicción | `REFERENCIA.md`, `gate-a/` |
| B · Anatomía | **PASS** en la 3.ª revisión independiente | `gate-b/sheet.jpg` (frente, perfil, espalda, 3/4, perfil sin sombras) |
| C · Cara, pelo, barba | **PASS** en la 6.ª revisión independiente | `gate-c/sheet.jpg` (frente, 3/4, dos perfiles, espalda) |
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

## Puerta C

- `pnpm blender art/scripts/kael_head.py` abre el maestro de la puerta B y hace lo siguiente:
  - da forma a la cara con targets de MPFB (cara, asimetría, cejas, nariz, mandíbula);
  - añade ojos, pestañas, dientes, lengua y una piel provisional del paquete CC0 de MakeHuman, instalado en la carpeta de datos de MPFB y fuera del repositorio;
  - esculpe la cara por código con `kael_sculpt.py` (shape key `kael_sculpt`, hasta 4,9 mm): ojos hundidos, arco superciliar, párpado caído, pómulo, mejilla hundida, surco nasolabial y ceño;
  - pinta la cicatriz del pómulo derecho en el sombreador de la piel y acorta las pestañas;
  - genera con `kael_hair.py` el pelo (60 000 hebras y tres mechones en la frente), la barba (55 000 más 30 000 de barba incipiente), el bigote (14 000) y las cejas (1 500).
- Las hebras de `kael_hair.py` nacen en máscaras de cuero cabelludo, barba y cejas. Se doblan con la gravedad y no atraviesan la piel. Las raíces en piel oculta, como la cavidad bucal, se descartan.
- La versión de navegador hará tarjetas de pelo a partir de estas hebras en la puerta G.
- El maestro se guarda en `art/blender/kael/kael_head.blend`. Es regenerable y no se sube.
- Revisión 1, FAIL:
  - parece un MakeHuman genérico de unos 28 años, con ojos redondos y abiertos, sin párpado caído ni arco superciliar;
  - la barba se lee como un bloque de 4–5 cm;
  - las cejas son barras uniformes;
  - el pelo cae lacio, con raya;
  - la nariz es blanda y faltan los surcos de la edad.
  Veredicto del revisor: los targets dan caras promedio. El parecido pide un esculpido sobre la base de MPFB, como shape key y contra planos de imagen del retrato. Una cabeza generada desde la imagen solo serviría de referencia.
- Revisión 2, FAIL: la estructura de la cara ya pasa. Faltaba un bigote denso sobre el labio; la barba caía como una cortina con la piel asomando; el pelo era un casco; las pestañas, largas; las cejas, negras y duras; los labios, gruesos y abiertos.
- Revisión 3, FAIL: pasan bigote, barba, cejas, pestañas, labios y nuca. El mechón de la frente era una cinta negra y el nacimiento del pelo, un borde de peluca.
- Revisión 4, FAIL: el nacimiento del pelo parecía ralo, como si empezara a quedarse calvo. Se subió la densidad hasta 4 mm del borde y se bajó en las sienes.
- Revisión 5, FAIL: los mechones parecían pinceladas planas y había manchas grises en la frente. Un render sin pelo demostró que eran sombras duras de las hebras; se activaron sombras suaves (jitter) en las luces.
- Revisión 6, **PASS**. Retoques de peinado pendientes para antes de los renders de la puerta E:
  - los dos mechones de su izquierda son gemelos: uno un 30 % más fino y 1 cm más corto, raíces giradas 10–15°, otra fase de onda y algunas hebras sueltas;
  - queda una línea gris tenue en la sien derecha, junto al borde del pelo: separar 1–2 mm el pelo lateral o el mechón.
- Límites conocidos: la piel de MakeHuman es de baja resolución y pálida, y las arrugas finas quedan por debajo de la resolución de la malla. Ambas van en la puerta E (texturas y mapa de normales), igual que el acabado de la cicatriz.
