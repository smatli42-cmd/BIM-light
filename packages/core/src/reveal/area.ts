// Plochy ostění otvoru (O1): omítka a zateplení v ostění vně a uvnitř, zvlášť pro každý otvor. Měří se po hraně
// stavebního otvoru od líce stěny (u zateplení od konce jeho vrstvy) k rámu, i přes ozub a po šikmině; oblouk po
// svých 24 úsečkách. Výkaz oken (schedule/source-windows.ts) a dotaz opening.reveal.
import { clipRect, planePolygon, polygonsArea, rect } from '../covering/polygon.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { Opening } from '../opening/types.ts';
import { wallGeometryBands } from '../wall/geometry-bands.ts';
import { getWall } from '../wall/queries.ts';
import type { Profile } from '../window/cut.ts';
import { openingReveal, type OpeningReveal, type RevealPart } from './build.ts';
import { depthSteps, ringAt } from './ring.ts';
import { NO_INSET, type Inset, type RevealKind } from './stack.ts';

export interface RevealAreaRow {
  /** Výškový pás skladby stěny (sokl = 0). */
  readonly band: number;
  readonly layer: number;
  readonly materialId: Id;
  readonly kind: RevealKind;
  readonly side: 'exterior' | 'interior';
  /** Tloušťka vrstvy v ostění (mm). */
  readonly thickness: number;
  /** Hloubka od líce (povrch) nebo od konce vrstvy (zateplení) k rámu (mm). */
  readonly depth: number;
  /** Plocha (mm²). */
  readonly area: number;
}

/** Výškové rozmezí nad spodkem otvoru (výškový pás skladby stěny). */
type Heights = readonly [number, number];

/** Podíl hrany mezi výškami `h`. */
function share(y0: number, y1: number, h: Heights): number {
  const [lo, hi] = [Math.min(y0, y1), Math.max(y0, y1)];
  if (hi - lo < 1e-6) return lo >= h[0] && lo < h[1] ? 1 : 0;
  return Math.max(0, Math.min(hi, h[1]) - Math.max(lo, h[0])) / (hi - lo);
}

/** Plocha obrysu mezi výškami `h`. */
const areaIn = (ring: readonly Vec2[], h: Heights): number => {
  const [lo, hi] = [Math.max(h[0], -1e6), Math.min(h[1], 1e6)];
  return polygonsArea(clipRect(planePolygon(ring), rect(-1e6, lo, 1e6, hi)));
};

/** Plášť světlosti mezi hloubkami `v0` a `v1` ve výškách `h`; `bottom` = počítá se i spodní hrana. */
function mantle(pr: Profile, [v0, v1]: readonly [number, number], bottom: boolean, h: Heights): number {
  let sum = 0;
  let last: number | null = null;
  for (const [a, b] of depthSteps(pr, v0, v1)) {
    const e = Math.min(1e-3, (b - a) / 4);
    const [ra, rb] = [ringAt(pr, a + e), ringAt(pr, b - e)];
    // Čelo ozubu: rozdíl světlostí před zlomem a za ním.
    if (last !== null) sum += Math.abs(areaIn(ra, h) - last);
    last = areaIn(rb, h);
    const low = Math.min(...ra.map((q) => q.y));
    ra.forEach((p, i) => {
      const n = (i + 1) % ra.length;
      const [q, p1, q1] = [ra[n], rb[i], rb[n]];
      if (!q || !p1 || !q1) return;
      if (!bottom && Math.abs(p.y - low) < 1e-6 && Math.abs(q.y - low) < 1e-6) return;
      sum += stripArea(p, q, p1, q1, b - a) * share((p.y + p1.y) / 2, (q.y + q1.y) / 2, h);
    });
  }
  return sum;
}

/** Plocha pruhu ostění mezi hranou `p`–`q` a její polohou `p1`–`q1` o `depth` hlouběji. */
function stripArea(p: Vec2, q: Vec2, p1: Vec2, q1: Vec2, depth: number): number {
  const [l0, l1] = [Math.hypot(q.x - p.x, q.y - p.y), Math.hypot(q1.x - p1.x, q1.y - p1.y)];
  if (l0 < 1e-6 && l1 < 1e-6) return 0;
  const [dx, dy] =
    l0 > 1e-6 ? [(q.x - p.x) / l0, (q.y - p.y) / l0] : [(q1.x - p1.x) / l1, (q1.y - p1.y) / l1];
  // Šikmá hloubka: o kolik se hrana posune kolmo na sebe.
  const shift = (p1.x - p.x) * dy - (p1.y - p.y) * dx;
  return ((l0 + l1) / 2) * Math.hypot(depth, shift);
}

/** Od které hloubky se kousek měří: povrch od líce stěny, zateplení od konce své vrstvy. */
function span(r: OpeningReveal, w: RevealPart): [number, number] {
  if (w.kind === 'insulation') return [w.v0, w.v1];
  return w.side === 'exterior' ? [r.faces[0], w.v1] : [w.v0, r.faces[1]];
}

const thicker = (from: Inset, to: Inset) => Math.round((to.side - from.side) * 10) / 10;

/** Vrstvy v ostění otvoru a jejich plochy po výškových pásech stěny; nika = prázdné. */
export function revealAreas(model: Model, o: Opening): RevealAreaRow[] {
  const bands = wallGeometryBands(model, getWall(model, o.hostId));
  return [...new Set(bands.map((b) => b.band))].flatMap((band) => {
    const own = bands.filter((b) => b.band === band);
    const [b, last] = [own[0], own.at(-1)];
    const opening = b?.model.openings[o.id];
    const r = b && opening && openingReveal(b.model, opening, b.wall);
    if (!r || !last) return [];
    const from = r.place.bottom;
    return bandAreas(r, band, [b.bottom - from, last.top - from]).filter((x) => x.area > 0);
  });
}

function bandAreas(r: OpeningReveal, band: number, h: Heights): RevealAreaRow[] {
  const rough = r.profile(NO_INSET);
  return r.parts.map((w) => {
    const depths = span(r, w);
    const bottom = w.to.bottom > w.from.bottom || r.place.type.shape.kind === 'round';
    return {
      band,
      layer: w.layer,
      materialId: r.layers.find((l) => l.index === w.layer)?.materialId ?? '',
      kind: w.kind,
      side: w.side,
      thickness: thicker(w.from, w.to),
      depth: depths[1] - depths[0],
      area: mantle(rough, depths, bottom, h),
    };
  });
}

/** Plocha jednoho druhu na jedné straně (mm²): povrchy ve více vrstvách kryjí tutéž plochu, bere se největší. */
export function revealArea(
  rows: readonly RevealAreaRow[],
  kind: RevealKind,
  side: RevealAreaRow['side'],
): number {
  const byBand = new Map<number, number>();
  for (const x of rows)
    if (x.kind === kind && x.side === side) byBand.set(x.band, Math.max(byBand.get(x.band) ?? 0, x.area));
  return [...byBand.values()].reduce((a, b) => a + b, 0);
}
