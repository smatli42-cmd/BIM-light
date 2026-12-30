// Seznam typů Editoru typů: hledání, Nový ▾ se šablonami, filtr podle skupiny a řádky s miniaturou, hlavní
// mírou a počtem kusů (docs/maketa-editor-typu.md 3 a 4).
import type { ComponentChildren } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { Icon } from '../../icons/Icon.tsx';
import { Popover } from '../../kit/Popover.tsx';
import { found } from './keys.ts';
import type { TypeGroup, TypeRow } from './types.ts';
import { svgHtml } from '../../kit/svg-html.ts';

const Html = ({ svg, class: cls }: { svg: string; class: string }) => (
  <span class={cls} dangerouslySetInnerHTML={svgHtml(svg)} />
);

function Row({ r, on, onOpen }: { r: TypeRow; on: boolean; onOpen: () => void }) {
  return (
    <button
      type="button"
      class={`fp-type${on ? ' on' : ''}`}
      aria-current={on}
      data-testid={`window-type-${r.mark ?? r.id}`}
      title={r.mark ? `${r.mark} ${r.name}` : r.name}
      onClick={onOpen}
    >
      <Html class="fp-type-pic" svg={r.thumb} />
      <span>
        <b>
          {r.mark && <i>{r.mark}</i>}
          {r.name}
        </b>
        <small>
          {r.size}
          {r.count ? '' : ' · nepoužitý'}
        </small>
      </span>
      <em>{r.count ? `${r.count}×` : ''}</em>
    </button>
  );
}

/** Skupina seznamu; rozbalovací je otevřená, když je v ní vybraný typ nebo se hledá (`all`). */
function Group(p: { g: TypeGroup; current: string | null; all: boolean; onOpen: (id: string) => void }) {
  const { g } = p;
  const inside = g.rows.some((r) => r.id === p.current);
  const [opened, setOpened] = useState<boolean | null>(null);
  // Vybraný typ z jiného okna otevře svou skupinu, i když ji předtím někdo zavřel.
  useEffect(() => setOpened(null), [inside]);
  const open = !g.folds || p.all || (opened ?? inside);
  const sum = g.sum ?? `${g.rows.reduce((n, r) => n + r.count, 0)} ks`;
  return (
    <div>
      {g.folds ? (
        <h5>
          <button
            type="button"
            class="ts-fold"
            aria-expanded={open}
            data-testid={`type-group-${g.id}`}
            onClick={() => setOpened(!open)}
          >
            <span>{g.title}</span>
            <span>
              {sum} {open ? '▾' : '▸'}
            </span>
          </button>
        </h5>
      ) : (
        <h5>
          <span>{g.title}</span>
          <span>{sum}</span>
        </h5>
      )}
      {open &&
        g.rows.map((r) => <Row key={r.id} r={r} on={r.id === p.current} onOpen={() => p.onOpen(r.id)} />)}
    </div>
  );
}

function Filter(p: { groups: readonly TypeGroup[]; value: string; onPick: (id: string) => void }) {
  const all = p.groups.reduce((n, g) => n + g.rows.length, 0);
  const chips = [['all', 'Vše', all], ...p.groups.map((g) => [g.id, g.chip, g.rows.length])] as const;
  return (
    <span class="fp-seg full" role="group" aria-label="Zobrazit typy">
      {chips.map(([id, label, n]) => (
        <button
          key={id}
          type="button"
          class="fp-seg-b"
          aria-pressed={id === p.value}
          data-testid={`type-filter-${id}`}
          onClick={() => p.onPick(String(id))}
        >
          {label} <i>{n}</i>
        </button>
      ))}
    </span>
  );
}

/** Hledání a tlačítko Nový ▾ s nabídkou šablon. */
function SearchRow(p: {
  query: string;
  onQuery: (q: string) => void;
  create: (close: () => void) => ComponentChildren;
  find: string;
}) {
  return (
    <div class="ts-list-row">
      <label class="ts-search">
        <Icon name="search" size={16} />
        <input
          type="search"
          placeholder={p.find}
          aria-label="Hledat typ"
          data-testid="type-search"
          data-typing={p.query ? '' : undefined}
          value={p.query}
          onInput={(e) => p.onQuery(e.currentTarget.value)}
        />
      </label>
      <Popover
        class="fp-btn main"
        testid="window-type-new"
        card
        panelClass="ts-pop ts-templates"
        button={
          <>
            <Icon name="tpl-plus" size={15} />
            Nový
            <Icon name="chevron-down" size={12} />
          </>
        }
      >
        {p.create}
      </Popover>
    </div>
  );
}

export function ShellList(p: {
  groups: readonly TypeGroup[];
  current: string | null;
  onOpen: (id: string) => void;
  /** Obsah nabídky Nový ▾. */
  create: (close: () => void) => ComponentChildren;
  find?: string | undefined;
  findIn?: ((id: string) => string) | undefined;
}) {
  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState('');
  const textOf = (r: TypeRow) => [r.mark, r.name, r.size, p.findIn?.(r.id)].filter(Boolean).join(' ');
  const shown = p.groups
    .filter((g) => filter === 'all' || g.id === filter)
    .map((g) => ({ ...g, rows: g.rows.filter((r) => found(textOf(r), query)) }))
    .filter((g) => g.rows.length);
  return (
    <div class="ts-list">
      <div class="ts-list-head">
        <SearchRow query={query} onQuery={setQuery} create={p.create} find={p.find ?? 'Hledat typ…'} />
        {p.groups.some((g) => g.chip) && <Filter groups={p.groups} value={filter} onPick={setFilter} />}
      </div>
      <div class="ts-list-scroll" data-testid="type-list">
        {shown.map((g) => (
          <Group key={g.id} g={g} current={p.current} all={!!query.trim()} onOpen={p.onOpen} />
        ))}
        {!shown.length && <p class="fp-note">Žádný typ neodpovídá.</p>}
      </div>
    </div>
  );
}
