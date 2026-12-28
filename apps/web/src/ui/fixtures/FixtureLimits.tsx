// Meze kontroly zařizovacích předmětů v sekci Kontrola: osa od boční stěny a volno vpředu podle druhu.
import { FIXTURE_LIMITS, type FixtureLimits } from '@bim-light/core';
import { fixtureLimits, setFixtureLimits } from '../../session/fixture-limits.ts';
import type { Session } from '../../session/session.ts';
import { Num } from '../stair/StairFields.tsx';

const FIELDS: readonly (readonly [keyof FixtureLimits, string])[] = [
  ['axis', 'Osa od boční stěny'],
  ['wc', 'Volno před WC'],
  ['basin', 'Volno před umyvadlem'],
  ['bath', 'Volno u vany'],
];

export function FixtureLimitFields({ s }: { s: Session }) {
  const now = fixtureLimits();
  const set = (p: Partial<FixtureLimits>) => {
    setFixtureLimits(p);
    s.changed();
  };
  return (
    <details data-testid="fixture-limits">
      <summary>Meze zařizovacích předmětů (mm)</summary>
      {FIELDS.map(([key, label]) => (
        <Num
          key={key}
          label={label}
          testid={`fixture-limit-${key}`}
          value={now[key]}
          on={(v) => set({ [key]: Math.max(0, v) })}
        />
      ))}
      <button data-testid="fixture-limits-reset" onClick={() => set(FIXTURE_LIMITS)}>
        Vrátit výchozí
      </button>
    </details>
  );
}
