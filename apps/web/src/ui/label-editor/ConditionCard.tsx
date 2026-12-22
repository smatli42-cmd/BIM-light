// Karta podmínky řádku „Jen když…“ (docs/navrh-editor-popisek.md 3.3): pole – porovnání – hodnota. Do typu se
// zapíše, až je úplná.
import {
  FIELD_OP_NAMES,
  FIELD_OPS,
  labelFields,
  opNeedsValue,
  type FieldCondition,
  type FieldOp,
  type LabelTarget,
} from '@bim-light/core';
import { useState } from 'preact/hooks';
import { Icon } from '../icons/Icon.tsx';
import { Button } from '../kit/Button.tsx';
import { Field } from './parts.tsx';

export function ConditionCard(p: {
  target: LabelTarget;
  value: FieldCondition | undefined;
  on: (c: FieldCondition | null) => void;
}) {
  const fields = labelFields(p.target);
  const [field, setField] = useState(p.value?.field ?? 'width');
  const [op, setOp] = useState<FieldOp>(p.value?.op ?? 'greater');
  const [value, setValue] = useState(String(p.value?.value ?? ''));
  const needs = opNeedsValue(op);
  return (
    <>
      <h5>Kreslit řádek, jen když</h5>
      <Field label="Pole">
        <select
          data-testid="label-when-field"
          value={field}
          onChange={(e) => setField(e.currentTarget.value)}
        >
          {fields.map((f) => (
            <option key={f.key} value={f.key}>
              {f.label}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Porovnání">
        <select
          data-testid="label-when-op"
          value={op}
          onChange={(e) => setOp(e.currentTarget.value as FieldOp)}
        >
          {FIELD_OPS.map((o) => (
            <option key={o} value={o}>
              {FIELD_OP_NAMES[o]}
            </option>
          ))}
        </select>
      </Field>
      {needs && (
        <Field label="Hodnota">
          <input
            type="text"
            data-testid="label-when-value"
            value={value}
            onInput={(e) => setValue(e.currentTarget.value)}
          />
        </Field>
      )}
      <div class="le-card-foot">
        {p.value && (
          <button
            type="button"
            class="ib5-link danger"
            data-testid="label-when-off"
            onClick={() => p.on(null)}
          >
            <Icon name="trash" size={16} /> Zrušit podmínku
          </button>
        )}
        <Button
          kind="primary"
          small
          testid="label-when-set"
          disabled={needs && !value.trim()}
          onClick={() => p.on({ field, op, ...(needs && { value: value.trim() }) })}
        >
          Použít
        </Button>
      </div>
    </>
  );
}
