# El acólito de Saradyn (`saradyn_escort`)

Encuentro de escolta y rescate en un bosque medieval, junto a una ruta comercial, justo después de una emboscada.
Rama `feature/caravana-acolito`. Este documento es el informe inicial, el plano (puerta A) y el estado de las puertas.

## 1. Informe inicial (2026-12-22)

### Ya existe y se conserva

- Reglas en `MissionDef.relief` (`engine.ts`): heridos y registros por número de héroes, +2 de vida a los barghests, −1 de
  movimiento al escolta, cesión del acólito a un héroe adyacente (gratis en la ronda 1), saqueo al empezar y al acabar el turno
  del Hueco, hasta dos arqueros de refuerzo dentro del límite de grupo, victoria sin barghests y derrota con siete fichas.
- Recompensas y persistencia en `campaign-book.ts`: 25 de oro por herido, 1 PE por jugador y extra del bando ganador.
- Página `acolito` del libro (`blood-books.ts`), minimapa, turnos por iniciativa, simulador (`simulate.ts relief`).
- Ilustraciones aprobadas de acólito, clérigo herido, barghest y arquero goblin.

### Había que corregir

| Qué | Estado encontrado |
|---|---|
| Mapa | Un islote prestado de Rellegar (18 × 28) flotando sobre una pintura; guía «Prueba de dinámica» |
| Saqueo | Los arqueros solo iban a la caravana si no tenían a quién disparar: con 3–4 héroes el bot ganaba el 100 % y el saqueo medio era de 0,2–0,6 sobre 7 |
| Rescate | Se levantaba el primer herido adyacente, sin elegir y sin guardar cuál |
| Final | El orden entre «sin barghests» y «siete fichas» no estaba definido ni probado |
| Acólito y heridos | GLB estáticos; el acólito, pegado al héroe como una pieza |
| Barghest | De pie, como un hombre lobo; el encargo pide una bestia a cuatro patas |
| Bosque | Árboles facetados, suelo de 512 px solo con color, sin relieve de superficie |
| Presentación | Accesorios y cinemática de Rellegar; el HUD no muestra escolta, saqueo, heridos ni bestias |

### Hay que desarrollar

Terreno continuo propio (`woodland.ts`), materiales PBR horneados, kits de caravana, bosque, guarida y campamento, figuras
animadas, IA con objetivos, HUD, cinemática y sonido propios.

### Reglas: qué está verificado y qué no

La hoja de referencia que dio el dueño está fotografiada con partes cortadas.

- **Legible y aplicado:** todo lo de «Ya existe», más: el escolta que acaba su turno junto a heridos **elige** uno; el saqueo suma
  uno por comprobación y no uno por arquero.
- **No legible, sin inventar:** cuántos aldeanos conservan los héroes tras una derrota («excepto…»; el código ya conservaba **uno** y
  así se deja); el final de la frase del oro; el nombre completo de la aventura siguiente («…Torre Cele…»); parte del texto
  narrado. **Pendiente de que el dueño aporte el fragmento.**
- El tablero de la hoja solo se usa por su función táctica; planta, medidas y arte son propios.

## 2. Puerta A · Plano

![Plano](caravana/plano.png)

34 × 30 casillas, 482 transitables, sin escaleras: todos los desniveles se suben andando (un nivel, 0,5 u, por casilla).

| Sector | Función | Altura |
|---|---|---|
| A · El camino viejo | Aparición de los héroes; ramal al vado | 1–2 |
| B · La caravana | Zona de saqueo: tres carros que parten el camino en pasillos | 2–3 |
| C · El campo de batalla | Arqueros; árbol talado que cortó el camino al norte | 3–4 |
| D · La guarida | Barghests y dos bocas de refuerzo en la roca | 5–6 |
| La vaguada | Paso entre campamento y guarida | 3 |
| El risco | Atajo central con tres subidas; domina la caravana tres niveles por encima | 4–5 |
| E · El campamento | Un herido por héroe, separados | 2 |

Pasos entre centros: camino–caravana 10, caravana–campo 11, campo–guarida 14, campamento–guarida 18, camino–campamento 20,
caravana–campamento 21. Un arquero que no dispara recorre 10 y una bestia 8: el saqueo empieza en la primera o segunda ronda y la
compañía tiene que repartirse entre echar a los arqueros, recoger heridos y cazar bestias.

La cámara mira desde el sureste: la guarida y su roca quedan al fondo y arriba; la entrada y la caravana, delante.

## 3. Dirección artística

- **Tarde húmeda tras la lluvia.** Sol bajo y cálido entre las copas, sombra fría, niebla baja solo fuera del tablero. Los
  materiales tienen que aguantar sin niebla y con luz neutra.
- **Identidad por sector:** barro y lona clara en la caravana; pradera parda y troncos podridos en el campo; roca azulada, raíces
  negras y tierra arañada en la guarida; ámbar de hoguera y lona remendada en el campamento.
- **Emblema de Saradyn:** una candela dentro de un aro de espigas. Va en lonas, cofres y relicarios.
- **Fuentes de material:** suelos, cortezas y rocas se hornean desde geometría propia en Blender; madera, cuero, tela y metal salen de
  la biblioteca CC0 ya registrada en `art/library/manifest.json`. Sin servicios de pago y sin descargas nuevas.

## 4. Puertas

| Puerta | Qué | Estado |
|---|---|---|
| A | Concepto y plano | En revisión independiente |
| B–E | Volumen, geometría, PBR, terreno | Pendiente |
| F | Personajes y animación | Pendiente |
| G | Luz, sonido y cinemática | Pendiente |
| H–I | Integración, partida y multijugador | Pendiente |
| J | Comparación con el puente y la Torre Quebrada | Pendiente |
