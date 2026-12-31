// Mřížka bodů: které body mohou ležet na hraně (napojení stěn a pasů, svařování obrysů).
import { countWork } from '../memo/work-counts.ts';
import type { Vec2 } from './vec.ts';

/** Víc sloupců nebo řádků mřížky už se pro jednu hranu neprochází. */
const MANY_CELLS = 10_000;
/** Rezerva kolem hrany při výběru polí (mm): víc než tolerance volajících i se zaokrouhlením. */
const NEAR = 1;

/** Body v mřížce; volající si z kandidátů u hrany sám vybere ty, které na ní opravdu leží. */
export class PointGrid {
  /** Sloupec → řádek → body; čísla místo textových klíčů. */
  private readonly columns = new Map<number, Map<number, number[]>>();
  constructor(
    private readonly pts: readonly Vec2[],
    private readonly size = 500,
  ) {
    pts.forEach((p, i) => {
      const [x, y] = [Math.floor(p.x / size), Math.floor(p.y / size)];
      const column = this.columns.get(x) ?? new Map<number, number[]>();
      this.columns.set(x, column);
      const cell = column.get(y);
      if (cell) cell.push(i);
      else column.set(y, [i]);
    });
  }
  /**
   * Pořadí bodů (index) v polích podél hrany. V každém sloupci jen řádky, kterými hrana prochází: celý obdélník
   * kolem ní roste s druhou mocninou délky a u šikmých hran a velkých oblouků byl nejdražší částí napojení pasů.
   */
  near(a: Vec2, b: Vec2): number[] {
    const cell = (v: number) => Math.floor(v / this.size);
    const [l, r] = a.x <= b.x ? [a, b] : [b, a];
    const [x0, x1] = [cell(l.x - NEAR), cell(r.x + NEAR)];
    const rows = cell(Math.max(a.y, b.y) + NEAR) - cell(Math.min(a.y, b.y) - NEAR) + 1;
    // Obří hrana (tloušťka stěny omylem v kilometrech) by prošla miliony prázdných polí – rychlejší jsou body.
    if (x1 - x0 + 1 + rows > MANY_CELLS) return this.pts.map((_, i) => i);
    const yAt = (x: number) => l.y + (r.y - l.y) * Math.min(1, Math.max(0, (x - l.x) / (r.x - l.x || 1)));
    const out: number[] = [];
    for (let x = x0; x <= x1; x++) {
      const column = this.columns.get(x);
      if (!column) continue;
      const [p, q] = x0 === x1 ? [l.y, r.y] : [yAt(x * this.size - NEAR), yAt((x + 1) * this.size + NEAR)];
      const [y0, y1] = [cell(Math.min(p, q) - NEAR), cell(Math.max(p, q) + NEAR)];
      countWork('edgeCells', y1 - y0 + 1);
      for (let y = y0; y <= y1; y++) out.push(...(column.get(y) ?? []));
    }
    return out;
  }
}
