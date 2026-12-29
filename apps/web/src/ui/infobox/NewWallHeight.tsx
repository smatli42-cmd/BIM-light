// Výška a úroveň nové stěny v panelu nástroje Stěna (připomínka uživatele 2026-11-29): spodek, Vršek se
// stejnými volbami jako info box vybrané stěny (Nepřipojeno, názvy podlaží, K desce, Ke střeše).
import { wallTopChoices, type WallTopChoice } from '@bim-light/core';
import { newWallHeight } from '../../session/new-wall-height.ts';
import type { Session } from '../../session/session.ts';
import { NumberInput } from '../NumberInput.tsx';
import type { NumberRule } from '../kit/typed-number.ts';
import { WallTopSelect } from '../WallTopSelect.tsx';
import { Section } from './Section.tsx';

function Num(p: {
  label: string;
  testid: string;
  value: number;
  onSet: (v: number) => void;
  rule?: NumberRule;
}) {
  return (
    <label>
      {p.label}
      <NumberInput testid={p.testid} value={p.value} onSet={p.onSet} rule={p.rule} />
    </label>
  );
}

export function NewWallHeight({ s }: { s: Session }) {
  const h = newWallHeight(s);
  const set = (fn: () => void) => (fn(), s.changed());
  const top = { kind: 'height', value: 1 } as const;
  const choices = wallTopChoices(s.model, { baseStoreyId: s.storeyId, baseOffset: h.baseOffset, top });
  const storeyChoice = choices.find((c) => c.kind === 'storey' && c.storeyId === h.storeyId);
  const value =
    h.choice !== 'storey'
      ? h.choice
      : storeyChoice?.kind === 'storey'
        ? `storey:${storeyChoice.storeys}`
        : 'storey:1';
  const pick = (c: WallTopChoice) =>
    set(() => {
      h.choice = c.kind;
      if (c.kind === 'storey') h.storeyId = c.storeyId;
    });
  return (
    <Section
      title="Výška a úroveň"
      info="Vršek nové stěny: K desce / Ke střeše se připojí po nakreslení, když je nad stěnou deska / střecha."
    >
      <Num
        label="Spodek: odsazení od podlaží (mm)"
        testid="new-base-offset"
        value={h.baseOffset}
        onSet={(v) => set(() => (h.baseOffset = v))}
      />
      <WallTopSelect choices={choices} value={value} testid="new-top-kind" onPick={pick} />
      {h.choice === 'height' && (
        <Num
          label="Výška (mm)"
          testid="new-top-value"
          rule="positive"
          value={h.value}
          onSet={(v) => set(() => (h.value = v))}
        />
      )}
      {h.choice === 'storey' && (
        <Num
          label="Vršek: odsazení (mm)"
          testid="new-top-offset"
          value={h.offset}
          onSet={(v) => set(() => (h.offset = v))}
        />
      )}
    </Section>
  );
}
