// Stavebnice info boxu R5 (schválená maketa var. A): hlavička s ikonou, skupina (řádek = tlačítko s názvem
// a souhrnem, šipka; otevření si pamatuje obrazovka), řádek pole, štítek a řádek-odkaz.
import type { ComponentChildren } from 'preact';
import type { Session } from '../../session/session.ts';
import { Icon } from '../icons/Icon.tsx';
import type { IconName } from '../icons/paths.ts';
import '../../styles/infopanel.css';

/** Otevřené skupiny; výchozí podle makety: Pohled, Co jde vybrat, List a Okraje. */
const DEFAULT_OPEN = [
  'pohled',
  'rez-kusu',
  'zaklady',
  'zaklad-rez',
  'popis-zaklady',
  'vyber',
  'list',
  'okr',
  'kresba',
  'raz-vel',
  'pop-obsah',
  'pop-tvar',
  'pop-typ',
  'pop-poloha',
  'ter-podklad',
  'ter-3d',
  'ter-vrstevnice',
  'ter-rez',
  'ter-koty',
  'sit-podklady',
  'sit-site',
  'sit-pripojky',
  'sit-pripojka',
  'sit-cislo',
  'sit-podklad',
  'sit-vztah',
  'sit-predvolba',
  'sit-zapnute',
  'sit-sloupce',
  'sit-vlastnik',
  'sit-ochrany',
];
const opened = new WeakMap<Session, Set<string>>();

function openSet(s: Session): Set<string> {
  let o = opened.get(s);
  if (!o) {
    o = new Set(DEFAULT_OPEN);
    opened.set(s, o);
  }
  return o;
}

export const isGroupOpen = (s: Session, key: string): boolean => openSet(s).has(key);

export function toggleGroup(s: Session, key: string) {
  const o = openSet(s);
  if (o.has(key)) o.delete(key);
  else o.add(key);
  s.changed();
}

/** Hlavička: ikona druhu, název, podnadpis; `children` = tlačítko pod názvem (← Pracovní okno). */
export function InfoHead(p: {
  icon: IconName;
  title: string;
  sub: string;
  /** Nabídka ⋯ vpravo. */
  more?: ComponentChildren;
  children?: ComponentChildren;
}) {
  return (
    <div class="ib5-head" data-testid="infobox-head">
      <div>
        <span class="ib5-hi">
          <Icon name={p.icon} size={24} />
        </span>
        <div>
          <h4 data-testid="infobox-title">{p.title}</h4>
          <small data-testid="infobox-sub" title={p.sub}>
            {p.sub}
          </small>
        </div>
        {p.more}
      </div>
      {p.children}
    </div>
  );
}

/** Skupina: řádek s ikonou, názvem a souhrnem; klik ji otevře / zavře. */
export function Group(p: {
  s: Session;
  k: string;
  icon: IconName;
  title: string;
  sum: string;
  children: ComponentChildren;
}) {
  const open = isGroupOpen(p.s, p.k);
  return (
    <section class={open ? 'open' : ''} data-testid={`ib-group-${p.k}`}>
      <button
        type="button"
        class="ib5-gh"
        aria-expanded={open}
        data-testid={`ib-group-${p.k}-head`}
        onClick={() => toggleGroup(p.s, p.k)}
      >
        <span class="ib5-gi">
          <Icon name={p.icon} size={24} />
        </span>
        <span class="ib5-gt">
          <b>{p.title}</b>
          <small data-testid={`ib-group-${p.k}-sum`} title={p.sum}>
            {p.sum}
          </small>
        </span>
        <svg class="ib5-chev" viewBox="0 0 10 10" aria-hidden="true">
          <path d="M3 1l4 4-4 4" />
        </svg>
      </button>
      {open && <div class="ib5-gb">{p.children}</div>}
    </section>
  );
}

export const Groups = ({ children }: { children: ComponentChildren }) => (
  <div class="ib5-acc">{children}</div>
);

/** Řádek pole: popisek vlevo, pole vpravo. */
export function Row({ label, children }: { label: string; children: ComponentChildren }) {
  return (
    <label class="ib5-row">
      <span>{label}</span>
      {children}
    </label>
  );
}

/** Štítek, který se zapíná a vypíná. */
export function Chip(p: {
  on: boolean;
  icon?: IconName;
  testid: string;
  disabled?: boolean;
  set: (v: boolean) => void;
  children: ComponentChildren;
}) {
  return (
    <button
      type="button"
      class="ib5-chip"
      aria-pressed={p.on}
      disabled={p.disabled}
      data-testid={p.testid}
      onClick={() => p.set(!p.on)}
    >
      {p.icon && <Icon name={p.icon} size={18} />}
      {p.children}
    </button>
  );
}

export const Chips = ({ children }: { children: ComponentChildren }) => (
  <div class="ib5-chips">{children}</div>
);

/** Řádek-odkaz: ikona a text; klik spustí akci. */
export function Link(p: {
  icon: IconName;
  testid: string;
  title?: string;
  current?: boolean;
  onClick: () => void;
  children: ComponentChildren;
}) {
  return (
    <button
      type="button"
      class="ib5-link"
      data-testid={p.testid}
      title={p.title}
      aria-current={p.current}
      onClick={p.onClick}
    >
      <Icon name={p.icon} size={18} />
      {p.children}
    </button>
  );
}
