// Tabulka okna Nastavení zobrazení: řádky = položky kresby nebo významy čar, sloupce vedle sebe (styly,
// projekt, tento pohled). Buňka ukazuje vzorek čáry a pero, nebo „skryto“; tečka = upraveno oproti výchozímu.
import type { Session } from '../../session/session.ts';
import { LineTypeSwatch } from '../LineTypeSwatch.tsx';
import { resetColumn, resetGroup } from './actions.ts';
import { penText } from './CellDetail.tsx';
import type { PenRef } from '@bim-light/core';
import { displayUi, setDisplayUi } from './state.ts';
import type { Cell, Column, Row } from './table-model.ts';

/** Pero prvku krátce do buňky (celý název je v detailu a v nápovědě buňky). */
const PEN_SHORT: Readonly<Record<PenRef, string>> = { cut: 'řez', projection: 'pohled', layer: 'vrstvy' };

function CellView({ cell }: { cell: Cell }) {
  if (!cell.visible) return <span class="muted">skryto</span>;
  if (!cell.hasLine) return <span>ano</span>;
  return (
    <>
      {cell.lineType === 'element' ? (
        <span class="muted ds-swatch">dle prvku</span>
      ) : (
        <LineTypeSwatch lineType={cell.lineType} width={56} />
      )}
      <span class="ds-pen" title={penText(cell.pen)}>
        {typeof cell.pen === 'number' ? cell.pen : PEN_SHORT[cell.pen]}
      </span>
    </>
  );
}

function Head({ s, columns, group }: { s: Session; columns: readonly Column[]; group: string }) {
  return (
    <thead>
      <tr>
        <th>{group}</th>
        {columns.map((c) => (
          <th key={c.id} title={c.hint}>
            <span>{c.name}</span>
            <button
              class="ds-reset"
              data-testid={`ds-reset-group-${c.name}`}
              title={`Obnovit výchozí: skupina ${group} · ${c.name}`}
              onClick={() => resetGroup(s, c, group)}
            >
              ↺
            </button>
            {c.target.kind !== 'project' && (
              <button
                class="ds-reset"
                data-testid={`ds-reset-all-${c.name}`}
                title={`Obnovit výchozí: všechny položky · ${c.name}`}
                onClick={() =>
                  window.confirm(`Vrátit všechny položky kresby (${c.name}) na výchozí?`) && resetColumn(s, c)
                }
              >
                ↺ vše
              </button>
            )}
          </th>
        ))}
      </tr>
    </thead>
  );
}

function CellButton({ s, row, col, cell }: { s: Session; row: Row; col: Column; cell: Cell }) {
  const sel = displayUi(s).cell;
  const on = sel?.row === row.key && sel.column === col.id;
  return (
    <button
      class={`ds-cell${on ? ' on' : ''}`}
      data-testid={`ds-cell-${row.key}-${col.name}`}
      aria-pressed={on}
      onClick={() => setDisplayUi(s, { cell: { row: row.key, column: col.id } })}
    >
      <CellView cell={cell} />
      {cell.modified && (
        <span class="ds-dot" title="upraveno oproti výchozímu" data-testid="ds-modified">
          •
        </span>
      )}
    </button>
  );
}

export function ItemTable(p: {
  s: Session;
  group: string;
  columns: readonly Column[];
  rows: readonly Row[];
}) {
  const { s, columns, rows } = p;
  return (
    <table class="ds-table" data-testid="ds-table">
      <Head s={s} columns={columns} group={p.group} />
      <tbody>
        {rows.map((r) => (
          <tr key={r.key} data-testid={`ds-row-${r.key}`}>
            <th scope="row" title={r.description}>
              {r.label}
            </th>
            {r.cells.map((cell, i) => {
              const col = columns[i] as Column;
              return (
                <td key={col.id}>
                  <CellButton s={s} row={r} col={col} cell={cell} />
                </td>
              );
            })}
          </tr>
        ))}
        {rows.length === 0 && (
          <tr>
            <td colSpan={columns.length + 1} class="muted">
              Žádná položka neodpovídá filtru.
            </td>
          </tr>
        )}
      </tbody>
    </table>
  );
}
