import { UNIT_DEFS } from './content/units';
import { ABILITIES } from './content/abilities';
import { OMENS } from './content/omens';
import { CLASSES } from './content/classes';
import { ITEMS } from './content/items';
import { CONTENT_EN } from './content/en';
import { STATUS_INFO } from './stats';
import { MAPS } from './map';

/**
 * Engine messages (chronicle and rule errors) as keys + arguments, so every client renders them in its own
 * language: the server never picks a language for a room. Arguments that name content are references
 * ('unit:kael', 'ability:fireball', 'area:crypt_of_ashes/hall'…), resolved per language by `contentText`.
 */
export type Lang = 'es' | 'en';
export type MsgArg = string | number | { ref: string } | { msg: Msg } | { list: MsgArg[] };
export interface Msg { key: MsgKey; args?: Record<string, MsgArg> }

const ES = {
  mapIntro: '{text}',
  campIntro: 'Campamento: cada héroe sube de nivel y perfecciona una habilidad.',
  gameOver: 'La partida ha terminado.',
  debugOff: 'Comandos de depuración desactivados.',
  notHeroPhase: 'No es la fase de héroes.',
  othersPending: 'Otros jugadores aún tienen héroes por activar.',
  heroesEndRound: 'Los héroes terminan la ronda.',
  unknownHero: 'Héroe desconocido.',
  notYourHero: 'Ese héroe no te pertenece.',
  waitEnemyPhase: 'Espera a que termine la fase enemiga.',
  campFirst: 'Primero elegid las mejoras del campamento.',
  heroDowned: '{hero} está inconsciente.',
  alreadyActed: '{hero} ya actuó esta ronda.',
  campOnly: 'Solo se mejoran habilidades en el campamento.',
  alreadyUpgraded: '{hero} ya eligió su mejora.',
  cannotUpgrade: 'Esa habilidad no se puede mejorar.',
  upgraded: '{hero} perfecciona {ability}.',
  enterDungeon: 'La expedición se adentra en {map}.',
  heroStunnedFail: '{hero} está aturdido.',
  finishActivation: 'Termina primero la activación de {hero}.',
  noAp: 'No quedan puntos de acción.',
  fallsUnconscious: '{unit} cae inconsciente.',
  destroyed: '{unit} es destruido.',
  attack: '{attacker} usa {ability} contra {target}: ataque {attack}, defensa {defense} → {result}.',
  attackMissed: '¡fallo!',
  attackShort: 'no llega',
  dealsDamage: 'inflige {n} de daño',
  noHarm: 'no logra herir',
  knockedBack: '{unit} sale despedido.',
  slams: '{unit} se estrella contra un obstáculo.',
  bossLine: '{text}',
  bossIntroGeneric: 'Se alza {unit}.',
  bossDefensiveGeneric: '{unit} se protege y pide refuerzos.',
  bossEnragedGeneric: '¡{unit} entra en cólera!',
  bossDefeatedGeneric: '{unit} cae.',
  summons: '{unit} invoca {n} × {summon}.',
  unknownToHero: 'Ese héroe no conoce esa habilidad.',
  heroicUsed: 'Ya has usado el ataque final en esta ronda.',
  cooldown: '{ability} se está recargando ({n} rondas).',
  oncePerActivation: '{ability} solo puede usarse una vez por activación.',
  pickEnemy: 'Selecciona un enemigo válido.',
  cannotSeeEnemy: 'No puedes ver a ese enemigo.',
  targetOutOfRange: 'El objetivo está fuera de alcance.',
  noLos: 'No hay línea de visión.',
  pickAlly: 'Selecciona un aliado.',
  otherAlly: 'Debe ser otro aliado.',
  allyDowned: '{hero} está inconsciente: usa Reanimar.',
  allyOutOfRange: 'El aliado está fuera de alcance.',
  pickCell: 'Selecciona una casilla.',
  cellOutOfRange: 'Casilla fuera de alcance.',
  unexplored: 'No puedes apuntar a zonas inexploradas.',
  cellMustBeFree: 'La casilla debe estar libre.',
  cannotReach: 'No puedes llegar ahí.',
  immobilizedNoMove: '{hero} está inmovilizado y no puede moverse.',
  climbAdjacent: 'Para salir del foso, elige una casilla libre adyacente.',
  tooTired: 'No te queda Aliento para {ability}.',
  noMovement: 'No queda movimiento.',
  unreachable: 'Destino inalcanzable.',
  occupied: 'La casilla está ocupada.',
  spikeTrap: '¡Una trampa de púas se activa bajo {unit}!',
  obtains: '{hero} obtiene: {items}.',
  unknownAbility: 'Habilidad desconocida.',
  unleashes: '¡{hero} desata {ability}!',
  noRoomByAlly: 'No hay espacio junto al aliado.',
  intercepts: '{hero} se interpone para proteger a {target}.',
  disarmsOne: '{hero} detecta y desarma 1 trampa.',
  disarmsMany: '{hero} detecta y desarma {n} trampas.',
  noTrapsNear: '{hero} no encuentra trampas cerca.',
  channelsLight: '{hero} canaliza la luz: {target} recupera {n}.',
  purifies: '{hero} purifica a sus aliados.',
  missesAll: '{ability} no alcanza a ningún enemigo.',
  usesAbility: '{hero} usa {ability}.',
  usesAbilityOn: '{hero} usa {ability} sobre {target}.',
  barrelDust: 'El barril solo contenía polvo.',
  barrelGlint: 'Algo brilla entre los restos del barril.',
  unknownObject: 'Objeto desconocido.',
  mustBeByObject: 'Debes estar junto al objeto.',
  cannotSeeObject: 'No puedes ver ese objeto.',
  doorAlreadyOpen: 'La puerta ya está abierta.',
  opensDoor: '{hero} abre la puerta.',
  gateAlreadyOpen: 'La reja ya está abierta.',
  gateSealed: 'La reja está sellada por magia: activa los dos sellos rituales.',
  chestEmpty: 'El cofre está vacío.',
  trappedChest: '¡El cofre estaba trampeado! Una nube de agujas envenenadas alcanza a {hero}.',
  barrelBroken: 'El barril ya está roto.',
  shrineUsed: 'El santuario ya no tiene poder.',
  shrineGlows: 'El santuario resplandece con luz esmeralda.',
  leverDown: 'La palanca ya está bajada.',
  leverDrains: 'Un mecanismo antiguo gruñe: el agua se drena.',
  sealActive: 'Este sello ya está activo.',
  activatesSeal: '{hero} activa un sello ritual ({n}/{total}).',
  gateRises: 'Los sellos resuenan: la reja de hierro se alza.',
  sarcophagusSearched: 'Ya registraste este sarcófago.',
  sarcophagusDust: '{hero} registra el sarcófago: solo polvo y huesos.',
  cannotInteract: 'No puedes interactuar con eso.',
  nothingLeft: 'No queda nada.',
  searchFoundOne: '{hero} registra la zona y descubre 1 trampa.',
  searchFoundMany: '{hero} registra la zona y descubre {n} trampas.',
  searchNothing: '{hero} registra la zona sin encontrar nada.',
  noSuchItem: 'No tienes ese objeto.',
  notConsumable: 'Ese objeto se equipa, no se consume.',
  invalidTarget: 'Objetivo no válido.',
  allyMustBeAdjacent: 'El aliado debe estar adyacente.',
  revivesWith: '{hero} reanima a {target} con {item}.',
  usesItem: '{hero} usa {item}.',
  usesItemOn: '{hero} usa {item} en {target}.',
  notEquippable: 'Ese objeto no se puede equipar.',
  equips: '{hero} equipa {item}.',
  slotEmpty: 'No hay nada equipado ahí.',
  unequips: '{hero} se quita {item}.',
  reviveOnlyDowned: 'Solo puedes reanimar a un aliado inconsciente.',
  mustBeByAlly: 'Debes estar junto al aliado.',
  revives: '{hero} reanima a {target} ({n} de vida).',
  standsUp: '{hero} se levanta ({n} de vida).',
  notDowned: '{hero} no está derribado.',
  alreadyRested: 'Ya descansas en este turno.',
  rests: '{hero} descansa: recuperará toda la fatiga al terminar el turno.',
  testPassed: '{unit} supera la prueba de {attribute} ({n} ▲).',
  testFailed: '{unit} falla la prueba de {attribute} ({n} ▲).',
  attr_strength: 'Fuerza',
  attr_knowledge: 'Saber',
  attr_will: 'Voluntad',
  attr_instinct: 'Instinto',
  lavaBurn: '{unit} pisa la lava.',
  lavaDeath: '{unit} termina su turno en la lava.',
  pitFall: '{unit} cae al foso.',
  discoverArea: 'Descubrís {area}.',
  discoverAreaEnemies: 'Descubrís {area}: {n} enemigos acechan.',
  allFallen: 'Todos los héroes han caído. La ceniza os cubre.',
  clockTick: 'El reloj del Hueco avanza: {n} de {limit}.',
  omenPlayed: 'El Hueco juega {omen}.',
  omenPlayedOn: 'El Hueco juega {omen} sobre {unit}.',
  omenDrawn: 'El Hueco roba un Presagio ({n} en la mano).',
  loseAction: '{unit} pierde una acción.',
  clockLost: 'El reloj del Hueco se ha cumplido. El Hueco gana esta misión.',
  eruptsEmpty: '{ability} estalla sin alcanzar a nadie.',
  enemyStunned: '{unit} está aturdido y pierde su turno.',
  statusDamage: '{unit} sufre 1 de daño ({status}).',
  heroStunned: '{unit} está aturdido y pierde su activación.',
  roundHeader: '— Ronda {n} —',
  autoplayServer: 'autoplay se ejecuta desde el servidor.',
  debugOp: '[debug] {op}',
  mends: '{unit} remienda a {target} (+{n}).',
  prepares: '{unit} prepara {ability}. ¡Apartaos antes de su próximo turno!',
  // room notices (server → one client)
  heroTaken: 'Ese héroe ya está elegido.',
  hostOnlyCampaign: 'Solo el anfitrión puede continuar la campaña.',
  hostOnlyStart: 'Solo el anfitrión puede empezar.',
  notConfirmed: 'Faltan por confirmar: {names}.',
  campaignNotFound: 'No se encontró esa campaña guardada.',
  malformedCommand: 'Comando mal formado.',
  noGame: 'No hay partida en curso.',
  invalidAction: 'Acción no válida.',
} as const;

export type MsgKey = keyof typeof ES;

const EN: Record<MsgKey, string> = {
  mapIntro: '{text}',
  campIntro: 'Camp: every hero levels up and hones one ability.',
  gameOver: 'The game is over.',
  debugOff: 'Debug commands are disabled.',
  notHeroPhase: "It is not the heroes' phase.",
  othersPending: 'Other players still have heroes to activate.',
  heroesEndRound: 'The heroes end the round.',
  unknownHero: 'Unknown hero.',
  notYourHero: 'That hero is not yours.',
  waitEnemyPhase: 'Wait for the enemy phase to end.',
  campFirst: 'Choose the camp upgrades first.',
  heroDowned: '{hero} is unconscious.',
  alreadyActed: '{hero} has already acted this round.',
  campOnly: 'Abilities can only be upgraded at camp.',
  alreadyUpgraded: '{hero} has already chosen an upgrade.',
  cannotUpgrade: 'That ability cannot be upgraded.',
  upgraded: '{hero} hones {ability}.',
  enterDungeon: 'The expedition enters {map}.',
  heroStunnedFail: '{hero} is stunned.',
  finishActivation: "Finish {hero}'s activation first.",
  noAp: 'No action points left.',
  fallsUnconscious: '{unit} falls unconscious.',
  destroyed: '{unit} is destroyed.',
  attack: '{attacker} uses {ability} on {target}: attack {attack}, defense {defense} → {result}.',
  attackMissed: 'miss!',
  attackShort: 'out of range',
  dealsDamage: 'deals {n} damage',
  noHarm: 'no damage',
  knockedBack: '{unit} is knocked back.',
  slams: '{unit} slams into an obstacle.',
  bossLine: '{text}',
  bossIntroGeneric: '{unit} rises.',
  bossDefensiveGeneric: '{unit} shields itself and calls for reinforcements.',
  bossEnragedGeneric: '{unit} flies into a rage!',
  bossDefeatedGeneric: '{unit} falls.',
  summons: '{unit} summons {n} × {summon}.',
  unknownToHero: 'That hero does not know that ability.',
  heroicUsed: 'The finisher has already been used this round.',
  cooldown: '{ability} is recharging ({n} rounds).',
  oncePerActivation: '{ability} can only be used once per activation.',
  pickEnemy: 'Select a valid enemy.',
  cannotSeeEnemy: 'You cannot see that enemy.',
  targetOutOfRange: 'The target is out of range.',
  noLos: 'No line of sight.',
  pickAlly: 'Select an ally.',
  otherAlly: 'It must be another ally.',
  allyDowned: '{hero} is unconscious: revive them.',
  allyOutOfRange: 'The ally is out of range.',
  pickCell: 'Select a square.',
  cellOutOfRange: 'Square out of range.',
  unexplored: 'You cannot target unexplored areas.',
  cellMustBeFree: 'The square must be empty.',
  cannotReach: 'You cannot get there.',
  immobilizedNoMove: '{hero} is immobilized and cannot move.',
  climbAdjacent: 'To climb out of the pit, pick an adjacent free square.',
  tooTired: 'Not enough breath left for {ability}.',
  noMovement: 'No movement left.',
  unreachable: 'Destination unreachable.',
  occupied: 'That square is occupied.',
  spikeTrap: 'A spike trap springs under {unit}!',
  obtains: '{hero} gets: {items}.',
  unknownAbility: 'Unknown ability.',
  unleashes: '{hero} unleashes {ability}!',
  noRoomByAlly: 'There is no room next to that ally.',
  intercepts: '{hero} steps in to protect {target}.',
  disarmsOne: '{hero} detects and disarms 1 trap.',
  disarmsMany: '{hero} detects and disarms {n} traps.',
  noTrapsNear: '{hero} finds no traps nearby.',
  channelsLight: '{hero} channels the light: {target} recovers {n}.',
  purifies: '{hero} purifies their allies.',
  missesAll: '{ability} hits no enemy.',
  usesAbility: '{hero} uses {ability}.',
  usesAbilityOn: '{hero} uses {ability} on {target}.',
  barrelDust: 'The barrel held only dust.',
  barrelGlint: "Something glints among the barrel's remains.",
  unknownObject: 'Unknown object.',
  mustBeByObject: 'You must stand next to the object.',
  cannotSeeObject: 'You cannot see that object.',
  doorAlreadyOpen: 'The door is already open.',
  opensDoor: '{hero} opens the door.',
  gateAlreadyOpen: 'The gate is already open.',
  gateSealed: 'The gate is magically sealed: activate both ritual seals.',
  chestEmpty: 'The chest is empty.',
  trappedChest: 'The chest was trapped! A cloud of poisoned needles hits {hero}.',
  barrelBroken: 'The barrel is already broken.',
  shrineUsed: 'The shrine has no power left.',
  shrineGlows: 'The shrine glows with emerald light.',
  leverDown: 'The lever is already down.',
  leverDrains: 'An ancient mechanism groans: the water drains away.',
  sealActive: 'This seal is already active.',
  activatesSeal: '{hero} activates a ritual seal ({n}/{total}).',
  gateRises: 'The seals resonate: the iron gate rises.',
  sarcophagusSearched: 'You already searched this sarcophagus.',
  sarcophagusDust: '{hero} searches the sarcophagus: only dust and bones.',
  cannotInteract: 'You cannot interact with that.',
  nothingLeft: 'Nothing is left.',
  searchFoundOne: '{hero} searches the area and discovers 1 trap.',
  searchFoundMany: '{hero} searches the area and discovers {n} traps.',
  searchNothing: '{hero} searches the area and finds nothing.',
  noSuchItem: "You don't have that item.",
  notConsumable: 'That item is equipped, not consumed.',
  invalidTarget: 'Invalid target.',
  allyMustBeAdjacent: 'The ally must be adjacent.',
  revivesWith: '{hero} revives {target} with {item}.',
  usesItem: '{hero} uses {item}.',
  usesItemOn: '{hero} uses {item} on {target}.',
  notEquippable: 'That item cannot be equipped.',
  equips: '{hero} equips {item}.',
  slotEmpty: 'Nothing is equipped there.',
  unequips: '{hero} takes off {item}.',
  reviveOnlyDowned: 'You can only revive an unconscious ally.',
  mustBeByAlly: 'You must stand next to the ally.',
  revives: '{hero} revives {target} ({n} health).',
  standsUp: '{hero} stands up ({n} health).',
  notDowned: '{hero} is not knocked down.',
  alreadyRested: 'You are already resting this turn.',
  rests: '{hero} rests: all fatigue is recovered when the turn ends.',
  testPassed: '{unit} passes the {attribute} test ({n} ▲).',
  testFailed: '{unit} fails the {attribute} test ({n} ▲).',
  attr_strength: 'Strength',
  attr_knowledge: 'Knowledge',
  attr_will: 'Will',
  attr_instinct: 'Instinct',
  lavaBurn: '{unit} steps on lava.',
  lavaDeath: '{unit} ends its turn in lava.',
  pitFall: '{unit} falls into the pit.',
  discoverArea: 'You discover {area}.',
  discoverAreaEnemies: 'You discover {area}: {n} enemies lurk.',
  allFallen: 'Every hero has fallen. The ash covers you.',
  clockTick: 'The Hollow\'s clock advances: {n} of {limit}.',
  omenPlayed: 'The Hollow plays {omen}.',
  omenPlayedOn: 'The Hollow plays {omen} on {unit}.',
  omenDrawn: 'The Hollow draws an Omen ({n} in hand).',
  loseAction: '{unit} loses an action.',
  clockLost: 'The Hollow\'s clock has run out. The Hollow wins this mission.',
  eruptsEmpty: '{ability} erupts without hitting anyone.',
  enemyStunned: '{unit} is stunned and loses its turn.',
  statusDamage: '{unit} takes 1 damage ({status}).',
  heroStunned: '{unit} is stunned and loses their activation.',
  roundHeader: '— Round {n} —',
  autoplayServer: 'autoplay runs on the server.',
  debugOp: '[debug] {op}',
  mends: '{unit} mends {target} (+{n}).',
  prepares: '{unit} prepares {ability}. Get clear before its next turn!',
  heroTaken: 'That hero is already taken.',
  hostOnlyCampaign: 'Only the host can continue the campaign.',
  hostOnlyStart: 'Only the host can start.',
  notConfirmed: 'Still waiting for: {names}.',
  campaignNotFound: 'That saved campaign was not found.',
  malformedCommand: 'Malformed command.',
  noGame: 'There is no game in progress.',
  invalidAction: 'Invalid action.',
};

export const MESSAGES: Record<Lang, Record<MsgKey, string>> = { es: ES, en: EN };

export const ref = {
  unit: (defId: string) => ({ ref: `unit:${defId}` }),
  ability: (id: string) => ({ ref: `ability:${id}` }),
  omen: (id: string) => ({ ref: `omen:${id}` }),
  item: (id: string) => ({ ref: `item:${id}` }),
  status: (id: string) => ({ ref: `status:${id}` }),
  map: (id: string) => ({ ref: `map:${id}` }),
  intro: (mapId: string) => ({ ref: `intro:${mapId}` }),
  area: (mapId: string, areaId: string) => ({ ref: `area:${mapId}/${areaId}` }),
  boss: (defId: string, line: 'intro' | 'defensive' | 'enraged' | 'defeated') => ({ ref: `boss.${line}:${defId}` }),
};

/** Text of a content reference ('unit:kael', 'ability.desc:fireball', 'area:crypt_of_ashes/hall'…); Spanish is the fallback. */
export function contentText(lang: Lang, r: string): string {
  const i = r.indexOf(':');
  const kind = r.slice(0, i), id = r.slice(i + 1);
  const en = lang === 'en' ? CONTENT_EN : null;
  switch (kind) {
    case 'unit': return en?.units[id]?.name ?? UNIT_DEFS[id]?.name ?? id;
    case 'unit.title': return en?.units[id]?.title ?? UNIT_DEFS[id]?.title ?? id;
    case 'unit.role': return en?.units[id]?.role ?? UNIT_DEFS[id]?.role ?? id;
    case 'unit.lore': return en?.units[id]?.lore ?? UNIT_DEFS[id]?.lore ?? '';
    case 'unit.defense': return en?.units[id]?.defenseLabel ?? UNIT_DEFS[id]?.defenseLabel ?? '';
    case 'boss.intro': case 'boss.defensive': case 'boss.enraged': case 'boss.defeated': {
      const line = kind.slice(5) as 'intro';
      return en?.units[id]?.bossText?.[line] ?? UNIT_DEFS[id]?.bossText?.[line] ?? '';
    }
    case 'ability': return en?.abilities[id]?.name ?? ABILITIES[id]?.name ?? id;
    case 'ability.desc': return en?.abilities[id]?.description ?? ABILITIES[id]?.description ?? '';
    case 'omen': return en?.omens[id]?.name ?? OMENS[id]?.name ?? id;
    case 'omen.desc': return en?.omens[id]?.description ?? OMENS[id]?.description ?? '';
    case 'class': return en?.classes[id]?.name ?? CLASSES[id]?.name ?? id;
    case 'class.idea': return en?.classes[id]?.idea ?? CLASSES[id]?.idea ?? '';
    case 'item': return en?.items[id]?.name ?? ITEMS[id]?.name ?? id;
    case 'item.desc': return en?.items[id]?.description ?? ITEMS[id]?.description ?? '';
    case 'status': return en?.statuses[id]?.name ?? STATUS_INFO[id as keyof typeof STATUS_INFO]?.name ?? id;
    case 'status.desc': return en?.statuses[id]?.description ?? STATUS_INFO[id as keyof typeof STATUS_INFO]?.description ?? '';
    case 'map': return en?.maps[id]?.name ?? MAPS[id]?.name ?? id;
    case 'intro': return en?.maps[id]?.intro ?? MAPS[id]?.intro ?? '';
    case 'area': case 'objective': {
      const [mapId, sub] = id.split('/') as [string, string];
      if (kind === 'area') return en?.maps[mapId]?.areas[sub] ?? MAPS[mapId]?.areas.find((a) => a.id === sub)?.name ?? sub;
      return en?.maps[mapId]?.objectives[sub] ?? MAPS[mapId]?.objectives.find((o) => o.id === sub)?.text ?? sub;
    }
    default: return id;
  }
}

function argText(lang: Lang, a: MsgArg): string {
  if (typeof a === 'string' || typeof a === 'number') return String(a);
  if ('ref' in a) return contentText(lang, a.ref);
  if ('msg' in a) return renderMsg(lang, a.msg);
  return a.list.map((x) => argText(lang, x)).join(', ');
}

export function renderMsg(lang: Lang, m: Msg): string {
  const tpl = MESSAGES[lang][m.key] ?? MESSAGES.es[m.key] ?? m.key;
  return tpl.replace(/\{(\w+)\}/g, (_, k: string) => (m.args && k in m.args ? argText(lang, m.args[k]!) : ''));
}
