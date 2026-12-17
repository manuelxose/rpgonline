/**
 * English text for the game content. Spanish lives next to each definition (units.ts, abilities.ts…);
 * this table is keyed by the same ids and `i18n.spec.ts` checks it is complete.
 */
export interface UnitText { name: string; title: string; role: string; defenseLabel?: string; lore: string; bossText?: { intro: string; defensive: string; enraged: string; defeated: string } }
export interface MapText { name: string; intro: string; areas: Record<string, string>; objectives: Record<string, string> }

export const CONTENT_EN: {
  units: Record<string, UnitText>;
  abilities: Record<string, { name: string; description: string }>;
  items: Record<string, { name: string; description: string }>;
  statuses: Record<string, { name: string; description: string }>;
  maps: Record<string, MapText>;
} = {
  units: {
    kael: { name: 'Kael', title: 'The Iron Warden', role: 'Tank and melee', defenseLabel: 'High', lore: 'Last sentinel of the Order of the Threshold. His shield bears the dents of a hundred sieges.' },
    sylra: { name: 'Sylra', title: 'The Night Huntress', role: 'Ranged damage and mobility', defenseLabel: 'Low', lore: 'Tracker from the forests of Velmorra. No shadow is a stranger to her.' },
    eldric: { name: 'Eldric', title: 'The Ember Sage', role: 'Area damage and control', defenseLabel: 'Low', lore: 'Exiled archivist who learned to read the fire sleeping beneath the stone.' },
    maelis: { name: 'Maelis', title: 'The Dawn Keeper', role: 'Healing and support', defenseLabel: 'Medium', lore: 'Bearer of the Solar Relic. Where she walks, ash turns back into earth.' },
    hollow_guard: { name: 'Hollow Guard', title: 'Skeletal warrior', role: 'Melee', lore: 'Bones bound by broken oaths. They advance on the weakest.' },
    grave_archer: { name: 'Grave Archer', title: 'Skeletal marksman', role: 'Ranged', lore: 'Seeks cover and keeps its distance.' },
    ashen_cultist: { name: 'Ashen Cultist', title: 'Cult sorcerer', role: 'Hex caster', lore: 'Servant of Varkhul. Curses the heroes and mends its allies.' },
    crypt_brute: { name: 'Crypt Brute', title: 'Undead colossus', role: 'Heavy, area attacks', lore: 'Stitched from the bones of many. Strikes until nothing is left standing.' },
    varkhul: {
      name: 'Varkhul', title: 'Lord of Ashes', role: 'Final boss', lore: 'A fallen king who burned without being consumed. The whole crypt is his throne.',
      bossText: {
        intro: 'From the broken throne rises VARKHUL, LORD OF ASHES.',
        defensive: 'Varkhul wraps himself in a shell of ash and calls his hollow.',
        enraged: 'Varkhul flies into a rage! He acts twice per round and strikes harder.',
        defeated: 'Varkhul, Lord of Ashes, collapses. The crypt falls silent.',
      },
    },
    brannoc: {
      name: 'Brannoc', title: 'The Chain Smith', role: 'Boss of the Forges', lore: 'He forged the chains that bind the hollow. Now he wears them himself.',
      bossText: {
        intro: 'Amid sparks and steam rises BRANNOC, THE CHAIN SMITH.',
        defensive: 'Brannoc clads himself in red-hot iron and strikes the anvil: the hollow answer.',
        enraged: 'Brannoc lets loose all his chains! He acts twice per round.',
        defeated: 'Brannoc falls onto his own anvil. The forges go out one by one.',
      },
    },
    seradyn: {
      name: 'Seradyn', title: 'The Voice of the Void', role: 'Final boss of the campaign', lore: 'She was the first to listen to the void. Now she is the only thing that speaks for it.',
      bossText: {
        intro: 'The silence breaks: SERADYN, THE VOICE OF THE VOID, speaks your names.',
        defensive: 'Seradyn wraps herself in a veil of shadow and calls her choir.',
        enraged: "Seradyn's voice shatters into a thousand echoes! She acts twice per round.",
        defeated: 'The voice fades. For the first time in centuries, the sanctum is at peace.',
      },
    },
  },
  abilities: {
    returning_blade: { name: 'Returning Blade', description: 'Throw the equipped sword at a visible enemy within 3 squares. It returns after impact.' },
    enchanted_shot: { name: 'Enchanted Shot', description: 'Fire at a visible enemy within 6 squares including the bow bonus.' },
    sword_strike: { name: 'Sword Strike', description: 'Melee attack with the broadsword. 3 crimson dice.' },
    shield_bash: { name: 'Shield Bash', description: '2 crimson dice. On damage, pushes 1 square and stuns for 1 round.' },
    protective_stance: { name: 'Protective Stance', description: 'Kael gains Shielded 3 until the end of next round.' },
    interception: { name: 'Interception', description: 'Leaps next to an ally within 3 squares and grants them Shielded 2.' },
    unbreakable: { name: 'Unbreakable', description: 'FINISHER. Attacks adjacent enemies with 2 crimson dice. Heals 6, gains Shielded 4 and taunts for 2 rounds.' },
    precise_shot: { name: 'Precise Shot', description: 'Ranged attack (7). 3 amber dice; precision cancels shields.' },
    double_shot: { name: 'Double Shot', description: 'Two attacks of 2 amber dice against the same target (range 6).' },
    disengage: { name: 'Disengage', description: 'Moves up to 3 squares without spending movement.' },
    detect_trap: { name: 'Detect Traps', description: 'Reveals and disarms traps within 5 squares.' },
    rain_of_arrows: { name: 'Rain of Arrows', description: 'HEROIC. 3 amber dice against every enemy in a 3x3 area (range 8).' },
    arcane_bolt: { name: 'Arcane Bolt', description: 'Magic attack (6). 3 azure dice.' },
    fireball: { name: 'Fireball', description: '2 azure dice against every enemy in a 3x3 area (range 6). Applies Burning 2.' },
    frost_nova: { name: 'Frost Nova', description: '2 azure dice against adjacent enemies and freezes them for 1 round.' },
    teleport: { name: 'Teleport', description: 'Appears on a visible empty square within 5 squares.' },
    arcane_cataclysm: { name: 'Arcane Cataclysm', description: 'HEROIC. 4 azure dice against every enemy in a 5x5 area (range 6). Ignores cover.' },
    sacred_strike: { name: 'Sacred Strike', description: '2 crimson + 1 ivory die. Healing symbols heal the most wounded ally within 3 squares.' },
    healing_light: { name: 'Healing Light', description: 'Heals 1 + 2 ivory dice on an ally within 4 squares (not unconscious).' },
    divine_shield: { name: 'Divine Shield', description: 'An ally within 4 squares gains Shielded 3 for 2 rounds.' },
    purification: { name: 'Purification', description: 'Removes negative effects and heals 1 on allies within 2 squares.' },
    second_dawn: { name: 'Second Dawn', description: 'FINISHER. Attacks visible enemies within 2 squares with 2 azure dice. Revives fallen heroes at half health, heals the rest 4 and blesses all for 2 rounds.' },
    rusty_blade: { name: 'Rusty Blade', description: '2 crimson dice in melee.' },
    bone_arrow: { name: 'Bone Arrow', description: '2 amber dice at range (6).' },
    ash_hex: { name: 'Ash Hex', description: '2 azure dice (5). Weakens the target for 2 rounds.' },
    ember_curse: { name: 'Ember Curse', description: '1 azure die (5). Burning 2 and Poisoned 2.' },
    dark_mending: { name: 'Dark Mending', description: 'Heals 3 on an undead ally within 4 squares.' },
    crushing_maul: { name: 'Crushing Maul', description: '3 crimson dice and pushes 1 square.' },
    sweeping_blow: { name: 'Sweeping Blow', description: '2 crimson dice against every adjacent hero.' },
    ash_blade: { name: 'Ash Greatsword', description: '4 crimson dice in melee.' },
    ash_eruption: { name: 'Ash Eruption', description: 'Marks a 3x3 area. At the start of the next enemy phase: 3 azure dice and Burning.' },
    chain_lash: { name: 'Chain Lash', description: '3 crimson dice at 2 squares. Pushes 1 square.' },
    molten_pour: { name: 'Molten Pour', description: 'Marks a 3x3 area. At the start of the next enemy phase: 3 azure dice and Burning.' },
    void_lance: { name: 'Void Lance', description: 'Magic attack (5). 3 azure dice; on a wound, Weakened 2.' },
    void_collapse: { name: 'Void Collapse', description: 'Marks a 3x3 area. At the start of the next enemy phase: 4 azure dice and Frozen 1.' },
    summon_acolytes: { name: 'Choir of Acolytes', description: 'Summons 2 Ashen Cultists at the reinforcement points.' },
    summon_hollow: { name: 'Call of the Hollow', description: 'Summons 2 Hollow Guards at the reinforcement points.' },
  },
  items: {
    guard_blade: {name:'Threshold Blade', description:'Sword Strike. Roll 3 crimson dice against an adjacent enemy.'},
    guard_shield: {name:'Sentinel Shield', description:'Shield Bash. Push and stun the target if it takes damage.'},
    forest_bow: {name:'Bow of Velmorra', description:'Precise Shot. Roll 3 amber dice at range 7.'},
    ember_staff: {name:'Staff of Embers', description:'Arcane Bolt. Roll 3 azure dice at range 6.'},
    dawn_scepter: {name:'Scepter of Dawn', description:'Sacred Strike. Attack an adjacent enemy with 2 crimson and 1 ivory dice.'},
    solar_relic: {name:'Solar Relic', description:'Healing Light. Heal the bearer or an ally within 4 squares.'},
    healing_potion: { name: 'Healing Potion', description: 'Restores 5 health to you or an adjacent ally.' },
    antidote: { name: 'Antidote', description: 'Removes Poisoned, Burning and Weakened and heals 1.' },
    iron_sword: { name: 'Iron Sword', description: '+1 crimson die on melee attacks.' },
    reinforced_shield: { name: 'Reinforced Shield', description: '+1 defense die.' },
    enchanted_bow: { name: 'Enchanted Bow', description: '+1 amber die and +1 range on ranged attacks.' },
    arcane_ring: { name: 'Arcane Ring', description: '+1 azure die on magic attacks.' },
    sacred_amulet: { name: 'Sacred Amulet', description: '+2 maximum health and +1 to your healing.' },
  },
  statuses: {
    burning: { name: 'Burning', description: 'Takes 1 damage each environment phase. Does not stack: refreshes the duration.' },
    frozen: { name: 'Frozen', description: 'Cannot move while it lasts.' },
    poisoned: { name: 'Poisoned', description: 'Takes 1 damage each environment phase. Does not stack.' },
    stunned: { name: 'Stunned', description: 'Loses its next activation.' },
    shielded: { name: 'Shielded', description: 'Absorbs as much damage as its value. The higher value is kept.' },
    blessed: { name: 'Blessed', description: '+1 attack die.' },
    weakened: { name: 'Weakened', description: '-1 attack die (minimum 1).' },
    taunting: { name: 'Taunting', description: 'Enemies prefer to attack this unit.' },
  },
  maps: {
    crypt_of_ashes: {
      name: 'The Crypt of Ashes', intro: 'You descend into the Crypt of Ashes. The torches still burn.',
      areas: { entrance: 'The Forgotten Entrance', hall: 'The Burial Hall', gallery: 'The Flooded Gallery', ritual: 'The Ritual Chamber', throne: 'The Ashen Throne' },
      objectives: { explore: 'Find the Ritual Chamber', seals: 'Activate both ritual seals', boss: 'Defeat Varkhul, Lord of Ashes' },
    },
    drowned_forges: {
      name: 'The Drowned Forges', intro: 'Black water covers the Drowned Forges. In the distance, a hammer strikes without rest.',
      areas: { quay: 'The Slag Quay', cistern: 'The Drowned Cistern', smelter: 'The Smelter', anvil: 'The Anvil Hall', forge: 'The Great Forge' },
      objectives: { explore: 'Find the Anvil Hall', seals: 'Stoke both forge seals', boss: 'Defeat Brannoc, the Chain Smith' },
    },
    hollow_sanctum: {
      name: 'The Hollow Sanctum', intro: 'The doors of the Hollow Sanctum close behind you. Something whispers your names.',
      areas: { apse: 'The Apse of the Void', west: 'The West Cloister', choir: 'The Choir of Echoes', east: 'The East Cloister', narthex: 'The Narthex' },
      objectives: { explore: 'Find the Choir of Echoes', seals: 'Silence both choir seals', boss: 'Defeat Seradyn, the Voice of the Void' },
    },
  },
};
