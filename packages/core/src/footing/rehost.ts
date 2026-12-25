// Pas při rozdělení a sloučení stěn (návrh 3.4): jeden pas na jednu stěnu. Rozdělená stěna = dva pasy se
// stejnými hodnotami, sloučená = jeden (pas druhé stěny zanikne, nebo přejde na sloučenou, když ta žádný nemá).
// Odskoky a prostupy zůstanou na svém místě v půdorysu.
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { omitIds } from '../model/update.ts';
import { freeMark, hasAlong, outletsOf, rebase, setBottom, soleAt, withAlong, withMarks } from './along.ts';
import { solvedFooting, stripExtentOf, type FootingSolved } from './foundation.ts';
import { footingUnder, foundationRelations } from './resolve.ts';
import type { Footing, FootingManual, FootingOpening, FootingStep } from './types.ts';

/** Ruční přesah zůstane jen na konci, který část po rozdělení opravdu má. */
function withEnds(f: Footing, keep: 0 | 1): Footing {
  const ends = f.manual?.ends;
  if (!ends) return f;
  const { ends: _e, ...rest } = f.manual;
  const own = ends[keep];
  const manual: FootingManual = {
    ...rest,
    ...(own !== null && { ends: keep === 0 ? ([own, null] as const) : ([null, own] as const) }),
  };
  if (Object.keys(manual).length) return { ...f, manual };
  const { manual: _m, ...plain } = f;
  return plain;
}

const putAll = (m: Model, list: readonly Footing[]): Model => ({
  ...m,
  footings: { ...m.footings, ...Object.fromEntries(list.map((f) => [f.id, f])) },
});

/** Odskoky a prostupy původního pasu rozdělené mezi obě části; druhá začíná na spáře v místě rozdělení. */
/** Obdélníkový prostup přes místo rozdělení: každá část drží svůj díl, aby se beton odečetl celý. */
function cutOpenings(m: Model, f: Footing, cut: number, newId: () => Id): FootingOpening[] {
  const openings: FootingOpening[] = [];
  const mark = freeMark(Object.values(m.footings));
  for (const o of f.openings ?? []) {
    const [a, b] = [o.at - o.width / 2, o.at + o.width / 2];
    if (o.shape !== 'rect' || a > cut - 1 || b < cut + 1) openings.push(o);
    else {
      const rest = { ...o, id: newId(), mark, at: (cut + b) / 2, width: b - cut };
      openings.push({ ...o, at: (a + cut) / 2, width: cut - a }, rest);
    }
  }
  return openings;
}

function splitAlong(
  before: Model,
  m: Model,
  old: FootingSolved,
  ids: readonly [Id, Id],
  newId: () => Id,
): Model {
  const [first, second] = ids.map((id) => solvedFooting(m, id));
  if (!first || !second) return m;
  const cut = rebase(m, second, before, old)(-(stripExtentOf(m, second)?.start ?? 0));
  const openings = cutOpenings(before, old.footing, cut, newId);
  const part = (s: FootingSolved, mine: (at: number) => boolean): Footing => {
    const to = rebase(before, old, m, s);
    const own = <T extends { readonly at: number }>(list: readonly T[] = []) =>
      list.filter((x) => mine(x.at)).map((x) => ({ ...x, at: to(x.at) }));
    const f = withMarks(s.footing, own(old.footing.foldedSections), own(outletsOf(old.footing)));
    return withAlong(f, own(old.footing.steps), own(openings));
  };
  const b = part(second, (at) => at > cut);
  return putAll(m, [part(first, (at) => at <= cut), setBottom(b, soleAt(old, cut) - old.floor)]);
}

export function splitFooting(before: Model, m: Model, wallId: Id, newWallId: Id, newId: () => Id): Model {
  const f = footingUnder(m, wallId);
  if (!f) return m;
  const { mark: _m, ...second } = withEnds(f, 1);
  const copy: Footing = { ...second, id: newId() };
  const rel = newId();
  const out: Model = {
    ...m,
    footings: { ...m.footings, [f.id]: withEnds(f, 0), [copy.id]: copy },
    relations: {
      ...m.relations,
      [rel]: { id: rel, kind: 'foundation', footingId: copy.id, hostId: newWallId },
    },
  };
  const old = hasAlong(f) ? solvedFooting(before, f.id) : null;
  return old ? splitAlong(before, out, old, [f.id, copy.id], newId) : out;
}

interface Level {
  readonly id: Id;
  readonly at: number;
  readonly bottom: number;
}

/** Úseky starého pasu na sloučeném: kde začínají, jakou mají spáru a který odskok je založil. */
function levelsOn(before: Model, old: FootingSolved, m: Model, now: FootingSolved): Level[] {
  const to = rebase(before, old, m, now);
  const steps = [...(old.footing.steps ?? [])].sort((a, b) => a.at - b.at);
  const length = stripExtentOf(before, old)?.length ?? 0;
  return old.segments.map((x, i) => {
    const [a, b] = [to(x.from), to(old.segments[i + 1]?.from ?? length)];
    // Opačně kreslený pas: úsek začíná na svém konci a založil ho následující odskok.
    const id = steps[a <= b ? i - 1 : i]?.id ?? old.footing.id;
    return { id, at: Math.min(a, b), bottom: x.bottom };
  });
}

/** Sloučený pas nese odskoky a prostupy obou; bez odskoků platí jeho vlastní spára. */
function mergeAlong(before: Model, m: Model, keptId: Id, goneId: Id): Model {
  const [kept, gone] = [solvedFooting(before, keptId), solvedFooting(before, goneId)];
  const now = solvedFooting(m, keptId);
  const own = [kept, goneId === keptId ? null : gone].flatMap((s) => (s ? [s] : []));
  if (!now || !own.some((s) => hasAlong(s.footing))) return m;
  const marks = own.map((s) => {
    const to = rebase(before, s, m, now);
    const at = <T extends { readonly at: number }>(list: readonly T[] = []) =>
      list.map((x) => ({ ...x, at: to(x.at) }));
    return { sections: at(s.footing.foldedSections), outlets: at(outletsOf(s.footing)) };
  });
  const base = withMarks(
    now.footing,
    marks.flatMap((x) => x.sections),
    marks.flatMap((x) => x.outlets),
  );
  const openings = own.flatMap((s): FootingOpening[] => {
    const to = rebase(before, s, m, now);
    return (s.footing.openings ?? []).map((o) => ({ ...o, at: to(o.at) }));
  });
  if (!own.some((s) => s.footing.steps)) return putAll(m, [withAlong(base, [], openings)]);
  const levels = own.flatMap((s) => levelsOn(before, s, m, now)).sort((a, b) => a.at - b.at);
  const notes = new Map(
    own.flatMap((s) => (s.footing.steps ?? []).map((x) => [x.id, x.noteOffset] as const)),
  );
  const steps = levels.slice(1).flatMap((x, i): FootingStep[] => {
    const drop = Math.round((levels[i] as Level).bottom - x.bottom);
    const noteOffset = notes.get(x.id);
    return drop ? [{ id: x.id, at: x.at, drop, ...(noteOffset && { noteOffset }) }] : [];
  });
  const f = withAlong(base, steps, openings);
  return putAll(m, [setBottom(f, (levels[0] as Level).bottom - now.floor)]);
}

export function mergedFooting(before: Model, m: Model, goneId: Id, mergedId: Id): Model {
  const rel = foundationRelations(m).find((r) => r.hostId === goneId);
  if (!rel) return withKept(before, m, mergedId);
  const kept = footingUnder(m, mergedId);
  if (!kept) {
    const out = { ...m, relations: { ...m.relations, [rel.id]: { ...rel, hostId: mergedId } } };
    return mergeAlong(before, out, rel.footingId, rel.footingId);
  }
  const out = {
    ...m,
    footings: omitIds(m.footings, [rel.footingId]),
    relations: omitIds(m.relations, [rel.id]),
  };
  return mergeAlong(before, out, kept.id, rel.footingId);
}

/** Druhá stěna pas neměla: pas sloučené jen drží odskoky a prostupy na svém místě. */
function withKept(before: Model, m: Model, mergedId: Id): Model {
  const kept = footingUnder(m, mergedId);
  return kept ? mergeAlong(before, m, kept.id, kept.id) : m;
}
