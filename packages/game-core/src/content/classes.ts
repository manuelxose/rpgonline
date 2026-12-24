import { HEROES, type Archetype, type HeroId } from './units';

/**
 * A specialization (REGLAMENTO §19; «clase» in the save files): chosen once per campaign; gives starting gear, a free initial
 * card and a deck bought with XP. Every deck is worth 9 XP and a hero can spend 8 before the last mission, so no one owns it all.
 */
export interface ClassDef {
  id: string;
  archetype: Archetype;
  /** Only this hero's: whoever has classes of their own does not take those of the archetype. */
  hero?: string;
  name: string;
  idea: string;
  /** Starting equipment: never traded, resold for 25. A hero in its own specialization brings its own weapon (items.ts KITS). */
  gear: string[];
  basic: string;
  /** Cards bought at camp, each for 1 to 3 XP. */
  deck: { ability: string; xp: 1 | 2 | 3 }[];
}

const c = (d: Omit<ClassDef, 'deck'> & { deck: [one: string, one: string, two: string, two: string, three: string] }): ClassDef =>
  ({ ...d, deck: d.deck.map((ability, i) => ({ ability, xp: ([1, 1, 2, 2, 3] as const)[i]! })) });

export const CLASSES: Record<string, ClassDef> = {
  // ---------------- warriors
  reaper: c({ id: 'reaper', archetype: 'warrior', name: 'Segador de la Guardia', idea: 'Dos hojas cortas, pasos medidos y varios enemigos a la vez.', gear: ['watch_saber', 'watch_dirk'], basic: 'steel_step',
    deck: ['iron_rhythm', 'rending_blow', 'ashen_feint', 'ram', 'breach_dance'] }),
  bastion: c({ id: 'bastion', archetype: 'warrior', name: 'Bastión del Hierro', idea: 'Cubre a los suyos y sostiene el frente.', gear: ['guard_blade', 'guard_shield'], basic: 'guard_formation',
    deck: ['firm_footing', 'interception', 'iron_escort', 'last_bastion', 'walking_wall'] }),
  breaker: c({ id: 'breaker', archetype: 'warrior', name: 'Quebrantador', idea: 'Cambia protección por daño y remata en círculo.', gear: ['twin_axe'], basic: 'savage_pulse',
    deck: ['hardened_hide', 'whirling_axe', 'rupture_blow', 'headsman_stroke', 'last_gasp_flash'] }),
  // ---------------- mages
  sealwright: c({ id: 'sealwright', archetype: 'mage', name: 'Artífice de Sellos', idea: 'Prepara el suelo antes de que empiece la pelea.', gear: ['ember_staff'], basic: 'trace_seal',
    deck: ['latent_resonance', 'fireball', 'threshold_closing', 'inferno', 'convergence'] }),
  ashkeeper: c({ id: 'ashkeeper', archetype: 'mage', name: 'Custodio de las Cenizas', idea: 'Lo que cae alimenta a un servidor de hollín.', gear: ['frost_rod', 'ash_reliquary'], basic: 'gather_vestiges',
    deck: ['soot_servant', 'ice_shard', 'veil_of_remains', 'glacial_prison', 'ember_pact'] }),
  veilwright: c({ id: 'veilwright', archetype: 'mage', name: 'Geómetra del Velo', idea: 'Clava un ancla y dobla el espacio a su alrededor.', gear: ['storm_rod', 'veil_orrery'], basic: 'anchor_point',
    deck: ['position_echo', 'teleport', 'space_fold', 'blizzard', 'impossible_chamber'] }),
  // ---------------- scouts
  watcher: c({ id: 'watcher', archetype: 'scout', name: 'Vigía del Umbral', idea: 'Lee el terreno y lo domina a distancia.', gear: ['forest_bow'], basic: 'read_trail',
    deck: ['high_post', 'double_shot', 'containing_shot', 'piercing_shot', 'terrain_mastery'] }),
  gloomweaver: c({ id: 'gloomweaver', archetype: 'scout', name: 'Tejedor de Penumbras', idea: 'Pelea desde sombras que teje sobre el tablero.', gear: ['road_hatchet', 'smoke_glass'], basic: 'veiled_trail',
    deck: ['shade_edge', 'venom_blade', 'veil_slip', 'shadow_strike', 'tactical_eclipse'] }),
  veinseeker: c({ id: 'veinseeker', archetype: 'scout', name: 'Buscavetas', idea: 'Herramientas, trampas y la ocasión justa.', gear: ['twin_daggers', 'vein_tools'], basic: 'quick_hands',
    deck: ['step_trap', 'disengage', 'favorable_angle', 'throwing_knives', 'calculated_haul'] }),
  // ---------------- healers
  embermediator: c({ id: 'embermediator', archetype: 'healer', name: 'Mediador del Rescoldo', idea: 'Enlaza a un aliado con quienes ya no están.', gear: ['crow_crook', 'stone_reliquary'], basic: 'ember_signal',
    deck: ['memory_of_living', 'purification', 'threshold_guide', 'mending_prayer', 'memory_circle'] }),
  lightwarden: c({ id: 'lightwarden', archetype: 'healer', name: 'Guardaluz', idea: 'Protección directa y un refugio que camina.', gear: ['light_mace', 'solar_relic', 'brass_lamp'], basic: 'shelter_light',
    deck: ['vigil', 'divine_shield', 'steady_hand', 'radiant_ward', 'moving_sanctuary'] }),
  echochronicler: c({ id: 'echochronicler', archetype: 'healer', name: 'Cronista del Eco', idea: 'Lleva el compás: el grupo se mueve con él.', gear: ['light_mace', 'echo_psaltery'], basic: 'marching_beat',
    deck: ['motif_answer', 'blessing', 'cadence_change', 'mending_prayer', 'ember_chorus'] }),
  // ---------------- personal ones: only their own cards, nothing from the twelve above
  dawnsmith: c({ id: 'dawnsmith', archetype: 'healer', hero: 'dorrin', name: 'Herrero del Alba', idea: 'Cura, prende y golpea sobre lo que arde.', gear: ['votive_hammer'], basic: 'healing_light',
    deck: ['divine_shield', 'judgement', 'holy_fire', 'furnace_temper', 'martyr_hammer'] }),
  sunreaper: c({ id: 'sunreaper', archetype: 'warrior', hero: 'inigo', name: 'Jornalero de la Siega', idea: 'Llama a todos a su alrededor y siega de una pasada.', gear: ['twin_axe'], basic: 'challenge',
    deck: ['whirling_axe', 'rending_blow', 'headsman_stroke', 'last_sheaf', 'crushing_blow'] }),
  lastcaller: c({ id: 'lastcaller', archetype: 'scout', hero: 'manveth', name: 'Último Parroquiano', idea: 'Entra, pincha y sale; las risas levantan al grupo.', gear: ['twin_daggers'], basic: 'disengage',
    deck: ['venom_blade', 'detect_trap', 'throwing_knives', 'house_round', 'shadow_strike'] }),
  greyknight: c({ id: 'greyknight', archetype: 'warrior', hero: 'martino', name: 'Caballero Gris', idea: 'Aguanta por los que faltan y cuida de los que quedan.', gear: ['guard_blade', 'guard_shield'], basic: 'protective_stance',
    deck: ['challenge', 'interception', 'ram', 'roll_call', 'last_bastion'] }),
  tidecaller: c({ id: 'tidecaller', archetype: 'mage', hero: 'silvia', name: 'Mareante', idea: 'Control a distancia.', gear: ['tide_ink'], basic: 'undertow',
    deck: ['tide_break', 'living_water', 'maelstrom', 'storm_skin', 'leviathan_bite'] }),
  inkbound: c({ id: 'inkbound', archetype: 'mage', hero: 'silvia', name: 'Pielmarcada', idea: 'El dragón pelea cuerpo a cuerpo.', gear: ['dragon_ink'], basic: 'scale_skin',
    deck: ['salt_rend', 'tide_break', 'storm_skin', 'maelstrom', 'dragon_coil'] }),
};

/** The specialization each hero is made for: the first one offered, and the cards and gear of a game outside the campaign. */
export const SPEC_OF: Record<HeroId, string> = {
  kael: 'bastion', ingrith: 'bastion', jarek: 'reaper', torvald: 'breaker',
  eldric: 'sealwright', sabeth: 'ashkeeper', vesna: 'veilwright', ismere: 'veilwright',
  sylra: 'watcher', liss: 'watcher', kerra: 'gloomweaver', nilo: 'veinseeker',
  runa: 'embermediator', maelis: 'lightwarden', aldous: 'lightwarden', orsen: 'echochronicler',
  dorrin: 'dawnsmith', inigo: 'sunreaper', manveth: 'lastcaller', martino: 'greyknight', silvia: 'tidecaller',
};

/** What a hero may be: its own specializations if it has any; otherwise its archetype's three, its own first. */
export const classesOf = (hero: string): ClassDef[] => {
  const all = Object.values(CLASSES), own = all.filter((k) => k.hero === hero), spec = SPEC_OF[hero as HeroId];
  return own.length ? own : all.filter((k) => !k.hero && k.archetype === HEROES[hero]?.archetype).sort((a, b) => Number(b.id === spec) - Number(a.id === spec));
};

/** Decks of the classes before the specializations: what each card had cost, for refunds, and where each class goes. */
export const LEGACY_CLASSES: Record<string, { to: string; deck: Record<string, number> }> = {
  bulwark: { to: 'bastion', deck: { interception: 1, challenge: 1, ram: 2, last_bastion: 3 } },
  executioner: { to: 'breaker', deck: { whirling_axe: 1, rending_blow: 1, headsman_stroke: 2, crushing_blow: 3 } },
  arrow: { to: 'watcher', deck: { double_shot: 1, pinning_arrow: 1, piercing_shot: 2, volley: 3 } },
  tracker: { to: 'veinseeker', deck: { disengage: 1, venom_blade: 1, throwing_knives: 2, shadow_strike: 3 } },
  pyromancer: { to: 'sealwright', deck: { fireball: 1, kindle: 1, inferno: 2, pyre: 3 } },
  cryomancer: { to: 'veilwright', deck: { teleport: 1, ice_shard: 1, glacial_prison: 2, blizzard: 3 } },
  warden: { to: 'lightwarden', deck: { divine_shield: 1, purification: 1, mending_prayer: 2, radiant_ward: 3 } },
  penitent: { to: 'echochronicler', deck: { blessing: 1, judgement: 1, holy_fire: 2, martyr_hammer: 3 } },
};
