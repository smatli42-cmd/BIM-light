// Kresby výkresu jako řádky seznamu (navrh-obsah OB6): ikona druhu a název pohledu jako v Obsahu, vpravo měřítko.
// Klik, nabídka ⋯ a klávesy volají tytéž příkazy jako plátno výkresu a AI.
import { scaleLabel, sourceInfo, type Id, type Model, type Sheet, type SheetDrawing } from '@bim-light/core';
import { openSheet, windowSheet } from '../../session/section-windows.ts';
import type { Session } from '../../session/session.ts';
import { viewPicked } from '../../session/side-panel.ts';
import { openRow } from '../content-list/item-actions.ts';
import type { MenuEntry } from '../content-list/menu.tsx';
import { sheetEntries } from '../content-list/row-menu.ts';
import { viewIcon } from '../content-list/view-items.ts';
import type { IconName } from '../icons/paths.ts';
import { activeSheet } from './sheet-surface.ts';
import { pickDrawing } from './sheet-ui.ts';
import type { TreeCtx } from './tree-ctx.ts';
import { moveDrawing, showFilled } from './tree-drag.ts';

export interface PlacedItem {
  readonly id: Id;
  readonly source: SheetDrawing['source'];
  readonly name: string;
  /** Měřítko; u výkazu rozloženého na víc listů, kterou část list nese. */
  readonly note: string;
  readonly icon: IconName;
  /** Pohled už v projektu není. */
  readonly missing: boolean;
}

export const placedItems = (m: Model, sh: Sheet): PlacedItem[] =>
  sh.drawings.map(({ id, source }) => {
    const info = sourceInfo(m, source);
    const part = source.layout?.area ? `část ${(source.layout.page ?? 0) + 1}` : '';
    return {
      ...{ id, source, name: info?.name ?? 'chybí pohled', missing: !info },
      note: info ? part || scaleLabel(info) : '',
      icon: info ? viewIcon(m, source) : 'sheet-off',
    };
  });

/** Otevře výkres s označenou kresbou; `fit` = celý list do okna, i když je v něm zrovna přiblížený detail. */
export function showDrawing(s: Session, sheetId: Id, drawingId: Id, fit = false) {
  const shown = windowSheet(s, s.active)?.id === sheetId;
  openSheet(s, sheetId);
  pickDrawing(s, sheetId, drawingId);
  if (shown && fit) activeSheet(s)?.zoomTo(false);
  viewPicked(s);
}

export function openPlaced(c: TreeCtx, x: PlacedItem) {
  if (x.missing) return c.s.toast('Pohled už v projektu není. Kresbu odebere Delete nebo nabídka ⋯.');
  openRow(c.s, x.source);
  c.opened?.();
}

export function removePlaced(s: Session, sheetId: Id, x: PlacedItem) {
  if (s.run('sheet.removeDrawing', { sheetId, drawingId: x.id }).ok)
    s.toast(x.missing ? 'Odebráno z výkresu.' : 'Odebráno z výkresu. V projektu pohled zůstává.');
}

export function placedMenu(
  c: TreeCtx,
  sh: Sheet,
  x: PlacedItem,
  submenu: (items: readonly MenuEntry[]) => void,
): MenuEntry[] {
  const { s } = c;
  const put = (to?: Id) => {
    const goal = { folderId: sh.folderId, ...(to && { sheetId: to }) };
    showFilled(c, moveDrawing(s, sh.id, x.id, goal), !to);
  };
  const view: MenuEntry[] = x.missing
    ? []
    : [{ label: 'Otevřít pohled', testid: 'placed-open', run: () => openPlaced(c, x) }];
  return [
    ...view,
    {
      ...{ label: 'Ukázat na výkresu', testid: 'placed-show' },
      run: () => (showDrawing(s, sh.id, x.id, true), c.opened?.()),
    },
    {
      ...{ label: 'Přesunout na výkres…', testid: 'placed-move' },
      title: 'Poloha na papíře, ořez i titulek zůstanou',
      run: () => submenu(sheetEntries(s, put, sh.id)),
    },
    'line',
    ...(x.missing
      ? []
      : [
          {
            ...{ label: 'Přejmenovat pohled', testid: 'placed-rename', shortcut: 'F2' },
            run: () => c.setRenaming(x.id),
          },
        ]),
    {
      ...{ label: 'Odebrat z výkresu', testid: 'placed-remove', shortcut: 'Delete', danger: true },
      title: 'Pohled zůstane v projektu i na jiných výkresech',
      run: () => removePlaced(s, sh.id, x),
    },
  ];
}
