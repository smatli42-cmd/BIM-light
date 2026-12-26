// Obsah → Projekt → Výkresy kusů: pohledy každého kusu nábytku pohromadě pod jeho názvem (Revit: pohledy sestavy
// v prohlížeči pod sestavou). Klik otevře, ⋯ u kusu vloží všechny pohledy na list, přejmenuje nebo smaže.
import {
  pieceDrawingName,
  pieceDrawingsOf,
  pieceSections,
  pieceViewName,
  pieceViews3d,
  sameIds,
  type PieceDrawing,
} from '@bim-light/core';
import { useState } from 'preact/hooks';
import { openPieceDrawing, placePieceDrawing } from '../../session/piece-drawing.ts';
import { activeSectionId, openSection, windowSheet } from '../../session/section-windows.ts';
import type { Session } from '../../session/session.ts';
import { active3d, is3DFocused, open3DView } from '../../view3d/state.ts';
import { Icon } from '../icons/Icon.tsx';
import type { IconName } from '../icons/paths.ts';
import { useRowMenu } from './RowMenu.tsx';

interface ViewRow {
  readonly id: string;
  readonly name: string;
  readonly icon: IconName;
  readonly active: boolean;
  readonly kind: 'section' | 'view3d';
  readonly open: () => void;
  readonly remove: () => void;
}

function rowsOf(s: Session, d: PieceDrawing): ViewRow[] {
  const sections = pieceSections(s.model, d.id).map((x) => ({
    ...{ id: x.id, name: x.piece.named ? x.name : pieceViewName(x), kind: 'section' as const },
    icon: (x.kind === 'section' ? 'section' : x.piece.side === 'top' ? 'plan' : 'elevation') as IconName,
    active: activeSectionId(s) === x.id,
    open: () => openSection(s, x.id),
    remove: () => s.run('section.delete', { sectionId: x.id }),
  }));
  const views3d = pieceViews3d(s.model, d.id).map((v) => ({
    ...{ id: v.id, name: '3D', icon: 'cube' as IconName, kind: 'view3d' as const },
    active: is3DFocused(s) && active3d(s).id === v.id,
    open: () => open3DView(s, v.id),
    remove: () => s.run('view3d.delete', { viewId: v.id }),
  }));
  return [...sections, ...views3d];
}

function Row({ s, v }: { s: Session; v: ViewRow }) {
  const sheet = windowSheet(s, s.active);
  const menu = useRowMenu(v.name, [
    { label: 'Otevřít', testid: 'piece-view-open', run: v.open },
    ...(sheet
      ? [
          {
            label: 'Vložit na otevřený list',
            testid: 'piece-view-place',
            run: () => s.run('sheet.place', { sheetId: sheet.id, source: { kind: v.kind, id: v.id } }),
          },
        ]
      : []),
    { label: 'Smazat', testid: 'piece-view-delete', run: v.remove, danger: true },
  ]);
  return (
    <li class="view-row piece-view-row">
      <button
        data-testid={`piece-view-row-${v.name}`}
        class={v.active ? 'active' : ''}
        onContextMenu={menu.onContextMenu}
        onClick={v.open}
      >
        <Icon name={v.icon} size={16} />
        <span class="content-name">{v.name}</span>
      </button>
      {menu.more}
    </li>
  );
}

function Rename({ s, d, done }: { s: Session; d: PieceDrawing; done: () => void }) {
  const commit = (name: string) => {
    if (name.trim() !== pieceDrawingName(s.model, d)) s.run('pieceDrawing.update', { drawingId: d.id, name });
    done();
  };
  return (
    <input
      data-testid="piece-rename"
      class="content-rename"
      title="Prázdný název = zase podle kusu"
      defaultValue={pieceDrawingName(s.model, d)}
      ref={(el) => el?.focus()}
      onKeyDown={(e) => {
        if (e.key === 'Enter') commit(e.currentTarget.value);
        if (e.key === 'Escape') done();
        e.stopPropagation();
      }}
      onBlur={done}
    />
  );
}

function Piece({ s, d }: { s: Session; d: PieceDrawing }) {
  const [editing, setEditing] = useState(false);
  const name = pieceDrawingName(s.model, d);
  const count = d.parts ? 1 : sameIds(s.model, d.targetId).length;
  const place = windowSheet(s, s.active)
    ? 'Všechny pohledy na otevřený list'
    : 'Všechny pohledy na nový list';
  const menu = useRowMenu(name, [
    { label: 'Otevřít čelo', testid: 'piece-open', run: () => openPieceDrawing(s, d) },
    { label: place, testid: 'piece-place', run: () => placePieceDrawing(s, d) },
    { label: 'Přejmenovat', testid: 'piece-rename-open', run: () => setEditing(true) },
    {
      ...{ label: 'Smazat výkres kusu', testid: 'piece-delete', danger: true },
      title: 'Smaže pohledy, kóty a texty výkresu; kus v modelu zůstane',
      run: () => s.run('pieceDrawing.delete', { drawingId: d.id }),
    },
  ]);
  return (
    <>
      <li class="view-row content-subgroup" data-testid={`piece-group-${name}`}>
        {editing ? (
          <Rename s={s} d={d} done={() => setEditing(false)} />
        ) : (
          <>
            <span class="content-name" onContextMenu={menu.onContextMenu}>
              {name}
              {count > 1 && <span class="muted"> {count}×</span>}
            </span>
            {menu.more}
          </>
        )}
      </li>
      {rowsOf(s, d).map((v) => (
        <Row key={v.id} s={s} v={v} />
      ))}
    </>
  );
}

export function PieceDrawings({ s }: { s: Session }) {
  const all = pieceDrawingsOf(s.model);
  if (!all.length) return null;
  return (
    <>
      <div class="content-group">Výkresy kusů</div>
      <ul class="content-list" data-testid="content-pieces">
        {all.map((d) => (
          <Piece key={d.id} s={s} d={d} />
        ))}
      </ul>
    </>
  );
}
