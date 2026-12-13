// Název a měřítko toho, co kresba výkresu ukazuje (pohled, řez, výkres místnosti, výkaz) – bez kreslení, aby
// ho mohly použít pole razítka a seznam výkresů bez cyklu přes kresbu výkazu (kontrola V3).
import type { Model } from '../model/types.ts';
import type { SheetSource, SheetSourceKind } from './types.ts';

/** Druh pohledu česky (Organizátor, chybějící pohled). */
export const SOURCE_KIND_LABEL: Readonly<Record<SheetSourceKind, string>> = {
  view: 'Pohled',
  section: 'Řez / pohled',
  roomElevation: 'Výkres místnosti',
  schedule: 'Výkaz / legenda',
};

export interface SourceInfo {
  readonly name: string;
  readonly scale: number;
}

/** Název a měřítko pohledu; null = pohled v projektu není (kresba „chybí pohled“). */
export function sourceInfo(m: Model, s: SheetSource): SourceInfo | null {
  if (s.kind === 'view') {
    const v = m.views[s.id];
    return v?.saved ? { name: v.name, scale: v.scale } : null;
  }
  if (s.kind === 'schedule') {
    const def = m.schedules[s.id];
    return def ? { name: def.name, scale: 1 } : null;
  }
  const x = s.kind === 'section' ? m.sections[s.id] : m.roomElevations[s.id];
  return x ? { name: x.name, scale: x.scale } : null;
}

export const sourceExists = (m: Model, s: SheetSource): boolean => !!sourceInfo(m, s);
