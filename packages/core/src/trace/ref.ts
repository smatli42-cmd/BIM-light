// Odkaz trasování (koncepce rozhraní, část 2 G, řádek 3; Archicad Trace & Reference, Revit Underlay):
// které podlaží se pod aktivním ukazuje šedě. Níž / Výš (auto) jde s aktivním podlažím, konkrétní podlaží
// zůstává. Volba je stav obrazovky, ne model (STAV-rozhrani, Rozhodl Code); jádro jen podlaží dohledá.
import type { Id } from '../ids/index.ts';
import { storeysOf } from '../model/storeys.ts';
import type { Model } from '../model/types.ts';

/** Odkaz: podlaží pod / nad aktivním (auto), nebo konkrétní podlaží. */
export type TraceRef = 'below' | 'above' | Id;

export const isTraceRef = (v: unknown): v is TraceRef => typeof v === 'string' && v.length > 0;

/**
 * Podlaží odkazu pro aktivní podlaží, nebo null (nic níž / výš, odkaz = aktivní podlaží). Konkrétní podlaží,
 * které v projektu není (zapamatovaná volba z jiného projektu), se bere jako Níž (auto).
 */
export function traceStoreyOf(model: Model, activeId: Id, ref: TraceRef): Id | null {
  if (ref !== 'below' && ref !== 'above') {
    if (model.storeys[ref]) return ref === activeId ? null : ref;
    return traceStoreyOf(model, activeId, 'below');
  }
  const stack = storeysOf(model, model.storeys[activeId]?.buildingId ?? '');
  const i = stack.findIndex((st) => st.id === activeId);
  if (i < 0) return null;
  return stack[ref === 'below' ? i - 1 : i + 1]?.id ?? null;
}
