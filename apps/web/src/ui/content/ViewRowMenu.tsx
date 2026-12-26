// Nabídka uloženého pohledu (návrh ovládání pohledů, bod 3; vzor prohlížeč projektu Revitu): ⋯ nebo pravé
// tlačítko na řádku – Otevřít, Duplikovat, Přejmenovat (F2), Smazat (Delete).
import type { View } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { deleteView, duplicateView } from '../../session/view-actions.ts';
import { openInActive } from '../../session/windows.ts';
import { RowMenu } from './RowMenu.tsx';

export function ViewRowMenu(p: { s: Session; v: View; onRename: () => void; onClose: () => void }) {
  const { s, v } = p;
  return (
    <RowMenu
      label={`Pohled ${v.name}`}
      testid="view-menu"
      onClose={p.onClose}
      items={[
        { label: 'Otevřít', testid: 'vm-open', run: () => openInActive(s, v.id) },
        { label: 'Duplikovat', testid: 'vm-duplicate', run: () => void duplicateView(s, v.id) },
        { label: 'Přejmenovat (F2)', testid: 'vm-rename', run: p.onRename },
        { label: 'Smazat (Delete)', testid: 'vm-delete', run: () => void deleteView(s, v.id), danger: true },
      ]}
    />
  );
}
