// Jeden seznam Obsahu (Projekt nebo Pohledy): lišta, posuvné skupiny a patička (maketa seznam()).
import type { Id } from '@bim-light/core';
import type { ComponentChildren } from 'preact';
import { flag } from '../../flags.ts';
import { organizerState } from '../sheet/organizer-actions.ts';
import { uniqueRows } from './bulk-actions.ts';
import { BulkFooter } from './BulkFooter.tsx';
import { orgDrag } from './org-drag.ts';
import { useEffect, useMemo, useState } from 'preact/hooks';
import { openStoreySettings } from '../storeys/storey-actions.ts';
import type { Session } from '../../session/session.ts';
import { takeRename } from '../../session/view-actions.ts';
import { restoreElevations } from './item-actions.ts';
import { Icon } from '../icons/Icon.tsx';
import { NewSchedule } from './Bar.tsx';
import { OpenFooter, PickFooter } from './Footer.tsx';
import { nearOf } from './folder-menu.ts';
import { Group } from './Group.tsx';
import { bulkOn, canPick, type ListCtx, type OrgList } from './list-ctx.ts';
import { isOpen, listUi, scopeOf, setOpen, type ListTab } from './list-state.ts';
import { Elsewhere, ListTop, Nothing } from './ListTop.tsx';
import { stepFocus, type MenuEntry, type OpenMenu } from './menu.tsx';
import { openItem } from './open-item.ts';
import { canRestoreElevations } from './project-items.ts';
import { allItems, pathTo, visibleRows, type ListGroup, type ListItem } from './types.ts';
import { useLists } from './use-lists.ts';
import { usePicking, type PickState } from './use-picking.ts';
import { useReveal } from './use-reveal.ts';
import type { ViewFilter } from './view-items.ts';

export type PanelTab = ListTab | 'sheets' | 'export';

export interface PanelProps {
  s: Session;
  tab: ListTab;
  setTab: (t: PanelTab) => void;
  query: string;
  setQuery: (q: string) => void;
  openMenu: (m: OpenMenu, toggle: boolean) => void;
  /** Seznam jako sloupec Organizátoru. */
  org?: OrgList;
}

const NO_FILTER: ViewFilter = { free: false, set: null };

/** Tlačítko v hlavičce skupiny: ⚙ Podlaží, ⟳ Pohledy, + Výkazy. */
function headAction(c: ListCtx, g: ListGroup) {
  const { s } = c;
  if (g.key === 'schedules') return <NewSchedule c={c} />;
  if (g.key === 'storeys')
    return (
      <button
        class="cl-more"
        data-testid="storeys-settings"
        aria-label="Nastavení podlaží"
        title="Nastavení podlaží: vložit nad / pod, duplikovat, smazat, úrovně a výšky"
        onClick={() => (openStoreySettings(s), c.org?.opened())}
      >
        <Icon name="settings" size={16} />
      </button>
    );
  if (g.key === 'elevations' && canRestoreElevations(s.model))
    return (
      <button
        class="cl-more"
        data-testid="elevations-restore"
        aria-label="Obnovit pohledy kolem budovy"
        title="Obnovit pohledy kolem budovy (smazané vrátí, posunuté vrátí k obrysu)"
        onClick={() => restoreElevations(s)}
      >
        <Icon name="redo" size={16} />
      </button>
    );
  return undefined;
}

/** Přepis názvu: po skončení se vrátí fokus na řádek, aby šlo pokračovat šipkami. */
function useRenaming(box: { readonly current: HTMLElement | null }) {
  const [renaming, set] = useState<string | null>(null);
  const setRenaming = useMemo(
    () => (key: string | null) =>
      set((old) => {
        if (!key && old)
          requestAnimationFrame(() => {
            if (document.activeElement !== document.body) return;
            const rows = [...(box.current?.querySelectorAll<HTMLElement>('[data-key]') ?? [])];
            rows
              .find((e) => e.dataset['key'] === old || e.dataset['key']?.endsWith(`>${old}`))
              ?.focus({ preventScroll: true });
          });
        return key;
      }),
    [],
  );
  return { renaming, setRenaming };
}

/** Vybrané řádky v pořadí seznamu, každý jednou. */
const pickedRows = (groups: readonly ListGroup[], ids: readonly Id[]) =>
  uniqueRows(groups.flatMap((g) => allItems(g).filter((x) => ids.includes(x.id))));

/** Patička: hromadné úpravy vybraných, jinak otevřený pohled; Organizátor bez výběru patičku nemá. */
function Foot(f: {
  p: PanelProps;
  c: ListCtx;
  pick: PickState;
  picked: readonly ListItem[];
  open: ComponentChildren;
}) {
  const { p, c, pick, picked } = f;
  // V Organizátoru až od dvou řádků: patička se nesmí objevit pod druhým klikem dvojkliku. Jeden řádek má ⋯.
  if (p.org ? picked.length > 1 : pick.picking)
    return bulkOn() ? (
      <BulkFooter c={c} rows={picked} end={pick.end} />
    ) : (
      <PickFooter s={p.s} ids={pick.ids} onEnd={pick.end} />
    );
  return p.org ? null : <>{f.open}</>;
}

export function ListPanel(p: PanelProps) {
  const { s, tab, query, setQuery, setTab } = p;
  const [filter, setFilter] = useState(NO_FILTER);
  const open = openItem(s);
  const l = useLists(s, { tab, query, filter, openKey: open.key });
  const alive = useMemo(() => new Set(l.whole[tab].flatMap(allItems).map((x) => x.id)), [l.whole, tab]);
  const pick = usePicking({
    rows: visibleRows(l.shown, (key) => query.trim() !== '' || isOpen(s, l.scope, key, l.defaults)).filter(
      (r) => canPick(r.item),
    ),
    ...{ tab, alive, store: p.org?.store },
  });
  const picked = pickedRows(l.whole[tab], pick.ids);
  const expand = (t: ListTab) => {
    const path = pathTo(l.whole[t], open.key);
    if (path.length) setOpen(s, scopeOf(s, t), path, true);
    return path.length > 0;
  };
  const { box, center } = useReveal({
    openKey: open.key,
    list: l.scope,
    keys: l.keys,
    expand: () => void expand(tab),
  });
  const { renaming, setRenaming } = useRenaming(box);
  const openView = open.key.startsWith('view:') ? open.key.slice(5) : '';
  useEffect(() => {
    // Nad panelem je Organizátor: název nového pohledu se píše v něm.
    if (!p.org && flag('obsah-organizator') && organizerState(s)) return;
    if (tab === 'views' && openView && takeRename(s, openView)) setRenaming(open.key);
  });
  const show = () => {
    setQuery('');
    if (open.sheet) return setTab('sheets');
    setFilter(NO_FILTER);
    const other: ListTab = tab === 'project' ? 'views' : 'project';
    if (!expand(tab) && expand(other)) setTab(other);
    center();
  };
  const folders = l.shown.filter((g) => g.folder);
  const drag: ListCtx['drag'] =
    tab === 'views' && listUi(s).by === 'folder'
      ? { s, last: folders.at(-1)?.folder, picked: pickedRows(l.shown, pick.ids) }
      : null;
  const c: ListCtx = {
    ...{ s, tab, query, renaming, setRenaming, openKey: open.key, openName: open.name },
    ...{ scope: l.scope, defaults: l.defaults, picking: pick.picking, startPicking: pick.start },
    ...{ drag, org: p.org ?? null },
    openMenu: (anchor, label, items) => {
      const submenu = (sub: readonly MenuEntry[]) => p.openMenu({ anchor, label, items: sub }, false);
      p.openMenu({ anchor, label, items: items(submenu) }, true);
    },
  };
  const toTop = () => box.current?.scrollTo?.({ top: 0 });
  // Dlouhý seznam se nevykresluje znovu při každém pohybu ve výkresu, jen když se změní, co ukazuje.
  const body = useMemo(
    () =>
      l.shown.map((g) => (
        <Group key={g.key} c={c} g={g} action={headAction(c, g)} near={nearOf(folders, folders.indexOf(g))} />
      )),
    [
      l.shown,
      l.defaults,
      l.scope,
      listUi(s),
      query,
      renaming,
      open.key,
      open.name,
      pick.picking && pick.ids.join(),
    ],
  );
  const moves = p.org && orgDrag({ s, tab, groups: l.shown, picked: pickedRows(l.shown, pick.ids) });
  return (
    <div
      class={`cl-list ${tab}`}
      onKeyDown={(e) => {
        if (e.key !== 'Escape' || !pick.picking || p.org) return;
        e.stopPropagation();
        pick.end();
      }}
    >
      <ListTop {...{ p, l, c, filter, setFilter, pick, toTop }} />
      <div
        ref={box}
        class="cl-scroll"
        data-testid={tab === 'project' ? 'content-project' : 'content-views'}
        onKeyDown={(e) => stepFocus(e, box.current, '.cl-toggle, .cl-open')}
        {...moves}
      >
        {body}
        {!l.shown.length && <Nothing p={p} total={l.whole[tab].reduce((n, g) => n + g.items.length, 0)} />}
        <Elsewhere p={p} n={l.elsewhere} />
      </div>
      <Foot {...{ p, c, pick, picked }} open={<OpenFooter name={open.name} onShow={show} />} />
    </div>
  );
}
