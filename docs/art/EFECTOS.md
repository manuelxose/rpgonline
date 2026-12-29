# Dados, combate y sonido

## Tiradas

El jugador inicia la tirada al confirmar su ataque o curación. El motor comunica cada tipo y cara. Rapier simula la trayectoria sobre la bandeja y el visor aplica una simetría del cubo para presentar el resultado recibido. La simulación local no tira de nuevo ni consume el generador de la partida. El ataque y la defensa comparten la bandeja, con realce de la defensa siete fotogramas después del ataque. El contacto con el tapete dispara el golpe de sonido. Saltar la tirada y reducir el movimiento muestran la posición final directamente.

Los seis dados de la campaña comparten un cubo redondeado y seis grupos de material. Las vetas, el marco de latón y los símbolos se dibujan en texturas locales. La profundidad del grabado se simula con relieve. El terciopelo lleva un sol de ocho rayos y filigranas en las esquinas. La bandeja se adapta al tamaño disponible. Lanza hasta doce dados; con más, sin WebGL o si se pierde a mitad de tirada, dibuja en 2D las mismas caras. Un dado apoyado en un canto o encima de otro vuelve a rodar, y la tirada que no se asienta se simula otra vez antes de enseñarla. La Crónica escribe cada línea cuando ya se ha visto lo que cuenta.

Los siete dados de referencia, solo en el perfil experimental y en el laboratorio, son modelos de Blender: ver [docs/dados](../dados/README.md).

## Hechizos

Cada hechizo —de héroe, de mazo de clase, de arma mágica, de jefe y de criatura— tiene su gesto, su carga, su vuelo, su golpe y su voz. Son 112 páginas en `apps/web/src/app/render/spells/`:

| Archivo | Qué hay |
|---|---|
| `shaders.ts` | Los cuatro materiales: grano (chispa, llama, humo, gota…), cinta (rayo, hilo, látigo), marca en el suelo y cuerpo (fuego, hielo, agua, cristal, vacío…) |
| `kit.ts` | Lo que un hechizo puede sembrar, con su duración, y las piezas compartidas |
| `phrases.ts` | Gestos que se repiten: cometa, estela, explosión, escarcha, ola, haz… |
| `beasts.ts` | Cuervos, dragón y serpientes, y las herramientas para modelarlos |
| `things.ts` | Objetos que un hechizo usa: aguja, ancla, farol, raíces, fauces, campanas colgadas, ondas, cascotes curvos de cerámica y de bronce, lascas de obsidiana y brazos de ceniza |
| `heroes.ts`, `foes.ts` | Una página por hechizo, con `charge`, `fly`, `land` y, si alcanza a varios, `touch`; `warn` agita el suelo que se romperá un turno después |
| `weave.ts` | Lee los cuatro materiales y los cuenta como nodos para WebGPU; no hay una segunda copia que mantener |
| `book.ts` | El libro entero y la voz de cada uno: escuela, tono y peso |

**Un solo momento.** La carga empieza con el gesto y dura hasta que la mano suelta. El vuelo sale en ese instante y el golpe cae cuando se posan los dados; entonces suena, tiembla la mesa y reacciona el blanco. Vale igual para los de área y las curaciones. Si los dados son de un héroe tuyo, no se ve nada del hechizo hasta que los lanzas (`throwFor`, al empezar `playCast`). Lo que un enemigo marca en el suelo rompe al resolverse el aviso. Tres pruebas de `presenter.spec.ts` lo miden (60 ms de margen).

**Dónde cae.** `Stage` da la mano real de la figura, el blanco, su pecho y el radio. Si el hechizo no nace de la mano, `source` nombra el hueso (boca, pecho, cola). También puede pedir los puntos del cuerpo (`part`, `limb`), dónde está ahora el blanco si algo lo mueve (`body`), su silueta (`shape`), quién está cerca de los suyos (`near`) y de los otros (`foes`), qué se ha gastado (`spent`), qué trampas ha descubierto (`found`) y si el tiro ha fallado (`miss`): entonces cae en el suelo de al lado y nada debe cerrarse sobre él. Lo que un hechizo señala en el tablero sale siempre de la regla, nunca del azar. Ninguna página puede mover esos puntos, y una prueba lo comprueba. Si falla, el golpe pasa a un lado y no toca el cuerpo. Un hechizo que deja una zona nace en el centro de esa zona: la cámara imposible, en el ancla; el círculo de la memoria, alrededor de quien comparte el vínculo.

**Cuerpos.** `k.figure` viste la silueta real de una figura con cualquier material: piel de tormenta, brasa bajo la piel o alguien que se deshace. Un hechizo que lleva a quien lo lanza de un sitio a otro se marca con `passage`; entonces la mesa quita la bruma común y la figura se deshace en un extremo y se rehace en el otro. Las casillas de una zona y su ficha grabada aparecen cuando cae el hechizo, no antes.

**Oficio.** Nada de brillos genéricos: un hechizo tiene cuerpo y tapa lo que hay detrás, o deja ver a quien lo lleva puesto. Antes de dar uno por bueno:

- El blanco y quien lanza se siguen viendo. Una luz pegada a un vestido blanco lo quema: se coloca un paso hacia la cámara, y suave.
- El color aguanta. Si el centro sale blanco, sobra `gain` o el tono claro es demasiado claro. El oro es el primero que se quema.
- Está hecho de algo. Lo que se dibuja con líneas finas no convence; el sonido, por ejemplo, es una banda ancha (`sound`) y no un hilo.
- Se distingue de los vecinos por la forma, no solo por el tono.
- No deja nada: a los tres segundos no queda malla, luz ni temporizador.

**Uno nuevo.** Se añade su página en `heroes.ts` o `foes.ts` y su escuela en `SCHOOLS` (`book.ts`). `spells.spec.ts` falla si falta la página o la voz, si algo se queda vivo, si sale un número que no lo es o si se extiende por el suelo sin saber cuánto. Para verlo, con el servidor en marcha:

```powershell
node art/scripts/spell-sheets.mjs hojas eldric:fireball@sealwright foe:seradyn:void_lance
node art/scripts/spell-sheets.mjs hojas foe:varkhul:ash_eruption --since land --every 110
```

`--at x,y` mueve el encuadre cuando el hechizo cae lejos de quien lo lanza. Cada hoja son los fotogramas de la partida real con un reloj propio, así que no depende de la velocidad del equipo. `foe:` hace que el monstruo juegue su carta (`!hit` o `!miss` al final piden que acierte o que falle), `@` elige la clase y `%` el arma.

**Para todo el mundo el mismo hechizo.** Las páginas no saben con qué ajustes se juega; lo resuelve `kit.ts`:

| Ajuste | Qué cambia |
|---|---|
| Movimiento reducido | Cada pieza aparece ya formada, se queda en su sitio y se va despacio. En lugar de volar, un hilo une la mano con el blanco. Lo que dura un destello se alarga y reparte su luz, sin fogonazos, y los rayos nunca pasan de tres a la vez |
| Calidad baja o sin partículas | Sin polvo ni chispas ni luces, y el 40 % de la llama, el humo y las gotas. Cuerpos, cintas y marcas se quedan enteros |
| Intensidad de efectos | Menos granos y menos brillo, de forma gradual. Solo en cero no se dibuja nada |
| WebGPU (solo en desarrollo) | Los mismos materiales, como nodos. Todavía no se compilan al abrir la mesa, así que el primer hechizo da un tirón |

`--set reducedMotion=true,vfx=0.3,quality=low` y `--renderer webgpu-gl` sacan las hojas con esos ajustes. Tras tocar `shaders.ts`, `node art/scripts/weave-check.mjs hojas webgpu` dibuja cada material y cada estilo con los dos motores y falla si se separan (acepta también `webgpu-gl`).

Tres luces se reutilizan entre todos los efectos y los materiales se compilan al abrir la mesa, para que el primer hechizo no dé un tirón.

## Sonido

Web Audio sintetiza la música, el ambiente y los efectos en canales independientes. Cada escuela de magia tiene dos sonidos, uno que crece mientras se carga y otro cuando cae, afinados con el tono y el peso de cada hechizo (`cast` en `core/audio.ts`). Los pasos se sitúan en estéreo según la posición proyectada en la cámara. El agua, las runas, los escombros, las escaleras y las plataformas añaden capas diferentes al contacto del pie. La armadura produce un tintineo y la ropa ligera un roce. La Cripta usa viento y crepitar, las Forjas añaden resonancias metálicas y vapor y el Santuario tiene armónicos sostenidos. Al abandonar la partida se detienen los bucles ambientales.

## Comprobaciones y límites

Los archivos de Vitest `effects.spec.ts`, `dice-physics.spec.ts`, `dice-orient.spec.ts` y `presenter.spec.ts` cubren todas las habilidades, la retirada de mallas y estelas, las opciones de cámara y las orientaciones físicas. En Chrome, `e2e/effects.spec.ts` compara la cara superior y el material resaltado con los 30 resultados solicitados y comprueba la revisión de la partida.

La [captura de Maelis](after/escudo.png) usa la escena inicial de la partida real con efectos de prueba lanzados desde el visor de desarrollo. Se utilizó para corregir una cúpula que ocultaba el rostro. En otra comprobación a 1366 × 768 se midió una amplitud máxima positiva de 0,03135 en el canal de efectos al sintetizar dos pasos. Es una prueba de señal. Quedan pendientes la escucha con distintos altavoces y la revisión individual de cada animación completa. El posicionamiento es estéreo y el material no utiliza muestras grabadas.
