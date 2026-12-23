// Části základového pasu shora dolů (docs/maketa-zaklady.md, E1): materiál se štítkem „zbytek“ a výška; nástroje
// a podrobnosti jen pod vybranou částí.
import type { FootingType } from '@bim-light/core';
import { useState } from 'preact/hooks';
import { mm } from '../../field-picture/drawing.ts';
import { Btn } from '../../field-picture/parts.tsx';
import { partKey } from '../../footing-picture/index.ts';
import { Icon } from '../../icons/Icon.tsx';
import { MaterialSelect } from '../layer-types/controls.tsx';
import type { MemberCtx } from '../member-types/ctx.ts';
import { NumBox } from '../shell/num.tsx';
import { OrderButtons, OrderRow, RowsHead, type RowDrag } from '../shell/rows.tsx';
import { partField } from './footing-fields.ts';
import { PartDetail } from './PartDetail.tsx';
import {
  dropIndex,
  mainPart,
  moved,
  partWidth,
  patched,
  sampleHeight,
  withCopy,
  without,
  withNew,
  type PartDraft,
} from './parts-edit.ts';
import { pickedPart, pickPart } from './pick-part.ts';

export interface P {
  readonly c: MemberCtx;
  readonly t: FootingType;
}

/** Zapíše části a vybere řádek `next`. */
function put({ c, t }: P, parts: readonly PartDraft[] | null, next: number) {
  if (parts && c.update({ parts })) pickPart(c.s, t.id, next);
}

function Tools({ c, t, i }: P & { i: number }) {
  const n = t.parts.length;
  return (
    <div class="lt-tools">
      <OrderButtons
        testid="footing-part"
        titles={['Posunout výš', 'Posunout níž']}
        no={i + 1}
        count={n}
        onMove={(by) => put({ c, t }, moved(t, i, i + by), i + by)}
      />
      <Btn
        testid="footing-part-copy"
        title="Stejná část pod ní"
        onClick={() => put({ c, t }, withCopy(t, i), i + 1)}
      >
        <Icon name="copy" size={14} />
        Kopie
      </Btn>
      <Btn
        testid="footing-part-remove"
        kind="danger"
        title={n === 1 ? 'Pas musí mít aspoň jednu část' : undefined}
        disabled={n === 1}
        onClick={() => put({ c, t }, without(t, i), Math.min(i, n - 2))}
      >
        <Icon name="trash" size={14} />
        Smazat
      </Btn>
    </div>
  );
}

/** Výška části; zbytek se dopočítá a ukazuje se míra z náhledu. */
function Height({ c, t, i }: P & { i: number }) {
  if (t.parts[i]?.height !== 'rest') return <NumBox c={c} id={partField(i, 'height')} />;
  return (
    <span
      class="stt-fixed"
      data-testid={partField(i, 'rest')}
      title="Dopočítá se z horního líce a základové spáry; tady míra z náhledu"
    >
      {mm(sampleHeight(t, i))} mm
    </span>
  );
}

function End({ c, t }: P) {
  const at = pickedPart(c.s, t) ?? t.parts.length - 1;
  const main = t.parts[mainPart(t)];
  return (
    <div class="lt-end">
      <Btn
        testid="footing-part-add"
        title="Přidá část pod vybranou"
        onClick={() => put({ c, t }, withNew(t, at), at + 1)}
      >
        <Icon name="tpl-plus" size={15} />
        Přidat část
      </Btn>
      <span class="lt-total" data-testid="footing-type-width">
        šířka <b>{mm(main ? partWidth(main) : 0)} mm</b>
      </span>
    </div>
  );
}

export function PartList({ c, t }: P) {
  const [drag, setDrag] = useState<RowDrag | null>(null);
  const on = pickedPart(c.s, t);
  const drop = () => {
    if (drag && drag.slot !== null) {
      const to = dropIndex(drag.from, drag.slot);
      put({ c, t }, moved(t, drag.from, to), to);
    }
    setDrag(null);
  };
  return (
    <>
      <div class="lt-list" data-testid="footing-part-list">
        <RowsHead title="Části shora dolů" measure="výška" />
        {t.parts.map((p, i) => (
          <div key={p.id} class="lt-item">
            <OrderRow
              {...{ no: i + 1, index: i, on: i === on, name: p.name, k: partKey(i), v: 're' }}
              {...{ testid: 'footing-part', drag, onDrag: setDrag, onDrop: drop }}
              onSelect={() => pickPart(c.s, t.id, i === on ? null : i)}
            >
              <MaterialSelect
                s={c.s}
                testid={partField(i, 'material')}
                label={`materiál části ${p.name}`}
                value={p.materialId}
                {...(p.height === 'rest' ? { tag: 'zbytek' } : {})}
                onPick={(materialId) => put({ c, t }, patched(t, i, { materialId }), i)}
              />
              <Height c={c} t={t} i={i} />
            </OrderRow>
            {i === on && (
              <div class="lt-detail" data-testid="footing-part-detail">
                <Tools c={c} t={t} i={i} />
                <PartDetail c={c} t={t} p={p} i={i} />
              </div>
            )}
          </div>
        ))}
      </div>
      <End c={c} t={t} />
    </>
  );
}
