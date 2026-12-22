// Přechod mezi obrysy (navrh-3d-tvary 5.1, 5.5, T3): tělo WC, sedátko, mýdlenka. Obrysy s různým počtem bodů se
// převzorkují na stejný počet, který si odpovídá (mesh/ring-sample.ts), a spojí se stěnou. Uzavřené z konstrukce;
// chyby s cestou obrysu.
import type { Vec3 } from '../covering/frame.ts';
import type { Vec2 } from '../geometry/index.ts';
import { sampleRing, type TriMesh } from '../mesh/index.ts';
import { selfCrossAt } from '../profile/contour.ts';
import { signedArea } from '../slab/geometry.ts';
import type { Formula, LoftSection, LoftShape } from './custom-types.ts';
import { loftMesh, type LoftRing } from './loft-mesh.ts';
import { liftRow, roundEnd, wallRows, type Row, type Uvw } from './loft-wall.ts';
import { contourOf, contourProblem, num, placeOn, type ShapeCtx } from './shape-context.ts';

/** Výchozí počet bodů obrysu přechodu (navrh-3d-tvary 8, bod 11). */
export const LOFT_SEGMENTS = 64;

/** Obrys jako prstenec se zadaným počtem bodů; null = chyba (nahlášená). */
function sectionRow(s: LoftSection, path: string, n: number, c: ShapeCtx): Row | null {
  const w = num(s.at, `${path}.at`, c);
  const raw = contourOf(s.contour, `${path}.contour`, c);
  const [du, dv] = [0, 1].map((k) => {
    const f = s.shift?.[k];
    return f === undefined ? 0 : num(f, `${path}.shift[${k}]`, c);
  });
  if (w === null || !raw || du === null || dv === null) return null;
  const problem = contourProblem(raw);
  if (problem) {
    c.issues.push({ path: `${path}.contour`, message: problem });
    return null;
  }
  const pts = sampleRing(raw, n).map((q) => ({ x: q.x + (du ?? 0), y: q.y + (dv ?? 0) }));
  return { w, pts, ...(s.edge && { edge: true }) };
}

const mm = (v: number) => Math.round(v * 10) / 10;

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
  const rows = list.map((s, i) => sectionRow(s, `${path}[${i}]`, o.n, c));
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

/** Vnější stěna se zaobleným spodkem a okrajem: prstence od prvního obrysu k poslednímu. */
function outside(s: LoftShape, rows: readonly Row[], base: number, rim: number, c: ShapeCtx) {
  const at = `${c.path}.shape`;
  const height = Math.abs((rows.at(-1) as Row).w - (rows[0] as Row).w);
  if (base + rim > height + 1e-6) {
    const message = `zaoblení ${mm(base)} + ${mm(rim)} mm je víc než výška přechodu ${mm(height)} mm`;
    c.issues.push({ path: `${at}.${rim ? 'rimFillet' : 'baseFillet'}`, message });
    return null;
  }
  const top = endOf(rows, rim, true, `${at}.rimFillet`, c);
  const low = top && endOf([...top.rows].reverse(), base, true, `${at}.baseFillet`, c);
  if (!top || !low) return null;
  const rings: LoftRing[] = [
    ...[...low.arc].reverse().map((pts) => ({ pts })),
    ...[...low.rows].reverse().map((r) => ({ pts: liftRow(r), ...(r.edge && { edge: true }) })),
    ...top.arc.map((pts) => ({ pts })),
  ];
  // Hrana zaobleného konce leží tam, kde oblouk přejde do roviny.
  return markEnds(rings, !!s.sections[0]?.edge, !!s.sections.at(-1)?.edge);
}

/** Vyznačené hrany krajních obrysů na krajní prstence (i po zaoblení). */
export const markEnds = (rings: readonly LoftRing[], first: boolean, last: boolean): LoftRing[] =>
  rings.map((r, i) => ((i === 0 && first) || (i === rings.length - 1 && last) ? { ...r, edge: true } : r));

/** Síť přechodu; null = chyba (nahlášená s cestou). */
export function loft(o: Vec3, s: LoftShape, c: ShapeCtx): TriMesh | null {
  const n = Math.ceil((s.segments ?? LOFT_SEGMENTS) / 4) * 4;
  const at = `${c.path}.shape`;
  const start = filletOf(s.baseFillet, `${at}.baseFillet`, c);
  const end = filletOf(s.rimFillet, `${at}.rimFillet`, c);
  if (start === null || end === null) return null;
  const rows = sectionRows(s.sections, `${at}.sections`, { n, smooth: !!s.smooth, start, end }, c);
  const rings = rows && outside(s, rows, start, end, c);
  return rings && loftMesh(rings, (p) => placeOn(o, s.axis, p.x, p.y, p.z));
}
