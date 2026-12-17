// Tabulka okna Nastavení zobrazení: řádky = položky kresby nebo významy čar, sloupce vedle sebe (styly,
// projekt, tento pohled, podrobnosti). Buňka ukazuje vzorek čáry a pero, nebo „skryto“; v režimu Jednoduché
// jen „ano / skryto“. Tečka = upraveno oproti výchozímu.
import type { PenRef } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { LineTypeSwatch } from '../LineTypeSwatch.tsx';
import { penText } from './CellDetail.tsx';
import { ColumnHead } from './ColumnHead.tsx';
import { useKeepCellVisible } from './keep-visible.ts';
import { displayUi, setDisplayUi, type Look } from './state.ts';
import type { Cell, Column, Row } from './table-model.ts';

/** Pero prvku krátce do buňky (celý název je v detailu a v nápovědě buňky). */
const PEN_SHORT: Readonly<Record<PenRef, string>> = { cut: 'řez', projection: 'pohled', layer: 'vrstvy' };

function CellView({ cell, look }: { cell: Cell; look: Look }) {
  if (!cell.visible) return <span class="muted">skryto</span>;
  if (!cell.hasLine || look === 'simple') return <span>ano</span>;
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
      {cell.color && (
        <span class="ds-color" style={{ background: cell.color }} title={`barva ${cell.color}`} />
      )}
    </>
  );
}

function CellButton({ s, row, col, cell }: { s: Session; row: Row; col: Column; cell: Cell }) {
  const ui = displayUi(s);
  const on = ui.cell?.row === row.key && ui.cell.column === col.id;
  return (
    <button
      class={`ds-cell${on ? ' on' : ''}`}
      data-testid={`ds-cell-${row.key}-${col.name}`}
      aria-pressed={on}
      onClick={() => setDisplayUi(s, { cell: { row: row.key, column: col.id } })}
    >
      <CellView cell={cell} look={row.kind === 'meaning' ? 'full' : ui.look} />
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
  const sel = displayUi(s).cell;
  const ref = useKeepCellVisible(sel ? `${sel.row}|${sel.column}` : '');
  return (
    <table class="ds-table" data-testid="ds-table" ref={ref}>
      <thead>
        <tr>
          <th>{p.group}</th>
          {columns.map((c) => (
            <ColumnHead key={c.id} s={s} col={c} group={p.group} />
          ))}
        </tr>
      </thead>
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
