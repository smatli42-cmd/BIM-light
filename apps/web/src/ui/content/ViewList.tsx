// Seznam uložených pohledů ve složkách (návrh šablon a pohledů 3.2, obdoba pohledové mapy Archicadu): název,
// měřítko, styl, značka úprav „● N“ nebo zámku 🔒; klik vybere, dvojklik otevře, zaškrtávátko pro hromadné změny.
import { isRenameKey, RenameInput } from './RenameInput.tsx';
import { viewDiff, type Id, type View } from '@bim-light/core';
import { useState } from 'preact/hooks';
import type { Session } from '../../session/session.ts';
import { openInActive } from '../../session/windows.ts';
import { Icon } from '../icons/Icon.tsx';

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

function Row({ p, v }: { p: ListProps; v: View }) {
  const { s } = p;
  const [editing, setEditing] = useState(false);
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
  return (
    <li class="view-row">
      <input
        type="checkbox"
        data-testid="view-check"
        aria-label={`Vybrat ${v.name}`}
        checked={p.checked.has(v.id)}
        onChange={(e) => p.onCheck(v.id, e.currentTarget.checked)}
      />
      <button
        data-testid="saved-view"
        data-name={v.name}
        class={v.id === p.selected ? 'active' : ''}
        title="Klik vybere, dvojklik otevře pohled se všemi jeho nastaveními, F2 přejmenuje"
        onClick={() => p.onSelect(v.id)}
        onKeyDown={(e) => isRenameKey(e) && (e.preventDefault(), setEditing(true))}
        onDblClick={() => openInActive(s, v.id)}
      >
        <Icon name="plan" size={16} />
        <span class="content-name">{v.name}</span>
        <span class="muted">1:{v.scale}</span>
        <span class="muted view-style">{s.model.display.styles[v.styleId]?.name}</span>
        <ViewMark s={s} v={v} />
      </button>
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
