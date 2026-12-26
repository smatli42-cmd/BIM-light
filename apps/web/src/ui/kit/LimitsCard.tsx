// Meze kontroly projektu v kartě u výsledků té kontroly (odvodnění střechy, střešní okna): číslo s jednotkou,
// platí pro celý projekt. Zápis dělá volající příkazem.
import { NumberInput } from '../NumberInput.tsx';
import { Chevron } from './Chevron.tsx';
import { Popover } from './Popover.tsx';

export interface Limit<K extends string> {
  readonly key: K;
  readonly label: string;
  readonly unit: string;
}

export function LimitsCard<K extends string>(p: {
  testid: string;
  title: string;
  limits: readonly Limit<K>[];
  values: Readonly<Record<K, number>>;
  onSet: (key: K, value: number) => void;
}) {
  return (
    <Popover
      card
      class="btn btn-sm"
      testid={p.testid}
      panelClass="limits-card"
      button={
        <>
          Meze kontroly <Chevron />
        </>
      }
    >
      {() => (
        <>
          <h5>
            {p.title} <small>platí pro celý projekt</small>
          </h5>
          {p.limits.map((l) => (
            <label key={l.key} class="field-row">
              <span>{l.label}</span>
              <NumberInput
                testid={`${p.testid}-${l.key}`}
                value={p.values[l.key]}
                onSet={(v) => p.onSet(l.key, v)}
              />
              <span class="muted">{l.unit}</span>
            </label>
          ))}
        </>
      )}
    </Popover>
  );
}
