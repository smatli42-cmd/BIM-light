// Výkresy po složkách (návrh výkresových listů 3.3, 3.4): složka = část dokumentace s předponou, výkres
// s automatickým číslem a počtem kreseb. Stejný seznam je třetí sloupec Organizátoru a záložka Obsah › Výkresy.
// Na výkres, složku i do prázdna jde pustit pohled nebo místo (sheet.place); výkres jde přetáhnout do jiné
// složky (sheet.move). Klik vybere, dvojklik otevře výkres v okně.
import { orderedFolders, sheetName, sheetNumber, sheetsInFolder, type Id, type Sheet } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { dragData, moveSheet, place, SHEET_MIME } from './organizer-actions.ts';

export interface TreeProps {
  readonly s: Session;
  readonly selected: Id | null;
  readonly onPick: (sheetId: Id, folderId: Id | null) => void;
  readonly onOpen: (sheetId: Id) => void;
  readonly onPickFolder?: (folderId: Id | null) => void;
}

/** Pustit pohled / výkres na cíl: výkres, složku, nebo prázdno (folderId null). */
function dropOn(s: Session, e: DragEvent, target: { sheetId?: Id; folderId: Id | null; index?: number }) {
  const d = dragData(e);
  if (!d.source && !d.sheetId) return;
  e.preventDefault();
  e.stopPropagation();
  if (d.source)
    place(s, d.source, target.sheetId ? { sheetId: target.sheetId } : { folderId: target.folderId });
  else if (d.sheetId) moveSheet(s, d.sheetId, target.folderId, target.index);
}

const allow = (e: DragEvent) => e.preventDefault();

function SheetRow(p: TreeProps & { sh: Sheet; index: number }) {
  const { s, sh } = p;
  const n = sheetNumber(s.model, sh);
  return (
    <li>
      <button
        class={sh.id === p.selected ? 'active' : ''}
        data-testid={`sheet-row-${n || sheetName(s.model, sh)}`}
        draggable
        onDragStart={(e) => e.dataTransfer?.setData(SHEET_MIME, sh.id)}
        onDragOver={allow}
        onDrop={(e) => dropOn(s, e, { sheetId: sh.id, folderId: sh.folderId, index: p.index })}
        onClick={() => p.onPick(sh.id, sh.folderId)}
        onDblClick={() => p.onOpen(sh.id)}
      >
        <span class="muted">{n}</span> <span class="content-name">{sheetName(s.model, sh)}</span>
        <span class="muted" title="Počet kreseb">
          {sh.drawings.length}
        </span>
      </button>
    </li>
  );
}

function Folder(p: TreeProps & { id: Id | null; title: string }) {
  const { s } = p;
  const sheets = sheetsInFolder(s.model, p.id);
  return (
    <li onDragOver={allow} onDrop={(e) => dropOn(s, e, { folderId: p.id })}>
      <button
        class="view-folder"
        data-testid={`sheet-folder-${p.title}`}
        onClick={() => p.onPickFolder?.(p.id)}
        title="Pusť sem pohled = nový výkres v této složce"
      >
        ▾ {p.title}
      </button>
      <ul class="content-list">
        {sheets.map((sh, i) => (
          <SheetRow key={sh.id} {...p} sh={sh} index={i} />
        ))}
      </ul>
    </li>
  );
}

export function SheetTree(p: TreeProps) {
  const { s } = p;
  const folders = orderedFolders(s.model);
  const unfiled = sheetsInFolder(s.model, null);
  return (
    <ul
      class="content-list view-list"
      data-testid="sheet-tree"
      onDragOver={allow}
      onDrop={(e) => dropOn(s, e, { folderId: null })}
    >
      {folders.map((f) => (
        <Folder key={f.id} {...p} id={f.id} title={f.prefix ? `${f.prefix}  ${f.name}` : f.name} />
      ))}
      {(unfiled.length > 0 || !folders.length) && <Folder {...p} id={null} title="Bez složky" />}
    </ul>
  );
}
