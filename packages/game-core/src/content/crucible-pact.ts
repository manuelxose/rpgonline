import type { EncounterDef, TriggerDef } from '../encounter';
import type { EnvironmentDef, MapDef } from '../map';
import { CHAMBER, OBSERVATORY } from './crucible-plans';

/** Dusk over a sea of cloud: cold light from the sky, and whatever the furnace and the lamps give back. */
export const OBSERVATORY_LIGHT: EnvironmentDef = {
  preset: 'dungeon', look: 'vault', timeOfDay: 20,
  sun: { azimuth: 285, elevation: 38, intensity: 1.9, color: '#aebfe0' }, ambient: { sky: '#8c9cc0', ground: '#4c4644', intensity: 1.05 },
  water: { shallow: '#5c8f8c', deep: '#1c3a40' }, fires: { color: '#e9a44a', power: 1.05 }, rails: 'iron',
  sky: { zenith: '#232a49', horizon: '#6a5a7e' }, fog: { color: '#474d69', density: 0.004 },
  heightFog: { color: '#686c8e', height: -2.4, density: 0.3, falloff: 0.9 }, particles: ['dust', 'mist'],
  surroundings: { terrain: 'none', trees: 0, mountains: true, ruins: true }, grading: { exposure: 1 },
  post: { bloom: 0.55, saturation: 1.05, contrast: 1.08, vignette: 0.4, lift: [0.008, 0.008, 0.02], gain: [1.03, 1, 1], dof: 0.25 },
};
/** Under the crag: basalt, low fires and the light that comes up out of the well. */
export const CHAMBER_LIGHT: EnvironmentDef = {
  preset: 'dungeon', look: 'vault', timeOfDay: 0,
  sun: { azimuth: 118, elevation: 52, intensity: 0.5, color: '#9dbcc2' }, ambient: { sky: '#5c7a80', ground: '#3d2f26', intensity: 0.8 },
  water: { shallow: '#3fd6bb', deep: '#0c4a4a' }, fires: { color: '#e9a44a', power: 1.1 }, rails: 'iron',
  sky: { zenith: '#07100f', horizon: '#11201f' }, fog: { color: '#0f1d1e', density: 0.006 },
  heightFog: { color: '#1f5a55', height: -2.2, density: 0.24, falloff: 1.1 }, particles: ['dust', 'mist'],
  surroundings: { terrain: 'none', trees: 0, mountains: false, ruins: false }, grading: { exposure: 0.95 },
  post: { bloom: 0.55, saturation: 1.06, contrast: 1.1, vignette: 0.44, lift: [0.002, 0.012, 0.012], gain: [1.03, 1, 0.98], dof: 0.25 },
};

const say = (text: string, tone: 'info' | 'danger' | 'system' | 'loot' = 'info') => ({ type: 'say' as const, text, tone });
const YARD_GATE = 'gate_34_6', WAY_OUT = 'gate_4_18', SHORTCUT = 'gate_33_21';

const RESCUE: EncounterDef = {
  props: [
    // the two stills are worked with a core in hand; the terminal takes only what one of them has settled
    { id: 'still_high', look: 'still', x: 17, y: 3, name: 'still_high', solid: true, repeat: true },
    { id: 'still_low', look: 'still', x: 24, y: 26, name: 'still_low', solid: true, repeat: true },
    { id: 'terminal', look: 'terminal', x: 31, y: 8, name: 'terminal', solid: true, repeat: true },
    { id: 'lift_panel', look: 'panel', x: 28, y: 7, name: 'lift_panel', holds: 'lift_runs', solid: true },
    { id: 'tool_coffer', look: 'coffer', x: 34, y: 19, name: 'tool_coffer', test: 'strength', holds: 'found_tools', fail: [{ type: 'tire', n: 1 }], solid: true },
    { id: 'filter_coffer', look: 'coffer', x: 14, y: 29, name: 'filter_coffer', holds: 'found_filter', solid: true },
  ],
  contents: {
    lift_runs: { text: 'lift_runs', do: [{ type: 'open', object: 'lift' }, { type: 'gauge', id: 'alarm', n: 1 }] },
    found_tools: { text: 'found_tools', do: [{ type: 'give', item: 'healing_potion' }] },
    found_filter: { text: 'found_filter', do: [{ type: 'give', item: 'healing_potion' }] },
  },
  cargo: {
    id: 'core', name: 'core', stations: ['still_high', 'still_low'], terminal: 'terminal',
    at: [
      [{ x: 11, y: 13 }, { x: 21, y: 13 }, { x: 20, y: 20 }],
      [{ x: 22, y: 3 }, { x: 11, y: 3 }],
      [{ x: 15, y: 29 }, { x: 28, y: 25 }],
      [{ x: 28, y: 21 }, { x: 34, y: 17 }],
      [{ x: 32, y: 3 }, { x: 28, y: 9 }],
    ],
  },
  gauges: [{ id: 'alarm', name: 'alarm', max: 9, perRound: 1 }],
  points: {
    kennel: [{ x: 34, y: 15 }, { x: 34, y: 16 }, { x: 33, y: 21 }, { x: 13, y: 28 }, { x: 13, y: 26 }, { x: 14, y: 27 }],
    relay: [{ x: 33, y: 6 }, { x: 33, y: 7 }, { x: 33, y: 5 }, { x: 7, y: 3 }, { x: 7, y: 5 }],
  },
  triggers: [
    { id: 'opening', on: { type: 'start' }, do: [say('opening')] },
    { id: 'yard', on: { type: 'enters', area: 'patio' }, do: [say('yard')] },
    { id: 'counted', on: { type: 'delivered', pool: 'core', lost: false }, repeat: true, do: [{ type: 'objective', id: 'cores', add: 1 }] },
    // two calls for help and no more, each announced a round before
    { id: 'first_bell', on: { type: 'gauge', id: 'alarm', at: 2 }, do: [say('first_bell', 'danger')] },
    { id: 'first_relay', on: { type: 'gauge', id: 'alarm', at: 3 }, do: [say('first_relay', 'danger'), { type: 'spawn', defId: 'slag_hound', at: 'kennel', n: 1, perHero: 1, role: { kind: 'hunter' }, unseen: true }] },
    { id: 'second_bell', on: { type: 'gauge', id: 'alarm', at: 5 }, do: [say('second_bell', 'danger')] },
    { id: 'second_relay', on: { type: 'gauge', id: 'alarm', at: 6 }, do: [say('second_relay', 'danger'), { type: 'spawn', defId: 'ash_watch', at: 'relay', n: 1, perHero: 1, role: { kind: 'bearer', pool: 'core', area: 'recepcion' }, unseen: true }] },
    { id: 'thrown', on: { type: 'delivered', pool: 'core', lost: true }, do: [say('thrown', 'danger')] },
    // the window closes with the clock, or as soon as no core is left to fight over
    { id: 'nothing_left', on: { type: 'delivered', pool: 'core' }, when: [{ type: 'cargo', is: 'left', max: 0 }], repeat: true, do: [{ type: 'flag', id: 'closing' }] },
    { id: 'time_up', on: { type: 'clock' }, do: [{ type: 'flag', id: 'closing' }] },
    { id: 'strong', on: { type: 'flag', id: 'closing' }, when: [{ type: 'cargo', is: 'out', min: 4 }], do: [say('strong', 'system'), { type: 'open', object: YARD_GATE }, { type: 'end', by: 'heroes', outcome: 'strong' }] },
    { id: 'partial', on: { type: 'flag', id: 'closing' }, when: [{ type: 'cargo', is: 'out', min: 2, max: 3 }], do: [say('partial', 'system'), { type: 'open', object: YARD_GATE }, { type: 'end', by: 'heroes', outcome: 'partial' }] },
    { id: 'setback', on: { type: 'flag', id: 'closing' }, when: [{ type: 'cargo', is: 'out', max: 1 }], do: [say('setback', 'danger'), { type: 'open', object: YARD_GATE }, { type: 'end', by: 'hollow', outcome: 'setback' }] },
  ],
  outcomes: {
    strong: { title: 'end_strong', text: 'end_strong_told', scene: 'descent', at: YARD_GATE }, partial: { title: 'end_partial', text: 'end_partial_told', scene: 'descent', at: YARD_GATE },
    setback: { title: 'end_setback', text: 'end_setback_told', scene: 'descent', at: YARD_GATE }, hollow: { title: 'end_fallen', text: 'end_fallen_told', scene: 'dark' },
  },
  texts: {
    core: { es: 'un núcleo de condensación', en: 'a condensation core' }, alarm: { es: 'La alarma', en: 'The alarm' },
    still_high: { es: 'Alambique de la galería', en: 'Gallery still' }, still_low: { es: 'Alambique de los filtros', en: 'Filter still' },
    terminal: { es: 'Terminal de extracción', en: 'Extraction terminal' }, lift_panel: { es: 'Mando del montacargas', en: 'Lift control' },
    tool_coffer: { es: 'Arcón de recambios', en: 'Coffer of spares' }, filter_coffer: { es: 'Arcón de los filtros', en: 'Filter coffer' },
    opening: { es: 'Desde la barandilla se ve el patio entero. En el centro, donde estuvo el gran telescopio, arde un horno. Alguien ha dejado los núcleos fuera de su sitio, y se están agriando.', en: 'From the balustrade you can see the whole yard. In the middle, where the great telescope stood, a furnace burns. Someone has left the cores out of their cradles, and they are turning.' },
    yard: { es: 'El suelo del patio está tibio. En las losas todavía se leen los nombres de las estrellas que se veían desde cada una.', en: 'The floor of the yard is warm. On the flagstones you can still read the names of the stars that could be seen from each.' },
    lift_runs: { es: 'La cadena se tensa, protesta y coge el paso. El montacargas funciona. Lo ha oído toda la casa.', en: 'The chain tightens, complains and falls into step. The lift runs. The whole house has heard it.' },
    found_tools: { es: 'Llaves, juntas, una camisa bien doblada. Y un frasco con una etiqueta: «Para las quemaduras. Todas».', en: 'Spanners, seals, a neatly folded shirt. And a flask with a label: “For burns. All of them.”' },
    found_filter: { es: 'Debajo de los filtros gastados alguien escondió un frasco limpio. Era lo único limpio de aquí abajo.', en: 'Under the spent filters someone hid a clean flask. It was the only clean thing down here.' },
    first_bell: { es: 'Una campana, dos golpes. En el taller algo se despega del suelo.', en: 'A bell, two strokes. In the workshop something peels itself off the floor.' },
    first_relay: { es: 'Los sabuesos han olido el vidrio. Van a por quien lo lleva.', en: 'The hounds have smelled the glass. They are after whoever carries it.' },
    second_bell: { es: 'La campana otra vez, ahora sin parar. Se oyen faroles que alguien enciende con prisa.', en: 'The bell again, and this time it does not stop. You hear lamps being lit in a hurry.' },
    second_relay: { es: 'El relevo no viene a pelear. Viene a tirar por la balaustrada los núcleos que encuentre sueltos.', en: 'The relief has not come to fight. They have come to throw over the balustrade any core they find lying loose.' },
    thrown: { es: 'El núcleo cae sin ruido. Mucho después, abajo, la niebla se pone verde un momento.', en: 'The core falls without a sound. Much later, far below, the mist turns green for a moment.' },
    strong: { es: 'La terminal traga el último y se cierra con un suspiro. Abajo, muy hondo, algo pierde fuerza.', en: 'The terminal swallows the last one and shuts with a sigh. Below, very deep, something loses strength.' },
    partial: { es: 'La terminal se cierra a medias. Los núcleos que quedan fuera estallan uno a uno, como huevos.', en: 'The terminal shuts half full. The cores left outside burst one by one, like eggs.' },
    setback: { es: 'La terminal se cierra casi vacía. Por los conductos baja un zumbido contento.', en: 'The terminal shuts almost empty. A contented hum goes down the pipes.' },
    end_strong: { es: 'Con las manos llenas', en: 'Hands full' },
    end_strong_told: { es: 'La reja de mantenimiento se levanta sola: los núcleos eran la llave. La escalera baja por dentro del risco, y por la pared se nota que el crisol respira peor.', en: 'The maintenance gate lifts by itself: the cores were the key. The stair goes down inside the crag, and through the wall you can feel the crucible breathing worse.' },
    end_partial: { es: 'Lo que se pudo', en: 'What could be saved' },
    end_partial_told: { es: 'La reja se levanta a tirones. Bajáis contando los que faltan. El crisol, abajo, también los cuenta.', en: 'The gate lifts in jerks. You go down counting the missing ones. Below, the crucible is counting them too.' },
    end_setback: { es: 'La casa se queda lo suyo', en: 'The house keeps its own' },
    end_setback_told: { es: 'No os abren la reja: os la dejan abierta. Quien vigila abajo quiere que bajéis, ahora que va sobrado.', en: 'They do not open the gate for you: they leave it open. Whoever keeps watch below wants you to come down, now that there is plenty to spare.' },
    end_fallen: { es: 'Once páginas y una línea más', en: 'Eleven pages and one more line' },
    end_fallen_told: { es: 'El vigía os apunta en la columna de los que entran. Os bajan en el montacargas, con el carbón. No se molestan en ataros.', en: 'The watch writes you down in the column of those who come in. You are taken down in the lift, with the coal. They do not bother to tie you.' },
  },
};

/** In Act II the pressure climbs more slowly, against stronger enemies: 2, 3 and 6 a round with two, three and four heroes, not 4, 6 and 8. Party size and what it is eased by. */
const slower: TriggerDef[] = (['start', 'round'] as const).flatMap((on) => [[2, 2], [3, 3], [4, 2]].map(([n, ease]) => ({
  id: `slower_${on}_${n}`, on: { type: on }, when: [{ type: 'act', act: 2 }, { type: 'party', min: n, max: n }], repeat: true, do: [{ type: 'gauge', id: 'pressure', n: 0, ease }],
})));
const pack: TriggerDef['do'] = [{ type: 'spawn', defId: 'slag_hound', at: 'landing', n: 1, perHero: 1, role: { kind: 'hunter' }, unseen: true }];

const CONFRONTATION: EncounterDef = {
  props: [
    { id: 'thermal', look: 'thermal', x: 4, y: 7, name: 'thermal', holds: 'vented', solid: true, repeat: true, rests: 2 },
    { id: 'cooling', look: 'cooling', x: 30, y: 25, name: 'cooling', holds: 'cooled', solid: true, repeat: true, rests: 1 },
    { id: 'purge', look: 'purge', x: 34, y: 15, name: 'purge', holds: 'purged', solid: true },
    { id: 'stair_coffer', look: 'coffer', x: 3, y: 15, name: 'stair_coffer', holds: 'found_stair', solid: true },
    { id: 'pool_coffer', look: 'coffer', x: 35, y: 25, name: 'pool_coffer', test: 'strength', holds: 'found_pool', fail: [{ type: 'tire', n: 1 }], solid: true },
  ],
  contents: {
    vented: { text: 'vented', do: [{ type: 'gauge', id: 'pressure', n: -15 }] },
    cooled: { text: 'cooled', do: [{ type: 'gauge', id: 'pressure', n: -10, ease: 6 }] },
    purged: { text: 'purged', do: [{ type: 'gauge', id: 'pressure', n: -20 }, { type: 'open', object: SHORTCUT }] },
    found_stair: { text: 'found_stair', do: [{ type: 'give', item: 'healing_potion' }] },
    found_pool: { text: 'found_pool', do: [{ type: 'give', item: 'healing_potion' }] },
  },
  gauges: [{
    id: 'pressure', name: 'pressure', max: 100, start: 35, entered: { strong: 20, partial: 35, setback: 50, hollow: 50 }, perRound: 4, perHero: 2,
    warn: { at: 70, below: 45 }, grace: 1, keeper: { by: 'vhar', gain: 8, breaks: [4, 6, 8] },
  }],
  points: { landing: [{ x: 35, y: 18 }, { x: 35, y: 19 }, { x: 4, y: 10 }, { x: 5, y: 10 }, { x: 31, y: 24 }] },
  triggers: [
    { id: 'came_strong', on: { type: 'start' }, when: [{ type: 'entered', by: ['strong'] }], do: [say('came_strong')] },
    { id: 'came_partial', on: { type: 'start' }, when: [{ type: 'entered', by: ['partial'] }], do: [say('came_partial')] },
    { id: 'came_setback', on: { type: 'start' }, when: [{ type: 'entered', by: ['setback', 'hollow'] }], do: [say('came_setback', 'danger')] },
    // nothing here is hidden: he can be seen from the lock, and he has already started
    { id: 'opening', on: { type: 'start' }, do: [{ type: 'reveal', area: 'anillo' }, { type: 'reveal', area: 'custodio' }, say('opening')] },
    { id: 'warned', on: { type: 'gauge', id: 'pressure', is: 'warned' }, repeat: true, do: [say('warned', 'danger'), { type: 'role', defId: 'vhar', role: { kind: 'hunter' } }] },
    { id: 'calmed', on: { type: 'gauge', id: 'pressure', is: 'calmed' }, repeat: true, do: [say('calmed', 'system'), { type: 'role', defId: 'vhar', role: { kind: 'guard', area: 'custodio' } }] },
    { id: 'brim', on: { type: 'gauge', id: 'pressure', at: 100 }, repeat: true, do: [say('brim', 'danger')] },
    { id: 'half', on: { type: 'hurt', defId: 'vhar', below: 0.5 }, do: [{ type: 'turn', defId: 'vhar' }, say('half', 'danger')] },
    // the hounds that come then stay away from a small party in Act II
    { id: 'half_pack', on: { type: 'hurt', defId: 'vhar', below: 0.5 }, when: [{ type: 'act', act: 1 }], do: pack },
    { id: 'half_pack_act2', on: { type: 'hurt', defId: 'vhar', below: 0.5 }, when: [{ type: 'act', act: 2 }, { type: 'party', min: 4 }], do: pack },
    ...slower,
    { id: 'last', on: { type: 'hurt', defId: 'vhar', below: 0.25 }, do: [{ type: 'turn', defId: 'vhar' }, say('last', 'danger')] },
    // his fall is settled as it happens and the pressure only as the round closes: whoever fells him in time has won
    { id: 'felled', on: { type: 'killed', defId: 'vhar' }, when: [{ type: 'gauge', id: 'pressure', max: 69 }], do: [say('felled', 'system'), { type: 'objective', id: 'vhar', n: 1 }, { type: 'open', object: WAY_OUT }, { type: 'end', by: 'heroes', outcome: 'strong' }] },
    { id: 'felled_late', on: { type: 'killed', defId: 'vhar' }, do: [say('felled_late', 'system'), { type: 'objective', id: 'vhar', n: 1 }, { type: 'open', object: WAY_OUT }, { type: 'end', by: 'heroes', outcome: 'costly' }] },
    { id: 'burst', on: { type: 'gauge', id: 'pressure', is: 'broken' }, do: [say('burst', 'danger'), { type: 'end', by: 'hollow', outcome: 'setback' }] },
  ],
  outcomes: {
    strong: { title: 'end_cold', text: 'end_cold_told', scene: 'light', at: WAY_OUT }, costly: { title: 'end_costly', text: 'end_costly_told', scene: 'flight', at: WAY_OUT },
    setback: { title: 'end_boiled', text: 'end_boiled_told', scene: 'buried' }, hollow: { title: 'end_taken', text: 'end_taken_told', scene: 'dark' },
  },
  texts: {
    pressure: { es: 'La presión', en: 'The pressure' },
    thermal: { es: 'Volante de regulación térmica', en: 'Thermal regulation wheel' }, cooling: { es: 'Compuerta de enfriamiento', en: 'Cooling sluice' }, purge: { es: 'Palanca de purga', en: 'Purge lever' },
    stair_coffer: { es: 'Arcón del rellano', en: 'Landing coffer' }, pool_coffer: { es: 'Arcón del estanque', en: 'Pool coffer' },
    came_strong: { es: 'El crisol cuelga torcido. Le faltan los núcleos que sacasteis, y se le nota en el ruido: hierve a trompicones.', en: 'The crucible hangs askew. It is missing the cores you took, and you can hear it: it boils in fits and starts.' },
    came_partial: { es: 'El crisol hierve despacio. Con los núcleos que os dejasteis arriba tiene para un buen rato.', en: 'The crucible boils slowly. With the cores you left upstairs it has enough for a good while.' },
    came_setback: { es: 'El crisol va lleno. Casi todo lo que bajó por los conductos está ya dentro, y las cadenas empiezan a cantar.', en: 'The crucible is full. Nearly everything that came down the pipes is already in it, and the chains are beginning to sing.' },
    opening: { es: 'Al otro lado del pozo, en lo alto, alguien os ha visto entrar y no ha dejado lo que estaba haciendo.', en: 'Across the well, up on the dais, someone has seen you come in and has not stopped what they were doing.' },
    vented: { es: 'El volante cede. Un chorro de vapor sale por la bóveda y el crisol baja el tono.', en: 'The wheel gives. A jet of steam goes out through the vault and the crucible drops its voice.' },
    cooled: { es: 'La compuerta se alza y el agua corre por el canal. El hierro cruje. Lo que venga ahora subirá menos.', en: 'The sluice rises and water runs down the channel. The iron creaks. Whatever comes next will climb less.' },
    purged: { es: 'La palanca baja y no vuelve a subir. Los conductos sueltan todo lo que tenían, y al fondo se abre la reja de la escalera técnica.', en: 'The lever goes down and does not come back up. The pipes let out everything they had, and at the far end the gate of the service stair opens.' },
    found_stair: { es: 'Guantes de cerámica, una talla para cada mano. Y un frasco, sin empezar.', en: 'Ceramic gloves, a different size for each hand. And a flask, unopened.' },
    found_pool: { es: 'Botas secas junto al agua, bien puestas. Dentro de una, un frasco.', en: 'Dry boots beside the water, set neatly. Inside one of them, a flask.' },
    warned: { es: 'El crisol cambia de voz. El suelo del anillo quema a través de la suela, y Vhar baja de la plataforma.', en: 'The crucible changes its voice. The floor of the ring burns through your soles, and Vhar comes down from the dais.' },
    calmed: { es: 'El ruido se apaga hasta quedar en un murmullo. Vhar mira hacia arriba, y por un momento parece no saber qué hacer con las manos.', en: 'The noise dies down to a murmur. Vhar looks up, and for a moment he does not seem to know what to do with his hands.' },
    brim: { es: 'Las cadenas dejan de vibrar: ya no pueden más. Queda una ronda.', en: 'The chains stop shaking: they have nothing left to give. One round remains.' },
    half: { es: '«Me lo prometieron entero», dice Vhar. No se sabe si habla del crisol.', en: '“They promised it to me whole,” says Vhar. It is not clear he means the crucible.' },
    last: { es: 'A Vhar le queda un brazo que no es de cerámica. Lo esconde detrás de la espalda.', en: 'Vhar has one arm left that is not ceramic. He hides it behind his back.' },
    felled: { es: 'El crisol se queda sin quien lo escuche. Tarda poco en callarse.', en: 'The crucible has no one left to listen to it. It does not take long to fall silent.' },
    felled_late: { es: 'Vhar cae, pero el crisol no se ha enterado. Una cadena salta. Luego, otra.', en: 'Vhar falls, but the crucible has not noticed. A chain snaps. Then another.' },
    burst: { es: 'El crisol rompe a hervir. Vhar cierra los ojos, como quien oye por fin su nombre.', en: 'The crucible comes to the boil. Vhar closes his eyes, like someone who at last hears his name.' },
    end_cold: { es: 'El crisol frío', en: 'The cold crucible' },
    end_cold_told: { es: 'En la galería de evacuación hay treinta percheros, con el nombre de cada aprendiz. Os lleváis los nombres. Los guantes los dejáis.', en: 'In the evacuation gallery there are thirty coat pegs, each with an apprentice\'s name. You take the names. The gloves you leave.' },
    end_costly: { es: 'Lo que goteó', en: 'What dripped' },
    end_costly_told: { es: 'Salís corriendo por la galería con el ruido detrás. A la mañana siguiente la niebla del valle amanece verde, y tarda tres días en irse.', en: 'You run out along the gallery with the noise behind you. Next morning the mist in the valley comes up green, and takes three days to clear.' },
    end_boiled: { es: 'Rompió a hervir', en: 'It came to the boil' },
    end_boiled_told: { es: 'Os sacan del agua más abajo, enteros y con las cejas quemadas. Arriba, donde estaba el observatorio, hay una columna de vapor muy recta. Se ve desde todas partes.', en: 'You are pulled out of the water further down, in one piece and with your eyebrows burnt. Above, where the observatory stood, there is a very straight column of steam. It can be seen from everywhere.' },
    end_taken: { es: 'Aprendices', en: 'Apprentices' },
    end_taken_told: { es: 'Os despertáis en la galería de evacuación, cada uno bajo un perchero. En los ganchos hay guantes nuevos. Son de vuestra talla. Nadie vigila la puerta.', en: 'You wake in the evacuation gallery, each under a coat peg. On the hooks there are new pairs of gloves. They are your size. No one is watching the door.' },
  },
};

export const CRUCIBLE_OBSERVATORY: MapDef = {
  id: 'crucible_observatory', name: 'El Observatorio del Hollín', environment: OBSERVATORY_LIGHT, ...OBSERVATORY,
  intro: 'El observatorio dejó de mirar al cielo el día en que alguien encendió un horno en el patio.',
  startArea: 'recepcion', keyArea: 'patio', bossArea: 'galeria',
  areas: [
    { id: 'recepcion', name: 'La recepción', rect: { x0: 2, y0: 20, x1: 9, y1: 28 } },
    { id: 'pasarela', name: 'La pasarela', rect: { x0: 8, y0: 7, x1: 9, y1: 19 }, floor: 1 },
    { id: 'soportal', name: 'Bajo la pasarela', rect: { x0: 8, y0: 7, x1: 9, y1: 19 }, floor: 0 },
    { id: 'patio', name: 'El patio del horno', rect: { x0: 10, y0: 7, x1: 24, y1: 23 } },
    { id: 'galeria', name: 'La galería de condensación', rect: { x0: 6, y0: 1, x1: 25, y1: 6 } },
    { id: 'filtros', name: 'Los filtros inferiores', rect: { x0: 13, y0: 24, x1: 31, y1: 30 } },
    { id: 'taller', name: 'El taller', rect: { x0: 25, y0: 12, x1: 35, y1: 23 } },
    { id: 'anden', name: 'El andén de carga', rect: { x0: 26, y0: 3, x1: 34, y1: 11 } },
    { id: 'salida', name: 'La salida de mantenimiento', rect: { x0: 35, y0: 4, x1: 37, y1: 8 } },
  ],
  heroSpawns: [{ x: 8, y: 23 }, { x: 7, y: 22 }, { x: 7, y: 24 }, { x: 6, y: 23 }],
  lifts: [{ id: 'lift', low: [{ x: 26, y: 4 }, { x: 26, y: 5 }], high: [{ x: 25, y: 4 }, { x: 25, y: 5 }] }],
  enemies: [
    { defId: 'ash_watch', x: 19, y: 4, role: { kind: 'guard', area: 'galeria' } }, { defId: 'ash_watch', x: 23, y: 27, role: { kind: 'guard', area: 'filtros' } },
    { defId: 'ash_watch', x: 13, y: 3, role: { kind: 'guard', area: 'galeria' } }, { defId: 'ash_watch', x: 20, y: 26, role: { kind: 'guard', area: 'filtros' } },
    { defId: 'slag_hound', x: 30, y: 16, role: { kind: 'hunter' } }, { defId: 'slag_hound', x: 32, y: 20, role: { kind: 'hunter' } },
    { defId: 'slag_hound', x: 29, y: 19, role: { kind: 'hunter' } }, { defId: 'slag_hound', x: 33, y: 16, role: { kind: 'hunter' } },
    { defId: 'soot_automaton', x: 19, y: 12, role: { kind: 'guard', area: 'patio' } },
  ],
  reinforcementSpawns: [], loot: {}, clock: { rule: 'round', limit: 12 },
  decor: [
    { kind: 'round_pit', x: 16, y: 15, face: 'S' }, { kind: 'furnace', x: 16, y: 15, face: 'S' }, { kind: 'viaduct', x: 37, y: 6, face: 'E' },
    { kind: 'bay_twilight', x: 6, y: 2, face: 'S' }, { kind: 'bay_twilight', x: 8, y: 2, face: 'S' }, { kind: 'bay_twilight', x: 12, y: 1, face: 'S' }, { kind: 'bay_twilight', x: 14, y: 1, face: 'S' }, { kind: 'bay_twilight', x: 16, y: 1, face: 'S' }, { kind: 'bay_twilight', x: 20, y: 2, face: 'S' }, { kind: 'bay_twilight', x: 22, y: 2, face: 'S' },
    { kind: 'glass_dome', x: 15, y: 4, face: 'S' }, { kind: 'great_sphere', x: 15, y: 3, face: 'S' }, { kind: 'study_table', x: 20, y: 2, face: 'S' }, { kind: 'bookcase', x: 6, y: 2, face: 'S' }, { kind: 'tomes', x: 24, y: 2, face: 'W' },
    { kind: 'order_standard', x: 11, y: 9, face: 'S' }, { kind: 'order_standard', x: 14, y: 9, face: 'S' }, { kind: 'order_standard', x: 3, y: 21, face: 'E' }, { kind: 'order_standard', x: 3, y: 27, face: 'E' },
    { kind: 'fire_basket', x: 14, y: 23, face: 'S' }, { kind: 'fire_basket', x: 18, y: 23, face: 'S' }, { kind: 'fire_basket', x: 9, y: 21, face: 'S' }, { kind: 'fire_basket', x: 9, y: 27, face: 'S' }, { kind: 'fire_basket', x: 24, y: 12, face: 'S' },
    { kind: 'bay_banner', x: 24, y: 8, face: 'W' }, { kind: 'bay_banner', x: 24, y: 18, face: 'W' }, { kind: 'bay_pipes', x: 24, y: 10, face: 'W' }, { kind: 'coal_heap', x: 23, y: 20, face: 'N' }, { kind: 'crates', x: 3, y: 28, face: 'E' },
    { kind: 'vat_green', x: 13, y: 30, face: 'N' }, { kind: 'vat_green', x: 13, y: 27, face: 'E' }, { kind: 'alembic_green', x: 16, y: 30, face: 'N' }, { kind: 'vat_violet', x: 27, y: 30, face: 'N' }, { kind: 'vat_violet', x: 31, y: 30, face: 'N' }, { kind: 'alembic_violet', x: 24, y: 30, face: 'N' },
    { kind: 'bay_pipes', x: 31, y: 25, face: 'W' }, { kind: 'bay_pipes', x: 20, y: 30, face: 'N' }, { kind: 'bay_banner', x: 31, y: 27, face: 'W' }, { kind: 'floor_pipes', x: 22, y: 27, face: 'E' },
    { kind: 'bay_pipes', x: 33, y: 14, face: 'S' }, { kind: 'bay_pipes', x: 35, y: 18, face: 'W' }, { kind: 'bay_banner', x: 35, y: 16, face: 'W' }, { kind: 'workbench', x: 29, y: 14, face: 'S' }, { kind: 'crates', x: 35, y: 14, face: 'W' }, { kind: 'coal_heap', x: 35, y: 20, face: 'W' }, { kind: 'barrel_group', x: 34, y: 22, face: 'N' }, { kind: 'anvil', x: 31, y: 21, face: 'N' },
    { kind: 'crane', x: 31, y: 3, face: 'N' }, { kind: 'crates', x: 33, y: 10, face: 'N' }, { kind: 'barrel_group', x: 26, y: 3, face: 'S' }, { kind: 'crates', x: 27, y: 10, face: 'N' }, { kind: 'fire_basket', x: 33, y: 3, face: 'S' },
    { kind: 'undercroft_c', x: 10, y: 7, face: 'S' }, { kind: 'undercroft_a', x: 14, y: 7, face: 'S' }, { kind: 'undercroft_b', x: 17, y: 7, face: 'S' }, { kind: 'undercroft_a', x: 20, y: 7, face: 'S' }, { kind: 'undercroft_c', x: 23, y: 7, face: 'S' }, { kind: 'undercroft_b', x: 10, y: 21, face: 'E' }, { kind: 'creeper', x: 16, y: 7, face: 'S' }, { kind: 'creeper', x: 19, y: 7, face: 'S' }, { kind: 'creeper', x: 22, y: 7, face: 'S' }, { kind: 'creeper', x: 24, y: 17, face: 'W' }, { kind: 'creeper', x: 28, y: 24, face: 'S' }, { kind: 'creeper', x: 32, y: 14, face: 'S' },
    { kind: 'runner', x: 12, y: 5, face: 'S' }, { kind: 'runner', x: 12, y: 6, face: 'S' }, { kind: 'runner', x: 12, y: 7, face: 'S' }, { kind: 'runner', x: 12, y: 8, face: 'S' }, { kind: 'runner', x: 12, y: 9, face: 'S' }, { kind: 'boiler_green', x: 22, y: 24, face: 'S' }, { kind: 'boiler_violet', x: 26, y: 24, face: 'S' }, { kind: 'bay_shelf', x: 10, y: 2, face: 'S' }, { kind: 'candelabrum', x: 18, y: 1, face: 'S' },
    { kind: 'bay_hearth', x: 27, y: 19, face: 'E' }, { kind: 'store_shelf', x: 27, y: 21, face: 'E' }, { kind: 'grindstone', x: 28, y: 14, face: 'S' }, { kind: 'bay_hearth', x: 26, y: 9, face: 'E' }, { kind: 'store_shelf', x: 27, y: 3, face: 'S' }, { kind: 'fire_basket', x: 29, y: 10, face: 'S' }, { kind: 'fire_basket', x: 35, y: 17, face: 'W' }, { kind: 'arms_rack', x: 32, y: 14, face: 'S' }, { kind: 'harness', x: 34, y: 14, face: 'S' }, { kind: 'candelabrum', x: 24, y: 24, face: 'S' },
  ],
  objectives: [{ id: 'cores', text: 'Saca los núcleos de condensación por el andén', total: 5 }],
  mission: { next: { mapId: 'crucible_chamber' }, encounter: RESCUE },
};

export const CRUCIBLE_CHAMBER: MapDef = {
  id: 'crucible_chamber', name: 'La Cámara del Crisol', environment: CHAMBER_LIGHT, ...CHAMBER,
  intro: 'El crisol cuelga de cuatro cadenas. Las cadenas no se mueven. Lo que hay dentro, sí.',
  startArea: 'esclusa', keyArea: 'anillo', bossArea: 'custodio',
  areas: [
    { id: 'esclusa', name: 'La esclusa', rect: { x0: 14, y0: 26, x1: 22, y1: 33 } },
    { id: 'anillo', name: 'El anillo de pasarelas', rect: { x0: 10, y0: 8, x1: 27, y1: 25 } },
    { id: 'custodio', name: 'La plataforma del Custodio', rect: { x0: 12, y0: 2, x1: 25, y1: 7 } },
    { id: 'termica', name: 'La regulación térmica', rect: { x0: 2, y0: 4, x1: 11, y1: 7 } },
    { id: 'termica_sur', name: 'La escalera térmica', rect: { x0: 2, y0: 8, x1: 8, y1: 12 } },
    { id: 'rellano', name: 'El rellano de poniente', rect: { x0: 2, y0: 13, x1: 9, y1: 17 } },
    { id: 'evacuacion', name: 'La galería de evacuación', rect: { x0: 2, y0: 18, x1: 9, y1: 27 } },
    { id: 'purga', name: 'La purga', rect: { x0: 28, y0: 12, x1: 36, y1: 21 } },
    { id: 'enfriamiento', name: 'El enfriamiento', rect: { x0: 28, y0: 22, x1: 36, y1: 31 } },
  ],
  heroSpawns: [{ x: 18, y: 30 }, { x: 17, y: 31 }, { x: 19, y: 31 }, { x: 18, y: 32 }],
  enemies: [
    { defId: 'vhar', x: 18, y: 5, role: { kind: 'guard', area: 'custodio' } },
    { defId: 'ash_watch', x: 14, y: 6, role: { kind: 'guard', area: 'custodio' } }, { defId: 'ash_watch', x: 32, y: 17 },
    { defId: 'ash_watch', x: 23, y: 6, role: { kind: 'guard', area: 'custodio' } }, { defId: 'ash_watch', x: 7, y: 9 },
    { defId: 'slag_hound', x: 13, y: 16 }, { defId: 'slag_hound', x: 23, y: 18 }, { defId: 'slag_hound', x: 32, y: 25 }, { defId: 'slag_hound', x: 5, y: 14 },
  ],
  reinforcementSpawns: [{ x: 35, y: 18 }, { x: 4, y: 10 }, { x: 31, y: 24 }], loot: {},
  decor: [
    { kind: 'round_ring', x: 18, y: 17, face: 'S' }, { kind: 'crucible', x: 18, y: 17, face: 'S' },
    { kind: 'bay_emblem', x: 18, y: 2, face: 'S' }, { kind: 'bay_banner', x: 13, y: 2, face: 'S' }, { kind: 'bay_banner', x: 16, y: 2, face: 'S' }, { kind: 'bay_banner', x: 20, y: 2, face: 'S' }, { kind: 'bay_banner', x: 23, y: 2, face: 'S' }, { kind: 'bay_pipes', x: 25, y: 4, face: 'W' }, { kind: 'bay_chains', x: 25, y: 6, face: 'W' },
    { kind: 'fire_basket', x: 8, y: 5, face: 'S' }, { kind: 'fire_basket', x: 6, y: 10, face: 'S' }, { kind: 'fire_basket', x: 3, y: 17, face: 'S' }, { kind: 'fire_basket', x: 7, y: 26, face: 'S' }, { kind: 'fire_basket', x: 36, y: 18, face: 'S' }, { kind: 'fire_basket', x: 30, y: 30, face: 'S' }, { kind: 'fire_basket', x: 36, y: 30, face: 'S' }, { kind: 'fire_basket', x: 14, y: 30, face: 'S' }, { kind: 'fire_basket', x: 22, y: 30, face: 'S' }, { kind: 'order_standard', x: 13, y: 7, face: 'S' }, { kind: 'order_standard', x: 24, y: 7, face: 'S' }, { kind: 'order_standard', x: 15, y: 32, face: 'N' }, { kind: 'order_standard', x: 21, y: 32, face: 'N' },
    { kind: 'bay_pipes', x: 2, y: 8, face: 'E' }, { kind: 'bay_banner', x: 6, y: 4, face: 'S' }, { kind: 'coal_heap', x: 3, y: 5, face: 'E' }, { kind: 'barrel_group', x: 7, y: 4, face: 'S' }, { kind: 'vat_green', x: 2, y: 9, face: 'E' },
    { kind: 'bay_pipes', x: 3, y: 16, face: 'E' }, { kind: 'bay_chains', x: 2, y: 22, face: 'E' }, { kind: 'bay_chains', x: 2, y: 25, face: 'E' }, { kind: 'crates', x: 3, y: 26, face: 'E' },
    { kind: 'bay_pipes', x: 33, y: 12, face: 'S' }, { kind: 'bay_pipes', x: 36, y: 13, face: 'W' }, { kind: 'bay_banner', x: 36, y: 16, face: 'W' }, { kind: 'candelabrum', x: 33, y: 12, face: 'S' }, { kind: 'alembic_violet', x: 35, y: 13, face: 'S' }, { kind: 'fire_basket', x: 29, y: 13, face: 'S' }, { kind: 'coal_heap', x: 30, y: 20, face: 'N' },
    { kind: 'bay_pipes', x: 36, y: 24, face: 'W' }, { kind: 'bay_pipes', x: 36, y: 28, face: 'W' }, { kind: 'bay_pipes', x: 33, y: 31, face: 'N' }, { kind: 'bay_banner', x: 36, y: 26, face: 'W' }, { kind: 'vat_green', x: 30, y: 31, face: 'N' }, { kind: 'crates', x: 36, y: 24, face: 'W' }, { kind: 'bay_chains', x: 29, y: 29, face: 'E' },
    { kind: 'bay_banner', x: 14, y: 31, face: 'E' }, { kind: 'bay_banner', x: 22, y: 30, face: 'W' }, { kind: 'bay_pipes', x: 18, y: 33, face: 'N' }, { kind: 'bay_pipes', x: 21, y: 33, face: 'N' },
    { kind: 'weir', x: 14, y: 8, face: 'S' }, { kind: 'weir', x: 22, y: 8, face: 'S' }, { kind: 'weir', x: 28, y: 13, face: 'W' }, { kind: 'weir', x: 8, y: 20, face: 'E' }, { kind: 'boiler_red', x: 4, y: 4, face: 'S' }, { kind: 'boiler_violet', x: 31, y: 12, face: 'S' }, { kind: 'boiler_green', x: 31, y: 23, face: 'S' }, { kind: 'runner', x: 18, y: 4, face: 'S' }, { kind: 'runner', x: 18, y: 5, face: 'S' }, { kind: 'runner', x: 18, y: 6, face: 'S' }, { kind: 'runner', x: 18, y: 7, face: 'S' }, { kind: 'runner', x: 18, y: 8, face: 'S' }, { kind: 'runner', x: 18, y: 9, face: 'S' },
    { kind: 'bay_hearth', x: 2, y: 20, face: 'E' }, { kind: 'candelabrum', x: 15, y: 2, face: 'S' }, { kind: 'candelabrum', x: 22, y: 2, face: 'S' }, { kind: 'fire_basket', x: 12, y: 3, face: 'S' }, { kind: 'fire_basket', x: 25, y: 3, face: 'S' }, { kind: 'study_table', x: 6, y: 13, face: 'S' }, { kind: 'dripstone', x: 2, y: 26, face: 'E' }, { kind: 'store_shelf', x: 7, y: 24, face: 'W' },
  ],
  objectives: [{ id: 'vhar', text: 'Derriba al Custodio Vhar', total: 1 }],
  mission: { encounter: CONFRONTATION },
};
