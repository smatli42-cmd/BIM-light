// Drobné díly okna editoru popisek: řádek pole, přepínač, krokovač, výběr barvy.
import type { ComponentChildren } from 'preact';
import { LINE_PALETTE } from '../infobox/LineLook.tsx';
import { num } from './texts.ts';
import { Input } from '../kit/Input.tsx';
import { typedNumber } from '../kit/typed-number.ts';
import { slovo } from '../../session/sada-okna.ts';

/** Řádek pole: popisek vlevo, ovládání vpravo (stejný jako v info boxu R5). */
export const Field = ({ label, children }: { label: string; children: ComponentChildren }) => (
  <div class="ib5-row le-field">
    <span>{label}</span>
    {children}
  </div>
);

/** Přepínač několika hodnot. */
export function Seg<T extends string>(p: {
  value: T;
  options: readonly (readonly [T, string])[];
  testid: string;
  on: (v: T) => void;
}) {
  return (
    <span class="seg" data-testid={p.testid}>
      {p.options.map(([v, label]) => (
        <button
          key={v}
          type="button"
          aria-pressed={v === p.value}
          data-testid={`${p.testid}-${v}`}
          onClick={() => v !== p.value && p.on(v)}
        >
          {label}
        </button>
      ))}
    </span>
  );
}

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

/** Číslo s tlačítky − a +; jde i napsat. */
export function Stepper(p: {
  value: number;
  min: number;
  max: number;
  step: number;
  testid: string;
  label: string;
  /** Zápis hodnoty; výchozí na jedno desetinné místo. */
  show?: (v: number) => string;
  on: (v: number) => void;
}) {
  const { value, min, max, step, show = num } = p;
  const go = (d: number) => {
    // Další násobek kroku: z 9,6 je + 10, ne 10,1.
    const next = d > 0 ? Math.floor(value / step + 1e-6) + 1 : Math.ceil(value / step - 1e-6) - 1;
    p.on(clamp(next * step, min, max));
  };
  return (
    <span class="le-step">
      <button
        type="button"
        aria-label={`${p.label}: méně`}
        disabled={value <= min}
        data-testid={`${p.testid}-minus`}
        onClick={() => go(-1)}
      >
        −
      </button>
      <Input
        type="text"
        inputMode="decimal"
        aria-label={p.label}
        data-testid={p.testid}
        value={show(value)}
        onChange={(e) => {
          const v = typedNumber(e.currentTarget.value, { min, max });
          const ok = Number.isFinite(v);
          e.currentTarget.value = show(ok ? v : value);
          if (ok && v !== value) p.on(v);
        }}
      />
      <button
        type="button"
        aria-label={`${p.label}: více`}
        disabled={value >= max}
        data-testid={`${p.testid}-plus`}
        onClick={() => go(1)}
      >
        +
      </button>
    </span>
  );
}

/** Barva: podle stylu, z palety čar, nebo vlastní. */
export function ColorField(p: { value: string | null; testid: string; on: (v: string | null) => void }) {
  const named = LINE_PALETTE.filter((c) => c.color);
  const own = p.value !== null && !named.some((c) => c.color === p.value);
  return (
    <span class="le-inline">
      <select
        class={p.value === null ? 'le-inherit' : ''}
        data-testid={p.testid}
        value={own ? 'own' : (p.value ?? '')}
        onChange={(e) => {
          const v = e.currentTarget.value;
          p.on(v === 'own' ? '#404040' : v || null);
        }}
      >
        <option value="">{slovo('podle stylu', 'podle sady')}</option>
        {named.map((c) => (
          <option key={c.color} value={c.color ?? ''}>
            {c.name}
          </option>
        ))}
        <option value="own">Vlastní…</option>
      </select>
      {own && p.value && (
        <input
          type="color"
          aria-label="Vlastní barva"
          value={p.value}
          onChange={(e) => p.on(e.currentTarget.value)}
        />
      )}
    </span>
  );
}
