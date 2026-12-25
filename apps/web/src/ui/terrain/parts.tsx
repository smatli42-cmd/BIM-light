// Drobné prvky průvodce a info boxu terénu podle makety: poznámka s ikonou, zaškrtávač, hodnota, číslo s jednotkou.
import type { ComponentChildren } from 'preact';
import { useRef, useState } from 'preact/hooks';
import { Icon } from '../icons/Icon.tsx';
import { useValueReset } from '../kit/use-value-reset.ts';
import type { IconName } from '../icons/paths.ts';

export function Note(p: { kind?: 'ok' | 'warn' | 'bad'; icon: IconName; children: ComponentChildren }) {
  return (
    <div class={`tw-note${p.kind ? ` ${p.kind}` : ''}`}>
      <Icon name={p.icon} size={15} />
      <span>{p.children}</span>
    </div>
  );
}

export function Check(p: {
  on: boolean;
  testid: string;
  disabled?: boolean;
  title?: string;
  set: (on: boolean) => void;
  children: ComponentChildren;
}) {
  return (
    <label class="tw-check" title={p.title}>
      <input
        type="checkbox"
        checked={p.on}
        disabled={p.disabled}
        data-testid={p.testid}
        onChange={(e) => p.set(e.currentTarget.checked)}
      />
      {p.children}
    </label>
  );
}

export function Value(p: { label: string; testid?: string; children: ComponentChildren }) {
  return (
    <div class="tw-value">
      <span>{p.label}</span>
      <b data-testid={p.testid}>{p.children}</b>
    </div>
  );
}

export const cz = (v: number, d: number) =>
  v.toLocaleString('cs-CZ', { minimumFractionDigits: d, maximumFractionDigits: d });

/** „250,2“ nebo „250.2“ → číslo; jiný text null. */
export function readNumber(text: string): number | null {
  const t = text
    .replace(/[\s\u00a0]/g, '')
    .replace(',', '.')
    .replace('−', '-');
  return /^-?\d+(\.\d+)?$/.test(t) ? Number(t) : null;
}

/** Metry na tři místa (nebo `digits`); potvrdí Enter nebo opuštění pole, nesmysl vrátí původní hodnotu. */
export function Meters(p: {
  value: number;
  testid: string;
  label: string;
  digits?: number;
  /** Jednotka za číslem; chybí = m. */
  unit?: string;
  set: (m: number) => void;
}) {
  const show = (v: number) => cz(v, p.digits ?? 3);
  const [text, setText] = useState(show(p.value));
  const last = useRef(p.value);
  const typing = () => {
    const was = last.current;
    last.current = p.value;
    return text !== show(was) && text !== show(p.value);
  };
  useValueReset(p.value, typing, () => setText(show(p.value)));
  const cancelled = useRef(false);
  const commit = () => {
    const v = cancelled.current ? null : readNumber(text);
    cancelled.current = false;
    if (v === null || v === p.value) setText(show(p.value));
    else p.set(v);
  };
  return (
    <span class="tw-meters">
      <input
        type="text"
        inputMode="decimal"
        aria-label={p.label}
        data-testid={p.testid}
        value={text}
        onInput={(e) => setText(e.currentTarget.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur();
          if (e.key !== 'Escape') return;
          // Esc jen vrátí hodnotu; okno ani výběr nezavře.
          e.stopPropagation();
          cancelled.current = true;
          e.currentTarget.blur();
        }}
      />
      <u>{p.unit ?? 'm'}</u>
    </span>
  );
}
