# Progreso de arte — M03-B

Rama `feature/m03b-art-direction-overhaul`. Estado detallado por tarea en `art/progress.json`.

| Commit | Contenido |
|---|---|
| 1048962 | Losetas pintadas a mano, sillería por mazmorra, iluminación por ambiente (incluye el trabajo previo sin confirmar). |
| 4079c25 | Estudio de arte funcional y anatomía esculpida de héroes. |
| 3865b75 | Esqueletos y enemigos esculpidos, jefes repasados, fusión de mallas por articulación. |
| 969a3a0 | Arquitectura por mazmorra integrada con el recorte de muros. |

## Hecho

- **Losetas (M03B-04):** atlas 4×4 por familia (caliza, basalto, mármol, musgo) con 16 aparejos: losa única, mitades, cuartos, hiladas, molinete, adoquín, losa tallada, dañada… Cada casilla elige aparejo y giro por hash, así que no hay repeticiones visibles. Manchas temáticas: sangre y ceniza en la cripta, quemaduras en las forjas.
- **Muros (M03B-05):** sillería tileable 256×320 con zócalo, suciedad y regueros. Una familia por mazmorra.
- **Arquitectura (M03B-05/06/10/11):** arcada gótica con contrafuertes en la cripta, forja con tuberías, cadenas y engranaje animado en las forjas, rosetón con vidrieras en el santuario. Se ocultan con el recorte de muros según la orientación de la cámara.
- **Luz (M03B-12, parcial):** ambiente por mapa (vacío, cielo, suelo, luna, luz cálida) y reflejos PMREM para que los metales no salgan negros.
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

## Pendiente prioritario

1. Segunda pasada a Varkhul y al bruto; después M03B-12 iluminación.
2. Varkhul y bruto: segunda pasada de detalle.
3. M03B-12: luces de antorcha con sombras suaves en Ultra y bruma por sala.
4. M03B-13 a M03B-19: sin revisar en esta sesión. Mantienen el estado que dejó la sesión anterior.
