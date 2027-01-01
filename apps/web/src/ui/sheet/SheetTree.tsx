// Výkresy po složkách (návrh výkresových listů 3.3, 3.4; navrh-obsah OB6): složka = část dokumentace s předponou,
// výkres s automatickým číslem a pod ním všechny vložené kresby. Stejný seznam je třetí sloupec Organizátoru
// (výchozí rozbalený) a záložka Obsah › Výkresy (výchozí sbalená). Na výkres i na řádky pod ním, na složku
// a do prázdna jde pustit pohled nebo místo (organizer.placeViews) a kresbu z jiného výkresu (sheet.transferDrawing).
import { orderedFolders, sheetsInFolder, type Id } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import '../../styles/sheet-tree.css';
import { BarButton, CollapseAll } from '../content-list/Bar.tsx';
import { showDrop } from '../content-list/folder-drag.ts';
import { ListMenu, stepFocus, type MenuEntry } from '../content-list/menu.tsx';
import { isRenameKey, RenameInput } from '../content/RenameInput.tsx';
import { Icon } from '../icons/Icon.tsx';
import { renameFolder } from './rename.ts';
import { onRight, RowMore } from './RowMore.tsx';
import { SheetRow } from './SheetRow.tsx';
import { allSheetIds, openSheets, sheetOpen, type TreeCtx, type TreeProps } from './tree-ctx.ts';
import { dropTarget, endDrag } from './tree-drag.ts';

/** Co se stane s výkresy smazané složky – řekne to rovnou položka nabídky. */
function deleteFolderLabel(n: number): string {
  if (!n) return 'Smazat prázdnou složku';
  const kept = n === 1 ? '1 výkres zůstane' : n < 5 ? `${n} výkresy zůstanou` : `${n} výkresů zůstane`;
  return `Smazat jen složku (${kept} bez složky)`;
}

const folderMenu = (c: TreeCtx, folderId: Id) => [
  {
    ...{ label: 'Přejmenovat', testid: 'folder-rename-item', shortcut: 'F2' },
    run: () => c.setRenaming(folderId),
  },
  {
    label: deleteFolderLabel(sheetsInFolder(c.s.model, folderId).length),
    ...{ testid: 'folder-delete', danger: true },
    title: 'Výkresy se nesmažou, jen se přečíslují. Vrátí ji Zpět.',
    run: () => c.s.run('sheetFolder.delete', { folderId }),
  },
];

interface FolderProps {
  c: TreeCtx;
  id: Id | null;
  title: string;
}

function FolderHead({ c, id, title }: FolderProps) {
  const { s } = c;
  const folder = id ? s.model.sheetFolders[id] : undefined;
  if (folder && c.renaming === folder.id)
    return (
      <div class="cl-row">
        <RenameInput
          value={folder.name}
          testid="folder-rename"
          onCommit={(name) => renameFolder(s, folder.id, name)}
          done={() => c.setRenaming(null)}
        />
      </div>
    );
  const menu = (at: HTMLElement) =>
    folder && c.openMenu(at, `Složka ${title}`, () => folderMenu(c, folder.id));
  const on = folder && !c.selected && c.folder === folder.id;
  return (
    <div class={`cl-head cl-row${on ? ' on' : ''}`}>
      <button
        class="cl-open"
        data-testid={`sheet-folder-${title}`}
        data-row={id ?? ''}
        title="Pusť sem pohled = nový výkres v této složce; dvojklik nebo F2 přejmenuje"
        onContextMenu={onRight(menu)}
        onClick={() => c.onPickFolder?.(id)}
        onDblClick={() => folder && c.setRenaming(folder.id)}
        onKeyDown={(e) => folder && isRenameKey(e) && (e.preventDefault(), c.setRenaming(folder.id))}
      >
        <Icon name="folder" size={16} />
        <span class="cl-name">{title}</span>
      </button>
      {folder && <RowMore testid="row-more" name={`Složka ${title}`} onOpen={menu} />}
    </div>
  );
}

function Folder(p: FolderProps) {
  const { c, id } = p;
  return (
    <li class="cl-group" {...dropTarget(c, { folderId: id })}>
      <FolderHead {...p} />
      <ul class="st-list">
        {sheetsInFolder(c.s.model, id).map((sh, i) => (
          <SheetRow key={sh.id} c={c} sh={sh} index={i} />
        ))}
      </ul>
    </li>
  );
}

/** Nový výkres a Sbalit vše nad seznamem. */
function Bar({ c }: { c: TreeCtx }) {
  const ids = allSheetIds(c.s);
  const open = ids.some((id) => sheetOpen(c, id));
  const create = () => {
    const id = c.onNew?.();
    if (id) c.setRenaming(id);
  };
  return (
    <div class="cl-top">
      <div class="cl-bar">
        {c.org && <h4>Výkresy</h4>}
        <BarButton
          {...{ icon: 'tpl-plus', label: 'Nový prázdný výkres ve vybrané složce', text: 'Nový výkres' }}
          {...{ testid: 'sheet-new', class: 'st-new', onClick: create }}
        />
        <CollapseAll open={open} disabled={!ids.length} onClick={() => openSheets(c, ids, !open)} />
      </div>
    </div>
  );
}

/** Přepis názvu: po skončení se fokus vrátí na řádek, aby šlo pokračovat šipkami. */
function useTreeRename(p: TreeProps, box: { readonly current: HTMLElement | null }) {
  const own = useState<Id | null>(null);
  const [renaming, set] = p.rename ?? own;
  const setRenaming = (id: Id | null) => {
    set(id);
    if (id || !renaming) return;
    requestAnimationFrame(() => {
      if (document.activeElement !== document.body) return;
      box.current?.querySelector<HTMLElement>(`[data-row="${renaming}"]`)?.focus({ preventScroll: true });
    });
  };
  return { renaming, setRenaming };
}

/** Řádek s fokusem zmizel (Delete, Odebrat): fokus dostane ten na jeho místě, ať fungují šipky a Esc okna. */
function useKeptFocus(box: { readonly current: HTMLElement | null }) {
  const last = useRef<{ row: HTMLElement; at: number } | null>(null);
  const rows = () => [...(box.current?.querySelectorAll<HTMLElement>('.cl-open') ?? [])];
  useEffect(() => {
    const was = last.current;
    if (!was || was.row.isConnected || document.activeElement !== document.body) return;
    const all = rows();
    all[Math.min(was.at, all.length - 1)]?.focus({ preventScroll: true });
  });
  return (e: FocusEvent) => {
    const row = (e.target as HTMLElement).closest('.cl-row')?.querySelector<HTMLElement>('.cl-open');
    last.current = row ? { row, at: rows().indexOf(row) } : null;
  };
}

const leave = (e: DragEvent) => {
  if (!(e.currentTarget as HTMLElement).contains(e.relatedTarget as Node | null)) showDrop(null);
};

/** Složky v pořadí a za nimi výkresy bez složky. */
function Folders({ c }: { c: TreeCtx }) {
  const folders = orderedFolders(c.s.model);
  const loose = sheetsInFolder(c.s.model, null).length > 0 || !folders.length;
  return (
    <ul class="st-list">
      {folders.map((f) => (
        <Folder key={f.id} c={c} id={f.id} title={f.prefix ? `${f.prefix}  ${f.name}` : f.name} />
      ))}
      {loose && <Folder c={c} id={null} title="Bez složky" />}
    </ul>
  );
}

interface Shown {
  readonly anchor: HTMLElement;
  readonly label: string;
  readonly items: () => readonly MenuEntry[];
}

/** Otevřená nabídka ⋯; položky platí pro současný model, i když ho mezitím změní AI. */
function useTreeMenu(s: Session) {
  const [shown, set] = useState<Shown | null>(null);
  const { model } = s;
  const menu = useMemo(() => shown && { ...shown, items: shown.items() }, [shown, model]);
  const openMenu: TreeCtx['openMenu'] = (anchor, label, items) => {
    const sub = (list: readonly MenuEntry[]) => set({ anchor, label, items: () => list });
    set((old) => (old?.anchor === anchor ? null : { anchor, label, items: () => items(sub) }));
  };
  return { menu, openMenu, close: () => set(null) };
}

export function SheetTree(p: TreeProps) {
  const box = useRef<HTMLDivElement>(null);
  const zone = useRef<HTMLParagraphElement>(null);
  const { menu, openMenu, close } = useTreeMenu(p.s);
  const keep = useKeptFocus(box);
  const c: TreeCtx = { ...p, ...useTreeRename(p, box), openMenu };
  const blank = dropTarget(c, { folderId: null }, () => zone.current);
  return (
    <>
      <div
        class={`cl-list sheets${p.org ? ' org' : ''}`}
        data-testid="sheet-tree"
        onDragLeave={leave}
        onDragEnd={endDrag}
      >
        {p.onNew && <Bar c={c} />}
        <div
          ref={box}
          class="cl-scroll"
          onKeyDown={(e) => stepFocus(e, box.current, '.cl-open')}
          onFocusIn={keep}
          {...blank}
        >
          <Folders c={c} />
        </div>
        {p.org && (
          <p ref={zone} class="st-zone" data-testid="sheet-zone" {...blank}>
            Sem pusť pohled = nový výkres
          </p>
        )}
      </div>
      {menu && <ListMenu menu={menu} onClose={close} />}
    </>
  );
}
