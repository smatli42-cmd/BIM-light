// Společné díly povrchů, úprav povrchů, materiálů a popisek v kostře okna (docs/maketa-editor-typu-ostatni.md 2.8–2.10):
// nabídka ⋯ (smazat s náhradou, vyčistit), seznam „Ukázat kde“, barva jedním klikem a karta povrchu.
import {
  appearanceUsages,
  findAppearance,
  searchAppearances,
  type Appearance,
  type Model,
} from '@bim-light/core';
import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import type { Session } from '../../../session/session.ts';
import { Btn, Pick, type Option } from '../../field-picture/parts.tsx';
import { Icon } from '../../icons/Icon.tsx';
import type { IconName } from '../../icons/paths.ts';
import { Popover } from '../../kit/Popover.tsx';
import { AppearanceTree } from '../../materials/AppearanceTree.tsx';
import { appearanceLook, lookThumb } from '../../surface-picture/index.ts';
import { svgHtml } from '../../kit/svg-html.ts';

/** „1 místnost“, „3 místnosti“, „6 místností“. */
export const counted = (n: number, [one, few, many]: readonly [string, string, string]): string =>
  `${n} ${n === 1 ? one : n > 1 && n < 5 ? few : many}`;

export const openType = (s: Session, id: string | undefined): void => {
  if (id === undefined) return;
  s.typeEditor = id;
  s.changed();
};

export function MenuItem(p: {
  testid: string;
  icon: IconName;
  label: string;
  note?: string | undefined;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      class="menu-item"
      role="menuitem"
      data-testid={p.testid}
      disabled={p.disabled}
      onClick={p.onClick}
    >
      <Icon name={p.icon} size={16} />
      <span>
        {p.label}
        {p.note && <small>{p.note}</small>}
      </span>
    </button>
  );
}

/** Použitý typ jde smazat jen s náhradou. */
export function ReplaceBox(p: {
  who: string;
  options: readonly Option[];
  /** Předvybraná náhrada; jinak první. */
  initial?: string;
  none: string;
  onDelete: (by: string) => void;
}) {
  const [to, setTo] = useState(p.initial ?? p.options[0]?.[0] ?? '');
  if (!p.options.length) return <p class="lt-note">{p.none}</p>;
  return (
    <div class="lt-replace" data-testid="type-replace">
      <span>{p.who} Smazat a dát místo toho:</span>
      <Pick testid="type-replacement" value={to} options={p.options} onPick={setTo} />
      <Btn testid="type-delete-replace" kind="danger" onClick={() => p.onDelete(to)}>
        <Icon name="trash" size={15} />
        Nahradit a smazat
      </Btn>
    </div>
  );
}

export const PurgeItem = (p: { label: string; unused: number; all: number; onClick: () => void }) => (
  <MenuItem
    testid="type-purge"
    icon="brush"
    label={p.label}
    note={p.unused ? `smaže ${p.unused} z ${p.all}` : 'všechny jsou použité'}
    disabled={!p.unused}
    onClick={p.onClick}
  />
);

export interface UseItem {
  readonly id: string;
  readonly name: string;
  readonly kind: string;
  /** Otevře nebo vybere; bez něj je řádek jen ke čtení. */
  readonly onOpen?: (() => void) | undefined;
}

export const UseRows = ({ items, onPick }: { items: readonly UseItem[]; onPick?: () => void }) => (
  <div class="st-uses" data-testid="type-uses">
    {items.map((x) => (
      <button
        key={x.id}
        type="button"
        class="menu-item"
        disabled={!x.onOpen}
        data-testid={`type-use-${x.id}`}
        onClick={() => (onPick?.(), x.onOpen?.())}
      >
        <span />
        <span>{x.name}</span>
        <small>{x.kind}</small>
      </button>
    ))}
  </div>
);

/** „Ukázat kde“: seznam, kdo povrch nebo materiál používá; klik ho otevře. */
export const ShowWhere = ({ items }: { items: readonly UseItem[] }) => (
  <Popover class="fp-btn" testid="type-where" right panelClass="st-where" button="Ukázat kde">
    {(close) => <UseRows items={items} onPick={close} />}
  </Popover>
);

/** Barva jedním klikem: vzorek a kód. */
export function ColorField(p: { testid: string; label: string; value: string; onPick: (v: string) => void }) {
  return (
    <label class="fp-pick st-color">
      <span class="fp-swatch" style={{ background: p.value }} />
      <span>{p.value}</span>
      <input
        type="color"
        aria-label={p.label}
        data-testid={p.testid}
        value={p.value}
        onChange={(e) => p.onPick(e.currentTarget.value)}
      />
    </label>
  );
}

const Thumb = ({ m, a }: { m: Model; a: Appearance }) => (
  <span class="st-thumb" dangerouslySetInnerHTML={svgHtml(lookThumb(appearanceLook(m, a)))} />
);

/** Hledání a strom povrchů v kartě. */
function LookTree(p: {
  s: Session;
  value: string | null;
  none?: string;
  onPick: (id: string | null) => void;
}) {
  const [q, setQ] = useState('');
  return (
    <div class="st-tree">
      <input
        type="search"
        class="fp-text"
        placeholder="Cihla, dub, RAL…"
        data-testid="look-search"
        data-typing={q ? '' : undefined}
        value={q}
        onInput={(e) => setQ(e.currentTarget.value)}
      />
      {p.none && (
        <button type="button" class="appearance-item" data-testid="look-none" onClick={() => p.onPick(null)}>
          {p.none}
        </button>
      )}
      <AppearanceTree
        list={searchAppearances(p.s.model.display, q)}
        open={!!q}
        value={p.value}
        pick={p.onPick}
      />
    </div>
  );
}

/** Kdo povrch sdílí: „používají 2 úpravy“, jinak kategorie nebo „jen tady“. */
function sharedBy(m: Model, id: string): string {
  const u = appearanceUsages(m).get(id);
  const list = [
    u?.materials && counted(u.materials, ['materiál', 'materiály', 'materiálů']),
    u?.types && counted(u.types, ['úprava', 'úpravy', 'úprav']),
    u?.faces && counted(u.faces, ['plocha', 'plochy', 'ploch']),
  ].filter(Boolean);
  if (!list.length) return 'zatím nepoužitý';
  return `${/^[2-4]\s/.test(String(list[0])) ? 'používají' : 'používá'} ${list.join(', ')}`;
}

/** Karta povrchu s miniaturou; klik otevře výběr z knihovny. */
export function LookCard(p: {
  s: Session;
  value: string | null;
  /** Text karty bez povrchu a volby „bez povrchu“ ve výběru. */
  empty: string;
  none?: string;
  onPick: (id: string | null) => void;
}) {
  const m = p.s.model;
  const a = p.value ? findAppearance(m.display, p.value) : undefined;
  return (
    <div class="fp-row st-look" data-k="col" data-v="d3">
      <Popover
        class="st-card"
        testid="look-card"
        panelClass="ts-pop st-pick"
        card
        right
        button={
          <>
            {a ? <Thumb m={m} a={a} /> : <span class="st-thumb" />}
            <span>
              <b>{a?.name ?? p.empty}</b>
              <small>{a ? sharedBy(m, a.id) : 'barva materiálu'}</small>
            </span>
            <Icon name="chevron-down" size={12} />
          </>
        }
      >
        {(close) => (
          <LookTree
            s={p.s}
            value={a?.id ?? null}
            {...(p.none ? { none: p.none } : {})}
            onPick={(id) => (close(), p.onPick(id))}
          />
        )}
      </Popover>
    </div>
  );
}

export const Acts = ({ children }: { children: ComponentChildren }) => <div class="st-acts">{children}</div>;
