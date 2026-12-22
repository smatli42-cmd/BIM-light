// Prohlubeň přechodu (navrh-3d-tvary 5.1, T4): vana, mísa umyvadla a WC, dřez. Těleso je jeden uzavřený plášť –
// vnější stěna, okraj, vnitřní stěna a dno, nic se neodečítá. Kontroluje výšky a šířku okraje,
// tloušťku stěny a dna hlídá hollow-check.ts.
import type { Vec2 } from '../geometry/index.ts';
import type { LoftHollow, LoftShape } from './custom-types.ts';
import { arcRings, ringOf, type LoftRing } from './loft-mesh.ts';
import { endOf, filletOf, mm, sectionRows } from './loft-sections.ts';
import type { Row, Uvw } from './loft-wall.ts';
import { depthIn, gap, thickEnough } from './hollow-check.ts';
import { num, type ShapeCtx } from './shape-context.ts';

/** Rezerva zaokrouhlení (mm). */
const TOL = 0.01;
/** Užší zbytek rovného okraje (mm) je jen nepřesnost tětiv zaoblených rohů – okraj je plně kulatý. */
const CLOSED = 0.5;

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

const rowsOf = (arc: readonly Uvw[][]): Row[] => arc.map((pts) => ({ w: pts[0]?.z ?? 0, pts }));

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
  const lowPath = h.through ? `${c.path}.shape.baseFillet` : `${path}.bottomFillet`;
  const bottom = endOf(rows, low, !h.through, lowPath, c);
  if (!bottom) return null;
  // Okraj se kontroluje bez zaoblení (tam se obě stěny sbíhají schválně), spodek a dno se zaoblením.
  const base = h.through ? null : endOf([...o.outer].reverse(), o.base, true, lowPath, c);
  const outer = base ? [...rowsOf(base.arc).reverse(), ...[...base.rows].reverse()] : o.outer;
  const inner = h.through ? rows : [...bottom.rows, ...rowsOf(bottom.arc)];
  if (!thickEnough(h, { outer, inner, at, base: o.base }, path, c)) return null;
  const top = endOf([...bottom.rows].reverse(), rim, false, `${path}.rimFillet`, c);
  if (!top) return null;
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
