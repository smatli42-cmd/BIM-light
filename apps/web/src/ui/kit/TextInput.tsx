// Textové pole panelu: zapíše se Enterem nebo opuštěním pole (Tab, klik jinam) jako číselná pole, Esc vrátí
// původní text. Stejný text se podruhé neposílá (jedna úprava = jeden krok Zpět).
import { useLayoutEffect, useRef } from 'preact/hooks';
import { usePending } from './use-pending.ts';

export function TextInput(props: { testid: string; value: string; class?: string; on: (v: string) => void }) {
  const pending = usePending(props);
  const commit = (el: HTMLInputElement) => {
    const v = el.value.trim();
    const own = pending.owner();
    pending.done();
    if (v === own.value || el.dataset['sent'] === v) return;
    el.dataset['sent'] = v;
    own.on(v);
  };
  // Klik v kresbě vybere jiný prvek a pole zmizí dřív, než dostane blur: rozepsaný text se zapíše jeho prvku.
  const field = useRef<HTMLInputElement | null>(null);
  useLayoutEffect(() => () => void (field.current && pending.typing() && commit(field.current)), []);
  return (
    <input
      class={props.class}
      data-testid={props.testid}
      key={props.value}
      defaultValue={props.value}
      onInput={(e) => {
        field.current = e.currentTarget;
        pending.typed();
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter') commit(e.currentTarget);
        if (e.key !== 'Escape') return;
        e.currentTarget.value = pending.owner().value;
        pending.done();
      }}
      onBlur={(e) => commit(e.currentTarget)}
    />
  );
}
