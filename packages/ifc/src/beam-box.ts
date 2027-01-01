// Kaslík na trám v IFC (navrh-rovny-podhled.md): IfcCovering MOLDING v podlaží, tělesa vrstev stejná jako ve 3D a řezu.
// Skladbu nese IfcMaterialConstituentSet (desky, parozábrana, izolace uvnitř), délku a rozvinutou plochu výměry.
import {
  boxBodies,
  boxMeasure,
  boxWidthText,
  solvedBox,
  type BoxSolved,
  type Id,
  type Model,
} from '@bim-light/core';
import { faceSet } from './brep.ts';
import { placement, type IfcContext } from './context.ts';
import type { Storeys } from './ceiling.ts';
import { shapeOf } from './ceiling-body.ts';
import { derivedGlobalId, modelGlobalId } from './guid.ts';
import { material } from './materials.ts';
import { quantity, statusProp, textProp, writeProps, writeQuantities } from './props.ts';
import { en, str, type Raw } from './step.ts';

const NAME = 'Kaslík na trám';

function shape(c: IfcContext, m: Model, s: BoxSolved): Raw | null {
  const items = boxBodies(m, s).map(({ mesh }) =>
    faceSet(
      c,
      mesh.points.map((p): [number, number, number] => [p.x, p.y, p.z - s.bottom]),
      Array.from({ length: mesh.triangles.length / 3 }, (_, i) =>
        [0, 1, 2].map((k) => (mesh.triangles[3 * i + k] as number) + 1),
      ),
    ),
  );
  return items.length ? shapeOf(c, items, true) : null;
}

function materials(c: IfcContext, m: Model, s: BoxSolved, mats: Map<Id, Raw>): Raw {
  const ids = [...s.layers.map((l) => l.materialId), ...(s.fill ? [s.fill] : [])];
  const parts = ids.map((id) =>
    c.w.add('IfcMaterialConstituent', [
      str(m.materials[id]?.name ?? ''),
      null,
      material(c, m, mats, id),
      null,
      null,
    ]),
  );
  return c.w.add('IfcMaterialConstituentSet', [str(NAME), null, parts]);
}

/** Zapíše kaslíky hlavního modelu; vrátí je pro zařazení do podlaží a skupin. */
export function writeBeamBoxes(c: IfcContext, m: Model, storeys: Storeys) {
  const byStorey = new Map<Id, Raw[]>();
  const byId = new Map<Id, Raw>();
  const mats = new Map<Id, Raw>();
  for (const box of Object.values(m.beamBoxes)) {
    if (box.variant.kind !== 'main') continue;
    c.report.attempt('beamBox', box.id, () => {
      const [storey, s] = [storeys.get(box.storeyId), solvedBox(m, box.id)];
      if (!storey) return `podlaží ${box.storeyId} neexistuje`;
      const body = s && shape(c, m, s);
      if (!s || !body) return 'nemá tvar (trám chybí, nebo je kaslík celý ve stěně)';
      const place = placement(c, storey.placement, { x: 0, y: 0, z: s.bottom - storey.elevation });
      const name = `${NAME}, šířka ${boxWidthText(s)}`;
      const head = [str(modelGlobalId(box.id)), null, str(name), null, str(NAME)];
      const entity = c.w.add('IfcCovering', [...head, place, body, str('KT'), en('MOLDING')]);
      writeProps(c, `${box.id}/pset`, entity, 'Pset_CoveringCommon', [
        ...textProp(c, 'Reference', NAME, 'IFCIDENTIFIER'),
        statusProp(c, box.status),
      ]);
      const { length, area } = boxMeasure(s);
      writeQuantities(c, `${box.id}/qto`, entity, 'Qto_CoveringBaseQuantities', [
        quantity(c, 'Area', 'NetArea', Math.round(area / 1e4) / 100),
      ]);
      writeQuantities(c, `${box.id}/length`, entity, 'BIMlight_CeilingEdge', [
        quantity(c, 'Length', 'Length', Math.round(length)),
      ]);
      const gid = str(derivedGlobalId(`${box.id}/material`));
      c.w.add('IfcRelAssociatesMaterial', [gid, null, null, null, [entity], materials(c, m, s, mats)]);
      byStorey.set(box.storeyId, [...(byStorey.get(box.storeyId) ?? []), entity]);
      byId.set(box.id, entity);
      return undefined;
    });
  }
  return { byStorey, byType: new Map<string, { type: Raw; els: Raw[] }>(), byId };
}
