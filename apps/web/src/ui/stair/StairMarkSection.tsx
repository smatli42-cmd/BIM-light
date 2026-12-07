// Ruční úprava značky schodiště v půdorysu (K5b, doplněk E11): zlom na stupni č. a jeho natočení, natočení
// popisů ramen, zámek a „Obnovit výchozí“. Popis a zlom jde i táhnout myší u vybraného schodiště
// (interaction/tools/select/stair-mark-mode.ts). Jen příkazy stair.setPlanMark / stair.resetPlanMark.
import { stairMarkHandles, type Stair, type StairPlanMark } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { Section } from '../infobox/Section.tsx';
import { OptNum } from './StairFields.tsx';

type Set = (p: Record<string, unknown>) => void;

function LabelAngle({ run, mark, set }: { run: number; mark: StairPlanMark; set: Set }) {
  return (
    <OptNum
      label={`Natočení popisu ${run + 1} (°)`}
      testid={`stair-mark-label-angle-${run}`}
      value={mark.labels?.[String(run)]?.angle ?? null}
      placeholder="0"
      on={(v) => set({ label: { run, angle: v ?? 0 } })}
    />
  );
}

export function StairMarkSection({ s, st }: { s: Session; st: Stair }) {
  const mark: StairPlanMark = st.planMark ?? {};
  const locked = !!mark.locked;
  const h = stairMarkHandles(s.model, st, s.view);
  const set: Set = (p) => s.run('stair.setPlanMark', { stairId: st.id, ...p });
  return (
    <Section
      title="Úprava značky"
      testid="stair-mark"
      info="Zlom a popis v půdorysu (jen toto schodiště). Popis i zlom jde táhnout myší u vybraného schodiště."
    >
      <fieldset disabled={locked} class="plain">
        <OptNum
          label="Zlom na stupni č."
          testid="stair-mark-step"
          value={mark.breakStep ?? null}
          placeholder={h?.brk?.step ? `podle řezu (${h.brk.step})` : 'podle řezu'}
          on={(v) => set({ breakStep: v === null ? null : Math.max(1, Math.round(v)) })}
        />
        <OptNum
          label="Natočení zlomu (°)"
          testid="stair-mark-angle"
          value={mark.breakAngle ?? null}
          placeholder="z typu"
          on={(v) => set({ breakAngle: v })}
        />
        {(h?.labels ?? []).map((l) => (
          <LabelAngle key={l.run} run={l.run} mark={mark} set={set} />
        ))}
      </fieldset>
      <label class="check">
        <input
          type="checkbox"
          data-testid="stair-mark-lock"
          checked={locked}
          onChange={(e) => set({ locked: e.currentTarget.checked })}
        />
        Zamknout úpravu
      </label>
      <button
        data-testid="stair-mark-reset"
        disabled={locked || !st.planMark}
        onClick={() => s.run('stair.resetPlanMark', { stairId: st.id })}
      >
        Obnovit výchozí
      </button>
    </Section>
  );
}
