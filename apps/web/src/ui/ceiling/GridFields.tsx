// Rošt podhledu (maketa, stav #nastaveni): druh, závěs, rozteče a tmelení. Patří skladbě, mění ji ceilingType.update
// pro všechny podhledy se stejnou skladbou; panel to řekne, když jich je víc.
import type { CeilingGridKind, CeilingHanger, CeilingType } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { Num, Select } from '../cabinet-panel/fields.tsx';
import { Note, Section } from '../cabinet-menu/parts.tsx';

const KINDS: readonly (readonly [CeilingGridKind, string])[] = [
  ['single', 'CD v jedné rovině'],
  ['double', 'CD ve dvou rovinách'],
  ['timber', 'Dřevěné latě'],
  ['span', 'Rozpětí bez závěsů'],
];
const TEE = ['tee', 'Viditelný T rošt'] as const;
const HANGERS: readonly (readonly [CeilingHanger, string])[] = [
  ['direct', 'Přímý'],
  ['nonius', 'Noniový'],
  ['wire', 'Drátový'],
];
const FINISHES = ['Q2', 'Q3', 'Q4'].map((q) => [q, q] as const);

export function GridFields({ s, type }: { s: Session; type: CeilingType }) {
  const { grid, finish } = type;
  const set = (p: Record<string, unknown>) => s.run('ceilingType.update', { typeId: type.id, ...p });
  const setGrid = (p: Record<string, unknown>) => set({ grid: p });
  const same = Object.values(s.model.ceilings).filter((c) => c.typeId === type.id).length;
  const hung = grid.kind !== 'span';
  const step = (label: string, testid: string, key: 'spacing' | 'hangerSpacing') => (
    <Num label={label} testid={testid} of={type.id} value={grid[key]} on={(v) => setGrid({ [key]: v })} />
  );
  return (
    <Section title="Rošt">
      <div class="cp-row2">
        <Select
          label="Druh"
          testid="ceiling-grid-kind"
          value={grid.kind}
          items={grid.kind === 'tee' ? [...KINDS, TEE] : KINDS}
          on={(kind) => setGrid({ kind })}
        />
        {hung && (
          <Select
            label="Závěs"
            testid="ceiling-hanger"
            value={grid.hanger}
            items={HANGERS}
            on={(hanger) => setGrid({ hanger })}
          />
        )}
      </div>
      <div class="cp-row3">
        {step('Profily po', 'ceiling-spacing', 'spacing')}
        {hung && step('Závěsy po', 'ceiling-hanger-spacing', 'hangerSpacing')}
        {finish && (
          <Select
            label="Tmelení"
            testid="ceiling-finish"
            value={finish}
            items={FINISHES}
            on={(q) => set({ finish: q })}
          />
        )}
      </div>
      {same > 1 && <Note>{`Platí pro všech ${same} podhledů se skladbou ${type.mark}.`}</Note>}
    </Section>
  );
}
