// Obsah → Projekt → Výkresy kusů: pohledy každého kusu nábytku pohromadě pod jeho názvem (Revit: pohledy sestavy
// v prohlížeči pod sestavou). Klik otevře, ⋯ u kusu nebo pohledu zařadí do Pohledů, vloží na list, přejmenuje nebo smaže.
import {
  pieceDrawingName,
  pieceDrawingsOf,
  pieceViewRows,
  sameIds,
  type Id,
  type PieceDrawing,
} from '@bim-light/core';
import { useState } from 'preact/hooks';
import { openPieceDrawing, placePieceDrawing } from '../../session/piece-drawing.ts';
import { activeSectionId, openSection, windowSheet } from '../../session/section-windows.ts';
import type { Session } from '../../session/session.ts';
import { active3d, is3DFocused, open3DView } from '../../view3d/state.ts';
import { renameSource } from '../sheet/rename.ts';
import { Icon } from '../icons/Icon.tsx';
import type { IconName } from '../icons/paths.ts';
import { RenameInput } from './RenameInput.tsx';
import { useRowMenu } from './RowMenu.tsx';

interface ViewRow {
  readonly id: string;
  readonly name: string;
  /** Celý název i s kusem (bublina); v řádku je krátký. */
  readonly full: string;
  readonly icon: IconName;
  readonly active: boolean;
  readonly kind: 'section' | 'view3d';
  readonly inViews: boolean;
  readonly open: () => void;
  readonly remove: () => void;
}

const iconOf = (s: Session, id: Id): IconName => {
  const x = s.model.sections[id];
  if (!x) return 'cube';
  return x.kind === 'section' ? 'section' : x.piece?.side === 'top' ? 'plan' : 'elevation';
};

const rowsOf = (s: Session, d: PieceDrawing): ViewRow[] =>
  pieceViewRows(s.model, d).map(({ id, kind, name, short, inViews }) => ({
    ...{ id, kind, inViews, name: short, full: name, icon: iconOf(s, id) },
    ...(kind === 'section'
      ? {
          active: activeSectionId(s) === id,
          open: () => openSection(s, id),
          remove: () => s.run('section.delete', { sectionId: id }),
        }
      : {
          active: is3DFocused(s) && active3d(s).id === id,
          open: () => open3DView(s, id),
          remove: () => s.run('view3d.delete', { viewId: id }),
        }),
  }));

/** Zařadit do Pohledů, nebo odebrat (jeden pohled i celý kus; druhý krok postupu Projekt → Pohledy → Výkresy). */
function viewsItem(s: Session, source: { kind: 'section' | 'view3d' | 'pieceDrawing'; id: Id }, on: boolean) {
  const all = source.kind === 'pieceDrawing';
  return {
    label: on ? 'Odebrat z Pohledů' : all ? 'Všechny pohledy do Pohledů' : 'Zařadit do Pohledů',
    testid: all ? 'piece-in-views' : 'piece-view-in-views',
    title: on ? 'V projektu i na výkresech zůstane' : 'Z Pohledů se táhne na výkres v Organizátoru',
    run: () => s.run(on ? 'organizer.removeView' : 'organizer.addView', { source }),
  };
}

function Row({ s, v }: { s: Session; v: ViewRow }) {
  const [editing, setEditing] = useState(false);
  const sheet = windowSheet(s, s.active);
  const menu = useRowMenu(v.name, [
    { label: 'Otevřít', testid: 'piece-view-open', run: v.open },
    viewsItem(s, { kind: v.kind, id: v.id }, v.inViews),
    ...(sheet
      ? [
          {
            label: 'Vložit na otevřený list',
            testid: 'piece-view-place',
            run: () => s.run('sheet.place', { sheetId: sheet.id, source: { kind: v.kind, id: v.id } }),
          },
        ]
      : []),
    { label: 'Přejmenovat', testid: 'piece-view-rename', run: () => setEditing(true) },
    { label: 'Smazat', testid: 'piece-view-delete', run: v.remove, danger: true },
  ]);
  if (editing)
    return (
      <li class="view-row piece-view-row">
        <RenameInput
          value={v.full}
          testid="piece-view-rename-input"
          onCommit={(name) => renameSource(s, { kind: v.kind, id: v.id }, name)}
          done={() => setEditing(false)}
        />
      </li>
    );
  return (
    <li class="view-row piece-view-row">
      <button
        data-testid={`piece-view-row-${v.name}`}
        class={v.active ? 'active' : ''}
        title={v.full}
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
  const rows = rowsOf(s, d);
  const count = d.parts ? 1 : sameIds(s.model, d.targetId).length;
  const place = windowSheet(s, s.active)
    ? 'Všechny pohledy na otevřený list'
    : 'Všechny pohledy na nový list';
  const menu = useRowMenu(name, [
    { label: 'Otevřít čelo', testid: 'piece-open', run: () => openPieceDrawing(s, d) },
    viewsItem(s, { kind: 'pieceDrawing', id: d.id }, rows.length > 0 && rows.every((r) => r.inViews)),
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
      {rows.map((v) => (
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
