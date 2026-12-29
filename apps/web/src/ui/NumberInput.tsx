// Číselné pole v mm: hodnota se zapíše Enterem nebo opuštěním pole (Tab, klik jinam, Hotovo) – jako Revit
// a Archicad; Esc a neplatný text vrátí původní číslo (neplatný řekne proč). Opuštění pole zapíše jen změněnou
// hodnotu, kterou ještě nezapsal Enter (jeden krok Zpět).
import { useEffect, useRef } from 'preact/hooks';
import { shownNumber, typedNumber } from './kit/typed-number.ts';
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
  const text = shownNumber(props.value);
  /** Odeslané, ale odmítnuté číslo nahradí platné. */
  const settle = () => {
    const el = ref.current;
    if (!el?.dataset['sent'] || el.dataset['sent'] !== el.value) return;
    el.value = text;
    delete el.dataset['sent'];
  };
  useEffect(settle, [props.of]);
  const back = (el: HTMLInputElement) => {
    el.value = text;
    pending.done();
  };
  const commit = (el: HTMLInputElement) => {
    // Nedotčené pole ukazuje zaokrouhlenou míru: Enter zapíše skutečnou.
    const own = pending.owner().value;
    const v = el.value === shownNumber(own) ? own : typedNumber(el.value);
    if (!Number.isFinite(v)) return back(el);
    el.dataset['sent'] = el.value;
    const { onSet } = pending.owner();
    pending.done();
    onSet(v);
    // Přijatá hodnota pole vymění (key); zůstalo-li totéž, příkaz ji odmítl.
    requestAnimationFrame(() => el === ref.current && settle());
  };
  return (
    <input
      ref={ref}
      data-testid={props.testid}
      key={props.value}
      defaultValue={text}
      onInput={pending.typed}
      onKeyDown={(e) => {
        const el = e.currentTarget;
        if (e.key === 'Enter') commit(el);
        if (e.key !== 'Escape' || el.value === text) return;
        // První Esc vrátí hodnotu, okno zavře až další.
        e.stopPropagation();
        back(el);
      }}
      onBlur={(e) => {
        const el = e.currentTarget;
        const same = el.value === el.dataset['sent'] || el.value === shownNumber(pending.owner().value);
        if (same) return pending.done();
        commit(el);
      }}
    />
  );
}
