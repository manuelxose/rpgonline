import type { DieType, StatusId } from '../types';

export type AbilityStyle = 'melee' | 'ranged' | 'magic' | 'support';
export type Targeting = 'enemy' | 'ally' | 'allyOrSelf' | 'self' | 'cell' | 'area';

export interface AbilityDef {
  id: string;
  name: string;
  description: string;
  cost: number;
  cooldown: number;
  heroic?: boolean;
  /** A card granted by the equipped weapon, never a permanent learned skill. */
  weapon?: string;
  style: AbilityStyle;
  targeting: Targeting;
  /** Chebyshev range from the caster. 0 = self. */
  range: number;
  los: boolean;
  dice?: DieType[];
  /** Square area radius around the target cell (area/cell targeting) or the caster (self). */
  radius?: number;
  /** Status applied to every affected target that takes ≥1 damage (or every target for support). */
  applies?: { status: StatusId; rounds: number; value?: number; onlyOnDamage?: boolean };
  /** Engine hook for non-generic behaviour. */
  special?: string;
  /** Can be used only once per activation (default true). */
  oncePerActivation?: boolean;
  /** Cell feedback colour hint for the UI. */
  hint: 'attack' | 'magic' | 'heal' | 'move' | 'buff';
}

const a = (d: AbilityDef) => d;

export const ABILITIES: Record<string, AbilityDef> = {
  returning_blade: a({id:'returning_blade', weapon:'iron_sword', name:'Hoja de retorno', description:'Lanza la espada a un enemigo visible a 3 casillas. Regresa a la mano tras el impacto.',cost:1,cooldown:0,style:'ranged',targeting:'enemy',range:3,los:true,dice:['crimson','crimson','crimson'],oncePerActivation:false,hint:'attack'}),
  enchanted_shot: a({id:'enchanted_shot', weapon:'enchanted_bow', name:'Flecha encantada',description:'Dispara a un enemigo visible a 6 casillas con la bonificación del arco.',cost:1,cooldown:0,style:'ranged',targeting:'enemy',range:5,los:true,dice:['amber','amber'],oncePerActivation:false,hint:'attack'}),
  // ---------------- Kael
  sword_strike: a({ id: 'sword_strike', name: 'Tajo de espada', description: 'Ataque cuerpo a cuerpo con la espada ancha. 3 dados carmesí.', cost: 1, cooldown: 0, style: 'melee', targeting: 'enemy', range: 1, los: true, dice: ['crimson', 'crimson', 'crimson'], hint: 'attack', oncePerActivation: false }),
  shield_bash: a({ id: 'shield_bash', name: 'Golpe de escudo', description: '2 dados carmesí. Si causa daño, empuja 1 casilla y aturde 1 ronda.', cost: 1, cooldown: 2, style: 'melee', targeting: 'enemy', range: 1, los: true, dice: ['crimson', 'crimson'], applies: { status: 'stunned', rounds: 1, onlyOnDamage: true }, special: 'knockback', hint: 'attack' }),
  protective_stance: a({ id: 'protective_stance', name: 'Postura protectora', description: 'Kael gana Escudado 3 hasta el final de la ronda siguiente.', cost: 1, cooldown: 2, style: 'support', targeting: 'self', range: 0, los: false, applies: { status: 'shielded', rounds: 2, value: 3 }, hint: 'buff' }),
  interception: a({ id: 'interception', name: 'Intercepción', description: 'Salta junto a un aliado a 3 casillas o menos y le otorga Escudado 2.', cost: 1, cooldown: 3, style: 'support', targeting: 'ally', range: 3, los: true, applies: { status: 'shielded', rounds: 2, value: 2 }, special: 'interception', hint: 'buff' }),
  unbreakable: a({ id: 'unbreakable', name: 'Inquebrantable', description: 'FINAL. Golpea a cada enemigo adyacente con 2 dados carmesí. Cura 6, gana Escudado 4 y provoca durante 2 rondas.', cost: 1, cooldown: 0, heroic: true, style: 'melee', targeting: 'self', range: 0, radius:1, dice:['crimson','crimson'], los:true, special: 'unbreakable', hint: 'attack' }),
  // ---------------- Sylra
  precise_shot: a({ id: 'precise_shot', name: 'Disparo preciso', description: 'Ataque a distancia (7). 3 dados ámbar; la precisión anula escudos.', cost: 1, cooldown: 0, style: 'ranged', targeting: 'enemy', range: 7, los: true, dice: ['amber', 'amber', 'amber'], hint: 'attack', oncePerActivation: false }),
  double_shot: a({ id: 'double_shot', name: 'Doble disparo', description: 'Dos ataques de 2 dados ámbar contra el mismo objetivo (alcance 6).', cost: 1, cooldown: 2, style: 'ranged', targeting: 'enemy', range: 6, los: true, dice: ['amber', 'amber'], special: 'double', hint: 'attack' }),
  disengage: a({ id: 'disengage', name: 'Retirada ágil', description: 'Se desplaza hasta 3 casillas sin gastar movimiento.', cost: 1, cooldown: 2, style: 'support', targeting: 'cell', range: 3, los: false, special: 'disengage', hint: 'move' }),
  detect_trap: a({ id: 'detect_trap', name: 'Detectar trampas', description: 'Revela y desarma las trampas a 5 casillas o menos.', cost: 1, cooldown: 1, style: 'support', targeting: 'self', range: 0, los: false, radius: 5, special: 'detect', hint: 'buff' }),
  rain_of_arrows: a({ id: 'rain_of_arrows', name: 'Lluvia de flechas', description: 'HEROICA. 3 dados ámbar contra cada enemigo en un área 3x3 (alcance 8).', cost: 1, cooldown: 0, heroic: true, style: 'ranged', targeting: 'area', range: 8, los: true, radius: 1, dice: ['amber', 'amber', 'amber'], hint: 'attack' }),
  // ---------------- Eldric
  arcane_bolt: a({ id: 'arcane_bolt', name: 'Proyectil arcano', description: 'Ataque mágico (6). 3 dados azur.', cost: 1, cooldown: 0, style: 'magic', targeting: 'enemy', range: 6, los: true, dice: ['azure', 'azure', 'azure'], hint: 'magic', oncePerActivation: false }),
  fireball: a({ id: 'fireball', name: 'Bola de fuego', description: '2 dados azur a cada enemigo en un área 3x3 (alcance 6). Aplica Ardiendo 2.', cost: 1, cooldown: 2, style: 'magic', targeting: 'area', range: 6, los: true, radius: 1, dice: ['azure', 'azure'], applies: { status: 'burning', rounds: 2 }, hint: 'magic' }),
  frost_nova: a({ id: 'frost_nova', name: 'Nova de escarcha', description: '2 dados azur a los enemigos adyacentes y los congela 1 ronda.', cost: 1, cooldown: 2, style: 'magic', targeting: 'self', range: 0, los: false, radius: 1, dice: ['azure', 'azure'], applies: { status: 'frozen', rounds: 1 }, hint: 'magic' }),
  teleport: a({ id: 'teleport', name: 'Teletransporte', description: 'Aparece en una casilla libre visible a 5 casillas o menos.', cost: 1, cooldown: 2, style: 'magic', targeting: 'cell', range: 5, los: true, special: 'teleport', hint: 'move' }),
  arcane_cataclysm: a({ id: 'arcane_cataclysm', name: 'Cataclismo arcano', description: 'HEROICA. 4 dados azur a cada enemigo en un área 5x5 (alcance 6). Ignora cobertura.', cost: 1, cooldown: 0, heroic: true, style: 'magic', targeting: 'area', range: 6, los: true, radius: 2, dice: ['azure', 'azure', 'azure', 'azure'], special: 'ignoreCover', hint: 'magic' }),
  // ---------------- Maelis
  sacred_strike: a({ id: 'sacred_strike', name: 'Golpe sagrado', description: '2 dados carmesí + 1 marfil. Los símbolos de curación curan al aliado más herido a 3 casillas.', cost: 1, cooldown: 0, style: 'melee', targeting: 'enemy', range: 1, los: true, dice: ['crimson', 'crimson', 'ivory'], special: 'sacred', hint: 'attack', oncePerActivation: false }),
  healing_light: a({ id: 'healing_light', name: 'Luz sanadora', description: 'Cura 1 + 2 dados marfil a un aliado a 4 casillas (no inconsciente).', cost: 1, cooldown: 0, style: 'support', targeting: 'allyOrSelf', range: 4, los: true, dice: ['ivory', 'ivory'], special: 'heal', hint: 'heal' }),
  divine_shield: a({ id: 'divine_shield', name: 'Escudo divino', description: 'Un aliado a 4 casillas gana Escudado 3 durante 2 rondas.', cost: 1, cooldown: 2, style: 'support', targeting: 'allyOrSelf', range: 4, los: true, applies: { status: 'shielded', rounds: 2, value: 3 }, hint: 'heal' }),
  purification: a({ id: 'purification', name: 'Purificación', description: 'Elimina efectos negativos y cura 1 a los aliados a 2 casillas o menos.', cost: 1, cooldown: 1, style: 'support', targeting: 'self', range: 0, los: false, radius: 2, special: 'purify', hint: 'heal' }),
  second_dawn: a({ id: 'second_dawn', name: 'Segundo amanecer', description: 'FINAL. Ataca con 2 dados azur a los enemigos visibles a 2 casillas. Revive a los caídos con media vida, cura 4 al resto y bendice al grupo 2 rondas.', cost: 1, cooldown: 0, heroic: true, style: 'magic', targeting: 'self', range: 0, radius:2, dice:['azure','azure'], los:true, special: 'second_dawn', hint: 'magic' }),

  // ---------------- Enemies
  rusty_blade: a({ id: 'rusty_blade', name: 'Hoja oxidada', description: '2 dados carmesí cuerpo a cuerpo.', cost: 1, cooldown: 0, style: 'melee', targeting: 'enemy', range: 1, los: true, dice: ['crimson', 'crimson'], hint: 'attack' }),
  bone_arrow: a({ id: 'bone_arrow', name: 'Flecha de hueso', description: '2 dados ámbar a distancia (6).', cost: 1, cooldown: 0, style: 'ranged', targeting: 'enemy', range: 6, los: true, dice: ['amber', 'amber'], hint: 'attack' }),
  ash_hex: a({ id: 'ash_hex', name: 'Maleficio de ceniza', description: '2 dados azur (5). Debilita al objetivo 2 rondas.', cost: 1, cooldown: 0, style: 'magic', targeting: 'enemy', range: 5, los: true, dice: ['azure', 'azure'], applies: { status: 'weakened', rounds: 2 }, hint: 'magic' }),
  ember_curse: a({ id: 'ember_curse', name: 'Maldición ígnea', description: '1 dado azur (5). Ardiendo 2 y Envenenado 2.', cost: 1, cooldown: 2, style: 'magic', targeting: 'enemy', range: 5, los: true, dice: ['azure'], applies: { status: 'poisoned', rounds: 2 }, special: 'ember_curse', hint: 'magic' }),
  dark_mending: a({ id: 'dark_mending', name: 'Remiendo oscuro', description: 'Cura 3 a un aliado no muerto a 4 casillas.', cost: 1, cooldown: 2, style: 'support', targeting: 'ally', range: 4, los: true, special: 'enemy_heal', hint: 'heal' }),
  crushing_maul: a({ id: 'crushing_maul', name: 'Mazo aplastante', description: '3 dados carmesí y empuja 1 casilla.', cost: 1, cooldown: 0, style: 'melee', targeting: 'enemy', range: 1, los: true, dice: ['crimson', 'crimson', 'crimson'], special: 'knockback', hint: 'attack' }),
  sweeping_blow: a({ id: 'sweeping_blow', name: 'Barrido', description: '2 dados carmesí a cada héroe adyacente.', cost: 1, cooldown: 2, style: 'melee', targeting: 'self', range: 0, los: false, radius: 1, dice: ['crimson', 'crimson'], hint: 'attack' }),
  ash_blade: a({ id: 'ash_blade', name: 'Espadón de ceniza', description: '4 dados carmesí cuerpo a cuerpo.', cost: 1, cooldown: 0, style: 'melee', targeting: 'enemy', range: 1, los: true, dice: ['crimson', 'crimson', 'crimson', 'crimson'], hint: 'attack' }),
  ash_eruption: a({ id: 'ash_eruption', name: 'Erupción de ceniza', description: 'Marca un área 3x3. Al inicio de la siguiente fase enemiga: 3 dados azur y Ardiendo.', cost: 1, cooldown: 2, style: 'magic', targeting: 'area', range: 8, los: false, radius: 1, dice: ['azure', 'azure', 'azure'], applies: { status: 'burning', rounds: 2 }, special: 'telegraph', hint: 'magic' }),
  // ---------------- Brannoc (campaign dungeon 2)
  chain_lash: a({ id: 'chain_lash', name: 'Látigo de cadenas', description: '3 dados carmesí a 2 casillas. Empuja 1 casilla.', cost: 1, cooldown: 0, style: 'melee', targeting: 'enemy', range: 2, los: true, dice: ['crimson', 'crimson', 'crimson'], special: 'knockback', hint: 'attack' }),
  molten_pour: a({ id: 'molten_pour', name: 'Colada de hierro', description: 'Marca un área 3x3. Al inicio de la siguiente fase enemiga: 3 dados azur y Ardiendo.', cost: 1, cooldown: 2, style: 'magic', targeting: 'area', range: 8, los: false, radius: 1, dice: ['azure', 'azure', 'azure'], applies: { status: 'burning', rounds: 2 }, special: 'telegraph', hint: 'magic' }),
  // ---------------- Seradyn (campaign dungeon 3)
  void_lance: a({ id: 'void_lance', name: 'Lanza del vacío', description: 'Ataque mágico (5). 3 dados azur; si hiere, Debilitado 2.', cost: 1, cooldown: 0, style: 'magic', targeting: 'enemy', range: 5, los: true, dice: ['azure', 'azure', 'azure'], applies: { status: 'weakened', rounds: 2, onlyOnDamage: true }, hint: 'magic' }),
  void_collapse: a({ id: 'void_collapse', name: 'Colapso del vacío', description: 'Marca un área 3x3. Al inicio de la siguiente fase enemiga: 4 dados azur y Congelado 1.', cost: 1, cooldown: 2, style: 'magic', targeting: 'area', range: 8, los: false, radius: 1, dice: ['azure', 'azure', 'azure', 'azure'], applies: { status: 'frozen', rounds: 1 }, special: 'telegraph', hint: 'magic' }),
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
