// Vlastní kóty editoru sestavy (připomínka uživatele k A5d 3: „nejde vůbec aktivovat nástroj Kóta“). Kóta
// mezi dvěma body pohledu (půdorys: x po ose / y dozadu, čelo: x po ose / z nahoru, mm); bod u hrany kusu nebo
// dílu se k ní přichytí odkazem, takže kóta jde s posunutým dílem. Přepsané číslo posune konec společného
// dílu, ke kterému kóta vede (Rozhodl Code A5d-12) – tak jde díl přesně napozicovat od čehokoli.
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { assemblyView, type AssemblyPiece, type AxisBox } from './assembly-view.ts';
import { dragSharedEnd, sharedEndGrips, type SharedEnd } from './shared-ends.ts';
import type {
  AssemblyDim,
  AssemblyDimEdge,
  AssemblyDimRef,
  AssemblyDimView,
  FurnitureAssembly,
} from './types.ts';

/** Kóta je vodorovná (měří x), když body leží víc vedle sebe než nad sebou. */
export const dimHorizontal = (pts: readonly Vec2[]): boolean => {
  const [a, b] = [pts[0], pts[pts.length - 1]];
  return !a || !b || Math.abs(b.x - a.x) >= Math.abs(b.y - a.y);
};

const O = { x: 0, y: 0 };
/** První a poslední bod kóty. */
export const dimEnds = (pts: readonly Vec2[]): [Vec2, Vec2] => [pts[0] ?? O, pts[pts.length - 1] ?? O];

/** Druhá souřadnice pohledu: y (dozadu) v půdorysu, z (nahoru) v čele. */
const second = (view: AssemblyDimView) => (view === 'plan' ? 'y' : 'z');

const edgeValue = (b: AxisBox, e: AssemblyDimEdge) => b[e];

/** Hrany, ke kterým se bod přichytí (vodorovná kóta x0 / x1, svislá y nebo z). */
function edgesFor(view: AssemblyDimView, horizontal: boolean): readonly AssemblyDimEdge[] {
  if (horizontal) return ['x0', 'x1'];
  return view === 'plan' ? ['y0', 'y1'] : ['z0', 'z1'];
}

/** Pořadí kandidátů bodu: díl, na kterém bod leží (i druhou souřadnicí), konec společného dílu, společný díl,
 *  nejmenší kus (krycí bok přes sokl nesmí vyhrát jen tím, že je tenký – připomínka A5d 3). */
function rank(m: Model, view: AssemblyDimView, h: boolean, p: Vec2, q: AssemblyPiece): number[] {
  const k = second(view);
  const at = h ? p.y : p.x;
  const lo = h ? q.box[`${k}0`] : q.box.x0;
  const hi = h ? q.box[`${k}1`] : q.box.x1;
  const on = at > lo - 1 && at < hi + 1;
  const end =
    h && !!q.shared && sharedEndGrips(m, q.id).some((g) => g.dir === 'x' && Math.abs(g.x - p.x) < 1);
  const size = (q.box.x1 - q.box.x0) * (q.box[`${k}1`] - q.box[`${k}0`]);
  return [Number(!on), Number(!end), Number(!q.shared), size];
}

const before = (a: readonly number[], b: readonly number[]) => {
  const i = a.findIndex((x, n) => x !== b[n]);
  return i >= 0 && (a[i] ?? 0) < (b[i] ?? 0);
};

/** Odkazy bodů na hrany kusů a dílů (hrana do 1 mm; pořadí kandidátů `rank`). */
export function assemblyDimRefs(
  m: Model,
  a: FurnitureAssembly,
  view: AssemblyDimView,
  pts: readonly Vec2[],
): (AssemblyDimRef | null)[] {
  const v = assemblyView(m, a);
  const h = dimHorizontal(pts);
  return pts.map((p) => {
    const at = h ? p.x : p.y;
    let best: { ref: AssemblyDimRef; r: number[] } | null = null;
    for (const q of v.pieces)
      for (const e of edgesFor(view, h)) {
        if (Math.abs(edgeValue(q.box, e) - at) >= 1) continue;
        const r = rank(m, view, h, p, q);
        if (!best || before(r, best.r)) best = { ref: { piece: q.id, edge: e }, r };
      }
    return best?.ref ?? null;
  });
}

export interface AssemblyDimShown {
  readonly id: string;
  readonly view: AssemblyDimView;
  readonly horizontal: boolean;
  /** Body po přepočtu odkazů (soustava pohledu). */
  readonly points: readonly Vec2[];
  readonly offset: number;
  readonly value: number;
}

/** Bod kóty: s odkazem na hranu kusu se jeho souřadnice podél kóty vezme z kusu (kóta jde s dílem). */
function resolved(m: Model, a: FurnitureAssembly, d: AssemblyDim): Vec2[] {
  const v = assemblyView(m, a);
  const h = dimHorizontal(d.points);
  return d.points.map((p, i) => {
    const r = d.refs?.[i];
    const q = r && v.pieces.find((x) => x.id === r.piece);
    if (!r || !q) return p;
    const val = edgeValue(q.box, r.edge);
    return h ? { x: val, y: p.y } : { x: p.x, y: val };
  });
}

/** Vlastní kóty sestavy s hodnotami (pro kresbu a pro AI). */
export function assemblyDims(m: Model, a: FurnitureAssembly, view?: AssemblyDimView): AssemblyDimShown[] {
  return (a.dims ?? [])
    .filter((d) => !view || d.view === view)
    .map((d) => {
      const pts = resolved(m, a, d);
      const h = dimHorizontal(d.points);
      const [p, q] = dimEnds(pts);
      const value = Math.round(Math.abs(h ? q.x - p.x : q.y - p.y));
      return { id: d.id, view: d.view, horizontal: h, points: pts, offset: d.offset, value };
    });
}

/** Konec společného dílu, ke kterému vede bod kóty (vodorovná kóta, hrana x0 / x1 dílu po ose). */
function sharedEndAt(
  m: Model,
  r: AssemblyDimRef | null | undefined,
  x: number,
): { id: Id; end: SharedEnd } | null {
  if (!r || !m.cabinets?.[r.piece]?.shared) return null;
  const g = sharedEndGrips(m, r.piece).find((e) => e.dir === 'x' && Math.abs(e.x - x) < 1);
  return g ? { id: r.piece, end: g.end } : null;
}

/** Který bod kóty se hýbe: konec dílu `prefer` (vybraný díl – Revit: hýbe se vybraný prvek), jinak druhý bod,
 *  jinak první (první bod = odkud se měří). */
function movingIndex(m: Model, d: AssemblyDim, pts: readonly Vec2[], prefer?: Id): number | null {
  const last = d.points.length - 1;
  const ok = (i: number) => !!sharedEndAt(m, d.refs?.[i], pts[i]?.x ?? NaN);
  const order = [last, 0];
  const mine = order.filter((i) => prefer && d.refs?.[i]?.piece === prefer && ok(i));
  return mine[0] ?? order.find(ok) ?? null;
}

/** Přepsané číslo kóty: parametry assembly.updateSharedPart, nebo důvod, proč kóta dílem nehýbe. */
export function assemblyDimMove(
  m: Model,
  a: FurnitureAssembly,
  dimId: string,
  value: number,
  prefer?: Id,
): { params: Readonly<Record<string, unknown>> } | { error: string } {
  const d = a.dims?.find((x) => x.id === dimId);
  const shown = assemblyDims(m, a).find((x) => x.id === dimId);
  if (!d || !shown) return { error: `Kóta ${dimId} v sestavě není` };
  if (!shown.horizontal) return { error: 'Svislá kóta dílem nehýbe – jen kóta po délce sestavy' };
  const i = movingIndex(m, d, shown.points, prefer);
  const at = i === null ? undefined : shown.points[i];
  const from = i === 0 ? shown.points[shown.points.length - 1] : shown.points[0];
  const end = i === null || !at ? null : sharedEndAt(m, d.refs?.[i], at.x);
  if (!end || !at || !from)
    return { error: 'Kóta nevede ke konci společného dílu – číslo jde změnit jen u kóty k dílu' };
  const side = Math.sign(at.x - from.x) || 1;
  const r = dragSharedEnd(m, end.id, end.end, from.x + side * value, { tol: 0, free: true });
  if (!r || r.error) return { error: r?.error ?? 'Díl nejde posunout' };
  return { params: r.params };
}
