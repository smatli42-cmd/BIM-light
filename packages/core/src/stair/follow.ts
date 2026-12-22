// Navázaný přepočet otvorů schodišť po každém příkazu (základ 16, jako vikýř): změní-li se schodiště, typy,
// pravidla, podlaží nebo desky, otvory ve stropě se přepočítají. Otvor, který příkaz změnil sám (ruční úprava
// obrysu), se zamkne – generátor ho dál nepřepíše a jen kontrola hlásí podchodnou výšku. Smazané schodiště
// smaže své odemčené otvory, zamčené zůstanou jako běžné otvory.
import type { IdGenerator } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { putSlabOpenings, removeSlabOpenings } from '../model/update.ts';
import type { SlabOpening } from '../slab-opening/types.ts';
import { stairGeometry } from './geometry.ts';
import { stairHoleOutlines, stairHoles } from './opening.ts';
import type { Stair } from './types.ts';
import { followStairAnnotations } from './follow-annotations.ts';

const SHARED = [
  'stairs',
  'stairTypes',
  'stairRules',
  'storeys',
  'elements',
  'compositions',
  'slabTypes',
] as const;

const unlink = (o: SlabOpening): SlabOpening => {
  const { generator: _g, ...rest } = o;
  return rest;
};

const same = (a: readonly { x: number; y: number }[], b: readonly { x: number; y: number }[]) =>
  a.length === b.length &&
  a.every((p, i) => Math.abs(p.x - (b[i]?.x ?? NaN)) < 0.05 && Math.abs(p.y - (b[i]?.y ?? NaN)) < 0.05);

/** Přepočítá otvory jednoho schodiště (zamčené nechá, ostatní podle klíče zachová id). */
export function generateStairHoles(m: Model, s: Stair, newId: IdGenerator): Model {
  const old = stairHoles(m, s.id);
  const locked = new Set(old.filter((o) => o.generator?.locked).map((o) => o.generator?.key));
  const g = stairGeometry(m, s);
  const want = typeof g === 'string' ? [] : stairHoleOutlines(m, g).filter((h) => !locked.has(h.key));
  const byKey = new Map(old.filter((o) => !o.generator?.locked).map((o) => [o.generator?.key, o]));
  const put: SlabOpening[] = [];
  for (const h of want) {
    const prev = byKey.get(h.key);
    byKey.delete(h.key);
    if (prev && same(prev.outline, h.outline) && prev.hostIds.join() === h.hostIds.join()) continue;
    put.push({
      id: prev?.id ?? newId(),
      ifcClass: 'IfcOpeningElement',
      category: 'opening',
      discipline: s.discipline,
      status: s.status,
      variant: s.variant,
      storeyId: h.storeyId,
      hostIds: h.hostIds,
      outline: h.outline,
      generator: { generatorId: s.id, locked: false, key: h.key },
    });
  }
  const gone = [...byKey.values()].map((o) => o.id);
  return putSlabOpenings(gone.length ? removeSlabOpenings(m, gone) : m, put);
}

/** Otvor vytvořený schodištěm (klíč `stair-hole:…`). */
export const isStairHole = (o: SlabOpening): boolean => !!o.generator?.key?.startsWith('stair-hole:');

/** Otvory schodišť, která už nejsou: odemčené zmizí, zamčené zůstanou bez vazby. */
export function dropOrphanStairHoles(m: Model): Model {
  const mine = Object.values(m.slabOpenings).filter(
    (o) => isStairHole(o) && m.stairs[o.generator?.generatorId ?? ''] === undefined,
  );
  if (!mine.length) return m;
  const kept = mine.filter((o) => o.generator?.locked).map(unlink);
  return putSlabOpenings(
    removeSlabOpenings(
      m,
      mine.filter((o) => !o.generator?.locked).map((o) => o.id),
    ),
    kept,
  );
}

/** Otvory, které příkaz změnil sám (schodiště se nezměnilo) → zámek. */
function lockEdited(before: Model, after: Model): Model {
  const edited = Object.values(after.slabOpenings).filter((o) => {
    const prev = before.slabOpenings[o.id];
    const gen = o.generator;
    return (
      gen &&
      !gen.locked &&
      prev &&
      prev !== o &&
      after.stairs[gen.generatorId] &&
      before.stairs[gen.generatorId] === after.stairs[gen.generatorId]
    );
  });
  return edited.length
    ? putSlabOpenings(
        after,
        edited.map((o) => ({
          ...o,
          generator: { ...(o.generator as NonNullable<SlabOpening['generator']>), locked: true },
        })),
      )
    : after;
}

/** Konzolové schodiště smazané stěny ztratí vazbu (fronta 24-1); kontrola pak hlásí chybějící stěnu. */
function dropMissingWalls(m: Model): Model {
  const lost = Object.values(m.stairs ?? {}).filter(
    (s) => s.wallId && m.elements[s.wallId]?.category !== 'wall',
  );
  if (!lost.length) return m;
  return {
    ...m,
    stairs: { ...m.stairs, ...Object.fromEntries(lost.map((s) => [s.id, { ...s, wallId: null }])) },
  };
}

/** `notes` = upozornění příkazu: kóty a úpravy značky, které zanikly s hranou, podestou nebo stupněm. */
export function followStairs(before: Model, after: Model, newId: IdGenerator, notes?: string[]): Model {
  const hadStairs = Object.keys(before.stairs ?? {}).length > 0;
  if (!Object.keys(after.stairs ?? {}).length && !hadStairs) return after;
  if (!SHARED.some((k) => before[k] !== after[k]) && before.slabOpenings === after.slabOpenings) return after;
  let m = dropOrphanStairHoles(lockEdited(before, dropMissingWalls(after)));
  const stairs = Object.values(m.stairs ?? {});
  for (const s of stairs) m = generateStairHoles(m, s, newId);
  return followStairAnnotations(before, m, notes);
}

/**
 * Přepočet otvorů všech schodišť bez zamykání (revize 08-1): po přenosu změny mezi instancemi skupin vznikla
 * nová schodiště a nic neupravil uživatel ručně.
 */
export function refreshStairHoles(m: Model, newId: IdGenerator): Model {
  let out = dropOrphanStairHoles(m);
  for (const s of Object.values(out.stairs ?? {})) out = generateStairHoles(out, s, newId);
  return out;
}
