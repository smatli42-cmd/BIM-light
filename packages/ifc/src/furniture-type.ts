// Typ, vlastnosti a vztahy kusu nábytku v IFC (navrh-3d-tvary T6), společné předmětům, skříním a deskám:
// kus (IfcFurniture, IfcSanitaryTerminal…) sdílí typ (Ifc…Type) a geometrii s ostatními kusy typu. Stav a
// označení nese sada Pset_…TypeCommon kusu, rozměry u nábytku NominalLength / Depth / Height.
import type { ItemIfcClass, Model, Status } from '@bim-light/core';
import { placement, type IfcContext } from './context.ts';
import { derivedGlobalId, modelGlobalId } from './guid.ts';
import { COMMON_PSET } from './ifc-enums.ts';
import { ShapeWriter, type LookGroup, type WrittenShape } from './furniture-shape.ts';
import type { Frame } from './local-parts.ts';
import { bool, en, real, str, typed, type Raw } from './step.ts';

const STATUS: Record<Status, string> = { existing: 'EXISTING', demolished: 'DEMOLISH', new: 'NEW' };

/** Typ v souboru; `key` = stálý klíč GlobalId. */
export interface TypeInfo {
  readonly key: string;
  readonly id?: string;
  readonly cls: ItemIfcClass;
  readonly predefined: string;
  readonly name: string;
  /** Označení typu; chybí = společné označení kusů, když je mají stejné. */
  readonly mark?: string;
  /** Význam druhu, který výčet IFC4 nemá (USERDEFINED). */
  readonly kind: string;
  readonly maker?: string;
  readonly code?: string;
  /** Popis výrobku do výpisu. */
  readonly description?: string;
}

export interface PieceInfo {
  readonly id: string;
  readonly name: string;
  readonly mark: string;
  readonly status: Status;
  /** Vestavěný nábytek na míru (IsBuiltIn), jen IfcFurniture. */
  readonly builtIn: boolean;
  /** Šířka × hloubka × výška (mm). */
  readonly size: readonly [number, number, number];
  readonly frame: Frame;
  readonly groups: readonly LookGroup[];
}

interface Used {
  readonly info: TypeInfo;
  readonly marks: Set<string>;
  readonly shapes: Map<string, { shape: WrittenShape; els: Raw[]; id: string }>;
}

export class FurnitureWriter {
  private readonly shapes: ShapeWriter;
  private readonly types = new Map<string, Used>();

  constructor(
    private readonly c: IfcContext,
    m: Model,
  ) {
    this.shapes = new ShapeWriter(c, m);
  }

  private single(name: string, value: Raw): Raw {
    return this.c.w.add('IfcPropertySingleValue', [str(name), null, value, null]);
  }

  private pset(t: TypeInfo, p: PieceInfo, entity: Raw): void {
    const { w } = this.c;
    const length = (name: string, v: number) =>
      v > 0 ? [this.single(name, typed('IFCPOSITIVELENGTHMEASURE', { raw: real(v) }))] : [];
    const status = [typed('IFCLABEL', str(STATUS[p.status]))];
    const props = [
      this.single('Reference', typed('IFCIDENTIFIER', str(t.name))),
      w.add('IfcPropertyEnumeratedValue', [str('Status'), null, status, null]),
      ...(t.cls === 'IfcFurniture'
        ? [
            ...length('NominalLength', p.size[0]),
            ...length('NominalDepth', p.size[1]),
            ...length('NominalHeight', p.size[2]),
            this.single('IsBuiltIn', typed('IFCBOOLEAN', bool(p.builtIn))),
          ]
        : []),
    ];
    const set = [str(derivedGlobalId(`${p.id}/pset`)), null, str(COMMON_PSET[t.cls]), null, props];
    const rel = str(derivedGlobalId(`${p.id}/pset-rel`));
    w.add('IfcRelDefinesByProperties', [rel, null, null, null, [entity], w.add('IfcPropertySet', set)]);
  }

  /** Zapíše kus do rodičovského umístění (podlaží nebo sestava ve výšce `elevation`). */
  piece(t: TypeInfo, p: PieceInfo, parent: { placement: Raw; elevation: number }): Raw {
    const used = this.types.get(t.key) ?? { info: t, marks: new Set<string>(), shapes: new Map() };
    const key = JSON.stringify(p.groups);
    const s = used.shapes.get(key) ?? { shape: this.shapes.write(p.groups), els: [], id: p.id };
    const { origin, ex, z0 } = p.frame;
    const entity = this.c.w.add(t.cls, [
      str(modelGlobalId(p.id)),
      null,
      str(p.name),
      null,
      str(t.predefined === 'USERDEFINED' ? t.kind : t.name),
      placement(this.c, parent.placement, { ...origin, z: z0 - parent.elevation }, ex),
      this.shapes.use(s.shape),
      str(p.mark),
      en(t.predefined),
    ]);
    this.pset(t, p, entity);
    // Typ a tvar se zapamatují až po celém zápisu – kus, který spadl, v nich nezůstane.
    this.types.set(t.key, used);
    used.shapes.set(key, s);
    used.marks.add(p.mark);
    s.els.push(entity);
    return entity;
  }

  private manufacturer(t: TypeInfo): Raw[] {
    const values = [
      ['Manufacturer', 'IFCLABEL', t.maker],
      ['ArticleNumber', 'IFCIDENTIFIER', t.code],
    ] as const;
    const props = values.flatMap(([n, type, v]) => (v?.trim() ? [this.single(n, typed(type, str(v)))] : []));
    if (!props.length) return [];
    const name = str('Pset_ManufacturerTypeInformation');
    return [
      this.c.w.add('IfcPropertySet', [str(derivedGlobalId(`${t.key}/maker`)), null, name, null, props]),
    ];
  }

  /** Typy použitých kusů a materiály; vrací kusy podle typu (IfcRelDefinesByType zapíše export.ts). */
  finish(): Map<string, { type: Raw; els: Raw[] }> {
    const { w } = this.c;
    const out = new Map<string, { type: Raw; els: Raw[] }>();
    for (const { info: t, marks, shapes } of this.types.values()) {
      const list = [...shapes.values()];
      const sets = this.manufacturer(t);
      // Kusy s různými mírami mají víc tvarů: typ pak geometrii nenese (IFC ji chce společnou všem kusům).
      const maps = list.length === 1 ? list.map((s) => s.shape.map) : null;
      const type = w.add(`${t.cls}Type`, [
        str(t.id ? modelGlobalId(t.id) : derivedGlobalId(t.key)),
        null,
        str(t.name),
        t.description ? str(t.description) : null,
        null,
        sets.length ? sets : null,
        maps,
        str(t.mark ?? (marks.size === 1 ? ([...marks][0] ?? '') : '')),
        str(t.kind),
        ...(t.cls === 'IfcFurniture' ? [en('NOTDEFINED')] : []),
        en(t.predefined),
      ]);
      list.forEach((s, i) => {
        if (!s.shape.material) return;
        const gid = str(derivedGlobalId(`${s.id}/material`));
        w.add('IfcRelAssociatesMaterial', [
          gid,
          null,
          null,
          null,
          i ? s.els : [type, ...s.els],
          s.shape.material,
        ]);
      });
      out.set(t.key, { type, els: list.flatMap((s) => s.els) });
    }
    return out;
  }
}
