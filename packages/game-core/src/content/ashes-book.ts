import type { CampaignBook, Requirement, Victor } from '../campaign-book';

// Borrador: la trama definitiva sustituirá estos textos; la estructura (ramas, rutas, iconos) es la de MISIONES §4.
const ACT1 = ['i1', 'i2', 'i3'];
const ACT2 = ['ii1a', 'ii1b', 'ii2a', 'ii2b', 'ii3a', 'ii3b'];
const afterInterlude: Requirement = { of: ['intA', 'intB'], min: 1 };
const branch = (m: string, by: Victor): Requirement[] => [afterInterlude, { of: [m], by }];
const finale = (by: Victor): Requirement[] => [{ of: ACT2, min: 3 }, { of: ACT2, min: 2, by }];

export const ASHES_BOOK: CampaignBook = {
  id: 'ashes',
  title: 'La Campaña de las Cenizas',
  hub: 'brasal',
  prologue: {
    title: 'Prólogo',
    text: [
      'Bajo el pueblo minero de Brasal arde el Ascua Primera, el último rescoldo de un dios del fuego que murió antes de que hubiera reyes.',
      'El Hueco es un hambre sin cuerpo. Lleva siglos royendo la piedra para apagarla y ocupar su sitio, y ha empezado a hablar con la voz de sus guardianes.',
      'Esta noche las campanas de Brasal han sonado solas. Vosotros sois quienes han bajado a ver por qué.',
    ],
  },
  places: [
    { id: 'brasal', kind: 'town', name: 'Brasal', x: 500, y: 640,
      scene: { title: 'Brasal', text: ['Humo de forja, calles de pizarra y un mercado que no cierra mientras quede alguien con oro.'] } },

    { id: 'crypt', kind: 'mission', act: 0, name: 'La Cripta de las Cenizas', x: 400, y: 790, mapId: 'crypt_of_ashes',
      scene: { title: 'La Cripta de las Cenizas', text: ['Los nichos están abiertos desde dentro. En el fondo, Varkhul vigila un fuego que ya no es suyo.'] } },

    { id: 'i1', kind: 'mission', act: 1, name: 'Las Forjas Anegadas', x: 480, y: 300, mapId: 'drowned_forges', requires: [{ of: ['crypt'] }],
      scene: { title: 'Las Forjas Anegadas', text: ['El agua ha subido hasta las calderas. Algo bajo la superficie sigue avivando el fuego.'] } },
    { id: 'i2', kind: 'mission', act: 1, name: 'El Santuario Hueco', x: 790, y: 600, mapId: 'hollow_sanctum', requires: [{ of: ['crypt'] }],
      scene: { title: 'El Santuario Hueco', text: ['Los penitentes rezan de cara a la pared. Ninguno respira.'] } },
    { id: 'i3', kind: 'mission', act: 1, name: 'El Bosque de Ceniza Fría', x: 220, y: 660, requires: [{ of: ['crypt'] }],
      scene: { title: 'El Bosque de Ceniza Fría', text: ['Un carro volcado en el camino. Los árboles están grises hasta la raíz.'] } },

    { id: 'intA', kind: 'mission', act: 2, name: 'La Bóveda del Relicario', x: 620, y: 790, requires: [{ of: ACT1 }, { of: ACT1, min: 2, by: 'heroes' }],
      scene: { title: 'La Bóveda del Relicario', text: ['Las victorias abren una puerta que nadie había visto: la bóveda donde se guardan las reliquias de los guardianes.'] } },
    { id: 'intB', kind: 'mission', act: 2, name: 'La Brecha de Brasal', x: 500, y: 920, requires: [{ of: ACT1 }, { of: ACT1, min: 2, by: 'hollow' }],
      scene: { title: 'La Brecha de Brasal', text: ['El suelo del pueblo se abre en fisuras. El Hueco ya no espera abajo.'] } },

    { id: 'ii1a', kind: 'mission', act: 2, name: 'Las Minas del Lingote', x: 290, y: 140, requires: branch('i1', 'heroes'),
      scene: { title: 'Las Minas del Lingote', text: ['Con las forjas a salvo, el rastro lleva a las galerías donde se fundía el primer lingote.'] } },
    { id: 'ii1b', kind: 'mission', act: 2, name: 'La Fundición Desatada', x: 680, y: 110, requires: branch('i1', 'hollow'),
      scene: { title: 'La Fundición Desatada', text: ['El metal fundido corre por los canales sin que nadie lo guíe.'] } },
    { id: 'ii2a', kind: 'mission', act: 2, name: 'El Scriptorium Sumergido', x: 840, y: 420, requires: branch('i2', 'heroes'),
      scene: { title: 'El Scriptorium Sumergido', text: ['Los archivos del santuario guardan el nombre verdadero del Hueco, si el agua no lo ha borrado.'] } },
    { id: 'ii2b', kind: 'mission', act: 2, name: 'La Procesión de los Huecos', x: 830, y: 880, requires: branch('i2', 'hollow'),
      scene: { title: 'La Procesión de los Huecos', text: ['Los penitentes se han puesto en marcha. Caminan hacia Brasal.'] } },
    { id: 'ii3a', kind: 'mission', act: 2, name: 'La Torre del Vigía', x: 150, y: 470, requires: branch('i3', 'heroes'),
      scene: { title: 'La Torre del Vigía', text: ['Desde la torre se ve todo el valle. Alguien ha encendido su fuego.'] } },
    { id: 'ii3b', kind: 'mission', act: 2, name: 'El Puente de Raíces', x: 170, y: 980, requires: branch('i3', 'hollow'),
      scene: { title: 'El Puente de Raíces', text: ['Morvane ha tendido un puente de raíces sobre el barranco. Y sigue creciendo.'] } },

    { id: 'finA', kind: 'mission', act: 3, name: 'El Último Fuego', x: 690, y: 1090, requires: finale('heroes'), finale: true,
      scene: { title: 'El Último Fuego', text: ['El Ascua Primera aún arde. Bajáis a protegerla por última vez.'] } },
    { id: 'finB', kind: 'mission', act: 3, name: 'El Trono Vacío', x: 310, y: 1100, requires: finale('hollow'), finale: true,
      scene: { title: 'El Trono Vacío', text: ['Brasal es ceniza. En el centro de la plaza espera un trono, y nadie sentado en él.'] } },
  ],
  routes: [
    { to: 'i1', stops: [{ icon: 'road' }, { scene: { title: 'El Paso de las Calderas', text: ['El camino sube entre chimeneas apagadas. Una de ellas todavía humea.'] } }, { icon: 'mountain' }] },
    { to: 'ii1a', stops: [{ icon: 'road' }, { icon: 'mountain' }] },
    { to: 'ii1b', stops: [{ icon: 'road' }, { icon: 'mountain' }] },
    { to: 'i2', stops: [{ icon: 'road' }, { icon: 'water' }, { scene: { title: 'El Vado de los Ahogados', text: ['El barquero cobra en monedas antiguas y no mira a nadie a la cara.'] } }, { icon: 'road' }] },
    { to: 'ii2a', stops: [{ icon: 'road' }, { icon: 'water' }, { icon: 'road' }] },
    { to: 'ii2b', stops: [{ icon: 'road' }, { icon: 'water' }, { icon: 'road' }] },
    { to: 'i3', stops: [{ icon: 'road' }, { scene: { title: 'La Linde Gris', text: ['Donde empieza el bosque deja de oírse a los pájaros.'] } }, { icon: 'forest' }, { icon: 'forest' }] },
    { to: 'ii3a', stops: [{ icon: 'road' }, { icon: 'forest' }, { icon: 'forest' }] },
    { to: 'ii3b', stops: [{ icon: 'road' }, { icon: 'forest' }, { icon: 'forest' }] },
  ],
  incidents: [
    { id: 'peddler', title: 'Un buhonero', effects: { road: 'Ofrece una baratija a cambio de noticias de Brasal.', water: 'Su barca hace agua; ayudarle cuesta tiempo.' } },
    { id: 'rockfall', title: 'Desprendimiento', effects: { mountain: 'Cada héroe hace una prueba de Agilidad o empieza la misión herido.' } },
    { id: 'ash_rain', title: 'Lluvia de ceniza', effects: { road: 'El grupo avanza a ciegas.', forest: 'La ceniza cubre las huellas de algo grande.', mountain: 'Hace frío; nadie descansa bien.' } },
    { id: 'pilgrims', title: 'Peregrinos', effects: { road: 'Piden escolta. El grupo vota si se la da.', water: 'Cruzan el vado con vosotros y rezan en voz baja.' } },
    { id: 'wolves', title: 'Ojos en la espesura', effects: { forest: 'Una manada sigue al grupo. El Hueco gana un presagio si nadie hace guardia.' } },
    { id: 'quiet', title: 'Un trecho tranquilo', effects: {} },
    { id: 'flood', title: 'Crecida', effects: { water: 'El río se lleva parte del equipaje.', road: 'El camino está embarrado.' } },
    { id: 'shrine', title: 'Altar del camino', effects: { road: 'Una ofrenda devuelve el Aliento a un héroe.', mountain: 'El altar está profanado.', forest: 'Raíces grises abrazan la piedra.' } },
  ],
};
