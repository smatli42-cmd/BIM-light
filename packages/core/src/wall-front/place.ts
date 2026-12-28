// Předstěna u líce stěny (docs/navrh-zarizovaci-predmety.md, Z4): stěna s vazbou na líc za sebou. Referenční čára leží
// na tom líci (protilehlý líc typu), první vrstva je tedy na straně místnosti a hloubka roste do ní.
import { faceLine, type FaceLine } from '../fixture/face-line.ts';
import { isMain } from '../fixture/main.ts';
import { cross, dist, dot, norm, sub, type Path } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { allWalls, findWall, wallSection } from '../wall/queries.ts';
import type { Wall, WallFrontHost } from '../wall/types.ts';

/** Předstěna = stěna, která má uložený líc za sebou. */
export type FrontWall = Wall & { readonly front: WallFrontHost };

export const isWallFront = (w: Wall | undefined): w is FrontWall => !!w?.front;

/** Strana předstěny otočená do místnosti (první vrstva typu). */
export const FRONT_FACE = 'ref' as const;

/** IfcWallTypeEnum stěny pro IFC: předstěna s rozvody má vlastní druh. */
export const wallPredefinedType = (w: Wall): 'PLUMBINGWALL' | 'STANDARD' =>
  isWallFront(w) ? 'PLUMBINGWALL' : 'STANDARD';

const lists = new WeakMap<Model['elements'], readonly FrontWall[]>();

/** Všechny předstěny modelu. */
export function allFronts(m: Model): readonly FrontWall[] {
  const have = lists.get(m.elements);
  if (have) return have;
  const made = allWalls(m).filter(isWallFront);
  lists.set(m.elements, made);
  return made;
}

/** Úsek na líci stěny v souřadnici líce (mm zleva při pohledu z místnosti). */
export interface FrontSpan {
  readonly lo: number;
  readonly hi: number;
}

/** Líc za předstěnou; null = zanikl, je obloukový nebo na jiném podlaží. */
export function hostLine(m: Model, h: WallFrontHost, storeyId: Id): FaceLine | null {
  const line = faceLine(m, h.wallId, h.face);
  return line && !line.arc && line.wall.storeyId === storeyId && !isWallFront(line.wall) ? line : null;
}

export function spanOn(line: FaceLine, path: Path): FrontSpan {
  const [a, b] = [line.tOf(path.start), line.tOf(path.end)];
  return { lo: Math.min(a, b), hi: Math.max(a, b) };
}

/** Referenční čára na líci: jde zleva doprava, tloušťka je vpravo od ní (do místnosti). */
export const pathOn = (line: FaceLine, s: FrontSpan): Path => ({
  kind: 'line',
  start: line.at(s.lo).point,
  end: line.at(s.hi).point,
});

/** Uložení předstěny na líci. */
export const seat = (line: FaceLine, s: FrontSpan) => ({
  path: pathOn(line, s),
  referenceLine: 'opp-face' as const,
  side: 'left' as const,
  front: { wallId: line.wall.id, face: line.face },
});

/** Hloubka předstěny (mm). */
export const frontDepth = (m: Model, w: Wall): number => wallSection(m, w).thickness;

/** Vzdálenost záda předstěny od líce a odchylka od rovnoběžky. */
export function offLine(line: FaceLine, path: Path): { depth: number; parallel: boolean } {
  const [a, b] = [line.depthOf(path.start), line.depthOf(path.end)];
  const d = norm(sub(path.end, path.start));
  const right = line.at(0).right;
  return { depth: (a + b) / 2, parallel: Math.abs(cross(d, right)) < 1e-3 && dot(d, right) > 0 };
}

const overlap = (a: FrontSpan, b: FrontSpan) => Math.min(a.hi, b.hi) - Math.max(a.lo, b.lo);

/** Líc, o který se předstěna v dnešní poloze opírá (do `reach` mm), stejně otočený; null = za zády nic není. */
export function lineBehind(m: Model, w: Wall, reach: number): FaceLine | null {
  let best: { line: FaceLine; gap: number; over: number } | null = null;
  for (const o of allWalls(m)) {
    if (o.storeyId !== w.storeyId || o.id === w.id || o.outline || isWallFront(o) || !isMain(o)) continue;
    for (const face of ['ref', 'opp'] as const) {
      const line = faceLine(m, o.id, face);
      if (!line || line.arc) continue;
      const { depth, parallel } = offLine(line, w.path);
      const over = overlap(spanOn(line, w.path), { lo: line.ends[0], hi: line.ends[1] });
      const gap = Math.abs(depth);
      if (!parallel || gap > reach || over < dist(w.path.start, w.path.end) / 2) continue;
      if (!best || gap < best.gap - 1 || (gap < best.gap + 1 && over > best.over)) best = { line, gap, over };
    }
  }
  return best?.line ?? null;
}

export const hostOf = (m: Model, w: FrontWall): Wall | undefined => findWall(m, w.front.wallId);
