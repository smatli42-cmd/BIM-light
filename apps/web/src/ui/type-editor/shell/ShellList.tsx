// Seznam typů Editoru typů: hledání, Nový ▾ se šablonami, filtr podle skupiny a řádky s miniaturou, hlavní
// mírou a počtem kusů (docs/maketa-editor-typu.md 3 a 4).
import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import { Icon } from '../../icons/Icon.tsx';
import { Popover } from '../../kit/Popover.tsx';
import { found } from './keys.ts';
import type { TypeGroup, TypeRow } from './types.ts';

const Html = ({ svg, class: cls }: { svg: string; class: string }) => (
  <span class={cls} dangerouslySetInnerHTML={{ __html: svg }} />
);

function Row({ r, on, onOpen }: { r: TypeRow; on: boolean; onOpen: () => void }) {
  return (
    <button
      type="button"
      class={`fp-type${on ? ' on' : ''}`}
      aria-current={on}
      data-testid={`window-type-${r.mark}`}
      title={`${r.mark} ${r.name}`}
      onClick={onOpen}
    >
      <Html class="fp-type-pic" svg={r.thumb} />
      <span>
        <b>
          <i>{r.mark}</i>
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
}) {
  return (
    <div class="ts-list-row">
      <label class="ts-search">
        <Icon name="search" size={16} />
        <input
          type="search"
          placeholder="Hledat typ…"
          aria-label="Hledat typ"
          data-testid="type-search"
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
}) {
  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState('');
  const shown = p.groups
    .filter((g) => filter === 'all' || g.id === filter)
    .map((g) => ({ ...g, rows: g.rows.filter((r) => found(`${r.mark} ${r.name} ${r.size}`, query)) }))
    .filter((g) => g.rows.length);
  return (
    <div class="ts-list">
      <div class="ts-list-head">
        <SearchRow query={query} onQuery={setQuery} create={p.create} />
        {p.groups.some((g) => g.chip) && <Filter groups={p.groups} value={filter} onPick={setFilter} />}
      </div>
      <div class="ts-list-scroll" data-testid="type-list">
        {shown.map((g) => (
          <div key={g.id}>
            <h5>
              <span>{g.title}</span>
              <span>{g.rows.reduce((n, r) => n + r.count, 0)} ks</span>
            </h5>
            {g.rows.map((r) => (
              <Row key={r.id} r={r} on={r.id === p.current} onOpen={() => p.onOpen(r.id)} />
            ))}
          </div>
        ))}
        {!shown.length && <p class="fp-note">Žádný typ neodpovídá.</p>}
      </div>
    </div>
  );
}
