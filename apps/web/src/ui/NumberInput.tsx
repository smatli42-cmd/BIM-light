// Číselné pole v mm: hodnota se zapíše Enterem nebo opuštěním pole (Tab, klik jinam, Hotovo) – jako Revit
// a Archicad. Opuštění pole zapíše jen změněnou hodnotu, kterou ještě nezapsal Enter (jeden krok Zpět).
import { parseNumber } from '@bim-light/core';
import { useEffect, useRef } from 'preact/hooks';
import { usePending } from './kit/use-pending.ts';

export function NumberInput(props: {
  testid: string;
  value: number;
  onSet: (v: number) => void;
  /** Komu hodnota patří: odmítnuté číslo nezůstane v poli, když panel ukáže jiný prvek. */
  of?: string | undefined;
}) {
  const pending = usePending(props);
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el?.dataset['sent'] || el.dataset['sent'] !== el.value) return;
    el.value = String(props.value);
    delete el.dataset['sent'];
  }, [props.of]);
  const commit = (el: HTMLInputElement) => {
    const v = parseNumber(el.value);
    if (!Number.isFinite(v)) return;
    el.dataset['sent'] = el.value;
    const { onSet } = pending.owner();
    pending.done();
    onSet(v);
  };
  return (
    <input
      ref={ref}
      data-testid={props.testid}
      key={props.value}
      defaultValue={String(props.value)}
      onInput={pending.typed}
      onKeyDown={(e) => e.key === 'Enter' && commit(e.currentTarget)}
      onBlur={(e) => {
        const el = e.currentTarget;
        const same = el.value === el.dataset['sent'] || parseNumber(el.value) === pending.owner().value;
        if (same) return pending.done();
        commit(el);
      }}
    />
  );
}
