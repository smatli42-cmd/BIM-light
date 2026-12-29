// Přepis kóty přímo v náhledu (docs/maketa-editor-typu.md, pravidlo 2): vstup u kóty, obrázek i pole vpravo se
// mění při psaní, Enter nebo opuštění hodnotu zapíše stejným příkazem jako pole, Esc ji vrátí.
import { parseNumber } from '@bim-light/core';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { fieldText } from '../../field-picture/NumField.tsx';
import { stepValue } from '../../field-picture/number-step.ts';
import type { DimEditing } from './types.ts';
import { typedNumber } from '../../kit/typed-number.ts';

interface EditProps {
  e: DimEditing;
  view: string;
  onDraft: (id: string, v: number | null) => void;
  onDone: () => void;
}

/** Text vstupu, rozepsaná hodnota a klávesy (stejné jako u číselného pole panelu). */
function useDimText(p: EditProps) {
  const { field: f } = p.e;
  const [text, setText] = useState(() => fieldText(f.value, f.unit));
  const done = useRef(false);
  useEffect(() => () => p.onDraft(f.id, null), []);
  const edit = (t: string) => {
    setText(t);
    const v = parseNumber(t);
    p.onDraft(f.id, Number.isFinite(v) ? v : null);
  };
  const finish = (write: boolean) => {
    if (done.current) return;
    done.current = true;
    p.onDraft(f.id, null);
    p.onDone();
    if (!write || text === fieldText(f.value, f.unit)) return;
    const v = typedNumber(text);
    if (Number.isFinite(v)) f.onSet(v);
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Enter') finish(true);
    if (e.key === 'Escape') {
      e.stopPropagation();
      finish(false);
    }
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
    e.preventDefault();
    const typed = parseNumber(text);
    const from = Number.isFinite(typed) ? typed : f.value;
    const mod = { shift: e.shiftKey, alt: e.altKey };
    edit(fieldText(stepValue(from, e.key === 'ArrowUp' ? 1 : -1, f.unit, mod), f.unit));
  };
  return { text, edit, finish, onKeyDown };
}

export function DimEdit(p: EditProps) {
  const { field: f } = p.e;
  const { text, edit, finish, onKeyDown } = useDimText(p);
  const start = fieldText(f.value, f.unit);
  const input = useRef<HTMLInputElement>(null);
  useLayoutEffect(() => {
    input.current?.focus({ preventScroll: true });
    input.current?.select();
  }, []);
  return (
    <div
      class={`ts-dim${p.e.above ? ' above' : ''}`}
      style={{ left: `${p.e.x}px`, top: `${p.e.y}px` }}
      data-k={p.e.d}
      data-v={p.view}
      onClick={(e) => e.stopPropagation()}
    >
      <span class="ts-dim-box">
        <input
          ref={input}
          type="text"
          inputMode="decimal"
          autocomplete="off"
          aria-label={f.label}
          data-testid="type-dim-edit"
          data-typing={text === start ? undefined : ''}
          value={text}
          onInput={(e) => edit(e.currentTarget.value)}
          onKeyDown={onKeyDown}
          onBlur={() => finish(true)}
        />
        <u>{f.unit}</u>
      </span>
      <span class="ts-dim-tip">
        <b>{f.label}</b>
        Enter potvrdí, Esc vrátí. Pole vpravo se změní zároveň.
      </span>
    </div>
  );
}
