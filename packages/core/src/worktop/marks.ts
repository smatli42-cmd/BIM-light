// Značky spojů pracovní desky ve výkresu (maketa menu skupiny, varianta A – DeskaSpoj): jedna značka na roh
// nebo T, kroužek s číslem uprostřed spáry (u rohu bez spoje tam, kde by spára na tupo byla). Klik na značku
// nabídne druh spoje; nabídka mění jen worktop.setJunction (stejný příkaz jako pro AI).
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { worktopCabinets } from './geometry.ts';
import { junctionEnds, resolveJunction, samePair, seamOf, type JunctionEnd } from './junctions.ts';
import { runs } from './runs.ts';
import type { Worktop } from './types.ts';

/** Značka spoje: konec řady (tento), protější konec téhož rohu (u T null) a poloha v půdorysu (mm). */
export interface JunctionMark extends JunctionEnd {
  /** Pořadí značky na desce od 1 (číslo v kroužku). */
  readonly index: number;
  /** Druhý konec téhož rohu (roh do L); na tupo „končí druhá řada“ = butt na tomto konci. */
  readonly other: { readonly cabinetId: string; readonly end: JunctionEnd['end'] } | null;
  readonly point: Vec2;
}

const known = new WeakMap<Model, Map<Worktop, JunctionMark[]>>();

/** Značky spojů desky (roh / T jednou), seřazené jako konce řad; stejný model a deska = spočítané jednou. */
export function worktopJunctionMarks(m: Model, w: Worktop): JunctionMark[] {
  const own = known.get(m) ?? new Map<Worktop, JunctionMark[]>();
  known.set(m, own);
  const marks = own.get(w) ?? marksOf(m, w);
  own.set(w, marks);
  return marks;
}

function marksOf(m: Model, w: Worktop): JunctionMark[] {
  const all = runs(m, worktopCabinets(m, w));
  const ends = junctionEnds(all, w);
  const out: JunctionMark[] = [];
  const seen: NonNullable<ReturnType<typeof resolveJunction>>[] = [];
  for (const e of ends) {
    const r = resolveJunction(all, { cabinetId: e.cabinetId, end: e.end, kind: 'butt' });
    if (!r || seen.some((x) => samePair(x, r))) continue;
    seen.push(r);
    const other = ends.find((x) => x !== e && samePairOf(all, x, r)) ?? null;
    const seam = seamOf(r, w);
    if (!seam) continue;
    const point = { x: (seam.a.x + seam.b.x) / 2, y: (seam.a.y + seam.b.y) / 2 };
    const kind = other && other.kind === 'butt' ? 'through' : e.kind;
    out.push({
      ...e,
      kind,
      index: out.length + 1,
      other: other && { cabinetId: other.cabinetId, end: other.end },
      point,
    });
  }
  return out;
}

function samePairOf(
  all: Parameters<typeof resolveJunction>[0],
  e: JunctionEnd,
  r: NonNullable<ReturnType<typeof resolveJunction>>,
) {
  const x = resolveJunction(all, { cabinetId: e.cabinetId, end: e.end, kind: 'butt' });
  return !!x && samePair(x, r);
}
