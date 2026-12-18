# Kael · Puerta E · Revisión independiente 1 (2026-12-18)

Revisor: agente independiente, juicio sobre imagen (gate-a, gate-d, gate-e, REFERENCIA.md) formado antes de leer `gate-d/REVISION-1.md`. Veredicto: **FAIL** en D (2.ª pasada) y **FAIL** en E. Resumen: «ya no es un prototipo procedural desnudo, pero todavía es una figura de maqueta bien pintada».

## Puerta D, 2.ª pasada

| # | Zona | Hallazgo | Gravedad | Estado |
|---|---|---|---|---|
| 1 | Capa, volumen | Sigue siendo una vela: en `back.jpg` el bulto dobla el ancho del cuerpo; cuelga a 40–50 cm de la espalda; superficies de cojín sin pliegues | **bloqueante** | abierto |
| 2 | Capa, sujeción | No se cruza delante ni se recoge en el broche; rollos cilíndricos sobre los hombros | mayor | abierto |
| 3 | Escudo al brazo | Espada y vaina dibujadas delante del escudo; tablero dentro del volumen del brazo; canto bajo la hombrera | mayor | abierto (nuevo) |
| 4 | Guantes | Mitones lisos sin placas; dedos tubulares, pulgar del calibre del índice | mayor | abierto |
| 5 | Codo | Sin codal visible desde ningún ángulo | mayor | abierto |
| 6 | Peto + faldar | Un solo cilindro sin cintura; arista central invisible | mayor | abierto (nuevo; el revisor 1 lo dio por bueno) |
| 7 | Botas | El pie sigue atravesando la puntera (parche gris liso); suela losa sin tacón marcado | mayor | abierto parcial |
| 8 | Falda de malla | Delantal trapezoidal rígido con bajo recto | menor | abierto |
| 9 | Grebas | Sin correas ni hebillas; cañas tan anchas como el muslo | menor | abierto (nuevo) |
| 10 | Faltriquera | Caja rígida de aristas vivas | menor | abierto |
| 11 | Escudo, enarmes | Cintas planas en H sin holgura, hebilla minúscula, sin tiracol | menor | abierto |
| 12 | Escudo, cara | Pieza suelta (muesca gris) en el campo rojo | menor | abierto |
| 13 | Capa, lado corto | No es más corta ni más raída en el lado del escudo | menor | abierto |
| 14 | Cuello de gambesón | Cuello de tortuga liso sin acolchado | menor | abierto |

Pasa bien: hombreras con lamas y remaches, faldar, tahalí y broche, cinturón doble, bolsa, espada y vaina, rodilleras, grebas sobre bota alta, bajo rasgado de la capa, proporciones (≈7,3 cabezas), lado espada/escudo coherente.

Resueltos de la revisión 1: guantes con piel a la vista, chips de nudillos flotantes, bajo de la capa, hombros y cuello, intersección arriaz-guante, vaina (no era defecto). Parciales: botas, falda de malla.

## Puerta E, materiales

| # | Zona | Hallazgo | Gravedad | Ajuste aplicado en la misma sesión |
|---|---|---|---|---|
| 1 | Capa, color | Albedo ≈ #7a4a42 (marrón rosado) frente al #4e2014 aprobado; sheen sintético | **bloqueante** | tinte (.14,.028,.012), sin sheen |
| 2 | Capa, escala | Trama de cesta de 8–10 mm que da moiré a distancia; arpillera, no lana | mayor | tile .3 → .075 m, normal ×.35 |
| 3 | Gambesón | Misma trama gigante en gris, parece fibra de carbono | mayor | tile .3 → .06 m, más oscuro, normal ×.5 |
| 4 | Malla, falda | Más clara y brillante que las mangas; filas regulares con tiling | mayor | tinte .62 → .48, rugosidad mínima .25 |
| 5 | Acero, cantos | Ribete de cromo pulido uniforme en todos los bordes: «maqueta de plástico pintada» | mayor | causa: los rebordes son curvas y conservaban el acero plano de la puerta D; ahora reciben el acero PBR |
| 6 | Acero, base | Gris neutro y frío, sin fondo cálido ni óxido en juntas; sin abolladuras | mayor | tinte cálido (.36,.31,.27); óxido y abolladuras pendientes |
| 7 | Piel | Clara y rosada frente al #6c3b2b, limpia, sin arrugas; labios brillantes | mayor | bronceado más fuerte y oscuro; arrugas y ceniza pendientes |
| 8 | Madera del escudo | Rojo cereza satinado, parqué barnizado | mayor | pintura mate (.36,.06,.05), rugosidad mínima .4 |
| 9 | Latón | Oro saturado y liso, sin pátina, incoherente con el broche | menor | desaturado y más rugoso |
| 10 | Cuero, correas y vaina | Grano fino uniforme, leve brillo plástico | menor | pendiente |
| 11 | Cuero, botas | Craquelado lee a ratos como corteza; parche del pie | menor | pendiente (el pie es D #7) |
| 12 | Guantes | Textura moteada sin costuras | menor | pendiente |
| 13 | Pomo y arriaz | Casi negros, sin respuesta metálica | menor | pendiente |
| 14 | Pelo | Arcilla mate sin especular; cejas pintadas | menor | puerta C/G |

Pasa bien: broche con pátina (referencia para el resto del latón), malla de las mangas (anillas ≈6 mm), dirección del desgaste del acero, botas en conjunto, bajo rasgado, empuñadura encordada, poros, madera con veta a escala.

Los ajustes de la última columna se aplicaron en `kael_materials.py` y se volvió a renderizar `gate-e/`; quedan pendientes de una 2.ª revisión independiente. No se corrige nada de D en esta sesión.
