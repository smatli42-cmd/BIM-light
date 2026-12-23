// Pole detailu buňky, která se generují z popisu položky (základ 15, NZ2): barva čáry a vlastní volby položky
// (výčet, číslo, ano / ne podle `ItemOption`). Prázdná hodnota = výchozí z nižšího patra.
import type { ItemOption, OptionValue } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { setCell } from './actions.ts';
import type { Cell, Column, Row } from './table-model.ts';
import { Input } from '../kit/Input.tsx';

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
          title="Barva z nižšího patra (prvek, styl)"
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

/** Pole volby podle popisu: výčet, číslo, jinak ano / ne. */
function OptionField(p: FieldProps) {
  if (p.o.enum) return <EnumField {...p} />;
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
