// Zadané meze kontroly základů v info boxu půdorysu základů (maketa K1): hloubka spáry u obvodu a uvnitř, přesah pasu.
// Zapisuje je příkaz project.setFoundationRules.
import { foundationRules, type FoundationRules } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { Group, Row } from '../infopanel/parts.tsx';

const FIELDS: readonly (readonly [keyof FoundationRules, string])[] = [
  ['depthOuter', 'Hloubka'],
  ['depthInner', 'Uvnitř domu'],
  ['overhang', 'Přesah pasu'],
];

function Limit({ s, field, label }: { s: Session; field: keyof FoundationRules; label: string }) {
  const value = foundationRules(s.model)[field];
  return (
    <Row label={label}>
      <span class="ib5-unit" data-unit="mm">
        <input
          key={value}
          type="number"
          min="0"
          data-testid={`foundation-rule-${field}`}
          defaultValue={value}
          onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
          onBlur={(e) => {
            const el = e.currentTarget;
            const v = el.valueAsNumber;
            if (v === value) return;
            if (!Number.isFinite(v) || !s.run('project.setFoundationRules', { [field]: v }).ok)
              el.value = String(value);
          }}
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
