// Skupina seznamu Obsahu (navrh-obsah 2.3, maketa skupina()): klik na hlavičku ji sbalí, vpravo počet; sbalená
// s otevřeným pohledem uvnitř ho pojmenuje. Hlavní skupiny drží nahoře při posunu.
import type { ComponentChildren } from 'preact';
import { pieceDrawingName } from '@bim-light/core';
import { isRenameKey, RenameInput } from '../content/RenameInput.tsx';
import { Icon } from '../icons/Icon.tsx';
import { groupDrag } from './folder-drag.ts';
import { folderMenu, nearOf, type Near } from './folder-menu.ts';
import { bulkOn, canPick, type ListCtx } from './list-ctx.ts';
import { countTitle, isOpen, setOpen } from './list-state.ts';
import { Marked, Remove, Row } from './Row.tsx';
import { pieceMenu } from './row-menu.ts';
import { allItems, plural, rowAt, type ListGroup } from './types.ts';

/** Zaškrtnutí celé skupiny při výběru víc řádků. */
function GroupCheck({ c, g }: { c: ListCtx; g: ListGroup }) {
  const items = allItems(g).filter(canPick);
  if (!c.picking) return null;
  // Prázdná složka a skupiny prvků vybrat nejdou, místo drží zarovnání.
  if (!items.length) return bulkOn() ? <span class="cl-check" /> : null;
  const n = items.filter((x) => c.picking?.ids.has(x.id)).length;
  const all = n === items.length;
  return (
    <button
      class="cl-check"
      role="checkbox"
      aria-checked={all ? true : n ? 'mixed' : false}
      aria-label={`Vybrat: ${g.title}`}
      data-testid="cl-check-group"
      onClick={() => c.picking?.toggleAll(items)}
    >
      <Icon name={all ? 'select-rows' : n ? 'row-mixed' : 'layout-one'} size={16} />
    </button>
  );
}

function rename(c: ListCtx, g: ListGroup, name: string) {
  const { s } = c;
  if (g.drawingId) return void s.run('pieceDrawing.update', { drawingId: g.drawingId, name });
  if (!g.folder || !name.trim() || name.trim() === g.title) return;
  if (s.run('viewFolder.update', { viewFolderId: g.folder, name }).ok) s.toast('Složka přejmenována.');
}

function GroupMenu({ c, g, near }: Pick<GroupProps, 'c' | 'g' | 'near'>) {
  if (!g.drawingId && !g.folder) return <span class="cl-more" />;
  const open = (anchor: HTMLElement) =>
    c.openMenu(anchor, g.title, (submenu) => {
      const m = { s: c.s, tab: c.tab, submenu, rename: c.setRenaming, opened: c.org?.opened };
      return g.drawingId ? pieceMenu(m, g, g.drawingId) : folderMenu(c.s, g, near ?? {}, c.setRenaming);
    });
  return (
    <button
      class="cl-more"
      data-testid={g.drawingId ? 'piece-more' : 'folder-more'}
      aria-label={`Nabídka: ${g.title}`}
      aria-haspopup="menu"
      title="Další volby"
      onClick={(e) => open(e.currentTarget)}
    >
      <Icon name="more" size={16} />
    </button>
  );
}

function count(g: ListGroup): { n: number; title: string } {
  if (!g.groups) return { n: g.items.length, title: countTitle(g) };
  return {
    n: g.groups.length,
    title: `${plural(g.groups.length, 'kus', 'kusy', 'kusů')}, ${countTitle(g)}`,
  };
}

interface GroupProps {
  c: ListCtx;
  g: ListGroup;
  depth?: number;
  /** Vlastní tlačítko vpravo místo ⋯ (⚙ u Podlaží, + u Výkazů). */
  action?: ComponentChildren;
  /** Složky hned nad a pod ní. */
  near?: Near<ListGroup> | undefined;
}

/** Přejmenování kusu nebo složky: pole má celý název kusu, prázdné se vrátí k názvu podle kusu. */
function RenameGroup({ c, g, depth }: { c: ListCtx; g: ListGroup; depth: number }) {
  const { model } = c.s;
  const d = g.drawingId ? model.pieceDrawings[g.drawingId] : undefined;
  return (
    <div class="cl-row" style={{ '--cl-depth': depth }}>
      <RenameInput
        value={d ? pieceDrawingName(model, d) : g.title}
        testid="cl-rename-group"
        onCommit={(name) => rename(c, g, name)}
        onEmpty={d && (() => rename(c, g, ''))}
        done={() => c.setRenaming(null)}
      />
    </div>
  );
}

/** Kus v Organizátoru: klik ho vybere celý, dvojklik nebo F2 přejmenuje, jako v dřívějším seznamu. */
const renameKeys = (c: ListCtx, g: ListGroup) => ({
  title: `${g.title}\nKlik vybere celý kus, táhni na výkres, dvojklik nebo F2 přejmenuje`,
  onDblClick: () => c.setRenaming(g.key),
  onKeyDown: (e: KeyboardEvent) => {
    if (!isRenameKey(e)) return;
    e.preventDefault();
    c.setRenaming(g.key);
  },
});

export function Group({ c, g, depth = 0, action, near }: GroupProps) {
  const { s } = c;
  const style = { '--cl-depth': depth };
  if (c.renaming === g.key) return <RenameGroup c={c} g={g} depth={depth} />;
  const searching = c.query.trim() !== '';
  const open = searching || isOpen(s, c.scope, g.key, c.defaults);
  const inside = !open && allItems(g).some((x) => x.key === c.openKey);
  const { n, title } = count(g);
  return (
    <section
      class={depth ? 'cl-group sub' : 'cl-group'}
      data-testid={`cl-group-${g.key}`}
      data-folder={g.folder}
      {...(c.drag && groupDrag(c.drag, g))}
    >
      <div
        class="cl-head"
        style={style}
        draggable={(!!c.drag && !!g.folder) || (!!c.org && !!g.drawingId)}
        data-piece={g.drawingId && g.key}
      >
        <GroupCheck c={c} g={g} />
        <button
          class="cl-toggle"
          data-testid={g.drawingId ? `piece-group-${g.title}` : `cl-toggle-${g.title}`}
          aria-expanded={open}
          onClick={() => {
            if (c.org && g.drawingId) c.picking?.onlyAll(allItems(g).filter(canPick));
            if (!searching) setOpen(s, c.scope, [g.key], !open);
          }}
          {...(c.org && g.drawingId && renameKeys(c, g))}
        >
          <Icon name="chevron-right" size={14} />
          {g.icon && <Icon name={g.icon} size={16} />}
          <span class="cl-text">
            <span class="cl-name">
              <Marked text={g.title} query={c.query} />
              {g.suffix && <span class="cl-suffix"> {g.suffix}</span>}
            </span>
            {inside && (
              <span class="cl-here" data-testid="cl-here">
                {c.openName}
              </span>
            )}
          </span>
          <span class="cl-count" title={title}>
            {n}
          </span>
        </button>
        {action ?? <GroupMenu c={c} g={g} near={near} />}
        <Remove
          c={c}
          name={g.title}
          source={g.drawingId ? { kind: 'pieceDrawing', id: g.drawingId } : null}
        />
      </div>
      {open && (
        <div class="cl-rows">
          {g.groups?.map((sub) => (
            <Group key={sub.key} c={c} g={sub} depth={depth + 1} />
          ))}
          {g.items.map((x, i) => [
            x.head && x.head !== g.items[i - 1]?.head && (
              <div key={`h:${x.key}`} class="cl-subhead">
                {x.head}
              </div>
            ),
            <Row
              key={x.key}
              c={c}
              x={x}
              at={rowAt(g.key, x.key)}
              depth={depth + 1}
              near={nearOf(g.items, i)}
            />,
          ])}
          {g.folder && !g.items.length && <p class="cl-none">Prázdná složka.</p>}
        </div>
      )}
    </section>
  );
}
