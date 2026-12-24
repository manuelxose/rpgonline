import { withSettings, type CampaignBook, type CampaignSettings, type Condition, type Route, type Scene, type Stop, type TravelIcon, type Victor } from '../campaign-book';
import settings from './catalog/campaign.json';
import { ASHES_CHAPTER_1, CHAPTER_1_SHOPS, CHAPTER_1_SHORTAGE, CHAPTER_1_STAGING as STAGING } from './ashes-chapter-1';

// Borrador: la trama definitiva sustituirá estos textos. La estructura (ramas, rutas, iconos) es la de MISIONES §4.
// Las coordenadas van de 0 a 1 sobre la ilustración del mapa (art/campaign/source/world-map.png).
const ACT1 = ['i1', 'i2', 'i3'];
const ACT2 = ['ii1a', 'ii1b', 'ii2a', 'ii2b', 'ii3a', 'ii3b'];
const afterInterlude: Condition = { of: ['intA', 'intB'], min: 1 };
const branch = (m: string, by: Victor): Condition[] => [afterInterlude, { of: [m], by }];
const finale = (by: Victor): Condition[] => [{ of: ACT2, min: 3 }, { of: ACT2, min: 2, by }];
const on = (...icons: TravelIcon[]): Stop[] => icons.map((icon) => ({ icon }));
const briefing = (title: string, art: string, ambience: Scene['ambience'], ...text: string[]): Scene =>
  ({ title, art, ambience, layout: 'plate', beats: text.map((t) => ({ text: t })) });

// Roads painted on the map, shared by the routes that use them.
// They all leave by the gate, and none crosses the walls or the falls.
const GATE: Route['path'] = [[0.468, 0.502]];
const WEST: Route['path'] = [...GATE, [0.45, 0.515], [0.415, 0.533], [0.375, 0.543], [0.335, 0.535]];
const NORTH: Route['path'] = [...WEST, [0.303, 0.505], [0.284, 0.43], [0.292, 0.345], [0.33, 0.292], [0.385, 0.28], [0.435, 0.265], [0.44, 0.235], [0.413, 0.2], [0.388, 0.176]];
const BANK: Route['path'] = [...GATE, [0.505, 0.508], [0.56, 0.505], [0.602, 0.475], [0.632, 0.447]];
const EAST: Route['path'] = [...BANK, [0.655, 0.438], [0.695, 0.43], [0.735, 0.437], [0.775, 0.455]];

const WRITTEN: CampaignBook = {
  id: 'ashes',
  title: 'La Campaña de las Cenizas',
  hub: 'brasal',
  prologue: 'prologue',
  epilogue: { heroes: 'won', hollow: 'lost' },
  ending: { heroes: 'ending_heroes', hollow: 'ending_hollow' },
  shops: CHAPTER_1_SHOPS,
  shortage: CHAPTER_1_SHORTAGE,

  regions: [
    { id: 'brasal', name: 'Brasal y la Colina Hueca', art: 'region-brasal', x: 0.23, y: 0.27, w: 0.5, h: 0.5,
      text: 'Pizarra, humo y campanas. El pueblo vive de lo que arranca a la colina, y la colina está vacía por dentro.' },
    { id: 'calderas', name: 'Los Montes de las Calderas', art: 'region-calderas', x: 0.15, y: 0, w: 0.64, h: 0.64,
      text: 'Chimeneas excavadas en la roca. Los antiguos fundían aquí con el calor del Ascua; ahora solo baja agua negra.' },
    { id: 'marjal', name: 'El Marjal de los Ahogados', art: 'region-marjal', x: 0.44, y: 0.19, w: 0.56, h: 0.56,
      text: 'Un lago que crece cada año. Bajo la superficie siguen en pie los campanarios.' },
    { id: 'bosque', name: 'El Bosque de Ceniza Fría', art: 'region-bosque', x: 0, y: 0.14, w: 0.66, h: 0.66,
      text: 'Robles más viejos que los mapas. El gris empezó en el centro y avanza hacia el camino.' },
  ],

  places: [
    { id: 'brasal', kind: 'town', name: 'Brasal', region: 'brasal', x: 0.465, y: 0.478, art: 'market', scene: 'market' },

    { id: 'crypt', kind: 'mission', act: 0, name: 'La Cripta de las Cenizas', region: 'brasal', x: 0.505, y: 0.57, mapId: 'crypt_of_ashes', art: 'crypt',
      scene: 'crypt', reward: { heroes: { gold: 25 } }, won: 'crypt_won', lost: 'crypt_lost', withdrew: 'c1_retreat',
      // what the party did in Chapter I (docs/narrative, encounters.md#crypt); a book saved before it has no plan and plays the crypt as it was
      odds: [
        ...['plan_relief', 'plan_seal', 'plan_truth', 'plan_steel'].map((flag) => ({ when: [{ flag }], flags: { stair: 1 }, still: 'e1_hollow_guard', note: 'stairOpen' as const })),
        { when: [{ flag: 'plan_relief' }], flags: { relief: 1 }, note: 'reliefKnown' },
        { when: [{ flag: 'stair_scouted' }], scouted: 'hall', note: 'hallKnown' },
        { when: [{ flag: 'rope_answered' }], flags: { bell: 1 }, note: 'bellPromised' },
      ] },

    // Chapter I: fought from their own page of the story (content/ashes-chapter-1.ts)
    { id: 'c1_e1', kind: 'skirmish', act: 0, name: 'La Cuesta de la Puerta', region: 'brasal', x: 0.465, y: 0.478, mapId: 'c1_e1', art: 'inc-presence', scene: 'c1_e1' },
    { id: 'c1_e2', kind: 'skirmish', act: 0, name: 'Los perros vuelven', region: 'brasal', x: 0.465, y: 0.478, mapId: 'c1_e2', art: 'village', scene: 'c1_e2',
      odds: [{ when: [{ flag: 'streets_saved' }], flags: { shut: 1 } }, { when: [{ flag: 'market_saved' }], flags: { shut: 2 } }, { when: [{ flag: 'hounds_thinned' }], flags: { calm: 1 } }] },
    { id: 'c1_e3', kind: 'skirmish', act: 0, name: 'La galería del Siete', region: 'brasal', x: 0.465, y: 0.478, mapId: 'c1_e3', art: 'mines', scene: 'c1_e3' },
    { id: 'c1_e4', kind: 'skirmish', act: 0, name: 'Las tres calles', region: 'brasal', x: 0.465, y: 0.478, mapId: 'c1_e4', art: 'village', scene: 'c1_e4',
      odds: [{ when: [{ flag: 'streets_saved' }], rounds: 2 }, { when: [{ flag: 'town_knows' }, { not: { flag: 'streets_saved' } }], rounds: 2 },
        { when: [{ flag: 'crypt_retreat' }], without: ['e2_hollow_guard', 'e3_hollow_guard'] }] },

    { id: 'i1', kind: 'mission', act: 1, name: 'Las Forjas Anegadas', region: 'calderas', x: 0.505, y: 0.155, mapId: 'drowned_forges', art: 'forges',
      requires: [{ of: ['crypt'] }], scene: 'forges', reward: { heroes: { relic: 'last_flame_hammer' }, hollow: { relic: 'anvil_chain' } }, won: 'forges_won', lost: 'forges_lost' },
    { id: 'i2', kind: 'mission', act: 1, name: 'El Santuario Hueco', region: 'marjal', x: 0.875, y: 0.375, mapId: 'hollow_sanctum', art: 'sanctum',
      requires: [{ of: ['crypt'] }], scene: 'sanctum', reward: { heroes: { relic: 'choir_lamp' }, hollow: { relic: 'seradyn_veil' } }, won: 'sanctum_won', lost: 'sanctum_lost' },
    { id: 'i3', kind: 'mission', act: 1, name: 'El Bosque de Ceniza Fría', region: 'bosque', x: 0.165, y: 0.43, mapId: 'cart_road', art: 'forest',
      requires: [{ of: ['crypt'] }], scene: 'forest', reward: { heroes: { gold: 50 }, hollow: { xp: 1 } } },

    { id: 'intA', kind: 'mission', act: 2, interlude: true, name: 'La Bóveda del Relicario', region: 'brasal', x: 0.375, y: 0.56, art: 'vault',
      requires: [{ of: ACT1 }, { of: ACT1, min: 2, by: 'heroes' }], mapId: 'relic_vault', scene: 'vault', reward: { heroes: { relic: 'first_ember' }, hollow: { relic: 'first_ember' } } },
    { id: 'intB', kind: 'mission', act: 2, interlude: true, name: 'La Brecha de Brasal', region: 'brasal', x: 0.5, y: 0.7, art: 'breach',
      requires: [{ of: ACT1 }, { of: ACT1, min: 2, by: 'hollow' }], mapId: 'brasal_breach', scene: 'breach', reward: { heroes: { relic: 'first_ember' }, hollow: { relic: 'first_ember' } } },

    { id: 'ii1a', kind: 'mission', act: 2, name: 'Las Minas del Lingote', region: 'calderas', x: 0.235, y: 0.125, art: 'mines', mapId: 'ingot_galleries', requires: branch('i1', 'heroes'), scene: 'mines', reward: { heroes: { gold: 50 }, hollow: { xp: 1 } } },
    { id: 'ii1b', kind: 'mission', act: 2, name: 'La Fundición Desatada', region: 'calderas', x: 0.725, y: 0.15, art: 'foundry', requires: branch('i1', 'hollow'), mapId: 'casting_channel', scene: 'foundry', reward: { heroes: { relic: 'pocket_anvil' }, hollow: { relic: 'slag_heart' } } },
    { id: 'ii2a', kind: 'mission', act: 2, name: 'El Scriptorium Sumergido', region: 'marjal', x: 0.917, y: 0.255, art: 'scriptorium', mapId: 'drowned_archives', requires: branch('i2', 'heroes'), scene: 'scriptorium', reward: { heroes: { relic: 'veiled_mirror' }, hollow: { relic: 'seradyn_veil' } } },
    { id: 'ii2b', kind: 'mission', act: 2, name: 'La Procesión de los Huecos', region: 'marjal', x: 0.82, y: 0.695, art: 'procession', mapId: 'procession_causeway', requires: branch('i2', 'hollow'), scene: 'procession', reward: { heroes: { gold: 50 }, hollow: { xp: 1 } } },
    { id: 'ii3a', kind: 'mission', act: 2, name: 'La Torre del Vigía', mapId: 'outer_stair', region: 'bosque', x: 0.118, y: 0.19, art: 'watchtower', requires: branch('i3', 'heroes'), scene: 'watchtower', reward: { heroes: { relic: 'watcher_eye' }, hollow: { relic: 'ash_quill' } } },
    { id: 'ii3b', kind: 'mission', act: 2, name: 'El Puente de Raíces', mapId: 'root_gully', region: 'bosque', x: 0.165, y: 0.695, art: 'rootbridge', requires: branch('i3', 'hollow'), scene: 'rootbridge', reward: { heroes: { relic: 'white_ash_seed' }, hollow: { relic: 'morvane_sickle' } } },

    { id: 'torre', kind: 'mission', act: 2, name: 'La Torre Celestial', region: 'calderas', x: 0.668, y: 0.305, art: 'siege', mapId: 'broken_tower',
      requires: [afterInterlude], scene: 'siege', reward: { heroes: { gold: 50 }, hollow: { xp: 1 } }, spoils: { felled_alric: { relic: 'tower_shield' } }, held: [{ round: 6, gold: 25 }, { round: 7, gold: 50 }], won: 'siege_won', lost: 'siege_lost' },

    { id: 'finA', kind: 'mission', act: 3, name: 'El Último Fuego', region: 'brasal', x: 0.65, y: 0.75, art: 'lastfire', requires: finale('heroes'), finale: true, scene: 'lastfire', mapId: 'last_descent' },
    { id: 'finB', kind: 'mission', act: 3, name: 'El Trono Vacío', region: 'brasal', x: 0.458, y: 0.4, art: 'throne', requires: finale('hollow'), finale: true, scene: 'throne', mapId: 'ashen_city' },

    { id: 'village', kind: 'landmark', name: 'Vallegrís', region: 'bosque', x: 0.295, y: 0.585, art: 'village', scene: 'village' },
    { id: 'lions', kind: 'landmark', name: 'El Paso de los Leones', region: 'calderas', x: 0.572, y: 0.3, art: 'inc-path', scene: 'lions' },
    { id: 'fort', kind: 'landmark', name: 'El Fuerte del Peaje', region: 'brasal', x: 0.63, y: 0.83, art: 'inc-ruins', scene: 'market' },
  ],

  routes: [
    { id: 'crypt', to: 'crypt', name: 'La escalera del cementerio', rumour: 'Está a la vista del pueblo. Nadie ha vuelto a poner flores.', stops: [], path: [...GATE, [0.485, 0.528]] },
    { id: 'intA', to: 'intA', name: 'El mausoleo viejo', rumour: 'Una puerta que no estaba ayer.', stops: [], path: [...GATE, [0.45, 0.515], [0.415, 0.533]] },
    { id: 'intB', to: 'intB', name: 'La grieta', rumour: 'Se oye desde las casas.', stops: [], path: [...GATE, [0.485, 0.528], [0.468, 0.6], [0.475, 0.65]] },
    { id: 'finA', to: 'finA', name: 'La bajada del fuerte', rumour: 'Todos los caminos acaban debajo de Brasal.', stops: [], path: [...GATE, [0.485, 0.528], [0.468, 0.6], [0.45, 0.7], [0.55, 0.78]] },
    { id: 'finB', to: 'finB', name: 'La plaza', rumour: 'No hay que andar mucho. Eso es lo peor.', stops: [], path: [] },

    { id: 'calderas', to: 'i1', name: 'El camino de las Calderas', rumour: 'Los mineros lo usaban a diario. Ventisca en lo alto y chimeneas que nadie atiende.',
      stops: [{ icon: 'road' }, { scene: 'calderas' }, { icon: 'mountain' }], path: [...NORTH, [0.405, 0.152], [0.45, 0.165]] },
    { id: 'lions', to: 'i1', name: 'El Paso de los Leones', rumour: 'Más corto, si la escalera aguanta. No sale en ningún mapa de Brasal.', when: [{ flag: 'lions' }],
      stops: [{ scene: 'lions' }], path: [...BANK, [0.632, 0.4], [0.625, 0.352], [0.6, 0.318], [0.572, 0.3], [0.552, 0.255], [0.532, 0.2]] },
    { id: 'ii1a', to: 'ii1a', name: 'El camino de los vagones', rumour: 'Los raíles siguen puestos.', stops: on('road', 'mountain'), path: [...NORTH, [0.34, 0.165], [0.29, 0.15]] },
    { id: 'ii1b', to: 'ii1b', name: 'La senda de la escoria', rumour: 'De noche se ve el camino sin farol.', stops: on('road', 'mountain'), path: [...EAST.slice(0, -1), [0.728, 0.385], [0.715, 0.32], [0.735, 0.255], [0.728, 0.2]] },

    { id: 'salto', to: 'torre', name: 'La subida del Salto', rumour: 'Suben carros vacíos y bajan llenos de gente. Desde anoche no baja ninguno.', stops: on('road', 'water', 'mountain'), path: [...BANK, [0.632, 0.4], [0.644, 0.352]] },

    { id: 'i2', to: 'i2', name: 'El puente y la calzada', rumour: 'Piedra firme hasta el agua. Después, lo que quiera el barquero.',
      stops: [{ icon: 'road' }, { icon: 'water' }, { scene: 'ferry' }, { icon: 'road' }], path: [...EAST, [0.815, 0.45], [0.85, 0.425]] },
    { id: 'ii2a', to: 'ii2a', name: 'La barca del norte', rumour: 'El barquero no baja de la barca al llegar.', stops: on('road', 'water', 'road'), path: [...EAST, [0.79, 0.4], [0.83, 0.31], [0.875, 0.275]] },
    { id: 'ii2b', to: 'ii2b', name: 'La calzada de las piedras', rumour: 'Hay huellas, y todas van hacia Brasal.', stops: on('road', 'water', 'road'), path: [...EAST, [0.795, 0.505], [0.84, 0.55], [0.883, 0.605], [0.86, 0.66]] },

    { id: 'i3', to: 'i3', name: 'El camino de la leña', rumour: 'Los carros salen de día y vuelven de día. Los que vuelven.',
      stops: [{ icon: 'road' }, { scene: 'border' }, { icon: 'forest' }, { scene: 'village' }, { icon: 'forest' }], path: [...WEST, [0.31, 0.57], [0.295, 0.585], [0.245, 0.555], [0.205, 0.49]] },
    { id: 'ii3a', to: 'ii3a', name: 'La cresta', rumour: 'Alguien ha encendido el fuego de la torre.', stops: on('road', 'forest', 'forest'), path: [...WEST, [0.303, 0.505], [0.25, 0.44], [0.205, 0.36], [0.155, 0.28]] },
    { id: 'ii3b', to: 'ii3b', name: 'El barranco', rumour: 'El puente que hay no lo ha hecho nadie.', stops: on('road', 'forest', 'forest'), path: [...WEST, [0.31, 0.57], [0.295, 0.62], [0.265, 0.68], [0.22, 0.7]] },
  ],

  characters: {
    kael: { name: 'Kael', role: 'Guardián', art: 'who-kael' },
    sylra: { name: 'Sylra', role: 'Exploradora', art: 'who-sylra' },
    eldric: { name: 'Eldric', role: 'Arcanista', art: 'who-eldric' },
    maelis: { name: 'Maelis', role: 'Sacerdotisa', art: 'who-maelis' },
    silvia: { name: 'Silvia', role: 'Hechicera de la marea', art: 'who-silvia' },
    oda: { name: 'Oda', role: 'Buhonera', art: 'who-oda' },
    ferryman: { name: 'El barquero', role: 'No ha dicho su nombre', art: 'who-ferryman' },
    mirna: { name: 'Mirna', role: 'Campanera de Vallegrís', art: 'who-mirna' },
    tadeo: { name: 'Hermano Tadeo', role: 'Guía de peregrinos', art: 'who-tadeo' },
    garran: { name: 'Garrán', role: 'Maestra del mercado', art: 'who-garran' },
    bastian: { name: 'Bastián Arce', role: 'Fiel del Fuero', art: 'who-bastian' },
    noa: { name: 'Noa', role: 'Lamparera del Siete', art: 'who-noa' },
    lope: { name: 'Lope', role: 'Nieto del campanero', art: 'who-lope' },
    tiso: { name: 'Tiso', role: 'Montero viejo', art: 'who-tiso' },
    jimena: { name: 'Jimena', role: 'Capataz del Siete', art: 'who-jimena' },
    candela: { name: 'Candela', role: 'Cerera', art: 'who-candela' },
    anselmo: { name: 'Anselmo Cañas', role: 'Campanero', art: 'who-anselmo' },
    varkhul: { name: 'Varkhul', role: 'Señor de las Cenizas', art: 'who-varkhul' },
    portero: { name: 'El portero', role: 'Guardia de la Puerta', art: 'who-portero' },
    elias: { name: 'Elías', role: 'El más viejo del Siete', art: 'who-elias' },
    hueco: { name: 'Una voz', role: 'Detrás de la puerta', art: 'who-hueco' },
  },

  scenes: {
    // ---------------------------------------------------------------- prologue
    prologue: {
      title: 'El Ascua Primera', kicker: 'Prólogo', layout: 'panorama', art: 'prologue-ember', ambience: 'cavern', ...STAGING['prologue'],
      beats: [
        { text: 'Bajo el pueblo minero de Brasal arde el Ascua Primera, el último rescoldo de un dios del fuego que murió antes de que hubiera reyes.' },
        { text: 'El Hueco es un hambre sin cuerpo. Lleva siglos royendo la piedra para apagarla y ocupar su sitio.' },
        { text: 'Y ha empezado a hablar con la voz de sus guardianes.', shot: 1 },
      ],
      next: [{ to: 'c1_lead' }],
    },
    prologue_bells: {
      title: 'Las campanas', kicker: 'Prólogo', layout: 'panorama', art: 'prologue-bells', ambience: 'wind', ...STAGING['prologue_bells'],
      beats: [
        { text: 'Esta noche las campanas de Brasal han sonado solas.' },
        { text: 'El campanero lleva tres inviernos muerto. Nadie en la plaza ha querido mirar hacia la torre.' },
        { text: 'Cuatro forasteros han preguntado por la escalera del cementerio. Sois vosotros.', shot: 1 },
      ],
      // a book saved here before Chapter I existed goes on to the map, as it always did
      next: ['lead_shown', 'lead_hidden'].map((flag) => ({ to: 'c1_square', when: [{ flag }] })),
    },
    ...ASHES_CHAPTER_1,

    // ---------------------------------------------------------------- chapters
    act1: { title: 'Tres caminos', kicker: 'Acto primero', layout: 'chapter', art: 'chapter-1', ambience: 'wind', ...STAGING['act1'],
      beats: [{ text: 'La cripta era solo la primera puerta. El Hueco tira de Brasal desde tres sitios a la vez: las calderas, el lago y el bosque.' }, { text: 'Se puede ir a los tres. No se puede llegar a tiempo a todos.' }] },
    interlude: { title: 'Lo que hay debajo', kicker: 'Interludio', layout: 'chapter', art: 'chapter-2', ambience: 'cavern',
      beats: [{ text: 'Los tres caminos están andados. Lo ganado y lo perdido pesa igual en la balanza, y la balanza está bajo el pueblo.' }],
      next: [{ to: 'interlude_light', when: [{ of: ACT1, min: 2, by: 'heroes' }] }, { to: 'interlude_dark' }] },
    interlude_light: { title: 'Una puerta que no estaba', kicker: 'Interludio', layout: 'panorama', art: 'won', ambience: 'wind',
      beats: [{ text: 'Al volver, el mausoleo viejo está abierto. Dentro hay polvo de siglos y una sola fila de pisadas, que entran.' }] },
    interlude_dark: { title: 'La calle se abre', kicker: 'Interludio', layout: 'panorama', art: 'lost', ambience: 'cavern',
      beats: [{ text: 'Brasal os recibe con cubos de agua y las puertas arrancadas. La calle mayor se ha partido por la mitad y desde abajo llega una voz conocida.' }] },
    act2: { title: 'La mano se cierra', kicker: 'Acto segundo', layout: 'chapter', art: 'chapter-3', ambience: 'wind',
      beats: [{ text: 'Cada victoria ha abierto un camino nuevo. Cada derrota, también.' }] },
    act3: { title: 'Debajo de todo', kicker: 'Final', layout: 'chapter', art: 'chapter-4', ambience: 'cavern',
      beats: [{ text: 'No quedan caminos que salgan de Brasal. Solo uno que baja.' }] },

    // ---------------------------------------------------------------- briefings
    crypt: { ...briefing('La Cripta de las Cenizas', 'crypt', 'cavern', 'Los nichos están abiertos desde dentro.', 'En el fondo, Varkhul vigila un fuego que ya no es suyo. Fue el mejor de los guardianes. Por eso fue el primero.'), ...STAGING['crypt'] },
    forges: briefing('Las Forjas Anegadas', 'forges', 'water', 'El agua ha subido hasta las calderas. Algo bajo la superficie sigue avivando el fuego.', 'Se oye un martillo. Da siempre los mismos siete golpes.'),
    sanctum: briefing('El Santuario Hueco', 'sanctum', 'wind', 'Los penitentes rezan de cara a la pared. Ninguno respira.', 'Una mujer canta en el ábside. La canción no tiene palabras, pero todos entendéis lo que pide.'),
    forest: briefing('El Bosque de Ceniza Fría', 'forest', 'forest', 'Los árboles están grises hasta la raíz. Si se tocan, se deshacen.', 'El carro de Brasal sigue en el camino, con el farol encendido.'),
    vault: briefing('La Bóveda del Relicario', 'vault', 'cavern', 'Las victorias abren una puerta que nadie había visto: la bóveda donde se guardan las reliquias de los guardianes.'),
    breach: briefing('La Brecha de Brasal', 'breach', 'cavern', 'El suelo del pueblo se abre en fisuras. El Hueco ya no espera abajo.'),
    mines: briefing('Las Minas del Lingote', 'mines', 'cavern', 'Con las forjas a salvo, el rastro lleva a las galerías donde se fundía el primer lingote.'),
    foundry: briefing('La Fundición Desatada', 'foundry', 'cavern', 'El metal fundido corre por los canales sin que nadie lo guíe.'),
    scriptorium: briefing('El Scriptorium Sumergido', 'scriptorium', 'water', 'Los archivos del santuario guardan el nombre verdadero del Hueco, si el agua no lo ha borrado.'),
    procession: briefing('La Procesión de los Huecos', 'procession', 'wind', 'Los penitentes se han puesto en marcha. Caminan hacia Brasal.'),
    watchtower: briefing('La Torre del Vigía', 'watchtower', 'wind', 'Desde la torre se ve todo el valle. Alguien ha encendido su fuego.'),
    rootbridge: briefing('El Puente de Raíces', 'rootbridge', 'forest', 'Morvane ha tendido un puente de raíces sobre el barranco. Y sigue creciendo.'),
    siege: briefing('El asedio de la Torre Celestial', 'siege', 'water', 'La torre guarda la única salida del valle, y en ella quedan cuarenta guardias. Los que vienen por la pradera son muchos más.', 'La armería está abierta. En la barbacana, tres palancas mueven tres puertas, y una está detrás de la cascada. Nadie recuerda cuál mueve cuál.', 'Los cuernos ya suenan arriba, junto al agua. Aguantad hasta la última campanada.'),
    lastfire: briefing('El Último Fuego', 'lastfire', 'cavern', 'El Ascua Primera aún arde. Bajáis a protegerla por última vez.'),
    throne: briefing('El Trono Vacío', 'throne', 'wind', 'Brasal es ceniza. En el centro de la plaza espera un trono, y nadie sentado en él.'),

    // ---------------------------------------------------------------- epilogues
    won: { title: 'La luz aguanta', kicker: 'Epílogo', layout: 'panorama', art: 'won', ambience: 'wind',
      beats: [{ text: 'Salís cuando empieza a clarear. Nadie lo dice en voz alta, pero esta vez el Hueco ha tenido que retroceder.' }] },
    lost: { title: 'El camino de vuelta', kicker: 'Epílogo', layout: 'panorama', art: 'lost', ambience: 'wind',
      beats: [{ text: 'Os arrastráis unos a otros hasta el camino. Detrás, la puerta respira.' }, { text: 'La campaña sigue. El Hueco también.' }] },
    siege_won: { title: 'La última campanada', kicker: 'Epílogo', layout: 'panorama', art: 'siege', ambience: 'water',
      beats: [{ text: 'El último carro dobla la curva del paso cuando la campana calla. Nadie vitorea. Hay que contar a los que faltan.' }, { text: 'La torre ha perdido otra planta. Sigue en pie.' }],
      effects: [{ type: 'world', text: 'La Torre Celestial resistió el asedio. Los del valle tuvieron tiempo de irse.' }] },
    siege_lost: { title: 'El paso abierto', kicker: 'Epílogo', layout: 'panorama', art: 'siege', ambience: 'water',
      beats: [{ text: 'La columna no se detiene a rematar a nadie. Pasa entre vosotros y sigue cuesta abajo, detrás de los carros.' }, { text: 'Cuando baja el polvo, la cascada es lo único que se oye.' }],
      effects: [{ type: 'world', text: 'La Torre Celestial cayó. La columna del Hueco salió por la puerta de abajo, detrás de los carros.' }] },
    siege_guests: { title: 'Los del carro', kicker: 'Días después', layout: 'dialogue', art: 'market', ambience: 'market',
      beats: [{ text: 'Una familia espera junto al puesto de Garrán. El hombre lleva el brazo en cabestrillo con una correa de la armería.' }, { text: 'No dicen gracias. Dejan una bolsa sobre la mesa y se quedan a descargar vuestro carro.' }],
      effects: [{ type: 'gold', n: 50 }, { type: 'world', text: 'Los heridos rescatados en la Torre Celestial se han quedado en Brasal.' }] },
    siege_ram: { title: 'El que no rodea', kicker: 'Días después', layout: 'panorama', art: 'lost', ambience: 'wind',
      beats: [{ text: 'Falta un trozo de la muralla de Brasal. No hay escombros dentro: los hay a los dos lados, en línea recta.' }, { text: 'Sir Alric Farrow ha cruzado el pueblo de noche, sin apretar el paso. Dos de vosotros intentasteis detenerlo.' }],
      effects: [{ type: 'wound', hero: 'random', n: 2 }, { type: 'wound', hero: 'random', n: 2 }, { type: 'world', text: 'Sir Alric Farrow salió de la Torre Celestial y atravesó la muralla de Brasal.' }] },
    crypt_won: { title: 'El primero de los guardianes', kicker: 'Epílogo', layout: 'panorama', art: 'won', ambience: 'wind', ...STAGING['crypt_won'],
      beats: [{ text: 'Varkhul cae de rodillas, y por un momento vuelve a ser un hombre cansado que vigila un fuego.' }, { text: '«No he sido el único», dice. Y señala las calderas, el lago y el bosque.' }],
      effects: [{ type: 'world', text: 'La Cripta de las Cenizas queda en silencio. Las campanas de Brasal no han vuelto a sonar.' }],
      // without a plan (a book saved before Chapter I) the epilogue ends here
      next: ['plan_relief', 'plan_seal', 'plan_truth', 'plan_steel'].flatMap((flag): NonNullable<Scene['next']> =>
        [{ to: 'c1_won_full', when: [{ flag }, { grade: ['crypt', 'complete'] }] }, { to: 'c1_won_costly', when: [{ flag }, { grade: ['crypt', 'costly'] }] }]) },
    crypt_lost: { title: 'La puerta abierta', kicker: 'Epílogo', layout: 'panorama', art: 'lost', ambience: 'wind', ...STAGING['crypt_lost'],
      beats: [{ text: 'Varkhul no os persigue. No le hace falta.' }, { text: 'Cuando miráis atrás, el humo de la cripta ya llega a las primeras casas.' }],
      effects: [{ type: 'world', text: 'El humo de la cripta ha entrado en Brasal. Se han cerrado las tres calles más cercanas al cementerio.' }],
      next: [{ to: 'c1_lost_seal', when: [{ flag: 'plan_seal' }] }, { to: 'c1_lost_relief', when: [{ flag: 'plan_relief' }] }, ...['plan_truth', 'plan_steel'].map((flag) => ({ to: 'c1_streets', when: [{ flag }] }))] },
    forges_won: { title: 'El martillo calla', kicker: 'Epílogo', layout: 'panorama', art: 'won', ambience: 'water',
      beats: [{ text: 'Brannoc suelta la cadena. El martillo cae al agua y tarda mucho en dejar de sonar.' }, { text: 'Las calderas se enfrían. Por primera vez en años baja agua limpia hasta el puente.' }],
      effects: [{ type: 'world', text: 'Baja agua limpia de las Forjas. Los mineros hablan de reabrir la galería del lingote.' }] },
    forges_lost: { title: 'Siete golpes', kicker: 'Epílogo', layout: 'panorama', art: 'lost', ambience: 'cavern',
      beats: [{ text: 'Siete golpes. Luego, otros siete. Los oís todo el camino de vuelta.' }, { text: 'Esa noche, al otro lado de la montaña, se enciende una fundición que llevaba un siglo apagada.' }],
      effects: [{ type: 'world', text: 'La vieja fundición se ha encendido sola. De noche, la nieve de los montes se ve roja desde Brasal.' }] },
    sanctum_won: { title: 'El último verso', kicker: 'Epílogo', layout: 'panorama', art: 'won', ambience: 'water',
      beats: [{ text: 'Seradyn deja de cantar a mitad de un verso. Uno a uno, los penitentes se dan la vuelta y os miran como si acabaran de despertar.' }],
      effects: [{ type: 'world', text: 'Los penitentes del Santuario han despertado. Algunos recuerdan haber copiado libros bajo el lago.' }] },
    sanctum_lost: { title: 'La canción sigue', kicker: 'Epílogo', layout: 'panorama', art: 'lost', ambience: 'water',
      beats: [{ text: 'La canción os sigue por encima del agua. Al llegar a la orilla, uno de vosotros la está tarareando.' }],
      effects: [{ type: 'world', text: 'Los penitentes han salido del Santuario. Caminan en fila por la calzada, sin prisa.' }] },
    ending_heroes: { title: 'El Ascua sigue ardiendo', kicker: 'Fin', layout: 'panorama', art: 'ending-heroes', ambience: 'hearth',
      beats: [{ text: 'Brasal no sabrá nunca cuánto le faltó para apagarse.' }] },
    ending_hollow: { title: 'Alguien se ha sentado', kicker: 'Fin', layout: 'panorama', art: 'ending-hollow', ambience: 'wind',
      beats: [{ text: 'El fuego se apaga. En el trono de la plaza, por fin, hay alguien sentado.' }] },

    // ---------------------------------------------------------------- milestones on the road
    calderas: { title: 'El Paso de las Calderas', kicker: 'Hito del camino', layout: 'encounter', art: 'road-mountain', ambience: 'wind',
      beats: [{ text: 'El camino sube entre chimeneas apagadas. Una de ellas todavía humea.' }],
      choices: [
        { id: 'warm', label: 'Acercarse a entrar en calor', outcome: [{ text: 'La piedra está tibia. En el hueco de la caldera alguien dejó un frasco envuelto en lana.' }], effects: [{ type: 'item', item: 'healing_potion', hero: 'random' }] },
        { id: 'pass', label: 'Pasar de largo', outcome: [{ text: 'Detrás de vosotros, la chimenea deja de humear.' }] },
      ] },
    ferry: { title: 'El Vado de los Ahogados', kicker: 'Hito del camino', layout: 'dialogue', art: 'road-water', ambience: 'water',
      beats: [
        { text: 'El barquero cobra en monedas antiguas y no mira a nadie a la cara.' },
        { who: 'ferryman', text: 'Cuatro de ida. ¿Cuántos de vuelta?' },
      ],
      effects: [{ type: 'meet', who: 'ferryman' }],
      choices: [
        { id: 'four', label: '«Cuatro también.»', outcome: [{ who: 'ferryman', text: 'Eso dicen todos. Guardad la moneda. Ya me la daréis al volver.' }], effects: [{ type: 'flag', id: 'ferry_debt' }, { type: 'gold', n: 25 }] },
        { id: 'silence', label: 'Pagar y no contestar', outcome: [{ text: 'Reme quien reme, la barca cruza a la misma velocidad.' }] },
      ] },
    lions: { title: 'El Paso de los Leones', kicker: 'Hito del camino', layout: 'encounter', art: 'inc-path', ambience: 'wind',
      beats: [{ text: 'Dos leones de piedra guardan una escalera estrecha. Les han gastado el lomo generaciones de manos.' }, { text: 'Desde arriba se ven las calderas enteras. Llegaréis antes que el ruido de vuestros pasos.' }] },
    border: { title: 'La Linde Gris', kicker: 'Hito del camino', layout: 'encounter', art: 'road-forest', ambience: 'forest',
      beats: [{ text: 'Donde empieza el bosque deja de oírse a los pájaros.' }, { text: 'Sylra arranca una hoja y se le deshace entre los dedos. «No está seca —dice—. Está quemada. Por dentro.»' }] },

    // A sequence of several scenes: panorama → dialogue → decision → one page or another. Demonstration content.
    village: { title: 'Vallegrís', kicker: 'Hito del camino', layout: 'panorama', art: 'village', ambience: 'forest',
      beats: [
        { text: 'Siete casas. Todas abiertas, todas con la mesa puesta.' },
        { text: 'En la plaza hay un pozo. La cuerda se mueve despacio, como si alguien la sujetara desde abajo.' },
        { text: 'En la última casa hay una luz.' },
      ],
      effects: [{ type: 'discover', place: 'village' }], next: [{ to: 'village_mirna' }] },
    village_mirna: { title: 'La campanera', kicker: 'Vallegrís', layout: 'dialogue', art: 'village', ambience: 'forest',
      beats: [
        { who: 'mirna', text: 'No me miréis así. Yo no me he quedado por valiente. Me he quedado porque alguien tenía que tocar la campana.' },
        { who: 'kael', text: 'La campana no tiene badajo.' },
        { who: 'mirna', text: 'Se lo quité. La última vez que sonó, bajaron todos al pozo.' },
      ],
      effects: [{ type: 'meet', who: 'mirna' }],
      choices: [
        { id: 'well', label: 'Asomarse al pozo', next: 'village_well' },
        { id: 'escort', label: 'Llevarse a Mirna a Brasal', next: 'village_escort' },
        { id: 'sun', label: 'Enseñarle el sol de madera del hermano Tadeo', when: [{ flag: 'wooden_sun' }], next: 'village_sun' },
      ] },
    village_well: { title: 'El pozo', kicker: 'Vallegrís', layout: 'panorama', art: 'village-well', ambience: 'cavern',
      beats: [{ text: 'No hay agua. Hay una escalera tallada, y al fondo una claridad naranja que reconocéis.' }, { text: 'Sale aire caliente. Huele a Brasal.' }],
      effects: [{ type: 'flag', id: 'well_seen' }, { type: 'world', text: 'El pozo de Vallegrís baja hasta el Ascua. El bosque y la cripta son el mismo sitio visto desde dos puertas.' }] },
    village_escort: { title: 'Alguien menos en el pozo', kicker: 'Vallegrís', layout: 'dialogue', art: 'village', ambience: 'forest',
      beats: [{ who: 'mirna', text: 'Iré. Pero la campana viene conmigo.' }, { text: 'Anda más deprisa de lo que parece. En la linde se vuelve una sola vez.' }],
      effects: [{ type: 'flag', id: 'mirna_saved' }, { type: 'world', text: 'Mirna, la campanera de Vallegrís, vive ahora en Brasal. Ha colgado su campana muda junto al mercado.' }] },
    village_sun: { title: 'El sol de madera', kicker: 'Vallegrís', layout: 'dialogue', art: 'village', ambience: 'forest',
      beats: [{ who: 'mirna', text: 'Eso lo talló mi hermano.' }, { text: 'Lo sostiene un rato largo. Luego saca de debajo de la cama una caja que llevaba años sin abrir.' }],
      effects: [{ type: 'flag', id: 'mirna_gift' }, { type: 'item', item: 'sacred_amulet', hero: 'maelis' }, { type: 'world', text: 'Mirna sabe que su hermano vive. Ha vuelto a encender el horno de Vallegrís.' }] },

    // ---------------------------------------------------------------- camp nights
    night_watch: { title: 'La primera guardia', kicker: 'Noche en el campamento', layout: 'dialogue', art: 'camp', ambience: 'hearth',
      beats: [
        { who: 'eldric', text: 'Un fuego que lleva siglos ardiendo sin leña. ¿Nadie más se pregunta de qué se alimenta?' },
        { who: 'maelis', text: 'De que alguien lo vigile.' },
        { text: 'Hay que repartir la guardia. El que se quede despierto verá lo que haya que ver.' },
      ],
      choices: [
        { id: 'sylra', label: 'Que vigile Sylra', outcome: [{ who: 'sylra', text: 'He seguido a un zorro monte arriba. Hay una escalera entre las peñas, con dos leones. No está en el mapa.' }], effects: [{ type: 'flag', id: 'lions' }, { type: 'discover', place: 'lions' }] },
        { id: 'kael', label: 'Que vigile Kael', outcome: [{ who: 'kael', text: 'Nada en toda la noche. He aprovechado para registrar el carro que dejaron los enterradores.' }], effects: [{ type: 'item', item: 'healing_potion', hero: 'kael' }] },
      ] },
    night_bell: { title: 'La campana muda', kicker: 'Noche en el campamento', layout: 'dialogue', art: 'camp', ambience: 'hearth',
      beats: [{ text: 'Mirna ha venido a traer pan. Se sienta junto al fuego con la campana en el regazo.' }, { who: 'mirna', text: 'Si algún día la oís, no bajéis.' }],
      effects: [{ type: 'flag', id: 'mirna_warning' }] },
    night_dream: { title: 'Un sueño para cuatro', kicker: 'Noche en el campamento', layout: 'dialogue', art: 'camp', ambience: 'cavern',
      beats: [{ text: 'Los cuatro soñáis lo mismo: una silla muy alta y alguien que os pide, con mucha educación, que os sentéis.' }, { who: 'maelis', text: 'No se lo contéis al que no se acuerde.' }],
      effects: [{ type: 'flag', id: 'dream' }] },

    market: { title: 'El mercado de Brasal', layout: 'panorama', art: 'market', ambience: 'market', beats: [{ who: 'garran', text: 'Los puestos huelen a hierro y a sebo. El oro es del grupo; lo que se compra, se comparte.' }] },
  },

  events: [
    { id: 'act1', at: 'map', when: [{ of: ['crypt'] }], scene: 'act1' },
    { id: 'interlude', at: 'map', when: [{ of: ACT1 }], scene: 'interlude' },
    { id: 'act2', at: 'map', when: [afterInterlude], scene: 'act2' },
    { id: 'siege_guests', at: 'map', when: [{ flag: 'torre_rescued' }], scene: 'siege_guests' },
    { id: 'siege_ram', at: 'map', when: [{ flag: 'torre_out_alric' }], scene: 'siege_ram' },
    { id: 'act3', at: 'map', when: [{ of: ACT2, min: 3 }], scene: 'act3' },
    { id: 'night_watch', at: 'camp', when: [{ of: ['crypt'] }], scene: 'night_watch' },
    { id: 'night_bell', at: 'camp', when: [{ flag: 'mirna_saved' }], scene: 'night_bell' },
    { id: 'night_dream', at: 'camp', when: [{ of: ACT1, min: 2 }], scene: 'night_dream' },
  ],

  incidents: [
    { id: 'ambush', title: 'Emboscada', art: 'inc-ambush', effects: {
      road: { beats: [{ text: 'Lanzas toscas entre los helechos. Tienen los ojos vacíos y no gritan al cargar.' }], choices: [
        { id: 'hold', label: 'Cerrar filas y aguantar', outcome: [{ text: 'Dura poco. Uno de vosotros se lleva la peor parte.' }], effects: [{ type: 'wound', hero: 'kael', n: 2 }, { type: 'gold', n: 25 }] },
        { id: 'run', label: 'Correr campo a través', outcome: [{ text: 'Los perdéis, y el camino también.' }], effects: [{ type: 'detour', stops: on('road') }] },
      ] },
      forest: { beats: [{ text: 'El bosque se queda quieto un instante antes. Es el único aviso.' }], choices: [
        { id: 'hold', label: 'Espalda contra espalda', outcome: [{ text: 'Cuando acaba, las lanzas del suelo son solo ramas.' }], effects: [{ type: 'wound', hero: 'random', n: 2 }] },
        { id: 'run', label: 'Correr hacia lo hondo', outcome: [{ text: 'Nadie os sigue. Eso no os tranquiliza.' }], effects: [{ type: 'detour', stops: on('forest') }] },
      ] },
    } },
    { id: 'traveller', title: 'Un viajero', art: 'inc-traveller', effects: {
      road: { beats: [{ text: 'Un viejo con farol espera bajo un roble seco. Pregunta si el camino por el que venís sigue existiendo.' }], choices: [
        { id: 'share', label: 'Compartir el fuego con él', outcome: [{ text: 'Se va antes del alba. Ha dejado un frasco donde estaba sentado.' }], effects: [{ type: 'item', item: 'antidote', hero: 'random' }] },
        { id: 'go', label: 'Seguir andando', outcome: [{ text: 'Su farol os acompaña a lo lejos un buen rato.' }] },
      ] },
      water: { beats: [{ text: 'Un hombre pesca en la orilla sin anzuelo. Dice que así no pica lo que no debe.' }] },
    } },
    { id: 'peddler', title: 'Una buhonera', art: 'inc-peddler', effects: {
      road: { beats: [{ who: 'oda', text: 'Llevo de todo menos buenas noticias. Esas se me acabaron en Vallegrís.' }], effects: [{ type: 'meet', who: 'oda' }], choices: [
        { id: 'news', label: 'Contarle lo que habéis visto en la cripta', outcome: [{ who: 'oda', text: 'Eso vale más que el oro. Toma, y que no te haga falta.' }], effects: [{ type: 'item', item: 'healing_potion', hero: 'random' }, { type: 'flag', id: 'oda_friend' }] },
        { id: 'ask', label: 'Preguntar por atajos', outcome: [{ who: 'oda', text: 'Hay una escalera entre dos leones, camino de las Calderas. No la he visto yo y tú tampoco.' }], effects: [{ type: 'flag', id: 'lions' }, { type: 'discover', place: 'lions' }] },
      ] },
      water: { beats: [{ who: 'oda', text: 'El burro nada mejor que el barquero. No se lo digáis a ninguno de los dos.' }], effects: [{ type: 'meet', who: 'oda' }] },
    } },
    { id: 'ruins', title: 'Ruinas junto al camino', art: 'inc-ruins', effects: {
      road: { beats: [{ text: 'Un fuerte de peaje hundido hasta las almenas. La cabeza de un guardián de piedra asoma entre la hierba.' }], effects: [{ type: 'discover', place: 'fort' }], choices: [
        { id: 'search', label: 'Registrar el hueco entre las piedras', outcome: [{ text: 'Monedas de un rey que nadie recuerda, y un techo que estaba esperando.' }], effects: [{ type: 'gold', n: 50 }, { type: 'wound', hero: 'random', n: 1 }] },
        { id: 'leave', label: 'Dejarlas en paz', outcome: [{ text: 'Al pasar, juraríais que la cabeza miraba hacia el otro lado.' }] },
      ] },
      mountain: { beats: [{ text: 'Una garita vacía en el collado. En la pared, alguien ha contado los días. Se paró en doscientos once.' }] },
      forest: { beats: [{ text: 'Raíces grises abrazan un arco. Las piedras que tocan se han vuelto ceniza.' }] },
    } },
    { id: 'find', title: 'Un hallazgo', art: 'inc-find', effects: {
      road: { beats: [{ text: 'Un cofre bajo las raíces. La cerradura está abierta.' }], effects: [{ type: 'item', item: 'healing_potion', hero: 'random' }] },
      mountain: { beats: [{ text: 'Una mochila de minero helada. Su dueño no está lejos.' }], effects: [{ type: 'item', item: 'antidote', hero: 'random' }] },
      forest: { beats: [{ text: 'Alguien enterró aquí su parte del botín y no volvió por ella.' }], effects: [{ type: 'gold', n: 25 }] },
    } },
    { id: 'crossroads', title: 'Cruce de caminos', art: 'inc-crossroads', effects: {
      road: { beats: [{ text: 'Tres caminos y tres tiempos distintos: tormenta, niebla y un sol pálido. Los faroles del hito están encendidos.' }], choices: [
        { id: 'short', label: 'Atajar por la tormenta', outcome: [{ text: 'Llegáis antes, calados y con un brazo en cabestrillo.' }], effects: [{ type: 'shortcut', n: 1 }, { type: 'wound', hero: 'random', n: 2 }] },
        { id: 'fog', label: 'Seguir la niebla', outcome: [{ text: 'La niebla os devuelve al mismo hito, una hora más tarde. Pero ahora sabéis cuál no es.' }], effects: [{ type: 'detour', stops: on('road') }, { type: 'xp', n: 1 }] },
        { id: 'sun', label: 'Tomar el camino del sol', outcome: [{ text: 'Es el más largo de los tres y no pasa nada en él. Se agradece.' }] },
      ] },
    } },
    { id: 'bridge', title: 'El puente caído', art: 'inc-bridge', effects: {
      mountain: { beats: [{ text: 'Del puente quedan dos arcos y la mitad de una cuerda.' }], choices: [
        { id: 'ford', label: 'Cruzar a pie', outcome: [{ text: 'El agua llega al pecho y trae piedras. Cruzáis todos.' }], effects: [{ type: 'wound', hero: 'all', n: 1 }] },
        { id: 'around', label: 'Buscar otro paso río arriba', outcome: [{ text: 'Cuesta medio día y un buen trozo de monte.' }], effects: [{ type: 'detour', stops: on('mountain') }] },
      ] },
      water: { beats: [{ text: 'La crecida se ha llevado la pasarela. Hay que elegir entre las botas y el tiempo.' }], choices: [
        { id: 'ford', label: 'Cruzar a pie', outcome: [{ text: 'El frío se queda en los huesos.' }], effects: [{ type: 'wound', hero: 'random', n: 2 }] },
        { id: 'around', label: 'Rodear el agua', outcome: [{ text: 'El lago no tiene un borde. Tiene muchos.' }], effects: [{ type: 'detour', stops: on('road') }] },
      ] },
    } },
    { id: 'storm', title: 'Tormenta de ceniza', art: 'inc-storm', effects: {
      road: { beats: [{ text: 'El cielo se pone del color de una chimenea. No se ve la mano del que va delante.' }], effects: [{ type: 'wound', hero: 'random', n: 1 }] },
      mountain: { beats: [{ text: 'Aquí arriba la ceniza corta. Os turnáis para ir primeros.' }], effects: [{ type: 'wound', hero: 'all', n: 1 }] },
      forest: { beats: [{ text: 'La ceniza cubre las huellas de algo grande. Iba en vuestra dirección.' }] },
    } },
    { id: 'deadcamp', title: 'Campamento abandonado', art: 'inc-deadcamp', effects: {
      road: { beats: [{ text: 'El caldo aún está tibio. Las botas forman un círculo perfecto.' }], choices: [
        { id: 'take', label: 'Llevarse lo que sirva', outcome: [{ text: 'Nadie reclama nada. Durante un trecho andáis contando los pasos que suenan.' }], effects: [{ type: 'item', item: 'healing_potion', hero: 'random' }, { type: 'flag', id: 'deadcamp_robbed' }] },
        { id: 'bury', label: 'Apagar el fuego y seguir', outcome: [{ text: 'Maelis dice unas palabras. El viento espera a que acabe.' }], effects: [{ type: 'xp', n: 1 }] },
      ] },
      forest: { beats: [{ text: 'Las tiendas están en pie. Dentro de cada una hay un árbol pequeño y gris.' }] },
    } },
    { id: 'presence', title: 'Los que bajan', art: 'inc-presence', effects: {
      road: { beats: [{ text: 'Una cuadrilla de mineros cruza el camino con los faroles apagados. Se les ve la niebla a través.' }, { text: 'El último se vuelve y levanta la mano, como quien cede el paso.' }], effects: [{ type: 'world', text: 'Los mineros muertos de Brasal han vuelto al camino. Van hacia la colina.' }] },
      water: { beats: [{ text: 'Bajo la barca pasan luces. Van en fila y llevan vuestro mismo rumbo.' }] },
      mountain: { beats: [{ text: 'Siete golpes de martillo, muy abajo. Luego, silencio.' }] },
      forest: { beats: [{ text: 'Algo muy alto se aparta para dejaros pasar.' }] },
    } },
    { id: 'pilgrims', title: 'Peregrinos', art: 'inc-pilgrims', effects: {
      road: { beats: [{ who: 'tadeo', text: 'Éramos treinta. Vamos al Santuario, o íbamos. ¿Nos acompañáis un trecho?' }], effects: [{ type: 'meet', who: 'tadeo' }], choices: [
        { id: 'escort', label: 'Escoltarlos', outcome: [{ who: 'tadeo', text: 'Tomad. Lo hizo mi hermana... no, lo hice yo para ella. Ya no me acuerdo. Vivía en Vallegrís.' }], effects: [{ type: 'flag', id: 'wooden_sun' }, { type: 'detour', stops: on('road') }] },
        { id: 'refuse', label: 'Seguir solos', outcome: [{ text: 'Las campanillas se oyen hasta el primer recodo.' }] },
      ] },
      water: { beats: [{ text: 'Cruzan con vosotros y rezan en voz baja. Uno cuenta: veintinueve, veintiocho.' }], effects: [{ type: 'meet', who: 'tadeo' }] },
    } },
    { id: 'path', title: 'Un paso oculto', art: 'inc-path', effects: {
      road: { beats: [{ text: 'Detrás de la hiedra hay escalones. Alguien los talló para no ser visto.' }], choices: [
        { id: 'take', label: 'Tomar la escalera', outcome: [{ text: 'Sale mucho más arriba de lo que parecía posible.' }], effects: [{ type: 'shortcut', n: 1 }, { type: 'flag', id: 'lions' }, { type: 'discover', place: 'lions' }] },
        { id: 'mark', label: 'Marcarla en el mapa y seguir', outcome: [{ text: 'Sylra dibuja dos leones en el margen.' }], effects: [{ type: 'flag', id: 'lions' }, { type: 'discover', place: 'lions' }] },
      ] },
      mountain: { beats: [{ text: 'El viento sale de una grieta. Es un paso, y baja.' }], effects: [{ type: 'shortcut', n: 1 }] },
      forest: { beats: [{ text: 'Los ciervos tienen su propio camino. Esta noche también es el vuestro.' }], effects: [{ type: 'shortcut', n: 1 }] },
    } },
  ],
};

export const ASHES_SETTINGS = settings as CampaignSettings;
/** The story as written, with the prizes, markets and stocks the world editor sets. */
export const ASHES_BOOK: CampaignBook = withSettings(WRITTEN, ASHES_SETTINGS);
