# Progreso de arte — M03-B

## La Torre Celestial

Castillo en terrazas con interiores en corte. Un río baja desde el fondo, lo atraviesa en varias caídas y acaba en el llano de delante; tras la última está una de sus puertas. Hubo tres versiones rechazadas: por la misión y los mandos, por el arte y el plano, y por el detalle (cascada pobre, castillo de aspecto macizo). [Informe del hito](../INFORME-HITO-07.md).

- **Castillo, ruinas y montaña** modelados enteros a partir del mapa (`celestial_castle.py`, `celestial_rock.py`, `celestial_crags.py`), con la luz de los fuegos horneada. Es la excepción D-11 de [ART-DECISIONS.md](ART-DECISIONS.md).
- **Río** simulado una vez sobre esa roca (`celestial_river.py`) y dibujado como unos 2.000 hilos de agua con espuma, gotas y bruma.
- **Sucesos:** la torrecilla y media galería, el tapiado de la escalera y la corona de la torre caen de verdad y dejan sus restos.
- **Kits** en `art/blender/environment/`: `fortress_kit.blend` y `siege_kit.blend`. La textura del agua la hornea `waterfall_bake.py`, el bosque lejano sale de `forest_far.py` y la luz de los fuegos sobre la piedra es `render/art/warmth.ts`.
- **Mandos:** Sir Alric Farrow y Belthir tienen figura propia, esculpida con las herramientas del bestiario (`art/scripts/bestiary/alric.py` y `belthir.py`), con 26 animaciones. Las arañas usan la figura del bestiario.
- **Cinemática de apertura y lámina del libro** (`campaign/siege.webp`): filmadas en el propio juego con `art/scripts/intro-capture.mjs`.
- **Escena maestra** `broken_tower_scene.blend`: se monta desde el tablero del juego con `art/scripts/tower_scene.py`. De ella salen los [renders](torre-celestial/renders).

## La liturgia carmesí (diciembre de 2026)

En `feature/liturgia-carmesi`, seis salas nuevas bajo la ermita de la ribera, con su kit de grutas, tumbas, sellos y altar, tres figuras (Ivenna, el Custodio del Cáliz y el Renacido) y las escenas del rito. Sin servicios de pago. Reglas, equilibrio, arte y comprobaciones: [LITURGIA-CARMESI.md](LITURGIA-CARMESI.md).


## Ampliación del bestiario (diciembre de 2026)

Las 40 criaturas y los 7 jefes del documento de ampliación tienen figura, reglas y ficha: 47 figuras esculpidas con el mismo taller que las del inventario, sin servicios de pago ni modelos ajenos. Los capitanes son la misma figura a ×1,15 con peana granate y ascuas, no un modelo aparte.

La revisión independiente aprueba 29 de 47; el resto queda en PARTIAL con el motivo escrito en [bestiary/README.md](bestiary/README.md). Reglas, equilibrio y límites, en [BESTIARIO.md](../BESTIARIO.md). [Mediciones](PERFORMANCE.md).

## Bestiario del inventario (diciembre de 2026)

Las 29 referencias del inventario tienen figura en el juego: cinco ya existían y se conservan (Splig, arquero goblin, barghest y, de El Puente de Raíces, Morvane y el Cultista de Ceniza) y las demás son 28 figuras nuevas contando variantes y capitanes. Las esculturas propias de esos dos últimos quedan como alternativa en `bestiary/morvane/` y `bestiary/ashen_cultist/`. La trigésima carta que anuncia el inventario no está descrita y queda pendiente de confirmar.

Cada una se esculpe con código en Blender (`pnpm blender art/scripts/bestiary/build.py <id>`): volumen, malla, UV, color, relieve, rugosidad y brillo horneados a 2K, esqueleto, pesos, 26 clips, GLB, `.blend`, retrato y láminas. La anatomía humana sale de la base CC0 de MPFB. No se ha usado ningún servicio de pago ni ningún modelo ajeno.

La revisión independiente aprueba 21 de 28; el resto queda en PARTIAL con el motivo escrito. El cuadro completo, con ficha, huella, clips, capturas y veredicto de cada figura, está en [bestiary/README.md](bestiary/README.md). [Mediciones](PERFORMANCE.md).

En `feature/rootbridge-cinematic`, [El Puente de Raíces](PUENTE-DE-RAICES.md): Barranco y Corazón de Savia, sabuesos, cuervos, y Cultista y Morvane sobre base anatómica. Dos revisiones independientes; ningún elemento rechazado, ninguno aprobado sin reservas.

## Dados de referencia

En `feature/dados`, siete dados modelados con `art/scripts/dice.py` para el perfil experimental: 42 caras grabadas, revisadas de forma independiente y aprobadas con reservas. La campaña conserva sus dados pintados. [Entrega](../dados/ENTREGA.md) y [renders](dados/hoja-42-caras.jpg).

## El reposo de Rellegar

La misión se juega ahora en dos mapas propios con su estilo, descritos en [RELLEGAR.md](RELLEGAR.md). Lo que sigue describe la isleta que se ve desde el Paso del Cuervo y a Splig, que no cambian.

La misión y la isleta visible desde el Paso del Cuervo comparten `CROSSING_LAYOUT`. La letra `d` marca el camino de tierra y `+` las losas de caliza. El resto del suelo se calcula a partir de las charcas, las rocas y los árboles. La ruta oeste atraviesa la calzada rota y la este sube por la pradera. El carro y la hoguera bloquean el paso sin tapar la visión.

Splig ocupa una casilla en el recinto y llama a sabuesos. La tarjeta conserva el retrato de 512 px de `assets/illustrations/splig.webp`, reinterpretado a partir de la foto de la misión. En el tablero, `splig.glb` usa las 26 animaciones de los héroes. La maza de ocho aletas va unida a `WeaponR`. El Mazazo del rey conserva el identificador `splig_chop` por compatibilidad.

La [lámina de referencia](../../art/blender/splig/views.png) completa la parte inferior y la espalda por interpretación. La malla se construye en Blender con perfiles medidos en la lámina, proyección UV por vistas y pesos por pieza. Para regenerar el maestro local y el GLB comprimido, ejecutar `pnpm blender art/scripts/splig.py` desde la raíz. El proceso solo usa la lámina y el esqueleto con sus acciones de `art/legacy/kael-procedural.glb`. Revisar en `/dev/art-studio?kind=splig`, especialmente las uniones de las proyecciones laterales al acercar la cámara.

Se comprobó la victoria en simulación, el acceso con y sin cinemática y la alineación del decorado en los dos mapas. La cinemática conserva el paisaje anterior. [Mediciones de la escena](PERFORMANCE.md).

## Subterráneos

En `codex/underground-hd2d` se incorporaron [los ocho escenarios subterráneos](UNDERGROUND.md) y la [comparativa local](underground.html). La revisión artística mantiene reservas sobre la continuidad de algunos bordes.

Rama `feature/m03b-art-direction-overhaul`. Estado detallado por tarea en `art/progress.json`.

| Commit | Contenido |
|---|---|
| 1048962 | Losetas pintadas a mano, sillería por mazmorra, iluminación por ambiente (incluye el trabajo previo sin confirmar). |
| 4079c25 | Estudio de arte funcional y anatomía esculpida de héroes. |
| 3865b75 | Esqueletos y enemigos esculpidos, jefes repasados, fusión de mallas por articulación. |
| 969a3a0 | Arquitectura por mazmorra integrada con el recorte de muros. |
| 4d00301 | Once figuras GLB articuladas, equipo que sigue la pose, materiales pintados e inspección. |
| 5818dc1 | Cuatro finales por ronda, cartas de arma mejorables y reglas de lanzamiento. |
| c909836 | Pergamino jugable, fichas, inventario, presentación de ataques, dados y sonido. |

## Hecho

- **Losetas (M03B-04):** atlas 4×4 por familia (caliza, basalto, mármol, musgo) con 16 aparejos: losa única, mitades, cuartos, hiladas, molinete, adoquín, losa tallada, dañada… Cada casilla elige aparejo y giro por hash, así que no hay repeticiones visibles. Manchas temáticas: sangre y ceniza en la cripta, quemaduras en las forjas.
- **Muros (M03B-05):** sillería tileable 256×320 con zócalo, suciedad y regueros. Una familia por mazmorra.
- **Arquitectura (M03B-05/06/10/11):** arcada gótica con contrafuertes en la cripta, forja con tuberías, cadenas y engranaje animado en las forjas, rosetón con vidrieras en el santuario. Se ocultan con el recorte de muros según la orientación de la cámara.
- **Luz (M03B-12, parcial):** ambiente por mapa (vacío, cielo, suelo, luna, luz cálida) y reflejos PMREM para que los metales no salgan negros.
- **Luz (M03B-12, segunda pasada):** las antorchas, braseros y altares ya no compiten por un cupo fijo que dejaba apagadas las del fondo del mapa: un grupo fijo de luces reales (3/6/10/16 según calidad) se presta cada cuarto de segundo a las fuentes encendidas y visibles más cercanas al centro de la vista, con fundido de entrada y salida; al ser siempre las mismas luces, los shaders no se recompilan. En el tablero la luz ambiental baja a la mitad (62 % en las forjas, cuyo basalto ya es oscuro) para que la luz de las fuentes dibuje charcos cálidos, y el suelo claro de la cripta y del santuario se tiñe para que no salga blanco. El estudio de arte mantiene la luz completa. Sombra principal con penumbra más suave en Alta y Ultra. Mismos draw calls (575 en la cripta, 543 en las forjas, 505 en el santuario).
- **Bruma y sombras (M03B-12, tercera pasada):** cada sala tiene ahora una bruma baja y lenta del color de su mazmorra (ceniza cálida en la cripta, vapor verdoso en las forjas, lila en el santuario), que aparece al descubrir la sala; la niebla densa de la galería inundada se mantiene. Corregido de paso: la bruma quedaba por debajo de la cara de las losas (0,06 frente a 0,10). En Ultra, las dos luces del grupo asignadas a las fuentes más cercanas proyectan sombras suaves; como el tablero es por turnos, sus mapas de sombra solo se recalculan mientras se mueve una figura o cuatro veces por segundo, en vez de en cada fotograma (con todo quieto, unos 553 draw calls frente a los 1 268 de recalcular siempre).
- **Resplandor (M03B-12, cuarta pasada):** el ajuste «Resplandor» de opciones existía pero no hacía nada; ahora activa en el tablero un bloom HDR (umbral 1,05, fuerza 0,55, radio 0,45) que solo recoge lo que supera el blanco: llamas, brasas, cristales, runas y la magia. Por defecto solo en Alta y Ultra; con el ajuste apagado el tablero dibuja directo como antes. Coste medido en Alta: de 7,4 a 11,9 ms por fotograma. Corregido también: la textura de niebla no se desvanecía hacia los bordes y, con la bruma por sala, las láminas mostraban cantos cuadrados.
- **Estudio (M03B-03):** `/dev/art-studio`, solo en desarrollo. Incluye selector de figura y ambiente, locomoción, 23 animaciones, encuadres (cuerpo, rostro, espalda, mesa) que se ajustan a la altura de la figura, malla, giro, caído o en pie, captura PNG y estadísticas.
- **Héroes (M03B-07):** brazos, piernas y torso esculpidos por perfiles, manos con dedos, botas y rostros (ojos, iris, párpados, cejas, labios). Kael con yelmo de cubo y escudo de león y sol; Sylra con capucha abierta y arco recurvo; Eldric anciano; Maelis con melena y aureola.
- **Enemigos (M03B-08):** esqueleto anatómico (pelvis, costillas, vértebras, huesos largos) y calavera con mandíbula articulada. Guardia con media coraza y escudo de tablas, arquero con capucha raída, cultista con máscara de hueso y velas. Brannoc con mandil curvo, bandolera incandescente y yelmo remachado; Seradyn con capucha abierta, rostro vacío, mangas acampanadas y runas.

- **Props (M03B-05):** puertas y rejas en portal ojival de sillería de la propia mazmorra, con arquivolta, impostas, clave con sol de latón y umbral. Hoja de tablones con juntas, bisagras de banda, mirilla enrejada y aldabas; rastrillo con barrotes que siguen el arco. Cofre de tablones con escuadras de hierro, asas y cerradura. Sarcófago con arquería de plañideras, escudos y yacente con espada y león. Estatua de guardián encapuchado con túnica plisada y espadón. La piedra tallada sigue la familia de cada mazmorra (`PropOptions.family`). El estudio incluye una pestaña Props con sus estados.
- **Braseros y altares (M03B-05):** brasero sobre peana octogonal, con columna de collarines de latón, trípode con garras, cuenco con labio y corona de púas, brasas carbonizadas con lecho que late con la llama y ceniza derramada. Altar con dos gradas, columnillas, sol de latón en relieve, paño burdeos, velas encendidas y un relicario de garras que sostiene el cristal flotante. Corregido: el altar no recuperaba la luz al volver a `ready`.
- **Trono y sellos (M03B-05):** trono sobre estrado de tres gradas, con arquería ciega, cojín raído, apoyabrazos rematados en calaveras de ojos ardientes, respaldo ojival con panel enmarcado en latón, sol hueco con tres rayos perdidos, pináculos con crochets y una grieta que aún arde, más el remate caído. Sello sobre plinto octogonal, con fuste estriado ceñido por una cadena, horquilla de latón, disco rúnico con canto de latón y tachones, y tres piedras rúnicas que orbitan y se encienden al activarse. Corregido: el disco saltaba de golpe al desactivarse; ahora vuelve con transición.
- **Palancas y barriles (M03B-05):** palanca sobre placa de piedra tallada, con chapa de hierro remachada, ranura, guía de latón graduada, horquilla con eje, mango forrado de cuero y cadena que entra en el muro. Dos gemas indican el estado: ámbar en reposo, turquesa al accionarla. Barril con duelas facetadas, cuatro aros remachados, tapa de tablas, tapón lateral y, en algunos, marcas de tiza. Al romperse, las duelas se parten y caen de espaldas, ruedan dos aros y la tapa se abre en dos mitades.
- **Escombros y velas (M03B-05):** escombros sobre un montículo de polvo, con tambor de columna estriado caído, capitel roto, sillares desprendidos, una dovela de la bóveda y grava, todo en la piedra de cada mazmorra. Velas agrupadas sobre un charco de cera, con la más alta en un platillo de latón, regueros y labios de cera, mechas, llamas que titilan cada una a su ritmo, una vela volcada y apagada, y un halo cálido en el suelo.
- **Huesos y escaleras (M03B-05):** huesos con cráneo de cuencas y fosa nasal hundidas, dientes y mandíbula suelta, tres huesos largos con cóndilos, costillas y vértebras dispersas, en dos tonos de hueso envejecido. Escalera de tres peldaños a todo el ancho de la casilla (una fila de casillas se lee como un solo tramo), con bocel redondeado, contrahuella oscura, junta de sillares, camino central desgastado y más claro, polvo en los rincones y, a veces, un bocel desconchado con la lasca caída.
- **Suelo rúnico y antorchas de pared (M03B-05):** suelo rúnico con incrustación circular de latón y un sello de protección propio (doble anillo, banda de doce runas y triángulo atravesado; textura `wardTexture`, distinta del gran círculo ritual), que brilla más y gira lentamente al activarse. Antorcha de pared con placa en escudo remachada y voluta, brazo con tornapuntas, cesta de varillas de hierro, mango envuelto en tela, cabeza de brea que late con brasas y hollín en el muro sobre la llama; la llama queda ahora sobre la antorcha (antes flotaba delante de la placa). El estudio añade un muro detrás de antorchas y palancas.
- **Pilares y saco de botín (M03B-05):** pilar sobre plinto cuadrado con chaflán y toro, fuste estriado con ligera conicidad, anillos, equino y ábaco con volutas en las esquinas, todo en la piedra de cada mazmorra. Pilar roto con el borde de la rotura dentado (perfil continuo por ángulo, sin grietas entre caras) y un cráter en el centro, un tambor caído a su lado y cascotes. Saco de botín con pliegues facetados, remiendo cosido, cordón atado dos veces con los cabos sueltos y monedas asomando por la boca.
- **Segunda pasada a Varkhul y al bruto (M03B-08):** Varkhul lleva placas de obsidiana fría sobre la sobrearmadura incandescente (las brasas solo asoman en las juntas): peto con nervio de oro, fajas abdominales, corazón de brasa engastado en un sol de oro, gola alta, hombreras de tres láminas con canto de oro, brazales con puño acampanado, codales y rodilleras, cinturón con hebilla, cuatro escarcelas, broches de capa con cadena, yelmo con visera, nasal de oro y rejilla de brasas, cuernos más gruesos con punteras de oro, y espadón con gavilanes curvos, puño forrado y pomo engastado. El bruto tiene joroba y barriga colgante, una costura cosida que sigue la curva del pecho, costillas atadas como peto con esternón y correa, hombreras de hueso con aro de hierro y tres púas, espolones de hueso en los antebrazos, vendas, un grillete roto con cadena en la muñeca izquierda, cinturón de hierro con hebilla de hueso y calaveras de trofeo, taparrabos, colmillos, jaula de hierro en la cabeza y una maza de piedra zunchada con púas y runa ardiente.
- **Siluetas propias de los jefes (M03B-08):** los jefes GLB se leían como héroes recoloreados. Seradyn era Maelis en violeta, Varkhul llevaba el escudo de Kael y Brannoc tenía un yelmo de la misma forma que el de Kael. Ahora Seradyn lleva capucha con rostro vacío, halo roto de esquirlas, mangas acampanadas y bastón de vacío. Varkhul lleva yelmo con cuernos, espadón y fuego en la mano. Brannoc lleva yelmo de forja de copa plana, mandil y cadena con gancho. Mismo esqueleto y mismas animaciones.
- **Raíces del Santuario (M03B-11):** la biblia pide «coro, raíces, vestigios rituales» y faltaban las raíces. Ahora, en algunos zócalos de los muros (unas tres de cada siete caras), raíces de corteza muerta y pálida rompen la piedra. Bajan por el zócalo y serpentean por el margen de la casilla con ramas laterales y nudos de luz violeta. Quedan por debajo de la altura del recorte de muros (0,32) y fuera del centro de la casilla, así que la rejilla se sigue leyendo. Van horneadas en la pieza de suelo de cada sala: +4 draw calls y +39 000 triángulos con el Santuario revelado en Medio.
- **Trabajo interrumpido en las Forjas (M03B-10):** la biblia pide «trabajo interrumpido, cauces y cadenas», y lo primero faltaba. Ahora, al pie de los muros norte, en los tramos libres de hornos y engranajes, hay faenas abandonadas a media jornada que se van alternando:
  - un yunque con una barra aún al rojo y el martillo tirado al lado;
  - un crisol volcado con la colada enfriándose en las losas y lingotes apilados;
  - una pila de temple con una hoja que asoma incandescente.

  Van en el muro norte porque es la cara que mira a la cámara de mesa: al pie del muro sur, el propio muro recortado las tapaba. Se construyen en coordenadas locales y se colocan a escala 1,4 (`Stonework.place`) para que se lean a distancia de juego, sin superar la altura del recorte ni invadir el centro de la casilla. Con los hornos ocupando casi todos los muros norte, salen tres en todo el mapa (muelle, fundición y forja).
- **Cortejo de estandartes en la Cripta (M03B-06):** la biblia pide «sepulcros y cortejo de estandartes». Ya había sepulcros, pero de estandartes solo dos paneles por sala en los extremos del muro norte. Ahora cada muro lateral lleva un estandarte del paño de la cripta entre cada par de contrafuertes, colgado a ras de la corona del muro, con pliegues y cola de milano: 17 estandartes en 7 meshes (uno por muro). Se ocultan con el recorte de muros igual que el resto de piezas murales, según hacia dónde mira la pared. Con esto, las tres mazmorras tienen los elementos que pide la biblia, y M03B-06, 10 y 11 pasan a IMPLEMENTED.
- **Valoración artística independiente (M03B-21):** la revisión con las 12 capturas de las tres mazmorras está en `VISUAL-QA.md`. Corregidos sus dos hallazgos de legibilidad: las juntas de los sillares ya no se confunden con la rejilla, porque la mitad de los aparejos menudos pasan a losa grande y la casilla lleva el borde oscurecido; y los círculos rituales usan el metal de cada capítulo en vez del zafiro reservado al movimiento. En commits posteriores se cerraron los demás hallazgos:
- luz turquesa y cauces de agua en las Forjas;
- braseros sin quemar el resplandor;
- mármol gris frío en el Santuario;
- arquitectura mural oculta con su muro recortado;
- aro burdeos en los enemigos;
- escaleras al valor del suelo;
- emblemas y marca del culto propios de cada capítulo.

- **Cadena de Blender y primera sección modular (M03-C2, rama `feature/m03c-blender-toolchain`):** MCP oficial de Blender Lab y skills de ASHES (`blender-mcp`, `ashes-characters`, `ashes-environments`, `ashes-campaign-art`, `ashes-runtime-optimization`, más 31 recetas de terceros). Osario de la Entrada de la Cripta, procedural en `dungeon_section.py`: tres nichos de cráneos con dovelas, pilastras acanaladas, sillería y cornisa con dentículos, PBR horneado en Cycles, LOD0/LOD1 y GLB KTX2 + meshopt de 2,8 MB. En el juego sustituye a la arcada procedural de ese tramo. Capturas en `after/m03c-*.webp`; medidas y A/B de la regresión sospechada en `PERFORMANCE.md`.
- **Personajes con meshopt (M03-C3):** las 11 figuras pasan de 8,25 a 3,14 MB con `tools/compress-character.mjs`, que ahora llama `characters.py`. Las posiciones se quedan en float, y la geometría, los huesos y los 26 clips no cambian. `character.ts` decodifica con `MeshoptDecoder`. No tienen texturas, así que KTX2 no aplica. Medidas en `PERFORMANCE.md`.
- **Kit modular de la Cripta (M03-D):** `crypt_kit.py` esculpe en Blender las 16 losas del suelo de caliza y un bloque de muro con cuatro caras de sillería como relieve real (hombros gastados, desconchones, grietas, losas hundidas, grava, rosetas grabadas) y hornea en Cycles su luz de cielo, la oclusión y un sol bajo. El suelo sustituye al atlas pintado con los mismos archivos e índices. El muro (`crypt_wall.glb`, 12 triángulos, 414 KB) sustituye a la caja pintada en el `InstancedMesh`, con giro por casilla. Una primera versión con piedras de poco relieve quedó por debajo del pintado y se descartó; esta se aceptó tras compararla lado a lado en el Estudio de arte (`after/m03d-pintado-vs-blender-*.webp`). Medidas en `PERFORMANCE.md`.
- **Kit modular de las Forjas (M03-D):** el generador pasa a ser `stone_kit.py --family limestone|basalt`, y la caliza sale igual que antes. El basalto lleva vesículas, juntas anchas casi negras, hollín, óxido, sales de cobre, escoria quemada y una roseta de bronce embutido. El muro es `forge_wall.glb`, con regueros de óxido. Una primera pasada quedó gris y con poco contraste frente al pintado. Con el mortero y las manchas oscurecidos (sin mover la media) ganó en el Estudio de arte, de cerca y a distancia de juego (`after/m03d-forjas-pintado-vs-blender-*.webp`).
- **A/B de WebGPU (M07):** en desarrollo, `?renderer=webgpu` (o `webgpu-gl`) dibuja el tablero con `WebGPURenderer`. Incluye bloom en TSL y el suelo de losas como material de nodos. El código va en un chunk aparte, así que la descarga normal no crece. Comparado con WebGL, la GPU queda igual o mejor y la CPU, un 30–60 % peor. Faltan la pintura de miniaturas y personajes, los efectos y las partículas. El juego sigue en WebGL. Medidas y decisión en `PERFORMANCE.md`.
- **Llegada de los héroes (22-12-2026, rama `feature/hero-arrival`):** al empezar una partida el escenario está vacío y los héroes caen de uno en uno desde una grieta. Nueve aterrizajes nuevos sobre el esqueleto común, uno por postura. Reconstrucción del cuerpo por shader, bruma simulada en casillas y sonido sintetizado en siete capas. Cómo funciona, en [`LLEGADA.md`](../LLEGADA.md); decisiones, en D-10; medidas, en `PERFORMANCE.md`; revisión independiente, en [`LLEGADA-REVISION.md`](LLEGADA-REVISION.md).

- **Ataques y animaciones (28-12-2026, rama `claude/hopeful-johnson-nhgpol`):** los 294 clips de los héroes salen ahora de un motor de movimiento propio (peso, arcos, contacto a plena velocidad, pies plantados). Cada arma tiene varios golpes que se turnan y un remate. 45 enemigos de dos piernas pelean con esa misma biblioteca, ajustada a su cuerpo, y apuntan al pecho del héroe con el largo de su propia arma: los grandes dan un paso atrás al armar el golpe y descargan la zancada entera, y cinco jefes tienen remate propio. Las mangas ya no se estiran, las capas no atraviesan el suelo y el arma arrojada desaparece de la mano. Cómo funciona, en [`ANIMACION.md`](../ANIMACION.md). Cuatro revisiones independientes: la última aprobó sin objeciones 39 de 63 golpes de héroe y 19 de 54 de criaturas, y lo dejó en «buen indie, no AAA». Después se corrigió lo que señalaba del movimiento. Pendiente del modelo, no del movimiento: manos sin huesos en los dedos, que no se cierran sobre el arma; telas rígidas; el jirón de la capa de Kael que parece un brazo; el bajo de la capa de Torvald soldado al talón; el carcaj de Sylra y la hombrera de Manveth.

M03B-21 sigue en PARTIAL por dos cosas: el E2E, bloqueado por el libro de carga del menú, y repetir el banco de rendimiento con estos cambios.

## M04-05 · Pipeline profesional de personajes (2026-12-18)

Auditoría ejecutable del entorno (`art_doctor.py`, `AUDITORIA-PIPELINE.md`), biblioteca de materiales PBR CC0 con manifiesto y sincronización (`art/library`, `library.py`), puerta D de Kael revisada (FAIL con 24 hallazgos) y corregida en 2.ª pasada, puerta E con UV a escala real y materiales de biblioteca, sonda de exportación glTF, y hoja antes/después contra el Kael legado. Informe: `INFORME-PIPELINE-2026-12-18.md`. Estado por puertas: `kael/ESTADO.md`.

## Pendiente prioritario

1. Retomar M03B-21 cuando el usuario autorice las verificaciones. La [entrega local](ENTREGA-M03B.md) distingue los resultados previos de los cambios posteriores.
2. Revisar la lectura de las tres mazmorras a distancia de juego y los posibles cruces del nuevo equipo con capas y hombreras.
3. Medir tiempos de fotograma y uso de memoria por preajuste, capturar el pergamino final y obtener una valoración artística independiente.
