// Formulář generovaný z popisu parametrů příkazu (základ 15b): typ pole podle JSON schématu,
// popisek z popisu. Přidání vlastnosti = záznam v popisu, ne nové pole v UI.
import { HEX_COLOR, type JsonSchema } from '@bim-light/core';
import type { ComponentChild } from 'preact';
import { limitsOfSchema } from '../session/param-limits.ts';
import { typedNumber } from './kit/typed-number.ts';
import { Input } from './kit/Input.tsx';
import { MIXED, MixedOption } from './kit/mixed.tsx';

export interface FieldOption {
  readonly value: string;
  readonly label: string;
}

interface Props {
  readonly fields: Readonly<Record<string, JsonSchema>>;
  readonly labels: Readonly<Record<string, string>>;
  /** Hodnoty polí; undefined = vybrané kusy se liší. */
  readonly value: Readonly<Record<string, unknown>>;
  /** Pole s vlastním seznamem možností (např. šrafa z knihovny). */
  readonly options?: Readonly<Record<string, readonly FieldOption[]>>;
  /** Odvozené hodnoty pro pole s null (např. 2D barvy z barvy materiálu, dopočítaný počet výšek). */
  readonly derived?: Readonly<Record<string, string>>;
  readonly onChange: (key: string, value: unknown) => void;
  /** Pole s vlastním ovládáním (např. výběr materiálu s „…“): dostane hodnotu a zápis. */
  readonly custom?: Readonly<Record<string, (value: unknown, set: (v: unknown) => void) => ComponentChild>>;
}

/** Barva se pozná podle vzoru #rrggbb, ne podle slov v popisu. */
const isColor = (s: JsonSchema) => s.pattern === HEX_COLOR;
const nullable = (s: JsonSchema) => !!s.oneOf?.some((x) => x.type === 'null');

/** Barva; u pole s null ukáže odvozenou barvu a tlačítko „auto“ vrátí odvozování. */
function ColorField({ k, s, p }: { k: string; s: JsonSchema; p: Props }) {
  const v = p.value[k];
  return (
    <span class="color-field">
      <input
        data-testid={`field-${k}`}
        type="color"
        value={String(v ?? p.derived?.[k] ?? '#000000')}
        onChange={(e) => p.onChange(k, e.currentTarget.value)}
      />
      {nullable(s) && v !== null && (
        <button type="button" onClick={() => p.onChange(k, null)} title="vrátit odvozenou barvu">
          auto
        </button>
      )}
    </span>
  );
}

function Field({ k, s, p }: { k: string; s: JsonSchema; p: Props }) {
  const v = p.value[k];
  const mixed = k in p.value && v === undefined;
  const set = (x: unknown) => p.onChange(k, x);
  const number = (text: string, of: JsonSchema) => {
    const n = typedNumber(text, limitsOfSchema(of));
    if (Number.isFinite(n)) set(n);
  };
  const opts = p.options?.[k] ?? s.enum?.map((e) => ({ value: String(e), label: String(e) }));
  if (opts)
    return (
      <select
        data-testid={`field-${k}`}
        value={String(v ?? (mixed ? MIXED : ''))}
        onChange={(e) => set(e.currentTarget.value)}
      >
        <MixedOption on={mixed} />
        {opts.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    );
  if (s.type === 'boolean')
    return (
      <input
        data-testid={`field-${k}`}
        type="checkbox"
        checked={!!v}
        onChange={(e) => set(e.currentTarget.checked)}
      />
    );
  if (isColor(s) || (nullable(s) && isColor(s.oneOf?.[0] ?? {}))) return <ColorField k={k} s={s} p={p} />;
  const inner = nullable(s) ? s.oneOf?.find((x) => x.type === 'integer' || x.type === 'number') : undefined;
  // Číslo s null (špendlík): prázdné pole = null, odvozená hodnota jako nápověda v poli.
  if (inner)
    return (
      <Input
        data-testid={`field-${k}`}
        type="number"
        min={inner.minimum}
        max={inner.maximum}
        step={inner.type === 'integer' ? 1 : 'any'}
        value={v === null || v === undefined ? '' : Number(v)}
        placeholder={p.derived?.[k]}
        empty
        onChange={(e) => (e.currentTarget.value.trim() ? number(e.currentTarget.value, inner) : set(null))}
      />
    );
  if (s.type === 'integer' || s.type === 'number')
    return (
      <Input
        data-testid={`field-${k}`}
        type="number"
        min={s.minimum}
        max={s.maximum}
        value={Number(v ?? 0)}
        mixed={mixed}
        onChange={(e) => number(e.currentTarget.value, s)}
      />
    );
  return (
    <Input data-testid={`field-${k}`} value={String(v ?? '')} onChange={(e) => set(e.currentTarget.value)} />
  );
}

export function SchemaForm(p: Props) {
  return (
    <div class="schema-form">
      {Object.entries(p.fields).map(([k, s]) => (
        <label key={k}>
          {p.labels[k] ?? k}
          {p.custom?.[k]?.(p.value[k], (x) => p.onChange(k, x)) ?? <Field k={k} s={s} p={p} />}
        </label>
      ))}
    </div>
  );
}
