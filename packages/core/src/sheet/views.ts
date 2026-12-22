// Sloupec Pohledy Organizátoru (návrh výkresových listů 3.3; připomínka k V2): uložené pohledy podlaží a řezy,
// pohledy a výkresy místností (spárořez), které uživatel zařadil mezi Pohledy (`inViews`). Odtud jdou na výkres.
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { sortedSavedViews } from '../view/working.ts';
import { scaleLabel, sourceInfo, type SourceInfo } from './source-info.ts';
import type { SheetSourceKind } from './types.ts';

export interface OrganizerView {
  readonly kind: SheetSourceKind;
  readonly id: Id;
  readonly name: string;
  readonly scale: number;
  /** Měřítko slovy (1:50, perspektiva). */
  readonly scaleLabel: string;
}

const byName = (a: OrganizerView, b: OrganizerView) => a.name.localeCompare(b.name, 'cs');

/** Pohledy v pořadí: půdorysy (uložené pohledy), řezy a pohledy, výkresy místností, 3D pohledy. */
export function organizerViews(m: Model): OrganizerView[] {
  const row = (kind: SheetSourceKind) => (x: { id: Id } & SourceInfo) => ({
    kind,
    id: x.id,
    name: x.name,
    scale: x.scale,
    scaleLabel: scaleLabel(x),
  });
  return [
    ...sortedSavedViews(m).map(row('view')),
    ...Object.values(m.sections)
      .filter((x) => x.inViews)
      .map(row('section'))
      .sort(byName),
    ...Object.values(m.roomElevations)
      .filter((x) => x.inViews)
      .map(row('roomElevation'))
      .sort(byName),
    ...Object.values(m.views3d)
      .filter((x) => x.inViews)
      .map((x) => row('view3d')({ id: x.id, ...(sourceInfo(m, { kind: 'view3d', id: x.id }) as SourceInfo) }))
      .sort(byName),
  ];
}
