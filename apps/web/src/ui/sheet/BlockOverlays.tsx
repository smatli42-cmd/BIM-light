// Prvky nad plátnem editoru razítka (pokyn uživatele 2026-12-13): tracker u kurzoru (souřadnice x, y v mm,
// při kreslení délka a úhel – číslo z klávesnice zadá přesnou délku) a pole pro nové číslo kóty razítka
// (dvojklik na kótu; Enter = titleBlock.setDimValue, Esc zavře), jako tracker a pole kóty v půdorysu.
import type { Vec2 } from '@bim-light/core';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { TrackerField } from '../../interaction/types.ts';
import type { Session } from '../../session/session.ts';
import type { BlockInput } from './block-input.ts';

/** Tracker u kurzoru; překreslí se s plátnem (input.onPaint). */
export function BlockTracker({ input }: { input: BlockInput | null }) {
  const [t, setT] = useState<{ fields: TrackerField[]; at: Vec2 } | null>(null);
  useEffect(() => {
    if (!input) return undefined;
    input.onPaint = () => {
      const fields = input.tracker();
      setT(fields && input.cursor ? { fields, at: input.cursor.screen } : null);
    };
    return () => (input.onPaint = () => undefined);
  }, [input]);
  if (!t) return null;
  return (
    <div
      class="tracker"
      data-testid="title-block-tracker"
      style={{ left: `${t.at.x + 28}px`, top: `${t.at.y + 24}px` }}
    >
      {t.fields.map((f) => (
        <div
          key={f.label}
          class={f.active ? 'field on' : 'field'}
          data-testid={`title-block-tracker-${f.label}`}
        >
          <span>{f.label}</span> <b>{f.value}</b>
        </div>
      ))}
    </div>
  );
}

export type DimEdit = { screen: Vec2; dimId: string; value: number } | null;

/** Pole pro nové číslo kóty razítka. */
export function BlockDimEdit(p: { s: Session; blockId: string; edit: DimEdit; close: () => void }) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    ref.current?.focus();
    ref.current?.select();
  }, [p.edit]);
  const ed = p.edit;
  if (!ed) return null;
  const commit = (text: string) => {
    const value = Number(text.replace(',', '.').trim());
    p.close();
    if (Number.isFinite(value) && value > 0)
      p.s.run('titleBlock.setDimValue', { titleBlockId: p.blockId, dimId: ed.dimId, value });
  };
  return (
    <input
      ref={ref}
      class="value-edit"
      data-testid="title-block-dim-value"
      style={{ left: `${ed.screen.x - 48}px`, top: `${ed.screen.y - 13}px` }}
      defaultValue={String(Math.round(ed.value * 10) / 10).replace('.', ',')}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === 'Escape') p.close();
        if (e.key === 'Enter') commit(e.currentTarget.value);
      }}
      onBlur={p.close}
    />
  );
}
