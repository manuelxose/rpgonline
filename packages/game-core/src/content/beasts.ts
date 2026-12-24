/**
 * The expansion bestiary: 40 creatures and 7 bosses of our own (docs/art/bestiary, ASHES-MON-001 to 040 and ASHES-BOSS-001 to 007).
 * One entry holds the whole sheet; units.ts, abilities.ts and en.ts take their part from the tables at the end, and
 * ../beasts.ts plays the rules.
 */
import type { DieType, MarkKind } from '../types';
import type { AbilityDef, AbilityStyle } from './abilities';
import type { UnitText } from './en';
import type { MonsterTier, UnitDef } from './units';

export type Biome = 'forge' | 'volcano' | 'mine' | 'tower' | 'mountain' | 'ruins' | 'canal' | 'coast' | 'cave' | 'marsh' | 'cult' | 'city' | 'forest'
  | 'road' | 'crypt' | 'temple' | 'graveyard' | 'fortress' | 'sanctuary' | 'snow' | 'village';
export type Job = 'controller' | 'skirmisher' | 'tank' | 'support' | 'bruiser' | 'shooter' | 'boss';

/** When a ✦ is worth something to this creature. */
export type EmberIf = 'byMark' | 'byWater' | 'inWater' | 'inMud' | 'byWall' | 'leapt' | 'still' | 'overshot' | 'apart' | 'marked' | 'lone' | 'noShard' | 'inDuel' | 'low';
/** What a ✦ does besides damage, piercing or range. */
export type EmberThen = 'shift' | 'toWater' | 'toLow' | 'step' | 'back' | 'ward' | 'shareWard' | 'lend' | 'spot' | 'crack' | 'hobble' | 'heat' | 'chalice';

/** What a creature may do with its action instead of striking. */
export type BeastAct =
  /** Marks squares: `once` wears out square by square, `own` helps its side, `lasts` counts rounds beyond this one (1). */
  | { kind: 'zone'; mark: MarkKind; cells: number; range: number; once?: boolean; own?: boolean; line?: boolean; shared?: boolean; on?: 'water'; lasts?: number }
  | { kind: 'aid'; gift: 'ward' | 'haste' | 'reread' | 'chalice' | 'mend'; range: number; count?: number; worth?: number; charges?: number }
  | { kind: 'self'; gift: 'aim' | 'pegged' | 'plates' | 'ward' }
  /** Advances and strikes in the same action. */
  | { kind: 'dash'; way: 'line' | 'leap'; range: number }
  | { kind: 'plunge' | 'recall' | 'perch'; range: number }
  | { kind: 'snort' | 'breach' | 'sluice' | 'threat' | 'trait' };

type Two = readonly [es: string, en: string];
export interface BeastSheet {
  /** Entry of the expansion document. */
  ref: string;
  name: Two; title: Two; role: Two; lore: Two;
  job: Job;
  biomes: readonly Biome[];
  color: string;
  /** Short and long side of the block it covers; absent = one square. */
  size?: [number, number];
  swims?: boolean; flying?: boolean;
  /** Act I common and captain, Act II common and captain (bosses: one per act). */
  hp: readonly number[];
  /** Threat points of each, against a budget of 8, 11 or 14 for 2, 3 or 4 heroes (../encounter.ts). */
  cost: readonly number[];
  move: number;
  dice: DieType[];
  defense: DieType[];
  group?: UnitDef['group'];
  hit: { id: string; name: Two; style: AbilityStyle; range: number };
  ember: { rule: NonNullable<MonsterTier['ember']>; text: Two };
  act: { id: string; rule: BeastAct; name: Two; text: Two };
  trait: { id: string; name: Two; text: Two };
  hall?: Record<'intro' | 'defensive' | 'enraged' | 'defeated', Two>;
}

export const BEASTS: Record<string, BeastSheet> = {
  forge_cinder: {
    ref: 'MON-001', name: ['Cenizón de Fragua', 'Forge Cinder'], title: ['Lo que quedó encendido', 'What stayed lit'], role: ['Marca el suelo y lo quema', 'Marks the floor and burns it'],
    job: 'controller', biomes: ['forge', 'volcano', 'mine'], color: '#b5491f',
    hp: [5, 7, 7, 9], cost: [2, 3, 3, 4], move: 4, dice: ['amber'], defense: ['ash'], group: { 2: [2, 1], 3: [4, 1], 4: [4, 1] },
    hit: { id: 'cinder_spit', name: ['Escupitajo de escoria', 'Slag Spit'], style: 'magic', range: 5 },
    ember: { rule: { damage: 1, if: 'byMark' }, text: ['+1 de daño si el objetivo está junto a una casilla marcada', '+1 damage if the target is beside a marked square'] },
    act: { id: 'live_brazier', rule: { kind: 'zone', mark: 'harm', cells: 1, range: 3 }, name: ['Brasero vivo', 'Live Brazier'],
      text: ['Marca una casilla visible a 3. Al empezar su próximo turno, quien siga en ella sufre 1 de daño y la marca se apaga.', 'Marks a visible square within 3. When its next turn starts, whoever is still there suffers 1 damage and the mark goes out.'] },
    trait: { id: 'ember_feet', name: ['Pies de brasa', 'Ember Feet'],
      text: ['Si empieza su turno sobre terreno incandescente o junto a él, gana 1 de movimiento ese turno.', 'If it starts its turn on or beside burning ground it gains 1 movement for that turn.'] },
    lore: ['Cuando apagaron la forja honda barrieron la escoria hacia un rincón. Un puñado se negó a enfriarse y aprendió a andar con tres patas.', 'When the deep forge was put out they swept the slag into a corner. One handful refused to cool, and learned to walk on three legs.'],
  },
  ledge_sentinel: {
    ref: 'MON-002', name: ['Centinela de la Cornisa', 'Ledge Sentinel'], title: ['Gárgola de chapa', 'Sheet-iron gargoyle'], role: ['Grande, pelea desde lo alto', 'Large, fights from high ground'],
    job: 'skirmisher', biomes: ['tower', 'mountain', 'ruins'], color: '#6d7276', size: [1, 2],
    hp: [8, 11, 11, 14], cost: [3, 4, 4, 5], move: 4, dice: ['amber'], defense: ['steel'], group: { 2: [1, 1], 3: [2, 1], 4: [3, 1] },
    hit: { id: 'shear_beak', name: ['Pico de cizalla', 'Shear Beak'], style: 'melee', range: 1 },
    ember: { rule: { then: 'shift' }, text: ['si hiere, desplaza al objetivo 1 casilla de lado', 'if it wounds, it shifts the target 1 square sideways'] },
    act: { id: 'iron_anchor', rule: { kind: 'trait' }, name: ['Ancla de hierro', 'Iron Anchor'],
      text: ['Si termina su turno en una casilla más alta que las de alrededor, gana Escudado 1 hasta su próximo turno.', 'If it ends its turn on a square higher than those around it, it gains Shielded 1 until its next turn.'] },
    trait: { id: 'plate_flutter', name: ['Aleteo de láminas', 'Plate Flutter'],
      text: ['Una vez por turno el primer desnivel no le cuesta: gana 1 de movimiento si empieza junto a una casilla más alta.', 'Once per turn the first step up costs it nothing: it gains 1 movement if it starts beside a higher square.'] },
    lore: ['La pusieron en la cornisa para espantar a los cuervos. Lleva ochenta inviernos mirando la escalera y ya no distingue.', 'It was set on the ledge to scare the crows. After eighty winters watching the stair it no longer tells the difference.'],
  },
  brine_crab: {
    ref: 'MON-003', name: ['Crustáceo de la Salmuera', 'Brine Crab'], title: ['Señor de los canales ciegos', 'Lord of the blind canals'], role: ['Enorme, sujeta el paso', 'Huge, holds the way'],
    job: 'tank', biomes: ['canal', 'coast', 'cave'], color: '#8a5a48', size: [2, 2], swims: true,
    hp: [12, 17, 16, 21], cost: [5, 7, 6, 8], move: 2, dice: ['crimson'], defense: ['steel'], group: { 2: [1, 0], 3: [0, 1], 4: [1, 1] },
    hit: { id: 'dragging_claw', name: ['Pinza de arrastre', 'Dragging Claw'], style: 'melee', range: 1 },
    ember: { rule: { pierce: 1, if: 'byWater' }, text: ['Perforante 1 si el objetivo está junto al agua', 'Pierce 1 if the target is beside water'] },
    act: { id: 'claw_grip', rule: { kind: 'trait' }, name: ['Presa lateral', 'Sideways Grip'],
      text: ['Cuando su pinza hiere, arrastra al objetivo 1 casilla libre de lado.', 'When its claw wounds, it drags the target 1 free square sideways.'] },
    trait: { id: 'rocking_shell', name: ['Caparazón basculante', 'Rocking Shell'],
      text: ['Si no se mueve en su turno, gana Escudado 1 hasta el siguiente.', 'If it does not move on its turn it gains Shielded 1 until the next.'] },
    lore: ['Se metió de joven en el depósito de sal y creció hasta que ninguna reja lo dejó salir. Ahora la reja la lleva puesta.', 'It crawled into the salt cistern young and grew until no grate would let it out. Now it wears the grate.'],
  },
  carrion_wader: {
    ref: 'MON-004', name: ['Mariscador Carroñero', 'Carrion Wader'], title: ['Zancuda de las aguas malas', 'Stalker of bad water'], role: ['Grande, entra y sale del agua', 'Large, in and out of the water'],
    job: 'skirmisher', biomes: ['canal', 'marsh', 'coast'], color: '#5f6f6a', size: [1, 2], swims: true,
    hp: [7, 10, 10, 13], cost: [3, 4, 4, 5], move: 5, dice: ['amber'], defense: ['ash'], group: { 2: [1, 1], 3: [2, 1], 4: [3, 1] },
    hit: { id: 'shell_beak', name: ['Pico de concha', 'Shell Beak'], style: 'melee', range: 1 },
    ember: { rule: { then: 'step' }, text: ['se mueve 1 casilla libre tras el ataque', 'moves 1 free square after the attack'] },
    act: { id: 'plunge', rule: { kind: 'plunge', range: 3 }, name: ['Zambullida', 'Plunge'],
      text: ['Pasa de una casilla de agua a otra conectada, a 3 como mucho, sin atravesar figuras.', 'Passes from one square of water to another connected to it, within 3, never through figures.'] },
    trait: { id: 'wet_mark', name: ['Marca de limo', 'Slime Mark'],
      text: ['Si ataca el turno en que sale del agua, señala al objetivo: el siguiente ataque de un aliado suyo hace +1 de daño.', 'If it attacks on the turn it leaves the water it marks the target: the next attack by an ally of its own deals +1 damage.'] },
    lore: ['Sigue a los ejércitos por la orilla. Cuando los hombres empiezan a hablar bajo, se acerca.', 'It follows armies along the bank. When the men start talking quietly, it comes closer.'],
  },
  soot_seer: {
    ref: 'MON-005', name: ['Adivina de Hollín', 'Soot Seer'], title: ['Lectora de chimeneas', 'Reader of chimneys'], role: ['Guía el golpe de los suyos', 'Guides the blows of its own'],
    job: 'support', biomes: ['cult', 'city', 'ruins'], color: '#4a4346',
    hp: [6, 9, 8, 11], cost: [3, 4, 4, 5], move: 3, dice: ['amber'], defense: ['ash'], group: { 2: [1, 1], 3: [2, 1], 4: [3, 1] },
    hit: { id: 'soot_dart', name: ['Dardo de hollín', 'Soot Dart'], style: 'magic', range: 5 },
    ember: { rule: { then: 'spot' }, text: ['señala al objetivo hasta el final de la ronda: los suyos lo prefieren y ganan 1 de alcance contra él', 'marks the target until the end of the round: its allies prefer it and gain 1 range against it'] },
    act: { id: 'augury', rule: { kind: 'aid', gift: 'reread', range: 3 }, name: ['Augurio', 'Augury'],
      text: ['Un aliado visible a 3 puede volver a tirar un dado de potencia en su próximo ataque.', 'A visible ally within 3 may reroll one power die in its next attack.'] },
    trait: { id: 'votive_fog', name: ['Niebla votiva', 'Votive Fog'],
      text: ['Una vez por ronda, si muere un aliado a su lado, queda en su casilla un humo que dura una ronda y no tapa la vista.', 'Once per round, if an ally dies beside her, smoke that lasts a round and hides nothing remains on its square.'] },
    lore: ['Lee el hollín como otros leen las manos. A los que pagan les miente; a los que van a morir, no.', 'She reads soot the way others read palms. She lies to those who pay. To those about to die, she does not.'],
  },
  carver_beetle: {
    ref: 'MON-006', name: ['Escarabajo Trinchador', 'Carver Beetle'], title: ['Barrena de galería', 'Gallery auger'], role: ['Grande, carga en línea recta', 'Large, charges in a straight line'],
    job: 'bruiser', biomes: ['mine', 'cave', 'ruins'], color: '#4d3a2a', size: [1, 2],
    hp: [9, 13, 12, 16], cost: [3, 4, 4, 5], move: 4, dice: ['crimson'], defense: ['ash'], group: { 2: [1, 1], 3: [2, 1], 4: [3, 1] },
    hit: { id: 'carving_horn', name: ['Cuerno trinchador', 'Carving Horn'], style: 'melee', range: 1 },
    ember: { rule: { then: 'crack' }, text: ['agrieta al objetivo: el siguiente ataque contra él esta ronda gana Perforante 1', 'cracks the target: the next attack against it this round gains Pierce 1'] },
    act: { id: 'jointed_wedge', rule: { kind: 'dash', way: 'line', range: 2 }, name: ['Cuña articulada', 'Jointed Wedge'],
      text: ['Avanza hasta 2 casillas en línea recta y ataca a quien quede a su lado. No atraviesa figuras ni puertas.', 'Advances up to 2 squares in a straight line and attacks whoever is beside it at the end. It never passes figures or doors.'] },
    trait: { id: 'hard_resin', name: ['Resina dura', 'Hard Resin'],
      text: ['Una vez por ronda, si lo hieren a distancia, el siguiente daño que reciba esa ronda baja en 1.', 'Once per round, if it is wounded from range, the next damage it takes that round is reduced by 1.'] },
    lore: ['Los mineros lo criaban para abrir vetas. Nadie le enseñó dónde acababa la piedra y empezaban ellos.', 'The miners bred it to open seams. Nobody taught it where the stone ended and they began.'],
  },
  crag_stalker: {
    ref: 'MON-007', name: ['Acechadora de Riscos', 'Crag Stalker'], title: ['Rapaz de las peñas', 'Raptor of the crags'], role: ['Salta, araña y se retira', 'Leaps, rakes and falls back'],
    job: 'skirmisher', biomes: ['mountain', 'forest', 'tower'], color: '#7b6a55',
    hp: [6, 9, 8, 11], cost: [2, 3, 3, 4], move: 5, dice: ['amber'], defense: ['ash'], group: { 2: [2, 1], 3: [4, 1], 4: [4, 1] },
    hit: { id: 'raking_talons', name: ['Garras de risco', 'Raking Talons'], style: 'melee', range: 1 },
    ember: { rule: { damage: 1, if: 'leapt' }, text: ['+1 de daño si ha saltado este turno', '+1 damage if it leapt this turn'] },
    act: { id: 'crag_leap', rule: { kind: 'dash', way: 'leap', range: 2 }, name: ['Salto de risco', 'Crag Leap'],
      text: ['En vez de caminar salta hasta 2 casillas a la vista, por encima de lo que haya, y ataca al caer.', 'Instead of walking it leaps up to 2 squares within sight, over whatever lies between, and attacks on landing.'] },
    trait: { id: 'retreating_claws', name: ['Garras de retirada', 'Retreating Claws'],
      text: ['Después de atacar puede retroceder 1 casilla si no ha saltado ese turno.', 'After attacking it may fall back 1 square if it did not leap that turn.'] },
    lore: ['Anida donde se despeñan las mulas. Ha aprendido que con un empujón no hace falta esperar.', 'It nests where the mules fall. It has learned that with a push there is no need to wait.'],
  },
  sump_larva: {
    ref: 'MON-008', name: ['Larva del Sumidero', 'Sump Larva'], title: ['Cría de lo que tapona el desagüe', 'Young of whatever clogs the drain'], role: ['Grande, enfanga el paso', 'Large, fouls the way'],
    job: 'controller', biomes: ['canal', 'marsh', 'mine'], color: '#8d8a63', size: [1, 2], swims: true,
    hp: [8, 11, 11, 14], cost: [3, 4, 4, 5], move: 3, dice: ['amber'], defense: ['steel'], group: { 2: [1, 1], 3: [2, 1], 4: [3, 1] },
    hit: { id: 'mire_maul', name: ['Embate de limo', 'Mire Maul'], style: 'melee', range: 1 },
    ember: { rule: { damage: 1, if: 'inMud' }, text: ['+1 de daño si el objetivo está en terreno difícil', '+1 damage if the target is on difficult ground'] },
    act: { id: 'live_mud', rule: { kind: 'zone', mark: 'mud', cells: 1, range: 1, once: true }, name: ['Fango vivo', 'Live Mud'],
      text: ['Ensucia una casilla a su lado durante una ronda: la primera figura que entre gasta 1 de movimiento más.', 'Fouls a square beside it for a round: the first figure to enter spends 1 more movement.'] },
    trait: { id: 'shed_skin', name: ['Muda protectora', 'Protective Moult'],
      text: ['La primera vez que baja a la mitad de su vida suelta un cascarón que no estorba y se queda con Escudado 1.', 'The first time it drops to half its health it sheds a husk that blocks nothing and gains Shielded 1.'] },
    lore: ['El pocero dijo que era solo un atasco. Bajó con una pértiga, y subió la pértiga.', 'The well-digger said it was only a blockage. He went down with a pole, and the pole came back up.'],
  },
  tithe_robber: {
    ref: 'MON-009', name: ['Salteador del Diezmo', 'Tithe Robber'], title: ['Cobrador de caminos', 'Collector of the roads'], role: ['A distancia, se cubre y releva', 'Ranged, takes cover and trades places'],
    job: 'skirmisher', biomes: ['road', 'city', 'ruins'], color: '#6b4a35',
    hp: [6, 9, 8, 11], cost: [2, 3, 3, 4], move: 4, dice: ['amber'], defense: ['ash'], group: { 2: [2, 1], 3: [4, 1], 4: [4, 1] },
    hit: { id: 'hand_crossbow', name: ['Virote del diezmo', 'Tithe Bolt'], style: 'ranged', range: 5 },
    ember: { rule: { range: 1 }, text: ['+1 de alcance', '+1 range'] },
    act: { id: 'parapet_shot', rule: { kind: 'trait' }, name: ['Tiro desde parapeto', 'Parapet Shot'],
      text: ['Si empieza su turno junto a un muro o un obstáculo, gana 1 de movimiento antes de disparar.', 'If he starts his turn beside a wall or an obstacle he gains 1 movement before shooting.'] },
    trait: { id: 'relay_hand', name: ['Mano de relevo', 'Relay Hand'],
      text: ['Una vez por ronda, si un héroe lo tiene al lado, cambia de sitio con un aliado contiguo del mismo tamaño que pelee cuerpo a cuerpo.', 'Once per round, if a hero stands beside him, he trades places with an adjacent ally of his size who fights in melee.'] },
    lore: ['Lleva la máscara del recaudador al que colgó. Pide lo mismo que pedía él, y con los mismos modales.', 'He wears the mask of the tax-collector he hanged. He asks for the same as that man did, and as politely.'],
  },
  vault_echo: {
    ref: 'MON-010', name: ['Eco de la Bóveda', 'Vault Echo'], title: ['Última nota de un coro', 'Last note of a choir'], role: ['A distancia, frena a los héroes', 'Ranged, slows the heroes'],
    job: 'controller', biomes: ['crypt', 'temple', 'ruins'], color: '#8b93a0',
    hp: [7, 10, 10, 13], cost: [3, 4, 4, 5], move: 3, dice: ['amber'], defense: ['steel'], group: { 2: [1, 1], 3: [2, 1], 4: [3, 1] },
    hit: { id: 'toll_shard', name: ['Esquirla sonora', 'Ringing Shard'], style: 'magic', range: 5 },
    ember: { rule: { range: 1 }, text: ['+1 de alcance', '+1 range'] },
    act: { id: 'deaf_toll', rule: { kind: 'zone', mark: 'toll', cells: 2, range: 3 }, name: ['Campanada sorda', 'Deaf Toll'],
      text: ['Marca 2 casillas contiguas a la vista. Al empezar su próximo turno, los héroes que sigan en ellas pierden 1 de movimiento.', 'Marks 2 adjoining squares in sight. When its next turn starts, heroes still on them lose 1 movement.'] },
    trait: { id: 'wavering_form', name: ['Forma fluctuante', 'Wavering Form'],
      text: ['Una vez por ronda, si un ataque lo falla, se desliza 1 casilla libre.', 'Once per round, if an attack misses it, it drifts 1 free square.'] },
    lore: ['Cuarenta monjes cantaron mientras tapiaban la puerta. Esto es lo que todavía no ha terminado de sonar.', 'Forty monks sang while the door was being walled up. This is the part that has not finished sounding.'],
  },
  ossuary_archer: {
    ref: 'MON-011', name: ['Tirador de Osario', 'Ossuary Archer'], title: ['Costillas y tendón', 'Ribs and sinew'], role: ['A distancia, prepara el tiro', 'Ranged, readies its shot'],
    job: 'shooter', biomes: ['crypt', 'graveyard', 'tower'], color: '#b7ab8c',
    hp: [5, 7, 7, 9], cost: [2, 3, 3, 4], move: 3, dice: ['amber'], defense: ['ash'], group: { 2: [2, 1], 3: [4, 1], 4: [4, 1] },
    hit: { id: 'collarbone_bow', name: ['Arco de clavícula', 'Collarbone Bow'], style: 'ranged', range: 6 },
    ember: { rule: { damage: 1, if: 'overshot' }, text: ['cambia 1 de alcance sobrante por +1 de daño', 'trades 1 spare range for +1 damage'] },
    act: { id: 'funeral_string', rule: { kind: 'self', gift: 'aim' }, name: ['Cuerda funeraria', 'Funeral String'],
      text: ['Prepara el tiro: su próximo ataque gana 1 de alcance.', 'Readies its shot: its next attack gains 1 range.'] },
    trait: { id: 'loose_remains', name: ['Restos sueltos', 'Loose Remains'],
      text: ['Al morir deja sus huesos en la casilla durante una ronda. No estorban a nadie.', 'When it dies it leaves its bones on the square for a round. They block nobody.'] },
    lore: ['El arco es de su propia clavícula. La cuerda, de alguien a quien quería.', 'The bow is made from its own collarbone. The string, from someone it loved.'],
  },
  walking_vault: {
    ref: 'MON-012', name: ['Bóveda Ambulante', 'Walking Vault'], title: ['Cripta que se cansó de esperar', 'A crypt tired of waiting'], role: ['Enorme, protege a los suyos', 'Huge, shields its own'],
    job: 'tank', biomes: ['crypt', 'mine', 'fortress'], color: '#7d7a72', size: [2, 2],
    hp: [15, 21, 20, 26], cost: [5, 7, 6, 8], move: 2, dice: ['amber'], defense: ['steel'], group: { 2: [1, 0], 3: [0, 1], 4: [1, 1] },
    hit: { id: 'lintel_slam', name: ['Golpe de dintel', 'Lintel Slam'], style: 'melee', range: 1 },
    ember: { rule: { then: 'ward' }, text: ['gana Escudado 1 hasta su próximo turno', 'gains Shielded 1 until its next turn'] },
    act: { id: 'lintel_custody', rule: { kind: 'trait' }, name: ['Custodia de dintel', 'Lintel Custody'],
      text: ['Una vez por ronda, cuando hieren a un aliado contiguo, la bóveda recibe 1 de ese daño en su lugar.', 'Once per round, when an adjacent ally is wounded, the vault takes 1 of that damage instead.'] },
    trait: { id: 'laden_step', name: ['Paso de carga', 'Laden Step'],
      text: ['Si avanza justo 1 casilla, deja detrás un polvo que dura una ronda y no estorba.', 'If it advances exactly 1 square it leaves behind dust that lasts a round and blocks nobody.'] },
    lore: ['Una familia entera, su capilla y la deuda con el cantero. La deuda es lo que la mueve.', 'A whole family, their chapel, and what they still owed the mason. The debt is what moves it.'],
  },
  last_taper: {
    ref: 'MON-013', name: ['Vigía del Último Cirio', 'Warden of the Last Taper'], title: ['El que vela cuando no queda nadie', 'Who keeps vigil when no one is left'], role: ['A distancia, protege a los suyos', 'Ranged, shields its own'],
    job: 'support', biomes: ['sanctuary', 'crypt', 'graveyard'], color: '#c9b27a',
    hp: [7, 10, 10, 13], cost: [3, 4, 4, 5], move: 3, dice: ['amber'], defense: ['ash'], group: { 2: [1, 1], 3: [2, 1], 4: [3, 1] },
    hit: { id: 'wax_spark', name: ['Chispa de cera', 'Wax Spark'], style: 'magic', range: 5 },
    ember: { rule: { then: 'back' }, text: ['se aparta 1 casilla del objetivo', 'moves 1 square away from the target'] },
    act: { id: 'vigil_taper', rule: { kind: 'aid', gift: 'ward', range: 3 }, name: ['Cirio de vigilia', 'Vigil Taper'],
      text: ['Un aliado visible a 3 gana Escudado 1. No se acumula.', 'A visible ally within 3 gains Shielded 1. It does not add up.'] },
    trait: { id: 'quench', name: ['Apagar llamas', 'Quench'],
      text: ['La primera vez que baja a la mitad de su vida apaga lo que arde: los suyos a 2 casillas dejan de estar Ardiendo.', 'The first time he drops to half his health he puts out the flames: his allies within 2 squares stop Burning.'] },
    lore: ['Juró no dejar que se apagara el cirio del santuario. El santuario ya no está. El cirio sí.', 'He swore not to let the sanctuary candle go out. The sanctuary is gone. The candle is not.'],
  },
  cauldron_mastiff: {
    ref: 'MON-014', name: ['Mastín de la Caldera', 'Cauldron Mastiff'], title: ['Perro de fundición', 'Foundry dog'], role: ['Grande y rápido, muerde caliente', 'Large and fast, bites hot'],
    job: 'bruiser', biomes: ['volcano', 'forge', 'fortress'], color: '#5a3022', size: [1, 2],
    hp: [9, 13, 12, 16], cost: [3, 4, 4, 5], move: 5, dice: ['crimson'], defense: ['ash'], group: { 2: [1, 1], 3: [2, 1], 4: [3, 1] },
    hit: { id: 'boiler_bite', name: ['Dentellada de caldera', 'Boiler Bite'], style: 'melee', range: 1 },
    ember: { rule: { then: 'heat' }, text: ['deja una casilla de calor a su lado: quien siga en ella en su próximo turno sufre 1 de daño', 'leaves a square of heat beside it: whoever is still there on its next turn suffers 1 damage'] },
    act: { id: 'snort', rule: { kind: 'snort' }, name: ['Resuello', 'Snort'],
      text: ['Enfría su propia marca de calor y se mueve 1 casilla libre. No ataca.', 'Cools its own mark of heat and moves 1 free square. It does not attack.'] },
    trait: { id: 'coal_paw', name: ['Zarpada de carbón', 'Coal Paw'],
      text: ['Si este turno ha pisado terreno caliente o ha pasado junto a él, quien reciba su primer golpe sufre 1 de daño más al final de la ronda.', 'If it stepped on or beside hot ground this turn, whoever takes its first blow suffers 1 more damage at the end of the round.'] },
    lore: ['Lo hicieron de una caldera reventada para que guardara a las demás. Come carbón, y no solo carbón.', 'They made it from a burst boiler to guard the others. It eats coal, and not only coal.'],
  },
  slab_borer: {
    ref: 'MON-015', name: ['Perforalajas', 'Slab Borer'], title: ['Topo de granito', 'Granite mole'], role: ['Grande, rompe barreras', 'Large, breaks barriers'],
    job: 'bruiser', biomes: ['mine', 'mountain', 'cave'], color: '#77706a', size: [1, 2],
    hp: [10, 14, 13, 17], cost: [4, 6, 5, 7], move: 3, dice: ['crimson'], defense: ['steel'], group: { 2: [1, 0], 3: [1, 1], 4: [2, 1] },
    hit: { id: 'boring_tusks', name: ['Colmillos de barrena', 'Boring Tusks'], style: 'melee', range: 1 },
    ember: { rule: { damage: 1, if: 'byWall' }, text: ['+1 de daño si el objetivo está junto a un muro', '+1 damage if the target is beside a wall'] },
    act: { id: 'stone_plough', rule: { kind: 'breach' }, name: ['Arado de piedra', 'Stone Plough'],
      text: ['Avanza 1 casilla y destroza un barril o un derrumbe que tenga al lado.', 'Advances 1 square and wrecks a barrel or a cave-in beside it.'] },
    trait: { id: 'granite_ribs', name: ['Costillas de granito', 'Granite Ribs'],
      text: ['La primera vez por ronda que un ataque no le hace daño, se sacude un estado negativo.', 'The first time each round an attack does it no harm, it shakes off one negative state.'] },
    lore: ['Las galerías que no salen en los planos son suyas. Las que salen, también: solo que él llegó antes.', 'The galleries missing from the plans are its own. So are the others: it simply got there first.'],
  },
  snow_maw: {
    ref: 'MON-016', name: ['Fauces de la Nieve', 'Snow Maw'], title: ['Lo que hay bajo la ventisca', 'What lies under the blizzard'], role: ['Enorme, embosca y frena', 'Huge, ambushes and slows'],
    job: 'controller', biomes: ['snow', 'mountain', 'cave'], color: '#c4ccd2', size: [2, 2],
    hp: [13, 18, 17, 22], cost: [5, 7, 6, 8], move: 3, dice: ['amber'], defense: ['steel'], group: { 2: [1, 0], 3: [0, 1], 4: [1, 1] },
    hit: { id: 'drift_bite', name: ['Mordisco de ventisca', 'Drift Bite'], style: 'melee', range: 1 },
    ember: { rule: { then: 'hobble' }, text: ['el objetivo pierde 1 de movimiento en su próximo turno', 'the target loses 1 movement on its next turn'] },
    act: { id: 'local_blizzard', rule: { kind: 'zone', mark: 'chill', cells: 2, range: 1 }, name: ['Ventisca local', 'Local Blizzard'],
      text: ['Marca 2 casillas junto a su cuerpo. En su próximo turno se vuelven terreno difícil durante una ronda.', 'Marks 2 squares beside its body. On its next turn they become difficult ground for a round.'] },
    trait: { id: 'lonely', name: ['Aislado', 'Alone'],
      text: ['Si no tiene aliados a 2 casillas, gana 1 de movimiento en su turno.', 'With no ally within 2 squares it gains 1 movement on its turn.'] },
    lore: ['Los guías cuentan las cuerdas al volver, no a las personas. Con las personas se pierde la cuenta.', 'The guides count the ropes on the way back, not the people. With people you lose count.'],
  },
  glass_viper: {
    ref: 'MON-017', name: ['Víbora de Vitrales', 'Stained-Glass Viper'], title: ['Plomo y luz rota', 'Lead and broken light'], role: ['Grande, dispara desde su rincón', 'Large, shoots from its corner'],
    job: 'shooter', biomes: ['temple', 'ruins', 'canal'], color: '#5d6fa0', size: [1, 2],
    hp: [9, 13, 12, 16], cost: [3, 4, 4, 5], move: 3, dice: ['amber'], defense: ['ash'], group: { 2: [1, 1], 3: [2, 1], 4: [3, 1] },
    hit: { id: 'splinter_ray', name: ['Rayo de esquirlas', 'Splinter Ray'], style: 'magic', range: 5 },
    ember: { rule: { range: 1, if: 'apart' }, text: ['+1 de alcance si el objetivo no está a su lado', '+1 range if the target is not beside it'] },
    act: { id: 'refraction', rule: { kind: 'perch', range: 3 }, name: ['Refracción', 'Refraction'],
      text: ['Prepara una casilla a 3: su próximo ataque desde ella puede volver a tirar un dado de potencia.', 'Prepares a square within 3: its next attack from there may reroll one power die.'] },
    trait: { id: 'glass_blood', name: ['Sangre de vidrio', 'Blood of Glass'],
      text: ['La primera vez que baja a la mitad de su vida deja al lado un fragmento que brilla una ronda. No hace daño.', 'The first time it drops to half its health it leaves a shard beside it that glows for a round. It does no harm.'] },
    lore: ['La vidriera contaba la vida de un santo. Cuando cayó, los trozos se quedaron con la parte de la serpiente.', 'The window told the life of a saint. When it fell, the shards kept the part with the serpent.'],
  },
  rot_fly: {
    ref: 'MON-018', name: ['Tábano de la Putrefacción', 'Rot Fly'], title: ['Nacido del muladar', 'Born of the midden'], role: ['Volador, remata lo marcado', 'Flier, finishes what is marked'],
    job: 'shooter', biomes: ['marsh', 'graveyard', 'forest'], color: '#5c6338', flying: true,
    hp: [4, 6, 6, 8], cost: [2, 3, 3, 4], move: 5, dice: ['amber'], defense: ['ash'], group: { 2: [2, 1], 3: [4, 1], 4: [4, 1] },
    hit: { id: 'bile_needle', name: ['Aguja de bilis', 'Bile Needle'], style: 'ranged', range: 4 },
    ember: { rule: { damage: 1, if: 'marked' }, text: ['+1 de daño contra un objetivo marcado por otro aliado', '+1 damage against a target marked by another ally'] },
    act: { id: 'cloud_of_wings', rule: { kind: 'zone', mark: 'cover', cells: 1, range: 2, own: true }, name: ['Nube de alas', 'Cloud of Wings'],
      text: ['Marca una casilla a 2: el primer ataque contra un aliado que esté en ella hace 1 de daño menos.', 'Marks a square within 2: the first attack against an ally standing there deals 1 less damage.'] },
    trait: { id: 'hollow_eyes', name: ['Ojos huecos', 'Hollow Eyes'],
      text: ['Vuela: cruza fosos, agua y desniveles, y se posa siempre en una casilla libre.', 'It flies: it crosses pits, water and ledges, and always lands on a free square.'] },
    lore: ['Donde va, alguien ha muerto. Donde se queda, alguien está a punto.', 'Where it goes, someone has died. Where it stays, someone is about to.'],
  },
  wicker_man: {
    ref: 'MON-019', name: ['Hombre del Mimbre', 'Wicker Man'], title: ['Ofrenda que se levantó', 'An offering that got up'], role: ['Empuja y repara a los suyos', 'Hurries and mends its own'],
    job: 'support', biomes: ['forest', 'village', 'ruins'], color: '#8c7446',
    hp: [7, 10, 10, 13], cost: [3, 4, 4, 5], move: 3, dice: ['amber'], defense: ['ash'], group: { 2: [1, 1], 3: [2, 1], 4: [3, 1] },
    hit: { id: 'wicker_lash', name: ['Zurriagazo de mimbre', 'Wicker Lash'], style: 'melee', range: 1 },
    ember: { rule: { then: 'step' }, text: ['se mueve 1 casilla libre después de atacar', 'moves 1 free square after attacking'] },
    act: { id: 'supple_binding', rule: { kind: 'aid', gift: 'haste', range: 1 }, name: ['Atadura flexible', 'Supple Binding'],
      text: ['Un aliado contiguo gana 1 de movimiento en su próximo turno.', 'An adjacent ally gains 1 movement on its next turn.'] },
    trait: { id: 'healing_resin', name: ['Resina curativa', 'Healing Resin'],
      text: ['La primera vez que baja a la mitad de su vida, un aliado contiguo recupera 1 de vida.', 'The first time it drops to half its health, an adjacent ally recovers 1 health.'] },
    lore: ['Cada aldea lo trenzaba y lo quemaba al final del verano. El año del hambre lo trenzaron y no tuvieron con qué encenderlo.', 'Every village wove one and burned it at summer’s end. The hungry year they wove it, and had nothing left to light it with.'],
  },
  sluice_newt: {
    ref: 'MON-020', name: ['Tritón de Esclusa', 'Sluice Newt'], title: ['Guardián de la compuerta', 'Keeper of the floodgate'], role: ['Nada, ancla y arrastra al agua', 'Swims, anchors and drags to water'],
    job: 'controller', biomes: ['canal', 'coast', 'marsh'], color: '#5a7a6c', swims: true,
    hp: [8, 11, 11, 14], cost: [3, 4, 4, 5], move: 4, dice: ['amber'], defense: ['steel'], group: { 2: [1, 1], 3: [2, 1], 4: [3, 1] },
    hit: { id: 'barbed_trident', name: ['Tridente de esclusa', 'Sluice Trident'], style: 'melee', range: 1 },
    ember: { rule: { then: 'toWater' }, text: ['si hiere, desplaza al objetivo 1 casilla hacia el agua', 'if it wounds, it shifts the target 1 square towards water'] },
    act: { id: 'sluice_lever', rule: { kind: 'sluice' }, name: ['Palanca de esclusa', 'Sluice Lever'],
      text: ['Si está junto a la palanca de una esclusa, la acciona. Solo en los mapas que tienen una.', 'If it is beside the lever of a sluice, it works it. Only on maps that have one.'] },
    trait: { id: 'anchor_trident', name: ['Tridente de anclaje', 'Anchoring Trident'],
      text: ['Una vez por ronda marca una casilla contigua: el primer héroe que entre termina ahí su movimiento.', 'Once per round it marks an adjacent square: the first hero to enter ends its movement there.'] },
    lore: ['Abría y cerraba la esclusa por un puñado de peces. Cuando dejaron de traérselos, se quedó con la esclusa.', 'It worked the sluice for a handful of fish. When they stopped bringing them, it kept the sluice.'],
  },
  quarry_warden: {
    ref: 'MON-021', name: ['Custodio de la Cantera', 'Quarry Warden'], title: ['Bloque que aprendió a mandar', 'A block that learned to give orders'], role: ['Enorme, no lo mueve nadie', 'Huge, nobody moves it'],
    job: 'tank', biomes: ['mine', 'mountain', 'fortress'], color: '#85796a', size: [2, 2],
    hp: [16, 22, 21, 27], cost: [5, 7, 6, 8], move: 2, dice: ['crimson'], defense: ['steel'], group: { 2: [1, 0], 3: [0, 1], 4: [1, 1] },
    hit: { id: 'quarry_fist', name: ['Puño de sillar', 'Ashlar Fist'], style: 'melee', range: 1 },
    ember: { rule: { damage: 1, if: 'byWall' }, text: ['+1 de daño si el objetivo está junto a un muro', '+1 damage if the target is beside a wall'] },
    act: { id: 'iron_peg', rule: { kind: 'self', gift: 'pegged' }, name: ['Clavija', 'Iron Peg'],
      text: ['Se fija al suelo hasta su próximo turno: nada lo desplaza y gana Escudado 1.', 'Pegs itself to the ground until its next turn: nothing moves it and it gains Shielded 1.'] },
    trait: { id: 'plate_rumble', name: ['Retumbo de placas', 'Rumble of Plates'],
      text: ['Si un ataque desde más de 3 casillas no le hace daño, gana 1 de movimiento en su próximo turno.', 'If an attack from more than 3 squares away does it no harm, it gains 1 movement on its next turn.'] },
    lore: ['Tallaron un capataz en la pared para que los presos creyeran que los vigilaban. Funcionó demasiado bien.', 'They carved an overseer in the rock face so the convicts would feel watched. It worked too well.'],
  },
  marsh_weaver: {
    ref: 'MON-022', name: ['Tejedora de la Marisma', 'Marsh Weaver'], title: ['Araña de junco', 'Reed spider'], role: ['Grande, tiende hilos en el paso', 'Large, strings threads across the way'],
    job: 'controller', biomes: ['marsh', 'cave', 'forest'], color: '#6f7a4e', size: [1, 2], swims: true,
    hp: [9, 13, 12, 16], cost: [3, 4, 4, 5], move: 3, dice: ['amber'], defense: ['ash'], group: { 2: [1, 1], 3: [2, 1], 4: [3, 1] },
    hit: { id: 'reed_spit', name: ['Hebra de cieno', 'Silt Thread'], style: 'magic', range: 4 },
    ember: { rule: { range: 1, if: 'inMud' }, text: ['+1 de alcance contra un objetivo en terreno difícil', '+1 range against a target on difficult ground'] },
    act: { id: 'taut_threads', rule: { kind: 'zone', mark: 'mud', cells: 2, range: 3 }, name: ['Hilos de tensión', 'Taut Threads'],
      text: ['Marca 2 casillas libres contiguas a 3: entrar en cada una cuesta 1 de movimiento más hasta su próximo turno.', 'Marks 2 free adjoining squares within 3: entering each costs 1 more movement until her next turn.'] },
    trait: { id: 'shake_web', name: ['Sacudir la tela', 'Shake the Web'],
      text: ['Al recoger sus hilos, al empezar su turno, gana 1 de movimiento.', 'On gathering her threads, when her turn starts, she gains 1 movement.'] },
    lore: ['Hila con el agua mala. Lo que cae en su tela no se ahoga: se queda esperando.', 'She spins with bad water. What falls into her web does not drown: it waits.'],
  },
  mirror_wanderer: {
    ref: 'MON-023', name: ['Errante del Espejo Roto', 'Wanderer of the Broken Mirror'], title: ['Alguien de otro reflejo', 'Someone from another reflection'], role: ['Deja un reflejo y vuelve a él', 'Leaves a reflection and returns to it'],
    job: 'skirmisher', biomes: ['city', 'temple', 'ruins'], color: '#9aa7b0',
    hp: [7, 10, 10, 13], cost: [3, 4, 4, 5], move: 4, dice: ['amber'], defense: ['steel'], group: { 2: [1, 1], 3: [2, 1], 4: [3, 1] },
    hit: { id: 'mirror_edge', name: ['Filo de azogue', 'Quicksilver Edge'], style: 'melee', range: 1 },
    ember: { rule: { then: 'ward' }, text: ['gana Escudado 1 hasta su próximo turno', 'gains Shielded 1 until its next turn'] },
    act: { id: 'brief_return', rule: { kind: 'recall', range: 3 }, name: ['Retorno breve', 'Brief Return'],
      text: ['Vuelve a su reflejo si sigue libre, a la vista y a 3 casillas como mucho. El reflejo se gasta.', 'Returns to its reflection if that square is free, in sight and within 3. The reflection is spent.'] },
    trait: { id: 'lingering_reflection', name: ['Reflejo residual', 'Lingering Reflection'],
      text: ['Una vez por ronda, al moverse deja un reflejo en la casilla de la que sale. No estorba, y un héroe que la pise lo deshace.', 'Once per round, on moving, it leaves a reflection on the square it left. It blocks nobody, and a hero who steps on it breaks it.'] },
    lore: ['Se miró en el espejo del palacio la noche del incendio. Salió uno de los dos.', 'They looked into the palace mirror on the night of the fire. One of the two came out.'],
  },
  mire_fang: {
    ref: 'MON-024', name: ['Colmillo de Cenagal', 'Mire Fang'], title: ['Lagarto de los pontones', 'Lizard of the pontoons'], role: ['Enorme, amenaza y remata', 'Huge, threatens and finishes'],
    job: 'bruiser', biomes: ['marsh', 'canal', 'coast'], color: '#59603f', size: [2, 2], swims: true,
    hp: [14, 19, 19, 24], cost: [5, 7, 6, 8], move: 3, dice: ['crimson'], defense: ['steel'], group: { 2: [1, 0], 3: [0, 1], 4: [1, 1] },
    hit: { id: 'stone_jaw', name: ['Mandíbula de piedra', 'Stone Jaw'], style: 'melee', range: 1 },
    ember: { rule: { then: 'toLow' }, text: ['si hiere, desplaza al objetivo 1 casilla hacia terreno bajo o agua', 'if it wounds, it shifts the target 1 square towards low ground or water'] },
    act: { id: 'jaw_threat', rule: { kind: 'threat' }, name: ['Amenaza de fauces', 'Threat of Jaws'],
      text: ['Fija la vista en un héroe contiguo: si sigue a su lado en el próximo turno, su primer ataque le hace +1 de daño.', 'Fixes on an adjacent hero: if they are still beside it next turn, its first attack deals them +1 damage.'] },
    trait: { id: 'mud_impulse', name: ['Impulso de barro', 'Mud Impulse'],
      text: ['Si empieza su turno en el agua gana 1 de movimiento.', 'If it starts its turn in water it gains 1 movement.'] },
    lore: ['Los barqueros le echaban el primer cordero de cada viaje. Ahora hay pocos viajes.', 'The ferrymen threw it the first lamb of every crossing. There are few crossings now.'],
  },
  bell_stag: {
    ref: 'MON-025', name: ['Ciervo de las Campanas', 'Bell Stag'], title: ['El que llama a vísperas', 'Who rings for vespers'], role: ['Grande, apresura a los suyos', 'Large, hurries its own'],
    job: 'support', biomes: ['forest', 'snow', 'ruins'], color: '#8a7a62', size: [1, 2],
    hp: [9, 13, 12, 16], cost: [3, 4, 4, 5], move: 5, dice: ['amber'], defense: ['ash'], group: { 2: [1, 1], 3: [2, 1], 4: [3, 1] },
    hit: { id: 'antler_sweep', name: ['Barrido de astas', 'Antler Sweep'], style: 'melee', range: 1 },
    ember: { rule: { then: 'step' }, text: ['se recoloca 1 casilla libre al terminar', 'repositions 1 free square when done'] },
    act: { id: 'pealing', rule: { kind: 'aid', gift: 'haste', range: 3, count: 2 }, name: ['Campaneo', 'Pealing'],
      text: ['Hasta 2 aliados visibles a 3 ganan 1 de movimiento en su próximo turno.', 'Up to 2 visible allies within 3 gain 1 movement on their next turn.'] },
    trait: { id: 'forest_voice', name: ['Voz del bosque', 'Voice of the Wood'],
      text: ['La primera vez que baja a la mitad de su vida, los suyos a 2 casillas se libran de un estado negativo.', 'The first time it drops to half its health, its allies within 2 squares are freed from one negative state.'] },
    lore: ['Le colgaron las campanas de las aldeas que iba dejando atrás la nieve. Cuando suenan todas, no es el viento.', 'They hung on it the bells of the villages the snow left behind. When they all ring, it is not the wind.'],
  },
  root_flayer: {
    ref: 'MON-026', name: ['Desollador de Raíces', 'Root Flayer'], title: ['Tronco con hambre', 'A hungry trunk'], role: ['Enorme, golpea lejos si se planta', 'Huge, strikes far when it digs in'],
    job: 'bruiser', biomes: ['forest', 'marsh', 'ruins'], color: '#5b4a34', size: [2, 2],
    hp: [13, 18, 17, 22], cost: [5, 7, 6, 8], move: 3, dice: ['crimson'], defense: ['steel'], group: { 2: [1, 0], 3: [0, 1], 4: [1, 1] },
    hit: { id: 'flaying_root', name: ['Raíz desolladora', 'Flaying Root'], style: 'melee', range: 1 },
    ember: { rule: { then: 'hobble' }, text: ['el objetivo pierde 1 de movimiento en su próximo turno', 'the target loses 1 movement on its next turn'] },
    act: { id: 'taut_stock', rule: { kind: 'trait' }, name: ['Cepa tensa', 'Taut Stock'],
      text: ['Si no se mueve en su turno, su siguiente ataque cuerpo a cuerpo llega a 2 casillas.', 'If it does not move on its turn, its next melee attack reaches 2 squares.'] },
    trait: { id: 'broken_root', name: ['Raíz rota', 'Broken Root'],
      text: ['La primera vez que baja a la mitad de su vida, una casilla contigua se vuelve terreno difícil hasta el final de la ronda siguiente.', 'The first time it drops to half its health, an adjacent square becomes difficult ground until the end of the next round.'] },
    lore: ['El leñador contó los anillos antes de talarlo. Se equivocó en uno, y por ese salió el brazo.', 'The woodcutter counted the rings before felling it. He was off by one, and that is where the arm came out.'],
  },
  obsidian_pilgrim: {
    ref: 'MON-027', name: ['Peregrino de Obsidiana', 'Obsidian Pilgrim'], title: ['Penitente del volcán', 'Penitent of the volcano'], role: ['A distancia, siembra astillas', 'Ranged, sows splinters'],
    job: 'shooter', biomes: ['volcano', 'temple', 'city'], color: '#2f2b33',
    hp: [7, 10, 10, 13], cost: [3, 4, 4, 5], move: 3, dice: ['amber'], defense: ['steel'], group: { 2: [1, 1], 3: [2, 1], 4: [3, 1] },
    hit: { id: 'obsidian_flake', name: ['Lasca de obsidiana', 'Obsidian Flake'], style: 'magic', range: 5 },
    ember: { rule: { damage: 1, if: 'noShard' }, text: ['+1 de daño si no ha usado una astilla', '+1 damage if no splinter was used'] },
    act: { id: 'votive_shards', rule: { kind: 'zone', mark: 'shard', cells: 1, range: 3 }, name: ['Astillas votivas', 'Votive Shards'],
      text: ['Clava una astilla a 3: su próximo disparo a alguien junto a ella gana 1 de alcance y la gasta.', 'Plants a splinter within 3: its next shot at someone beside it gains 1 range and spends it.'] },
    trait: { id: 'contained_heat', name: ['Calor contenido', 'Contained Heat'],
      text: ['La primera vez que baja a la mitad de su vida deja de estar Ardiendo y suelta el calor en una casilla contigua, sin dañar a nadie.', 'The first time he drops to half his health he stops Burning and lets the heat out on an adjacent square, harming nobody.'] },
    lore: ['Prometió llegar al cráter de rodillas. Llegó, y el cráter se quedó con las rodillas.', 'He vowed to reach the crater on his knees. He did, and the crater kept the knees.'],
  },
  cliff_ram: {
    ref: 'MON-028', name: ['Carnero del Precipicio', 'Cliff Ram'], title: ['Testuz de los puertos altos', 'Brow of the high passes'], role: ['Grande, anuncia y embiste', 'Large, warns, then charges'],
    job: 'tank', biomes: ['mountain', 'forest', 'snow'], color: '#9b8f7c', size: [1, 2],
    hp: [12, 17, 16, 21], cost: [4, 6, 5, 7], move: 4, dice: ['crimson'], defense: ['steel'], group: { 2: [1, 0], 3: [1, 1], 4: [2, 1] },
    hit: { id: 'ram_horns', name: ['Testarazo', 'Headbutt'], style: 'melee', range: 1 },
    ember: { rule: { then: 'shift' }, text: ['si hiere, desplaza al objetivo 1 casilla de lado', 'if it wounds, it shifts the target 1 square sideways'] },
    act: { id: 'announced_charge', rule: { kind: 'zone', mark: 'charge', cells: 2, range: 1, line: true }, name: ['Embestida anunciada', 'Announced Charge'],
      text: ['Marca 2 casillas en línea recta. En su próximo turno avanza por ellas si siguen libres y ataca a quien quede a su lado.', 'Marks 2 squares in a straight line. On its next turn it advances along them if they are still free and attacks whoever is beside it.'] },
    trait: { id: 'anchor_hooves', name: ['Pezuñas de anclaje', 'Anchoring Hooves'],
      text: ['Una vez por ronda ignora un desplazamiento forzado.', 'Once per round it ignores a forced displacement.'] },
    lore: ['Patea tres veces antes de embestir. Los pastores dicen que es cortesía.', 'It stamps three times before charging. The shepherds call it manners.'],
  },
  thorn_beggar: {
    ref: 'MON-029', name: ['Mendigo de las Espinas', 'Thorn Beggar'], title: ['Zarza con manos', 'A bramble with hands'], role: ['A distancia, siembra púas', 'Ranged, sows thorns'],
    job: 'controller', biomes: ['road', 'city', 'forest'], color: '#6a5a3a',
    hp: [6, 9, 8, 11], cost: [2, 3, 3, 4], move: 3, dice: ['amber'], defense: ['ash'], group: { 2: [2, 1], 3: [4, 1], 4: [4, 1] },
    hit: { id: 'barb_throw', name: ['Puñado de púas', 'Fistful of Barbs'], style: 'ranged', range: 4 },
    ember: { rule: { range: 1, if: 'lone' }, text: ['+1 de alcance si el objetivo no tiene aliados al lado', '+1 range if the target has no ally beside it'] },
    act: { id: 'thrown_thorn', rule: { kind: 'zone', mark: 'spike', cells: 1, range: 3 }, name: ['Púa lanzada', 'Thrown Thorn'],
      text: ['Marca una casilla libre a 3: el primer héroe que termine ahí su movimiento sufre 1 de daño y la púa se gasta.', 'Marks a free square within 3: the first hero to end a move there suffers 1 damage and the thorn is spent.'] },
    trait: { id: 'side_step', name: ['Paso lateral', 'Side Step'],
      text: ['Cuando un héroe gasta una de sus púas a 2 casillas o menos, se aparta 1 casilla libre.', 'When a hero spends one of his thorns within 2 squares, he slips 1 free square away.'] },
    lore: ['Pide limosna con la palma abierta. La palma es lo que pincha.', 'He begs with an open palm. The palm is the part that pricks.'],
  },
  cold_crystal_monk: {
    ref: 'MON-030', name: ['Monje del Cristal Frío', 'Monk of the Cold Crystal'], title: ['Voto de silencio y escarcha', 'A vow of silence and frost'], role: ['A distancia, guarda de las áreas', 'Ranged, guards against areas'],
    job: 'support', biomes: ['snow', 'temple', 'cave'], color: '#8fb0bf',
    hp: [8, 11, 11, 14], cost: [3, 4, 4, 5], move: 3, dice: ['amber'], defense: ['steel'], group: { 2: [1, 1], 3: [2, 1], 4: [3, 1] },
    hit: { id: 'cold_needle', name: ['Aguja de escarcha', 'Frost Needle'], style: 'magic', range: 5 },
    ember: { rule: { then: 'chalice' }, text: ['el próximo daño de área que reciba baja en 1', 'the next area damage he takes is reduced by 1'] },
    act: { id: 'cold_chalice', rule: { kind: 'aid', gift: 'chalice', range: 3 }, name: ['Cáliz frío', 'Cold Chalice'],
      text: ['Un aliado visible a 3 recibe 1 menos del próximo daño de área, hasta el final de la ronda siguiente.', 'A visible ally within 3 takes 1 less from the next area damage, until the end of the next round.'] },
    trait: { id: 'silent_prism', name: ['Prisma silencioso', 'Silent Prism'],
      text: ['Una vez por ronda, si un aliado a 3 pierde su escudo, el monje recupera 1 de vida.', 'Once per round, if an ally within 3 loses its shield, the monk recovers 1 health.'] },
    lore: ['Dejó de hablar para oír el hielo. El hielo le contó algo, y desde entonces reza por el hielo.', 'He stopped speaking to hear the ice. The ice told him something, and since then he prays for the ice.'],
  },
  mausoleum_owl: {
    ref: 'MON-031', name: ['Búho del Mausoleo', 'Mausoleum Owl'], title: ['Ojo de los que no cierran los suyos', 'Eye of those who cannot close theirs'], role: ['Volador, señala a los héroes', 'Flier, points out the heroes'],
    job: 'skirmisher', biomes: ['graveyard', 'forest', 'tower'], color: '#6b6258', flying: true,
    hp: [5, 7, 7, 9], cost: [2, 3, 3, 4], move: 5, dice: ['amber'], defense: ['ash'], group: { 2: [2, 1], 3: [4, 1], 4: [4, 1] },
    hit: { id: 'silent_talons', name: ['Garras calladas', 'Silent Talons'], style: 'melee', range: 1 },
    ember: { rule: { then: 'step' }, text: ['se mueve 1 casilla libre tras el golpe', 'moves 1 free square after the blow'] },
    act: { id: 'funerary_eye', rule: { kind: 'trait' }, name: ['Ojo funerario', 'Funerary Eye'],
      text: ['Una vez por ronda señala al héroe a la vista con menos vida: los suyos ganan 1 de alcance contra él esa ronda.', 'Once per round it points out the visible hero with least health: its allies gain 1 range against them that round.'] },
    trait: { id: 'short_glide', name: ['Planeo corto', 'Short Glide'],
      text: ['Vuela: cruza fosos, agua y desniveles, y se posa siempre en una casilla libre.', 'It flies: it crosses pits, water and ledges, and always lands on a free square.'] },
    lore: ['Anida en las cuencas de la estatua del fundador. Dicen que la estatua ve desde entonces.', 'It nests in the eye sockets of the founder’s statue. They say the statue has been able to see ever since.'],
  },
  echo_jar: {
    ref: 'MON-032', name: ['Cántaro de Ecos', 'Jar of Echoes'], title: ['Barro que guarda voces', 'Clay that keeps voices'], role: ['A distancia, anuncia ondas', 'Ranged, announces waves'],
    job: 'controller', biomes: ['crypt', 'city', 'temple'], color: '#a3704c',
    hp: [8, 11, 11, 14], cost: [3, 4, 4, 5], move: 2, dice: ['amber'], defense: ['steel'], group: { 2: [1, 1], 3: [2, 1], 4: [3, 1] },
    hit: { id: 'echo_bolt', name: ['Voz contenida', 'Kept Voice'], style: 'magic', range: 5 },
    ember: { rule: { range: 1 }, text: ['+1 de alcance', '+1 range'] },
    act: { id: 'announced_wave', rule: { kind: 'zone', mark: 'harm', cells: 2, range: 3 }, name: ['Onda anunciada', 'Announced Wave'],
      text: ['Marca 2 casillas en línea a 3. Al empezar su próximo turno, quien siga en ellas sufre 1 de daño.', 'Marks 2 squares in line within 3. When its next turn starts, whoever is still there suffers 1 damage.'] },
    trait: { id: 'resonant_clay', name: ['Cerámica resonante', 'Resonant Clay'],
      text: ['Una vez por ronda, si un aliado lo ayuda, se libra de un estado negativo.', 'Once per round, if an ally aids it, it is freed from one negative state.'] },
    lore: ['Metían en él las últimas palabras para que no se perdieran. Nadie pensó en cuántas cabían.', 'They kept last words in it so they would not be lost. Nobody thought about how many it would hold.'],
  },
  tar_runner: {
    ref: 'MON-033', name: ['Corredor del Alquitrán', 'Tar Runner'], title: ['Galgo de la brea', 'Greyhound of the pitch'], role: ['Grande, deja brea donde pisa', 'Large, leaves tar where it treads'],
    job: 'skirmisher', biomes: ['forge', 'canal', 'city'], color: '#2e2a26', size: [1, 2],
    hp: [10, 14, 13, 17], cost: [4, 6, 5, 7], move: 4, dice: ['amber'], defense: ['steel'], group: { 2: [1, 0], 3: [1, 1], 4: [2, 1] },
    hit: { id: 'tar_snap', name: ['Dentellada de brea', 'Tar Snap'], style: 'melee', range: 1 },
    ember: { rule: { damage: 1, if: 'inMud' }, text: ['+1 de daño si el objetivo está en terreno difícil', '+1 damage if the target is on difficult ground'] },
    act: { id: 'pitch_puddle', rule: { kind: 'trait' }, name: ['Charco de brea', 'Pool of Pitch'],
      text: ['Una vez por ronda, al echar a andar deja en su casilla de salida terreno difícil durante una ronda.', 'Once per round, on setting off it leaves difficult ground on the square it started from for a round.'] },
    trait: { id: 'dry_crust', name: ['Costra seca', 'Dry Crust'],
      text: ['Si termina su turno en seco y sin haber atacado, gana Escudado 1 hasta el siguiente.', 'If it ends its turn on dry ground without attacking, it gains Shielded 1 until the next.'] },
    lore: ['Se escapó del foso de calafatear con el foso encima. Corre para que no se le seque.', 'It escaped the caulking pit with the pit still on it. It runs so that it never sets.'],
  },
  charcoal_bear: {
    ref: 'MON-034', name: ['Oso de la Carbonera', 'Charcoal Bear'], title: ['Dueño de la pila humeante', 'Owner of the smoking stack'], role: ['Enorme, abre paso a zarpazos', 'Huge, claws its way through'],
    job: 'bruiser', biomes: ['forest', 'mine', 'volcano'], color: '#35302c', size: [2, 2],
    hp: [15, 21, 20, 26], cost: [5, 7, 6, 8], move: 3, dice: ['crimson'], defense: ['steel'], group: { 2: [1, 0], 3: [0, 1], 4: [1, 1] },
    hit: { id: 'charred_paw', name: ['Zarpa de carbón', 'Charred Paw'], style: 'melee', range: 1 },
    ember: { rule: { pierce: 1, if: 'byWall' }, text: ['Perforante 1 si el objetivo está junto a un muro', 'Pierce 1 if the target is beside a wall'] },
    act: { id: 'digging_claws', rule: { kind: 'breach' }, name: ['Zarpas de excavación', 'Digging Claws'],
      text: ['Destroza un barril o un derrumbe que tenga al lado y avanza 1 casilla.', 'Wrecks a barrel or a cave-in beside it and advances 1 square.'] },
    trait: { id: 'smoking_fur', name: ['Pelaje humeante', 'Smoking Fur'],
      text: ['La primera vez por ronda que lo alcanza un ataque de área, gana 1 de movimiento en su próximo turno.', 'The first time each round an area attack reaches it, it gains 1 movement on its next turn.'] },
    lore: ['Hibernó dentro de una carbonera. La encendieron en marzo.', 'It hibernated inside a charcoal stack. They lit it in March.'],
  },
  urn_bearer: {
    ref: 'MON-035', name: ['Portador de la Urna', 'Urn Bearer'], title: ['Quien carga con los demás', 'Who carries the others'], role: ['Cura una vez y deja refugio', 'Heals once and leaves refuge'],
    job: 'support', biomes: ['graveyard', 'crypt', 'sanctuary'], color: '#6f675c',
    hp: [8, 11, 11, 14], cost: [3, 4, 4, 5], move: 3, dice: ['amber'], defense: ['steel'], group: { 2: [1, 1], 3: [2, 1], 4: [3, 1] },
    hit: { id: 'urn_swing', name: ['Golpe de urna', 'Urn Swing'], style: 'melee', range: 1 },
    ember: { rule: { then: 'lend' }, text: ['un aliado contiguo gana 1 de movimiento en su próximo turno', 'an adjacent ally gains 1 movement on its next turn'] },
    act: { id: 'ember_urn', rule: { kind: 'aid', gift: 'mend', range: 1, charges: 1 }, name: ['Urna de rescoldo', 'Urn of Embers'],
      text: ['Una sola vez: un aliado contiguo recupera 2 de vida.', 'Once only: an adjacent ally recovers 2 health.'] },
    trait: { id: 'parting_ash', name: ['Ceniza de despedida', 'Parting Ash'],
      text: ['Al morir deja un refugio durante una ronda: el primer aliado que termine ahí su turno gana Escudado 1.', 'When he dies he leaves a refuge for a round: the first ally to end its turn there gains Shielded 1.'] },
    lore: ['Lleva las cenizas de su compañía. De vez en cuando mete la mano y reparte.', 'He carries the ashes of his company. Now and then he reaches in and shares them out.'],
  },
  crimson_firefly: {
    ref: 'MON-036', name: ['Luciérnaga Carmesí', 'Crimson Firefly'], title: ['Farol de los perdidos', 'Lantern of the lost'], role: ['Voladora, alumbra a los héroes', 'Flier, lights up the heroes'],
    job: 'support', biomes: ['forest', 'cave', 'marsh'], color: '#a52a2a', flying: true,
    hp: [4, 6, 6, 8], cost: [2, 3, 3, 4], move: 5, dice: ['amber'], defense: ['ash'], group: { 2: [2, 1], 3: [4, 1], 4: [4, 1] },
    hit: { id: 'red_flash', name: ['Destello rojo', 'Red Flash'], style: 'magic', range: 4 },
    ember: { rule: { then: 'spot' }, text: ['señala al objetivo: los suyos ganan 1 de alcance contra él esa ronda', 'marks the target: its allies gain 1 range against it that round'] },
    act: { id: 'search_light', rule: { kind: 'zone', mark: 'light', cells: 1, range: 3 }, name: ['Luz de búsqueda', 'Searching Light'],
      text: ['Ilumina una casilla a 3 hasta su próximo turno: contra quien esté en ella los suyos ganan 1 de alcance.', 'Lights a square within 3 until its next turn: its allies gain 1 range against whoever stands there.'] },
    trait: { id: 'parting_flash', name: ['Destello de retirada', 'Parting Flash'],
      text: ['Una vez por ronda, cuando un aliado contiguo se aleja, gana 1 de movimiento en su próximo turno.', 'Once per round, when an adjacent ally moves away, it gains 1 movement on its next turn.'] },
    lore: ['Quien la sigue encuentra el camino. No el suyo.', 'Whoever follows it finds a way. Not their own.'],
  },
  lead_ox: {
    ref: 'MON-037', name: ['Buey de Plomo', 'Lead Ox'], title: ['Bestia de fundición', 'Foundry beast'], role: ['Enorme, se cubre un flanco', 'Huge, plates one flank'],
    job: 'tank', biomes: ['forge', 'fortress', 'mine'], color: '#5e646b', size: [2, 2],
    hp: [17, 23, 23, 29], cost: [6, 8, 7, 9], move: 2, dice: ['crimson'], defense: ['steel'], group: { 2: [1, 0], 3: [0, 1], 4: [1, 1] },
    hit: { id: 'leaden_gore', name: ['Cornada de plomo', 'Leaden Gore'], style: 'melee', range: 1 },
    ember: { rule: { then: 'shareWard' }, text: ['un aliado contiguo gana Escudado 1 hasta su próximo turno', 'an adjacent ally gains Shielded 1 until its next turn'] },
    act: { id: 'hinged_plates', rule: { kind: 'self', gift: 'plates' }, name: ['Placas abatibles', 'Hinged Plates'],
      text: ['Protege el flanco por el que lo amenazan hasta su próximo turno: el primer ataque desde ese lado hace 1 de daño menos.', 'Plates the flank under threat until its next turn: the first attack from that side deals 1 less damage.'] },
    trait: { id: 'hydraulic_brake', name: ['Freno hidráulico', 'Hydraulic Brake'],
      text: ['Desde que baja a la mitad de su vida puede ignorar un desplazamiento forzado, una sola vez.', 'Once it drops to half its health it may ignore one forced displacement, once only.'] },
    lore: ['Arrastraba lingotes hasta que se le fueron pegando. Ya no hay quien separe el buey de la carga.', 'It hauled ingots until they began to stick. No one can tell the ox from the load any more.'],
  },
  tide_oracle: {
    ref: 'MON-038', name: ['Oráculo de las Mareas', 'Oracle of the Tides'], title: ['Quien lee lo que trae el agua', 'Who reads what the water brings'], role: ['A distancia, enturbia el agua', 'Ranged, troubles the water'],
    job: 'controller', biomes: ['canal', 'coast', 'temple'], color: '#4c7080', swims: true,
    hp: [8, 11, 11, 14], cost: [3, 4, 4, 5], move: 3, dice: ['amber'], defense: ['steel'], group: { 2: [1, 1], 3: [2, 1], 4: [3, 1] },
    hit: { id: 'oracle_lash', name: ['Látigo de marea', 'Tide Lash'], style: 'magic', range: 5 },
    ember: { rule: { damage: 1, if: 'byWater' }, text: ['+1 de daño si el objetivo está junto al agua', '+1 damage if the target is beside water'] },
    act: { id: 'tide_forecast', rule: { kind: 'zone', mark: 'chill', cells: 1, range: 3, on: 'water' }, name: ['Pronóstico de marea', 'Tide Forecast'],
      text: ['Marca una casilla de agua a 3: desde su próximo turno es terreno difícil durante una ronda.', 'Marks a square of water within 3: from her next turn it is difficult ground for a round.'] },
    trait: { id: 'ebb', name: ['Reflujo', 'Ebb'],
      text: ['Una vez por ronda, cuando un aliado contiguo sale del agua, ella se mueve 1 casilla libre en seco.', 'Once per round, when an adjacent ally leaves the water, she moves 1 free dry square.'] },
    lore: ['Predijo la riada con tres días. No la avisó: la esperó.', 'She foretold the flood three days early. She did not warn anyone. She waited for it.'],
  },
  broken_lance: {
    ref: 'MON-039', name: ['Custodio de Astas Rotas', 'Keeper of Broken Lances'], title: ['Jinete sin torneo', 'A rider without a joust'], role: ['Grande, pica desde la segunda fila', 'Large, thrusts from the second rank'],
    job: 'bruiser', biomes: ['graveyard', 'mountain', 'ruins'], color: '#78706a', size: [1, 2],
    hp: [11, 15, 15, 19], cost: [4, 6, 5, 7], move: 3, dice: ['crimson'], defense: ['steel'], group: { 2: [1, 0], 3: [1, 1], 4: [2, 1] },
    hit: { id: 'splintered_lance', name: ['Lanza astillada', 'Splintered Lance'], style: 'melee', range: 1 },
    ember: { rule: { damage: 1, if: 'still' }, text: ['+1 de daño si no se ha movido este turno', '+1 damage if it did not move this turn'] },
    act: { id: 'empty_guard', rule: { kind: 'self', gift: 'ward' }, name: ['Guardia vacía', 'Empty Guard'],
      text: ['Se pone en guardia: Escudado 1 hasta su próximo turno.', 'Goes on guard: Shielded 1 until its next turn.'] },
    trait: { id: 'broken_pike', name: ['Pica quebrada', 'Broken Pike'],
      text: ['Puede atacar a 2 casillas a la vista, pero ese ataque pierde los dados de potencia.', 'It may attack 2 squares away within sight, but that attack loses its power dice.'] },
    lore: ['Su caballo cayó primero y él no quiso bajarse. Siguen sin ponerse de acuerdo sobre quién lleva a quién.', 'His horse fell first and he would not dismount. They still cannot agree on who carries whom.'],
  },
  cistern_hydra: {
    ref: 'MON-040', name: ['Hidra de las Cisternas', 'Hydra of the Cisterns'], title: ['Lo que beben los pozos', 'What the wells drink'], role: ['Colosal, vigila varias casillas', 'Colossal, watches several squares'],
    job: 'controller', biomes: ['canal', 'cave', 'marsh'], color: '#476257', size: [2, 3], swims: true,
    hp: [19, 26, 25, 32], cost: [7, 10, 8, 11], move: 2, dice: ['amber'], defense: ['steel'], group: { 2: [1, 0], 3: [0, 1], 4: [0, 1] },
    hit: { id: 'many_bites', name: ['Mordisco de hidra', 'Hydra Bite'], style: 'melee', range: 1 },
    ember: { rule: { then: 'shift' }, text: ['si hiere, desplaza al objetivo 1 casilla de lado', 'if it wounds, it shifts the target 1 square sideways'] },
    act: { id: 'watching_heads', rule: { kind: 'zone', mark: 'blow', cells: 2, range: 1 }, name: ['Cabezas vigía', 'Watching Heads'],
      text: ['Marca hasta 2 casillas junto a su cuerpo. En su próximo turno ataca a un héroe que siga en una de ellas.', 'Marks up to 2 squares beside its body. On its next turn it attacks a hero still standing on one of them.'] },
    trait: { id: 'back_to_cistern', name: ['Regreso a la cisterna', 'Back to the Cistern'],
      text: ['Una vez, si termina su turno con medio cuerpo en el agua y sin haber atacado, recupera 2 de vida.', 'Once, if it ends its turn with half its body in water and without attacking, it recovers 2 health.'] },
    lore: ['Cada pozo de la ciudad baja a la misma cisterna. Cada pozo tiene su cabeza.', 'Every well in the city goes down to the same cistern. Every well has its head.'],
  },
  counterweight_warden: {
    ref: 'BOSS-001', name: ['La Guardiana de los Contrapesos', 'The Warden of Counterweights'], title: ['Máquina de la torre alta', 'Engine of the high tower'], role: ['Jefa enorme, anuncia franjas de golpe', 'Huge boss, announces lines of blows'],
    job: 'boss', biomes: ['tower', 'fortress', 'mine'], color: '#4d5257', size: [2, 2],
    hp: [24, 32], cost: [10, 12], move: 2, dice: ['crimson'], defense: ['steel'],
    hit: { id: 'counterweight_hammer', name: ['Martillo de contrapeso', 'Counterweight Hammer'], style: 'melee', range: 1 },
    ember: { rule: { then: 'shift' }, text: ['si hiere, desplaza al objetivo 1 casilla de lado', 'if it wounds, it shifts the target 1 square sideways'] },
    act: { id: 'announced_weight', rule: { kind: 'zone', mark: 'blow', cells: 3, range: 1, line: true, shared: true }, name: ['Peso anunciado', 'Announced Weight'],
      text: ['Marca una franja recta de hasta 3 casillas. En su próximo turno golpea a todos los que sigan en ella: una tirada, y cada uno se defiende.', 'Marks a straight line of up to 3 squares. On her next turn she strikes everyone still on it: one roll, and each defends.'] },
    trait: { id: 'counterweight', name: ['Contrapeso', 'Counterweight'],
      text: ['Al bajar a la mitad de su vida cae una palanca a la vista: el héroe que la accione anula una franja anunciada, una sola vez.', 'When she drops to half her health a lever falls in sight: the hero who pulls it cancels an announced line, once only.'] },
    hall: {
      intro: ['Las cadenas suben. Algo muy pesado acaba de fijarse en vosotros.', 'The chains go up. Something very heavy has just noticed you.'],
      defensive: ['Un contrapeso se suelta y golpea el suelo. La palanca ha quedado al alcance.', 'A counterweight breaks loose and hits the floor. The lever is within reach.'],
      enraged: ['Sin contrapeso, ya nada la frena.', 'With no counterweight, nothing slows her now.'],
      defeated: ['La última cadena se parte y la torre, por fin, deja de crujir.', 'The last chain snaps and the tower, at last, stops creaking.'],
    },
    lore: ['Subía y bajaba las puertas de la ciudad con su propio peso. Cuando la ciudad cayó, siguió cumpliendo: ya no abre ninguna.', 'She raised and lowered the city gates with her own weight. When the city fell she kept to her duty: now she opens none.'],
  },
  blind_cartographer: {
    ref: 'BOSS-002', name: ['El Cartógrafo Ciego', 'The Blind Cartographer'], title: ['Quien dibujó el abismo', 'Who drew the abyss'], role: ['Jefe a distancia, entorpece el paso', 'Ranged boss, hinders the way'],
    job: 'boss', biomes: ['mine', 'cave', 'ruins'], color: '#6e6458',
    hp: [20, 26], cost: [9, 11], move: 4, dice: ['amber'], defense: ['steel'],
    hit: { id: 'compass_needle', name: ['Aguja de compás', 'Compass Needle'], style: 'magic', range: 5 },
    ember: { rule: { range: 1 }, text: ['+1 de alcance', '+1 range'] },
    act: { id: 'abyss_chalk', rule: { kind: 'zone', mark: 'mud', cells: 3, range: 4, once: true, lasts: 2 }, name: ['Tiza del abismo', 'Chalk of the Abyss'],
      text: ['Dibuja hasta 3 marcas seguidas en casillas vacías: la primera figura que pise cada una gasta 1 de movimiento más y la borra.', 'Draws up to 3 marks in a row on empty squares: the first figure to step on each spends 1 more movement and wipes it.'] },
    trait: { id: 'burnt_plan', name: ['Plano quemado', 'Burnt Plan'],
      text: ['Al bajar a la mitad de su vida quema sus marcas. Una sola vez, puede cambiar su sitio por el de una marca suya a 3 casillas.', 'When he drops to half his health he burns his marks. Once only, he may trade places with one of his marks within 3 squares.'] },
    hall: {
      intro: ['No levanta la cabeza. Pasa el dedo por el pergamino y se detiene donde estáis.', 'He does not look up. He runs a finger over the parchment and stops where you stand.'],
      defensive: ['Prende fuego al plano. Ya no lo necesita: se lo sabe.', 'He sets the map on fire. He no longer needs it: he knows it.'],
      enraged: ['Dibuja en el aire, cada vez más deprisa.', 'He draws in the air, faster and faster.'],
      defeated: ['El plano se borra desde los bordes. Él va detrás.', 'The map fades from the edges in. He goes after it.'],
    },
    lore: ['Midió cada galería con los dedos y el plano le salió perfecto. En el plano estáis vosotros.', 'He measured every gallery with his fingers and the map came out perfect. You are on the map.'],
  },
  lantern_mother: {
    ref: 'BOSS-003', name: ['La Madre de los Faroles', 'The Mother of Lanterns'], title: ['Quien no deja a nadie a oscuras', 'Who leaves no one in the dark'], role: ['Jefa a distancia, escuda a los suyos', 'Ranged boss, shields her own'],
    job: 'boss', biomes: ['graveyard', 'city', 'temple'], color: '#c08a3e', size: [1, 2],
    hp: [23, 30], cost: [9, 11], move: 3, dice: ['amber'], defense: ['steel'],
    hit: { id: 'lantern_glare', name: ['Fulgor de farol', 'Lantern Glare'], style: 'magic', range: 5 },
    ember: { rule: { range: 1 }, text: ['+1 de alcance', '+1 range'] },
    act: { id: 'lent_lantern', rule: { kind: 'aid', gift: 'ward', range: 3, worth: 2 }, name: ['Farol prestado', 'Lent Lantern'],
      text: ['Un aliado visible a 3 gana Escudado 2. No se acumula.', 'A visible ally within 3 gains Shielded 2. It does not add up.'] },
    trait: { id: 'burst_glass', name: ['Vidrio estallado', 'Burst Glass'],
      text: ['Al bajar a la mitad de su vida se apagan sus faroles: se pierden los escudos que prestó y desde entonces solo presta Escudado 1.', 'When she drops to half her health her lanterns go out: the shields she lent are lost and from then on she lends only Shielded 1.'] },
    hall: {
      intro: ['Cuenta los faroles. Falta uno. Os mira.', 'She counts the lanterns. One is missing. She looks at you.'],
      defensive: ['Los cristales revientan uno detrás de otro. Lo que había dentro se queda a oscuras.', 'The panes burst one after another. What was inside is left in the dark.'],
      enraged: ['Ya no busca niños. Busca luz.', 'She is no longer looking for children. She is looking for light.'],
      defeated: ['El último farol se apaga sin que nadie lo sople.', 'The last lantern goes out with no one to blow on it.'],
    },
    lore: ['Encendía un farol por cada niño que no volvía del bosque. Se quedó sin ventanas donde colgarlos.', 'She lit a lantern for every child who did not come back from the wood. She ran out of windows to hang them in.'],
  },
  copper_oath: {
    ref: 'BOSS-004', name: ['El Juramento de Cobre', 'The Copper Oath'], title: ['Armadura que no se rinde', 'Armour that does not yield'], role: ['Jefe duelista, castiga a quien se queda', 'Duellist boss, punishes who stays'],
    job: 'boss', biomes: ['sanctuary', 'fortress', 'ruins'], color: '#9c6238',
    hp: [25, 33], cost: [10, 12], move: 3, dice: ['crimson'], defense: ['steel'],
    hit: { id: 'copper_halberd', name: ['Alabarda de cobre', 'Copper Halberd'], style: 'melee', range: 1 },
    ember: { rule: { pierce: 1, if: 'inDuel' }, text: ['Perforante 1 si el objetivo está en su círculo', 'Pierce 1 if the target stands in his circle'] },
    act: { id: 'challenge_circle', rule: { kind: 'zone', mark: 'duel', cells: 2, range: 1, lasts: 2 }, name: ['Círculo de desafío', 'Circle of Challenge'],
      text: ['Marca 2 casillas a su alrededor: si el mismo héroe termina dos rondas seguidas en ellas, su primer ataque contra él hace +1 de daño.', 'Marks 2 squares around him: if the same hero ends two rounds in a row on them, his first attack against them deals +1 damage.'] },
    trait: { id: 'broken_oath', name: ['Juramento partido', 'Broken Oath'],
      text: ['Al bajar a la mitad de su vida se le rompe una placa: en cada ronda bloquea 1 menos en la primera defensa, y gana 1 de movimiento.', 'When he drops to half his health a plate breaks: each round he blocks 1 less on his first defence, and he gains 1 movement.'] },
    hall: {
      intro: ['Hinca la alabarda en el suelo y espera. Es la forma que tiene de saludar.', 'He plants the halberd in the floor and waits. It is his way of greeting.'],
      defensive: ['Una placa salta y rueda. Dentro solo hay eco, y viene más deprisa.', 'A plate springs off and rolls away. There is only echo inside, and it is coming faster.'],
      enraged: ['El juramento se parte, y con él la paciencia.', 'The oath breaks, and patience with it.'],
      defeated: ['La armadura se arrodilla sola. Nadie la había visto hacerlo.', 'The armour kneels of its own accord. No one had ever seen it do that.'],
    },
    lore: ['Juró no quitarse la coraza hasta vencer. No dijo a quién. Debajo ya no hay nadie que pueda aclararlo.', 'He swore not to take off his armour until he won. He did not say against whom. There is no one left inside to ask.'],
  },
  sluice_mouth: {
    ref: 'BOSS-005', name: ['La Boca de la Esclusa', 'The Mouth of the Sluice'], title: ['Garganta del canal', 'Gullet of the canal'], role: ['Jefa colosal, domina el agua', 'Colossal boss, rules the water'],
    job: 'boss', biomes: ['canal', 'marsh', 'cave'], color: '#4a6a62', size: [2, 3], swims: true,
    hp: [30, 39], cost: [12, 14], move: 2, dice: ['crimson'], defense: ['steel'],
    hit: { id: 'gate_jaws', name: ['Mandíbula de compuerta', 'Floodgate Jaws'], style: 'melee', range: 1 },
    ember: { rule: { damage: 1, if: 'inWater' }, text: ['+1 de daño si el objetivo está en el agua', '+1 damage if the target is in water'] },
    act: { id: 'open_valve', rule: { kind: 'zone', mark: 'surge', cells: 4, range: 4, on: 'water' }, name: ['Válvula abierta', 'Open Valve'],
      text: ['Señala hasta 4 casillas de agua unidas a su cuerpo. En su próximo turno, quien siga en ellas sufre 1 de daño y es empujado 1 casilla.', 'Marks up to 4 squares of water joined to its body. On its next turn, whoever is still there suffers 1 damage and is pushed 1 square.'] },
    trait: { id: 'bared_heart', name: ['Corazón expuesto', 'Bared Heart'],
      text: ['Al bajar a la mitad de su vida abre el caparazón: pierde su escudo y la válvula solo alcanza 2 casillas.', 'When it drops to half its health it opens its shell: it loses its shield and the valve reaches only 2 squares.'] },
    hall: {
      intro: ['El agua baja un palmo de golpe. Algo la está respirando.', 'The water drops a hand’s breadth all at once. Something is breathing it.'],
      defensive: ['La concha se abre y late. Ahora se ve dónde golpear.', 'The shell opens, and beats. Now you can see where to strike.'],
      enraged: ['El canal entero empieza a hervir de espuma.', 'The whole canal begins to boil with foam.'],
      defeated: ['La esclusa se vacía despacio, como quien suspira.', 'The sluice empties slowly, like someone sighing.'],
    },
    lore: ['Taparon la esclusa para que no saliera el agua. No era el agua lo que quería salir.', 'They sealed the sluice to keep the water in. It was not the water that wanted out.'],
  },
  quarry_widow: {
    ref: 'BOSS-006', name: ['La Viuda de la Cantera', 'The Widow of the Quarry'], title: ['Raíz y luto', 'Root and mourning'], role: ['Jefa enorme, cerca con raíces', 'Huge boss, hems you in with roots'],
    job: 'boss', biomes: ['forest', 'ruins', 'mine'], color: '#4e463a', size: [2, 2],
    hp: [27, 36], cost: [11, 13], move: 3, dice: ['amber'], defense: ['steel'],
    hit: { id: 'mourning_talon', name: ['Garra de luto', 'Mourning Talon'], style: 'melee', range: 1 },
    ember: { rule: { damage: 1, if: 'byMark' }, text: ['+1 de daño si el objetivo está junto a sus raíces', '+1 damage if the target is beside her roots'] },
    act: { id: 'mourning_roots', rule: { kind: 'zone', mark: 'mud', cells: 3, range: 4 }, name: ['Raíces de luto', 'Roots of Mourning'],
      text: ['Marca 3 casillas libres a la vista: son terreno difícil hasta su próximo turno.', 'Marks 3 free squares in sight: they are difficult ground until her next turn.'] },
    trait: { id: 'trunk_cut', name: ['Corte del tronco', 'The Cut Trunk'],
      text: ['Al bajar a la mitad de su vida brota una raíz con 4 de vida. Si la destruís, sus marcas desaparecen y no puede poner más durante una ronda.', 'When she drops to half her health a root with 4 health breaks through. Destroy it and her marks vanish, and she cannot lay more for a round.'] },
    hall: {
      intro: ['El velo se mueve sin viento. Debajo del velo no hay cara: hay corteza.', 'The veil stirs without wind. There is no face under it: there is bark.'],
      defensive: ['El suelo se abre y sale la raíz madre. Por ahí respira.', 'The ground opens and the mother root comes out. That is how she breathes.'],
      enraged: ['Llora resina. Es lo último blando que le queda.', 'She weeps resin. It is the last soft thing left in her.'],
      defeated: ['Se sienta sobre la piedra y no vuelve a levantarse. Ya lo ha encontrado.', 'She sits down on the stone and does not rise again. She has found him.'],
    },
    lore: ['La cantera se tragó a su marido y ella plantó un árbol encima. El árbol lo encontró.', 'The quarry swallowed her husband and she planted a tree on top. The tree found him.'],
  },
  black_salt_alchemist: {
    ref: 'BOSS-007', name: ['El Alquimista de la Sal Negra', 'The Alchemist of Black Salt'], title: ['Destilador de cosechas muertas', 'Distiller of dead harvests'], role: ['Jefe a distancia, siembra sal', 'Ranged boss, sows salt'],
    job: 'boss', biomes: ['forge', 'city', 'temple'], color: '#3f3a44',
    hp: [22, 29], cost: [10, 12], move: 3, dice: ['amber'], defense: ['steel'],
    hit: { id: 'salt_flask', name: ['Frasco de sal', 'Flask of Salt'], style: 'magic', range: 5 },
    ember: { rule: { range: 1, if: 'low' }, text: ['+1 de alcance si no está en alto', '+1 range if he is not on high ground'] },
    act: { id: 'salt_retort', rule: { kind: 'zone', mark: 'harm', cells: 2, range: 3 }, name: ['Retorta de sal', 'Salt Retort'],
      text: ['Coloca hasta 2 marcas a 3 casillas. Al empezar su próximo turno, quien siga en ellas sufre 1 de daño.', 'Places up to 2 marks within 3 squares. When his next turn starts, whoever is still there suffers 1 damage.'] },
    trait: { id: 'broken_pendulum', name: ['Péndulo roto', 'Broken Pendulum'],
      text: ['Al bajar a la mitad de su vida pierde la retorta grande: solo coloca 1 marca cada vez, y gana 1 de movimiento.', 'When he drops to half his health he loses the great retort: he places only 1 mark at a time, and gains 1 movement.'] },
    hall: {
      intro: ['Pesa un puñado de sal negra, os mira y añade un poco más.', 'He weighs a handful of black salt, looks at you, and adds a little more.'],
      defensive: ['La retorta grande revienta. Se sacude los cristales y sigue con la pequeña.', 'The great retort bursts. He shakes off the glass and carries on with the small one.'],
      enraged: ['Ya no pesa nada: lo tira a puñados.', 'He no longer weighs anything: he throws it by the handful.'],
      defeated: ['La sal le alcanza los pies. Por una vez, la cosecha es suya.', 'The salt reaches his feet. For once, the harvest is his.'],
    },
    lore: ['Vendía sal para que las tierras del vecino no dieran nada. Al final se la vendió a todos.', 'He sold salt so that the neighbour’s land would yield nothing. In the end he sold it to everyone.'],
  },
};

const DICE_ES: Partial<Record<DieType, string>> = { crimson: 'carmesí', amber: 'ámbar' }, DICE_EN: Partial<Record<DieType, string>> = { crimson: 'crimson', amber: 'amber' };
const low = (s: string) => s[0]!.toLowerCase() + s.slice(1);

/** Card text of its attack, from its dice, its reach and what a ✦ buys. */
function hitText(b: BeastSheet): Two {
  const far = b.hit.range > 1;
  return [
    `Marfil + ${b.dice.map((d) => DICE_ES[d]).join(' + ')} ${far ? `a distancia (hasta ${b.hit.range})` : 'cuerpo a cuerpo'}. ✦: ${low(b.ember.text[0])}.`,
    `Ivory + ${b.dice.map((d) => DICE_EN[d]).join(' + ')} ${far ? `at range (up to ${b.hit.range})` : 'melee'}. ✦: ${low(b.ember.text[1])}.`,
  ];
}

/**
 * Power dice beyond the document's, set by measuring (tools/beasts.ts balance): as written, a full budget took a third of the health that
 * the crypt or the goblins take. Big bodies, captains, Act II and bosses strike harder; health, defence and costs are the document's.
 */
function tier(b: BeastSheet, act: 1 | 2, captain: boolean): MonsterTier {
  const heavy: DieType = b.hit.range > 1 ? 'amber' : 'crimson';
  const more = b.hall ? 2 : 1 + +(b.cost[0]! >= 5) + +captain;
  return {
    hp: b.hp[b.hall ? act - 1 : (act - 1) * 2 + +captain]!, defense: b.defense, ember: b.ember.rule,
    dice: [...b.dice, ...Array<DieType>(more + act - 1).fill(heavy)],
  };
}
const LONG_PIKE = 'broken_pike';

export const BEAST_UNITS: Record<string, UnitDef> = Object.fromEntries(Object.entries(BEASTS).map(([id, b]) => [id, {
  id, name: b.name[0], title: b.title[0], side: 'enemy', role: b.role[0], maxHp: b.hp[0]!, movement: b.move, defense: b.defense, ap: 1,
  abilities: [b.hit.id, b.act.id, b.trait.id], basic: b.hit.id, color: b.color, lore: b.lore[0],
  sheet: { 1: [tier(b, 1, false), tier(b, 1, true)], 2: [tier(b, 2, false), tier(b, 2, true)] },
  ...(b.group && { group: b.group }), ...(b.swims && { swims: true }), ...(b.flying && { flying: true }),
  ...(b.size && { large: true }), ...(b.size && b.size[0] > 1 && { size: b.size }),
  ...(b.hall && { boss: true, grows: true, bossText: { intro: b.hall.intro[0], defensive: b.hall.defensive[0], enraged: b.hall.enraged[0], defeated: b.hall.defeated[0] } }),
} satisfies UnitDef]));

export const BEAST_ABILITIES: Record<string, AbilityDef> = Object.fromEntries(Object.values(BEASTS).flatMap((b) => {
  const base = { cost: 1, los: true };
  const still = { ...base, cooldown: 0, style: 'support', targeting: 'self', range: 0, hint: 'buff' } as const;
  const defs: AbilityDef[] = [
    { ...base, id: b.hit.id, name: b.hit.name[0], description: hitText(b)[0], cooldown: 0, style: b.hit.style, targeting: 'enemy', range: b.hit.range, dice: b.dice, hint: 'attack' },
    { ...still, id: b.act.id, name: b.act.name[0], description: b.act.text[0], beast: b.act.rule },
    b.trait.id === LONG_PIKE
      ? { ...base, id: b.trait.id, name: b.trait.name[0], description: b.trait.text[0], cooldown: 0, style: 'melee', targeting: 'enemy', range: 2, dice: b.dice, special: 'bare', hint: 'attack' }
      : { ...still, id: b.trait.id, name: b.trait.name[0], description: b.trait.text[0], beast: { kind: 'trait' } },
  ];
  return defs.map((d) => [d.id, d] as const);
}));

export const BEAST_EN = {
  units: Object.fromEntries(Object.entries(BEASTS).map(([id, b]) => [id, {
    name: b.name[1], title: b.title[1], role: b.role[1], lore: b.lore[1],
    ...(b.hall && { bossText: { intro: b.hall.intro[1], defensive: b.hall.defensive[1], enraged: b.hall.enraged[1], defeated: b.hall.defeated[1] } }),
  } satisfies UnitText])),
  abilities: Object.fromEntries(Object.values(BEASTS).flatMap((b) => [
    [b.hit.id, { name: b.hit.name[1], description: hitText(b)[1] }],
    [b.act.id, { name: b.act.name[1], description: b.act.text[1] }],
    [b.trait.id, { name: b.trait.name[1], description: b.trait.text[1] }],
  ])),
};
