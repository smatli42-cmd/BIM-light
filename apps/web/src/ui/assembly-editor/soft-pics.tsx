// Panely, sedáky, opěráky a díly sestavy v čele, půdorysu a řezu jejího editoru: obrys kusu v soustavě sestavy. Kus celý
// uvnitř své skříně (panel na příčce) pohled neukazuje – je za dvířky nebo za bokem.
import {
  assemblyAxis,
  betweenOf,
  faceHostIds,
  faceOf,
  ghostBox,
  itemsOfAssembly,
  toLocal,
  worktopsOfAssembly,
  type AssemblyView,
  type AxisBox,
  type FurnitureAssembly,
  type Id,
  type Item,
  type Model,
  type Vec2,
  type Vec3,
} from '@bim-light/core';
import { flag } from '../../flags.ts';
import type { Place } from '../cabinet-panel/elevation-pic.tsx';
import { hoodsOver, itemsOnTop } from '../cabinet-menu/assembly/deck.ts';
import { flat, type AssemblyViewKind } from './assembly-pics.tsx';

export interface SoftShape {
  readonly it: Item;
  readonly box: AxisBox;
  /** Čtyřúhelníky v soustavě sestavy: zadní a přední strana. */
  readonly rings: readonly (readonly Vec3[])[];
}

const memo = new WeakMap<Model, Map<FurnitureAssembly, SoftShape[]>>();

/** Kusy k nakreslení; bez přepínače nabytek-menu žádné. */
export const softOf = (m: Model, a: FurnitureAssembly, v: AssemblyView): SoftShape[] =>
  flag('nabytek-menu') ? softShapes(m, a, v) : [];

type Rect = ReturnType<typeof flat>;

/** Obálka pohledu i s čalouněním (panel na stěně nad skříní by jinak vypadl z malého pohledu). */
export function withSoft(
  b: Rect | null,
  list: readonly SoftShape[],
  kind: AssemblyViewKind,
  cut: number | null,
): Rect | null {
  if (!b) return null;
  const all = [b, ...list.filter((q) => inCut(q, kind, cut)).map((q) => flat(q.box, kind))];
  return {
    ...b,
    x0: Math.min(...all.map((r) => r.x0)),
    x1: Math.max(...all.map((r) => r.x1)),
    z0: Math.min(...all.map((r) => r.z0)),
    z1: Math.max(...all.map((r) => r.z1)),
  };
}

/** Kusy sestavy s obálkou v její soustavě (jednou na model). */
export function softShapes(m: Model, a: FurnitureAssembly, v: AssemblyView): SoftShape[] {
  let byA = memo.get(m);
  if (!byA) memo.set(m, (byA = new Map()));
  let out = byA.get(a);
  if (!out) byA.set(a, (out = compute(m, a, v)));
  return out;
}

/** Díly sestavy, k nim věci na pracovní desce a digestoř nad ní. */
function partsIn(m: Model, a: FurnitureAssembly): Item[] {
  const deck = worktopsOfAssembly(m, a).flatMap((w) => [...itemsOnTop(m, w), ...hoodsOver(m, w)]);
  return [...new Set([...itemsOfAssembly(m, a), ...deck])];
}

function compute(m: Model, a: FurnitureAssembly, v: AssemblyView): SoftShape[] {
  const axis = assemblyAxis(m, a);
  const floor = m.storeys[a.storeyId]?.elevation ?? 0;
  if (!axis) return [];
  return partsIn(m, a).flatMap((it) => {
    const g = ghostBox(m, it);
    if (!g) return [];
    const rings = [g.back, g.front].map((r) => r.map((p) => ({ ...toLocal(axis, p), z: p.z - floor })));
    const pts = rings.flat();
    const range = (k: 'x' | 'y' | 'z') => {
      const xs = pts.map((p) => p[k]);
      return [Math.min(...xs), Math.max(...xs)] as const;
    };
    const [[x0, x1], [y0, y1], [z0, z1]] = [range('x'), range('y'), range('z')];
    const box = { x0, x1, y0, y1, z0, z1 };
    return hiddenIn(v, it, box) ? [] : [{ it, box, rings }];
  });
}

const EPS = 1;
function hiddenIn(v: AssemblyView, it: Item, b: AxisBox): boolean {
  const h = faceOf(it)?.host;
  const k = !betweenOf(it) && h ? v.pieces.find((p) => p.id === faceHostIds(h).cabinet)?.box : undefined;
  if (!k) return false;
  return (
    b.x0 >= k.x0 - EPS &&
    b.x1 <= k.x1 + EPS &&
    b.y0 >= k.y0 - EPS &&
    b.y1 <= k.y1 + EPS &&
    b.z0 >= k.z0 - EPS &&
    b.z1 <= k.z1 + EPS
  );
}

const inCut = (q: SoftShape, kind: AssemblyViewKind, cut: number | null) =>
  kind !== 'section' || cut === null || (q.box.x0 < cut && q.box.x1 > cut);

/** Kus pod bodem pohledu (mm); menší vyhrává. `covered` = je tam i skříň, ta panel na stěně za sebou zakrývá. */
export function softAt(
  list: readonly SoftShape[],
  kind: AssemblyViewKind,
  cut: number | null,
  x: number,
  z: number,
  covered: boolean,
): Item | null {
  const size = (q: SoftShape) => {
    const r = flat(q.box, kind);
    return (r.x1 - r.x0) * (r.z1 - r.z0);
  };
  const hits = list.filter((q) => {
    // Digestoř stojí sama, v tomhle editoru se nevybírá.
    if (!faceOf(q.it) && !betweenOf(q.it)) return false;
    const r = flat(q.box, kind);
    return (
      inCut(q, kind, cut) && !(covered && isBehind(q.it)) && x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1
    );
  });
  return hits.sort((p, q) => size(p) - size(q))[0]?.it ?? null;
}

const point = (kind: AssemblyViewKind, p: Vec3): Vec2 =>
  kind === 'plan' ? p : { x: kind === 'section' ? -p.y : p.x, y: p.z };

/** Panel na stěně za kusem je v čele i shora za ním: kreslí se dřív než kusy. */
const isBehind = (it: Item) => {
  const h = faceOf(it)?.host;
  return !!h && 'behind' in h;
};

export function SoftPic(p: {
  list: readonly SoftShape[];
  kind: AssemblyViewKind;
  at: Place;
  sel: Id | undefined;
  cut: number | null;
  /** Vrstva pod kusy (panely na stěně za nimi), nebo nad nimi. */
  under?: boolean;
}) {
  const { at, kind } = p;
  return (
    <>
      {p.list
        .filter((q) => inCut(q, kind, p.cut) && isBehind(q.it) === !!p.under)
        .flatMap((q) =>
          q.rings.map((r, i) => (
            <polygon
              key={`${q.it.id}${i}`}
              data-testid="asm-soft-pic"
              class={q.it.id === p.sel ? 'd-hl' : 'd-bd'}
              points={r
                .map((v) => point(kind, v))
                .map((v) => `${at.x + v.x * at.k},${at.y - v.y * at.k}`)
                .join(' ')}
            />
          )),
        )}
    </>
  );
}
