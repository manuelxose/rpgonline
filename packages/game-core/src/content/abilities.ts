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
  /** Cell feedback colour hint for the UI. */
  hint: 'attack' | 'magic' | 'heal' | 'move' | 'buff';
}

const a = (d: AbilityDef) => d;

export const ABILITIES: Record<string, AbilityDef> = {
  returning_blade: a({id:'returning_blade', weapon:'iron_sword', name:'Hoja de retorno', description: 'Lanza la espada a un enemigo visible a 3 casillas: marfil + 1 carmesí. Regresa a la mano tras el impacto.',cost:1,cooldown:0,style:'ranged',targeting:'enemy',range:3,los:true,dice: ['crimson'],oncePerActivation:false,hint:'attack'}),
  enchanted_shot: a({id:'enchanted_shot', weapon:'enchanted_bow', name:'Flecha encantada',description: 'Dispara a un enemigo visible a 6 casillas: marfil + 2 ámbar.',cost:1,cooldown:0,style:'ranged',targeting:'enemy',range:6,los:true,dice: ['amber', 'amber'],oncePerActivation:false,hint:'attack'}),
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
