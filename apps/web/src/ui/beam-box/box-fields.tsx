// Společné díly panelu kaslíku: vybrané kaslíky, společná hodnota a číslo, které program počítá, dokud ho nikdo nepřepíše.
import type { BoxSolved } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { NumberInput } from '../NumberInput.tsx';
import type { NumberRule } from '../kit/typed-number.ts';
import { Row } from '../infobox/beam-fields.tsx';

type Set = (p: Record<string, unknown>) => void;
export type Part = { s: Session; list: readonly BoxSolved[]; set: Set };

/** Společná hodnota; undefined = vybrané kaslíky se liší. */
export const same = <T,>(xs: readonly T[]): T | undefined =>
  xs.every((x) => x === xs[0]) ? xs[0] : undefined;
export const tenth = (v: number) => Math.round(v * 10) / 10;

/** Číslo, které program počítá sám, dokud ho uživatel nepřepíše; ruční jde jedním klikem vrátit. */
export function AutoNumber(p: {
  label: string;
  testid: string;
  value: number | undefined;
  manual: boolean;
  auto: string;
  rule?: NumberRule;
  on: (v: number | 'auto') => void;
}) {
  return (
    <>
      <label>
        {p.label}
        <NumberInput testid={p.testid} value={p.value} rule={p.rule} onSet={p.on} />
      </label>
      {p.manual ? (
        <div class="ib-row">
          <span class="muted">zadáno ručně</span>
          <button class="ib-small" data-testid={`${p.testid}-auto`} onClick={() => p.on('auto')}>
            Vrátit {p.auto}
          </button>
        </div>
      ) : (
        <Row label="" value={p.auto} testid={`${p.testid}-from`} />
      )}
    </>
  );
}
