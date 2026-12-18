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
  omens: Record<string, { name: string; description: string }>;
} = {
  units: {
    kael: { name: 'Kael', title: 'The Iron Warden', role: 'Tank and melee', defenseLabel: 'Steel', lore: 'Last sentinel of the Order of the Threshold. His shield bears the dents of a hundred sieges.' },
    sylra: { name: 'Sylra', title: 'The Night Huntress', role: 'Ranged damage and mobility', defenseLabel: 'Ash', lore: 'Tracker from the forests of Velmorra. No shadow is a stranger to her.' },
    eldric: { name: 'Eldric', title: 'The Ember Sage', role: 'Area damage and control', defenseLabel: 'Ash', lore: 'Exiled archivist who learned to read the fire sleeping beneath the stone.' },
    maelis: { name: 'Maelis', title: 'The Dawn Keeper', role: 'Healing and support', defenseLabel: 'Steel', lore: 'Bearer of the Solar Relic. Where she walks, ash turns back into earth.' },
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
    returning_blade: { name: 'Returning Blade', description: 'Throw the equipped sword at a visible enemy within 3 squares: ivory + 1 crimson. It returns after impact.' },
    enchanted_shot: { name: 'Enchanted Shot', description: 'Fire at a visible enemy within 6 squares: ivory + 2 amber.' },
    sword_strike: { name: 'Sword Strike', description: 'Melee attack with the broadsword: ivory + 2 crimson. ✦: +1 damage.' },
    shield_bash: { name: 'Shield Bash', description: 'Ivory + 1 crimson. On damage, pushes 1 square and stuns. Costs 1 fatigue.' },
    protective_stance: { name: 'Protective Stance', description: 'Kael gains Shielded 3 until the end of next round. Costs 1 fatigue.' },
    interception: { name: 'Interception', description: 'Leaps next to an ally within 3 squares and grants them Shielded 2. Costs 2 fatigue.' },
    unbreakable: { name: 'Unbreakable', description: 'HEROIC. Attacks every adjacent enemy with ivory + 2 crimson. Heals 6, gains Shielded 4 and taunts for 2 rounds.' },
    precise_shot: { name: 'Precise Shot', description: 'Ranged attack (up to 7): ivory + 2 amber. Pierce 1; ✦: +1 damage.' },
    double_shot: { name: 'Double Shot', description: 'Two attacks of ivory + 1 amber against the same target (up to 6). Costs 1 fatigue.' },
    disengage: { name: 'Disengage', description: 'Moves up to 3 squares without spending movement. Costs 1 fatigue.' },
    detect_trap: { name: 'Detect Traps', description: 'Reveals and disarms traps within 5 squares. Costs 1 fatigue.' },
    rain_of_arrows: { name: 'Rain of Arrows', description: 'HEROIC. One roll of ivory + 2 amber against every enemy in a 3x3 area (up to 8).' },
    arcane_bolt: { name: 'Arcane Bolt', description: 'Magic attack (up to 6): ivory + 1 crimson + 1 amber. ✦: +1 damage.' },
    fireball: { name: 'Fireball', description: 'One roll of ivory + 1 crimson against every enemy in a 3x3 area (up to 6). Burning on a wound. Costs 1 fatigue.' },
    frost_nova: { name: 'Frost Nova', description: 'Ivory + 1 crimson against adjacent enemies; Immobilized on a wound. Costs 1 fatigue.' },
    teleport: { name: 'Teleport', description: 'Appears on a visible empty square within 5 squares. Costs 1 fatigue.' },
    arcane_cataclysm: { name: 'Arcane Cataclysm', description: 'HEROIC. One roll of ivory + 2 crimson + 1 amber against every enemy in a 5x5 area (up to 6).' },
    sacred_strike: { name: 'Sacred Strike', description: 'Ivory + 1 crimson in melee. ✦: heals 2 on the most wounded ally within 3 squares.' },
    healing_light: { name: 'Healing Light', description: 'Heals 1 + the ♥ of 1 crimson die on an ally within 4 squares. Raises a knocked-down hero.' },
    divine_shield: { name: 'Divine Shield', description: 'An ally within 4 squares gains Shielded 3 for 2 rounds. Costs 1 fatigue.' },
    purification: { name: 'Purification', description: 'Removes negative effects and heals 1 on allies within 2 squares. Costs 1 fatigue.' },
    second_dawn: { name: 'Second Dawn', description: 'HEROIC. Attacks visible enemies within 2 squares with ivory + 2 crimson. Revives fallen heroes at half health, heals the rest 4 and blesses the party.' },
    rusty_blade: { name: 'Rusty Blade', description: 'Ivory + 2 crimson in melee. ✦: +1 damage.' },
    bone_arrow: { name: 'Bone Arrow', description: 'Ivory + 2 amber at range (up to 6). ✦: +1 damage.' },
    ash_hex: { name: 'Ash Hex', description: 'Ivory + 1 crimson + 1 amber (up to 5). Weakens on a wound.' },
    ember_curse: { name: 'Ember Curse', description: 'Ivory + 1 amber (up to 5). Poisoned and Burning on a wound.' },
    dark_mending: { name: 'Dark Mending', description: 'Heals 3 on an undead ally within 4 squares.' },
    crushing_maul: { name: 'Crushing Maul', description: 'Ivory + 3 crimson and pushes 1 square. ✦: +1 damage.' },
    sweeping_blow: { name: 'Sweeping Blow', description: 'One roll of ivory + 2 crimson against every adjacent hero.' },
    ash_blade: { name: 'Ash Greatsword', description: 'Ivory + 3 crimson in melee. ✦: +1 damage.' },
    ash_eruption: { name: 'Ash Eruption', description: 'Marks a 3x3 area. At the start of the next enemy phase: ivory + 2 crimson and Burning.' },
    chain_lash: { name: 'Chain Lash', description: 'Long reach: ivory + 2 crimson at 2 squares. Pushes 1 square.' },
    molten_pour: { name: 'Molten Pour', description: 'Marks a 3x3 area. At the start of the next enemy phase: ivory + 2 crimson and Burning.' },
    void_lance: { name: 'Void Lance', description: 'Magic attack (up to 5): ivory + 2 crimson + 1 amber. Weakened on a wound.' },
    void_collapse: { name: 'Void Collapse', description: 'Marks a 3x3 area. At the start of the next enemy phase: ivory + 2 crimson + 1 amber and Immobilized.' },
    summon_acolytes: { name: 'Choir of Acolytes', description: 'Summons 2 Ashen Cultists at the reinforcement points.' },
    summon_hollow: { name: 'Call of the Hollow', description: 'Summons 2 Hollow Guards at the reinforcement points.' },
  },
  items: {
    guard_blade: {name:'Threshold Blade', description:'Sword Strike. Ivory + 2 crimson against an adjacent enemy.'},
    guard_shield: {name:'Sentinel Shield', description:'Shield Bash. Push and stun the target if it takes damage.'},
    forest_bow: {name:'Bow of Velmorra', description:'Precise Shot. Ivory + 2 amber, up to 7 squares.'},
    ember_staff: {name:'Staff of Embers', description:'Arcane Bolt. Ivory + 1 crimson + 1 amber, up to 6 squares.'},
    dawn_scepter: {name:'Scepter of Dawn', description:'Sacred Strike. Attack an adjacent enemy with ivory + 1 crimson.'},
    solar_relic: {name:'Solar Relic', description:'Healing Light. Heal the bearer or an ally within 4 squares.'},
    healing_potion: { name: 'Healing Potion', description: 'Restores 5 health to you or an adjacent ally.' },
    antidote: { name: 'Antidote', description: 'Removes Poisoned, Burning and Weakened and heals 1.' },
    iron_sword: { name: 'Iron Sword', description: '+1 crimson die on melee attacks.' },
    reinforced_shield: { name: 'Reinforced Shield', description: '+1 ash defense die.' },
    enchanted_bow: { name: 'Enchanted Bow', description: '+1 amber die and +1 range on ranged attacks.' },
    arcane_ring: { name: 'Arcane Ring', description: '+1 crimson die on magic attacks.' },
    sacred_amulet: { name: 'Sacred Amulet', description: '+2 maximum health and +1 to your healing.' },
  },
  statuses: {
    burning: { name: 'Burning', description: 'Takes 1 damage at the start of its turn. Ends with an Instinct test at the end of the turn, or by stepping into water.' },
    immobilized: { name: 'Immobilized', description: 'Cannot move. Ends with a Strength test at the end of its turn.' },
    poisoned: { name: 'Poisoned', description: 'At the start of its turn, Strength test: on a failure it takes 1 damage; on a success it is cured.' },
    stunned: { name: 'Stunned', description: 'Its next turn has 1 action instead of 2.' },
    shielded: { name: 'Shielded', description: 'Absorbs as much damage as its value. The higher value is kept.' },
    blessed: { name: 'Blessed', description: '+1 crimson die on its next attack.' },
    weakened: { name: 'Weakened', description: '-1 power die when attacking. Ends with a Will test at the end of its turn.' },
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
  omens: {
    ash_tide: { name: 'Ash Tide', description: 'When a monster starts its activation: +3 Speed this activation.' },
    bone_chorus: { name: 'Bone Chorus', description: 'When a monster attacks: add 1 crimson die to the roll.' },
    hollow_call: { name: 'Hollow Call', description: 'When the Hollow\'s turn starts: 1 monster joins an awake group that is not full.' },
    black_mending: { name: 'Black Mending', description: 'When the Hollow\'s turn starts: a wounded monster recovers 3 health.' },
    gravestone_skin: { name: 'Gravestone Skin', description: 'When a hero attacks a monster: the monster adds 1 steel die to its defense.' },
    grasping_ash: { name: 'Grasping Ash', description: 'When a hero ends a move: Instinct test or Immobilized.' },
    needle_flagstones: { name: 'Needle Flagstones', description: 'When a hero ends a move: Instinct test or 2 damage.' },
    ember_snare: { name: 'Ember Snare', description: 'When a hero ends a move: Knowledge test or Burning.' },
    tomb_spores: { name: 'Tomb Spores', description: 'When a hero opens, searches or works something: Strength test or Poisoned.' },
    false_glyph: { name: 'False Glyph', description: 'When a hero opens, searches or works something: Knowledge test or 2 damage.' },
    leaden_limbs: { name: 'Leaden Limbs', description: 'When a hero starts their turn: they gain 2 fatigue.' },
    rotting_whisper: { name: 'Rotting Whisper', description: 'When a hero starts their turn: Will test or Weakened.' },
    dread: { name: 'Dread', description: 'When a hero starts their turn: Will test or lose 1 action.' },
    doubt: { name: 'Doubt', description: 'When a hero lands an attack: reroll their ivory die.' },
    grudge: { name: 'Grudge', description: 'When a monster\'s attack misses: reroll the whole roll.' },
  },
};
