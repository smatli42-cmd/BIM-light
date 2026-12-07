// Výkres schodiště v info boxu (K5, navrh-schodiste-2 část 5.1): okótovat schodiště v půdorysu a založit řez
// schodištěm nástupním ramenem. Jen příkazy registru stair.dimension a stair.section (Undo, totéž umí AI).
import type { Stair } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { openSection } from '../../session/section-windows.ts';
import { Section } from '../infobox/Section.tsx';

export function StairDrawingSection({ s, st }: { s: Session; st: Stair }) {
  const inPlan = s.view.storeyId === st.storeyId;
  const section = () => {
    const r = s.run('stair.section', { stairId: st.id });
    const id = r.ok ? r.created[0] : undefined;
    if (id) openSection(s, id);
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
        <button data-testid="stair-section" onClick={section}>
          Řez schodištěm
        </button>
      </div>
    </Section>
  );
}
