import { HEROES, type Archetype } from './units';

/** A class (REGLAMENTO §19): chosen once per campaign; gives starting gear, a free basic card and a deck bought with XP. */
export interface ClassDef {
  id: string;
  archetype: Archetype;
  /** Only this hero's: whoever has classes of their own does not take those of the archetype. */
  hero?: string;
  name: string;
  idea: string;
  /** Starting equipment: never traded, resold for 25. */
  gear: string[];
  basic: string;
  /** Cards bought at camp, each for 1 to 3 XP. */
  deck: { ability: string; xp: 1 | 2 | 3 }[];
}

const c = (d: ClassDef) => d;

export const CLASSES: Record<string, ClassDef> = {
  bulwark: c({ id: 'bulwark', archetype: 'warrior', name: 'Baluarte', idea: 'Protege y controla.', gear: ['guard_blade', 'guard_shield'], basic: 'protective_stance',
    deck: [{ ability: 'interception', xp: 1 }, { ability: 'challenge', xp: 1 }, { ability: 'ram', xp: 2 }, { ability: 'last_bastion', xp: 3 }] }),
  executioner: c({ id: 'executioner', archetype: 'warrior', name: 'Verdugo', idea: 'Daño en cuerpo a cuerpo.', gear: ['twin_axe'], basic: 'brutal_cleave',
    deck: [{ ability: 'whirling_axe', xp: 1 }, { ability: 'rending_blow', xp: 1 }, { ability: 'headsman_stroke', xp: 2 }, { ability: 'crushing_blow', xp: 3 }] }),
  arrow: c({ id: 'arrow', archetype: 'scout', name: 'Saeta', idea: 'Disparo a distancia.', gear: ['forest_bow'], basic: 'precise_shot',
    deck: [{ ability: 'double_shot', xp: 1 }, { ability: 'pinning_arrow', xp: 1 }, { ability: 'piercing_shot', xp: 2 }, { ability: 'volley', xp: 3 }] }),
  tracker: c({ id: 'tracker', archetype: 'scout', name: 'Rastreadora', idea: 'Movilidad, trampas y botín.', gear: ['twin_daggers'], basic: 'detect_trap',
    deck: [{ ability: 'disengage', xp: 1 }, { ability: 'venom_blade', xp: 1 }, { ability: 'throwing_knives', xp: 2 }, { ability: 'shadow_strike', xp: 3 }] }),
  pyromancer: c({ id: 'pyromancer', archetype: 'mage', name: 'Piromante', idea: 'Área y quemaduras.', gear: ['ember_staff'], basic: 'arcane_bolt',
    deck: [{ ability: 'fireball', xp: 1 }, { ability: 'kindle', xp: 1 }, { ability: 'inferno', xp: 2 }, { ability: 'pyre', xp: 3 }] }),
  cryomancer: c({ id: 'cryomancer', archetype: 'mage', name: 'Criomante', idea: 'Control e inmovilización.', gear: ['frost_rod'], basic: 'frost_nova',
    deck: [{ ability: 'teleport', xp: 1 }, { ability: 'ice_shard', xp: 1 }, { ability: 'glacial_prison', xp: 2 }, { ability: 'blizzard', xp: 3 }] }),
  warden: c({ id: 'warden', archetype: 'healer', name: 'Custodia', idea: 'Curación y escudos.', gear: ['light_mace', 'solar_relic'], basic: 'healing_light',
    deck: [{ ability: 'divine_shield', xp: 1 }, { ability: 'purification', xp: 1 }, { ability: 'mending_prayer', xp: 2 }, { ability: 'radiant_ward', xp: 3 }] }),
  penitent: c({ id: 'penitent', archetype: 'healer', name: 'Penitente', idea: 'Daño sagrado y bendición.', gear: ['votive_hammer'], basic: 'sacred_strike',
    deck: [{ ability: 'blessing', xp: 1 }, { ability: 'judgement', xp: 1 }, { ability: 'holy_fire', xp: 2 }, { ability: 'martyr_hammer', xp: 3 }] }),
  tidecaller: c({ id: 'tidecaller', archetype: 'mage', hero: 'silvia', name: 'Mareante', idea: 'Control a distancia.', gear: ['tide_ink'], basic: 'undertow',
    deck: [{ ability: 'tide_break', xp: 1 }, { ability: 'living_water', xp: 1 }, { ability: 'maelstrom', xp: 2 }, { ability: 'leviathan_bite', xp: 3 }] }),
  inkbound: c({ id: 'inkbound', archetype: 'mage', hero: 'silvia', name: 'Pielmarcada', idea: 'El dragón pelea cuerpo a cuerpo.', gear: ['dragon_ink'], basic: 'scale_skin',
    deck: [{ ability: 'salt_rend', xp: 1 }, { ability: 'tide_break', xp: 1 }, { ability: 'storm_skin', xp: 2 }, { ability: 'dragon_coil', xp: 3 }] }),
};

export const classesOf = (hero: string): ClassDef[] => {
  const all = Object.values(CLASSES), own = all.filter((k) => k.hero === hero);
  return own.length ? own : all.filter((k) => !k.hero && k.archetype === HEROES[hero]?.archetype);
};
