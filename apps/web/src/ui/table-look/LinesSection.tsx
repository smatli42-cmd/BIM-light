// Čáry tabulky: klik na obrázku vybere čáru, pod ním její tloušťka (pero ISO 128), druh a barva a čtyři rychlé volby.
import {
  LINE_PRESET_LABELS,
  LINE_PRESETS,
  LINE_TYPE_LIBRARY,
  penWidthMm,
  sheetLook,
  TABLE_LINE_LABELS,
  type LineType,
  type TableLineKey,
} from '@bim-light/core';
import { Button } from '../kit/Button.tsx';
import { Color, Row } from './fields.tsx';
import type { Look } from './use-look.ts';

type Seg = readonly [number, number, number, number];
/** Úsečky čar na obrázku 260 × 128; pozdější leží nad dřívějšími. */
const SEGS: readonly (readonly [TableLineKey, readonly Seg[]])[] = [
  ['row', [[12, 64, 248, 64]]],
  ['col', [[152, 12, 152, 116]]],
  ['side', [[82, 12, 82, 116]]],
  ['head', [[12, 38, 248, 38]]],
  ['total', [[12, 90, 248, 90]]],
  [
    'outer',
    [
      [12, 12, 248, 12],
      [248, 12, 248, 116],
      [248, 116, 12, 116],
      [12, 116, 12, 12],
    ],
  ],
];
const TYPES: readonly LineType[] = ['solid', 'dashed', 'dotted'];
const mm = (v: number) => `${v.toLocaleString('cs-CZ', { minimumFractionDigits: 2 })} mm`;

const widthOf = (l: Look, pen: number) => penWidthMm(l.m.display.penTable, pen, 1);
const lineColor = (l: Look, k: TableLineKey) => l.style.lines[k].color ?? sheetLook(l.m.display).color;

function PickedLine({ l, k, segs }: { l: Look; k: TableLineKey; segs: readonly Seg[] }) {
  const { pen } = l.style.lines[k];
  const on = l.pick.line === k;
  const shown =
    pen === null ? {} : { stroke: lineColor(l, k), strokeWidth: Math.max(1, widthOf(l, pen) * 5) };
  const choose = () => l.choose({ line: k });
  return (
    <g
      class={`tl-line${pen === null ? ' off' : ''}`}
      // Malými písmeny: v SVG se název vlastnosti nepřevádí.
      tabindex={0}
      role="button"
      aria-label={TABLE_LINE_LABELS[k]}
      aria-pressed={on}
      data-testid={`table-look-line-${k}`}
      onClick={choose}
      onKeyDown={(e) => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        e.preventDefault();
        choose();
      }}
    >
      {segs.map(([x1, y1, x2, y2], i) => (
        <g key={i}>
          <line class="hit" x1={x1} y1={y1} x2={x2} y2={y2} />
          <line class="shown" x1={x1} y1={y1} x2={x2} y2={y2} style={shown} />
        </g>
      ))}
    </g>
  );
}

function WidthSelect({ l, k }: { l: Look; k: TableLineKey }) {
  const { pen } = l.style.lines[k];
  return (
    <select
      aria-label="Tloušťka čáry"
      data-testid="table-look-pen"
      value={pen ?? ''}
      onChange={(e) => {
        const v = e.currentTarget.value;
        l.set({ lines: { [k]: { pen: v ? Number(v) : null } } });
      }}
    >
      <option value="">žádná</option>
      {l.m.display.penTable.pens.map((p) => (
        <option key={p.pen} value={p.pen}>
          {mm(widthOf(l, p.pen))}
        </option>
      ))}
    </select>
  );
}

function TypeSelect({ l, k }: { l: Look; k: TableLineKey }) {
  const { lineType } = l.style.lines[k];
  const types = TYPES.includes(lineType) ? TYPES : [...TYPES, lineType];
  return (
    <select
      aria-label="Druh čáry"
      data-testid="table-look-linetype"
      value={lineType}
      onChange={(e) => l.set({ lines: { [k]: { lineType: e.currentTarget.value as LineType } } })}
    >
      {types.map((t) => (
        <option key={t} value={t}>
          {LINE_TYPE_LIBRARY[t].name}
        </option>
      ))}
    </select>
  );
}

export function LinesSection({ l }: { l: Look }) {
  const k = l.pick.line;
  const table = !!l.view?.places;
  return (
    <section>
      <h3>Čáry</h3>
      <svg
        class="tl-lines"
        viewBox="0 0 260 128"
        role="group"
        aria-label="Klikni na čáru, kterou chceš změnit"
      >
        {SEGS.filter(([key]) => table || key === 'outer' || key === 'row').map(([key, segs]) => (
          <PickedLine key={key} l={l} k={key} segs={segs} />
        ))}
      </svg>
      <div class="tl-row">
        <span data-testid="table-look-line-name">{TABLE_LINE_LABELS[k]}</span>
        <WidthSelect l={l} k={k} />
      </div>
      <Row label="Druh a barva">
        <TypeSelect l={l} k={k} />
        <Color
          l={l}
          label="Barva čáry"
          testid="table-look-line-color"
          value={lineColor(l, k)}
          change={(color) => ({ lines: { [k]: { color } } })}
        />
      </Row>
      <div class="tl-buttons">
        {LINE_PRESETS.map((x) => (
          <Button key={x} small testid={`table-look-lines-${x}`} onClick={() => l.set({ linePreset: x })}>
            {LINE_PRESET_LABELS[x]}
          </Button>
        ))}
      </div>
    </section>
  );
}
