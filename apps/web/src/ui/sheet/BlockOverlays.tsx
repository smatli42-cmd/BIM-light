// Prvky nad plátnem editoru razítka (pokyn uživatele 2026-12-13): tracker u kurzoru (souřadnice x, y v mm,
// při kreslení délka a úhel – číslo z klávesnice zadá přesnou délku) a pole pro nové číslo kóty razítka
// (dvojklik na kótu; Enter = titleBlock.setDimValue, Esc zavře), jako tracker a pole kóty v půdorysu.
import type { Vec2 } from '@bim-light/core';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { TrackerField } from '../../interaction/types.ts';
import type { Session } from '../../session/session.ts';
import { runFrameDim, type FrameRef } from './block-dims-input.ts';

/** Plocha s trackerem (editor razítka, okno Editoru 2D). */
interface TrackerHost {
  onPaint: () => void;
  tracker(): TrackerField[] | null;
  readonly cursor: { screen: Vec2 } | null;
}

/** Tracker u kurzoru; překreslí se s plátnem (input.onPaint). */
export function BlockTracker({
  input,
  prefix = 'title-block',
}: {
  input: TrackerHost | null;
  prefix?: string;
}) {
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
      data-testid={`${prefix}-tracker`}
      style={{ left: `${t.at.x + 28}px`, top: `${t.at.y + 24}px` }}
    >
      {t.fields.map((f) => (
        <div
          key={f.label}
          class={f.active ? 'field on' : 'field'}
          data-testid={`${prefix}-tracker-${f.label}`}
        >
          <span>{f.label}</span> <b>{f.value}</b>
        </div>
      ))}
    </div>
  );
}

/** `apply` = kóta 2D (dvojklik, standard 2.21) – číslo provede ona; bez něj kóta bloku / razítka. */
export type DimEdit = { screen: Vec2; dimId: string; value: number; apply?: (value: number) => void } | null;

/** Pole pro nové číslo kóty razítka nebo bloku (rám). */
export function BlockDimEdit(p: {
  s: Session;
  frame: FrameRef;
  edit: DimEdit;
  close: () => void;
  prefix?: string;
}) {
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
    if (!(Number.isFinite(value) && value > 0)) return;
    if (ed.apply) ed.apply(value);
    else runFrameDim(p.s, p.frame, 'set', { dimId: ed.dimId, value });
  };
  return (
    <input
      ref={ref}
      class="value-edit"
      data-testid={`${p.prefix ?? 'title-block'}-dim-value`}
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
