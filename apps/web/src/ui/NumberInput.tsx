// Číselné pole v mm: hodnota se zapíše Enterem nebo opuštěním pole (Tab, klik jinam, Hotovo) – jako Revit
// a Archicad. Opuštění pole zapíše jen změněnou hodnotu, kterou ještě nezapsal Enter (jeden krok Zpět).
import { parseNumber } from '@bim-light/core';

export function NumberInput(props: { testid: string; value: number; onSet: (v: number) => void }) {
  const commit = (el: HTMLInputElement) => {
    const v = parseNumber(el.value);
    if (!Number.isFinite(v)) return;
    el.dataset['sent'] = el.value;
    props.onSet(v);
  };
  return (
    <input
      data-testid={props.testid}
      key={props.value}
      defaultValue={String(props.value)}
      onKeyDown={(e) => e.key === 'Enter' && commit(e.currentTarget)}
      onBlur={(e) => {
        const el = e.currentTarget;
        if (el.value === el.dataset['sent'] || parseNumber(el.value) === props.value) return;
        commit(el);
      }}
    />
  );
}
