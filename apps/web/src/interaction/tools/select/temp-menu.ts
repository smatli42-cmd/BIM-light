// Položky dočasného skrytí v nabídce pravého tlačítka (Revit: pravé tlačítko › Skrýt v pohledu / Dočasně
// skrýt / izolovat; Archicad: Skrýt vybrané). Platí pro okno, ve kterém se pracuje (session/temporary.ts).
import type { Vec2 } from '@bim-light/core';
import type { Session } from '../../../session/session.ts';
import {
  activeViewId,
  hideSelection,
  isolateSelection,
  resetTemporary,
  selectedElements,
  temporaryOf,
} from '../../../session/temporary.ts';
import type { MenuItem } from '../../../session/ui-state.ts';
import { hiddenIn, hideInSet, hideInView, setHidden, unhideInView } from '../../../session/hidden.ts';
import { hideChoices, hideSetName } from '../../../session/hide-category.ts';
import {
  selectedGroups,
  selectedIds,
  startEdit,
  startGroup,
  ungroupSelected,
} from '../../../session/groups.ts';

/** Seskupit, Zrušit skupinu, Upravit skupinu (pravidla-interakce: Skupiny prvků 2, 6). */
function groupItems(s: Session): MenuItem[] {
  const groups = selectedGroups(s);
  const out: MenuItem[] = [];
  if (selectedIds(s).length) out.push({ label: 'Seskupit (Ctrl+G)', action: () => void startGroup(s) });
  if (groups.length)
    out.push({ label: 'Zrušit skupinu (Ctrl+Shift+G)', action: () => void ungroupSelected(s) });
  const one = groups[0];
  if (groups.length === 1 && one) out.push({ label: 'Upravit skupinu', action: () => startEdit(s, one) });
  return out;
}

/** Skrýt výběr, Izolovat výběr, Zobrazit vše – podle toho, co jde. */
export function tempItems(s: Session): MenuItem[] {
  const out: MenuItem[] = groupItems(s);
  if (selectedElements(s).length) {
    out.push({ label: 'Dočasně skrýt výběr (Alt+H)', action: () => void hideSelection(s) });
    out.push({ label: 'Izolovat výběr (Alt+I)', action: () => void isolateSelection(s) });
    out.push({ label: 'Skrýt v pohledu', action: () => void hideInView(s) });
    const set = setHidden(s);
    if (set) out.push({ label: `Skrýt v sadě ${set.name}`, action: () => void hideInSet(s) });
    const category = hideChoices(s).find((c) => c.key === 'leaf');
    if (category) {
      const name = category.label.replace(/^K/, 'k');
      out.push({ label: `Skrýt ${name} v pohledu`, action: () => void category.inView() });
      out.push({ label: `Skrýt ${name} v sadě ${hideSetName(s)}`, action: () => void category.inSet() });
    }
  }
  const viewId = activeViewId(s);
  if (hiddenIn(s, viewId).length)
    out.push({ label: 'Odkrýt vše skryté v pohledu', action: () => void unhideInView(s, viewId) });
  if (temporaryOf(s, activeViewId(s)))
    out.push({ label: 'Zobrazit vše (Alt+R)', action: () => void resetTemporary(s) });
  return out;
}

/** Pravé tlačítko mimo stěnu a otvor: nabídka výběru (trámy, střechy, desky…) nebo jen Zobrazit vše. */
export function tempMenu(s: Session, at: Vec2) {
  const items = tempItems(s);
  if (items.length) s.menu = { title: 'Zobrazení', at, items };
}
