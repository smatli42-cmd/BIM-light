// Prohlubeň přechodu (navrh-3d-tvary 5.1, T4): vana, mísa umyvadla a WC, dřez. Těleso je jeden uzavřený plášť –
// vnější stěna, okraj, vnitřní stěna a dno, nic se neodečítá. Kontroluje šířku okraje, tloušťku stěny a dna;
// chyba říká, který obrys to je a o kolik.
import type { Vec2 } from '../geometry/index.ts';
import { pointInRing } from '../profile/contour.ts';
import type { LoftHollow, LoftShape } from './custom-types.ts';
import { arcRings, ringOf, type LoftRing } from './loft-mesh.ts';
import { endOf, filletOf, mm, sectionRows } from './loft-sections.ts';
import { rowAt, type Row } from './loft-wall.ts';
import { num, type ShapeCtx } from './shape-context.ts';

/** Nejmenší tloušťka stěny, když ji šablona nezadá (mm). */
export const DEFAULT_WALL = 3;
/** Rezerva zaokrouhlení (mm). */
const TOL = 0.01;
/** Užší zbytek rovného okraje (mm) je jen nepřesnost tětiv zaoblených rohů – okraj je plně kulatý. */
const CLOSED = 0.5;
/** Tětivy zaoblených rohů zmenší odstup obrysů o zlomek mm – tolik se tloušťce odpustí. */
const CHORD = 0.2;

/** Nahoru na desetiny – rada „zmenši aspoň o“ musí stačit. */
const upTo = (v: number) => Math.ceil(v * 10 - 1e-6) / 10;

function toSegment(p: Vec2, a: Vec2, b: Vec2): number {
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const l2 = dx * dx + dy * dy;
  const t = l2 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2)) : 0;
  return Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t);
}

/** Vzdálenost bodu uvnitř obrysu k obrysu; záporná = bod je venku. */
function depthIn(ring: readonly Vec2[], p: Vec2): number {
  let d = Infinity;
  ring.forEach((a, i) => (d = Math.min(d, toSegment(p, a, ring[(i + 1) % ring.length] as Vec2))));
  return pointInRing(p, ring) ? d : -d;
}

/** Nejmenší odstup vnitřního obrysu od vnějšího v téže rovině (záporný = přesahuje). */
const gap = (outer: readonly Vec2[], inner: readonly Vec2[]) =>
  inner.reduce((m, p) => Math.min(m, depthIn(outer, p)), Infinity);

/** Prostorová vzdálenost vnitřních bodů od vnější stěny (šikmá stěna je tenčí než vodorovný odstup). */
function skew(outer: readonly Row[], inner: Row): number {
  let best = Infinity;
  const n = inner.pts.length;
  for (let i = 0; i < n; i += 2) {
    const p = inner.pts[i] as Vec2;
    for (let k = 1; k < outer.length; k++) {
      const [a, b] = [outer[k - 1] as Row, outer[k] as Row];
      for (let j = 0; j < n; j += 2) {
        const [q, r] = [a.pts[j] as Vec2, b.pts[j] as Vec2];
        const [ux, uy, uz] = [r.x - q.x, r.y - q.y, b.w - a.w];
        const [vx, vy, vz] = [p.x - q.x, p.y - q.y, inner.w - a.w];
        const l2 = ux * ux + uy * uy + uz * uz;
        const t = l2 ? Math.max(0, Math.min(1, (ux * vx + uy * vy + uz * vz) / l2)) : 0;
        const d2 = (vx - ux * t) ** 2 + (vy - uy * t) ** 2 + (vz - uz * t) ** 2;
        if (d2 < best) best = d2;
      }
    }
  }
  return Math.sqrt(best);
}

/** Index vnitřního obrysu nejblíž výšce (cesta v hlášce). */
const nearest = (at: readonly number[], w: number) =>
  at.reduce((b, v, i) => (Math.abs(v - w) < Math.abs((at[b] as number) - w) ? i : b), 0);

/** Kontrola stěny a dna; false = chyba (nahlášená). */
function thickEnough(
  h: LoftHollow,
  o: { readonly outer: readonly Row[]; readonly inner: readonly Row[]; readonly at: readonly number[] },
  path: string,
  c: ShapeCtx,
): boolean {
  const wall = h.wall === undefined ? DEFAULT_WALL : num(h.wall, `${path}.wall`, c);
  if (wall === null) return false;
  const fail = (w: number, message: string) => {
    c.issues.push({ path: `${path}.sections[${nearest(o.at, w)}]`, message });
    return false;
  };
  const [base, top] = [o.outer[0] as Row, o.outer.at(-1) as Row];
  const floor = o.inner.at(-1) as Row;
  const dir = Math.sign(top.w - base.w);
  const under = (floor.w - base.w) * dir;
  if (!h.through && under < wall - TOL)
    return fail(
      floor.w,
      under < 0
        ? `dno prohlubně je ${mm(-under)} mm pod spodkem předmětu – posuň ho aspoň na ${mm(base.w + dir * wall)}`
        : `dno má tloušťku jen ${mm(under)} mm, nejméně ${mm(wall)} – posuň ho aspoň na ${mm(base.w + dir * wall)}`,
    );
  for (const r of o.inner) {
    const flat = gap(rowAt(o.outer, r.w).pts, r.pts);
    if (flat < -CHORD)
      return fail(r.w, `vnitřní obrys přesahuje vnější o ${mm(-flat)} mm – zmenši ho nebo posuň (shift)`);
    const real = Math.max(0, Math.min(flat, skew(o.outer, r)));
    if (real < wall - CHORD)
      return fail(
        r.w,
        `stěna u výšky ${mm(r.w)} má jen ${mm(real)} mm, nejméně ${mm(wall)} – zmenši vnitřní obrys aspoň ` +
          `o ${upTo(wall - real)} mm na stranu, nebo zvětši vnější`,
      );
  }
  return true;
}

/**
 * Vnitřní prstenec okraje po zaoblení obou hran. Plně kulatý okraj (poloměry = šířka) se slije s vnějším prstencem;
 * co se do šířky nevejde, je chyba s mezí (null).
 */
function rimRing(outer: LoftRing, inner: LoftRing, r: number, path: string, c: ShapeCtx): LoftRing | null {
  const left = gap(outer.pts, inner.pts);
  // Obrysy splývají = každý vnitřní bod leží na vnějším obrysu.
  if (left < CLOSED && inner.pts.every((p) => Math.abs(depthIn(outer.pts, p)) < CLOSED))
    return { ...inner, pts: outer.pts };
  if (left >= -TOL) return inner;
  const width = Math.round(left + r);
  c.issues.push({
    path,
    message: `okraj široký ${width} mm nestačí na zaoblení obou hran (${mm(r)} mm) – zmenši zaoblení`,
  });
  return null;
}

/** Výška začátku a konce prohlubně sedí na okraj (a u průchozího otvoru i na spodek) přechodu. */
function endsMeet(h: LoftHollow, outer: readonly Row[], at: readonly number[], path: string, c: ShapeCtx) {
  const [base, top] = [outer[0] as Row, outer.at(-1) as Row];
  const first = at[0] as number;
  const last = at.at(-1) as number;
  const wrong = (i: number, w: number, what: string) => {
    c.issues.push({ path: `${path}.sections[${i}].at`, message: `${what} – výška má být ${mm(w)}` });
    return false;
  };
  if (Math.abs(first - top.w) > TOL) return wrong(0, top.w, 'prohlubeň začíná u okraje přechodu');
  if ((last - first) * (base.w - top.w) <= 0)
    return wrong(at.length - 1, base.w, 'prohlubeň jde od okraje dovnitř tělesa');
  if (h.through && Math.abs(last - base.w) > TOL)
    return wrong(at.length - 1, base.w, 'průchozí otvor končí u prvního obrysu přechodu');
  return true;
}

export interface HollowRings {
  readonly rings: readonly LoftRing[];
  readonly rims: readonly number[];
  readonly wrap: boolean;
}

/**
 * Prstence prohlubně připojené za vnější stěnu. `outer` = vnější stěna bez zaoblení (kontrola tloušťky), `shell` =
 * její prstence se zaoblením, `base` a `rim` poloměry zaoblení vnější stěny.
 */
export function hollowRings(
  s: LoftShape & { readonly hollow: LoftHollow },
  o: {
    readonly outer: readonly Row[];
    readonly shell: readonly LoftRing[];
    readonly base: number;
    readonly rim: number;
    readonly n: number;
  },
  c: ShapeCtx,
): HollowRings | null {
  const h = s.hollow;
  const path = `${c.path}.shape.hollow`;
  const rim = h.rimFillet === undefined ? o.rim : filletOf(h.rimFillet, `${path}.rimFillet`, c);
  const low = h.through ? o.base : filletOf(h.bottomFillet, `${path}.bottomFillet`, c);
  if (rim === null || low === null) return null;
  const opt = { n: o.n, smooth: !!h.smooth, start: rim, end: h.through ? low : 0 };
  const rows = sectionRows(h.sections, `${path}.sections`, opt, c);
  const at = h.sections.map((q) => num(q.at, `${path}.sections`, c) ?? 0);
  if (!rows || !endsMeet(h, o.outer, at, path, c)) return null;
  if (!thickEnough(h, { outer: o.outer, inner: rows, at }, path, c)) return null;
  const lowPath = h.through ? `${c.path}.shape.baseFillet` : `${path}.bottomFillet`;
  const bottom = endOf(rows, low, !h.through, lowPath, c);
  const top = bottom && endOf([...bottom.rows].reverse(), rim, false, `${path}.rimFillet`, c);
  if (!bottom || !top) return null;
  const first = h.sections[0]?.edge;
  const last = h.sections.at(-1)?.edge;
  const own: LoftRing[] = [
    ...arcRings(top.arc).reverse(),
    ...[...top.rows].reverse().map(ringOf),
    ...arcRings(bottom.arc),
  ].map((r, i, all) => ((i === 0 && first) || (i === all.length - 1 && last) ? { ...r, edge: true } : r));
  const lip = rimRing(o.shell.at(-1) as LoftRing, own[0] as LoftRing, o.rim + rim, `${path}.rimFillet`, c);
  if (!lip) return null;
  own[0] = lip;
  if (h.through) {
    const foot = rimRing(o.shell[0] as LoftRing, own.at(-1) as LoftRing, o.base + low, lowPath, c);
    if (!foot) return null;
    own[own.length - 1] = foot;
  }
  const rings = [...o.shell, ...own];
  const k = o.shell.length - 1;
  return { rings, rims: h.through ? [k, rings.length - 1] : [k], wrap: !!h.through };
}
