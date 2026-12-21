// Společné díly okna Knihovna (maketa docs/maketa-znacky-2d.md kap. 1; Z2): hledání, oddíl s kategoriemi,
// řádek kategorie, mřížka dlaždic, dlaždice s ⋯, přepínač velikosti a segment zdroje. Karta Značky 2D
// je první uživatel, nábytek (Moje atypy) se sem přesune v další etapě.
import type { ComponentChildren } from 'preact';
import { Icon } from '../icons/Icon.tsx';
import type { IconName } from '../icons/paths.ts';

export function SearchBox(p: {
  value: string;
  placeholder: string;
  testid: string;
  onInput: (v: string) => void;
}) {
  return (
    <label class="lib-search">
      <Icon name="search" size={16} />
      <input
        type="search"
        value={p.value}
        placeholder={p.placeholder}
        data-testid={p.testid}
        onInput={(e) => p.onInput((e.target as HTMLInputElement).value)}
      />
    </label>
  );
}

/** Řádek kategorie (2,5 rem): název + počet; vybraný = podklad akcentu a tučný text akcentu. */
export function CategoryRow(p: {
  name: string;
  count: number;
  selected: boolean;
  testid: string;
  icon?: IconName;
  onClick: () => void;
  menu?: ComponentChildren;
  /** Kategorie, na kterou jde přetáhnout dlaždici (přesun položky, A5b-2). */
  drop?: string;
}) {
  return (
    <div class={`lib-cat${p.selected ? ' sel' : ''}`} data-drop-cat={p.drop}>
      <button
        type="button"
        class="lib-cat-btn"
        data-testid={p.testid}
        aria-pressed={p.selected}
        onClick={p.onClick}
      >
        {p.icon && <Icon name={p.icon} size={16} />}
        <span class="lib-cat-name">{p.name}</span>
        <span class="lib-count">{p.count}</span>
      </button>
      {p.menu}
    </div>
  );
}

/** Oddíl v levém sloupci: záhlaví (ikona, tučný název, popis, počet) a pod ním kategorie. */
export function SideSection(p: {
  icon: IconName;
  name: string;
  note: string;
  count: number;
  selected: boolean;
  testid: string;
  onClick: () => void;
  children: ComponentChildren;
}) {
  return (
    <section class={`lib-sec${p.selected ? ' sel' : ''}`} data-testid={p.testid}>
      <button type="button" class="lib-sec-head" aria-pressed={p.selected} onClick={p.onClick}>
        <span class="lib-sec-ic">
          <Icon name={p.icon} size={18} />
        </span>
        <span class="lib-sec-text">
          <strong>{p.name}</strong>
          <span class="muted">{p.note}</span>
        </span>
        <span class="lib-count">{p.count}</span>
      </button>
      <div class="lib-sec-body">{p.children}</div>
    </section>
  );
}

/** Mřížka dlaždic: malé 5 / 7 ve sloupci, velké 3 / 5 (1366 / 1920 px). */
export function TileGrid(p: { large: boolean; testid: string; children: ComponentChildren }) {
  return (
    <div class={`lib-grid${p.large ? ' large' : ''}`} data-testid={p.testid}>
      {p.children}
    </div>
  );
}

/** Dlaždice: náhled 4 : 3, tučný název, řádek velikost · zdroj, ⋯ vpravo nahoře (vždy vidět). */
export function Tile(p: {
  name: string;
  size: string;
  source: ComponentChildren;
  selected: boolean;
  testid: string;
  preview: ComponentChildren;
  menu: ComponentChildren;
  onPointerDown: (e: PointerEvent) => void;
  onContextMenu: (e: MouseEvent) => void;
}) {
  return (
    <div
      class={`lib-tile${p.selected ? ' sel' : ''}`}
      data-testid={p.testid}
      title={p.name}
      onPointerDown={p.onPointerDown}
      onContextMenu={p.onContextMenu}
    >
      <div class="lib-prev">{p.preview}</div>
      <div class="lib-tile-name">{p.name}</div>
      <div class="lib-tile-meta">
        <span>{p.size}</span>
        {p.source}
      </div>
      <div class="lib-tile-menu" onPointerDown={(e) => e.stopPropagation()}>
        {p.menu}
      </div>
    </div>
  );
}

/** Segment (Vše · Vestavěné · Projekt · Kancelář) a přepínač velikosti dlaždic. */
export function Segment<T extends string>(p: {
  value: T;
  items: readonly (readonly [T, ComponentChildren, string])[];
  testid: string;
  onChange: (v: T) => void;
}) {
  return (
    <div class="lib-seg" role="group" data-testid={p.testid}>
      {p.items.map(([v, label, title]) => (
        <button
          key={v}
          type="button"
          title={title}
          aria-pressed={p.value === v}
          data-testid={`${p.testid}-${v}`}
          onClick={() => p.onChange(v)}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
