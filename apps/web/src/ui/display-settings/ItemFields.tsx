// Pole detailu buňky, která se generují z popisu položky (základ 15, NZ2): barva čáry a vlastní volby položky
// (výčet, číslo, ano / ne podle `ItemOption`). Prázdná hodnota = výchozí z nižšího patra.
import type { ItemOption, OptionValue } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { setCell } from './actions.ts';
import type { Cell, Column, Row } from './table-model.ts';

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

function OptionField(p: Props & { name: string; o: ItemOption }) {
  const { s, row, column, cell, name, o } = p;
  const stored = cell.stored.options?.[name];
  const value = cell.options[name];
  const set = (raw: string | boolean) => setCell(s, column, row, { options: { [name]: parse(o, raw) } });
  const id = `ds-option-${name}`;
  if (o.enum)
    return (
      <label class="dim-row" title={o.description}>
        {o.label}
        <select
          data-testid={id}
          disabled={!column.editable}
          value={stored === undefined ? '' : String(stored)}
          onChange={(e) => set(e.currentTarget.value)}
        >
          <option value="">výchozí ({String(value ?? '–')})</option>
          {o.enum.map((v) => (
            <option key={v} value={v}>
              {v}
            </option>
          ))}
        </select>
      </label>
    );
  if (o.type === 'number')
    return (
      <label class="dim-row" title={o.description}>
        {o.label}
        <input
          type="number"
          data-testid={id}
          disabled={!column.editable}
          min={o.min}
          max={o.max}
          placeholder={`výchozí ${String(value ?? '')}`}
          value={stored === undefined ? '' : String(stored)}
          onChange={(e) => set(e.currentTarget.value)}
        />
      </label>
    );
  return (
    <label class="dim-row" title={o.description}>
      <input
        type="checkbox"
        data-testid={id}
        disabled={!column.editable}
        checked={value === true}
        onChange={(e) => set(e.currentTarget.checked)}
      />
      {o.label}
    </label>
  );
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
