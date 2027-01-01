// Lišta seznamu Obsahu v jednom řádku (navrh-obsah 2.2, maketa lista()): hledání, v Pohledech dělení a filtr,
// Sbalit / Rozbalit vše, Vybrat a +. V úzkém panelu se Vybrat a Sbalit schovají, jsou i v nabídce dělení.
import { orderedStyles, SCHEDULE_SOURCE_DEFS, SCHEDULE_SOURCES, type Id } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { newViewFromWindow } from '../../session/view-actions.ts';
import { newSchedule } from './new-schedule.ts';
import { Icon } from '../icons/Icon.tsx';
import type { IconName } from '../icons/paths.ts';
import { newSite } from '../site/open.ts';
import { listUi, setDivision } from './list-state.ts';
import type { ListCtx } from './list-ctx.ts';
import type { MenuEntry } from './menu.tsx';
import { DIVISIONS, type ViewFilter } from './view-items.ts';
import { slovo } from '../../session/sada-okna.ts';

export function SearchBox(p: { query: string; onQuery: (q: string) => void; dialog?: boolean }) {
  return (
    <label class="cl-search">
      <Icon name="search" size={16} />
      <input
        data-testid="cl-search"
        placeholder="Hledat…"
        aria-label="Hledat v celém seznamu"
        value={p.query}
        onInput={(e) => p.onQuery(e.currentTarget.value)}
        onKeyDown={(e) => {
          // V okně druhé Esc okno zavře, jako odjinud z něj.
          if (e.key === 'Escape' && !p.query && p.dialog) return;
          if (e.key === 'Escape' && p.query) p.onQuery('');
          e.stopPropagation();
        }}
      />
      {p.query && (
        <button
          class="cl-clear"
          data-testid="cl-search-clear"
          aria-label="Zrušit hledání"
          onClick={() => p.onQuery('')}
        >
          <Icon name="close" size={16} />
        </button>
      )}
    </label>
  );
}

/** Tlačítko lišty: ikona, v širším panelu i slovo. */
export function BarButton(p: {
  icon: IconName;
  label: string;
  text?: string;
  testid: string;
  class?: string;
  pressed?: boolean;
  disabled?: boolean;
  /** Tečka: filtr je zapnutý. */
  dot?: boolean;
  menu?: boolean;
  onClick: (anchor: HTMLElement) => void;
}) {
  return (
    <button
      class={`cl-btn ${p.class ?? ''}`}
      data-testid={p.testid}
      title={p.label}
      aria-label={p.label}
      aria-pressed={p.pressed}
      aria-haspopup={p.menu ? 'menu' : undefined}
      disabled={p.disabled}
      onClick={(e) => p.onClick(e.currentTarget)}
    >
      <Icon name={p.icon} size={16} />
      {p.text && <span>{p.text}</span>}
      {p.dot && <i class="cl-dot" />}
    </button>
  );
}

/** Sbalit vše, a když je všechno sbalené, Rozbalit vše. */
export function CollapseAll(p: { open: boolean; disabled: boolean; onClick: () => void }) {
  return (
    <BarButton
      icon={p.open ? 'collapse-all' : 'expand-all'}
      label={p.open ? 'Sbalit vše' : 'Rozbalit vše'}
      text={p.open ? 'Sbalit' : 'Rozbalit'}
      testid="cl-collapse"
      class="cl-collapse"
      disabled={p.disabled}
      onClick={p.onClick}
    />
  );
}

export interface FilterMenu {
  readonly filter: ViewFilter;
  readonly setFilter: (f: ViewFilter) => void;
  readonly open: boolean;
  readonly collapse: () => void;
  /** Začít výběr; v Organizátoru platí stále. */
  readonly pick: (() => void) | null;
}

/** Nabídka „Dělit a filtrovat“. */
export function filterEntries(s: Session, p: FilterMenu): MenuEntry[] {
  const { filter: f, setFilter } = p;
  const by = listUi(s).by;
  const set = (id: Id | null, label: string, key: string): MenuEntry => ({
    ...{ label, testid: `cl-set-${key}`, on: f.set === id },
    run: () => setFilter({ ...f, set: id }),
  });
  return [
    { label: p.open ? 'Sbalit vše' : 'Rozbalit vše', testid: 'cl-menu-collapse', run: p.collapse },
    ...(p.pick ? [{ label: 'Vybrat víc řádků', testid: 'cl-menu-pick', run: p.pick }] : []),
    { head: 'Dělit podle' },
    ...DIVISIONS.map(([k, label]) => ({
      ...{ label, testid: `cl-by-${k}`, on: by === k, run: () => setDivision(s, k) },
    })),
    { head: 'Ukázat' },
    {
      ...{ label: 'Všechny pohledy', testid: 'cl-all', on: !f.free },
      run: () => setFilter({ ...f, free: false }),
    },
    {
      ...{ label: 'Jen bez výkresu', testid: 'cl-free', on: f.free },
      run: () => setFilter({ ...f, free: true }),
    },
    { head: 'Sada' },
    set(null, 'Všechny sady', 'all'),
    ...orderedStyles(s.model.display).map((st) => set(st.id, st.name, st.name)),
  ];
}

/** Nabídka + v Pohledech. */
export const newEntries = (s: Session, blank: () => void, folder: () => void): MenuEntry[] => [
  {
    ...{ label: 'Nový pohled z okna', testid: 'view-new-from-window' },
    title: slovo(
      'Kopie toho, co ukazuje okno (podlaží, styl, měřítko, úpravy; ze 3D i kamera); hned se otevře',
      'Kopie toho, co ukazuje okno (podlaží, sada, měřítko, úpravy; ze 3D i kamera); hned se otevře',
    ),
    run: () => newViewFromWindow(s),
  },
  { label: 'Nový prázdný půdorys…', testid: 'view-new-blank', run: blank },
  {
    ...{ label: 'Nová situace', testid: 'view-new-site' },
    title: 'Pohled shora, sever nahoře; parcely a letecký snímek přidáš v info boxu',
    run: () => newSite(s),
  },
  'line',
  { label: 'Nová složka', testid: 'view-new-folder', run: folder },
];

/** + u Výkazů: zdroj nového výkazu. */
export function NewSchedule({ c }: { c: ListCtx }) {
  const items = SCHEDULE_SOURCES.map((k) => ({
    ...{ label: SCHEDULE_SOURCE_DEFS[k].label, testid: `cl-schedule-${k}` },
    run: () => newSchedule(c.s, k),
  }));
  return (
    <button
      class="cl-more"
      data-testid="schedule-new"
      aria-label="Nový výkaz"
      aria-haspopup="menu"
      title="Nový výkaz"
      onClick={(e) => c.openMenu(e.currentTarget, 'Nový výkaz', () => [{ head: 'Nový výkaz' }, ...items])}
    >
      <Icon name="tpl-plus" size={16} />
    </button>
  );
}

/** Zapnuté filtry pod lištou; klik filtr zruší. */
export function FilterChips({
  s,
  filter,
  setFilter,
}: { s: Session } & Pick<FilterMenu, 'filter' | 'setFilter'>) {
  if (!filter.free && !filter.set) return null;
  const chip = (text: string, testid: string, off: ViewFilter) => (
    <button class="cl-chip" data-testid={testid} title="Zrušit filtr" onClick={() => setFilter(off)}>
      {text}
      <Icon name="close" size={12} />
    </button>
  );
  const name = filter.set && s.model.display.styles[filter.set]?.name;
  return (
    <div class="cl-chips">
      {filter.free && chip('Jen bez výkresu', 'cl-chip-free', { ...filter, free: false })}
      {filter.set && chip(`Sada ${name ?? '?'}`, 'cl-chip-set', { ...filter, set: null })}
    </div>
  );
}
