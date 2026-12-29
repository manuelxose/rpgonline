import { HERO_IDS } from './units';
import type { CampaignBook, Scene, Route } from '../campaign-book';
import { ASHES_BOOK } from './ashes-book';

const regions = [
  { id: 'west', name: 'Los riscos de Saradyn', art: 'valley', x: 0, y: 0, w: .54, h: .54, text: 'Una hilera de almenaras une la torre con el monasterio. Solo se encienden para anunciar una muerte en la casa Cathori.' },
  { id: 'ford', name: 'El vado de Kethiri', art: 'valley', x: .06, y: .4, w: .6, h: .6, text: 'En la posada del cruce se guarda una llave por cada casa que se llevó el río.' },
  { id: 'east', name: 'La orilla de los juramentos', art: 'valley', x: .42, y: .2, w: .58, h: .58, text: 'Los barqueros cobran doble por cruzar de noche. A veces vuelven con un pasajero más.' },
];

function page(title: string, art: string, ...lines: string[]): Scene {
  return { title, art, layout: 'plate', ambience: 'wind', beats: lines.map(text => ({ text })) };
}

function volume(id: string, title: string, opening: Scene, victory: Scene, defeat: Scene): CampaignBook {
  return {
    id, title, regions, hub: 'cruce', prologue: id, characters: ASHES_BOOK.characters, incidents: [], events: [],
    places: [{ id: 'cruce', kind: 'town', name: 'El cruce de caminos', region: 'ford', x: .21, y: .695, art: 'market', scene: id }],
    routes: [], scenes: { [id]: { ...opening, kicker: title, layout: 'panorama' }, [id + '_light']: victory, [id + '_dark']: defeat },
    epilogue: { heroes: id + '_light', hollow: id + '_dark' }, ending: { heroes: id + '_light', hollow: id + '_dark' },
  };
}

// A written stop, a playable encounter and the testimony recovered after it, even in defeat.
function chapter(book: CampaignBook, id: string, mapId: string, [x, y]: [number, number], after: string[],
  path: Route['path'], road: Scene, mission: Scene, testimony: Scene, finale = false) {
  const name = mission.title;
  book.places.push({ id, name, mapId, kind: 'mission', region: x > .55 ? 'east' : y > .48 ? 'ford' : 'west',
    act: book.id === 'vigilia' ? 0 : 1, x, y, art: mission.art, scene: id, requires: [{ of: after }],
    won: id + '_won', lost: id + '_lost', finale, reward: { heroes: { gold: 25 }, hollow: { xp: 1 } } });
  book.routes.push({ id, to: id, name: road.title, rumour: road.beats[0].text, path, stops: [{ scene: id + '_road' }] });
  book.scenes[id + '_road'] = { ...road, layout: 'encounter' };
  book.scenes[id] = { ...mission, kicker: book.title, layout: 'chapter' };
  book.scenes[id + '_won'] = { ...testimony, kicker: 'Victoria · ' + name };
  book.scenes[id + '_lost'] = { ...testimony, kicker: 'Derrota · ' + name, beats: [
    { text: 'Durante la retirada, una mano desliza una hoja doblada entre las correas de vuestra mochila.' }, ...testimony.beats,
  ] };
}

export const VIGIL_BOOK = volume('vigilia', 'Preludio · La decimotercera vigilia',
  page('La tinta de Arrizon', 'arrizon',
    'El anciano abre un libro en blanco y os pide que escribáis los nombres de los desaparecidos. Al sonar medianoche aparece una línea en la letra de vuestro huésped. «Si vuelvo a olvidar sus nombres, leedlos en voz alta».',
    'Arrizon, último erudito de Saradyn, ha enterrado a trece generaciones de amigos. Os presta su pluma. Cada lugar que recorráis devolverá una noche al libro. Podéis entrar en el recuerdo y salvar a quienes quedaron fuera de la historia.'),
  page('La última habitación', 'camp', 'Lográis sacar el registro de la tumba. En la posada, una joven rubia lo lee, sube corriendo y cambia de cuarto a un niño dormido. Al alba saldrá la caravana. Abrid Herederos de Sangre.'),
  page('Una copia al carbón', 'inc-deadcamp', 'El registro arde. Bajo la hoja arrancada queda la presión de una pluma. Un sacerdote la frota con carbón y reconoce el nombre del niño al que debe llevarse al alba. Su viaje empieza en Herederos de Sangre.'));

// The crossing happens before Arrizon opens the book. Each voice belongs to the expedition.
const arrivals: Record<(typeof HERO_IDS)[number], string> = {
  kael: 'Soy Kael, el último centinela de la Orden del Umbral. Bajé de la torre de poniente al ver apagarse los dos fuegos. El carro de los relevos ha vuelto solo. Este escudo era de quien lo conducía.',
  sylra: 'Me llamo Sylra. Vengo de los bosques de Velmorra siguiendo las huellas de seis familias. Aquí se juntan en una sola fila. Hasta los niños pisan a la vez. Mirad dónde termina el rastro.',
  eldric: 'Eldric. Me echaron del archivo por leer las piedras quemadas. En la calzada aún queda calor. Alguien ha escrito «seguidme» con fuego, una vez por cada paso hasta el río.',
  maelis: 'Soy Maelis. He venido desde el hospicio del Alba. Anoche seis camas se vaciaron a la vez. He traído la Reliquia Solar y seis mantas. Ayudadme a traer de vuelta a quienes las necesitan.',
};
VIGIL_BOOK.prologue = 'llegada';
VIGIL_BOOK.scenes.llegada = {
  ...page('Antes de ser compañía', 'inc-crossroads',
    'Al oeste de Saradyn, cuatro caminos se juntan ante la barrera del cruce. Al otro lado de los pinos, las almenaras del Paso del Cuervo llevan dos noches apagadas.',
    'Llegáis por separado. Un carro sin conductor baja dando tumbos hacia la barrera. Entre todos conseguís sujetar a los caballos. Del asiento cae una campanilla de enfermería.'),
  layout: 'panorama', ambience: 'forest', next: [{ to: 'llegada_' + HERO_IDS[0] }],
};
HERO_IDS.forEach((who, i) => {
  const following = HERO_IDS[i + 1];
  VIGIL_BOOK.scenes['llegada_' + who] = {
    title: VIGIL_BOOK.characters[who].name, kicker: 'En la barrera del cruce', layout: 'dialogue',
    art: VIGIL_BOOK.characters[who].art, ambience: 'forest',
    beats: [{ who, text: arrivals[who] }], effects: [{ type: 'meet', who }],
    next: following ? [{ to: 'llegada_' + following }] : [{ to: 'pacto' }],
  };
});
VIGIL_BOOK.scenes.pacto = page('El primer acuerdo', 'inc-path',
  'El portero se niega a levantar la barrera. «La última vez que abrí, mi hija se marchó descalza detrás de los demás». De vuestro carro cuelga una zapatilla. El hombre la reconoce.',
  'Le prometéis que volveréis a buscar la otra. El portero entrega la llave. Acordáis reuniros a la vuelta en la posada que queda junto a la barrera. Por primera vez cruzáis juntos.');

chapter(VIGIL_BOOK, 'paso', 'raven_pass', [.26,.35], [], [[.28,.6],[.26,.46]],
  page('La entrada de poniente', 'forest', 'La llave gira y la barrera se alza. Entráis a pie por la linde del bosque, con el carro a resguardo en el cruce.',
    'Desde los pinos negros veis el puente sobre la garganta. En la aldea de la otra orilla, una niña descalza sacude una campanilla. El estruendo del agua se traga el sonido.'),
  page('El Paso del Cuervo', 'inc-bridge', 'Bajad al río, cruzad hasta la aldea y encended las dos almenaras para guiar el regreso. En el fortín, Morvane mantiene a los desaparecidos bajo su voz.'),
  page('La otra zapatilla', 'inc-pilgrims', 'Cuando se rompe el canto, la niña os conduce por la senda de los carboneros. En el cruce su padre la recibe con una zapatilla en cada mano.',
    'En la posada os espera un anciano. «La última vez que oí ese canto, ardía el bosque de Yitharn». Saca una pluma blanca.'));
VIGIL_BOOK.scenes.paso_lost = page('El sendero de los carboneros', 'inc-deadcamp',
  'Morvane conserva el fortín. Durante la retirada oís la campanilla. La hija del portero se ha escondido bajo el puente. Os enseña una senda entre los pinos y volvéis con ella al cruce.',
  'Lleváis a la posada los nombres de quienes faltan. Un anciano lee la lista dos veces. «También se los llevaron así en Yitharn». Saca una pluma blanca.');
for (const scene of ['paso_won', 'paso_lost']) VIGIL_BOOK.scenes[scene].next = [{ to: 'vigilia' }];
// Readers who already passed Yitharn keep their place in the old edition.
VIGIL_BOOK.places.find(p => p.id === 'paso')!.requires = [{ not: { of: ['memoria'] } }];

chapter(VIGIL_BOOK, 'memoria', 'drowned_forges', [.32,.56], ['paso'], [[.28,.68]],
  { ...page('El vado de las voces', 'inc-bridge', 'Al tocar la tinta, la mesa se hunde bajo vuestras manos. El agua os llega a la cintura. Estáis en el recuerdo de Yitharn. Una bolsa de soldadas y un escriba que ya no puede gritar se alejan por la corriente.'),
    choices: [
      { id: 'scribe', label: 'Tender la pértiga al escriba', effects: [{ type: 'flag', id: 'scribe' }, { type: 'xp', n: 1 }], outcome: [{ text: 'Tose agua y recita de memoria la contraseña de la torre.' }] },
      { id: 'pay', label: 'Recobrar la paga de las viudas', effects: [{ type: 'gold', n: 75 }], outcome: [{ text: 'Pagáis a las familias. Quedan setenta y cinco monedas para el camino.' }] },
    ] },
  page('Las ciénagas de Yitharn', 'forges', 'Merick Farrow manda a los magos de Kastellion por el fango. Al norte, su hermano Alric intenta la subida por cuarta vez. Seguid el canal hasta la compuerta rota. Por ahí podéis entrar en las forjas y cubrir a la infantería mientras cruza la ciénaga.'),
  page('Una astilla de abedul', 'prologue-ember', 'Merick incendió el bosque para despejar la ladera. Varios magos murieron al imitarlo. Entre los restos halláis una astilla helada por un extremo y carbonizada por el otro.',
    'De niño alternaba hielo y fuego mientras Alric vencía a Boonsworth con una espada de madera. Mucho antes, las voces que atormentaban a Merick solo callaban cuando dormía junto a la cuna de su hermano.'));

chapter(VIGIL_BOOK, 'cathori', 'relic_vault', [.09,.39], ['memoria'], [[.15,.57]],
  page('La crónica prohibida', 'inc-ruins', 'En el dintel alguien ha tachado dos nombres de héroes.',
    'Llovar Rutonu buscó consejo en las tierras grises del Aenlong. Su pueblo se convirtió en los Uthuk Y’llan y comenzó la Primera Oscuridad. Waiqar Sumarion los detuvo en Thelgrim. Tras el cautiverio en la Ciudadela Oscura, el general acabaría traicionando a Timmorran.'),
  page('La casa Cathori', 'vault', 'Lady Eliza entra con su propia llave. La vampira atraviesa las sombras, obliga a un guardia a saltar y devuelve las flechas de los demás. Bajad a la bóveda y proteged el testamento de su padre.'),
  page('El sello intacto', 'inc-find', 'Eliza hizo matar a Garreth y hundió el estilete de Ketyana en la espalda de su propia hermana. Ketyana murió riendo. Ahora entendéis por qué.',
    'El albacea reunió a los vivos ante el pergamino de lord Cathori. La cera no cedió. Faltaba un heredero. Eliza mató al albacea y partió en busca del niño.'));
VIGIL_BOOK.routes.push({ id: 'scribe_path', to: 'cathori', name: 'La poterna del escriba', rumour: 'La contraseña aún sirve.', path: [[.1,.53]], when: [{ flag: 'scribe' }], stops: [{ scene: 'cathori_road' }, { scene: 'witness' }] });
VIGIL_BOOK.scenes.witness = { ...page('Una cuna prestada', 'camp', 'El escriba os entrega el recibo de una nodriza. En el reverso, Ketyana dibujó la marca de la caravana. Guardad la prueba.'), effects: [{ type: 'gold', n: 25 }] };

chapter(VIGIL_BOOK, 'tamilir', 'brasal_breach', [.44,.64], ['memoria'], [[.32,.71]],
  page('La carta de Alborada', 'inc-deadcamp', 'Una carta para Arrizon lleva treinta años sin abrirse.',
    'Tras buscar en los Cerros Amargos y el Paso del Demente, Lakora y Miathes dieron con el campamento de Eliza bajo un risco. Los cautivos andaban libres. Cuando Lakora llamó a uno, todos atacaron a la vez. La letra se corta a mitad de una súplica.'),
  page('Las campanas de Tamilir', 'breach', 'Uzrakhal ha guiado a su manada por las criptas y los desagües. Alric, guardián de Tamilir, sale al encuentro de la bestia de pelo blanco. Sostened la brecha para evacuar el barrio.'),
  page('El precio del duelo', 'lost', 'Alric le cortó la cabeza a Uzrakhal. La manada entera cayó sobre él antes de que sus soldados pudieran cruzar la plaza. Los sacerdotes reconstruyeron su rostro y cubrieron el cuerpo con una armadura de oro.',
    'En la tumba, el dolor de Merick prendió fuego a las ofrendas. Eliza entró en las llamas y le ofreció lo único que podía detenerlo. Volver a escuchar a su hermano.'));

chapter(VIGIL_BOOK, 'caliz', 'crypt_of_ashes', [.75,.41], ['tamilir','cathori'], [[.34,.73],[.55,.69],[.66,.68],[.74,.56]],
  page('Los anillos de boda', 'procession', 'Un mes de luto bastó para que Merick y Eliza se casaran. Desaparecieron durante años.',
    'Arrizon siguió su rastro hasta Tamilir. Mientras el nigromante Vorakesh sometía las ciudades libres de Terrinoth, los Farrow le ofrecieron su ayuda a cambio de una página de su libro.'),
  page('Los señores de Oru’khan', 'crypt', 'La puerta de piedra se abre. Eliza alza un cáliz y ordena a Merick que siga cantando sin mirar atrás. Romped los sellos de la cripta y sacad de allí el registro de los difuntos.'),
  page('El segundo aliento', 'sanctum', 'La sangre del cáliz arde sobre la armadura. Alric aspira aire, se incorpora y deja que Merick lo abrace. Cuando el mago le ofrece la astilla, el caballero la aplasta sin reconocerla.',
    'Arrizon moja la pluma. «Antes creía que el mal había llegado a nuestro mundo. Ahora me pregunto si fue la luz la que llegó tarde. Escribid también mi nombre. Ya no sé en qué lado de esta historia estoy».'),
  true);

export const BLOOD_BOOK = volume('sangre', 'Acto I · Herederos de Sangre',
  page('Anochecer', 'anochecer', 'La última vela se apaga en la mesa del rincón. Una mujer de pelo rubio desliza la llave de un cuarto hacia un sacerdote. «Papá, si Helena se equivoca, habremos puesto a un niño en el camino de una vampira».',
    'Arriba, alguien ensaya una llama azul entre los dedos. Al alba, el sacerdote os ofrece sitio en su caravana. En el contrato figura una sola condición. Nadie debe preguntar al chico cómo se apellida.'),
  page('Una firma pendiente', 'ending-heroes', 'El niño firma con el nombre de su madre. La cera se abre por fin. Dentro del testamento hay un mapa de la capital y una orden de arresto firmada mañana por Sir Alric. El camino a la capital queda para el libro de conclusión.'),
  page('La tinta robada', 'ending-hollow', 'Eliza se lleva el sello y deja al niño con vida. Necesita que firme él. Tyrus escribe su nombre despacio, y cada letra aparece también en la palma de la vampira. La persecución continuará en el libro de conclusión.'));

BLOOD_BOOK.scenes.sangre.next = [{ to: 'caravana' }];
BLOOD_BOOK.scenes.caravana = page('El puente de los carros', 'inc-bridge',
  'Al amanecer os reunís en la barrera de poniente. Sois la compañía que regresó del Paso del Cuervo con la hija del portero. Ahora ha desaparecido la escolta de Helena. Su último relevo debía esperar en Rellegar.',
  '«¿También oís a mi madre?», pregunta el niño. Al otro lado del puente una voz lo llama por su nombre. El sacerdote os confiesa que su madre está muerta. Dejáis los carros en el cruce y os adelantáis con ellos dos.');

// Two linked encounters: the valley (rellegar_ford) and the archives under it. The testimony depends on how they ended:
// each outcome and each side goal is a flag (MissionReport.outcomes).
chapter(BLOOD_BOOK, 'rellegar', 'rellegar_ford', [.44,.365], [], [[.28,.6],[.3,.46]],
  { ...page('La senda del cuervo', 'rellegar-road', 'El camino baja entre robles hasta que se lo traga un vado. Al otro lado, bajo la hiedra, está la abadía de Rellegar. La escolta duerme sentada junto a los carros. Todos respiran al compás.'),
    choices: [
      { id: 'bell', label: 'Tocar la campana de Helena', effects: [{ type: 'flag', id: 'bell' }, { type: 'wound', hero: 'random', n: 1 }], outcome: [{ text: 'Una flecha roza al campanero. Un barquero abre los ojos y señala su barca, amarrada bajo los sauces.' }] },
      { id: 'quiet', label: 'Pasar entre los carros', effects: [{ type: 'gold', n: 50 }], outcome: [{ text: 'Encontráis la caja de la escolta. El sueño continúa.' }] },
    ] },
  page('El reposo de Rellegar', 'rellegar-ford', 'Los saqueadores de Splig revuelven la abadía en busca de la llave de sus archivos. Dentro hay un libro con el nombre de cada dormido. El sacerdote sabe leerlo. «Traédmelo entero. Y si abajo os habla un hombre de luto, no le digáis cómo se llama el niño».',
    'Splig tiró cinco fardos al río y en uno está la llave. La corriente se los lleva de uno en uno: buscad deprisa, y que quien la encuentre llegue a la escalera antes de que los goblins vuelen la puerta. También se entra por la toma de agua, o por encima de Splig.'),
  page('Con el libro a cuestas', 'rellegar-road', 'Salís al valle con el Registro de los Dormidos. La escolta sigue junto a los carros, con los ojos abiertos y sin ver. El sacerdote se sienta en una piedra y pide que le pongáis el libro en las rodillas.'));
// what the monks sank goes to whoever ends up holding it, win or lose
const LANTERN: NonNullable<Scene['next']> = [{ to: 'rellegar_lantern', when: [{ flag: 'rellegar_archives:carries:sunk_lantern' }] }, { to: 'rellegar_drowned' }];
const COPYIST: NonNullable<Scene['next']> = [{ to: 'rellegar_copyist', when: [{ flag: 'rellegar_archives:goal:testimony' }, { of: ['rellegar'], by: 'heroes' }] }];
const SEAL = [{ type: 'world', text: 'Lord Merick Farrow conserva el sello de su casa. Con él firma ya en nombre de la Hueca.' }] satisfies Scene['effects'];
Object.assign(BLOOD_BOOK.scenes, {
  rellegar_whole: { ...page('Los nombres de los dormidos', 'rellegar-register', 'El sacerdote lee sin prisa. A cada nombre, alguien junto a los carros levanta la cabeza. Al llegar a trescientos el niño le tira de la manga. «Falta una hoja». El borde está chamuscado por un lado y escarchado por el otro.',
    'El archivo aguanta en pie. En una de sus paredes, un copista dibujó las galerías que unían Rellegar con Kethiri. Las copiáis antes de cerrar la puerta.'),
    kicker: 'El archivo, en pie', effects: [{ type: 'world', text: 'Los archivos de Rellegar siguen en pie. Sus galerías llegan hasta Kethiri.' }], next: [{ to: 'rellegar_names' }] },
  rellegar_ruined: { ...page('Lo que cabía en los brazos', 'rellegar-ruined', 'El suelo de la abadía se hunde a vuestra espalda. Durante una hora llueven páginas sobre el valle. El sacerdote lee el Registro mientras el niño corre de un lado a otro intentando cogerlas todas.',
    'Los dormidos despiertan. Los demás libros se quedan bajo la piedra. El sacerdote duda de que lord Merick esté entre ellos.'),
    kicker: 'El archivo, perdido', effects: [{ type: 'world', text: 'Los archivos de Rellegar se han hundido. En el valle aún aparecen páginas sueltas.' }, { type: 'gold', n: 40 }], next: [{ to: 'rellegar_names' }] },
  rellegar_names: { ...page('La misma garganta', 'inc-pilgrims', 'Queda una voz que contesta a todos los nombres, siempre desde la misma garganta. El niño arranca la última hoja que queda y la rompe por la mitad. Por primera vez oís llorar a dos personas distintas.',
    'El barquero señala río arriba. «Buscad al acólito en el embarcadero. Él sabe callar esa voz».'),
    effects: SEAL, next: [{ to: 'rellegar_caravan', when: [{ flag: 'rellegar_ford:goal:caravan' }] }, ...LANTERN] },
  rellegar_caravan: { ...page('Las cuentas de la escolta', 'inc-find', 'Devolvéis a los carreteros lo que los goblins les quitaron. El más viejo cuenta las monedas dos veces, aparta un montón y lo empuja hacia vosotros. «Esto era para el entierro».'),
    effects: [{ type: 'gold', n: 60 }], next: [...LANTERN] },
  rellegar_lantern: { ...page('El farol que no se apaga', 'rellegar-register', 'El farol que sacasteis del estanque sigue encendido dentro de la mochila, y la mochila no arde. El sacerdote lo cuelga del primer carro. «Lo hundieron para que ellos no lo encontraran a oscuras». Pregunta quiénes son ellos. Nadie contesta.'),
    effects: [{ type: 'xp', n: 1 }, { type: 'world', text: 'El farol de Rellegar cuelga del primer carro. Junto a él nadie habla en sueños.' }], next: COPYIST },
  rellegar_drowned: { ...page('Una luz bajo el agua', 'rellegar-lost', 'Al anochecer una luz se mueve por debajo de la abadía. Va despacio, de sala en sala, como quien busca algo con un farol en la mano. El sacerdote os cuenta uno por uno. «Estáis todos», dice, y no parece aliviado.'),
    effects: [{ type: 'world', text: 'La Hueca tiene el farol que hundieron los monjes de Rellegar.' }], next: COPYIST },
  rellegar_copyist: { ...page('La hija del copista', 'rellegar-merick', 'El sacerdote lee también la confesión que hallasteis tras los anaqueles. «Escribí el nombre de mi hija porque lord Farrow me lo pidió. Dijo que así dormiría mejor». Una mujer de la escolta se tapa la boca. Lleva ese nombre. No recordaba tener padre.'),
    effects: [{ type: 'flag', id: 'copyist' }, { type: 'xp', n: 1 }] },
  rellegar_lost: { ...page('Las manos vacías', 'rellegar-road', 'Volvéis al vado sin el libro. El sacerdote no pregunta. Va de carro en carro, probando nombres al oído de los dormidos. Acierta con cuatro.'), kicker: 'Derrota · El reposo de Rellegar', effects: SEAL,
    next: [{ to: 'rellegar_buried', when: [{ flag: 'rellegar_archives:buried' }] }, { to: 'rellegar_written' }] },
  rellegar_buried: { ...page('El pozo', 'rellegar-ruined', 'Donde estaba la abadía hay un pozo lleno de agua verde. Suben burbujas y, de vez en cuando, una hoja en blanco. El agua ha borrado la tinta. Los que dormían se levantan sin saber cómo se llaman.',
    'El niño les va poniendo nombres prestados. Un barquero acepta el suyo y señala río arriba. «Buscad al acólito en el embarcadero. Quizá él sepa el de verdad».'),
    effects: [{ type: 'world', text: 'Rellegar es un pozo. Los dormidos han despertado sin nombre.' }, { type: 'wound', hero: 'all', n: 1 }], next: LANTERN },
  rellegar_written: { ...page('Cuatro líneas nuevas', 'rellegar-lost', 'Esa noche, muy por debajo de la hierba, una mano quemada moja la pluma. Escribe cuatro nombres con letra de señor y deja un espacio después de cada uno. Son los vuestros.',
    'Al despertar os cuesta recordar la cara de vuestra madre. El sacerdote os ata una campanilla a la muñeca y señala río arriba. «El acólito del embarcadero sabe callar esa voz. Daos prisa».'),
    effects: [{ type: 'wound', hero: 'random', n: 2 }, { type: 'world', text: 'Lord Merick Farrow ha escrito vuestros nombres en el Registro de los Dormidos.' }], next: LANTERN },
  merick_letter: { ...page('Una carta de lord Farrow', 'rellegar-merick', 'En el fondo de vuestra mochila hay una carta que nadie ha metido. El lacre está helado. «Me habéis visto perder los nervios y os pido disculpas. Decid al niño que su madre pregunta por él. Quemad esto al terminar».', 'Al pie, con otra tinta y peor letra, ha añadido una línea. «¿Alguno de vosotros tiene hermanos?».'), layout: 'encounter',
    choices: [
      { id: 'tear', label: 'Quemar la carta', effects: [{ type: 'wound', hero: 'random', n: 2 }], outcome: [{ text: 'La llama sale fría y muerde los dedos de quien la sostiene. En el papel ya no queda nada que leer.' }] },
      { id: 'daughter', label: 'Contestar con la confesión del copista', when: [{ flag: 'copyist' }], effects: [{ type: 'xp', n: 1 }, { type: 'world', text: 'Lord Merick Farrow ha leído el nombre de la hija del copista.' }], outcome: [{ text: 'La respuesta aparece al alba en el mismo papel. Son tres palabras, tachadas y vueltas a escribir. «No lo sabía».' }] },
      { id: 'sign', label: 'Preguntarle cuánto paga', effects: [{ type: 'gold', n: 75 }, { type: 'wound', hero: 'all', n: 1 }], outcome: [{ text: 'El sobre pesa de pronto. Dentro hay monedas de Tamilir, todavía calientes. Esa noche nadie consigue despertar a nadie hasta bien entrado el día.' }] },
    ] },
} satisfies CampaignBook['scenes']);
BLOOD_BOOK.scenes.rellegar_won.next = [{ to: 'rellegar_whole', when: [{ flag: 'rellegar_archives:preserved' }] }, { to: 'rellegar_ruined', when: [{ flag: 'rellegar_archives:ruined' }] }, { to: 'rellegar_names' }];
// Lord Merick writes to whoever never made him give ground. Books played before the archives existed carry no outcome and never meet him.
for (const outcome of ['preserved', 'ruined', 'hollow']) BLOOD_BOOK.events.push({ id: 'merick_' + outcome, at: 'camp', scene: 'merick_letter',
  when: [{ of: ['acolito'] }, { flag: 'rellegar_archives:' + outcome }, { not: { flag: 'rellegar_archives:goal:merick' } }] });

chapter(BLOOD_BOOK, 'acolito', 'saradyn_escort', [.75,.41], ['rellegar'], [[.32,.72],[.53,.69],[.66,.68],[.74,.56]],
  page('La escalera del agua', 'inc-bridge', 'Seguís la orilla hasta la pasarela de los pescadores. Al pisar el embarcadero veis que el arroyo cae hacia las nubes.'),
  page('El acólito de Saradyn', 'sanctum', 'Llevad al escoltado hasta los heridos del campamento y acabad con las bestias de la guarida antes de que los arqueros saqueen la caravana.'),
  page('Lo que aprende un hijo', 'prologue-ember', 'El acólito entrega al chico la plegaria. La lee al revés, como le enseñó la mujer de la posada. Por un instante la voz de Eliza deja de sonar en su cabeza. «Otra vez», pide. «Quiero saber cómo suena la mía».'));
BLOOD_BOOK.routes.push({ id: 'boat', to: 'acolito', name: 'La barca de los cautivos', rumour: 'El barquero os debe un favor.', when: [{ flag: 'bell' }], path: [[.39,.8],[.62,.55]], stops: [] });

chapter(BLOOD_BOOK, 'restos', 'wreckage', [.1,.84], ['rellegar','acolito'], [[.18,.79]],
  page('La cuesta del molino', 'inc-ambush', 'La Sacerdotisa Helena parte la caravana en dos. El niño sube a un carro de nabos y se va por el molino. A vosotros os toca el carruaje bueno, con las cortinas echadas y nadie dentro.',
    'Helena mete en el asiento un saco de paja con botas y lo tapa hasta donde tendría la barbilla. Lo mira un momento y le sube un poco más la manta. «Que os vean», dice.'),
  page('De entre los restos', 'restos-bridge', 'Os han visto. El carruaje sale del puente viejo dando vueltas de campana y se para contra un árbol. Por el camino baja Lady Eliza Farrow a recoger lo que cree suyo.',
    'No dejéis que abra la portezuela sin pelear por ella. Cuando se vaya, seguidla. Debajo de la colina tiene una sala con alfombra, y no os espera tan pronto.'),
  page('El muchacho de la llama', 'restos-hall', 'En la sala de Eliza hay un retrato de Ketyana, colgado a la altura de los ojos de un niño. El chico lo reconoce al veros llegar con él. «Cantaba fatal», dice. Detrás del lienzo está el sello de los Cathori, y doblado bajo el marco, un plano de las galerías de Kethiri.'));
// one bow, two names: Eliza's until somebody takes it from her
BLOOD_BOOK.places.at(-1)!.reward = { heroes: { gold: 25, relic: 'trueshot' }, hollow: { xp: 1, relic: 'trueshot' } };

chapter(BLOOD_BOOK, 'kethiri', 'ingot_galleries', [.44,.64], ['restos','rellegar','acolito'], [[.31,.71]],
  page('La sangre hablará', 'inc-ruins', 'Una gota de sangre del niño corre hacia el norte por una losa inclinada al sur.'),
  page('Ruinas de Kethiri', 'mines', 'Bajo la ciudad hay una veta de metal vivo. La usaron para fabricar el sello de los Cathori. Acompañad al guía por las galerías y cerrad el paso a quienes siguen el rastro.'),
  page('Los dos mandatos', 'vault', 'Una inscripción ordena proteger al heredero. La otra exige obedecer al portador del sello. Eliza necesita que ambas órdenes recaigan sobre la misma persona. Helena propone separar al portador del niño.'));

BLOOD_BOOK.routes.push({ id: 'archive_way', to: 'kethiri', name: 'La galería de los copistas', rumour: 'El plano del archivo la da por abierta. No dice desde cuándo.', when: [{ flag: 'rellegar_archives:preserved' }], path: [[.3,.46],[.41,.44]], stops: [{ scene: 'copyists_way' }, { scene: 'kethiri_road' }] });
BLOOD_BOOK.scenes.copyists_way = { ...page('La galería de los copistas', 'vault', 'Bajáis otra vez por Rellegar y seguís el plano. Cada cien pasos hay una mesa de copista con su candil. En la última encontráis pan reciente y una lista de la compra. Está escrita con vuestra letra.'), layout: 'encounter', effects: [{ type: 'xp', n: 1 }] };

// Under the hermitage (crimson_liturgy). How it ended and what the party brought up are flags; the chalice goes to whoever wins.
chapter(BLOOD_BOOK, 'liturgia', 'crimson_liturgy', [.823,.72], ['kethiri'], [[.32,.71],[.53,.69],[.69,.73],[.79,.76]],
  { ...page('La ermita de la ribera', 'inc-pilgrims', 'La inscripción de Kethiri nombra a quien fundió los dos mandatos en una copa, Ivenna. El plano la sitúa bajo una ermita, al otro lado del puente. Las puertas están clavadas por fuera.',
    'El ermitaño os ofrece agua del pozo y os pide que no dejéis los vasos cerca de la pared. «Tiemblan cuando ella canta».'),
    choices: [
      { id: 'who', label: 'Preguntar a quién canta', effects: [{ type: 'flag', id: 'ivenna_sister' }, { type: 'xp', n: 1 }], outcome: [{ text: '«A su hermana. La enterraron un martes. El jueves llegó el médico y dijo que aún estaba a tiempo».' }] },
      { id: 'drink', label: 'Aceptar un frasco para el camino', effects: [{ type: 'item', item: 'healing_potion', hero: 'random' }], outcome: [{ text: 'El ermitaño llena un frasco y lo cierra con cera. Después se lava las manos. El agua del barreño se queda quieta mirando al suelo.' }] },
    ] },
  page('La liturgia carmesí', 'liturgia-altar', 'Ivenna sostuvo el cáliz la noche en que Alric volvió a respirar, y guardó lo que quedaba en el fondo. Desde entonces lo rellena con su propia sangre. Bajo las losas ya le contestan.',
    'Tres sellos cierran el santuario. Uno está en la gruta de las tumbas, otro en la sima y otro en el oratorio inundado. Rompedlos en el orden que queráis y calladla antes de que caiga la última gota.'),
  page('Una copa tapada', 'liturgia-door', 'Subís con el cáliz envuelto en una capa. El ermitaño no quiere verlo. Pregunta si ella dijo algo al final. Le contáis que nombró a alguien, y él asiente como si hubiera ganado una apuesta muy triste.'));
BLOOD_BOOK.places.at(-1)!.reward = { heroes: { gold: 25, relic: 'ivenna_chalice' }, hollow: { xp: 1, relic: 'ivenna_chalice' } };
const RINGS: NonNullable<Scene['next']> = [{ to: 'liturgia_rings', when: [{ flag: 'crimson_liturgy:goal:belongings' }] }];
Object.assign(BLOOD_BOOK.scenes, {
  liturgia_silenced: { ...page('El agua quieta', 'liturgia-well', 'Al amanecer el agua del pozo no se mueve. El ermitaño saca los clavos de la puerta uno por uno y se los guarda en el bolsillo, por si acaso.'),
    kicker: 'Ivenna, en silencio', effects: [{ type: 'xp', n: 1 }, { type: 'world', text: 'La iglesia que hay bajo la ermita está en silencio.' }], next: RINGS },
  liturgia_spilled: { ...page('Lo que rebosó', 'liturgia-well', 'El cáliz se había llenado antes de que ella callara. El ermitaño sube el cubo, lo huele y vuelve a bajarlo despacio. En la otra orilla las ovejas han dejado de beber y miran hacia aquí.',
    'Esa noche pasáis sed.'),
    kicker: 'Ivenna, demasiado tarde', effects: [{ type: 'wound', hero: 'all', n: 1 }, { type: 'world', text: 'Lo que rebosó del cáliz ha llegado a los pozos de la ribera.' }], next: RINGS },
  liturgia_rings: { ...page('De dos en dos', 'liturgia-names', 'Dejáis en el atrio las alianzas del arca. Antes del mediodía la cola llega hasta el puente. Un viejo se prueba un anillo, se lo quita y se lo pasa al siguiente. «No es el mío. Pero ella tenía las manos así».', 'Al marcharos encontráis monedas en los estribos. Nadie dice haberlas puesto.'),
    effects: [{ type: 'gold', n: 60 }] },
  liturgia_lost: { ...page('Los clavos', 'inc-deadcamp', 'Volvéis a la ermita sin el cáliz. Las puertas están abiertas de par en par. Alguien ha dejado los clavos en el escalón, en fila, del más largo al más corto.'), kicker: 'Derrota · La liturgia carmesí',
    next: [{ to: 'liturgia_risen', when: [{ flag: 'crimson_liturgy:completed' }] }, { to: 'liturgia_written' }] },
  liturgia_risen: { ...page('Los que volvieron a casa', 'inc-pilgrims', 'Suben de madrugada con la ropa doblada bajo el brazo y preguntan por casas que ya no existen. Ninguno tiene frío. Ivenna va la última y les mira la cara uno por uno.'),
    effects: [{ type: 'wound', hero: 'random', n: 2 }, { type: 'world', text: 'Los muertos de la ribera han vuelto a casa. Ivenna sigue buscando.' }] },
  liturgia_written: { ...page('Por orden de llegada', 'liturgia-names', 'El ermitaño baja solo y vuelve con las rodillas blancas de cal. Ha borrado vuestros nombres de la losa. «El mío no sale», dice, y enseña los dedos despellejados.'),
    effects: [{ type: 'wound', hero: 'all', n: 1 }, { type: 'world', text: 'Bajo la ermita, Ivenna sigue cantando.' }] },
  ivenna_fire: { ...page('La última de la fila', 'inc-presence', 'Una mujer descalza se sienta junto a vuestro fuego sin pedir permiso. Lleva la túnica manchada hasta los codos. «He mirado a todos», dice Ivenna. «Ninguna era ella. ¿La habéis visto vosotros?».'), layout: 'encounter',
    choices: [
      { id: 'truth', label: 'Decirle que no va a volver', effects: [{ type: 'wound', hero: 'random', n: 1 }, { type: 'xp', n: 1 }], outcome: [{ text: 'Se levanta. Por un momento parece que va a gritar. Luego os arropa con la manta, de uno en uno, y se va por donde vino.' }] },
      { id: 'sister', label: 'Preguntarle cómo se llamaba su hermana', when: [{ flag: 'ivenna_sister' }], effects: [{ type: 'xp', n: 2 }, { type: 'world', text: 'Ivenna ha dejado de cantar. No recuerda el nombre de su hermana.' }], outcome: [{ text: 'Abre la boca. La cierra. Se queda así hasta que amanece, contando con los dedos nombres que no son.' }] },
      { id: 'lie', label: 'Señalar hacia el norte', effects: [{ type: 'gold', n: 40 }], outcome: [{ text: 'Os besa las manos y deja una bolsa en el suelo. Las monedas están ordenadas por fecha. La última es del año que viene.' }] },
    ] },
} satisfies CampaignBook['scenes']);
BLOOD_BOOK.scenes.liturgia_won.next = [{ to: 'liturgia_spilled', when: [{ flag: 'crimson_liturgy:spilled' }] }, { to: 'liturgia_silenced', when: [{ flag: 'crimson_liturgy:silenced' }] }];
BLOOD_BOOK.events.push({ id: 'ivenna_fire', at: 'camp', scene: 'ivenna_fire', when: [{ flag: 'crimson_liturgy:completed' }] });

chapter(BLOOD_BOOK, 'torre', 'hollow_sanctum', [.09,.39], ['liturgia'], [[.14,.55]],
  page('El atajo de la torre', 'inc-storm', 'El vigía lleva tres noches izando la misma bandera de rendición.'),
  page('El asedio de la Torre Quebrada', 'sanctum', 'Desviad hacia la torre la persecución. Mientras el sacerdote lleva al niño por la orilla opuesta, defended el estandarte y derrotad a la voz que da órdenes a los sitiadores.'),
  page('Un caballero sin sueño', 'lost', 'Alric desmonta para ayudar a un soldado herido. Esperáis una orden de ejecución. En cambio le ata una venda con los dientes, como hacía en Yitharn. Queda algo de él bajo el oro.'));

// The archive under the lighthouse (caldera_threshold, then caldera_archive). Three flags tell it: how they came down, how many registers came out, and whether Veyr fell.
chapter(BLOOD_BOOK, 'faro', 'caldera_threshold', [.91,.49], ['liturgia'], [[.54,.7],[.7,.67],[.8,.56]],
  { ...page('El faro del este', 'inc-presence', 'La luz del faro proyecta una sombra de mujer sobre cada puerta del valle.',
    'El farero lleva un mes sin comprar leña. «Me la suben de abajo», dice. En el cubo de las cenizas hay un trozo de papel. Pone: «y entonces él».'),
    choices: [
      { id: 'who', label: 'Preguntarle quién se la sube', effects: [{ type: 'flag', id: 'faro_reader' }, { type: 'xp', n: 1 }], outcome: [{ text: '«Un hombre muy alto. Le presté una novela. Me la devolvió al día siguiente, dentro de un cubo. Dijo que el final flojea».' }] },
      { id: 'blankets', label: 'Comprarle las mantas y mojarlas', effects: [{ type: 'gold', n: -10 }, { type: 'item', item: 'healing_potion', hero: 'random' }], outcome: [{ text: 'Os cobra diez monedas y no pregunta. Entre las mantas viene un frasco para las quemaduras. Está casi vacío. Era del farero de antes.' }] },
    ] },
  page('El archivo de Arrizon', 'archivo-shelves', 'Debajo del faro hay una cantera que se hundió en la lava. Debajo de la cantera, Arrizon guardó todo lo que no quería olvidar. Dejó a alguien encargado de recordarlo por él.',
    'Veyr se ha tomado en serio el encargo. Lee cada página y luego la quema, para que nadie la recuerde peor que él. Bajad los contrapesos, coged el elevador y sacad tres registros antes de que llegue al último estante.'),
  { ...page('La decimocuarta mano', 'inc-find', 'Uno de los registros es el diario de Arrizon. Tiene trece caligrafías distintas. La última hoja está en blanco.'),
    beats: [{ text: 'Uno de los registros es el diario de Arrizon. Tiene trece caligrafías distintas. La última hoja está en blanco.' },
      { text: 'Helena se la ofrece al niño. «¿Quieres que escriba por ti?». «Quiero que me sujetes la hoja». La pluma empieza a moverse antes de que él la apoye. El niño la suelta.' },
      { text: 'En el margen hay una nota para el farero. Pone: «Perdona lo de la novela».', when: [{ flag: 'faro_reader' }] }] });
BLOOD_BOOK.places.at(-1)!.reward = { heroes: { gold: 60, xp: 1 }, hollow: { xp: 2 } };
Object.assign(BLOOD_BOOK.scenes, {
  faro_whole: { ...page('Los cinco', 'archivo-shelves', 'Ponéis los cinco registros en fila junto al fuego. El sacerdote los aparta del fuego. Luego los cuenta y los vuelve a contar.',
    'Esa noche leéis en voz alta hasta quedaros sin voz. Son nombres. En algún pueblo del valle, un viejo se acuerda de cómo se llamaba su hermano.'),
    kicker: 'El archivo, entero', effects: [{ type: 'xp', n: 1 }, { type: 'gold', n: 20 }, { type: 'world', text: 'Los cinco registros de Arrizon están a salvo. En el valle hay gente que ha recordado a alguien.' }] },
  faro_saved: { ...page('Lo que cabía', 'archivo-fire', 'Hacéis una lista de lo que se quedó abajo. Sale corta, porque nadie recuerda qué ponía en los lomos.',
    'El niño abre un registro por la mitad y lee un nombre. Todos decís que os suena. Ninguno sabe de qué.'),
    kicker: 'El archivo, a medias', effects: [{ type: 'world', text: 'Parte del archivo de Arrizon ardió bajo el faro. Lo que se salvó viaja con la caravana.' }] },
  faro_lost: { ...page('Ceniza en los puños', 'archivo-fire', 'Salís al faro con las manos negras. El farero os da un cubo de agua y mira lo que traéis. Luego os da otro cubo.'), kicker: 'Derrota · El archivo de Arrizon',
    next: [{ to: 'faro_scraps', when: [{ flag: 'caldera_archive:partial' }] }, { to: 'faro_burnt' }] },
  faro_scraps: { ...page('La cubierta', 'inc-find', 'Del diario de Arrizon queda la cubierta de metal. Dentro se ha pegado una hoja, la última. En los márgenes han escrito trece manos distintas. Queda sitio para una más.'),
    effects: [{ type: 'wound', hero: 'random', n: 1 }, { type: 'world', text: 'El archivo de Arrizon ardió casi entero. Quedan la cubierta de su diario y una hoja.' }] },
  faro_burnt: { ...page('El último lector', 'archivo-fire', 'La luz del faro se vuelve naranja durante tres noches. A la cuarta, un niño del valle le pregunta a su madre cómo se llama ella. La madre tarda en contestar.'),
    effects: [{ type: 'wound', hero: 'all', n: 1 }, { type: 'world', text: 'El archivo de Arrizon ha ardido. Veyr es el único que lo recuerda.' }] },
  faro_loan: { ...page('Un préstamo', 'camp', 'Al despertar falta un registro. Al anochecer está otra vez en su sitio, un poco caliente. Alguien ha marcado con una hoja de laurel la página donde salís vosotros.'), layout: 'encounter',
    choices: [
      { id: 'read', label: 'Leer la página marcada', effects: [{ type: 'xp', n: 2 }, { type: 'wound', hero: 'random', n: 1 }], outcome: [{ text: 'Cuenta lo de esta mañana. Cuenta lo de ahora. La última línea está subrayada con la uña y todavía humea.' }] },
      { id: 'lend', label: 'Dejarle otro libro junto al fuego', effects: [{ type: 'item', item: 'healing_potion', hero: 'random' }, { type: 'world', text: 'Alguien muy alto sigue a la caravana. Devuelve lo que se le presta.' }], outcome: [{ text: 'Por la mañana no está. En su lugar hay un frasco y una nota: «Este sí me ha gustado».' }] },
      { id: 'warm', label: 'Preguntar en voz alta qué quiere', effects: [{ type: 'xp', n: 1 }], outcome: [{ text: 'Nadie contesta. En la oscuridad, muy lejos, alguien pasa una página.' }] },
    ] },
} satisfies CampaignBook['scenes']);
BLOOD_BOOK.scenes.faro_won.next = [{ to: 'faro_whole', when: [{ flag: 'caldera_archive:whole' }] }, { to: 'faro_saved' }];
BLOOD_BOOK.events.push({ id: 'faro_loan', at: 'camp', scene: 'faro_loan', when: [{ of: ['faro'], by: 'heroes' }, { not: { flag: 'caldera_archive:goal:keeper' } }] });

// The observatory on the lagoon (crucible_observatory, then crucible_chamber). Both outcomes are flags: how many cores came out, and how Vhar ended.
chapter(BLOOD_BOOK, 'crisol', 'crucible_observatory', [.92,.255], ['liturgia'], [[.54,.7],[.7,.67],[.8,.5],[.86,.37]],
  { ...page('Un par de guantes', 'inc-find', 'Llega un paquete sin remite. Dentro hay unos guantes de loza de la talla del niño. Helena los tira al río. A la mañana siguiente hay otro par, un poco más grande.',
    'El barquero de la laguna reconoce el lacre. Es de la Orden del Crisol, la que alquiló el observatorio. «Buscan aprendices con las manos enteras», dice. Mira las del niño y luego mira el agua.'),
    choices: [
      { id: 'who', label: 'Preguntarle a quién se llevaron', effects: [{ type: 'flag', id: 'crisol_receipt' }, { type: 'xp', n: 1 }], outcome: [{ text: '«A mi hijo. Vino un hombre muy educado y me dejó un recibo». Lo lleva plegado en la gorra. Pone: «Un aprendiz, en buen estado».' }] },
      { id: 'sell', label: 'Vender los guantes en el embarcadero', effects: [{ type: 'gold', n: 30 }], outcome: [{ text: 'Os dan treinta monedas y ninguna conversación. El comprador se cuenta los dedos antes de pagar.' }] },
    ] },
  page('El Pacto del Crisol', 'crisol-dome', 'Donde estuvo el telescopio, la Orden encendió un horno. Destila la niebla en cinco núcleos de vidrio y los manda a un crisol que cuelga bajo la roca.',
    'Asentad los núcleos en un alambique y sacadlos por el andén. Los que dejéis atrás bajarán sin vosotros. Abajo los espera Vhar. También él entró de aprendiz, con las manos enteras.'),
  { ...page('Treinta nombres', 'crisol-mist', 'Volvéis en la barca con una lista de treinta nombres. El barquero suelta el remo para leerla. La lee entera, despacio, y al llegar al final vuelve a empezar.'),
    beats: [{ text: 'Volvéis en la barca con una lista de treinta nombres. El barquero suelta el remo para leerla. La lee entera, despacio, y al llegar al final vuelve a empezar.' },
      { text: '«Este», dice, y pone el dedo en el diecisiete. Tiene la uña limpia. Se la ha lavado para el viaje.', when: [{ flag: 'crisol_receipt' }] },
      { text: 'En la popa tintinean los núcleos que sacasteis. Nadie sabe qué hacer con ellos. El niño les ha puesto una manta.', when: [{ flag: 'crucible_observatory:strong' }] }] });
BLOOD_BOOK.places.at(-1)!.reward = { heroes: { gold: 60, xp: 1 }, hollow: { xp: 2 } };
Object.assign(BLOOD_BOOK.scenes, {
  crisol_cold: { ...page('La noche más clara', 'crisol-dome', 'Sin humo, la cúpula se abre otra vez. El niño pasa la noche asomado al hueco del telescopio, que no tiene telescopio. Dice que se ve muy bien.',
    'Por la mañana hay un paquete junto al fuego. Está vacío.'),
    kicker: 'El crisol, frío', effects: [{ type: 'xp', n: 1 }, { type: 'world', text: 'El horno del observatorio se ha apagado. Sobre la laguna vuelven a verse las estrellas.' }] },
  crisol_dripped: { ...page('Tres días de verde', 'crisol-mist', 'La niebla amanece verde. Se mete en los sacos, en las botas y en el pan. El tercer día se levanta de golpe, como quien recuerda una cita.',
    'Todos tosen un polvo blanco muy fino. El sacerdote lo junta en un cuenco. Sale una taza.'),
    kicker: 'El crisol, demasiado tarde', effects: [{ type: 'wound', hero: 'all', n: 1 }, { type: 'world', text: 'Lo que goteó del crisol tiñó de verde la laguna durante tres días.' }] },
  crisol_lost: { ...page('Devuelta', 'crisol-mist', 'El barquero os recoge sin cobrar. Entre los remos ha encontrado un recibo. Pone: «Una expedición, usada. Se devuelve».'), kicker: 'Derrota · El Pacto del Crisol',
    next: [{ to: 'crisol_boiled', when: [{ flag: 'crucible_chamber:setback' }] }, { to: 'crisol_gloves' }] },
  crisol_boiled: { ...page('Una columna muy recta', 'crisol-well', 'Donde estaba el observatorio sube una columna de vapor. Los pastores ya la usan para saber la hora. Al anochecer dice el nombre completo del niño, con los dos apellidos. Él no se lo había contado a nadie.'),
    effects: [{ type: 'wound', hero: 'random', n: 2 }, { type: 'world', text: 'El crisol rompió a hervir. Una columna de vapor llama al niño por su nombre.' }] },
  crisol_gloves: { ...page('De vuestra talla', 'crisol-well', 'Os quitáis los guantes en la barca. Salen todos menos uno. Quien lo lleva puesto dice que no pasa nada, que está calentito.'),
    effects: [{ type: 'wound', hero: 'all', n: 1 }, { type: 'world', text: 'Vhar tiene apuntadas vuestras tallas. El crisol sigue encendido.' }] },
  crisol_apprentice: { ...page('El diecisiete', 'camp', 'Un muchacho se sienta a vuestro fuego y mete la mano dentro para colocar un leño. Es de loza hasta el codo. «Estaba en la lista», dice. «El diecisiete».',
    'El niño le enseña la llama azul. El muchacho la coge con dos dedos, como un huevo.'), layout: 'encounter',
    choices: [
      { id: 'stay', label: 'Hacerle sitio', effects: [{ type: 'xp', n: 1 }, { type: 'world', text: 'Un aprendiz de la Orden viaja con la caravana.' }], outcome: [{ text: 'Se queda. Cocina mal, pero nunca se quema.' }] },
      { id: 'father', label: 'Decirle que un barquero pregunta por él', when: [{ flag: 'crisol_receipt' }], effects: [{ type: 'xp', n: 2 }, { type: 'world', text: 'El hijo del barquero ha vuelto a la laguna.' }], outcome: [{ text: '«¿Sigue cobrando doble de noche?». Se marcha antes del alba. En el embarcadero hay un recibo nuevo clavado en un poste. «Un hijo. Recibido».' }] },
      { id: 'hurts', label: 'Preguntarle si duele', effects: [{ type: 'item', item: 'healing_potion', hero: 'random' }], outcome: [{ text: '«Cuando llueve». Os da el frasco que les repartían para las quemaduras. Está sin abrir. «A mí ya no me hace falta».' }] },
    ] },
} satisfies CampaignBook['scenes']);
BLOOD_BOOK.scenes.crisol_won.next = [{ to: 'crisol_dripped', when: [{ flag: 'crucible_chamber:costly' }] }, { to: 'crisol_cold', when: [{ flag: 'crucible_chamber:strong' }] }];
BLOOD_BOOK.events.push({ id: 'crisol_apprentice', at: 'camp', scene: 'crisol_apprentice', when: [{ of: ['crisol'], by: 'heroes' }] });

// The burning village and its bridge (cruce_1, then cruce_2). Sir Osric was called Tyrus, like the boy of Saradyn, and the ids keep that name for saved games. Flags tell how many got out, who led the assault and whether they went through.
chapter(BLOOD_BOOK, 'caladen', 'cruce_1', [.62,.545], ['liturgia'], [[.5,.69],[.57,.66]],
  { ...page('Humo sobre el puente', 'village', 'El barquero de la ribera ya no pasa a nadie. «En Caladen tenéis un puente bueno», dice. Mira el humo que sube por el norte y se corrige. «Teníais».',
    'El niño cuenta las columnas. Son dos. Al rato vuelve a contarlas y no dice nada.'),
    choices: [
      { id: 'who', label: 'Preguntar quién guarda el puente', effects: [{ type: 'flag', id: 'caladen_tyrus' }, { type: 'xp', n: 1 }], outcome: [{ text: '«Sir Osric. Pidió ese destino porque allí nunca pasaba nada. Lleva veinte años quejándose de que allí nunca pasa nada».' }] },
      { id: 'buckets', label: 'Comprarle los cubos de achicar', effects: [{ type: 'gold', n: -10 }, { type: 'item', item: 'healing_potion', hero: 'random' }], outcome: [{ text: 'Diez monedas por cuatro cubos y un frasco para las quemaduras. «¿Y la barca?», pregunta el niño. «La barca ya no hace falta achicarla», dice el barquero, y se sienta a mirar cómo se hunde.' }] },
    ] },
  page('El cruce de Caladen', 'caladen-village', 'Dos casas arden con gente dentro. Los goblins que las encendieron siguen atizándolas desde una peña, por turnos, como quien cuida un guiso. El río pasa por en medio y hay cuatro cubos.',
    'A quien saquéis, mandadlo al puente. Allí la guarnición es un panadero y algún primo suyo. Detrás está la ciudad, que duerme y no sabe nada.'),
  { ...page('El lado bueno', 'caladen-gate', 'Al salir el sol la gente de la aldea cruza el puente en dirección contraria. Quieren ver qué queda. Una mujer lleva bajo el brazo la puerta de su casa. Dice que es lo único que cerraba bien.'),
    beats: [{ text: 'Al salir el sol la gente de la aldea cruza el puente en dirección contraria. Quieren ver qué queda. Una mujer lleva bajo el brazo la puerta de su casa. Dice que es lo único que cerraba bien.' },
      { text: 'Sir Osric pide una silla. «Veinte años», dice. Cuando se la traen ya se ha dormido de pie.', when: [{ flag: 'caladen_tyrus' }] }] });
Object.assign(BLOOD_BOOK.scenes, {
  caladen_all: { ...page('Pasar lista', 'inc-pilgrims', 'El alcalde pasa lista en lo que era la plaza. Contestan todos. La pasa otra vez, más despacio, solo por oírlos.'),
    kicker: 'La aldea, entera', effects: [{ type: 'world', text: 'En Caladen no falta nadie. Las casas nuevas las están haciendo de piedra.' }] },
  caladen_some: { ...page('Pasar lista', 'inc-pilgrims', 'El alcalde pasa lista en lo que era la plaza. Cuando un nombre no contesta, espera un poco y sigue. Nadie le mete prisa.',
    'El último nombre es el suyo. También espera.'),
    kicker: 'La aldea, a medias', effects: [{ type: 'world', text: 'Caladen conserva el puente. En la aldea hay sillas de más.' }] },
  caladen_lost: { ...page('Río abajo', 'inc-deadcamp', 'Os recogen en la orilla, media legua más abajo, entre un cubo y la mitad de una puerta. El niño ha contado las horas. Dice que han sido pocas.'), kicker: 'Derrota · El cruce de Caladen',
    next: [{ to: 'caladen_baron', when: [{ flag: 'cruce_2:broken' }, { flag: 'cruce_2:leader:ilvar' }] }, { to: 'caladen_open', when: [{ flag: 'cruce_2:broken' }] }, { to: 'caladen_taken' }] },
  caladen_baron: { ...page('El nuevo inquilino', 'procession', 'El barón Zachareth entra en la ciudad a pie y sin levantar la voz. Pregunta a qué hora abre la panadería. A mediodía los notarios ya le han copiado las llaves.',
    'Por la noche se encienden todas las ventanas a la vez, y a la vez se apagan.'),
    effects: [{ type: 'xp', n: 1, to: 'hollow' }, { type: 'world', text: 'El barón Zachareth gobierna Caladen. La gente se acuesta cuando él lo dice.' }] },
  caladen_open: { ...page('Puerta de paso', 'inc-deadcamp', 'En la ciudad se despiertan con la puerta ya en el suelo. Alguien la ha usado de mesa y se ha dejado el desayuno a medias.'),
    effects: [{ type: 'wound', hero: 'random', n: 1 }, { type: 'world', text: 'Caladen no tiene puerta. Lo que pasa por el puente pasa sin llamar.' }] },
  caladen_taken: { ...page('Peaje', 'inc-deadcamp', 'Los goblins han puesto un peaje en el puente. Cobran una bota por persona. Ya tienen un montón bastante alto y casi ninguna es de la misma talla.'),
    effects: [{ type: 'wound', hero: 'random', n: 1 }, { type: 'world', text: 'En el puente de Caladen se paga una bota por cruzar.' }] },
} satisfies CampaignBook['scenes']);
BLOOD_BOOK.scenes.caladen_won.next = [{ to: 'caladen_all', when: [{ flag: 'cruce_1:saved:4' }] }, { to: 'caladen_some' }];

// The burning monastery. Its flags tell who left through the red door, whether Eliza fell, and whether Helena's hood was lifted.
const NO_HELENA = { flag: 'saradyn_monastery:shown:green' }, ELIZA_FELL = { flag: 'saradyn_monastery:goal:eliza' };
chapter(BLOOD_BOOK, 'abadia', 'saradyn_monastery', [.15,.14], ['torre','faro','crisol','caladen'], [[.29,.56],[.26,.36],[.32,.24]],
  page('La almenara negra', 'inc-deadcamp', 'Desde el castillo del este llega la señal de una muerte. Todas las ventanas de Saradyn se iluminan a la vez.',
    'De cerca no son las ventanas. Los monjes os abren sin preguntar quién sois. Llevan dos noches en la muralla y ya nadie quiere subir a hacer el relevo.'),
  page('Saradyn en llamas', 'llamas-capuchas', 'Helena reparte hábitos hasta vaciar el arcón. «El niño es el más bajo», avisa un monje. «Pues agachaos todos», dice ella. Fuera, una voz tranquila llama a Tyrus.',
    'Es el nombre del niño. Nunca os lo había dicho. En la cripta, una puerta roja da al aire libre. Buscad su llave y derribad a Lady Eliza. Sir Alric viene detrás, y tras él se hunde el suelo.'),
  { ...page('La letra pequeña', 'llamas-puerta'), beats: [
    { text: 'Hacéis lo que le habéis visto hacer a Alric. Golpeáis las columnas del pasillo hasta que el techo baja a cerrarlo. Al otro lado suena un puño contra la piedra, y luego otro, siempre en el mismo sitio.' },
    { text: 'Después se oye a Eliza dar una orden. El puño se para. No vuelve a sonar.' },
    { text: 'Helena espera a que salga el sol para sacar el testamento de debajo del hábito. «Hay que leer la letra pequeña», dice, y se lo da al niño, que es quien ve mejor.', when: [{ not: NO_HELENA }] },
    { text: 'Tyrus lleva algo rígido debajo del hábito. Es el testamento. Helena se lo había metido ahí al vestirlo, y no se lo dijo a nadie. «Pone que lea la letra pequeña», dice él. Está escrito por fuera, con la letra de ella.', when: [NO_HELENA] },
  ] }, true);
BLOOD_BOOK.scenes.abadia_won.effects = [{ type: 'world', text: 'Saradyn ha ardido hasta la cripta. Tyrus salió por la puerta roja.' }];
Object.assign(BLOOD_BOOK.scenes, {
  abadia_lost: { ...page('Más abajo', 'lastfire', 'El suelo cede otra vez y caéis a una cueva que no sale en ningún plano. Al fondo hay luz de día. Os contáis en voz alta, y falta la voz más aguda.'), kicker: 'Derrota · Saradyn en llamas',
    next: [{ to: 'abadia_taken', when: [{ flag: 'saradyn_monastery:taken' }] }, { to: 'abadia_hoods' }] },
  abadia_taken: { ...page('La mano', 'llamas-cripta'), beats: [
    { text: 'Lo último que visteis arriba fue a Tyrus, asomado al agujero con el brazo estirado hacia vosotros. No pedía ayuda. Os la estaba dando.' },
    { text: 'Una mano muy blanca le apartó el pelo de la frente. Luego cerró el puño y tiró.', when: [{ not: ELIZA_FELL }] },
    { text: 'Alric lo levantó con un solo brazo y esperó a que dejara de patalear. Luego echó a andar, con cuidado de no pisar los hábitos.', when: [ELIZA_FELL] },
  ], effects: [{ type: 'world', text: 'Saradyn ha ardido hasta la cripta. Los Farrow tienen a Tyrus.' }] },
  abadia_hoods: { ...page('Las capuchas', 'llamas-cripta', 'Esa noche alguien recorre la cripta con una vela y va levantando capuchas. Mira, y las vuelve a colocar como estaban. Con la última tarda un poco más.'),
    effects: [{ type: 'world', text: 'Saradyn ha ardido hasta la cripta. Los Farrow han encontrado a Tyrus.' }] },
} satisfies CampaignBook['scenes']);
