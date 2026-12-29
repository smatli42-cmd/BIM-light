// Dotyk hrany desky se stěnou (návrh deska-sleduje-stěny 3.2 body 1–3, Rozhodl Code 2–5). Dotyk vazbu jen
// ZALOŽÍ (základ 24); potom rozhoduje uložený vztah. Půdorys: hrana je rovnoběžná s čarou stěny (oblouk:
// soustředná), leží na líci, hranici jádra, ose nebo uvnitř tloušťky (tolerance 1 mm) a překrývá se se
// stěnou po délce aspoň 100 mm (nebo celou, je-li kratší). Svisle: výškové rozsahy se překrývají nebo dotýkají.
import {
  arcData,
  cross,
  dist,
  dot,
  leftNormal,
  mid,
  mul,
  norm,
  sub,
  type Path,
  type Vec2,
} from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { resolveHeight } from '../model/height.ts';
import { countWork } from '../memo/work-counts.ts';
import { MAX_BUILDUP } from '../wall-height/base-slab.ts';
import type { Model } from '../model/types.ts';
import { allWalls, wallSection } from '../wall/queries.ts';
import type { Wall } from '../wall/types.ts';
import { overlapOnWall } from './contact-overlap.ts';
import { leftDistance, wallEdgePath } from './edge-path.ts';
import { slabLevels } from './geometry.ts';
import type { Slab, SlabEdgeLink, SlabEdgeReference } from './types.ts';

/** Tolerance dotyku v půdorysu i svisle (mm) – jako přichytávání a sdílené rohy. */
export const CONTACT_TOL = 1;
/** Nejmenší překryv hrany se stěnou po délce (mm); menší = dotyk v bodě. */
export const MIN_OVERLAP = 100;
const PARALLEL = Math.sin((0.1 * Math.PI) / 180);
/** Nejdelší tětiva oblouku (úhel), kterou ještě bereme jako kus oblouku (mřížka je po 3°). */
const ARC_CHORD = (3.5 * Math.PI) / 180;
/** Pořadí, když čáry splývají (stěna bez omítek: líc = jádro): líc, pak osa, pak jádro. */
const EXACT: readonly SlabEdgeReference[] = ['face', 'outerFace', 'axis', 'core', 'outerCore'];

/** Dotyk jedné úsečky obrysu s jednou stěnou. */
export interface Hit {
  readonly wall: Wall;
  readonly link: SlabEdgeLink;
  /** Přesně na líci / jádře / ose (ne jen uvnitř tloušťky). */
  readonly exact: boolean;
  /** Délka úsečky, která leží podél stěny (mm). */
  readonly overlap: number;
  readonly arc: boolean;
  /** Deska na stěně leží (stěna začíná pod jejím spodním lícem). Podlaha neleží nikdy: je v místnosti mezi stěnami
   *  svého podlaží, stěna o patro níž ji nenese (zkušební stavby 6-8). */
  readonly below: boolean;
  readonly sameStorey: boolean;
}

const isArcWall = (w: Wall) => w.path.kind === 'arc' && Math.abs(w.path.bulge) > 1e-9;

/**
 * Stěny, které se desky svisle dotýkají nebo ji protínají (i ze sousedních podlaží). Spodek stěny se bere
 * i o skladbu podlahy níž (do MAX_BUILDUP) – stěna stojí na nosné desce pod podlahou (Rozhodl Code DS1a).
 * `among` = jen tyto stěny (v pořadí modelu).
 */
export function verticalWalls(
  model: Model,
  s: Slab,
  among: readonly Wall[] = allWalls(model),
): { wall: Wall; below: boolean }[] {
  const lv = slabLevels(model, s);
  return among.flatMap((wall) => {
    if (wall.variant.kind !== s.variant.kind) return [];
    let h;
    try {
      h = resolveHeight(model, wall.height);
    } catch {
      return [];
    }
    // Stěna stojí na nosné desce i přes skladbu podlahy (spodek sjede k desce, wall-height/base-slab.ts).
    const touch = h.bottom - MAX_BUILDUP <= lv.top + CONTACT_TOL && h.top >= lv.bottom - CONTACT_TOL;
    return touch ? [{ wall, below: h.bottom < lv.bottom - CONTACT_TOL }] : [];
  });
}

const isLine = (p: Path) => p.kind === 'line' || Math.abs(p.bulge) < 1e-9;

/** Leží úsečka P→Q podél čáry `path` ve stejném směru (přímka rovnoběžně, oblouk po krátké tětivě)? */
function along(path: Path, p: Vec2, q: Vec2): boolean {
  const d = norm(sub(q, p));
  if (isLine(path)) {
    const u = norm(sub(path.end, path.start));
    return dot(d, u) > 0 && Math.abs(cross(d, u)) < PARALLEL;
  }
  const a = arcData(path as Extract<Path, { kind: 'arc' }>);
  if (2 * Math.asin(Math.min(1, dist(p, q) / (2 * a.radius))) > ARC_CHORD) return false;
  const radial = norm(sub(mid(p, q), a.center));
  const tangent = a.sweep > 0 ? leftNormal(radial) : mul(leftNormal(radial), -1);
  return dot(d, tangent) > Math.cos(ARC_CHORD);
}

/** Dotyk úsečky se stěnou na straně `side`, nebo null. */
function hitOnSide(model: Model, wall: Wall, side: 1 | -1, p: Vec2, q: Vec2) {
  const at = (reference: SlabEdgeReference) => wallEdgePath(model, wall, { reference, offset: 0, side });
  const face = at('face');
  if (!along(face, p, q)) return null;
  for (const reference of EXACT) {
    const path = at(reference);
    const [dp, dq] = [leftDistance(path, p), leftDistance(path, q)];
    if (Math.abs(dp) < CONTACT_TOL && Math.abs(dq) < CONTACT_TOL)
      return { link: { reference, offset: (dp + dq) / 2, side }, exact: true };
  }
  // Uvnitř tloušťky: za vnitřním lícem a před vnějším → osa s odsazením.
  const outer = at('outerFace');
  const inside = (x: Vec2) => leftDistance(face, x) <= CONTACT_TOL && leftDistance(outer, x) >= -CONTACT_TOL;
  if (!inside(p) || !inside(q)) return null;
  const axis = at('axis');
  const offset = (leftDistance(axis, p) + leftDistance(axis, q)) / 2;
  return { link: { reference: 'axis' as const, offset, side }, exact: false };
}

/**
 * Rovná stěna, které se úsečka P→Q určitě nedotýká: není s ní rovnoběžná, nebo leží dál, než je nejvzdálenější líc.
 * Čáry líců, jádra i osy jsou s referenční čárou rovnoběžné, takže stačí ona; ostatní stěny se zkoušejí celé.
 */
function apart(model: Model, wall: Wall, p: Vec2, q: Vec2): boolean {
  if (wall.taper || wall.path.kind === 'arc') return false;
  const u = norm(sub(wall.path.end, wall.path.start));
  if (Math.abs(cross(norm(sub(q, p)), u)) > PARALLEL * 1.01) return true;
  const { ref, opp, axis } = wallSection(model, wall).faces;
  const reach = Math.max(Math.abs(ref), Math.abs(opp), Math.abs(axis)) + 2 * CONTACT_TOL;
  return Math.abs(leftDistance(wall.path, p)) > reach || Math.abs(leftDistance(wall.path, q)) > reach;
}

/** Dotyky úsečky P→Q se stěnami, které se desky dotýkají svisle (bez podmínky překryvu). */
export function segmentHits(
  model: Model,
  s: Slab,
  walls: readonly { wall: Wall; below: boolean }[],
  p: Vec2,
  q: Vec2,
): Hit[] {
  if (dist(p, q) < CONTACT_TOL) return [];
  return walls.flatMap(({ wall, below }): Hit[] => {
    if (apart(model, wall, p, q)) return [];
    countWork('slabEdgeWall');
    for (const side of [1, -1] as const) {
      const h = hitOnSide(model, wall, side, p, q);
      if (!h) continue;
      const overlap = overlapOnWall(model, wall, p, q, CONTACT_TOL);
      if (overlap <= 0) return [];
      const link: SlabEdgeLink = { wallIds: [wall.id], ...h.link };
      return [
        {
          wall,
          link,
          exact: h.exact,
          overlap,
          arc: isArcWall(wall),
          below: below && s.slabFunction !== 'floor',
          sameStorey: wall.storeyId === s.storeyId,
        },
      ];
    }
    return [];
  });
}

/** Pořadí přednosti (Rozhodl Code 5): přesná čára, větší překryv, stěna pod deskou, stejné podlaží. */
export function betterHit(a: Hit, b: Hit): number {
  if (a.exact !== b.exact) return a.exact ? -1 : 1;
  if (Math.abs(a.overlap - b.overlap) > CONTACT_TOL) return b.overlap - a.overlap;
  if (a.below !== b.below) return a.below ? -1 : 1;
  if (a.sameStorey !== b.sameStorey) return a.sameStorey ? -1 : 1;
  return 0;
}

/** Stačí překryv `overlap` pro hranu délky `length`? */
export const enoughOverlap = (overlap: number, length: number): boolean =>
  overlap >= Math.min(MIN_OVERLAP, length - CONTACT_TOL);

/** Stejná čára vazby (stěny za sebou na jedné přímce nesou jednu hranu). */
export const sameLine = (a: Hit, b: Hit): boolean =>
  a.link.reference === b.link.reference &&
  a.link.side === b.link.side &&
  a.exact === b.exact &&
  Math.abs(a.link.offset - b.link.offset) < CONTACT_TOL;

/**
 * Vazba úsečky: nejlepší dotyk + další stěny stejného podlaží na téže čáře; Id stěn podle překryvu. `only` =
 * nejlepší musí být z těchto stěn (dotyk od změněné stěny), stěny za ní na téže čáře hrana nese také.
 */
export function segmentLink(
  hits: readonly Hit[],
  length: number,
  only?: ReadonlySet<Id>,
): SlabEdgeLink | null {
  const ok = hits.filter((h) => !h.arc && enoughOverlap(h.overlap, length)).sort(betterHit);
  const best = only ? ok.find((h) => only.has(h.wall.id)) : ok[0];
  if (!best) return null;
  const more = ok.filter((h) => h !== best && h.wall.storeyId === best.wall.storeyId && sameLine(h, best));
  const wallIds: Id[] = [best.wall.id, ...more.map((h) => h.wall.id)];
  return { ...best.link, wallIds };
}
