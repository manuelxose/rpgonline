# Kael realista — estado por puertas

Primera figura del nuevo método de personajes (skill `ashes-art-pipeline`, «Dirección de personajes»). El Kael procedural sigue en el juego como prototipo de combate hasta que este pase la puerta J. Lo rechazado está en `rechazado/`.

| Puerta | Estado | Evidencia |
|---|---|---|
| A · Referencia | **PASS** (revisión independiente): lectura del retrato, hojas ilustradas de cuerpo entero, cabeza y equipo, y una decisión escrita para cada contradicción | `REFERENCIA.md`, `gate-a/` |
| B · Anatomía | **PASS** en la 3.ª revisión independiente | `gate-b/sheet.jpg` (frente, perfil, espalda, 3/4, perfil sin sombras) |
| C · Cara, pelo, barba | **PASS** en la 6.ª revisión independiente | `gate-c/sheet.jpg` (frente, 3/4, dos perfiles, espalda) |
| D · Armadura y ropa | **FAIL** en tres revisiones (24 → 14 → 10 hallazgos, 0 bloqueantes); la 3.ª revisión es autocontrol, no independiente | `gate-d/sheet.jpg`, `gate-d/REVISION-1.md` |
| E · Materiales PBR | **FAIL** en dos revisiones (14 → 8 hallazgos, 0 bloqueantes; la 2.ª es autocontrol); quedan capa, piel y gambesón | `gate-e/sheet.jpg`, `gate-e/REVISION-1.md`, `gate-e/REVISION-2.md`, `compare/antes-despues.jpg` |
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

## Puerta D

- `pnpm blender art/scripts/kael_armour.py [--fast]` (unos 2,5 min) abre el maestro de la puerta C y construye con `kael_gear.py` las capas: calzas, botas con suela y tacón, guantes con placa dorsal, mangas y falda de malla, gambesón de cuerpo entero y cuello, peto y espaldar con remaches, faldar de tres lamas, cinturón con hebilla, hombreras de casquete y tres lamas, codales, brazales, quijotes, rodilleras, grebas, tahalí con hebilla, espada envainada con dos tirantes, faltriquera, capa drapeada con broche y escudo de cometa con canto, remaches y enarmes. Materiales neutros. Maestro en `art/blender/kael/kael_gear.blend`.
- Revisión 1, **FAIL** (`gate-d/REVISION-1.md`): el pie y la mano de MPFB atravesaban bota y guante (bloqueantes); botas sin suela; chips de nudillos flotando; capa como vela con agujeros troquelados; hombros desnudos; falda de malla en cono; pantorrillas como muslos; arriaz dentro del guante; canto del escudo abierto en las esquinas; enarmes sin holgura; pieza suelta en el campo del escudo; y siete menores.
- 2.ª pasada (este commit): cuerpo enmascarado bajo guantes y botas; suela cosida con tacón; greba cortada en el tobillo y 7 mm más ajustada; una sola placa de guantelete; falda de malla recta; gambesón bajo todas las placas; capa 2 cm más pegada, con menos holgura y bajo rasgado continuo sin agujeros; arriaz con 3 cm de holgura; tablero del escudo de 16 mm con normales recalculadas. Quedan abiertos (ver tabla de la revisión): caída y cruce de la capa, dedos, canto y enarmes del escudo, la pieza suelta del campo (no la localizan ni el render aislado ni la búsqueda de vértices por delante de la cara; se revisará con el león de la puerta E) y los menores.
- 3.ª pasada (tras la revisión 2, `gate-e/REVISION-1.md`): la causa del bloqueante de la capa era el casco de colisión, que mezclaba el cuerpo en pose A (manos a ±58 cm) con el equipo ya posado; con el cuerpo posado la capa pasa de ±47 a ±34 cm (brazos a ±32), cae recta desde el punto más ancho, con 9 pliegues verticales que crecen hacia el bajo, el faldón izquierdo cruza del broche a la cadera y el lado del escudo es 8 cm más corto. Escudo girado 35° hacia el frente, 8,5 cm fuera del antebrazo y 5 cm menos de vuelo sobre el codo: tapa la cadera, la empuñadura queda detrás y el canto no entra bajo la hombrera. Guantes con 2,5 mm de holgura y 2 suavizados (antes 4 mm y 5) y una lama de acero sobre la primera falange de cada dedo (sin pulgar: su marco salía de lado). Codal a 3 cm y 68° de casquete. Peto entallado (12 mm de holgura en la cintura, 26 en el pecho) con cresta central de 11 mm. Pie enmascarado por completo bajo 14 cm. Revisión 3 (autocontrol) en `gate-e/REVISION-2.md`: 0 bloqueantes, 4 mayores (repisa de los hombros de la capa, guanteletes, codal invisible, cuello del gambesón).

## Puerta E

- `pnpm blender art/scripts/kael_materials.py [--fast]` abre `kael_gear.blend`, desenvuelve las 87 piezas de equipo con `library.unwrap_world` (proyección inteligente escalada para que 1 unidad UV sea 1 m: la textura conserva su tamaño físico en cada pieza) y sustituye los marcadores por conjuntos PBR de `art/library/manifest.json` (ambientCG, CC0, 1K): acero rayado ennegrecido para las placas, hierro rayado para la hoja, latón abollado para hebillas y broche, cuero viejo con rozaduras para botas, guantes y faltriquera, cuero oscuro para correas y vaina, cota de malla con opacidad (anillas de unos 6 mm) para mangas y falda, lana gris para las calzas, tela basta para el gambesón y, teñida de burdeos, para la capa, y tablas clavadas para el escudo (campo rojo sobre la veta). La piel de MakeHuman se tuesta hacia el retrato (mezcla de color, contraste y poros). Maestro en `art/blender/kael/kael_pbr.blend`; renders en `gate-e/` (frente, 3/4, perfil, espalda, torso, manos, cara, botas, hombrera, escudo al brazo).
- Decisiones al ver los renders: la lana de punto (Fabric016) se leía como bufanda y se cambió por tela basta teñida; el cuero cosido (Leather034A) se leía como acolchado en las correas; las anillas de 15 mm se bajaron a 6 mm; el burdeos necesita tinte de 0,2 y brillo sedoso bajo para no salir rosa.
- Límites conocidos: sin león en el escudo ni en el broche, sin suciedad ni ceniza por zonas, sin agujeros ni deshilachado en la capa (máscara alfa pendiente), sin mapa de normales fino en la piel. Todo ello es trabajo de textura por pieza, no de biblioteca.
- `pnpm blender art/scripts/kael_export.py` exporta el maestro a GLB con las texturas incrustadas (sin pelo) para medir el presupuesto de la puerta G. `pnpm blender art/scripts/kael_compare.py` renderiza el Kael legado en el mismo estudio para `compare/antes-despues.jpg`.
