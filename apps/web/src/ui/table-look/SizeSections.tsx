// Rozměry tabulky a vybraný sloupec: šířky a výšky v mm, nadpis, desetinná místa a pořadí.
import { LOOK_LIMITS, PICTURE_COLUMN, type TableColumnPlace, type TablePlaces } from '@bim-light/core';
import { Button } from '../kit/Button.tsx';
import { Input } from '../kit/Input.tsx';
import { NumRow, Row } from './fields.tsx';
import type { Look } from './use-look.ts';

const height = { min: LOOK_LIMITS.height.minimum, max: LOOK_LIMITS.height.maximum, step: 0.5 };
/** Šířka razítka (mm). */
const STAMP = 180;

export function SizeSection({ l, places }: { l: Look; places: TablePlaces }) {
  const { heights, pad } = l.style;
  return (
    <section>
      <h3>Rozměry</h3>
      <NumRow
        label="Celková šířka"
        testid="table-look-total"
        value={places.width}
        min={LOOK_LIMITS.total.minimum}
        max={LOOK_LIMITS.total.maximum}
        step={1}
        on={(totalWidth) => l.set({ totalWidth })}
      />
      <NumRow
        label="Výška záhlaví"
        testid="table-look-head-height"
        value={heights.head}
        {...height}
        on={(head) => l.set({ heights: { head } })}
      />
      <NumRow
        label="Výška řádku"
        testid="table-look-row-height"
        value={heights.row}
        {...height}
        on={(row) => l.set({ heights: { row } })}
      />
      <NumRow
        label="Okraj v buňce"
        testid="table-look-pad"
        value={pad}
        min={LOOK_LIMITS.pad.minimum}
        max={LOOK_LIMITS.pad.maximum}
        step={0.25}
        on={(v) => l.set({ pad: v })}
      />
      <div class="tl-buttons">
        <Button small testid="table-look-stamp" onClick={() => l.set({ totalWidth: STAMP })}>
          Jako razítko ({STAMP} mm)
        </Button>
        <Button small testid="table-look-fit" onClick={() => l.set({ fitText: true })}>
          Podle textu
        </Button>
      </div>
    </section>
  );
}

/** Pořadí sloupců je obsah výkazu, ne vzhled: mění ho schedule.update. */
function Order({ l, col }: { l: Look; col: string }) {
  const { fields } = l.def;
  const at = fields.indexOf(col);
  const move = (by: number) => {
    const next = [...fields];
    [next[at], next[at + by]] = [fields[at + by] as string, col];
    l.run('schedule.update', { scheduleId: l.def.id, fields: next });
  };
  return (
    <Row label="Pořadí">
      <Button small testid="table-look-left" disabled={at < 1} onClick={() => move(-1)}>
        ← Doleva
      </Button>
      <Button small testid="table-look-right" disabled={at >= fields.length - 1} onClick={() => move(1)}>
        Doprava →
      </Button>
    </Row>
  );
}

const DECIMALS = [0, 1, 2];

function Decimals({ l, col, value }: { l: Look; col: string; value: number }) {
  const all = DECIMALS.includes(value) ? DECIMALS : [...DECIMALS, value];
  return (
    <Row label="Desetinná místa">
      <select
        aria-label="Desetinná místa"
        data-testid="table-look-decimals"
        value={value}
        onChange={(e) => l.set({ columns: { [col]: { decimals: Number(e.currentTarget.value) } } })}
      >
        {all.map((n) => (
          <option key={n} value={n}>
            {n}
          </option>
        ))}
      </select>
    </Row>
  );
}

export const NoColumn = () => (
  <section>
    <h3>Sloupec</h3>
    <p class="muted tl-none">Klikni na sloupec v tabulce.</p>
  </section>
);

export function ColumnSection({ l, column: c }: { l: Look; column: TableColumnPlace }) {
  const field = c.key !== PICTURE_COLUMN;
  return (
    <section>
      <h3 data-testid="table-look-column">Sloupec {c.label}</h3>
      {field && (
        <Row label="Nadpis">
          <Input
            class="tl-label"
            data-testid="table-look-label"
            aria-label="Nadpis sloupce"
            value={c.label}
            onChange={(e) => l.set({ columns: { [c.key]: { label: e.currentTarget.value.trim() || null } } })}
          />
        </Row>
      )}
      <NumRow
        label="Šířka"
        testid="table-look-width"
        value={c.x1 - c.x0}
        min={LOOK_LIMITS.column.minimum}
        max={LOOK_LIMITS.column.maximum}
        step={0.5}
        on={(width) => l.set({ columns: { [c.key]: { width } } })}
      />
      {c.decimals !== undefined && <Decimals l={l} col={c.key} value={c.decimals} />}
      {field && <Order l={l} col={c.key} />}
    </section>
  );
}
