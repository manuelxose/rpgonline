# Bestiario de ASHES

Generado con `npx tsx tools/bestiary-manifest.ts` a partir del inventario, las reglas y los archivos que hay en disco. No se edita a mano: las fichas de diseño están en `tools/bestiary-sheets.ts` y los veredictos en `review.json`.

Cada figura se esculpe con `pnpm blender art/scripts/bestiary/build.py <id>`: volumen, malla, UV, texturas horneadas, esqueleto, clips, GLB, `.blend` y láminas. No interviene ningún servicio de pago ni ningún modelo ajeno; la anatomía humana parte de la base CC0 de MPFB.

**30 figuras** en el juego: 22 PASS, 8 PARTIAL, 0 BLOCKED.

- **PASS** exige modelo, materiales, esqueleto, clips, integración, retrato, láminas y captura en el juego, además del visto bueno de la revisión independiente.
- El tamaño «inventario» está confirmado en las referencias; «reglas» es el que el juego ya usaba; «propuesta» es nuestro y está pendiente de confirmar.

## Cobertura del inventario

| Referencia | Figura propia | Id | Variantes | Huella | Triángulos | Clips | Estado |
|---|---|---|---|---|---|---|---|
| REF-01 | Splig, Rey de todos los goblins | `splig` | figura anterior conservada; su nombre coincide con el de un personaje comercial: conviene cambiarlo | 1×1 (reglas; la referencia no da tamaño) | 31.652 | 26 | YA EN EL JUEGO |
| REF-02 | Arquero Goblin, Saqueador del bosque | `goblin_archer` | figura anterior conservada; normal y capitán comparten malla | 1×1 (inventario) | 30.343 | 26 | YA EN EL JUEGO |
| REF-03 | Barghest, Bestia de la guarida | `barghest` | figura anterior conservada, bípeda; normal y capitán comparten malla | 1×1 (reglas; el inventario dice 1×2) | 29.673 | 26 | YA EN EL JUEGO |
| REF-04 | [Seradyn, La Voz del Vacío](#seradyn) | `seradyn` | `seradyn_echo`, `seradyn_herald` | 1×1 (reglas) | 45.700 | 26 | PASS / PASS / PARTIAL |
| REF-05 | [Odrana, La Genealogista](#odrana) | `odrana` | — | 1×1 (propuesta) | 63.896 | 26 | PARTIAL |
| REF-06 | [Morvane, La Cosechadora](#morvane) | `morvane` | — | 1×2 (reglas) | 65.566 | 26 | PARTIAL |
| REF-07 | [Varkhul, Señor de las Cenizas](#varkhul) | `varkhul` | — | 1×1 (reglas) | 63.180 | 26 | PASS |
| REF-08 | [Ilvar, El Custodio Caído](#ilvar) | `ilvar` | — | 1×1 (reglas) | 62.978 | 26 | PASS |
| REF-09 | [Ulvane, El Campanero Alado](#ulvane) | `ulvane` | — | 1×1 (propuesta) | 61.278 | 26 | PASS |
| REF-10 | [Brannoc, El Herrero de Cadenas](#brannoc) | `brannoc` | — | 1×1 (reglas) | 61.862 | 26 | PARTIAL |
| REF-11 | [La Boca del Hueco, El hambre sin cuerpo](#hollow_maw) | `hollow_maw` | — | 1×2 (reglas) | 47.676 | 26 | PASS |
| REF-12 | [Tiznado, Ratero de las chimeneas](#sootling) | `sootling` | — | 1×1 (propuesta) | 56.200 | 26 | PASS |
| REF-13 | [Carcelero de Cadenas, Guardián de la fundición](#chain_jailer) | `chain_jailer` | — | 1×1 (reglas) | 43.984 | 26 | PARTIAL |
| REF-14 | [Hathar, El Capitán sin Compañía](#hathar) | `hathar` | — | 1×1 (propuesta) | 71.256 | 26 | PASS |
| REF-15 | [Guardia Hueco, Guerrero esquelético](#hollow_guard) | `hollow_guard` | capitán | 1×1 (inventario) | 42.400 | 26 | PASS / PASS |
| REF-16 | [Légamo Viejo, Lo que hay bajo la poza](#mire_mother) | `mire_mother` | — | 2×2 (inventario) | 53.996 | 26 | PASS |
| REF-17 | [Zancuda de Puesta, Madre paciente](#brood_strider) | `brood_strider` | — | 1×1 (propuesta) | 43.996 | 26 | PASS |
| REF-18 | [Bruto de la Cripta, Coloso no muerto](#crypt_brute) | `crypt_brute` | capitán | 1×2 (reglas) | 38.000 | 26 | PASS / PASS |
| REF-19 | [Marea de Ratas, Enjambre de las bodegas](#rat_tide) | `rat_tide` | — | 1×2 (inventario) | 62.468 | 26 | PARTIAL |
| REF-20 | [Sierpe de Penumbra, Dragón sin sol](#umbral_wyrm) | `umbral_wyrm` | — | 2×3 (inventario) | 53.998 | 26 | PARTIAL |
| REF-21 | [Ahogado, Minero de la veta inundada](#drowned) | `drowned` | — | 1×1 (inventario) | 56.370 | 26 | PASS |
| REF-22 | [Tejedora Ciega, Araña de los velos](#veil_spider) | `veil_spider` | — | 1×1 (propuesta) | 34.996 | 26 | PASS |
| REF-23 | [Osario Andante, Lo que guardaba la fosa](#ossuary) | `ossuary` | — | 1×2 (propuesta) | 38.000 | 26 | PASS |
| REF-24 | [Edrec, El Boticario Pálido](#edrec) | `edrec` | — | 1×1 (propuesta) | 57.546 | 26 | PASS |
| REF-25 | [Cultista Ceniciento, Hechicero del culto](#ashen_cultist) | `ashen_cultist` | — | 1×1 (reglas) | 40.982 | 26 | PASS |
| REF-26 | [Rostro Prestado, Coleccionista de caras](#borrowed_face) | `borrowed_face` | — | 1×1 (propuesta) | 50.716 | 26 | PASS |
| REF-27 | [Gólem de Campana, Bronce que aún toca](#bell_golem) | `bell_golem` | — | 1×2 (propuesta) | 62.786 | 26 | PASS |
| REF-28 | [Escoria Viva, Masa de la fundición](#living_slag) | `living_slag` | — | 1×2 (reglas) | 27.972 | 26 | PARTIAL |
| REF-29 | [Mole del Rescoldo, Bestia de la caldera](#pit_behemoth) | `pit_behemoth` | — | 2×2 (propuesta) | 45.996 | 26 | PASS |
| REF-30 | Pendiente de confirmación: el inventario anuncia 30 cartas y solo describe 29. No se ha inventado ninguna | — | — | — | — | — | PENDIENTE |

## Fichas

<a id="hollow_guard"></a>

### Guardia Hueco, Guerrero esquelético · `hollow_guard`

![Guardia Hueco](hollow_guard/cinematic.webp)

*Huesos atados por juramentos rotos. Avanzan hacia el más débil.*

- **Referencia:** REF-15. **Papel:** Cuerpo a cuerpo. **Huella:** 1×1 (inventario).
- **Anatomía y silueta:** esqueleto humano completo de pie, encorvado tras el escudo; yelmo redondo y capa corta
- **Materiales y paleta:** hueso viejo, hierro picado, cota de malla y lana color vino
- **Equipo:** yelmo remachado, almófar, escudo de tablas, espada mellada y la chapa de plomo de su turno cosida al hombro
- **En las reglas:** vida 5, movimiento 4, defensa acero. Hoja oxidada (carmesí + carmesí).
- **Modelo:** [`hollow_guard.glb`](../../../apps/web/public/assets/models/characters/hollow_guard.glb), 42.400 triángulos, 28 huesos, 26 clips, 1 dibujado, 2027 KB.
- **Láminas:** [vistas](hollow_guard/turnaround.webp) · [clips](hollow_guard/clips.webp) · [cinemática](hollow_guard/cinematic.webp) · [en el juego](hollow_guard/game.webp).
- **Estado:** PASS. La calavera ya es anatómica, con mandíbula de verdad y sin la sonrisa de caricatura, y yelmo, escudo, espada y capa se leen de un vistazo en el juego y aguantan los clips. Detalles menores: el cuello son dos tubos lisos en vez de vértebras y la tela roja corta la malla del pecho en parches (primer plano).

<a id="hollow_guard_captain"></a>

### Guardia Hueco, Guerrero esquelético (capitán) · `hollow_guard_captain`

![Guardia Hueco](hollow_guard_captain/cinematic.webp)

- **Referencia:** REF-15. **Papel:** Cuerpo a cuerpo. **Huella:** 1×1 (inventario).
- **Anatomía y silueta:** el que cantaba los turnos: más derecho, yelmo con cimera de crin y carrilleras, dos hombreras y un asta a la espalda
- **Materiales y paleta:** las del guardia, con crin roja y plomo
- **Equipo:** las chapas de su guardia muerta colgadas del cinto y el pendón del puesto
- **Modelo:** [`hollow_guard_captain.glb`](../../../apps/web/public/assets/models/characters/hollow_guard_captain.glb), 52.986 triángulos, 28 huesos, 26 clips, 1 dibujado, 2342 KB.
- **Láminas:** [vistas](hollow_guard_captain/turnaround.webp) · [clips](hollow_guard_captain/clips.webp) · [cinemática](hollow_guard_captain/cinematic.webp) · [en el juego](hollow_guard_captain/game.webp).
- **Estado:** PASS. Comparte la calavera corregida del guardia, el asta del pendón ya va sujeta a la nuca con una correa (perfil y espalda) y la crin y el pendón lo distinguen en el juego. Detalles menores: el mismo cuello de tubos y los parches de malla del guardia, y puntas de correa levantadas sobre los hombros (primer plano).

<a id="crypt_brute"></a>

### Bruto de la Cripta, Coloso no muerto · `crypt_brute`

![Bruto de la Cripta](crypt_brute/cinematic.webp)

*Cosido con huesos de muchos. Golpea hasta que nada queda en pie.*

- **Referencia:** REF-18. **Papel:** Pesado, ataques en área. **Huella:** 1×2 (reglas).
- **Anatomía y silueta:** dos albañiles emparedados que salieron siendo uno: una segunda cabeza hundida en el hombro y un brazo que aún abraza las costillas
- **Materiales y paleta:** carne gris remendada, argamasa seca, soga y piedra
- **Equipo:** el dintel que los sepultó, usado como maza
- **En las reglas:** vida 12, movimiento 3, defensa obsidiana. Mazo aplastante (carmesí + carmesí + carmesí); Barrido (carmesí + carmesí).
- **Modelo:** [`crypt_brute.glb`](../../../apps/web/public/assets/models/characters/crypt_brute.glb), 38.000 triángulos, 28 huesos, 26 clips, 1 dibujado, 1900 KB.
- **Láminas:** [vistas](crypt_brute/turnaround.webp) · [clips](crypt_brute/clips.webp) · [cinemática](crypt_brute/cinematic.webp) · [en el juego](crypt_brute/game.webp).
- **Estado:** PASS. Las agujas de piel de los codos han desaparecido de perfil y en los fotogramas 5, 9 y 12; el codo cierra como carne. Quedan menores: dos hoyuelos oscuros en cada codo vistos por detrás, una mota suelta sobre el codo en el fotograma 5 y los dedos abiertos sobre el mango en el 8.

<a id="crypt_brute_captain"></a>

### Bruto de la Cripta, Coloso no muerto (capitán) · `crypt_brute_captain`

![Bruto de la Cripta](crypt_brute_captain/cinematic.webp)

- **Referencia:** REF-18. **Papel:** Pesado, ataques en área. **Huella:** 1×2 (reglas).
- **Anatomía y silueta:** los dos primeros que rompieron el muro: el bruto con una lápida entera a la espalda
- **Materiales y paleta:** las del bruto, con cera y llama
- **Equipo:** la lápida encadenada con las velas encendidas, un casquete de hierro clavado y púas en el dintel
- **Modelo:** [`crypt_brute_captain.glb`](../../../apps/web/public/assets/models/characters/crypt_brute_captain.glb), 48.996 triángulos, 28 huesos, 26 clips, 1 dibujado, 2165 KB.
- **Láminas:** [vistas](crypt_brute_captain/turnaround.webp) · [clips](crypt_brute_captain/clips.webp) · [cinemática](crypt_brute_captain/cinematic.webp) · [en el juego](crypt_brute_captain/game.webp).
- **Estado:** PASS. Codos limpios de perfil y en los fotogramas 5, 9 y 12: las agujas ya no están y la lápida con velas le da silueta propia. Queda menor que la losa se tumbe casi plana sobre la cabeza al agacharse (fotograma 8) y una mota suelta junto al codo en el 5.

<a id="seradyn"></a>

### Seradyn, La Voz del Vacío · `seradyn`

![Seradyn](seradyn/cinematic.webp)

*Fue la primera en escuchar al vacío. Ahora es lo único que habla por él.*

- **Referencia:** REF-04. **Papel:** Jefe final de la campaña. **Huella:** 1×1 (reglas).
- **Anatomía y silueta:** reina delgada y erguida bajo un velo de duelo que hace de silueta triangular; corona alta
- **Materiales y paleta:** piel sin sangre con lágrimas negras, seda morada casi negra, oro viejo y cristal violeta
- **Equipo:** corona, broche y lanza de cristal del vacío; un astrolabio de esquirlas le flota junto a la mano
- **En las reglas:** vida 20 + 8 por héroe, movimiento 4, defensa obsidiana + ceniza. Lanza del vacío (carmesí + carmesí + ámbar, alcance 5, Debilitado); Colapso del vacío (carmesí + carmesí + ámbar, alcance 8, Inmovilizado); Coro de acólitos (apoyo).
- **Modelo:** [`seradyn.glb`](../../../apps/web/public/assets/models/characters/seradyn.glb), 45.700 triángulos, 30 huesos, 26 clips, 1 dibujado, 2107 KB.
- **Láminas:** [vistas](seradyn/turnaround.webp) · [clips](seradyn/clips.webp) · [cinemática](seradyn/cinematic.webp) · [en el juego](seradyn/game.webp).
- **Estado:** PASS. Reina de proporciones realistas, cara creíble con lágrimas negras y una silueta de velo, corona y lanza que se lee sin duda en el juego. Detalles menores: motas claras que atraviesan la falda a la izquierda del bajo (vista desde arriba), dedos de la mano derecha extendidos en vez de cerrados sobre el asta (frente y tres cuartos) y pelo en dos mechones lisos junto a la cara (primer plano).

<a id="seradyn_echo"></a>

### Seradyn, El Eco · `seradyn_echo`

![Seradyn](seradyn_echo/cinematic.webp)

*Lo que queda de Seradyn en el scriptorium no es ella: es su voz, repetida por el agua hasta tener cuerpo.*

- **Referencia:** REF-04. **Papel:** Heraldo del Scriptorium. **Huella:** 1×1 (reglas).
- **Anatomía y silueta:** la misma reina, rota desde el dobladillo; los trozos siguen flotando en su sitio
- **Materiales y paleta:** vidrio azogado y agua: plata fría y azul, sin nada de carne
- **Equipo:** la lanza y un halo de espejo partido
- **En las reglas:** vida 10 + 4 por héroe, movimiento 4, defensa acero + ceniza. Lanza del eco (carmesí, alcance 5); Colapso del vacío (carmesí + carmesí + ámbar, alcance 8, Inmovilizado).
- **Modelo:** [`seradyn_echo.glb`](../../../apps/web/public/assets/models/characters/seradyn_echo.glb), 50.786 triángulos, 30 huesos, 26 clips, 1 dibujado, 2525 KB.
- **Láminas:** [vistas](seradyn_echo/turnaround.webp) · [clips](seradyn_echo/clips.webp) · [cinemática](seradyn_echo/cinematic.webp) · [en el juego](seradyn_echo/game.webp).
- **Estado:** PASS. El vestido de vidrio azogado, el bajo roto con esquirlas suspendidas, la cara de plata y el halo partido se leen al instante en el juego y la separan de Seradyn. Detalle menor: las grietas son líneas curvas que de cerca parecen vetas de mármol (perfil y espalda).

<a id="seradyn_herald"></a>

### Seradyn, La Voz del Vacío · `seradyn_herald`

![Seradyn](seradyn_herald/cinematic.webp)

*Los Huecos la llevaron en andas hasta la fosa. Allí canta, y cada verso es un nombre que el Hueco se queda.*

- **Referencia:** REF-04. **Papel:** Heraldo de la Procesión. **Huella:** 1×1 (reglas).
- **Anatomía y silueta:** la reina en luto de procesión, ensanchada por una cola de cintas escritas
- **Materiales y paleta:** negro mate, lino con nombres en rojo oscuro, cera y llama violeta
- **Equipo:** doce cintas, una por portador, y un candelabro de hierro a la espalda
- **En las reglas:** vida 10 + 4 por héroe, movimiento 4, defensa acero + ceniza. Lanza del eco (carmesí, alcance 5); Colapso del vacío (carmesí + carmesí + ámbar, alcance 8, Inmovilizado).
- **Modelo:** [`seradyn_herald.glb`](../../../apps/web/public/assets/models/characters/seradyn_herald.glb), 61.782 triángulos, 30 huesos, 26 clips, 1 dibujado, 2533 KB.
- **Láminas:** [vistas](seradyn_herald/turnaround.webp) · [clips](seradyn_herald/clips.webp) · [cinemática](seradyn_herald/cinematic.webp) · [en el juego](seradyn_herald/game.webp).
- **Estado:** PARTIAL. Las cintas ya son de lino con escritura roja y ensanchan la cola. Sus puntas quedan en el aire como un abanico de tablillas rígidas que no se mueve en ningún clip (3/4, juego y todos los fotogramas), una tira rayada cuelga suelta de la axila (juego y fotogramas 5, 10 y 12) y la manga derecha muestra un agujero (fotograma 10).

<a id="odrana"></a>

### Odrana, La Genealogista · `odrana`

![Odrana](odrana/cinematic.webp)

*Guarda la línea de su casa llevándola puesta: cada antepasado dio un hueso para el vestido. Cuando lee un nombre, alguien contesta.*

- **Referencia:** REF-05. **Papel:** Lugarteniente, llama a su estirpe. **Huella:** 1×1 (propuesta).
- **Anatomía y silueta:** anciana alta y tiesa, falda en campana y gorguera; el pecho lleva un costillar cosido por fuera
- **Materiales y paleta:** terciopelo negro bordado con nombres, hueso amarillo, encaje viejo e hilo rojo
- **Equipo:** libro de linajes, báculo rematado en cráneo y horquillas de falange
- **En las reglas:** vida 8 + 3 por héroe, movimiento 4, defensa acero. Esquirlas de hueso (carmesí, alcance 5, perforante 1); Maleficio de ceniza (carmesí + ámbar, alcance 5, Debilitado); Llamada de los huecos (apoyo).
- **Modelo:** [`odrana.glb`](../../../apps/web/public/assets/models/characters/odrana.glb), 63.896 triángulos, 29 huesos, 26 clips, 1 dibujado, 2641 KB.
- **Láminas:** [vistas](odrana/turnaround.webp) · [clips](odrana/clips.webp) · [cinemática](odrana/cinematic.webp) · [en el juego](odrana/game.webp).
- **Estado:** PARTIAL. El nacimiento del pelo sigue siendo el borde grueso de un gorro, separado de la frente y las sienes (primer plano), y los huesos largos del frente de la falda siguen flotando sin hilo (frente y render de cripta). Además, al levantar los brazos las mangas se abren en jirones dentados bajo el codo (render de cripta y fotogramas 8, 9 y 13).

<a id="morvane"></a>

### Morvane, La Cosechadora · `morvane`

![Morvane](morvane/cinematic.webp)

*Segaba el trigo de Vallegrís. Ahora siega lo que crece del Árbol Hueco.*

- **Referencia:** REF-06. **Papel:** Heraldo del Bosque. **Huella:** 1×2 (reglas).
- **Anatomía y silueta:** mujer cubierta por el árbol: capucha de corteza coronada de ramas y raíces en lugar de pies
- **Materiales y paleta:** corteza negra con savia encendida, paja, estameña verde y una cara de máscara
- **Equipo:** guadaña de madera viva y gavillas a la cintura
- **En las reglas:** vida 10 + 3 por héroe, movimiento 4, defensa acero. Hoz de la cosecha (carmesí, alcance 2, Inmovilizado); Savia (alcance 4).
- **Modelo:** [`morvane.glb`](../../../apps/web/public/assets/models/characters/morvane.glb), 65.566 triángulos, 28 huesos, 26 clips, 1 dibujado, 3218 KB.
- **Láminas:** [vistas](morvane/turnaround.webp) · [clips](morvane/clips.webp) · [cinemática](morvane/cinematic.webp) · [en el juego](morvane/game.webp).
- **Estado:** PARTIAL. La astilla suelta del pecho ha desaparecido y el cuello de corteza se deforma menos. En el fotograma 7 todavía se enrolla como una bufanda y le tapa la boca, y de cerca la corteza y la corona siguen siendo láminas facetadas con textura borrosa (primer plano).

<a id="varkhul"></a>

### Varkhul, Señor de las Cenizas · `varkhul`

![Varkhul](varkhul/cinematic.webp)

*Rey caído que ardió sin consumirse. Su trono es la cripta entera.*

- **Referencia:** REF-07. **Papel:** Jefe final. **Huella:** 1×1 (reglas).
- **Anatomía y silueta:** rey enorme y erguido, corona de fuego y espadón más alto que un hombre
- **Materiales y paleta:** placa negra ribeteada de oro, piel cenicienta, pelo blanco y un horno detrás de las costillas
- **Equipo:** espadón de ascuas, corona ardiendo y capa quemada
- **En las reglas:** vida 12 + 5 por héroe, movimiento 3, defensa obsidiana. Espadón de ceniza (carmesí + carmesí + carmesí); Erupción de ceniza (carmesí + carmesí, alcance 8, Ardiendo); Llamada de los huecos (apoyo).
- **Modelo:** [`varkhul.glb`](../../../apps/web/public/assets/models/characters/varkhul.glb), 63.180 triángulos, 28 huesos, 26 clips, 1 dibujado, 2783 KB.
- **Láminas:** [vistas](varkhul/turnaround.webp) · [clips](varkhul/clips.webp) · [cinemática](varkhul/cinematic.webp) · [en el juego](varkhul/game.webp).
- **Estado:** PASS. Cara cenicienta creíble, placas negras con ribete de oro, las dos manos cerradas en el espadón y una corona ardiente que manda en la mesa; los clips aguantan. Detalles menores: dientes algo gruesos y mechones como cuerdas (primer plano).

<a id="ilvar"></a>

### Ilvar, El Custodio Caído · `ilvar`

![Ilvar](ilvar/cinematic.webp)

*Guardó el Ascua durante tres siglos. Una noche dejó de guardarla para el pueblo y empezó a guardarla para el Hueco.*

- **Referencia:** REF-08. **Papel:** Heraldo del Relicario. **Huella:** 1×1 (reglas).
- **Anatomía y silueta:** caballero partido en dos: medio cuerpo dorado, medio armadura vacía; medio halo roto
- **Materiales y paleta:** latón gastado frente a hierro carbonizado; una grieta violeta los separa
- **Equipo:** mandoble, corona partida y capa de custodio con el bordado perdido
- **En las reglas:** vida 8 + 3 por héroe, movimiento 5, defensa acero. Hoja del custodio (ámbar).
- **Modelo:** [`ilvar.glb`](../../../apps/web/public/assets/models/characters/ilvar.glb), 62.978 triángulos, 29 huesos, 26 clips, 1 dibujado, 2534 KB.
- **Láminas:** [vistas](ilvar/turnaround.webp) · [clips](ilvar/clips.webp) · [cinemática](ilvar/cinematic.webp) · [en el juego](ilvar/game.webp).
- **Estado:** PASS. La malla de la manga ya no cuelga como un saco al alzar el brazo, y la mitad dorada y la mitad vacía se leen de un vistazo en el juego. Detalles menores: un pequeño abombamiento de malla bajo la hombrera y las plumas de latón rozando el pelo (fotograma 10).

<a id="ulvane"></a>

### Ulvane, El Campanero Alado · `ulvane`

![Ulvane](ulvane/cinematic.webp)

*Dobló por los muertos de Vallegrís hasta que no quedó nadie para enterrarlo a él. Se cosió las alas con las mortajas que le debían.*

- **Referencia:** REF-09. **Papel:** Lugarteniente, vuela y envenena. **Huella:** 1×1 (propuesta).
- **Anatomía y silueta:** hombre consumido con dos alas de mortaja abiertas; vendas en los ojos
- **Materiales y paleta:** piel amarillenta, lino de sudario, bronce con cardenillo y una gota de veneno verde
- **Equipo:** bastón con campana y una campanilla por cada entierro
- **En las reglas:** vida 7 + 3 por héroe, movimiento 5, defensa acero. Lanza de cardenillo (carmesí, alcance 2, Envenenado); Barrido (carmesí + carmesí).
- **Modelo:** [`ulvane.glb`](../../../apps/web/public/assets/models/characters/ulvane.glb), 61.278 triángulos, 36 huesos, 26 clips, 1 dibujado, 2498 KB.
- **Láminas:** [vistas](ulvane/turnaround.webp) · [clips](ulvane/clips.webp) · [cinemática](ulvane/cinematic.webp) · [en el juego](ulvane/game.webp).
- **Estado:** PASS. Las lágrimas verdes ya van pegadas a la mejilla y siguen su relieve (primer plano y render de cripta); alas, vendas, costillas y brazos aguantan en todos los clips y la campana lo identifica en el juego. Menor: las lágrimas arrancan un poco por debajo del brillo de la venda, sin tocarlo.

<a id="brannoc"></a>

### Brannoc, El Herrero de Cadenas · `brannoc`

![Brannoc](brannoc/cinematic.webp)

*Forjó las cadenas que atan a los huecos. Ahora se las ciñe a sí mismo.*

- **Referencia:** REF-10. **Papel:** Jefe de las Forjas. **Huella:** 1×1 (reglas).
- **Anatomía y silueta:** montaña de herrero, hombros más anchos que la puerta y cabeza pequeña dentro de un bozal
- **Materiales y paleta:** piel quemada y sudada, hierro negro, cuero y cadenas al rojo
- **Equipo:** bozal con la fragua dentro, cadenas vivas y mandil
- **En las reglas:** vida 16 + 7 por héroe, movimiento 3, defensa obsidiana. Látigo de cadenas (carmesí + carmesí, alcance 2); Colada de hierro (carmesí + carmesí, alcance 8, Ardiendo); Llamada de los huecos (apoyo).
- **Modelo:** [`brannoc.glb`](../../../apps/web/public/assets/models/characters/brannoc.glb), 61.862 triángulos, 28 huesos, 26 clips, 1 dibujado, 2553 KB.
- **Láminas:** [vistas](brannoc/turnaround.webp) · [clips](brannoc/clips.webp) · [cinemática](brannoc/cinematic.webp) · [en el juego](brannoc/game.webp).
- **Estado:** PARTIAL. El muslo ya no atraviesa el mandil. El mandil es ahora una campana rígida con un bulto de globo en la cadera y un aro por cintura, como una vasija de la que sale el torso (juego y fotogramas 6 a 10), y su lateral sigue sobresaliendo por detrás como una concha dura (perfil y espalda).

<a id="hollow_maw"></a>

### La Boca del Hueco, El hambre sin cuerpo · `hollow_maw`

![La Boca del Hueco](hollow_maw/cinematic.webp)

*Un anillo de dientes de obsidiana alrededor de un pozo de nada. Lo que se acerca demasiado se queda sin fuerzas.*

- **Referencia:** REF-11. **Papel:** Heraldo final, grande. **Huella:** 1×2 (reglas).
- **Anatomía y silueta:** un brocal de rocas con tres anillos de dientes y seis brazos de ceniza; no hay cuerpo detrás
- **Materiales y paleta:** piedra agrietada, obsidiana que refleja, ceniza gris y luz violeta al fondo del pozo
- **Equipo:** lo que le han dado de comer: cráneos, huesos, una espada y una corona
- **En las reglas:** vida 20 + 6 por héroe, movimiento 2, defensa obsidiana + ceniza. Dentellada (carmesí + carmesí + ámbar); Barrido (carmesí + carmesí).
- **Modelo:** [`hollow_maw.glb`](../../../apps/web/public/assets/models/characters/hollow_maw.glb), 47.676 triángulos, 27 huesos, 26 clips, 1 dibujado, 2230 KB.
- **Láminas:** [vistas](hollow_maw/turnaround.webp) · [clips](hollow_maw/clips.webp) · [cinemática](hollow_maw/cinematic.webp) · [en el juego](hollow_maw/game.webp).
- **Estado:** PASS. Idea y silueta únicas: brocal de roca, dientes de obsidiana, luz violeta con profundidad y brazos de anatomía convincente, que dominan la mesa. Detalles menores: varios dientes muestran la raíz redondeada suelta, sin encía que los sujete (primer plano y tres cuartos), la parte trasera es una cúpula lisa (espalda) y en los fotogramas 6 y 13 de los clips la base de escombros se inclina entera.

<a id="sootling"></a>

### Tiznado, Ratero de las chimeneas · `sootling`

![Tiznado](sootling/cinematic.webp)

*Limpiaban las chimeneas de Vallegrís y siguieron limpiando después del incendio. Roban en cuadrilla y se cuentan el plan a golpes en la piedra.*

- **Referencia:** REF-12. **Papel:** Rápido, apuñala por la espalda. **Huella:** 1×1 (propuesta).
- **Anatomía y silueta:** hombre pequeño y agachado, brazos largos y capucha de trapo que abulta más que él
- **Materiales y paleta:** hollín, trapo negro, cuero y un ascua en el farol
- **Equipo:** garfios hechos con sus raspadores, cepillo de chimenea y anteojos subidos a la frente
- **En las reglas:** vida 3, movimiento 6, defensa ceniza. Navaja de hollín (ámbar, perforante 1).
- **Modelo:** [`sootling.glb`](../../../apps/web/public/assets/models/characters/sootling.glb), 56.200 triángulos, 28 huesos, 26 clips, 1 dibujado, 2203 KB.
- **Láminas:** [vistas](sootling/turnaround.webp) · [clips](sootling/clips.webp) · [cinemática](sootling/cinematic.webp) · [en el juego](sootling/game.webp).
- **Estado:** PASS. La fila de dientes suelta ha desaparecido y la boca se lee como una boca entreabierta; capucha, garfios y escobas funcionan en el juego y en todos los ataques. Detalles menores: el labio inferior queda algo desplazado y alguna ramita de las escobas flota suelta (primer plano).

<a id="chain_jailer"></a>

### Carcelero de Cadenas, Guardián de la fundición · `chain_jailer`

![Carcelero de Cadenas](chain_jailer/cinematic.webp)

*Ató a los forjadores a sus yunques. Todavía lleva las cadenas, y todavía busca a quién atar.*

- **Referencia:** REF-13. **Papel:** Largo alcance, arrastra. **Huella:** 1×1 (reglas).
- **Anatomía y silueta:** alto y estrecho, casco cilíndrico y un delantal largo; una cadena le sube por el brazo
- **Materiales y paleta:** hierro oxidado, cuero engrasado y ojos de brasa tras la rendija
- **Equipo:** garfio con cadena, manojo de llaves y pica
- **En las reglas:** vida 5, movimiento 4, defensa acero. Garfio de cadena (carmesí, alcance 3, Inmovilizado).
- **Modelo:** [`chain_jailer.glb`](../../../apps/web/public/assets/models/characters/chain_jailer.glb), 43.984 triángulos, 28 huesos, 26 clips, 1 dibujado, 2008 KB.
- **Láminas:** [vistas](chain_jailer/turnaround.webp) · [clips](chain_jailer/clips.webp) · [cinemática](chain_jailer/cinematic.webp) · [en el juego](chain_jailer/game.webp).
- **Estado:** PARTIAL. La manga y el hombro izquierdos están rehechos, sin agujero ni jirones. La mano izquierda sigue abierta, con el pulgar levantado, junto al astil en vez de cerrarse sobre él (3/4, juego y fotogramas 5 a 7), y en el fotograma 8 el astil atraviesa la cadera.

<a id="hathar"></a>

### Hathar, El Capitán sin Compañía · `hathar`

![Hathar](hathar/cinematic.webp)

*El último de cuarenta. Lleva a la espalda los estandartes rotos de los demás y lucha como si aún le cubrieran el flanco.*

- **Referencia:** REF-14. **Papel:** Lugarteniente, flanquea y perfora. **Huella:** 1×1 (propuesta).
- **Anatomía y silueta:** veterano ancho con cuatro estandartes rotos en abanico a la espalda
- **Materiales y paleta:** acero oxidado y abollado, malla, lana parda y telas roja, azul y ocre
- **Equipo:** partesana, celada abierta, chapas de la compañía y los estandartes
- **En las reglas:** vida 9 + 3 por héroe, movimiento 5, defensa acero. Acero de la compañía (carmesí + carmesí, perforante 1); Barrido (carmesí + carmesí).
- **Modelo:** [`hathar.glb`](../../../apps/web/public/assets/models/characters/hathar.glb), 71.256 triángulos, 29 huesos, 26 clips, 1 dibujado, 2687 KB.
- **Láminas:** [vistas](hathar/turnaround.webp) · [clips](hathar/clips.webp) · [cinemática](hathar/cinematic.webp) · [en el juego](hathar/game.webp).
- **Estado:** PASS. El faldón izquierdo ya es una sola cota de malla abierta por delante, con la lana debajo y sin parches que se crucen (frente, 3/4, juego y render de cripta), y el roto del costado se lee como desgarro. Menor: en los fotogramas 6 y 7 el asta entra por delante del faldón y sale por detrás de la cadera izquierda.

<a id="mire_mother"></a>

### Légamo Viejo, Lo que hay bajo la poza · `mire_mother`

![Légamo Viejo](mire_mother/cinematic.webp)

*Es más viejo que la riada que le abrió la cueva. Se arrastra con dos manos y con el resto sujeta lo que atrapa.*

- **Referencia:** REF-16. **Papel:** Enorme, azota y atrapa. **Huella:** 2×2 (inventario).
- **Anatomía y silueta:** masa anfibia baja y ancha: se arrastra con dos manos y tiene más brazos de los que hacen falta
- **Materiales y paleta:** piel mojada verde y parda, vientre pálido, ventosas y limo
- **Equipo:** juncos, restos de barca y los ahogados que le crecen en el lomo
- **En las reglas:** vida 12, movimiento 3, defensa acero. Azote de légamo (carmesí + carmesí, alcance 2, Inmovilizado); Barrido (carmesí + carmesí).
- **Modelo:** [`mire_mother.glb`](../../../apps/web/public/assets/models/characters/mire_mother.glb), 53.996 triángulos, 46 huesos, 26 clips, 1 dibujado, 2570 KB.
- **Láminas:** [vistas](mire_mother/turnaround.webp) · [clips](mire_mother/clips.webp) · [cinemática](mire_mother/cinematic.webp) · [en el juego](mire_mother/game.webp).
- **Estado:** PASS. Los tentáculos con ventosas se mueven bien en los clips, la boca está cerrada y llena su 2×2 con una silueta clara. Detalles menores: en reposo un tentáculo le tapa un ojo (primer plano y juego) y algunos doblan con un codo algo duro (perfil).

<a id="brood_strider"></a>

### Zancuda de Puesta, Madre paciente · `brood_strider`

![Zancuda de Puesta](brood_strider/cinematic.webp)

*Lleva toda la puesta colgada debajo, tibia y encendida por dentro. Donde alguien cae, ella la deja.*

- **Referencia:** REF-17. **Papel:** Veloz, envenena. **Huella:** 1×1 (propuesta).
- **Anatomía y silueta:** cuerpo pequeño sobre patas altísimas; la puesta cuelga debajo como un farol
- **Materiales y paleta:** quitina parda mate y huevos translúcidos con embriones
- **Equipo:** ninguno
- **En las reglas:** vida 5, movimiento 5, defensa ceniza. Aguijón de puesta (ámbar, Envenenado).
- **Modelo:** [`brood_strider.glb`](../../../apps/web/public/assets/models/characters/brood_strider.glb), 43.996 triángulos, 28 huesos, 26 clips, 1 dibujado, 1842 KB.
- **Láminas:** [vistas](brood_strider/turnaround.webp) · [clips](brood_strider/clips.webp) · [cinemática](brood_strider/cinematic.webp) · [en el juego](brood_strider/game.webp).
- **Estado:** PASS. Silueta inconfundible de patas altísimas con la puesta colgando, buena cabeza de insecto y crías andando sobre los huevos; las patas mantienen su forma en los clips. Detalles menores: las patas son tubos muy lisos con poco relieve (perfil) y los huevos se ven opacos, más fruta naranja que cáscara translúcida (perfil y juego).

<a id="rat_tide"></a>

### Marea de Ratas, Enjambre de las bodegas · `rat_tide`

![Marea de Ratas](rat_tide/cinematic.webp)

*No es una manada: es una sola hambre. Lleva encima al enterrador que les daba de comer.*

- **Referencia:** REF-19. **Papel:** Grande, se lanza en manada. **Huella:** 1×2 (inventario).
- **Anatomía y silueta:** una ola de ratas montadas unas sobre otras que ocupa dos casillas; la más vieja va arriba
- **Materiales y paleta:** pelo gris, pardo y claro, colas desnudas y llagas
- **Equipo:** la cabeza del enterrador que les daba de comer
- **En las reglas:** vida 6, movimiento 5, defensa ninguna. Mil dientes (ámbar).
- **Modelo:** [`rat_tide.glb`](../../../apps/web/public/assets/models/characters/rat_tide.glb), 62.468 triángulos, 76 huesos, 26 clips, 1 dibujado, 3268 KB.
- **Láminas:** [vistas](rat_tide/turnaround.webp) · [clips](rat_tide/clips.webp) · [cinemática](rat_tide/cinematic.webp) · [en el juego](rat_tide/game.webp).
- **Estado:** PARTIAL. En los ataques las ratas ya trepan en una columna unida, sin quedar sueltas en el aire. El pelo sigue siendo barro liso y facetado sin un solo mechón (primer plano y render de cripta), y se ve un agujero de lado a lado bajo el montón (fotogramas 10 y 13).

<a id="umbral_wyrm"></a>

### Sierpe de Penumbra, Dragón sin sol · `umbral_wyrm`

![Sierpe de Penumbra](umbral_wyrm/cinematic.webp)

*Creció en una mina sin luz y nunca aprendió los colores. Guarda el fuego tras las costillas porque es lo único que ve.*

- **Referencia:** REF-20. **Papel:** Colosal, fuego y sombra. **Huella:** 2×3 (inventario).
- **Anatomía y silueta:** dragón largo y bajo, cuello en arco, alas plegadas y cola que llena la tercera fila
- **Materiales y paleta:** escama de pizarra, membrana fina, ojos velados y fuego entre las costillas
- **Equipo:** ninguno
- **En las reglas:** vida 18, movimiento 4, defensa obsidiana + ceniza. Fauces de penumbra (carmesí + carmesí + ámbar); Aliento de fuego (carmesí + carmesí, alcance 6, Ardiendo).
- **Modelo:** [`umbral_wyrm.glb`](../../../apps/web/public/assets/models/characters/umbral_wyrm.glb), 53.998 triángulos, 36 huesos, 26 clips, 1 dibujado, 2019 KB.
- **Láminas:** [vistas](umbral_wyrm/turnaround.webp) · [clips](umbral_wyrm/clips.webp) · [cinemática](umbral_wyrm/cinematic.webp) · [en el juego](umbral_wyrm/game.webp).
- **Estado:** PARTIAL. Las alas ya nacen detrás de los hombros y se mueven bien en los clips. Un paño plano de membrana sigue pegado al costado hasta la cadera, sin pertenecer al ala (perfil, 3/4 y juego), y las escamas de las patas siguen siendo guijarros redondos que no casan con las finas del cuerpo (perfil y juego).

<a id="drowned"></a>

### Ahogado, Minero de la veta inundada · `drowned`

![Ahogado](drowned/cinematic.webp)

*Bajaron a la veta madre cuando el agua subía. Siguen allí abajo, tirando de quien pasa.*

- **Referencia:** REF-21. **Papel:** Arrastra con sus brazos largos. **Huella:** 1×1 (inventario).
- **Anatomía y silueta:** minero hinchado y encorvado, brazos demasiado largos y algas por pelo
- **Materiales y paleta:** piel gris mojada, percebes, tela podrida y casco oxidado
- **Equipo:** casco con lámpara verde, soga y la pica rota al cinto
- **En las reglas:** vida 5, movimiento 3, defensa acero. Arrastrar (carmesí, alcance 2, Inmovilizado).
- **Modelo:** [`drowned.glb`](../../../apps/web/public/assets/models/characters/drowned.glb), 56.370 triángulos, 28 huesos, 26 clips, 1 dibujado, 2206 KB.
- **Láminas:** [vistas](drowned/turnaround.webp) · [clips](drowned/clips.webp) · [cinemática](drowned/cinematic.webp) · [en el juego](drowned/game.webp).
- **Estado:** PASS. El codo ya está resuelto: el brazo desnudo sale de la manga, dobla y sigue hasta la mano sin hueco, en reposo y en los fotogramas 6, 7, 10 y 13. Menor: con el brazo plegado del todo el codo queda romo, como un tubo apoyado sobre la manga (render de cripta, casi igual que antes, y fotograma 9), y hay puntas de alga sueltas.

<a id="veil_spider"></a>

### Tejedora Ciega, Araña de los velos · `veil_spider`

![Tejedora Ciega](veil_spider/cinematic.webp)

*Se le cerraron los ojos y aprendió a tejer al tacto. Su último invitado todavía empuja la seda desde dentro.*

- **Referencia:** REF-22. **Papel:** Inmoviliza a distancia. **Huella:** 1×1 (propuesta).
- **Anatomía y silueta:** araña de caverna de patas finas con un capullo del tamaño de una persona en el abdomen
- **Materiales y paleta:** quitina parda, carne pálida donde hubo ojos y seda sucia
- **Equipo:** un huésped envuelto que aún empuja desde dentro
- **En las reglas:** vida 4, movimiento 5, defensa acero. Hebra de mortaja (ámbar, alcance 4, Inmovilizado); Aguijón de puesta (ámbar, Envenenado).
- **Modelo:** [`veil_spider.glb`](../../../apps/web/public/assets/models/characters/veil_spider.glb), 34.996 triángulos, 34 huesos, 26 clips, 1 dibujado, 1774 KB.
- **Láminas:** [vistas](veil_spider/turnaround.webp) · [clips](veil_spider/clips.webp) · [cinemática](veil_spider/cinematic.webp) · [en el juego](veil_spider/game.webp).
- **Estado:** PASS. Araña creíble, con ocho patas bien articuladas que se encogen al morir, ojos cerrados de carne pálida y un capullo con la cara del huésped que se reconoce desde la mesa. Detalles menores: los palpos acaban en puntas romas sin detalle (primer plano) y las vendas del capullo parecen cuero recortado más que seda (perfil).

<a id="ossuary"></a>

### Osario Andante, Lo que guardaba la fosa · `ossuary`

![Osario Andante](ossuary/cinematic.webp)

*Una noche el osario de Vallegrís se levantó. Anda con los huesos que llegan al suelo, y nada en él se pone de acuerdo.*

- **Referencia:** REF-23. **Papel:** Grande, lanza esquirlas. **Huella:** 1×2 (propuesta).
- **Anatomía y silueta:** montón de huesos con seis patas distintas, dos brazos de más y una boca hecha de costillares
- **Materiales y paleta:** hueso de tres edades, tendón seco y luz violeta en el hueco
- **Equipo:** cadenas, sudarios y joyas de los enterrados
- **En las reglas:** vida 9, movimiento 3, defensa acero. Puño de la fosa (carmesí + carmesí); Esquirlas de hueso (carmesí, alcance 5, perforante 1).
- **Modelo:** [`ossuary.glb`](../../../apps/web/public/assets/models/characters/ossuary.glb), 38.000 triángulos, 33 huesos, 26 clips, 1 dibujado, 2385 KB.
- **Láminas:** [vistas](ossuary/turnaround.webp) · [clips](ossuary/clips.webp) · [cinemática](ossuary/cinematic.webp) · [en el juego](ossuary/game.webp).
- **Estado:** PASS. La boca de costillares, las patas de huesos largos atados y el montón de cráneos forman una criatura original, con hueso de varios tonos y lectura clara en el juego. Detalle menor: los tendones largos hacen aros y un marco bajo el vientre que cuelgan de pata a pata como mimbre (frente, perfil y espalda); convendría pegarlos más al cuerpo.

<a id="edrec"></a>

### Edrec, El Boticario Pálido · `edrec`

![Edrec](edrec/cinematic.webp)

*Curó la peste de Vallegrís con una pócima suya, y la probó antes que nadie. Lo que le brilla en las venas sigue trabajando.*

- **Referencia:** REF-24. **Papel:** Lugarteniente, a distancia. **Huella:** 1×1 (propuesta).
- **Anatomía y silueta:** boticario flaco y encorvado, cuello alto y un alambique a la espalda
- **Materiales y paleta:** piel enfermiza con venas verdes, cuero manchado, vidrio y latón
- **Equipo:** redoma encendida, lanceta, bandolera de frascos y monóculo cosido
- **En las reglas:** vida 6 + 2 por héroe, movimiento 4, defensa acero. Éter verde (carmesí, alcance 6).
- **Modelo:** [`edrec.glb`](../../../apps/web/public/assets/models/characters/edrec.glb), 57.546 triángulos, 29 huesos, 26 clips, 1 dibujado, 2123 KB.
- **Láminas:** [vistas](edrec/turnaround.webp) · [clips](edrec/clips.webp) · [cinemática](edrec/cinematic.webp) · [en el juego](edrec/game.webp).
- **Estado:** PASS. Ya no queda ningún trozo de tela flotando en los ataques ni en el render de cripta, y redoma, monóculo y alambique lo identifican en el juego. Detalles menores: la axila de la chaqueta acaba en picos (fotogramas 9 y 13) y el mandil se abomba en la cadera (fotograma 10).

<a id="ashen_cultist"></a>

### Cultista Ceniciento, Hechicero del culto · `ashen_cultist`

![Cultista Ceniciento](ashen_cultist/cinematic.webp)

*Siervo de Varkhul. Maldice a los héroes y remienda a sus aliados.*

- **Referencia:** REF-25. **Papel:** Lanzador de maleficios. **Huella:** 1×1 (reglas).
- **Anatomía y silueta:** túnica con capucha puntiaguda; un cráneo de cuervo por cara
- **Materiales y paleta:** lana carmesí con labor de oro, hueso y brasa
- **Equipo:** incensario encendido y libro
- **En las reglas:** vida 5, movimiento 4, defensa acero. Maleficio de ceniza (carmesí + ámbar, alcance 5, Debilitado); Maldición ígnea (ámbar, alcance 5, Envenenado); Remiendo oscuro (alcance 4).
- **Modelo:** [`ashen_cultist.glb`](../../../apps/web/public/assets/models/characters/ashen_cultist.glb), 40.982 triángulos, 29 huesos, 26 clips, 1 dibujado, 1889 KB.
- **Láminas:** [vistas](ashen_cultist/turnaround.webp) · [clips](ashen_cultist/clips.webp) · [cinemática](ashen_cultist/cinematic.webp) · [en el juego](ashen_cultist/game.webp).
- **Estado:** PASS. Capucha puntiaguda, máscara de pico, incensario y libro abierto en la mano: se reconoce al instante en el juego y la piel ya no atraviesa las mangas. Detalles menores: el paño delantero cuelga separado de la falda (perfil) y asoman jirones sueltos bajo la axila en los fotogramas 6 y 7.

<a id="borrowed_face"></a>

### Rostro Prestado, Coleccionista de caras · `borrowed_face`

![Rostro Prestado](borrowed_face/cinematic.webp)

*No tiene cara, así que lleva las que ha pedido prestadas. Entra en las compañías como ese al que nadie recuerda haber contado.*

- **Referencia:** REF-26. **Papel:** Debilita cuerpo a cuerpo. **Huella:** 1×1 (propuesta).
- **Anatomía y silueta:** cortesano de cabeza lisa que lleva puestas las caras de otros
- **Materiales y paleta:** cera, cuatro pieles distintas, brocado ciruela y oro
- **Equipo:** espejo de mano, navaja y las caras de repuesto al cinto
- **En las reglas:** vida 5, movimiento 5, defensa acero. Mano prestada (carmesí, Debilitado).
- **Modelo:** [`borrowed_face.glb`](../../../apps/web/public/assets/models/characters/borrowed_face.glb), 50.716 triángulos, 28 huesos, 26 clips, 1 dibujado, 2007 KB.
- **Láminas:** [vistas](borrowed_face/turnaround.webp) · [clips](borrowed_face/clips.webp) · [cinemática](borrowed_face/cinematic.webp) · [en el juego](borrowed_face/game.webp).
- **Estado:** PASS. El reflejo del espejo ya es plano, queda dentro del marco y se entiende en el juego; caretas, mangas y agarre aguantan los clips. Detalles menores: algún retal suelto junto a la cintura (fotogramas 7 y 13) y los cordones de las caretas levantados en el aire detrás del cinto (fotogramas 9 y 12).

<a id="bell_golem"></a>

### Gólem de Campana, Bronce que aún toca · `bell_golem`

![Gólem de Campana](bell_golem/cinematic.webp)

*La campana mayor de Vallegrís, descolgada y con piernas. No tiene voz propia: cada golpe que recibe da la hora.*

- **Referencia:** REF-27. **Papel:** Grande, empuja y resiste. **Huella:** 1×2 (propuesta).
- **Anatomía y silueta:** una campana mayor con piernas de forja y dos brazos de cadena; la cabeza es el yugo
- **Materiales y paleta:** bronce con cardenillo, hierro remachado y madera vieja
- **Equipo:** el badajo, usado como puño
- **En las reglas:** vida 10, movimiento 2, defensa obsidiana. Toque de bronce (carmesí + carmesí).
- **Modelo:** [`bell_golem.glb`](../../../apps/web/public/assets/models/characters/bell_golem.glb), 62.786 triángulos, 28 huesos, 26 clips, 1 dibujado, 2611 KB.
- **Láminas:** [vistas](bell_golem/turnaround.webp) · [clips](bell_golem/clips.webp) · [cinemática](bell_golem/cinematic.webp) · [en el juego](bell_golem/game.webp).
- **Estado:** PASS. Ahora sí es una campana andante: yugo por cabeza, brazos de cadena, badajo por puño, bronce con cardenillo y hierro remachado, con peso y articulaciones correctas en los clips. Detalle menor: los ojos son dos rendijas naranjas planas (primer plano).

<a id="living_slag"></a>

### Escoria Viva, Masa de la fundición · `living_slag`

![Escoria Viva](living_slag/cinematic.webp)

*Escoria que no se enfrió nunca. Donde pisa, el suelo sigue quemando un rato.*

- **Referencia:** REF-28. **Papel:** Grande, deja un rastro ardiente. **Huella:** 1×2 (reglas).
- **Anatomía y silueta:** bloque de hombros sin cabeza, más estrecho abajo, que gotea al andar
- **Materiales y paleta:** escoria negra agrietada sobre metal fundido, vidrio y hierro a medio tragar
- **Equipo:** herramientas de la fundición atrapadas dentro
- **En las reglas:** vida 8, movimiento 3, defensa obsidiana. Puño de escoria (carmesí, Ardiendo).
- **Modelo:** [`living_slag.glb`](../../../apps/web/public/assets/models/characters/living_slag.glb), 27.972 triángulos, 28 huesos, 26 clips, 1 dibujado, 1755 KB.
- **Láminas:** [vistas](living_slag/turnaround.webp) · [clips](living_slag/clips.webp) · [cinemática](living_slag/cinematic.webp) · [en el juego](living_slag/game.webp).
- **Estado:** PARTIAL. Los puños ya son puños y las losas de los hombros conservan mejor la forma. Con el brazo derecho levantado la lava del costado sigue estirándose en vetas de goma hasta el codo (render de cripta y fotogramas 9 y 10), y la mano se curva en gancho (fotogramas 5 y 12).

<a id="pit_behemoth"></a>

### Mole del Rescoldo, Bestia de la caldera · `pit_behemoth`

![Mole del Rescoldo](pit_behemoth/cinematic.webp)

*El buey que movía la rueda de la forja honda. Cerraron el pozo y nadie se acordó de él; siguió dando vueltas.*

- **Referencia:** REF-29. **Papel:** Enorme, aplasta y abrasa. **Huella:** 2×2 (propuesta).
- **Anatomía y silueta:** buey colosal de cruz altísima con el yugo todavía puesto
- **Materiales y paleta:** pelo chamuscado, costra de escoria con brasas y cuerno
- **Equipo:** yugo, cadenas y un trozo de la rueda
- **En las reglas:** vida 16, movimiento 3, defensa obsidiana + ceniza. Pisotón de rescoldo (carmesí + carmesí + carmesí, Ardiendo); Erupción de ceniza (carmesí + carmesí, alcance 8, Ardiendo).
- **Modelo:** [`pit_behemoth.glb`](../../../apps/web/public/assets/models/characters/pit_behemoth.glb), 45.996 triángulos, 24 huesos, 26 clips, 1 dibujado, 2089 KB.
- **Láminas:** [vistas](pit_behemoth/turnaround.webp) · [clips](pit_behemoth/clips.webp) · [cinemática](pit_behemoth/cinematic.webp) · [en el juego](pit_behemoth/game.webp).
- **Estado:** PASS. Buey colosal de anatomía sólida, con cruz altísima, yugo, cadenas y cuernos bien resueltos; llena su 2×2 y los clips mantienen el peso y las articulaciones. Detalles menores: el pelo chamuscado es casi piel lisa en grupa y patas (perfil y espalda) y la costra repite un dibujo de celdas muy regular, el mismo de la Escoria Viva (vista desde arriba y juego).
