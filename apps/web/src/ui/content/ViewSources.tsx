// Obsah → Pohledy: řezy, pohledy fasád a výkresy místností zařazené mezi Pohledy (stejný seznam jako sloupec
// Pohledy Organizátoru, dotaz organizerViews). Připomínka uživatele 2026-12-13: kopie Jižního z „+ Nový pohled
// z okna“ v Pohledech nebyla vidět. Klik otevře v aktivním okně, × odebere z Pohledů (organizer.removeView).
import { organizerViews } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { activeTabOf, openRoomElevation, openSection } from '../../session/section-windows.ts';
import { Icon, IconButton } from '../icons/Icon.tsx';

export function ViewSources({ s, q }: { s: Session; q: string }) {
  const rows = organizerViews(s.model).filter(
    (v) => v.kind !== 'view' && v.kind !== 'schedule' && (!q || v.name.toLowerCase().includes(q)),
  );
  if (!rows.length) return null;
  return (
    <ul class="content-list" data-testid="content-view-sources">
      {rows.map((v) => {
        const kind = v.kind as 'section' | 'roomElevation';
        const open = activeTabOf(s, kind) === v.id;
        return (
          <li key={v.id} class={open ? 'view-row view-open' : 'view-row'}>
            <button
              data-testid="view-source"
              data-name={v.name}
              class={open ? 'active' : ''}
              title="Klik otevře v okně, ve kterém se pracuje"
              onClick={() => (kind === 'section' ? openSection : openRoomElevation)(s, v.id)}
            >
              <Icon name={kind === 'section' ? 'elevation' : 'plan'} size={16} />
              <span class="content-name">{v.name}</span>
              <span class="muted">1:{v.scale}</span>
            </button>
            <IconButton
              icon="close"
              label="Odebrat z Pohledů"
              testid="view-source-remove"
              onClick={() => s.run('organizer.removeView', { source: { kind, id: v.id } })}
            />
          </li>
        );
      })}
    </ul>
  );
}
