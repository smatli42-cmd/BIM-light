// Ovládací prvky panelu skříně R7 A (příručka vzhledu 5–6): dlaždice s obrázkem a názvem (volba jedné
// z možností, aria-pressed), řádek pole s jednotkou, krokovač −/+ pro malé počty a rozbalovač „více“.
import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import { NumberInput } from '../NumberInput.tsx';

export interface TileItem<V extends string> {
  readonly v: V;
  readonly name: string;
  readonly pic: ComponentChildren;
  readonly note?: string;
}

/** Mřížka dlaždic: obrázek nad názvem, vybraná má obrys a podklad akcentu. */
export function Tiles<V extends string>(p: {
  testid: string;
  value: V | null;
  items: readonly TileItem<V>[];
  cols?: 2 | 3;
  on: (v: V) => void;
}) {
  return (
    <div class={`cp-tiles c${p.cols ?? 3}`} role="radiogroup" data-testid={p.testid}>
      {p.items.map((t) => (
        <button
          key={t.v}
          type="button"
          class="cp-tile"
          role="radio"
          aria-checked={t.v === p.value}
          aria-pressed={t.v === p.value}
          data-testid={`${p.testid}-${t.v}`}
          title={t.note}
          onClick={() => p.on(t.v)}
        >
          {t.pic}
          <span>{t.name}</span>
        </button>
      ))}
    </div>
  );
}

/** Řádek pole: popisek, číslo a jednotka (mřížka .field-row ze stavebnice). */
export function NumRow(p: {
  label: string;
  testid: string;
  value: number;
  on: (v: number) => void;
  unit?: string;
}) {
  return (
    <label class="field-row">
      <span>{p.label}</span>
      <NumberInput testid={p.testid} value={p.value} onSet={p.on} />
      <span class="cp-unit">{p.unit ?? 'mm'}</span>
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
  const set = (v: number) => p.on(Math.min(p.max, Math.max(p.min, v)));
  return (
    <div class="field-row" title={p.note}>
      <span>{p.label}</span>
      <span class="cp-step" data-testid={p.testid}>
        <button
          type="button"
          class="btn btn-sm"
          aria-label={`${p.label} – ubrat`}
          data-testid={`${p.testid}-minus`}
          disabled={p.disabled || p.value <= p.min}
          onClick={() => set(p.value - 1)}
        >
          −
        </button>
        <output data-testid={`${p.testid}-value`}>{p.value}</output>
        <button
          type="button"
          class="btn btn-sm"
          aria-label={`${p.label} – přidat`}
          data-testid={`${p.testid}-plus`}
          disabled={p.disabled || p.value >= p.max}
          onClick={() => set(p.value + 1)}
        >
          +
        </button>
      </span>
      <span />
    </div>
  );
}

/** Rozbalovač méně častých voleb uvnitř skupiny („Upravit styl…“, „Rozlišit po dílcích“). */
export function More(p: { label: string; testid: string; children: ComponentChildren }) {
  const [open, setOpen] = useState(false);
  return (
    <div class="cp-more">
      <button
        type="button"
        class="btn-link"
        aria-expanded={open}
        data-testid={p.testid}
        onClick={() => setOpen(!open)}
      >
        {open ? '▾' : '▸'} {p.label}
      </button>
      {open && <div class="cp-more-body">{p.children}</div>}
    </div>
  );
}

export const Hint = ({ children }: { children: ComponentChildren }) => <p class="hint">{children}</p>;
