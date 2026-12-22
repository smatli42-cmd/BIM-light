// Řádek panelu Vrstvy, varianta A – Sloupce (docs/maketa-panel-hladin.md): tři ikony stavu, zámek, název
// (odsazuje se jen on), modrá tečka odchylky, počet prvků a šipka rozbalení na pravém okraji.
import { hasLayerLock, type LayerMode, type LayerRowState } from '@bim-light/core';
import { searchTerm, type TreeRow } from './tree-rows.ts';
import { ArrowIcon, PadlockIcon, StateIcon } from './LayerIcons.tsx';
import type { Column } from './layer-ops.ts';
import { tipProps } from './LayerTip.tsx';
import { LOCAL_TIP, lockTip, MODE_LABEL, MODES, nameTip, stateTip } from './texts.ts';

/** Co řádek umí; volá se s řádkem, ne s vrstvou. */
export interface RowHandlers {
  press(e: PointerEvent, column: Column, index: number): void;
  state(e: MouseEvent, row: TreeRow, mode: LayerMode): void;
  menu(e: MouseEvent, row: TreeRow): void;
  lock(e: MouseEvent, row: TreeRow): void;
  restore(row: TreeRow): void;
  open(row: TreeRow): void;
  focus(row: TreeRow): void;
}

export interface RowProps {
  row: TreeRow;
  index: number;
  st: LayerRowState;
  local: boolean;
  count: number | undefined;
  query: string;
  readOnly: boolean;
  /** Řádek, na který vede Tab (roving tabindex). */
  tabbable: boolean;
  selected: boolean;
  on: RowHandlers;
}

/** Tři ikony stavu; tečka pod ikonou = tento stav mají některé podkategorie. */
function StateCells({ row, index, st, readOnly, on }: RowProps) {
  return MODES.map((mode, i) => {
    const kind = mode === st.mode ? ' lc-on' : st.mixed[mode] ? ' lc-mx' : '';
    return (
      <button
        key={mode}
        type="button"
        tabIndex={-1}
        class={`lc-cell${kind}`}
        data-testid={`layer-state-${mode}`}
        aria-label={MODE_LABEL[mode]}
        aria-pressed={mode === st.mode}
        aria-disabled={readOnly}
        {...tipProps(stateTip(mode, st, readOnly), i)}
        onPointerDown={(e) => on.press(e, mode, index)}
        onClick={(e) => on.state(e, row, mode)}
        onContextMenu={(e) => on.menu(e, row)}
      >
        <StateIcon mode={mode} />
      </button>
    );
  });
}

function LockCell({ row, index, st, readOnly, on }: RowProps) {
  if (!hasLayerLock(row.layer)) return <span class="lc-lock" />;
  const inherited = !st.locked && st.lockedBy;
  return (
    <button
      type="button"
      tabIndex={-1}
      class={`lc-lock${st.locked ? ' lc-on' : inherited ? ' lc-inh' : ''}`}
      data-testid="layer-lock"
      aria-label="Zámek"
      aria-pressed={st.locked}
      aria-disabled={readOnly || !!st.lockedBy}
      {...tipProps(lockTip(st, readOnly), 3)}
      onPointerDown={(e) => !st.lockedBy && on.press(e, 'lock', index)}
      onClick={(e) => on.lock(e, row)}
    >
      <PadlockIcon closed={st.locked || !!st.lockedBy} />
    </button>
  );
}

/** Název; shodu s hledáním podtrhne (synonymum se v názvu hledá taky). */
function Name({ text, query }: { text: string; query: string }) {
  const term = searchTerm(query);
  const i = term ? text.toLowerCase().indexOf(term) : -1;
  if (i < 0) return <span class="lc-text">{text}</span>;
  return (
    <span class="lc-text">
      {text.slice(0, i)}
      <mark>{text.slice(i, i + term.length)}</mark>
      {text.slice(i + term.length)}
    </span>
  );
}

/** Modrá tečka odchylky od stylu; klik vrátí tuto vrstvu. */
const Dot = ({ row, on }: RowProps) => (
  <button
    type="button"
    tabIndex={-1}
    class="lc-dot"
    data-testid="layer-local"
    aria-label={LOCAL_TIP.text}
    {...tipProps(LOCAL_TIP, 4)}
    onClick={(e) => (e.stopPropagation(), on.restore(row))}
  />
);

function Arrow({ row, on }: RowProps) {
  if (!row.hasKids) return <span class="lc-arrow" />;
  return (
    <button
      type="button"
      tabIndex={-1}
      class="lc-arrow"
      data-testid="layer-expand"
      aria-label={row.expanded ? 'Sbalit' : 'Rozbalit'}
      onClick={() => on.open(row)}
    >
      <ArrowIcon kind={row.expanded ? 'up' : 'down'} />
    </button>
  );
}

const rowClass = ({ row, st, count, selected }: RowProps) =>
  [
    'lc-row',
    st.hiddenBy ? 'lc-under-hidden' : st.greyBy ? 'lc-under-grey' : '',
    row.expanded ? 'lc-open' : '',
    count === 0 ? 'lc-empty' : '',
    selected ? 'lc-sel' : '',
  ]
    .filter(Boolean)
    .join(' ');

export function LayerRow(p: RowProps) {
  const { row, st, count, on } = p;
  const { layer } = row;
  return (
    <div
      class={rowClass(p)}
      role="treeitem"
      aria-level={row.depth + 1}
      aria-label={layer.name}
      aria-expanded={row.hasKids ? row.expanded : undefined}
      aria-selected={p.selected}
      tabIndex={p.tabbable ? 0 : -1}
      data-row={layer.id}
      data-mode={st.mode}
      data-testid={`layer-${layer.name}`}
      style={{ '--lc-depth': row.depth }}
    >
      <StateCells {...p} />
      <LockCell {...p} />
      <span
        class="lc-name"
        data-testid="layer-name"
        {...tipProps(nameTip(layer, count), 4)}
        onClick={() => (row.hasKids ? on.open(row) : on.focus(row))}
      >
        <Name text={layer.name} query={p.query} />
        {p.local && <Dot {...p} />}
      </span>
      {count !== undefined && (
        <span class="lc-count" data-testid="layer-count">
          {count}
        </span>
      )}
      <Arrow {...p} />
    </div>
  );
}
