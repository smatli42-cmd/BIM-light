// Strop napojený na střechu v IFC (pokyn uživatele 2026-12-01): tělo stropu i roviny střechy, kterou strop
// zúžil, jako IfcFacetedBrep po vrstvách (stejná tělesa jako 3D a řez, jádro slab-roof/). Skladba typu
// zůstává IfcMaterialLayerSet; zóny se zúženou skladbou jsou vidět v geometrii vrstev.
import {
  isExcluded,
  openedCeiling,
  overhangClips,
  roofClips,
  roofGeometry,
  roofLayers,
  slabCutsByWalls,
  type Model,
  type Roof,
  type RoofSolid,
  type Slab,
} from '@bim-light/core';
import { ceilingLayerMesh } from '@bim-light/core/solids-3d';
import { facetedBreps, meshFaceSet, type BrepPoint } from './brep.ts';
import type { IfcContext } from './context.ts';
import { str, type Raw } from './step.ts';

const shift = (dz: number) => (p: BrepPoint) => ({ x: p.x, y: p.y, z: p.z - dz });

function shape(c: IfcContext, items: Raw[], type = 'Brep'): Raw {
  const rep = c.w.add('IfcShapeRepresentation', [c.body, str('Body'), str(type), items]);
  return c.w.add('IfcProductDefinitionShape', [null, null, [rep]]);
}

/** Tělo napojeného stropu (vrstvy po pokosu); null = strop napojený není. `z0` = výška umístění. */
export function joinedSlabBody(c: IfcContext, m: Model, s: Slab, z0: number): Raw | null {
  // Stěny, které do stropu sahají, z něj vyřízly svůj kus (stejně jako ve 3D a výkazu, junction/ceiling-wall.ts).
  const walls = slabCutsByWalls(m, s.id).filter((x) => !isExcluded(m, x.by));
  const { layers } = openedCeiling(m, s, [], walls);
  const solids = layers.flatMap((l) => l.solids);
  if (!solids.length) return null;
  const f = shift(z0);
  const islands = s.holes ?? [];
  // Ostrov (šachta v místnosti) vyřízne stejná síť jako ve 3D.
  if (islands.length || walls.length)
    return shape(
      c,
      // Dílky jedné vrstvy jsou jedna síť – mezi nimi v šachtě nezůstane plocha.
      // Vrstva rozdělená stěnou po výšce má síť pro každou výšku.
      layers.map(({ solids: own }) =>
        meshFaceSet(
          c,
          own.flatMap((x) => ceilingLayerMesh(x.bottom, x.top, islands, x.inner)),
          z0,
        ),
      ),
      'Tessellation',
    );
  return shape(
    c,
    facetedBreps(
      c,
      solids.map((x) => ({ bottom: x.bottom.map(f), top: x.top.map(f) })),
    ),
  );
}

const same = (a: readonly BrepPoint[], b: readonly BrepPoint[]) =>
  a.length === b.length &&
  a.every((p, i) => {
    const q = b[i] as BrepPoint;
    return Math.abs(p.x - q.x) + Math.abs(p.y - q.y) + Math.abs(p.z - q.z) < 1e-3;
  });

/** Jdou boky roviny od spodku po vršek rovně? Střecha vikýře v pokosu hlavní střechy má každou vrstvu jinak dlouhou. */
function straight(own: readonly RoofSolid[]): boolean {
  const [low, high] = [own[0]?.bottom ?? [], own.at(-1)?.top ?? []];
  return own.slice(0, -1).every((s) =>
    s.top.every((p, i) => {
      const [a, b] = [low[i] as BrepPoint, high[i] as BrepPoint];
      const t = b.z - a.z ? (p.z - a.z) / (b.z - a.z) : 0;
      return Math.hypot(a.x + (b.x - a.x) * t - p.x, a.y + (b.y - a.y) * t - p.y) < 0.1;
    }),
  );
}

/** Leží vrstvy roviny přesně na sobě (žádný otvor ani napojení ji nerozřízly)? Pak je rovina jeden hranol. */
const stacked = (own: readonly RoofSolid[], layers: number) =>
  own.length === layers &&
  own.every((s, i) => s.layer === i && (i === 0 || same((own[i - 1] as RoofSolid).top, s.bottom))) &&
  straight(own);

/**
 * Rovina střechy zúžená stropem nebo přesahem, nebo rozříznutá otvorem (vikýř, komín, střešní okno) či
 * napojenou střechou: tělesa po vrstvách; null = rovina má celou skladbu (jeden hranol).
 */
export function clippedPlaneBody(
  c: IfcContext,
  m: Model,
  r: Roof,
  plane: number,
  solids: readonly RoofSolid[],
  dz: number,
): Raw | null {
  const own = solids.filter((s) => s.plane === plane);
  const layers = roofLayers(m, r);
  const trimmed = overhangClips(m, r, roofGeometry(m, r), layers).some((x) => x.plane === plane);
  if (!trimmed && stacked(own, layers.length) && !roofClips(m, r.id).some((x) => x.plane === plane))
    return null;
  const f = shift(dz);
  return shape(
    c,
    facetedBreps(
      c,
      own.map((x) => ({ bottom: x.bottom.map(f), top: x.top.map(f) })),
    ),
  );
}
