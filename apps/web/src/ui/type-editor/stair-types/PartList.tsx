// Díly skladby schodiště jako vrstvy stěny (docs/maketa-editor-typu-ostatni.md 2.6): pořadí, vzorek a název dílu,
// materiál štítkem, tloušťka; nástroje a podrobnosti jen pod vybraným dílem.
import { hasAssembly, type StairType } from '@bim-light/core';
import { useState } from 'preact/hooks';
import { comma1 } from '../../beam-picture/index.ts';
import { Btn } from '../../field-picture/parts.tsx';
import { Icon } from '../../icons/Icon.tsx';
import { Swatch } from '../layer-types/controls.tsx';
import { dropTarget } from '../layer-types/order.ts';
import { shortMaterial } from '../layer-types/summary.ts';
import type { MemberCtx } from '../member-types/ctx.ts';
import { NumBox } from '../shell/num.tsx';
import { OrderButtons, OrderRow, RowsHead, type RowDrag } from '../shell/rows.tsx';
import { PartDetail } from './PartDetail.tsx';
import { partRows, removePart, whyKept, type Command, type PartRow } from './part-rows.ts';
import { pickedRow, pickPart, toggleRow } from './pick-part.ts';
import { fieldId, rowView } from './stair-fields.ts';

export interface P {
  readonly c: MemberCtx;
  readonly t: StairType;
}

export const send = (c: MemberCtx, cmd: Command | null) => (cmd ? c.s.run(cmd[0], cmd[1]) : null);

const SPLIT = 'Typ bez skladby: pořadí a kopie jdou po rozložení na díly';

function Tools({ c, t, rows, row, i }: P & { rows: readonly PartRow[]; row: PartRow; i: number }) {
  const free = hasAssembly(t);
  const move = (by: number) =>
    void c.s.run('stairType.movePart', { typeId: t.id, part: row.id, index: i + by });
  const remove = removePart(t, rows, row);
  const copyWhy = !free
    ? SPLIT
    : row.kind === 'stringer'
      ? 'Stejná schodnice vedle; boční po obou stranách se rozdělí na levou a pravou'
      : 'Tenhle díl smí být na rameni jen jednou';
  return (
    <div class="lt-tools">
      {free && (
        <OrderButtons
          testid="part"
          titles={['Posunout výš', 'Posunout níž']}
          no={i + 1}
          count={rows.length}
          onMove={move}
        />
      )}
      <Btn
        testid="part-copy"
        title={copyWhy}
        disabled={!free || row.kind !== 'stringer'}
        onClick={() => void c.s.run('stairType.copyPart', { typeId: t.id, part: row.id })}
      >
        <Icon name="copy" size={14} />
        Kopie
      </Btn>
      <Btn
        testid="part-remove"
        kind="danger"
        title={remove ? undefined : whyKept(t)}
        disabled={!remove}
        onClick={() => {
          const next = rows[i + 1] ?? rows[i - 1];
          if (send(c, remove)?.ok) pickPart(c.s, t.id, next?.id ?? null);
        }}
      >
        <Icon name="trash" size={14} />
        Smazat
      </Btn>
    </div>
  );
}

/** Název dílu se vzorkem a štítkem materiálu; klik řádek rozbalí. */
function NameButton({ c, t, row, on }: P & { row: PartRow; on: boolean }) {
  const materialId = row.materialId ?? t.materialId;
  const name = materialId ? c.m.materials[materialId]?.name : undefined;
  return (
    <button
      type="button"
      class="fp-pick stt-name"
      data-testid={`part-name-${row.id}`}
      aria-expanded={on}
      title={name ? `${row.name} – ${name}` : row.name}
      onClick={() => toggleRow(c.s, t, row)}
    >
      {materialId ? <Swatch s={c.s} id={materialId} /> : <span />}
      <span>{row.name}</span>
      {name && <i class="lt-tag">{shortMaterial(name)}</i>}
      <Icon name="chevron-down" size={12} />
    </button>
  );
}

export function PartList({ c, t }: P) {
  const [drag, setDrag] = useState<RowDrag | null>(null);
  const rows = partRows(t);
  const on = pickedRow(c.s, t, rows);
  const free = hasAssembly(t);
  const drop = () => {
    const to = drag && drag.slot !== null ? dropTarget(drag.from, drag.slot, rows.length) : null;
    const row = drag ? rows[drag.from] : undefined;
    if (row && to !== null && free)
      void c.s.run('stairType.movePart', { typeId: t.id, part: row.id, index: to });
    setDrag(null);
  };
  return (
    <div class="lt-list" data-testid="part-list">
      <RowsHead title="Díly skladby" />
      {rows.map((row, i) => (
        <div key={row.id} class="lt-item">
          <OrderRow
            {...{ no: i + 1, index: i, on: row === on, name: row.name, k: row.k, v: rowView(row) }}
            {...{ testid: 'part', drag, onDrag: setDrag, onDrop: drop }}
            onSelect={() => toggleRow(c.s, t, row)}
          >
            <NameButton c={c} t={t} row={row} on={row === on} />
            {row.field ? (
              <NumBox c={c} id={fieldId(row, 'thickness')} />
            ) : (
              <span class="stt-fixed" title="Pevná tloušťka; mění se po rozložení na díly">
                {comma1(row.thickness)} mm
              </span>
            )}
          </OrderRow>
          {row === on && (
            <div class="lt-detail" data-testid="part-detail">
              <Tools c={c} t={t} rows={rows} row={row} i={i} />
              <PartDetail c={c} t={t} row={row} />
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
