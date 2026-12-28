// Podhled v IFC (návrh podhledů, kap. 3): IfcCovering CEILING s typem IfcCoveringType (skladba = IfcMaterialLayerSet
// zdola nahoru). Tělo = plochy všech úrovní vytažené o tloušťku desek a čela s kaslíky, LED pásky a lištami; rošt a závěsy se nemodelují.
// Po částech (úrovně a čela zvlášť, v místnosti) ho za přepínačem zapisuje ceiling-parts.ts.
import {
  ceilingArea,
  ceilingBoards,
  ceilingFaces,
  noShapeReason,
  solvedCeilings,
  type CeilingSolved,
  type CeilingType,
  type Id,
  type Model,
} from '@bim-light/core';
import { ceilingShape, type Prism } from './ceiling-body.ts';
import { placement, type IfcContext } from './context.ts';
import { derivedGlobalId, modelGlobalId } from './guid.ts';
import { material } from './materials.ts';
import { quantity, statusProp, textProp, writeProps, writeQuantities } from './props.ts';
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

function writeCeiling(
  c: IfcContext,
  m: Model,
  s: CeilingSolved,
  storey: { placement: Raw; elevation: number },
): Raw {
  const { ceiling: x, type: t } = s;
  const entity = c.w.add('IfcCovering', [
    ...[str(modelGlobalId(x.id)), null, str(t.name), null, str(t.name)],
    placement(c, storey.placement, { x: 0, y: 0, z: s.bottom - storey.elevation }),
    ceilingShape(c, s.bottom, boardPrisms(m, s), ceilingFaces(m, s)),
    str(t.mark),
    en('CEILING'),
  ]);
  writeProps(c, `${x.id}/pset`, entity, 'Pset_CoveringCommon', [
    ...textProp(c, 'Reference', t.name, 'IFCIDENTIFIER'),
    statusProp(c, x.status),
  ]);
  writeQuantities(c, `${x.id}/qto`, entity, 'Qto_CoveringBaseQuantities', [
    quantity(c, 'Length', 'Width', s.regions[0] ? s.regions[0].top - s.regions[0].bottom : 0),
    quantity(c, 'Area', 'NetArea', Math.round(ceilingArea(s) / 1e4) / 100),
  ]);
  return entity;
}

/** Zapíše podhledy hlavního modelu, každý jako jeden prvek; vrací entity po podlažích a po typech (pro vztahy). */
export function writeCeilings(c: IfcContext, m: Model, storeys: Storeys) {
  const types = new CeilingTypes(c, m);
  const byStorey = new Map<Id, Raw[]>();
  const byId = new Map<Id, Raw>();
  eachCeiling(c, m, storeys, (s, storey) => {
    const x = s.ceiling;
    const entity = writeCeiling(c, m, s, storey);
    types.use(s.type, x.id, entity);
    byStorey.set(x.storeyId, [...(byStorey.get(x.storeyId) ?? []), entity]);
    byId.set(x.id, entity);
  });
  return { byStorey, byType: types.byType, byId };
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
      if (!s.regions.length) return `nemá plochu (${noShapeReason(s)})`;
      write(s, storey);
      return undefined;
    });
  }
}
