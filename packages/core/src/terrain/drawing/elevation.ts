// Terén v pohledu na fasádu (navrh-teren T1b): čára u paty fasády, pod ní se z domu nic nekreslí a obrys stěn a
// základů je čárkovaně. Čára má u rohu domu stejnou výšku jako kóta terénu.
import {
  difference,
  intersectPolys,
  unionAll,
  unionRings,
  type PlanePolygon,
} from '../../covering/polygon.ts';
import type { Primitive } from '../../drawing/primitives.ts';
import { footingProjection } from '../../footing/section.ts';
import type { Vec2 } from '../../geometry/index.ts';
import type { Model } from '../../model/types.ts';
import type { ProjItem } from '../../section/draw-fills.ts';
import type { SectionFrame } from '../../section/frame.ts';
import type { FrontDepth } from '../../section/front.ts';
import { occluder, type Occluder } from '../../section/occlude.ts';
import { ringsOf } from '../../section/pieces.ts';
import type { Section } from '../../section/types.ts';
import type { SectionElements } from '../../section/visible.ts';
import type { Terrain } from '../types.ts';
import { facadeLines, facadeSpans, fronts, groundAt, type FacadeSpan } from './facade.ts';
import { cropLine, groundShapes } from './ground-line.ts';
import { TERRAIN_ROLE, terrainLine, terrainLook, type TerrainLook } from './look.ts';
import { coverItem, showsTerrain, type TerrainInDrawing } from './section.ts';

export interface TerrainInElevation extends TerrainInDrawing {
  /** Zemina před fasádou: zakryje hrany pod čarou, ale ne to, co stojí před ní. */
  readonly occluders: readonly Occluder[];
  /** Části základů nad terénem (sokl ve svahu): bez nich by mezi domem a terénem byla díra. */
  readonly bases: readonly ProjItem[];
}

/** Zemina je těsně před lícem fasády. */
const AHEAD = 2;

const depthOf = (spans: readonly FacadeSpan[] | null): FrontDepth => {
  const list = spans ?? [];
  const at = (u: number) => {
    const s = list.find((x) => u >= x.u0 && u <= x.u1) ?? (u < (list[0]?.u0 ?? 0) ? list[0] : list.at(-1));
    if (!s) return -AHEAD;
    const k = Math.min(1, Math.max(0, (u - s.u0) / (s.u1 - s.u0)));
    return s.d0 + (s.d1 - s.d0) * k - AHEAD;
  };
  return Object.assign(at, { breaks: list.map((s) => s.u0) });
};

const isWallOrSlab = (m: Model) => (id: string) => {
  const kind = m.elements[id]?.category;
  return kind === 'wall' || kind === 'slab' || !!m.stairs[id];
};

/** Obrys stěn, desek a základů pod terénem bez hrany, která leží na čáře terénu. */
function below(
  m: Model,
  look: TerrainLook,
  f: SectionFrame,
  s: Section,
  els: SectionElements,
  proj: readonly ProjItem[],
  cover: readonly PlanePolygon[],
  line: readonly (readonly Vec2[])[],
): Primitive[] {
  const item = look.gx.item('terrain.below');
  if (!item || !cover.length) return [];
  const top = Math.max(...line.flat().map((p) => p.y));
  const built = proj.filter((p) => isWallOrSlab(m)(p.elementId)).flatMap((p) => p.shapes);
  const deep = [...built, ...els.footings.flatMap((x) => footingProjection(x.s, f, s.range)).flatMap((p) => p.shapes)]; // prettier-ignore
  const rings = deep.filter((p) => p.outer.some((q) => q.y < top)).map((p) => p.outer);
  if (!rings.length) return [];
  const above = (p: Vec2) => line.some((l) => onLine(l, p));
  return intersectPolys(unionRings(rings), cover).flatMap((p) =>
    ringsOf([p]).flatMap((ring) =>
      ring.flatMap((a, i) => {
        const b = ring[(i + 1) % ring.length] as Vec2;
        return above({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }) ? [] : [terrainLine(look.t.id, [a, b], item.stroke, TERRAIN_ROLE.below)]; // prettier-ignore
      }),
    ),
  );
} // prettier-ignore

/** Leží bod na čáře terénu? */
function onLine(l: readonly Vec2[], p: Vec2): boolean {
  return l.slice(1).some((b, i) => {
    const a = l[i] as Vec2;
    const [dx, dy] = [b.x - a.x, b.y - a.y];
    const n = dx * dx + dy * dy;
    const t = n ? Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.y - a.y) * dy) / n)) : 0;
    return Math.hypot(a.x + dx * t - p.x, a.y + dy * t - p.y) < 0.5;
  });
}

/** Základy nad terénem jako jedna plocha: spojené pasy nemají v pohledu dělicí čáry. */
function bases(
  els: SectionElements,
  f: SectionFrame,
  s: Section,
  cover: readonly PlanePolygon[],
): ProjItem[] {
  const all = els.footings.flatMap((x) => footingProjection(x.s, f, s.range).map((p) => ({ ...p, g: x.g })));
  const [first] = all;
  if (!first) return [];
  const shapes = difference(unionRings(all.flatMap((p) => p.shapes.map((q) => q.outer))), cover.map((p) => p.outer)); // prettier-ignore
  return shapes.length
    ? [{ elementId: first.elementId, g: first.g, depth: Math.min(...all.map((p) => p.depth)), shapes }]
    : [];
}

/** Průběh terénu u paty fasády po úsecích pohledu. */
export function elevationLines(m: Model, t: Terrain, f: SectionFrame, proj: readonly ProjItem[]) {
  const g = m.project.georef;
  const list = fronts(proj, isWallOrSlab(m));
  return f.parts.map((part) => {
    const spans = facadeSpans(part, list, groundAt(t, g, f, part));
    return { spans, lines: facadeLines(t, g, f, part, spans) };
  });
}

export function elevationTerrain(
  m: Model,
  s: Section,
  f: SectionFrame,
  els: SectionElements,
  proj: readonly ProjItem[],
): TerrainInElevation | null {
  const look = m.site?.terrain && showsTerrain(s) ? terrainLook(m, s) : null;
  if (!look) return null;
  let cover: PlanePolygon[] = [];
  const occluders: Occluder[] = [];
  const all: Vec2[][] = [];
  for (const { spans, lines } of elevationLines(m, look.t, f, proj)) {
    const shapes = lines.flatMap((l) => groundShapes(l, null, [], null));
    if (shapes.length) occluders.push(occluder('terén', -1, ringsOf(shapes), depthOf(spans)));
    cover = unionAll(cover, shapes);
    all.push(...lines);
  }
  const line = look.gx.item('terrain.line');
  return {
    bases: bases(els, f, s, cover),
    cover: coverItem(look, cover),
    occluders,
    primitives: [
      ...below(m, look, f, s, els, proj, cover, all),
      ...(line ? all.flatMap((l) => cropLine(l, s.range)).map((l) => terrainLine(look.t.id, l, line.stroke, TERRAIN_ROLE.line)) : []),
    ],
  }; // prettier-ignore
}
