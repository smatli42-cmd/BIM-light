// Ovládací prvky panelu skříně (schválená maketa var. A): dlaždice s kresbou, názvem a vysvětlivkou, číslo
// v mm s kótou v obrázku, krokovač −/+ pro malé počty, zaškrtávátko, výběr a rozbalovač méně častých voleb.
import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { usePending } from '../kit/use-pending.ts';
import { useValueReset } from '../kit/use-value-reset.ts';
import { shownNumber, typedNumber, type NumberRule } from '../kit/typed-number.ts';

export interface TileItem<V extends string> {
  readonly v: V;
  readonly name: string;
  readonly pic: ComponentChildren;
  /** Vysvětlivka pod názvem („přes celý bok“). */
  readonly note?: string;
}

/** Mřížka dlaždic: kresba, pod ní název a vysvětlivka; vybraná má obrys a podklad akcentu. */
export function Tiles<V extends string>(p: {
  testid: string;
  label: string;
  value: V | null;
  items: readonly TileItem<V>[];
  cols?: 2 | 3;
  on: (v: V) => void;
}) {
  return (
    <div class={`cp-tiles c${p.cols ?? 3}`} role="group" aria-label={p.label} data-testid={p.testid}>
      {p.items.map((t) => (
        <button
          key={t.v}
          type="button"
          class="cp-b cp-tile"
          aria-pressed={t.v === p.value}
          data-testid={`${p.testid}-${t.v}`}
          onClick={() => p.on(t.v)}
        >
          {t.pic}
          <span class="cp-tn">{t.name}</span>
          {t.note && <span class="cp-ts">{t.note}</span>}
        </button>
      ))}
    </div>
  );
}

/** Kóta v obrázku, která patří poli (písmeno třídy `d-W`…); při psaní zesílí. */
export type DimKey = 'W' | 'H' | 'D' | 'P' | 'S' | 'R' | 'O';

/** Číslo v mm: popisek nad polem (`line` vedle něj). Enter nebo odchod z pole potvrdí, Esc vrátí. */
export function Num(p: {
  label: string;
  testid: string;
  value: number;
  on: (v: number) => void;
  dim?: DimKey;
  line?: boolean;
  unit?: string;
  /** Meze hodnoty; co je mimo, pole nevezme a řekne proč. */
  rule?: NumberRule;
  /** Pole patří víc kusům s různou hodnotou: ukáže „různé“ a zapíše každé napsané číslo. */
  mixed?: boolean;
  /** Komu hodnota patří: odmítnuté číslo nezůstane v poli, když panel ukáže jiný prvek. */
  of?: string;
}) {
  const pending = usePending(p);
  const ref = useRef<HTMLInputElement>(null);
  const tried = useRef('');
  const shown = p.mixed ? '' : shownNumber(p.value);
  const reset = () => {
    tried.current = '';
    pending.done();
    if (ref.current) ref.current.value = shown;
  };
  useValueReset(shown, pending.typing, reset);
  useEffect(() => void (tried.current && reset()), [p.of]);
  const typed = useRef('');
  const commit = (text = ref.current?.value.trim() ?? '') => {
    const own = pending.owner();
    // Nedotčené pole se nezapisuje: ukazuje míru zaokrouhlenou na setiny.
    if (!own.mixed && text === shownNumber(own.value)) return pending.done();
    if (own.mixed && !text) return reset();
    const v = typedNumber(text, own.rule);
    if (!Number.isFinite(v)) return reset();
    // Odmítnutá hodnota zůstane v poli a podruhé se stejná neposílá.
    if ((v === own.value && !own.mixed) || tried.current === text) return;
    tried.current = text;
    pending.done();
    own.on(v);
  };
  // Klik v kresbě vybere jinou věc a pole zmizí dřív, než dostane blur: rozepsané číslo se zapíše tomu, komu patří.
  useLayoutEffect(() => () => void (pending.typing() && commit(typed.current.trim())), []);
  return (
    <label class={`cp-num${p.line ? ' line' : ''}`}>
      <span>{p.label}</span>
      <span class="cp-in">
        <input
          ref={ref}
          class="cp-i"
          data-testid={p.testid}
          data-dim={p.dim}
          inputMode="numeric"
          autocomplete="off"
          defaultValue={shown}
          placeholder={p.mixed ? 'různé' : undefined}
          onInput={(e) => {
            typed.current = e.currentTarget.value;
            pending.typed();
          }}
          onBlur={() => commit()}
          onKeyDown={(e) => {
            if (e.key === 'Enter') commit();
            if (e.key === 'Escape') reset();
          }}
        />
        <i>{p.unit ?? 'mm'}</i>
      </span>
    </label>
  );
}

/** Krokovač malého počtu (přihrádky, police, zásuvky): − hodnota +, meze min / max. */
export function Step(p: {
  label: string;
  testid: string;
  value: number;
  min: number;
  max: number;
  disabled?: boolean;
  note?: string | undefined;
  on: (v: number) => void;
}) {
  const button = (by: 1 | -1, sign: string, what: string, id: string) => (
    <button
      type="button"
      class="cp-b"
      aria-label={`${p.label}: ${what}`}
      data-testid={`${p.testid}-${id}`}
      disabled={p.disabled || (by < 0 ? p.value <= p.min : p.value >= p.max)}
      onClick={() => p.on(Math.min(p.max, Math.max(p.min, p.value + by)))}
    >
      {sign}
    </button>
  );
  return (
    <div class="cp-step" title={p.note}>
      <span>{p.label}</span>
      <span class="cp-stp" data-testid={p.testid}>
        {button(-1, '−', 'ubrat', 'minus')}
        <output data-testid={`${p.testid}-value`}>{p.value}</output>
        {button(1, '+', 'přidat', 'plus')}
      </span>
    </div>
  );
}

export function Check(p: { label: string; testid: string; on: boolean; set: (v: boolean) => void }) {
  return (
    <label class="cp-chk">
      <input
        type="checkbox"
        data-testid={p.testid}
        checked={p.on}
        onChange={(e) => p.set(e.currentTarget.checked)}
      />
      {p.label}
    </label>
  );
}

/** Výběr ze seznamu přes celou šířku pod popiskem. */
export function Select(p: {
  label: string;
  testid: string;
  value: string;
  items: readonly (readonly [string, string])[];
  on: (v: string) => void;
}) {
  return (
    <label class="cp-num">
      <span>{p.label}</span>
      <select data-testid={p.testid} value={p.value} onChange={(e) => p.on(e.currentTarget.value)}>
        {p.items.map(([v, name]) => (
          <option key={v} value={v}>
            {name}
          </option>
        ))}
      </select>
    </label>
  );
}

/** Šipka: zavřeno doprava, otevřeno dolů (otočí ji aria-expanded tlačítka). */
const Chevron = () => (
  <svg class="cp-chev" viewBox="0 0 10 10" aria-hidden="true">
    <path d="M3 1l4 4-4 4" />
  </svg>
);

/** Rozbalovač méně častých voleb uvnitř skupiny („Upravit styl…“, „Rozlišit po dílcích“). */
export function More(p: { label: string; testid: string; children: ComponentChildren }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        class="cp-b cp-more"
        aria-expanded={open}
        data-testid={p.testid}
        onClick={() => setOpen(!open)}
      >
        <Chevron />
        {p.label}
      </button>
      {open && <div class="cp-moreb">{p.children}</div>}
    </>
  );
}

/** Nadpis uvnitř skupiny s krátkou poznámkou vpravo. */
export const Sub = ({ children, note }: { children: ComponentChildren; note?: string }) => (
  <h5 class="cp-sub">
    {children}
    {note && <small>{note}</small>}
  </h5>
);

export const Cap = ({ children }: { children: ComponentChildren }) => <p class="cp-cap">{children}</p>;
