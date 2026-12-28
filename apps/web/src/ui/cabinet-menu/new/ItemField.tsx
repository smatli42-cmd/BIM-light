// Pole míry nebo volby předmětu podle popisu šablony (základ 15): přehled Nový kus i panel vybrané židle.
import type { ParamSpec } from '@bim-light/core';
import type { ComponentChildren } from 'preact';
import { Check, Num } from '../../cabinet-panel/fields.tsx';
import { Tabs } from '../parts.tsx';

const OPTIONS: Readonly<Record<string, string>> = {
  four: '4 nohy',
  pedestal: 'Podnož',
  plinth: 'Sokl',
  legs: 'Nožky',
};
type Value = number | string | boolean;

function ItemField(p: {
  spec: ParamSpec;
  value: unknown;
  of: string;
  id: string;
  /** Jméno volby nad jejím přepínačem. */
  named?: boolean;
  on: (v: Value) => void;
}) {
  const { spec, value, on } = p;
  const testid = `${p.id}-${spec.key}`;
  const flag = spec.unit === 'ano/ne';
  if (typeof spec.default === 'boolean' || flag)
    return <Check label={spec.label} testid={testid} on={!!value} set={(v) => on(flag ? (v ? 1 : 0) : v)} />;
  if (spec.options) {
    const tabs = (
      <Tabs
        testid={testid}
        label={spec.label}
        value={String(value)}
        items={spec.options.map((o) => [o, OPTIONS[o] ?? o] as const)}
        on={on}
      />
    );
    return p.named ? (
      <div class="fx-choice">
        <span>{spec.label}</span>
        {tabs}
      </div>
    ) : (
      tabs
    );
  }
  return (
    <Num
      label={spec.label}
      testid={testid}
      of={p.of}
      unit={spec.unit === 'ks' ? 'ks' : 'mm'}
      value={Number(value)}
      on={on}
    />
  );
}

const wide = (x: ParamSpec) => !!x.options || typeof x.default === 'boolean' || x.unit === 'ano/ne';

/** Všechny míry a volby šablony: čísla v mřížce, volby na celou šířku. `id` = začátek testid. */
export function ItemFields(p: {
  params: readonly ParamSpec[];
  values: Readonly<Record<string, unknown>>;
  of: string;
  id: string;
  on: (p: Record<string, Value>) => void;
  /** Další číselné pole do téže mřížky (Volno vpředu). */
  children?: ComponentChildren;
  /** Mezi čísly a volbami (míra na osu). */
  after?: ComponentChildren;
  /** Volby mají nad sebou jméno (sprcha: Zástěna, Baterie na stěně). */
  named?: boolean;
  /** Zkrácení popisků. */
  label?: (label: string) => string;
}) {
  const field = (spec: ParamSpec) => (
    <ItemField
      key={`${p.of}/${spec.key}`}
      spec={p.label ? { ...spec, label: p.label(spec.label) } : spec}
      of={p.of}
      id={p.id}
      value={p.values[spec.key]}
      {...(p.named && { named: true })}
      on={(v) => p.on({ [spec.key]: v })}
    />
  );
  return (
    <>
      <div class="cp-row3">
        {p.params.filter((x) => !wide(x)).map(field)}
        {p.children}
      </div>
      {p.after}
      {p.params.filter(wide).map(field)}
    </>
  );
}
