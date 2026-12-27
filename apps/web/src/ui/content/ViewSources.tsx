// Obsah → Pohledy: řezy, pohledy fasád, výkresy místností a 3D pohledy zařazené mezi Pohledy (stejný seznam jako sloupec
// Pohledy Organizátoru, dotaz organizerViews). Připomínka uživatele 2026-12-13: kopie Jižního z „+ Nový pohled
// z okna“ v Pohledech nebyla vidět. Pohledy výkresu kusu jsou pohromadě pod názvem kusu (2026-12-27). Klik otevře v aktivním okně, × odebere z Pohledů (organizer.removeView).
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
    <li ref={li} class={`view-row${open ? ' view-open' : ''}${v.piece ? ' piece-view-row' : ''}`}>
      <button
        data-testid="view-source"
        data-name={v.name}
        class={open ? 'active view-row-btn' : 'view-row-btn'}
        title={`${v.name} (${v.scaleLabel})\nKlik otevře v okně, ve kterém se pracuje`}
        onClick={() => OPEN[kind](s, v.id)}
      >
        <Icon name={ICON[kind]} size={16} />
        <span class="view-text">
          <span class="content-name">{v.piece?.short ?? v.name}</span>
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

/** Řádky seznamu podle hledání (název pohledu i kusu, ke kterému patří). */
export const viewSources = (s: Session, q: string): OrganizerView[] =>
  organizerViews(s.model).filter(
    (v) =>
      v.kind !== 'view' &&
      v.kind !== 'schedule' &&
      (!q || `${v.name} ${v.piece?.name ?? ''} ${v.piece?.short ?? ''}`.toLowerCase().includes(q)),
  );

function PieceHead({ s, piece }: { s: Session; piece: NonNullable<OrganizerView['piece']> }) {
  const source = { kind: 'pieceDrawing', id: piece.drawingId };
  return (
    <li class="view-row content-subgroup" data-testid="view-piece" data-name={piece.name}>
      <span class="content-name">{piece.name}</span>
      <IconButton
        icon="close"
        label="Odebrat pohledy kusu z Pohledů"
        testid="view-piece-remove"
        onClick={() => s.run('organizer.removeView', { source })}
      />
    </li>
  );
}

export function ViewSources({ s, rows }: { s: Session; rows: readonly OrganizerView[] }) {
  if (!rows.length) return null;
  return (
    <ul class="content-list" data-testid="content-view-sources">
      {rows.map((v, i) => [
        v.piece && v.piece.drawingId !== rows[i - 1]?.piece?.drawingId && (
          <PieceHead key={v.piece.drawingId} s={s} piece={v.piece} />
        ),
        <Row key={v.id} s={s} v={v} />,
      ])}
    </ul>
  );
}
