// Posuvný seznam vrstev panelu (docs/maketa-panel-hladin.md, varianta A): řádky, oddíl Skupiny anotací, pás
// tažení přes sloupec a klávesy. Co klik nebo klávesa změní, počítá layer-ops.ts.
import {
  hasLayerLock,
  layerRowState,
  patchLayerState,
  type DisplaySettings,
  type Layer,
  type LayerState,
} from '@bim-light/core';
import type { RefObject } from 'preact';
import { useEffect } from 'preact/hooks';
import type { Session } from '../../session/session.ts';
import type { LayerOps, PanelTarget } from './layer-ops.ts';
import { LayerRow, type RowHandlers } from './LayerRow.tsx';
import { DragBand } from './DragBand.tsx';
import { rowKey } from './row-keys.ts';
import { useColumnDrag } from './use-column-drag.ts';
import type { TreeView } from './use-tree-view.ts';

interface ListProps {
  s: Session;
  d: DisplaySettings;
  t: PanelTarget;
  ops: LayerOps;
  view: TreeView;
  list: RefObject<HTMLDivElement | null>;
  toSearch: () => void;
}

/** Počet prvků: šrafy ani skupiny anotací vlastní prvky nemají. */
const hasCount = (l: Layer) => l.kind === 'category' && hasLayerLock(l);

/** Klávesy seznamu; co seznamu nepatří, jde dál do programu. */
function useListKeys({ view, ops, toSearch }: ListProps) {
  return (e: KeyboardEvent) => {
    if (!(e.target as Element).matches('[data-row]')) return;
    const row = view.rows[view.atIndex];
    const act = row && rowKey(e, view.rows, view.atIndex);
    if (!act) return;
    e.preventDefault();
    e.stopPropagation();
    const id = row.layer.id;
    const ids = view.selection.length ? view.selection : [id];
    if (act.kind === 'focus') view.moveTo(act.index, act.extend);
    else if (act.kind === 'expand' || act.kind === 'collapse') view.setOpen(id, act.kind === 'expand');
    else if (act.kind === 'mode') ops.setMode(ids, act.mode);
    else if (act.kind === 'toggle') ops.toggle(ids, id);
    else if (act.kind === 'lock') ops.toggleLock(ids, id);
    else if (act.kind === 'search') toSearch();
    else if (act.kind === 'escape') leave(view, e.currentTarget as HTMLElement);
  };
}

/** Esc: nejdřív výběr, pak hledání, nakonec seznam pustí klávesnici. */
function leave(view: TreeView, list: HTMLElement): void {
  if (view.selection.length) view.clearSelection();
  else if (view.query) view.setQuery('');
  else list.querySelector<HTMLElement>('[data-row]:focus')?.blur();
}

/** Myš nad kresbou (půdorys, řez, výkres obkladu, 3D): seznam pustí klávesy, patří zase kresbě. */
function useReleaseOverDrawing(list: RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    const over = (e: MouseEvent) => {
      if (!(e.target instanceof Element) || !e.target.matches('canvas.drawing')) return;
      list.current?.querySelector<HTMLElement>('[data-row]:focus')?.blur();
    };
    document.addEventListener('mouseover', over);
    return () => document.removeEventListener('mouseover', over);
  }, [list]);
}

/** Stavy s náhledem tažení (do puštění se nic nezapíše). */
function previewState(t: PanelTarget, ops: LayerOps, drag: ReturnType<typeof useColumnDrag>['drag']) {
  const states = drag ? ops.drag(drag.column, drag.from, drag.to).states : {};
  const own = (id: string): LayerState => {
    const patch = states[id];
    if (patch === undefined) return t.state(id);
    return patch ? patchLayerState(t.state(id), patch) : (t.base?.(id) ?? t.state(id));
  };
  const local = (id: string) =>
    states[id] === undefined ? t.local.has(id) : !!t.base && states[id] !== null;
  return { own, local };
}

function rowHandlers(p: ListProps, columnDrag: ReturnType<typeof useColumnDrag>): RowHandlers {
  const { ops, view } = p;
  const click = (run: () => void) => {
    if (columnDrag.suppressed()) return;
    view.clearSelection();
    run();
  };
  return {
    press: (e, column, index) => columnDrag.down(e, column, index),
    state: (e, row, mode) => click(() => ops.clickState(row, mode, e)),
    menu: (e, row) => (e.preventDefault(), ops.toggle([row.layer.id], row.layer.id)),
    lock: (e, row) => click(() => ops.clickLock(row.layer.id, e)),
    restore: (row) => ops.restore(row.layer.id),
    open: (row) => {
      view.clearSelection();
      view.setOpen(row.layer.id, !row.expanded);
      view.focusRow(row);
    },
    focus: (row) => (view.clearSelection(), view.focusRow(row)),
  };
}

/** Řádky stromu, oddíl Skupiny anotací a hláška prázdného hledání. */
function Rows(p: ListProps & { columnDrag: ReturnType<typeof useColumnDrag> }) {
  const { d, t, ops, view, columnDrag } = p;
  const { own, local } = previewState(t, ops, columnDrag.drag);
  const on = rowHandlers(p, columnDrag);
  const row = (r: (typeof view.rows)[number], i: number) => (
    <LayerRow
      key={r.layer.id}
      row={r}
      index={i}
      st={layerRowState(d, own, r.layer.id)}
      local={local(r.layer.id)}
      count={hasCount(r.layer) ? (t.counts?.get(r.layer.id) ?? 0) : undefined}
      query={view.query}
      readOnly={ops.readOnly}
      tabbable={i === view.atIndex}
      selected={view.selection.includes(r.layer.id)}
      on={on}
    />
  );
  const split = view.rows.findIndex((r) => r.part === 'groups');
  const tree = split < 0 ? view.rows : view.rows.slice(0, split);
  return (
    <>
      {tree.map(row)}
      {split >= 0 && (
        <div class="lc-groups" role="presentation">
          Skupiny anotací
        </div>
      )}
      {split >= 0 && view.rows.slice(split).map((r, i) => row(r, split + i))}
      {!view.rows.length && (
        <p class="lc-none" data-testid="layers-none">
          Nic takového tu není.
        </p>
      )}
    </>
  );
}

export function LayersList(p: ListProps) {
  const { s, ops, view, list } = p;
  const columnDrag = useColumnDrag(s, list, ops);
  const { drag } = columnDrag;
  const onKeyDown = useListKeys(p);
  useReleaseOverDrawing(list);
  const { byMouse, setByMouse } = view;
  return (
    <div
      ref={list}
      class={`lc-list${byMouse ? '' : ' lc-keys'}`}
      role="tree"
      aria-label="Vrstvy"
      aria-multiselectable="true"
      data-testid="layer-tree"
      onKeyDown={(e) => (setByMouse(false), onKeyDown(e))}
      // Klik na ikonu nebere klávesnici výkresu; fokus dostane řádek až klikem na název a nad kresbou ho zase pustí.
      onMouseDown={(e) => (setByMouse(true), e.preventDefault())}
      onFocusIn={(e) => view.setAt((e.target as HTMLElement).dataset['row'] ?? null)}
      onPointerMove={columnDrag.move}
      onPointerUp={columnDrag.up}
      onPointerCancel={columnDrag.cancel}
    >
      <div class="lc-in">
        {drag && <DragBand list={list} drag={drag} label={ops.drag(drag.column, drag.from, drag.to).label} />}
        <Rows {...p} columnDrag={columnDrag} />
      </div>
    </div>
  );
}
