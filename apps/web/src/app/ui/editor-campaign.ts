import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import {
  ASHES_BOOK, ASHES_SETTINGS, ITEMS, RELICS, checkSettings, decided, marketDeck, simulateCampaign, startBook, withSettings,
  type CampaignBook, type CampaignSettings, type Victor,
} from '@aoth/game-core';
import { CampaignService } from '../core/campaign';
import { MedalsComponent } from './book/spoils';

const KEY = 'aoth.campaign-settings.v1';
/** The same book with these settings, under another name: its saved game is its own and the real campaign is never touched. */
const trial = (s: CampaignSettings): CampaignBook => ({ ...withSettings(ASHES_BOOK, s), id: ASHES_BOOK.id + '.prueba', title: ASHES_BOOK.title + ' (prueba)' });
function load(): CampaignSettings {
  try { const raw = localStorage.getItem(KEY); if (raw) return JSON.parse(raw) as CampaignSettings; } catch { /* unreadable draft: start from the book's */ }
  return structuredClone(ASHES_SETTINGS);
}
const clean = <T extends object>(o: T): T => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && !(Array.isArray(v) && !v.length) && !(typeof v === 'object' && v && !Array.isArray(v) && !Object.keys(v).length))) as T;

/** Dev-only: what the campaign sells and pays (docs/OBJETOS.md §8). Edits a draft of campaign.json, checks it, plays it out in memory and exports it. */
@Component({
  selector: 'aoth-editor-campaign',
  imports: [MedalsComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
  <section class="cp" data-testid="ed-campaign-panel">
    <header>
      <h2>Mercado, premios y mercaderes</h2>
      <span [class.bad]="issues().length" data-testid="cp-issues">{{ issues().length ? issues().length + ' problemas' : 'Ajustes válidos' }}</span>
      <button class="btn small ghost" data-testid="cp-reset" (click)="reset()">Volver a los del libro</button>
      <button class="btn small ghost" (click)="download()" [disabled]="!!issues().length">Descargar campaign.json</button>
      <label class="btn small ghost">Importar<input type="file" accept=".json,application/json" hidden (change)="upload($event)" /></label>
    </header>
    @if (error()) { <p class="bad" role="alert">{{ error() }}</p> }
    @if (issues().length) { <ul class="bad">@for (i of issues(); track $index) { <li><code>{{ i.at }}</code> {{ i.text }}</li> }</ul> }
    <div class="cols">
      <div>
        @for (act of acts; track act) {
          @let r = rule(act);
          <h3>Mercado del Acto {{ act === 1 ? 'I' : 'II' }} · {{ deck(act).length }} cartas, {{ copies(act) }} en el mazo</h3>
          <p class="row">
            <label>Puestos de más <input type="number" min="0" max="6" [attr.data-testid]="'cp-extra-' + act" [value]="r.extra ?? 1" (change)="setRule(act, { extra: +$any($event.target).value })" /></label>
            <label>Raras a la vez <input type="number" min="0" max="12" [value]="r.most?.rare ?? 12" (change)="setRule(act, { most: { rare: +$any($event.target).value } })" /></label>
            <label><input type="checkbox" [checked]="!!r.keep" (change)="setRule(act, { keep: $any($event.target).checked || undefined })" /> Lo no vendido sigue expuesto</label>
          </p>
          <p class="row">Reservadas:
            @for (id of r.reserve ?? []; track id) { <button type="button" class="pick" (click)="setRule(act, { reserve: without(r.reserve, id) })">{{ ITEMS[id]?.name ?? id }} ✕</button> }
            <select [attr.aria-label]="'Reservar una carta del Acto ' + act" [attr.data-testid]="'cp-reserve-' + act" (change)="setRule(act, { reserve: withOne(r.reserve, $any($event.target).value) }); $any($event.target).value = ''"><option value="">Añadir…</option>@for (id of deck(act); track id) { <option [value]="id">{{ ITEMS[id].name }}</option> }</select>
          </p>
          <details><summary>Existencias por carta</summary>
            <div class="stock">@for (id of deck(act); track id) { <label><input type="number" min="0" max="9" [value]="r.stock?.[id] ?? ITEMS[id].stock ?? 1" (change)="setStock(act, id, +$any($event.target).value)" /> {{ ITEMS[id].name }} <small>{{ ITEMS[id].price }}</small></label> }</div>
          </details>
        }
        <h3>Mercaderes de la historia</h3>
        @for (m of shops; track m.id) {
          <details><summary>{{ m.name }} · {{ stockOf(m.id).length }} artículos</summary>
            @for (x of stockOf(m.id); track $index) { <p class="row"><b>{{ ITEMS[x.item]?.name ?? x.item }}</b><label>Unidades <input type="number" min="1" max="9" [value]="x.qty" (change)="setQty(m.id, $index, +$any($event.target).value)" /></label><button type="button" class="pick" (click)="setShop(m.id, dropAt(stockOf(m.id), $index))">Quitar</button></p> }
            <select [attr.aria-label]="'Añadir un artículo a ' + m.name" (change)="addWare(m.id, $any($event.target).value); $any($event.target).value = ''"><option value="">Añadir artículo…</option>@for (i of goods; track i.id) { <option [value]="i.id">{{ i.name }} ({{ i.price }})</option> }</select>
          </details>
        }
      </div>
      <div>
        <h3>Premio de cada misión</h3>
        @for (m of missions(); track m.id) {
          <details [attr.data-testid]="'cp-reward-' + m.id"><summary>{{ m.name }} <small>{{ ['Prólogo', 'Acto I', 'Acto II', 'Final'][m.act ?? 1] }}</small></summary>
            @for (by of sides; track by) {
              @let w = prize(m.id, by);
              <div class="side" [class.theirs]="by === 'hollow'">
                <b>{{ by === 'heroes' ? 'Si gana el grupo' : 'Si gana el Hueco' }}</b>
                <p class="row">
                  @if (by === 'heroes') { <label>Oro por héroe <input type="number" min="0" max="200" step="25" [value]="w.gold ?? 0" (change)="setPrize(m.id, by, { gold: +$any($event.target).value || undefined })" /></label> }
                  <label>XP <input type="number" min="0" max="5" [value]="w.xp ?? 0" (change)="setPrize(m.id, by, { xp: +$any($event.target).value || undefined })" /></label>
                  @if (by === 'heroes') { <label><input type="checkbox" [checked]="!!w.recover" (change)="setPrize(m.id, by, { recover: $any($event.target).checked || undefined })" /> Recupera la del portador caído</label> }
                </p>
                <p class="row">Reliquia{{ relics(w).length > 1 ? ' (una al azar)' : '' }}:
                  @for (id of relics(w); track id) { <button type="button" class="pick" (click)="setPrize(m.id, by, { relic: one(without(relics(w), id)) })">{{ relicName(id, by) }} ✕</button> }
                  <select [attr.aria-label]="'Añadir reliquia'" [attr.data-testid]="'cp-relic-' + m.id + '-' + by" (change)="setPrize(m.id, by, { relic: one(withOne(relics(w), $any($event.target).value)) }); $any($event.target).value = ''"><option value="">Añadir…</option>@for (id of relicIds; track id) { <option [value]="id">{{ relicName(id, by) }}</option> }</select>
                </p>
              </div>
            }
          </details>
        }
        <h3>Simular la campaña</h3>
        <p class="row">
          <label>Semilla <input type="number" data-testid="cp-seed" [value]="seed()" (change)="setSeed($any($event.target).value)" /></label>
          @for (by of plan(); track $index) { <button type="button" class="pick" [class.theirs]="by === 'hollow'" [attr.aria-label]="'Misión ' + ($index + 1) + ': cambiar resultado'" (click)="flip($index)">{{ $index + 1 }} {{ by === 'heroes' ? 'gana' : 'pierde' }}</button> }
          <button type="button" class="btn small" data-testid="cp-run" [disabled]="!!issues().length" (click)="ran.set(true)">Simular</button>
          @if (ran()) { <button type="button" class="btn small ghost" data-testid="cp-clear" (click)="ran.set(false)">Limpiar</button> }
        </p>
        @if (sim(); as s) {
          <ol class="sim" data-testid="cp-result">
            @for (v of s.visits; track $index) {
              <li [class.theirs]="v.by === 'hollow'"><b>{{ v.name }}</b>: {{ v.by === 'heroes' ? 'gana el grupo' : 'gana el Hueco' }} · oro {{ v.account.gold[0] }} → {{ v.account.gold[1] }}
                @for (r of v.account.relics ?? []; track r.id) { <aoth-medals [of]="[{ id: r.id, by: r.to }]" /> {{ r.from ? 'recuperada ' : '' }}{{ relicName(r.id, r.to) }} }
                @if (v.shown.length) { <small>Mercado: {{ names(v.shown) }}.@if (v.bought.length) { Compran {{ names(bought(v)) }}. }</small> }
                @if (v.next.length) { <small>Después se abre: {{ v.next.join(', ') }}</small> }
              </li>
            }
          </ol>
          <small>Todo en memoria: ninguna partida guardada cambia.</small>
        }
        <p class="row"><button type="button" class="btn" data-testid="cp-play" [disabled]="!!issues().length" (click)="tryIt()">Jugar un libro de prueba con estos ajustes</button><small>Se guarda aparte. La campaña de verdad no se toca.</small></p>
      </div>
    </div>
  </section>`,
  styles: [`
  :host { display: block; overflow: auto; height: 100%; }
  .cp { padding: 14px 20px 40px; font: 15px/1.35 var(--sans); } header { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; }
  header h2 { font-size: 20px; margin-right: auto; } h3 { margin: 18px 0 6px; font-size: 15px; }
  .cols { display: grid; grid-template-columns: repeat(auto-fit, minmax(420px, 1fr)); gap: 0 34px; }
  .row { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 12px; margin: 5px 0; } .row input[type=number] { width: 66px; }
  .pick { padding: 2px 8px; border: 1px solid #7a613c; border-radius: 4px; background: #2c2022; color: inherit; font: 13px var(--sans); cursor: pointer; } .theirs { color: #ffb09c; }
  .bad { color: #ff9a86; } .stock { display: grid; grid-template-columns: repeat(auto-fill, minmax(230px, 1fr)); gap: 3px 12px; font-size: 14px; } .stock input { width: 46px; }
  details { margin: 3px 0; } summary { cursor: pointer; } .side { padding: 4px 0 4px 12px; border-left: 2px solid #7a613c; margin: 5px 0; } .side.theirs { border-color: #7c1c2a; }
  .sim { padding-left: 24px; display: grid; gap: 7px; } .sim small { display: block; opacity: .85; } .sim aoth-medals { margin: 0 6px; vertical-align: middle; }
  `],
})
export class EditorCampaignComponent {
  private campaign = inject(CampaignService);
  readonly go = input.required<(screen: 'menu' | 'game' | 'book') => void>();
  readonly ITEMS = ITEMS; readonly acts = [1, 2] as const; readonly sides = ['heroes', 'hollow'] as const;
  readonly relicIds = Object.keys(RELICS).filter((id) => ITEMS[id]?.relic);
  readonly goods = Object.values(ITEMS).filter((i) => i.price && !i.relic).sort((a, b) => a.name.localeCompare(b.name));
  readonly shops = Object.entries(ASHES_BOOK.shops ?? {}).map(([id, x]) => ({ id, name: x.name }));
  readonly settings = signal<CampaignSettings>(load());
  readonly error = signal('');
  readonly issues = computed(() => checkSettings(ASHES_BOOK, this.settings()));
  readonly missions = computed(() => ASHES_BOOK.places.filter((x) => x.kind === 'mission'));
  readonly seed = signal(7);
  readonly plan = signal<Victor[]>(['heroes', 'heroes', 'hollow', 'heroes', 'hollow', 'heroes', 'heroes', 'hollow', 'heroes']);
  readonly ran = signal(false);
  readonly sim = computed(() => (this.ran() && !this.issues().length ? simulateCampaign(trial(this.settings()), startBook(trial(this.settings()), this.seed()), decided(this.plan())) : null));

  private save(s: CampaignSettings) { this.settings.set(s); this.error.set(''); try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { this.error.set('No se pudo guardar el borrador. Descárgalo antes de salir.'); } }
  rule(act: 1 | 2) { return this.settings().market?.[act] ?? {}; }
  deck(act: 1 | 2) { return [...new Set(marketDeck(act))]; }
  copies(act: 1 | 2) { return marketDeck(act, this.rule(act).stock).length; }
  setRule(act: 1 | 2, x: Partial<ReturnType<EditorCampaignComponent['rule']>>) { const s = this.settings(); this.save({ ...s, market: { ...s.market, [act]: clean({ ...this.rule(act), ...x }) } }); }
  setStock(act: 1 | 2, id: string, n: number) { const { [id]: _, ...rest } = this.rule(act).stock ?? {}; this.setRule(act, { stock: n === (ITEMS[id]!.stock ?? 1) ? rest : { ...rest, [id]: n } }); }
  stockOf(id: string) { return this.settings().shops?.[id] ?? ASHES_BOOK.shops![id]!.stock; }
  setShop(id: string, stock: ReturnType<EditorCampaignComponent['stockOf']>) { const s = this.settings(); this.save({ ...s, shops: { ...s.shops, [id]: stock } }); }
  setQty(id: string, i: number, qty: number) { this.setShop(id, this.stockOf(id).map((x, k) => (k === i ? { ...x, qty } : x))); }
  addWare(id: string, item: string) { if (item) this.setShop(id, [...this.stockOf(id), { item, qty: 1 }]); }
  prize(id: string, by: Victor) { return (this.settings().rewards?.[id] ?? ASHES_BOOK.places.find((x) => x.id === id)!.reward)?.[by] ?? {}; }
  relics(w: { relic?: string | string[] }) { return [w.relic ?? []].flat(); }
  setPrize(id: string, by: Victor, x: object) {
    const s = this.settings(), whole = { heroes: this.prize(id, 'heroes'), hollow: this.prize(id, 'hollow'), [by]: clean({ ...this.prize(id, by), ...x }) };
    this.save({ ...s, rewards: { ...s.rewards, [id]: clean(whole) } });
  }
  relicName(id: string, by: Victor) { return (by === 'hollow' ? RELICS[id]?.name : ITEMS[id]?.name) ?? id; }
  names(ids: string[]) { return ids.map((id) => ITEMS[id]?.name ?? id).join(', '); }
  bought(v: { bought: { item: string }[] }) { return v.bought.map((b) => b.item); }
  one(ids: string[]) { return ids.length > 1 ? ids : ids[0]; }
  without(ids: string[] | undefined, id: string) { return (ids ?? []).filter((x) => x !== id); }
  withOne(ids: string[] | undefined, id: string) { return id && !ids?.includes(id) ? [...(ids ?? []), id] : ids ?? []; }
  dropAt<T>(l: T[], i: number) { return l.filter((_, k) => k !== i); }
  setSeed(v: string) { this.seed.set(+v | 0); }
  flip(i: number) { this.plan.update((p) => p.map((by, k) => (k !== i ? by : by === 'heroes' ? 'hollow' : 'heroes'))); }
  reset() { this.save(structuredClone(ASHES_SETTINGS)); this.ran.set(false); }
  tryIt() { this.campaign.select(trial(this.settings())); this.go()('book'); }
  download() {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(this.settings(), null, 1) + '\n'], { type: 'application/json' }));
    a.download = 'campaign.json'; a.click(); URL.revokeObjectURL(a.href);
  }
  async upload(e: Event) {
    const f = (e.target as HTMLInputElement).files?.[0];
    if (!f) return;
    try {
      const s = JSON.parse(await f.text()) as CampaignSettings;
      if (s?.schemaVersion !== 1) throw new Error('No es un campaign.json de esta versión.');
      const bad = checkSettings(ASHES_BOOK, s);
      if (bad.length) throw new Error(bad.map((x) => `${x.at}: ${x.text}`).join(' · '));
      this.save(s);
    } catch (x) { this.error.set('No se importa nada. ' + (x as Error).message); }
  }
}
