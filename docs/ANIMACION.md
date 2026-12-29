# Animación de los héroes

## Piezas

| Qué | Dónde |
|---|---|
| Registro de arquetipos: arma → postura, héroe → aspecto, carta → clip, proyectil, efecto y sonido | `apps/web/src/app/render/art/archetypes.ts` |
| Máquina de estados: qué clip suena, mezcla, cola e interrupciones | `render/art/hero-figure.ts` |
| Armas en la mano, cuerda del arco, frascos | `render/art/loadout.ts` |
| Ajuste de cada clip a los brazos y piernas de cada figura | `render/art/refit.ts` |
| Biblioteca de clips (generada) y sus tiempos | `characters/hero-clips.glb`, `render/art/clips.ts` |
| Golpes de los enemigos de dos piernas con la misma biblioteca | `render/art/foe-moves.ts` |
| Paso que da la figura para llegar al blanco | `render/art/stride.ts` |
| Capas que se arrastran por el suelo | `render/art/drape.ts` |
| Movimiento propio de capas, faldas y túnicas | `render/art/cloth.ts` |
| Mangas anchas, faroles y campana que cuelgan | `render/art/dangle.ts` |
| Dedos que se cierran sobre el arma | `render/art/fingers.ts`, `art/scripts/hero_hands.py` |
| Arco, cuerda y flecha de los arqueros enemigos | `render/art/foe-archery.ts` |
| Coreografía de los clips | `art/scripts/hero_moves.py`, sobre el motor `clip_motion.py` y el esqueleto de `clip_rig.py` |
| Exportador y fuentes de Blender | `art/scripts/hero_clips.py`, `hero_rig.py`, `class_gear.py`, `art/blender/heroes/*.blend` |
| Hechizos: carga, vuelo, golpe y voz | `render/spells/` |
| Paso de los eventos del motor a movimientos | `game/presenter.ts` |
| Laboratorio (solo en desarrollo) | <http://localhost:4200/dev/animation-lab> |

El motor de reglas decide y el presentador solo enseña. El golpe se resuelve antes de animar, y la reacción del blanco espera al instante de impacto del clip (`hits`). Un fallo provoca esquiva o nada, nunca daño.

Prioridad, de mayor a menor: gesto (ataque, reacción, caída, reanimación), en el suelo, en marcha, giro, estado, reposo.

## Añadir un héroe

1. **Reglas:** entrada en `UNIT_DEFS` y en `ROSTER` (`packages/game-core`), con sus cartas. Una capacidad nueva va en `engine.ts` con una prueba en `heroes.spec.ts`.
2. **Textos:** `capacity_<id>` y `capacityDesc_<id>` en `core/i18n.ts`, en español y en inglés; nombres en inglés en `content/en.ts`.
3. **Retrato:** `apps/web/public/art/hero-<id>.webp`.
4. **Figura:** vistas y malla en `docs/art/<id>/`, medidas en `FIG` de `hero_rig.py`, y después:

   ```powershell
   pnpm -s blender art/scripts/hero_rig.py -- <id>
   ```

   Sin malla propia, `stand: '<otro héroe>'` en `LOOKS` toma prestada una.
5. **Aspecto:** entrada en `LOOKS` (color, victoria, gestos de reposo, ritmo).
6. **Cartas nuevas:** entrada en `CASTS`. `by` da la variante de cada arma.
7. **Comprobar:** `archetypes.spec.ts` falla si falta algo. En el laboratorio, «Este héroe» juega todas sus cartas con el motor real. Si una carta pide algo previo (`needs`: un sello, un ancla, un vínculo…), se pone sobre la mesa en `lay()` de `lab.ts`. Las pasivas y las reacciones se enseñan sin que el motor las dispare. `node art/scripts/hero-lab.mjs` las juega todas (unos 6 minutos) y `npx tsx tools/animation-matrix.ts` rehace la [matriz](art/MATRIZ-ANIMACION.md).

## Cómo está hecho un golpe

Cada acción de `hero_moves.py` es una lista de posturas con su segundo exacto. Lo que hay entre ellas lo pone `clip_motion.py`:

- **Peso.** La cadera sale primero, después el pecho, la mirada, los brazos y el arma, y vuelven en ese mismo orden. La cadera baja antes de que una pierna quede corta.
- **Arcos.** Las manos giran alrededor del hombro y el arma tiene su propia rotación. El filo se orienta solo hacia donde corta.
- **Contacto.** La postura marcada `tag='hit'` se cruza a plena velocidad, y ese instante es el que espera el tablero. `jolt` es el rebote en brazos y pecho.
- **Pies.** `fr=(x, z, giro)` planta un pie. El que carga no resbala; el que avanza despega de punta y llega de talón.
- **Pie de atrás.** Cuando la cadera va hacia el blanco, su talón se levanta solo y el pie gira sobre la punta.
- **Asta larga.** En las armas de `BUTT` (hacha, martillo, bastón, cayado, lanza y jabalina), lo que sobresale por detrás de la mano se aparta del cuerpo. Es una corrección de pocos centímetros. En un barrido conviene que el arma vaya retrasada respecto a las manos: así el pomo pasa por delante del pecho.
- **Muñecas y codos.** Se eligen para el clip entero, sin saltos de un fotograma al siguiente.

Las letras mayúsculas (`R`, `L`, `W`…) son direcciones del suelo y las minúsculas, del pecho. Los golpes de filo vuelven a la guardia por encima; con `back=False` la vuelta se escribe a mano, y conviene si el arma acaba baja junto al escudo.

```powershell
python art/scripts/hero_moves.py slash 'mace*'   # solo números: alcance, velocidad, choques, resbalones y tirones
python art/scripts/hero_clips.py                 # exporta el GLB y clips.ts (un minuto, sin Blender)
pnpm blender art/scripts/hero_clips.py           # lo mismo, y rehace hero_clips.blend
```

El primero avisa si el arma atraviesa cuerpo, escudo o suelo, si una mano no llega o si una articulación gira demasiado deprisa. Un clip no está terminado mientras avise de algo que se vea.

## Qué golpe sale

- **Turnos.** Un golpe corriente no se repite dos veces seguidas: tajo, revés y estocada con espada; hendido y hachazo con hacha. La lista está en `TURNS` (`archetypes.ts`).
- **Con todo.** Si el ataque lleva ascuas, sale el remate de esa arma: `sunder`, `execute`, `smite`, `judge`, `shadow_stab`, `split`, `impale` o `shoot_far`.
- **El impacto no es el final.** La clave con `tag='hit'` pasa a toda velocidad solo si la siguiente sigue entrando. En una estocada, márcala unos centímetros antes de la extensión y pon la extensión a los 0,04–0,06 s: así el arma toca en su momento más rápido y luego entra. Un agarre a dos manos hay que repetirlo (`g=1`) en la última clave antes de soltarlo; si no, la mano se va soltando desde la primera.
- **Alcance.** `reach` dice qué llega al blanco: el arma, la mano o una parte del cuerpo. El punto exacto se mide en la postura de cada figura y con el largo de su propia arma. Si se queda corta (una diagonal, unas dagas o un héroe bajo), la figura avanza lo que falta con la zancada y lo devuelve al recogerse. Si se pasa, da un paso más corto. Un golpe nuevo tiene que entrar en `SWUNG`, `BODY` o `CLAWS` (`hero_moves.py`): sin `reach`, la figura golpea donde caiga. Hay una prueba que lo vigila.

## Cómo se lanza un hechizo

Los hechizos usan el mismo motor que los golpes y las mismas reglas: peso, arcos, pies plantados y una postura `tag='hit'`, que aquí es el instante en que la mano suelta. Son 45 clips, y nadie repite gesto entre sus propios hechizos.

- **Carta → gesto.** `CASTS` (`archetypes.ts`) da el clip de cada carta, `OWN` el de quien la hace a su manera, `TURNS` los que se alternan y `WIELDED` el de las armas mágicas.
- **Con un arma ajena.** Un gesto hecho para el bastón no vale con una espada en la mano: `ANYWAY` da a cada uno otro que cualquier mano pueda hacer. Hay una prueba que vigila que ningún hechizo acabe en el simple señalar.
- **La mano manda.** La carga crece en la mano o en la punta del arma de esa figura (`stage.hand()`), y el proyectil sale de ahí. Si el gesto cambia de mano, el efecto lo sigue.
- **Enemigos.** Los que lanzan toman el gesto de `foe-moves.ts`; a los que no tienen brazos les sirve su propio ataque, y el hechizo nace de la boca, la garra o el aguijón.

Qué se ve y qué se oye en cada uno está en [Dados, combate y sonido](art/EFECTOS.md#hechizos).

## Enemigos

Los de dos piernas conservan su reposo, su marcha, su rugido y su muerte. Los ataques, las paradas y los golpes recibidos salen de la biblioteca de los héroes, según lo que llevan en las manos (`FOES` en `foe-moves.ts`). Los grandes y los que lanzan hechizos tienen además los suyos en `OWN`: dos golpes corrientes, un remate y, algunos, su hechizo. Entre los que lanzan hechizos nadie presta un golpe ni un remate a otro, salvo los dos enviados de Seradyn, que mezclan los de ella con los de sus siervos. Hay pruebas de las dos cosas. Tampoco pueden parecerse: otra prueba compara la silueta de todos los golpes y remates de vara al cargar y al dar (manos, vara, tronco, cadera y pies) y falla si dos son casi iguales, sean de la misma figura o de dos distintas. Al escribir uno nuevo, decide primero en qué postura acaba y qué hace la mano que no lleva la vara. El clip se ajusta a sus proporciones y a lo encorvados que están. Cada uno golpea con lo que es: la cultista echa a la gente del círculo con la vara cruzada y prende la hoguera agachada, con el brazo ante la cara; la última vela apaga a quien tiene delante con la mano en alto y la vara cayendo en diagonal, como un apagavelas; el peregrino reza de rodillas, tumba el cayado y engancha hacia arriba al levantarse; la madre de los faroles da una vuelta entera, como un tiovivo; la sacerdotisa vierte la copa en la cara o se tira a fondo con ella en alto, la pone bajo la herida y bebe; Odrana lee el nombre y da la sentencia con el propio libro; Seradyn empuja la vara a la altura de los ojos, como un taco; la vigía mete el farol en la cara de quien llega y aparta los ojos; la oráculo rema; el cartógrafo ciego vuelve el oído, no los ojos, y palpa el suelo antes de segar los tobillos; la vidente clava a su espalda mirando el ascua; la alquimista moja la varilla y aparta la cara al sacudirla; Veyr sujeta con una mano y marca con la otra; Seradyn agarra del cuello con la mano libre. Los remates siguen la misma regla: la cultista gira y suelta el golpe como quien lanza un martillo, echada hacia atrás; la última vela se inclina con las manos a la espalda y prende al otro con las velas de su cabeza; la vidente golpea el cuenco con la varilla, como un pedernal; la madre de los faroles abraza y mece; la alquimista lanza el frasco a ras de suelo y se cubre de espaldas; la sacerdotisa degüella sobre la copa y la alza; Ulvane clava la vara y se arrodilla; Veyr agarra con los dos puños y da con la frente; el oráculo hunde una cabeza y la mantiene abajo; la guardia de ceniza levanta al enemigo con la vara cruzada, como para echarlo de la muralla; el peregrino engancha un tobillo y se deja caer hacia atrás; Seradyn abre los brazos al techo y lo baja con los dos. En un golpe con dos pasos, el pie que sostiene vuelve antes que el otro; si no, patina. La mandíbula, las alas, la cola y la capa siguen su propio clip.

**Puntería.** Un golpe de héroe copiado tal cual en un enemigo de dos metros pasa por encima de la cabeza del blanco, y con un mazo largo pega el mango. `meet()` lo corrige en el instante del golpe, y solo lo justo:

- *Altura* (`CHEST`, 0,84): gira los brazos hacia abajo, inclina la espalda y baja un poco las caderas. Los que llevan falda hasta el suelo solo se inclinan.
- *Distancia*: primero da un paso atrás mientras arma el golpe (`retreat()`) y suelta la zancada entera desde más lejos; después dobla los brazos y al final endereza la espalda. Todo el terreno se cede antes de que el pie de la zancada deje el suelo, y unos centímetros de más: desde ahí el cuerpo solo avanza. Los pies se mueven de uno en uno. Si las piernas se abren más que en el clip original, `refit()` baja las caderas hasta que la suela llega al suelo.
- *Centro* (`ASIDE`, 8 cm): si la punta fuera a pasar por un lado del blanco, gira los brazos hacia él.
- *Dónde muerde* (`EDGE`): los mandobles y el fuego de Vhar entran hasta el último tramo de la hoja, no solo con la punta.

El tope de cada corrección está en `MOST`. La primera vez que un enemigo da un golpe cuesta entre 3 y 25 ms; después queda guardado.

**Remates propios.** Son la segunda parte de cada entrada de `OWN`: a Varkhul `doom` (alza la espada como una sentencia y entra a fondo de estocada), a Ilvar `eclipse` (el giro), al bruto de la cripta `uproot` (arranca el mazo del suelo de abajo arriba), a Vhar `whirl` y a Brannoc y al guardián del contrapeso `quake` (el molino). El caballero de cobre remata con `split`, que no necesita escudo. `PARRY` recoge a los que no paran como dice su arma.

Un enemigo nuevo se añade a `FOES` con sus manos (`guard`, `axe`, `spear`, `staff`, `claws`, `hatchet`, `aim`, `scythe` o `bow`). `foe-moves.spec.ts` comprueba en una muestra de ellos que el arma llega, a la altura de un héroe, sin que el puño se meta en el cuerpo golpeado y sin que el pie de apoyo patine.

## Telas

La capa y la falda de una figura cuelgan de uno o dos huesos, y así se mueven como una tabla. `cloth.ts` pone encima una red de hasta 56 puntos que se simula en cada fotograma:

- Cada punto tira hacia donde lo pone la piel, con menos fuerza cuanto más abajo cuelga. Por eso el bajo se retrasa al correr y se abre al girar.
- Además pesa (`WEIGHT`): por debajo de la costura quiere seguir colgando como cuando la figura está derecha. La capa de quien se agacha cae hasta el suelo en vez de quedarse tiesa detrás. La falda pesa menos, porque debajo hay rodillas; una túnica cerrada, más.
- La capa se queda por fuera de la falda, y lo que atravesaría el suelo se tiende sobre él.
- Lo que una rodilla empuja arrastra a todo lo que cuelga debajo: el paño cae desde la rodilla.
- La tela que cae por delante de una pierna conserva su largo (`clothLap`): cada vértice va al sitio del muslo, de la rodilla o de la caída que le toca según lo larga que es. Por eso el bajo sube cuando se levanta el muslo y la textura no se estira. Si la rodilla está en el suelo, lo que sobra queda tendido delante.
- También conserva su ancho, para no abrirse ni emborronarse, y lo que cuelga delante de la otra pierna se queda con esa. Una capa abierta que llega hasta el muslo (`CLOAKED`, el cartógrafo) cuelga al lado: la pierna solo la aparta hacia fuera, nunca la levanta. Entre lo que sube con el muslo y lo que sigue colgando hay un paso ancho; si se estrecha, la textura de ese trozo se estira y la rodilla se ve lisa de lado.
- De una rodilla doblada salen pliegues hacia abajo (`FOLD`, `FOLDS`), en la malla y en la luz. Son de anchos distintos y cambian con la altura; con dos o tres iguales, de lado quedaba un paño liso entre uno y otro. La capa abierta no los lleva: solo se aparta y conserva los suyos. Una malla demasiado basta no se pliega, solo cambia la luz (`grain`). La luz se calcula con la forma del pliegue y no comparando un píxel con el siguiente, que de canto dejaba una hilera de puntos como una cremallera. Donde hay pliegues la tela es más mate, para que una falda oscura no brille sobre la rodilla.
- Los pliegues que ya tenía el modelo se conservan al empujar la tela: `clothDeep.z` guarda cuánto sobresale cada vértice, y la normal gira con la tela en vez de sustituirse. Una túnica y su forro comparten esa medida para no atravesarse. El forro se ve más oscuro.
- Con el cuerpo quieto la tela roza y vuelve despacio: así el bajo resbala del zapato y no salta.
- La pierna se mueve bajo la túnica sin enrollarla: qué cuelga delante, al lado y detrás lo deciden las caderas, no el giro del muslo. La del peregrino está abierta por los dos costados y va con el giro de la pierna (`SLIT`).
- Si su dueño gira rápido sobre sí mismo, la túnica se abre (`flare`).
- Los jirones cosidos al muslo o a la cadera no son tela, pero tampoco bajan del suelo.
- En una túnica, lo que en reposo está detrás de la espinilla se queda detrás, gire como gire la pierna. Un roce solo detiene la tela; no la aparta de golpe.
- Una capa sin falda debajo tiene más columnas, para que la pierna no asome entre dos.
- Los puntos guardan la distancia entre sí, no entran en las piernas ni en el tronco y no bajan del suelo.
- Los vértices siguen la red en la GPU, también en las sombras.

**Las piernas de debajo.** Las figuras con túnica se modelaron de pie: sus botas son cañas anchas y vacías, y Veyr, el peregrino y Odrana no tenían nada entre la bota y la cadera. En una zancada la tela se abría y se veía un cubo. `shanks.ts` lo arregla una vez, al cargar: ajusta la caña a la espinilla y la ata solo a ella, pone unas piernas oscuras a quien no las tiene (`LEGLESS`), mete hacia dentro la enagua para que no asome y suelta de las espinillas la túnica de la cultista. También parte en dos las aristas largas por debajo de la cadera (`refine`), porque una túnica de pocos triángulos grandes no puede doblarse sobre la rodilla; en la práctica solo cambia a la cultista (de 16 000 a 31 500 triángulos, y sigue siendo la figura más ligera). Marca además qué vértices son pierna (`LIMB`), y esos nunca son tela. Al dibujar, la tela que en reposo quedaba por fuera de un muslo, una rodilla o una espinilla se queda por fuera (`OVER_LEGS` en `cloth.ts`); va en la tarjeta gráfica y solo para quien tiene piernas marcadas.

Donde hay varias capas, cada una sabe cuánta tela tiene encima (`clothDeep`) y al apartarse de la pierna conserva ese orden: así la de debajo no asoma a trozos sobre la rodilla. Dos piezas que casi se tocan cambian de orden de un vértice al siguiente, así que cuál va por fuera se decide para la pieza entera (`outside`, en `layers`): sin eso, las dos se creían debajo de la otra y el forro salía a jirones. Si en un sitio la otra pieza queda claramente por fuera, manda lo que hay en ese sitio: una túnica puede ir encima de la enagua por delante y debajo por detrás. Cada capa tapada se dibuja además un poco más al fondo. Ese empuje solo cambia de signo cuando la cara de la propia tela mira hacia otro lado; fiarse solo de hacia dónde la aparta la pierna sacaba la enagua roja del peregrino por delante de la falda. Y al cambiar de signo vale una quinta parte: con toda su fuerza, el forro del otro lado atravesaba el paño de delante en puntos negros.

**Los pies.** Diez figuras se modelaron sin pies, porque el vestido llegaba al suelo: la cultista, la sacerdotisa, el oráculo, Seradyn con su eco y su heraldo, la madre de los faroles, la última vela, la vidente y el monje. `boots` en `shanks.ts` se los pone al cargar: suela, caña y espinilla hasta la rodilla, atadas a sus huesos. El color del cuero y su ribete salen de la tabla `LEATHER`, una fila por figura; las del eco son de hielo. El pie que avanza levanta el dobladillo y sale por debajo (`clothOverFeet` en `cloth.ts`); sin eso la tela lo tapaba y la figura parecía deslizarse.

La red se mide sola en la postura de reposo: los pesos de `Cape` y `Hem` son la capa y los de `Skirt`, la falda. Una figura cuya túnica solo esté atada a las piernas se añade a `ROBES`; ahí se toma por tela lo que cuelga lejos de la pierna y del pie. Si además le tapa las piernas hasta el tobillo, va en `GOWNS` y es tela todo lo que cae de la cadera. `COATS` es para quien lleva capa y túnica en una sola superficie (Veyr), y `APRONS` para un mandil ancho (Brannoc). Conviene pintar la figura según el atributo `clothBy`: lo que no salga como tela irá pegado al hueso, y ahí nacen las púas y las tablas. Cuesta entre 0,2 y 0,4 ms por figura en el equipo de pruebas, sin tarjeta gráfica. Con «Movimiento reducido» no se balancea. `cloth.spec.ts` comprueba que descansa sin temblar, que se retrasa al correr y que no entra en una pierna ni en el suelo en los golpes más amplios. Abre el archivo que carga el juego y reproduce el golpe que dice cada prueba; hasta el 29-12-2026 el azar fijo de las pruebas daba el mismo nombre a todas las animaciones y siempre se veía la primera. La red puede entrar en una pierna hasta 7 cm (10 y 11 en un golpe de Silvia y otro de Varkhul) y hasta 14 en las figuras con piernas marcadas, donde el dibujo aparta luego lo que falte.

**Pasos con túnica.** Eldric, Maelis e Ismere llevan la ropa hasta el suelo (`GOWNS` en `hero-figure.ts`): al andar y correr dan un paso más corto y levantan menos el pie, para no abrir el bajo y enseñar el interior.

**Lo que cuelga del brazo.** `dangle.ts` da un péndulo a cada manga ancha (`SLEEVES`) y a lo que va en un gancho (`HUNG`: el farol de la guardia, la lámpara de la madre de los faroles y la campana de Ulvane). La manga cae del antebrazo cuando el brazo se extiende y resbala al codo cuando se alza. En los modelos esas piezas son una sola con el brazo o con la vara; por eso la lista se escribe a mano, y un brazal no debe entrar en ella.

## Manos

`python art/scripts/hero_hands.py <héroe>` cierra la mano sobre un asta de 3,7 cm, pone tres huesos por mano (`Fingers`, `Tips`, `Thumb`) y lleva el hueco del arma al eje del puño. Los clips abren la mano con `ol` y `or`. `fingers.ts` la abre además cuando no lleva nada. Los defectos sueltos de una figura, también de un enemigo, se arreglan en `hero_mends.py`.

## Mangas pegadas a la ropa

Si al levantar el brazo la tela se estira entre la manga y el abrigo, la malla está soldada bajo la axila. `python art/scripts/limb_seams.py <héroe>` la separa y devuelve los dedos sueltos a la mano. El corte deja a la vista dos zonas que nunca tuvieron malla, el costado y el envés de la manga: las cierra con tela propia del color que las rodea, salvo en los brazos desnudos (`BARE`). También devuelve a la capa el bajo que estaba soldado a los talones (`HEELS`, hoy solo Kael). Con `--check` solo cuenta los triángulos estirados.

## Añadir un clip o un arma

Un arma nueva necesita su postura en `S` (`hero_moves.py`) y en `HELD`, su pieza en `class_gear.py` (o en `item_gear.py`, si es del mercado) y su golpe en `BASIC`. Reposo, marchas, giro, golpes recibidos, estados y llegada salen solos de la postura: `idle_`, `walk_`, `run_`, `climb_`, `descend_`, `turn_`, `hit_`, `stagger_`, `knockback_`, `dodge_`, `block_`, `stunned_`, `held_`, `sick_` y `arrive_`.

## Movimiento reducido e intensidad

Ajustes → «Intensidad de efectos» regula estelas, chispas y polvo. Con «Movimiento reducido» no hay estelas, pausa de impacto ni temblor de cámara.
