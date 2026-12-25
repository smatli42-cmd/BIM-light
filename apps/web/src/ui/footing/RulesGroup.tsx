// Zadané meze kontroly základů v info boxu půdorysu základů (maketa K1): hloubka spáry u obvodu a uvnitř, přesah pasu.
// Zapisuje je příkaz project.setFoundationRules.
import { foundationRules, type FoundationRules } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { Group, Row } from '../infopanel/parts.tsx';
import { Input } from '../kit/Input.tsx';

const FIELDS: readonly (readonly [keyof FoundationRules, string])[] = [
  ['depthOuter', 'Hloubka'],
  ['depthInner', 'Uvnitř domu'],
  ['overhang', 'Přesah pasu'],
  ['opening', 'Kolem prostupu'],
];

function Limit({ s, field, label }: { s: Session; field: keyof FoundationRules; label: string }) {
  const value = foundationRules(s.model)[field];
  return (
    <Row label={label}>
      <span class="ib5-unit" data-unit="mm">
        <Input
          type="number"
          min={0}
          data-testid={`foundation-rule-${field}`}
          value={value}
          onChange={(e) => s.run('project.setFoundationRules', { [field]: e.currentTarget.valueAsNumber })}
        />
      </span>
    </Row>
  );
}

export function RulesGroup({ s }: { s: Session }) {
  const r = foundationRules(s.model);
  return (
    <Group
      s={s}
      k="zaklady-meze"
      icon="info"
      title="Zadané meze"
      sum={`hloubka ${r.depthOuter}, přesah ${r.overhang}`}
    >
      {FIELDS.map(([field, label]) => (
        <Limit key={field} s={s} field={field} label={label} />
      ))}
      <p class="muted">Hloubku určí geolog nebo statik. Program jen hlídá zadané číslo.</p>
    </Group>
  );
}
