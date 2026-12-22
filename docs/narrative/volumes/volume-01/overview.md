# Volumen I — «La Campaña de las Cenizas»

> Contiene todas las revelaciones.

**Premisa.** Un pueblo se calienta con una promesa ajena. Cuando deja de pagarla, la promesa sube a cobrar.

**Pregunta dramática.** ¿Quién se queda de guardia, y durante cuánto tiempo?

La estructura jugable es la que ya existe (14 misiones, 9 por partida, ramas de `MISIONES §4.2`). Este documento le pone historia; no cambia ninguna misión.

| Capítulo | En el motor | Título | Pregunta |
|---|---|---|---|
| **I** | Introducción (`crypt`) | **El toque de relevo** | ¿Quién llama? |
| **II** | Acto I (`i1`, `i2`, `i3`) | **Tres caminos** | ¿Quién más esperaba? |
| **III** | Interludio (`intA` / `intB`) | **Lo que hay debajo** | ¿Quién nos ha llamado a nosotros? |
| **IV** | Acto II (tres de seis) | **La mano se cierra** | ¿Qué es el Hueco? |
| **V** | Final (`finA` / `finB`) | **Debajo de todo** | ¿Quién se queda? |

## Incidente inicial

La noche en que cuatro forasteros llegan a Brasal con cuatro plomos idénticos, suenan las campanas. Las toca un muerto.

## Conflicto central

- **Fuera:** los cinco oficios de la vela se han vaciado y, uno tras otro, dejan de contener el Hueco y le buscan compañía.
- **Dentro:** Brasal tendría que admitir a quién mandó abajo y a quién dejó de mandar.
- **En el grupo:** cada héroe abandonó o perdió un puesto. El Hueco les ofrece exactamente lo que echan de menos: no tener que levantarse.

## Capítulo I — El toque de relevo

Conflicto local, resuelto en tres noches: quién tocó, por qué los nichos se abren desde dentro y qué va a hacer el pueblo. Termina con Varkhul caído o en pie, y con la primera pregunta grande: «No he sido el único». Guion completo en [chapter-01](chapter-01/screenplay.md).

## Capítulo II — Tres caminos

Las tres misiones se juegan siempre; el orden y los resultados deciden el resto.

| Misión | Situación | Giro | Si ganan los héroes | Si gana el Hueco | Qué arrastra del Capítulo I |
|---|---|---|---|---|---|
| **I-1 Forjas Anegadas** | Un martillo da siete golpes bajo el agua | Las cadenas de Brannoc están cerradas desde dentro | Agua limpia; se puede bajar a las minas | La fundición se enciende sola | `siete_ally`: la Cuadrilla abre el camino. `siete_grudge`: cobra. `crypt_sealed`: el calor que no sale por la cripta sale aquí; el agua hierve en el primer tramo |
| **I-2 Santuario Hueco** | Una mujer canta sin palabras | La segunda voz del coro es la primera, repetida | Los penitentes despiertan; uno copió libros bajo el lago | Salen en procesión hacia Brasal | `watch_owed`: Seradyn canta la fórmula con la voz de quien la dijo. `streets_lost`: hay vecinos entre los penitentes |
| **I-3 Bosque de Ceniza Fría** | El carro lleva pan al pueblo que hacía el pan | En Vallegrís las mesas las pone Morvane | La torre del vigía vuelve a arder | Un puente de raíces cruza el barranco | `migas_alive`: la perra conoce el camino. `noa_missing`: su candil está en el borde del pozo |

**Desarrollo:** los secretos personales de los héroes salen aquí, dos por misión como máximo, según quién esté en la mesa.
**Revelación:** el Hueco solo dice lo que alguien dijo antes. La descubre quien oye su propia frase en boca de Seradyn.

## Capítulo III — Lo que hay debajo

- **INT-A, la Bóveda** (héroes por delante): el mausoleo guarda las prendas que cada sorteado dejó en la puerta. Falta una, la de Noa. Ilvar disputa el Ascua y confiesa: él mandó los plomos.
- **INT-B, la Brecha** (Hueco por delante): la calle mayor se parte. Ilvar sube a buscar a los cuatro. Dice lo mismo que en la Bóveda, y aquí suena a amenaza.
- **Decisión:** a quién abre la puerta la Casa del Fuero. Depende de `fuero_fallen`, `fuero_paid`, `bell_cracked` y `streets_lost`.
- **Revelación:** eran cuatro porque uno no basta. Oda confirma quién le pagó.

## Capítulo IV — La mano se cierra

| Ruta | Tras victoria | Tras derrota |
|---|---|---|
| Montes | **II-1a Minas del Lingote:** Tavia cuenta que el primer lingote fue una corona | **II-1b Fundición Desatada:** la escoria busca forma y encuentra la de un asiento |
| Marjal | **II-2a Scriptorium:** el nombre verdadero del Hueco es el de quien prometió volver y no volvió | **II-2b Procesión:** los que bajan no van obligados. Tadeo sí |
| Bosque | **II-3a Torre del Vigía:** Ennis lleva treinta inviernos con un farol porque nadie le dijo que podía irse | **II-3b Puente de Raíces:** Morvane tiende la mesa más larga del mundo |

**Escalada:** Brasal se enfría por barrios. El precio del carbón decide amistades.
**Revelación mayor:** el Hueco es el sitio del relevo.
**Momento más bajo:** uno de los cuatro (el que más veces haya hecho la última guardia; si no hay registro, lo elige la mesa) se sienta en sueños. Se levanta porque otro lo llama por su nombre.

## Capítulo V — Debajo de todo

- **FIN-A, El Último Fuego:** se llega al Ascua con el fuego vivo.
- **FIN-B, El Trono Vacío:** Brasal arde frío y en la plaza hay una silla.

**Clímax:** vencida la Boca, el sitio sigue ahí. Hay que decidir qué se hace con él.

### Resoluciones

| Id | Resolución | Exige | Coste | Página actual a la que lleva |
|---|---|---|---|---|
| `end_turns` | **Turnos.** El pueblo entero vela, una noche cada uno, y se levanta por la mañana | FIN-A ganada; que Brasal sepa la verdad (`town_knows`, del Capítulo I o del III); ninguna `oath_broken` sin reparar | Nadie es héroe. El calor baja a la mitad | `ending_heroes`, con una variante propia: la página actual dice que Brasal no lo sabrá nunca, y aquí lo sabe |
| `end_one` | **Uno.** Se queda un héroe, Candela o Bastián | FIN-A ganada | Dentro de siete inviernos, otra vez | `ending_heroes` |
| `end_out` | **Apagarlo.** Se da la guardia por terminada y se dice el nombre | FIN-A ganada y el nombre (II-2a) | El valle se queda sin calor: éxodo | `ending_heroes`, variante fría |
| `end_empty_throne` | **Nadie.** Se vence a la Boca, pero la silla queda | FIN-B ganada | Brasal se abandona | `ending_heroes`, variante fría |
| `end_seated` | **Alguien se ha sentado** | FIN-A o FIN-B perdida | Quién es depende del estado: Ilvar, Bastián, Noa o la figura con la voz de un héroe | `ending_hollow` |

Un solo jugador no puede sentar a su héroe por su cuenta ni sentar al de otro: [reglas multijugador](chapter-01/decisions/multiplayer.md).

## Arcos secundarios

| Arco | I | II | III | IV | V |
|---|---|---|---|---|---|
| **Los Arce** | La ficha | Noa actúa, sabe o falta | La puerta del Fuero | Bastián se ofrece para bajar | Padre o hija, o ninguno |
| **La lista** (Candela) | Cuarenta y tres nombres | Uno por misión, leído al relevar | Las prendas | El nombre cero | Se lee entera |
| **La campana** (Lope, Anselmo) | Quién toca | — | Aviso de la Brecha | Mirna y Lope | Toca a turno, no a relevo |
| **El Siete** | Rescate | Minas | Apuntalar la Brecha | Tavia | Abren el paso del final |
| **Oda** | Niega | Vende | Confiesa | Se queda quieta | Reparte plomos nuevos |
| **El barquero** | — | «¿Cuántos de vuelta?» | — | Oye su nombre: Aurelio Paz, el doce | Cruza al otro lado |

## Consecuencias para el Volumen II

- Los puestos de los héroes también estaban calientes: la torre de Halden, el puente de Corvera, el vado de Almarga, la cueva de Velmorra. **El de Brasal no es el único fuego.** Hay, al menos, otros cuatro, y en alguno el relevo llegó y fue peor.
- En la última página llega a la Posta Vieja una carta con un plomo. No tiene muescas.
- Pasan al Volumen II: la resolución, quién vela en Brasal, qué héroes faltan a su puesto de origen, `watch_owed` u `oath_broken`, y si alguien aprendió el nombre.

## Curva de tensión

`I` intriga y pena → `II` amplitud y desgaste → `III` traición aparente → `IV` revelación y pérdida → `V` una decisión tranquila después de mucho ruido. Tras cada misión hay fuego, comida y alguien que dice una tontería.
