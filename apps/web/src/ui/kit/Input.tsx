// Pole, které zapisuje až potvrzením (příručka vzhledu 6): Enter nebo odchod z pole potvrdí, Esc vrátí. Překreslení
// okna rozepsaný text nepřepíše, odmítnutá hodnota se vrátí na platnou a prázdné číslo se nezapíše jako 0.
import type { CSSProperties, JSX, TargetedEvent } from 'preact';
import { useLayoutEffect, useRef } from 'preact/hooks';
import { refuseNumber } from './typed-number.ts';
import { MIXED } from './mixed.tsx';

type Changed = TargetedEvent<HTMLInputElement, Event>;

interface InputProps {
  readonly value: string | number;
  readonly onChange: (e: Changed) => void;
  readonly onInput?: (e: Changed) => void;
  readonly type?: 'text' | 'number' | 'date';
  /** Prázdné číselné pole má vlastní význam (výchozí, neomezené) – předá se volajícímu. */
  readonly empty?: boolean;
  /** Pole patří víc prvkům s různou hodnotou: je prázdné s nápisem „různé“ a zapíše až napsanou hodnotu. */
  readonly mixed?: boolean;
  /** Pole otevřené k psaní: kurzor si vezme jednou, ne při každém překreslení. */
  readonly focusOnOpen?: boolean;
  readonly 'data-testid'?: string | undefined;
  readonly 'aria-label'?: string;
  readonly class?: string;
  readonly title?: string | undefined;
  readonly placeholder?: string | undefined;
  readonly inputMode?: 'decimal' | 'text';
  /** Našeptávač: id seznamu `datalist`. */
  readonly list?: string;
  readonly size?: number;
  readonly min?: number | undefined;
  readonly max?: number | undefined;
  readonly step?: number | 'any';
  readonly disabled?: boolean | undefined;
  readonly style?: CSSProperties;
}

export function Input({ value, empty, mixed, focusOnOpen, onChange, ...rest }: InputProps) {
  const el = useRef<HTMLInputElement>(null);
  const text = mixed ? '' : String(value);
  const shown = useRef(text);
  shown.current = text;
  const show = () => {
    if (el.current && el.current.value !== shown.current) el.current.value = shown.current;
  };
  // Odeslaný text a platná hodnota před překreslením: cokoli jiného už uživatel v poli píše dál.
  const sent = useRef(text);
  const before = useRef(text);
  const showUntouched = () => {
    const now = el.current?.value;
    const typed = el.current === document.activeElement && now !== sent.current && now !== before.current;
    if (!typed) show();
  };
  useLayoutEffect(() => {
    showUntouched();
    before.current = text;
  }, [text]);
  useLayoutEffect(() => {
    if (focusOnOpen) el.current?.focus();
  }, []);
  // Datum psané na klávesnici hlásí prohlížeč po každé číslici (rok 0002, 0020…): zapsat až potvrzené.
  const typing = useRef(false);
  const endTyping = (e: TargetedEvent<HTMLInputElement, Event>) => {
    if (!typing.current) return;
    typing.current = false;
    if (e.currentTarget.value !== shown.current) onChange(e);
  };
  return (
    <input
      {...(rest as JSX.IntrinsicElements['input'])}
      {...(mixed && { placeholder: MIXED })}
      // Nepřečtený výpočet se vrací na platnou hodnotu (keys/field-math.ts).
      data-shown={rest.type === 'number' ? text : undefined}
      ref={el}
      onChange={(e) => {
        if (typing.current) return;
        // Prázdné i nečitelné číslo má v poli typu number hodnotu ''.
        const nothing = rest.type === 'number' && e.currentTarget.value === '';
        const bad = e.currentTarget.validity.badInput;
        sent.current = e.currentTarget.value;
        const untouched = mixed && !bad && !e.currentTarget.value.trim();
        if (untouched) return show();
        if (!nothing || (empty && !bad)) onChange(e);
        else refuseNumber(bad ? 'V poli není číslo.' : 'Pole nejde nechat prázdné.');
        // Až po překreslení: přijatá hodnota zůstane, odmítnutá se vrátí. Znak napsaný hned po Enteru se neztratí.
        requestAnimationFrame(showUntouched);
      }}
      onBlur={endTyping}
      onKeyDown={(e) => {
        if (e.key === 'Enter') endTyping(e);
        if (rest.type === 'date' && /^(\d|Backspace|Delete|ArrowUp|ArrowDown)$/.test(e.key))
          typing.current = true;
        if (e.key !== 'Escape' || e.currentTarget.value === shown.current) return;
        // První Esc vrátí hodnotu, okno zavře až další.
        e.stopPropagation();
        show();
      }}
    />
  );
}
