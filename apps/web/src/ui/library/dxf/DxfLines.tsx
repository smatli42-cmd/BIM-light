// Čáry a barvy importu (návrh Značky 2D 9.3): volby pro vše (jedno pero, vše černě) a tabulka hladina × barva
// → pero, barva, typ čáry, načíst ano / ne. Řádek tabulky má přednost před volbou pro vše.
import { dxfLines, dxfLook, type DxfItem, type DxfLineRow, type DxfLineRule } from '@bim-light/core';
import { useMemo } from 'preact/hooks';
import { dxfOptions, setDxfImport, type DxfImportUi } from '../../../session/dxf-import.ts';
import type { Session } from '../../../session/session.ts';
import { ColorPicker, LineTypePicker, WidthPicker } from '../../line-pick/LinePickers.tsx';

type Patch = Omit<DxfLineRule, 'from'>;

/** Pravidlo řádku doplněné o změnu. */
function withRule(rules: readonly DxfLineRule[], row: DxfLineRow, patch: Patch): DxfLineRule[] {
  const same = (r: DxfLineRule) => r.from.layer === row.layer && r.from.color === row.color;
  const old = rules.find(same) ?? { from: { layer: row.layer, color: row.color } };
  return [...rules.filter((r) => !same(r)), { ...old, ...patch }];
}

/** Zkušební čára řádku: jak ji převod nakreslí. */
const probe = (r: DxfLineRow): DxfItem => ({
  shape: { kind: 'line', a: { x: 0, y: 0 }, b: { x: 1, y: 0 } },
  layer: r.layer,
  color: r.color,
  pen: r.pen,
  lineType: r.lineType,
});

function Row({ s, ui, row, i }: { s: Session; ui: DxfImportUi; row: DxfLineRow; i: number }) {
  const look = dxfLook(probe(row), dxfOptions(ui));
  const shown = look ?? { pen: row.pen, color: row.color, lineType: row.lineType };
  const set = (p: Patch) => setDxfImport(s, { lineMap: withRule(ui.lineMap, row, p) });
  return (
    <tr class={look ? '' : 'off'} data-testid={`dxf-line-${i}`}>
      <td>
        <input
          type="checkbox"
          aria-label={`Načíst hladinu ${row.layer}`}
          data-testid={`dxf-line-on-${i}`}
          checked={look !== null}
          onChange={() => set({ skip: look !== null })}
        />
      </td>
      <td class="dxf-layer" title={row.layer}>
        <span class="pv-color" style={{ background: row.color }} /> {row.layer}
      </td>
      <td class="muted">{row.count}</td>
      <td>
        <WidthPicker
          s={s}
          value={shown.pen}
          nullLabel={null}
          testid={`dxf-pen-${i}`}
          on={(pen) => pen !== null && set({ pen })}
        />
      </td>
      <td>
        <ColorPicker
          value={shown.color}
          nullLabel={null}
          testid={`dxf-color-${i}`}
          on={(color) => color !== null && set({ color })}
        />
      </td>
      <td>
        <LineTypePicker
          value={shown.lineType}
          nullLabel={null}
          testid={`dxf-type-${i}`}
          on={(lineType) => lineType !== null && set({ lineType })}
        />
      </td>
    </tr>
  );
}

export function DxfLines({ s, ui }: { s: Session; ui: DxfImportUi }) {
  const blocks = ui.blocks.length ? ui.blocks : [ui.active];
  const rows = useMemo(() => dxfLines(ui.drawing, blocks), [ui.drawing, blocks.join('|')]);
  return (
    <div class="dxf-lines">
      <div class="dxf-lines-head">
        <strong>Čáry a barvy</strong>
        <label class="dxf-check">
          <input
            type="checkbox"
            data-testid="dxf-black"
            checked={ui.colors === 'black'}
            onChange={() => setDxfImport(s, { colors: ui.colors === 'black' ? 'source' : 'black' })}
          />
          Vše černě
        </label>
        <span class="dxf-all-pen">
          Tloušťka pro vše
          <WidthPicker
            s={s}
            value={ui.pen}
            nullLabel="Podle zdroje"
            testid="dxf-pen-all"
            on={(pen) => setDxfImport(s, { pen })}
          />
        </span>
      </div>
      <table data-testid="dxf-lines">
        <thead>
          <tr>
            <th />
            <th>Hladina</th>
            <th>Čar</th>
            <th>Tloušťka</th>
            <th>Barva</th>
            <th>Typ čáry</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <Row key={`${r.layer}|${r.color}`} s={s} ui={ui} row={r} i={i} />
          ))}
        </tbody>
      </table>
    </div>
  );
}
