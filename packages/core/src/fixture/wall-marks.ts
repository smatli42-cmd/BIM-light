// Zařizovací předměty na jedné stěně místnosti (docs/navrh-zarizovaci-predmety.md, Z3): co na stěně stojí a kde má osu
// nebo kraj. Jeden výpočet pro kóty v půdorysu, kresbu v pohledu na stěnu i dotaz AI, takže čísla všude souhlasí.
import { add, cross, dot, mul, sub, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { itemFrame, itemOutline, itemShape } from '../item/frame.ts';
import { typeFunction } from '../item/functions.ts';
import { slotOf } from '../item/mount-types.ts';
import type { Item } from '../item/types.ts';
import type { Model } from '../model/types.ts';
import { ITEM_EDGE, itemDimEdge } from './dim-edges.ts';
import { inWorktop, isDouble, isDrainerSink, isFixture, isScreen, isShower, limitKind } from './kind.ts';
import { isMain } from './main.ts';
import { outletsOf, type OutletGroup } from './outlets.ts';

/** Rovný líc stěny místnosti při pohledu zevnitř: u zleva doprava. */
export interface WallSpan {
  readonly storeyId: Id;
  /** Střed úseku líce a směr do místnosti. */
  readonly at: Vec2;
  readonly inward: Vec2;
  readonly length: number;
}

/** Osa nebo kraj předmětu na stěně; `edge` = hrana pro kótu (dim-edges.ts). */
export interface WallMark {
  readonly itemId: Id;
  readonly edge: number;
  readonly u: number;
}

export interface WallFixture {
  readonly it: Item;
  readonly marks: readonly WallMark[];
  /** Vývody a výšky na této stěně; null = předmět je tu nemá. */
  readonly outlets: (OutletGroup & { readonly u: number }) | null;
}

/** Dotyk stěny (mm), zanoření do omítky a nejmenší společný úsek. */
const [TOUCH, SUNK, OVER] = [60, 30, 5];
/** Předmět v desce smí mít záda takhle daleko od líce (mm). */
const TOP_REACH = 800;

export const rightOf = (w: Pick<WallSpan, 'inward'>): Vec2 => ({ x: -w.inward.y, y: w.inward.x });
/** Bod půdorysu na stěně: u po líci, s od líce do místnosti. */
export const onWall = (w: WallSpan, p: Vec2) => ({
  u: w.length / 2 + dot(sub(p, w.at), rightOf(w)),
  s: dot(sub(p, w.at), w.inward),
});

type Touch = 'back' | 'side' | 'top';

/** Jak předmět na stěnu dosedá; null = nepatří k ní. */
function touchOf(m: Model, it: Item, w: WallSpan): Touch | null {
  const s = itemShape(m, it);
  if (!s) return null;
  const pts = itemOutline(m, it).map((p) => onWall(w, p));
  const [lo, hi] = [Math.min(...pts.map((p) => p.u)), Math.max(...pts.map((p) => p.u))];
  if (Math.min(hi, w.length) - Math.max(lo, 0) < OVER) return null;
  const near = Math.min(...pts.map((p) => p.s));
  const facing = dot(itemFrame(m, it, s.width).ey, w.inward);
  if (inWorktop(m, it))
    return facing > 0.99 && near > -SUNK && near < TOP_REACH && (lo + hi) / 2 > 0 && (lo + hi) / 2 < w.length
      ? 'top'
      : null;
  if (near < -SUNK || near > TOUCH) return null;
  return facing > 0.99 ? 'back' : 'side';
}

/** Které hrany se na stěně kótují: osa (u dvojumyvadla obě), u vany, sprchy a spotřebiče kraje, u sprchy na stěně baterie její osa. */
function edgesOf(m: Model, it: Item, touch: Touch): readonly number[] {
  const { left, right, back, front, axis, sideTap, leftBowl, rightBowl, sinkBowl } = ITEM_EDGE;
  const appliance = typeFunction(m.itemTypes[it.typeId]) === 'appliance';
  if (isShower(m, it)) {
    if (touch === 'side') return it.params['tap'] === 'Boční' ? [sideTap] : [back, front];
    return it.params['tap'] === 'Zadní' ? [left, axis, right] : [left, right];
  }
  if (isScreen(m, it)) return touch === 'back' ? [left, right] : [];
  if (appliance || limitKind(m, it) === 'bath') return touch === 'side' ? [back, front] : [left, right];
  if (touch === 'side') return [];
  if (isDrainerSink(m, it)) return [sinkBowl];
  return isDouble(m, it) ? [leftBowl, rightBowl] : [axis];
}

/** Ze dvou líců tenkého skla ten, který je dál od rohu: za sklem u rohu je sprcha, měří se z druhé strany. */
function outerOf(marks: readonly WallMark[], w: WallSpan): WallMark[] {
  const fromCorner = (k: WallMark) => Math.min(k.u, w.length - k.u);
  return [...marks].sort((a, b) => fromCorner(b) - fromCorner(a)).slice(0, 1);
}

function marksOf(m: Model, it: Item, w: WallSpan, touch: Touch): WallMark[] {
  const all = edgesOf(m, it, touch).flatMap((edge) => {
    const e = itemDimEdge(m, it.id, edge);
    const along = e && sub(e.end, e.start);
    if (!e || !along || Math.abs(cross(along, w.inward)) > 0.01 * Math.hypot(along.x, along.y)) return [];
    const { u } = onWall(w, e.start);
    return u > 1 && u < w.length - 1 ? [{ itemId: it.id, edge, u }] : [];
  });
  return isScreen(m, it) ? outerOf(all, w) : all;
}

function outletsHere(m: Model, it: Item, w: WallSpan): WallFixture['outlets'] {
  const g = outletsOf(m, it);
  if (!g || dot(g.out, w.inward) < 0.99) return null;
  const { u, s } = onWall(w, g.at);
  return s > -SUNK && s < g.reach && u > 0 && u < w.length ? { ...g, u } : null;
}

/** Předměty na stěně zleva doprava: zařizovací předměty a spotřebiče, které se jí dotýkají nebo jsou v desce před ní. */
export function wallFixtures(m: Model, w: WallSpan): WallFixture[] {
  return Object.values(m.items ?? {})
    .filter((it) => it.storeyId === w.storeyId && isMain(it) && !slotOf(it))
    .filter((it) => isFixture(m, it) || typeFunction(m.itemTypes[it.typeId]) === 'appliance')
    .flatMap((it) => {
      const touch = touchOf(m, it, w);
      return touch ? [{ it, marks: marksOf(m, it, w, touch), outlets: outletsHere(m, it, w) }] : [];
    })
    .sort((a, b) => leftOf(m, a.it, w) - leftOf(m, b.it, w));
}

const leftOf = (m: Model, it: Item, w: WallSpan) =>
  Math.min(...itemOutline(m, it).map((p) => onWall(w, p).u));

/** Osy a kraje na stěně zleva doprava, každé místo jednou (WC dotýkající se sprchy má jednu čáru). */
export function wallMarks(fs: readonly WallFixture[]): WallMark[] {
  const all = fs.flatMap((f) => f.marks).sort((a, b) => a.u - b.u);
  return all.filter((k, i) => i === 0 || k.u - (all[i - 1] as WallMark).u > 1);
}

/** Bod ve výšce líce: `s` od líce do místnosti. */
export const wallPoint = (w: WallSpan, u: number, s: number): Vec2 =>
  add(w.at, add(mul(rightOf(w), u - w.length / 2), mul(w.inward, s)));
