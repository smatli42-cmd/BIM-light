// Karta pole v řádku popisky (maketa P2): text před a za hodnotou, jednotka, desetinná místa, písmena, odebrat.
// Text před a za zmizí spolu s prázdnou hodnotou, proto patří k poli, ne mezi pevný text řádku.
import {
  fieldText,
  hasLengthUnit,
  LABEL_LIMITS,
  LABEL_TARGET_DEFS,
  labelField,
  LENGTH_UNITS,
  type LabelFieldPart,
  type LabelSubject,
  type LabelTarget,
  type LengthUnit,
} from '@bim-light/core';
import { Icon } from '../icons/Icon.tsx';
import { Field, Seg, Stepper } from './parts.tsx';
import { markOf } from './subject.ts';
import { Input } from '../kit/Input.tsx';

interface Props {
  target: LabelTarget;
  part: LabelFieldPart;
  subject: LabelSubject;
  on: (p: LabelFieldPart) => void;
  remove: () => void;
}

/** Pole bez zadané vlastnosti (prázdná hodnota se neukládá). */
function change<K extends keyof LabelFieldPart>(
  p: LabelFieldPart,
  key: K,
  value: LabelFieldPart[K] | undefined,
): LabelFieldPart {
  const { [key]: _old, ...rest } = p;
  return (value === undefined || value === '' ? rest : { ...rest, [key]: value }) as LabelFieldPart;
}

function Around({ p, k, label, hint }: { p: Props; k: 'prefix' | 'suffix'; label: string; hint: string }) {
  return (
    <Field label={label}>
      <Input
        type="text"
        placeholder={hint}
        data-testid={`label-part-${k}`}
        value={p.part[k] ?? ''}
        onChange={(e) => p.on(change(p.part, k, e.currentTarget.value))}
      />
    </Field>
  );
}

/** Jednotka, desetinná místa a oddělení tisíců (jen u čísel). */
function NumberRows({ p }: { p: Props }) {
  const f = labelField(p.target, p.part.field);
  const usual = LABEL_TARGET_DEFS[p.target].thousands;
  const thousands = p.part.thousands ?? usual;
  if (typeof p.subject.values[p.part.field] !== 'number' && !f?.unit) return null;
  return (
    <>
      {hasLengthUnit(f) && (
        <Field label="Jednotka">
          <select
            data-testid="label-part-unit"
            value={p.part.unit ?? ''}
            onChange={(e) => p.on(change(p.part, 'unit', (e.currentTarget.value as LengthUnit) || undefined))}
          >
            <option value="">podle projektu</option>
            {LENGTH_UNITS.map((u) => (
              <option key={u} value={u}>
                {u}
              </option>
            ))}
          </select>
        </Field>
      )}
      <Field label="Desetinná místa">
        <Stepper
          value={p.part.decimals ?? (p.part.unit === 'm' ? 2 : p.part.unit === 'cm' ? 1 : (f?.decimals ?? 0))}
          {...LABEL_LIMITS.decimals}
          step={1}
          label="Desetinná místa"
          testid="label-part-decimals"
          on={(v) => p.on(change(p.part, 'decimals', v))}
        />
      </Field>
      <Field label="Tisíce">
        <Seg
          testid="label-part-thousands"
          value={thousands ? 'space' : 'none'}
          options={[
            ['none', '1970'],
            ['space', '1 970'],
          ]}
          on={(v) => p.on(change(p.part, 'thousands', (v === 'space') === usual ? undefined : v === 'space'))}
        />
      </Field>
    </>
  );
}

export function FieldCard(p: Props) {
  const mark = markOf(p.target, p.subject);
  const value = fieldText(p.target, change(change(p.part, 'prefix', ''), 'suffix', ''), p.subject.values);
  return (
    <>
      <h5>
        Pole {labelField(p.target, p.part.field)?.label}
        <small>
          u {mark}: {value || 'prázdné'}
        </small>
      </h5>
      <Around p={p} k="prefix" label="Před hodnotou" hint="např. š. " />
      <Around p={p} k="suffix" label="Za hodnotou" hint="např.  mm" />
      <NumberRows p={p} />
      <Field label="Písmena">
        <Seg
          testid="label-part-case"
          value={p.part.case ?? 'none'}
          options={[
            ['none', 'Aa'],
            ['upper', 'AA'],
            ['lower', 'aa'],
          ]}
          on={(v) => p.on(change(p.part, 'case', v === 'none' ? undefined : v))}
        />
      </Field>
      <hr />
      <button type="button" class="ib5-link danger" data-testid="label-part-remove" onClick={p.remove}>
        <Icon name="trash" size={16} /> Odebrat pole z řádku
      </button>
    </>
  );
}
