import type { DieType, StatusId } from '../types';

export type AbilityStyle = 'melee' | 'ranged' | 'magic' | 'support';
export type Targeting = 'enemy' | 'ally' | 'allyOrSelf' | 'self' | 'cell' | 'area';

export interface AbilityDef {
  id: string;
  name: string;
  description: string;
  cost: number;
  /** Monsters only: rounds before the AI may use it again. Heroes pay `fatigue` instead. */
  cooldown: number;
  /** Fatigue paid by a hero to use the card (REGLAMENTO §6). */
  fatigue?: number;
  heroic?: boolean;
  /** A card granted by the equipped weapon, never a permanent learned skill. */
  weapon?: string;
  style: AbilityStyle;
  targeting: Targeting;
  /** Chebyshev range from the caster. 0 = self. */
  range: number;
  los: boolean;
  /** Power dice (crimson, amber). Attacks add the ivory die on their own; heals roll exactly these. */
  dice?: DieType[];
  /** Perforante N: ignores N ▲ of the defender. */
  pierce?: number;
  /** ✦ effects, each paid with one ember and used at most once per attack. */
  ember?: { damage?: number; pierce?: number; heal?: number };
  /** Square area radius around the target cell (area/cell targeting) or the caster (self). */
  radius?: number;
  /** Status applied by an attack that deals ≥1 damage (with `ember`, only if an ember pays for it), or to the target of a support card. */
  applies?: { status: StatusId; rounds: number; value?: number; ember?: boolean };
  /** Engine hook for non-generic behaviour. */
  special?: string;
  /** Can be used only once per activation (default true). */
  oncePerActivation?: boolean;
  /** Illustration to show when the card has none of its own (id of another card or item). */
  art?: string;
  /** Cell feedback colour hint for the UI. */
  hint: 'attack' | 'magic' | 'heal' | 'move' | 'buff';
}

const a = (d: AbilityDef) => d;

export const ABILITIES: Record<string, AbilityDef> = {
  returning_blade: a({id:'returning_blade', weapon:'iron_sword', name:'Hoja de retorno', description: 'Lanza la espada a un enemigo visible a 3 casillas: marfil + 1 carmesí. Regresa a la mano tras el impacto.',cost:1,cooldown:0,style:'ranged',targeting:'enemy',range:3,los:true,dice: ['crimson'],oncePerActivation:false,hint:'attack'}),
  enchanted_shot: a({id:'enchanted_shot', weapon:'enchanted_bow', name:'Flecha encantada',description: 'Dispara a un enemigo visible a 6 casillas: marfil + 2 ámbar.',cost:1,cooldown:0,style:'ranged',targeting:'enemy',range:6,los:true,dice: ['amber', 'amber'],oncePerActivation:false,hint:'attack'}),
  // ---------------- class decks (REGLAMENTO §19, Hito 05)
  challenge: a({ id: 'challenge', art: 'protective_stance', name: 'Desafío', description: 'Kael provoca durante 2 rondas: los enemigos prefieren atacarle. Cuesta 1 de fatiga.', cost: 1, cooldown: 0, fatigue: 1, style: 'support', targeting: 'self', range: 0, los: false, applies: { status: 'taunting', rounds: 2 }, hint: 'buff' }),
  ram: a({ id: 'ram', art: 'shield_bash', name: 'Embestida', description: 'Marfil + 2 carmesí cuerpo a cuerpo. ✦: aturde. Cuesta 1 de fatiga.', cost: 1, cooldown: 0, fatigue: 1, style: 'melee', targeting: 'enemy', range: 1, los: true, dice: ['crimson', 'crimson'], applies: { status: 'stunned', rounds: 1, ember: true }, hint: 'attack' }),
  last_bastion: a({ id: 'last_bastion', art: 'unbreakable', name: 'Último bastión', description: 'Kael gana Escudado 5 durante 2 rondas. Cuesta 2 de fatiga.', cost: 1, cooldown: 0, fatigue: 2, style: 'support', targeting: 'self', range: 0, los: false, applies: { status: 'shielded', rounds: 2, value: 5 }, hint: 'buff' }),
  brutal_cleave: a({ id: 'brutal_cleave', art: 'sword_strike', name: 'Tajo brutal', description: 'Ataque cuerpo a cuerpo con el hacha: marfil + 1 carmesí + 1 ámbar. ✦: +1 de daño.', cost: 1, cooldown: 0, style: 'melee', targeting: 'enemy', range: 1, los: true, dice: ['crimson', 'amber'], ember: { damage: 1 }, hint: 'attack', oncePerActivation: false }),
  whirling_axe: a({ id: 'whirling_axe', art: 'unbreakable', name: 'Hacha giratoria', description: 'Marfil + 1 carmesí contra cada enemigo adyacente. Cuesta 1 de fatiga.', cost: 1, cooldown: 0, fatigue: 1, style: 'melee', targeting: 'self', range: 0, los: false, radius: 1, dice: ['crimson'], hint: 'attack' }),
  rending_blow: a({ id: 'rending_blow', art: 'sword_strike', name: 'Golpe desgarrador', description: 'Marfil + 2 carmesí cuerpo a cuerpo. Perforante 2. Cuesta 1 de fatiga.', cost: 1, cooldown: 0, fatigue: 1, style: 'melee', targeting: 'enemy', range: 1, los: true, dice: ['crimson', 'crimson'], pierce: 2, hint: 'attack' }),
  headsman_stroke: a({ id: 'headsman_stroke', art: 'sword_strike', name: 'Golpe del verdugo', description: 'Marfil + 2 carmesí + 1 ámbar cuerpo a cuerpo. ✦: +2 de daño. Cuesta 2 de fatiga.', cost: 1, cooldown: 0, fatigue: 2, style: 'melee', targeting: 'enemy', range: 1, los: true, dice: ['crimson', 'crimson', 'amber'], ember: { damage: 2 }, hint: 'attack' }),
  crushing_blow: a({ id: 'crushing_blow', art: 'shield_bash', name: 'Golpe demoledor', description: 'Marfil + 3 carmesí cuerpo a cuerpo. Debilitado a quien hiera. Cuesta 2 de fatiga.', cost: 1, cooldown: 0, fatigue: 2, style: 'melee', targeting: 'enemy', range: 1, los: true, dice: ['crimson', 'crimson', 'crimson'], applies: { status: 'weakened', rounds: 1 }, hint: 'attack' }),
  pinning_arrow: a({ id: 'pinning_arrow', art: 'precise_shot', name: 'Flecha clavadora', description: 'Disparo (hasta 6): marfil + 1 ámbar. Inmovilizado a quien hiera. Cuesta 1 de fatiga.', cost: 1, cooldown: 0, fatigue: 1, style: 'ranged', targeting: 'enemy', range: 6, los: true, dice: ['amber'], applies: { status: 'immobilized', rounds: 1 }, hint: 'attack' }),
  piercing_shot: a({ id: 'piercing_shot', art: 'enchanted_bow', name: 'Disparo perforante', description: 'Disparo (hasta 8): marfil + 2 ámbar. Perforante 3. Cuesta 1 de fatiga.', cost: 1, cooldown: 0, fatigue: 1, style: 'ranged', targeting: 'enemy', range: 8, los: true, dice: ['amber', 'amber'], pierce: 3, hint: 'attack' }),
  volley: a({ id: 'volley', art: 'rain_of_arrows', name: 'Andanada', description: 'Una tirada de marfil + 1 ámbar contra cada enemigo en un área 3x3 (hasta 7). Cuesta 2 de fatiga.', cost: 1, cooldown: 0, fatigue: 2, style: 'ranged', targeting: 'area', range: 7, los: true, radius: 1, dice: ['amber'], hint: 'attack' }),
  dagger_flurry: a({ id: 'dagger_flurry', art: 'double_shot', name: 'Ráfaga de dagas', description: 'Dos ataques de marfil + 1 ámbar contra el mismo enemigo adyacente.', cost: 1, cooldown: 0, style: 'melee', targeting: 'enemy', range: 1, los: true, dice: ['amber'], special: 'double', hint: 'attack', oncePerActivation: false }),
  venom_blade: a({ id: 'venom_blade', art: 'antidote', name: 'Hoja envenenada', description: 'Marfil + 1 carmesí + 1 ámbar cuerpo a cuerpo. Envenenado a quien hiera. Cuesta 1 de fatiga.', cost: 1, cooldown: 0, fatigue: 1, style: 'melee', targeting: 'enemy', range: 1, los: true, dice: ['crimson', 'amber'], applies: { status: 'poisoned', rounds: 2 }, hint: 'attack' }),
  throwing_knives: a({ id: 'throwing_knives', art: 'double_shot', name: 'Cuchillos arrojadizos', description: 'Ataque a distancia (hasta 4): marfil + 2 ámbar. ✦: +1 de daño. Cuesta 1 de fatiga.', cost: 1, cooldown: 0, fatigue: 1, style: 'ranged', targeting: 'enemy', range: 4, los: true, dice: ['amber', 'amber'], ember: { damage: 1 }, hint: 'attack' }),
  shadow_strike: a({ id: 'shadow_strike', art: 'disengage', name: 'Golpe en la sombra', description: 'Marfil + 2 carmesí + 1 ámbar cuerpo a cuerpo. Perforante 2. Cuesta 2 de fatiga.', cost: 1, cooldown: 0, fatigue: 2, style: 'melee', targeting: 'enemy', range: 1, los: true, dice: ['crimson', 'crimson', 'amber'], pierce: 2, hint: 'attack' }),
  kindle: a({ id: 'kindle', art: 'fireball', name: 'Prender', description: 'Ataque mágico (hasta 6): marfil + 2 carmesí. ✦: Ardiendo. Cuesta 1 de fatiga.', cost: 1, cooldown: 0, fatigue: 1, style: 'magic', targeting: 'enemy', range: 6, los: true, dice: ['crimson', 'crimson'], applies: { status: 'burning', rounds: 2, ember: true }, hint: 'magic' }),
  inferno: a({ id: 'inferno', art: 'fireball', name: 'Infierno', description: 'Una tirada de marfil + 2 carmesí contra cada enemigo en un área 3x3 (hasta 5). Ardiendo a quien hiera. Cuesta 2 de fatiga.', cost: 1, cooldown: 0, fatigue: 2, style: 'magic', targeting: 'area', range: 5, los: true, radius: 1, dice: ['crimson', 'crimson'], applies: { status: 'burning', rounds: 2 }, hint: 'magic' }),
  pyre: a({ id: 'pyre', art: 'arcane_cataclysm', name: 'Pira', description: 'Ataque mágico (hasta 6): marfil + 3 carmesí + 1 ámbar. ✦: +2 de daño. Cuesta 2 de fatiga.', cost: 1, cooldown: 0, fatigue: 2, style: 'magic', targeting: 'enemy', range: 6, los: true, dice: ['crimson', 'crimson', 'crimson', 'amber'], ember: { damage: 2 }, hint: 'magic' }),
  frost_bolt: a({ id: 'frost_bolt', art: 'frost_nova', name: 'Saeta de escarcha', description: 'Ataque mágico (hasta 6): marfil + 1 ámbar. ✦: Inmovilizado.', cost: 1, cooldown: 0, style: 'magic', targeting: 'enemy', range: 6, los: true, dice: ['amber'], applies: { status: 'immobilized', rounds: 1, ember: true }, hint: 'magic', oncePerActivation: false }),
  ice_shard: a({ id: 'ice_shard', art: 'frost_nova', name: 'Esquirla de hielo', description: 'Ataque mágico (hasta 6): marfil + 2 ámbar. Perforante 1. Cuesta 1 de fatiga.', cost: 1, cooldown: 0, fatigue: 1, style: 'magic', targeting: 'enemy', range: 6, los: true, dice: ['amber', 'amber'], pierce: 1, hint: 'magic' }),
  glacial_prison: a({ id: 'glacial_prison', art: 'frost_nova', name: 'Prisión glacial', description: 'Ataque mágico (hasta 5): marfil + 1 carmesí. Aturdido a quien hiera. Cuesta 2 de fatiga.', cost: 1, cooldown: 0, fatigue: 2, style: 'magic', targeting: 'enemy', range: 5, los: true, dice: ['crimson'], applies: { status: 'stunned', rounds: 1 }, hint: 'magic' }),
  blizzard: a({ id: 'blizzard', art: 'arcane_cataclysm', name: 'Ventisca', description: 'Una tirada de marfil + 1 ámbar contra cada enemigo en un área 5x5 (hasta 6). Inmovilizado a quien hiera. Cuesta 2 de fatiga.', cost: 1, cooldown: 0, fatigue: 2, style: 'magic', targeting: 'area', range: 6, los: true, radius: 2, dice: ['amber'], applies: { status: 'immobilized', rounds: 1 }, hint: 'magic' }),
  mace_blow: a({ id: 'mace_blow', art: 'sacred_strike', name: 'Mazazo', description: 'Ataque cuerpo a cuerpo con la maza: marfil + 1 carmesí.', cost: 1, cooldown: 0, style: 'melee', targeting: 'enemy', range: 1, los: true, dice: ['crimson'], hint: 'attack', oncePerActivation: false }),
  mending_prayer: a({ id: 'mending_prayer', art: 'healing_light', name: 'Plegaria reparadora', description: 'Cura 1 + los ♥ de 2 dados carmesí a un aliado a 4 casillas. Levanta a un héroe derribado. Cuesta 1 de fatiga.', cost: 1, cooldown: 0, fatigue: 1, style: 'support', targeting: 'allyOrSelf', range: 4, los: true, dice: ['crimson', 'crimson'], special: 'heal', hint: 'heal' }),
  radiant_ward: a({ id: 'radiant_ward', art: 'divine_shield', name: 'Égida radiante', description: 'Un aliado a 4 casillas gana Escudado 5 durante 2 rondas. Cuesta 2 de fatiga.', cost: 1, cooldown: 0, fatigue: 2, style: 'support', targeting: 'allyOrSelf', range: 4, los: true, applies: { status: 'shielded', rounds: 2, value: 5 }, hint: 'heal' }),
  votive_smash: a({ id: 'votive_smash', art: 'sacred_strike', name: 'Martillazo votivo', description: 'Ataque cuerpo a cuerpo con el martillo: marfil + 2 carmesí.', cost: 1, cooldown: 0, style: 'melee', targeting: 'enemy', range: 1, los: true, dice: ['crimson', 'crimson'], hint: 'attack', oncePerActivation: false }),
  blessing: a({ id: 'blessing', art: 'second_dawn', name: 'Bendición', description: 'Un aliado a 4 casillas queda Bendecido: +1 dado carmesí en su próximo ataque. Cuesta 1 de fatiga.', cost: 1, cooldown: 0, fatigue: 1, style: 'support', targeting: 'allyOrSelf', range: 4, los: true, applies: { status: 'blessed', rounds: 2 }, hint: 'buff' }),
  judgement: a({ id: 'judgement', art: 'sacred_strike', name: 'Juicio', description: 'Marfil + 2 carmesí cuerpo a cuerpo. ✦: Debilitado. Cuesta 1 de fatiga.', cost: 1, cooldown: 0, fatigue: 1, style: 'melee', targeting: 'enemy', range: 1, los: true, dice: ['crimson', 'crimson'], applies: { status: 'weakened', rounds: 1, ember: true }, hint: 'attack' }),
  holy_fire: a({ id: 'holy_fire', art: 'purification', name: 'Fuego sagrado', description: 'Ataque mágico (hasta 4): marfil + 1 carmesí + 1 ámbar. Ardiendo a quien hiera. Cuesta 1 de fatiga.', cost: 1, cooldown: 0, fatigue: 1, style: 'magic', targeting: 'enemy', range: 4, los: true, dice: ['crimson', 'amber'], applies: { status: 'burning', rounds: 2 }, hint: 'magic' }),
  martyr_hammer: a({ id: 'martyr_hammer', art: 'second_dawn', name: 'Martillo del mártir', description: 'Marfil + 3 carmesí cuerpo a cuerpo. ✦: +2 de daño. Cuesta 2 de fatiga.', cost: 1, cooldown: 0, fatigue: 2, style: 'melee', targeting: 'enemy', range: 1, los: true, dice: ['crimson', 'crimson', 'crimson'], ember: { damage: 2 }, hint: 'attack' }),
  // ---------------- Kael
  sword_strike: a({ id: 'sword_strike', name: 'Tajo de espada', description: 'Ataque cuerpo a cuerpo con la espada ancha: marfil + 2 carmesí. ✦: +1 de daño.', cost: 1, cooldown: 0, style: 'melee', targeting: 'enemy', range: 1, los: true, dice: ['crimson', 'crimson'], ember: { damage: 1 }, hint: 'attack', oncePerActivation: false }),
  shield_bash: a({ id: 'shield_bash', name: 'Golpe de escudo', description: 'Marfil + 1 carmesí. Si causa daño, empuja 1 casilla y aturde. Cuesta 1 de fatiga.', cost: 1, cooldown: 0, fatigue: 1, style: 'melee', targeting: 'enemy', range: 1, los: true, dice: ['crimson'], applies: { status: 'stunned', rounds: 1 }, special: 'knockback', hint: 'attack' }),
  protective_stance: a({ id: 'protective_stance', name: 'Postura protectora', description: 'Kael gana Escudado 3 hasta el final de la ronda siguiente. Cuesta 1 de fatiga.', cost: 1, cooldown: 0, fatigue: 1, style: 'support', targeting: 'self', range: 0, los: false, applies: { status: 'shielded', rounds: 2, value: 3 }, hint: 'buff' }),
  interception: a({ id: 'interception', name: 'Intercepción', description: 'Salta junto a un aliado a 3 casillas o menos y le otorga Escudado 2. Cuesta 2 de fatiga.', cost: 1, cooldown: 0, fatigue: 2, style: 'support', targeting: 'ally', range: 3, los: true, applies: { status: 'shielded', rounds: 2, value: 2 }, special: 'interception', hint: 'buff' }),
  unbreakable: a({ id: 'unbreakable', name: 'Inquebrantable', description: 'HEROICA. Golpea a cada enemigo adyacente con marfil + 2 carmesí. Cura 6, gana Escudado 4 y provoca durante 2 rondas.', cost: 1, cooldown: 0, heroic: true, style: 'melee', targeting: 'self', range: 0, radius:1, dice: ['crimson', 'crimson'], los:true, special: 'unbreakable', hint: 'attack' }),
  // ---------------- Sylra
  precise_shot: a({ id: 'precise_shot', name: 'Disparo preciso', description: 'Ataque a distancia (hasta 7): marfil + 2 ámbar. Perforante 1; ✦: +1 de daño.', cost: 1, cooldown: 0, style: 'ranged', targeting: 'enemy', range: 7, los: true, dice: ['amber', 'amber'], pierce: 1, ember: { damage: 1 }, hint: 'attack', oncePerActivation: false }),
  double_shot: a({ id: 'double_shot', name: 'Doble disparo', description: 'Dos ataques de marfil + 1 ámbar contra el mismo objetivo (hasta 6). Cuesta 1 de fatiga.', cost: 1, cooldown: 0, fatigue: 1, style: 'ranged', targeting: 'enemy', range: 6, los: true, dice: ['amber'], special: 'double', hint: 'attack' }),
  disengage: a({ id: 'disengage', name: 'Retirada ágil', description: 'Se desplaza hasta 3 casillas sin gastar movimiento. Cuesta 1 de fatiga.', cost: 1, cooldown: 0, fatigue: 1, style: 'support', targeting: 'cell', range: 3, los: false, special: 'disengage', hint: 'move' }),
  detect_trap: a({ id: 'detect_trap', name: 'Detectar trampas', description: 'Revela y desarma las trampas a 5 casillas o menos. Cuesta 1 de fatiga.', cost: 1, cooldown: 0, fatigue: 1, style: 'support', targeting: 'self', range: 0, los: false, radius: 5, special: 'detect', hint: 'buff' }),
  rain_of_arrows: a({ id: 'rain_of_arrows', name: 'Lluvia de flechas', description: 'HEROICA. Una tirada de marfil + 2 ámbar contra cada enemigo en un área 3x3 (hasta 8).', cost: 1, cooldown: 0, heroic: true, style: 'ranged', targeting: 'area', range: 8, los: true, radius: 1, dice: ['amber', 'amber'], hint: 'attack' }),
  // ---------------- Eldric
  arcane_bolt: a({ id: 'arcane_bolt', name: 'Proyectil arcano', description: 'Ataque mágico (hasta 6): marfil + 1 carmesí + 1 ámbar. ✦: +1 de daño.', cost: 1, cooldown: 0, style: 'magic', targeting: 'enemy', range: 6, los: true, dice: ['crimson', 'amber'], ember: { damage: 1 }, hint: 'magic', oncePerActivation: false }),
  fireball: a({ id: 'fireball', name: 'Bola de fuego', description: 'Una tirada de marfil + 1 carmesí contra cada enemigo en un área 3x3 (hasta 6). Ardiendo a quien hiera. Cuesta 1 de fatiga.', cost: 1, cooldown: 0, fatigue: 1, style: 'magic', targeting: 'area', range: 6, los: true, radius: 1, dice: ['crimson'], applies: { status: 'burning', rounds: 2 }, hint: 'magic' }),
  frost_nova: a({ id: 'frost_nova', name: 'Nova de escarcha', description: 'Marfil + 1 carmesí contra los enemigos adyacentes; Inmovilizado a quien hiera. Cuesta 1 de fatiga.', cost: 1, cooldown: 0, fatigue: 1, style: 'magic', targeting: 'self', range: 0, los: false, radius: 1, dice: ['crimson'], applies: { status: 'immobilized', rounds: 1 }, hint: 'magic' }),
  teleport: a({ id: 'teleport', name: 'Teletransporte', description: 'Aparece en una casilla libre visible a 5 casillas o menos. Cuesta 1 de fatiga.', cost: 1, cooldown: 0, fatigue: 1, style: 'magic', targeting: 'cell', range: 5, los: true, special: 'teleport', hint: 'move' }),
  arcane_cataclysm: a({ id: 'arcane_cataclysm', name: 'Cataclismo arcano', description: 'HEROICA. Una tirada de marfil + 2 carmesí + 1 ámbar contra cada enemigo en un área 5x5 (hasta 6).', cost: 1, cooldown: 0, heroic: true, style: 'magic', targeting: 'area', range: 6, los: true, radius: 2, dice: ['crimson', 'crimson', 'amber'], hint: 'magic' }),
  // ---------------- Maelis
  sacred_strike: a({ id: 'sacred_strike', name: 'Golpe sagrado', description: 'Marfil + 1 carmesí cuerpo a cuerpo. ✦: cura 2 al aliado más herido a 3 casillas.', cost: 1, cooldown: 0, style: 'melee', targeting: 'enemy', range: 1, los: true, dice: ['crimson'], ember: { heal: 2 }, hint: 'attack', oncePerActivation: false }),
  healing_light: a({ id: 'healing_light', name: 'Luz sanadora', description: 'Cura 1 + los ♥ de 1 dado carmesí a un aliado a 4 casillas. Levanta a un héroe derribado.', cost: 1, cooldown: 0, style: 'support', targeting: 'allyOrSelf', range: 4, los: true, dice: ['crimson'], special: 'heal', hint: 'heal' }),
  divine_shield: a({ id: 'divine_shield', name: 'Escudo divino', description: 'Un aliado a 4 casillas gana Escudado 3 durante 2 rondas. Cuesta 1 de fatiga.', cost: 1, cooldown: 0, fatigue: 1, style: 'support', targeting: 'allyOrSelf', range: 4, los: true, applies: { status: 'shielded', rounds: 2, value: 3 }, hint: 'heal' }),
  purification: a({ id: 'purification', name: 'Purificación', description: 'Elimina efectos negativos y cura 1 a los aliados a 2 casillas o menos. Cuesta 1 de fatiga.', cost: 1, cooldown: 0, fatigue: 1, style: 'support', targeting: 'self', range: 0, los: false, radius: 2, special: 'purify', hint: 'heal' }),
  second_dawn: a({ id: 'second_dawn', name: 'Segundo amanecer', description: 'HEROICA. Ataca con marfil + 2 carmesí a los enemigos visibles a 2 casillas. Revive a los caídos con media vida, cura 4 al resto y bendice al grupo.', cost: 1, cooldown: 0, heroic: true, style: 'magic', targeting: 'self', range: 0, radius:2, dice: ['crimson', 'crimson'], los:true, special: 'second_dawn', hint: 'magic' }),

  // ---------------- Enemies
  rusty_blade: a({ id: 'rusty_blade', name: 'Hoja oxidada', description: 'Marfil + 2 carmesí cuerpo a cuerpo. ✦: +1 de daño.', cost: 1, cooldown: 0, style: 'melee', targeting: 'enemy', range: 1, los: true, dice: ['crimson', 'crimson'], ember: { damage: 1 }, hint: 'attack' }),
  bone_arrow: a({ id: 'bone_arrow', name: 'Flecha de hueso', description: 'Marfil + 2 ámbar a distancia (hasta 6). ✦: +1 de daño.', cost: 1, cooldown: 0, style: 'ranged', targeting: 'enemy', range: 6, los: true, dice: ['amber', 'amber'], ember: { damage: 1 }, hint: 'attack' }),
  ash_hex: a({ id: 'ash_hex', name: 'Maleficio de ceniza', description: 'Marfil + 1 carmesí + 1 ámbar (hasta 5). Debilita a quien hiera.', cost: 1, cooldown: 0, style: 'magic', targeting: 'enemy', range: 5, los: true, dice: ['crimson', 'amber'], applies: { status: 'weakened', rounds: 2 }, hint: 'magic' }),
  ember_curse: a({ id: 'ember_curse', name: 'Maldición ígnea', description: 'Marfil + 1 ámbar (hasta 5). Envenenado y Ardiendo a quien hiera.', cost: 1, cooldown: 2, style: 'magic', targeting: 'enemy', range: 5, los: true, dice: ['amber'], applies: { status: 'poisoned', rounds: 2 }, special: 'ember_curse', hint: 'magic' }),
  ilvar_blade: a({ id: 'ilvar_blade', name: 'Hoja del custodio', description: 'Marfil + ámbar cuerpo a cuerpo.', cost: 1, cooldown: 0, style: 'melee', targeting: 'enemy', range: 1, los: true, dice: ['amber'], hint: 'attack' }),
  slag_fist: a({ id: 'slag_fist', name: 'Puño de escoria', description: 'Marfil + carmesí cuerpo a cuerpo. ✦: Ardiendo.', cost: 1, cooldown: 0, style: 'melee', targeting: 'enemy', range: 1, los: true, dice: ['crimson'], applies: { status: 'burning', rounds: 2, ember: true }, hint: 'attack' }),
  chain_hook: a({ id: 'chain_hook', name: 'Garfio de cadena', description: 'Marfil + carmesí a 3 casillas. ✦: Inmovilizado. Otro ✦: lo arrastra 2 casillas.', cost: 1, cooldown: 0, style: 'ranged', targeting: 'enemy', range: 3, los: true, dice: ['crimson'], applies: { status: 'immobilized', rounds: 1, ember: true }, special: 'pull', hint: 'attack' }),
  drowned_drag: a({ id: 'drowned_drag', name: 'Arrastrar', description: 'Marfil + carmesí a 2 casillas; acerca 1 al objetivo. ✦: Inmovilizado.', cost: 1, cooldown: 0, style: 'melee', targeting: 'enemy', range: 2, los: true, dice: ['crimson'], applies: { status: 'immobilized', rounds: 1, ember: true }, special: 'drag', hint: 'attack' }),
  echo_lance: a({ id: 'echo_lance', name: 'Lanza del eco', description: 'Ataque mágico (hasta 5): marfil + carmesí.', cost: 1, cooldown: 0, style: 'magic', targeting: 'enemy', range: 5, los: true, dice: ['crimson'], hint: 'attack' }),
  goblin_arrow: a({ id: 'goblin_arrow', name: 'Flecha goblin', description: 'A distancia (hasta 6), con los dados de su ficha. ✦: más alcance o más daño.', cost: 1, cooldown: 0, style: 'ranged', targeting: 'enemy', range: 6, los: true, dice: ['amber'], art: 'bone_arrow', hint: 'attack' }),
  barghest_bite: a({ id: 'barghest_bite', name: 'Mordisco', description: 'Cuerpo a cuerpo, con los dados de su ficha. ✦: más daño.', cost: 1, cooldown: 0, style: 'melee', targeting: 'enemy', range: 1, los: true, dice: ['crimson'], art: 'hound_bite', hint: 'attack' }),
  howl: a({ id: 'howl', name: 'Aullido', description: 'Acción. Cada héroe a 3 casillas o menos hace una prueba de Voluntad; quien la falla sufre 1 de fatiga.', cost: 1, cooldown: 0, style: 'support', targeting: 'self', range: 0, radius: 3, los: false, special: 'howl', art: 'hound_bite', hint: 'attack' }),
  hound_bite: a({ id: 'hound_bite', name: 'Dentellada', description: 'Marfil + ámbar cuerpo a cuerpo. Manada: +1 de daño si otro sabueso está junto al objetivo.', cost: 1, cooldown: 0, style: 'melee', targeting: 'enemy', range: 1, los: true, dice: ['amber'], special: 'pack', hint: 'attack' }),
  crow_talons: a({ id: 'crow_talons', name: 'Garras de brasa', description: 'Marfil + ámbar cuerpo a cuerpo. ✦: Ardiendo.', cost: 1, cooldown: 0, style: 'melee', targeting: 'enemy', range: 1, los: true, dice: ['amber'], applies: { status: 'burning', rounds: 2, ember: true }, hint: 'attack' }),
  morvane_scythe: a({ id: 'morvane_scythe', name: 'Hoz de la cosecha', description: 'Marfil + carmesí a 2 casillas. ✦: Inmovilizado (raíces).', cost: 1, cooldown: 0, style: 'melee', targeting: 'enemy', range: 2, los: true, dice: ['crimson'], applies: { status: 'immobilized', rounds: 1, ember: true }, hint: 'attack' }),
  maw_bite: a({ id: 'maw_bite', name: 'Dentellada', description: 'Marfil + 2 carmesí + ámbar cuerpo a cuerpo. ✦: +1 de daño.', cost: 1, cooldown: 0, style: 'melee', targeting: 'enemy', range: 1, los: true, dice: ['crimson', 'crimson', 'amber'], ember: { damage: 1 }, hint: 'attack' }),
  morvane_sap: a({ id: 'morvane_sap', name: 'Savia', description: 'Cura 2 a una raíz a 4 casillas.', cost: 1, cooldown: 1, style: 'support', targeting: 'ally', range: 4, los: false, special: 'sap', hint: 'heal' }),
  dark_mending: a({ id: 'dark_mending', name: 'Remiendo oscuro', description: 'Cura 3 a un aliado no muerto a 4 casillas.', cost: 1, cooldown: 2, style: 'support', targeting: 'ally', range: 4, los: true, special: 'enemy_heal', hint: 'heal' }),
  crushing_maul: a({ id: 'crushing_maul', name: 'Mazo aplastante', description: 'Marfil + 3 carmesí y empuja 1 casilla. ✦: +1 de daño.', cost: 1, cooldown: 0, style: 'melee', targeting: 'enemy', range: 1, los: true, dice: ['crimson', 'crimson', 'crimson'], special: 'knockback', ember: { damage: 1 }, hint: 'attack' }),
  sweeping_blow: a({ id: 'sweeping_blow', name: 'Barrido', description: 'Una tirada de marfil + 2 carmesí contra cada héroe adyacente.', cost: 1, cooldown: 2, style: 'melee', targeting: 'self', range: 0, los: false, radius: 1, dice: ['crimson', 'crimson'], hint: 'attack' }),
  ash_blade: a({ id: 'ash_blade', name: 'Espadón de ceniza', description: 'Marfil + 3 carmesí cuerpo a cuerpo. ✦: +1 de daño.', cost: 1, cooldown: 0, style: 'melee', targeting: 'enemy', range: 1, los: true, dice: ['crimson', 'crimson', 'crimson'], ember: { damage: 1 }, hint: 'attack' }),
  ash_eruption: a({ id: 'ash_eruption', name: 'Erupción de ceniza', description: 'Marca un área 3x3. Al inicio de la siguiente fase enemiga: marfil + 2 carmesí y Ardiendo.', cost: 1, cooldown: 2, style: 'magic', targeting: 'area', range: 8, los: false, radius: 1, dice: ['crimson', 'crimson'], applies: { status: 'burning', rounds: 2 }, special: 'telegraph', hint: 'magic' }),
  // ---------------- Brannoc (campaign dungeon 2)
  chain_lash: a({ id: 'chain_lash', name: 'Látigo de cadenas', description: 'Largo alcance: marfil + 2 carmesí a 2 casillas. Empuja 1 casilla.', cost: 1, cooldown: 0, style: 'melee', targeting: 'enemy', range: 2, los: true, dice: ['crimson', 'crimson'], special: 'knockback', hint: 'attack' }),
  molten_pour: a({ id: 'molten_pour', name: 'Colada de hierro', description: 'Marca un área 3x3. Al inicio de la siguiente fase enemiga: marfil + 2 carmesí y Ardiendo.', cost: 1, cooldown: 2, style: 'magic', targeting: 'area', range: 8, los: false, radius: 1, dice: ['crimson', 'crimson'], applies: { status: 'burning', rounds: 2 }, special: 'telegraph', hint: 'magic' }),
  // ---------------- Seradyn (campaign dungeon 3)
  void_lance: a({ id: 'void_lance', name: 'Lanza del vacío', description: 'Ataque mágico (hasta 5): marfil + 2 carmesí + 1 ámbar. Debilitado a quien hiera.', cost: 1, cooldown: 0, style: 'magic', targeting: 'enemy', range: 5, los: true, dice: ['crimson', 'crimson', 'amber'], applies: { status: 'weakened', rounds: 2 }, hint: 'magic' }),
  void_collapse: a({ id: 'void_collapse', name: 'Colapso del vacío', description: 'Marca un área 3x3. Al inicio de la siguiente fase enemiga: marfil + 2 carmesí + 1 ámbar e Inmovilizado.', cost: 1, cooldown: 2, style: 'magic', targeting: 'area', range: 8, los: false, radius: 1, dice: ['crimson', 'crimson', 'amber'], applies: { status: 'immobilized', rounds: 1 }, special: 'telegraph', hint: 'magic' }),
  summon_acolytes: a({ id: 'summon_acolytes', name: 'Coro de acólitos', description: 'Invoca 2 Cultistas Cenicientos en los puntos de refuerzo.', cost: 1, cooldown: 3, style: 'magic', targeting: 'self', range: 0, los: false, special: 'summon', hint: 'magic' }),
  summon_hollow: a({ id: 'summon_hollow', name: 'Llamada de los huecos', description: 'Invoca 2 Guardias Huecos en los puntos de refuerzo.', cost: 1, cooldown: 3, style: 'magic', targeting: 'self', range: 0, los: false, special: 'summon', hint: 'magic' }),
};

export function weaponCard(weapon?: string) {
  return weapon ? Object.values(ABILITIES).find(a=>a.weapon===weapon) : undefined;
}

export function ability(id: string): AbilityDef {
  const d = ABILITIES[id];
  if (!d) throw new Error(`Unknown ability ${id}`);
  return d;
}
