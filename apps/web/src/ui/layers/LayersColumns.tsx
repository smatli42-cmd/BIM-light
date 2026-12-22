// Panel Vrstvy – varianta A „Sloupce“ (docs/maketa-panel-hladin.md, schváleno 2026-12-22; přepínač panel-hladin):
// tři ikony stavu a zámek ve sloupcích před názvem každé vrstvy, nad seznamem hledání a řádek Všechny vrstvy.
// Které okno panel řídí, hlavu a patičku dodá LayersPanel.tsx.
import type { DisplaySettings } from '@bim-light/core';
import type { ComponentChildren } from 'preact';
import { useRef } from 'preact/hooks';
import type { Session } from '../../session/session.ts';
import { Icon } from '../icons/Icon.tsx';
import { layerOps, type PanelTarget } from './layer-ops.ts';
import { LayersList } from './LayersList.tsx';
import { TipBubble, useTips } from './LayerTip.tsx';
import { MasterRow } from './MasterRow.tsx';
import { allLayerIds } from './tree-rows.ts';
import { useTreeView, type TreeView } from './use-tree-view.ts';

/** Pole Hledat s lupou a křížkem; Esc hledání zruší a vrátí fokus do seznamu (pravidlo 14). */
function Search({ view, input }: { view: TreeView; input: { current: HTMLInputElement | null } }) {
  const keys = (e: KeyboardEvent) => {
    if (e.key !== 'Escape' && e.key !== 'ArrowDown') return;
    e.preventDefault();
    e.stopPropagation();
    if (e.key === 'Escape') view.setQuery('');
    view.focusList();
  };
  return (
    <div class="lc-search">
      <Icon name="search" size={17} />
      <input
        ref={input}
        data-testid="layers-search"
        placeholder="Hledat vrstvu…"
        aria-label="Hledat vrstvu"
        value={view.query}
        onInput={(e) => view.setQuery(e.currentTarget.value)}
        onKeyDown={keys}
      />
      {view.query && (
        <button
          type="button"
          class="lc-clear"
          data-testid="layers-search-clear"
          aria-label="Zrušit hledání"
          onClick={() => (view.setQuery(''), input.current?.focus())}
        >
          <Icon name="close" size={14} />
        </button>
      )}
    </div>
  );
}

export function LayersColumns(p: {
  s: Session;
  d: DisplaySettings;
  t: PanelTarget;
  /** Anotace a jejich skupiny (ne ve 3D). */
  annotations: boolean;
  /** Pohled zamčený na styl: hledat a rozbalovat jde, stavy ne. */
  readOnly: boolean;
  /** Co panel řídí (data-target pro testy a AI). */
  target: string;
  head: ComponentChildren;
  foot: ComponentChildren;
}) {
  const { s, d, t } = p;
  const list = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const view = useTreeView(d, p.annotations, list);
  const all = allLayerIds(d, p.annotations);
  const ops = layerOps({ d, t, rows: view.rows, all, readOnly: p.readOnly });
  const tips = useTips();
  return (
    <section
      class={`lc-panel${p.readOnly ? ' lc-readonly' : ''}`}
      data-testid="layers-panel"
      data-target={p.target}
      {...tips.handlers}
    >
      {p.head}
      <Search view={view} input={input} />
      <MasterRow t={t} ops={ops} all={all} expandAll={view.expandAll} />
      <LayersList
        s={s}
        d={d}
        t={t}
        ops={ops}
        view={view}
        list={list}
        toSearch={() => input.current?.select()}
      />
      {p.foot}
      {tips.shown && <TipBubble at={tips.shown} testid="layers-tip" />}
    </section>
  );
}
