// Pole detailu buňky, která se generují z popisu položky (základ 15, NZ2): barva čáry a vlastní volby položky
// (výčet, seznam, číslo, text, písmo, ano / ne podle `ItemOption`). Prázdná hodnota = výchozí z nižšího patra.
import type { ItemOption, OptionValue } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { setCell } from './actions.ts';
import type { Cell, Column, Row } from './table-model.ts';
import { FontPicker } from '../dimension-settings/FontPicker.tsx';
import { Input } from '../kit/Input.tsx';
import { OrderedChecks } from '../kit/OrderedChecks.tsx';
import { slovo } from '../../session/sada-okna.ts';

interface Props {
  s: Session;
  row: Row;
  column: Column;
  cell: Cell;
}

export function ColorField({ s, row, column, cell }: Props) {
  const own = cell.stored.color;
  return (
    <div class="dim-row ds-color-row">
      Barva
      <input
        type="color"
        data-testid="ds-color"
        disabled={!column.editable}
        value={cell.color ?? '#000000'}
        onChange={(e) => setCell(s, column, row, { color: e.currentTarget.value })}
      />
      <span class="muted">{own ? own : cell.color ? cell.color : 'barva prvku'}</span>
      {own && column.editable && (
        <button
          class="ds-reset"
          data-testid="ds-color-reset"
          title={slovo('Barva z nižšího patra (prvek, styl)', 'Barva z nižšího patra (prvek, sada)')}
          onClick={() => setCell(s, column, row, { color: null })}
        >
          ↺
        </button>
      )}
    </div>
  );
}

/** Hodnota pole volby → hodnota příkazu; prázdná = výchozí (null). */
function parse(o: ItemOption, raw: string | boolean): OptionValue | null {
  if (raw === '') return null;
  if (typeof raw === 'boolean') return raw;
  return o.type === 'number' ? Number(raw) : raw;
}

type FieldProps = Props & { name: string; o: ItemOption };

const fieldState = (p: FieldProps) => ({
  stored: p.cell.stored.options?.[p.name],
  value: p.cell.options[p.name],
  set: (raw: string | boolean) => setCell(p.s, p.column, p.row, { options: { [p.name]: parse(p.o, raw) } }),
  id: `ds-option-${p.name}`,
});

function EnumField(p: FieldProps) {
  const { stored, value, set, id } = fieldState(p);
  const name = (v: string) => p.o.names?.[v] ?? v;
  return (
    <label class="dim-row" title={p.o.description}>
      {p.o.label}
      <select
        data-testid={id}
        disabled={!p.column.editable}
        value={stored === undefined ? '' : String(stored)}
        onChange={(e) => set(e.currentTarget.value)}
      >
        <option value="">výchozí ({name(String(value ?? '–'))})</option>
        {(p.o.enum ?? []).map((v) => (
          <option key={v} value={v}>
            {name(v)}
          </option>
        ))}
      </select>
    </label>
  );
}

function NumberField(p: FieldProps) {
  const { stored, value, set, id } = fieldState(p);
  return (
    <label class="dim-row" title={p.o.description}>
      {p.o.label}
      <Input
        type="number"
        data-testid={id}
        disabled={!p.column.editable}
        min={p.o.min}
        max={p.o.max}
        placeholder={`výchozí ${String(value ?? '')}`}
        value={stored === undefined ? '' : String(stored)}
        empty
        onChange={(e) => set(e.currentTarget.value)}
      />
    </label>
  );
}

function BooleanField(p: FieldProps) {
  const { value, set, id } = fieldState(p);
  return (
    <label class="dim-row" title={p.o.description}>
      <input
        type="checkbox"
        data-testid={id}
        disabled={!p.column.editable}
        checked={value === true}
        onChange={(e) => set(e.currentTarget.checked)}
      />
      {p.o.label}
    </label>
  );
}

function TextField(p: FieldProps) {
  const { stored, value, set, id } = fieldState(p);
  return (
    <label class="dim-row" title={p.o.description}>
      {p.o.label}
      <Input
        data-testid={id}
        disabled={!p.column.editable}
        placeholder={`výchozí ${String(value ?? '')}`}
        value={stored === undefined ? '' : String(stored)}
        empty
        onChange={(e) => set(e.currentTarget.value.trim())}
      />
    </label>
  );
}

function FontField(p: FieldProps) {
  const { stored, value, set, id } = fieldState(p);
  if (!p.column.editable)
    return (
      <div class="dim-row">
        {p.o.label} <span class="muted">{String(value || 'písmo výkresu')}</span>
      </div>
    );
  return (
    <FontPicker
      testid={id}
      label={p.o.label}
      value={stored ? String(stored) : null}
      nullLabel={`výchozí (${String(value || 'písmo výkresu')})`}
      onSet={(font) => set(font ?? '')}
    />
  );
}

/** Volba-seznam: údaje v pořadí (razítko místnosti). */
function ListField(p: FieldProps) {
  const { stored, value, id } = fieldState(p);
  const save = (next: string[] | null) => setCell(p.s, p.column, p.row, { options: { [p.name]: next } });
  return (
    <fieldset class="ds-list" title={p.o.description}>
      <legend>{p.o.label}</legend>
      <OrderedChecks
        all={p.o.enum ?? []}
        on={(value ?? []) as readonly string[]}
        names={p.o.names ?? {}}
        testid={id}
        disabled={!p.column.editable}
        save={save}
      />
      {stored !== undefined && p.column.editable && (
        <button class="ds-reset" data-testid={`${id}-reset`} title="Výchozí údaje" onClick={() => save(null)}>
          ↺
        </button>
      )}
    </fieldset>
  );
}

/** Pole volby podle popisu: seznam, výčet, písmo, text, číslo, jinak ano / ne. */
function OptionField(p: FieldProps) {
  if (p.o.list) return <ListField {...p} />;
  if (p.o.enum) return <EnumField {...p} />;
  if (p.o.type === 'font') return <FontField {...p} />;
  if (p.o.type === 'text') return <TextField {...p} />;
  return p.o.type === 'number' ? <NumberField {...p} /> : <BooleanField {...p} />;
}

/** Všechny volby položky v pořadí katalogu. */
export function OptionFields(p: Props) {
  return (
    <>
      {Object.entries(p.row.options).map(([name, o]) => (
        <OptionField key={name} {...p} name={name} o={o} />
      ))}
    </>
  );
}
