// Přidání nohy nebo lubu stolu na bod desky (etapa 4 nohy): poloha vázaná ke kraji nebo ose, smazaný dílec z pravidla
// se na svém místě vrátí, dvě nohy na jednom místě ne. Totéž plánuje náhled pod kurzorem i příkaz.
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { CORNERS, legAxes } from './table-bar-place.ts';
import { barsOf, hasLegs, movedBar, putBar, tableSetup } from './table-bar-edit.ts';
import { tableBars, type BarKind, type BarShape } from './table-bars.ts';
import { TABLE_GEN, type TableBar, type TableParams } from './table.ts';
import type { Cabinet } from './types.ts';

export interface BarPlan {
  readonly key: string;
  readonly table: TableParams;
  /** Smazaný dílec z pravidla se vrací. */
  readonly restore?: string;
}

/** Jak blízko místa smazaného dílce klik vrátí ten dílec (mm). */
const BACK = 60;

const nextKey = (t: TableParams, kind: BarKind) => {
  const used = new Set(t.bars?.map((b) => b.key));
  let i = 1;
  while (used.has(`${kind}:a${i}`)) i++;
  return `${kind}:a${i}`;
};

function planLeg(m: Model, c: Cabinet, at: Vec2, legs: readonly BarShape[]): BarPlan | string {
  const { p, top } = tableSetup(c);
  const t = c.table as TableParams;
  const spot = (b: BarShape) => b.path[0] as Vec2;
  const near = (b: BarShape, d: number) => Math.abs(spot(b).x - at.x) <= d && Math.abs(spot(b).y - at.y) <= d;
  const gone = tableBars(m, p, top, new Set())
    .filter((b) => CORNERS[b.key] && c.removed?.includes(TABLE_GEN + b.key))
    .find((b) => near(b, BACK));
  if (gone) return { key: gone.key, table: t, restore: TABLE_GEN + gone.key };
  const key = nextKey(t, 'leg');
  const table = putBar(
    t,
    movedBar(m, c, { key, x: { side: 'mid' }, y: { side: 'mid' } }, { x: at.x, y: at.y }),
  );
  const made = barsOf(m, { ...c, table }).find((b) => b.key === key);
  const hit = (b: BarShape) =>
    !!made &&
    Math.abs(spot(b).x - spot(made).x) < (b.size.w + made.size.w) / 2 &&
    Math.abs(spot(b).y - spot(made).y) < (b.size.h + made.size.h) / 2;
  return legs.some(hit) ? 'Tady už noha stojí' : { key, table };
}

/** Obvodový lub, který u bodu chybí (smazaný, nebo stůl jen s nohami); se směrem `across` jen v tom směru. */
function missingRail(
  c: Cabinet,
  at: Vec2,
  bars: readonly BarShape[],
  across: boolean | undefined,
): string | undefined {
  const { p } = tableSetup(c);
  const size = bars.find((b) => CORNERS[b.key])?.size ?? { w: 40, h: 40 };
  const { xs, ys } = legAxes(p, size);
  const off: Readonly<Record<string, number>> = {
    'rail:front': Math.abs(at.y - ys[0]),
    'rail:back': Math.abs(at.y - ys[1]),
    'rail:left': Math.abs(at.x - xs[0]),
    'rail:right': Math.abs(at.x - xs[1]),
  };
  const runs = (k: string) => k === 'rail:left' || k === 'rail:right';
  return Object.keys(off)
    .filter((k) => across === undefined || runs(k) === across)
    .filter((k) => !bars.some((b) => b.key === k) && (off[k] as number) <= BACK)
    .sort((a, b) => (off[a] as number) - (off[b] as number))[0];
}

function planRail(
  m: Model,
  c: Cabinet,
  at: Vec2,
  bars: readonly BarShape[],
  dir: boolean | undefined,
): BarPlan | string {
  const t = c.table as TableParams;
  const across = dir ?? true;
  const side = missingRail(c, at, bars, dir);
  if (side) {
    const gone = c.removed?.includes(TABLE_GEN + side);
    // Rám obvodové luby staví sám, stůl jen s nohami potřebuje záznam.
    const table = gone && t.base === 'frame' ? t : putBar(t, { key: side });
    return { key: side, table, ...(gone && { restore: TABLE_GEN + side }) };
  }
  const key = nextKey(t, 'rail');
  const start: TableBar = across ? { key, x: { side: 'mid' } } : { key, y: { side: 'mid' } };
  const table = putBar(t, movedBar(m, c, start, across ? { x: at.x } : { y: at.y }));
  const made = barsOf(m, { ...c, table }).find((b) => b.key === key);
  if (!made) return 'Lub se sem nevejde';
  const axis = across ? 'x' : 'y';
  const line = (b: BarShape) => (b.path[0] as Vec2)[axis];
  const same = (b: BarShape) =>
    b.kind === 'rail' && Math.abs((b.path[0] as Vec2)[axis] - (b.path[1] as Vec2)[axis]) < 1;
  const hit = bars.some((b) => same(b) && Math.abs(line(b) - line(made)) < (b.size.w + made.size.w) / 2);
  return hit ? 'Tady už lub je' : { key, table };
}

/** Přidání nohy nebo lubu na bod desky; text = proč to nejde. Náhled v editoru i příkaz berou totéž. */
export function planBar(m: Model, c: Cabinet, kind: BarKind, at: Vec2, across?: boolean): BarPlan | string {
  const t = c.table;
  if (!t || !hasLegs(c)) return 'Nohy a luby se přidávají k podnoži Rám z profilu nebo Čtyři nohy';
  if (at.x < 0 || at.y < 0 || at.x > t.width || at.y > t.depth)
    return kind === 'leg' ? 'Noha musí stát pod deskou' : 'Lub musí být pod deskou';
  const bars = barsOf(m, c);
  return kind === 'leg'
    ? planLeg(
        m,
        c,
        at,
        bars.filter((b) => b.kind === 'leg'),
      )
    : planRail(m, c, at, bars, across);
}
