// Sekce Obsah (maketa P1–P3, P12): řádky popisky, jejich pořadí, + Řádek a co s prázdným údajem.
import {
  composeLines,
  defaultPlace,
  EMPTY_LABEL,
  LABEL_LIMITS,
  labelField,
  meetsCondition,
  rowText,
  type LabelRow,
  type LabelSubject,
  type LabelType,
} from '@bim-light/core';
import { useRef, useState } from 'preact/hooks';
import type { Session } from '../../session/session.ts';
import { Icon } from '../icons/Icon.tsx';
import { Button } from '../kit/Button.tsx';
import { Seg } from './parts.tsx';
import { moveRow, replaceRow, rowsParam } from './row-edit.ts';
import { RowLine } from './RowLine.tsx';
import { labelUi, setLabelUi } from './state.ts';
import { fieldHints, markOf } from './subject.ts';
import { placeName } from './texts.ts';

/** Proč se řádek u kusu v náhledu nekreslí; null = kreslí se. */
function rowNote(type: LabelType, row: LabelRow, i: number, subject: LabelSubject) {
  if (!row.parts.length)
    return { warn: true, text: 'Prázdný řádek se nekreslí. Přidej do něj pole, nebo ho smaž.' };
  const mark = markOf(type.target, subject);
  if (row.when && !meetsCondition(subject.values, row.when, labelField(type.target, row.when.field)))
    return { warn: false, text: `U ${mark} podmínka neplatí, proto se řádek nekreslí.` };
  if (rowText(type.target, row, subject.values, type.empty) !== null) return null;
  const asks = composeLines(type, subject.values).some((l) => l.row === i && l.text === EMPTY_LABEL);
  if (asks) {
    const where = placeName(type.shape.kind, 'in');
    return { warn: false, text: `U ${mark} je pole prázdné, místo něj je ${where || 'v popisce'} „?“.` };
  }
  const around = row.parts.map((p) => ('text' in p ? p.text : `${p.prefix ?? ''}${p.suffix ?? ''}`)).join('');
  const fixed = around.trim() ? ` ani s textem „${around}“` : '';
  return { warn: false, text: `U ${mark} je pole prázdné, proto se řádek nekreslí${fixed}.` };
}

/** Tažení řádku za úchop: pořadí podle středů řádků, zapíše se až po puštění. */
function useRowDrag(drop: (from: number, to: number) => void) {
  const list = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<{ from: number; to: number } | null>(null);
  const start = (from: number) => (e: PointerEvent & { currentTarget: HTMLElement }) => {
    const el = e.currentTarget;
    el.setPointerCapture(e.pointerId);
    // Středy řádků na začátku tahu; během něj se řádky jen přeskládají pravidlem order.
    const middles = [...(list.current?.querySelectorAll('.le-row') ?? [])].map((r) => {
      const b = r.getBoundingClientRect();
      return b.top + b.height / 2;
    });
    let to = from;
    const move = (ev: PointerEvent) => {
      to = middles.filter((y, i) => i !== from && ev.clientY > y).length;
      setDrag({ from, to });
    };
    const end = (ev: PointerEvent) => {
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', end);
      el.removeEventListener('pointercancel', end);
      setDrag(null);
      if (ev.type === 'pointerup' && to !== from) drop(from, to);
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
  };
  return { list, drag, start };
}

export function RowsSection(p: {
  s: Session;
  type: LabelType;
  subject: LabelSubject;
  upd: (patch: Record<string, unknown>) => void;
}) {
  const { s, type, subject } = p;
  const { rows } = type;
  const picked = labelUi(s).row;
  const select = (index: number | null) =>
    setLabelUi(s, { row: index === null ? null : { typeId: type.id, index } });
  const save = (next: readonly LabelRow[]) => p.upd({ rows: rowsParam(next) });
  const { list, drag, start } = useRowDrag((from, to) => {
    save(moveRow(rows, from, to));
    select(to);
  });
  const order = rows.map((_, i) => i);
  const shown = drag ? moveRow(order, drag.from, drag.to) : order;
  return (
    <>
      <div class="le-rows" ref={list}>
        {rows.map((row, i) => {
          const note = rowNote(type, row, i, subject);
          return (
            <div
              key={i}
              class={drag?.from === i ? 'le-dragged' : ''}
              style={{ order: String(shown.indexOf(i)) }}
            >
              <RowLine
                type={type}
                row={row}
                index={i}
                subject={subject}
                hints={(field) => fieldHints(s.model, type.target, field)}
                selected={picked?.typeId === type.id && picked.index === i}
                warn={!!note?.warn}
                grip={start(i)}
                onSelect={() => select(i)}
                on={(next) => save(replaceRow(rows, i, next))}
                remove={rows.length > 1 ? () => (select(null), save(rows.filter((_, k) => k !== i))) : null}
              />
              {note && (
                <p class={`le-note${note.warn ? ' warn' : ''}`} data-testid={`label-row-${i}-note`}>
                  {note.text}
                </p>
              )}
            </div>
          );
        })}
      </div>
      <div class="le-rows-foot">
        <Button
          small
          testid="label-row-new"
          disabled={rows.length >= LABEL_LIMITS.rows}
          onClick={() => {
            save([...rows, { parts: [], ...defaultPlace(type.shape.kind, rows.length) }]);
            select(rows.length);
          }}
        >
          <Icon name="tpl-plus" size={16} /> Řádek
        </Button>
        <span class="le-push">Prázdný údaj</span>
        <Seg
          testid="label-empty"
          value={type.empty}
          options={[
            ['skip', 'Vynechat'],
            ['dash', 'Pomlčka'],
          ]}
          on={(empty) => p.upd({ empty })}
        />
      </div>
    </>
  );
}
