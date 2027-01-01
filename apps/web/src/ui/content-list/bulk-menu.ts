// Nabídky hromadných úprav (navrh-obsah 2.7, OB4, maketa hslozka, hmer, hdalsi). Navíc proti maketě: Bez složky,
// Odemknout a Přenést úpravy z otevřeného pohledu – uměl to dosavadní hromadný panel.
import { orderedStyles, orderedViewFolders, SCALE_CHOICES, viewDiff } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { openSavedView } from '../../session/view-actions.ts';
import { addRows, deleteRows, removable, removeRows, savedRows, updateRows } from './bulk-actions.ts';
import type { MenuEntry } from './menu.tsx';
import { viewsWord, type ListItem } from './types.ts';
import { slovo } from '../../session/sada-okna.ts';

type Rows = readonly ListItem[];
type Submenu = (items: readonly MenuEntry[]) => void;

export const scaleEntries = (s: Session, rows: Rows): MenuEntry[] =>
  SCALE_CHOICES.map((n) => ({
    ...{ label: `1:${n}`, testid: `bulk-scale-${n}` },
    run: () => updateRows(s, rows, { scale: n }, `Měřítko 1:${n}`),
  }));

export function moreProject(s: Session, rows: Rows, submenu: Submenu, end: () => void): MenuEntry[] {
  const folders = orderedViewFolders(s.model).map((f): MenuEntry => ({
    ...{ label: f.name, testid: `bulk-folder-${f.name}` },
    run: () => addRows(s, rows, f.id) && end(),
  }));
  const gone = removable(rows).length;
  return [
    {
      ...{ label: 'Zařadit do složky Pohledů…', testid: 'bulk-in-folder', disabled: !folders.length },
      run: () => submenu(folders),
    },
    'line',
    {
      ...{ label: `Smazat ${gone || ''}`.trim(), testid: 'bulk-delete', danger: true, disabled: !gone },
      title: gone < rows.length ? 'Podlaží smažeš v Nastavení podlaží' : undefined,
      run: () => deleteRows(s, rows) && end(),
    },
  ];
}

function lockEntries(s: Session, rows: Rows): MenuEntry[] {
  const saved = savedRows(rows);
  const none = !saved.length;
  const changed = saved.filter((x) => {
    const v = s.model.views[x.id];
    return v && viewDiff(s.model.display, v).length > 0;
  });
  const title = none ? 'Jen pro uložené půdorysy a situace' : undefined;
  const lock = () => {
    const ask = slovo(
      `${changed.length} pohledů má úpravy oproti stylu. Vrátit je k stylu a zamknout?`,
      `${changed.length} pohledů má úpravy oproti sadě. Vrátit je k sadě a zamknout?`,
    );
    if (!changed.length || window.confirm(ask))
      updateRows(s, saved, { reset: true, locked: true }, slovo('Zamčeno podle stylu', 'Zamčeno podle sady'));
  };
  return [
    {
      ...{
        label: slovo('Vrátit ke stylu', 'Vrátit k sadě'),
        testid: 'bulk-reset',
        disabled: !changed.length,
        title,
      },
      run: () => updateRows(s, changed, { reset: true }, slovo('Vráceno ke stylu', 'Vráceno k sadě')),
    },
    {
      label: slovo('Zamknout podle stylu', 'Zamknout podle sady'),
      testid: 'bulk-lock',
      disabled: none,
      title,
      run: lock,
    },
    {
      ...{ label: 'Odemknout', testid: 'bulk-unlock', disabled: none, title },
      run: () => updateRows(s, saved, { locked: false }, 'Odemčeno'),
    },
  ];
}

/** Úpravy otevřeného pohledu na vybrané (kapátko). */
function copyEntry(s: Session, rows: Rows): MenuEntry[] {
  const from = s.model.views[openSavedView(s) ?? ''];
  const to = savedRows(rows).filter((x) => x.id !== from?.id);
  if (!from || !to.length || !viewDiff(s.model.display, from).length) return [];
  const toViewIds = to.map((x) => x.id);
  return [
    {
      ...{ label: `Přenést úpravy z „${from.name}“`, testid: 'bulk-copy' },
      title: 'Zkopíruje všechny úpravy otevřeného pohledu na vybrané pohledy (kapátko)',
      run: () => {
        if (s.run('view.copyOverrides', { fromViewId: from.id, toViewIds }).ok)
          s.toast(`Úpravy přeneseny: ${viewsWord(to.length)}.`);
      },
    },
  ];
}

export function moreViews(s: Session, rows: Rows, end: () => void): MenuEntry[] {
  return [
    { head: 'Sada' },
    ...orderedStyles(s.model.display).map((st) => ({
      ...{ label: st.name, testid: `bulk-style-${st.name}` },
      run: () => updateRows(s, rows, { styleId: st.id }, `Sada ${st.name}`),
    })),
    'line',
    ...lockEntries(s, rows),
    ...copyEntry(s, rows),
    'line',
    {
      ...{ label: `Odebrat ${rows.length} z Pohledů`, testid: 'bulk-remove', danger: true },
      title: 'Řezy, výkresy a 3D v Projektu i na výkresech zůstanou, uložené půdorysy se smažou',
      run: () => removeRows(s, rows) && end(),
    },
  ];
}
