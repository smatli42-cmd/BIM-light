// Podhled v IFC po částech (návrh podhledů P8, kap. 3): IfcCovering CEILING jako celek v místnosti (IfcSpace), pod ním přes
// IfcRelAggregates úrovně (CEILING) a čela s kaslíky (MOLDING, za druh hrany a úroveň jedno). Výměry nesou jen části, aby se
// v součtu nepočítaly dvakrát. Rovný podhled bez čel je jeden prvek bez částí.
import {
  atticBodies,
  atticShape,
  kneeArea,
  slopeArea,
  type AtticBody,
  ceilingFaces,
  levelAreas,
  profiledRuns,
  chainLength,
  type CeilingFace,
  type CeilingSolved,
  type Id,
  type Model,
} from '@bim-light/core';
import { boardPrisms, CeilingTypes, eachCeiling, type Storeys } from './ceiling.ts';
import { ceilingShape } from './ceiling-body.ts';
import { placement, type IfcContext } from './context.ts';
import { derivedGlobalId, modelGlobalId } from './guid.ts';
import { quantity, statusProp, textProp, writeProps, writeQuantities } from './props.ts';
import { en, str, type Raw } from './step.ts';

/** Místnost, do které prvek patří: entita a umístění. */
export type Rooms = ReadonlyMap<Id, { readonly entity: Raw; readonly placement: Raw }>;

const area = (mm2: number) => Math.round(mm2 / 1e4) / 100;

interface Head {
  readonly key: string;
  readonly gid: string;
  readonly name: string;
  readonly mark: string;
  readonly kind: 'CEILING' | 'MOLDING' | 'CLADDING';
}

class Writer {
  readonly types: CeilingTypes;
  private readonly edgeTypes = new Map<Id, Raw>();
  constructor(
    private readonly c: IfcContext,
    private readonly m: Model,
  ) {
    this.types = new CeilingTypes(c, m);
  }

  private covering(s: CeilingSolved, h: Head, place: Raw, shape: Raw | null): Raw {
    const head = [str(h.gid), null, str(h.name), null, str(h.name)];
    const entity = this.c.w.add('IfcCovering', [...head, place, shape, str(h.mark), en(h.kind)]);
    writeProps(this.c, `${h.key}/pset`, entity, 'Pset_CoveringCommon', [
      ...textProp(this.c, 'Reference', h.name, 'IFCIDENTIFIER'),
      statusProp(this.c, s.ceiling.status),
    ]);
    return entity;
  }

  private measures(key: string, entity: Raw, list: readonly Raw[]) {
    writeQuantities(this.c, `${key}/qto`, entity, 'Qto_CoveringBaseQuantities', list);
  }

  /** Úroveň: deska s vlastní skladbou, čistá plocha je bez všech otvorů. */
  level(s: CeilingSolved, levelId: Id, h: Omit<Head, 'kind' | 'name' | 'mark'>, place: Raw): Raw | null {
    const l = s.levels.find((x) => x.id === levelId);
    const region = s.regions.find((r) => r.levelId === levelId);
    const boards = boardPrisms(this.m, s, levelId);
    if (!l || !region || !boards.length) return null;
    const { c, m } = this;
    const head = { ...h, name: `${l.type.name}, ${l.name}`, mark: l.type.mark, kind: 'CEILING' } as const;
    const entity = this.covering(s, head, place, ceilingShape(c, s.bottom, boards, []));
    this.types.use(l.type, h.key, entity);
    this.measures(h.key, entity, [
      quantity(c, 'Length', 'Width', region.top - region.bottom),
      quantity(c, 'Area', 'GrossArea', area(levelAreas(m, s, Infinity).get(levelId) ?? 0)),
      quantity(c, 'Area', 'NetArea', area(levelAreas(m, s, 0).get(levelId) ?? 0)),
    ]);
    return entity;
  }

  private edgeType(id: Id): Raw {
    const hit = this.edgeTypes.get(id);
    if (hit) return hit;
    const name = this.m.ceilingEdgeTypes[id]?.name ?? 'Rovné čelo';
    const made = this.c.w.add('IfcCoveringType', [
      ...[str(derivedGlobalId(`ceiling-edge/${id}`)), null, str(name), null, null, null, null],
      ...[null, null, en('MOLDING')],
    ]);
    this.edgeTypes.set(id, made);
    return made;
  }

  /** Čela jednoho druhu u jedné úrovně: rozvinutá plocha a délka jako ve výpisu. */
  edge(s: CeilingSolved, faces: readonly CeilingFace[], place: Raw): Raw {
    const { c, m } = this;
    const { edgeTypeId, levelId, type } = faces[0] as CeilingFace;
    const key = `${s.ceiling.id}/edge/${levelId}/${edgeTypeId}`;
    const runs = profiledRuns(m, s).filter((p) => p.run.levelId === levelId && p.run.type.id === edgeTypeId);
    const name = runs[0]?.run.type.name ?? 'Čelo';
    const head = { key, gid: derivedGlobalId(key), name, mark: '', kind: 'MOLDING' } as const;
    const entity = this.covering(s, head, place, ceilingShape(c, s.bottom, [], faces));
    this.types.material(type, key, entity);
    this.types.define(`ceiling-edge/${edgeTypeId}`, this.edgeType(edgeTypeId), entity);
    const length = runs.reduce((a, p) => a + chainLength(p.run.chain), 0);
    const spread = runs.reduce((a, p) => a + chainLength(p.run.chain) * p.profile.spread, 0);
    if (spread > 0) this.measures(key, entity, [quantity(c, 'Area', 'NetArea', area(spread))]);
    writeQuantities(c, `${key}/length`, entity, 'BIMlight_CeilingEdge', [
      quantity(c, 'Length', 'Length', Math.round(length)),
    ]);
    return entity;
  }

  /** Šikminy, nebo kolínka podkroví: desky ve skutečném sklonu se skladbou a čistou plochou. */
  attic(s: CeilingSolved, part: AtticBody['part'], place: Raw): Raw[] {
    const { c, m } = this;
    const bodies = s.slopes.length ? atticBodies(m, s).filter((x) => x.part === part) : [];
    const ids = [...new Set(bodies.map((x) => x.type.id))];
    return ids.flatMap((typeId) => {
      const own = bodies.filter((x) => x.type.id === typeId);
      const [first] = own;
      if (!first) return [];
      const key = `${s.ceiling.id}/${part}/${typeId}`;
      const name = `${first.type.name}, ${part === 'slope' ? 'šikmina' : 'kolínko'}`;
      const kind = part === 'slope' ? 'CEILING' : 'CLADDING';
      const head = { key, gid: derivedGlobalId(key), name, mark: first.type.mark, kind } as const;
      const entity = this.covering(s, head, place, ceilingShape(c, s.bottom, [], own));
      this.types.material(first.type, key, entity);
      const net =
        part === 'slope'
          ? s.slopes.filter((p) => p.type.id === typeId).reduce((a, p) => a + slopeArea(p), 0)
          : atticShape(m, s)
              .knees.filter((k) => !k.front && k.type.id === typeId)
              .reduce((a, k) => a + kneeArea(m, k, s.floor), 0);
      this.measures(key, entity, [quantity(c, 'Area', 'NetArea', area(net))]);
      return [entity];
    });
  }

  ceiling(s: CeilingSolved, place: Raw): Raw {
    const { c } = this;
    const { id } = s.ceiling;
    const groups = new Map<string, CeilingFace[]>();
    for (const f of ceilingFaces(this.m, s)) {
      const key = `${f.levelId}|${f.edgeTypeId}`;
      groups.set(key, [...(groups.get(key) ?? []), f]);
    }
    const gid = modelGlobalId(id);
    const levels = [...new Set(boardLevels(s))];
    const [only, more] = levels;
    if (only && !more && !groups.size && !s.slopes.length) {
      const whole = this.level(s, only, { key: id, gid }, place);
      if (whole) return whole;
    }
    const inside = placement(c, place, { x: 0, y: 0, z: 0 });
    const parts = [
      ...levels.flatMap((l) => {
        const key = `${id}/level/${l}`;
        return this.level(s, l, { key, gid: derivedGlobalId(key) }, inside) ?? [];
      }),
      ...[...groups.values()].map((g) => this.edge(s, g, inside)),
      ...this.attic(s, 'slope', inside),
      ...this.attic(s, 'knee', inside),
    ];
    const head = { key: id, gid, name: 'Podhled', mark: s.type.mark, kind: 'CEILING' } as const;
    const whole = this.covering(s, head, place, null);
    c.w.add('IfcRelAggregates', [str(derivedGlobalId(`${id}/parts`)), null, null, null, whole, parts]);
    return whole;
  }
}

const boardLevels = (s: CeilingSolved): Id[] => s.regions.map((r) => r.levelId);

/** Zapíše podhledy po částech; v uzavřené místnosti patří do ní (`bySpace`), jinak do podlaží. */
export function writeCeilingParts(c: IfcContext, m: Model, storeys: Storeys, rooms: Rooms) {
  const w = new Writer(c, m);
  const byStorey = new Map<Id, Raw[]>();
  const bySpace = new Map<Id, Raw[]>();
  const byId = new Map<Id, Raw>();
  eachCeiling(c, m, storeys, (s, storey) => {
    const room = rooms.get(s.room?.id ?? '');
    const at = { x: 0, y: 0, z: s.bottom - storey.elevation };
    const entity = w.ceiling(s, placement(c, (room ?? storey).placement, at));
    byId.set(s.ceiling.id, entity);
    const [map, id] = room && s.room ? [bySpace, s.room.id] : [byStorey, s.ceiling.storeyId];
    map.set(id, [...(map.get(id) ?? []), entity]);
  });
  // Podhled zakrývá místnost (IfcRelCoversSpaces) – vztah, který programy pro úpravy místností čtou.
  for (const [id, els] of bySpace)
    c.w.add('IfcRelCoversSpaces', [
      ...[str(derivedGlobalId(`${id}/ceilings`)), null, null, null],
      ...[rooms.get(id)?.entity as Raw, els],
    ]);
  return { byStorey, bySpace, byType: w.types.byType, byId };
}
