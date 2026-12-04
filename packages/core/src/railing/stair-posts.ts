// Sloupky zábradlí na schodišti (připomínka uživatele 2026-12-02: „sloupky nejsou na schodnicích, ale ve
// vzduchu; musí být vždy na stejném místě“; vzor Revit Baluster Placement – Baluster per tread): na rameni
// stojí sloupek na každém n-tém stupni, na všech stupních na stejném místě (u přední hrany / uprostřed / u zadní
// hrany), n je největší, při kterém rozteč po sklonu nepřesáhne rozteč typu; poslední stupeň ramene má sloupek
// vždy. Spodek sloupku je na nášlapu stupně (ne na čáře předních hran), u kotvení z boku pod ním.
import { add, dot, leftNormal, mul, sub, type Vec2 } from '../geometry/index.ts';
import type { StairGeometry } from '../stair/geometry.ts';
import { sideStringerTop } from '../stair/solids-assembled.ts';
import type { RailingPostOnTread, RailingSide } from './types.ts';

export interface TreadPost {
  readonly p: Vec2;
  /** Horní líc nášlapu pod sloupkem (mm nad ±0). */
  readonly z: number;
  /** Horní hrana boční schodnice u sloupku (schodiště s bočními schodnicemi) – odtud kotvení z boku. */
  readonly side?: number;
}

const FRACTION: Record<RailingPostOnTread, number> = { front: 0.2, middle: 0.5, back: 0.8 };

/** Čísla stupňů ramene se sloupkem (1…treads): 1, 1 + n, 1 + 2n…, a vždy poslední. */
export function treadPicks(treads: number, every: number): number[] {
  const out: number[] = [];
  for (let k = 1; k <= treads; k += Math.max(1, every)) out.push(k);
  if (treads > 0 && out[out.length - 1] !== treads) out.push(treads);
  return out;
}

/** Sloupky na stupních všech ramen jedné strany (osa odsazená o inset od okraje). */
export function stairTreadPosts(
  g: StairGeometry,
  width: number,
  side: RailingSide,
  inset: number,
  onTread: RailingPostOnTread,
  spacing: number,
): TreadPost[] {
  const { riser: h, tread: b } = g.steps;
  const every = Math.max(1, Math.floor(spacing / Math.hypot(b, h) + 1e-9));
  const o = (side === 'left' ? 1 : -1) * (width / 2 - inset);
  return g.layout.runs.flatMap((run) =>
    treadPicks(run.treads, every).map((k) => {
      const u = (k - 1 + FRACTION[onTread]) * b;
      const p = add(add(run.start, mul(run.dir, u)), mul(leftNormal(run.dir), o));
      const z = run.zStart + k * h;
      return g.type.structure === 'stringers' ? { p, z, side: sideStringerTop(g, run, u) } : { p, z };
    }),
  );
}

/** Horní líc nášlapu nebo podesty schodiště pod bodem (v pásu šířky ramene + tolerance); null = mimo. */
export function stairSurfaceZ(g: StairGeometry, width: number, p: Vec2, tol = 300): number | null {
  const { riser: h, tread: b } = g.steps;
  for (const run of g.layout.runs) {
    const d = sub(p, run.start);
    const u = dot(d, run.dir);
    const lat = Math.abs(dot(d, leftNormal(run.dir)));
    if (lat > width / 2 + tol || u < -0.5 || u > run.treads * b + 0.5) continue;
    const k = Math.min(run.treads, Math.max(1, Math.floor(u / b + 1e-6) + 1));
    return run.zStart + k * h;
  }
  for (const l of g.layout.landings) {
    const xs = l.outline.map((q) => q.x);
    const ys = l.outline.map((q) => q.y);
    const inBox =
      p.x >= Math.min(...xs) - tol &&
      p.x <= Math.max(...xs) + tol &&
      p.y >= Math.min(...ys) - tol &&
      p.y <= Math.max(...ys) + tol;
    if (inBox) return l.z;
  }
  return null;
}
