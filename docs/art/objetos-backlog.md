# Lo que falta por ver y oír: objetos y reliquias

Qué enseña hoy cada carta en pantalla y qué hay que producir. El detalle de las 216 filas está en [objetos-inventario.csv](objetos-inventario.csv), que se genera con:

```powershell
pnpm exec tsx art/scripts/item-art.mjs inventory
```

**Ninguna carta nueva tiene malla propia.** Todas se juegan: las que se empuñan toman prestada la pieza más parecida de `class-gear.glb` (`archetypes.ts`).

## 1. Estado

| Qué | Hoy | Falta |
|---|---|---|
| Ilustración de carta | 169 cartas de 186, con las dos caras de las 30 reliquias; en el resto, un icono por tipo | 17 objetos (§4) |
| Malla en la mano | Prestada en 85 filas | Una por familia primero, por carta después |
| Armadura y ropa | No se ve sobre la figura | 13 piezas rígidas y 16 prendas |
| Accesorio pequeño | No se ve (44) | Nada: a la escala de la mesa no se distingue |
| Objeto de uso | No se ve (28) | Un frasco genérico en la mano |
| Cara del Hueco | No se ve | 30 pasadas de material y efecto sobre la malla del héroe |
| Clips | 63 armas reutilizan un gesto y 24 usos el de beber | 29 cartas piden gesto nuevo |
| Sonido | Por estilo de ataque o de uso | Reliquias: activar y enmudecer |

Las columnas del CSV son malla, material, enganche, clip, proyectil, efecto, sonido y prioridad. Usan estas marcas: *reutilizado*, *prestada*, *nueva*, *no necesita* y *pendiente*.

## 2. Orden de trabajo

| Prioridad | Filas | Qué entra | Depende de |
|---|---:|---|---|
| **P1** | 25 | Lo que hoy se ve mal: se empuña con un gesto que no es el suyo | Clips nuevos sobre el esqueleto común |
| **P2** | 123 | Armas y escudos con pieza prestada, y las dos caras de las reliquias | P1 en las familias que comparten gesto |
| **P3** | 16 | Prendas | Que la figura definitiva de cada héroe esté aprobada |
| **P4** | 52 | Usos y accesorios | Nada |

Gestos que faltan (29 cartas: las 25 de P1 y 4 que se lanzan al usarlas), con las cartas que los esperan: lanzar a una mano (6), exóticas (4), y 2 de cada uno de estos: apuntar con ballesta, ballesta de mano, arma de fuego, mangual, honda, estocada larga, alabarda, guadaña y leer en voz alta. La pértiga con gancho espera 1.

## 3. Cómo se hace cada pieza

Se sigue `.agents/skills/ashes-art-pipeline/SKILL.md`. Lo propio de los objetos:

- **Escala:** metros reales, sobre la mano del héroe que la lleva. El origen está en el puño.
- **Enganche:** los huesos de mano que ya usa `class-gear.glb`. Un arma a dos manos lleva un segundo punto para la izquierda.
- **Material PBR:** albedo, rugosidad, metal, normal y oclusión. Un juego de texturas por materia (11), no por carta.
- **Reliquias:** una sola malla y dos materiales. La cara del Hueco apaga el metal y enciende las grietas.
- **Exportar:** GLB con el mismo paso de compresión que el resto. Dos niveles de detalle.
- **Colisión:** ninguna. La mesa se juega por casillas.
- **Aceptación:** revisada en el juego, en la mano, a la distancia normal de la cámara. Una lámina no da por hecho un modelo.

## 4. Ilustraciones

El encargo está en `art/items/prompts.json`: objeto aislado, composición legible en pequeño, sin texto, y materia y descripción de cada carta. El 23 de diciembre de 2026 se pidieron 30 láminas con permiso, salieron 27 y se integraron 191 ilustraciones de 209.

**Faltan 17:**

| Cartas | Qué pasó |
|---|---|
| `mourner_sickle`, `hedge_bow`, `heron_bow`, `laminated_bow`, `gate_crossbow`, `sleeve_crossbow`, `shepherd_sling`, `fowler_net`, `whistling_bow` | El filtro del servicio de imágenes bloqueó la lámina las dos veces (`items-04` y `items-18`) |
| `antler_bow`, `widow_longbow`, `storm_recurve`, `double_handbow`, `chain_harpoon`, `ash_musket`, `mist_bow` | La primera vez salieron con manos sueltas que las empuñan (`items-11`, descartadas). La segunda, sin manos en el encargo, la bloqueó el filtro (`items-19`) |
| `veil_powder` | La primera vez salió como un pergamino. La segunda iba en la lámina de armas bloqueada; no es un arma y puede pedirse sola |

**No se vuelve a pedir la lámina de armas a este servicio**, ni entera ni troceada para esquivar el filtro. La salida es modelar esas armas en Blender, que hacen falta de todos modos (§2), y sacar de cada modelo la imagen de su carta.

**Muestra: Arbalesta de Asedio** (`siege_arbalest`), a la espera del visto bueno del propietario; las otras 16 armas no se empiezan sin él. `item_model.py` levanta el arma en metros, con el puño en el origen y mirando a −Y como `class_gear.py`, y la fotografía; `item_paint.py` pone el fondo pardo y la pincelada, y escribe la carta. No gasta cuota. Tarda menos de un minuto:

```powershell
pnpm blender art/scripts/item_model.py siege_arbalest
```

```powershell
python -B art/scripts/item_paint.py siege_arbalest
```

Los tonos del hierro y del latón están ajustados a los medidos en las cartas pintadas. Es más sobria que ellas: menos adornos y cantos más limpios. El modelo tiene 406.000 caras, sirve para la imagen y no para el juego: en la mano se sigue viendo la pieza prestada.

Lo descartado está en `REJECTED`, por lámina, en `item-art.mjs`, y no se recorta. `plan` conserva las láminas de las que sale alguna carta y numera las nuevas a continuación.

**Pintar gasta cuota de la cuenta de Codex** y necesita permiso para esas láminas. Con él:

```powershell
$env:ART_SET='items'; node art/scripts/campaign-art.mjs
```

```powershell
pnpm exec tsx art/scripts/item-art.mjs slice
```

```powershell
pnpm items audit --write
```

El segundo paso busca el hueco real entre los objetos, porque el pintor solo respeta la cuadrícula a medias, y recorta cada uno en `<id>.webp` y `<id>.hollow.webp`. Hay que mirar todos los recortes antes del tercero. El tercero marca `ART_READY` solo las cartas cuyo archivo existe. Una reliquia necesita sus dos caras.

## 5. Recursos

| Recurso | Origen | Estado |
|---|---|---|
| `apps/web/public/assets/illustrations/` (7 cartas) | Del propio juego, anteriores a este hito | En uso |
| `apps/web/public/assets/illustrations/` (161 cartas, 191 archivos, 2,5 MB) | Generadas con Codex para este hito | En uso |
| `siege_arbalest.webp` | Modelada en Blender (`item_model.py`) | Muestra, pendiente de visto bueno |
| `class-gear.glb` | Del propio juego | En uso, prestada |
| `art/items/prompts.json` | Este hito | Encargado; faltan 17 cartas |
| `art/items/source/` | Láminas originales; fuera de Git | 27 láminas, 61 MB, solo en este equipo |

No se ha descargado ni copiado arte de otros juegos.
