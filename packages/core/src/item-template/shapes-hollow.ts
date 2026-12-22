// Prohlubeň přechodu (navrh-3d-tvary 5.1, T4): vana, mísa umyvadla a WC, dřez. Těleso je jeden uzavřený plášť –
// vnější stěna, okraj, vnitřní stěna a dno, nic se neodečítá. Kontroluje výšky a šířku okraje,
// tloušťku stěny a dna hlídá hollow-check.ts.
import type { LoftHollow, LoftShape } from './custom-types.ts';
import { arcRings, markEnds, ringOf, type LoftRing } from './loft-mesh.ts';
import { endOf, filletOf, mm, sectionRows } from './loft-sections.ts';
import { filletRings } from './loft-fillet.ts';
import type { Row } from './loft-wall.ts';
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

/** Napojí vnitřní stěnu na okraj (u průchozího otvoru i na spodek) vnější stěny; [poloměry dohromady, cesta]. */
function joined(
  own: LoftRing[],
  shell: readonly LoftRing[],
  rim: readonly [number, string],
  foot: readonly [number, string] | null,
  c: ShapeCtx,
): boolean {
  const top = rimRing(shell.at(-1) as LoftRing, own[0] as LoftRing, ...rim, c);
  if (!top) return false;
  own[0] = top;
  if (!foot) return true;
  const low = rimRing(shell[0] as LoftRing, own.at(-1) as LoftRing, ...foot, c);
  if (low) own[own.length - 1] = low;
  return !!low;
}

/** Vnější stěna pro kontrolu tloušťky: okraj bez zaoblení (tam se stěny sbíhají schválně), spodek (`base`) s ním. */
function checkedOuter(
  rows: readonly Row[],
  base: number | null,
  path: string,
  c: ShapeCtx,
): LoftRing[] | null {
  const end = base === null ? null : endOf([...rows].reverse(), base, true, path, c);
  return filletRings(
    end ? [...arcRings(end.arc).reverse(), ...[...end.rows].reverse().map(ringOf)] : rows.map(ringOf),
    c,
  );
}

export interface HollowRings {
  readonly rings: readonly LoftRing[];
  /** Vnitřní stěna od okraje ke dnu (skořepina ji obchází). */
  readonly own: readonly LoftRing[];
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
  const outer = checkedOuter(o.outer, h.through ? null : o.base, lowPath, c);
  const inner = filletRings(
    h.through ? rows.map(ringOf) : [...bottom.rows.map(ringOf), ...arcRings(bottom.arc)],
    c,
  );
  if (!outer || !inner) return null;
  if (!thickEnough(h, { outer, inner, at, base: o.base }, path, c)) return null;
  const top = endOf([...bottom.rows].reverse(), rim, false, `${path}.rimFillet`, c);
  if (!top) return null;
  const own = filletRings(
    markEnds(
      [...arcRings(top.arc).reverse(), ...[...top.rows].reverse().map(ringOf), ...arcRings(bottom.arc)],
      h.sections[0]?.edge,
      h.sections.at(-1)?.edge,
    ),
    c,
  );
  if (!own) return null;
  if (
    !joined(own, o.shell, [o.rim + rim, `${path}.rimFillet`], h.through ? [o.base + low, lowPath] : null, c)
  )
    return null;
  const rings = [...o.shell, ...own];
  const k = o.shell.length - 1;
  return { rings, own, rims: h.through ? [k, rings.length - 1] : [k], wrap: !!h.through };
}
