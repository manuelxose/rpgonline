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
- **Alcance.** `reach` dice qué llega al blanco: el arma, la mano o una parte del cuerpo. El punto exacto se mide en la postura de cada figura y con el largo de su propia arma. Si se queda corta (una diagonal, unas dagas o un héroe bajo), la figura avanza lo que falta con la zancada y lo devuelve al recogerse. Si se pasa, da un paso más corto. Un golpe nuevo tiene que entrar en `SWUNG`, `BODY` o `CLAWS` (`hero_moves.py`): sin `reach`, la figura golpea donde caiga. Hay una prueba que lo vigila.

## Cómo se lanza un hechizo

Los hechizos usan el mismo motor que los golpes y las mismas reglas: peso, arcos, pies plantados y una postura `tag='hit'`, que aquí es el instante en que la mano suelta. Son 45 clips, y nadie repite gesto entre sus propios hechizos.

- **Carta → gesto.** `CASTS` (`archetypes.ts`) da el clip de cada carta, `OWN` el de quien la hace a su manera, `TURNS` los que se alternan y `WIELDED` el de las armas mágicas.
- **Con un arma ajena.** Un gesto hecho para el bastón no vale con una espada en la mano: `ANYWAY` da a cada uno otro que cualquier mano pueda hacer. Hay una prueba que vigila que ningún hechizo acabe en el simple señalar.
- **La mano manda.** La carga crece en la mano o en la punta del arma de esa figura (`stage.hand()`), y el proyectil sale de ahí. Si el gesto cambia de mano, el efecto lo sigue.
- **Enemigos.** Los que lanzan toman el gesto de `foe-moves.ts`; a los que no tienen brazos les sirve su propio ataque, y el hechizo nace de la boca, la garra o el aguijón.

Qué se ve y qué se oye en cada uno está en [Dados, combate y sonido](art/EFECTOS.md#hechizos).

## Enemigos

Los de dos piernas conservan su reposo, su marcha, su rugido y su muerte. Los ataques, las paradas y los golpes recibidos salen de la biblioteca de los héroes, según lo que llevan en las manos (`FOES` en `foe-moves.ts`). El clip se ajusta a sus proporciones y a lo encorvados que están. La mandíbula, las alas, la cola y la capa siguen su propio clip.

**Puntería.** Un golpe de héroe copiado tal cual en un enemigo de dos metros pasa por encima de la cabeza del blanco, y con un mazo largo pega el mango. `meet()` lo corrige en el instante del golpe, y solo lo justo:

- *Altura* (`CHEST`, 0,84): gira los brazos hacia abajo, inclina la espalda y baja un poco las caderas. Los que llevan falda hasta el suelo solo se inclinan.
- *Distancia*: primero da un paso atrás mientras arma el golpe (`retreat()`) y suelta la zancada entera desde más lejos; después dobla los brazos y al final endereza la espalda. Los pies se mueven de uno en uno: el que ya daba un paso en el clip cede terreno en ese mismo paso, y el otro lo hace justo antes. Si las piernas se abren más que en el clip original, `refit()` baja las caderas hasta que la suela llega al suelo.
- *Centro* (`ASIDE`, 8 cm): si la punta fuera a pasar por un lado del blanco, gira los brazos hacia él.
- *Dónde muerde* (`EDGE`): los mandobles y el fuego de Vhar entran hasta el último tramo de la hoja, no solo con la punta.

El tope de cada corrección está en `MOST`. La primera vez que un enemigo da un golpe cuesta entre 3 y 25 ms; después queda guardado.

**Remates propios.** `FINISH` da a cada grande el suyo: a Varkhul `doom` (alza la espada como una sentencia y entra a fondo de estocada), a Ilvar `eclipse` (el giro), al bruto de la cripta `uproot` (arranca el mazo del suelo de abajo arriba), a Vhar `whirl` y a Brannoc y al guardián del contrapeso `quake` (el molino). El caballero de cobre remata con `split`, que no necesita escudo. `PARRY` recoge a los que no paran como dice su arma.

Un enemigo nuevo se añade a `FOES` con sus manos (`guard`, `axe`, `spear`, `staff`, `claws`, `hatchet` o `aim`). `foe-moves.spec.ts` comprueba en siete de ellos que el arma llega, a la altura de un héroe, sin que el puño se meta en el cuerpo golpeado y sin que el pie de apoyo patine.

## Mangas pegadas a la ropa

Si al levantar el brazo la tela se estira entre la manga y el abrigo, la malla está soldada bajo la axila. `python art/scripts/limb_seams.py <héroe>` la separa y devuelve los dedos sueltos a la mano. El corte deja a la vista dos zonas que nunca tuvieron malla, el costado y el envés de la manga: las cierra con tela propia del color que las rodea, salvo en los brazos desnudos (`BARE`). También devuelve a la capa el bajo que estaba soldado a los talones (`HEELS`, hoy solo Kael). Con `--check` solo cuenta los triángulos estirados.

## Añadir un clip o un arma

Un arma nueva necesita su postura en `S` (`hero_moves.py`) y en `HELD`, su pieza en `class_gear.py` (o en `item_gear.py`, si es del mercado) y su golpe en `BASIC`. Reposo, marchas, giro, golpes recibidos, estados y llegada salen solos de la postura: `idle_`, `walk_`, `run_`, `climb_`, `descend_`, `turn_`, `hit_`, `stagger_`, `knockback_`, `dodge_`, `block_`, `stunned_`, `held_`, `sick_` y `arrive_`.

## Movimiento reducido e intensidad

Ajustes → «Intensidad de efectos» regula estelas, chispas y polvo. Con «Movimiento reducido» no hay estelas, pausa de impacto ni temblor de cámara.
