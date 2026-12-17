// Druh proměnné vrstvy desky (plocha-strecha P4, akceptační list 3): spádová mění tloušťku podle spádu,
// vyrovnávací (terče, štěrkové lože) opačně, aby horní líc zůstal vodorovný.
import type { LayerVariable } from '@bim-light/core';

type Choice = LayerVariable | 'none';

const OPTIONS: readonly (readonly [Choice, string])[] = [
  ['none', 'Stálá tloušťka'],
  ['slope', 'Spádová (klíny, spádový beton)'],
  ['level', 'Vyrovnávací (terče, štěrkové lože)'],
];

export function LayerVariableChoice(p: { value: LayerVariable | undefined; onPick: (v: Choice) => void }) {
  return (
    <label
      class="check"
      title="Spádová vrstva mění tloušťku podle spádu; vyrovnávací opačně, horní líc nad ní je vodorovný"
    >
      Proměnná vrstva{' '}
      <select
        data-testid="field-layer-variable"
        value={p.value ?? 'none'}
        onChange={(e) => p.onPick(e.currentTarget.value as Choice)}
      >
        {OPTIONS.map(([v, label]) => (
          <option key={v} value={v}>
            {label}
          </option>
        ))}
      </select>
    </label>
  );
}
