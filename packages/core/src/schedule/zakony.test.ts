// Zákony výkazů (schválné chyby 30. 12. 2026): ať se výkaz filtruje nebo seskupí jakkoli, části dají dohromady celek.
import { beforeAll, describe, expect, it } from 'vitest';
import { sequentialIds } from '../ids/index.ts';
import { FUNCTION_RULES, typeFunction } from '../item/functions.ts';
import { STATUSES, type Model, type Status } from '../model/types.ts';
import { buildSample, findSample } from '../samples/index.ts';
import { isBalconyDoor } from '../window/describe.ts';
import { shadingOf } from '../window/shading/describe.ts';
import { computeSchedule, SCHEDULE_SOURCE_DEFS } from './compute.ts';
import { roundDecimals } from './fields.ts';
import { hasStoreyFilter } from './source-scope.ts';
import { STATUS_LABELS } from './source-walls.ts';
import { DEFAULT_FILTER, SCHEDULE_SOURCES, type ScheduleDef, type ScheduleFilter } from './types.ts';
import type { ScheduleSource } from './types.ts';

const T = 'základ 8 / součet částí = celek';
const SAMPLES = [
  'zaluzie',
  'dum-podkrovi',
  'linka-spotrebice',
  'zaklady-odskoky',
  'podhledy-urovne',
  'schodiste-z3',
];

/** Stav a varianta prvků napřeskáčku, ať má filtr co vybírat. */
function mixed(m: Model): Model {
  let i = 0;
  const each = (recs: object) =>
    Object.fromEntries(
      Object.entries(recs).map(([id, x]: [string, object]) => {
        if (!('status' in x) || !('variant' in x)) return [id, x];
        const status = STATUSES[i++ % 3] as Status;
        return [
          id,
          { ...x, status, ...(i % 4 === 0 && { variant: { kind: 'variant', setId: 's', variantId: 'B' } }) },
        ];
      }),
    );
  const kinds = ['cabinets', 'items', 'worktops', 'stairs', 'rooms', 'footings', 'ceilings'] as const;
  const next = kinds.map((k) => [k, each((m as unknown as Record<string, object>)[k] ?? {})]);
  return { ...m, elements: each(m.elements), ...Object.fromEntries(next) } as Model;
}

/** Souhrnné výkazy (legendy, seznamy): řádek nepatří jednomu prvku, na části se nedělí. */
const WHOLE: ReadonlySet<ScheduleSource> = new Set([
  ...(['wall-types', 'groups', 'sheets', 'plots', 'site-legend', 'site-limits'] as const),
  ...(['electro-legend', 'ceiling-legend', 'ceilings'] as const),
]);

describe.each(SAMPLES)(`${T}: ukázka %s`, (key) => {
  let m: Model;
  beforeAll(() => {
    m = mixed(buildSample(findSample(key)!, sequentialIds()));
  });
  const items = (
    source: ScheduleSource,
    filter: Partial<ScheduleFilter> = {},
    o: Partial<ScheduleDef> = {},
  ) =>
    computeSchedule(m, {
      ...{ id: 'z', name: 'Zákony', source, groupBy: [], itemize: true, sortBy: null, minOpeningArea: 0 },
      fields: SCHEDULE_SOURCE_DEFS[source].fields.map((f) => f.key),
      ...{ filter: { ...DEFAULT_FILTER, variants: 'all', ...filter }, ...o },
    }).rows.filter((r) => r.kind === 'item');
  const sums = (source: ScheduleSource, rows: ReturnType<typeof items>) =>
    SCHEDULE_SOURCE_DEFS[source].fields
      .filter((f) => f.sum)
      .map((f) => [
        f.key,
        roundDecimals(
          rows.reduce((s, r) => s + Number(r.cells[f.key] ?? 0), 0),
          f.decimals,
        ),
      ]);
  const sources = SCHEDULE_SOURCES.filter((s) => !WHOLE.has(s));

  it(`${T}: podle podlaží, stavu i varianty`, () => {
    for (const source of sources) {
      const all = items(source);
      const same = (parts: ReturnType<typeof items>, by: string) => {
        // Nadpis sestavy nábytku se opakuje v každé části, ve které má člena.
        if (source !== 'furniture') expect(parts.length, `${source}: ${by}`).toBe(all.length);
        // Bednění a beton základů závisí na sousedech, a ty filtr podle stavu vynechá.
        if (source === 'footings' && by === 'stav') return;
        expect(sums(source, parts), `${source}: ${by}`).toEqual(sums(source, all));
      };
      if (hasStoreyFilter(source))
        same(
          Object.keys(m.storeys).flatMap((id) => items(source, { storeyIds: [id] })),
          'podlaží',
        );
      const byStatus = STATUSES.map((s) => [s, items(source, { statuses: [s] })] as const);
      same(
        byStatus.flatMap(([, rows]) => rows),
        'stav',
      );
      for (const [s, rows] of byStatus)
        for (const r of rows)
          if (r.cells['status'] !== undefined) expect(r.cells['status'], source).toBe(STATUS_LABELS[s]);
      if (source === 'furniture' || !SCHEDULE_SOURCE_DEFS[source].fields.some((f) => f.key === 'variant'))
        continue;
      const main = all.filter((r) => r.cells['variant'] === 'hlavní model');
      expect(items(source, { variants: 'main' }).length, `${source}: varianty`).toBe(main.length);
    }
  });

  it(`${T}: seskupený výkaz má stejné součty jako rozepsaný`, () => {
    for (const source of sources)
      for (const f of SCHEDULE_SOURCE_DEFS[source].fields)
        expect(
          sums(source, items(source, {}, { groupBy: [f.key], itemize: false })),
          `${source} podle ${f.key}`,
        ).toEqual(sums(source, items(source)));
  });

  it(`${T}: každý prvek modelu má ve výkazu svůj řádek a kus`, () => {
    const elements = Object.values(m.elements);
    const of = (category: string) => elements.filter((e) => e.category === category).length;
    const kinds = (x: { fill?: { typeId: string } | null | undefined }[]) =>
      x.flatMap((o) => (o.fill ? [m.windowTypes[o.fill.typeId]] : []));
    const inWalls = kinds(Object.values(m.openings));
    const inRoof = kinds(Object.values(m.slabOpenings)).length;
    const doors = inWalls.filter((t) => t?.kind === 'door' && !isBalconyDoor(t)).length;
    const pieces = (schedule: string) =>
      Object.values(m.items).filter(
        (x) => FUNCTION_RULES[typeFunction(m.itemTypes[x.typeId])].schedule === schedule,
      ).length;
    const want: Partial<Record<ScheduleSource, number>> = {
      ...{ walls: of('wall'), slabs: of('slab'), rooms: Object.keys(m.rooms).length, doors },
      windows: inWalls.length - doors + inRoof,
      'roof-windows': inRoof,
      shading: Object.values(m.openings).filter((o) => shadingOf(m, o)).length,
      stairs: Object.keys(m.stairs).length,
      furniture: Object.keys(m.cabinets).length + pieces('furniture'),
      ...{ appliances: pieces('appliances'), sanitary: pieces('sanitary') },
    };
    const got = Object.keys(want).map((source) => {
      // Nadpis sestavy nábytku kus nemá, řádky ostatních výkazů jsou po jednom kusu.
      const rows = items(source as ScheduleSource);
      return [source, rows.reduce((t, r) => t + (Number(r.cells['count']) || 0), 0)];
    });
    expect(Object.fromEntries(got)).toEqual(want);
  });
});
