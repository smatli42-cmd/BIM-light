// Seznam uložených pohledů ve složkách (návrh šablon a pohledů 3.2, obdoba pohledové mapy Archicadu): název,
// měřítko, styl, značka úprav „● N“ nebo zámku 🔒; klik vybere, dvojklik otevře, zaškrtávátko pro hromadné změny.
// S přepínačem pohledy-ovladani (návrh ovládání pohledů, body 2–3; jako Revit): klik otevře, otevřený pohled je
// zvýrazněný se štítkem, ⋯ / pravé tlačítko nabídne Otevřít / Duplikovat / Přejmenovat / Smazat, Delete smaže.
import { isRenameKey, RenameInput } from './RenameInput.tsx';
import { viewDiff, type Id, type View } from '@bim-light/core';
import { useEffect, useState } from 'preact/hooks';
import { flag } from '../../flags.ts';
import type { Session } from '../../session/session.ts';
import { deleteView, takeRename } from '../../session/view-actions.ts';
import { openInActive } from '../../session/windows.ts';
import { Icon } from '../icons/Icon.tsx';
import { ViewRowMenu } from './ViewRowMenu.tsx';

export interface ListProps {
  readonly s: Session;
  readonly views: readonly View[];
  readonly selected: Id | null;
  readonly checked: ReadonlySet<Id>;
  readonly onSelect: (id: Id) => void;
  readonly onCheck: (id: Id, on: boolean) => void;
}

/** Značka pohledu: zámek, nebo počet úprav oproti stylu. */
export function ViewMark({ s, v }: { s: Session; v: View }) {
  if (v.locked)
    return (
      <span class="view-mark" data-testid="view-locked" title="Přesně podle stylu (zamčeno)">
        🔒
      </span>
    );
  const n = viewDiff(s.model.display, v).length;
  return n ? (
    <span class="view-mark changed" data-testid="view-badge" title="Upraveno oproti stylu">
      ● {n}
    </span>
  ) : null;
}

/** Štítek otevřeného pohledu (jen s přepínačem pohledy-ovladani). */
function OpenTag() {
  return (
    <span
      class="view-open-tag"
      data-testid="view-open-tag"
      title="Úpravy zobrazení se ukládají do tohoto pohledu"
    >
      otevřený
    </span>
  );
}

function RowButton(p: {
  p: ListProps;
  v: View;
  open: boolean;
  onKey: (e: KeyboardEvent) => void;
  onMenu: () => void;
}) {
  const { s } = p.p;
  const { v } = p;
  const ovl = flag('pohledy-ovladani');
  return (
    <button
      data-testid="saved-view"
      data-name={v.name}
      class={v.id === p.p.selected ? 'active' : ''}
      title={
        ovl
          ? 'Klik otevře pohled, pravé tlačítko nabídne Duplikovat / Přejmenovat / Smazat, F2 přejmenuje'
          : 'Klik vybere, dvojklik otevře pohled se všemi jeho nastaveními, F2 přejmenuje'
      }
      onClick={() => p.p.onSelect(v.id)}
      onKeyDown={p.onKey}
      onDblClick={() => openInActive(s, v.id)}
      onContextMenu={(e) => ovl && (e.preventDefault(), p.onMenu())}
    >
      <Icon name="plan" size={16} />
      <span class="content-name">{v.name}</span>
      {p.open && <OpenTag />}
      <span class="muted">1:{v.scale}</span>
      <span class="muted view-style">{s.model.display.styles[v.styleId]?.name}</span>
      <ViewMark s={s} v={v} />
    </button>
  );
}

/** Klávesy na řádku: F2 přejmenuje, Delete smaže pohled (s přepínačem), ne vybrané prvky výkresu. */
function rowKeys(s: Session, v: View, ovl: boolean, rename: () => void) {
  return (e: KeyboardEvent) => {
    if (isRenameKey(e)) {
      e.preventDefault();
      rename();
    }
    if (ovl && e.key === 'Delete') {
      e.preventDefault();
      e.stopPropagation();
      deleteView(s, v.id);
    }
  };
}

function Row({ p, v }: { p: ListProps; v: View }) {
  const { s } = p;
  const ovl = flag('pohledy-ovladani');
  const [editing, setEditing] = useState(false);
  const [menu, setMenu] = useState(false);
  useEffect(() => {
    if (ovl && takeRename(s, v.id)) setEditing(true);
  });
  if (editing)
    return (
      <li class="view-row">
        <RenameInput
          value={v.name}
          testid="rename-view"
          onCommit={(name) => s.run('view.rename', { viewId: v.id, name })}
          done={() => setEditing(false)}
        />
      </li>
    );
  const open = ovl && s.view.id === v.id;
  const onKey = rowKeys(s, v, ovl, () => setEditing(true));
  return (
    <li class={open ? 'view-row view-open' : 'view-row'} data-testid={open ? 'view-row-open' : undefined}>
      <input
        type="checkbox"
        data-testid="view-check"
        aria-label={`Vybrat ${v.name}`}
        checked={p.checked.has(v.id)}
        onChange={(e) => p.onCheck(v.id, e.currentTarget.checked)}
      />
      <RowButton p={p} v={v} open={open} onKey={onKey} onMenu={() => setMenu(true)} />
      {ovl && (
        <button
          class="view-more"
          data-testid="view-more"
          aria-label={`Nabídka pohledu ${v.name}`}
          title="Otevřít, Duplikovat, Přejmenovat, Smazat"
          onClick={() => setMenu(!menu)}
        >
          ⋯
        </button>
      )}
      {menu && <ViewRowMenu s={s} v={v} onRename={() => setEditing(true)} onClose={() => setMenu(false)} />}
    </li>
  );
}

/** Pohledy po složkách (seřazené jádrem podle složky a názvu); složku jde sbalit. */
export function ViewList(p: ListProps) {
  const [closed, setClosed] = useState<ReadonlySet<string>>(new Set());
  const folders = [...new Set(p.views.map((v) => v.folder ?? ''))];
  const named = folders.some((f) => f);
  const toggle = (f: string) => {
    const next = new Set(closed);
    if (!next.delete(f)) next.add(f);
    setClosed(next);
  };
  return (
    <ul class="content-list view-list" data-testid="content-views">
      {folders.map((f) => (
        <li key={f || '—'}>
          {named && (
            <button class="view-folder" data-testid={`view-folder-${f || 'bez'}`} onClick={() => toggle(f)}>
              {closed.has(f) ? '▸' : '▾'} {f || 'Bez složky'}
            </button>
          )}
          {!closed.has(f) && (
            <ul class="content-list">
              {p.views
                .filter((v) => (v.folder ?? '') === f)
                .map((v) => (
                  <Row key={v.id} p={p} v={v} />
                ))}
            </ul>
          )}
        </li>
      ))}
    </ul>
  );
}
