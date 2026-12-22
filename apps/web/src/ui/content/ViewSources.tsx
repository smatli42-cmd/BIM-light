// Obsah → Pohledy: řezy, pohledy fasád, výkresy místností a 3D pohledy zařazené mezi Pohledy (stejný seznam jako sloupec
// Pohledy Organizátoru, dotaz organizerViews). Připomínka uživatele 2026-12-13: kopie Jižního z „+ Nový pohled
// z okna“ v Pohledech nebyla vidět. Klik otevře v aktivním okně, × odebere z Pohledů (organizer.removeView).
import { organizerViews, type Id, type OrganizerView } from '@bim-light/core';
import { useScrollWhenOpen } from './ViewList.tsx';
import type { Session } from '../../session/session.ts';
import { activeTabOf, openRoomElevation, openSection } from '../../session/section-windows.ts';
import { active3d, is3DFocused, open3DView } from '../../view3d/state.ts';
import { Icon, IconButton } from '../icons/Icon.tsx';
import type { IconName } from '../icons/paths.ts';

type Kind = 'section' | 'roomElevation' | 'view3d';
const OPEN: Readonly<Record<Kind, (s: Session, id: Id) => void>> = {
  section: openSection,
  roomElevation: openRoomElevation,
  view3d: open3DView,
};
const ICON: Readonly<Record<Kind, IconName>> = {
  section: 'elevation',
  roomElevation: 'plan',
  view3d: 'cube',
};

function Row({ s, v }: { s: Session; v: OrganizerView }) {
  const kind = v.kind as Kind;
  const open = kind === 'view3d' ? is3DFocused(s) && active3d(s).id === v.id : activeTabOf(s, kind) === v.id;
  const li = useScrollWhenOpen(open);
  return (
    <li ref={li} class={open ? 'view-row view-open' : 'view-row'}>
      <button
        data-testid="view-source"
        data-name={v.name}
        class={open ? 'active view-row-btn' : 'view-row-btn'}
        title={`${v.name} (${v.scaleLabel})\nKlik otevře v okně, ve kterém se pracuje`}
        onClick={() => OPEN[kind](s, v.id)}
      >
        <Icon name={ICON[kind]} size={16} />
        <span class="view-text">
          <span class="content-name">{v.name}</span>
          <span class="muted view-meta">{v.scaleLabel}</span>
        </span>
      </button>
      <IconButton
        icon="close"
        label="Odebrat z Pohledů"
        testid="view-source-remove"
        onClick={() => s.run('organizer.removeView', { source: { kind, id: v.id } })}
      />
    </li>
  );
}

export function ViewSources({ s, q }: { s: Session; q: string }) {
  const rows = organizerViews(s.model).filter(
    (v) => v.kind !== 'view' && v.kind !== 'schedule' && (!q || v.name.toLowerCase().includes(q)),
  );
  if (!rows.length) return null;
  return (
    <ul class="content-list" data-testid="content-view-sources">
      {rows.map((v) => (
        <Row key={v.id} s={s} v={v} />
      ))}
    </ul>
  );
}
