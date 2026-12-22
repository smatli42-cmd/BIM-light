// Obrysy přechodu a prohlubně na prstence (navrh-3d-tvary 5.1, T3–T4): výpočet vzorců, převzorkování, pořadí výšek,
// stěna mezi obrysy a její zaoblené konce. Chyby s cestou obrysu.
import type { Vec2 } from '../geometry/index.ts';
import { sampleRing } from '../mesh/index.ts';
import { selfCrossAt } from '../profile/contour.ts';
import { slopedRing } from './loft-slope.ts';
import { signedArea } from '../slab/geometry.ts';
import type { Formula, LoftSection } from './custom-types.ts';
import { roundEnd, wallRows, type Row, type Uvw } from './loft-wall.ts';
import { contourOf, contourProblem, num, type ShapeCtx } from './shape-context.ts';

/** Body obrysu: zadaný obrys převzorkovaný, nebo předchozí obrys zmenšený podle sklonu stěny. */
function sectionPoints(
  s: LoftSection,
  path: string,
  n: number,
  w: number | null,
  before: Row | null,
  c: ShapeCtx,
) {
  if (s.slope !== undefined)
    return w === null || !before ? null : slopedRing(before, s.slope, w, `${path}.slope`, c);
  const raw = s.contour ? contourOf(s.contour, `${path}.contour`, c) : null;
  if (!raw) return null;
  const problem = contourProblem(raw);
  if (!problem) return sampleRing(raw, n);
  c.issues.push({ path: `${path}.contour`, message: problem });
  return null;
}

/** Obrys jako prstenec se zadaným počtem bodů; null = chyba (nahlášená). */
function sectionRow(s: LoftSection, path: string, n: number, before: Row | null, c: ShapeCtx): Row | null {
  const w = num(s.at, `${path}.at`, c);
  const ring = sectionPoints(s, path, n, w, before, c);
  const r = filletOf(s.fillet, `${path}.fillet`, c);
  const [du, dv] = [0, 1].map((k) => {
    const f = s.shift?.[k];
    return f === undefined ? 0 : num(f, `${path}.shift[${k}]`, c);
  });
  if (w === null || !ring || du === null || dv === null || r === null) return null;
  const pts = ring.map((q) => ({ x: q.x + (du ?? 0), y: q.y + (dv ?? 0) }));
  return {
    ...{ w, pts },
    ...(s.edge !== undefined && { edge: s.edge }),
    ...(r > 0 && { fillet: { r, path: `${path}.fillet` } }),
  };
}

export const mm = (v: number) => Math.round(v * 10) / 10;

/** Vypuklý obrys nemůže protnout sám sebe – kontrola průniku se u něj nedělá. */
function convex(pts: readonly Vec2[]): boolean {
  const n = pts.length;
  return pts.every((b, i) => {
    const [a, d] = [pts[(i + n - 1) % n] as Vec2, pts[(i + 1) % n] as Vec2];
    return (b.x - a.x) * (d.y - b.y) - (b.y - a.y) * (d.x - b.x) > -1e-6;
  });
}

const areaOf = (r: Row) => Math.abs(signedArea(r.pts));

/**
 * Konec, ke kterému se stěna rozšiřuje: plný obrys drží už na začátku zaoblení, aby zaoblení nezmenšilo míry
 * předmětu (mýdlenka 130 zůstane 130). Zužující se konec se zaoblí přímo ze šikmé stěny.
 */
function heldEnd(rows: readonly Row[], r: number): { readonly rows: Row[]; readonly tail: Row[] } {
  const [end, next] = [rows.at(-1) as Row, rows.at(-2) as Row];
  const room = end.w - next.w;
  if (r < 1e-6 || r > Math.abs(room) * 0.95 || areaOf(end) <= areaOf(next) * 1.001)
    return { rows: [...rows], tail: [] };
  return { rows: [...rows.slice(0, -1), { w: end.w - Math.sign(room) * r, pts: end.pts }], tail: [end] };
}

/** Stěna mezi obrysy s připravenými konci pro zaoblení poloměry `start` a `end`. */
function heldWall(all: readonly Row[], o: SectionOptions): Row[] {
  const end = heldEnd(all, o.end);
  const start = heldEnd([...end.rows].reverse(), o.start);
  return [...start.tail, ...wallRows([...start.rows].reverse(), o.smooth), ...end.tail];
}

export interface SectionOptions {
  readonly n: number;
  readonly smooth: boolean;
  /** Zaoblení u prvního a posledního obrysu. */
  readonly start: number;
  readonly end: number;
}

/** Obrysy na prstence, pořadí výšek a stěna mezi nimi; `path` = seznam obrysů. */
export function sectionRows(
  list: readonly LoftSection[],
  path: string,
  o: SectionOptions,
  c: ShapeCtx,
): Row[] | null {
  const rows: (Row | null)[] = [];
  for (const [i, s] of list.entries()) rows.push(sectionRow(s, `${path}[${i}]`, o.n, rows[i - 1] ?? null, c));
  if (rows.some((r) => !r)) return null;
  const all = rows as Row[];
  const dir = Math.sign((all.at(-1) as Row).w - (all[0] as Row).w);
  for (let i = 1; i < all.length; i++) {
    const [a, b] = [all[i - 1] as Row, all[i] as Row];
    if ((b.w - a.w) * dir > 1e-6) continue;
    c.issues.push({
      path: `${path}[${i}].at`,
      message: `výška ${mm(b.w)} – obrysy musí jít po ose jedním směrem (předchozí ${mm(a.w)})`,
    });
    return null;
  }
  const wall = heldWall(all, o);
  const bad = wall.find((r) => !convex(r.pts) && selfCrossAt(r.pts));
  if (!bad) return wall;
  c.issues.push({
    path,
    message: `stěna mezi obrysy se u výšky ${mm(bad.w)} kříží – obrysy jsou si málo podobné, vlož mezi ně další`,
  });
  return null;
}

/** Nepovinný nezáporný rozměr zaoblení; null = chyba. */
export function filletOf(f: Formula | undefined, path: string, c: ShapeCtx): number | null {
  const r = f === undefined ? 0 : num(f, path, c);
  if (r === null || r >= 0) return r;
  c.issues.push({ path, message: `zaoblení ${mm(r)} – nesmí být záporné` });
  return null;
}

/** Zaoblený konec stěny s hláškou, kolik se vejde. */
export function endOf(rows: readonly Row[], r: number, inward: boolean, path: string, c: ShapeCtx) {
  if (r < 1e-6) return { rows: [...rows], arc: [] as Uvw[][] };
  const out = roundEnd(rows, r, inward);
  if ('rows' in out) return out;
  c.issues.push({ path, message: `zaoblení ${mm(r)} mm se nevejde – nejvýš ${out.max} mm` });
  return null;
}
