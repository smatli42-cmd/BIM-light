// Zateplení a omítka v ostění otvorů v IFC (etapa O1): IfcCovering INSULATION / CLADDING, jeden prvek na otvor
// a druh, materiál vrstvy stěny, IfcRelCoversBldgElements ke stěně. Tělo stěny je bez vrstev a vyříznuté
// stavebním otvorem, takže materiál, který do otvoru zasahuje, musí být samostatný prvek.
import type { Id, Model, Wall } from '@bim-light/core';
import { wallRevealSolids, type RevealSolid } from '@bim-light/core/solids-3d';
import { meshFaceSet } from './brep.ts';
import { placement, type IfcContext } from './context.ts';
import { derivedGlobalId } from './guid.ts';
import { material } from './materials.ts';
import { en, str, type Raw } from './step.ts';

const KINDS = {
  insulation: { name: 'Zateplení v ostění', type: 'INSULATION' },
  finish: { name: 'Omítka v ostění', type: 'CLADDING' },
} as const;

/** Materiál v ostění otvorů stěny (souřadnice v umístění podlaží). */
export function writeReveals(
  c: IfcContext,
  m: Model,
  wall: Wall,
  wallEntity: Raw,
  storey: { placement: Raw; elevation: number },
  mats: Map<Id, Raw>,
): Raw[] {
  // Jeden prvek na otvor, druh a materiál (vnější a vnitřní omítka zvlášť).
  const groups = new Map<string, RevealSolid[]>();
  for (const s of wallRevealSolids(m, wall)) {
    const key = `${s.openingId}/${s.kind}/${s.materialId ?? ''}`;
    groups.set(key, [...(groups.get(key) ?? []), s]);
  }
  const out = [...groups].map(([key, solids]) => {
    const [first] = solids as [RevealSolid];
    const items = solids.map((s) => meshFaceSet(c, s.mesh, storey.elevation));
    const rep = c.w.add('IfcShapeRepresentation', [c.body, str('Body'), str('Tessellation'), items]);
    const e = c.w.add('IfcCovering', [
      str(derivedGlobalId(`${key}/reveal`)),
      null,
      str(KINDS[first.kind].name),
      null,
      null,
      placement(c, storey.placement, { x: 0, y: 0, z: 0 }),
      c.w.add('IfcProductDefinitionShape', [null, null, [rep]]),
      null,
      en(KINDS[first.kind].type),
    ]);
    if (first.materialId)
      c.w.add('IfcRelAssociatesMaterial', [
        str(derivedGlobalId(`${key}/reveal/material`)),
        null,
        null,
        null,
        [e],
        material(c, m, mats, first.materialId),
      ]);
    return e;
  });
  if (out.length)
    c.w.add('IfcRelCoversBldgElements', [
      str(derivedGlobalId(`${wall.id}/reveal/covers`)),
      null,
      null,
      null,
      wallEntity,
      out,
    ]);
  return out;
}
