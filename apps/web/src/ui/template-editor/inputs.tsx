// Obyčejná pole panelu šablony (název, rozsah, výběr): Enter nebo odchod z pole potvrdí, Esc vrátí. Pole míry se
// vzorcem je FormulaField.tsx.
import type { ComponentChildren } from 'preact';
import { useRef } from 'preact/hooks';
import { useValueReset } from '../kit/use-value-reset.ts';
import { typedNumber } from '../kit/typed-number.ts';

interface TextProps {
  readonly value: string;
  readonly testid: string;
  readonly label: string;
  readonly unit?: string;
  readonly placeholder?: string;
  readonly on: (v: string) => void;
}

/** Textové pole; odmítnutá hodnota se vrátí při dalším překreslení. */
export function TextInput(p: TextProps) {
  const ref = useRef<HTMLInputElement>(null);
  // Aktuální hodnota: po Enteru se pole vrací až po překreslení a hodnota z minulého by přepsala nové číslo.
  const shown = useRef(p.value);
  shown.current = p.value;
  const reset = () => void (ref.current && (ref.current.value = shown.current));
  const last = useRef(p.value);
  const typing = () => {
    const text = ref.current?.value ?? p.value;
    const was = last.current;
    last.current = p.value;
    return text !== was && text !== p.value;
  };
  useValueReset(p.value, typing, reset);
  // Hodnota z pole samotného: panel ho mohl mezitím odebrat a `ref` už je prázdný (prázdno by zrušilo mez míry).
  const commit = (el: HTMLInputElement) => {
    const v = el.value.trim();
    if (v !== p.value) p.on(v);
    // Příkaz hodnotu nevzal (nebo ji upravil) – pole ukáže, co platí.
    queueMicrotask(reset);
  };
  return (
    <span class={`tpl-unit${p.unit ? ' has' : ''}`}>
      <input
        ref={ref}
        class={`tpl-fi${p.unit === undefined ? '' : ' num'}`}
        data-testid={p.testid}
        aria-label={p.label}
        autocomplete="off"
        placeholder={p.placeholder}
        defaultValue={p.value}
        onBlur={(e) => commit(e.currentTarget)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') commit(e.currentTarget);
          else if (e.key === 'Escape') reset();
          else return;
          e.stopPropagation();
        }}
      />
      {p.unit && <u>{p.unit}</u>}
    </span>
  );
}

/** Číslo; prázdné nebo „–“ = null (mez nebo krok se zruší), když to pole dovolí. */
export function NumberInput(p: {
  readonly value: number | null;
  readonly testid: string;
  readonly label: string;
  readonly unit?: string;
  readonly empty?: boolean;
  readonly on: (v: number | null) => void;
}) {
  const shown = p.value === null ? '–' : String(p.value).replace('.', ',');
  const read = (v: string) => {
    if (p.empty && (v === '' || v === '–' || v === '-')) return p.on(null);
    const n = typedNumber(v);
    if (Number.isFinite(n)) p.on(n);
  };
  return <TextInput value={shown} testid={p.testid} label={p.label} unit={p.unit ?? ''} on={read} />;
}

export function Labeled({ label, children }: { label: string; children: ComponentChildren }) {
  return (
    <label class="tpl-lab">
      <span>{label}</span>
      {children}
    </label>
  );
}

/** Řádek popisek – prvek (Jednotka, Funkce, V půdorysu). */
export function Row({ label, children }: { label: string; children: ComponentChildren }) {
  return (
    <div class="tpl-row">
      <span>{label}</span>
      {children}
    </div>
  );
}

export function Pick(p: {
  readonly value: string;
  readonly testid: string;
  readonly label: string;
  readonly items: readonly (readonly [string, string])[];
  readonly on: (v: string) => void;
}) {
  return (
    <select
      class="tpl-sel"
      data-testid={p.testid}
      aria-label={p.label}
      value={p.value}
      onChange={(e) => p.on(e.currentTarget.value)}
    >
      {p.items.map(([v, name]) => (
        <option key={v} value={v}>
          {name}
        </option>
      ))}
    </select>
  );
}

/** Přepínač přes celou šířku (Vždy / Jen když…, Ne / Do šířky / Do hloubky). */
export function Segments(p: {
  readonly value: string;
  readonly testid: string;
  readonly label: string;
  readonly items: readonly (readonly [string, string])[];
  readonly on: (v: string) => void;
}) {
  return (
    <div class="tpl-seg" role="group" aria-label={p.label} data-testid={p.testid}>
      {p.items.map(([v, name]) => (
        <button
          key={v}
          type="button"
          aria-pressed={v === p.value}
          data-testid={`${p.testid}-${v}`}
          onClick={() => v !== p.value && p.on(v)}
        >
          {name}
        </button>
      ))}
    </div>
  );
}
