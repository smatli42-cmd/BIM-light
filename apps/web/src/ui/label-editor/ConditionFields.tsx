// Pole podmínky „pole – porovnání – hodnota“ (docs/navrh-editor-popisek.md 3.3): stejná pro řádek popisky (Jen
// když…) i hromadné popsání. Rozepsaná podmínka nemusí být úplná; jestli už je, řekne `ready`.
import {
  FIELD_OP_NAMES,
  FIELD_OPS,
  labelFields,
  opNeedsValue,
  type FieldCondition,
  type FieldOp,
  type LabelTarget,
} from '@bim-light/core';
import { Field } from './parts.tsx';

export interface ConditionDraft {
  readonly field: string;
  readonly op: FieldOp;
  readonly value: string;
}

export const draftOf = (c: FieldCondition | undefined, field = 'width'): ConditionDraft => ({
  field: c?.field ?? field,
  op: c?.op ?? 'greater',
  value: String(c?.value ?? ''),
});

/** Hotová podmínka; null = chybí hodnota. */
export function ready(d: ConditionDraft): FieldCondition | null {
  const value = d.value.trim();
  if (!opNeedsValue(d.op)) return { field: d.field, op: d.op };
  return value ? { field: d.field, op: d.op, value } : null;
}

export function ConditionFields(p: {
  target: LabelTarget;
  value: ConditionDraft;
  on: (d: ConditionDraft) => void;
  /** Začátek testid polí (label-when-field). */
  testid: string;
  /** Hodnoty, které pole v projektu má – našeptávač. */
  hints?: readonly string[];
}) {
  const { value: d, testid } = p;
  const set = (patch: Partial<ConditionDraft>) => p.on({ ...d, ...patch });
  const list = p.hints?.length ? `${testid}-hints` : undefined;
  return (
    <>
      <Field label="Pole">
        <select
          data-testid={`${testid}-field`}
          value={d.field}
          onChange={(e) => set({ field: e.currentTarget.value })}
        >
          {labelFields(p.target).map((f) => (
            <option key={f.key} value={f.key}>
              {f.label}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Porovnání">
        <select
          data-testid={`${testid}-op`}
          value={d.op}
          onChange={(e) => set({ op: e.currentTarget.value as FieldOp })}
        >
          {FIELD_OPS.map((o) => (
            <option key={o} value={o}>
              {FIELD_OP_NAMES[o]}
            </option>
          ))}
        </select>
      </Field>
      {opNeedsValue(d.op) && (
        <Field label="Hodnota">
          <input
            type="text"
            data-testid={`${testid}-value`}
            list={list}
            value={d.value}
            onInput={(e) => set({ value: e.currentTarget.value })}
          />
        </Field>
      )}
      {list && (
        <datalist id={list}>
          {p.hints?.map((h) => (
            <option key={h} value={h} />
          ))}
        </datalist>
      )}
    </>
  );
}
