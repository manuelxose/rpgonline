import { ReliefBar } from './relief-bar';
import { TokenTrade, type Trade } from './token-trade';
import { MonsterCardComponent } from './monster-card';
import { DieComponent } from './die';
import { ATTRIBUTES } from './hero-sheet';
import { exploredPlan } from './atlas';
import {
  ChangeDetectionStrategy, Component, DestroyRef, ElementRef, afterNextRender, computed, effect, inject, output, signal, untracked, viewChild,
} from '@angular/core';
import { adrift, aimFrom, blazeForecast, bulwarkOf, bulwarkStage, leviesOf, levyLast, levyOpen, levyWaits, blazeOf, siteAt, cargoCount, cargoGoal, cargoOf, handIns, encounterOf, gaugeMarks, gaugeStage, gaugesOf, keeperBreaks, endingOf, entryText, supportsLeft,
  ABILITIES, CRYPT_MAP, ITEMS, rosterOf, reliefStatus, UNIT_DEFS, areaCells, attackDiceOf, distance, linkBetween,
  abilitiesOf, actionCostOf, cellsOf, computeReach, illustrationOf, fatigueCostOf, getMap, hasStatus, moveBudgetOf, movementOf, pathFromReach, reachKey, staminaOf, reachableCells, unitDef, validateAbility,
  castFor, handUse, nameFor, toldIn, useBlock, useTargets, fieldRelic, ref, type UseTarget,
  canTrade, choosing, tokensOf, canWithdraw, onBrink, sinkingOf, defenseDiceOf, unmet, vestigesOf, zoneCells, ZONES, heraldBeside, maxHpOf, turnBlock, compareGear, abilityRange, weaponCard, canApplyItem, bonusOf, rangeBonusOf,
  attackOdds, pathHarm, pushPreview, diceOf, neededRange, profileOf, type AbilityDef, type Cell, type DieType, type EquipSlot, type FissureAttribute, type Floor, type GameState, type MapObject, type Target, type Unit, woundedBeside,
} from '@aoth/game-core';
import { SessionService, type Arrival } from '../core/session';
import { CampaignService } from '../core/campaign';
import { graphicsKey, SettingsService } from '../core/settings';
import { AudioService } from '../core/audio';
import { PortraitService } from '../core/portraits';
import { DEV } from '../core/env';
import { OBJECT_KEYS, t, tc, tm, unitName, type I18nKey } from '../core/i18n';
import { BoardRenderer, type FloorView, type OverlayKind } from '../render/board';
import { DiceTray, DIE_STYLE, type TrayRoll } from '../render/dice-tray';
import { Barks } from '../game/barks';
import { Presenter, noHarmKey } from '../game/presenter';
import { AttractMode } from '../game/attract';
import { ABILITY_ICON, IconComponent } from './icon';
import { ItemArtComponent, ItemCardComponent, itemIcon, slotKey, wearText } from './item-card';
import { OptionsComponent, HowToComponent } from './panels';
import { MISSION_INTROS, MissionIntroComponent } from './mission-intro';

type Mode = { kind: 'move' } | { kind: 'ability'; abilityId: string; first?: string } | { kind: 'none' } | {kind:'token'; id:string};
/** Same cell on the same floor: two figures can share x and y, one on the bridge and one under it. */
const same = (a: Cell, b: Cell) => a.x === b.x && a.y === b.y && (a.z ?? 0) === (b.z ?? 0);
const stands = (u: Unit, c: Cell) => (u.z ?? 0) === (c.z ?? 0) && cellsOf(u).some((p) => p.x === c.x && p.y === c.y);
const INTERACTABLE = new Set(['door', 'gate', 'chest', 'trapped_chest', 'barrel', 'shrine', 'lever', 'seal', 'sarcophagus', 'loot', 'fissure', 'cache', 'support', 'bell', 'load', 'lift', 'token']);

@Component({
  selector: 'aoth-game',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent, ItemArtComponent, ItemCardComponent, OptionsComponent, HowToComponent, MissionIntroComponent, MonsterCardComponent, DieComponent, ReliefBar, TokenTrade],
  host: { '(window:keydown)': 'onKey($event)' },
  templateUrl: './game.html',
  styleUrl: './table.css',
})
export class GameComponent {
  readonly session = inject(SessionService);
  readonly campaignBook = inject(CampaignService);
  readonly settings = inject(SettingsService);
  private audio = inject(AudioService);
  readonly portraits = inject(PortraitService);
  private destroyRef = inject(DestroyRef);
  readonly t = t;
  readonly tc = tc;
  readonly tm = tm;
  readonly dev = DEV;
  readonly go = output<'menu' | 'lobby' | 'book'>();

  private boardHost = viewChild.required<ElementRef<HTMLDivElement>>('boardHost');
  private trayCanvas = viewChild.required<ElementRef<HTMLCanvasElement>>('tray');
  private throwButton = viewChild<ElementRef<HTMLButtonElement>>('throwButton');
  board: BoardRenderer | null = null;
  private tray: DiceTray | null = null;
  readonly presenterRef = signal<Presenter | null>(null);
  private updatesSub: { unsubscribe(): void } | null = null;

  readonly view = computed(() => this.presenterRef()?.view() ?? null);
  /** A mission just begun with a cinematic of its own (mission-intro.ts) plays it over the board loading underneath. */
  readonly cinematic = computed(() => { const id = this.session.opening(); return id && MISSION_INTROS[id] && !this.settings.s.reducedMotion ? { id, src: MISSION_INTROS[id], kicker: this.campaignBook.atTable() ? this.campaignBook.book().title : 'Misión', line: this.arrival(id) } : null; });
  /** How an encounter opens for this party (entryText): the way in found upstairs changes the first page downstairs. */
  private arrival(mapId: string) {
    const said = entryText(getMap(mapId).def, this.session.latest()?.entered);
    return said ? tc(`text:${mapId}/${said}`) : '';
  }
  private readonly film = viewChild(MissionIntroComponent);
  /** The party is still coming in (session.arrival): the table waits for it. */
  readonly arriving = computed(() => !!this.session.arrival());
  readonly busy = computed(() => this.arriving() || (this.presenterRef()?.busy() ?? false));
  readonly finale = computed(() => this.presenterRef()?.finale() ?? null);
  readonly tableHero = computed(() => {
    const cast = this.finale();
    return cast ? this.unit(cast.unitId) : this.selected();
  });
  readonly browsing = signal<string | null>(null);
  readonly inventoryOpen = computed(() => !!this.browsing() && !this.finale() && !this.over());
  readonly roll = signal<number|null>(null);
  private pull?: { pointer:number; y:number; travel:number; start:number };
  private suppressRollClick = false;
  readonly mode = signal<Mode>({ kind: 'move' });
  readonly picked = signal<string | null>(null);
  readonly hover = signal<Cell | null>(null);
  readonly hoverAbility = signal<string | null>(null);
  readonly panel = signal<'none' | 'options' | 'howto' | 'menu' | 'confirmEnd' | 'confirmRound' | 'confirmWithdraw' | 'pickWounded' | 'fissure' | 'trade'>('none');
  /** The fissure (INT-B) whose attribute the player is choosing. */
  readonly fissure = signal<MapObject | null>(null);
  readonly fissureAttrs: FissureAttribute[] = ['strength', 'knowledge', 'instinct'];
  readonly debugOpen = signal(false);
  /** Floors of the map on the board (GameMap.floors), the one picked to show ('auto' follows the selected figure) and the one shown. */
  readonly floors = computed<Floor[]>(() => { const id = this.view()?.mapId; try { return id ? getMap(id).floors() : [0]; } catch { return [0]; } });
  readonly floorView = signal<FloorView>('auto');
  readonly shownFloor = signal<Floor>(0);
  readonly floorChoices = computed<{ id: FloorView; label: string }[]>(() => [{ id: 'auto', label: this.t('floorAuto') }, ...this.floors().map((f) => ({ id: f, label: this.floorName(f) }))]);
  readonly floorsText = computed(() => this.floors().map((f) => this.floorName(f)).join(' · '));
  floorOfUnit(u: Unit | null) { const s = this.view(); return u && s ? getMap(s.mapId).floorOf(u.x, u.y, u.z) : 0; }
  floorName(f: Floor) { return f > 1 ? tc(`floor:${this.map.def.id}/${f}`) : this.t(f === 1 ? 'floorUp' : f === 0 ? 'floorGround' : 'floorDown'); }
  /** Debug: where the selected figure lands one floor up or down, the free surface nearest to it on that floor (or null). */
  readonly floorMoves = computed(() => ({ 1: this.floorTarget(1), [-1]: this.floorTarget(-1) }) as Record<1 | -1, Cell | null>);
  floorMove(dir: 1 | -1) { return this.floorMoves()[dir]; }
  private floorTarget(dir: 1 | -1): Cell | null {
    const u = this.selected(), s = this.view();
    if (!u || !s) return null;
    const m = getMap(s.mapId), to = m.floorOf(u.x, u.y, u.z) + dir;
    if (!this.floors().includes(to)) return null;
    const taken = new Set(Object.values(s.units).filter((o) => !o.dead && o.id !== u.id).map((o) => `${o.x},${o.y},${o.z ?? 0}`));
    for (let r = 0; r < Math.max(m.width, m.height); r++) for (let y = u.y - r; y <= u.y + r; y++) for (let x = u.x - r; x <= u.x + r; x++) {
      if (Math.max(Math.abs(x - u.x), Math.abs(y - u.y)) !== r) continue;
      const z = m.surfaceOn(x, y, to as Floor);
      if (z === null || (!z && !m.terrainAt(x, y).walk) || m.isExit(x, y) || taken.has(`${x},${y},${z}`)) continue;
      return z ? { x, y, z } : { x, y };
    }
    return null;
  }
  moveFloor(dir: 1 | -1) {
    const u = this.selected(), cell = this.floorMove(dir);
    if (!u || !cell) return;
    this.session.send({ type: 'debug', op: 'place', unitId: u.id, cell });
    this.setFloorView(getMap(this.view()!.mapId).floorOf(cell.x, cell.y, cell.z), cell); // the camera follows the figure there
  }
  readonly inspecting = signal<string | null>(null);
  inspect(u?:Unit | null) {
    this.inspecting.set(u?.id ?? null);
    this.board?.inspectUnit(u?.id);
  }
  readonly perf = signal({ fps: 0, calls: 0, tris: 0 });
  private boardQuality = this.settings.s.quality;
  private graphics = graphicsKey(this.settings.s);
  private boardColorblind = this.settings.s.colorblind;
  private boardVfx = this.settings.s.vfx;
  /** True while the board has keyboard focus and the cursor was moved: drives the spoken cell description. */
  readonly kbCursor = signal(false);

  /** The dungeon being shown: follows the snapshot, so campaigns switch maps. */
  get map() { return getMap(this.view()?.mapId ?? this.session.latest()?.mapId ?? CRYPT_MAP.id); }
  readonly barks = new Barks(() => this.settings.value());
  readonly heroIds = computed(() => { const s = this.view(); return s ? rosterOf(s) : []; });
  readonly plan = computed(() => { const s=this.view(); return s ? exploredPlan(s) : null; });
  locate(event: MouseEvent) {
    const svg = event.currentTarget as SVGSVGElement;
    const screen = svg.getScreenCTM();
    if (!screen) return;
    const p = new DOMPoint(event.clientX,event.clientY).matrixTransform(screen.inverse());
    const cell = this.plan()?.cells.find(c => c.x===Math.floor(p.x) && c.y===Math.floor(p.y));
    if(cell) void this.board?.focusOn(cell);
  }

  // ------------------------------------------------------------------ derived state
  readonly mine = computed(() => this.session.myHeroes(this.view()));
  readonly phase = computed(() => this.view()?.phase ?? 'heroes');
  readonly over = computed(() => this.phase() === 'victory' || this.phase() === 'defeat');
  /** The demonstration at the wheel, and whether it is the one playing now. */
  readonly attract = signal<AttractMode | null>(null);
  readonly autopilot = computed(() => this.attract()?.state() === 'auto');
  /** Which of the things in the river the party lets the current take in the Hollow's turn (encounter.ts: drift). */
  readonly current = computed(() => {
    const s = this.view(), left = s && !this.over() ? adrift(s, this.map) : [], enc = encounterOf(this.map);
    return left.length < 2 ? null : left.map((o) => ({ id: o.id, name: this.objName(o), marked: o.id === s!.marked, dud: !!(o.dud || (o.known && o.pool && o.holds !== enc?.pools?.[o.pool]?.[0])) }));
  });
  /** The bundle the pointer is on in that list, shown on the board. */
  readonly pointed = signal<string | null>(null);
  letGo(id: string) {
    const o = this.view()?.objects[id];
    if (o) void this.board?.focusOn(o);
    this.session.send({ type: 'mark', objectId: id });
  }
  /** On to the next section, once its ending has been read. */
  goOn() {
    const next = this.session.latest()?.mapId;
    if (next) this.session.opening.set(next); // a section reached in play opens with its cinematic too
    this.rebuildBoard();
  }
  readonly canAct = computed(() => this.phase() === 'heroes' && !this.busy() && !this.over() && !this.autopilot());

  readonly selected = computed<Unit | null>(() => {
    const s = this.view();
    if (!s) return null;
    const mine = this.mine();
    const browse = this.browsing();
    if (browse && mine.includes(browse) && s.units[browse]) return this.effective(s.units[browse]!,s);
    const marcher = this.marcher();
    if (marcher && this.picked() === marcher.id) return marcher;
    if (s.activeHeroId && mine.includes(s.activeHeroId)) return this.effective(s.units[s.activeHeroId]!, s);
    const p = this.picked();
    if (p && s.units[p] && mine.includes(p)) return this.effective(s.units[p]!, s);
    const ready = mine.map((h) => s.units[h]!).filter((u) => u && !u.activated && !u.downed);
    const next = ready.find((u) => this.inTurn().includes(u.id)) ?? ready[0]; // whoever's turn it is comes up first
    return next ? this.effective(next, s) : null;
  });

  /** My hero with steps given by the active one's feat (hold_the_line): it may walk out of turn. */
  readonly marcher = computed(() => { const s = this.view(); return this.mine().map((h) => s!.units[h]!).find((u) => u.march && u.march.by === s!.activeHeroId) ?? null; });
  /** Heroes whose turn it is by initiative (§5): allies in a row in the order share it. */
  readonly inTurn = computed(() => { const s = this.view(); return s?.order ? turnBlock(s) : s ? rosterOf(s) : []; });
  /** The turn bar: everyone in this round's order, shown once a monster is in it. */
  readonly turnBar = computed(() => {
    const s = this.view();
    if (!s?.order) return [];
    // while turns play back the table still shows the board as it was: the bar follows whoever is acting
    const acting = this.busy() ? this.presenterRef()?.acting() ?? null : null, at = acting ? s.order.indexOf(acting) : -1;
    const now = at >= 0 ? [acting] : this.phase() === 'heroes' ? this.inTurn() : [s.order[s.turn ?? 0]];
    const bar = s.order.map((id, i) => ({ id, i, unit: s.units[id]! })).filter((e) => e.unit && !e.unit.dead).map((e) => {
      const foe = e.unit.side === 'enemy', done = e.i < at || (foe ? e.i < (s.turn ?? 0) : e.unit.activated);
      return { ...e, foe, done, now: !done && now.includes(e.id), init: s.init?.[foe ? e.unit.defId : e.id] ?? 0 };
    });
    return bar.some((e) => e.foe) ? bar : [];
  });
  barClick(e: { id: string; foe: boolean; unit: Unit }) { if (e.foe) this.toggleFoe(e.unit.defId); else this.selectHero(e.id); }

  /** Those who fight for the heroes (levy.ts), and whether it is for me to order them now. */
  readonly guards = computed(() => { const s = this.view(); return s ? leviesOf(s) : []; });
  readonly post = computed(() => {
    const s = this.view(), by = s?.levy?.by;
    if (!s || !by || !this.canAct() || !levyOpen(s) || !this.mine().includes(by)) return null;
    return { by, begun: !!s.levy!.begun, waits: levyWaits(s), last: !!s.levy!.begun || levyLast(s) };
  });
  private readonly pickedGuard = signal<string | null>(null);
  /** The one in hand: the one picked and, once done, the next with something left; with nobody else to act, the first. */
  readonly guard = computed<Unit | null>(() => {
    const p = this.post(), left = p ? this.guards().filter((g) => g.ap > 0 || g.move > 0) : [], id = this.pickedGuard();
    return left.find((g) => g.id === id) ?? (id || p?.waits ? left[0] : null) ?? null;
  });
  /** Whoever a click on the board moves. */
  readonly mover = computed(() => this.guard() ?? this.selected());
  pickGuard(id: string) {
    if (!this.post()) { this.session.toast(t('guardsLater')); return; }
    this.cancel(); this.pickedGuard.set(id); this.mode.set({ kind: 'move' }); this.audio.play('click');
    const g = this.view()?.units[id]; if (g) void this.board?.focusOn(g);
  }
  dismissGuards() { const p = this.post(); if (p) { this.pickedGuard.set(null); this.send({ type: 'dismiss', heroId: p.by }); } }
  /** The gate the party holds (bulwark.ts): what is left of it and when the Hollow's next group comes. */
  readonly wall = computed(() => {
    const s = this.view(), def = bulwarkOf(this.map), st = s?.bulwark;
    if (!s || !def || !st) return null;
    const name = tc(`text:${this.map.def.id}/${def.name}`), wave = def.reserves?.marks.find((m) => m > (s.clock?.progress ?? 0));
    return { name: name[0]!.toUpperCase() + name.slice(1), hp: st.hp, max: st.max, pct: (st.hp / st.max) * 100, stage: 3 - bulwarkStage(st), shields: def.shields, wave: wave && wave - (s.clock?.progress ?? 0) };
  });
  private leafOf(o: MapObject) { return !!this.view()?.bulwark?.hp && !!bulwarkOf(this.map)?.gates.includes(o.id); }

  readonly selectedCanAct = computed(() => {
    const u = this.selected(), s = this.view();
    if (!u || !s || !this.canAct() || u.activated || u.downed || !this.inTurn().includes(u.id)) return false;
    if (s.activeHeroId && s.activeHeroId !== u.id) {
      if (this.inventoryOpen()) return false;
      const cur = s.units[s.activeHeroId]!;
      const startAp = hasStatus(cur, 'stunned') ? 1 : unitDef(cur).ap;
      if (!(cur.ap === startAp && cur.move === 0 && cur.usedThisActivation.every((x) => x === 'turn'))) return false;
    }
    return true;
  });
  /** A knocked-down hero of mine whose turn holds only Levantarse. */
  readonly canStand = computed(() => {
    const u = this.selected(), s = this.view();
    return !!u && !!s && this.canAct() && u.downed && !u.activated && (!s.activeHeroId || s.activeHeroId === u.id);
  });

  readonly blockingHero = computed(() => {
    const s = this.view(), u = this.selected();
    if (!s?.activeHeroId || !u || s.activeHeroId === u.id) return null;
    return s.units[s.activeHeroId] ?? null;
  });

  readonly reach = computed(() => {
    const u = this.selected(), s = this.view(), g = this.guard();
    if (g && s) return g.move > 0 ? computeReach(s, this.map, g, g.move) : null;
    if (!u || !s) return null;
    const marching = u === this.marcher();
    if (marching ? !this.canAct() : !this.selectedCanAct() || u.hidden) return null;
    const budget = marching ? u.march!.points : moveBudgetOf(u, s);
    if (budget <= 0) return null;
    const hero = s.units[u.id]!;
    return computeReach(s, this.map, hero, budget);
  });

  readonly reachCells = computed(() => {
    const r = this.reach(), u = this.mover(), s = this.view();
    if (!r || !u || !s) return [];
    return reachableCells(s, this.map, s.units[u.id]!, r);
  });

  private readonly order = signal<Record<string,string[]>>({});
  readonly abilities = computed(() => {
    const u = this.selected(), s = this.view();
    if (!u || !s) return [];
    const weapon = weaponCard(u.equipment.weapon);
    const deck = abilitiesOf(u).filter((id) => !ABILITIES[id]!.kind); // what acts by itself lies apart (standing)
    if (weapon) deck.push(weapon.id);
    const saved = this.order()[u.id] ?? [];
    const ids = [...saved.filter(id=>deck.includes(id)), ...deck.filter(id=>!saved.includes(id))];
    return ids.map((id, i) => {
      const a = ABILITIES[id]!;
      const fatigue = fatigueCostOf(u, a), cost = actionCostOf(u, a), need = unmet(s, this.map, u, a);
      let reason = '';
      if (!this.selectedCanAct()) reason = t('notAvailable');
      else if (a.heroic && u.heroicUsed) reason = t('usedThisRound');
      else if (need) reason = tm({ key: need, args: { ability: tc('ability:' + id) } }).replace(/\.$/, '');
      else if ((u.fatigue ?? 0) + fatigue > staminaOf(u)) reason = t('tooTired');
      else if (u.ap < cost) reason = t('notEnoughAp');
      else if (a.oncePerActivation !== false && u.usedThisActivation.includes(id)) reason = t('usedThisActivation');
      else if (!this.validTargets(a, u, s).length) reason = t('noValidTargets');
      const rank = u.upgrades?.filter(x => x === id).length ?? 0;
      return { a, rank, cost, dice: diceOf(s, attackDiceOf(u,a,s)), recharge: fatigue, key: i + 1, icon: a.weapon ? this.itemIcon(a.weapon) : ABILITY_ICON[id] ?? 'arcane', reason };
    });
  });

  /** Passives and reactions of the hero in hand. A reaction can be held back, for free, so it does not spend fatigue. */
  readonly standing = computed(() => {
    const u = this.selected(), s = this.view();
    if (!u || !s) return [];
    return abilitiesOf(u).map((id) => ABILITIES[id]!).filter((a) => a.kind).map((a) => {
      const held = !!u.held?.includes(a.id), spent = !!u.reacted?.includes(a.id), tired = (u.fatigue ?? 0) + (a.fatigue ?? 0) > staminaOf(u);
      const state = a.kind === 'passive' ? t('passiveHint') : held ? t('reactionOff') : spent ? t('reactionSpent') : tired ? `${t('tooTired')}.` : t('reactionOn');
      return { a, held, off: held || a.kind === 'reaction' && (spent || tired), state };
    });
  });
  toggleHold(id: string, held: boolean) { const u = this.selected(); if (u && this.canAct()) this.send({ type: 'hold', heroId: u.id, abilityId: id, on: !held }); }
  /** What the hero in hand carries for later: bonuses waiting for an attack, a defence or the next turn. */
  readonly marks = computed(() => {
    const u = this.selected(), s = this.view(), out: string[] = [];
    if (!u || !s) return out;
    if (u.edge) out.push(t('markEdge', { n: u.edge.damage }));
    if (u.angle) out.push(t('markAngle', { n: u.angle.damage, name: this.unitName(u.angle.foe) }));
    if (u.guard) out.push(t('markGuard', { n: u.guard.value }));
    if (u.saved) out.push(t('markSaved', { n: u.saved }));
    if (abilitiesOf(u).includes('gather_vestiges')) out.push(t('markVestiges', { n: vestigesOf(u) }));
    if (u.stance) out.push(t(`markStance_${u.stance}`));
    if (u.bond) out.push(t('markBond', { name: this.unitName(u.bond.to) }));
    return out;
  });
  /** Lasting marks on the cell under the cursor. */
  readonly zonesAt = computed(() => {
    const c = this.hover(), s = this.view();
    if (!c || !s?.zones) return [];
    return s.zones.filter((z) => zoneCells(s, this.map, z).some((p) => p.x === c.x && p.y === c.y))
      .map((z) => ({ id: z.id, card: Object.values(ABILITIES).find((a) => a.zone?.kind === z.kind)!.id, color: '#' + ZONES[z.kind].color.toString(16).padStart(6, '0'), by: this.unitName(z.by), until: z.until }));
  });

  readonly owners = computed(() => {
    const l = this.session.lobby();
    const s = this.view();
    const out: Record<string, string> = {};
    if (!s) return out;
    for (const h of rosterOf(s)) {
      const pid = s.owners[h];
      out[h] = this.session.mode() === 'local' ? '' : l?.players.find((p) => p.id === pid)?.nickname ?? '—';
    }
    return out;
  });

  readonly clockHint = computed(() => (({ round: 'clockRound', bossFree: 'clockBossFree', ritual: 'clockRitual', raid: 'clockRaid', rite: 'clockRite' } as const)[this.map.def.clock?.rule ?? 'round']));
  /** The siege's score: breaches let in and how each gate stands (MissionDef.siege). */
  readonly siege = computed(() => {
    const s = this.view(), d = this.map.def.mission?.siege;
    if (!s || !d) return null;
    const gates = (d.gates?.groups ?? []).map((g, i) => ({ name: tc(`gate:${s.mapId}/${i}`), shut: g.objects.some((id) => s.objects[id]?.state === 'closed'), lost: g.objects.every((id) => !s.objects[id]) }));
    const bell = this.map.def.objects?.find((o) => o.kind === 'bell')?.id;
    return { breach: s.escaped ?? 0, limit: d.breach?.limit ?? 0, gates, bell: bell && (s.objects[bell]?.state ?? 'lost') };
  });
  readonly objectiveText = computed(() => {
    const s = this.view();
    if (!s) return '';
    const def = this.map.def.objectives.find((o) => o.id === s.objective.id);
    return def ? `${tc(toldIn(`objective:${this.map.def.id}/${def.id}`, s.chapter))}${s.objective.total > 1 ? ` (${s.objective.progress}/${s.objective.total})` : ''}` : '';
  });

  /** Side objectives of the encounter and its pillars (encounter.ts). */
  readonly goals = computed(() => (encounterOf(this.map)?.goals ?? []).map((g) => ({ id: g.id, text: tc(`text:${this.map.def.id}/${g.text}`), n: this.view()?.goals?.[g.id] ?? 0, total: g.total ?? 1 })));
  /** How this level ended, in its own words, and what it leaves in the campaign (EncounterDef.outcomes, prizes; the chapter's reward). */
  readonly ending = computed(() => {
    const s = this.view(), end = this.over() && s ? endingOf(s, this.map) : null;
    if (!s || !end) return null;
    const won = s.phase === 'victory', id = s.firstMapId ?? s.mapId, told = (x?: string) => (x ? tc(`text:${this.map.def.id}/${x}`) : '');
    const pay = !this.campaignBook.atTable() ? undefined // only the book pays: a loose game must not announce it
      : this.campaignBook.books.flatMap((b) => b.places).find((p) => p.mapId === id)?.reward?.[won ? 'heroes' : 'hollow'];
    return {
      title: told(end.title), text: told(end.text), goals: end.goals.map((g) => ({ id: g.id, text: told(g.text), done: g.done })),
      prizes: !pay ? [] : [
        { text: t('prizeXp'), ours: true }, ...(won && pay.gold ? [{ text: t('prizeGold', { n: pay.gold }), ours: true }] : []), ...(!won && pay.xp ? [{ text: t('prizeHollow'), ours: false }] : []),
        ...(pay.relic ? [{ text: t(won ? 'prizeHeroes' : 'prizeLost', { relic: tc('item:' + pay.relic) }), ours: won }] : []),
        ...end.prizes.map((p) => ({ text: t(p.to === 'heroes' ? 'prizeHeroes' : 'prizeLost', { relic: tc('item:' + p.relic) }), ours: p.to === 'heroes' })),
      ],
    };
  });
  /** What climbs in this encounter (gauge.ts): how full, what waits along the way, and what its keeper is doing. */
  readonly gauges = computed(() => {
    const s = this.view();
    return !s ? [] : gaugesOf(this.map).flatMap((g) => {
      const st = s.gauges?.[g.id], by = g.keeper && Object.values(s.units).find((u) => u.defId === g.keeper!.by && !u.dead && u.awake), n = g.keeper ? keeperBreaks(s, g.keeper) : 0;
      if (!st) return [];
      const keeper = by?.temper ? t(({ channel: 'keeperChannel', overheat: 'keeperOverheat', exposed: 'keeperExposed' } as const)[by.temper.is], { name: this.name(by), n: Math.max(0, n - (by.temper.hurt ?? 0)), gain: g.keeper!.gain }) : null;
      return [{ id: g.id, name: tc(`text:${this.map.def.id}/${g.name}`), n: st.n, max: g.max, stage: gaugeStage(g, st.n), warned: !!st.warned || st.n >= g.max, pct: (st.n / g.max) * 100, keeper,
        marks: [...gaugeMarks(this.map, g.id).filter((m) => m < g.max), ...(g.warn ? [g.warn.at, g.warn.below] : [])].map((m) => (m / g.max) * 100),
        next: Math.max(0, (g.perRound ?? 0) + (g.perHero ?? 0) * Math.max(0, rosterOf(s).length - 2) - (st.ease ?? 0)), last: st.breaks !== undefined }];
    });
  });
  /** Houses on fire (blaze.ts): who is still inside, how far gone each is and what the Hollow's next step adds, as things stand. */
  readonly fires = computed(() => {
    const s = this.view(), def = blazeOf(this.map), st = s?.blaze;
    if (!s || !def || !st) return null;
    const next = blazeForecast(s, this.map), help = def.help && !st.helped && this.phase() === 'heroes' && !this.over() ? def.help : undefined, told = (id: string) => tc(`text:${this.map.def.id}/${id}`);
    return {
      buckets: st.buckets, total: def.buckets.length,
      sites: def.sites.map((b) => {
        const at = st.sites[b.id]!, name = told(b.name), more = next[b.id] ?? 0, worst = at.ruin + more >= b.limit;
        return { id: b.id, name: name[0]!.toUpperCase() + name.slice(1), left: at.left, ruin: at.ruin, max: b.limit, more, pct: (at.ruin / b.limit) * 100, out: !!at.out, stage: !at.left ? (at.out ? 0 : 3) : worst ? 3 : at.out ? 0 : 2,
          state: at.left ? (at.out ? 'fireLow' as const : 'fireHigh' as const) : at.out ? 'fireDone' as const : 'fireGone' as const, help: help && at.left && at.ruin ? { who: told(help.name), n: help.less } : undefined };
      }),
    };
  });
  /** Whether the hero in hand stands in a house on fire: what a bucket would do there. */
  readonly dousing = computed(() => { const s = this.view(), u = this.selected(), b = s?.blaze && u && !u.downed ? siteAt(s, this.map, u) : undefined; return b ? { ready: !!u!.bucket, last: !!s!.blaze!.sites[b.id]!.out, n: s!.blaze!.sites[b.id]!.left } : null; });
  douse() { const u = this.selected(); if (u && this.canPlayItem()) this.send({ type: 'douse', heroId: u.id }); }
  callHelp(site: string) { this.send({ type: 'help', site }); }
  /** Loads handed in, for the panel, and who has one on their back. */
  /** What a figure carries by hand, and whether a station has already settled it. */
  burden(u: Unit) {
    const c = cargoOf(this.map), o = u.carries ? this.view()?.objects[u.carries] : undefined;
    return c && o ? { stable: !!o.stable, label: !c.stations.length ? 'loadPlain' as const : o.stable ? 'loadStable' as const : 'loadRaw' as const, hint: t(!c.stations.length ? 'carriesPlain' : o.stable ? 'carriesStable' : 'carriesRaw', { what: tc(`text:${this.map.def.id}/${c.name}`) }) } : null;
  }
  readonly pillars = computed(() => { const s = this.view(), total = encounterOf(this.map)?.supports?.length ?? 0; return s && total ? { up: supportsLeft(s), total } : null; });
  readonly currentArea = computed(() => {
    const u = this.selected();
    const at = u?.hidden ?? u, a = at ? this.map.areaAt(at.x, at.y, at.z) : null;
    return a ? tc(`area:${this.map.def.id}/${a}`) : tc('map:' + this.map.def.id);
  });

  readonly log = computed(() => (this.view()?.log ?? []).slice(-40).reverse());

  /** Monster kinds in sight, for the rail under the party; clicking one lays its card on the table. */
  readonly foes = computed(() => {
    const out = new Map<string, { unit: Unit; counts: [number, number] }>();
    for (const u of Object.values(this.view()?.units ?? {})) {
      if (u.side !== 'enemy' || u.dead) continue;
      const f = out.get(u.defId) ?? { unit: u, counts: [0, 0] as [number, number] };
      f.counts[u.captain ? 1 : 0]++;
      out.set(u.defId, f);
    }
    return [...out.values()];
  });
  readonly foeCard = signal<string | null>(null);
  readonly foeShown = computed(() => this.foes().find((f) => f.unit.defId === this.foeCard()) ?? null);
  toggleFoe(id: string) { this.foeCard.update((v) => (v === id ? null : id)); }

  readonly hoverInfo = computed(() => {
    const c = this.hover(), s = this.view();
    if (!c || !s) return null;
    const unit = Object.values(s.units).find((u) => !u.dead && stands(u, c));
    const obj = Object.values(s.objects).find((o) => same(o, c) && (INTERACTABLE.has(o.kind) || o.kind === 'trap') && !(o.kind === 'load' && o.state !== 'closed'));
    const mark = s.marks?.find((m) => m.ability && m.cells.some((p) => p.x === c.x && p.y === c.y))?.ability;
    return { cell: c, unit, obj, mark };
  });

  /** The pools that would be thrown at the enemy under the pointer, before throwing them; with the odds, only under experimental dice. */
  readonly duel = computed(() => {
    const m = this.mode(), s = this.view(), u = this.mover(), foe = this.hoverInfo()?.unit;
    if (!s || !u || !foe || foe.side !== 'enemy' || m.kind === 'none' || m.kind === 'token') return null;
    const a = ABILITIES[m.kind === 'ability' ? m.abilityId : unitDef(u).basic];
    if (!a?.dice?.length || a.style === 'support' || !this.validTargets(a, u, s).some((x) => x.unitId === foe.id)) return null;
    const attack = diceOf(s, attackDiceOf(u, a, s)), defense = diceOf(s, defenseDiceOf(foe, u));
    const add = bonusOf(s, this.map, u, foe, a);
    const odds = profileOf(s).exactAi ? attackOdds(attack, defense, {
      need: Math.max(0, neededRange(aimFrom(s, this.map, u, foe, a), foe, a, this.map) - rangeBonusOf(s, this.map, u, a)), hp: foe.hp, ward: hasStatus(foe, 'shielded')?.value, bonus: add.damage, card: { ...a, pierce: (a.pierce ?? 0) + add.pierce },
    }) : null;
    return { ability: a.id, attack, defense, odds, perch: aimFrom(s, this.map, u, foe, a) !== u, push: a.special === 'knockback' ? pushPreview(s, u, foe) : null };
  });
  pushHint(p: NonNullable<ReturnType<typeof pushPreview>>) {
    return p.lava ? t('pushLava', { n: p.harm }) : p.levels > 0 && p.harm ? t('pushFalls', { m: Math.round(p.levels * 0.75), n: p.harm }) : p.harm ? t('pushHarm', { n: p.harm }) : t('pushBack');
  }
  pct(p: number) { return `${Math.round(p * 100)} %`; }
  readonly noHarmKey = noHarmKey;

  readonly pendingOthers = computed(() => {
    const s = this.view();
    if (!s) return 0;
    return rosterOf(s).filter((h) => { const u = s.units[h]; return u && !u.activated && !u.downed && s.owners[h] !== this.session.you(); }).length;
  });

  readonly bossFalls = computed(() => {
    const s = this.view() ?? {}, boss = this.map.def.enemies.find((x) => UNIT_DEFS[x.defId]?.boss)?.defId, id = boss && castFor(s, boss), name = id && nameFor(s, this.map.def, id);
    return name ? tm({ key: 'bossDefeatedGeneric', args: { unit: name } }) : id ? tc('boss.defeated:' + id) : '';
  });

  readonly stats = computed(() => {
    const s = this.view();
    if (!s) return [];
    return rosterOf(s).map((h) => ({ id: h, name: tc('unit:' + h), st: s.stats[h] ?? { damageDealt: 0, damageBlocked: 0, healing: 0, kills: 0, loot: 0 } }));
  });

  constructor() {
    this.portraits.ensure();
    afterNextRender(() => this.initBoard());
    // reacting to settings that can change live
    effect(() => {
      const st = this.settings.value();
      untracked(() => {
        this.board?.setGridVisible(st.showGrid);
        this.board?.setCutaway(st.cutawayWalls);
        if (this.board && (st.quality !== this.boardQuality || st.colorblind !== this.boardColorblind || st.vfx !== this.boardVfx || this.graphics !== graphicsKey(st))) this.rebuildBoard();
      });
    });
    // overlays follow selection, mode, hover and state
    effect(() => {
      this.view(); this.mode(); this.hover(); this.selected(); this.hoverAbility(); this.busy(); this.pointed();
      untracked(() => this.refreshOverlays());
    });
    effect(() => {
      const l = this.session.lobby();
      if (this.session.mode() === 'online' && l?.status === 'lobby') untracked(() => this.go.emit('lobby'));
      if (this.session.mode() === 'none') untracked(() => this.go.emit('menu'));
    });
    effect(() => { const covered = !!this.cinematic() && !this.film()?.leaving(); if (this.presenterRef()) this.board!.curtain = covered; }); // it fades out onto the live board
    effect(() => {
      const a = this.session.arrival(), film = !!this.cinematic();
      if (this.presenterRef()) untracked(() => void this.stageArrival(a, film));
    });
    effect(() => { if (this.panel() === 'none') this.throwButton()?.nativeElement.focus({ preventScroll: true }); }); // Space and Enter throw too
    if (this.session.demo()) this.startAttract();
    this.destroyRef.onDestroy(() => { this.barks.stop(); this.teardown(); });
  }

  // ------------------------------------------------------------------ demonstration
  private startAttract() {
    this.newAttract();
    const beat = setInterval(() => this.attract()?.tick(), 200), stop = new AbortController(), on = { capture: true, signal: stop.signal, passive: false };
    let swallow = false; // the touch that takes over does nothing else, down to its last event
    const input = (e: Event) => {
      const mode = this.attract();
      if (!mode || (e.target instanceof Element && e.target.closest('[data-demo]'))) return;
      const begins = e.type === 'pointerdown' || e.type === 'keydown' || e.type === 'wheel';
      if (begins && mode.touch()) { this.audio.unlock(); swallow = e.type !== 'wheel'; } else if (!begins && !swallow && mode.state() === 'manual') mode.touch();
      if (!swallow || e.type === 'wheel') return;
      e.stopImmediatePropagation(); e.preventDefault();
      if (e.type === 'pointerup' || e.type === 'pointercancel' || e.type === 'keyup') setTimeout(() => (swallow = false)); // after the click it brings
    };
    for (const type of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'mousedown', 'mouseup', 'click', 'dblclick', 'contextmenu', 'keydown', 'keyup', 'wheel']) window.addEventListener(type, input, on);
    this.destroyRef.onDestroy(() => { clearInterval(beat); stop.abort(); });
  }

  private newAttract() {
    this.attract.set(new AttractMode({
      latest: () => this.session.latest(), shown: () => this.view(), busy: () => this.busy() || !this.board,
      engaged: () => this.panel() !== 'none' || !!this.held() || this.inventoryOpen() || !!this.inspecting(),
      send: (c) => { if ('heroId' in c) this.picked.set(c.heroId); this.session.send(c); },
      restart: () => this.nextDemo(), recover: () => this.rebuildBoard(), mayResume: () => this.settings.s.demoResume, now: () => performance.now(),
    }, this.session.localSeed() ?? 0));
  }

  /** Another demonstration, with dice and strategy of its own. */
  nextDemo() {
    this.picked.set(null);
    this.session.startDemo();
    this.newAttract();
  }

  /** Development: everything a check of the mission needs to read, in one place. */
  report() {
    const s = this.session.latest(), a = this.attract(), info = this.board?.renderer.info;
    if (!s) return null;
    const units = Object.values(s.units).filter((u) => !u.dead), roots = this.map.def.mission?.roots?.defId, hearts = this.map.def.mission?.hearts?.defId;
    return {
      map: s.mapId, seed: this.session.localSeed(), round: s.round, phase: s.phase, clock: s.clock ?? null, activeHero: s.activeHeroId, objective: s.objective,
      units: units.map((u) => ({ id: u.id, kind: u.defId, side: u.side, x: u.x, y: u.y, hp: u.hp, maxHp: maxHpOf(u), ap: u.ap, downed: u.downed })),
      roots: units.filter((u) => u.defId === roots).map((u) => ({ x: u.x, y: u.y, hp: u.hp })), hearts: units.filter((u) => u.defId === hearts).length,
      mode: a ? a.state() : 'player', style: a?.style.id ?? null, goal: a?.goal() ?? null, sinceProgress: a ? Math.round(performance.now() - a.progressAt) / 1000 : null,
      orders: a?.orders ?? 0, reconsidered: a?.reconsidered ?? 0, recovered: a?.recovered ?? 0, busy: this.busy(), poses: this.board?.poses() ?? {},
      perf: info ? { fps: this.board!.fps, calls: info.render.calls, tris: info.render.triangles, geometries: info.memory.geometries, textures: info.memory.textures } : null,
    };
  }
  readonly reportText = signal('');

  private initBoard() {
    const st = this.settings.s;
    this.boardQuality = st.quality;
    this.graphics = graphicsKey(st);
    this.boardColorblind = st.colorblind;
    this.boardVfx = st.vfx;
    const cur = this.session.latest();
    this.board = new BoardRenderer(this.boardHost().nativeElement, {
      graphics: st,
      quality: st.quality, reducedMotion: st.reducedMotion, vfx: st.vfx, onFootfall: (id) => this.presenterRef()?.footfall(id), cameraShake: st.cameraShake, showGrid: st.showGrid, cutaway: st.cutawayWalls, colorblind: st.colorblind,
      onHover: (c) => this.hover.set(c),
      onClick: (c, b) => this.onCellClick(c, b),
      canDragUnits: () => this.dev && this.debugOpen() && this.session.debugAllowed(),
      onDropUnit: (unitId, cell) => this.session.send({ type: 'debug', op: 'place', unitId, cell }),
      onFloor: (f) => this.shownFloor.set(f),
    }, cur?.mapId ?? CRYPT_MAP.id);
    this.board.setFloorView(this.floorView());
    this.shownFloor.set(this.board.shownFloor);
    // test/debug hook only in development builds
    if (DEV) (window as unknown as { __aoth?: unknown }).__aoth = { board: this.board, game: this };
    this.board.onHoist = () => this.audio.play('hoist');
    this.tray ??= new DiceTray(this.trayCanvas().nativeElement, true);
    if (cur?.dice) void this.tray.preload(Object.values(profileOf(cur).swap));
    const p = new Presenter(this.board, this.tray, this.audio, () => this.settings.value(), this.barks, (id) => this.throwsFor(id));
    p.onLeft = () => this.goOn();
    this.updatesSub?.unsubscribe();
    this.updatesSub = this.session.updates$.subscribe((u) => {
      // a new expedition (play again, next campaign dungeon, retry) gets a fresh board; initBoard replays session.latest()
      if (p.leaving) return;
      const shown = p.view();
      if (shown && (shown.phase !== u.snapshot.phase || shown.mapId !== u.snapshot.mapId)) {
        this.browsing.set(null);
        this.endPull();
        this.stopDrag();
      }
      const ended = shown?.phase === 'victory' || shown?.phase === 'defeat';
      if (shown && !ended && u.events.some((e) => e.type === 'section')) { p.enqueue(u); return; }
      if (shown && shown.mapId !== u.snapshot.mapId && !this.session.demo()) this.session.opening.set(u.snapshot.mapId); // a section reached in play opens with its cinematic too
      if ((ended && u.snapshot.phase !== 'victory' && u.snapshot.phase !== 'defeat') || this.board?.map.def.id !== u.snapshot.mapId) { this.rebuildBoard(); return; }
      p.enqueue(u);
    });
    const coming = this.session.arrival();
    if (coming) this.board.holdArrival(coming.entries.map((e) => e.hero));
    if (cur) p.enqueue({ revision: cur.revision, events: [], snapshot: cur });
    this.presenterRef.set(p);
    let beat = 0;
    this.mirror = setInterval(() => {
      if (++beat % 3 === 0) this.presenterRef()?.heartbeat(beat / 3);
      if (this.board) { this.audio.setRoar(this.board.roar()); const ear = this.board.ear(); if (ear) this.audio.listen(ear); }
      if (this.board && this.debugOpen()) {
        const info = this.board.renderer.info.render;
        this.reportText.set(JSON.stringify(this.report(), (k, v) => (k === 'units' || k === 'poses' ? undefined : v), 1));
        this.perf.set({ fps: this.board.fps, calls: info.calls, tris: info.triangles });
      }
    }, 500);
    this.audio.outdoors(this.board?.sounds() ?? null, this.board?.deep);
    this.audio.startAmbience();
    this.audio.setMusic('explore');
  }
  private mirror: ReturnType<typeof setInterval> | null = null;

  /** My heroes, and whoever fights under their orders. The demonstration plays by itself, and without the animation there is nothing to throw. */
  private throwsFor(id: string) {
    const s = this.view(), by = s?.units[id]?.levy ? s.levy?.by : id;
    return !this.session.demo() && this.settings.s.diceSpeed !== 'skip' && !!by && this.mine().includes(by);
  }

  private staged?: { board: BoardRenderer; id: string; ready: Promise<void> };
  /** Loads the party's entrance on this board, tells the session, and plays it once every player is ready and the film is over. */
  private async stageArrival(a: Arrival | null, film: boolean) {
    const board = this.board!;
    if (!a) return board.endArrival();
    if (this.staged?.board !== board || this.staged.id !== a.id) {
      board.endArrival();
      board.holdArrival(a.entries.map((e) => e.hero));
      const place = this.map.def.environment ? 'open' : 'stone';
      this.audio.hall(place);
      this.staged = { board, id: a.id, ready: board.prepareArrival(a, (kind, at, late) => this.audio.arrival(kind, at, late, place)).catch((e) => console.warn('Arrival not shown', e)) };
    }
    if (film) return;
    await this.staged.ready;
    if (this.board !== board || this.session.arrival() !== a) return; // something newer took over meanwhile
    if (a.began === null) this.session.arrivalReady(this.settings.s.diceSpeed === 'skip');
    // alone at the table there is nobody to keep up with: a slow start must not swallow the first hero
    else void board.playArrival(...(this.session.mode() === 'online' ? [(performance.now() - a.began) / 1000, a.duration] as const : [0, 0] as const)).then(() => { if (this.board === board) this.session.arrivalOver(a.id); });
  }
  skipArrival() { this.session.arrivalReady(true); }

  private rebuildBoard() {
    if (!this.board) return;
    this.board.dispose();
    if (this.mirror) clearInterval(this.mirror);
    this.board = null;
    this.initBoard();
  }

  private teardown() {
    this.updatesSub?.unsubscribe();
    if (this.mirror) clearInterval(this.mirror);
    this.audio.setRoar({ level: 0, pan: 0 });
    this.board?.dispose();
    this.tray?.dispose();
    this.audio.setMusic('none');
  }

  // ------------------------------------------------------------------ helpers
  private effective(u: Unit, s: GameState): Unit {
    if (s.activeHeroId === u.id || u.activated) return u;
    return { ...u, ap: unitDef(u).ap, move: 0, usedThisActivation: [] };
  }

  private validTargets(a: AbilityDef, u: Unit, s: GameState): Target[] {
    const out: Target[] = [];
    const ok = (tg: Target) => { try { validateAbility(s, this.map, u, a, tg); return true; } catch { return false; } };
    if (a.targeting === 'self') return ok({}) ? [{}] : [];
    if (a.targeting === 'enemy' || a.targeting === 'ally' || a.targeting === 'allyOrSelf') {
      for (const x of Object.values(s.units)) if (!x.dead && ok({ unitId: x.id })) out.push({ unitId: x.id });
      return out;
    }
    const reach=abilityRange(u,a), o=u.hidden ?? u;
    for (let y = Math.max(0, o.y - reach); y <= Math.min(this.map.height - 1, o.y + reach); y++)
      for (let x = Math.max(0, o.x - reach); x <= Math.min(this.map.width - 1, o.x + reach); x++)
        if (ok({ cell: { x, y } })) out.push({ cell: { x, y } });
    return out;
  }

  private overlayKind(a: AbilityDef): OverlayKind {
    return a.hint === 'attack' ? 'attack' : a.hint === 'magic' ? 'magic' : a.hint === 'heal' ? 'heal' : a.hint === 'buff' ? 'buff' : 'reach';
  }

  private refreshOverlays() {
    const b = this.board, s = this.view(), u = this.mover(), g = this.guard();
    if (!b || !s) return;
    const pal = b.palette;
    b.setSelected(u && (g || this.selectedCanAct()) ? u.id : null);
    const cells: { cell: Cell; kind: OverlayKind }[] = [];
    const hl = new Map<string, number>();
    let path: Cell[] | null = null;
    // hazards are always shown: detected traps (telegraphs have their own markers)
    for (const o of Object.values(s.objects)) if (o.kind === 'trap' && o.state === 'armed') cells.push({ cell: o, kind: 'hazard' });
    for (const id of new Set([s.marked, this.pointed()])) { const o = id && s.objects[id]; if (o) cells.push({ cell: o, kind: 'magic' }); } // what the river is to take
    const m = this.mode();
    const previewAbility = this.hoverAbility() ?? (m.kind === 'ability' ? m.abilityId : null);
    if (u && m.kind==='token' && handUse(u,m.id) && !previewAbility) {
      const e = handUse(u,m.id)!.e, kind: OverlayKind = e.to==='foe' || e.to==='blast' ? 'attack' : e.to==='spot' ? 'reach' : 'heal', h = this.hover();
      for (const tg of this.spots(m.id)) {
        const at = tg.unitId ? s.units[tg.unitId]! : tg.cell!;
        cells.push({cell:at, kind});
        if (tg.unitId) hl.set(tg.unitId, kind==='attack' ? pal.attack : pal.heal);
      }
      if (h && e.to==='blast' && cells.some(c => c.cell.x===h.x && c.cell.y===h.y)) for (const c of areaCells(this.map,h,e.radius ?? 0)) cells.push({cell:c, kind:'target'});
    } else if (u && m.kind==='token' && !previewAbility) {
      for (const target of Object.values(s.units)) if (this.acceptsToken(m.id,u,target)) {
        cells.push({cell:target, kind:'heal'});
        hl.set(target.id,pal.heal);
      }
    } else if (u && this.canAct() && previewAbility) {
      const a = ABILITIES[previewAbility]!;
      const kind = this.overlayKind(a);
      const targets = this.validTargets(a, u, s);
      if (a.targeting==='self') hl.set(u.id,pal.buff);
      for (const tg of targets) {
        if (tg.unitId) { const x = s.units[tg.unitId]!; cells.push({ cell: x, kind }); hl.set(x.id, kind === 'attack' ? pal.attack : kind === 'magic' ? pal.magic : pal.heal); }
        else if (tg.cell) cells.push({ cell: tg.cell, kind });
      }
      if (a.targeting === 'self' && a.radius) for (const c of areaCells(this.map, u, a.radius)) cells.push({ cell: c, kind });
      const h = this.hover();
      if (m.kind === 'ability' && h && a.radius !== undefined && (a.targeting === 'area' || a.targeting === 'cell') && targets.some((tg) => tg.cell && same(tg.cell, h))) {
        for (const c of areaCells(this.map, h, a.radius)) cells.push({ cell: c, kind: 'target' });
      }
    } else if (u && m.kind === 'move' && (g || this.selectedCanAct() || this.reach())) {
      for (const c of this.reachCells()) cells.push({ cell: c, kind: 'reach' });
      const h = this.hover(), r = this.reach();
      if (h && r && !same(h, u)) path = pathFromReach(this.map, r, h);
      // basic attack targets in reach of the default attack
      const basic = ABILITIES[unitDef(u).basic];
      if (basic && (g ? g.ap > 0 : this.selectedCanAct())) for (const tg of this.validTargets(basic, u, s)) if (tg.unitId) hl.set(tg.unitId, pal.attack);
    }
    const push = this.duel()?.push, foe = this.hoverInfo()?.unit;
    if (push && foe && !same(push.to, foe)) { cells.push({ cell: push.to, kind: 'target' }); path = [foe, push.to]; } // where it would land
    b.setOverlay(cells);
    b.setPath(path);
    b.setUnitHighlights(hl);
  }

  // ------------------------------------------------------------------ input
  private send(cmd: Parameters<SessionService['send']>[0]) {
    this.audio.play('click');
    this.session.send(cmd);
  }

  readonly held = signal<{id:string; x:number; y:number; art:boolean; label:string; icon:string; item?:string} | null>(null);
  readonly recipients = computed(() => {
    const m=this.mode(), u=this.selected(), s=this.view();
    const ids = new Set<string>();
    if (!u || !s || !this.selectedCanAct()) return ids;
    if (m.kind==='token' && handUse(u,m.id)) for (const tg of this.spots(m.id)) { if (tg.unitId) ids.add(tg.unitId); }
    else if (m.kind==='token') {
      for (const target of Object.values(s.units)) if (this.acceptsToken(m.id,u,target)) ids.add(target.id);
    } else if (m.kind==='ability') {
      const a=ABILITIES[m.abilityId];
      if (a && ['self','ally','allyOrSelf'].includes(a.targeting)) {
        for (const tg of this.validTargets(a,u,s)) ids.add(tg.unitId ?? u.id);
      }
    }
    return ids;
  });
  readonly shield = computed(() => {
    const u = this.tableHero();
    return u ? hasStatus(u,'shielded')?.value ?? 0 : 0;
  });
  private origin?: {hero:string; id:string; gear?:string; worn:boolean; pointer:number; x:number; y:number; revision:number; mode:Mode};
  readonly pack = computed(() => {
    const ids = this.selected()?.inventory ?? [];
    return [...new Set(ids)].map(id => ({id, item: ITEMS[id]!, count: ids.filter(x=>x===id).length}));
  });
  readonly consumables = computed(() => this.pack().filter(card => card.item.kind==='consumable' && (!!card.item.use || !!handUse(this.selected()!,card.id)))); // passive ones (oil flask) are not drunk
  itemAction(id:string) {
    const skill=ITEMS[id]?.classSkill;
    return skill ? ABILITIES[skill] : weaponCard(id);
  }
  itemArt(id:string) { return illustrationOf(id); }
  /** The card of a catalogue weapon shows its weapon. */
  weaponOf(id:string) { return ABILITIES[id]?.weapon; }
  /** Where an item with a use of its own (docs/OBJETOS.md) can be used now: the engine's own answer. */
  private spots(id:string): UseTarget[] {
    const u=this.selected(), s=this.view();
    return u && s && this.selectedCanAct() && !this.blockingHero() ? useTargets(s,this.map,u,id) : [];
  }
  hasUse(id:string) { const u=this.selected(); return !!u && !!handUse(u,id); }
  canUse(id:string) { return this.hasUse(id) ? this.spots(id).length>0 : this.canPlayItem(); }
  /** The word on its button, with what the use costs. */
  useLabel(id:string) {
    const u=this.selected(), use=u && handUse(u,id), c=use ? use.e.cost : undefined;
    return use ? [t('use'),...(c?.ap ? [`${c.ap} ${t('ap')}`] : []),...(c?.fatigue ? [t('costFatigue',{n:c.fatigue})] : []),...(c?.hp ? [t('costHp',{n:c.hp})] : [])].join(' · ') : `${t('playCard')} · 1 ${t('ap')}`;
  }
  /** Why it cannot be used now. */
  useNote(id:string) {
    const u=this.selected(), s=this.view();
    if (!u || !s || !this.selectedCanAct() || !this.hasUse(id) || this.canUse(id)) return '';
    const why=useBlock(s,this.map,u,id,{});
    return tm({key: !why || why==='pickEnemy' || why==='pickAlly' || why==='pickCell' ? 'itemNoUse' : why, args:{item:ref.item(id)}});
  }
  wearNote(id:string) { const u=this.selected(); return u ? wearText(u.defId,u.equipment,id) : ''; }
  useItem(id:string) {
    const u=this.selected(), spots=this.spots(id);
    if (!u || !spots.length) { this.session.toast(this.useNote(id) || t('noValidTargets')); return; }
    this.browsing.set(null);
    if (!spots[0]!.unitId && !spots[0]!.cell) { this.send({type:'useItem',heroId:u.id,itemId:id}); return; }
    this.mode.set({kind:'token',id});
    this.hoverAbility.set(null);
  }
  /** Card being read in full, beside what is worn in its place. */
  readonly peek = signal<string|null>(null);
  readonly peekWorn = computed(() => {
    const id=this.peek(), u=this.selected(), slot=id && ITEMS[id]?.slot;
    if (!u || !slot || Object.values(u.equipment).includes(id)) return null;
    return slot==='trinket' ? (u.equipment.trinket2 ? u.equipment.trinket ?? null : null) : u.equipment[slot] ?? null;
  });
  readonly abilitiesOf = abilitiesOf;
  readonly abilityRange = abilityRange;
  readonly canPlayItem = computed(() => this.selectedCanAct() && !this.blockingHero() && !!this.selected()?.ap);
  readonly canManage = computed(() => !this.busy() && this.phase()==='heroes');
  readonly draggingGear = computed(() => !!this.held() && !!this.origin?.gear);
  readonly gearSlot = computed(() => {
    const gear = this.held() && this.origin?.gear;
    return gear && !this.origin?.worn ? ITEMS[gear]?.slot : undefined;
  });
  beginPull(e:PointerEvent, sheet:HTMLElement) {
    if (e.button!==0 || !e.isPrimary || this.origin || !this.canManage()) return;
    this.suppressRollClick=false;
    this.pull={pointer:e.pointerId,y:e.clientY,travel:Math.max(1,sheet.getBoundingClientRect().height),start:Number(this.inventoryOpen())};
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  }
  movePull(e:PointerEvent) {
    const p=this.pull;
    if (!p || e.pointerId!==p.pointer) return;
    const delta=p.y-e.clientY;
    if (Math.abs(delta)<5 && this.roll()===null) return;
    this.suppressRollClick=true;
    this.roll.set(Math.min(1,Math.max(0,p.start+delta/p.travel)));
  }
  endPull(e?:PointerEvent) {
    const p=this.pull;
    if (!p || (e && e.pointerId!==p.pointer)) return;
    this.pull=undefined;
    const progress=this.roll();
    this.roll.set(null);
    if (e?.type==='pointerup' && progress!==null && Math.abs(progress-p.start)>.22) this.toggleInventory();
  }
  clickRoll(e:MouseEvent) {
    if (!e.detail || !this.suppressRollClick) this.toggleInventory();
    this.suppressRollClick=false;
  }
  toggleInventory() {
    if (!this.canManage()) return;
    this.endPull();
    this.stopDrag();
    this.clearTarget();
    this.peek.set(null);
    this.browsing.set(this.browsing() ? null : this.selected()?.id ?? this.mine()[0] ?? null);
    this.audio.play('parchment');
  }
  browseHero(id: string) {
    if (!this.mine().includes(id)) return;
    this.stopDrag();
    this.clearTarget();
    if (this.inventoryOpen()) this.browsing.set(id);
    if (!this.view()?.activeHeroId || this.marcher()?.id === id || this.selected() === this.marcher()) this.picked.set(id);
  }
  private clearTarget() {
    this.mode.set({kind:'move'});
    this.hoverAbility.set(null);
    this.hover.set(null);
  }
  playItem(id: string) {
    if (this.hasUse(id)) { this.useItem(id); return; }
    if (!this.canPlayItem()) return;
    const action = this.itemAction(id);
    if (action) this.pickAbility(action.id);
    else if (ITEMS[id]?.kind==='consumable') this.armToken(id);
  }
  changeGear(itemId: string, remove: boolean) {
    const u = this.selected(), slot = ITEMS[itemId]?.slot;
    if (!u || !slot || !this.canManage()) return;
    this.clearTarget();
    const at = (Object.keys(u.equipment) as EquipSlot[]).find(k => u.equipment[k]===itemId);
    if (remove && at) this.send({type:'unequip',heroId:u.id,slot:at});
    if (!remove && u.inventory.includes(itemId)) this.send({type:'equip',heroId:u.id,itemId});
  }
  availableMove(u:Unit) { return this.reach() ? u.move + (u.ap ? movementOf(u,this.view()!) : 0) : 0; }

  private acceptsToken(id:string, u:Unit, target:Unit) {
    if (!this.selectedCanAct() || !u.ap || target.side!=='hero' || target.dead || distance(this.map,u,target)>1) return false;
    if (id==='revive') return target.downed;
    return canApplyItem(u,id,target);
  }

  armToken(id:string) {
    if (!this.selectedCanAct() || !this.selected()?.ap) { this.session.toast(t('notEnoughAp')); return; }
    this.browsing.set(null);
    this.mode.set({kind:'token',id});
    this.hoverAbility.set(null);
  }

  startDrag(e:PointerEvent) {
    if (e.button!==0 || !e.isPrimary || this.origin || this.pull) return;
    const el=(e.target as Element).closest<HTMLElement>('[data-piece]');
    const id=el?.dataset['piece'], u=this.selected(), s=this.view();
    const gear=el?.dataset['gear'];
    if (!id || el?.matches(':disabled') || !s || !u || this.panel()!=='none') return;
    if (gear ? !this.canManage() : !this.selectedCanAct() || !!this.blockingHero()) return;
    this.origin={hero:u.id,id,gear,worn:!!el?.closest('[data-slot]'),pointer:e.pointerId,x:e.clientX,y:e.clientY,revision:s.revision,mode:this.mode()};
    el!.setPointerCapture(e.pointerId);
  }

  private destination(e:PointerEvent) {
    const over=document.elementFromPoint(e.clientX,e.clientY);
    const hero=over?.closest<HTMLElement>('[data-hero]')?.dataset['hero'];
    if (hero) return this.unit(hero) ?? null;
    return over===this.board?.renderer.domElement ? this.board?.pick(e) ?? null : null;
  }

  drag(e:PointerEvent) {
    const p=this.origin;
    if (!p || e.pointerId!==p.pointer || (!this.held() && Math.hypot(e.clientX-p.x,e.clientY-p.y)<6)) return;
    const id=p.id, skill=ABILITIES[id], item=ITEMS[id];
    if (!this.held()) {
      // Capture on the tray so releasing a dragged self-cast never clicks its original button.
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      this.hoverAbility.set(null);
      this.mode.set(p.gear && (!skill || !this.canPlayItem()) ? {kind:'none'} :
        skill ? {kind:'ability',abilityId:id} : id==='move' || id==='stamina' ? {kind:'move'} : {kind:'token',id});
    }
    const label=skill ? this.abilityName(id) : item ? tc('item:'+id) : t(id==='revive'?'reviveToken':id==='stamina'?'stamina':'move');
    this.held.set({id:this.itemArt(skill?.weapon ?? id),x:e.clientX,y:e.clientY,label,item:item ? id : skill?.weapon,art:!!(skill||item),icon:id==='revive'?'heart':id==='move'?'move':'hourglass'});
    this.hover.set(this.destination(e));
  }

  stopDrag(e?:PointerEvent) {
    const p=this.origin;
    if (!p || (e && e.pointerId!==p.pointer)) return;
    this.origin=undefined;
    if (!this.held()) return;
    this.held.set(null);
    this.hoverAbility.set(null);
    this.hover.set(null);
    this.mode.set(p.mode);
    if (!e || e.type!=='pointerup' || p.hero!==this.selected()?.id || p.revision!==this.view()?.revision || this.panel()!=='none') return;
    const over = document.elementFromPoint(e.clientX,e.clientY);
    if (p.gear) {
      const slot = over?.closest<HTMLElement>('[data-slot]')?.dataset['slot'];
      if (p.worn && over?.closest('[data-pack]')) { this.changeGear(p.gear,true); return; }
      if (!p.worn && slot && ITEMS[p.gear]?.slot===slot.replace('2','')) { this.changeGear(p.gear,false); return; }
      if (!p.worn || !ABILITIES[p.id] || !this.canPlayItem()) return;
    }
    const other = over?.closest<HTMLElement>('.hand .act')?.dataset['piece'];
    if (!p.gear && other && other!==p.id) {
      const cards = this.abilities().map(row=>row.a.id);
      const from=cards.indexOf(p.id), to=cards.indexOf(other);
      if (from>=0 && to>=0) {
        cards[from]=other;
        cards[to]=p.id;
        this.order.update(order=>({...order,[p.hero]:cards}));
        this.audio.play('click');
        return;
      }
    }
    const cell=this.destination(e);
    if (cell) this.dropAt(p.id,cell);
  }

  private dropAt(id:string, cell:Cell) {
    const u=this.selected(), s=this.view();
    if (!u || !s || !this.selectedCanAct()) return;
    const unit=Object.values(s.units).find(x=>!x.dead && stands(x,cell));
    const skill=this.abilities().find(row=>row.a.id===id);
    this.mode.set({kind:'move'});
    if (skill && !skill.reason) {
      const target=this.validTargets(skill.a,u,s).find(tg=>tg.unitId ? tg.unitId===unit?.id : tg.cell ? same(tg.cell,cell) : same(u,cell));
      if (target && skill.a.special==='two_targets' && this.validTargets(skill.a,u,s).length>1) { this.mode.set({kind:'ability',abilityId:id,first:target.unitId}); this.audio.play('click'); this.session.toast(t('pickSecond')); return; }
      if (target) { this.browsing.set(null); this.send({type:'ability',heroId:u.id,abilityId:id,target}); return; }
    } else if (id==='move' || id==='stamina') {
      if (!unit && this.reachCells().some(c=>same(c,cell))) {if (this.daresTo(u,cell)) this.send({type:'move',heroId:u.id,to:{x:cell.x,y:cell.y,z:cell.z}});return;}
      if (id==='stamina' && u.ap && unit?.side==='enemy') {this.onCellClick(cell,0);return;}
    } else if (this.hasUse(id)) {
      const spot=this.spots(id).find(tg => tg.unitId ? tg.unitId===unit?.id : tg.cell ? same(tg.cell,cell) : same(u,cell));
      if (spot) { this.browsing.set(null); this.send({type:'useItem',heroId:u.id,itemId:id,...(spot.unitId ? {targetId:spot.unitId} : {}),...(spot.cell ? {cell:spot.cell} : {})}); return; }
    } else if (unit && this.acceptsToken(id,u,unit)) {
      this.browsing.set(null);
      if (id==='revive') this.send({type:'revive',heroId:u.id,targetId:unit.id});
      else this.send({type:'useItem',heroId:u.id,itemId:id,targetId:unit.id});
      return;
    }
    this.audio.play('error');
    this.session.toast(skill?.reason || t('invalidDrop'));
  }

  onCellClick(c: Cell, button: number) {
    this.audio.unlock();
    const s = this.view(), u = this.selected();
    if (this.panel() === 'pickWounded') { const o = this.woundedChoices().find((w) => w.x === c.x && w.y === c.y); if (o) this.endActivation(true, o.id); return; }
    if (!s || this.panel()!=='none') return;
    if (button === 2) { this.cancel(); return; }
    if (this.inventoryOpen() && this.mode().kind==='move') {
      const hero = this.mine().find(id=>s.units[id] && same(s.units[id],c));
      if (hero) this.browseHero(hero);
      else this.toggleInventory();
      return;
    }
    const unitHere = Object.values(s.units).find((x) => !x.dead && stands(x, c));
    const active=this.mode();
    if (active.kind==='token') { this.dropAt(active.id,c); return; }
    // those who fight for the heroes: picked by clicking them, and then the square or the foe
    if (unitHere?.levy && active.kind === 'move' && this.post()) { this.pickGuard(unitHere.id); return; }
    const g = this.guard();
    if (g && active.kind === 'move' && !(unitHere && this.mine().includes(unitHere.id))) {
      const heroId = this.post()!.by, r = this.reach();
      if (unitHere?.side === 'enemy' ? g.ap > 0 && this.validTargets(ABILITIES[unitDef(g).basic]!, g, s).some((x) => x.unitId === unitHere.id) : !unitHere && r && pathFromReach(this.map, r, c)) {
        this.pickedGuard.set(g.id); this.send({ type: 'order', heroId, unitId: g.id, ...(unitHere ? { targetId: unitHere.id } : { to: { x: c.x, y: c.y, ...(c.z ? { z: c.z } : {}) } }) });
      } else { this.audio.play('error'); this.session.toast(t(unitHere ? (g.ap ? 'outOfReach' : 'guardShot') : 'guardsHint')); }
      return;
    }
    // selecting one of my heroes
    if (unitHere && this.mine().includes(unitHere.id) && this.mode().kind !== 'ability') {
      this.pickedGuard.set(null);
      if (unitHere.id !== u?.id) { this.picked.set(unitHere.id); this.mode.set({ kind: 'move' }); this.board?.play(unitHere.id, 'select'); this.audio.play('click'); return; }
    }
    if (!u || !this.canAct()) return;
    const m = this.mode();
    if (m.kind === 'ability') {
      const a = ABILITIES[m.abilityId]!;
      const tg = this.validTargets(a, u, s).find((x) => (x.unitId && unitHere && x.unitId === unitHere.id) || (x.cell && same(x.cell, c)));
      if (!tg) { this.audio.play('error'); this.session.toast(t('invalidTargetFor', { name: tc('ability:' + a.id) })); return; }
      if (a.special === 'two_targets') {
        // first click marks one name, the second the other; the same enemy twice leaves the second to the nearest
        if (!m.first && this.validTargets(a, u, s).length > 1) { this.mode.set({ ...m, first: tg.unitId }); this.audio.play('click'); this.session.toast(t('pickSecond')); return; }
        const first = m.first ?? tg.unitId!;
        this.send({ type: 'ability', heroId: u.id, abilityId: a.id, target: { unitId: first, ...(tg.unitId !== first ? { second: tg.unitId } : {}) } });
      } else this.send({ type: 'ability', heroId: u.id, abilityId: a.id, target: tg });
      this.mode.set({ kind: 'move' });
      return;
    }
    if (u === this.marcher()) {
      if (this.reachCells().some((x) => same(x, c))) this.send({ type: 'move', heroId: u.id, to: c });
      else this.audio.play('error');
      return;
    }
    if (!this.selectedCanAct()) {
      const bh = this.blockingHero();
      if (bh) this.session.toast(t('finishFirst', { name: this.name(bh) }));
      return;
    }
    // basic attack on enemy
    if (unitHere && unitHere.side === 'enemy') {
      const basic = ABILITIES[unitDef(u).basic]!;
      if (this.validTargets(basic, u, s).some((x) => x.unitId === unitHere.id)) { this.send({ type: 'ability', heroId: u.id, abilityId: basic.id, target: { unitId: unitHere.id } }); return; }
      this.audio.play('error');
      this.session.toast(t('outOfReach'));
      return;
    }
    // revive a downed ally
    if (unitHere && unitHere.side === 'hero' && unitHere.downed && distance(this.map, u, unitHere) <= 1) { this.send({ type: 'revive', heroId: u.id, targetId: unitHere.id }); return; }
    // interact with objects
    const obj = Object.values(s.objects).find((o) => same(o, c) && INTERACTABLE.has(o.kind) && o.kind !== 'lift' && !(o.kind === 'load' && o.state !== 'closed'));
    if (obj && this.objectActionable(obj)) {
      if (distance(this.map, u, obj) <= 1 && obj.kind === 'fissure') { this.fissure.set(obj); this.panel.set('fissure'); return; }
      if (distance(this.map, u, obj) <= 1) { this.send({ type: 'interact', heroId: u.id, objectId: obj.id }); return; }
    }
    // move
    const r = this.reach();
    if (r && !same(c, u) && !unitHere && pathFromReach(this.map, r, c)) { if (this.daresTo(u, c)) this.send({ type: 'move', heroId: u.id, to: c }); return; }
    if (obj) { this.session.toast(t('moveCloser', { obj: this.objName(obj) })); return; }
    this.audio.play('error');
  }

  /** The way across something that hurts, or over a leap that may fail, is asked about first: the same square again is the yes. */
  private dared = '';
  private daresTo(u: Unit, c: Cell): boolean {
    if (!this.reach()?.get(reachKey(this.map, c))?.hazards) return true;
    const key = `${u.id} ${c.x},${c.y},${c.z ?? 0} ${this.view()!.revision}`;
    if (this.dared === key) return true;
    const r = this.reach()!, way = pathFromReach(this.map, r, c), drop = way?.map((p, i) => (i ? linkBetween(this.map, way[i - 1]!, p)?.fall : 0)).find((n) => n);
    this.dared = key; this.audio.play('click'); this.session.toast(drop ? t('jumpTwice', { n: drop }) : t('dareTwice'));
    return false;
  }

  objectActionable(o: MapObject) {
    switch (o.kind) {
      case 'door': case 'chest': case 'trapped_chest': case 'sarcophagus': return o.state === 'closed';
      case 'barrel': return o.state === 'intact';
      case 'shrine': return o.state === 'ready';
      case 'lever': case 'bell': return o.state === 'idle';
      case 'seal': return o.state === 'inactive';
      case 'gate': return o.state === 'closed' && !this.leafOf(o);
      case 'loot': return o.state !== 'taken';
      case 'fissure': return o.state === 'active';
      case 'cache': { // a machine that takes loads wants one in the hand; an idle one says so itself
        const c = cargoOf(this.map);
        return o.state === 'closed' && (!(c && (handIns(c).includes(o.id) || c.stations.includes(o.id))) || cargoGoal(this.view()!, this.map, this.selected()!).includes(o.id));
      }
      case 'load': return o.state === 'closed' && !this.selected()?.carries;
      case 'support': return o.state !== 'fallen' && o.hp! < o.maxHp!;
      case 'token': return (this.selected()?.tokens?.length ?? 0) < tokensOf(this.map)!.most;
      default: return false;
    }
  }

  /** What the alarm bell does and, if its floor is due to collapse, when that is. */
  bellHint(): string {
    const at = this.map.def.objects?.find((o) => o.kind === 'bell'), events = this.map.def.mission?.events ?? [];
    const does = events.filter((e) => e.when.object?.id === at?.id).flatMap((e) => e.effects.map((f) => f.type));
    const falls = events.find((e) => e.effects.some((f) => f.type === 'collapse' && f.cells.some((c) => c.x === at?.x && c.y === at.y && c.z === at.z)))?.when.clock;
    return [t('bellHint'), does.includes('hold') && t('bellHolds'), does.includes('stun') && t('bellStuns'), falls && t('bellFalls', { n: falls })].filter(Boolean).join(' ');
  }

  objectHint(o: MapObject): string {
    if (o.kind === 'trap') return t('trapHint');
    if (this.leafOf(o)) { const w = this.wall()!; return t('bulwarkHint', { hp: w.hp, max: w.max, n: w.shields }); }
    if (o.kind === 'token') return t(this.objectActionable(o) ? 'hoodHint' : 'hoodsFull', { n: tokensOf(this.map)!.most });
    if (o.kind === 'support') return t(this.objectActionable(o) ? 'supportHint' : 'supportState', { n: o.hp ?? 0, total: o.maxHp ?? 0 });
    if (o.kind === 'load') return t(!this.objectActionable(o) ? 'loadHands' : o.scorched ? 'loadScorchedHint' : 'loadHint');
    if (o.kind === 'lift') return t(o.state === 'closed' ? 'liftHint' : 'liftRuns');
    if (o.state === 'resting') return t('restingHint', { n: o.until! - this.view()!.round });
    const cargo = o.kind === 'cache' ? cargoOf(this.map) : undefined;
    if (cargo && handIns(cargo).includes(o.id)) return t(cargo.stations.length ? 'terminalHint' : 'arkHint', { what: tc(`text:${this.map.def.id}/${cargo.name}`), n: cargoCount(this.view()!, 'out'), total: cargo.at.length });
    if (cargo?.stations.includes(o.id)) return t('stationHint', { what: tc(`text:${this.map.def.id}/${cargo.name}`) });
    if (o.kind === 'cache' && this.objectActionable(o)) {
      const enc = encounterOf(this.map), def = enc?.props?.find((p) => p.id === o.id);
      if (o.dud || (o.known && o.pool && o.holds !== enc?.pools?.[o.pool]?.[0])) return t('cacheRuledOut');
      if (def?.needs && !this.selected()?.inventory.includes(def.needs)) return t('cacheNeeds', { item: tc('item:' + def.needs) });
      return def?.test ? t('cacheTest', { attr: this.attrName(def.test) }) : t('cacheHint');
    }
    if (!this.objectActionable(o)) return o.kind === 'door' || o.kind === 'gate' ? t('open') : t('alreadyUsed');
    if (o.kind === 'gate') { const shut = encounterOf(this.map)?.sealed; return shut ? tc(`text:${this.map.def.id}/${shut}`) : t('gateHint'); }
    if (o.kind === 'barrel') return t('barrelHint');
    if (o.kind === 'fissure') return t('fissureHint');
    if (o.kind === 'bell') return this.bellHint();
    return t('interactHint');
  }

  pickAbility(id: string) {
    const u = this.selected();
    const row = this.abilities().find((x) => x.a.id === id);
    if (!u || !row || row.reason) { this.audio.play('error'); if (row?.reason) this.session.toast(`${tc('ability:' + row.a.id)}: ${row.reason}.`); return; }
    const a = row.a;
    this.browsing.set(null);
    if (a.targeting === 'self') { this.send({ type: 'ability', heroId: u.id, abilityId: a.id, target: {} }); this.mode.set({ kind: 'move' }); return; }
    const m = this.mode();
    this.audio.play('click');
    this.mode.set(m.kind === 'ability' && m.abilityId === id ? { kind: 'move' } : { kind: 'ability', abilityId: id });
  }

  isMode(id: string) { const m = this.mode(); return m.kind === 'ability' && m.abilityId === id; }

  rest() { const u = this.selected(); if (u && this.canPlayItem()) { this.browsing.set(null); this.send({ type: 'rest', heroId: u.id }); } }
  stand() { const u = this.selected(); if (u && this.canStand()) { this.browsing.set(null); this.send({ type: 'stand', heroId: u.id }); } }
  stamina(u: Unit) { return staminaOf(u); }
  search() { const u = this.selected(); if (u && this.canPlayItem()) { this.browsing.set(null); this.send({ type: 'search', heroId: u.id }); } }

  /** Escort missions (MissionDef.relief): the wounded the selected hero could lift by ending the turn here. */
  readonly relief = computed(() => !!this.map.def.mission?.relief);
  readonly woundedChoices = computed(() => { const s = this.view(), u = this.selected(); return s && u ? woundedBeside(s, u.id) : []; });
  woundedName(id: string) { return t(id as I18nKey); }

  endActivation(confirmed = false, woundedId?: string) {
    const u = this.selected(), s = this.view();
    if (!u || !s || u.activated || !this.canAct() || this.blockingHero()) return;
    this.browsing.set(null);
    if (!confirmed && s.activeHeroId === u.id && (u.ap > 0 || u.move > 0)) { this.panel.set('confirmEnd'); return; }
    if (!confirmed && s.activeHeroId !== u.id) { this.panel.set('confirmEnd'); return; }
    if (!woundedId && this.woundedChoices().length > 1) { this.panel.set('pickWounded'); return; } // one a turn, and theirs to choose
    this.panel.set('none');
    this.send({ type: 'endActivation', heroId: u.id, woundedId });
    this.mode.set({ kind: 'move' });
    this.picked.set(null);
  }

  endRound(confirmed = false) {
    const s = this.view();
    if (!s || !this.canAct()) return;
    this.browsing.set(null);
    const pending = rosterOf(s).filter((h) => !s.units[h]!.activated && !s.units[h]!.downed);
    if (!confirmed && pending.length) { this.panel.set('confirmRound'); return; }
    this.panel.set('none');
    this.send({ type: 'endRound' });
  }

  /** Chapter I: the words of the relief beside the herald, and the way back up the stairs (`Place.odds`). */
  readonly canLeaveName = computed(() => { const s = this.view(), u = this.selected(); return !!s?.flags['relief'] && !!u && !u.hidden && !!heraldBeside(s, u); });
  readonly canWithdraw = computed(() => { const s = this.view(); return !!s && this.canAct() && canWithdraw(s); });
  /** Beside a floor that fell: the way down for whoever wants it. */
  readonly canPlunge = computed(() => { const s = this.view(), u = this.selected(); return !!s && !!u && this.selectedCanAct() && !u.hidden && !hasStatus(u, 'immobilized') && moveBudgetOf(u, s) >= 1 && onBrink(s, getMap(s.mapId), u); });
  readonly fallHarm = computed(() => { const s = this.view(); return (s && sinkingOf(getMap(s.mapId))?.harm) ?? 0; });
  plunge() { const u = this.selected(); if (u && this.canPlunge()) { this.browsing.set(null); this.send({ type: 'plunge', heroId: u.id }); } }
  /** Hidden tokens (tokens.ts of the rules): who the selected hero may trade with now, and whether the party is still handing them out. */
  readonly traders = computed(() => { const s = this.view(), u = this.selected(); return s && u && this.canAct() && this.mine().includes(u.defId as never) ? rosterOf(s).map((h) => s.units[h]!).filter((h) => canTrade(s, getMap(s.mapId), u, h)) : []; });
  readonly handingOut = computed(() => { const s = this.view(); return !!s && !!tokensOf(getMap(s.mapId)) && choosing(s); });
  readonly tokenRules = computed(() => { const s = this.view(); return s ? tokensOf(getMap(s.mapId)) : undefined; });
  tokenName(c: string) { const n = this.tokenRules()?.shown[c as 'red']; return n ? tc(`text:${this.map.def.id}/${n.text}`) : c; }
  trade(x: Trade) { const u = this.selected(); if (u) this.send({ type: 'trade', heroId: u.id, ...x }); this.panel.set('none'); }
  readonly withdrawn = computed(() => !!this.view()?.flags['withdrawn']);
  readonly reliefEnd = computed(() => { const s = this.view(); return s ? reliefStatus(s) : undefined; });
  readonly looted = computed(() => { const r = this.reliefEnd()?.raid; return !!r && r.progress >= r.limit; });
  leaveName() { const u = this.selected(); if (u && this.canPlayItem()) { this.browsing.set(null); this.send({ type: 'leaveName', heroId: u.id }); } }
  withdraw(confirmed = false) {
    const u = this.selected();
    if (!u || !this.canWithdraw()) return;
    this.browsing.set(null);
    this.panel.set(confirmed ? 'none' : 'confirmWithdraw');
    if (confirmed) this.send({ type: 'withdraw', heroId: u.id });
  }

  /** Tries to close the chosen fissure with one attribute (MISIONES INT-B). */
  closeFissure(attr: FissureAttribute) {
    const u = this.selected(), o = this.fissure();
    this.panel.set('none');
    if (u && o) this.send({ type: 'interact', heroId: u.id, objectId: o.id, attribute: attr });
  }
  readonly attributes = ATTRIBUTES;
  attrName(attr: (typeof ATTRIBUTES)[number]['id']) { return tm({ key: `attr_${attr}` }); }
  capacity(id: string, part: '' | 'Desc' = '', hero = '') { return t(`capacity${part}_${id}` as I18nKey, { n: hero && tc('unit:' + hero) }); }

  cancel() {
    if (this.pull) {this.endPull();this.suppressRollClick=true;return;}
    if (this.panel() !== 'none') { this.panel.set('none'); return; }
    const idle = !this.origin && this.mode().kind==='move';
    this.stopDrag();
    this.clearTarget();
    if (idle) { this.browsing.set(null); this.pickedGuard.set(null); }
  }

  cycleHero() {
    const s = this.view();
    if (!s) return;
    const list = this.mine().filter((h) => !s.units[h]!.activated && !s.units[h]!.downed);
    if (!list.length) return;
    const i = list.indexOf(this.selected()?.id ?? '');
    const next = list[(i + 1) % list.length]!;
    this.browseHero(next);
    this.focusSelected();
  }

  selectHero(id: string) {
    if (this.panel()!=='none' || this.busy()) return;
    const target=this.unit(id);
    const m=this.mode();
    if (target && (m.kind==='token' || (m.kind==='ability' && ['ally','allyOrSelf'].includes(ABILITIES[m.abilityId]!.targeting)))) {this.onCellClick(target,0);return;}
    if (!this.mine().includes(id)) { this.session.toast(t('notYourHero')); return; }
    this.pickedGuard.set(null);
    this.browseHero(id);
    this.focusSelected(id);
  }

  focusSelected(id?: string) {
    const s = this.view();
    const u = id ? s?.units[id] : this.selected();
    if (u) void this.board?.focusOn(u.hidden ?? u);
  }

  onKey(e: KeyboardEvent) {
    if ((e.target as HTMLElement)?.tagName === 'INPUT' || (e.target as HTMLElement)?.tagName === 'SELECT') return;
    if (this.cinematic() || this.presenterRef()?.interlude()) return; // the cinematic takes Escape; nothing reaches the table under it
    if (this.arriving()) { if (e.key === 'Escape' || e.key === ' ' || e.key === 'Enter') { e.preventDefault(); this.skipArrival(); } return; }
    if (this.presenterRef()?.staging() && (e.key === 'Escape' || e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); this.presenterRef()!.skipScene(); return; }
    const k = e.key;
    if (this.inspecting()) {
      if (k==='Escape' || k.toLowerCase()==='v') this.inspect();
      return;
    }
    if (!e.ctrlKey && !e.metaKey && k.toLowerCase()==='v' && this.panel()==='none') {
      this.inspect(this.hoverInfo()?.unit ?? this.selected());return;
    }
    if (k === 'Escape' && this.foeCard()) { this.foeCard.set(null); return; }
    if (k === 'Escape') { this.cancel(); return; }
    if (k === '`' && this.session.debugAllowed()) { this.debugOpen.update((v) => !v); return; }
    if (this.over() || this.panel() !== 'none' || this.held() || this.busy()) return;
    if (e.target instanceof HTMLButtonElement && k===' ') return;
    if (k >= '1' && k <= '6' && this.phase()==='heroes') { const row = this.abilities()[Number(k) - 1]; if (row) this.pickAbility(row.a.id); }
    else if (k === 'm' || k === 'M') this.mode.set({ kind: 'move' });
    else if ((k === 'i' || k === 'I') && !e.repeat && !e.ctrlKey && !e.metaKey) this.toggleInventory();
    else if (k === ' ') { e.preventDefault(); if (this.canAct()) this.endActivation(); }
    else if (k === 'n' || k === 'N' || (k === 'Tab' && e.target === document.body)) { e.preventDefault(); this.cycleHero(); }
    else if (k === 'f' || k === 'F') this.focusSelected();
  }

  /** Board keyboard control: arrows move the cell cursor, Enter acts like a left click on it. */
  onBoardKey(e: KeyboardEvent) {
    const dir = ({ ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' } as const)[e.key as 'ArrowUp'];
    if (dir && this.board) { e.preventDefault(); this.board.moveCursor(dir); this.kbCursor.set(true); return; }
    if (e.key === 'Enter' && this.board?.cursor && this.panel() === 'none') { e.preventDefault(); this.onCellClick(this.board.cursor, 0); }
  }

  /** What the cursor is on, for the aria-live region (screen readers) while driving the board by keyboard. */
  readonly cursorText = computed(() => {
    const hi = this.hoverInfo();
    if (!hi) return '';
    const { x, y } = hi.cell;
    if (this.map.terrainAt(x, y).kind === 'wall') return t('cellWall', { x, y });
    const parts = [t('cellEmpty', { x, y })];
    if (hi.unit) parts.push(`${this.name(hi.unit)} ${hi.unit.downed ? t('unconscious') : `${t('hp')} ${hi.unit.hp}/${hi.unit.maxHp}`}`);
    else if (hi.obj) parts.push(`${this.objName(hi.obj)}: ${this.objectHint(hi.obj)}`);
    else if (this.moveCostHint()) parts.push(this.moveCostHint()!);
    if (hi.mark) parts.push(`${tc('ability:' + hi.mark)}: ${tc('ability.desc:' + hi.mark)}`);
    return parts.join(' · ');
  });

  // ------------------------------------------------------------------ inventory
  readonly slots: EquipSlot[] = ['weapon', 'offhand', 'armor', 'trinket', 'trinket2'];
  slotName(s: EquipSlot) { return t(slotKey[s]); }
  /** Relics the Hollow has on the board: who bears each one, or none when it hangs over the encounter. */
  readonly hollowRelics = computed(() => {
    const s = this.view();
    if (!s) return [];
    const out = new Map<string, string>();
    for (const u of Object.values(s.units)) if (u.side === 'enemy' && !u.dead && u.relic) out.set(u.relic, t('bornBy', { n: this.name(u) }));
    const field = fieldRelic(s);
    if (field) out.set(field, t('overAll'));
    return [...out].map(([id, who]) => ({ id, who }));
  });
  readonly relicShown = signal<string | null>(null);
  statKey(stat: string) { return t((({ maxHp: 'gearHealth', stamina: 'sheetStamina' } as Record<string, I18nKey>)[stat] ?? stat) as I18nKey); }
  item(id: string | undefined) { return id ? ITEMS[id] : undefined; }
  readonly compareGear = compareGear;
  readonly itemIcon = itemIcon;

  // ------------------------------------------------------------------ view helpers
  unit(id: string) { return this.view()?.units[id] ?? null; }
  def(u: Unit) { return UNIT_DEFS[u.defId]!; }
  name(u: Unit) { return (u.still ? t('guard43') : unitName(u)) + (u.captain ? ` · ${t('captain')}` : ''); }
  hpPct(u: Unit) { return Math.max(0, Math.round((u.hp / u.maxHp) * 100)); }
  apPips(u: Unit) { return Array.from({ length: unitDef(u).ap }, (_, i) => i < u.ap); }
  statusName(id: string) { return tc('status:' + id); }
  statusDesc(id: string) { return tc('status.desc:' + id); }
  objName(o: MapObject) {
    const prop = o.kind === 'cache' && encounterOf(this.map)?.props?.find((p) => p.id === o.id);
    if (prop) return tc(`text:${this.map.def.id}/${prop.name}`);
    if (o.kind === 'load') { const s = tc(`text:${this.map.def.id}/${cargoOf(this.map)!.name}`); return s[0]!.toUpperCase() + s.slice(1); }
    if (o.kind === 'token') { const s = tc(`text:${this.map.def.id}/${tokensOf(this.map)!.name}`); return s[0]!.toUpperCase() + s.slice(1); }
    const k = OBJECT_KEYS[o.kind]; return k ? t(k) : o.kind;
  }
  defDice(u: Unit) { return diceOf(this.view() ?? {}, defenseDiceOf(u)); }
  maxHp(u: Unit) { return maxHpOf(u); }
  abilityName(id: string) { return tc('ability:' + id); }
  dieColor(d: string) { return DIE_STYLE[d as keyof typeof DIE_STYLE]?.body ?? '#888'; }
  dieInk(d: string) { return DIE_STYLE[d as keyof typeof DIE_STYLE]?.ink ?? '#fff'; }
  abilityIcon(id: string) { return ABILITY_ICON[id] ?? 'arcane'; }
  unitName(id: string) { const u = this.view()?.units[id]; return u ? this.name(u) : id; }
  rangeText(a: AbilityDef) {
    const u = this.selected(), n = u ? abilityRange(u,a) : a.range;
    return n === 0 ? t('rangeSelf') : n === 1 ? t('rangeMelee') : t('rangeSquares', { n });
  }
  moveCostHint = computed(() => {
    const h = this.hover(), u = this.mover(), r = this.reach();
    if (!h || !u || !r || this.mode().kind !== 'move') return null;
    const path = same(h, u) ? null : pathFromReach(this.map, r, h);
    if (!path) return null;
    const info = r.get(((h.z ?? 0) * this.map.height + h.y) * this.map.width + h.x)!;
    const climb = (this.map.surfaceY(h.x, h.y, h.z) - this.map.surfaceY(u.x, u.y, u.z)) * 1.5; // metres: a cell is 1.5 m
    const { harm, burns } = pathHarm(this.view()!, this.map, path);
    const leap = path.some((c, i) => i > 0 && linkBetween(this.map, path[i - 1]!, c)?.test), drop = path.map((c, i) => (i ? linkBetween(this.map, path[i - 1]!, c)?.fall : 0)).find((n) => n);
    return (info.cost > u.move ? t('moveCostAp', { cost: info.cost, total: movementOf(u, this.view()!) + u.move }) : t('moveCost', { cost: info.cost })) + (Math.abs(climb) >= 1 ? ` · ${climb > 0 ? '▲' : '▼'} ${Math.abs(climb).toFixed(0)} m` : '')
      + (leap ? ` · ${t('leapTest')}` : '') + (drop ? ` · ${t('jumpTest', { n: drop })}` : '') + (info.hazards && !drop ? ` · ${harm ? t('dangerHarm', { n: harm }) : t('danger')}${burns ? ` · ${t('dangerFire')}` : ''}` : '');
  });

  // ------------------------------------------------------------------ results & menu
  async leave() {
    this.panel.set('none');
    const book = this.campaignBook.atTable();
    await this.session.leave();
    this.go.emit(book ? 'book' : 'menu');
  }
  playAgain() {
    // the same dungeon again, at the same epic level
    if (this.session.mode() === 'local') { const s = this.view(); this.rebuildForNewGame(); this.session.startLocal(undefined, s?.mapId, s?.epic, s ? rosterOf(s) : undefined); }
    else this.session.lobbyAction({ action: 'restart' });
  }
  private rebuildForNewGame() {
    // a fresh board avoids leftovers from the previous expedition
    this.rebuildBoard();
  }
  returnLobby() { this.session.lobbyAction({ action: 'returnToLobby' }); }
  debug(op: 'autoplay' | 'revealAll' | 'killEnemies' | 'bossLow' | 'healParty' | 'skipToBoss' | 'downParty' | 'clockNear') { this.session.send({ type: 'debug', op }); }
  /** Debug dice speed: 1 normal, 2.5 fast, 0 already settled (same scale as the tray). */
  readonly dbgDiceSpeed = signal(1);
  /** Debug only: a random throw to review the dice presentation; nothing reaches the game. */
  testRoll(kind: 'attack' | 'support' | 'all' | 'max') {
    const atk: DieType[] = ['ivory', 'crimson', 'amber'], def: DieType[] = ['ash', 'steel', 'obsidian'];
    // 'all' shows each die type once; the rest draw types at random
    const pick = (types: DieType[], n: number) => Array.from({ length: n }, (_, i) => ({ die: types[kind === 'all' ? i : Math.floor(Math.random() * 3)]!, face: Math.floor(Math.random() * 6) }));
    const groups: TrayRoll[] = kind === 'support' ? [{ rolls: pick(atk, 2), group: 'support' }]
      : [{ rolls: pick(atk, kind === 'max' ? 8 : 3), group: 'attack' }, { rolls: pick(def, kind === 'max' ? 4 : kind === 'all' ? 3 : 2), group: 'defense' }];
    void this.presenterRef()?.previewRoll(groups, this.dbgDiceSpeed());
  }
  setFloorView(f: FloorView, at?: { x: number; y: number; z?: number }) { this.floorView.set(f); this.board?.setFloorView(f, at); }
  rotate(d: 1 | -1) { this.board?.rotate(d); }
  zoom(d: number) { this.board?.zoom(d); }
}
