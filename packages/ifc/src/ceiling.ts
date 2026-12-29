// Společné pro podhled v IFC (návrh podhledů, kap. 3): typy IfcCoveringType se skladbou IfcMaterialLayerSet zdola nahoru a
// desky úrovní jako hranoly; rošt a závěsy se nemodelují. Podhled samotný zapisuje ceiling-parts.ts.
import {
  ceilingBoards,
  noShapeReason,
  solvedCeilings,
  type CeilingSolved,
  type CeilingType,
  type Id,
  type Model,
} from '@bim-light/core';
import type { Prism } from './ceiling-body.ts';
import type { IfcContext } from './context.ts';
import { derivedGlobalId, modelGlobalId } from './guid.ts';
import { material } from './materials.ts';
import { bool, en, str, type Raw } from './step.ts';

export type Storeys = ReadonlyMap<Id, { placement: Raw; elevation: number }>;

function relMaterial(c: IfcContext, key: string, entity: Raw, mat: Raw) {
  const gid = str(derivedGlobalId(`${key}/material`));
  c.w.add('IfcRelAssociatesMaterial', [gid, null, null, null, [entity], mat]);
}

function writeType(c: IfcContext, m: Model, t: CeilingType, mats: Map<Id, Raw>) {
  const layers = t.layers.map((l) =>
    c.w.add('IfcMaterialLayer', [
      material(c, m, mats, l.materialId),
      l.thickness,
      bool(false),
      str(l.name),
      null,
      null,
      null,
    ]),
  );
  const layerSet = c.w.add('IfcMaterialLayerSet', [layers, str(t.name), null]);
  const type = c.w.add('IfcCoveringType', [
    ...[str(modelGlobalId(t.id)), null, str(t.name), null, null, null, null],
    ...[str(t.mark), null, en('CEILING')],
  ]);
  relMaterial(c, t.id, type, layerSet);
  return { type, layerSet };
}

/** Deska úrovně jako hranol. */
export const boardPrisms = (m: Model, s: CeilingSolved, levelId?: Id): Prism[] =>
  ceilingBoards(m, s)
    .filter((r) => levelId === undefined || r.levelId === levelId)
    .map((r) => ({ polygons: r.polygons, z0: r.bottom, z1: r.top }));

/** Typy podhledů v souboru: každý jednou, s materiálem a kusy. */
export class CeilingTypes {
  private readonly mats = new Map<Id, Raw>();
  private readonly made = new Map<Id, ReturnType<typeof writeType>>();
  readonly byType = new Map<string, { type: Raw; els: Raw[] }>();
  constructor(
    private readonly c: IfcContext,
    private readonly m: Model,
  ) {}

  private of(t: CeilingType) {
    const hit = this.made.get(t.id) ?? writeType(this.c, this.m, t, this.mats);
    this.made.set(t.id, hit);
    return hit;
  }

  /** Přiřadí prvku typ a skladbu. */
  use(t: CeilingType, key: string, entity: Raw): void {
    const { type } = this.of(t);
    this.material(t, key, entity);
    this.define(t.id, type, entity);
  }

  /** Jen skladba (čelo je z desek podhledu, ale typ má svůj). */
  material(t: CeilingType, key: string, entity: Raw): void {
    relMaterial(this.c, key, entity, this.of(t).layerSet);
  }

  define(key: string, type: Raw, entity: Raw): void {
    this.byType.set(key, { type, els: [...(this.byType.get(key)?.els ?? []), entity] });
  }
}

/** Podhledy hlavního modelu s plochou; ostatní ohlásí zpráva o exportu. */
export function eachCeiling(
  c: IfcContext,
  m: Model,
  storeys: Storeys,
  write: (s: CeilingSolved, storey: { placement: Raw; elevation: number }) => void,
): void {
  const solved = new Map(solvedCeilings(m).map((s) => [s.ceiling.id, s]));
  for (const x of Object.values(m.ceilings)) {
    if (x.variant.kind !== 'main') continue;
    c.report.attempt('ceiling', x.id, () => {
      const storey = storeys.get(x.storeyId);
      const s = solved.get(x.id);
      if (!storey) return `podlaží ${x.storeyId} neexistuje`;
      if (!s) return `typ podhledu ${x.typeId} neexistuje`;
      if (!s.regions.length && !s.slopes.length) return `nemá plochu (${noShapeReason(s)})`;
      write(s, storey);
      return undefined;
    });
  }
}
