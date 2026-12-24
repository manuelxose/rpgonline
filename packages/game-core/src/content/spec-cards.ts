import type { AbilityDef } from './abilities';

/**
 * Cards of the specializations (REGLAMENTO §19, docs/especializaciones). Same AbilityDef as every other card: `kind` tells the
 * ones that are never played by hand (a passive is always on; a reaction answers on its own in its `window`, once per round,
 * and pays its fatigue then). What each `special`, zone and passive does lives in ../specialization.ts, by the ids below.
 */
type Card = Partial<AbilityDef> & Pick<AbilityDef, 'name' | 'description' | 'hint'>;
const free = { cost: 0, cooldown: 0, range: 0, los: false, style: 'support', targeting: 'self' } as const;

const passive = (d: Card): Omit<AbilityDef, 'id'> => ({ ...free, kind: 'passive', ...d });
const reaction = (d: Card & Pick<AbilityDef, 'window'>): Omit<AbilityDef, 'id'> => ({ ...free, kind: 'reaction', fatigue: 1, ...d });
/** Costs no action, only fatigue. */
const quick = (d: Card): Omit<AbilityDef, 'id'> => ({ ...free, fatigue: 1, ...d });
const action = (d: Card): Omit<AbilityDef, 'id'> => ({ ...free, cost: 1, fatigue: 2, ...d });

const CARDS: Record<string, Omit<AbilityDef, 'id'>> = {
  // ---------------- weapon cards of the new gear
  saber_cut: { name: 'Corte de sable', description: 'Marfil + 1 carmesí + 1 ámbar cuerpo a cuerpo. ✦: Perforante 2.', cost: 1, cooldown: 0, style: 'melee', targeting: 'enemy', range: 1, los: true, dice: ['crimson', 'amber'], ember: { pierce: 2 }, hint: 'attack', oncePerActivation: false },
  dirk_lunge: { name: 'Estocada corta', description: 'Con la hoja corta: marfil + 1 carmesí cuerpo a cuerpo. Perforante 2.', cost: 1, cooldown: 0, style: 'melee', targeting: 'enemy', range: 1, los: true, dice: ['crimson'], pierce: 2, hint: 'attack', oncePerActivation: false },

  // ---------------- Segador de la Guardia
  steel_step: quick({ name: 'Paso de acero', description: 'Si ya te has movido y aún no has atacado, da un paso a una casilla libre adyacente: tu próximo ataque hace +1 de daño. Cuesta 1 de fatiga.', targeting: 'cell', range: 1, special: 'steel_step', needs: 'moved', hint: 'move' }),
  iron_rhythm: passive({ name: 'Ritmo de hierro', description: 'Una vez por ronda, si atacas con una carta distinta a la de tu ataque anterior, haces +1 de daño.', hint: 'attack' }),
  ashen_feint: reaction({ name: 'Finta cenicienta', window: 'after_defence', description: 'Cuando un enemigo adyacente te ataca y no te hiere, te apartas 1 casilla. Cuesta 1 de fatiga.', hint: 'move' }),
  breach_dance: { ...action({ name: 'Danza de la brecha', description: 'Hasta el final del turno, cada enemigo distinto al que hieras te da 2 de movimiento y +1 de daño en tu próximo ataque (máximo 3 enemigos). No gasta acción. Cuesta 2 de fatiga.', special: 'stance', stance: 'dance', hint: 'attack' }), cost: 0 },

  // ---------------- Bastión del Hierro
  guard_formation: quick({ name: 'Formación de guardia', description: 'Un aliado adyacente suma 2 ▲ a su próxima defensa y tú 1 ▲ a la tuya. Dura hasta el final de la ronda siguiente. Cuesta 1 de fatiga.', targeting: 'ally', range: 1, los: true, special: 'guard_formation', hint: 'buff' }),
  firm_footing: passive({ name: 'Punto firme', description: 'Una vez por ronda, el primer empujón o arrastre enemigo no te mueve.', hint: 'buff' }),
  iron_escort: reaction({ name: 'Escolta de acero', window: 'before_defence', description: 'Cuando un ataque va a alcanzar a un aliado a 3 casillas o menos, acudes a una casilla libre junto a él: el ataque sigue, pero él suma 1 dado de acero a esa defensa. Cuesta 1 de fatiga.', range: 3, hint: 'buff' }),
  walking_wall: action({ name: 'Muralla itinerante', description: 'Línea defensiva de 3x3 alrededor de ti hasta el final de la ronda siguiente. Los aliados dentro suman 1 ▲ a su próxima defensa. Quien empieza su turno en ella gana Escudado 2 si tiene un enemigo al lado; si no, 2 de movimiento. Cuesta 2 de fatiga.', special: 'zone', zone: { kind: 'wall', radius: 1, rounds: 2, max: 1 }, radius: 1, hint: 'buff' }),

  // ---------------- Quebrantador
  savage_pulse: quick({ name: 'Pulso salvaje', description: 'Pierdes Escudado y no puedes ganarlo hasta tu próximo turno. Hasta el final de este, tus ataques hacen +1 de daño. Cuesta 1 de fatiga.', special: 'stance', stance: 'fury', needs: 'unspent', hint: 'attack' }),
  hardened_hide: passive({ name: 'Cuerpo curtido', description: 'Si acabas tu turno habiendo atacado y con un enemigo al lado, sumas 2 ▲ a tu próxima defensa.', hint: 'buff' }),
  rupture_blow: { ...action({ name: 'Impacto de ruptura', description: 'Ataque con tu arma. Si hiere, empuja 1 casilla; si no hay sitio detrás, el golpe lo deja Debilitado. Cuesta 1 de fatiga.', targeting: 'enemy', range: 1, los: true, style: 'melee', dice: ['crimson', 'amber'], weaponAttack: true, special: 'rupture', hint: 'attack' }), fatigue: 1 },
  last_gasp_flash: action({ name: 'Fulgor del último aliento', description: 'Solo con Pulso salvaje activo. Ataque con tu arma a cada enemigo adyacente, con +1 de daño más. El Pulso termina y no puede volver esta ronda. Cuesta 2 de fatiga.', radius: 1, style: 'melee', dice: ['crimson', 'amber'], weaponAttack: true, special: 'last_gasp', needs: 'fury', hint: 'attack' }),

  // ---------------- Artífice de Sellos
  trace_seal: quick({ name: 'Trazar el sello', description: 'Graba un sello en una casilla libre a 4 casillas o menos, hasta el final de la ronda siguiente (máximo 2). Una vez por ronda, el héroe que ataque desde un sello hace +1 de daño. Cuesta 1 de fatiga.', targeting: 'cell', range: 4, los: true, special: 'zone', zone: { kind: 'seal', radius: 0, rounds: 2, max: 2 }, hint: 'magic' }),
  latent_resonance: passive({ name: 'Resonancia latente', description: 'El primer aliado que usa un sello en cada ronda gana además 2 de movimiento o, si su ataque es a distancia, 2 de alcance para ese ataque.', hint: 'magic' }),
  threshold_closing: reaction({ name: 'Cierre del umbral', window: 'enemy_turn', description: 'Cuando un enemigo a 3 casillas o menos de un sello tuyo va a moverse, consumes el sello: su Movimiento baja 2 en ese turno, sin bajar de 1. Cuesta 1 de fatiga.', hint: 'magic' }),
  convergence: action({ name: 'Convergencia', description: 'Consume dos sellos tuyos y abre en uno de ellos una zona de 3x3 hasta el final de la ronda siguiente: los aliados dentro hacen +1 de daño y suman 1 ▲. Cuesta 2 de fatiga.', targeting: 'cell', range: 6, radius: 1, special: 'convergence', zone: { kind: 'convergence', radius: 1, rounds: 2, max: 1 }, needs: 'seals', hint: 'magic' }),

  // ---------------- Custodio de las Cenizas
  gather_vestiges: passive({ name: 'Recoger vestigios', description: 'Empiezas cada tramo con 1 vestigio. Cuando un enemigo cae a 4 casillas o menos, ganas otro (máximo 2) y recuperas 1 de fatiga.', hint: 'magic' }),
  soot_servant: quick({ name: 'Servidor de hollín', description: 'Gasta 1 vestigio: un servidor de hollín aparece a 3 casillas o menos durante 3 rondas (máximo 1). No bloquea ni puede ser atacado. Los ataques contra enemigos a su lado ganan Perforante 1, y al acabar tu turno avanza 3 casillas hacia el enemigo más cercano. Cuesta 1 de fatiga.', targeting: 'cell', range: 3, los: true, special: 'zone', zone: { kind: 'servant', radius: 1, rounds: 3, max: 1 }, needs: 'vestige', hint: 'magic' }),
  veil_of_remains: quick({ name: 'Velo de restos', description: 'Gasta 1 vestigio: hasta el final de la ronda siguiente, quien esté en una casilla a 4 casillas o menos suma 2 ▲ a su defensa. No tapa la visión. Cuesta 1 de fatiga.', targeting: 'cell', range: 4, los: true, special: 'zone', zone: { kind: 'ash_veil', radius: 0, rounds: 2, max: 1 }, needs: 'vestige', hint: 'buff' }),
  ember_pact: { ...action({ name: 'Pacto del rescoldo', description: 'Disuelve a tu servidor: tú o un aliado a 4 casillas o menos hacéis +3 de daño en el próximo ataque y sumáis 2 ▲ a la próxima defensa. No gasta acción. Cuesta 2 de fatiga.', targeting: 'allyOrSelf', range: 4, special: 'ember_pact', needs: 'servant', hint: 'buff' }), cost: 0 },

  // ---------------- Geómetra del Velo
  anchor_point: quick({ name: 'Punto de anclaje', description: 'Clava un ancla visible en una casilla libre a 4 casillas o menos durante 3 rondas (máximo 1). Quien ataca a un enemigo a 1 casilla del ancla gana Perforante 1. Cuesta 1 de fatiga.', targeting: 'cell', range: 4, los: true, special: 'zone', zone: { kind: 'anchor', radius: 1, rounds: 3, max: 1 }, hint: 'magic' }),
  position_echo: passive({ name: 'Eco de posición', description: 'El primer héroe que acaba su turno a 1 casilla o menos de tu ancla en cada ronda reserva 2 de movimiento para el siguiente.', hint: 'move' }),
  space_fold: { ...action({ name: 'Pliegue del espacio', description: 'Apareces en tu ancla, que se consume. Si hay un aliado en ella, cambiáis de sitio. No gasta acción. Cuesta 1 de fatiga.', special: 'space_fold', needs: 'anchor', hint: 'move' }), cost: 0, fatigue: 1 },
  impossible_chamber: action({ name: 'Cámara imposible', description: 'Tu ancla se abre en una zona de 3x3 hasta el final de la ronda siguiente: cada casilla cuesta 1 de movimiento más a los enemigos, y el primer aliado que empieza su turno dentro en cada ronda gana 3 de movimiento. Cuesta 2 de fatiga.', special: 'chamber', zone: { kind: 'chamber', radius: 1, rounds: 2, max: 1 }, needs: 'anchor', hint: 'magic' }),

  // ---------------- Vigía del Umbral
  read_trail: passive({ name: 'Rastro leído', description: 'Cuando el grupo descubre una zona, ves las trampas de esa zona a 6 casillas o menos y ganas 1 de movimiento para tu próximo turno.', hint: 'buff' }),
  high_post: quick({ name: 'Puesto elevado', description: 'Si no te has movido este turno, preparas la posición: hasta que te muevas, tus disparos hacen +1 de daño y ganan 2 de alcance. Cuesta 1 de fatiga.', special: 'stance', stance: 'perch', needs: 'still', hint: 'attack' }),
  containing_shot: reaction({ name: 'Disparo de contención', window: 'enemy_turn', description: 'Cuando un enemigo a la vista a 5 casillas o menos va a moverse, lo frenas: su Movimiento baja 2 en ese turno, sin bajar de 1. Cuesta 1 de fatiga.', range: 5, hint: 'attack' }),
  terrain_mastery: action({ name: 'Dominio del terreno', description: 'Señala un sector visible de 5x5 a 5 casillas o menos hasta el final de la ronda siguiente: cada casilla cuesta 1 de movimiento más a los enemigos, y los héroes que empiezan su turno dentro ganan 2 de movimiento. Se pierde si te hieren. Cuesta 2 de fatiga.', targeting: 'cell', range: 5, los: true, radius: 2, special: 'zone', zone: { kind: 'sector', radius: 2, rounds: 2, max: 1 }, hint: 'magic' }),

  // ---------------- Tejedor de Penumbras
  veiled_trail: quick({ name: 'Huella velada', description: 'Deja una penumbra de 3x3 a tu alrededor hasta el final de la ronda siguiente (máximo 2). Los enemigos a más de 2 casillas no pueden elegir a quien esté dentro, salvo que haya atacado esta ronda. Cuesta 1 de fatiga.', special: 'zone', zone: { kind: 'gloom', radius: 1, rounds: 2, max: 2 }, radius: 1, hint: 'move' }),
  shade_edge: passive({ name: 'Borde umbrío', description: 'La primera vez que sales de una penumbra en cada ronda, ganas 2 de movimiento y tu próximo ataque hace +1 de daño.', hint: 'move' }),
  veil_slip: quick({ name: 'Desliz del velo', description: 'Desde una penumbra tuya, apareces en otra casilla libre en penumbra a 6 casillas o menos. Cuesta 1 de fatiga.', targeting: 'cell', range: 6, special: 'veil_slip', needs: 'gloom', hint: 'move' }),
  tactical_eclipse: action({ name: 'Eclipse táctico', description: 'Penumbra de 5x5 a 4 casillas o menos hasta el final de la ronda siguiente. Cada héroe dentro gana 2 de movimiento. Cuesta 2 de fatiga.', targeting: 'cell', range: 4, los: true, radius: 2, special: 'eclipse', zone: { kind: 'gloom', radius: 2, rounds: 2, max: 2 }, hint: 'move' }),

  // ---------------- Buscavetas
  quick_hands: passive({ name: 'Manos rápidas', description: 'La primera vez que interactúas o buscas en cada turno, ganas 2 de movimiento.', hint: 'move' }),
  step_trap: quick({ name: 'Trampa de paso', description: 'Coloca una trampa visible en una casilla libre a 3 casillas o menos durante 3 rondas (máximo 1). El primer enemigo que la pisa se detiene y sufre 2 de daño. Cuesta 1 de fatiga.', targeting: 'cell', range: 3, los: true, special: 'zone', zone: { kind: 'snare', radius: 0, rounds: 3, max: 1 }, hint: 'attack' }),
  favorable_angle: reaction({ name: 'Ángulo favorable', window: 'foe_shoved', description: 'Cuando un aliado empuja o arrastra a un enemigo a 5 casillas o menos, o cae en tu trampa, tu próximo ataque contra él hace +2 de daño. Cuesta 1 de fatiga.', range: 5, hint: 'attack' }),
  calculated_haul: { ...action({ name: 'Botín calculado', description: 'Un aliado a 3 casillas o menos recibe lo que más le falta: se libra de un estado; si no tiene ninguno, recupera 2 de fatiga; si tampoco, hace +2 de daño en su próximo ataque. No gasta acción. Cuesta 1 de fatiga.', targeting: 'ally', range: 3, special: 'haul', hint: 'buff' }), cost: 0, fatigue: 1 },

  // ---------------- Mediador del Rescoldo
  ember_signal: quick({ name: 'Señal del rescoldo', description: 'Enlaza a un aliado a 4 casillas o menos hasta el final de la ronda siguiente: el próximo ataque que lo hiera hace 2 menos de daño y el enlace se apaga. Cuesta 1 de fatiga.', targeting: 'ally', range: 4, los: true, special: 'bond', hint: 'buff' }),
  memory_of_living: passive({ name: 'Memoria de los vivos', description: 'Una vez por ronda, cuando tu enlace protege a su aliado, recuperas 1 de fatiga y él 1 ♥.', hint: 'heal' }),
  threshold_guide: reaction({ name: 'Guía del umbral', window: 'after_defence', description: 'Cuando termina un ataque contra tu aliado enlazado, si sigue en pie y hay una casilla mejor, da un paso para apartarse. El enlace se apaga. Cuesta 1 de fatiga.', hint: 'move' }),
  memory_circle: action({ name: 'Círculo de memoria', description: 'Tu enlace se abre en una zona de 3x3 alrededor de ese aliado hasta el final de la ronda siguiente. Los héroes dentro curan 2 ahora, y 2 más al empezar su turno en ella. Cuesta 2 de fatiga.', special: 'memory_circle', zone: { kind: 'memory', radius: 1, rounds: 2, max: 1 }, needs: 'bond', hint: 'heal' }),

  // ---------------- Guardaluz
  shelter_light: { ...action({ name: 'Luz de refugio', description: 'Tú o un aliado a 4 casillas o menos ganáis Escudado 2 durante 2 rondas y, a media vida o menos, curáis 3. Cuesta 1 de fatiga.', targeting: 'allyOrSelf', range: 4, los: true, applies: { status: 'shielded', rounds: 2, value: 2 }, special: 'shelter', hint: 'heal' }), fatigue: 1 },
  vigil: passive({ name: 'Vigilia', description: 'Una vez por ronda, al usar una carta de apoyo sobre otro héroe sumas 1 ▲ a tu próxima defensa.', hint: 'buff' }),
  steady_hand: reaction({ name: 'Mano firme', window: 'shield_ends', description: 'Cuando se agota o caduca un Escudado que diste tú, ese aliado cura 2 si sigue en pie. Cuesta 1 de fatiga.', hint: 'heal' }),
  moving_sanctuary: action({ name: 'Santuario móvil', description: 'Zona de 3x3 que te acompaña hasta el final de la ronda siguiente. Quien empieza su turno dentro cura 2 si está herido; si no, gana Escudado 1. Cuesta 2 de fatiga.', radius: 1, special: 'zone', zone: { kind: 'sanctuary', radius: 1, rounds: 2, max: 1 }, hint: 'heal' }),

  // ---------------- Cronista del Eco
  marching_beat: quick({ name: 'Compás de marcha', description: 'Marca un motivo que te acompaña hasta el final de la ronda siguiente. Los héroes que empiezan su turno a 2 casillas o menos de ti ganan 2 de movimiento y curan 1. Cuesta 1 de fatiga.', radius: 2, special: 'zone', zone: { kind: 'motif', radius: 2, rounds: 2, max: 1 }, hint: 'buff' }),
  motif_answer: passive({ name: 'Respuesta al motivo', description: 'El primer aliado que se mueve gracias a tu motivo en cada ronda hace además +1 de daño en su próximo ataque.', hint: 'attack' }),
  cadence_change: reaction({ name: 'Cambio de cadencia', window: 'before_defence', description: 'Cuando un ataque va a alcanzar a un aliado a media vida o menos dentro de tu motivo, el motivo termina y ese aliado suma 2 ▲ a esa defensa. Cuesta 1 de fatiga.', hint: 'buff' }),
  ember_chorus: action({ name: 'Coro del rescoldo', description: 'Consume tu motivo: cada héroe a 3 casillas o menos recupera 1 de fatiga, gana 2 de movimiento y hace +1 de daño en su próximo ataque. Cuesta 2 de fatiga.', radius: 3, special: 'chorus', needs: 'motif', hint: 'buff' }),

  // ---------------- personal cards of the protected heroes, each drawn from what that hero already does
  furnace_temper: passive({ name: 'Temple del horno', description: 'Tus ataques contra un enemigo Ardiendo hacen +1 de daño.', hint: 'attack' }),
  last_sheaf: passive({ name: 'La última gavilla', description: 'Una vez por ronda, si un solo golpe tuyo hiere a dos o más enemigos, recuperas 1 de fatiga y sumas 1 ▲ a tu próxima defensa.', hint: 'attack' }),
  house_round: passive({ name: 'Invita la casa', description: 'Cuando tu Carcajada le devuelve el aliento a un héroe, su próximo ataque hace además +1 de daño.', hint: 'buff' }),
  roll_call: passive({ name: 'Pasar lista', description: 'Al empezar tu turno, si hay un compañero derribado o a media vida a 3 casillas o menos, los dos sumáis 2 ▲ a vuestra próxima defensa.', hint: 'buff' }),
};

export const SPEC_CARDS: Record<string, AbilityDef> = Object.fromEntries(Object.entries(CARDS).map(([id, d]) => [id, { id, ...d }]));
