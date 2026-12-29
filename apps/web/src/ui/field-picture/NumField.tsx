// Číselné pole panelu s jednotkou (maketa panelu trámů, pravidla 2 a 11): při psaní a šipkách se hned
// překresluje obrázek (rozepsaná hodnota), Enter nebo opuštění pole ji potvrdí (jeden krok Zpět), Esc vrátí.
import { parseNumber } from '@bim-light/core';
import { useEffect, useState } from 'preact/hooks';
import { mm } from './drawing.ts';
import { useScope } from './FieldScope.tsx';
import { DIGITS, stepValue, type Unit } from './number-step.ts';
import { typedNumber } from '../kit/typed-number.ts';

/** Text hodnoty v poli: mm s mezerami (zlomek na 0,1), úhel nejvýš se dvěma desetinnými místy. */
export function fieldText(v: number, unit: Unit): string {
  // Úhel a λ mají víc míst, mezery tisíců nepotřebují.
  if (DIGITS[unit] > 1) {
    const k = 10 ** DIGITS[unit];
    return String(Math.round(v * k) / k).replace('.', ',');
  }
  const tenths = Math.round(v * 10);
  const rest = Math.abs(tenths % 10);
  if (!rest) return mm(v);
  return `${v < 0 ? '-' : ''}${mm(Math.floor(Math.abs(tenths) / 10))},${rest}`;
}

export interface NumFieldProps {
  readonly testid: string;
  /** null = vybrané prvky mají různé hodnoty. */
  readonly value: number | null;
  readonly unit?: Unit;
  readonly onSet: (v: number) => void;
  /** Prázdné pole má vlastní význam (zbytek, z typu): text v něm a zápis po vymazání hodnoty. */
  readonly empty?: {
    readonly text: string;
    readonly on: boolean;
    readonly onClear: () => void;
    /** Text není míra („z kliknutí“): prázdné pole neukáže jednotku. */
    readonly words?: boolean;
  };
}

export function NumField(p: NumFieldProps) {
  const unit = p.unit ?? 'mm';
  const { setDraft } = useScope();
  const [text, setText] = useState<string | null>(null);
  const shown = p.value === null || p.empty?.on ? '' : fieldText(p.value, unit);
  const edit = (t: string | null) => {
    setText(t);
    const v = t === null ? Number.NaN : parseNumber(t);
    setDraft(p.testid, Number.isFinite(v) ? v : null);
  };
  // Pole zmizelo rozepsané (sbalená sekce): obrázek se vrátí ke skutečné hodnotě.
  useEffect(() => () => setDraft(p.testid, null), []);
  const commit = () => {
    if (text === null) return;
    edit(null);
    if (p.empty && !text.trim()) return void (p.empty.on || p.empty.onClear());
    if (text === shown) return;
    const v = typedNumber(text);
    if (Number.isFinite(v) && (v !== p.value || p.empty?.on)) p.onSet(v);
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Enter') commit();
    if (e.key === 'Escape' && text !== null) {
      e.stopPropagation();
      edit(null);
    }
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
    e.preventDefault();
    // Různé hodnoty nemají z čeho vyjít: šipka by všem vybraným zapsala krok od nuly.
    const typed = parseNumber(text ?? shown);
    const now = Number.isFinite(typed) ? typed : p.value;
    if (now === null) return;
    const mod = { shift: e.shiftKey, alt: e.altKey };
    edit(fieldText(stepValue(now, e.key === 'ArrowUp' ? 1 : -1, unit, mod), unit));
  };
  return (
    <span class={`fp-num${unit === 'mm' ? '' : ' short'}`}>
      <input
        inputMode="decimal"
        autocomplete="off"
        data-testid={p.testid}
        data-typing={text === null ? undefined : ''}
        value={text ?? shown}
        placeholder={p.value === null && !p.empty?.on ? '— různé —' : (p.empty?.text ?? '')}
        onInput={(e) => edit(e.currentTarget.value)}
        onKeyDown={onKeyDown}
        onBlur={commit}
      />
      {unit !== '' && !(p.empty?.words && p.empty.on && text === null) && <u>{unit}</u>}
    </span>
  );
}
