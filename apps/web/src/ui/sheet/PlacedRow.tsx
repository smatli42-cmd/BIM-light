// Kresba pod výkresem ve stromu výkresů (navrh-obsah OB6): klik vybere její výkres, v panelu ho otevře a kresbu označí;
// dvojklik otevře pohled, F2 ho přejmenuje, Delete kresbu odebere; táhnout jde na jiný výkres.
import type { Sheet } from '@bim-light/core';
import { isRenameKey, RenameInput } from '../content/RenameInput.tsx';
import { Icon } from '../icons/Icon.tsx';
import { openPlaced, placedMenu, removePlaced, type PlacedItem } from './placed-items.ts';
import { renameSource } from './rename.ts';
import { onRight, RowMore } from './RowMore.tsx';
import type { TreeCtx } from './tree-ctx.ts';
import { startDrag } from './tree-drag.ts';

const DEPTH = { '--cl-depth': 1.5 };

export function PlacedRow({ c, sh, x }: { c: TreeCtx; sh: Sheet; x: PlacedItem }) {
  const { s } = c;
  if (c.renaming === x.id && !x.missing)
    return (
      <div class="cl-row" style={DEPTH}>
        <RenameInput
          value={x.name}
          testid="placed-rename-input"
          onCommit={(name) => renameSource(s, x.source, name)}
          done={() => c.setRenaming(null)}
        />
      </div>
    );
  const menu = (at: HTMLElement) => c.openMenu(at, x.name, (sub) => placedMenu(c, sh, x, sub));
  const keys = (e: KeyboardEvent) => {
    const run = isRenameKey(e)
      ? () => c.setRenaming(x.id)
      : e.key === 'Delete'
        ? () => removePlaced(s, sh.id, x)
        : null;
    if (!run) return;
    e.preventDefault();
    e.stopPropagation();
    run();
  };
  return (
    <div
      class={`cl-row${c.drawing === x.id ? ' on' : ''}`}
      style={DEPTH}
      draggable
      onDragStart={(e) => startDrag(e, sh.id, x.id)}
    >
      <button
        class={`cl-open${x.missing ? ' missing' : ''}`}
        data-testid="placed-row"
        data-row={x.id}
        title={`${x.name}\n${c.org ? 'Klik vybere výkres' : 'Klik ukáže na výkresu'}, dvojklik otevře pohled, táhni na jiný výkres, F2 přejmenuje, Delete odebere z výkresu`}
        onClick={() => c.onPick(sh.id, sh.folderId, x.id)}
        onDblClick={() => openPlaced(c, x)}
        onKeyDown={keys}
        onContextMenu={onRight(menu)}
      >
        <Icon name={x.icon} size={16} />
        <span class="cl-name">
          {x.name}
          {x.note && <span class="st-note"> {x.note}</span>}
        </span>
      </button>
      <RowMore testid="placed-more" name={x.name} onOpen={menu} />
    </div>
  );
}
