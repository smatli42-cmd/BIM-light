// Posunovače anotací: kóty, výškové kóty v půdorysu, řezy. Kóta je asociativní (odkazuje líce prvků):
// posun samotné kóty posune jen kótovací čáru (Revit – kóta zůstane na svých referencích); kopie kóty vznikne
// jen spolu s prvky, které kótuje – přepojí se na jejich kopie (Revit „Copy“ s referencemi). Samotná kóta
// se nekopíruje. Výšková kóta v půdorysu: kopie čte úroveň pod svým bodem (Revit Spot Elevation).
import { add, dot, leftNormal, tangentAt, type Vec2 } from '../geometry/index.ts';
import type { Id, IdGenerator } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { putDimensions } from '../model/update.ts';
import { facePath } from '../dimension/measure.ts';
import { isOutlineRef, type DimRef, type Dimension } from '../dimension/types.ts';
import { dimensionOf } from '../commands/lookup.ts';
import { carriedLevel, drawnLevel } from '../level-dim/anchor.ts';
import { planLevelPoint, copiedLevelRef, type PlanLevelDimension } from '../level-dim/plan.ts';
import { movedSection, putSection, sectionOf } from '../commands/section/section.ts';
import { fail } from '../commands/types.ts';
import { flat, type Mover, type SelectionIds, type Vec3 } from './types.ts';

/** Kóta s kótovací čárou posunutou o průmět vektoru (podél líce u příčné kóty, kolmo u délkové). */
function shiftedDim(m: Model, d: Dimension, v: Vec2): Dimension {
  if (d.kind === 'linear' && !d.arc) {
    const t = tangentAt(facePath(m, d.refs[0]), 'start');
    return { ...d, offset: d.offset + dot(v, t) };
  }
  if (d.kind === 'length' && (d.measure ?? 'arc') !== 'radius' && d.measure !== 'diameter') {
    const n = leftNormal(tangentAt(facePath(m, d.ref), 'start'));
    return { ...d, offset: d.offset + dot(v, n) };
  }
  return d; // kóta po oblouku, poloměr a úhel: poloha čáry se odvozuje od prvku
}

function mappedRef(r: DimRef, map: ReadonlyMap<Id, Id>): DimRef | null {
  if (isOutlineRef(r)) {
    const ownerId = map.get(r.ownerId);
    return ownerId ? { ...r, ownerId } : null;
  }
  const wallId = map.get(r.wallId);
  const openingId = r.openingId ? map.get(r.openingId) : undefined;
  if (!wallId || (r.openingId && !openingId)) return null;
  return { ...r, wallId, ...(openingId && { openingId }) };
}

/** Kopie kóty přepojená na kopie kótovaných prvků (i na kopii místnosti, která ji vytvořila), nebo null (některý prvek se nekopíruje). */
export function mappedDim(d: Dimension, map: ReadonlyMap<Id, Id>, id: Id): Dimension | null {
  const maker = d.generatorId && map.get(d.generatorId);
  const fresh = { id, ...(maker && { generatorId: maker }) };
  if (d.kind === 'angular') {
    const [a, b] = d.wallIds.map((w) => map.get(w));
    return a && b ? { ...d, ...fresh, wallIds: [a, b] } : null;
  }
  if (d.kind === 'length') {
    const ref = mappedRef(d.ref, map);
    return ref && !isOutlineRef(ref) ? { ...d, ...fresh, ref } : null;
  }
  const a = mappedRef(d.refs[0], map);
  const b = mappedRef(d.refs[1], map);
  const arcWall = d.arc ? map.get(d.arc.wallId) : undefined;
  if (!a || !b || (d.arc && !arcWall)) return null;
  return { ...d, ...fresh, refs: [a, b], ...(d.arc && arcWall && { arc: { ...d.arc, wallId: arcWall } }) };
}

/**
 * Kopie kót jednoho vektoru: řada zkopírovaná aspoň po dvou kótách zůstane řadou (nová skupina zarovnání), samotná
 * kóta z řady řadu nemá. Bez řady by vynášecí čáry kopie vedly až ke kótovaným bodům přes celou místnost.
 */
export function ownRows(copies: readonly Dimension[], newId: IdGenerator): Dimension[] {
  const count = new Map<Id, number>();
  for (const { alignGroupId: g } of copies) if (g) count.set(g, (count.get(g) ?? 0) + 1);
  const rows = new Map([...count].map(([g, n]) => [g, n > 1 ? newId() : null]));
  return copies.map((d) => (d.alignGroupId ? { ...d, alignGroupId: rows.get(d.alignGroupId) ?? null } : d));
}

/** Posouvá se s kótou i to, od čeho se její čára měří (první líc)? Pak čáru odnese ono (RD-73). */
function carried(m: Model, d: Dimension, sel: SelectionIds): boolean {
  if (d.kind === 'angular') return false;
  const r = d.kind === 'length' ? d.ref : d.refs[0];
  return ownerMoves(m, isOutlineRef(r) ? r.ownerId : r.wallId, sel);
}

/** Je kótovaný prvek (nebo deska jeho otvoru) ve výběru? */
export function ownerMoves(m: Model, own: Id, sel: SelectionIds): boolean {
  const hosts = m.slabOpenings[own]?.hostIds ?? [];
  return [own, ...hosts].some((id) => Object.values(sel).some((ids) => ids.includes(id)));
}

export const dimensionMover: Mover = {
  key: 'dimensionIds',
  label: 'kóty',
  move: (model, ids, v, _ctx, sel) =>
    putDimensions(
      model,
      ids
        .map((id) => dimensionOf(model, id))
        .filter((d) => !carried(model, d, sel))
        .map((d) => shiftedDim(model, d, flat(v))),
    ),
  copy(model, ids, vs, ctx, maps) {
    const copies = vs.flatMap((_v, i) =>
      ownRows(
        ids.flatMap((id) => {
          const c = mappedDim(dimensionOf(model, id), maps[i] as Map<Id, Id>, ctx.newId());
          if (c) maps[i]?.set(id, c.id);
          return c ? [c] : [];
        }),
        ctx.newId,
      ),
    );
    return { model: putDimensions(model, copies), created: copies.map((d) => d.id) };
  },
  grips: () => [],
};

const planDimOf = (m: Model, id: Id): PlanLevelDimension =>
  m.planLevelDims[id] ?? fail('not-found', `Výšková kóta ${id} neexistuje`);

function shiftedLevel(
  m: Model,
  d: PlanLevelDimension,
  v: Vec3,
  wallIds: readonly Id[] | undefined,
): PlanLevelDimension {
  if (d.locked) fail('lock-violation', 'Výšková kóta je zamčená');
  return carriedLevel(m, d, (p) => add(p, flat(v)), wallIds);
}

const putLevels = (m: Model, ds: readonly PlanLevelDimension[]): Model => ({
  ...m,
  planLevelDims: { ...m.planLevelDims, ...Object.fromEntries(ds.map((d) => [d.id, d])) },
});

export const planLevelDimMover: Mover = {
  key: 'planLevelDimIds',
  label: 'výškové kóty',
  move: (model, ids, v, _ctx, sel) =>
    putLevels(
      model,
      ids.map((id) => shiftedLevel(model, planDimOf(model, id), v, sel.wallIds)),
    ),
  copy(model, ids, vs, ctx, maps, sel) {
    const copies = vs.flatMap((v, i) =>
      ids.map((id) => {
        const d = { ...drawnLevel(model, planDimOf(model, id)), locked: false };
        const moved = shiftedLevel(model, d, v, sel.wallIds);
        const c = { ...moved, id: ctx.newId(), ref: copiedLevelRef(model, moved, d.storeyId, maps[i]) };
        maps[i]?.set(id, c.id);
        return c;
      }),
    );
    return { model: putLevels(model, copies), created: copies.map((d) => d.id) };
  },
  grips: (model, id) => [{ ...planLevelPoint(model, planDimOf(model, id)), z: 0 }],
};

export const sectionMover: Mover = {
  key: 'sectionIds',
  label: 'řezy',
  move: (model, ids, v, _ctx, sel) =>
    ids.reduce((m, id) => {
      const s = sectionOf(m, id);
      // Samotný řez se posouvá po stojícím modelu; s vybranými prvky jde kresba řezu s nimi.
      const alone = Object.entries(sel).every(([key, list]) => key === 'sectionIds' || !list.length);
      if (alone && !s.piece) return movedSection(m, s, flat(v));
      return putSection(m, { ...s, points: s.points.map((q) => add(q, flat(v))) });
    }, model),
  copy: null,
  grips: (model, id) => sectionOf(model, id).points.map((p) => ({ ...p, z: 0 })),
};
