// Meze kontroly zařizovacích předmětů ve skupině Kontrola: osa od boční stěny a volno vpředu podle druhu.
import { FIXTURE_LIMITS, type FixtureLimits } from '@bim-light/core';
import { fixtureLimits, setFixtureLimits } from '../../session/fixture-limits.ts';
import type { Session } from '../../session/session.ts';
import { Link, Row } from '../infopanel/parts.tsx';
import { Input } from '../kit/Input.tsx';
import { typedNumber } from '../kit/typed-number.ts';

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
    <div data-testid="fixture-limits">
      <p class="muted">Meze zařizovacích předmětů</p>
      {FIELDS.map(([key, label]) => (
        <Row key={key} label={label}>
          <span class="ib5-unit" data-unit="mm">
            <Input
              data-testid={`fixture-limit-${key}`}
              type="number"
              min={0}
              step={50}
              value={now[key]}
              onChange={(e) => {
                const v = typedNumber(e.currentTarget.value, { min: 0 });
                if (Number.isFinite(v)) set({ [key]: v });
              }}
            />
          </span>
        </Row>
      ))}
      {FIELDS.some(([key]) => now[key] !== FIXTURE_LIMITS[key]) && (
        <Link icon="back" testid="fixture-limits-reset" onClick={() => set(FIXTURE_LIMITS)}>
          Vrátit výchozí meze
        </Link>
      )}
    </div>
  );
}
