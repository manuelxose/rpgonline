import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

/** Places of Brasal the party can choose, by the id of the choice (docs/narrative/worldbuilding/world.md). */
export const PLACES: Record<string, { x: number; y: number; name: string }> = {
  mine: { x: 21, y: 45, name: 'Galería del Siete' },
  tower: { x: 66, y: 29, name: 'La torre' },
  vigil: { x: 148, y: 27, name: 'Cereros' },
};

// everything below is ink: gabled houses seen from above and to the right, in rows along their street
const house = (x: number, y: number, w = 4.6, h = 3.4) => {
  const roof = h * .85, deep = w * 1.05;
  const shade = [.25, .5, .75].map((k) => `M${x + w / 2 + deep * k} ${y - h - roof}l${w / 2} ${roof}`).join('');
  return `M${x} ${y}v${-h}l${w / 2} ${-roof}l${w / 2} ${roof}v${h}zM${x + w / 2} ${y - h - roof}h${deep}l${w / 2} ${roof}h${-deep}M${x + w} ${y}h${deep}v${-h}M${x + w * .38} ${y}v${-h * .5}h${w * .24}v${h * .5}${shade}`;
};
/** A row of houses. The irregularity is fixed, so the town is always the same one. */
const row = (x: number, y: number, n: number, step = 11.4) => Array.from({ length: n }, (_, i) => house(x + i * step + ((i * 7) % 3) * .5, y + ((i * 5) % 3) * .45, 4.3 + ((i * 11) % 4) * .3, 3 + ((i * 3) % 3) * .4)).join('');
const cross = (x: number, y: number) => `M${x} ${y}v-3.4m-1.1 1.1h2.2`;
const slope = (x: number, y: number, n: number, long = 5) => Array.from({ length: n }, (_, i) => `M${x + i * 2.5} ${y - Math.sin((i / n) * Math.PI) * 7}l${-1.4 - (i % 3) * .3} ${long + (i % 2)}`).join('');

const HOUSES = [row(127, 25, 7), row(127, 42, 5), row(127, 58, 5), row(127, 74, 5), row(77, 21, 3), row(79, 29.5, 2), row(49, 47, 1), row(48.5, 57, 1), row(54, 80, 1), row(92, 80, 2), row(97, 70, 1)].join('');
const WALL = 'M70 90L52 83L43 62L45 36L58 17L90 10L128 9L172 10L208 19L220 45L213 75L184 88L128 91L84 91';
const TOWERS = [[52, 83], [45, 36], [58, 17], [128, 9], [208, 19], [213, 75], [128, 91]] as const;

/**
 * Plan of Brasal, drawn in ink straight on the paper of the book. The three signals burn on the places that can still be chosen; the buttons
 * of the page say the same and are the way in for the keyboard, so for a screen reader this is a picture.
 */
@Component({
  selector: 'aoth-town-plan',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './town-plan.css',
  template: `
    <svg viewBox="0 0 236 100" [class.still]="still()" role="img" aria-label="Plano de Brasal: la bocamina fuera de la muralla, la torre junto a la plaza del Fuero y las tres calles, al lado del camposanto.">
      <g class="ink">
        <path class="wall" [attr.d]="WALL" /><path class="wall thin" [attr.d]="WALL" />
        @for (t of TOWERS; track $index) { <circle class="paper" [attr.cx]="t[0]" [attr.cy]="t[1]" r="2.6" /><circle [attr.cx]="t[0]" [attr.cy]="t[1]" r="1.4" /> }
        <!-- gate, and the road that comes up to it -->
        <path class="paper" d="M70 93v-6h3v-2h8v2h3v6z" /><path d="M74.5 93v-3.4a2.6 2.6 0 0 1 5.2 0v3.4" />
        <path class="road" d="M77 93q-2 4-14 6M80 93q2 4-6 7M77 85Q76 72 82 61M88 57Q106 56 124 50M124 33Q110 37 94 49M124 66Q108 64 94 58M124 33H204M124 49H188M124 66H188M46 58Q34 58 27 52" />
        <path [attr.d]="HOUSES" />
        <!-- square: arcades, house of the Fuero, fountain -->
        <path d="M62 66h15v-5h-15zM62 66v-3a1.5 1.5 0 0 1 3 0v3a1.5 1.5 0 0 1 0-3a1.5 1.5 0 0 1 3 0v3a1.5 1.5 0 0 1 0-3a1.5 1.5 0 0 1 3 0v3a1.5 1.5 0 0 1 0-3a1.5 1.5 0 0 1 3 0v3a1.5 1.5 0 0 1 3 0v3M61 61l2-3h13l2 3z" />
        <path d="M94 44v-6l5-4l5 4v6zM99 34h8l5 4v6h-8M96.500 44v-3h2v3M101 41h1.500M107 41h2M103 34l4.500 4M106 34l4.500 4" />
        <circle cx="86" cy="53" r="3.4" /><circle cx="86" cy="53" r="1.5" /><path d="M86 48.500v-1.800M86 57.500v1.800M81.500 53h-1.800M90.500 53h1.800M82.800 49.800l-1.200-1.200M89.200 49.800l1.200-1.200M82.800 56.200l-1.200 1.200M89.200 56.200l1.200 1.200" />
        <path class="thin" d="M85 45q-2-2 0-4t0-4M88 45q-2-2 0-4t0-3" />
        <!-- bell tower -->
        <path class="paper" d="M62.500 46v-15h7v15z" /><path d="M61.500 31h9l-4.500-7zM64 38v-3a2 2 0 0 1 4 0v3zM66 24v-2.500M64.500 46v-3h3v3M69.500 31l2.500 1.500v13.500h-2.500" />
        <!-- graveyard and its stair -->
        <path class="thin" d="M192 40h20M192 40v24h18v-24M194 40v-1.500M197 40v-1.500M200 40v-1.500M203 40v-1.500M206 40v-1.500" />
        <path [attr.d]="GRAVES" /><path class="dark" d="M200 61v-7l3-2.500l3 2.500v7z" /><path d="M199 62.500h8M198 64h10" />
        <!-- mine mouth, on the slope outside the wall -->
        <path class="thin" [attr.d]="SLOPE" /><path class="dark" d="M17.500 55v-6l3.500-2.500l3.500 2.500v6z" /><path d="M16.500 55v-7l4.500-3l4.500 3v7M15 48.200l6-4.200l6 4.200" />
        <!-- the sun of the only day there is -->
        <g class="sun" [attr.transform]="late() ? 'translate(228 34)' : 'translate(228 13)'"><circle r="3" /><path d="M0-4.500v-2M0 4.500v2M-4.500 0h-2M4.500 0h2M-3.200-3.200l-1.400-1.400M3.200-3.200l1.400-1.400M-3.200 3.200l-1.400 1.400M3.200 3.200l1.400 1.400" /></g>
      </g>
      <g class="names"><text x="84" y="71.500">Plaza del Fuero</text><text x="156" y="47.500">Pozo Tibio</text><text x="156" y="64">Sin Salida</text><text x="201" y="69.500">Camposanto</text><text x="93" y="97">La puerta</text></g>
      @for (p of places; track p.id) {
        <g class="signal" [class.on]="lit() === p.id" [class.low]="lit() && lit() !== p.id" [class.spent]="!open().includes(p.id)" [attr.transform]="'translate(' + p.x + ' ' + p.y + ')'" (click)="open().includes(p.id) && pick.emit(p.id)">
          <circle class="glow" r="17" /><circle class="near" r="8" />
          <path class="flame" d="M0-7c3.500 3 4.500 5 3.200 7.600a3.700 3.700 0 0 1-6.600-.4C-4-2-1.500-3-2-5.500c1.200.5 1.600 1.300 1.700 2.200C.5-4.500.6-5.600 0-7z" />
          <text [attr.x]="p.id === 'tower' ? 3 : 0" [attr.y]="p.id === 'mine' ? 17 : p.id === 'tower' ? 21.500 : -9.500">{{ p.name }}</text>
        </g>
      }
    </svg>
  `,
})
export class TownPlanComponent {
  /** Choices still open. */
  readonly open = input.required<string[]>();
  readonly lit = input<string | null>(null);
  /** Half the day is gone. */
  readonly late = input(false);
  readonly still = input(false);
  readonly pick = output<string>();
  readonly places = Object.entries(PLACES).map(([id, p]) => ({ id, ...p }));
  readonly HOUSES = HOUSES; readonly WALL = WALL; readonly TOWERS = TOWERS;
  readonly SLOPE = slope(4, 40, 14) + slope(5, 72, 13, 4);
  readonly GRAVES = [[195, 47], [199, 46.5], [203, 47.5], [207, 46.5], [196, 53], [208.5, 52.5], [195, 59.5]].map(([x, y]) => cross(x!, y!)).join('');
}
