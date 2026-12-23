// Nabídka uloženého pohledu (návrh ovládání pohledů, bod 3; vzor prohlížeč projektu Revitu): pravé tlačítko
// na řádku nebo ⋯ – Otevřít, Duplikovat, Přejmenovat (F2), Smazat (Delete). Klik mimo nabídku ji zavře.
import type { View } from '@bim-light/core';
import { useEffect } from 'preact/hooks';
import type { Session } from '../../session/session.ts';
import { deleteView, duplicateView } from '../../session/view-actions.ts';
import { openInActive } from '../../session/windows.ts';
import { useEsc } from '../kit/use-esc.ts';

export function ViewRowMenu(p: { s: Session; v: View; onRename: () => void; onClose: () => void }) {
  const { s, v, onClose } = p;
  useEffect(() => {
    const off = (e: MouseEvent) => {
      if (!(e.target as Element | null)?.closest?.('.view-menu, .view-more')) onClose();
    };
    document.addEventListener('mousedown', off);
    return () => document.removeEventListener('mousedown', off);
  }, [onClose]);
  useEsc(true, onClose);
  const item = (label: string, testid: string, fn: () => void, cls = '') => (
    <button
      role="menuitem"
      class={cls}
      data-testid={testid}
      onClick={() => {
        onClose();
        fn();
      }}
    >
      {label}
    </button>
  );
  return (
    <div class="view-menu" role="menu" data-testid="view-menu" aria-label={`Pohled ${v.name}`}>
      {item('Otevřít', 'vm-open', () => openInActive(s, v.id))}
      {item('Duplikovat', 'vm-duplicate', () => duplicateView(s, v.id))}
      {item('Přejmenovat (F2)', 'vm-rename', p.onRename)}
      {item('Smazat (Delete)', 'vm-delete', () => deleteView(s, v.id), 'danger')}
    </div>
  );
}
