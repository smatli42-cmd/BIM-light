// 3D tělesa okna / dveří (katalog okna-dveře 19): rám, sloupky a příčky, křídla, sklo, dveřní křídlo,
// parapety, práh a zábradlí jako obecná tělesa (trojúhelníky v mm, souřadnice modelu). Tvar pole je
// konvexní mnohoúhelník v rovině okna vytažený do hloubky stěny. Počítá se z modelu, nic se neukládá.
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import type { Opening } from '../opening/types.ts';
import { hasSash } from '../panel-grid/types.ts';
import { frameInner, frameOuter, sashInner, shapedGrid, viewedType } from './outline.ts';
import { fillPlace, type FillPlace } from './place.ts';
import { rectPolygon } from './shape.ts';
import { prism, ring } from './solid-geom.ts';

export type FillPartRole =
  'frame' | 'bar' | 'sash' | 'glass' | 'leaf' | 'sill' | 'threshold' | 'railing' | 'hardware';

/** Výchozí barvy částí, které typ neurčuje (sklo, parapety, zábradlí) – jediné místo. */
export const FILL_COLORS = {
  glass: '#a9cfe8',
  innerSill: '#f1f1ef',
  outerSill: '#9aa0a6',
  railing: '#4a4a4a',
  hardware: '#8f9499',
};
export const GLASS_OPACITY = 0.35;
/** Zapuštění parapetu do ostění na každé straně (mm) – stejně v půdorysu, pohledu i 3D. */
export const SILL_EXT = 20;
/** Výška vnějšího parapetu (plech s okapničkou) nad spodním ostěním (mm). */
export const OUTER_SILL = 20;

export interface FillPart {
  readonly role: FillPartRole;
  readonly color: string;
  readonly opacity: number;
  /** Trojúhelníky [x, y, z, …] (mm). */
  readonly mesh: number[];
  /** Hrany jako úsečky [x, y, z, x, y, z, …]. */
  readonly edges: number[];
}

export function part(
  role: FillPartRole,
  color: string,
  g: { mesh: number[]; edges: number[] },
  opacity = 1,
): FillPart {
  return { role, color, opacity, ...g };
}

function panelParts(p: FillPlace, d0: number, d1: number): FillPart[] {
  const t = p.type;
  const color = t.frame.color;
  const mid = (d0 + d1) / 2;
  const glass = (poly: Vec2[]) =>
    part('glass', FILL_COLORS.glass, prism(p, poly, mid - 12, mid + 12), GLASS_OPACITY);
  return shapedGrid(viewedType(t, p.fill.mirror, p.width, p.height)).panels.flatMap((sp) => {
    const fill = sp.panel.fill;
    if (fill === 'none') return [];
    const solidLeaf = fill === 'solid';
    if (!hasSash(sp.panel.op))
      return [solidLeaf ? part('leaf', color, prism(p, sp.polygon, mid - 20, mid + 20)) : glass(sp.polygon)];
    if (solidLeaf) return [part('leaf', color, prism(p, sp.polygon, d1 - t.door.leaf, d1))];
    if (t.frame.sash <= 0) return [glass(sp.polygon)];
    const inner = sashInner(sp.polygon, t.frame.sash);
    return [part('sash', color, ring(p, sp.polygon, inner, d0 + 10, d1)), glass(inner)];
  });
}

export const box = (p: FillPlace, x0: number, x1: number, v0: number, v1: number, z0: number, z1: number) =>
  prism(p, rectPolygon({ x0, z0, x1, z1 }), v0, v1);

function extras(p: FillPlace, d0: number, d1: number): FillPart[] {
  const t = p.type;
  const out: FillPart[] = [];
  const j = 0; // spára se nekreslí (pokyn uživatele 2026-11-30)
  if (t.kind === 'window' && p.opening.sill > 0) {
    if (t.sills.inner.on)
      out.push(
        part(
          'sill',
          FILL_COLORS.innerSill,
          box(
            p,
            -SILL_EXT,
            p.width + SILL_EXT,
            d1,
            p.thickness + t.sills.inner.overhang,
            0,
            t.sills.inner.thickness,
          ),
        ),
      );
    if (t.sills.outer.on)
      out.push(
        part(
          'sill',
          FILL_COLORS.outerSill,
          box(p, -SILL_EXT, p.width + SILL_EXT, -t.sills.outer.overhang, d0, 0, OUTER_SILL),
        ),
      );
  }
  if (t.kind === 'door' && t.door.threshold > 0)
    out.push(part('threshold', t.frame.color, box(p, j, p.width - j, d0, d1, 0, t.door.threshold)));
  if (t.railing > 0) {
    const v = d0 > 60 ? d0 / 2 : -60;
    const r = t.railing;
    const rails = [
      box(p, 0, 40, v - 20, v + 20, 0, r),
      box(p, p.width - 40, p.width, v - 20, v + 20, 0, r),
      box(p, 0, p.width, v - 25, v + 25, r - 40, r),
      box(p, 0, p.width, v - 10, v + 10, r / 3 - 10, r / 3 + 10),
      box(p, 0, p.width, v - 10, v + 10, (2 * r) / 3 - 10, (2 * r) / 3 + 10),
    ];
    for (const g of rails) out.push(part('railing', FILL_COLORS.railing, g));
  }
  return out;
}

/** Tělesa výplně otvoru (prázdné, když otvor nemá okno / dveře). */
export function fillSolids(model: Model, o: Opening): FillPart[] {
  const p = fillPlace(model, o);
  return p ? fillSolidsAt(p) : [];
}

/** Tělesa výplně v dané poloze (i bez modelu – náhled v editoru okna). */
export function fillSolidsAt(p: FillPlace): FillPart[] {
  const t = p.type;
  const v = viewedType(t, p.fill.mirror, p.width, p.height);
  const d0 = p.frameDepth;
  const d1 = d0 + t.frame.depth;
  const grid = shapedGrid(v);
  return [
    part('frame', t.frame.color, ring(p, frameOuter(v), frameInner(v), d0, d1)),
    ...grid.bars.map((b) => part('bar', t.frame.color, prism(p, b.polygon, d0, d1))),
    ...panelParts(p, d0, d1),
    ...extras(p, d0, d1),
  ];
}
