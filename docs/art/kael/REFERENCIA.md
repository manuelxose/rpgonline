# Kael — paquete de referencia (puerta A)

Autoridad visual: `art/campaign/source/who-kael.png` (retrato de busto). Apoyo para el escudo: `apps/web/public/assets/illustrations/shield_bash.webp`. Recortes de detalle en `gate-a/`. Lo rechazado está en `rechazado/` y no se usa como referencia.

## Lo que muestra el retrato

| Elemento | Lectura |
|---|---|
| Identidad | Hombre de 38–42 años, curtido. Mandíbula ancha y pómulos marcados. Nariz recta y algo ancha. Ojos hundidos de párpado pesado y mirada dura, ligeramente de lado. Ceño fruncido, más bajo en el lado derecho (asimetría). |
| Piel | Morena clara, quemada por el sol y sucia de ceniza. Poros visibles, arrugas en la frente y en las patas de gallo. Corte reciente en el pómulo derecho, bajo el ojo, con sangre seca. |
| Pelo | Castaño muy oscuro, casi negro con reflejos cálidos. Ondulado y revuelto hasta la nuca y la mandíbula, con mechones sueltos sobre la frente. Raya poco definida. |
| Barba | Cerrada, de 1–2 cm, más densa en mentón y bigote y más rala en las mejillas altas. Mismo color que el pelo, con alguna cana en la barbilla. |
| Cuello | Gambesón o camisa de lana gruesa gris oscura bajo la armadura, con el borde deshilachado visible en la garganta. |
| Capa | Lana basta burdeos (#4e2014 a la luz, #421b1a en sombra), muy gastada, con agujeros y bordes deshilachados. Se recoge en pliegues pesados sobre los hombros y se cruza al frente. Sin ribete dorado. |
| Broche | Disco de bronce de unos 6 cm con la cabeza de león en relieve. Sujeta la capa sobre el pecho, a la izquierda del cuello (derecha de Kael en la imagen). |
| Hombrera | Acero ennegrecido de tres lamas solapadas con remaches. Bordes vueltos en canto redondeado. Arañazos, picaduras y abolladuras de golpe. Pátina oscura con brillos de acero en los cantos. |
| Brazo | Bajo las lamas, manga de malla remachada visible en el codo. Codal de placa. |
| Peto | Placa forjada con arista central suave, oscura y rayada. Una correa de cuero marrón cruza en diagonal desde el hombro derecho (tahalí), con hebilla de latón rectangular. |

## Decisiones para lo que no se ve (extrapolación conservadora)

1. **Cuerpo:** proporción realista de unas 7,5 cabezas, 1,77 m, complexión de soldado veterano (masa en hombros, cuello y antebrazos; cintura de hombre de 40, no de culturista).
2. **Brazos:** brazales de placa sobre la malla. Guanteletes de cuero con placas en los nudillos (el retrato no los muestra; es lo coherente con el peto).
3. **Cintura:** cinturón de cuero ancho con hebilla de latón, faldar de lamas cortas sobre la malla y faltriquera de cuero a la derecha.
4. **Piernas:** calzas de malla, quijotes de placa en los muslos y rodilleras con aletas. Grebas de placa sobre botas altas de cuero gastado. Sin escarpes completos, para que no parezca de torneo.
5. **Capa por detrás:** cae hasta media pantorrilla, desgarrada en el bajo y más corta y raída en el lado del escudo.
6. **Sobreveste:** no lleva tabardo; la capa es la única tela roja grande.
7. **Espada:** espada de una mano y media, hoja de 90 cm con acanaladura, guarda recta sencilla y pomo de disco. Acero gris mate con mellas.
8. **Escudo:** escudo de cometa de madera con canto de hierro remachado y campo rojo con león rampante dorado (de `shield_bash`), pintura desconchada y golpes. Correas de cuero por detrás.
9. **Sin yelmo** en el modelo base (el retrato es a cabeza descubierta). Si hiciera falta un yelmo, sería un accesorio aparte.
10. **Sin peana:** la figura se integra en la mesa del juego como personaje, no como miniatura.

## Referencias de material (medidas sobre el retrato, luz de fuego)

Las muestras están teñidas por la luz anaranjada; el albedo final se calibra con luz neutra en la puerta E.

| Material | Muestra | Notas para PBR |
|---|---|---|
| Piel iluminada | #6c3b2b | Albedo neutro más claro; dispersión subsuperficial |
| Pelo | #19130f | Casi negro, con reflejo cálido |
| Barba | #3f271b | Algo más clara y cálida que el pelo |
| Capa | #4e2014 / #421b1a | Lana sin brillo, rugosidad alta, trama visible |
| Acero | brillos #c8c0b0 sobre base #2b1e17 | Metálico 1, rugosidad 0,35–0,7 según desgaste, óxido en juntas |
| Cuero | #3d281e | Grano, grietas en los pliegues, cantos más claros |
| Latón y bronce | #38261d en sombra | Pátina oscura en los huecos, brillo en el relieve |

## Hojas ilustradas (aprobadas en la revisión independiente)

Las generó Codex a partir del retrato, con permiso del usuario. Los prompts están en `art/campaign/prompts.json` (`ref-kael-*`). Los originales viven en `art/campaign/source/`, que no se sube al repositorio. Las copias de trabajo están en `gate-a/`:

- `ref-turnaround.jpg`: cuerpo entero visto de frente, de 3/4, de perfil y de espalda.
- `ref-head.jpg`: cabeza vista de frente, de 3/4, de perfil y de nuca.
- `ref-equipment.jpg`: desglose del equipo y los materiales.

Son vistas en perspectiva con pose relajada, no ortográficas, y el óxido uniforme difumina los cantos de las placas. Los solapes de las placas se leen en `ref-equipment.jpg`.

### Cómo se resuelven las contradicciones

| Pieza | Decisión |
|---|---|
| Escudo | Cometa larga, como en `ref-equipment`. El león mira hacia la derecha del portador (diestra heráldica). Se lleva al brazo con los tirantes de esa hoja. Se ignora el escudo corto de la vista de espalda |
| Correas | Solo el tahalí, que baja del hombro derecho a la cadera izquierda. Se quita la correa que baja del hombro izquierdo en la vista de espalda |
| Piernas | Grebas que cubren solo la espinilla, atadas sobre botas altas de cuero, con la pantorrilla de cuero a la vista. Rodilleras con aleta, como en `ref-equipment` |
| Espada | Hoja de 90 cm de mano y media, como dice este documento, con la empuñadura de `ref-equipment`. La hoja corta de la vista de cuerpo entero no se sigue |
| Hombreras | Casquete y 3 láminas. La izquierda es espejo de la derecha, porque la capa la tapa en todas las vistas |
| Espaldar | Misma arista y mismos remaches que el peto |
| Peto | La placa lisa con arista suave de `ref-equipment`, con el cuello de gambesón gris del retrato y no el de piel |
| Bolsa | En la cadera derecha |
| Capa | Hasta media pantorrilla por detrás, más corta y raída en el lado del escudo, cruzada delante y sujeta con el broche |
| Proporciones | 7,5 cabezas y 1,77 m (las hojas dibujan unas 8). Los hombros se miden bajo la capa |
| Cara | Mandan el retrato y el frente y el 3/4 de `ref-head`. Las caras de la vista de cuerpo entero salen demasiado jóvenes y guapas. El pelo es ondulado, no rizado, y hay canas en la barba del mentón |
