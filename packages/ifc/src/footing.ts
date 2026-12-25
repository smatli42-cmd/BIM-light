// Základy v IFC (návrh základů kap. 4): pas = IfcFooting STRIP_FOOTING, patka = PAD_FOOTING, s typem, vazbou na
// stěnu nebo sloupek (IfcRelConnectsElements) a množstvím. Tělesa jsou z výpočtu `foundation` jako ve 3D a výkazu, takže beton
// v rohu, v T a v desce je v souboru jednou. Každá část (podkladní vrstva, monolit, ztracené bednění) má vlastní
// těleso a materiál: IfcMaterialConstituentSet, k části tvaru ho váže IfcShapeAspect stejného jména.
import {
  allFootings,
  bodyVolume,
  footingMark,
  padExtent,
  footingPartQuantities,
  foundation,
  foundationRelations,
  isBuried,
  soleOf,
  type FootingBody,
  type FootingPart,
  type FootingSolved,
  type FootingType,
  type Id,
  type Model,
} from '@bim-light/core';
import { placement, point2, type IfcContext } from './context.ts';
import { writeFootingOpenings } from './footing-opening.ts';
import { derivedGlobalId, modelGlobalId } from './guid.ts';
import { material } from './materials.ts';
import { quantity, statusProp, textProp, writeProps, writeQuantities } from './props.ts';
import { profileOf } from './slab-joint.ts';
import { bool, en, str, type Raw } from './step.ts';

type Storeys = ReadonlyMap<Id, { placement: Raw; elevation: number }>;

/** Jméno části; dvě stejná se odliší pořadím (IfcShapeAspect a materiál se párují jménem). */
function partName(parts: readonly FootingPart[], p: FootingPart): string {
  const same = parts.filter((x) => x.name === p.name);
  return same.length > 1 ? `${p.name} ${same.indexOf(p) + 1}` : p.name;
}

/** Druh základu podle tvaru typu (IfcFootingTypeEnum). */
const predefined = (t: FootingType) => en(t.shape === 'pad' ? 'PAD_FOOTING' : 'STRIP_FOOTING');

class FootingWriter {
  private readonly mats = new Map<Id, Raw>();
  private readonly sets = new Map<string, Raw>();

  constructor(
    private readonly c: IfcContext,
    private readonly m: Model,
  ) {}

  /** Materiály částí, které základ opravdu má (část bez výšky v něm není). */
  materials(s: Pick<FootingSolved, 'type'>, parts: readonly FootingPart[]): Raw {
    const key = [s.type.id, ...parts.map((p) => p.id)].join('/');
    const mat = (p: FootingPart) => material(this.c, this.m, this.mats, p.materialId);
    const one = parts.length === 1 ? parts[0] : undefined;
    const made =
      this.sets.get(key) ??
      (one
        ? mat(one)
        : this.c.w.add('IfcMaterialConstituentSet', [
            str(s.type.name),
            null,
            parts.map((p) =>
              this.c.w.add('IfcMaterialConstituent', [
                str(partName(s.type.parts, p)),
                null,
                mat(p),
                null,
                null,
              ]),
            ),
          ]));
    this.sets.set(key, made);
    return made;
  }

  private solids(bodies: readonly FootingBody[], z0: number): Raw[] {
    const { c } = this;
    const up = c.w.add('IfcDirection', [[0, 0, 1]]);
    return bodies.flatMap((b) => {
      const loc = c.w.add('IfcCartesianPoint', [[0, 0, b.z0 - z0]]);
      const at = c.w.add('IfcAxis2Placement3D', [loc, null, null]);
      return b.shape.map((p) =>
        c.w.add('IfcExtrudedAreaSolid', [profileOf(c, p, (q) => point2(c.w, q.x, q.y)), at, up, b.z1 - b.z0]),
      );
    });
  }

  body(s: FootingSolved, parts: readonly FootingPart[]): Raw {
    const rep = (items: readonly Raw[]) =>
      this.c.w.add('IfcShapeRepresentation', [this.c.body, str('Body'), str('SweptSolid'), items]);
    const made = parts.map((part) => ({
      part,
      items: this.solids(
        s.bodies.filter((b) => b.part.id === part.id),
        s.range.bottom,
      ),
    }));
    const shape = this.c.w.add('IfcProductDefinitionShape', [
      null,
      null,
      [rep(made.flatMap((x) => x.items))],
    ]);
    if (made.length > 1)
      for (const { part, items } of made)
        this.c.w.add('IfcShapeAspect', [
          [rep(items)],
          str(partName(s.type.parts, part)),
          null,
          bool(true),
          shape,
        ]);
    return shape;
  }

  relMaterial(key: string, entity: Raw, mat: Raw): void {
    const gid = str(derivedGlobalId(`${key}/material`));
    this.c.w.add('IfcRelAssociatesMaterial', [gid, null, null, null, [entity], mat]);
  }

  private quantities(s: FootingSolved, entity: Raw): void {
    const { c } = this;
    const parts = footingPartQuantities(s);
    const main = parts.reduce((a, b) => (b.width > a.width ? b : a));
    const sum = (of: (p: (typeof parts)[number]) => number) => parts.reduce((t, p) => t + of(p), 0);
    writeQuantities(c, `${s.footing.id}/qto`, entity, 'Qto_FootingBaseQuantities', [
      quantity(c, 'Length', 'Length', s.pad ? padExtent(s.pad).length : main.length * 1000),
      quantity(c, 'Length', 'Width', main.width),
      // Pas s odskoky: nejvyšší úsek.
      quantity(c, 'Length', 'Height', s.range.top - soleOf(s).low),
      quantity(
        c,
        'Volume',
        'GrossVolume',
        sum((p) => p.bodies.reduce((t, b) => t + bodyVolume(b), 0)),
      ),
      quantity(
        c,
        'Volume',
        'NetVolume',
        sum((p) => p.volume),
      ),
    ]);
    // Beton a ztracené bednění zvlášť: stejné řádky jako výkaz základů.
    const rows = parts.map((p) =>
      c.w.add('IfcPhysicalComplexQuantity', [
        str(partName(s.type.parts, p.part)),
        null,
        [
          quantity(c, 'Length', 'Length', s.pad?.sizes[p.part.id]?.length ?? p.length * 1000),
          quantity(c, 'Length', 'Width', p.width),
          quantity(c, 'Length', 'Height', p.height),
          quantity(c, 'Volume', 'NetVolume', p.volume),
        ],
        str('part'),
        null,
        null,
      ]),
    );
    writeQuantities(c, `${s.footing.id}/qto-parts`, entity, 'BIMlight_FootingParts', rows);
  }

  type(s: FootingSolved): Raw {
    const t = s.type;
    const entity = this.c.w.add('IfcFootingType', [
      str(modelGlobalId(t.id)),
      null,
      str(t.name),
      null,
      null,
      null,
      null,
      str(t.mark),
      null,
      predefined(t),
    ]);
    this.relMaterial(t.id, entity, this.materials(s, t.parts));
    return entity;
  }

  footing(s: FootingSolved, storey: { placement: Raw; elevation: number }): Raw {
    const { c, m } = this;
    const f = s.footing;
    const parts = s.type.parts.filter((p) => s.bodies.some((b) => b.part.id === p.id));
    const at = { x: 0, y: 0, z: s.range.bottom - storey.elevation };
    const place = placement(c, storey.placement, at);
    const entity = c.w.add('IfcFooting', [
      str(modelGlobalId(f.id)),
      null,
      str(s.type.name),
      null,
      str(s.type.name),
      place,
      this.body(s, parts),
      str(footingMark(m, f)),
      predefined(s.type),
    ]);
    this.relMaterial(f.id, entity, this.materials(s, parts));
    writeProps(c, `${f.id}/pset`, entity, 'Pset_FootingCommon', [
      ...textProp(c, 'Reference', s.type.name, 'IFCIDENTIFIER'),
      statusProp(c, f.status),
    ]);
    const concrete = textProp(c, 'StrengthClass', s.type.concreteClass);
    writeProps(c, `${f.id}/pset-concrete`, entity, 'Pset_ConcreteElementGeneral', concrete);
    this.quantities(s, entity);
    writeFootingOpenings(c, s, entity, place);
    return entity;
  }
}

/** Vazba základů na stěny a sloupky nad nimi; hostitel, který v souboru není, vazbu nemá. */
export function connectFootings(
  c: IfcContext,
  m: Model,
  hosts: ReadonlyMap<Id, Raw>,
  byId: ReadonlyMap<Id, Raw>,
): void {
  for (const r of foundationRelations(m)) {
    const [footing, host] = [byId.get(r.footingId), hosts.get(r.hostId)];
    if (!footing || !host) continue;
    c.w.add('IfcRelConnectsElements', [str(modelGlobalId(r.id)), null, null, null, null, footing, host]);
  }
}

/** Proč základ nemá tvar (výpočet ho vynechal nebo nemá výšku). */
const missing = (m: Model, typeId: Id) =>
  m.footingTypes[typeId]
    ? 'nemá tvar (chybí stěna nebo sloupek nad ním, nebo má nulovou výšku)'
    : `typ základu ${typeId} neexistuje`;

/** Zapíše základy hlavního modelu; vrací entity po podlažích a po typech (pro vztahy). */
export function writeFootings(c: IfcContext, m: Model, storeys: Storeys) {
  const w = new FootingWriter(c, m);
  const byStorey = new Map<Id, Raw[]>();
  const byType = new Map<string, { type: Raw; els: Raw[] }>();
  const byId = new Map<Id, Raw>();
  for (const f of allFootings(m)) {
    if (f.variant.kind !== 'main') continue;
    c.report.attempt('footing', f.id, () => {
      const storey = storeys.get(f.storeyId);
      const s = foundation(m).find((x) => x.footing.id === f.id);
      if (!storey) return `podlaží ${f.storeyId} neexistuje`;
      if (s && isBuried(s)) return 'nemá vlastní tvar: celý leží v jiném základu';
      if (!s?.bodies.length) return missing(m, f.typeId);
      const entity = w.footing(s, storey);
      const t = byType.get(f.typeId) ?? { type: w.type(s), els: [] };
      byType.set(f.typeId, { ...t, els: [...t.els, entity] });
      byStorey.set(f.storeyId, [...(byStorey.get(f.storeyId) ?? []), entity]);
      byId.set(f.id, entity);
    });
  }
  return { byStorey, byType, byId };
}
