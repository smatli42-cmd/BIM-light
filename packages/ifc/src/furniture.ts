// Předměty a nábytek v IFC (navrh-3d-tvary T6): předmět = třída podle funkce typu (sanita IfcSanitaryTerminal,
// nábytek IfcFurniture, spotřebič IfcElectricAppliance…), skříň na míru = jeden IfcFurniture s dílci jako tělesy,
// pracovní deska = IfcFurniture. Sestava = IfcElementAssembly, které patří skříně, společné díly a deska
// (IfcRelAggregates). Vše v podlaží; doplňky a štafáž se nepřenášejí (tabulka item/functions.ts).
import {
  cabinetTypeKeys,
  FUNCTION_RULES,
  furnitureMarks,
  pieceAssembly,
  typeFunction,
  typeIfcClass,
  type Cabinet,
  type FurnitureAssembly,
  type Id,
  type Item,
  type Model,
  type Worktop,
} from '@bim-light/core';
import { placement, type IfcContext } from './context.ts';
import { cabinetPiece, itemPiece, worktopPiece, type Prepared } from './furniture-pieces.ts';
import { FurnitureWriter } from './furniture-type.ts';
import { derivedGlobalId, modelGlobalId } from './guid.ts';
import { en, str, type Raw } from './step.ts';

type Storeys = ReadonlyMap<Id, { placement: Raw; elevation: number }>;

/** Sestavy: umístění v počátku podlaží se založí s prvním zapsaným kusem, prázdná sestava se nezapíše. */
class Assemblies {
  readonly parts = new Map<Id, { a: FurnitureAssembly; place: Raw; els: Raw[] }>();
  constructor(
    private readonly c: IfcContext,
    private readonly m: Model,
    private readonly storeys: Storeys,
  ) {}

  /** Sestava kusu, když se zapisuje (hlavní varianta na existujícím podlaží). */
  of(id: Id) {
    const a = pieceAssembly(this.m, id);
    const st = a && this.storeys.get(a.storeyId);
    if (!a || !st || a.variant.kind !== 'main') return null;
    const have = this.parts.get(a.id);
    if (have) return { ...have, elevation: st.elevation };
    const made = { a, place: placement(this.c, st.placement, { x: 0, y: 0, z: 0 }), els: [] };
    this.parts.set(a.id, made);
    return { ...made, elevation: st.elevation };
  }

  write(add: (a: FurnitureAssembly, entity: Raw) => void): void {
    for (const { a, place, els } of this.parts.values()) {
      if (!els.length) continue;
      const head = [str(modelGlobalId(a.id)), null, str(a.name), null, str('Sestava nábytku')];
      const kind = [en('NOTDEFINED'), en('USERDEFINED')];
      const entity = this.c.w.add('IfcElementAssembly', [...head, place, null, str(a.mark), ...kind]);
      const gid = str(derivedGlobalId(`${a.id}/parts`));
      this.c.w.add('IfcRelAggregates', [gid, null, null, null, entity, els]);
      add(a, entity);
    }
  }
}

/** Společný výpočet přes všechny kusy: když ho jeden vadný kus shodí, zapíšou se ostatní bez něj. */
function orElse<T>(compute: () => T, fallback: T): T {
  try {
    return compute();
  } catch {
    return fallback;
  }
}

/** Id první stejné skříně v pořadí projektu pro každou skříň. */
function firstOfSame(m: Model): Map<Id, Id> {
  const first = new Map<string, Id>();
  const out = new Map<Id, Id>();
  for (const [id, key] of cabinetTypeKeys(m)) {
    if (!first.has(key)) first.set(key, id);
    out.set(id, first.get(key) as Id);
  }
  return out;
}

export interface FurnitureGroups {
  readonly byStorey: Map<Id, Raw[]>;
  readonly byType: Map<string, { type: Raw; els: Raw[] }>;
  readonly byId: Map<Id, Raw>;
}

/** Zapíše předměty, skříně, pracovní desky a sestavy hlavního modelu. */
export function writeFurniture(c: IfcContext, m: Model, storeys: Storeys): FurnitureGroups {
  const writer = new FurnitureWriter(c, m);
  const assemblies = new Assemblies(c, m, storeys);
  const byStorey = new Map<Id, Raw[]>();
  const byId = new Map<Id, Raw>();
  const inStorey = (id: Id, e: Raw) => byStorey.set(id, [...(byStorey.get(id) ?? []), e]);
  type Piece = Item | Cabinet | Worktop;
  const each = <T extends Piece>(
    kind: 'item' | 'cabinet' | 'worktop',
    list: Record<Id, T>,
    prep: (x: T) => Prepared,
  ) => {
    for (const x of Object.values(list ?? {})) {
      if (x.variant.kind !== 'main') continue;
      c.report.attempt(kind, x.id, () => {
        const st = storeys.get(x.storeyId);
        if (!st) return `podlaží ${x.storeyId} neexistuje`;
        const p = prep(x);
        if (typeof p === 'string') return p;
        const a = kind === 'item' ? null : assemblies.of(x.id);
        const entity = writer.piece(p.type, p.piece, a ? { placement: a.place, elevation: a.elevation } : st);
        byId.set(x.id, entity);
        if (a) a.els.push(entity);
        else inStorey(x.storeyId, entity);
        return undefined;
      });
    }
  };
  const marks = orElse(() => furnitureMarks(m), new Map<Id, string>());
  const same = orElse(() => firstOfSame(m), new Map<Id, Id>());
  const [items, omitted] = exportedItems(m);
  c.report.omitted.push(...omitted);
  each('item', items, (it) => itemPiece(m, it, marks));
  each('cabinet', m.cabinets, (x) => cabinetPiece(m, x, same, marks));
  each('worktop', m.worktops, (x) => worktopPiece(m, x));
  assemblies.write((a, e) => {
    byId.set(a.id, e);
    inStorey(a.storeyId, e);
  });
  return { byStorey, byType: writer.finish(), byId };
}

/** Předměty k zápisu a ty, které do IFC podle funkce typu nepatří (doplněk a štafáž). */
function exportedItems(m: Model) {
  const all = Object.values(m.items ?? {});
  // Neznámou funkci typu (poškozený soubor) ohlásí až zápis kusu.
  const out = (it: Item) => {
    const t = m.itemTypes[it.typeId];
    return !!t && orElse(() => !typeIfcClass(t), false);
  };
  const omitted = all.filter((it) => out(it) && it.variant.kind === 'main');
  return [
    Object.fromEntries(all.filter((it) => !out(it)).map((it) => [it.id, it])),
    omitted.map((it) => ({
      kind: 'item' as const,
      id: it.id,
      reason: `${m.itemTypes[it.typeId]?.name ?? ''} – ${FUNCTION_RULES[typeFunction(m.itemTypes[it.typeId])].label}`,
    })),
  ] as const;
}
