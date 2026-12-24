// Sloupky zábradlí na schodišti (připomínka uživatele 2026-12-02: „sloupky nejsou na schodnicích, ale ve
// vzduchu; musí být vždy na stejném místě“; vzor Revit Baluster Placement – Baluster per tread): na rameni
// stojí sloupek na každém n-tém stupni, na všech stupních na stejném místě (u přední hrany / uprostřed / u zadní
// hrany), n je největší, při kterém rozteč po sklonu nepřesáhne rozteč typu; poslední stupeň ramene má sloupek
// vždy. Spodek sloupku je na nášlapu stupně (ne na čáře předních hran), u kotvení z boku pod ním.
import { dot, leftNormal, sub, type Vec2 } from '../geometry/index.ts';
import type { StairGeometry } from '../stair/geometry.ts';
import type { StairRun } from '../stair/layout.ts';
import { stationsOn } from '../stair/plan-winders.ts';
import { pointAtLength } from '../stair/polyline.ts';
import { pointInPolygon } from '../selection/pick.ts';
import { runPoint, treadSpan, treadTop } from '../stair/run-steps.ts';
import { SIDE_ABOVE, sideStringerTop } from '../stair/solids-assembled.ts';
import { offsetRim } from './offset.ts';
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

/** Sloupky na stupních všech ramen jedné strany (osa odsazená o inset od okraje ramene z kostry; výška a
 * poloha každého stupně z kostry – nálezy K1a-1, K1a-2). */
export function stairTreadPosts(
  g: StairGeometry,
  width: number,
  side: RailingSide,
  inset: number,
  onTread: RailingPostOnTread,
  spacing: number,
): TreadPost[] {
  const every = Math.max(1, Math.floor(spacing / Math.hypot(g.steps.tread, g.steps.riser) + 1e-9));
  // Zabíhavé rameno: čára strany = okraj ramene z kostry odsazený o inset (obecné okraje, K1c).
  const line = (run: StairRun) => offsetRim(side === 'left' ? run.left : run.right, side, inset).flat();
  return g.layout.runs.flatMap((run) =>
    run.winders
      ? winderPosts(g, run, line(run), every, onTread)
      : treadPicks(run.treads, every).map((k) => {
          const [u0, u1] = treadSpan(run, k);
          const u = u0 + FRACTION[onTread] * (u1 - u0);
          const p = runPoint(run, u, (side === 'left' ? 1 : -1) * (run.width / 2 - inset));
          const z = treadTop(g, run, k);
          return g.type.structure === 'stringers' ? { p, z, side: sideStringerTop(g, run, u) } : { p, z };
        }),
  );
}

/** Sloupky na stupních ramene se zabíhavými stupni: po čáře strany mezi průsečíky s hranami stupňů. */
function winderPosts(
  g: StairGeometry,
  run: StairRun,
  line: readonly Vec2[],
  every: number,
  onTread: RailingPostOnTread,
): TreadPost[] {
  const st = stationsOn(run, line);
  const f = FRACTION[onTread];
  return treadPicks(run.treads, every).map((k) => {
    const a = st[k - 1] as number;
    const p = pointAtLength(line, a + f * ((st[k] as number) - a));
    const z = treadTop(g, run, k);
    return g.type.structure === 'stringers'
      ? { p, z, side: z + f * (treadTop(g, run, k + 1) - z) + SIDE_ABOVE }
      : { p, z };
  });
}

/**
 * Horní líc nášlapu nebo podesty schodiště pod bodem trasy ve výšce `at` (v pásu šířky ramene + tolerance);
 * null = mimo.
 */
export function stairSurfaceZ(
  g: StairGeometry,
  width: number,
  p: Vec2,
  at: number,
  tol = 300,
): number | null {
  for (const run of g.layout.runs) {
    const { rise: h, going: b } = run;
    if (run.winders) {
      const z = winderSurface(g, run, p, at, tol);
      if (z !== null) return z;
      continue;
    }
    const d = sub(p, run.start);
    const u = dot(d, run.dir);
    const lat = Math.abs(dot(d, leftNormal(run.dir)));
    if (lat > width / 2 + tol || u < -0.5 || u > run.treads * b + 0.5) continue;
    // Rameno bez stupně (víc ramen než stupňů) má hloubku stupně 0 – dělení nulou by dalo nečíslo.
    const k = b > 0 ? Math.min(run.treads, Math.max(1, Math.floor(u / b + 1e-6) + 1)) : 0;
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

/** Vzdálenost bodu od obrysu (0 uvnitř). */
function distToOutline(o: readonly Vec2[], p: Vec2): number {
  if (pointInPolygon(p, o)) return 0;
  let best = Infinity;
  o.forEach((a, i) => {
    const b = o[(i + 1) % o.length] as Vec2;
    const d = sub(b, a);
    const t = Math.max(0, Math.min(1, dot(sub(p, a), d) / Math.max(1e-9, dot(d, d))));
    best = Math.min(best, Math.hypot(p.x - a.x - d.x * t, p.y - a.y - d.y * t));
  });
  return best;
}

/**
 * Nášlap kosého stupně pod bodem (nejbližší stupeň ramene do vzdálenosti tol; ze stupňů nad sebou ten u výšky
 * `at`); null = mimo.
 */
function winderSurface(g: StairGeometry, run: StairRun, p: Vec2, at: number, tol: number): number | null {
  let best: { d: number; z: number } | null = null;
  for (const t of g.layout.treads) {
    if (t.run !== run.index) continue;
    const away = distToOutline(t.outline, p);
    // Otáčka nad nebo pod trasou (aspoň dvě výšky daleko) se bere, jen když není nic bližšího.
    const d = away + (Math.abs(t.z - at) > 2 * run.rise + 1 ? tol : 0);
    if (away <= tol && (!best || d < best.d)) best = { d, z: t.z };
  }
  return best?.z ?? null;
}
