import type { CampaignBook, Scene, Route } from '../campaign-book';
import { ASHES_BOOK } from './ashes-book';

const regions = [
  { id: 'west', name: 'Los riscos de Saradyn', art: 'valley', x: 0, y: 0, w: .54, h: .54, text: 'Una hilera de almenaras une la torre con la abadía. Solo se encienden para anunciar una muerte en la casa Cathori.' },
  { id: 'ford', name: 'El vado de Kethiri', art: 'valley', x: .06, y: .4, w: .6, h: .6, text: 'En la posada del cruce se guarda una llave por cada casa que se llevó el río.' },
  { id: 'east', name: 'La orilla de los juramentos', art: 'valley', x: .42, y: 0, w: .58, h: .58, text: 'Los barqueros cobran doble por cruzar de noche. A veces vuelven con un pasajero más.' },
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
  page('La tinta de Arrizon', 'prologue-bells',
    'En la posada os pagan por custodiar un libro en blanco. Al sonar medianoche aparece una línea en la letra de vuestro huésped. «Si vuelvo a olvidar sus nombres, leedlos en voz alta».',
    'Arrizon, último erudito de Saradyn, ha enterrado a trece generaciones de amigos. Os presta su pluma. Cada lugar que recorráis devolverá una noche al libro. Podéis entrar en el recuerdo y salvar a quienes quedaron fuera de la historia.'),
  page('La última habitación', 'camp', 'Lográis sacar el registro de la tumba. En la posada, una joven rubia lo lee, sube corriendo y cambia de cuarto a un niño dormido. Al alba saldrá la caravana. Abrid Herederos de Sangre.'),
  page('Una copia al carbón', 'inc-deadcamp', 'El registro arde. Bajo la hoja arrancada queda la presión de una pluma. Un sacerdote la frota con carbón y reconoce el nombre del niño al que debe llevarse al alba. Su viaje empieza en Herederos de Sangre.'));

chapter(VIGIL_BOOK, 'memoria', 'drowned_forges', [.32,.56], [], [[.28,.68]],
  { ...page('El vado de las voces', 'inc-bridge', 'Hay dos bultos en el agua. Una bolsa de soldadas y un escriba que ya no puede gritar.'),
    choices: [
      { id: 'scribe', label: 'Tender la pértiga al escriba', effects: [{ type: 'flag', id: 'scribe' }, { type: 'xp', n: 1 }], outcome: [{ text: 'Tose agua y recita de memoria la contraseña de la torre.' }] },
      { id: 'pay', label: 'Recobrar la paga de las viudas', effects: [{ type: 'gold', n: 75 }], outcome: [{ text: 'Pagáis a las familias. Quedan setenta y cinco monedas para el camino.' }] },
    ] },
  page('Las ciénagas de Yitharn', 'forges', 'Merick Farrow manda a los magos de Kastellion por el fango. Al norte, su hermano Alric intenta la subida por cuarta vez. Mantened la distracción en las forjas hasta que pase la infantería.'),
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
  page('Anochecer', 'market', 'La última vela se apaga en la mesa del rincón. Una mujer de pelo rubio desliza la llave de un cuarto hacia un sacerdote. «Papá, si Helena se equivoca, habremos puesto a un niño en el camino de una vampira».',
    'Arriba, alguien ensaya una llama azul entre los dedos. Al alba, el sacerdote os ofrece sitio en su caravana. En el contrato figura una sola condición. Nadie debe preguntar al chico cómo se apellida.'),
  page('Una firma pendiente', 'ending-heroes', 'El niño firma con el nombre de su madre. La cera se abre por fin. Dentro del testamento hay un mapa de la capital y una orden de arresto firmada mañana por Sir Alric. El camino a la capital queda para el libro de conclusión.'),
  page('La tinta robada', 'ending-hollow', 'Eliza se lleva el sello y deja al niño con vida. Helena descubre por qué al intentar escribir su nombre. Cada letra aparece también en la palma de la vampira. La persecución continuará en el libro de conclusión.'));

chapter(BLOOD_BOOK, 'restos', 'cart_road', [.1,.84], [], [[.18,.79]],
  page('La cuesta del molino', 'inc-ambush', 'Un carro cae al río. En el pescante vacío hay marcas de dientes.'),
  page('De entre los restos', 'forest', 'La caravana se parte en dos. Escoltad el carro hasta el árbol hueco. En el fondo del arcón, bajo una capa de sal, viaja el único retrato de Ketyana.'),
  page('El muchacho de la llama', 'inc-find', 'El chico seca el retrato con fuego azul. «Ella cantaba fatal», dice. El sacerdote recoge del barro un broche que hace de llave. Lleva grabados un cuervo y dos islas.'));

chapter(BLOOD_BOOK, 'rellegar', 'rellegar_rest', [.44,.365], ['restos'], [[.28,.6],[.3,.46]],
  { ...page('La senda del cuervo', 'inc-path', 'Las brasas del campamento están calientes. Todos los durmientes respiran al compás.'),
    choices: [
      { id: 'bell', label: 'Tocar la campana de Helena', effects: [{ type: 'flag', id: 'bell' }, { type: 'wound', hero: 'random', n: 1 }], outcome: [{ text: 'Una flecha roza al campanero. Los cautivos despiertan y señalan una barca bajo el puente.' }] },
      { id: 'quiet', label: 'Pasar entre los carros', effects: [{ type: 'gold', n: 50 }], outcome: [{ text: 'Encontráis la caja de la escolta. El sueño continúa.' }] },
    ] },
  page('El reposo de Rellegar', 'camp', 'Seguid las dos calzadas entre las charcas. Encended las señales del viejo campamento y expulsad a Morvane del recinto amurallado antes de que la manada llegue al carro.'),
  page('Los nombres de los dormidos', 'inc-pilgrims', 'El sacerdote lee el registro de los viajeros. Una voz contesta a cada nombre, siempre desde la misma garganta. El niño rompe la lista por la mitad. Por primera vez oís llorar a dos personas distintas.'));

chapter(BLOOD_BOOK, 'acolito', 'saradyn_isle', [.75,.41], ['restos'], [[.32,.72],[.53,.69],[.66,.68],[.74,.56]],
  page('La escalera del agua', 'inc-bridge', 'El puente termina en el aire. Bajo él, un arroyo cae hacia las nubes.'),
  page('El acólito de Saradyn', 'sanctum', 'El acólito escondió las dos mitades de su plegaria a ambos lados del remanso. Activad los sellos, bajad la escalera y detened a Ilvar en la entrada de la cripta.'),
  page('Lo que aprende un hijo', 'prologue-ember', 'El acólito entrega al chico la plegaria. La lee al revés, como le enseñó la mujer de la posada. Por un instante la voz de Eliza deja de sonar en su cabeza. «Otra vez», pide. «Quiero saber cómo suena la mía».'));
BLOOD_BOOK.routes.push({ id: 'boat', to: 'acolito', name: 'La barca de los cautivos', rumour: 'El barquero os debe un favor.', when: [{ flag: 'bell' }], path: [[.39,.8],[.62,.55]], stops: [] });

chapter(BLOOD_BOOK, 'kethiri', 'ingot_galleries', [.44,.64], ['rellegar','acolito'], [[.31,.71]],
  page('La sangre hablará', 'inc-ruins', 'Una gota de sangre del niño corre hacia el norte por una losa inclinada al sur.'),
  page('Ruinas de Kethiri', 'mines', 'Bajo la ciudad hay una veta de metal vivo. La usaron para fabricar el sello de los Cathori. Acompañad al guía por las galerías y cerrad el paso a quienes siguen el rastro.'),
  page('Los dos mandatos', 'vault', 'Una inscripción ordena proteger al heredero. La otra exige obedecer al portador del sello. Eliza necesita que ambas órdenes recaigan sobre la misma persona. Helena propone separar al portador del niño.'));

chapter(BLOOD_BOOK, 'torre', 'hollow_sanctum', [.09,.39], ['kethiri'], [[.14,.55]],
  page('El atajo de la torre', 'inc-storm', 'El vigía lleva tres noches izando la misma bandera de rendición.'),
  page('El asedio de la Torre Quebrada', 'sanctum', 'Desviad hacia la torre la persecución. Mientras el sacerdote lleva al niño por la orilla opuesta, defended el estandarte y derrotad a la voz que da órdenes a los sitiadores.'),
  page('Un caballero sin sueño', 'lost', 'Alric desmonta para ayudar a un soldado herido. Esperáis una orden de ejecución. En cambio le ata una venda con los dientes, como hacía en Yitharn. Queda algo de él bajo el oro.'));

chapter(BLOOD_BOOK, 'faro', 'casting_channel', [.91,.49], ['kethiri'], [[.54,.7],[.7,.67],[.8,.56]],
  page('El faro del este', 'inc-presence', 'La luz del faro proyecta una sombra de mujer sobre cada puerta del valle.'),
  page('El archivo de Arrizon', 'foundry', 'Los fundidores van a vaciar la matriz del testamento en el canal. Cerrad las compuertas y alcanzad el crisol antes de que puedan imprimir un segundo sello.'),
  page('La decimocuarta mano', 'inc-find', 'Encontráis trece caligrafías distintas en el diario de Arrizon. La última hoja está en blanco. Helena se la ofrece al niño para que escriba lo que quiere hacer con su herencia.'));

chapter(BLOOD_BOOK, 'abadia', 'crypt_of_ashes', [.15,.14], ['torre','faro'], [[.29,.56],[.26,.36],[.32,.24]],
  page('La almenara negra', 'inc-deadcamp', 'Desde el castillo del este llega la señal de una muerte. Todas las ventanas de la abadía se iluminan a la vez.'),
  page('Saradyn en llamas', 'lastfire', 'La vampira ha prendido fuego al archivo. El niño entra por voluntad propia, con la hoja de Arrizon bajo la camisa. Abrid la reja y derribad al guardián de la cripta antes de que arda el altar.'),
  page('La letra pequeña', 'procession', 'Helena apoya el pergamino sobre el altar. Eliza espera al otro lado de las llamas. Merick intenta detener a su esposa y Alric, por primera vez desde la noche del cáliz, desobedece una orden. Baja la espada.'), true);
