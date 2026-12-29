// Navázaný přepočet otvorů schodišť po každém příkazu (základ 16, jako vikýř): změní-li se schodiště, typy,
// pravidla, podlaží nebo desky, otvory ve stropě se přepočítají. Otvor, který příkaz změnil sám (ruční úprava
// obrysu), se zamkne – generátor ho dál nepřepíše a jen kontrola hlásí podchodnou výšku. Smazané schodiště
// smaže své odemčené otvory, zamčené zůstanou jako běžné otvory.
import type { Vec2 } from '../geometry/index.ts';
import { followOutlineDims } from '../dimension/outline-follow.ts';
import type { IdGenerator } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { putSlabOpenings, removeSlabOpenings } from '../model/update.ts';
import type { SlabOpening } from '../slab-opening/types.ts';
import { stairGeometry } from './geometry.ts';
import { matchHoles } from './hole-match.ts';
import { stairHoleOutlines, stairHoles, type StairHole } from './opening.ts';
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

/** Samostatný otvor se stejným obrysem v téže desce. */
const isTwin = (o: SlabOpening, h: StairHole): boolean =>
  same(o.outline, h.outline) && h.hostIds.some((id) => o.hostIds.includes(id));

/** Přepočítá otvory jednoho schodiště (zamčené nechá, ostatní zachová id). */
export function generateStairHoles(m: Model, s: Stair, newId: IdGenerator): Model {
  const old = stairHoles(m, s.id);
  const g = stairGeometry(m, s);
  const want = typeof g === 'string' ? [] : matchHoles(old, stairHoleOutlines(m, g, s.status));
  const used = new Set(want.map((w) => w.prev));
  const loose = Object.values(m.slabOpenings).filter((o) => !o.generator);
  const put: SlabOpening[] = [];
  for (const { prev, hole: h } of want) {
    if (prev?.generator?.locked) continue;
    // Otvor má stav schodiště i po jeho změně (stávající místnost pak s otvorem počítá).
    const kept = prev && prev.status === s.status && prev.hostIds.join() === h.hostIds.join();
    if (kept && same(prev.outline, h.outline)) continue;
    // Týž otvor už v desce je (strop vložený bez schodiště, nebo dřív než ono): schodiště si ho převezme.
    const twin = prev ? undefined : loose.find((o) => isTwin(o, h));
    put.push({
      id: (prev ?? twin)?.id ?? newId(),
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
  const gone = old.filter((o) => !o.generator?.locked && !used.has(o)).map((o) => o.id);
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

/** Posun obrysu o vektor, nebo null (obrys se změnil jinak). */
function shiftOf(a: readonly Vec2[], b: readonly Vec2[]): Vec2 | null {
  const [p, q] = [a[0], b[0]];
  if (!p || !q) return null;
  const d = { x: q.x - p.x, y: q.y - p.y };
  const moved = a.map((v) => ({ x: v.x + d.x, y: v.y + d.y }));
  return same(moved, b) ? d : null;
}

/** Změnil otvor jen jeho hostitel (deska zanikla nebo se posunula i s otvorem)? To není ruční úprava obrysu. */
function movedByHost(before: Model, after: Model, was: SlabOpening, now: SlabOpening): boolean {
  if (same(was.outline, now.outline)) return was.hostIds.join() !== now.hostIds.join();
  const d = shiftOf(was.outline, now.outline);
  if (!d) return false;
  return was.hostIds.some((id) => {
    const [a, b] = [before.elements[id], after.elements[id]];
    if (a?.category !== 'slab' || b?.category !== 'slab') return false;
    const h = shiftOf(a.outline, b.outline);
    return !!h && Math.abs(h.x - d.x) < 0.05 && Math.abs(h.y - d.y) < 0.05;
  });
}

/** Otvory, které příkaz změnil sám (schodiště ani deska se nezměnily) → zámek. */
function lockEdited(before: Model, after: Model): Model {
  const edited = Object.values(after.slabOpenings).filter((o) => {
    const prev = before.slabOpenings[o.id];
    const gen = o.generator;
    return (
      gen &&
      !gen.locked &&
      prev &&
      prev !== o &&
      !movedByHost(before, after, prev, o) &&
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
  // Kóty na otvory, které přepočet smazal nebo jim ubral hranu (užší otvor), zaniknou (RD-77).
  return followStairAnnotations(before, followOutlineDims(after, m, notes), notes);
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
