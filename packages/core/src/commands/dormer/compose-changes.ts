// Složit zpět na vikýř: výměry ve výkazech, které se složením změní (nález na skutečném projektu 2. 1. 2027 – deska nad
// zdivem spadla na nulu a seznam to neřekl). Porovnává všechny zdroje výkazů před a po, po typech. Jen čte.
import { usableModel } from '../../draw-guard/drawable.ts';
import type { Model } from '../../model/types.ts';
import { SCHEDULE_SOURCE_DEFS } from '../../schedule/compute.ts';
import {
  DEFAULT_FILTER,
  SCHEDULE_SOURCES,
  type ScheduleDef,
  type ScheduleRow,
  type ScheduleSource,
} from '../../schedule/types.ts';

export interface ComposeChange {
  /** Výkaz a řádek: „Desky – C6 Vata nad zdivem“. */
  readonly title: string;
  readonly name: string;
  readonly now: number;
  readonly after: number;
  readonly diff: number;
  readonly unit: string;
}

/** Menší rozdíl je zaokrouhlení (m, m², m³, ks). */
const LEAST = 0.01;
/** Typy stěn jsou součet výkazu stěn, ten už v seznamu je. */
const DERIVED: ReadonlySet<ScheduleSource> = new Set(['wall-types']);
/** Podle čeho se řádky sečtou: první sada, kterou řádek má. */
const KEYS = [['room', 'place'], ['number'], ['mark'], ['type'], ['material']] as const;
const NAMES = [
  'mark',
  'number',
  'type',
  'name',
  'material',
  'layerFunction',
  'kind',
  'room',
  'place',
] as const;

const textOf = (r: ScheduleRow, k: string) => (typeof r[k] === 'string' ? (r[k] as string) : '');

/** Název řádku bez pořadí vikýře ve střechách, to se složením mění. */
function titleOf(source: ScheduleSource, r: ScheduleRow): string {
  const has = KEYS.some((set) => set.every((k) => textOf(r, k)));
  const names = has ? [...new Set(NAMES.map((k) => textOf(r, k)).filter(Boolean))] : [];
  const name = names.join(' ').replace(/, vikýř \S+/, ', vikýře');
  return [SCHEDULE_SOURCE_DEFS[source].label, name].filter(Boolean).join(' – ');
}

const defOf = (source: ScheduleSource): ScheduleDef => ({
  ...{ id: '', name: '', source, fields: [], groupBy: [], itemize: true, sortBy: null },
  ...{ filter: DEFAULT_FILTER, minOpeningArea: 0 },
});

/** Vrstvy stěn jen podle materiálu a objemu, plochy už má výkaz stěn. */
const LAYERS: ScheduleSource = 'wall-layers';

/** Součty výkazu: název řádku → pole → hodnota. */
function totals(m: Model, source: ScheduleSource): Map<string, Map<string, number>> {
  const out = new Map<string, Map<string, number>>();
  const s = SCHEDULE_SOURCE_DEFS[source];
  const sums = s.fields.filter((f) => f.sum && (source !== LAYERS || f.key === 'volume')).map((f) => f.key);
  for (const r of s.rows(m, defOf(source))) {
    const title = titleOf(source, source === LAYERS ? { material: r['material'] ?? '' } : r);
    const row = out.get(title) ?? new Map<string, number>();
    for (const k of sums) if (typeof r[k] === 'number') row.set(k, (row.get(k) ?? 0) + (r[k] as number));
    out.set(title, row);
  }
  return out;
}

const r3 = (v: number) => Math.round(v * 1000) / 1000;

/** Co se ve výkazech složením změní. */
export function scheduleChanges(before: Model, after: Model): ComposeChange[] {
  const [a, b] = [usableModel(before), usableModel(after)];
  return SCHEDULE_SOURCES.filter((s) => !DERIVED.has(s)).flatMap((source) => {
    const [was, now] = [totals(a, source), totals(b, source)];
    return [...new Set([...was.keys(), ...now.keys()])].flatMap((title) =>
      SCHEDULE_SOURCE_DEFS[source].fields.flatMap((f) => {
        const [x, y] = [was.get(title)?.get(f.key) ?? 0, now.get(title)?.get(f.key) ?? 0];
        const diff = Math.abs(x - y);
        return diff < LEAST
          ? []
          : [{ title, name: f.label.toLowerCase(), now: r3(x), after: r3(y), diff: r3(diff), unit: f.unit }];
      }),
    );
  });
}
