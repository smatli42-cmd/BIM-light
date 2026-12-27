// Nad seznamem lišta s filtry a formulářem nového půdorysu, v seznamu hlášky prázdného hledání (maketa lista(),
// filtry(), prazdno(), jinde()).
import { useState } from 'preact/hooks';
import { Icon } from '../icons/Icon.tsx';
import { NewView } from '../ViewControls.tsx';
import { BarButton, CollapseAll, filterEntries, FilterChips, newEntries, SearchBox } from './Bar.tsx';
import { newFolder } from './folder-menu.ts';
import type { PanelProps } from './ListPanel.tsx';
import { bulkOn, type ListCtx } from './list-ctx.ts';
import { anyOpen, setOpen, type ListTab } from './list-state.ts';
import type { MenuEntry } from './menu.tsx';
import { allKeys } from './types.ts';
import type { Lists } from './use-lists.ts';
import type { PickState } from './use-picking.ts';
import type { ViewFilter } from './view-items.ts';

export function Nothing({ p, total }: { p: PanelProps; total: number }) {
  if (p.query.trim())
    return (
      <p class="cl-none">
        Nic takového tu není.{' '}
        <button class="btn btn-sm" data-testid="cl-none-clear" onClick={() => p.setQuery('')}>
          Zrušit hledání
        </button>
      </p>
    );
  if (total) return <p class="cl-none">Tomuto filtru nic neodpovídá.</p>;
  if (p.org)
    return (
      <p class="cl-none">
        Přetáhni sem podlaží (uloží se jako pohled), řez, výkres místnosti (spárořez), výkres kusu nebo 3D
        pohled.
      </p>
    );
  return <p class="cl-none">Zatím žádný pohled. Založí ho + nahoře nebo nabídka ⋯ u řádku v Projektu.</p>;
}

/** „V záložce Pohledy ještě 4“: hledání platí i po přepnutí. */
export function Elsewhere({ p, n }: { p: PanelProps; n: number }) {
  if (!n || p.org) return null;
  const other: ListTab = p.tab === 'project' ? 'views' : 'project';
  return (
    <button class="cl-elsewhere" data-testid="cl-elsewhere" onClick={() => p.setTab(other)}>
      V záložce {other === 'views' ? 'Pohledy' : 'Projekt'} ještě {n}
      <Icon name="chevron-right" size={14} />
    </button>
  );
}

interface TopProps {
  p: PanelProps;
  l: Lists;
  c: ListCtx;
  filter: ViewFilter;
  setFilter: (f: ViewFilter) => void;
  pick: PickState;
  toTop: () => void;
}

export function ListTop({ p, l, c, filter, setFilter, pick, toTop }: TopProps) {
  const { s, tab } = p;
  const [blank, setBlank] = useState(false);
  const views = tab === 'views';
  const open = anyOpen(s, l.scope, l.whole[tab], l.defaults);
  const collapse = () => {
    setOpen(s, l.scope, allKeys(l.whole[tab]), !open);
    if (open) toTop();
  };
  const pickMode = () => (pick.picking ? pick.end() : pick.start());
  const menu = (anchor: HTMLElement, label: string, items: readonly MenuEntry[]) =>
    c.openMenu(anchor, label, () => items);
  const divide = 'Dělit a filtrovat';
  // Prázdná složka je vidět jen v celém seznamu.
  const folder = () => {
    p.setQuery('');
    setFilter({ free: false, set: null });
    newFolder(s, c.setRenaming);
  };
  return (
    <div class="cl-top">
      <div class="cl-bar">
        <SearchBox query={p.query} onQuery={(q) => (p.setQuery(q), toTop())} dialog={!!p.org} />
        {views && (
          <BarButton
            {...{ icon: 'filter', label: divide, testid: 'cl-filter', menu: true }}
            dot={filter.free || filter.set !== null}
            onClick={(at) =>
              menu(
                at,
                divide,
                filterEntries(s, {
                  filter,
                  setFilter,
                  open,
                  collapse,
                  pick: p.org ? null : () => pick.start(),
                }),
              )
            }
          />
        )}
        <CollapseAll open={open} disabled={p.query.trim() !== ''} onClick={collapse} />
        {(views || bulkOn()) && !p.org && (
          <BarButton
            {...{ icon: 'select-rows', label: 'Vybrat víc řádků', text: 'Vybrat', testid: 'cl-pick-mode' }}
            class="cl-pick"
            pressed={pick.picking !== null}
            onClick={pickMode}
          />
        )}
        {views && (
          <BarButton
            {...{ icon: 'tpl-plus', label: 'Nový pohled', testid: 'view-new', menu: true }}
            onClick={(at) =>
              menu(
                at,
                'Nový pohled',
                newEntries(s, () => setBlank(true), folder),
              )
            }
          />
        )}
      </div>
      {views && <FilterChips s={s} filter={filter} setFilter={setFilter} />}
      {views && blank && <NewView s={s} onDone={() => setBlank(false)} />}
    </div>
  );
}
