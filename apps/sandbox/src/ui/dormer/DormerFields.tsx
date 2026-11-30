// Pole nastavení vikýře generovaná z popisu parametrů jádra (DORMER_FIELDS, základ 15): stejná komponenta
// pro info box nástroje Vikýř (výchozí nového) i pro vybraný vikýř (dormer.update).
import { DORMER_FIELDS, type DormerField, type Model } from '@bim-light/core';
import { NumberInput } from '../NumberInput.tsx';

const FRONT_LABEL: Record<string, string> = { roof: 'Na střeše', facade: 'V líci fasády' };

function options(m: Model, f: DormerField): [string, string][] {
  if (f.key === 'front') return Object.entries(FRONT_LABEL);
  if (f.key === 'kind') return [['shed', 'Pultový']];
  if (f.kind === 'wallType') return Object.values(m.wallTypes).map((t) => [t.id, t.name]);
  if (f.kind === 'roofType') return Object.values(m.roofTypes).map((t) => [t.id, `${t.mark} ${t.name}`]);
  return [];
}

export function DormerFields(p: {
  model: Model;
  values: Readonly<Record<string, unknown>>;
  /** Které klíče ukázat (výchozí všechny, které hodnoty mají). */
  keys?: readonly string[];
  testid: string;
  on: (key: string, value: unknown) => void;
}) {
  const facade = p.values['front'] === 'facade';
  const fields = DORMER_FIELDS.filter((f) => (p.keys ? p.keys.includes(f.key) : f.key in p.values))
    .filter((f) => f.key !== 'frontBase' || facade)
    .filter((f) => f.key !== 'eaveDistance' || !facade);
  return (
    <>
      {fields.map((f) => (
        <label key={f.key} title={f.description}>
          {f.label}
          {f.unit ? ` (${f.unit})` : ''}
          {f.kind === 'number' ? (
            <NumberInput
              testid={`${p.testid}-${f.key}`}
              value={Number(p.values[f.key] ?? 0)}
              onSet={(v) => p.on(f.key, v)}
            />
          ) : (
            <select
              data-testid={`${p.testid}-${f.key}`}
              value={String(p.values[f.key] ?? '')}
              onChange={(e) => p.on(f.key, e.currentTarget.value)}
            >
              {options(p.model, f).map(([v, label]) => (
                <option key={v} value={v}>
                  {label}
                </option>
              ))}
            </select>
          )}
        </label>
      ))}
    </>
  );
}
