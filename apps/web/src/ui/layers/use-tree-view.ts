// Co je v seznamu vrstev rozbalené, vybrané a kde je fokus (jen rozhraní, ne model; docs/maketa-panel-hladin.md,
// pravidlo 8 a část Klávesnice). Při hledání je strom rozbalený, sbalení platí jen do změny hledaného textu.
import { layerChildren, type DisplaySettings, type Id } from '@bim-light/core';
import type { RefObject } from 'preact';
import { useRef, useState } from 'preact/hooks';
import { openLayers, rowRange, searchTerm, shownBySearch, treeRows, type TreeRow } from './tree-rows.ts';

export type TreeView = ReturnType<typeof useTreeView>;

/** Rozbalí nebo sbalí celý strom; při hledání jen jeho sbalené (`closed`). */
function setAllOpen(d: DisplaySettings, open: boolean, closed: Set<Id> | null): void {
  for (const l of Object.values(d.layers)) {
    if (!layerChildren(d, l.id).length) continue;
    if (closed && !open) closed.add(l.id);
    else if (!closed && open) openLayers.add(l.id);
    else if (!closed) openLayers.delete(l.id);
  }
}

/** Rozbalení uzlů: mimo hledání trvalé, při hledání do změny hledaného textu. */
function useOpenNodes(searching: boolean) {
  const [, tick] = useState(0);
  const redraw = () => tick((x) => x + 1);
  const closed = useRef(new Set<Id>());
  const isOpen = (id: Id) => (searching ? !closed.current.has(id) : openLayers.has(id));
  return {
    isOpen,
    reset: () => closed.current.clear(),
    setOpen(id: Id, open: boolean) {
      if (open === isOpen(id)) return;
      const flip = searching ? closed.current : openLayers;
      if (open === !searching) flip.add(id);
      else flip.delete(id);
      redraw();
    },
    expandAll(d: DisplaySettings, open: boolean) {
      closed.current.clear();
      setAllOpen(d, open, searching ? closed.current : null);
      redraw();
    },
  };
}

export function useTreeView(
  d: DisplaySettings,
  annotations: boolean,
  list: RefObject<HTMLDivElement | null>,
) {
  const [query, setText] = useState('');
  /** Řádek s fokusem a začátek výběru Shift + šipkami. */
  const [at, setAt] = useState<Id | null>(null);
  const [anchor, setAnchor] = useState<Id | null>(null);
  /** Fokus dala myš: rám řádku se ukáže až s první klávesou. */
  const [byMouse, setByMouse] = useState(false);
  const shown = shownBySearch(d, searchTerm(query));
  const nodes = useOpenNodes(shown !== null);
  const rows = treeRows(d, { annotations, shown, isOpen: nodes.isOpen });
  const index = (id: Id | null) => rows.findIndex((r) => r.layer.id === id);
  const atIndex = Math.max(0, index(at));
  const from = index(anchor);
  const selection = from < 0 ? [] : rowRange(rows, from, atIndex);

  const focusRow = (row: TreeRow | undefined) => {
    if (!row) return;
    setAt(row.layer.id);
    list.current?.querySelector<HTMLElement>(`[data-row="${CSS.escape(row.layer.id)}"]`)?.focus();
  };
  return {
    rows,
    query,
    searching: shown !== null,
    atIndex,
    selection,
    setOpen: nodes.setOpen,
    focusRow,
    /** Z hledání do seznamu; po zrušení hledání až na překreslený strom. */
    focusList() {
      const go = () => list.current?.querySelector<HTMLElement>('[data-row][tabindex="0"]')?.focus();
      setByMouse(false);
      if (query) requestAnimationFrame(go);
      else go();
    },
    setAt,
    byMouse,
    setByMouse,
    clearSelection: () => setAnchor(null),
    /** Fokus na řádek; `extend` = Shift + šipka rozšíří výběr. */
    moveTo(i: number, extend: boolean) {
      setAnchor(extend ? (anchor ?? rows[atIndex]?.layer.id ?? null) : null);
      focusRow(rows[i]);
    },
    setQuery(text: string) {
      nodes.reset();
      setText(text);
    },
    expandAll: (open: boolean) => nodes.expandAll(d, open),
  };
}
