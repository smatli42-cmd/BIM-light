// Kolečka a viditelné nožky pod dnem skříně místo soklu (docs/maketa-menu-nabytku.md 3.8): výška, počet a odstupy.
import { undersideOf } from '@bim-light/core';
import { Num } from '../../cabinet-panel/fields.tsx';
import type { MenuCtx } from '../ctx.ts';
import { Note, Section, Tabs } from '../parts.tsx';

const COUNTS = [
  ['4', '4 v rozích'],
  ['6', '6 i uprostřed'],
] as const;

export function UndersideFields({ x }: { x: MenuCtx }) {
  const { s, c } = x;
  const now = undersideOf(c);
  if (!now) return null;
  const set = (p: object) => s.run('cabinet.setUnderside', { cabinetId: c.id, kind: now.kind, ...p });
  const mm = (key: 'height' | 'front' | 'rear' | 'side', label: string) => (
    <Num
      label={label}
      testid={`cm-under-${key}`}
      of={now.fittingId}
      value={now[key]}
      on={(v) => set({ [key]: v })}
    />
  );
  return (
    <Section title={now.kind === 'caster' ? 'Kolečka' : 'Nožky'}>
      <div class="cm-dnes">
        <div class="cp-row4">
          {mm('height', 'Výška')}
          {mm('front', 'Od čela')}
          {mm('rear', 'Od zad')}
          {mm('side', 'Od boku')}
        </div>
        <Tabs
          testid="cm-under-count"
          label="Počet"
          value={now.count >= 6 ? '6' : '4'}
          items={COUNTS}
          on={(n) => set({ count: Number(n) })}
        />
        <Note>Odstup je k ose. Celková výška skříně zůstává, korpus je o ně nižší.</Note>
      </div>
    </Section>
  );
}
