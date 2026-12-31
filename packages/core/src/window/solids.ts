// 3D tělesa okna / dveří (katalog okna-dveře 19): rám, sloupky a příčky, křídla, sklo, dveřní křídlo,
// parapety, práh a zábradlí jako obecná tělesa (trojúhelníky v mm, souřadnice modelu). Díly popisuje jedno
// místo (prisms.ts) – stejné hranoly řeže i řez oknem. Počítá se z modelu, nic se neukládá.
import type { Model } from '../model/types.ts';
import type { Opening } from '../opening/types.ts';
import { fillPlace, type FillPlace } from './place.ts';
import { FILL_COLORS, fillPrisms, type FillPartRole } from './prisms.ts';
import { rectPolygon } from './shape.ts';
import { sillOutlines } from './sill.ts';
import { band, prism, ring } from './solid-geom.ts';

export { FILL_COLORS, GLASS_OPACITY, type FillPartRole } from './prisms.ts';
export { OUTER_SILL, SILL_EXT } from './sill.ts';

export interface FillPart {
  /** `shading` = venkovní stínění (window/shading/solids.ts). */
  readonly role: FillPartRole | 'shading';
  readonly color: string;
  readonly opacity: number;
  /** Trojúhelníky [x, y, z, …] (mm). */
  readonly mesh: number[];
  /** Hrany jako úsečky [x, y, z, x, y, z, …]. */
  readonly edges: number[];
  /** Hladké normály rohů trojúhelníků a obrys podle směru pohledu (oblé kování). */
  readonly normals?: readonly number[];
}

export function part(
  role: FillPartRole,
  color: string,
  g: { mesh: number[]; edges: number[] },
  opacity = 1,
): FillPart {
  return { role, color, opacity, ...g };
}

export const box = (p: FillPlace, x0: number, x1: number, v0: number, v1: number, z0: number, z1: number) =>
  prism(p, rectPolygon({ x0, z0, x1, z1 }), v0, v1);

/** Tělesa výplně otvoru bez kování (prázdné, když otvor nemá okno / dveře). */
export function fillSolids(model: Model, o: Opening): FillPart[] {
  const p = fillPlace(model, o);
  return p ? fillSolidsAt(p) : [];
}

/** Tělesa výplně v dané poloze (i bez modelu – náhled v editoru okna). */
export function fillSolidsAt(p: FillPlace): FillPart[] {
  const parts = fillPrisms(p).map((x) =>
    part(
      x.role,
      x.color,
      x.inner ? ring(p, x.outer, x.inner, x.v0, x.v1) : prism(p, x.outer, x.v0, x.v1),
      x.opacity,
    ),
  );
  const sills = sillOutlines(p).map((sl) =>
    part(
      'sill',
      sl.side === 'inner' ? FILL_COLORS.innerSill : FILL_COLORS.outerSill,
      sl.sides
        ? band(sl.sides.left, sl.sides.right, p.bottom + sl.z0, p.bottom + sl.z1)
        : band(sl.back, sl.front, p.bottom + sl.z0, p.bottom + sl.z1),
    ),
  );
  // Pořadí jako dřív: rám, sloupky, pole, parapety, práh, zábradlí.
  const tail = (r: FillPart['role']) => r === 'threshold' || r === 'railing';
  return [...parts.filter((x) => !tail(x.role)), ...sills, ...parts.filter((x) => tail(x.role))];
}
