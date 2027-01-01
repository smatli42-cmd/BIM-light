// Výkres ve stromu výkresů (navrh-obsah OB6): výrazný řádek se šipkou a počtem, pod ním všechny vložené kresby. Klik
// vybere, dvojklik otevře výkres v okně, F2 přejmenuje, Delete smaže; šipka (nebo → a ←) ho rozbalí a sbalí.
import { sheetName, sheetNumber, type Sheet } from '@bim-light/core';
import { isRenameKey, RenameInput } from '../content/RenameInput.tsx';
import type { MenuEntry } from '../content-list/menu.tsx';
import { plural } from '../content-list/types.ts';
import { Icon } from '../icons/Icon.tsx';
import { placedItems } from './placed-items.ts';
import { PlacedRow } from './PlacedRow.tsx';
import { renameSheet } from './rename.ts';
import { onRight, RowMore } from './RowMore.tsx';
import { openSheets, sheetOpen, type TreeCtx } from './tree-ctx.ts';
import { dropTarget, startDrag } from './tree-drag.ts';

const DEPTH = { '--cl-depth': 0 };

interface RowProps {
  c: TreeCtx;
  sh: Sheet;
  /** Pořadí ve složce. */
  index: number;
}

const removeSheet = ({ c, sh }: RowProps) => c.s.run('sheet.delete', { sheetId: sh.id });

function sheetMenu(p: RowProps): MenuEntry[] {
  const { c, sh } = p;
  const duplicate = () => {
    const r = c.s.run('sheet.duplicate', { sheetId: sh.id });
    // V Obsahu se kopie otevře, v Organizátoru jen vybere.
    if (r.ok && r.created[0]) c.onPick(r.created[0], sh.folderId);
  };
  return [
    { label: 'Otevřít', testid: 'sheet-open', run: () => c.onOpen(sh.id) },
    {
      ...{ label: 'Přejmenovat', testid: 'sheet-rename-item', shortcut: 'F2' },
      run: () => c.setRenaming(sh.id),
    },
    {
      ...{ label: 'Duplikovat', testid: 'sheet-duplicate', run: duplicate },
      title:
        'Kopie s dalším volným číslem: stejné kresby, texty, formát i razítko. Pohledy zůstanou společné.',
    },
    'line',
    {
      ...{ label: 'Smazat výkres', testid: 'sheet-delete', shortcut: 'Delete', danger: true },
      title: 'Smaže list i jeho texty a 2D kresbu; pohledy zůstanou v projektu. Vrátí ho Zpět.',
      run: () => removeSheet(p),
    },
  ];
}

/** Klávesy na řádku: Delete smaže výkres, ne vybrané prvky modelu. */
const keys = (p: RowProps) => (e: KeyboardEvent) => {
  const { c, sh } = p;
  const run = isRenameKey(e)
    ? () => c.setRenaming(sh.id)
    : e.key === 'Delete'
      ? () => removeSheet(p)
      : e.key === 'ArrowRight' || e.key === 'ArrowLeft'
        ? () => openSheets(c, [sh.id], e.key === 'ArrowRight')
        : null;
  if (!run) return;
  e.preventDefault();
  e.stopPropagation();
  run();
};

function Head(p: RowProps & { open: boolean }) {
  const { c, sh, open } = p;
  const m = c.s.model;
  const [n, name] = [sheetNumber(m, sh), sheetName(m, sh)];
  const label = `${n} ${name}`.trim();
  const menu = (at: HTMLElement) => c.openMenu(at, `Výkres ${label}`, () => sheetMenu(p));
  return (
    <div
      class={`cl-row${sh.id === c.selected ? ' on' : ''}`}
      style={DEPTH}
      draggable
      onDragStart={(e) => startDrag(e, sh.id)}
    >
      <button
        class="cl-more st-twist"
        data-testid="sheet-toggle"
        aria-expanded={open}
        aria-label={`${open ? 'Sbalit' : 'Rozbalit'}: ${label}`}
        title={open ? 'Sbalit' : 'Rozbalit: co je na výkresu'}
        onClick={() => openSheets(c, [sh.id], !open)}
      >
        <Icon name="chevron-right" size={14} />
      </button>
      <button
        class="cl-open"
        data-testid={`sheet-row-${n || name}`}
        data-row={sh.id}
        title={`${label}\nKlik ${c.org ? 'vybere, dvojklik otevře' : 'otevře'}, F2 přejmenuje, Delete smaže; táhni do jiné složky`}
        onKeyDown={keys(p)}
        onContextMenu={onRight(menu)}
        onClick={() => c.onPick(sh.id, sh.folderId)}
        onDblClick={() => c.onOpen(sh.id)}
      >
        {n && <span class="st-number">{n}</span>}
        <span class="cl-name">{name}</span>
        <span
          class="cl-count"
          title={`Na výkresu: ${plural(sh.drawings.length, 'kresba', 'kresby', 'kreseb')}`}
        >
          {sh.drawings.length}
        </span>
      </button>
      <RowMore testid="row-more" name={`Výkres ${label}`} onOpen={menu} />
    </div>
  );
}

export function SheetRow(p: RowProps) {
  const { c, sh } = p;
  const m = c.s.model;
  const open = sheetOpen(c, sh.id);
  const items = open ? placedItems(m, sh) : [];
  return (
    <li class="st-sheet" {...dropTarget(c, { sheetId: sh.id, folderId: sh.folderId, index: p.index })}>
      {c.renaming === sh.id ? (
        <div class="cl-row st-renaming" style={DEPTH}>
          <span class="st-number">{sheetNumber(m, sh)}</span>
          <RenameInput
            value={sheetName(m, sh)}
            testid="sheet-rename"
            select
            onCommit={(name) => renameSheet(c.s, sh.id, name)}
            done={() => c.setRenaming(null)}
          />
        </div>
      ) : (
        <Head {...p} open={open} />
      )}
      {items.map((x) => (
        <PlacedRow key={x.id} c={c} sh={sh} x={x} />
      ))}
      {open && !items.length && (
        <p class="cl-none" data-testid="sheet-empty">
          zatím prázdný, přetáhni sem pohled
        </p>
      )}
    </li>
  );
}
