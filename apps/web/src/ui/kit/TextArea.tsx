// Víceřádkové pole se stejným chováním jako Input: zapíše odchod z pole, Esc vrátí, odmítnuté se vrátí na platné.
import { useLayoutEffect, useRef } from 'preact/hooks';

export function TextArea(p: { value: string; rows: number; testid: string; onSet: (v: string) => void }) {
  const el = useRef<HTMLTextAreaElement>(null);
  const shown = useRef(p.value);
  shown.current = p.value;
  const show = () => {
    if (el.current && el.current.value !== shown.current) el.current.value = shown.current;
  };
  useLayoutEffect(show, [p.value]);
  return (
    <textarea
      ref={el}
      data-testid={p.testid}
      rows={p.rows}
      onChange={(e) => {
        p.onSet(e.currentTarget.value);
        requestAnimationFrame(show);
      }}
      onKeyDown={(e) => {
        if (e.key !== 'Escape' || e.currentTarget.value === shown.current) return;
        // První Esc vrátí text, okno zavře až další.
        e.stopPropagation();
        show();
      }}
    />
  );
}
