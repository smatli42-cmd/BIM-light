// Obrys profilu odvozený z kresby bloku (Editor 2D ED5, STAV-editor-2d Rozhodl Code 50): čáry, oblouky,
// kružnice a křivky (mimo role Pomocná) se spojí do uzavřených kruhů (konce do 0,1 mm, jako Spojit); největší
// kruh je vnější obrys, ostatní otvory. Kontrola: uzavřený obrys, bez křížení, otvory uvnitř a ne v sobě.
// Chyba nese české znění a místo (mm bloku), aby ji okno ukázalo značkou.
import { joinShapes } from '../drafting/ops/join.ts';
import { DRAFT_JOIN_TOL } from '../drafting/ops/curve.ts';
import { draftSignedArea, pathPoints } from '../drafting/path.ts';
import type { DraftItem, DraftShape } from '../drafting/types.ts';
import { dist, type Vec2 } from '../geometry/index.ts';
import {
  normalizeContour,
  pointInRing,
  ringInside,
  ringPath,
  ringPolygon,
  ringsCrossAt,
  selfCrossAt,
} from './contour.ts';
import type { Contour } from './types.ts';

export interface ProfileIssue {
  readonly message: string;
  /** Místo chyby (mm bloku); chybí = celý profil. */
  readonly at?: Vec2;
}

export type ContourResult =
  | { readonly ok: true; readonly contour: Contour }
  | { readonly ok: false; readonly issues: readonly ProfileIssue[] };

/** Mezera menší než tohle se hlásí jako „mezera“ mezi dvěma konci, větší jako volný konec. */
const GAP_HINT = 5;

const num = (v: number) => String(Math.round(v * 10) / 10).replace('.', ',');
export const pointText = (p: Vec2): string => `[${num(p.x)}; ${num(p.y)}]`;

/** Tvary, ze kterých se skládá obrys (texty, kóty, šrafy a pomocné čáry ne). */
export const outlineShapes = (items: readonly DraftItem[]): DraftShape[] =>
  items
    .filter((d) => d.role !== 'aux')
    .map((d) => d.shape)
    .filter((s) => s.kind === 'line' || s.kind === 'arc' || s.kind === 'circle' || s.kind === 'polyline');

/** Uzavřený tvar jako kruh obrysu (křivka s konci do 0,1 mm se uzavře); null = otevřený. */
function closedRing(s: DraftShape): Contour | null {
  if (s.kind === 'circle')
    return {
      points: [
        { x: s.center.x + s.radius, y: s.center.y },
        { x: s.center.x - s.radius, y: s.center.y },
      ],
      bulges: [1, 1],
    };
  if (s.kind !== 'polyline' || s.path.points.length < 2) return null;
  const pts = s.path.points;
  const ends = dist(pts[0] as Vec2, pts[pts.length - 1] as Vec2) <= DRAFT_JOIN_TOL;
  if (!s.path.closed && !(ends && pts.length > 2)) return null;
  const points = s.path.closed ? pts : pts.slice(0, -1);
  return { points, bulges: points.map((_, i) => s.path.bulges[i] ?? 0) };
}

/** Konce otevřeného tvaru. */
function endsOf(s: DraftShape): Vec2[] {
  if (s.kind === 'line') return [s.a, s.b];
  if (s.kind === 'arc') {
    const at = (a: number) => ({
      x: s.center.x + s.radius * Math.cos(a),
      y: s.center.y + s.radius * Math.sin(a),
    });
    return [at(s.start), at(s.end)];
  }
  if (s.kind === 'polyline') {
    const pts = pathPoints(s.path);
    return pts.length ? [pts[0] as Vec2, pts[pts.length - 1] as Vec2] : [];
  }
  return [];
}

/** Kruhy z uzavřených tvarů a z řetězů navazujících čar; volné konce zbylých řetězů. */
function collectRings(shapes: readonly DraftShape[]): { rings: Contour[]; free: Vec2[] } {
  const rings: Contour[] = [];
  const open: DraftShape[] = [];
  for (const s of shapes) {
    const r = closedRing(s);
    if (r) rings.push(r);
    else open.push(s);
  }
  const used = new Set<number>();
  const free: Vec2[] = [];
  for (const g of joinShapes(open)) {
    g.items.forEach((i) => used.add(i));
    const r = closedRing(g.shape);
    if (r) rings.push(r);
    else free.push(...endsOf(g.shape));
  }
  open.forEach((s, i) => !used.has(i) && free.push(...endsOf(s)));
  return { rings, free };
}

/** Hlášky k volným koncům: blízké dvojice jako mezera, ostatní jako volný konec. */
function gapIssues(free: readonly Vec2[]): ProfileIssue[] {
  const out: ProfileIssue[] = [];
  const done = new Set<number>();
  free.forEach((p, i) => {
    if (done.has(i)) return;
    let best = -1;
    free.forEach((q, j) => {
      if (j !== i && !done.has(j) && (best < 0 || dist(p, q) < dist(p, free[best] as Vec2))) best = j;
    });
    const d = best >= 0 ? dist(p, free[best] as Vec2) : Infinity;
    done.add(i);
    if (d < GAP_HINT) {
      done.add(best);
      out.push({ message: `Obrys není uzavřený – mezera ${num(d)} mm u ${pointText(p)}`, at: p });
    } else out.push({ message: `Obrys není uzavřený – volný konec u ${pointText(p)}`, at: p });
  });
  return out;
}

/** Křížení hran v kruhu a mezi kruhy. */
function crossIssues(rings: readonly Contour[]): ProfileIssue[] {
  const polys = rings.map(ringPolygon);
  const out: ProfileIssue[] = [];
  polys.forEach((p, i) => {
    const x = selfCrossAt(p);
    if (x) out.push({ message: `Obrys se kříží sám se sebou u ${pointText(x)}`, at: x });
    for (let j = i + 1; j < polys.length; j++) {
      const y = ringsCrossAt(p, polys[j] as Vec2[]);
      if (y) out.push({ message: `Dva obrysy se protínají u ${pointText(y)}`, at: y });
    }
  });
  return out;
}

/** Vnější obrys (největší) a otvory; hlášky k tvarům mimo obrys a k otvorům v otvorech. */
function assemble(rings: readonly Contour[]): ContourResult {
  const area = (r: Contour) => Math.abs(draftSignedArea(ringPath(r)));
  const sorted = [...rings].sort((a, b) => area(b) - area(a));
  const outer = sorted[0] as Contour;
  const holes = sorted.slice(1);
  const issues: ProfileIssue[] = [];
  holes.forEach((h, i) => {
    const at = h.points[0] as Vec2;
    if (!ringInside(h, outer))
      issues.push({
        message: `Tvar u ${pointText(at)} leží mimo obrys – profil má jeden vnější obrys, otvory kresli uvnitř`,
        at,
      });
    else if (holes.some((o, j) => j !== i && area(o) > area(h) && pointInRing(at, ringPolygon(o))))
      issues.push({ message: `Otvor u ${pointText(at)} leží v jiném otvoru`, at });
  });
  if (issues.length) return { ok: false, issues };
  return { ok: true, contour: normalizeContour({ ...outer, ...(holes.length && { holes }) }) };
}

/** Obrys profilu z položek kresby bloku, nebo seznam chyb. */
export function contourFromDrafts(items: readonly DraftItem[]): ContourResult {
  const { rings, free } = collectRings(outlineShapes(items));
  const issues = [...gapIssues(free), ...crossIssues(rings)];
  if (issues.length) return { ok: false, issues };
  if (!rings.length)
    return {
      ok: false,
      issues: [{ message: 'V profilu není uzavřený obrys – nakresli ho čarami, křivkou nebo kružnicí' }],
    };
  return assemble(rings);
}

/** Chyby obrysu zadaného přímo body (příkaz, AI) – stejná pravidla jako u obrysu z kresby. */
export function contourIssues(c: Contour): readonly ProfileIssue[] {
  const { holes = [], ...outer } = c;
  if (Math.abs(draftSignedArea(ringPath(outer))) < 1e-6)
    return [{ message: 'Obrys má nulovou plochu – body leží v přímce' }];
  const rings = [outer, ...holes];
  const cross = crossIssues(rings);
  if (cross.length) return cross;
  const r = assemble(rings);
  return r.ok ? [] : r.issues;
}
