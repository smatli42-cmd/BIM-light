// Podmínky filtru výkazu (docs/STAV-vykazy-filtry.md): údaj – porovnání – hodnota z těch, které v projektu jsou. Hotová
// podmínka platí hned (příkaz schedule.update), rozepsaná čeká na hodnotu.
import {
  conditionFields,
  conditionsOf,
  conditionValues,
  FIELD_OP_NAMES,
  FIELD_OPS,
  fieldConditionText,
  hasConditions,
  MAX_CONDITIONS,
  opNeedsValue,
  SCHEDULE_SOURCE_DEFS,
  type FieldCondition,
  type FieldOp,
  type ScheduleDef,
  type ScheduleField,
} from '@bim-light/core';
import { useMemo, useState } from 'preact/hooks';
import type { Session } from '../../session/session.ts';
import { IconButton } from '../icons/Icon.tsx';
import { Input } from '../kit/Input.tsx';

type Update = (p: Record<string, unknown>) => { readonly ok: boolean };

/** Větší a menší jen u čísel; uložené porovnání zůstane v nabídce vždy. */
const opsOf = (f: ScheduleField, now: FieldOp) =>
  FIELD_OPS.filter((o) => f.unit || o === now || (o !== 'greater' && o !== 'less'));

/** Hodnota: u „je“ a „není“ výběr z projektu, jinak pole s našeptávačem. */
function Value(p: {
  field: ScheduleField;
  op: FieldOp;
  value: string;
  values: readonly string[];
  testid: string;
  on: (v: string) => void;
}) {
  const { value, values, testid } = p;
  if (p.op === 'is' || p.op === 'isNot') {
    const gone = value && !values.includes(value);
    return (
      <select
        aria-label="Hodnota"
        data-testid={testid}
        value={value}
        onChange={(e) => e.currentTarget.value && p.on(e.currentTarget.value)}
      >
        {!value && <option value="">vyber hodnotu…</option>}
        {gone && <option value={value}>{value} (v projektu není)</option>}
        {values.map((v) => (
          <option key={v} value={v}>
            {p.field.unit ? `${v} ${p.field.unit}` : v}
          </option>
        ))}
      </select>
    );
  }
  return (
    <>
      <Input
        aria-label="Hodnota"
        data-testid={testid}
        list={`${testid}-list`}
        placeholder={p.field.unit || 'text'}
        value={value}
        onChange={(e) => e.currentTarget.value.trim() && p.on(e.currentTarget.value)}
      />
      {p.field.unit && <span class="muted">{p.field.unit}</span>}
      <datalist id={`${testid}-list`}>
        {values.map((v) => (
          <option key={v} value={v} />
        ))}
      </datalist>
    </>
  );
}

/** Zapsaná hodnota tak, jak ji ukazuje tabulka (1000.5 → „1000,5“). */
const shown = (c: FieldCondition | undefined): string =>
  typeof c?.value === 'number' ? String(c.value).replace('.', ',') : (c?.value ?? '');

/** Hodnota ze seznamu ve tvaru tabulky (2,5 → „2,50“), ať ji výběr najde. */
const listed = (text: string, values: readonly string[]): string => {
  const n = (v: string) => Number(v.replace(/\s/g, '').replace(',', '.'));
  return values.find((v) => v === text || (text !== '' && n(v) === n(text))) ?? text;
};

/** Jedna podmínka; `set` ji zapíše, `off` odebere. */
function Row(p: {
  s: Session;
  def: ScheduleDef;
  field: ScheduleField;
  given: FieldCondition | undefined;
  testid: string;
  set: (c: FieldCondition) => void;
  off: () => void;
}) {
  const { field, given, testid } = p;
  const [op, setOp] = useState<FieldOp>(given?.op ?? (field.unit ? 'greater' : 'is'));
  const source = SCHEDULE_SOURCE_DEFS[p.def.source];
  const values = useMemo(
    () => conditionValues(p.s.model, source, p.def, field.key),
    [p.s.model, p.def, field.key],
  );
  const value = listed(shown(given), values);
  const change = (next: FieldOp) => {
    setOp(next);
    if (!opNeedsValue(next)) p.set({ field: field.key, op: next });
    else if (given?.value !== undefined) p.set({ field: field.key, op: next, value: given.value });
  };
  return (
    <div class="schedule-condition" data-testid={testid}>
      <strong title={field.label}>{field.label}</strong>
      <IconButton
        icon="trash"
        label={`Odebrat podmínku ${field.label}`}
        testid={`${testid}-off`}
        onClick={p.off}
      />
      <div class="schedule-condition-set">
        <select
          aria-label="Porovnání"
          data-testid={`${testid}-op`}
          value={op}
          onChange={(e) => change(e.currentTarget.value as FieldOp)}
        >
          {opsOf(field, op).map((o) => (
            <option key={o} value={o}>
              {FIELD_OP_NAMES[o]}
            </option>
          ))}
        </select>
        {opNeedsValue(op) && (
          <Value
            {...{ field, op, value, values }}
            testid={`${testid}-value`}
            on={(v) => p.set({ field: field.key, op, value: v })}
          />
        )}
      </div>
      {given && given.op !== op && (
        <span class="muted" data-testid={`${testid}-pending`}>
          Zatím platí: {fieldConditionText(given, field)}
        </span>
      )}
    </div>
  );
}

/** Údaje k filtrování: nejdřív sloupce výkazu, pak ostatní. */
function AddField({ def, pick }: { def: ScheduleDef; pick: (key: string) => void }) {
  const all = conditionFields(SCHEDULE_SOURCE_DEFS[def.source]);
  const groups = [
    ['Sloupce výkazu', all.filter((f) => def.fields.includes(f.key))],
    ['Další údaje', all.filter((f) => !def.fields.includes(f.key))],
  ] as const;
  return (
    <select
      aria-label="Přidat podmínku"
      data-testid="schedule-condition-add"
      value=""
      onChange={(e) => e.currentTarget.value && pick(e.currentTarget.value)}
    >
      <option value="">+ Přidat podmínku…</option>
      {groups.map(
        ([name, fields]) =>
          fields.length > 0 && (
            <optgroup key={name} label={name}>
              {fields.map((f) => (
                <option key={f.key} value={f.key}>
                  {f.label}
                </option>
              ))}
            </optgroup>
          ),
      )}
    </select>
  );
}

export function ConditionsFilter({ s, def, update }: { s: Session; def: ScheduleDef; update: Update }) {
  const [fresh, setFresh] = useState<string | null>(null);
  if (!hasConditions(def.source)) return null;
  const list = conditionsOf(def);
  const fields = conditionFields(SCHEDULE_SOURCE_DEFS[def.source]);
  const save = (conditions: readonly FieldCondition[]) => update({ filter: { conditions } });
  const row = (c: FieldCondition | undefined, key: string, i: number) => {
    const field = fields.find((f) => f.key === key);
    if (!field) return null;
    const set = (next: FieldCondition) => {
      // Odmítnutá hodnota (text místo čísla) rozepsaný řádek nechá.
      if (save(c ? list.map((x, j) => (j === i ? next : x)) : [...list, next]).ok) setFresh(null);
    };
    const off = () => (c ? save(list.filter((_, j) => j !== i)) : setFresh(null));
    return (
      <Row
        key={c ? `${i}-${JSON.stringify(c)}` : `nova-${key}`}
        {...{ s, def, field, set, off }}
        given={c}
        testid={`schedule-condition-${i}`}
      />
    );
  };
  return (
    <fieldset data-testid="schedule-conditions">
      <legend>Jen prvky, kde…</legend>
      {list.map((c, i) => row(c, c.field, i))}
      {fresh && row(undefined, fresh, list.length)}
      {!fresh && list.length < MAX_CONDITIONS && <AddField def={def} pick={setFresh} />}
    </fieldset>
  );
}
