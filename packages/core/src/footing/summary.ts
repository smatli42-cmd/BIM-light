// Souhrn základů pro 3D pohled „Jen základy“ (návrh 3.11, maketa T1): co k základům patří (pasy a nosná deska nad
// nimi) a kolik je v nich betonu. Beton pasů je ze sloučeného obrysu, stejně jako v okně Založit pod stěnami.
import { pointAt } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { ringArea } from '../outline2d/union.ts';
import type { Slab } from '../slab/types.ts';
import { foundation, type FootingSolved } from './foundation.ts';
import { slabOver } from './levels.ts';
import { footingQuantities, round2 } from './quantities.ts';
import { footingMark } from './resolve.ts';

export interface FoundationRow {
  readonly label: string;
  readonly value: number;
  readonly unit: 'm³' | 'm²';
}

export interface FoundationSummary {
  /** Pasy a desky nad nimi – jen tohle ukáže 3D „Jen základy“. */
  readonly elementIds: readonly Id[];
  readonly strips: number;
  readonly slabs: number;
  readonly rows: readonly FoundationRow[];
}

/** Nosné desky, které na základech leží. */
export function slabsOn(m: Model, list: readonly FootingSolved[]): Slab[] {
  const over = list.flatMap((s) => slabOver(m, s.footing, pointAt(s.axis, 0.5)) ?? []);
  return [...new Map(over.map((s) => [s.id, s])).values()];
}

/** Tloušťka nosné vrstvy desky (mm). */
export function slabCoreThickness(m: Model, s: Slab): number {
  const layers = m.compositions[m.slabTypes[s.typeId]?.compositionId ?? '']?.layers ?? [];
  return layers.filter((l) => l.function === 'core').reduce((t, l) => t + l.thickness, 0);
}

/** Objem nosné vrstvy desky (m³). */
export function slabVolume(m: Model, s: Slab): number {
  const core = slabCoreThickness(m, s);
  const holes = (s.holes ?? []).reduce((t, h) => t + Math.abs(ringArea(h)), 0);
  return ((Math.abs(ringArea(s.outline)) - holes) * core) / 1e9;
}

/** Součty podle klíče v pořadí prvního výskytu. */
function sums(list: readonly (readonly [string, number])[]): [string, number][] {
  const out = new Map<string, number>();
  for (const [k, v] of list) out.set(k, (out.get(k) ?? 0) + v);
  return [...out];
}

export function foundationSummary(m: Model): FoundationSummary {
  const list = foundation(m);
  const slabs = slabsOn(m, list);
  const q = list.map((s) => ({ mark: footingMark(m, s.footing), ...footingQuantities(s) }));
  const formwork = q.reduce((t, x) => t + x.formwork, 0);
  const row = (label: string, value: number, unit: 'm³' | 'm²'): FoundationRow => ({
    label,
    value: round2(value),
    unit,
  });
  return {
    elementIds: [...list.map((s) => s.footing.id), ...slabs.map((s) => s.id)],
    strips: list.length,
    slabs: slabs.length,
    rows: [
      ...sums(q.map((x) => [x.mark, x.concrete])).map(([mark, v]) => row(`Pasy ${mark}`, v, 'm³')),
      ...(formwork ? [row('Ztracené bednění', formwork, 'm²')] : []),
      ...sums(slabs.map((s) => [m.slabTypes[s.typeId]?.mark ?? '', slabVolume(m, s)])).map(([mark, v]) =>
        row(`Deska ${mark}`.trim(), v, 'm³'),
      ),
    ],
  };
}
