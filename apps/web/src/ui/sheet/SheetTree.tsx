// Výkresy po složkách (návrh výkresových listů 3.3, 3.4): složka = část dokumentace s předponou, výkres
// s automatickým číslem a počtem kreseb. Stejný seznam je třetí sloupec Organizátoru a záložka Obsah › Výkresy.
// Na výkres, složku i do prázdna jde pustit pohled nebo místo (organizer.placeViews); výkres jde přetáhnout do jiné
// složky (sheet.move). Klik vybere, dvojklik otevře výkres v okně, F2 přejmenuje; dvojklik / F2 na složce ji
// přejmenuje (připomínka k V2-4). ⋯ na konci řádku (nebo pravé tlačítko) nabídne i smazání (kontrola-menu 4).
import { orderedFolders, sheetName, sheetNumber, sheetsInFolder, type Id, type Sheet } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { useState } from 'preact/hooks';
import { dragData, moveSheet, SHEET_MIME } from './organizer-actions.ts';
import { placeMany } from './organizer-picks.ts';
import { showDrop } from '../content-list/folder-drag.ts';
import { renameFolder, renameSheet } from './rename.ts';
import { isRenameKey, RenameInput } from '../content/RenameInput.tsx';
import { useRowMenu } from '../content/RowMenu.tsx';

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
  showDrop(null);
  if (!d.sources && !d.sheetId) return;
  e.preventDefault();
  e.stopPropagation();
  if (d.sources)
    placeMany(s, d.sources, target.sheetId ? { sheetId: target.sheetId } : { folderId: target.folderId });
  else if (d.sheetId) moveSheet(s, d.sheetId, target.folderId, target.index);
}

/** Cíl tažení; rámeček ukazuje jen Organizátor (sheets.css). */
const allow = (e: DragEvent) => {
  e.preventDefault();
  e.stopPropagation();
  showDrop(e.currentTarget as HTMLElement);
};
const leave = (e: DragEvent) => {
  if (!(e.currentTarget as HTMLElement).contains(e.relatedTarget as Node | null)) showDrop(null);
};

/** Klávesy na řádku výkresu: F2 přejmenuje, Delete smaže výkres, ne vybrané prvky modelu. */
const rowKeys = (rename: () => void, remove: () => void) => (e: KeyboardEvent) => {
  const run = isRenameKey(e) ? rename : e.key === 'Delete' ? remove : null;
  if (!run) return;
  e.preventDefault();
  e.stopPropagation();
  run();
};

function SheetRow(p: TreeProps & { sh: Sheet; index: number }) {
  const { s, sh } = p;
  const [editing, setEditing] = useState(false);
  const n = sheetNumber(s.model, sh);
  const remove = () => s.run('sheet.delete', { sheetId: sh.id });
  const duplicate = () => {
    const r = s.run('sheet.duplicate', { sheetId: sh.id });
    // V Obsahu se kopie otevře, v Organizátoru jen vybere.
    if (r.ok && r.created[0]) p.onPick(r.created[0], sh.folderId);
  };
  const menu = useRowMenu(`Výkres ${n} ${sheetName(s.model, sh)}`, [
    { label: 'Otevřít', testid: 'sheet-open', run: () => p.onOpen(sh.id) },
    { label: 'Přejmenovat (F2)', testid: 'sheet-rename-item', run: () => setEditing(true) },
    {
      label: 'Duplikovat',
      testid: 'sheet-duplicate',
      title:
        'Kopie s dalším volným číslem: stejné kresby, texty, formát i razítko. Pohledy zůstanou společné.',
      run: duplicate,
    },
    {
      label: 'Smazat výkres (Delete)',
      testid: 'sheet-delete',
      title: 'Smaže list i jeho texty a 2D kresbu; pohledy zůstanou v projektu. Vrátí ho Zpět.',
      run: remove,
      danger: true,
    },
  ]);
  if (editing)
    return (
      <li>
        <RenameInput
          value={sheetName(s.model, sh)}
          testid="sheet-rename"
          onCommit={(name) => renameSheet(s, sh.id, name)}
          done={() => setEditing(false)}
        />
      </li>
    );
  return (
    <li class="view-row">
      <button
        title="Klik vybere, dvojklik otevře, F2 přejmenuje, Delete smaže; táhni do jiné složky"
        onKeyDown={rowKeys(() => setEditing(true), remove)}
        onContextMenu={menu.onContextMenu}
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
      {menu.more}
    </li>
  );
}

/** Co se stane s výkresy smazané složky – řekne to rovnou položka nabídky. */
function deleteFolderLabel(n: number): string {
  if (!n) return 'Smazat prázdnou složku';
  const kept = n === 1 ? '1 výkres zůstane' : n < 5 ? `${n} výkresy zůstanou` : `${n} výkresů zůstane`;
  return `Smazat jen složku (${kept} bez složky)`;
}

function FolderHead(p: TreeProps & { id: Id | null; title: string }) {
  const { s, id } = p;
  const [editing, setEditing] = useState(false);
  const folder = id ? s.model.sheetFolders[id] : undefined;
  const menu = useRowMenu(`Složka ${p.title}`, [
    { label: 'Přejmenovat (F2)', testid: 'folder-rename-item', run: () => setEditing(true) },
    {
      label: deleteFolderLabel(sheetsInFolder(s.model, id).length),
      testid: 'folder-delete',
      title: 'Výkresy se nesmažou, jen se přečíslují. Vrátí ji Zpět.',
      run: () => s.run('sheetFolder.delete', { folderId: id }),
      danger: true,
    },
  ]);
  if (editing && folder)
    return (
      <RenameInput
        value={folder.name}
        testid="folder-rename"
        onCommit={(name) => renameFolder(s, folder.id, name)}
        done={() => setEditing(false)}
      />
    );
  return (
    <div class="view-row">
      <button
        class="view-folder"
        onContextMenu={(e) => folder && menu.onContextMenu(e)}
        data-testid={`sheet-folder-${p.title}`}
        onClick={() => p.onPickFolder?.(id)}
        onDblClick={() => setEditing(true)}
        onKeyDown={(e) => isRenameKey(e) && (e.preventDefault(), setEditing(true))}
        title="Pusť sem pohled = nový výkres v této složce; dvojklik nebo F2 přejmenuje"
      >
        ▾ {p.title}
      </button>
      {folder && menu.more}
    </div>
  );
}

function Folder(p: TreeProps & { id: Id | null; title: string }) {
  const { s } = p;
  const sheets = sheetsInFolder(s.model, p.id);
  return (
    <li onDragOver={allow} onDrop={(e) => dropOn(s, e, { folderId: p.id })}>
      <FolderHead {...p} />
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
      onDragLeave={leave}
      onDragEnd={() => showDrop(null)}
      onDrop={(e) => dropOn(s, e, { folderId: null })}
    >
      {folders.map((f) => (
        <Folder key={f.id} {...p} id={f.id} title={f.prefix ? `${f.prefix}  ${f.name}` : f.name} />
      ))}
      {(unfiled.length > 0 || !folders.length) && <Folder {...p} id={null} title="Bez složky" />}
    </ul>
  );
}
