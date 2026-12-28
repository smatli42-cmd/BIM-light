// Rozmístit rovnoměrně (standard ručního kreslení 2.8; Archicad Distribute, AutoCAD ALIGNSPACE): krajní prvky
// stojí, vnitřní se posunou ve směru řady tak, aby mezi sousedy byly stejné mezery, nebo stejné rozteče středů.
import { fail, type CommandContext } from '../commands/types.ts';
import { dot, type Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { moveSelection } from '../transform/registry.ts';
import type { SelectionIds } from '../transform/types.ts';
import { lineDirection } from './outline.ts';
import { distributeUnits, type Unit } from './units.ts';

export type DistributeBy = 'gap' | 'centre';

export interface DistributeOptions {
  /** Směr řady ve stupních (0 = vodorovně, 90 = svisle); chybí = podle vybraných prvků. */
  readonly angle?: number | undefined;
  readonly by?: DistributeBy | undefined;
}

/** Středy do této odchylky (mm) od spojnice krajních leží v jedné řadě. */
const IN_ROW = 1;
/** Rovnoběžné do ~0,3°. */
const PARALLEL = 0.005;
/** Menší posun (mm) je nepřesnost výpočtu. */
const STILL = 0.01;

/** Jednotkový směr; svislý a vodorovný přesně (bez 1e-17 v druhé složce). */
const unit = (a: number): Vec2 => {
  const clean = (v: number) => Math.round(v * 1e12) / 1e12;
  return { x: clean(Math.cos(a)), y: clean(Math.sin(a)) };
};
const along = (p: Vec2, a: number) => dot(p, unit(a));

function range(pts: readonly Vec2[], a: number): [number, number] {
  const ds = pts.map((p) => along(p, a));
  return [Math.min(...ds), Math.max(...ds)];
}

const mid = ([a, b]: readonly [number, number]) => (a + b) / 2;
const centre = (u: Unit): Vec2 => ({ x: mid(range(u.points, 0)), y: mid(range(u.points, Math.PI / 2)) });

/** Ze směru a kolmice ten, ve kterém jsou středy dál od sebe. */
function wider(cs: readonly Vec2[], a: number): number {
  const spread = (x: number) => ((r) => r[1] - r[0])(range(cs, x));
  return spread(a) >= spread(a + Math.PI / 2) ? a : a + Math.PI / 2;
}

/** Společný směr dlouhých prvků (příčky, krokve, čáry); null = nejsou všechny rovnoběžné. */
function commonLine(m: Model, units: readonly Unit[]): number | null {
  const as = units.map((u) => lineDirection(m, u.ids[0] ?? ''));
  const [first] = as;
  if (first === null || first === undefined) return null;
  return as.every((a) => a !== null && Math.abs(Math.sin(a - first)) < PARALLEL) ? first : null;
}

/** Směr řady: dlouhé prvky kolmo (nebo podél) k sobě, řada středů v přímce po ní, jinak vodorovně / svisle. */
function rowAngle(m: Model, units: readonly Unit[]): number {
  const cs = units.map(centre);
  const line = commonLine(m, units);
  if (line !== null) return wider(cs, line);
  const main = wider(cs, 0);
  const order = [...cs].sort((p, q) => along(p, main) - along(q, main));
  const [a, b] = [order[0] as Vec2, order.at(-1) as Vec2];
  const dir = Math.atan2(b.y - a.y, b.x - a.x);
  const off = range(cs, dir + Math.PI / 2);
  return off[1] - off[0] <= IN_ROW ? dir : main;
}

export interface Distributed {
  readonly model: Model;
  /** Výsledná mezera nebo rozteč (mm). */
  readonly step: number;
  readonly moved: number;
}

/** Posuny vnitřních prvků řady (ve směru řady). */
function shifts(rows: readonly (readonly [number, number])[], by: DistributeBy) {
  const [first, last] = [rows[0], rows.at(-1)] as [[number, number], [number, number]];
  const n = rows.length - 1;
  if (by === 'centre') {
    const step = (mid(last) - mid(first)) / n;
    return { step, by: rows.map((r, i) => mid(first) + i * step - mid(r)) };
  }
  const inner = rows.slice(1, -1).reduce((s, r) => s + r[1] - r[0], 0);
  const step = (last[0] - first[1] - inner) / n;
  let end = first[1];
  const out = rows.map((r, i) => {
    if (i === 0 || i === n) return 0;
    const d = end + step - r[0];
    end += step + r[1] - r[0];
    return d;
  });
  return { step, by: out };
}

/** Pořadí posunů, ve kterém kus nikdy nenajede na souseda, který ještě neuhnul (okna se nesmějí překrýt). */
const inOrder = <T extends { readonly d: number }>(row: readonly T[]): T[] => [
  ...row.filter((x) => x.d >= STILL).reverse(),
  ...row.filter((x) => x.d <= -STILL),
];

export function distribute(
  m: Model,
  sel: SelectionIds,
  o: DistributeOptions,
  ctx: CommandContext,
): Distributed {
  const units = distributeUnits(m, sel);
  if (units.length < 3) fail('invalid', 'K rozmístění vyber aspoň tři prvky (krajní zůstanou stát)');
  const a = o.angle === undefined ? rowAngle(m, units) : (o.angle * Math.PI) / 180;
  const row = units.map((u) => ({ u, r: range(u.points, a) })).sort((p, q) => mid(p.r) - mid(q.r));
  const s = shifts(
    row.map((x) => x.r),
    o.by ?? 'gap',
  );
  if (s.step < -STILL) fail('invalid', 'Prvky se mezi krajní dva nevejdou – posuň krajní dál od sebe');
  const dir = unit(a);
  const moves = inOrder(row.map(({ u }, i) => ({ u, d: s.by[i] ?? 0 })).slice(1, -1));
  const model = moves.reduce(
    (acc, { u, d }) => moveSelection(acc, u.sel, { x: d * dir.x, y: d * dir.y, z: 0 }, ctx),
    m,
  );
  return { model, step: s.step, moved: moves.length };
}
