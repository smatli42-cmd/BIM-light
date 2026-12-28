// Výpis a legenda podhledů na výkrese (podhledy P6): úrovně s výškou a plochou, čela a kaslíky v metrech, LED pásek a
// součet plochy. Úplný výpis pro rozpočet je P8.
import { fixtureLabel } from '../ceiling-fixture/label.ts';
import { fixturePlace, fixtures } from '../ceiling-fixture/place.ts';
import { profiledRuns } from '../ceiling/edge-bodies.ts';
import { chainLength } from '../ceiling/edge-chain.ts';
import type { AnyEdgeKind, CeilingEdgeType } from '../ceiling/edge-types.ts';
import { solvedCeilings, type CeilingSolved } from '../ceiling/solve.ts';
import { ceilingSummary } from '../ceiling/summary.ts';
import { ceilingLegend, ceilingLegendView } from '../ceiling-sheet/legend.ts';
import type { Model } from '../model/types.ts';
import { num, roundDecimals, text, type ScheduleSourceDef } from './fields.ts';
import { TOTAL_CELL, type ScheduleDef, type ScheduleRow } from './types.ts';

const MARKS: Readonly<Partial<Record<AnyEdgeKind, string>>> = {
  ...{ straight: 'Č', led: 'KL', floating: 'PH', ledCorner: 'LH', sloped: 'ŠČ', round: 'OČ', step: 'SČ' },
  ...{ custom: 'VP', gap: 'SP', curtain: 'KZ', curtainLed: 'KZL', ledWall: 'KS', moulding: 'L' },
};

const fixed = (v: number) =>
  roundDecimals(v, 2)
    .toFixed(2)
    .replace('.', ',')
    .replace(/\B(?=(\d{3})+,)/g, '\u00a0');
const lower = (s: string) => s.charAt(0).toLocaleLowerCase('cs') + s.slice(1);
const meters = (mm: number) => `${fixed(mm / 1000)} m`;
const squares = (mm2: number) => `${fixed(mm2 / 1e6)} m²`;

function chosen(m: Model, def: ScheduleDef): CeilingSolved[] {
  const storey = m.views[def.filter.viewId ?? '']?.storeyId;
  const storeys = storey ? [storey] : def.filter.storeyIds;
  return solvedCeilings(m).filter(
    (s) =>
      (def.filter.variants === 'all' || s.ceiling.variant.kind === 'main') &&
      (!storeys.length || storeys.includes(s.ceiling.storeyId)) &&
      (!def.filter.statuses.length || def.filter.statuses.includes(s.ceiling.status)),
  );
}

type Row = Omit<ScheduleRow, 'order'>;

interface Level {
  readonly row: Row;
  readonly area: number;
}

/** Úrovně; stejná skladba, název a výška ve víc místnostech je jeden řádek. */
function levelRows(m: Model, list: readonly CeilingSolved[]): Row[] {
  const out = new Map<string, Level>();
  for (const l of list.flatMap((s) => ceilingSummary(m, s).levels)) {
    if (l.area < 1) continue;
    const key = [l.type.id, l.name, l.level].join('|');
    const area = (out.get(key)?.area ?? 0) + l.area;
    out.set(key, {
      area,
      row: { mark: l.type.mark, text: `${l.type.name}, ${lower(l.name)}`, size: l.level },
    });
  }
  return [...out.values()].map(({ row, area }) => ({ ...row, amount: squares(area) }));
}

interface Edge {
  readonly type: CeilingEdgeType;
  readonly heights: readonly number[];
  readonly length: number;
  readonly area: number;
}

/** Čela, kaslíky a ukončení u stěn po tvarech; zatmelený kraj se nevypisuje. */
function edgeRows(m: Model, list: readonly CeilingSolved[]): Row[] {
  const out = new Map<string, Edge>();
  for (const e of list.flatMap((s) => {
    const { edges, wallEdges } = ceilingSummary(m, s);
    return [...edges, ...wallEdges];
  })) {
    if (!MARKS[e.type.kind]) continue;
    const was = out.get(e.type.id);
    const h = Math.round(e.height);
    out.set(e.type.id, {
      type: e.type,
      heights: [...new Set([...(was?.heights ?? []), ...(h ? [h] : [])])].sort((a, b) => a - b),
      length: (was?.length ?? 0) + e.length,
      area: (was?.area ?? 0) + e.area,
    });
  }
  return [...out.values()].map(({ type, heights, length, area }) => ({
    ...{ mark: MARKS[type.kind] ?? '', amount: meters(length) },
    text: heights.length ? `${type.name}, výška ${heights.join(' / ')}` : type.name,
    size: squares(area),
  }));
}

function ledRows(m: Model, list: readonly CeilingSolved[]): Row[] {
  const out = new Map<string, number>();
  for (const { run } of list.flatMap((s) => profiledRuns(m, s))) {
    const light = run.type.light;
    if (!light) continue;
    const color = light.color === 'tunable' ? 'měnitelná barva' : `${light.color} K`;
    const size = `${color}, ${String(light.power).replace('.', ',')} W/m`;
    out.set(size, (out.get(size) ?? 0) + chainLength(run.chain));
  }
  return [...out].map(([size, length]) => ({
    mark: 'LED',
    text: `LED pásek ${size}`,
    size: '',
    amount: meters(length),
  }));
}

/** Zařízení pod vypisovanými podhledy po typech a rozměrech. */
function fixtureRows(m: Model, list: readonly CeilingSolved[]): Row[] {
  const ids = new Set(list.map((s) => s.ceiling.id));
  const out = new Map<string, number>();
  for (const x of fixtures(m)) {
    if (x.el.variant.kind !== 'main' || !ids.has(fixturePlace(m, x).ceilingId ?? '')) continue;
    const name = fixtureLabel(x);
    out.set(name, (out.get(name) ?? 0) + 1);
  }
  return [...out].map(([name, n]) => ({ mark: '', text: name, size: '', amount: `${n} ks` }));
}

function rows(m: Model, def: ScheduleDef): ScheduleRow[] {
  const list = chosen(m, def);
  if (!list.length) return [];
  const area = list.reduce((a, s) => a + ceilingSummary(m, s).area, 0);
  const total = { mark: '', text: 'Podhled celkem', size: '', amount: squares(area), [TOTAL_CELL]: true };
  return [
    ...levelRows(m, list),
    ...edgeRows(m, list),
    ...ledRows(m, list),
    ...fixtureRows(m, list),
    total,
  ].map((r, order) => ({
    ...(r as ScheduleRow),
    order,
  }));
}

const ORDER = num('order', 'Pořadí', '', 0, false);

export const CEILINGS_SOURCE: ScheduleSourceDef = {
  label: 'Podhledy',
  fields: [
    text('mark', 'Ozn.'),
    text('text', 'Popis'),
    { ...text('size', 'Výška / plocha'), right: true },
    { ...text('amount', 'Množství'), right: true },
    ORDER,
  ],
  defaultFields: ['mark', 'text', 'size', 'amount'],
  defaultSortBy: 'order',
  rows,
  notes: () => ['Výšky podhledů jsou výšky spodního líce nad podlahou ±0,000.'],
};

export const CEILING_LEGEND_SOURCE: ScheduleSourceDef = {
  label: 'Legenda podhledů',
  fields: [text('label', 'Význam'), ORDER],
  defaultFields: ['label'],
  defaultSortBy: 'order',
  rows: (m, def) => {
    const v = ceilingLegendView(m, def);
    return v ? ceilingLegend(m, v).map((r, order) => ({ label: r.label, order })) : [];
  },
};
