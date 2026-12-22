// Seznam typů oken a dveří v Editoru typů: skupiny, počet kusů a miniatura kreslená stejně jako náhled.
import { windowTypeInstanceIds, type Model, type WindowType } from '@bim-light/core';
import { mm } from '../../field-picture/drawing.ts';
import { miniature } from '../../window-picture/elev.ts';
import type { TypeGroup, TypeRow } from '../shell/types.ts';

const GROUPS: readonly (readonly [string, string, string, (t: WindowType) => boolean])[] = [
  ['window', 'Okna', 'Okna', (t) => t.kind === 'window' && !t.roof],
  ['roof', 'Střešní okna', 'Střešní', (t) => !!t.roof],
  ['door', 'Dveře', 'Dveře', (t) => t.kind === 'door'],
];

const thumbs = new WeakMap<WindowType, string>();
function thumbOf(t: WindowType): string {
  const known = thumbs.get(t);
  if (known) return known;
  const svg = miniature(t, 34, 34);
  thumbs.set(t, svg);
  return svg;
}

/** Typy projektu do seznamu; střešní okno ukazuje rozměr rámu (podle kódu), ostatní otvor. */
export function windowGroups(m: Model): TypeGroup[] {
  const types = Object.values(m.windowTypes).sort((a, b) =>
    a.mark.localeCompare(b.mark, 'cs', { numeric: true }),
  );
  const row = (t: WindowType): TypeRow => {
    const less = t.roof ? 2 * t.joint : 0;
    return {
      id: t.id,
      mark: t.mark,
      name: t.name,
      size: `${mm(t.width - less)} × ${mm(t.height - less)}`,
      count: windowTypeInstanceIds(m, t.id).length,
      thumb: thumbOf(t),
    };
  };
  return GROUPS.map(([id, title, chip, own]) => ({ id, title, chip, rows: types.filter(own).map(row) }));
}
