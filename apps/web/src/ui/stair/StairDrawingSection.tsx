// Výkres schodiště v info boxu (K5, navrh-schodiste-2 část 5.1): okótovat schodiště v půdorysu, řez schodištěm
// nástupním ramenem, detaily nástupu a výstupu (K5b) a výpis schodišť a dílů (obecné výkazy, základ 8).
// Jen příkazy registru stair.dimension, stair.section, stair.details, schedule.create (Undo, totéž umí AI).
import type { Stair } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { openSchedule, openSection } from '../../session/section-windows.ts';
import { Section } from '../infobox/Section.tsx';

const SCHEDULES = { stairs: 'Výpis schodišť', 'stair-parts': 'Výpis dílů schodiště' } as const;

export function StairDrawingSection({ s, st }: { s: Session; st: Stair }) {
  const inPlan = s.view.storeyId === st.storeyId;
  const open = (command: string) => {
    const r = s.run(command, { stairId: st.id });
    const id = r.ok ? r.created[0] : undefined;
    if (id) openSection(s, id);
  };
  // Výpis je jeden na projekt: existující se otevře, jinak se založí (schedule.create).
  const schedule = (source: keyof typeof SCHEDULES) => {
    const old = Object.values(s.model.schedules).find((x) => x.source === source);
    const r = old ? null : s.run('schedule.create', { source, name: SCHEDULES[source] });
    const id = old?.id ?? (r?.ok ? r.created[0] : undefined);
    if (id) openSchedule(s, id);
  };
  return (
    <Section
      title="Výkres"
      testid="stair-drawing"
      info="Kóty a řez pro DPS: kóty jdou se schodištěm, řez vede nástupním ramenem (točité celé v pohledu)."
    >
      <div class="row">
        <button
          data-testid="stair-dimension"
          disabled={!inPlan}
          title={inPlan ? undefined : 'Kóty patří podlaží nástupu – přepni na jeho půdorys'}
          onClick={() => s.run('stair.dimension', { stairId: st.id, viewId: s.viewId })}
        >
          Okótovat schodiště
        </button>
        <button data-testid="stair-section" onClick={() => open('stair.section')}>
          Řez schodištěm
        </button>
      </div>
      <div class="row">
        <button data-testid="stair-details" onClick={() => open('stair.details')}>
          Detaily nástupu a výstupu
        </button>
      </div>
      <div class="row">
        <button data-testid="stair-schedule" onClick={() => schedule('stairs')}>
          Výpis schodišť
        </button>
        <button data-testid="stair-parts-schedule" onClick={() => schedule('stair-parts')}>
          Výpis dílů
        </button>
      </div>
    </Section>
  );
}
