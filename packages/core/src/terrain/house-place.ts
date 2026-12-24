// Místo pro dům (navrh-teren 3.6): zemina se nekreslí uvnitř stavby. Uzavřené stěny podlaží dají obrys s vyplněným
// vnitřkem a výškový pás podlaží; terén, který jím prochází, se vynechá. Není to výkop, nepočítá se do objemů.
import { unionRings } from '../covering/polygon.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { elementFacts } from '../style/conditions.ts';
import { resolveGraphics } from '../style/graphics.ts';
import type { GraphicView } from '../view/types.ts';
import { slabLevels } from '../slab/geometry.ts';
import { allSlabs } from '../slab/queries.ts';
import type { Slab } from '../slab/types.ts';
import { wallHeight } from '../wall-height/resolve.ts';
import { wallGeometry } from '../wall/geometry.ts';
import { allWalls } from '../wall/queries.ts';
import type { Wall } from '../wall/types.ts';

/** Obrys, ve kterém terén ve výškách z0–z1 (mm od ±0,000) není. */
export interface HousePlace {
  readonly ring: readonly Vec2[];
  readonly z0: number;
  readonly z1: number;
}

export interface HouseShape {
  readonly places: readonly HousePlace[];
  /** Obrysy všech stěn (mm). */
  readonly walls: readonly (readonly Vec2[])[];
  /** Obálka všech stěn stavby (mm), ze které se bere okolí; bez stěn null. */
  readonly box: { readonly x0: number; readonly y0: number; readonly x1: number; readonly y1: number } | null;
}

const boxOf = (pts: readonly Vec2[]): HouseShape['box'] =>
  pts.length
    ? {
        x0: pts.reduce((m, p) => Math.min(m, p.x), Infinity),
        y0: pts.reduce((m, p) => Math.min(m, p.y), Infinity),
        x1: pts.reduce((m, p) => Math.max(m, p.x), -Infinity),
        y1: pts.reduce((m, p) => Math.max(m, p.y), -Infinity),
      }
    : null;

const standing = (e: Wall | Slab) => e.variant.kind === 'main' && e.status !== 'demolished';

function compute(model: Model, built: (e: Wall | Slab) => boolean): HouseShape {
  const walls = allWalls(model).filter(built);
  const slabs = allSlabs(model).filter(built);
  const all: Vec2[][] = [];
  const places = Object.values(model.storeys).flatMap((st) => {
    const own = walls.filter((w) => w.storeyId === st.id);
    const rings = own.flatMap((w) => wallGeometry(model, w).outlines.map((r) => [...r]));
    all.push(...rings);
    const heights = own.map((w) => wallHeight(model, w));
    const floors = slabs.filter((s) => s.storeyId === st.id).map((s) => slabLevels(model, s).bottom);
    // Stavba bez uzavřené smyčky stěn (plot, zídka) místo nedělá: zemina stojí z obou stran.
    const closed = unionRings(rings).filter((p) => p.holes.length);
    if (!closed.length) return [];
    const z0 = Math.min(...heights.map((h) => h.bottom), ...floors);
    const z1 = Math.max(...heights.map((h) => h.top));
    return closed.map((p) => ({ ring: p.outer, z0, z1 }));
  });
  return { places, walls: all, box: boxOf(all.flat()) };
}

let last: { parts: readonly unknown[]; shape: HouseShape } | null = null;

/** Tvar stavby pro terén; přepočítá se jen po změně stavby. */
export function houseShape(m: Model): HouseShape {
  const parts = [m.elements, m.relations, m.storeys, m.wallTypes, m.slabTypes, m.compositions];
  if (last?.parts.every((p, i) => p === parts[i])) return last.shape;
  last = { parts, shape: compute(m, standing) };
  return last.shape;
}

/** Je prvek hlavního modelu ve výkrese podle fáze (filtr rekonstrukce) a pravidel zobrazení? */
export const inDrawing =
  (m: Model, view: GraphicView) =>
  (e: Wall | Slab): boolean =>
    e.variant.kind === 'main' && resolveGraphics(m.display, view, elementFacts(m, e)).effect.visible;

/** Tvar stavby pro jeden výkres: bouraný dům místo má, jen když ho výkres kreslí, nový jen mimo stávající stav. */
export function houseShapeIn(m: Model, view: GraphicView): HouseShape {
  const drawn = inDrawing(m, view);
  const same = [...allWalls(m), ...allSlabs(m)].every((e) => drawn(e) === standing(e));
  return same ? houseShape(m) : compute(m, drawn);
}
