// Kolečka a viditelné nožky pod dno skříně místo soklu (docs/maketa-menu-nabytku.md 3.8, etapa 3).
import { undersideOf } from '@bim-light/core';
import { Num } from '../../cabinet-panel/fields.tsx';
import type { MenuCtx } from '../ctx.ts';
import { Fns, Note, Section, Tabs } from '../parts.tsx';

const COUNTS = [
  ['4', '4 v rozích'],
  ['6', '6 i uprostřed'],
] as const;

export function UndersideTiles({ x }: { x: MenuCtx }) {
  const { s, c } = x;
  const now = undersideOf(c);
  const set = (p: object) => s.run('cabinet.setUnderside', { cabinetId: c.id, kind: now?.kind, ...p });
  return (
    <>
      <Fns x={x} title="Pod dno místo soklu" ids={['kolecka', 'nozky']} />
      {now && (
        <Section title={now.kind === 'caster' ? 'Kolečka' : 'Nožky'}>
          <div class="cp-row3">
            <Num
              label="Výška"
              testid="cm-under-height"
              of={now.fittingId}
              value={now.height}
              on={(height) => set({ height })}
            />
          </div>
          <Tabs
            testid="cm-under-count"
            label="Počet"
            value={now.count >= 6 ? '6' : '4'}
            items={COUNTS}
            on={(n) => set({ count: Number(n) })}
          />
          <Note>Celková výška skříně zůstává, korpus je o ně nižší.</Note>
        </Section>
      )}
    </>
  );
}
