// Sloupec Pohledy Organizátoru (návrh výkresových listů 3.3; připomínka k V2): uložené pohledy podlaží a řezy,
// pohledy a výkresy místností (spárořez), které uživatel zařadil mezi Pohledy (`inViews`). Odtud jdou na výkres.
// Pohledy výkresu kusu jsou na konci, u každého kusu pohromadě (připomínka uživatele 2026-12-27).
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { pieceViewGroups } from '../piece-drawing/in-views.ts';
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
  /** Výkres kusu, ke kterému pohled patří, a krátký název pohledu pod jménem kusu („čelo“). */
  readonly piece?: { readonly drawingId: Id; readonly name: string; readonly short: string };
}

const byName = (a: OrganizerView, b: OrganizerView) => a.name.localeCompare(b.name, 'cs');

/** Pohledy v pořadí: půdorysy (uložené pohledy), řezy a pohledy, výkresy místností, 3D pohledy, výkresy kusů po kusech. */
export function organizerViews(m: Model): OrganizerView[] {
  const row = (kind: SheetSourceKind) => (x: { id: Id } & SourceInfo) => ({
    kind,
    id: x.id,
    name: x.name,
    scale: x.scale,
    scaleLabel: scaleLabel(x),
  });
  const view3d = (id: Id) => row('view3d')({ id, ...(sourceInfo(m, { kind: 'view3d', id }) as SourceInfo) });
  const section = (id: Id) => row('section')(m.sections[id] as { id: Id } & SourceInfo);
  const pieces = pieceViewGroups(m, true)
    .sort((a, b) => a.name.localeCompare(b.name, 'cs'))
    .flatMap((g) =>
      g.rows.map((r) => ({
        ...(r.kind === 'section' ? section(r.id) : view3d(r.id)),
        piece: { drawingId: g.drawing.id, name: g.name, short: r.short },
      })),
    );
  return [
    ...sortedSavedViews(m).map(row('view')),
    ...Object.values(m.sections)
      .filter((x) => x.inViews && !x.piece)
      .map(row('section'))
      .sort(byName),
    ...Object.values(m.roomElevations)
      .filter((x) => x.inViews)
      .map(row('roomElevation'))
      .sort(byName),
    ...Object.values(m.views3d)
      .filter((x) => x.inViews && !x.piece)
      .map((x) => view3d(x.id))
      .sort(byName),
    ...pieces,
  ];
}
