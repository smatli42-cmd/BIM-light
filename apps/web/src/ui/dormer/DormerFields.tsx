// Pole nastavení vikýře generovaná z popisu parametrů jádra (DORMER_FIELDS, základ 15): stejná komponenta
// pro info box nástroje Vikýř (výchozí nového) i pro vybraný vikýř (dormer.update).
import { DORMER_FIELDS, DORMER_LIMITS, type DormerField, type Model } from '@bim-light/core';
import { NumberInput } from '../NumberInput.tsx';
import type { NumberLimits } from '../kit/typed-number.ts';

const LIMITS: Readonly<Record<string, NumberLimits>> = Object.fromEntries(
  // Odstup od okapu se zadává jen u čela na střeše, a to před okap nesmí.
  Object.entries(DORMER_LIMITS).map(([k, [min, max]]) => [k, { min: k === 'eaveDistance' ? 0 : min, max }]),
);
const FRONT_LABEL: Record<string, string> = { roof: 'Na střeše', facade: 'V líci fasády' };
const EAVE_LABEL: Record<string, string> = { roof: 'Jako typ střechy', hollow: 'Dutý bedněný' };
const ROOF_TO_LABEL: Record<string, string> = { ridge: 'Na hřeben', slope: 'Zadaným sklonem' };

/** Výchozí typ nového vikýře, když ho projekt ještě nemá (zkopíruje se s prvním vikýřem). */
const DEFAULT_TYPE: [string, string] = ['', 'Pultový – dřevěná rámová stěna (výchozí)'];

const materials = (m: Model) =>
  Object.values(m.materials)
    .map((x): [string, string] => [x.id, x.name])
    .sort((a, b) => a[1].localeCompare(b[1], 'cs'));

/** Míry čela okapu se ukážou jen u dutého bedněného okapu. */
const eaveShown = (key: string, values: Readonly<Record<string, unknown>>): boolean =>
  !['eaveHeight', 'eaveBoard', 'eaveMaterialId'].includes(key) || values['eave'] === 'hollow';

/** Světlá výška se ukáže jen u zapnutého rovného podhledu. */
const ceilingShown = (key: string, values: Readonly<Record<string, unknown>>): boolean =>
  key !== 'clearHeight' || values['flatCeiling'] === true;

function options(m: Model, f: DormerField, value: unknown): [string, string][] {
  if (f.key === 'front') return Object.entries(FRONT_LABEL);
  if (f.key === 'eave') return Object.entries(EAVE_LABEL);
  if (f.kind === 'material') return [['', 'Jako podbití typu střechy'], ...materials(m)];
  if (f.key === 'roofTo') return Object.entries(ROOF_TO_LABEL);
  if (f.kind === 'dormerType') {
    const types = Object.values(m.dormerTypes).map((t): [string, string] => [t.id, `${t.mark} ${t.name}`]);
    return value === '' || !types.length ? [DEFAULT_TYPE, ...types] : types;
  }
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
    .filter((f) => eaveShown(f.key, p.values) && ceilingShown(f.key, p.values))
    .filter((f) => f.key !== 'frontBase' || facade)
    .filter((f) => f.key !== 'eaveDistance' || !facade)
    .filter((f) => (p.values['roofTo'] === 'slope' ? f.key !== 'ridgeDrop' : f.key !== 'slope'));
  return (
    <>
      {fields.map((f) => (
        <label key={f.key} title={f.description}>
          {f.label}
          {f.unit ? ` (${f.unit})` : ''}
          {f.kind === 'boolean' ? (
            <input
              type="checkbox"
              data-testid={`${p.testid}-${f.key}`}
              checked={p.values[f.key] === true}
              onChange={(e) => p.on(f.key, e.currentTarget.checked)}
            />
          ) : f.kind === 'number' ? (
            <NumberInput
              testid={`${p.testid}-${f.key}`}
              value={Number(p.values[f.key] ?? 0)}
              rule={LIMITS[f.key]}
              onSet={(v) => p.on(f.key, v)}
            />
          ) : (
            <select
              data-testid={`${p.testid}-${f.key}`}
              value={String(p.values[f.key] ?? '')}
              onChange={(e) => p.on(f.key, e.currentTarget.value || (f.kind === 'material' ? null : ''))}
            >
              {options(p.model, f, p.values[f.key]).map(([v, label]) => (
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
