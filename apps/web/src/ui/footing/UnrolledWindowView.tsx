// Okno Rozvinutý pas (Z3, maketa N5): pas narovnaný po délce, odskoky a prostupy jdou táhnout, kóta úseku přepsat.
import { unrolledFooting } from '@bim-light/core';
import { useEffect, useRef, useState } from 'preact/hooks';
import { attachUnrolled, type SegmentEdit } from '../../interaction/unrolled-surface.ts';
import { stripPlace } from '../../session/footing-along.ts';
import type { Session } from '../../session/session.ts';
import { activate } from '../../session/windows.ts';
import { Input } from '../kit/Input.tsx';
import { CanvasOverlays } from '../Overlays.tsx';
import { typedNumber } from '../kit/typed-number.ts';

/** Přepsaná délka úseku posune odskok na jeho konci, u posledního úseku ten na začátku. */
function setSegment(s: Session, id: string, e: SegmentEdit, value: number) {
  const u = unrolledFooting(s.model, id);
  if (!u) return;
  const last = e.index === u.segments.length - 1;
  const step = u.steps[last ? e.index - 1 : e.index];
  const at = last ? u.length - value : (u.segments[e.index]?.from ?? 0) + value;
  if (step) s.run('footing.updateStep', { footingId: id, stepId: step.id, at: Math.max(0, at) });
}

export function UnrolledWindowView(p: { s: Session; index: number; id: string; cls: string }) {
  const { s, index, id } = p;
  const suffix = index === s.active ? '' : '-passive';
  const ref = useRef<HTMLCanvasElement>(null);
  const [edit, setEdit] = useState<SegmentEdit | null>(null);
  useEffect(() => (ref.current ? attachUnrolled(ref.current, s, id, setEdit) : undefined), [s, id]);
  return (
    <section class={p.cls} data-testid={`window${suffix}`}>
      <main class="workspace">
        <span class="view-label" data-testid="unrolled-label">
          Rozvinutý pas · {stripPlace(s, id)}
        </span>
        <canvas
          ref={ref}
          class="drawing"
          data-testid="unrolled-canvas"
          onMouseDown={() => activate(s, index)}
          onContextMenu={(e) => e.preventDefault()}
        />
        {edit && (
          <span class="ft-dim-edit" style={{ left: `${edit.at.x}px`, top: `${edit.at.y}px` }}>
            <Input
              key={edit.index}
              focusOnOpen
              data-testid="unrolled-dim"
              aria-label="Délka úseku (mm)"
              value={Math.round(edit.value)}
              onChange={(e) => {
                const v = typedNumber(e.currentTarget.value, 'positive');
                setEdit(null);
                if (Number.isFinite(v)) setSegment(s, id, edit, v);
              }}
            />
          </span>
        )}
        {!suffix && <CanvasOverlays session={s} />}
      </main>
    </section>
  );
}
