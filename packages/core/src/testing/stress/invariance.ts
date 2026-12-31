// Neměnnost: posunutá, otočená nebo zrcadlená stavba má stejné výkazy (součty a počty řádků) a stejné odkazy mezi prvky –
// napojení stěn, hostitele otvorů, vývodů a předmětů, členy skupin.
import { createCoreRegistry } from '../../commands/all.ts';
import { Editor } from '../../commands/editor.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { SCHEDULE_SOURCE_DEFS } from '../../schedule/compute.ts';
import type { ScheduleDef, ScheduleRow, ScheduleSource } from '../../schedule/types.ts';
import { pickIdsOf } from '../../selection/keys.ts';
import { stepIds } from './run.ts';

const REGISTRY = createCoreRegistry();
const SOURCES = Object.keys(SCHEDULE_SOURCE_DEFS) as ScheduleSource[];

/** Záznamy, na kterých stojí stavba (anotace a pohledy mají vlastní pravidla). */
const PARTS = ['elements', 'openings', 'slabOpenings', 'drains', 'rooms', 'relations', 'stairs', 'railings', 'footings', 'ceilings', 'beamBoxes', 'dormers', 'cabinets', 'items', 'worktops', 'electroElements', 'groups', 'roofFrames'] as const; // prettier-ignore

/** Výkaz všeho: všechna pole, po kusech, bez řazení a filtru. */
const whole = (source: ScheduleSource): ScheduleDef => ({
  id: 'kontrola',
  name: 'Kontrola',
  source,
  fields: SCHEDULE_SOURCE_DEFS[source].fields.map((f) => f.key),
  groupBy: [],
  itemize: true,
  sortBy: null,
  filter: { storeyIds: [], statuses: [], variants: 'main', onlyUsed: true },
  minOpeningArea: 0,
});

/** Číslo řádku, roviny a pořadí nejsou množství. */
const NOT_AMOUNT = new Set(['plane', 'position', 'order']);
/** Spárořez podlahy leží v osách půdorysu (směr je u typu), po otočení má proto jiné řezy; plocha je stejná. */
const SOURCES_KEPT = (s: ScheduleSource) => s !== 'tiles';

/** Shoda součtů; výkaz základů zaokrouhluje každý řádek na setiny. */
const near = (a = 0, b = 0, rounded = 0): boolean =>
  Math.abs(a - b) <= 1e-3 + 1e-4 * Math.abs(a) + 0.01 * rounded;

/** Součty číselných polí a počet řádků: zrcadlením se mění pořadí kusů, křídlo L / P i značky, množství ne. */
function totals(rows: readonly ScheduleRow[]): Record<string, number> {
  const out: Record<string, number> = { řádků: rows.length };
  for (const r of rows)
    for (const [k, v] of Object.entries(r))
      if (typeof v === 'number' && !NOT_AMOUNT.has(k)) out[k] = (out[k] ?? 0) + v;
  return out;
}

function rowDiff(source: ScheduleSource, a: readonly ScheduleRow[], b: readonly ScheduleRow[]): string[] {
  const [x, y] = [totals(a), totals(b)];
  return Object.keys({ ...x, ...y }).flatMap((k) =>
    near(x[k], y[k], source === 'footings' ? a.length : 0)
      ? []
      : [`${source}/${k}: ${String(x[k])} → ${String(y[k])}`],
  );
}

/** Rozdíly výkazů všech zdrojů. */
export const scheduleDiff = (before: Model, after: Model): string[] =>
  SOURCES.filter(SOURCES_KEPT).flatMap((s) => {
    const rows = (m: Model) => SCHEDULE_SOURCE_DEFS[s].rows(m, whole(s));
    return rowDiff(s, rows(before), rows(after));
  });

/** Id jiných záznamů modelu uložená kdekoli v záznamu. */
function refs(known: ReadonlySet<string>, v: unknown): string[] {
  if (typeof v === 'string') return known.has(v) ? [v] : [];
  if (typeof v !== 'object' || v === null) return [];
  return Object.values(v).flatMap((x) => refs(known, x));
}
const everyId = (m: Model): Set<string> =>
  new Set(PARTS.flatMap((p) => Object.keys((m[p] ?? {}) as Readonly<Record<Id, unknown>>)));

/** Rozdíly odkazů mezi prvky (id zůstala stejná). */
export function linkDiff(before: Model, after: Model): string[] {
  const [ka, kb] = [everyId(before), everyId(after)];
  return PARTS.flatMap((p) => {
    const [a, b] = [before[p] ?? {}, after[p] ?? {}] as Readonly<Record<Id, unknown>>[];
    return [...new Set([...Object.keys(a ?? {}), ...Object.keys(b ?? {})])].flatMap((id) => {
      const [x, y] = [refs(ka, a?.[id]).sort().join(), refs(kb, b?.[id]).sort().join()];
      return x === y ? [] : [`${p} ${id}: odkazy ${x} → ${y}`];
    });
  });
}

/** Provede příkaz nad celou stavbou; chyba příkazu = nález. */
export function transformAll(m: Model, name: string, params: object): Model | string {
  const e = new Editor(m, { registry: REGISTRY, newId: stepIds(7) });
  const r = e.execute(name, { ...pickIdsOf(m, [...everyId(m)]), ...params });
  return r.ok ? e.model : `${name}: ${r.error.message}`;
}

/** Posun, otočení o 90° a o obecný úhel, zrcadlení. */
export const MOTIONS: readonly (readonly [label: string, command: string, params: object])[] = [
  ['posun', 'selection.move', { vector: { x: 12345, y: -6789 } }],
  ['otočení 90°', 'selection.transform', { rotate: { center: { x: 1000, y: 2000 }, angleDeg: 90 } }],
  ['otočení 23,7°', 'selection.transform', { rotate: { center: { x: 1000, y: 2000 }, angleDeg: 23.7 } }],
  ['zrcadlení', 'selection.transform', { mirror: { a: { x: 3000, y: 0 }, b: { x: 3000, y: 1000 } } }],
];

/** Nálezy neměnnosti jednoho pohybu. */
export function motionProblems(m: Model, command: string, params: object): string[] {
  const after = transformAll(m, command, params);
  return typeof after === 'string' ? [after] : [...linkDiff(m, after), ...scheduleDiff(m, after)];
}
