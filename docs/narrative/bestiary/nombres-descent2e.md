# Catálogo de enemigos de referencia — Descent, segunda edición

Investigación para ASHES · 23 de diciembre de 2026

**84 registros descritos:** 56 grupos de monstruos, 20 perfiles de lugarteniente, 2 sirvientes y 6 variantes de encuentros identificadas. Los 20 perfiles son 19 personajes distintos.

El catálogo principal contiene 78 registros, de los que 49 se añaden respecto a los 29 nombres de la auditoría anterior. Cada ficha de referencia tiene una descripción breve y, cuando procede, una interpretación de su papel táctico. No se reproducen cartas, diseños de figuras ni reglas.

## Usar estos nombres en una campaña

Los 84 nombres se pueden usar en las campañas tal como están escritos aquí (decisión del 24/12/2026, [REGLAMENTO §0](../../REGLAMENTO.md)). Solo el nombre: la historia, las frases, el modelo y las cifras los pone ASHES. Los mismos datos, para herramientas, en [nombres-descent2e.json](nombres-descent2e.json).

- **En los textos** (escenas, diálogos, diario) se escribe el nombre y ya está.
- **En el tablero** cada misión nombra a sus enemigos con `names` en su mapa, por tipo de figura: `names: { odrana: 'Kyndrithul', crypt_brute: 'Ettin' }`. Lo llevan todos los de ese tipo, también los refuerzos, y es igual en español y en inglés. Sin `names`, sale el nombre de la ficha. Un enemigo renombrado no enseña el título, la historia ni las líneas de jefe de su ficha, porque cuentan la del original. Un jefe renombrado tampoco habla. Lo que nombre al enemigo en los objetivos o la introducción del mapa se escribe a mano.
- **En un capítulo de un libro** los nombres van en `content/chapters.ts`, con la clave `libro/capítulo`, y mandan sobre los del mapa. Ahí se cambian también los objetivos y la introducción que nombren al enemigo, sin tocar la mazmorra que comparten otros libros. [Reparto actual](propuesta-nombres-por-mision.md).
- **Figuras.** Los 34 de esta tabla ya tienen figura; los otros 50 no tienen todavía ni figura ni ficha asignada.
- **Aparte**, la misión de la Torre Celestial (`broken_tower`) trae figuras propias, ya con su nombre, de Sir Alric Farrow, Belthir y las arañas de las cavernas.

| Nombre | Figura (`id`) | Cómo se llama hoy en el juego | Referencia |
|---|---|---|---|
| **Barghest** | `barghest` | Barghest | REF-03 |
| **Cave Spider** | `veil_spider` | Tejedora Ciega | REF-22 |
| **Elemental** | `living_slag` | Escoria Viva | REF-28 |
| **Ettin** | `crypt_brute` | Bruto de la Cripta | REF-18 |
| **Flesh Moulder** | `ashen_cultist` | Cultista Ceniciento | REF-25 |
| **Goblin Archer** | `goblin_archer` | Arquero Goblin | REF-02 |
| **Merriod** | `mire_mother` | Légamo Viejo | REF-16 |
| **Shadow Dragon** | `umbral_wyrm` | Sierpe de Penumbra | REF-20 |
| **Zombie** | `drowned` | Ahogado | REF-21 |
| **Changeling** | `borrowed_face` | Rostro Prestado | REF-26 |
| **Ironbound** | `bell_golem` | Gólem de Campana | REF-27 |
| **Rat Swarm** | `rat_tide` | Marea de Ratas | REF-19 |
| **Ynfernael Hulk** | `pit_behemoth` | Mole del Rescoldo | REF-29 |
| **Bone Horror** | `ossuary` | Osario Andante | REF-23 |
| **Broodwalker** | `brood_strider` | Zancuda de Puesta | REF-17 |
| **Reanimate** | `hollow_guard` | Guardia Hueco | REF-15 |
| **Sir Alric Farrow** | `varkhul` | Varkhul | REF-07 |
| **Belthir** | `ulvane` | Ulvane | REF-09 |
| **Lady Eliza Farrow** | `morvane` | Morvane | REF-06 |
| **Lord Merick Farrow** | `brannoc` | Brannoc | REF-10 |
| **Splig** | `splig` | Splig | REF-01 |
| **Baron Zachareth** | `ilvar` | Ilvar | REF-08 |
| **Gargan Mirklace** | `hollow_maw` | La Boca del Hueco | REF-11 |
| **Rylan Olliven** | `chain_jailer` | Carcelero de Cadenas | REF-13 |
| **Tristayne Olliven** | `edrec` | Edrec | REF-24 |
| **Verminous** | `sootling` | Tiznado | REF-12 |
| **Ardus Ix'Erebus** | `hathar` | Hathar | REF-14 |
| **Kyndrithul** | `odrana` | Odrana | REF-05 |
| **Zarihell** | `seradyn` | Seradyn | REF-04 |
| **Mauler** | `crypt_brute` | Bruto de la Cripta | la de Ettin (REF-18) |
| **Zak'n'Jak** | `crypt_brute` | Bruto de la Cripta | la de Ettin (REF-18) |
| **Grug'nik** | `crypt_brute` | Bruto de la Cripta | la de Ettin (REF-18) |
| **Urthko** | `barghest` | Barghest | la de Barghest (REF-03) |
| **Tharn** | `umbral_wyrm` | Sierpe de Penumbra | la de Shadow Dragon (REF-20) |

## Cobertura por producto

| Producto | Monstruos | Lugartenientes nuevos | Sirvientes nuevos |
|---|---:|---:|---:|
| Juego base | 9 | 6 | 0 |
| Lair of the Wyrm | 2 | 1 | 0 |
| Labyrinth of Ruin | 4 | 4 | 0 |
| The Trollfens | 2 | 1 | 0 |
| Shadow of Nerekhall | 4 | 4 | 0 |
| Manor of Ravens | 2 | 1 | 1 |
| Mists of Bilehall | 3 | 3 | 0 |
| The Chains that Rust | 3 | 0 | 1 |
| Oath of the Outcast | 3 | 0 | 0 |
| Crown of Destiny | 3 | 0 | 0 |
| Crusade of the Forgotten | 3 | 0 | 0 |
| Guardians of Deephall | 3 | 0 | 0 |
| Visions of Dawn | 3 | 0 | 0 |
| Bonds of the Wild | 3 | 0 | 0 |
| Treaty of Champions | 3 | 0 | 0 |
| Stewards of the Secret | 3 | 0 | 0 |
| Shards of Everdark | 3 | 0 | 0 |
| **Total** | **56** | **20** | **2** |

## 1. Grupos de monstruos

Cada grupo reúne su versión común y élite, en los actos I y II. Los roles son orientativos, no transcripciones de habilidades.

### Juego base

- **Barghest** — Sabueso monstruoso asociado a la noche y a la intimidación. *Rol orientativo: acechador.* (Auditoría: REF-03)
- **Cave Spider** — Araña de cavernas que caza en grupo y atrapa a sus víctimas. *Rol orientativo: control de movimiento.* (Auditoría: REF-22)
- **Elemental** — Manifestación de las fuerzas de la naturaleza. *Rol orientativo: control de área.* (Auditoría: REF-28)
- **Ettin** — Gigante bicéfalo de enorme fuerza física. *Rol orientativo: bruto de choque.* (Auditoría: REF-18)
- **Flesh Moulder** — Practicante de magia prohibida relacionada con la transformación del cuerpo. *Rol orientativo: apoyo.* (Auditoría: REF-25)
- **Goblin Archer** — Arquero goblin pequeño, oportunista y escurridizo. *Rol orientativo: hostigador a distancia.* (Auditoría: REF-02)
- **Merriod** — Monstruo lacustre con tentáculos. *Rol orientativo: control de proximidad.* (Auditoría: REF-16)
- **Shadow Dragon** — Gran dragón asociado a las tinieblas. *Rol orientativo: amenaza pesada.* (Auditoría: REF-20)
- **Zombie** — Cadáver animado que persigue a los vivos. *Rol orientativo: desgaste.* (Auditoría: REF-21)

### Lair of the Wyrm

- **Fire Imps** — Pequeñas criaturas infernales vinculadas al fuego. *Rol orientativo: daño zonal.*
- **Hybrid Sentinel** — Combatiente alado de naturaleza parcialmente dracónica. *Rol orientativo: asalto móvil.*

### Labyrinth of Ruin

- **Arachyura** — Arácnido gigante con rasgos de crustáceo. *Rol orientativo: guardián.*
- **Carrion Drake** — Reptil carroñero asociado a la putrefacción. *Rol orientativo: desgaste.*
- **Goblin Witcher** — Goblin que recurre a maldiciones y brujería. *Rol orientativo: debilitador.*
- **Volucrix Reaver** — Insectoide depredador protegido por quitina. *Rol orientativo: asalto.*

### The Trollfens

- **Harpy** — Criatura humanoide alada que se agrupa para cazar. *Rol orientativo: flanqueo.*
- **Plague Worm** — Gusano excavador portador de enfermedades. *Rol orientativo: desgaste y emboscada.*

### Shadow of Nerekhall

- **Changeling** — Entidad sobrenatural capaz de hacerse pasar por un habitante corriente. *Rol orientativo: infiltración y alteraciones.* (Auditoría: REF-26)
- **Ironbound** — Autómata de metal animado mediante magia. *Rol orientativo: protector.* (Auditoría: REF-27)
- **Rat Swarm** — Concentración de ratas que actúan como una sola amenaza. *Rol orientativo: saturación.* (Auditoría: REF-19)
- **Ynfernael Hulk** — Criatura infernal corpulenta y agresiva. *Rol orientativo: choque.* (Auditoría: REF-29)

### Manor of Ravens

- **Bandit** — Saqueador humano atraído por el botín. *Rol orientativo: hostigador.*
- **Wraith** — Aparición hostil vinculada al terror. *Rol orientativo: desmoralizador.*

### Mists of Bilehall

- **Bone Horror** — Agregado de huesos animados. *Rol orientativo: alcance y persecución.* (Auditoría: REF-23)
- **Broodwalker** — Cuerpo muerto movilizado por una colonia de insectos. *Rol orientativo: desgaste.* (Auditoría: REF-17)
- **Reanimate** — Soldado esquelético devuelto al movimiento por la necromancia. *Rol orientativo: infantería de formación.* (Auditoría: REF-15)

### The Chains that Rust

- **Marrow Priest** — Figura sacerdotal de naturaleza ósea y poderes sobrenaturales. *Rol orientativo: control.*
- **Shambling Colossus** — Coloso artificial ensamblado con restos y materiales recuperados. *Rol orientativo: tanque.*
- **The Dispossessed** — Espíritus hostiles que persiguen a los vivos. *Rol orientativo: acoso individual.*

### Oath of the Outcast

- **Bane Spider** — Araña gigantesca asociada a toxinas. *Rol orientativo: control a distancia.*
- **Beastman** — Guerrero de rasgos humanos y animales. *Rol orientativo: infantería de asalto.*
- **Razorwing** — Depredador aéreo que se abalanza sobre sus presas. *Rol orientativo: ataque relámpago.*

### Crown of Destiny

- **Chaos Beast** — Ente cambiante de origen misterioso. *Rol orientativo: amenaza adaptable.*
- **Giant** — Gigante de fuerza descomunal. *Rol orientativo: control de frente.*
- **Lava Beetle** — Escarabajo que produce calor extremo. *Rol orientativo: daño de área.*

### Crusade of the Forgotten

- **Golem** — Guardián artificial endurecido por la magia. *Rol orientativo: tanque.*
- **Medusa** — Criatura de aspecto serpentino con poderes incapacitantes. *Rol orientativo: control.*
- **Sorcerer** — Mago hostil de excepcional poder oscuro. *Rol orientativo: artillería mágica.*

### Guardians of Deephall

- **Crypt Dragon** — Dragón asociado a tumbas y fuerzas sobrenaturales. *Rol orientativo: terror a distancia.*
- **Dark Priest** — Sacerdote consagrado a poderes malignos. *Rol orientativo: apoyo y desgaste.*
- **Wendigo** — Depredador del frío que acecha a sus presas. *Rol orientativo: emboscador.*

### Visions of Dawn

- **Manticore** — Monstruo alado con una cola venenosa. *Rol orientativo: artillería móvil.*
- **Ogre** — Humanoide gigantesco de gran fuerza. *Rol orientativo: bruto.*
- **Troll** — Criatura corpulenta y torpe de las regiones salvajes. *Rol orientativo: bruto resistente.*

### Bonds of the Wild

- **Deep Elf** — Elfo subterráneo especializado en el combate furtivo. *Rol orientativo: asesino.*
- **Hellhound** — Sabueso infernal relacionado con las llamas. *Rol orientativo: asalto.*
- **Kobold** — Criatura pequeña que resulta más peligrosa en grupo. *Rol orientativo: enjambre.*

### Treaty of Champions

- **Crow Hag** — Hechicera vinculada a pestilencias y malos augurios. *Rol orientativo: desgaste a distancia.*
- **Demon Lord** — Entidad demoníaca de gran poder. *Rol orientativo: amenaza pesada mágica.*
- **Skeleton Archer** — Arquero esquelético animado por magia. *Rol orientativo: tirador.*

### Stewards of the Secret

- **Blood Ape** — Primate salvaje de las junglas. *Rol orientativo: asalto móvil.*
- **Ferrox** — Depredador sobrenatural que se nutre de la energía ajena. *Rol orientativo: drenaje.*
- **Naga** — Serpiente inteligente con aptitudes mágicas. *Rol orientativo: control y apoyo.*

### Shards of Everdark

- **Dark Minotaur** — Minotauro vinculado a la magia oscura. *Rol orientativo: asalto y alteraciones.*
- **Ice Wyrm** — Draco sin alas adaptado al frío. *Rol orientativo: control pesado.*
- **Shade** — Alma errante de naturaleza hostil. *Rol orientativo: acoso.*

## 2. Lugartenientes, jefes y personajes singulares

Ariad y Queen Ariad se enumeran por separado como perfiles de una sola identidad. Raythen y Serena pueden desempeñar papeles no hostiles; se incluyen por pertenecer a la categoría de lugartenientes. Los tres de Mists of Bilehall reaparecen en The Chains that Rust.

### Juego base

- **Sir Alric Farrow** — Caballero de la familia Farrow asociado al retorno de los muertos. *Rol orientativo: jefe cuerpo a cuerpo.* (Auditoría: REF-07)
- **Belthir** — Mercenario veterano de naturaleza dracónica. *Rol orientativo: jefe móvil.* (Auditoría: REF-09)
- **Lady Eliza Farrow** — Aristócrata vampírica que combina influencia personal y poder sobrenatural. *Rol orientativo: jefa de control.* (Auditoría: REF-06)
- **Lord Merick Farrow** — Noble que busca devolver a su hermano a la vida recurriendo a prácticas prohibidas. *Rol orientativo: jefe mágico.* (Auditoría: REF-10)
- **Splig** — Caudillo goblin que combina cobardía y fuerza. *Rol orientativo: jefe de grupo.* (Auditoría: REF-01)
- **Baron Zachareth** — Barón ambicioso cuya influencia se apoya en el engaño. *Rol orientativo: jefe de mando.* (Auditoría: REF-08)

### Lair of the Wyrm

- **Valyndra** — Reina dracónica asociada a la codicia. *Rol orientativo: jefa pesada.*

### Labyrinth of Ruin

- **Ariad** — Hechicera antagonista vinculada al poder de la oscuridad. *Rol orientativo: jefa de control.*
- **Queen Ariad** — Transformación monstruosa de Ariad; no es un personaje distinto. *Rol orientativo: jefa de fase final.*
- **Raythen** — Superviviente de una expedición cuya lealtad puede ser ambigua. *Rol orientativo: combatiente singular.*
- **Serena** — Sacerdotisa devota implicada en el conflicto de la campaña. *Rol orientativo: apoyo singular.*

### The Trollfens

- **Bol'Goreth** — Gran troll caracterizado por su violencia destructiva. *Rol orientativo: jefe bruto.*

### Shadow of Nerekhall

- **Gargan Mirklace** — Señor demoníaco que representa una amenaza de alto nivel. *Rol orientativo: jefe sobrenatural.* (Auditoría: REF-11)
- **Rylan Olliven** — Funcionario cuya reputación encubre alianzas desleales. *Rol orientativo: jefe de intriga.* (Auditoría: REF-13)
- **Tristayne Olliven** — Hechicero que ha trascendido la mortalidad. *Rol orientativo: jefe mágico.* (Auditoría: REF-24)
- **Verminous** — Caudillo de las criaturas rata de la ciudad subterránea. *Rol orientativo: jefe de horda.* (Auditoría: REF-12)

### Manor of Ravens

- **Skarn** — Autómata mágico surgido tras la muerte de un poderoso mago. *Rol orientativo: jefe guardián.*

### Mists of Bilehall

- **Ardus Ix'Erebus** — Veterano de siglos de guerra y experiencia militar. *Rol orientativo: jefe táctico.* (Auditoría: REF-14)
- **Kyndrithul** — Vampiro conocido por su dominio de la hechicería. *Rol orientativo: jefe mágico.* (Auditoría: REF-05)
- **Zarihell** — Elfa ancestral que ejerce poder sobre las almas de los difuntos. *Rol orientativo: jefa espectral.* (Auditoría: REF-04)

## 3. Sirvientes especiales

- **Raven Flock** — Grupo de cuervos invocado al servicio del antagonista. *Rol orientativo: acoso y apoyo.* (Manor of Ravens)
- **The Scourge** — Espíritu vengativo surgido de una criatura caída. *Rol orientativo: desgaste y presión.* (The Chains that Rust)

## 4. Variantes de encuentros con nombre propio

Selección verificada, no exhaustiva. Emplean un grupo ya catalogado como referencia; no se suman al total de especies.

- **Mauler** (Ettin; Juego base) — Ettin singular de la misión First Blood. [Fuente](https://wiki.descent-community.org/Ettin).
- **Zak'n'Jak** (Ettin; The Twin Idols, Part I) — Ettin individualizado en esa aventura. [Fuente](https://wiki.descent-community.org/Ettin).
- **Chi'kriy** (Harpy; The Trollfens) — Harpía de élite individualizada, con resistencia especial en el encuentro. [Fuente](https://www.rulespal.com/descent-the-trollfens/rulebook).
- **Grug'nik** (Ettin; The Trollfens) — Ettin de élite con nombre propio. [Fuente](https://www.rulespal.com/descent-the-trollfens/rulebook).
- **Urthko** (Barghest; Heirs of Blood) — Barghest de élite que protagoniza un encuentro de campaña. [Fuente](https://www.rulespal.com/descent-heirs-of-blood/rulebook).
- **Tharn** (Shadow Dragon; Forgotten Souls) — Dragón antagonista principal de la aventura cooperativa. [Fuente](https://wiki.descent-community.org/Shadow_Dragon).

## 5. Otros productos y modos

- **Conversion Kit**: 25 perfiles de monstruos heredados de primera edición y reeditados en colecciones posteriores. No se contabilizan como especies adicionales. [Fuente](https://descent.arranfrance.com/).
- **Lieutenant Packs**: Versiones de agente y miniaturas de personajes existentes: no se duplican las identidades. [Fuente](https://wiki.descent-community.org/Lieutenant).
- **Heirs of Blood**: Campaña con grupos y lugartenientes existentes; Urthko se incluye como variante identificada. [Fuente](https://www.rulespal.com/descent-heirs-of-blood/rulebook).
- **Forgotten Souls**: Aventura cooperativa con monstruos existentes; incluye Tharn como variante identificada. [Fuente](https://wiki.descent-community.org/Shadow_Dragon).
- **Nature's Ire**: Aventura cooperativa basada en grupos existentes. [Fuente](https://www.fantasyflightgames.com/en/news/2014/12/18/natures-ire/).
- **Dark Elements**: Aventura cooperativa que utiliza grupos existentes del juego base y Lair of the Wyrm. [Fuente](https://www.fantasyflightgames.com/en/products/descent-journeys-in-the-dark-second-edition/products/dark-elements/).
- **Road to Legend**: Modo digital con monstruos singulares y reglas de encuentro. No se ha realizado una extracción exhaustiva de todas sus campañas y nombres internos. [Fuente](https://images-cdn.fantasyflightgames.com/filer_public/31/dc/31dc4777-9bfe-49b5-8bd9-687901790454/road_to_legend_rules.pdf).
- **Lost Legends**: Ampliación de clases de héroe, no añade grupos de monstruos al catálogo.
- **Sands of the Past**: Expansión comunitaria no oficial; excluida del alcance.

## 6. Uso en ASHES y límites

- Los rangos normal y élite y los actos I y II no duplican el grupo de monstruo.
- Ariad y Queen Ariad son dos perfiles de una misma identidad.
- Los roles tácticos son etiquetas interpretativas, no reglas o habilidades oficiales.
- Las descripciones son síntesis en español, no descripciones de escultura ni texto de carta.
- Las variantes de campaña con nombre propio no constituyen una lista exhaustiva de todos los encuentros físicos o digitales; no se han recuperado los fotogramas de las cartas mostradas.
- Los nombres se conservan en inglés para localizar las fuentes; no se afirma una traducción oficial al español.
- Los nombres se conservan para usarlos en las campañas (decisión del 24/12/2026, REGLAMENTO §0); diseños visuales, lore, comportamientos y estadísticas, originales.

## Fuentes de investigación

- [Productos](https://www.fantasyflightgames.com/en/products/descent-journeys-in-the-dark-second-edition/)
- [Monstruos](https://wiki.descent-community.org/Monster)
- [Monstruos actos](https://descent2e.wiki/monsters/)
- [Lugartenientes](https://wiki.descent-community.org/Lieutenant)
- [Colecciones y duplicados](https://descent.arranfrance.com/)
- [Manor](https://www.fantasyflightgames.com/en/products/descent-journeys-in-the-dark-second-edition/products/manor-of-ravens/)
- [Raven](https://wiki.descent-community.org/Raven_Flock)
- [Scourge](https://www.fantasyflightgames.com/en/news/2016/6/21/the-scourge-1/)
- [Chains](https://cdn.svc.asmodee.net/production-fantasyflightgames/uploads/2026/09/dj44_rulebook_web.pdf)
- [Everdark](https://www.fantasyflightgames.com/en/news/2016/2/3/shards-of-everdark/)
- [Ettin](https://wiki.descent-community.org/Ettin)
- [Trollfens](https://www.rulespal.com/descent-the-trollfens/rulebook)
- [Heirs](https://www.rulespal.com/descent-heirs-of-blood/rulebook)
- [Shadow dragon](https://wiki.descent-community.org/Shadow_Dragon)
- [Nature](https://www.fantasyflightgames.com/en/news/2014/12/18/natures-ire/)
- [Dark elements](https://www.fantasyflightgames.com/en/products/descent-journeys-in-the-dark-second-edition/products/dark-elements/)
- [Road](https://images-cdn.fantasyflightgames.com/filer_public/31/dc/31dc4777-9bfe-49b5-8bd9-687901790454/road_to_legend_rules.pdf)
