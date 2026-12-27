// Patička s hromadnými úpravami vybraných řádků (navrh-obsah 2.7, OB4, maketa paticka()).
import { Icon } from '../icons/Icon.tsx';
import { addRows, placeRows } from './bulk-actions.ts';
import { moreProject, moreViews, scaleEntries } from './bulk-menu.ts';
import { folderEntries } from './folder-menu.ts';
import type { ListCtx } from './list-ctx.ts';
import type { MenuEntry } from './menu.tsx';
import { sheetEntries } from './row-menu.ts';
import type { ListItem } from './types.ts';

interface FooterProps {
  readonly c: ListCtx;
  readonly rows: readonly ListItem[];
  readonly end: () => void;
}

function MenuButton(p: {
  c: ListCtx;
  text: string;
  testid: string;
  items: (submenu: (items: readonly MenuEntry[]) => void) => readonly MenuEntry[];
}) {
  return (
    <button
      class="btn btn-sm"
      data-testid={p.testid}
      aria-haspopup="menu"
      onClick={(e) => p.c.openMenu(e.currentTarget, p.text, p.items)}
    >
      {p.text}
      <Icon name="chevron-down" size={12} />
    </button>
  );
}

function Buttons({ c, rows, end }: FooterProps) {
  const { s } = c;
  const sheet = (
    <MenuButton
      {...{ c, text: 'Na výkres', testid: 'bulk-sheet' }}
      items={() => sheetEntries(s, (sheetId) => placeRows(s, rows, sheetId))}
    />
  );
  if (c.tab === 'project')
    return (
      <>
        <button
          class="btn btn-sm btn-primary"
          data-testid="bulk-in-views"
          onClick={() => addRows(s, rows) && end()}
        >
          Zařadit do Pohledů
        </button>
        {sheet}
        <MenuButton
          {...{ c, text: 'Další', testid: 'bulk-more' }}
          items={(sub) => moreProject(s, rows, sub, end)}
        />
      </>
    );
  return (
    <>
      {sheet}
      <MenuButton
        {...{ c, text: 'Do složky', testid: 'bulk-folder' }}
        items={() => folderEntries(s, rows, c.setRenaming)}
      />
      <MenuButton {...{ c, text: 'Měřítko', testid: 'bulk-scale' }} items={() => scaleEntries(s, rows)} />
      <MenuButton {...{ c, text: 'Další', testid: 'bulk-more' }} items={() => moreViews(s, rows, end)} />
    </>
  );
}

export function BulkFooter(p: FooterProps) {
  const n = p.rows.length;
  return (
    <div class="cl-bulk" data-testid="cl-bulk">
      <span class="cl-bulk-count">{n ? `Vybráno ${n}` : 'Klikněte na řádky, které chcete vybrat.'}</span>
      <button
        class="cl-more"
        data-testid="cl-pick-end"
        aria-label="Zrušit výběr"
        title="Zrušit výběr"
        onClick={p.end}
      >
        <Icon name="close" size={16} />
      </button>
      {n > 0 && (
        <div class="cl-bulk-buttons">
          <Buttons {...p} />
        </div>
      )}
    </div>
  );
}
