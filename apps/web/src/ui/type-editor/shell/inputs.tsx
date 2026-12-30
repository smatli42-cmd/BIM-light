// Pole kostry Editoru typů, která panel trámů nemá: text, zaškrtávátko, obrázkové dlaždice, výběr s vlastní
// hodnotou a barva. Řádek nese klíče míry a pohled (field-picture/parts.tsx FieldRef).
import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import { Icon } from '../../icons/Icon.tsx';
import { Popover } from '../../kit/Popover.tsx';
import type { FieldRef, Option } from '../../field-picture/parts.tsx';
import { svgHtml } from '../../kit/svg-html.ts';

/** Text: zapíše se po Enter nebo opuštění pole, Esc vrátí; odmítnutá hodnota se vrátí na uloženou. */
export function TextField(p: {
  testid: string;
  value: string;
  label?: string;
  placeholder?: string;
  class?: string;
  autofocus?: boolean;
  onSet: (v: string) => void;
  /** Odchod z pole nebo Esc: pole otevřené jen k napsání se zase zavře. */
  onLeave?: () => void;
}) {
  return (
    <input
      type="text"
      class={`fp-text ${p.class ?? ''}`}
      aria-label={p.label}
      placeholder={p.placeholder}
      data-testid={p.testid}
      autocomplete="off"
      autofocus={p.autofocus}
      value={p.value}
      onInput={({ currentTarget: el }) => el.toggleAttribute('data-typing', el.value !== p.value)}
      onChange={(e) => {
        const el = e.currentTarget;
        el.removeAttribute('data-typing');
        if (el.value !== p.value) p.onSet(el.value);
        // Příkaz změnu odmítl (stejné props se nepřekreslí): ukázat, co platí.
        requestAnimationFrame(() => el.isConnected && el !== document.activeElement && (el.value = p.value));
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur();
        if (e.key !== 'Escape' || (e.currentTarget.value === p.value && !p.onLeave)) return;
        e.stopPropagation();
        e.currentTarget.value = p.value;
        e.currentTarget.removeAttribute('data-typing');
        p.onLeave?.();
      }}
      onBlur={() => p.onLeave?.()}
    />
  );
}

export function Check(
  p: FieldRef & {
    testid: string;
    label: string;
    on: boolean;
    disabled?: boolean;
    onSet: (on: boolean) => void;
  },
) {
  return (
    <label class="fp-check" data-k={p.k} data-v={p.v}>
      <input
        type="checkbox"
        data-testid={p.testid}
        checked={p.on}
        disabled={p.disabled}
        onChange={(e) => p.onSet(e.currentTarget.checked)}
      />
      {p.label}
    </label>
  );
}

/** Volba; `off` = zatím nejde vybrat (šedě), text = proč. */
export type Tile = readonly [value: string, label: string, svg: string, off?: boolean | string];

/** Skupina obrázkových voleb: klik na dlaždici volbu nastaví. */
export function Tiles(
  p: FieldRef & {
    label: string;
    testid: string;
    cols: number;
    items: readonly Tile[];
    value: string;
    onPick: (v: string) => void;
  },
) {
  return (
    <div class="fp-tiles" data-k={p.k} data-v={p.v} role="group" aria-label={p.label}>
      <span class="fp-tiles-label">{p.label}</span>
      <div class="fp-tiles-grid" style={{ '--cols': p.cols }}>
        {p.items.map(([v, label, svg, off]) => (
          <TileButton
            key={v}
            testid={`${p.testid}-${v}`}
            on={v === p.value}
            label={label}
            svg={svg}
            disabled={!!off}
            {...(typeof off === 'string' ? { title: off } : {})}
            onClick={() => v !== p.value && p.onPick(v)}
          />
        ))}
      </div>
    </div>
  );
}

export function TileButton(p: {
  testid: string;
  on?: boolean;
  label: string;
  svg: string;
  title?: string;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      class="fp-tile"
      disabled={p.disabled}
      aria-pressed={p.on ?? false}
      data-testid={p.testid}
      title={p.title ?? p.label}
      onClick={p.onClick}
    >
      <span class="fp-tile-pic" dangerouslySetInnerHTML={svgHtml(p.svg)} />
      <span class="fp-tile-name">{p.label}</span>
    </button>
  );
}

const OTHER = '#jine';

/** Výběr z nabídky s možností napsat vlastní hodnotu (materiál rámu, rozměrový kód). */
export function PickOrText(p: {
  testid: string;
  value: string;
  options: readonly Option[];
  other: string;
  onPick: (v: string) => void;
}) {
  const [typing, setTyping] = useState(false);
  if (typing)
    return (
      <TextField
        testid={`${p.testid}-text`}
        value={p.value}
        autofocus
        onSet={(v) => (setTyping(false), p.onPick(v))}
        onLeave={() => setTyping(false)}
      />
    );
  const known = p.options.some(([v]) => v === p.value);
  return (
    <select
      class="fp-select"
      data-testid={p.testid}
      value={p.value}
      onChange={(e) => {
        const v = e.currentTarget.value;
        if (v === OTHER) setTyping(true);
        else p.onPick(v);
      }}
    >
      {!known && <option value={p.value}>{p.value || '—'}</option>}
      {p.options.map(([v, label]) => (
        <option key={v} value={v}>
          {label}
        </option>
      ))}
      <option value={OTHER}>{p.other}</option>
    </select>
  );
}

const Swatch = ({ color }: { color: string }) => <span class="fp-swatch" style={{ background: color }} />;

function OwnColor(p: { testid: string; value: string; onPick: (v: string) => void }) {
  return (
    <label class="menu-item">
      <Icon name="pen" size={16} />
      <span>Jiná barva…</span>
      <input
        type="color"
        data-testid={p.testid}
        value={p.value}
        onChange={(e) => p.onPick(e.currentTarget.value)}
      />
    </label>
  );
}

/** Barva: pojmenované odstíny a vlastní barva. */
export function ColorPick(p: {
  testid: string;
  value: string;
  options: readonly Option[];
  onPick: (v: string) => void;
}) {
  const name = (v: string): ComponentChildren =>
    p.options.find(([c]) => c.toLowerCase() === v.toLowerCase())?.[1] ?? v;
  return (
    <Popover
      class="fp-pick"
      testid={p.testid}
      right
      panelClass="ts-colors"
      button={
        <>
          <Swatch color={p.value} />
          <span>{name(p.value)}</span>
        </>
      }
    >
      {(close) => (
        <>
          {p.options.map(([c, label]) => (
            <button
              key={c}
              type="button"
              class="menu-item"
              role="menuitemradio"
              aria-checked={c.toLowerCase() === p.value.toLowerCase()}
              data-testid={`${p.testid}-${c.slice(1)}`}
              onClick={() => (close(), p.onPick(c))}
            >
              <Swatch color={c} />
              <span>{label}</span>
            </button>
          ))}
          <OwnColor testid={`${p.testid}-custom`} value={p.value} onPick={p.onPick} />
        </>
      )}
    </Popover>
  );
}
