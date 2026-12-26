// Meze kontroly střešních oken projektu u vybraného okna (varování: spodní a horní hrana, odstup dvou oken).
import { roofWindowRules } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { LimitsCard } from '../kit/LimitsCard.tsx';

export const RoofWindowLimits = ({ s }: { s: Session }) => (
  <LimitsCard
    testid="roof-window-limits"
    title="Střešní okna"
    values={roofWindowRules(s.model)}
    limits={[
      { key: 'sillMin', label: 'Spodní hrana nejméně', unit: 'mm' },
      { key: 'headMin', label: 'Horní hrana nejméně', unit: 'mm' },
      { key: 'gap', label: 'Odstup dvou oken', unit: 'mm' },
    ]}
    onSet={(key, v) => s.run('project.setRoofWindowRules', { [key]: v })}
  />
);
