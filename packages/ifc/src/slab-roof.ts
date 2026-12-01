// Strop napojený na střechu v IFC (pokyn uživatele 2026-12-01): tělo stropu i roviny střechy, kterou strop
// zúžil, jako IfcFacetedBrep po vrstvách (stejná tělesa jako 3D a řez, jádro slab-roof/). Skladba typu
// zůstává IfcMaterialLayerSet; zóny se zúženou skladbou jsou vidět v geometrii vrstev.
import {
  ceilingSolids,
  overhangClips,
  roofClips,
  roofGeometry,
  roofLayers,
  type Model,
  type Roof,
  type RoofSolid,
  type Slab,
} from '@bim-light/core';
import { facetedBrep, type BrepPoint } from './brep.ts';
import type { IfcContext } from './context.ts';
import { str, type Raw } from './step.ts';

const shift = (dz: number) => (p: BrepPoint) => ({ x: p.x, y: p.y, z: p.z - dz });

function shape(c: IfcContext, items: Raw[]): Raw {
  const rep = c.w.add('IfcShapeRepresentation', [c.body, str('Body'), str('Brep'), items]);
  return c.w.add('IfcProductDefinitionShape', [null, null, [rep]]);
}

/** Tělo napojeného stropu (vrstvy po pokosu); null = strop napojený není. `z0` = výška umístění. */
export function joinedSlabBody(c: IfcContext, m: Model, s: Slab, z0: number): Raw | null {
  if (!s.roofJoin) return null;
  const solids = ceilingSolids(m, s);
  if (!solids.length) return null;
  const f = shift(z0);
  return shape(
    c,
    solids.map((x) => facetedBrep(c, { bottom: x.bottom.map(f), top: x.top.map(f) })),
  );
}

/** Rovina střechy zúžená stropem nebo přesahem: tělesa po vrstvách; null = rovina má celou skladbu (jeden hranol). */
export function clippedPlaneBody(
  c: IfcContext,
  m: Model,
  r: Roof,
  plane: number,
  solids: readonly RoofSolid[],
  dz: number,
): Raw | null {
  const trimmed = overhangClips(m, r, roofGeometry(m, r), roofLayers(m, r)).some((x) => x.plane === plane);
  if (!trimmed && !roofClips(m, r.id).some((x) => x.plane === plane)) return null;
  const f = shift(dz);
  const own = solids.filter((s) => s.plane === plane);
  return shape(
    c,
    own.map((x) => facetedBrep(c, { bottom: x.bottom.map(f), top: x.top.map(f) })),
  );
}
